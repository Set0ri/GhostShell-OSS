package com.example.ui.components.overlay

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.components.icons.CompanionVectorIcon

@Composable
fun OverlayFloatingPanel(
    isDocked: Boolean,
    onDockedChange: (Boolean) -> Unit,
    currentFps: Int,
    onFpsChange: (Int) -> Unit,
    modifier: Modifier = Modifier,
    theme: CompanionTheme = CompanionTheme.GOOGLE_DARK
) {
    Card(
        modifier = modifier
            .padding(bottom = 10.dp)
            .width(260.dp),
        colors = CardDefaults.cardColors(containerColor = theme.panelBg)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                CompanionVectorIcon(
                    name = "deploy",
                    color = theme.accentColor,
                    size = 15.dp
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    "Floating Mode HUD",
                    fontWeight = FontWeight.Black,
                    color = theme.accentColor,
                    fontSize = 14.sp
                )
            }
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                "Configure companion guardian behavior dynamically.",
                fontSize = 10.sp,
                color = theme.panelTextSecondary,
                fontWeight = FontWeight.Medium
            )

            Spacer(modifier = Modifier.height(14.dp))

            Text(
                "BEHAVIOR ENGINE",
                fontSize = 9.sp,
                color = theme.panelTextSecondary,
                fontWeight = FontWeight.Black,
                letterSpacing = 0.5.sp
            )
            Spacer(modifier = Modifier.height(6.dp))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(8.dp))
                    .background(theme.trayHoverBg)
                    .padding(4.dp)
            ) {
                val autoBg = if (!isDocked) theme.accentColor.copy(alpha = 0.20f) else Color.Transparent
                val autoTextColor = if (!isDocked) theme.accentColor else theme.panelTextSecondary
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(6.dp))
                        .background(autoBg)
                        .clickable { onDockedChange(false) }
                        .padding(vertical = 8.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        "AUTO",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Black,
                        color = autoTextColor
                    )
                }

                val dockedBg = if (isDocked) theme.accentColor.copy(alpha = 0.20f) else Color.Transparent
                val dockedTextColor = if (isDocked) theme.accentColor else theme.panelTextSecondary
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(6.dp))
                        .background(dockedBg)
                        .clickable { onDockedChange(true) }
                        .padding(vertical = 8.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        "DOCKED",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Black,
                        color = dockedTextColor
                    )
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            Text(
                "PHYSICS UPDATES (FPS)",
                fontSize = 9.sp,
                color = theme.panelTextSecondary,
                fontWeight = FontWeight.Black,
                letterSpacing = 0.5.sp
            )
            Spacer(modifier = Modifier.height(6.dp))

            val fpsOptions = listOf(5, 12, 24, 30)
            Row(
                horizontalArrangement = Arrangement.spacedBy(4.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                fpsOptions.forEach { fpsVal ->
                    val isSelected = currentFps == fpsVal
                    val bg = if (isSelected) theme.accentColor.copy(alpha = 0.20f) else theme.trayHoverBg
                    val textColor = if (isSelected) theme.accentColor else theme.panelTextSecondary

                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(6.dp))
                            .background(bg)
                            .clickable { onFpsChange(fpsVal) }
                            .padding(vertical = 6.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            "${fpsVal}Hz",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Black,
                            color = textColor
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            Row(verticalAlignment = Alignment.Top) {
                CompanionVectorIcon(
                    name = if (isDocked) "pin" else "sparkles",
                    color = theme.accentColor,
                    size = 12.dp,
                    modifier = Modifier.padding(top = 1.dp)
                )
                Spacer(modifier = Modifier.width(5.dp))
                Text(
                    text = if (isDocked) {
                        "Docked: Drag companion to any spot on screen. It will stay anchored to that surface."
                    } else {
                        "Auto: Companion wanders, climbs, and falls with full gravity-aware physics."
                    },
                    fontSize = 9.sp,
                    color = theme.panelTextSecondary.copy(alpha = 0.85f),
                    fontWeight = FontWeight.Bold,
                    textAlign = TextAlign.Start,
                    lineHeight = 12.sp
                )
            }
        }
    }
}
