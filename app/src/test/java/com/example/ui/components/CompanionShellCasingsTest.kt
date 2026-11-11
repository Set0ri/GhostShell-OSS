package com.example.ui.components

import com.example.ui.components.overlay.CompanionTheme
import com.example.ui.screens.ShellCasingVariant
import org.junit.Assert.*
import org.junit.Test

class CompanionShellCasingsTest {

    @Test
    fun casingVariantEnum_containsAllFiveDesignsAndAdaptiveDefault() {
        val variants = ShellCasingVariant.entries.map { it.name }
        assertTrue(variants.contains("SANCTUARY_ALCOVE"))
        assertTrue(variants.contains("LIQUID_PEARL_BUBBLE"))
        assertTrue(variants.contains("ANTIGRAV_DAIS"))
        assertTrue(variants.contains("HEX_STASIS_CHAMBER"))
        assertTrue(variants.contains("CRYSTAL_PRISM"))
        assertTrue(variants.contains("HOLO_MATRIX_CRADLE"))
        assertTrue(variants.contains("THEME_ADAPTIVE"))
    }

    @Test
    fun themeAdaptive_resolvesToAlcoveOnLightAndBubbleOnDark() {
        val lightResolved = ShellCasingVariant.THEME_ADAPTIVE.resolve(CompanionTheme.GOOGLE_LIGHT)
        assertEquals(ShellCasingVariant.SANCTUARY_ALCOVE, lightResolved)

        val darkResolved = ShellCasingVariant.THEME_ADAPTIVE.resolve(CompanionTheme.GOOGLE_DARK)
        assertEquals(ShellCasingVariant.LIQUID_PEARL_BUBBLE, darkResolved)

        val neonResolved = ShellCasingVariant.THEME_ADAPTIVE.resolve(CompanionTheme.NEON_COSMOS)
        assertEquals(ShellCasingVariant.LIQUID_PEARL_BUBBLE, neonResolved)
    }

    @Test
    fun holoMatrixCradle_resolvesToCrystalPrism() {
        val resolved = ShellCasingVariant.HOLO_MATRIX_CRADLE.resolve(CompanionTheme.GOOGLE_DARK)
        assertEquals(ShellCasingVariant.CRYSTAL_PRISM, resolved)
    }

    @Test
    fun fromId_parsesValidAndHandlesFallbacks() {
        assertEquals(ShellCasingVariant.SANCTUARY_ALCOVE, ShellCasingVariant.fromId("sanctuary_alcove"))
        assertEquals(ShellCasingVariant.ANTIGRAV_DAIS, ShellCasingVariant.fromId("antigrav_dais"))
        assertEquals(ShellCasingVariant.HEX_STASIS_CHAMBER, ShellCasingVariant.fromId("hex_stasis_chamber"))
        assertEquals(ShellCasingVariant.CRYSTAL_PRISM, ShellCasingVariant.fromId("crystal_prism"))
        assertEquals(ShellCasingVariant.THEME_ADAPTIVE, ShellCasingVariant.fromId(null))
        assertEquals(ShellCasingVariant.THEME_ADAPTIVE, ShellCasingVariant.fromId("invalid_casing_id"))
    }
}
