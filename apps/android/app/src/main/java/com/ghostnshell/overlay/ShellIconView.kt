package com.ghostnshell.overlay

import android.animation.ValueAnimator
import android.content.Context
import android.view.animation.LinearInterpolator
import android.widget.ImageView
import com.ghostnshell.motion.ShellIconMotion

/** Keep one animation clock across drawable replacements when a tray tile changes tint. */
internal class ShellIconView(context: Context, followParent: Boolean = true) : ImageView(context) {
    private var animation: ValueAnimator? = null
    private var active = false
    private var pressed = false
    private var live = false
    private var hoverOnly = false
    private var visible = false
    private var cachedGlyph: OverlayVectorIcons.Glyph? = null
    private var cachedTint = 0
    private var cachedSize = 0

    fun setGlyph(glyph: OverlayVectorIcons.Glyph, tint: Int, size: Int, capturing: Boolean) {
        if (glyph == cachedGlyph && tint == cachedTint && size == cachedSize && capturing == live) return
        cachedGlyph = glyph
        cachedTint = tint
        cachedSize = size
        val eye = glyph == OverlayVectorIcons.Glyph.EYE
        val changed = live != capturing || eye != hoverOnly
        hoverOnly = eye
        live = capturing
        setImageDrawable(OverlayVectorIcons.icon(glyph, tint, size, live))
        if (changed) {
            stopMotion()
            if (live) play()
        }
    }

    init {
        isDuplicateParentStateEnabled = followParent
    }

    override fun drawableStateChanged() {
        super.drawableStateChanged()
        val states = drawableState
        val down = android.R.attr.state_pressed in states
        val next = android.R.attr.state_hovered in states ||
            (!hoverOnly && (down || android.R.attr.state_focused in states))
        val tap = !hoverOnly && down && !pressed
        if (android.R.attr.state_enabled !in states) stopMotion()
        else if (live) play()
        else if (hoverOnly && active && !next) stopMotion()
        else if (tap || (next && !active)) play(restart = tap)
        active = next
        pressed = down
    }

    override fun onVisibilityAggregated(isVisible: Boolean) {
        super.onVisibilityAggregated(isVisible)
        visible = isVisible
        if (!isVisible) stopMotion()
        else if (live) play()
    }

    private fun play(restart: Boolean = false) {
        if (!visible || !isAttachedToWindow || android.R.attr.state_enabled !in drawableState ||
            !ValueAnimator.areAnimatorsEnabled()) return
        if (animation?.isRunning == true && !restart) return
        val clock = animation ?: ValueAnimator.ofInt(0, 10000).apply {
            interpolator = LinearInterpolator()
            addUpdateListener { setImageLevel(it.animatedValue as Int) }
        }.also { animation = it }
        clock.cancel()
        clock.duration = (if (live) ShellIconMotion.LIVE_PERIOD_MS else ShellIconMotion.DURATION_MS).toLong()
        clock.repeatCount = if (live) ValueAnimator.INFINITE else 0
        clock.start()
    }

    private fun stopMotion() {
        animation?.cancel()
        setImageLevel(0)
    }

    override fun onDetachedFromWindow() {
        visible = false
        stopMotion()
        pressed = false
        active = false
        super.onDetachedFromWindow()
    }
}
