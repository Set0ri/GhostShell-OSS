package com.example.ui.components

import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.components.icons.CompanionVectorIcon
import com.example.ui.components.overlay.CompanionTheme

@Composable
fun MinimalActionButton(
    iconName: String,
    label: String,
    isActive: Boolean,
    theme: CompanionTheme,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()

    // Bouncy scale based on active state and pressed state (Project Butter)
    val targetScaleX = if (isPressed) 0.88f else if (isActive) 1.04f else 1.0f
    val targetScaleY = if (isPressed) 0.82f else if (isActive) 1.04f else 1.0f

    val scaleX by animateFloatAsState(
        targetValue = targetScaleX,
        animationSpec = spring(
            dampingRatio = 0.45f, // Bouncy feeling
            stiffness = Spring.StiffnessMediumLow
        ),
        label = "ButtonScaleX"
    )

    val scaleY by animateFloatAsState(
        targetValue = targetScaleY,
        animationSpec = spring(
            dampingRatio = 0.40f, // Squashes more vertically
            stiffness = Spring.StiffnessMedium
        ),
        label = "ButtonScaleY"
    )

    val contentColor = if (isActive) theme.accentColor else theme.panelTextSecondary
    
    Column(
        modifier = modifier
            .graphicsLayer {
                this.scaleX = scaleX
                this.scaleY = scaleY
            }
            .clip(RoundedCornerShape(14.dp))
            .background(
                if (isActive) theme.accentColor.copy(alpha = 0.15f)
                else if (theme == CompanionTheme.GOOGLE_LIGHT) Color.Black.copy(alpha = 0.04f) else Color.White.copy(alpha = 0.04f)
            )
            .clickable(
                interactionSource = interactionSource,
                indication = null, // Disable default harsh ripple to favor custom physical scale
                onClick = onClick
            )
            .padding(vertical = 12.dp, horizontal = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        CompanionVectorIcon(
            name = iconName,
            color = contentColor,
            size = 24.dp,
            modifier = Modifier.padding(bottom = 4.dp)
        )
        Text(
            text = label,
            color = contentColor,
            fontSize = 11.sp,
            fontWeight = if (isActive) FontWeight.ExtraBold else FontWeight.Bold,
            maxLines = 1,
            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
        )
    }
}

