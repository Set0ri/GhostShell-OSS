package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.components.icons.CompanionVectorIcon
import com.example.ui.components.overlay.CompanionTheme

@Composable
fun InlineActionTestPanel(
    activeAction: String,
    onActionClicked: (String) -> Unit,
    theme: CompanionTheme
) {
    val locomotion = listOf("Stand", "Walk", "Run", "Dash", "Creep")
    val resting = listOf("Sit", "SitAndLookUp", "SitAndLookAtMouse", "SitAndSpinHeadAction", "SitWithLegsUp", "SitWithLegsDown", "SitAndDangleLegs", "Sprawl")
    val acrobatics = listOf("GrabCeiling", "ClimbCeiling", "GrabWall", "ClimbWall", "Jumping", "Falling", "Bouncing", "Tripping")
    val interactive = listOf("Pinched", "Resisting", "FallWithIe", "WalkWithIe", "RunWithIe", "ThrowIe")

    Card(
        modifier = Modifier.fillMaxSize(),
        colors = CardDefaults.cardColors(containerColor = theme.panelBg)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(bottom = 4.dp)) {
                CompanionVectorIcon(name = "testing", color = theme.accentColor, size = 18.dp)
                Text(
                    text = "XML ACTION TEST BENCH",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Black,
                    color = theme.accentColor
                )
            }

            Text(
                text = "Tap action pills to preview frame sequence rendering on the pedestal stage.",
                fontSize = 11.sp,
                color = theme.panelTextSecondary,
                modifier = Modifier.padding(bottom = 12.dp)
            )

            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                item {
                    ActionCategoryRow(
                        title = "Locomotion",
                        actions = locomotion,
                        activeAction = activeAction,
                        onActionClicked = onActionClicked,
                        theme = theme
                    )
                }
                item {
                    ActionCategoryRow(
                        title = "Rest & Lounging",
                        actions = resting,
                        activeAction = activeAction,
                        onActionClicked = onActionClicked,
                        theme = theme
                    )
                }
                item {
                    ActionCategoryRow(
                        title = "Acrobatics & Climbs",
                        actions = acrobatics,
                        activeAction = activeAction,
                        onActionClicked = onActionClicked,
                        theme = theme
                    )
                }
                item {
                    ActionCategoryRow(
                        title = "Items & Interactions",
                        actions = interactive,
                        activeAction = activeAction,
                        onActionClicked = onActionClicked,
                        theme = theme
                    )
                }
            }
        }
    }
}

@Composable
fun ActionCategoryRow(
    title: String,
    actions: List<String>,
    activeAction: String,
    onActionClicked: (String) -> Unit,
    theme: CompanionTheme
) {
    Column(modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
        Text(
            text = title.uppercase(),
            fontSize = 9.sp,
            fontWeight = FontWeight.Black,
            color = theme.panelTextSecondary.copy(alpha = 0.7f),
            letterSpacing = 0.8.sp,
            modifier = Modifier.padding(bottom = 6.dp)
        )
        androidx.compose.foundation.lazy.LazyRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            items(actions) { action ->
                val isSelected = activeAction == action
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(
                            if (isSelected) theme.accentColor.copy(alpha = 0.18f)
                            else if (theme == CompanionTheme.GOOGLE_LIGHT) Color.Black.copy(alpha = 0.04f) else Color.White.copy(alpha = 0.04f)
                        )
                        .clickable { onActionClicked(action) }
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = action,
                        fontSize = 11.sp,
                        fontWeight = if (isSelected) FontWeight.ExtraBold else FontWeight.Bold,
                        color = if (isSelected) theme.accentColor else theme.panelTextPrimary
                    )
                }
            }
        }
    }
}
