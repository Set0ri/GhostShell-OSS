package com.example.ui.components

import org.junit.Assert.*
import org.junit.Test

class VesperFrameMapperTest {

    @Test
    fun sittingState_neverReturnsClimbingFrames() {
        val climbFrames = listOf(12, 13, 14)

        // Test all possible standard Shimeji input frames from 1 to 48
        for (shimeFrame in 1..48) {
            val mapped = VesperFrameMapper.mapFrame(shimeFrame, AvatarState.SITTING)
            assertFalse(
                "Sitting state must NEVER map to climb cell ($mapped) for input $shimeFrame",
                climbFrames.contains(mapped)
            )
        }

        // Test fallback frames over 100 consecutive ticks
        for (tick in 0..100) {
            val fallback = VesperFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(
                "Fallback sitting must NEVER produce climb cell ($fallback) at tick $tick",
                climbFrames.contains(fallback)
            )
            assertTrue(
                "Fallback sitting must produce a recognized sitting frame (11, 30, 31, 32, 33)",
                VesperFrameMapper.SITTING_FRAMES.contains(fallback)
            )
        }
    }

    @Test
    fun walkingState_mapsToAlternatingFrames() {
        val mapped1 = VesperFrameMapper.mapFrame(1, AvatarState.WALKING)
        val mapped2 = VesperFrameMapper.mapFrame(2, AvatarState.WALKING)
        val mapped3 = VesperFrameMapper.mapFrame(3, AvatarState.WALKING)
        val mapped4 = VesperFrameMapper.mapFrame(4, AvatarState.WALKING)

        assertEquals(1, mapped1)
        assertEquals(2, mapped2)
        assertEquals(3, mapped3)
        assertEquals(1, mapped4)

        for (tick in 0..50) {
            val fallback = VesperFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertTrue(
                "Walking fallback must produce a recognized walking frame (2, 3)",
                VesperFrameMapper.WALKING_FRAMES.contains(fallback)
            )
        }
    }

    @Test
    fun fallingState_mapsToDescentAndLandingFrames() {
        assertEquals(4, VesperFrameMapper.mapFrame(4, AvatarState.FALLING))
        assertEquals(22, VesperFrameMapper.mapFrame(22, AvatarState.FALLING))
        assertEquals(VesperFrameMapper.LANDING_SPLAT_FRAME, VesperFrameMapper.mapFrame(18, AvatarState.FALLING))
        assertEquals(VesperFrameMapper.LANDING_RECOVERY_FRAME, VesperFrameMapper.mapFrame(19, AvatarState.FALLING))
    }

    @Test
    fun specialAction_preservesAstralNovaFrames() {
        for (frame in VesperFrameMapper.ASTRAL_NOVA_FRAMES) {
            assertEquals(
                "Astral Nova frame $frame must be preserved in CHEERING state",
                frame,
                VesperFrameMapper.mapFrame(frame, AvatarState.CHEERING)
            )
        }
    }

    @Test
    fun vesperShell_registeredInCompanionShellRegistry() {
        val shell = CompanionShellRegistry.find("vesper_shimeji")
        assertNotNull("Vesper shell must be registered", shell)
        assertEquals("vesper_shimeji", shell.id)
        assertEquals("Vesper (Astral Sorceress)", shell.name)
        assertEquals("vesper", shell.assetDirectory)
        assertTrue(CompanionShellRegistry.getAllShells().any { it.id == "vesper_shimeji" })
    }
}
