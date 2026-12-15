package com.ghostnshell.overlay

import android.graphics.Bitmap
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalView
import kotlin.math.abs

/** Physical display pixels. IDs identify a particular surface, never its contents. */
internal data class Ledge(val id: String, val left: Float, val right: Float, val top: Float) {
    fun offset(dx: Int, dy: Int) = copy(left = left + dx, right = right + dx, top = top + dy)
}

/** Main-thread only. Foreground app geometry takes precedence over shared pixels. */
internal object ScreenLedges {
    var foreground = false
    val controls = mutableMapOf<String, Ledge>()
    private var shared = emptyList<Ledge>()
    private var serial = 0L
    fun newId() = "control:${++serial}"
    fun visible() = if (foreground) controls.values else shared
    fun clearShare() { shared = emptyList() }

    // Only called from the user's existing live projection callback. No OCR, frame storage
    // or accessibility access. Thin lettering and isolated highlights make poor ledges.
    fun readProjection(bitmap: Bitmap) {
        val w = 128
        val h = (w.toLong() * bitmap.height / bitmap.width).toInt().coerceIn(48, 320)
        val sample = Bitmap.createScaledBitmap(bitmap, w, h, true)
        val pixels = IntArray(w * h)
        sample.getPixels(pixels, 0, w, 0, 0, w, h)
        if (sample !== bitmap) sample.recycle()
        val candidates = findEdges(pixels, w, h)
        val dx = bitmap.width.toFloat() / w
        val dy = bitmap.height.toFloat() / h
        shared = candidates.map { Ledge("share:${it[0]}:${it[1]}:${it[2]}", it[0] * dx, it[1] * dx, it[2] * dy) }
    }

    internal fun findEdges(pixels: IntArray, w: Int, h: Int): List<IntArray> {
        val lines = mutableListOf<IntArray>()
        fun contrast(a: Int, b: Int): Int = maxOf(abs((a shr 16 and 255) - (b shr 16 and 255)),
            abs((a shr 8 and 255) - (b shr 8 and 255)), abs((a and 255) - (b and 255)))
        for (y in h / 10 until h - maxOf(h / 14, 4)) {
            var start = -1
            for (x in 0..w) {
                val i = y * w + x
                val edge = x < w && contrast(pixels[i - w], pixels[i]) >= 26 &&
                    contrast(pixels[i - w], pixels[i + w * 2]) >= 26 &&
                    contrast(pixels[i], pixels[i + w * 2]) < 20
                if (edge) {
                    if (start < 0) start = x
                } else if (start >= 0) {
                    if (x - start >= w / 5 && lines.none { abs(y - it[2]) < 5 && x > it[0] && start < it[1] }) {
                        lines.add(intArrayOf(start, x, y))
                        if (lines.size == 16) return lines
                    }
                    start = -1
                }
            }
        }
        return lines
    }
}

/** Register only fully exposed top edges. A disposed or scrolled-off control releases its rider. */
internal fun Modifier.shellLedge() = composed {
    val view = LocalView.current
    val id = remember { ScreenLedges.newId() }
    val location = remember { IntArray(2) }
    DisposableEffect(id) { onDispose { ScreenLedges.controls.remove(id) } }
    onGloballyPositioned { layout ->
        val rect = layout.boundsInWindow()
        if (rect.width < 1 || rect.height < 1 || rect.top > layout.localToWindow(androidx.compose.ui.geometry.Offset.Zero).y + 1f) {
            ScreenLedges.controls.remove(id)
        } else {
            view.rootView.getLocationOnScreen(location)
            ScreenLedges.controls[id] = Ledge(id, rect.left, rect.right, rect.top).offset(location[0], location[1])
        }
    }
}
