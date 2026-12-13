package app.basbolo;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.IBinder;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.TextView;

/**
 * Keeps Bas Bolo alive when the app is minimized:
 *  - a foreground service of type "microphone", without which Android cuts the mic for background apps;
 *  - a floating bubble over other apps (needs "display over other apps"): it shows what Bas Bolo just said,
 *    turns green while listening, a tap talks (like the mic button), a long press opens Bas Bolo.
 */
public class BasBoloService extends Service {
    static final String ACTION_STOP = "app.basbolo.STOP";
    private static final String CHANNEL = "basbolo";
    private static final int NOTE_ID = 1;

    static BasBoloService instance;

    private WindowManager wm;
    private TextView caption;                       // the navy card with what Bas Bolo said
    private TextView showMe;                        // haldi "Screen dikhao" under it, while guiding in another app
    private android.widget.LinearLayout box;        // caption + "Screen dikhao": its own window
    private FrameLayout orb;                        // the round button: its own window, so text never moves it
    private View dot;
    private WindowManager.LayoutParams lp, clp;     // orb, caption (both TOP|LEFT, in screen pixels)
    private boolean bubbleShown, captionShown, userMoved;
    private long movedAt;
    private android.animation.ValueAnimator snap;
    private String said = "", heard = "";
    private boolean listening, speaking, thinking, guiding;

    static void start(Context c) {
        Intent i = new Intent(c, BasBoloService.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
        } catch (RuntimeException e) {
            Log.w(NativeVoice.TAG, "could not start the background service", e);
        }
    }

    static void stop(Context c) { c.stopService(new Intent(c, BasBoloService.class)); }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            MainActivity a = MainActivity.current;
            if (a != null) a.finishAndRemoveTask();
            stopSelf();
            return START_NOT_STICKY;
        }
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                startForeground(NOTE_ID, note(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
            } else {
                startForeground(NOTE_ID, note());
            }
        } catch (RuntimeException e) {
            // e.g. Android 14+ refuses a microphone service started from the background; try again next time the app opens
            Log.w(NativeVoice.TAG, "foreground service refused", e);
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    static String showMeText(android.content.Context c) {
        return Lang.t(c, "👆  Screen dikhao", "👆  Show me", "👆  ತೋರಿಸಿ");
    }

    /** The language changed: new words on the notification and the pill, if the service is running. */
    static void relabel(android.content.Context c) {
        BasBoloService s = instance;
        if (s == null) return;
        new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> {
            try {
                if (s.showMe != null) s.showMe.setText(showMeText(s));
                s.getSystemService(NotificationManager.class).notify(NOTE_ID, s.note());
            } catch (RuntimeException ignored) { /* stopping */ }
        });
    }

    private Notification note() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, Lang.t(this, "Bas Bolo saath hai", "Bas Bolo is with you", "Bas Bolo ಜೊತೆಗಿದೆ"), NotificationManager.IMPORTANCE_LOW);
            ch.setDescription(Lang.t(this, "App chhota karne par bhi Bas Bolo sun sake, iske liye", "So Bas Bolo can listen even when the app is minimised", "ಆ್ಯಪ್ ಚಿಕ್ಕದಾಗಿಸಿದಾಗಲೂ Bas Bolo ಕೇಳಲು"));
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        int pf = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent open = PendingIntent.getActivity(this, 0,
                new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT), pf);
        PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, BasBoloService.class).setAction(ACTION_STOP), pf);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        return b.setSmallIcon(R.drawable.ic_stat_basbolo)
                .setContentTitle(Lang.t(this, "Bas Bolo aapke saath hai", "Bas Bolo is with you", "Bas Bolo ನಿಮ್ಮ ಜೊತೆಗಿದೆ"))
                .setContentText(Lang.t(this, "Kisi bhi app mein boliye. Gol button dabaiye.", "Speak in any app. Tap the round button.", "ಯಾವುದೇ ಆ್ಯಪ್‌ನಲ್ಲಿ ಮಾತನಾಡಿ. ಗೋಲ ಬಟನ್ ಒತ್ತಿ."))
                .setContentIntent(open)
                .setOngoing(true)
                .setColor(Color.parseColor("#1F2A6B"))
                .addAction(new Notification.Action.Builder(null, Lang.t(this, "Band karein", "Turn off", "ನಿಲ್ಲಿಸಿ"), stop).build())
                .build();
    }

    @Override
    public void onDestroy() {
        hideBubble();
        instance = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    /* =================== the bubble =================== */

    private int dp(float v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()));
    }

    private int screenW() { return getResources().getDisplayMetrics().widthPixels; }
    private int screenH() {
        android.util.DisplayMetrics m = new android.util.DisplayMetrics();
        wm.getDefaultDisplay().getRealMetrics(m);
        return m.heightPixels;
    }
    private int orbSize() { return dp(68); }
    private int margin() { return dp(10); }
    private boolean onRight() { return lp.x + orbSize() / 2 > screenW() / 2; }

    void showBubble() {
        if (bubbleShown || !Settings.canDrawOverlays(this)) return;
        if (orb == null) buildBubble();
        try {
            wm.addView(orb, lp);
            bubbleShown = true;
            render();
        } catch (RuntimeException e) {
            Log.w(NativeVoice.TAG, "could not show the bubble", e);
        }
    }

    void hideBubble() {
        if (snap != null) snap.cancel();
        if (captionShown) { try { wm.removeView(box); } catch (RuntimeException ignored) { } captionShown = false; }
        if (!bubbleShown) return;
        try { wm.removeView(orb); } catch (RuntimeException ignored) { }
        bubbleShown = false;
    }

    /**
     * Keep the bubble off the button the ring is on. Only moves it when it actually covers that button,
     * and never right after the person dragged it somewhere (their choice wins).
     */
    void avoid(android.graphics.Rect target) {
        if (lp == null || !bubbleShown || target == null) return;
        if (userMoved && System.currentTimeMillis() - movedAt < 15000) return;
        android.graphics.Rect mine = new android.graphics.Rect(lp.x, lp.y, lp.x + orbSize(), lp.y + orbSize());
        if (captionShown) mine.union(clp.x, clp.y, clp.x + box.getWidth(), clp.y + box.getHeight());
        mine.inset(-dp(8), -dp(8));
        if (!android.graphics.Rect.intersects(mine, target)) return;
        int h = screenH();
        int y = target.centerY() > h / 2 ? dp(110) : h - orbSize() - dp(170); // to the other half of the screen
        moveOrb(lp.x, y, true);
    }

    void update(String said, String heard, boolean listening, boolean speaking, boolean thinking, boolean guiding) {
        this.said = said == null ? "" : said.trim();
        this.heard = heard == null ? "" : heard.trim();
        this.listening = listening; this.speaking = speaking; this.thinking = thinking; this.guiding = guiding;
        if (bubbleShown) render();
    }

    private void render() {
        String text = said;
        if (listening) text = (text.isEmpty() ? "" : text + "\n") + Lang.t(this, "🎤 Sun rahi hoon… boliye", "🎤 Listening… speak", "🎤 ಕೇಳುತ್ತಿದ್ದೇನೆ… ಹೇಳಿ");
        else if (thinking) text = (text.isEmpty() ? "" : text + "\n") + Lang.t(this, "Soch rahi hoon…", "Thinking…", "ಯೋಚಿಸುತ್ತಿದ್ದೇನೆ…");
        if (!heard.isEmpty() && !listening) text = "“" + heard + "”\n" + text;
        caption.setText(text);
        caption.setVisibility(text.isEmpty() ? View.GONE : View.VISIBLE);
        showMe.setVisibility(guiding ? View.VISIBLE : View.GONE);
        GradientDrawable bg = (GradientDrawable) orb.getBackground();
        bg.setColor(Color.parseColor(listening ? "#1E8A4C" : "#1F2A6B"));
        dot.setScaleX(speaking ? 1.25f : 1f);
        dot.setScaleY(speaking ? 1.25f : 1f);
        if (text.isEmpty() && !guiding) {
            if (captionShown) { try { wm.removeView(box); } catch (RuntimeException ignored) { } captionShown = false; }
            return;
        }
        placeCaption();
    }

    /**
     * The caption sits next to the orb, on the side with room: orb on the right -> card opens to the left (right edges line up);
     * orb in the lower half -> card above it, upper half -> below it. Kept fully on screen.
     */
    private void placeCaption() {
        if (!bubbleShown || (caption.getText().length() == 0 && !guiding)) return;
        int sw = screenW(), sh = screenH(), m = margin(), size = orbSize();
        int maxW = Math.min(dp(290), sw - 2 * m);
        caption.setMaxWidth(maxW);
        box.setGravity(onRight() ? Gravity.END : Gravity.START); // "Screen dikhao" lines up with the orb's side
        box.measure(View.MeasureSpec.makeMeasureSpec(maxW, View.MeasureSpec.AT_MOST),
                View.MeasureSpec.makeMeasureSpec(sh, View.MeasureSpec.AT_MOST));
        int w = box.getMeasuredWidth(), h = box.getMeasuredHeight();
        int x = onRight() ? lp.x + size - w : lp.x;
        boolean above = lp.y + size / 2 > sh / 2;
        int y = above ? lp.y - dp(8) - h : lp.y + size + dp(8);
        clp.x = Math.max(m, Math.min(x, sw - w - m));
        clp.y = Math.max(dp(24), Math.min(y, sh - h - dp(24)));
        clp.width = w; clp.height = h;
        try {
            if (captionShown) wm.updateViewLayout(box, clp);
            else { wm.addView(box, clp); captionShown = true; }
        } catch (RuntimeException e) {
            Log.w(NativeVoice.TAG, "caption", e);
        }
    }

    private void moveOrb(int x, int y, boolean animate) {
        int sw = screenW(), sh = screenH(), size = orbSize();
        int tx = Math.max(0, Math.min(x, sw - size));
        int ty = Math.max(dp(40), Math.min(y, sh - size - dp(56))); // clear of the status bar and the gesture bar
        if (snap != null) snap.cancel();
        if (!animate) { lp.x = tx; lp.y = ty; applyOrb(); return; }
        final int fx = lp.x, fy = lp.y;
        snap = android.animation.ValueAnimator.ofFloat(0f, 1f);
        snap.setDuration(220);
        snap.setInterpolator(new android.view.animation.DecelerateInterpolator());
        snap.addUpdateListener(a -> {
            float f = (float) a.getAnimatedValue();
            lp.x = Math.round(fx + (tx - fx) * f);
            lp.y = Math.round(fy + (ty - fy) * f);
            applyOrb();
        });
        snap.start();
    }

    private void applyOrb() {
        if (!bubbleShown) return;
        try { wm.updateViewLayout(orb, lp); } catch (RuntimeException ignored) { }
        placeCaption();
    }

    /** After a drag: stick to the nearer side edge (like a chat head) and remember the place. */
    private void settle() {
        int m = margin();
        int x = onRight() ? screenW() - orbSize() - m : m;
        moveOrb(x, lp.y, true);
        int y = Math.max(dp(40), Math.min(lp.y, screenH() - orbSize() - dp(56)));
        getSharedPreferences("basbolo", MODE_PRIVATE).edit()
                .putBoolean("bubbleRight", x > m).putInt("bubbleY", y).apply();
    }

    private void buildBubble() {
        caption = new TextView(this);
        caption.setTextColor(Color.WHITE);
        caption.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        caption.setLineSpacing(0, 1.15f);
        caption.setMaxLines(6);
        caption.setEllipsize(TextUtils.TruncateAt.END);
        caption.setPadding(dp(16), dp(12), dp(16), dp(12));
        GradientDrawable cbg = new GradientDrawable();
        cbg.setColor(Color.parseColor("#F21F2A6B"));
        cbg.setCornerRadius(dp(18));
        caption.setBackground(cbg);
        caption.setElevation(dp(4));
        caption.setOnClickListener(v -> openApp());

        showMe = new TextView(this);
        showMe.setText(showMeText(this));
        showMe.setTextColor(Color.parseColor("#161A3A"));
        showMe.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        showMe.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        showMe.setGravity(Gravity.CENTER);
        showMe.setPadding(dp(20), dp(12), dp(20), dp(12));
        GradientDrawable sbg = new GradientDrawable();
        sbg.setColor(Color.parseColor("#F2B705"));
        sbg.setCornerRadius(dp(26));
        showMe.setBackground(sbg);
        showMe.setElevation(dp(4));
        showMe.setContentDescription(Lang.t(this, "Screen dikhao: sahi button par peela gola", "Show me: a yellow circle on the right button", "ತೋರಿಸಿ: ಸರಿಯಾದ ಬಟನ್ ಮೇಲೆ ಹಳದಿ ವೃತ್ತ"));
        showMe.setOnClickListener(v -> { MainActivity a = MainActivity.current; if (a != null) a.showMeFromBubble(); });

        box = new android.widget.LinearLayout(this);
        box.setOrientation(android.widget.LinearLayout.VERTICAL);
        box.setPadding(dp(2), dp(2), dp(2), dp(6));
        box.setClipToPadding(false);
        box.addView(caption, new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT));
        android.widget.LinearLayout.LayoutParams slp = new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
        slp.topMargin = dp(8);
        box.addView(showMe, slp);

        orb = new FrameLayout(this);
        GradientDrawable obg = new GradientDrawable();
        obg.setShape(GradientDrawable.OVAL);
        obg.setColor(Color.parseColor("#1F2A6B"));
        obg.setStroke(dp(3), Color.parseColor("#F2B705"));
        orb.setBackground(obg);
        orb.setElevation(dp(6));
        orb.setContentDescription(Lang.t(this, "Bas Bolo se boliye", "Talk to Bas Bolo", "Bas Bolo ಜೊತೆ ಮಾತನಾಡಿ"));
        android.widget.ImageView mark = new android.widget.ImageView(this);   // the app's speech-bubble mark
        mark.setImageResource(R.drawable.ic_orb_glyph);
        dot = mark;
        orb.addView(dot, new FrameLayout.LayoutParams(dp(36), dp(36), Gravity.CENTER));
        orb.setOnTouchListener(new Drag());

        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;
        int flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;
        lp = new WindowManager.LayoutParams(orbSize(), orbSize(), type, flags, PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.LEFT;
        clp = new WindowManager.LayoutParams(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
                type, flags, PixelFormat.TRANSLUCENT);
        clp.gravity = Gravity.TOP | Gravity.LEFT;
        android.content.SharedPreferences sp = getSharedPreferences("basbolo", MODE_PRIVATE);
        boolean right = sp.getBoolean("bubbleRight", true);
        lp.x = right ? screenW() - orbSize() - margin() : margin();
        lp.y = sp.getInt("bubbleY", screenH() - orbSize() - dp(240));
    }

    /** Tap = talk, long press = open Bas Bolo, drag = move it anywhere (it then sticks to the nearer edge). */
    private final class Drag implements View.OnTouchListener {
        private float downX, downY;
        private int startX, startY;
        private long downAt;
        private boolean moved;

        @Override
        public boolean onTouch(View v, MotionEvent e) {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    if (snap != null) snap.cancel();
                    downX = e.getRawX(); downY = e.getRawY(); startX = lp.x; startY = lp.y;
                    downAt = e.getEventTime(); moved = false;
                    orb.animate().scaleX(1.08f).scaleY(1.08f).setDuration(90).start();
                    return true;
                case MotionEvent.ACTION_MOVE:
                    float dx = e.getRawX() - downX, dy = e.getRawY() - downY;
                    if (!moved && Math.hypot(dx, dy) > ViewConfiguration.get(BasBoloService.this).getScaledTouchSlop()) moved = true;
                    if (moved && bubbleShown) moveOrb(startX + Math.round(dx), startY + Math.round(dy), false);
                    return true;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    orb.animate().scaleX(1f).scaleY(1f).setDuration(120).start();
                    if (moved) { userMoved = true; movedAt = System.currentTimeMillis(); settle(); return true; }
                    if (e.getActionMasked() == MotionEvent.ACTION_CANCEL) return true;
                    if (e.getEventTime() - downAt > ViewConfiguration.getLongPressTimeout()) openApp();
                    else { MainActivity a = MainActivity.current; if (a != null) a.talkFromBubble(); }
                    return true;
                default:
                    return false;
            }
        }
    }

    private void openApp() {
        startActivity(new Intent(this, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT));
    }
}
