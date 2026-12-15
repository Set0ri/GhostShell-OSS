package com.ghostnshell.mobile

import kotlin.math.abs
import kotlin.math.roundToInt

/** The visual default is 60% of the previous 36 dp. The touch target and scale for saved sizes stay fixed. */
internal object ShellSizing {
    const val REFERENCE = .50f
    const val DEFAULT = .18f
    const val TOUCH_DP = 48
    const val CELL_DP = 120

    val presets = listOf(DEFAULT, .30f, REFERENCE, .725f)
    fun percent(scale: Float) = "${(scale / REFERENCE * 100).roundToInt()}%"
    fun dp(scale: Float) = (scale * CELL_DP).roundToInt()
    fun nextIndex(scale: Float): Int {
        val closest = presets.indices.minByOrNull { abs(presets[it] - scale) } ?: 0
        return (closest + 1) % presets.size
    }
}
