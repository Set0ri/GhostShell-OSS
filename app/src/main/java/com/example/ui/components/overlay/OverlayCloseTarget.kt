package com.example.ui.components.overlay

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.dp

/**
 * Modern Standard Messenger / Signal Style Floating Drag-to-Close Target Circle Overlay.
 *
 * Appears at bottom-center when dragging the mascot shell.
 * Features a crisp circular target with liquid spring animations, magnetic pulse aura,
 * and high-contrast Google Red state transitions.
 */
@Composable
fun CloseTargetOverlay(
    isDragging: Boolean,
    isHovering: Boolean,
    theme: CompanionTheme
) {
    AnimatedVisibility(
        visible = isDragging,
        enter = fadeIn(animationSpec = tween(160)) +
                scaleIn(initialScale = 0.5f, animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessLow)) +
                slideInVertically(initialOffsetY = { it / 2 }, animationSpec = spring(stiffness = Spring.StiffnessMediumLow)),
        exit = fadeOut(animationSpec = tween(140)) +
                scaleOut(targetScale = 0.4f, animationSpec = tween(140)) +
                slideOutVertically(targetOffsetY = { it / 2 }, animationSpec = tween(140))
    ) {
        // Main scale bounce animation when avatar enters the close proximity zone
        val targetScale by animateFloatAsState(
            targetValue = if (isHovering) 1.32f else 1.0f,
            animationSpec = spring(
                dampingRatio = Spring.DampingRatioMediumBouncy,
                stiffness = Spring.StiffnessLow
            ),
            label = "closeTargetScale"
        )

        // Circle color transition
        val circleBgColor by animateColorAsState(
            targetValue = if (isHovering) Color(0xFFEA4335) else Color(0xEB202124),
            animationSpec = tween(180, easing = FastOutSlowInEasing),
            label = "circleBgColor"
        )

        // Shadow spot color & aura
        val shadowSpotColor by animateColorAsState(
            targetValue = if (isHovering) Color(0xD9EA4335) else Color(0x40000000),
            animationSpec = tween(180),
            label = "shadowSpotColor"
        )

        // Rotation spin on hovering
        val iconRotation by animateFloatAsState(
            targetValue = if (isHovering) 90f else 0f,
            animationSpec = spring(
                dampingRatio = Spring.DampingRatioMediumBouncy,
                stiffness = Spring.StiffnessLow
            ),
            label = "iconRotation"
        )

        // Infinite pulse animation for the outer magnetic aura ring when hovering
        val infiniteTransition = rememberInfiniteTransition(label = "closePulse")
        val auraPulseScale by infiniteTransition.animateFloat(
            initialValue = 1.0f,
            targetValue = 1.25f,
            animationSpec = infiniteRepeatable(
                animation = tween(800, easing = FastOutSlowInEasing),
                repeatMode = RepeatMode.Reverse
            ),
            label = "auraPulseScale"
        )

        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier.size(130.dp)
        ) {
            // --- Magnetic Outer Aura Pulse Ring (Active Hovering State) ---
            if (isHovering) {
                Box(
                    modifier = Modifier
                        .size(80.dp)
                        .scale(auraPulseScale)
                        .clip(CircleShape)
                        .background(Color(0x3BFF3B30))
                )
            }

            // --- Main 58dp Modern Standard Close Circle ---
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .scale(targetScale)
                    .shadow(
                        elevation = if (isHovering) 20.dp else 8.dp,
                        shape = CircleShape,
                        spotColor = shadowSpotColor
                    )
                    .clip(CircleShape)
                    .background(circleBgColor)
                    .size(58.dp)
            ) {
                // --- Crisp Vector 'X' Close Icon ---
                Canvas(
                    modifier = Modifier
                        .size(22.dp)
                        .graphicsLayer {
                            rotationZ = iconRotation
                        }
                ) {
                    val w = size.width
                    val h = size.height
                    val strokeWidthPx = 3.2.dp.toPx()

                    // Line 1: Top-Left to Bottom-Right
                    drawLine(
                        color = Color.White,
                        start = Offset(w * 0.20f, h * 0.20f),
                        end = Offset(w * 0.80f, h * 0.80f),
                        strokeWidth = strokeWidthPx,
                        cap = StrokeCap.Round
                    )

                    // Line 2: Bottom-Left to Top-Right
                    drawLine(
                        color = Color.White,
                        start = Offset(w * 0.20f, h * 0.80f),
                        end = Offset(w * 0.80f, h * 0.20f),
                        strokeWidth = strokeWidthPx,
                        cap = StrokeCap.Round
                    )
                }
            }
        }
    }
}
