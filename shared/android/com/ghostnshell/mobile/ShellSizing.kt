package com.ghostnshell.mobile

import kotlin.math.abs
import kotlin.math.roundToInt

/** 87 px on the 420 dpi reference phone. Scale with display density and preserve saved sizes. */
internal object ShellSizing {
    const val REFERENCE = .50f
    const val TINY = .18f
    const val TOUCH_DP = 48
    const val CELL_DP = 120

    const val DEFAULT = 87f / (CELL_DP * (420f / 160f))
    val presets = listOf(TINY, DEFAULT, REFERENCE, .725f)
    fun percent(scale: Float) = "${(scale / REFERENCE * 100).roundToInt()}%"
    fun dp(scale: Float) = (scale * CELL_DP).roundToInt()
    fun nextIndex(scale: Float): Int {
        val closest = presets.indices.minByOrNull { abs(presets[it] - scale) } ?: 0
        return (closest + 1) % presets.size
    }
}
