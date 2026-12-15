package com.ghostnshell.mobile

/** Logical dp. Both WindowManager hosts reserve the same space before the first measure. */
internal object TrayMetrics {
    const val TARGET = 48
    const val SPINE = TARGET + 8
    const val HEIGHT = 3 * TARGET + 18
    const val VISION = 2 * TARGET + 18
    const val SETTINGS = 3 * TARGET + 20

    /** On narrow displays neither side may fit. Keep the mascot tappable by moving the
     * drawer above its crown or below its feet, whichever fits closest to its normal anchor. */
    fun topAvoidingShell(
        desiredTop: Int, height: Int, minTop: Int, maxBottom: Int,
        shellTop: Int, shellBottom: Int, gap: Int, overlapsHorizontally: Boolean,
    ): Int {
        val maxTop = (maxBottom - height).coerceAtLeast(minTop)
        val normal = desiredTop.coerceIn(minTop, maxTop)
        if (!overlapsHorizontally) return normal
        val above = shellTop - gap - height
        val below = shellBottom + gap
        return when {
            above >= minTop -> above.coerceAtMost(maxTop)
            below <= maxTop -> below.coerceAtLeast(minTop)
            shellTop - minTop >= maxBottom - shellBottom -> minTop
            else -> maxTop
        }
    }
}
