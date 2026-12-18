package com.example.ui.components.overlay

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.tinyavatar.debugBounds
import com.example.ui.components.icons.GhostShellVectorPaths
import kotlin.math.PI
import kotlin.math.sin

/**
 * MascotHeadBadge (Shell UI Rig L1a — Standalone 28x27.dp Filled Vector Notification Bubble).
 *
 * 1:1 parity with `GhostNShell 2.0/apps/shell_ui_rig/public/js/components/notification_bubble.js`:
 *  - Borderless 28x27.dp sculpted filled speech-bubble Canvas silhouette (zero outer glass capsule, zero text preview!)
 *  - 3 wave-breathing ink dots inside the sculpted silhouette
 *  - Subtle emerald pulse ring
 *  - Squish-pop spring entrance & unread count bump pop
 *  - Top-right 16.dp circular emerald count badge (`1..9` / `9+`)
 */
@Composable
fun MascotHeadBadge(
    unreadCount: Int,
    onClick: () -> Unit,
    theme: CompanionTheme,
    mascotLeftDp: Dp,
    mascotTopDp: Dp,
    mascotSizeDp: Dp,
    headCrownOffsetDp: Dp = 0.dp,
    maxWindowWidthDp: Dp = 120.dp,
    isTelemetryEnabled: Boolean = false,
    modifier: Modifier = Modifier
) {
    if (unreadCount <= 0) return

    val notifScale = OverlayGeometry.notifBubbleScale(mascotSizeDp)
    val bubbleWidthDp = OverlayGeometry.HeadNotificationWidth * notifScale // 28.dp * notifScale
    val bubbleHeightDp = OverlayGeometry.HeadNotificationHeight * notifScale // 27.dp * notifScale
    val containerWidthDp = 34.dp * notifScale
    val containerHeightDp = 32.dp * notifScale

    val rawLeftDp = mascotLeftDp + mascotSizeDp * OverlayGeometry.HeadNotificationXOffsetRatio
    val headBadgeLeftDp = rawLeftDp.coerceIn(
        2.dp,
        (maxWindowWidthDp - containerWidthDp - 2.dp).coerceAtLeast(2.dp)
    )
    val crownTopDp = mascotTopDp + headCrownOffsetDp
    val beakBottomPadDp = 2.5.dp * notifScale
    val headBadgeTopDp = (crownTopDp - containerHeightDp + beakBottomPadDp - 4.5.dp).coerceAtLeast(1.dp)

    // Squish-pop entrance + bump pop on count increase
    val popScale = remember { Animatable(0.65f) }
    LaunchedEffect(unreadCount) {
        popScale.snapTo(0.82f)
        popScale.animateTo(
            targetValue = 1.0f,
            animationSpec = spring(
                dampingRatio = Spring.DampingRatioMediumBouncy,
                stiffness = Spring.StiffnessMedium
            )
        )
    }

    val infiniteTransition = rememberInfiniteTransition(label = "l1a_notif_bubble")
    val wavePhase by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = (2.0 * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1600, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "dots_wave"
    )
    val floatBob by infiniteTransition.animateFloat(
        initialValue = -1.5f,
        targetValue = 1.5f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1900, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "float_bob"
    )
    val ringProgress by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2400, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "pulse_ring"
    )

    val countLabel = if (unreadCount > 9) "9+" else unreadCount.toString()

    Box(
        modifier = modifier
            .offset(x = headBadgeLeftDp, y = headBadgeTopDp + floatBob.dp)
            .size(width = containerWidthDp, height = containerHeightDp)
            .graphicsLayer {
                scaleX = popScale.value
                scaleY = popScale.value
            }
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick
            )
            .debugBounds(isTelemetryEnabled, "L1a Bubble", Color.Red)
    ) {
        // Standalone 28x27.dp sculpted filled speech-bubble silhouette + pulse ring + 3 breathing dots
        Canvas(
            modifier = Modifier
                .align(Alignment.BottomStart)
                .size(width = bubbleWidthDp, height = bubbleHeightDp)
        ) {
            val sx = size.width / GhostShellVectorPaths.L1A_BUBBLE_VB_WIDTH
            val sy = size.height / GhostShellVectorPaths.L1A_BUBBLE_VB_HEIGHT

            // 1. Subtle theme-accent pulse ring behind silhouette
            val ringScale = 0.94f + 0.24f * ringProgress
            val ringAlpha = (1f - ringProgress) * 0.38f
            if (ringAlpha > 0.01f) {
                val cx = 14f * sx
                val cy = 11.4f * sy
                val rx = 11.2f * sx * ringScale
                val ry = 9.2f * sy * ringScale
                drawOval(
                    color = theme.notifPulseColor.copy(alpha = ringAlpha),
                    topLeft = Offset(cx - rx, cy - ry),
                    size = Size(rx * 2f, ry * 2f),
                    style = Stroke(width = 1.25.dp.toPx())
                )
            }

            // 2. Soft borderless ambient shadow under sculpted silhouette
            val shadowOffsetTopPx = 1.4.dp.toPx()
            val shadowAlpha = if (theme == CompanionTheme.GOOGLE_LIGHT) 0.20f else 0.36f
            withTransform({
                translate(left = 0f, top = shadowOffsetTopPx)
                scale(scaleX = sx, scaleY = sy, pivot = Offset.Zero)
            }) {
                drawPath(
                    path = GhostShellVectorPaths.l1aBubbleSilhouettePath,
                    color = Color.Black.copy(alpha = shadowAlpha)
                )
            }

            // 3. Sculpted filled speech-bubble silhouette
            val fillBrush = Brush.verticalGradient(
                colors = listOf(theme.notifFillTop, theme.notifFillBottom),
                startY = 2f * sy,
                endY = 24.5f * sy
            )
            withTransform({
                scale(scaleX = sx, scaleY = sy, pivot = Offset.Zero)
            }) {
                drawPath(
                    path = GhostShellVectorPaths.l1aBubbleSilhouettePath,
                    brush = fillBrush
                )
            }

            // 4. Three high-contrast wave-breathing horizontal dots at (9.2, 11.3), (14.0, 11.3), (18.8, 11.3)
            val dotXs = floatArrayOf(9.2f, 14.0f, 18.8f)
            val baseRadius = 1.58f * minOf(sx, sy)
            for (i in dotXs.indices) {
                val phase = wavePhase - i * 0.72f
                val wave = sin(phase)
                val dy = (-1.1f * wave.coerceAtLeast(0f) + 0.3f * (-wave).coerceAtLeast(0f)) * sy
                val dotAlpha = (0.86f + 0.14f * ((wave + 1f) * 0.5f)).coerceIn(0.86f, 1f)
                drawCircle(
                    color = theme.notifDotInk.copy(alpha = dotAlpha),
                    radius = baseRadius,
                    center = Offset(dotXs[i] * sx, 11.3f * sy + dy)
                )
            }
        }

        // 5. Top-right proportionally scaled circular emerald unread count badge (1..9 / 9+)
        val badgeWidthDp = (if (countLabel.length > 1) 17.5.dp else 16.dp) * notifScale
        val badgeHeightDp = 16.dp * notifScale
        val countFontSp = ((if (countLabel.length > 1) 8.3f else 9.5f) * notifScale).sp
        val countLineHeightSp = (10f * notifScale).sp
        Box(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .size(width = badgeWidthDp, height = badgeHeightDp)
                .shadow(elevation = 3.dp, shape = CircleShape, clip = false)
                .clip(CircleShape)
                .background(CompanionTheme.EmeraldBadgeColor),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = countLabel,
                color = Color.White,
                fontSize = countFontSp,
                fontWeight = FontWeight.ExtraBold,
                lineHeight = countLineHeightSp,
                textAlign = TextAlign.Center,
                maxLines = 1
            )
        }
    }
}
