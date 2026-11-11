package com.example.ui.components.icons

import android.graphics.Canvas as NativeCanvas
import android.graphics.Color as NativeColor
import android.graphics.Paint as NativePaint
import android.graphics.Path as NativePath
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asComposePath
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.core.graphics.PathParser

/**
 * Authentic GhostShell Bezier Vector Geometry parsed from canonical `assets/brand/svg/ghostshell-mark.svg`.
 * Provides 100% exact vector paths for Shell (#cockpit, #body-band, #body, #shoulder-pads, #arms, #legs)
 * and Ghost Pilot (#ghost-body, #ghost-eyes).
 *
 * ViewBox: 0 0 1038.69 1000 (aspect ratio: 1.03869 : 1)
 * Zero heap allocations during animation frames via lazy singletons.
 */
object GhostShellVectorPaths {
    const val VB_WIDTH = 1038.69f
    const val VB_HEIGHT = 1000f

    // Shell Reference
    const val SHELL_CENTER_X = 519.34f
    const val SHELL_CENTER_Y = 592.6f
    const val SHELL_HEIGHT = 814.8f

    // Ghost Reference
    const val GHOST_CENTER_X = 519.34f
    const val GHOST_CENTER_Y = 187.16f
    const val GHOST_OFFSET_Y_FROM_SHELL = 405.44f // 592.6f - 187.16f

    // Ghost Eyes Reference Centers
    const val LEFT_EYE_X = 465.59f
    const val LEFT_EYE_Y = 149.24f
    const val RIGHT_EYE_X = 573.10f
    const val RIGHT_EYE_Y = 149.24f

    // Canonical Brand Colors
    val ColorCockpit = Color(0xFF28292D)
    val ColorBand = Color(0xFF338F78)
    val ColorShell = Color(0xFF37B396)
    val ColorGhostBody = Color(0xFFFEFEFE)
    val ColorGhostEyes = Color(0xFF28292D)
    val ColorDormantShell = Color(0xFF2D453E)
    val ColorDormantBand = Color(0xFF223530)

    // Raw SVG Path Data Strings from ghostshell-mark.svg
    const val COCKPIT_PATH =
        "M764.68 293.69C764.68 337.97 710.37 376.35 631.03 395.24L631.03 428.69C631.03 490.38 581.03 540.38 519.34 540.38C457.66 540.38 407.66 490.38 407.66 428.69L407.66 395.24C328.31 376.35 274.01 337.97 274.01 293.69C274.01 262.69 300.64 234.58 343.84 214.02L343.84 219.75C387.62 198.49 450.05 185.2 519.34 185.2C588.64 185.2 651.07 198.49 694.85 219.75L694.85 214.02C738.05 234.58 764.68 262.69 764.68 293.69Z"

    const val BODY_BAND_PATH =
        "M837.72 591.03C847.48 699.67 791.76 805.11 691.82 864.46C586.72 926.87 451.97 926.87 346.87 864.46C246.93 805.11 191.21 699.67 200.97 591.03C214.49 742.86 351.87 862.17 519.34 862.17C686.82 862.17 824.2 742.86 837.72 591.03Z"

    const val BODY_PATH =
        "M792.44 290.3L835.68 574.19C836.69 580.83 837.45 587.46 837.97 594.08C826.05 747.37 687.95 868.31 519.34 868.31C350.74 868.31 212.63 747.37 200.71 594.08C201.23 587.46 202 580.83 203.01 574.19L246.25 290.3C252.59 248.62 289.33 212.08 343.84 187.05L343.84 219.75C303.94 239.13 279.53 265.12 279.53 293.69C279.53 333.9 327.87 368.99 399.68 387.73L399.68 388.15C400.54 388.15 401.38 388.23 402.2 388.38Q402.98 388.58 403.76 388.78C409.23 390.51 413.18 395.61 413.18 401.65L413.18 428.69C413.18 487.33 460.71 534.86 519.34 534.86C577.98 534.86 625.51 487.33 625.51 428.69L625.51 401.65C625.51 395.61 629.46 390.51 634.92 388.78Q635.71 388.58 636.49 388.38C637.31 388.23 638.15 388.15 639.01 388.15L639.01 387.73C710.82 368.99 759.16 333.9 759.16 293.69C759.16 265.12 734.75 239.13 694.85 219.75L694.85 187.05C749.36 212.08 786.09 248.62 792.44 290.3Z"

    const val SHOULDER_PADS_PATH =
        "M206.23 360.12C163.61 353.63 123.8 382.92 117.31 425.53C110.82 468.15 140.11 507.96 182.73 514.45ZM832.46 360.12C875.07 353.63 914.88 382.92 921.38 425.53C927.87 468.15 898.58 507.96 855.96 514.45Z"

    const val ARMS_PATH =
        "M179.95 541.96L140.08 674.27C134.25 673.41 128.15 673.67 122.07 675.22C97.51 681.47 82.67 706.45 88.93 731.01L96.98 762.63C97.98 766.57 99.47 770.26 101.36 773.65C96.34 796.7 75.82 813.97 51.26 813.97C22.95 813.97 0 791.01 0 762.7C0 760.4 0.15 758.13 0.45 755.9C11.89 659.79 46.98 568.16 102.39 489.15C118.26 517.26 146.62 537.38 179.95 541.96ZM112.71 724.95C109.81 713.53 116.71 701.91 128.13 699C139.55 696.09 151.17 703 154.08 714.42L162.13 746.03C165.04 757.46 158.14 769.07 146.71 771.98C135.29 774.89 123.67 767.99 120.77 756.57ZM858.74 541.96L898.61 674.27C904.44 673.41 910.54 673.67 916.62 675.22C941.18 681.47 956.02 706.45 949.76 731.01L941.71 762.63C940.71 766.57 939.22 770.26 937.33 773.65C942.35 796.7 962.87 813.97 987.42 813.97C1015.74 813.97 1038.69 791.01 1038.69 762.7C1038.69 760.4 1038.54 758.13 1038.24 755.9C1026.8 659.79 991.71 568.16 936.3 489.15C920.43 517.26 892.06 537.38 858.74 541.96ZM925.97 724.95C928.88 713.53 921.98 701.91 910.56 699C899.14 696.09 887.52 703 884.61 714.42L876.56 746.03C873.65 757.46 880.55 769.07 891.97 771.98C903.4 774.89 915.01 767.99 917.92 756.57Z"

    const val LEGS_PATH =
        "M286.77 855.55C300.7 867.26 315.76 878.01 331.88 887.65C360.93 905.02 392.07 917.98 424.23 926.51L424.23 927.83L411.08 966.13C403.98 986.78 384.34 1000.47 362.51 999.99C340.68 999.5 321.67 984.95 315.5 964L286.77 866.47L286.77 855.55ZM751.92 855.55C737.99 867.26 722.93 878.01 706.81 887.65C677.76 905.02 646.62 917.98 614.46 926.51L614.46 927.83L627.61 966.13C634.71 986.78 654.35 1000.47 676.18 999.99C698.01 999.5 717.02 984.95 723.19 964L751.92 866.47L751.92 855.55Z"

    const val GHOST_BODY_PATH =
        "M371.46 147.89C371.46 66.21 437.67 0 519.34 0C601.02 0 667.23 66.21 667.23 147.89L667.23 322.78C667.23 337.69 656.52 349.78 643.3 349.78C615.07 349.78 615.07 312.96 586.85 312.96C553.09 312.96 553.09 374.32 519.34 374.32C485.59 374.32 485.59 312.96 451.84 312.96C423.62 312.96 423.62 349.78 395.39 349.78C382.17 349.78 371.46 337.69 371.46 322.78Z"

    const val GHOST_EYES_PATH =
        "M444.11 134.7C444.11 122.83 453.73 113.22 465.59 113.22C477.45 113.22 487.07 122.83 487.07 134.7L487.07 163.78C487.07 175.64 477.45 185.26 465.59 185.26C453.73 185.26 444.11 175.64 444.11 163.78ZM551.62 134.7C551.62 122.83 561.24 113.22 573.1 113.22C584.96 113.22 594.58 122.83 594.58 134.7L594.58 163.78C594.58 175.64 584.96 185.26 573.1 185.26C561.24 185.26 551.62 175.64 551.62 163.78Z"

    const val GHOST_LEFT_EYE_PATH =
        "M444.11 134.7C444.11 122.83 453.73 113.22 465.59 113.22C477.45 113.22 487.07 122.83 487.07 134.7L487.07 163.78C487.07 175.64 477.45 185.26 465.59 185.26C453.73 185.26 444.11 175.64 444.11 163.78Z"

    const val GHOST_RIGHT_EYE_PATH =
        "M551.62 134.7C551.62 122.83 561.24 113.22 573.1 113.22C584.96 113.22 594.58 122.83 594.58 134.7L594.58 163.78C594.58 175.64 584.96 185.26 573.1 185.26C561.24 185.26 551.62 175.64 551.62 163.78Z"

    // Cached Compose Paths
    val cockpitPath: Path by lazy { PathParser.createPathFromPathData(COCKPIT_PATH).asComposePath() }
    val bodyBandPath: Path by lazy { PathParser.createPathFromPathData(BODY_BAND_PATH).asComposePath() }
    val bodyPath: Path by lazy { PathParser.createPathFromPathData(BODY_PATH).asComposePath() }
    val shoulderPadsPath: Path by lazy { PathParser.createPathFromPathData(SHOULDER_PADS_PATH).asComposePath() }
    val armsPath: Path by lazy { PathParser.createPathFromPathData(ARMS_PATH).asComposePath() }
    val legsPath: Path by lazy { PathParser.createPathFromPathData(LEGS_PATH).asComposePath() }
    val ghostBodyPath: Path by lazy { PathParser.createPathFromPathData(GHOST_BODY_PATH).asComposePath() }
    val ghostEyesPath: Path by lazy { PathParser.createPathFromPathData(GHOST_EYES_PATH).asComposePath() }
    val ghostLeftEyePath: Path by lazy { PathParser.createPathFromPathData(GHOST_LEFT_EYE_PATH).asComposePath() }
    val ghostRightEyePath: Path by lazy { PathParser.createPathFromPathData(GHOST_RIGHT_EYE_PATH).asComposePath() }

    // Canonical Shell UI Rig L1a Standalone Notification Bubble Silhouette (28x27 ViewBox)
    const val L1A_BUBBLE_VB_WIDTH = 28f
    const val L1A_BUBBLE_VB_HEIGHT = 27f
    const val L1A_BUBBLE_SILHOUETTE_PATH =
        "M 14 2 C 20.8 2 25.5 5.8 25.5 11.2 C 25.5 15.8 21.6 19.5 16.4 20.2 L 14.6 24.1 C 14.35 24.65 13.65 24.65 13.4 24.1 L 11.6 20.2 C 6.4 19.5 2.5 15.8 2.5 11.2 C 2.5 5.8 7.2 2 14 2 Z"
    val l1aBubbleSilhouettePath: Path by lazy {
        PathParser.createPathFromPathData(L1A_BUBBLE_SILHOUETTE_PATH).asComposePath()
    }

    // Canonical Shell UI Rig L1b 3-Glyph Zzz Sleep Wave (34x30 ViewBox)
    const val ZZZ_WAVE_VB_WIDTH = 34f
    const val ZZZ_WAVE_VB_HEIGHT = 30f
    const val ZZZ_GLYPH_1_PATH = "M 4.5 21.2 H 9.8 L 4.5 26.5 H 10.0"
    const val ZZZ_GLYPH_2_PATH = "M 12.2 13.0 H 19.0 L 12.2 20.0 H 19.3"
    const val ZZZ_GLYPH_3_PATH = "M 21.0 3.6 H 29.8 L 21.0 12.6 H 30.2"
    val zzzGlyph1Path: Path by lazy { PathParser.createPathFromPathData(ZZZ_GLYPH_1_PATH).asComposePath() }
    val zzzGlyph2Path: Path by lazy { PathParser.createPathFromPathData(ZZZ_GLYPH_2_PATH).asComposePath() }
    val zzzGlyph3Path: Path by lazy { PathParser.createPathFromPathData(ZZZ_GLYPH_3_PATH).asComposePath() }

    // Canonical L2 Speech Bubble Organic Quadratic Beak (18x8 ViewBox)
    const val SPEECH_BEAK_VB_WIDTH = 18f
    const val SPEECH_BEAK_VB_HEIGHT = 8f
    const val SPEECH_BEAK_DOWN_PATH = "M 2 0 Q 9 8 16 0 Z"
    const val SPEECH_BEAK_UP_PATH = "M 2 8 Q 9 0 16 8 Z"
    val speechBeakDownPath: Path by lazy { PathParser.createPathFromPathData(SPEECH_BEAK_DOWN_PATH).asComposePath() }
    val speechBeakUpPath: Path by lazy { PathParser.createPathFromPathData(SPEECH_BEAK_UP_PATH).asComposePath() }

    // Cached Native Android Paths (for WindowManager / Overlay Views)
    val cockpitNative: NativePath by lazy { PathParser.createPathFromPathData(COCKPIT_PATH) }
    val bodyBandNative: NativePath by lazy { PathParser.createPathFromPathData(BODY_BAND_PATH) }
    val bodyNative: NativePath by lazy { PathParser.createPathFromPathData(BODY_PATH) }
    val shoulderPadsNative: NativePath by lazy { PathParser.createPathFromPathData(SHOULDER_PADS_PATH) }
    val armsNative: NativePath by lazy { PathParser.createPathFromPathData(ARMS_PATH) }
    val legsNative: NativePath by lazy { PathParser.createPathFromPathData(LEGS_PATH) }
    val ghostBodyNative: NativePath by lazy { PathParser.createPathFromPathData(GHOST_BODY_PATH) }
    val ghostEyesNative: NativePath by lazy { PathParser.createPathFromPathData(GHOST_EYES_PATH) }

    // Cached Native Paints
    val nativeDarkPaint: NativePaint by lazy {
        NativePaint(NativePaint.ANTI_ALIAS_FLAG).apply {
            color = NativeColor.rgb(40, 41, 45)
            style = NativePaint.Style.FILL
        }
    }
    val nativeBandPaint: NativePaint by lazy {
        NativePaint(NativePaint.ANTI_ALIAS_FLAG).apply {
            color = NativeColor.rgb(51, 143, 120)
            style = NativePaint.Style.FILL
        }
    }
    val nativeShellPaint: NativePaint by lazy {
        NativePaint(NativePaint.ANTI_ALIAS_FLAG).apply {
            color = NativeColor.rgb(55, 179, 150)
            style = NativePaint.Style.FILL
        }
    }
    val nativeGhostPaint: NativePaint by lazy {
        NativePaint(NativePaint.ANTI_ALIAS_FLAG).apply {
            color = NativeColor.rgb(254, 254, 254)
            style = NativePaint.Style.FILL
        }
    }

    // Reusable Compose DrawScope Helpers
    fun DrawScope.drawShellMech(
        cx: Float,
        cy: Float,
        scale: Float,
        shellColor: Color = ColorShell,
        bandColor: Color = ColorBand,
        cockpitColor: Color = ColorCockpit,
    ) {
        withTransform({
            translate(left = cx, top = cy)
            scale(scaleX = scale, scaleY = scale, pivot = Offset.Zero)
            translate(left = -SHELL_CENTER_X, top = -SHELL_CENTER_Y)
        }) {
            drawPath(cockpitPath, cockpitColor)
            drawPath(bodyBandPath, bandColor)
            drawPath(bodyPath, shellColor)
            drawPath(shoulderPadsPath, shellColor)
            drawPath(armsPath, shellColor)
            drawPath(legsPath, shellColor)
        }
    }

    fun DrawScope.drawGhostPilot(
        gx: Float,
        gy: Float,
        scale: Float,
        ghostColor: Color = ColorGhostBody,
        eyesColor: Color = ColorGhostEyes,
        eyesScale: Float = 1.0f,
    ) {
        withTransform({
            translate(left = gx, top = gy)
            scale(scaleX = scale, scaleY = scale, pivot = Offset.Zero)
            translate(left = -GHOST_CENTER_X, top = -GHOST_CENTER_Y)
        }) {
            drawPath(ghostBodyPath, ghostColor)
            if (eyesScale != 1.0f) {
                withTransform({
                    scale(scaleX = eyesScale, scaleY = eyesScale, pivot = Offset(LEFT_EYE_X, LEFT_EYE_Y))
                }) {
                    drawPath(ghostLeftEyePath, eyesColor)
                }
                withTransform({
                    scale(scaleX = eyesScale, scaleY = eyesScale, pivot = Offset(RIGHT_EYE_X, RIGHT_EYE_Y))
                }) {
                    drawPath(ghostRightEyePath, eyesColor)
                }
            } else {
                drawPath(ghostEyesPath, eyesColor)
            }
        }
    }

    fun DrawScope.drawFullMark(
        left: Float,
        top: Float,
        scale: Float,
        shellColor: Color = ColorShell,
        bandColor: Color = ColorBand,
        cockpitColor: Color = ColorCockpit,
        ghostColor: Color = ColorGhostBody,
        eyesColor: Color = ColorGhostEyes,
    ) {
        withTransform({
            translate(left = left, top = top)
            scale(scaleX = scale, scaleY = scale, pivot = Offset.Zero)
        }) {
            drawPath(cockpitPath, cockpitColor)
            drawPath(bodyBandPath, bandColor)
            drawPath(bodyPath, shellColor)
            drawPath(shoulderPadsPath, shellColor)
            drawPath(armsPath, shellColor)
            drawPath(legsPath, shellColor)
            drawPath(ghostBodyPath, ghostColor)
            drawPath(ghostEyesPath, eyesColor)
        }
    }

    // Native Canvas Draw Helper
    fun drawFullMarkNative(
        canvas: NativeCanvas,
        cx: Float,
        cy: Float,
        targetSize: Float,
    ) {
        val scale = targetSize / VB_WIDTH
        val ox = cx - (VB_WIDTH * scale) / 2f
        val oy = cy - (VB_HEIGHT * scale) / 2f

        canvas.save()
        canvas.translate(ox, oy)
        canvas.scale(scale, scale)
        canvas.drawPath(cockpitNative, nativeDarkPaint)
        canvas.drawPath(bodyBandNative, nativeBandPaint)
        canvas.drawPath(bodyNative, nativeShellPaint)
        canvas.drawPath(shoulderPadsNative, nativeShellPaint)
        canvas.drawPath(armsNative, nativeShellPaint)
        canvas.drawPath(legsNative, nativeShellPaint)
        canvas.drawPath(ghostBodyNative, nativeGhostPaint)
        canvas.drawPath(ghostEyesNative, nativeDarkPaint)
        canvas.restore()
    }
}
