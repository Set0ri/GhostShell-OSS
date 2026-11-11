package com.example.ui.components

import org.junit.Assert.*
import org.junit.Test

class DracoAndHarryFrameMapperTest {

    @Test
    fun dracoSittingState_neverReturnsClimbingFramesAndPreservesMeatFrames() {
        val climbFrames = listOf(12, 13, 14)

        for (shimeFrame in 1..48) {
            val mapped = DracoFrameMapper.mapFrame(shimeFrame, AvatarState.SITTING)
            assertFalse(
                "Draco sitting state must NEVER map to climb cell ($mapped) for input $shimeFrame",
                climbFrames.contains(mapped)
            )
        }

        for (meatFrame in DracoFrameMapper.MEAT_FRAMES) {
            assertEquals(
                "Draco meat frame $meatFrame must be preserved in SITTING state",
                meatFrame,
                DracoFrameMapper.mapFrame(meatFrame, AvatarState.SITTING)
            )
        }

        for (tick in 0..100) {
            val fallback = DracoFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(climbFrames.contains(fallback))
            assertTrue(DracoFrameMapper.SITTING_FRAMES.contains(fallback))
        }
    }

    @Test
    fun harrySittingState_neverReturnsClimbingFramesAndPreservesMeatFrames() {
        val climbFrames = listOf(12, 13, 14)

        for (shimeFrame in 1..48) {
            val mapped = HarryFrameMapper.mapFrame(shimeFrame, AvatarState.SITTING)
            assertFalse(
                "Harry sitting state must NEVER map to climb cell ($mapped) for input $shimeFrame",
                climbFrames.contains(mapped)
            )
        }

        for (meatFrame in HarryFrameMapper.MEAT_FRAMES) {
            assertEquals(
                "Harry meat frame $meatFrame must be preserved in SITTING state",
                meatFrame,
                HarryFrameMapper.mapFrame(meatFrame, AvatarState.SITTING)
            )
        }

        for (tick in 0..100) {
            val fallback = HarryFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(climbFrames.contains(fallback))
            assertTrue(HarryFrameMapper.SITTING_FRAMES.contains(fallback))
        }
    }

    @Test
    fun walkingAndFallingStates_mapCorrectlyForDracoAndHarry() {
        assertEquals(1, DracoFrameMapper.mapFrame(4, AvatarState.WALKING))
        assertEquals(1, HarryFrameMapper.mapFrame(4, AvatarState.WALKING))

        assertEquals(4, DracoFrameMapper.mapFrame(4, AvatarState.FALLING))
        assertEquals(22, DracoFrameMapper.mapFrame(22, AvatarState.FALLING))
        assertEquals(DracoFrameMapper.LANDING_SPLAT_FRAME, DracoFrameMapper.mapFrame(18, AvatarState.FALLING))

        assertEquals(4, HarryFrameMapper.mapFrame(4, AvatarState.FALLING))
        assertEquals(22, HarryFrameMapper.mapFrame(22, AvatarState.FALLING))
        assertEquals(HarryFrameMapper.LANDING_SPLAT_FRAME, HarryFrameMapper.mapFrame(18, AvatarState.FALLING))
    }

    @Test
    fun specialActions_preserveSerpensortiaAndExpelliarmusFrames() {
        for (frame in DracoFrameMapper.SERPENSORTIA_FRAMES) {
            assertEquals(frame, DracoFrameMapper.mapFrame(frame, AvatarState.CHEERING))
        }
        for (frame in HarryFrameMapper.EXPELLIARMUS_FRAMES) {
            assertEquals(frame, HarryFrameMapper.mapFrame(frame, AvatarState.CHEERING))
        }
    }

    @Test
    fun sittingFallbackNeverSnapsToHorizontalSleepingFrame33_andPreviewActionsUseMultiFrameCustomSequences() {
        assertFalse("Draco SITTING_FRAMES must not include horizontal sleep frame 33", DracoFrameMapper.SITTING_FRAMES.contains(33))
        assertFalse("Harry SITTING_FRAMES must not include horizontal sleep frame 33", HarryFrameMapper.SITTING_FRAMES.contains(33))
        assertEquals(33, DracoFrameMapper.mapFrame(33, AvatarState.SITTING))
        assertEquals(33, HarryFrameMapper.mapFrame(33, AvatarState.SITTING))

        for (tick in 0..50) {
            assertNotEquals(33, DracoFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick))
            assertNotEquals(33, HarryFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick))
        }

        for (shellId in listOf("draco_shimeji", "harry_shimeji")) {
            val actions = CompanionActionRegistry.getActionsForShell(shellId).associateBy { it.key }
            assertEquals(listOf(33), actions.getValue("sleep").frameIndices)
            for (actKey in listOf("run", "dash", "meat_feast", "sleep", "balloon", "blush", "star_eyes", "special")) {
                assertTrue(
                    "$shellId action '$actKey' must populate customActionFrames so walkStrip or static single frames do not hijack preview",
                    actions.getValue(actKey).customActionFrames.size >= 6
                )
            }
        }
    }

    @Test
    fun dracoAndHarrySoloExtraActions_andProgressiveCoupleStages_areRegisteredWithCustomFrames() {
        val dracoActions = CompanionActionRegistry.getActionsForShell("draco_shimeji").associateBy { it.key }
        val harryActions = CompanionActionRegistry.getActionsForShell("harry_shimeji").associateBy { it.key }

        val dracoSoloKeys = listOf("pout_sneer", "potions_brew", "broom_flight", "origami_crane", "green_apple", "malfoy_badge")
        val harrySoloKeys = listOf("golden_snitch", "expecto_patronum", "firebolt_flight", "hedwig_post", "marauders_map", "treacle_tart")
        val coupleStageKeys = listOf(
            "couple_bump", "couple_flirt", "couple_scarf", "couple_ask_ball",
            "couple_dance", "couple_sit_together", "couple_cuddle", "couple_kiss"
        )

        for (key in dracoSoloKeys + coupleStageKeys) {
            val def = dracoActions[key]
            assertNotNull("Draco must register action '$key'", def)
            assertEquals(key, def!!.key)
            assertTrue("Draco action '$key' must have >= 4 customActionFrames", def.customActionFrames.size >= 4)
        }

        for (key in harrySoloKeys + coupleStageKeys) {
            val def = harryActions[key]
            assertNotNull("Harry must register action '$key'", def)
            assertEquals(key, def!!.key)
            assertTrue("Harry action '$key' must have >= 4 customActionFrames", def.customActionFrames.size >= 4)
        }

        assertEquals(
            "Draco idle action must expose all 8 blink-cycle customActionFrames",
            8,
            dracoActions.getValue("idle").customActionFrames.size
        )
        assertEquals(
            "Harry idle action must expose all 8 blink-cycle customActionFrames",
            8,
            harryActions.getValue("idle").customActionFrames.size
        )

        for (key in dracoSoloKeys + harrySoloKeys + coupleStageKeys) {
            assertTrue(
                "TinyAvatarAnimationPipeline must recognize '$key' as a custom solo/couple action",
                com.example.tinyavatar.TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction(key)
            )
        }
    }
}

