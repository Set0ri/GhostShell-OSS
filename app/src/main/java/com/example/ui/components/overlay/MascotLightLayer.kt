package com.example.ui.components.overlay

import android.provider.Settings
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.example.ui.components.AvatarState

/** Shadow core colour, matching desktop `.shimeji-contact-shadow` rgba(12, 10, 24). */
private val SHADOW_INK = Color(0xFF0C0A18)

/** Platforms can't screen-blend across windows, so profile glows run at reduced alpha on Android. */
private const val ANDROID_GLOW_ALPHA = 0.6f

private fun rgb(c: Int, alpha: Float): Color =
    Color(red = (c shr 16) and 0xFF, green = (c shr 8) and 0xFF, blue = c and 0xFF, alpha = (alpha.coerceIn(0f, 1f) * 255).toInt())

@Composable
private fun reducedMotion(): Boolean {
    val context = LocalContext.current
    return remember(context) {
        Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
    }
}

/**
 * Lighting drawn BEHIND the sprite: light pool + contact shadow at the feet, then the breathing
 * signature aura. Size it identically to [com.example.ui.components.AvatarSprite].
 */
@Composable
fun MascotLightBackdrop(
    profile: CompanionLighting.LightProfile?,
    heightAboveFloorPx: Float,
    groundCompensationPx: Float,
    state: AvatarState,
    isDragging: Boolean,
    isSnoozed: Boolean,
    modifier: Modifier = Modifier
) {
    val still = reducedMotion()
    val period = CompanionLighting.breathPeriodMs(state, isSnoozed)
    val breath by rememberInfiniteTransition(label = "auraBreath").animateFloat(
        initialValue = 0f,
        targetValue = if (still) 0f else 1f,
        animationSpec = infiniteRepeatable(tween(period / 2, easing = FastOutSlowInEasing), RepeatMode.Reverse),
        label = "auraBreathValue"
    )
    val auraLevel = CompanionLighting.auraLevel(state, isDragging, isSnoozed)
    val footprint = CompanionLighting.footprintFor(state, isSnoozed)

    Canvas(modifier = modifier) {
        val s = size.width
        val shadow = CompanionLighting.contactShadow(heightAboveFloorPx, s, footprint)
        // Counter the gait bob so the shadow stays planted while the body bounces.
        val footY = s * CompanionLighting.FOOT_LINE_RATIO - groundCompensationPx
        val cx = s / 2f

        if (profile != null) {
            val po = CompanionLighting.poolOpacity(shadow, auraLevel) * ANDROID_GLOW_ALPHA
            if (po > CompanionLighting.SHADOW_MIN_OPACITY) {
                drawSoftEllipse(
                    center = Offset(cx, footY),
                    width = shadow.width * CompanionLighting.POOL_WIDTH_MUL,
                    height = shadow.height * CompanionLighting.POOL_HEIGHT_MUL,
                    inner = rgb(profile.auraRgb, 0.55f * po),
                    mid = rgb(profile.auraRgb, 0.25f * po)
                )
            }
        }
        if (shadow.visible) {
            // Umbra/penumbra split mirroring desktop .shadow-core / .shadow-penumbra (inset -30% -18%):
            // sharp near the floor, diffuse as she rises.
            drawSoftEllipse(
                center = Offset(cx, footY),
                width = shadow.width * 1.36f,
                height = shadow.height * 1.6f,
                inner = SHADOW_INK.copy(alpha = 0.5f * shadow.opacity * (1f - 0.5f * shadow.k)),
                mid = SHADOW_INK.copy(alpha = 0.22f * shadow.opacity * (1f - 0.5f * shadow.k))
            )
            drawSoftEllipse(
                center = Offset(cx, footY),
                width = shadow.width,
                height = shadow.height,
                inner = SHADOW_INK.copy(alpha = 0.95f * shadow.opacity * shadow.k),
                mid = SHADOW_INK.copy(alpha = 0.6f * shadow.opacity * shadow.k)
            )
        }
        if (profile != null) {
            val pulse = 0.94f + 0.10f * breath
            val alpha = 0.55f * auraLevel * (0.9f + 0.22f * breath) * ANDROID_GLOW_ALPHA
            val r = s * 0.48f * pulse
            drawCircle(
                brush = Brush.radialGradient(
                    0f to rgb(profile.auraRgb, 0.34f * alpha),
                    0.55f to rgb(profile.auraRgb, 0.12f * alpha),
                    1f to rgb(profile.auraRgb, 0f),
                    center = Offset(cx, s * 0.56f),
                    radius = r
                ),
                radius = r,
                center = Offset(cx, s * 0.56f)
            )
        }
    }
}

/** Ambient 4-point sparkles drawn IN FRONT of the sprite for profiled characters. */
@Composable
fun MascotLightMotes(
    profile: CompanionLighting.LightProfile?,
    state: AvatarState,
    isSnoozed: Boolean,
    modifier: Modifier = Modifier
) {
    if (profile == null || profile.motes <= 0 || reducedMotion()) return
    val cycleMs = when {
        isSnoozed -> 8000
        state == AvatarState.CHEERING -> 1800
        else -> 4400
    }
    val clock by rememberInfiniteTransition(label = "motes").animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(cycleMs, easing = LinearEasing), RepeatMode.Restart),
        label = "motesClock"
    )
    val starPath = remember { Path() }
    Canvas(modifier = modifier) {
        val s = size.width
        val rise = 64.dp.toPx() * (s / 120.dp.toPx())
        for (i in 0 until profile.motes) {
            // Same deterministic golden-ratio spread and staggering as desktop.
            val t = (i * 0.618034f) % 1f
            val phase = (clock + i * 1.37f / (cycleMs / 1000f)) % 1f
            val alpha = when {
                phase < 0.2f -> phase / 0.2f * 0.95f
                phase < 0.6f -> 0.95f - (phase - 0.2f) / 0.4f * 0.25f
                else -> 0.7f * (1f - (phase - 0.6f) / 0.4f)
            }
            val r = (3.5f + ((i * 7) % 3)).dp.toPx() * (0.4f + 0.6f * phase) / 2f
            val x = s * (0.18f + t * 0.64f) + 6.dp.toPx() * phase
            val y = s * 0.7f - rise * phase
            drawStar(starPath, Offset(x, y), r, rgb(profile.accentRgb, alpha))
        }
    }
}

private fun DrawScope.drawSoftEllipse(center: Offset, width: Float, height: Float, inner: Color, mid: Color) {
    val r = width / 2f
    // Radial gradient circle squashed vertically into an ellipse (soft edges without blur).
    scale(scaleX = 1f, scaleY = (height / width).coerceAtLeast(0.01f), pivot = center) {
        drawCircle(
            brush = Brush.radialGradient(
                0f to inner, 0.55f to mid, 1f to Color.Transparent,
                center = center, radius = r
            ),
            radius = r,
            center = center
        )
    }
}

private fun DrawScope.drawStar(path: Path, c: Offset, r: Float, color: Color) {
    val i = r * 0.24f
    path.reset()
    path.moveTo(c.x, c.y - r)
    path.lineTo(c.x + i, c.y - i)
    path.lineTo(c.x + r, c.y)
    path.lineTo(c.x + i, c.y + i)
    path.lineTo(c.x, c.y + r)
    path.lineTo(c.x - i, c.y + i)
    path.lineTo(c.x - r, c.y)
    path.lineTo(c.x - i, c.y - i)
    path.close()
    drawPath(path, color)
}
