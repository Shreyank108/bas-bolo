package app.basbolo;

import android.content.Context;
import android.view.View;
import android.webkit.WebView;

/**
 * A WebView that keeps running at full speed while Bas Bolo is minimized.
 * Normally, when the app goes to the background, the WebView marks the page hidden and Chromium stops its
 * timers, so the conversation freezes halfway (e.g. "bas ek minute…" never finishes). While the background
 * service is running, we tell the WebView its window is still visible.
 */
public class AwakeWebView extends WebView {
    public AwakeWebView(Context c) { super(c); }

    @Override
    protected void onWindowVisibilityChanged(int visibility) {
        if (visibility != View.VISIBLE && BasBoloService.instance != null) visibility = View.VISIBLE;
        super.onWindowVisibilityChanged(visibility);
    }
}
