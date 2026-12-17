package com.ghostnshell.overlay

import android.content.Context
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.animation.DecelerateInterpolator
import android.widget.LinearLayout
import com.ghostnshell.mobile.shellMotionEnabled
import kotlin.math.abs

/** Drag the message sideways or pull the composer down. An orthogonal scroll,
 * selection gesture or second finger always leaves the conversation intact. */
internal open class ConversationSwipe(
    context: Context,
    private val down: Boolean,
    private val dismiss: () -> Unit,
) : LinearLayout(context) {
    private val dp = resources.displayMetrics.density
    private val slop = ViewConfiguration.get(context).scaledTouchSlop
    private var originX = 0f
    private var originY = 0f
    private var dragging = false
    private var blocked = false
    private var motion = false

    private fun distance(ev: MotionEvent) = if (down) ev.rawY - originY else ev.rawX - originX
    private fun threshold() = if (down) 46f * dp else minOf(width * .32f, 92f * dp)
    protected open fun allowSwipe(ev: MotionEvent) = true

    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        when (ev.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                originX = ev.rawX
                originY = ev.rawY
                dragging = false
                blocked = !allowSwipe(ev)
                motion = shellMotionEnabled()
            }
            MotionEvent.ACTION_POINTER_DOWN -> blocked = true
            MotionEvent.ACTION_MOVE -> if (!blocked && !dragging) {
                val delta = distance(ev)
                val cross = abs(if (down) ev.rawX - originX else ev.rawY - originY)
                if (maxOf(abs(delta), cross) > slop) {
                    blocked = (down && delta < 0) || abs(delta) < cross * 1.35f ||
                        ev.eventTime - ev.downTime > ViewConfiguration.getLongPressTimeout()
                    if (!blocked) {
                        // Cancel the child before taking over so a release can never also send.
                        MotionEvent.obtain(ev).also {
                            it.action = MotionEvent.ACTION_CANCEL
                            super.dispatchTouchEvent(it)
                            it.recycle()
                        }
                        animate().cancel()
                        scaleX = 1f
                        scaleY = 1f
                        translationY = 0f
                        dragging = true
                    }
                }
            }
        }
        if (dragging) {
            val delta = if (down) distance(ev).coerceAtLeast(0f) else distance(ev)
            val progress = (abs(delta) / threshold().coerceAtLeast(1f)).coerceIn(0f, 1f)
            if (motion) {
                if (down) translationY = minOf(delta, 72f * dp) * .58f
                else translationX = delta * .78f
            }
            alpha = 1f - progress * .52f
            if (ev.actionMasked == MotionEvent.ACTION_UP || ev.actionMasked == MotionEvent.ACTION_CANCEL) {
                val commit = !blocked && ev.actionMasked == MotionEvent.ACTION_UP && progress >= 1f
                dragging = false
                if (commit || !motion) resetPull()
                else animate().translationX(0f).translationY(0f).alpha(1f)
                    .setInterpolator(DecelerateInterpolator()).setDuration(165L).start()
                if (commit) dismiss()
            }
            return true
        }
        // A blank part of the card is also a safe place to start a drag.
        return super.dispatchTouchEvent(ev) || ev.actionMasked == MotionEvent.ACTION_DOWN
    }

    private fun resetPull() {
        animate().cancel()
        translationX = 0f
        translationY = 0f
        alpha = 1f
        dragging = false
    }

    override fun onVisibilityChanged(changedView: View, visibility: Int) {
        super.onVisibilityChanged(changedView, visibility)
        if (visibility != View.VISIBLE && dragging) resetPull()
    }
}
