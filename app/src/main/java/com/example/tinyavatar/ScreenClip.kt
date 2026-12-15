package com.example.tinyavatar

import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive

/** Time the eight seconds from the first usable frame. Never substitute a
 * duplicate for a missing frame or extend the clip by the cost of drawing. */
internal suspend fun <T : Any> sampleScreenClip(
    elapsedMs: () -> Long,
    capture: suspend () -> T?,
    onFrame: (index: Int, frame: T) -> Unit,
): Boolean {
    var start = 0L
    repeat(4) { index ->
        if (index > 0) delay(start + 8000L * index / 3 - elapsedMs())
        currentCoroutineContext().ensureActive()
        val frame = capture() ?: return false
        if (index == 0) start = elapsedMs()
        onFrame(index, frame)
    }
    return true
}
