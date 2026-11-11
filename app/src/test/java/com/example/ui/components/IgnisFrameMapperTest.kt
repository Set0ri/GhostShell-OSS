package com.example.ui.components

import org.junit.Assert.*
import org.junit.Test

class IgnisFrameMapperTest {

    @Test
    fun sittingState_neverReturnsClimbingFramesAndPreservesMeatFrames() {
        val climbFrames = listOf(12, 13, 14)

        for (shimeFrame in 1..48) {
            val mapped = IgnisFrameMapper.mapFrame(shimeFrame, AvatarState.SITTING)
            assertFalse(
                "Sitting state must NEVER map to climb cell ($mapped) for input $shimeFrame",
                climbFrames.contains(mapped)
            )
        }

        // Explicit meat-eating frames (34..37) must be preserved in SITTING state (Luffy parity)
        for (meatFrame in IgnisFrameMapper.MEAT_FRAMES) {
            assertEquals(
                "Meat frame $meatFrame must be preserved in SITTING state",
                meatFrame,
                IgnisFrameMapper.mapFrame(meatFrame, AvatarState.SITTING)
            )
        }

        for (tick in 0..100) {
            val fallback = IgnisFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(
                "Fallback sitting must NEVER produce climb cell ($fallback) at tick $tick",
                climbFrames.contains(fallback)
            )
            assertTrue(
                "Fallback sitting must produce a recognized sitting frame (11, 30, 31, 32, 33)",
                IgnisFrameMapper.SITTING_FRAMES.contains(fallback)
            )
        }
    }

    @Test
    fun walkingState_mapsToAlternatingFramesAndNeverBalloon() {
        val mapped1 = IgnisFrameMapper.mapFrame(1, AvatarState.WALKING)
        val mapped2 = IgnisFrameMapper.mapFrame(2, AvatarState.WALKING)
        val mapped3 = IgnisFrameMapper.mapFrame(3, AvatarState.WALKING)
        val mapped4 = IgnisFrameMapper.mapFrame(4, AvatarState.WALKING)

        assertEquals(1, mapped1)
        assertEquals(2, mapped2)
        assertEquals(3, mapped3)
        assertEquals(1, mapped4) // Never cell 4 (balloon) during walk

        for (crawlFrame in IgnisFrameMapper.CRAWLING_FRAMES) {
            assertEquals(crawlFrame, IgnisFrameMapper.mapFrame(crawlFrame, AvatarState.WALKING))
        }

        for (tick in 0..50) {
            val fallback = IgnisFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertTrue(
                "Walking fallback must produce a recognized walking frame (2, 3)",
                IgnisFrameMapper.WALKING_FRAMES.contains(fallback)
            )
        }
    }

    @Test
    fun fallingState_mapsToBalloonDescentAndLandingFrames() {
        assertEquals(4, IgnisFrameMapper.mapFrame(4, AvatarState.FALLING))
        assertEquals(22, IgnisFrameMapper.mapFrame(22, AvatarState.FALLING))
        assertEquals(IgnisFrameMapper.LANDING_SPLAT_FRAME, IgnisFrameMapper.mapFrame(18, AvatarState.FALLING))
        assertEquals(IgnisFrameMapper.LANDING_RECOVERY_FRAME, IgnisFrameMapper.mapFrame(19, AvatarState.FALLING))
    }

    @Test
    fun specialAction_preservesSolarFlareFrames() {
        for (frame in IgnisFrameMapper.SOLAR_FLARE_FRAMES) {
            assertEquals(
                "Solar Flare frame $frame must be preserved in CHEERING state",
                frame,
                IgnisFrameMapper.mapFrame(frame, AvatarState.CHEERING)
            )
        }
    }

    @Test
    fun ignisShell_registeredInCompanionShellRegistry() {
        val shell = CompanionShellRegistry.find("ignis_shimeji")
        assertNotNull("Ignis shell must be registered", shell)
        assertEquals("ignis_shimeji", shell.id)
        assertEquals("Ignis (Solar Ember Spirit)", shell.name)
        assertEquals("ignis", shell.assetDirectory)
        assertTrue(CompanionShellRegistry.getAllShells().any { it.id == "ignis_shimeji" })
    }

    @Test
    fun ignisShell_hasFullActionParityWithLuffyInCompanionActionRegistry() {
        val actions = CompanionActionRegistry.getActionsForShell("ignis_shimeji")
        val keys = actions.map { it.key }.toSet()
        val expectedKeys = setOf(
            "idle", "walk", "run", "dash", "sit", "meat", "meat_feast",
            "sleep", "jump", "fall", "landing", "climb", "crawl",
            "ceiling", "peek", "dragged", "balloon", "cheer",
            "blush", "star_eyes", "special"
        )
        assertEquals(expectedKeys, keys)
        val special = actions.first { it.key == "special" }
        assertEquals("Solar Flare", special.displayName)
        assertEquals(10, special.customActionFrames.size)
        assertEquals("actions/solar_flare/frame_0.png", special.customActionFrames.first())
    }
}
