package com.example.ui.components.overlay

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.tinyavatar.debugBounds
import com.example.ui.components.icons.GhostShellVectorPaths
import kotlin.math.PI
import kotlin.math.sin

/**
 * MascotSnoozePill (Shell UI Rig L1b — Borderless 3-Glyph Floating Vector `Zzz` Wave).
 *
 * 1:1 parity with `GhostNShell 2.0/apps/shell_ui_rig/public/js/stage_app.js` & `shell_chrome.css`:
 *  - Renders pure borderless 3-glyph `Zzz` vector wave (`34x30.dp`) above the sleeping shell's crown
 *  - Active for `4800ms` after entering Snooze, fading out smoothly over the final `750ms`, then hidden
 *  - Zero background capsule, zero borders, zero raw text
 */
@Composable
fun MascotSnoozePill(
    visible: Boolean,
    onTapWakeUp: () -> Unit,
    theme: CompanionTheme,
    mascotLeftDp: Dp,
    mascotTopDp: Dp,
    mascotSizeDp: Dp,
    headCrownOffsetDp: Dp = 0.dp,
    fadeAlpha: Float = 1f,
    isTelemetryEnabled: Boolean = false,
    modifier: Modifier = Modifier
) {
    val targetAlpha = if (visible) fadeAlpha.coerceIn(0f, 1f) else 0f
    val masterAlpha by animateFloatAsState(
        targetValue = targetAlpha,
        animationSpec = tween(durationMillis = if (visible) 260 else OverlayGeometry.SNOOZE_ZZZ_FADEOUT_MS.toInt()),
        label = "zzz_master_alpha"
    )

    if (!visible && masterAlpha <= 0.01f) return

    val waveWidthDp = OverlayGeometry.SnoozePillWidth // 34.dp
    val waveHeightDp = OverlayGeometry.SnoozePillHeight // 30.dp
    val waveLeftDp = (mascotLeftDp + mascotSizeDp * 0.46f).coerceAtLeast(2.dp)
    val crownTopDp = mascotTopDp + headCrownOffsetDp
    val waveTopDp = (crownTopDp - waveHeightDp + 2.dp).coerceAtLeast(1.dp)

    val infiniteTransition = rememberInfiniteTransition(label = "zzz_sleep_wave")
    val phaseRad by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = (2.0 * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2600, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "zzz_phase"
    )
    val gentleDriftY by infiniteTransition.animateFloat(
        initialValue = 1.5f,
        targetValue = -2.5f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "zzz_drift"
    )

    val glyphColor = when (theme) {
        CompanionTheme.GOOGLE_LIGHT -> Color(0xFF4F46E5)
        CompanionTheme.GOOGLE_DARK -> Color(0xFFA5B4FC)
        CompanionTheme.NEON_COSMOS -> Color(0xFFC4B5FD)
    }

    Canvas(
        modifier = modifier
            .offset(x = waveLeftDp, y = waveTopDp + gentleDriftY.dp)
            .size(width = waveWidthDp, height = waveHeightDp)
            .graphicsLayer { alpha = masterAlpha }
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onTapWakeUp
            )
            .debugBounds(isTelemetryEnabled, "Zzz Wave", Color.Yellow)
    ) {
        val sx = size.width / GhostShellVectorPaths.ZZZ_WAVE_VB_WIDTH
        val sy = size.height / GhostShellVectorPaths.ZZZ_WAVE_VB_HEIGHT

        val glyphs = listOf(
            Triple(GhostShellVectorPaths.zzzGlyph1Path, 1.75f, 0f),
            Triple(GhostShellVectorPaths.zzzGlyph2Path, 1.95f, 1.06f),
            Triple(GhostShellVectorPaths.zzzGlyph3Path, 2.15f, 2.12f)
        )

        glyphs.forEach { (glyphPath, strokeVb, offsetRad) ->
            val w = (sin(phaseRad - offsetRad) + 1f) * 0.5f
            val localAlpha = (0.32f + 0.68f * w) * masterAlpha
            val dy = (1f - w) * 2.2f - w * 1.8f

            withTransform({
                translate(left = 0f, top = dy * sy)
                scale(scaleX = sx, scaleY = sy, pivot = Offset.Zero)
            }) {
                // Soft ambient shadow stroke for legibility over any wallpaper
                drawPath(
                    path = glyphPath,
                    color = Color.Black.copy(alpha = localAlpha * 0.35f),
                    style = Stroke(
                        width = strokeVb + 1.1f,
                        cap = StrokeCap.Round,
                        join = StrokeJoin.Round
                    )
                )
                drawPath(
                    path = glyphPath,
                    color = glyphColor.copy(alpha = localAlpha),
                    style = Stroke(
                        width = strokeVb,
                        cap = StrokeCap.Round,
                        join = StrokeJoin.Round
                    )
                )
            }
        }
    }
}
