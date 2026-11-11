package com.example.ui.components

import org.junit.Assert.*
import org.junit.Test

class KorraFrameMapperTest {

    @Test
    fun sittingState_neverReturnsClimbingFramesAndPreservesMeatFrames() {
        val climbFrames = listOf(12, 13, 14)

        for (shimeFrame in 1..48) {
            val mapped = KorraFrameMapper.mapFrame(shimeFrame, AvatarState.SITTING)
            assertFalse(
                "Sitting state must NEVER map to climb cell ($mapped) for input $shimeFrame",
                climbFrames.contains(mapped)
            )
        }

        // Explicit meat-eating frames (34..37) must be preserved in SITTING state (Luffy parity)
        for (meatFrame in KorraFrameMapper.MEAT_FRAMES) {
            assertEquals(
                "Meat frame $meatFrame must be preserved in SITTING state",
                meatFrame,
                KorraFrameMapper.mapFrame(meatFrame, AvatarState.SITTING)
            )
        }

        for (tick in 0..100) {
            val fallback = KorraFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(
                "Fallback sitting must NEVER produce climb cell ($fallback) at tick $tick",
                climbFrames.contains(fallback)
            )
            assertTrue(
                "Fallback sitting must produce a recognized sitting frame (11, 30, 31, 32)",
                KorraFrameMapper.SITTING_FRAMES.contains(fallback)
            )
        }
    }

    @Test
    fun walkingState_mapsToAlternatingFramesAndNeverBalloon() {
        val mapped1 = KorraFrameMapper.mapFrame(1, AvatarState.WALKING)
        val mapped2 = KorraFrameMapper.mapFrame(2, AvatarState.WALKING)
        val mapped3 = KorraFrameMapper.mapFrame(3, AvatarState.WALKING)
        val mapped4 = KorraFrameMapper.mapFrame(4, AvatarState.WALKING)

        assertEquals(1, mapped1)
        assertEquals(2, mapped2)
        assertEquals(3, mapped3)
        assertEquals(1, mapped4) // Never cell 4 (balloon/glider) during walk

        for (crawlFrame in KorraFrameMapper.CRAWLING_FRAMES) {
            assertEquals(crawlFrame, KorraFrameMapper.mapFrame(crawlFrame, AvatarState.WALKING))
        }

        for (tick in 0..50) {
            val fallback = KorraFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertTrue(
                "Walking fallback must produce a recognized walking frame (2, 3)",
                KorraFrameMapper.WALKING_FRAMES.contains(fallback)
            )
        }
    }

    @Test
    fun fallingState_mapsToBalloonDescentAndLandingFrames() {
        assertEquals(4, KorraFrameMapper.mapFrame(4, AvatarState.FALLING))
        assertEquals(22, KorraFrameMapper.mapFrame(22, AvatarState.FALLING))
        assertEquals(KorraFrameMapper.LANDING_SPLAT_FRAME, KorraFrameMapper.mapFrame(18, AvatarState.FALLING))
        assertEquals(KorraFrameMapper.LANDING_RECOVERY_FRAME, KorraFrameMapper.mapFrame(19, AvatarState.FALLING))
    }

    @Test
    fun specialAction_preservesAvatarStateFrames() {
        for (frame in KorraFrameMapper.AVATAR_STATE_FRAMES) {
            assertEquals(
                "Avatar State frame $frame must be preserved in CHEERING state",
                frame,
                KorraFrameMapper.mapFrame(frame, AvatarState.CHEERING)
            )
        }
    }

    @Test
    fun korraShell_registeredInCompanionShellRegistry() {
        val shell = CompanionShellRegistry.find("korra_shimeji")
        assertNotNull("Korra shell must be registered", shell)
        assertEquals("korra_shimeji", shell.id)
        assertEquals("Avatar Korra", shell.name)
        assertEquals("korra", shell.assetDirectory)
        assertTrue(CompanionShellRegistry.getAllShells().any { it.id == "korra_shimeji" })
    }

    @Test
    fun korraShell_hasFull24FrameActionSuiteAndLuffyParityInCompanionActionRegistry() {
        val actions = CompanionActionRegistry.getActionsForShell("korra_shimeji")
        val keys = actions.map { it.key }.toSet()
        val expectedKeys = setOf(
            "idle", "walk", "run", "dash", "sit", "meat", "meat_feast",
            "sleep", "jump", "fall", "landing", "climb", "crawl",
            "ceiling", "peek", "dragged", "balloon", "cheer",
            "blush", "star_eyes", "special",
            "four_elements", "water_vortex", "fire_daggers", "earth_boulder_toss",
            "air_scooter", "sea_prune_noodles", "spirit_portal", "raava_avatar_spiral"
        )
        assertEquals(expectedKeys, keys)

        for (actDef in actions) {
            assertEquals(
                "Every Avatar Korra action (${actDef.key}) must have 24 customActionFrames",
                24,
                actDef.customActionFrames.size
            )
            assertEquals(
                if (actDef.key == "special") "actions/avatar_state/frame_0.png" else "actions/${actDef.key}/frame_0.png",
                actDef.customActionFrames.first()
            )
            assertEquals(
                if (actDef.key == "special") "actions/avatar_state/frame_23.png" else "actions/${actDef.key}/frame_23.png",
                actDef.customActionFrames.last()
            )
        }
    }
}
