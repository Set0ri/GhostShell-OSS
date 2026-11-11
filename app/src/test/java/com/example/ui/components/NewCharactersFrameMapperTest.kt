package com.example.ui.components

import org.junit.Assert.*
import org.junit.Test

class NewCharactersFrameMapperTest {

    @Test
    fun sora_walkingNeverProducesFrontFacingCameraPop() {
        // Shimeji input frame 1 and 4 must map to side stride (2 or 3), never front-facing 1 or leap 4
        assertEquals(2, SoraFrameMapper.mapFrame(1, AvatarState.WALKING))
        assertEquals(2, SoraFrameMapper.mapFrame(2, AvatarState.WALKING))
        assertEquals(3, SoraFrameMapper.mapFrame(3, AvatarState.WALKING))
        assertEquals(3, SoraFrameMapper.mapFrame(4, AvatarState.WALKING))

        for (tick in 0..50) {
            val frame = SoraFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertTrue("Sora walk must be strictly alternating [2, 3] side strides, got $frame", frame == 2 || frame == 3)
        }
    }

    @Test
    fun cyra_walkingNeverProducesFrontFacingCameraPop() {
        assertEquals(2, CyraFrameMapper.mapFrame(1, AvatarState.WALKING))
        assertEquals(2, CyraFrameMapper.mapFrame(2, AvatarState.WALKING))
        assertEquals(3, CyraFrameMapper.mapFrame(3, AvatarState.WALKING))
        assertEquals(3, CyraFrameMapper.mapFrame(4, AvatarState.WALKING))

        for (tick in 0..50) {
            val frame = CyraFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertTrue("Cyra walk must be strictly alternating [2, 3] side strides, got $frame", frame == 2 || frame == 3)
        }
    }

    @Test
    fun viper_walkingNeverProducesFrontFacingCameraPop() {
        assertEquals(2, ViperFrameMapper.mapFrame(1, AvatarState.WALKING))
        assertEquals(2, ViperFrameMapper.mapFrame(2, AvatarState.WALKING))
        assertEquals(3, ViperFrameMapper.mapFrame(3, AvatarState.WALKING))
        assertEquals(3, ViperFrameMapper.mapFrame(4, AvatarState.WALKING))

        for (tick in 0..50) {
            val frame = ViperFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertTrue("Viper walk must be strictly alternating [2, 3] side strides, got $frame", frame == 2 || frame == 3)
        }
    }

    @Test
    fun sittingState_neverReturnsClimbOrCeilingFrames() {
        val invalidFrames = listOf(13, 14, 23, 24, 25)

        for (f in 1..48) {
            assertFalse(invalidFrames.contains(SoraFrameMapper.mapFrame(f, AvatarState.SITTING)))
            assertFalse(invalidFrames.contains(CyraFrameMapper.mapFrame(f, AvatarState.SITTING)))
            assertFalse(invalidFrames.contains(ViperFrameMapper.mapFrame(f, AvatarState.SITTING)))
        }
    }

    @Test
    fun previewActions_allRegisteredInCompanionActionRegistry() {
        val soraActions = CompanionActionRegistry.getActionsForShell("sora_shimeji")
        assertTrue(soraActions.isNotEmpty())
        assertTrue(soraActions.any { it.key == "walk" })
        assertTrue(soraActions.any { it.key == "snack" })
        assertTrue(soraActions.any { it.key == "float" })

        val cyraActions = CompanionActionRegistry.getActionsForShell("cyra_shimeji")
        assertTrue(cyraActions.isNotEmpty())
        assertTrue(cyraActions.any { it.key == "walk" })
        assertTrue(cyraActions.any { it.key == "recharge" })

        val viperActions = CompanionActionRegistry.getActionsForShell("viper_shimeji")
        assertTrue(viperActions.isNotEmpty())
        assertTrue(viperActions.any { it.key == "walk" })
        assertTrue(viperActions.any { it.key == "snack" })
    }
}
