package com.example.ui.components

import org.junit.Assert.*
import org.junit.Test

class ChopperFrameMapperTest {

    @Test
    fun sittingState_neverReturnsCrawlingOrClimbingFrames() {
        val crawlAndClimbFrames = listOf(13, 14, 23, 24, 25)

        // Test all possible standard Shimeji input frames from 1 to 48
        for (shimeFrame in 1..48) {
            val mapped = ChopperFrameMapper.mapFrame(shimeFrame, AvatarState.SITTING)
            assertFalse(
                "Sitting state must NEVER map to crawl or climb cell ($mapped) for input $shimeFrame",
                crawlAndClimbFrames.contains(mapped)
            )
        }

        // Test fallback frames over 100 consecutive ticks
        for (tick in 0..100) {
            val fallback = ChopperFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(
                "Fallback sitting must NEVER produce crawl or climb cell ($fallback) at tick $tick",
                crawlAndClimbFrames.contains(fallback)
            )
            assertTrue(
                "Fallback sitting must produce a recognized sitting frame (11, 15, 26, 30)",
                ChopperFrameMapper.SITTING_FRAMES.contains(fallback)
            )
        }
    }

    @Test
    fun sittingState_mapsStandardSittingLookAroundToSeatedGlances() {
        assertEquals(11, ChopperFrameMapper.mapFrame(11, AvatarState.SITTING))
        assertEquals(15, ChopperFrameMapper.mapFrame(12, AvatarState.SITTING)) // Glance left
        assertEquals(26, ChopperFrameMapper.mapFrame(13, AvatarState.SITTING)) // Glance right
        assertEquals(30, ChopperFrameMapper.mapFrame(14, AvatarState.SITTING)) // Head tilt
    }

    @Test
    fun sittingState_preservesExplicitCottonCandyFrames() {
        for (snackFrame in listOf(16, 27, 28, 17, 29)) {
            assertEquals(
                "Explicit cotton candy snack frame $snackFrame must be preserved in SITTING state",
                snackFrame,
                ChopperFrameMapper.mapFrame(snackFrame, AvatarState.SITTING)
            )
        }
    }

    @Test
    fun walkingState_neverReturnsBalloonFloatCell() {
        // Shimeji walk frame 4 must NEVER return 4 (which is Guard Point balloon float on Chopper sheet)
        val mapped4 = ChopperFrameMapper.mapFrame(4, AvatarState.WALKING)
        assertNotEquals(4, mapped4)
        assertEquals(1, mapped4)

        // Verify across 100 ticks that walking never returns cell 4
        for (tick in 0..100) {
            val fallback = ChopperFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertNotEquals("Walking fallback must never produce balloon float cell 4", 4, fallback)
        }
    }

    @Test
    fun fallingState_mapsToBalloonFloatAndLandingBounce() {
        // Frame 4 maps to IN_AIR_FLOAT_FRAME (4)
        assertEquals(4, ChopperFrameMapper.mapFrame(4, AvatarState.FALLING))

        // Floor impact frames 18 and 19 map to landing squish and springy bounce
        assertEquals(18, ChopperFrameMapper.mapFrame(18, AvatarState.FALLING))
        assertEquals(19, ChopperFrameMapper.mapFrame(19, AvatarState.FALLING))

        // Fallback sequence contains in-air balloon float, squish splat, and bounce
        val fallCycle = (0..3).map { ChopperFrameMapper.getFallbackFrameForState(AvatarState.FALLING, it) }
        assertEquals(listOf(4, 4, 18, 19), fallCycle)
    }

    @Test
    fun explicitActions_crawlingAndRollModePreservedDuringWalkingState() {
        assertEquals(13, ChopperFrameMapper.mapFrame(13, AvatarState.WALKING))
        assertEquals(14, ChopperFrameMapper.mapFrame(14, AvatarState.WALKING))
        assertEquals(18, ChopperFrameMapper.mapFrame(18, AvatarState.WALKING))
        assertEquals(19, ChopperFrameMapper.mapFrame(19, AvatarState.WALKING))
    }

    @Test
    fun chopperActions_registeredInCompanionActionRegistry() {
        val actions = CompanionActionRegistry.getActionsForShell("chopper_shimeji")
        assertTrue("Chopper must have actions registered", actions.isNotEmpty())
        assertTrue("Chopper should have at least 18 actions", actions.size >= 18)

        val keys = actions.map { it.key }
        assertTrue(keys.contains("idle"))
        assertTrue(keys.contains("walk"))
        assertTrue(keys.contains("run"))
        assertTrue(keys.contains("dash"))
        assertTrue(keys.contains("sit"))
        assertTrue(keys.contains("cotton_candy"))
        assertTrue(keys.contains("fall_float"))
        assertTrue(keys.contains("star_eyes"))
        assertTrue(keys.contains("cheer"))
        assertTrue(keys.contains("happy_dance"))
        assertTrue(keys.contains("crawl"))
        assertTrue(keys.contains("roll_mode"))
        assertTrue(keys.contains("dragged"))
        assertTrue(keys.contains("fall"))
        assertTrue(keys.contains("landing"))
        assertTrue(keys.contains("sleep"))
        assertTrue(keys.contains("climb"))
        assertTrue(keys.contains("ceiling"))
        assertTrue(keys.contains("peek"))
        assertTrue(keys.contains("heart_gift"))
    }

    @Test
    fun chopperShell_registeredInCompanionShellRegistry() {
        val shell = CompanionShellRegistry.find("chopper_shimeji")
        assertNotNull(shell)
        assertEquals("chopper_shimeji", shell.id)
        assertEquals("Tony Tony Chopper", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("chopper", shell.assetDirectory)
        assertTrue(shell.description.contains("cotton-candy") || shell.description.contains("doctor"))
    }
}
