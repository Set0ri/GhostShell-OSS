package com.ghostnshell.mobile

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.unit.dp

/**
 * Desktop overlay.css paper, ink and state layers for both Android renderers.
 * A WindowManager overlay can sit over any wallpaper with no background blur.
 * Resolve the two paper layers here, then blend hover and selection on that paper.
 */
internal data class FloatingChrome(
    val spine: Color,
    val surface: Color,
    val elevated: Color,
    val ink: Color,
    val secondary: Color,
    val accent: Color,
    val light: Boolean = false,
) {
    val drawer = (if (light) Color.White.copy(alpha = .72f)
        else Color(0xFFCEDCFC).copy(alpha = .068f)).compositeOver(spine)
    val pill = if (light) ink.copy(alpha = .055f) else Color.White.copy(alpha = .075f)
    val hover = if (light) ink.copy(alpha = .105f) else Color.White.copy(alpha = .135f)
    val selection = accent.copy(alpha = if (light) .14f else .22f)
    // Small captions need more contrast than the glyphs on the tinted state layer.
    val selectedText = when (accent) {
        Color(0xFF4F46E5) -> Color(0xFF4338CA)
        Color(0xFF818CF8) -> Color(0xFFB4BDFC)
        Color(0xFFCBA6F7) -> Color(0xFFDFC3FC)
        else -> accent
    }
    val danger = if (light) Color(0xFFE11D48) else Color(0xFFFB7185)
    val count = Color(0xFF10B981).copy(alpha = if (light) .13f else .17f)
    val countInk = if (light) Color(0xFF05604A) else Color(0xFF34D399)

    companion object {
        val Day = FloatingChrome(
            Color(0xFFE4EBF7), Color.White, Color.White, Color(0xFF0F172A),
            Color(0xFF475569), Color(0xFF4F46E5), light = true,
        )
        val Night = FloatingChrome(
            Color(0xFF111726), Color(0xFF111726), Color(0xFF151C2E), Color(0xFFF8FAFC),
            Color(0xFF94A3B8), Color(0xFF818CF8),
        )
        val Glass = Night.copy(spine = Color(0xFF0E1628), surface = Color(0xFF121C30),
            elevated = Color(0xFF18243A), accent = Color(0xFF38BDF8))
        val Catppuccin = FloatingChrome(
            Color(0xFF1C1D2C), Color(0xFF222334), Color(0xFF2C2D42), Color(0xFFCDD6F4),
            Color(0xFFA6ADC8), Color(0xFFCBA6F7),
        )
        val Neon = FloatingChrome(
            Color(0xFF0E111E), Color(0xFF121626), Color(0xFF181D30), Color(0xFFE0FBFF),
            Color(0xFFA0A5C0), Color(0xFF00F0FF),
        )

        fun forName(name: String?) = when (name?.trim()?.lowercase()) {
            null, "", "googlelight", "google_light", "light" -> Day
            "darkglass", "dark_glass" -> Glass
            "catppuccin" -> Catppuccin
            "neon", "neon_cosmos", "cyber" -> Neon
            else -> Night
        }
    }
}

internal object PhoneControl {
    // macOS nested controls: soften the corners, retaining flat sides at every width.
    const val BUTTON_RADIUS = 12
    const val TILE_INSET = 4
    val button = RoundedCornerShape(BUTTON_RADIUS.dp)
    val indicator = RoundedCornerShape(10.dp)
    const val TRAY_RADIUS = 23
    const val COMPOSER_RADIUS = 20
    const val BUBBLE_RADIUS = 18
    val touch = 48.dp
    val gap = 8.dp
    val compactInset = 16.dp
    val inset = 20.dp
}
