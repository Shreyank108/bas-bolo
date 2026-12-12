package app.basbolo;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.view.View;

/** The haldi ring around the button to press, drawn over the other app. It never takes touches. */
final class RingView extends View {
    private final Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint glow = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF box = new RectF();
    private final int[] here = new int[2];
    private Rect target;
    private float pulse;
    private final ValueAnimator anim = ValueAnimator.ofFloat(0f, 1f);

    RingView(Context c) {
        super(c);
        float d = c.getResources().getDisplayMetrics().density;
        ring.setStyle(Paint.Style.STROKE);
        ring.setStrokeWidth(5 * d);
        ring.setColor(Color.parseColor("#F2B705"));
        glow.setStyle(Paint.Style.STROKE);
        glow.setColor(Color.parseColor("#F2B705"));
        anim.setDuration(1100);
        anim.setRepeatCount(ValueAnimator.INFINITE);
        anim.addUpdateListener(a -> { pulse = (float) a.getAnimatedValue(); invalidate(); });
    }

    void show(Rect r) {
        if (r == null || r.isEmpty()) {
            target = null;
            anim.cancel();
            invalidate();
            return;
        }
        target = new Rect(r);
        if (!anim.isRunning()) anim.start();
        invalidate();
    }

    @Override
    protected void onDraw(Canvas c) {
        if (target == null) return;
        getLocationOnScreen(here);
        float d = getResources().getDisplayMetrics().density;
        float pad = 8 * d;
        box.set(target.left - here[0] - pad, target.top - here[1] - pad, target.right - here[0] + pad, target.bottom - here[1] + pad);
        float radius = Math.min(box.height(), box.width()) / 2f;
        float spread = pulse * 16 * d;
        glow.setStrokeWidth(4 * d + spread);
        glow.setAlpha((int) (140 * (1 - pulse)));
        c.drawRoundRect(box, radius, radius, glow);
        c.drawRoundRect(box, radius, radius, ring);
    }
}
