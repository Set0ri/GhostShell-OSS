package com.example.ui.components

import org.junit.Assert.*
import org.junit.Test

class ZeroTwoFrameMapperTest {

    @Test
    fun sittingState_neverReturnsCrawlingOrClimbingFrames() {
        val crawlAndClimbFrames = listOf(12, 13, 14, 23, 24, 25)

        // Test all possible standard Shimeji input frames from 1 to 48
        for (shimeFrame in 1..48) {
            val mapped = ZeroTwoFrameMapper.mapFrame(shimeFrame, AvatarState.SITTING)
            assertFalse(
                "Sitting state must NEVER map to crawl or climb cell ($mapped) for input $shimeFrame",
                crawlAndClimbFrames.contains(mapped)
            )
        }

        // Test fallback frames over 100 consecutive ticks
        for (tick in 0..100) {
            val fallback = ZeroTwoFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(
                "Fallback sitting must NEVER produce crawl or climb cell ($fallback) at tick $tick",
                crawlAndClimbFrames.contains(fallback)
            )
            assertTrue(
                "Fallback sitting must produce a recognized sitting frame (11, 15, 26, 30)",
                ZeroTwoFrameMapper.SITTING_FRAMES.contains(fallback)
            )
        }
    }

    @Test
    fun sittingState_mapsStandardSittingLookAroundToZeroTwoSeatedGlances() {
        assertEquals(11, ZeroTwoFrameMapper.mapFrame(11, AvatarState.SITTING))
        assertEquals(15, ZeroTwoFrameMapper.mapFrame(12, AvatarState.SITTING)) // Glance left, NOT crawl 12
        assertEquals(26, ZeroTwoFrameMapper.mapFrame(13, AvatarState.SITTING)) // Glance right, NOT crawl 13
        assertEquals(30, ZeroTwoFrameMapper.mapFrame(14, AvatarState.SITTING)) // Head tilt, NOT crawl 14
    }

    @Test
    fun sittingState_preservesExplicitLollipopEatingFrames() {
        for (lollipopFrame in listOf(16, 27, 28, 17, 29)) {
            assertEquals(
                "Explicit lollipop eating frame $lollipopFrame must be preserved in SITTING state",
                lollipopFrame,
                ZeroTwoFrameMapper.mapFrame(lollipopFrame, AvatarState.SITTING)
            )
        }
    }

    @Test
    fun walkingState_neverReturnsAerialFloatCell() {
        // Shimeji walk frame 4 must NEVER return 4 (which is aerial glide on Zero Two sheet)
        val mapped4 = ZeroTwoFrameMapper.mapFrame(4, AvatarState.WALKING)
        assertNotEquals(4, mapped4)
        assertEquals(1, mapped4)

        // Verify across 100 ticks that walking never returns cell 4
        for (tick in 0..100) {
            val fallback = ZeroTwoFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertNotEquals("Walking fallback must never produce aerial glide cell 4", 4, fallback)
        }
    }

    @Test
    fun fallingState_mapsToAerialFloatAndLandingBounce() {
        // Frame 4 maps to IN_AIR_FLOAT_FRAME (4)
        assertEquals(4, ZeroTwoFrameMapper.mapFrame(4, AvatarState.FALLING))

        // Floor impact frames 18 and 19 map to landing splat and bounce
        assertEquals(18, ZeroTwoFrameMapper.mapFrame(18, AvatarState.FALLING))
        assertEquals(19, ZeroTwoFrameMapper.mapFrame(19, AvatarState.FALLING))

        // Fallback sequence contains in-air float and landing splat
        val fallCycle = (0..3).map { ZeroTwoFrameMapper.getFallbackFrameForState(AvatarState.FALLING, it) }
        assertEquals(listOf(4, 4, 18, 19), fallCycle)
    }

    @Test
    fun explicitActions_crawlingAndBeastPreservedDuringWalkingState() {
        assertEquals(12, ZeroTwoFrameMapper.mapFrame(12, AvatarState.WALKING))
        assertEquals(13, ZeroTwoFrameMapper.mapFrame(13, AvatarState.WALKING))
        assertEquals(14, ZeroTwoFrameMapper.mapFrame(14, AvatarState.WALKING))
    }

    @Test
    fun zeroTwoActions_registeredInCompanionActionRegistry() {
        val zeroTwoActions = CompanionActionRegistry.getActionsForShell("zero_two_shimeji")
        assertTrue("Zero Two must have actions registered", zeroTwoActions.isNotEmpty())
        assertTrue("Zero Two should have at least 15 actions", zeroTwoActions.size >= 15)

        val keys = zeroTwoActions.map { it.key }
        assertTrue(keys.contains("idle"))
        assertTrue(keys.contains("walk"))
        assertTrue(keys.contains("run"))
        assertTrue(keys.contains("dash"))
        assertTrue(keys.contains("sit"))
        assertTrue(keys.contains("lollipop"))
        assertTrue(keys.contains("fall_float"))
        assertTrue(keys.contains("star_eyes"))
        assertTrue(keys.contains("cheer"))
        assertTrue(keys.contains("darling_kiss"))
        assertTrue(keys.contains("crawl"))
        assertTrue(keys.contains("beast"))
        assertTrue(keys.contains("fall"))
        assertTrue(keys.contains("landing"))
        assertTrue(keys.contains("sleep"))
        assertTrue(keys.contains("climb"))
        assertTrue(keys.contains("ceiling"))
        assertTrue(keys.contains("peek"))
    }

    @Test
    fun zeroTwoShell_registeredInCompanionShellRegistry() {
        val shell = CompanionShellRegistry.find("zero_two_shimeji")
        assertNotNull(shell)
        assertEquals("zero_two_shimeji", shell.id)
        assertEquals("Zero Two", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("zerotwo", shell.assetDirectory)
    }
}
