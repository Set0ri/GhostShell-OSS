package com.example.ui.components

import org.junit.Assert.*
import org.junit.Test

class PipFrameMapperTest {

    @Test
    fun sittingState_neverReturnsCrawlingOrClimbingFrames() {
        val crawlAndClimbFrames = listOf(12, 13, 14, 23, 24, 25)

        // Test all possible standard Shimeji input frames from 1 to 48
        for (shimeFrame in 1..48) {
            val mapped = PipFrameMapper.mapFrame(shimeFrame, AvatarState.SITTING)
            assertFalse(
                "Sitting state must NEVER map to crawl or climb cell ($mapped) for input $shimeFrame",
                crawlAndClimbFrames.contains(mapped)
            )
        }

        // Test fallback frames over 100 consecutive ticks
        for (tick in 0..100) {
            val fallback = PipFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(
                "Fallback sitting must NEVER produce crawl or climb cell ($fallback) at tick $tick",
                crawlAndClimbFrames.contains(fallback)
            )
            assertTrue(
                "Fallback sitting must produce a recognized sitting frame (11, 15, 26, 30)",
                PipFrameMapper.SITTING_FRAMES.contains(fallback)
            )
        }
    }

    @Test
    fun sittingState_mapsStandardSittingLookAroundToSeatedGlances() {
        assertEquals(11, PipFrameMapper.mapFrame(11, AvatarState.SITTING))
        assertEquals(15, PipFrameMapper.mapFrame(12, AvatarState.SITTING)) // Glance left, NOT crawl 12
        assertEquals(26, PipFrameMapper.mapFrame(13, AvatarState.SITTING)) // Glance right, NOT crawl 13
        assertEquals(30, PipFrameMapper.mapFrame(14, AvatarState.SITTING)) // Curious tilt, NOT crawl 14
    }

    @Test
    fun sittingState_preservesExplicitBatterySnackFrames() {
        for (snackFrame in listOf(16, 27, 28, 17, 29)) {
            assertEquals(
                "Explicit battery snack frame $snackFrame must be preserved in SITTING state",
                snackFrame,
                PipFrameMapper.mapFrame(snackFrame, AvatarState.SITTING)
            )
        }
    }

    @Test
    fun walkingState_neverReturnsUmbrellaFloatCell() {
        // Shimeji walk frame 4 must NEVER return 4 (which is umbrella balloon float on Pip sheet)
        val mapped4 = PipFrameMapper.mapFrame(4, AvatarState.WALKING)
        assertNotEquals(4, mapped4)
        assertEquals(1, mapped4)

        // Verify across 100 ticks that walking never returns cell 4
        for (tick in 0..100) {
            val fallback = PipFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertNotEquals("Walking fallback must never produce umbrella balloon cell 4", 4, fallback)
        }
    }

    @Test
    fun fallingState_mapsToUmbrellaFloatAndLandingBounce() {
        // Frame 4 maps to IN_AIR_FLOAT_FRAME (4)
        assertEquals(4, PipFrameMapper.mapFrame(4, AvatarState.FALLING))

        // Floor impact frames 18 and 19 map to landing cushion and springy bounce
        assertEquals(18, PipFrameMapper.mapFrame(18, AvatarState.FALLING))
        assertEquals(19, PipFrameMapper.mapFrame(19, AvatarState.FALLING))

        // Fallback sequence contains in-air umbrella float and landing cushion
        val fallCycle = (0..3).map { PipFrameMapper.getFallbackFrameForState(AvatarState.FALLING, it) }
        assertEquals(listOf(4, 4, 18, 19), fallCycle)
    }

    @Test
    fun explicitActions_crawlingAndRollModePreservedDuringWalkingState() {
        assertEquals(12, PipFrameMapper.mapFrame(12, AvatarState.WALKING))
        assertEquals(13, PipFrameMapper.mapFrame(13, AvatarState.WALKING))
        assertEquals(14, PipFrameMapper.mapFrame(14, AvatarState.WALKING))
    }

    @Test
    fun pipActions_registeredInCompanionActionRegistry() {
        val actions = CompanionActionRegistry.getActionsForShell("pip_shimeji")
        assertTrue("Pip must have actions registered", actions.isNotEmpty())
        assertTrue("Pip should have at least 15 actions", actions.size >= 15)

        val keys = actions.map { it.key }
        assertTrue(keys.contains("idle"))
        assertTrue(keys.contains("walk"))
        assertTrue(keys.contains("run"))
        assertTrue(keys.contains("dash"))
        assertTrue(keys.contains("sit"))
        assertTrue(keys.contains("battery_snack"))
        assertTrue(keys.contains("fall_float"))
        assertTrue(keys.contains("star_eyes"))
        assertTrue(keys.contains("cheer"))
        assertTrue(keys.contains("heart_gift"))
        assertTrue(keys.contains("crawl"))
        assertTrue(keys.contains("roll_mode"))
        assertTrue(keys.contains("fall"))
        assertTrue(keys.contains("landing"))
        assertTrue(keys.contains("sleep"))
        assertTrue(keys.contains("climb"))
        assertTrue(keys.contains("ceiling"))
        assertTrue(keys.contains("peek"))
    }

    @Test
    fun pipShell_registeredInCompanionShellRegistry() {
        val shell = CompanionShellRegistry.find("pip_shimeji")
        assertNotNull(shell)
        assertEquals("pip_shimeji", shell.id)
        assertEquals("Pip (Unit P-109)", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("pip", shell.assetDirectory)
    }
}
