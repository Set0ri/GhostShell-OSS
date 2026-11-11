package com.example

import com.example.ui.components.AvatarState
import com.example.ui.components.overlay.CompanionLighting
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Parity tests for the Android lighting model. Expected values match the desktop
 * System 54 tests in desktop_electron/tests/test_electron_parity.js.
 */
class CompanionLightingTest {

    @Test
    fun groundedShadowIsAtFullBaseOpacity() {
        val s = CompanionLighting.contactShadow(0f, 120f, CompanionLighting.Footprint.DEFAULT)
        assertEquals(CompanionLighting.SHADOW_BASE_OPACITY, s.opacity, 1e-6f)
        assertEquals(120f * 0.46f, s.width, 1e-4f)
        assertTrue(s.visible)
    }

    @Test
    fun shadowFadesShrinksWithHeightAndVanishesAtCeiling() {
        val ground = CompanionLighting.contactShadow(0f, 120f, CompanionLighting.Footprint.DEFAULT)
        val mid = CompanionLighting.contactShadow(120f, 120f, CompanionLighting.Footprint.DEFAULT)
        val ceiling = CompanionLighting.contactShadow(900f, 120f, CompanionLighting.Footprint.CRAWL)
        assertTrue(mid.opacity < ground.opacity * 0.4f)
        assertTrue(mid.width < ground.width)
        assertFalse(ceiling.visible)
    }

    @Test
    fun sleepingFootprintIsWiderThanStanding() {
        val stand = CompanionLighting.contactShadow(0f, 120f, CompanionLighting.footprintFor(AvatarState.IDLE, false))
        val sleep = CompanionLighting.contactShadow(0f, 120f, CompanionLighting.footprintFor(AvatarState.IDLE, true))
        assertTrue(sleep.width > stand.width * 1.3f)
    }

    @Test
    fun auraLevelsMatchDesktop() {
        assertEquals(1.0f, CompanionLighting.auraLevel(AvatarState.IDLE, false, false), 0f)
        assertEquals(0.45f, CompanionLighting.auraLevel(AvatarState.IDLE, false, true), 0f)
        assertEquals(1.75f, CompanionLighting.auraLevel(AvatarState.CHEERING, false, false), 0f)
        assertEquals(1.3f, CompanionLighting.auraLevel(AvatarState.WALKING, true, false), 0f)
        assertEquals(1.25f, CompanionLighting.auraLevel(AvatarState.FALLING, false, false), 0f)
    }

    @Test
    fun onlyProfiledCharactersGetSignatureLight() {
        val vesper = CompanionLighting.profileFor("vesper")
        assertNotNull(vesper)
        assertEquals(0xA78BFA, vesper!!.auraRgb) // rgb(167, 139, 250), same as desktop
        assertEquals(5, vesper.motes)

        val ignis = CompanionLighting.profileFor("ignis")
        assertNotNull(ignis)
        assertEquals(0xF97316, ignis!!.auraRgb) // rgb(249, 115, 22), same as desktop
        assertEquals(0xFDE047, ignis.accentRgb)
        assertEquals(5, ignis.motes)

        val draco = CompanionLighting.profileFor("draco")
        assertNotNull(draco)
        assertEquals(0x34D399, draco!!.auraRgb) // rgb(52, 211, 153), same as desktop
        assertEquals(0xE2E8F0, draco.accentRgb)
        assertEquals(5, draco.motes)

        val harry = CompanionLighting.profileFor("harry")
        assertNotNull(harry)
        assertEquals(0xEF4444, harry!!.auraRgb) // rgb(239, 68, 68), same as desktop
        assertEquals(0xFBBF24, harry.accentRgb)
        assertEquals(5, harry.motes)

        val kaori = CompanionLighting.profileFor("kaori")
        assertNotNull(kaori)
        assertEquals(0xA78BFA, kaori!!.auraRgb) // rgb(167, 139, 250), same as desktop
        assertEquals(0xFB923C, kaori.accentRgb) // rgb(251, 146, 60), same as desktop
        assertEquals(5, kaori.motes)

        assertNull(CompanionLighting.profileFor("luffy"))
        assertNull(CompanionLighting.profileFor(null))
    }
}
