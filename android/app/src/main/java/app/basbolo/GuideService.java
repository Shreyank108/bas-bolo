package app.basbolo;

import android.accessibilityservice.AccessibilityService;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import java.util.List;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import org.json.JSONObject;

/**
 * Rule 2, "where we can't, we walk with you", inside the real shopping apps.
 *
 * Android lets this service see the screens of the apps listed in res/xml/guide_service.xml only
 * (Blinkit, Zepto, Instamart, WhatsApp; never banking or payment apps). It
 *  - reads what is on screen (products, prices, the cart bar, buttons) through {@link ShopScreen},
 *  - tells the conversation (app.js) what changed, as __bbNative.shop(screen) and __bbNative.shopTap(tap),
 *  - draws the haldi ring around the exact button to press ({@link RingView}),
 *  - can type the search for the person, and, only when the person asks ("internet chalu kar do"), switch Wi-Fi or
 *    mobile data on in the internet panel. Nothing else: it never taps inside other apps and never pays.
 * It never reads password/PIN/OTP fields: a screen with one is reported as "secure" and nothing else.
 */
public class GuideService extends AccessibilityService {
    static GuideService instance;

    private final Handler main = new Handler(Looper.getMainLooper());
    private WindowManager wm;
    private RingView ring;
    private ShopScreen last;
    private String lastJson = "";
    private String ringKey;
    private final Runnable snap = this::snapshot;

    @Override
    protected void onServiceConnected() {
        instance = this;
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        ring = new RingView(this);
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE | WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT);
        try { wm.addView(ring, lp); } catch (RuntimeException e) { Log.w(NativeVoice.TAG, "ring overlay failed", e); }
        Log.i(NativeVoice.TAG, "guide service on");
        MainActivity a = MainActivity.current;
        if (a != null) a.onGuideServiceChanged();
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent e) {
        if (e.getEventType() == AccessibilityEvent.TYPE_VIEW_CLICKED) onClicked(e);
        if (e.getEventType() == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) watchCall(e);
        main.removeCallbacks(snap);
        main.postDelayed(snap, 250);
    }

    private void onClicked(AccessibilityEvent e) {
        if (last == null) return;
        AccessibilityNodeInfo src = e.getSource();
        if (src == null) return;
        Rect r = new Rect();
        src.getBoundsInScreen(r);
        String key = last.keyAt(r.centerX(), r.centerY());
        try {
            JSONObject o = new JSONObject();
            o.put("key", key == null ? JSONObject.NULL : key);
            o.put("label", ShopScreen.label(src, 60));
            o.put("onTarget", key != null && key.equals(ringKey));
            emit("shopTap", o.toString());
        } catch (Exception ignored) { }
    }

    private void snapshot() {
        AccessibilityNodeInfo root;
        try { root = getRootInActiveWindow(); } catch (RuntimeException e) { root = null; }
        if (root == null) return;
        CharSequence pkg = root.getPackageName();
        if (pkg == null || "app.basbolo".contentEquals(pkg)) { // our own screens: nothing to read; send the shop again on return
            lastJson = ""; forgetScreen(); return;
        }
        if (isSettings(pkg.toString())) { forgetScreen(); tryNetToggle(root); return; } // settings: only the Wi-Fi / data switch, nothing is read or sent
        last = ShopScreen.read(root, getResources().getDisplayMetrics().heightPixels);
        String json = last.json();
        if (!json.equals(lastJson)) {
            lastJson = json;
            emit("shop", json);
        }
        placeRing();
        BasBoloService s = BasBoloService.instance;
        if (s != null) s.avoid(ringKey == null || last == null ? null : last.rect(ringKey));
    }

    /**
     * WhatsApp's call screen opened (com.whatsapp.calling.ui.VoipActivityV2): the call is really on its way. Told by the
     * window's class, not a button label, so it works in any language and does not depend on catching the tap.
     */
    private boolean inCall;
    private void watchCall(AccessibilityEvent e) {
        CharSequence pkg = e.getPackageName(), cls = e.getClassName();
        if (pkg == null || cls == null || !"com.whatsapp".contentEquals(pkg)) return;
        String c = cls.toString();
        if (!c.startsWith("com.whatsapp")) return; // a dialog or a plain view, not a screen change
        boolean call = c.contains(".calling.") || c.contains("Voip");
        if (call && !inCall) { inCall = true; emit("callUp", "\"whatsapp\""); }
        else if (!call && inCall) {
            inCall = false;
            main.postDelayed(this::readCallResult, 900); // the chat redraws with the new "Video call · …" entry first
        }
    }

    /**
     * The call screen closed. WhatsApp writes the result into the chat: "Video call · No answer" or "Video call · 9 secs".
     * The bottom-most such entry is this call. A duration means they talked; anything else means nobody picked up.
     * (During a video call WhatsApp hides its timer, so this is the reliable moment to tell.)
     */
    private void readCallResult() {
        String status = "";
        try {
            AccessibilityNodeInfo root = getRootInActiveWindow();
            if (root != null && root.getPackageName() != null && "com.whatsapp".contentEquals(root.getPackageName())) {
                List<AccessibilityNodeInfo> subs = root.findAccessibilityNodeInfosByViewId("com.whatsapp:id/call_log_subtitle");
                int lowest = -1;
                Rect r = new Rect();
                for (AccessibilityNodeInfo n : subs) {
                    n.getBoundsInScreen(r);
                    if (r.top > lowest && n.getText() != null) { lowest = r.top; status = n.getText().toString(); }
                }
            }
        } catch (RuntimeException ignored) { }
        String talked = status.isEmpty() ? "null"
                : status.matches("(?is).*\\d+\\s*(sec|min|hr|hour|सेकंड|मिनट|घंटे).*") ? "true" : "false";
        try { emit("callDown", new org.json.JSONObject().put("status", status).put("talked", talked).toString()); }
        catch (org.json.JSONException ignored) { }
    }

    /** Bas Bolo itself came to the front (this service never sees our own screen). */
    void hideWhileAway() { main.post(this::forgetScreen); }

    /** Left the shop / WhatsApp: the ring must not stay floating over another app at the old button's place. */
    private void forgetScreen() {
        last = null;
        if (ring != null) ring.show(null);
    }

    private void placeRing() {
        if (ring == null) return;
        Rect r = ringKey == null || last == null || last.secure ? null : last.rect(ringKey);
        // Safety net: a ring is around ONE button. A ring around a big part of the screen means we picked a container,
        // not a button (12 Dec: the whole Blinkit checkout got circled). Showing it would only confuse, so never draw it.
        if (r != null) {
            android.util.DisplayMetrics dm = getResources().getDisplayMetrics();
            long area = (long) r.width() * r.height(), screen = (long) dm.widthPixels * dm.heightPixels;
            if (r.height() > dm.heightPixels * 0.35 || area > screen / 4) {
                r = null;
            }
        }
        ring.show(r);
    }

    private void emit(String fn, String json) {
        MainActivity a = MainActivity.current;
        if (a != null) a.toPage("window.__bbNative&&__bbNative." + fn + "&&__bbNative." + fn + "(" + json + ")");
    }

    /* =================== called by the conversation (through MainActivity) =================== */

    void ring(String key) {
        main.post(() -> { ringKey = key; placeRing(); snapshot(); });
    }

    /** Rule 1: we type the search for them (the person still taps every button themselves). */
    void typeSearch(String text) {
        main.post(() -> {
            if (last == null || last.searchNode == null) return;
            Bundle b = new Bundle();
            b.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text);
            last.searchNode.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, b);
        });
    }

    /* =================== "internet chalu kar do": the one switch Bas Bolo flips, and only when asked =================== */

    private String netWant;     // "wifi" or "data"
    private long netUntil;

    private static boolean isSettings(String pkg) {
        return pkg.equals("com.android.settings") || pkg.endsWith(".wirelesssettings");
    }

    /** The person asked Bas Bolo to switch the internet on; the internet panel is opening. */
    void netToggle(String which) {
        main.post(() -> { netWant = which; netUntil = android.os.SystemClock.uptimeMillis() + 15000; snapshot(); });
    }

    private void tryNetToggle(AccessibilityNodeInfo root) {
        if (netWant == null) return;
        if (android.os.SystemClock.uptimeMillis() > netUntil) { netWant = null; return; }
        java.util.List<AccessibilityNodeInfo> all = new java.util.ArrayList<>();
        collectAll(root, all, 0);
        for (AccessibilityNodeInfo n : all) {
            CharSequence t = n.getText();
            if (t == null) continue;
            String s = t.toString().toLowerCase(java.util.Locale.ROOT).replaceAll("[^\\p{L}\\p{M}]", "");
            boolean match = "wifi".equals(netWant) ? s.equals("wifi") || s.equals("वाईफ़ाई") || s.equals("वाईफाई")
                    : s.equals("mobiledata") || s.equals("cellulardata") || s.equals("मोबाइलडेटा");
            if (!match) continue;
            // the row the label sits in: the first clickable parent; its switch tells us if it is already on
            AccessibilityNodeInfo row = n;
            for (int up = 0; row != null && !row.isClickable() && up < 6; up++) row = row.getParent();
            if (row == null) return;
            AccessibilityNodeInfo sw = findCheckable(row, 0);
            if (sw == null) { Log.w(NativeVoice.TAG, "net toggle: no switch found, not tapping"); netWant = null; return; }
            if (sw.isChecked()) { netWant = null; return; } // already on: never switch it off
            boolean ok = row.performAction(AccessibilityNodeInfo.ACTION_CLICK);
            if (!ok && sw != null) ok = sw.performAction(AccessibilityNodeInfo.ACTION_CLICK);
            Log.i(NativeVoice.TAG, "net toggle " + netWant + ": " + ok);
            netWant = null;
            return;
        }
    }

    private static void collectAll(AccessibilityNodeInfo n, java.util.List<AccessibilityNodeInfo> out, int depth) {
        if (n == null || depth > 30 || out.size() > 600) return;
        out.add(n);
        for (int i = 0; i < n.getChildCount(); i++) collectAll(n.getChild(i), out, depth + 1);
    }

    /** The row's switch. Some phones (OnePlus) mark it checked but not checkable, so the class and id count too. */
    private static AccessibilityNodeInfo findCheckable(AccessibilityNodeInfo n, int depth) {
        if (n == null || depth > 6) return null;
        CharSequence cls = n.getClassName();
        String id = n.getViewIdResourceName() == null ? "" : n.getViewIdResourceName().toLowerCase(java.util.Locale.ROOT);
        if (n.isCheckable() || (cls != null && cls.toString().contains("Switch")) || id.contains("switch")) return n;
        for (int i = 0; i < n.getChildCount(); i++) {
            AccessibilityNodeInfo f = findCheckable(n.getChild(i), depth + 1);
            if (f != null) return f;
        }
        return null;
    }

    /** Re-read the screen now and send it, even if nothing changed (the conversation asked). */
    void refresh() {
        main.post(() -> { lastJson = ""; snapshot(); });
    }

    @Override
    public void onInterrupt() { }

    @Override
    public void onDestroy() {
        if (ring != null) try { wm.removeView(ring); } catch (RuntimeException ignored) { }
        instance = null;
        MainActivity a = MainActivity.current;
        if (a != null) a.onGuideServiceChanged();
        super.onDestroy();
    }
}
