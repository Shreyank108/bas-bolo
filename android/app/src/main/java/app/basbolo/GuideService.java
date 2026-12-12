package app.basbolo;

import android.accessibilityservice.AccessibilityService;
import android.graphics.PixelFormat;
import android.graphics.Rect;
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
 *  - can type the search for the person (the only thing it ever "does"; it never taps or pays).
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
        if (pkg == null || "app.basbolo".contentEquals(pkg)) { lastJson = ""; return; } // our own screens: nothing to read; send the shop again on return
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

    private void placeRing() {
        if (ring == null) return;
        Rect r = ringKey == null || last == null || last.secure ? null : last.rect(ringKey);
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
