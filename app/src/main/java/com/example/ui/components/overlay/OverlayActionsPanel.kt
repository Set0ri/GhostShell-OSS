package com.example.ui.components.overlay

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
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
fun OverlayActionsPanel(
    activeAction: String,
    isTestingCycle: Boolean,
    onActionClicked: (String) -> Unit,
    onAutoTestClicked: () -> Unit,
    modifier: Modifier = Modifier,
    theme: CompanionTheme = CompanionTheme.GOOGLE_DARK
) {
    val actionNames = listOf(
        "Stand", "Walk", "Run", "Dash",
        "Sit", "SitAndLookUp", "SitAndLookAtMouse", "SitAndSpinHeadAction",
        "SitWithLegsUp", "SitWithLegsDown", "SitAndDangleLegs",
        "Sprawl", "Creep",
        "GrabCeiling", "ClimbCeiling",
        "GrabWall", "ClimbWall",
        "FallWithIe", "WalkWithIe", "RunWithIe", "ThrowIe",
        "Jumping", "Falling", "Bouncing", "Tripping",
        "Pinched", "Resisting"
    )

    Card(
        modifier = modifier
            .padding(bottom = 10.dp)
            .width(280.dp)
            .height(340.dp),
        colors = CardDefaults.cardColors(containerColor = theme.panelBg)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(14.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(bottom = 6.dp)
            ) {
                CompanionVectorIcon(
                    name = "labs",
                    color = theme.accentColor,
                    size = 15.dp
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "Action Test Bench",
                    fontWeight = FontWeight.Black,
                    color = theme.accentColor,
                    fontSize = 14.sp
                )
            }

            Text(
                text = "Simulate and cycle through precise Shimeji XML animation frames in real-time.",
                fontSize = 10.sp,
                color = theme.panelTextSecondary,
                lineHeight = 14.sp,
                modifier = Modifier.padding(bottom = 12.dp)
            )

            Button(
                onClick = onAutoTestClicked,
                shape = RoundedCornerShape(10.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(42.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (isTestingCycle) Color(0xFFE53935) else theme.accentColor,
                    contentColor = Color.White
                )
            ) {
                CompanionVectorIcon(
                    name = if (isTestingCycle) "stop" else "refresh",
                    color = Color.White,
                    size = 14.dp
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = if (isTestingCycle) "Stop Auto-Test Cycle" else "Run Auto-Test Cycle",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Black
                )
            }

            Spacer(modifier = Modifier.height(10.dp))

            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                val pairs = actionNames.chunked(2)
                items(pairs) { pair ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        pair.forEach { action ->
                            val isSelected = activeAction == action
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(38.dp)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(
                                        if (isSelected) theme.accentColor.copy(alpha = 0.25f)
                                        else theme.trayHoverBg
                                    )
                                    .clickable { onActionClicked(action) },
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = action,
                                    fontSize = 11.sp,
                                    fontWeight = if (isSelected) FontWeight.Black else FontWeight.Medium,
                                    color = if (isSelected) theme.accentColor else theme.panelTextPrimary,
                                    textAlign = TextAlign.Center,
                                    maxLines = 1
                                )
                            }
                        }
                        if (pair.size < 2) {
                            Box(modifier = Modifier.weight(1f))
                        }
                    }
                }
            }
        }
    }
}
