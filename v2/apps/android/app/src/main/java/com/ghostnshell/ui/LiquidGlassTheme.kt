package com.ghostnshell.ui

import android.os.Build
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.BlurredEdgeTreatment
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * 8 Canonical Liquid-Glass Themes (`Obsidian`, `GoogleLight`, `Aurora`, `Sakura`, `Solaris`, `Cyber`, `Catppuccin`, `DarkGlass`)
 * synchronized 1:1 with GhostShell v1 & Desktop `tokens.css` / `shimeji_catalog.js`.
 * Strictly enforces ZERO borders (`border: none !important;` parity).
 */
data class GhostThemeSpec(
    val name: String,
    val bgDeep: Color,
    val cardTranslucent: Color,
    val cardElevated: Color,
    val stageWellSolid: Color = Color(0xFF080B14),
    val stageInsetShadowColor: Color = Color(0xAD000000),
    val accentPrimary: Color,
    val accentSecondary: Color,
    val ambientGlowA: Color,
    val ambientGlowB: Color,
    val isLight: Boolean = false,
    val textPrimary: Color = Color(0xFFF1F5F9),
    val textSecondary: Color = Color(0xFF94A3B8),
    val textMuted: Color = Color(0xFF64748B),
) {
    companion object {
        val Obsidian = GhostThemeSpec(
            name = "Obsidian",
            bgDeep = Color(0xFF0B0F19),
            cardTranslucent = Color(0xD91A2236),
            cardElevated = Color(0xF0202940),
            stageWellSolid = Color(0xFF080B14),
            stageInsetShadowColor = Color(0xB8000000),
            accentPrimary = Color(0xFF818CF8),
            accentSecondary = Color(0xFF2DD4BF),
            ambientGlowA = Color(0x386366F1),
            ambientGlowB = Color(0x282DD4BF),
        )
        val GoogleLight = GhostThemeSpec(
            name = "GoogleLight",
            bgDeep = Color(0xFFEEF2F8),
            cardTranslucent = Color(0xF2FFFFFF),
            cardElevated = Color(0xFFFFFFFF),
            stageWellSolid = Color(0xFFE2E8F4),
            stageInsetShadowColor = Color(0x1F0F172A),
            accentPrimary = Color(0xFF1A73E8),
            accentSecondary = Color(0xFF0D9488),
            ambientGlowA = Color(0x263B82F6),
            ambientGlowB = Color(0x2214B8A6),
            isLight = true,
            textPrimary = Color(0xFF0F172A),
            textSecondary = Color(0xFF475569),
            textMuted = Color(0xFF64748B),
        )
        val Aurora = GhostThemeSpec(
            name = "Aurora",
            bgDeep = Color(0xFF061418),
            cardTranslucent = Color(0xDB0F2C34),
            cardElevated = Color(0xF212343E),
            stageWellSolid = Color(0xFF040E12),
            stageInsetShadowColor = Color(0xBD000000),
            accentPrimary = Color(0xFF2DD4BF),
            accentSecondary = Color(0xFF34D399),
            ambientGlowA = Color(0x422DD4BF),
            ambientGlowB = Color(0x3638BDF8),
        )
        val Sakura = GhostThemeSpec(
            name = "Sakura",
            bgDeep = Color(0xFF170A13),
            cardTranslucent = Color(0xDB36162B),
            cardElevated = Color(0xF2421A34),
            stageWellSolid = Color(0xFF11070E),
            stageInsetShadowColor = Color(0xBD000000),
            accentPrimary = Color(0xFFFB7185),
            accentSecondary = Color(0xFFF472B6),
            ambientGlowA = Color(0x42FB7185),
            ambientGlowB = Color(0x33C084FC),
        )
        val Solaris = GhostThemeSpec(
            name = "Solaris",
            bgDeep = Color(0xFF161006),
            cardTranslucent = Color(0xDB34250F),
            cardElevated = Color(0xF2402D12),
            stageWellSolid = Color(0xFF100B04),
            stageInsetShadowColor = Color(0xC2000000),
            accentPrimary = Color(0xFFFBBF24),
            accentSecondary = Color(0xFFFB923C),
            ambientGlowA = Color(0x42FBBF24),
            ambientGlowB = Color(0x33F97316),
        )
        val Cyber = GhostThemeSpec(
            name = "Cyber",
            bgDeep = Color(0xFF0A0618),
            cardTranslucent = Color(0xDE1F1442),
            cardElevated = Color(0xF5261950),
            stageWellSolid = Color(0xFF060410),
            stageInsetShadowColor = Color(0xC7000000),
            accentPrimary = Color(0xFF22D3EE),
            accentSecondary = Color(0xFFE879F9),
            ambientGlowA = Color(0x4522D3EE),
            ambientGlowB = Color(0x3DE879F9),
        )
        val Catppuccin = GhostThemeSpec(
            name = "Catppuccin",
            bgDeep = Color(0xFF1E1E2E),
            cardTranslucent = Color(0xDE2B2C41),
            cardElevated = Color(0xF534354A),
            stageWellSolid = Color(0xFF11111B),
            stageInsetShadowColor = Color(0xC209090F),
            accentPrimary = Color(0xFFCBA6F7),
            accentSecondary = Color(0xFFF5C2E7),
            ambientGlowA = Color(0x3FCBA6F7),
            ambientGlowB = Color(0x3389B4FA),
        )
        val DarkGlass = GhostThemeSpec(
            name = "DarkGlass",
            bgDeep = Color(0xFF0F172A),
            cardTranslucent = Color(0xDE18233A),
            cardElevated = Color(0xF5202D44),
            stageWellSolid = Color(0xFF070C18),
            stageInsetShadowColor = Color(0xC7000000),
            accentPrimary = Color(0xFF38BDF8),
            accentSecondary = Color(0xFF818CF8),
            ambientGlowA = Color(0x3838BDF8),
            ambientGlowB = Color(0x2E818CF8),
        )

        val ALL_THEMES: List<GhostThemeSpec> = listOf(
            Obsidian,
            GoogleLight,
            Aurora,
            Sakura,
            Solaris,
            Cyber,
            Catppuccin,
            DarkGlass,
        )

        fun byName(raw: String): GhostThemeSpec {
            val clean = raw.trim()
            if (clean.equals("Light", ignoreCase = true) || clean.equals("google_light", ignoreCase = true)) {
                return GoogleLight
            }
            if (clean.equals("dark_glass", ignoreCase = true) || clean.equals("dark glass", ignoreCase = true)) {
                return DarkGlass
            }
            if (clean.equals("catppuccin_mocha", ignoreCase = true)) {
                return Catppuccin
            }
            return ALL_THEMES.firstOrNull { it.name.equals(clean, ignoreCase = true) } ?: Obsidian
        }
    }
}

object GhostThemeBus {
    private val listeners = java.util.concurrent.CopyOnWriteArraySet<(String) -> Unit>()

    fun register(listener: (String) -> Unit) {
        listeners.add(listener)
    }

    fun unregister(listener: (String) -> Unit) {
        listeners.remove(listener)
    }

    fun notifyThemeChanged(themeName: String) {
        val canonical = GhostThemeSpec.byName(themeName).name
        for (l in listeners) {
            l(canonical)
        }
    }
}

val LocalGhostTheme = staticCompositionLocalOf { GhostThemeSpec.Obsidian }

object GhostGlassPalette {
    val DeepSpace = Color(0xFF070B14)
    val CardTranslucent = Color(0xAD161F34)
    val CardElevated = Color(0xC71E2944)
    val AccentIndigo = Color(0xFF818CF8)
    val AccentCyan = Color(0xFF2DD4BF)
    val AccentEmerald = Color(0xFF34D399)
    val AccentAmber = Color(0xFFFBBF24)
    val AccentRose = Color(0xFFFB7185)

    val TextPrimary: Color
        @Composable get() = LocalGhostTheme.current.textPrimary

    val TextSecondary: Color
        @Composable get() = LocalGhostTheme.current.textSecondary

    val TextMuted: Color
        @Composable get() = LocalGhostTheme.current.textMuted
}

/**
 * API 31+ (`Build.VERSION_CODES.S`) RenderEffect `Modifier.blur(24.dp)` surface helper.
 * Applied strictly to background frost layers so foreground typography stays razor-sharp.
 */
fun Modifier.liquidGlassBlur(radius: Dp = 24.dp): Modifier =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        this.blur(radius = radius, edgeTreatment = BlurredEdgeTreatment.Unbounded)
    } else {
        this
    }

@Composable
fun GhostLiquidGlassTheme(
    themeName: String = "Obsidian",
    content: @Composable () -> Unit,
) {
    val spec = GhostThemeSpec.byName(themeName)
    val scheme = if (spec.isLight) {
        lightColorScheme(
            primary = spec.accentPrimary,
            secondary = spec.accentSecondary,
            background = spec.bgDeep,
            surface = spec.cardTranslucent,
            onPrimary = Color.White,
            onSurface = spec.textPrimary,
        )
    } else {
        darkColorScheme(
            primary = spec.accentPrimary,
            secondary = spec.accentSecondary,
            background = spec.bgDeep,
            surface = spec.cardTranslucent,
            onPrimary = Color(0xFF070B14),
            onSurface = spec.textPrimary,
        )
    }
    CompositionLocalProvider(LocalGhostTheme provides spec) {
        MaterialTheme(colorScheme = scheme, content = content)
    }
}

@Composable
fun LiquidGlassCard(
    modifier: Modifier = Modifier,
    containerColorOverride: Color? = null,
    content: @Composable BoxScope.() -> Unit,
) {
    val theme = LocalGhostTheme.current
    val shape = RoundedCornerShape(22.dp)
    val sheenColors = if (theme.isLight) {
        listOf(Color(0x66FFFFFF), Color(0x18FFFFFF))
    } else {
        listOf(Color(0x1AFFFFFF), Color(0x05FFFFFF))
    }
    Surface(
        modifier = modifier.shadow(elevation = if (theme.isLight) 10.dp else 18.dp, shape = shape, clip = false),
        shape = shape,
        color = containerColorOverride ?: theme.cardTranslucent,
        tonalElevation = 8.dp,
    ) {
        Box {
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .liquidGlassBlur(24.dp)
                    .background(Brush.verticalGradient(colors = sheenColors)),
            )
            Box(modifier = Modifier.padding(16.dp), content = content)
        }
    }
}

/**
 * Pure solid theme-adaptive recessed stage well (`RecessedStageWellBox`) with soft Material inner shadow.
 * Strictly zero borders (`border: none !important;` parity).
 */
@Composable
fun RecessedStageWellBox(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 18.dp,
    content: @Composable BoxScope.() -> Unit,
) {
    val theme = LocalGhostTheme.current
    val shape = RoundedCornerShape(cornerRadius)
    Box(
        modifier = modifier
            .clip(shape)
            .background(theme.stageWellSolid),
    ) {
        content()
        Canvas(modifier = Modifier.matchParentSize()) {
            val topBand = 22.dp.toPx()
            val bottomBand = 14.dp.toPx()
            val sideBand = 12.dp.toPx()
            drawRect(
                brush = Brush.verticalGradient(
                    colors = listOf(theme.stageInsetShadowColor, Color.Transparent),
                    startY = 0f,
                    endY = topBand,
                ),
                size = Size(size.width, topBand),
            )
            drawRect(
                brush = Brush.verticalGradient(
                    colors = listOf(Color.Transparent, theme.stageInsetShadowColor.copy(alpha = theme.stageInsetShadowColor.alpha * 0.55f)),
                    startY = size.height - bottomBand,
                    endY = size.height,
                ),
                topLeft = Offset(0f, size.height - bottomBand),
                size = Size(size.width, bottomBand),
            )
            drawRect(
                brush = Brush.horizontalGradient(
                    colors = listOf(theme.stageInsetShadowColor.copy(alpha = theme.stageInsetShadowColor.alpha * 0.45f), Color.Transparent),
                    startX = 0f,
                    endX = sideBand,
                ),
                size = Size(sideBand, size.height),
            )
            drawRect(
                brush = Brush.horizontalGradient(
                    colors = listOf(Color.Transparent, theme.stageInsetShadowColor.copy(alpha = theme.stageInsetShadowColor.alpha * 0.45f)),
                    startX = size.width - sideBand,
                    endX = size.width,
                ),
                topLeft = Offset(size.width - sideBand, 0f),
                size = Size(sideBand, size.height),
            )
        }
    }
}

/**
 * Custom borderless Liquid-Glass toggle control: `GlassToggleSwitch`.
 * Uses a translucent pill track and elevated spring-animated thumb with ZERO borders.
 */
@Composable
fun GlassToggleSwitch(
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    val theme = LocalGhostTheme.current
    val trackColor by animateColorAsState(
        targetValue = if (checked) theme.accentPrimary.copy(alpha = 0.88f) else theme.cardElevated,
        label = "glassSwitchTrack",
    )
    val thumbOffset by animateDpAsState(
        targetValue = if (checked) 24.dp else 4.dp,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioLowBouncy,
            stiffness = Spring.StiffnessMediumLow,
        ),
        label = "glassSwitchThumb",
    )
    val interaction = remember { MutableInteractionSource() }
    Box(
        modifier = modifier
            .width(50.dp)
            .height(28.dp)
            .clip(RoundedCornerShape(999.dp))
            .background(trackColor)
            .clickable(
                interactionSource = interaction,
                indication = null,
                role = Role.Switch,
                onClick = { onCheckedChange(!checked) },
            ),
        contentAlignment = Alignment.CenterStart,
    ) {
        Box(
            modifier = Modifier
                .offset(x = thumbOffset)
                .size(22.dp)
                .shadow(elevation = 8.dp, shape = CircleShape, clip = false)
                .clip(CircleShape)
                .background(if (checked) Color(0xFFFFFFFF) else theme.textSecondary),
        )
    }
}

/**
 * Custom borderless Liquid-Glass Continuous Slider (`GlassSlider`).
 * Pure `Canvas` + pointer gesture implementation with zero borders and smooth thumb elevation.
 */
@Composable
fun GlassSlider(
    label: String,
    valueText: String,
    value: Float,
    valueRange: ClosedFloatingPointRange<Float>,
    onValueChange: (Float) -> Unit,
    modifier: Modifier = Modifier,
) {
    val theme = LocalGhostTheme.current
    val span = (valueRange.endInclusive - valueRange.start).coerceAtLeast(0.0001f)
    val fraction = ((value - valueRange.start) / span).coerceIn(0f, 1f)
    val currentOnChange by rememberUpdatedState(onValueChange)

    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(text = label, color = theme.textPrimary, fontSize = 12.5.sp, fontWeight = FontWeight.Medium)
            Text(text = valueText, color = theme.accentSecondary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        }
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(28.dp)
                .pointerInput(valueRange.start, valueRange.endInclusive) {
                    detectTapGestures { offset ->
                        val f = (offset.x / size.width.toFloat().coerceAtLeast(1f)).coerceIn(0f, 1f)
                        currentOnChange(valueRange.start + f * span)
                    }
                }
                .pointerInput(valueRange.start, valueRange.endInclusive) {
                    detectHorizontalDragGestures { change, _ ->
                        change.consume()
                        val f = (change.position.x / size.width.toFloat().coerceAtLeast(1f)).coerceIn(0f, 1f)
                        currentOnChange(valueRange.start + f * span)
                    }
                },
        ) {
            val trackH = 8.dp.toPx()
            val thumbR = 9.5.dp.toPx()
            val cy = size.height * 0.5f
            val leftPad = thumbR
            val usableW = (size.width - leftPad * 2f).coerceAtLeast(1f)
            val thumbX = leftPad + usableW * fraction

            drawRoundRect(
                color = theme.cardElevated,
                topLeft = Offset(leftPad, cy - trackH * 0.5f),
                size = Size(usableW, trackH),
                cornerRadius = CornerRadius(trackH * 0.5f, trackH * 0.5f),
            )
            drawRoundRect(
                color = theme.accentPrimary,
                topLeft = Offset(leftPad, cy - trackH * 0.5f),
                size = Size((thumbX - leftPad).coerceAtLeast(trackH), trackH),
                cornerRadius = CornerRadius(trackH * 0.5f, trackH * 0.5f),
            )
            drawCircle(
                color = theme.accentPrimary.copy(alpha = 0.28f),
                radius = thumbR * 1.45f,
                center = Offset(thumbX, cy),
            )
            drawCircle(
                color = Color.White,
                radius = thumbR,
                center = Offset(thumbX, cy),
            )
        }
    }
}

@Composable
fun GlassPillButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    selected: Boolean = false,
    enabled: Boolean = true,
) {
    val theme = LocalGhostTheme.current
    val bg by animateColorAsState(
        targetValue = when {
            !enabled -> theme.cardElevated.copy(alpha = 0.38f)
            selected -> theme.accentPrimary
            else -> theme.cardElevated
        },
        label = "pillBg",
    )
    val fg = when {
        !enabled -> theme.textMuted
        selected -> if (theme.isLight) Color.White else Color(0xFF070B14)
        else -> theme.textPrimary
    }
    val shape = RoundedCornerShape(999.dp)
    Surface(
        modifier = modifier
            .shadow(if (selected) 10.dp else 4.dp, shape, clip = false)
            .clip(shape)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick),
        shape = shape,
        color = bg,
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center,
        ) {
            if (icon != null) {
                Icon(imageVector = icon, contentDescription = text, tint = fg, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
            }
            Text(text = text, color = fg, fontSize = 12.5.sp, fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium)
        }
    }
}

@Composable
fun GlassTextField(
    value: String,
    onValueChange: (String) -> Unit,
    labelText: String,
    modifier: Modifier = Modifier,
    singleLine: Boolean = true,
) {
    val theme = LocalGhostTheme.current
    TextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(labelText, color = theme.textSecondary, fontSize = 12.sp) },
        singleLine = singleLine,
        shape = RoundedCornerShape(14.dp),
        colors = TextFieldDefaults.colors(
            focusedContainerColor = theme.cardElevated,
            unfocusedContainerColor = theme.cardElevated,
            disabledContainerColor = theme.cardTranslucent,
            focusedIndicatorColor = Color.Transparent,
            unfocusedIndicatorColor = Color.Transparent,
            disabledIndicatorColor = Color.Transparent,
            errorIndicatorColor = Color.Transparent,
            focusedTextColor = theme.textPrimary,
            unfocusedTextColor = theme.textPrimary,
        ),
        modifier = modifier,
    )
}
