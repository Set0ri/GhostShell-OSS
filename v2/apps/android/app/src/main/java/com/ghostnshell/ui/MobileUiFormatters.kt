package com.ghostnshell.ui

import androidx.compose.ui.graphics.Color
import java.util.Locale
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToLong

data class ShellDisplayModel(
    val id: String,
    val cleanTitle: String,
    val personaSubtitle: String,
    val categoryBadge: String,
    val downloadsCompact: String,
    val fpsBadge: String?,
)

private data class CuratedShellCopy(
    val cleanTitle: String,
    val personaSubtitle: String,
)

/**
 * Pure JVM-testable UI display formatters & WCAG 2.1 contrast math (`MobileUiFormatters.kt`).
 *
 * Keeps `ShellCatalogData.createCanonical52()` backend strings 100% untouched for RPC/parity
 * compatibility while rendering crisp, human-friendly labels across all Android mobile screens.
 */
object MobileUiFormatters {

    // Keep the saved asset key unchanged and show its public alias in editable fields.
    fun editableShellId(id: String): String = if (id == "aria") "toko" else id

    private val CURATED_TITLES: Map<String, CuratedShellCopy> = mapOf(
        "ghostshell" to CuratedShellCopy("GhostShell", "Mech Pilot"),
        "ghostshell_ghost" to CuratedShellCopy("Ghost", "Unbound Spirit"),
        "vesper" to CuratedShellCopy("Vesper", "Astral Sorceress"),
        "antigravity" to CuratedShellCopy("Antigravity Orb", "Zero-G Core"),
        "antigravity_ta_24fps" to CuratedShellCopy("Cyber TA", "Tsundere Sensei"),
        "cyber_ta" to CuratedShellCopy("Cyber TA", "Tsundere Sensei"),
        "antigravity_witch_24fps" to CuratedShellCopy("Starlight Witch", "Cosmic Sorceress"),
        "starlight_witch" to CuratedShellCopy("Starlight Witch", "Cosmic Sorceress"),
        "kaori" to CuratedShellCopy("Kaori", "Ember Koi Mystic"),
        "orbi_navy" to CuratedShellCopy("Orbi Navy", "Tactical Mascot"),
        "orbi_pink" to CuratedShellCopy("Orbi Pink", "Pastel Mascot"),
        "pip" to CuratedShellCopy("Pip", "Woodland Slime"),
        "aria" to CuratedShellCopy("Toko", "Classic Guide"),
        "toko" to CuratedShellCopy("Toko", "Classic Guide"),
        "aria_reef_3x" to CuratedShellCopy("Toko", "Reef"),
        "viper" to CuratedShellCopy("Hina", "Mech Pilot"),
        "viper_lantern_3x" to CuratedShellCopy("Hina", "Lantern Mech"),
        "nightlight_pastoral_hd" to CuratedShellCopy("Oden", "Pastoral"),
        "ruby_pastoral_hd" to CuratedShellCopy("Eris", "Pastoral"),
        "ignis" to CuratedShellCopy("Ignis", "Solar Ember"),
        "cyra" to CuratedShellCopy("Cyra", "Cyber Sentinel"),
        "draco" to CuratedShellCopy("Draco Malfoy", "Slytherin Heiress"),
        "draco_24fps" to CuratedShellCopy("Draco Malfoy", "Slytherin Heiress"),
        "luffy" to CuratedShellCopy("Monkey D. Luffy", "Straw Hat Captain"),
        "luffy_24fps" to CuratedShellCopy("Monkey D. Luffy", "Straw Hat Captain"),
        "luffy_gear5_24fps" to CuratedShellCopy("Gear 5 Luffy", "Sun God Nika"),
        "rei_ayanami_24fps" to CuratedShellCopy("Rei Ayanami", "First Children"),
    )

    private val FPS_TAG_REGEX = Regex("\\s*24\\s*fps\\b", RegexOption.IGNORE_CASE)
    private val PAREN_SUBTITLE_REGEX = Regex("^(.*?)\\(([^)]+)\\)\\s*$")

    fun formatShellDisplay(
        id: String,
        rawName: String,
        category: String,
        downloads: Long,
    ): ShellDisplayModel {
        val normId = id.trim().lowercase(Locale.US)
        val has24Fps = normId.endsWith("_24fps") || FPS_TAG_REGEX.containsMatchIn(rawName)
        val curated = CURATED_TITLES[normId]

        val resolvedTitle: String
        val resolvedSubtitle: String
        if (curated != null) {
            resolvedTitle = curated.cleanTitle
            resolvedSubtitle = curated.personaSubtitle
        } else {
            val cleanedName = rawName
                .replace(FPS_TAG_REGEX, "")
                .replace("_24fps", "", ignoreCase = true)
                .replace(Regex("\\s{2,}"), " ")
                .trim()
            val match = PAREN_SUBTITLE_REGEX.find(cleanedName)
            if (match != null) {
                val baseTitle = match.groupValues[1].trim()
                val paren = match.groupValues[2].trim()
                resolvedTitle = baseTitle.ifBlank { humanizeSlugId(normId) }
                resolvedSubtitle = paren.ifBlank { category.ifBlank { "Companion" } }
            } else {
                resolvedTitle = cleanedName.ifBlank { humanizeSlugId(normId) }
                resolvedSubtitle = category.ifBlank { "Companion" }
            }
        }

        val cleanCategory = category
            .replace("&", "/")
            .trim()
            .ifBlank { "Core" }

        return ShellDisplayModel(
            id = id,
            cleanTitle = resolvedTitle,
            personaSubtitle = resolvedSubtitle,
            categoryBadge = cleanCategory,
            downloadsCompact = compactCount(downloads),
            fpsBadge = if (has24Fps) "24 FPS" else null,
        )
    }

    private fun humanizeSlugId(id: String): String {
        val tokens = id.removeSuffix("_24fps")
            .split('_')
            .filter { it.isNotBlank() }
        if (tokens.isEmpty()) return "Companion"
        return tokens.joinToString(" ") { part ->
            part.replaceFirstChar { ch ->
                if (ch.isLowerCase()) ch.titlecase(Locale.US) else ch.toString()
            }
        }
    }

    fun compactCount(count: Long): String {
        val safe = count.coerceAtLeast(0L)
        return when {
            safe < 1_000L -> safe.toString()
            safe < 10_000L -> {
                val tenths = (safe / 100.0).roundToLong()
                if (tenths % 10L == 0L) "${tenths / 10L}K" else "${tenths / 10L}.${tenths % 10L}K"
            }
            safe < 1_000_000L -> "${(safe / 1_000.0).roundToLong()}K"
            else -> String.format(Locale.US, "%.1fM", safe / 1_000_000.0)
        }
    }

    fun humanizeDisplayMode(raw: String): String = when (raw.trim()) {
        "NotificationBubble", "NotificationBadge" -> "Unread Badge"
        "ShowChatMessage" -> "Speech Cloud"
        "HideChatBubble" -> "Silent"
        "Default", "" -> "Inherit"
        else -> raw
    }

    fun humanizePerfMode(raw: String): String = when (raw.trim()) {
        "HighestPerformance" -> "Max FPS"
        "HighestQuality" -> "Max Visuals"
        else -> raw
    }

    fun alphaComposite(fg: Color, bg: Color): Color {
        val a = fg.alpha.coerceIn(0f, 1f)
        val inv = 1f - a
        val outA = (a + bg.alpha.coerceIn(0f, 1f) * inv).coerceIn(0f, 1f)
        if (outA <= 0f) return Color.Transparent
        return Color(
            red = ((fg.red * a + bg.red * bg.alpha * inv) / outA).coerceIn(0f, 1f),
            green = ((fg.green * a + bg.green * bg.alpha * inv) / outA).coerceIn(0f, 1f),
            blue = ((fg.blue * a + bg.blue * bg.alpha * inv) / outA).coerceIn(0f, 1f),
            alpha = outA,
        )
    }

    fun relativeLuminance(color: Color): Double {
        fun linearize(ch: Float): Double {
            val v = ch.toDouble().coerceIn(0.0, 1.0)
            return if (v <= 0.04045) v / 12.92 else ((v + 0.055) / 1.055).pow(2.4)
        }
        return 0.2126 * linearize(color.red) +
            0.7152 * linearize(color.green) +
            0.0722 * linearize(color.blue)
    }

    fun computeContrastRatio(fg: Color, surface: Color, backdrop: Color): Double {
        val resolvedBackdrop = if (backdrop.alpha >= 0.999f) backdrop else alphaComposite(backdrop, Color.Black)
        val compositedSurface = alphaComposite(surface, resolvedBackdrop)
        val compositedFg = alphaComposite(fg, compositedSurface)
        val l1 = relativeLuminance(compositedFg)
        val l2 = relativeLuminance(compositedSurface)
        return (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)
    }
}
