package com.example.ui.components

import org.junit.Assert.*
import org.junit.Test

class KaoriFrameMapperTest {

    @Test
    fun sittingState_neverReturnsClimbingFramesAndPreservesMeatFrames() {
        val climbFrames = listOf(12, 13, 14)

        for (shimeFrame in 1..48) {
            val mapped = KaoriFrameMapper.mapFrame(shimeFrame, AvatarState.SITTING)
            assertFalse(
                "Sitting state must NEVER map to climb cell ($mapped) for input $shimeFrame",
                climbFrames.contains(mapped)
            )
        }

        // Explicit meat-eating frames (34..37) must be preserved in SITTING state (Luffy parity)
        for (meatFrame in KaoriFrameMapper.MEAT_FRAMES) {
            assertEquals(
                "Meat frame $meatFrame must be preserved in SITTING state",
                meatFrame,
                KaoriFrameMapper.mapFrame(meatFrame, AvatarState.SITTING)
            )
        }

        for (tick in 0..100) {
            val fallback = KaoriFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(
                "Fallback sitting must NEVER produce climb cell ($fallback) at tick $tick",
                climbFrames.contains(fallback)
            )
            assertTrue(
                "Fallback sitting must produce a recognized sitting frame (11, 30, 31, 32)",
                KaoriFrameMapper.SITTING_FRAMES.contains(fallback)
            )
        }
    }

    @Test
    fun walkingState_mapsToAlternatingFramesAndNeverBalloon() {
        val mapped1 = KaoriFrameMapper.mapFrame(1, AvatarState.WALKING)
        val mapped2 = KaoriFrameMapper.mapFrame(2, AvatarState.WALKING)
        val mapped3 = KaoriFrameMapper.mapFrame(3, AvatarState.WALKING)
        val mapped4 = KaoriFrameMapper.mapFrame(4, AvatarState.WALKING)

        assertEquals(1, mapped1)
        assertEquals(2, mapped2)
        assertEquals(3, mapped3)
        assertEquals(1, mapped4) // Never cell 4 (balloon) during walk

        for (crawlFrame in KaoriFrameMapper.CRAWLING_FRAMES) {
            assertEquals(crawlFrame, KaoriFrameMapper.mapFrame(crawlFrame, AvatarState.WALKING))
        }

        for (tick in 0..50) {
            val fallback = KaoriFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertTrue(
                "Walking fallback must produce a recognized walking frame (2, 3)",
                KaoriFrameMapper.WALKING_FRAMES.contains(fallback)
            )
        }
    }

    @Test
    fun fallingState_mapsToBalloonDescentAndLandingFrames() {
        assertEquals(4, KaoriFrameMapper.mapFrame(4, AvatarState.FALLING))
        assertEquals(22, KaoriFrameMapper.mapFrame(22, AvatarState.FALLING))
        assertEquals(KaoriFrameMapper.LANDING_SPLAT_FRAME, KaoriFrameMapper.mapFrame(18, AvatarState.FALLING))
        assertEquals(KaoriFrameMapper.LANDING_RECOVERY_FRAME, KaoriFrameMapper.mapFrame(19, AvatarState.FALLING))
    }

    @Test
    fun specialAction_preservesKoiBlazeFrames() {
        for (frame in KaoriFrameMapper.KOI_BLAZE_FRAMES) {
            assertEquals(
                "Koi Blaze frame $frame must be preserved in CHEERING state",
                frame,
                KaoriFrameMapper.mapFrame(frame, AvatarState.CHEERING)
            )
        }
    }

    @Test
    fun kaoriShell_registeredInCompanionShellRegistry() {
        val shell = CompanionShellRegistry.find("kaori_shimeji")
        assertNotNull("Kaori shell must be registered", shell)
        assertEquals("kaori_shimeji", shell.id)
        assertEquals("Kaori (Ember Koi Mystic)", shell.name)
        assertEquals("kaori", shell.assetDirectory)
        assertTrue(CompanionShellRegistry.getAllShells().any { it.id == "kaori_shimeji" })
    }

    @Test
    fun kaoriShell_hasFullActionParityWithLuffyInCompanionActionRegistry() {
        val actions = CompanionActionRegistry.getActionsForShell("kaori_shimeji")
        val keys = actions.map { it.key }.toSet()
        val expectedKeys = setOf(
            "idle", "walk", "run", "dash", "sit", "meat", "meat_feast",
            "sleep", "jump", "fall", "landing", "climb", "crawl",
            "ceiling", "peek", "dragged", "balloon", "cheer",
            "blush", "star_eyes", "special",
            "koi_spirit_summon", "paper_lantern", "kitsune_mask",
            "taiyaki_treat", "sensu_fan_dance", "koi_cloud_ride",
            "shamisen_riff", "ramen_slurp", "omikuji_fortune", "twin_koi_vortex",
            "hanabi_sparkler", "origami_koi_flock", "kitsune_fire_tails", "torii_ripple_leap"
        )
        assertEquals(expectedKeys, keys)
        val twelveFrameKeys = listOf(
            "shamisen_riff", "ramen_slurp", "omikuji_fortune", "twin_koi_vortex",
            "hanabi_sparkler", "origami_koi_flock", "kitsune_fire_tails", "torii_ripple_leap"
        )
        for (actKey in twelveFrameKeys) {
            val actDef = actions.first { it.key == actKey }
            assertEquals("12-frame action $actKey must have 12 frames", 12, actDef.customActionFrames.size)
            assertEquals("actions/$actKey/frame_0.png", actDef.customActionFrames.first())
            assertEquals("actions/$actKey/frame_11.png", actDef.customActionFrames.last())
        }
        val special = actions.first { it.key == "special" }
        assertEquals("Koi Blaze", special.displayName)
        assertEquals(10, special.customActionFrames.size)
        assertEquals("actions/koi_blaze/frame_0.png", special.customActionFrames.first())
    }
}
