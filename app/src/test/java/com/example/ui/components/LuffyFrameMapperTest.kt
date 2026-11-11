package com.example.ui.components

import org.junit.Assert.*
import org.junit.Test

class LuffyFrameMapperTest {

    @Test
    fun sittingState_neverReturnsCrawlingOrClimbingFrames() {
        val crawlAndClimbFrames = listOf(12, 13, 14, 23, 24, 25)

        // Test all possible standard Shimeji input frames from 1 to 48
        for (shimeFrame in 1..48) {
            val mapped = LuffyFrameMapper.mapFrame(shimeFrame, AvatarState.SITTING)
            assertFalse(
                "Sitting state must NEVER map to crawl or climb cell ($mapped) for input $shimeFrame",
                crawlAndClimbFrames.contains(mapped)
            )
        }

        // Test fallback frames over 100 consecutive ticks
        for (tick in 0..100) {
            val fallback = LuffyFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(
                "Fallback sitting must NEVER produce crawl or climb cell ($fallback) at tick $tick",
                crawlAndClimbFrames.contains(fallback)
            )
            assertTrue(
                "Fallback sitting must produce a recognized sitting frame (11, 15, 26, 30)",
                LuffyFrameMapper.SITTING_FRAMES.contains(fallback)
            )
        }
    }

    @Test
    fun sittingState_mapsStandardSittingLookAroundToLuffySeatedGlances() {
        assertEquals(11, LuffyFrameMapper.mapFrame(11, AvatarState.SITTING))
        assertEquals(15, LuffyFrameMapper.mapFrame(12, AvatarState.SITTING)) // Glance left, NOT crawl 12
        assertEquals(26, LuffyFrameMapper.mapFrame(13, AvatarState.SITTING)) // Glance right, NOT crawl 13
        assertEquals(30, LuffyFrameMapper.mapFrame(14, AvatarState.SITTING)) // Head tilt, NOT crawl 14
    }

    @Test
    fun sittingState_preservesExplicitMeatEatingFrames() {
        for (meatFrame in listOf(16, 27, 28, 17, 29)) {
            assertEquals(
                "Explicit meat eating frame $meatFrame must be preserved in SITTING state",
                meatFrame,
                LuffyFrameMapper.mapFrame(meatFrame, AvatarState.SITTING)
            )
        }
    }

    @Test
    fun walkingState_neverReturnsBalloonCell() {
        // Shimeji walk frame 4 must NEVER return 4 (which is Gomu Gomu Balloon on Luffy sheet)
        val mapped4 = LuffyFrameMapper.mapFrame(4, AvatarState.WALKING)
        assertNotEquals(4, mapped4)
        assertEquals(1, mapped4)

        // Verify across 100 ticks that walking never returns cell 4
        for (tick in 0..100) {
            val fallback = LuffyFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertNotEquals("Walking fallback must never produce balloon cell 4", 4, fallback)
        }
    }

    @Test
    fun climbingState_neverReturnsSittingCell26() {
        // Standard Shimeji climbing frames 26..33 must map to true wall climb cells 12..14 (never cell 26 sitting)
        for (shimeClimb in 26..33) {
            val mapped = LuffyFrameMapper.mapFrame(shimeClimb, AvatarState.CLIMBING_WALL)
            assertTrue(
                "Climbing frame $shimeClimb must map to wall climbing cells 12..14, got $mapped",
                listOf(12, 13, 14).contains(mapped)
            )
            assertNotEquals("Climbing must never return sitting cell 26", 26, mapped)
        }
    }

    @Test
    fun ceilingWalkState_mapsToCeilingFrames() {
        // Ceiling traversal frames map to cells 23..25
        for (shimeCeiling in 34..37) {
            val mapped = LuffyFrameMapper.mapFrame(shimeCeiling, AvatarState.CEILING_WALK)
            assertTrue(
                "Ceiling frame $shimeCeiling must map to ceiling cells 23..25, got $mapped",
                listOf(23, 24, 25).contains(mapped)
            )
        }
    }

    @Test
    fun explicitActions_crawlingPreservedDuringWalkingState() {
        // When crawl action is explicitly triggered, frames 12, 13, 14 are preserved
        assertEquals(12, LuffyFrameMapper.mapFrame(12, AvatarState.WALKING))
        assertEquals(13, LuffyFrameMapper.mapFrame(13, AvatarState.WALKING))
        assertEquals(14, LuffyFrameMapper.mapFrame(14, AvatarState.WALKING))
    }

    @Test
    fun explicitActions_balloonPreservedDuringIdleState() {
        assertEquals(4, LuffyFrameMapper.mapFrame(4, AvatarState.IDLE))
    }

    @Test
    fun fallingState_inAirReturnsBalloonCell4() {
        // Canonical Shimeji falling pose (shime4.png) must map to Gomu Gomu Balloon cell 4
        val mappedAir = LuffyFrameMapper.mapFrame(4, AvatarState.FALLING)
        assertEquals("In-air falling frame 4 must map to Gomu Gomu Balloon cell 4", 4, mappedAir)

        // General in-air descent frames < 18 should also map to balloon
        for (airFrame in 1..3) {
            assertEquals("In-air descent frame $airFrame must map to Gomu Gomu Balloon cell 4", 4, LuffyFrameMapper.mapFrame(airFrame, AvatarState.FALLING))
        }
    }

    @Test
    fun fallingState_landingReturnsBounceCells18And19() {
        // Ground impact & bounce frames (18, 19) must return floor bounce cells
        assertEquals(18, LuffyFrameMapper.mapFrame(18, AvatarState.FALLING))
        assertEquals(19, LuffyFrameMapper.mapFrame(19, AvatarState.FALLING))
        assertEquals(18, LuffyFrameMapper.mapFrame(20, AvatarState.FALLING))
        assertEquals(18, LuffyFrameMapper.mapFrame(21, AvatarState.FALLING))
    }

    @Test
    fun fallingState_fallbackCycleIncludesBalloonAndLanding() {
        // Fallback falling cycle must produce balloon float followed by belly landing bounce
        val expectedCycle = listOf(4, 4, 18, 19)
        for (tick in 0..19) {
            val fallback = LuffyFrameMapper.getFallbackFrameForState(AvatarState.FALLING, tick)
            assertEquals(
                "Fallback tick $tick must match expected fall->landing cycle",
                expectedCycle[tick % expectedCycle.size],
                fallback
            )
        }
    }

    @Test
    fun companionActionRegistry_luffyFallingAndLandingActionsConfigured() {
        val luffyActions = CompanionActionRegistry.getActionsForShell("luffy_shimeji")
        
        val balloonAction = luffyActions.find { it.key == "balloon" }
        assertNotNull("Balloon action must exist for Luffy", balloonAction)
        assertEquals("balloon fall", balloonAction!!.displayName)
        assertEquals(AvatarState.FALLING, balloonAction.avatarState)
        assertEquals(listOf(4), balloonAction.frameIndices)

        val fallLandingAction = luffyActions.find { it.key == "fall" }
        assertNotNull("Fall landing action must exist for Luffy", fallLandingAction)
        assertEquals("fall landing", fallLandingAction!!.displayName)
        assertEquals(AvatarState.FALLING, fallLandingAction.avatarState)
        assertEquals(listOf(4, 18, 19, 18), fallLandingAction.frameIndices)

        val landingAction = luffyActions.find { it.key == "landing" }
        assertNotNull("Landing action must exist for Luffy", landingAction)
        assertEquals(listOf(18, 19, 18), landingAction!!.frameIndices)
    }

    @Test
    fun companionActionRegistry_walkingNeverIncludesFallingFrame4() {
        val shellsToCheck = listOf("luffy_shimeji", "toko_shimeji", "robin_shimeji", "zoro_shimeji", "menhera_chan")
        for (shellId in shellsToCheck) {
            val actions = CompanionActionRegistry.getActionsForShell(shellId)
            val walkActions = actions.filter { it.key in listOf("walk", "run", "dash") }
            for (action in walkActions) {
                assertFalse(
                    "Shell $shellId action ${action.key} must never contain falling frame 4 in frameIndices: ${action.frameIndices}",
                    action.frameIndices.contains(4)
                )
            }
        }
    }
}
