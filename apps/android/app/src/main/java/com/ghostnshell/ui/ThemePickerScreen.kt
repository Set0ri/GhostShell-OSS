package com.ghostnshell.ui

import com.ghostnshell.motion.AnimatedShellIcon
import androidx.compose.animation.animateColorAsState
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * GhostNShell 2.0 — Milestone M4 8 Canonical Themes Picker Modal (`ThemePickerScreen.kt`)
 *
 * Provides a dedicated liquid-glass modal sheet for selecting between all 8 canonical themes:
 * Obsidian, GoogleLight, Aurora, Sakura, Solaris, Cyber, Catppuccin, DarkGlass.
 * Strictly enforces ZERO borders (`border: none !important;` parity).
 */
@Composable
fun ThemePickerScreen(
    currentThemeName: String = GhostThemeSpec.GoogleLight.name,
    onDismiss: () -> Unit = {},
    onThemeSelected: (String) -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val currentTheme = LocalGhostTheme.current
    var selectedThemeName by remember(currentThemeName) { mutableStateOf(currentThemeName) }
    val allThemes: List<GhostThemeSpec> = remember { GhostThemeSpec.ALL_THEMES }

    Surface(
        modifier = modifier
            .fillMaxSize()
            .background(currentTheme.bgDeep),
        color = Color.Transparent,
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            // Header Bar
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("Appearance", Modifier.weight(1f), color = currentTheme.textPrimary,
                    fontSize = 25.sp, fontWeight = FontWeight.Bold)
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(CircleShape)
                        .background(currentTheme.cardElevated)
                        .clickable(role = Role.Button, onClick = onDismiss),
                    contentAlignment = Alignment.Center,
                ) {
                    AnimatedShellIcon(
                        imageVector = Icons.Rounded.Close,
                        contentDescription = "Close",
                        tint = currentTheme.textSecondary,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }

            // Theme Cards Grid (2 columns)
            LazyVerticalGrid(
                columns = GridCells.Fixed(2),
                modifier = Modifier.weight(1f),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                items(allThemes, key = { it.name }) { themeSpec ->
                    val isSelected = themeSpec.name.equals(selectedThemeName, ignoreCase = true)
                    ThemeGridCard(
                        themeSpec = themeSpec,
                        isSelected = isSelected,
                        onClick = {
                            selectedThemeName = themeSpec.name
                            onThemeSelected(themeSpec.name)
                        },
                    )
                }
            }

        }
    }
}

@Composable
private fun ThemeGridCard(
    themeSpec: GhostThemeSpec,
    isSelected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val shape = RoundedCornerShape(18.dp)
    val cardBg = themeSpec.cardTranslucent
    val animatedElevation by animateColorAsState(
        targetValue = if (isSelected) themeSpec.chrome.accent else Color.Transparent,
        label = "themeGlow",
    )

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .shadow(
                elevation = if (isSelected) 12.dp else 4.dp,
                shape = shape,
                clip = false,
            )
            .clip(shape)
            .clickable(role = Role.Button, onClick = onClick),
        shape = shape,
        color = cardBg,
        tonalElevation = if (isSelected) 6.dp else 2.dp,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.verticalGradient(
                        listOf(
                            if (isSelected) animatedElevation.copy(alpha = .08f) else Color(0x0AFFFFFF),
                            Color(0x02FFFFFF),
                        )
                    )
                )
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            // Row with Name and Checked Badge
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = when (themeSpec.name) { "GoogleLight" -> "Daylight"; "DarkGlass" -> "Dusk"; else -> themeSpec.name },
                    color = themeSpec.textPrimary,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                if (isSelected) {
                    Box(
                        modifier = Modifier
                            .size(20.dp)
                            .clip(CircleShape)
                            .background(themeSpec.chrome.selection),
                        contentAlignment = Alignment.Center,
                    ) {
                        AnimatedShellIcon(
                            imageVector = Icons.Rounded.Check,
                            contentDescription = "Selected",
                            tint = themeSpec.chrome.selectedText,
                            modifier = Modifier.size(13.dp),
                        )
                    }
                }
            }

            // Swatch Preview Dots (bgDeep, card, accentPrimary, accentSecondary)
            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                ThemeSwatchDot(color = themeSpec.bgDeep)
                ThemeSwatchDot(color = themeSpec.cardElevated)
                ThemeSwatchDot(color = themeSpec.accentPrimary)
                ThemeSwatchDot(color = themeSpec.accentSecondary)
            }

            // Subtitle description
            Text(
                text = when (themeSpec.name.lowercase()) {
                    "obsidian" -> "Matte velvet deep dark"
                    "googlelight" -> "Elevated alabaster light"
                    "aurora" -> "Boreal dark teal glow"
                    "sakura" -> "Twilight rose blossom"
                    "solaris" -> "Warm obsidian amber"
                    "cyber" -> "Neon matrix electric cyan"
                    "catppuccin" -> "Soothing pastel lavender"
                    "darkglass" -> "Ultra-translucent sky blue"
                    else -> "Liquid-glass theme"
                },
                color = themeSpec.textSecondary,
                fontSize = 11.sp,
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun ThemeSwatchDot(color: Color, modifier: Modifier = Modifier) {
    Box(
        modifier = modifier
            .size(14.dp)
            .shadow(2.dp, CircleShape, clip = false)
            .clip(CircleShape)
            .background(color),
    )
}
