package com.ghostnshell

import androidx.compose.ui.graphics.Color
import com.ghostnshell.mobile.FloatingChrome
import com.ghostnshell.engine.ShellCatalogData
import com.ghostnshell.ui.GhostThemeSpec
import com.ghostnshell.ui.MobileUiFormatters
import com.ghostnshell.ui.buildCanonicalFixtureCelBytes
import com.ghostnshell.ui.sha256Hex
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class MobileUiFormattersAndContrastTest {
    @Test
    fun testReleaseNamesAndTokoEditorRoundTrip() {
        for ((id, name) in mapOf(
            "aria" to "Toko", "toko" to "Toko", "aria_reef_3x" to "Toko",
            "ghostshell" to "GhostShell", "ghostshell_ghost" to "Ghost",
            "viper" to "Hina", "viper_lantern_3x" to "Hina",
            "nightlight_pastoral_hd" to "Oden", "ruby_pastoral_hd" to "Eris",
        )) {
            val display = MobileUiFormatters.formatShellDisplay(id, "Legacy name", "Companion", 0L)
            assertEquals(id, display.id)
            assertEquals(name, display.cleanTitle)
        }
        assertEquals("toko", MobileUiFormatters.editableShellId("aria"))
        assertEquals("aria", ShellCatalogData.canonicalizeShellId(MobileUiFormatters.editableShellId("aria")))
        assertEquals("my_aria", MobileUiFormatters.editableShellId("my_aria"))
    }


    @Test
    fun testAllCanonical50ShellsFormatCleanly() {
        val shells = ShellCatalogData.createCanonical52()
        assertEquals("Expected 48 active shells", 48, shells.size)
        for (shell in shells) {
            val model = MobileUiFormatters.formatShellDisplay(
                id = shell.id,
                rawName = shell.name,
                category = shell.category,
                downloads = shell.downloadCount,
            )
            assertTrue("cleanTitle blank for ${shell.id}", model.cleanTitle.isNotBlank())
            assertTrue("personaSubtitle blank for ${shell.id}", model.personaSubtitle.isNotBlank())
            assertTrue("categoryBadge blank for ${shell.id}", model.categoryBadge.isNotBlank())
            assertTrue("downloadsCompact blank for ${shell.id}", model.downloadsCompact.isNotBlank())
            assertFalse(
                "cleanTitle should strip 24fps token for ${shell.id}: '${model.cleanTitle}'",
                model.cleanTitle.contains("24fps", ignoreCase = true),
            )
            assertFalse(
                "personaSubtitle should strip 24fps token for ${shell.id}: '${model.personaSubtitle}'",
                model.personaSubtitle.contains("24fps", ignoreCase = true),
            )
        }

        val draco = MobileUiFormatters.formatShellDisplay("draco_24fps", "Draco (Female) 24fps", "Anime", 420_000L)
        assertEquals("Draco Malfoy", draco.cleanTitle)
        assertEquals("Slytherin Heiress", draco.personaSubtitle)
        assertEquals("24 FPS", draco.fpsBadge)
        assertEquals("420K", draco.downloadsCompact)

        val unknown = MobileUiFormatters.formatShellDisplay("custom_ninja_24fps", "", "", 1_500L)
        assertEquals("Custom Ninja", unknown.cleanTitle)
        assertEquals("Core", unknown.categoryBadge)
        assertEquals("1.5K", unknown.downloadsCompact)
        assertEquals("24 FPS", unknown.fpsBadge)
    }

    @Test
    fun testCompactCountsAcrossMagnitudeTiers() {
        assertEquals("0", MobileUiFormatters.compactCount(0L))
        assertEquals("950", MobileUiFormatters.compactCount(950L))
        assertEquals("1.5K", MobileUiFormatters.compactCount(1_500L))
        assertEquals("10K", MobileUiFormatters.compactCount(10_000L))
        assertEquals("388K", MobileUiFormatters.compactCount(388_000L))
        assertEquals("1.3M", MobileUiFormatters.compactCount(1_250_000L))
        assertEquals("Unread Badge", MobileUiFormatters.humanizeDisplayMode("NotificationBubble"))
        assertEquals("Max FPS", MobileUiFormatters.humanizePerfMode("HighestPerformance"))
        assertEquals("Max Visuals", MobileUiFormatters.humanizePerfMode("HighestQuality"))
    }

    @Test
    fun testWcagContrastAcrossAll8ThemesAndApi29Fallback() {
        assertEquals("Expected 8 canonical themes", 8, GhostThemeSpec.ALL_THEMES.size)
        for (theme in GhostThemeSpec.ALL_THEMES) {
            val worstGlowBackdrop = MobileUiFormatters.alphaComposite(
                theme.ambientGlowA.copy(alpha = 0.14f),
                theme.bgDeep,
            )
            val surfaceCases = listOf(
                "bgDeep" to (androidx.compose.ui.graphics.Color.Transparent to theme.bgDeep),
                "glowBackdrop" to (androidx.compose.ui.graphics.Color.Transparent to worstGlowBackdrop),
                "cardTranslucent" to (theme.cardTranslucent to worstGlowBackdrop),
                "cardElevated" to (theme.cardElevated to worstGlowBackdrop),
                "api29CardTranslucent" to (theme.effectiveCardColor(elevated = false, apiLevel = 29) to worstGlowBackdrop),
                "api29CardElevated" to (theme.effectiveCardColor(elevated = true, apiLevel = 29) to worstGlowBackdrop),
            )
            for ((label, pair) in surfaceCases) {
                val (surface, backdrop) = pair
                val primaryRatio = MobileUiFormatters.computeContrastRatio(theme.textPrimary, surface, backdrop)
                val secondaryRatio = MobileUiFormatters.computeContrastRatio(theme.textSecondary, surface, backdrop)
                assertTrue(
                    "${theme.name} [$label] textPrimary contrast $primaryRatio < 4.5",
                    primaryRatio >= 4.5,
                )
                assertTrue(
                    "${theme.name} [$label] textSecondary contrast $secondaryRatio < 4.5",
                    secondaryRatio >= 4.5,
                )
            }
        }
    }

    @Test
    fun desktopSelectionStaysSubtleAndLegibleOnBothSidesOfTheTray() {
        for (chrome in listOf(FloatingChrome.Day, FloatingChrome.Night, FloatingChrome.Glass,
            FloatingChrome.Catppuccin, FloatingChrome.Neon)) {
            assertTrue(chrome.selection.alpha in 0.10f..0.23f)
            assertTrue(chrome.pill.alpha < chrome.hover.alpha)
            for (paper in listOf(chrome.spine, chrome.drawer, chrome.elevated)) {
                fun contrast(ink: Color, fill: Color, min: Double) {
                    val ratio = MobileUiFormatters.computeContrastRatio(ink, fill, paper)
                    assertTrue("$ink on $fill over $paper has ratio $ratio", ratio >= min)
                }
                contrast(chrome.selectedText, chrome.selection, 4.5)
                contrast(chrome.accent, chrome.selection, 3.0)
                contrast(chrome.ink, chrome.pill, 4.5)
                contrast(chrome.secondary, paper, 4.5)
                contrast(chrome.countInk, chrome.count, 4.5)
            }
        }
    }

    @Test
    fun actionAccentsHaveReadableContrastOnPhoneSurfaces() {
        for (theme in listOf(GhostThemeSpec.GoogleLight, GhostThemeSpec.Obsidian)) {
            val colors = theme.accents
            val backdrop = MobileUiFormatters.alphaComposite(
                theme.ambientGlowA.copy(alpha = if (theme.isLight) .075f else .12f), theme.bgDeep,
            )
            for (ink in listOf(colors.blue, colors.violet, colors.jade, colors.amber)) {
                for (surface in listOf(backdrop, theme.bgDeep, theme.cardElevated, theme.cardTranslucent)) {
                    val ratio = MobileUiFormatters.computeContrastRatio(ink, surface, backdrop)
                    assertTrue("${theme.name} $ink on $surface has ratio $ratio", ratio >= 4.5)
                }
            }
        }
    }

    @Test
    fun testDualTrackCanonicalFixtureBitIdentityAndEncapsulation() {
        val celA = buildCanonicalFixtureCelBytes()
        val celB = buildCanonicalFixtureCelBytes()
        val digestA = sha256Hex(celA)
        val digestB = sha256Hex(celB)
        assertEquals(64, digestA.length)
        assertEquals(digestA, digestB)

        val tampered = celA.copyOf()
        tampered[128] = (tampered[128].toInt() xor 0xFF).toByte()
        assertNotEquals(digestA, sha256Hex(tampered))

        val dualTrackFile = listOf(
            File("src/main/java/com/ghostnshell/ui/DualTrackPreviewCard.kt"),
            File("app/src/main/java/com/ghostnshell/ui/DualTrackPreviewCard.kt"),
            File("apps/android/runtime/app/src/main/java/com/ghostnshell/ui/DualTrackPreviewCard.kt"),
        ).firstOrNull { it.isFile }
        assertTrue("DualTrackPreviewCard.kt must exist for encapsulation check", dualTrackFile != null)
        val src = dualTrackFile!!.readText()
        assertTrue(
            "SecondaryMotionTrackBCanvas must stay strictly private inside DualTrackPreviewCard.kt",
            src.contains("private fun SecondaryMotionTrackBCanvas"),
        )
    }
}
