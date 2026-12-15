package com.example.ui.components.overlay

import com.ghostnshell.motion.AnimatedShellIcon
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import com.example.ui.components.icons.CompanionVectorIcon
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun OverlayIconButton(
    modifier: Modifier = Modifier,
    iconStr: String? = null,
    imageVector: ImageVector? = null,
    vectorName: String? = null,
    theme: CompanionTheme = CompanionTheme.GOOGLE_LIGHT,
    customTint: Color? = null,
    size: Dp = 48.dp,
    iconSize: Dp = 22.dp,
    useBubbleBg: Boolean = false,
    onClick: () -> Unit
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    
    // Smooth, buttery "Project Butter" tactile spring scaling animation
    val scaleFactor by animateFloatAsState(
        targetValue = if (isPressed) 0.90f else 1.0f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessLow
        ),
        label = "btn_press_scale"
    )

    val contentTint = customTint ?: theme.buttonIcon
    val cornerRadius = (size.value * 0.3f).dp // Proportionate corner radius

    Box(
        modifier = modifier
            .size(size)
            .graphicsLayer {
                scaleX = scaleFactor
                scaleY = scaleFactor
            }
            .clip(RoundedCornerShape(cornerRadius)) // Super-smooth squircle-like radius
            .background(if (useBubbleBg) theme.bubbleBg else theme.buttonBg)
            .clickable(
                interactionSource = interactionSource,
                indication = null, // Custom physical scale feedback replaces default ripples
                onClick = onClick
            ),
        contentAlignment = Alignment.Center
    ) {
        if (vectorName != null) {
            CompanionVectorIcon(
                name = vectorName,
                interactionSource = interactionSource,
                color = contentTint,
                size = iconSize,
                modifier = Modifier.size(iconSize)
            )
        } else if (imageVector != null) {
            AnimatedShellIcon(
                imageVector = imageVector,
                contentDescription = iconStr ?: "Action",
                tint = contentTint,
                modifier = Modifier.size(iconSize)
            )
        } else if (iconStr != null) {
            Text(
                text = iconStr,
                color = contentTint,
                fontSize = if (size < 40.dp) 14.sp else 18.sp,
                fontWeight = FontWeight.Black,
                textAlign = TextAlign.Center
            )
        }
    }
}
