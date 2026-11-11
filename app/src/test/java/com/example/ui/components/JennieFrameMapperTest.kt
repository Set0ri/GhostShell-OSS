package com.example.ui.components

import org.junit.Assert.*
import org.junit.Test

class JennieFrameMapperTest {

    @Test
    fun sittingState_neverReturnsCrawlingOrClimbingFrames() {
        val crawlAndClimbFrames = listOf(12, 13, 14, 23, 24, 25)

        // Test all possible standard Shimeji input frames from 1 to 48
        for (shimeFrame in 1..48) {
            val mapped = JennieFrameMapper.mapFrame(shimeFrame, AvatarState.SITTING)
            assertFalse(
                "Sitting state must NEVER map to crawl or climb cell () for input ",
                crawlAndClimbFrames.contains(mapped)
            )
        }

        // Test fallback frames over 100 consecutive ticks
        for (tick in 0..100) {
            val fallback = JennieFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(
                "Fallback sitting must NEVER produce crawl or climb cell () at tick ",
                crawlAndClimbFrames.contains(fallback)
            )
            assertTrue(
                "Fallback sitting must produce a recognized sitting frame (11, 15, 26, 30)",
                JennieFrameMapper.SITTING_FRAMES.contains(fallback)
            )
        }
    }

    @Test
    fun sittingState_mapsStandardSittingLookAroundToSeatedGlances() {
        assertEquals(11, JennieFrameMapper.mapFrame(11, AvatarState.SITTING))
        assertEquals(15, JennieFrameMapper.mapFrame(12, AvatarState.SITTING)) // Glance left, NOT crawl 12
        assertEquals(26, JennieFrameMapper.mapFrame(13, AvatarState.SITTING)) // Glance right, NOT crawl 13
        assertEquals(30, JennieFrameMapper.mapFrame(14, AvatarState.SITTING)) // Head tilt, NOT crawl 14
    }

    @Test
    fun sittingState_preservesExplicitSweetSnackingFrames() {
        for (sweetFrame in listOf(16, 27, 28, 17, 29)) {
            assertEquals(
                "Explicit strawberry sweet frame  must be preserved in SITTING state",
                sweetFrame,
                JennieFrameMapper.mapFrame(sweetFrame, AvatarState.SITTING)
            )
        }
    }

    @Test
    fun walkingState_neverReturnsMoonFloatCell() {
        // Shimeji walk frame 4 must NEVER return 4 (which is Moon float on Jennie sheet)
        val mapped4 = JennieFrameMapper.mapFrame(4, AvatarState.WALKING)
        assertNotEquals(4, mapped4)
        assertEquals(1, mapped4)

        // Verify across 100 ticks that walking never returns cell 4
        for (tick in 0..100) {
            val fallback = JennieFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertNotEquals("Walking fallback must never produce Moon float cell 4", 4, fallback)
        }
    }

    @Test
    fun fallingState_mapsToMoonFloatAndLandingBounce() {
        // Frame 4 maps to IN_AIR_FLOAT_FRAME (4)
        assertEquals(4, JennieFrameMapper.mapFrame(4, AvatarState.FALLING))

        // Floor impact frames 18 and 19 map to landing splat and bounce
        assertEquals(18, JennieFrameMapper.mapFrame(18, AvatarState.FALLING))
        assertEquals(19, JennieFrameMapper.mapFrame(19, AvatarState.FALLING))

        // Fallback sequence contains in-air float and landing splat
        val fallCycle = (0..3).map { JennieFrameMapper.getFallbackFrameForState(AvatarState.FALLING, it) }
        assertEquals(listOf(4, 4, 18, 19), fallCycle)
    }

    @Test
    fun explicitActions_crawlingAndSoloSpinPreservedDuringWalkingState() {
        assertEquals(12, JennieFrameMapper.mapFrame(12, AvatarState.WALKING))
        assertEquals(13, JennieFrameMapper.mapFrame(13, AvatarState.WALKING))
        assertEquals(14, JennieFrameMapper.mapFrame(14, AvatarState.WALKING))
    }

    @Test
    fun jennieActions_registeredInCompanionActionRegistry() {
        val actions = CompanionActionRegistry.getActionsForShell("jennie_shimeji")
        assertTrue("Jennie must have actions registered", actions.isNotEmpty())
        assertTrue("Jennie should have at least 15 actions", actions.size >= 15)

        val keys = actions.map { it.key }
        assertTrue(keys.contains("idle"))
        assertTrue(keys.contains("walk"))
        assertTrue(keys.contains("run"))
        assertTrue(keys.contains("dash"))
        assertTrue(keys.contains("sit"))
        assertTrue(keys.contains("strawberry_latte"))
        assertTrue(keys.contains("fall_float"))
        assertTrue(keys.contains("star_eyes"))
        assertTrue(keys.contains("cheer"))
        assertTrue(keys.contains("heart_kiss"))
        assertTrue(keys.contains("crawl"))
        assertTrue(keys.contains("solo_spin"))
        assertTrue(keys.contains("fall"))
        assertTrue(keys.contains("landing"))
        assertTrue(keys.contains("sleep"))
        assertTrue(keys.contains("climb"))
        assertTrue(keys.contains("ceiling"))
        assertTrue(keys.contains("peek"))
    }

    @Test
    fun jennieShell_registeredInCompanionShellRegistry() {
        val shell = CompanionShellRegistry.find("jennie_shimeji")
        assertNotNull(shell)
        assertEquals("jennie_shimeji", shell.id)
        assertEquals("Jennie (BLACKPINK)", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("jennie", shell.assetDirectory)
    }
}
