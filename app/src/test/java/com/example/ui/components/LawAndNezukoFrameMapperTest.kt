package com.example.ui.components

import org.junit.Assert.*
import org.junit.Test

class LawAndNezukoFrameMapperTest {

    private val lawCrawlAndClimb = listOf(21, 22, 23, 24, 25)
    private val nezukoCrawlAndClimb = listOf(18, 19, 20, 21, 22, 23)

    // ==========================================
    // 1. Law FrameMapper Tests
    // ==========================================
    @Test
    fun law_sittingState_neverReturnsCrawlingOrClimbingFrames() {
        for (frame in 1..48) {
            val mapped = LawFrameMapper.mapFrame(frame, AvatarState.SITTING)
            assertFalse(
                "Law sitting state must NEVER map to crawl/climb ($mapped) for input $frame",
                lawCrawlAndClimb.contains(mapped)
            )
        }
        for (tick in 0..50) {
            val fallback = LawFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(lawCrawlAndClimb.contains(fallback))
            assertTrue(LawFrameMapper.SITTING_FRAMES.contains(fallback))
        }
    }

    @Test
    fun law_walkingState_neverReturnsFallingFrame30() {
        val mapped4 = LawFrameMapper.mapFrame(4, AvatarState.WALKING)
        assertNotEquals(30, mapped4)
        assertEquals(1, mapped4)

        for (tick in 0..50) {
            val fallback = LawFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertNotEquals(30, fallback)
        }
    }

    @Test
    fun law_preservesSpecialActionRoomShamblesFrames() {
        for (frame in LawFrameMapper.SPECIAL_ACTION_FRAMES) {
            val mapped = LawFrameMapper.mapFrame(frame, AvatarState.SITTING)
            assertEquals("Explicit room_shambles frame $frame must be preserved", frame, mapped)
        }
    }

    @Test
    fun law_actionsRegisteredInCompanionActionRegistry() {
        val actions = CompanionActionRegistry.getActionsForShell("law_shimeji")
        assertTrue("Law actions must not be empty", actions.isNotEmpty())
        val keys = actions.map { it.key }
        assertTrue(keys.contains("idle"))
        assertTrue(keys.contains("walk"))
        assertTrue(keys.contains("run"))
        assertTrue(keys.contains("sit"))
        assertTrue(keys.contains("room_shambles"))
        assertTrue(keys.contains("sleep"))
        assertTrue(keys.contains("cheer"))
        assertTrue(keys.contains("fall"))
        assertTrue(keys.contains("balloon"))
        assertTrue(keys.contains("climb"))
        assertTrue(keys.contains("crawl"))
        val roomAction = actions.find { it.key == "room_shambles" }
        assertNotNull("room_shambles action must exist", roomAction)
        assertEquals(10, roomAction!!.customActionFrames.size)
        assertTrue(roomAction.customActionFrames.first().startsWith("actions/room_shambles/"))
    }

    // ==========================================
    // 2. Nezuko FrameMapper Tests
    // ==========================================
    @Test
    fun nezuko_sittingState_neverReturnsCrawlingOrClimbingFrames() {
        for (frame in 1..48) {
            val mapped = NezukoFrameMapper.mapFrame(frame, AvatarState.SITTING)
            assertFalse(
                "Nezuko sitting state must NEVER map to crawl/climb ($mapped) for input $frame",
                nezukoCrawlAndClimb.contains(mapped)
            )
        }
        for (tick in 0..50) {
            val fallback = NezukoFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(nezukoCrawlAndClimb.contains(fallback))
            assertTrue(NezukoFrameMapper.SITTING_FRAMES.contains(fallback))
        }
    }

    @Test
    fun nezuko_walkingState_neverReturnsFallingFrame30() {
        val mapped4 = NezukoFrameMapper.mapFrame(4, AvatarState.WALKING)
        assertNotEquals(30, mapped4)
        assertEquals(1, mapped4)

        for (tick in 0..50) {
            val fallback = NezukoFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertNotEquals(30, fallback)
        }
    }

    @Test
    fun nezuko_preservesSpecialActionExplodingBloodFrames() {
        for (frame in NezukoFrameMapper.SPECIAL_ACTION_FRAMES) {
            val mapped = NezukoFrameMapper.mapFrame(frame, AvatarState.SITTING)
            assertEquals("Explicit exploding_blood frame $frame must be preserved", frame, mapped)
        }
    }

    @Test
    fun nezuko_actionsRegisteredInCompanionActionRegistry() {
        val actions = CompanionActionRegistry.getActionsForShell("nezuko_shimeji")
        assertTrue("Nezuko actions must not be empty", actions.isNotEmpty())
        val keys = actions.map { it.key }
        assertTrue(keys.contains("idle"))
        assertTrue(keys.contains("walk"))
        assertTrue(keys.contains("run"))
        assertTrue(keys.contains("dash"))
        assertTrue(keys.contains("sit"))
        assertTrue(keys.contains("exploding_blood"))
        assertTrue(keys.contains("sleep"))
        assertTrue(keys.contains("cheer"))
        assertTrue(keys.contains("fall"))
        assertTrue(keys.contains("balloon"))
        assertTrue(keys.contains("climb"))
        assertTrue(keys.contains("crawl"))
        val expAction = actions.find { it.key == "exploding_blood" }
        assertNotNull("exploding_blood action must exist", expAction)
        assertEquals(12, expAction!!.customActionFrames.size)
        assertTrue(expAction.customActionFrames.first().startsWith("actions/exploding_blood/"))
    }
}
