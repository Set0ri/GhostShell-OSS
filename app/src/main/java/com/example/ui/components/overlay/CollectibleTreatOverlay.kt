package com.example.ui.components.overlay

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.ui.components.icons.GhostShellFilledIcons

/**
 * CollectibleTreatOverlay (Shell UI Rig — Stage Collectible Drop Animation for Meat / Coin / Cake).
 *
 * Cycles cleanly through `meat` -> `coin` -> `cake` when `Drop Treat` is triggered in the 3x3 Settings drawer,
 * dropping onto the companion's floor footprint with a bouncy landing and warm foraging collect pop.
 */
@Composable
fun CollectibleTreatOverlay(
    collectibleKind: String?,
    collectibleSeq: Int,
    mascotLeftDp: Dp,
    mascotTopDp: Dp,
    mascotSizeDp: Dp,
    walkingDirection: Int,
    modifier: Modifier = Modifier
) {
    if (collectibleKind.isNullOrBlank()) return

    val dropProgress = remember(collectibleSeq) { Animatable(0f) }
    val collectPop = remember(collectibleSeq) { Animatable(1f) }

    LaunchedEffect(collectibleSeq, collectibleKind) {
        dropProgress.snapTo(0f)
        collectPop.snapTo(1f)
        dropProgress.animateTo(
            targetValue = 1f,
            animationSpec = spring(
                dampingRatio = Spring.DampingRatioMediumBouncy,
                stiffness = Spring.StiffnessMediumLow
            )
        )
        kotlinx.coroutines.delay(950)
        collectPop.animateTo(
            targetValue = 0f,
            animationSpec = tween(durationMillis = 280, easing = FastOutSlowInEasing)
        )
    }

    val treatSizeDp = 22.dp
    val sideOffset = if (walkingDirection >= 0) mascotSizeDp * 0.68f else mascotSizeDp * 0.08f
    val targetX = mascotLeftDp + sideOffset
    val startY = (mascotTopDp - 10.dp).coerceAtLeast(0.dp)
    val landY = mascotTopDp + mascotSizeDp - treatSizeDp - 2.dp
    val currentY = startY + (landY - startY) * dropProgress.value

    val primaryTint = when (collectibleKind.lowercase()) {
        "coin" -> Color(0xFFFACC15)
        "cake" -> Color(0xFFF472B6)
        else -> Color(0xFFEA580C)
    }
    val iconKey = when (collectibleKind.lowercase()) {
        "coin" -> "treat_coin"
        "cake" -> "treat_cake"
        else -> "treat_meat"
    }

    Canvas(
        modifier = modifier
            .offset(x = targetX, y = currentY)
            .size(treatSizeDp)
            .graphicsLayer {
                val s = collectPop.value
                scaleX = s
                scaleY = s
                alpha = s.coerceIn(0f, 1f)
            }
    ) {
        // Soft ground contact shadow
        drawOval(
            color = Color.Black.copy(alpha = 0.25f * dropProgress.value.coerceIn(0f, 1f)),
            topLeft = Offset(size.width * 0.15f, size.height * 0.82f),
            size = Size(size.width * 0.70f, size.height * 0.18f)
        )
        with(GhostShellFilledIcons) {
            drawFilledIcon(name = iconKey, color = primaryTint)
        }
    }
}
