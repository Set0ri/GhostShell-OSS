package com.example.ui.components

import com.example.tinyavatar.TinyAvatarAnimationPipeline
import com.example.tinyavatar.TinyAvatarBehaviorEngine
import com.example.ui.components.overlay.CompanionLighting
import org.junit.Assert.*
import org.junit.Test
import java.io.File

class VectorKnightCompanionTest {

    private val knightSoloActions = listOf(
        "shield_guard",
        "halberd_thrust",
        "royal_salute",
        "campfire_rest"
    )

    @Test
    fun shellRegistry_resolvesKnightAliasesAndPreservesCatalogOrder() {
        val retro = CompanionShellRegistry.find("retro_knight")
        val knightShimeji = CompanionShellRegistry.find("knight_shimeji")
        val shortKnight = CompanionShellRegistry.find("knight")
        val caseInsensitive = CompanionShellRegistry.find("  KNIGHT_SHIMEJI  ")

        assertEquals("retro_knight", retro.id)
        assertEquals(retro.id, knightShimeji.id)
        assertEquals(retro.id, shortKnight.id)
        assertEquals(retro.id, caseInsensitive.id)
        assertEquals("knight", retro.assetDirectory)
        assertEquals(ShellType.PROCEDURAL_KNIGHT, retro.type)

        val allIds = CompanionShellRegistry.getAllShells().map { it.id }
        assertTrue(allIds.contains("retro_knight"))
        assertFalse("Alias knight_shimeji must not duplicate entries in getAllShells()", allIds.contains("knight_shimeji"))
        assertEquals(allIds.indexOf("viper_shimeji") + 1, allIds.indexOf("retro_knight"))

        assertTrue(LOCOMOTION_STRIP_SHELLS.contains("retro_knight"))
        assertTrue(LOCOMOTION_STRIP_SHELLS.contains("knight_shimeji"))
        assertTrue(FULL_24FPS_STRIP_SHELLS.contains("retro_knight"))
        assertTrue(FULL_24FPS_STRIP_SHELLS.contains("knight_shimeji"))
    }

    @Test
    fun lightingProfile_matchesElectron1To1() {
        val byDir = CompanionLighting.profileFor("knight")
        val byShell = CompanionLighting.profileFor("retro_knight")
        assertNotNull("knight must have a signature Living-Light profile", byDir)
        assertNotNull("retro_knight must have a signature Living-Light profile", byShell)
        assertEquals(0x38BDF8, byDir!!.auraRgb)
        assertEquals(0xFBBF24, byDir.accentRgb)
        assertEquals(5, byDir.motes)
        assertEquals(byDir, byShell)
    }

    @Test
    fun actionRegistry_exposesAll25ActionsAt24FpsForBothIds() {
        val retroActions = CompanionActionRegistry.getActionsForShell("retro_knight")
        val aliasActions = CompanionActionRegistry.getActionsForShell("knight_shimeji")
        assertEquals(25, retroActions.size)
        assertEquals(retroActions.map { it.key }, aliasActions.map { it.key })

        val keys = retroActions.map { it.key }.toSet()
        assertEquals(25, keys.size)
        for (solo in knightSoloActions) {
            assertTrue("Missing knight solo action '$solo'", keys.contains(solo))
        }

        for (actDef in retroActions) {
            assertEquals("Action '${actDef.key}' must contain 24 discrete frames", 24, actDef.customActionFrames.size)
            assertEquals("actions/${actDef.key}/frame_0.png", actDef.customActionFrames.first())
            assertEquals("actions/${actDef.key}/frame_23.png", actDef.customActionFrames.last())
            assertEquals(42L, actDef.frameDelayMs)
        }
    }

    @Test
    fun pipelineBehaviorAndStripResolver_handleAllKnightStatesAndEdgeCases() {
        for (act in knightSoloActions) {
            assertTrue(TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction(act))
            assertTrue(TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction("  ${act.uppercase()}  "))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "retro_knight"))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "knight_shimeji"))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "knight"))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "  RETRO_KNIGHT  "))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, null))
        }
        assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback("serpensortia", "knight"))
        assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback("serpensortia", "  KNIGHT_SHIMEJI  "))

        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("shield_guard"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("halberd_thrust"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("royal_salute"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("campfire_rest"))

        val expectedPlacements = listOf(
            Triple(AvatarState.IDLE, null, "idle"),
            Triple(AvatarState.WALKING, 2, "walk"),
            Triple(AvatarState.SITTING, 11, "sit"),
            Triple(AvatarState.CHEERING, 42, "cheer"),
            Triple(AvatarState.CLIMBING_WALL, 12, "climb"),
            Triple(AvatarState.CEILING_WALK, 23, "ceiling"),
            Triple(AvatarState.DRAGGED, 5, "dragged"),
            Triple(AvatarState.FALLING, 4, "balloon"),
            Triple(AvatarState.IDLE, 33, "sleep"),
            Triple(AvatarState.SITTING, 34, "meat"),
            Triple(AvatarState.WALKING, 20, "crawl"),
            Triple(AvatarState.FALLING, 18, "landing"),
            Triple(AvatarState.FALLING, 22, "fall"),
            Triple(AvatarState.CHEERING, 47, "blush"),
            Triple(AvatarState.CHEERING, 48, "star_eyes")
        )
        for ((state, frameIdx, expectedStrip) in expectedPlacements) {
            assertEquals(
                "knight" to expectedStrip,
                resolve24FpsStripPlacement("retro_knight", state, customFrameIndex = frameIdx)
            )
            assertEquals(
                "knight" to expectedStrip,
                resolve24FpsStripPlacement("knight_shimeji", state, customFrameIndex = frameIdx)
            )
            assertEquals(
                "knight" to expectedStrip,
                resolve24FpsStripPlacement("knight", state, customFrameIndex = frameIdx)
            )
            assertEquals(
                "knight" to expectedStrip,
                resolve24FpsStripPlacement("  RETRO_KNIGHT  ", state, customFrameIndex = frameIdx)
            )
        }

        for (solo in knightSoloActions) {
            assertEquals(
                "knight" to solo,
                resolve24FpsStripPlacement("knight_shimeji", AvatarState.CHEERING, customActionName = solo)
            )
            assertEquals(
                "knight" to solo,
                resolve24FpsStripPlacement("knight", AvatarState.CHEERING, customActionName = "  $solo  ")
            )
        }
        assertNull(
            "Explicit .png customActionName must bypass strip resolver cleanly",
            resolve24FpsStripPlacement("knight_shimeji", AvatarState.IDLE, customActionName = "shime1.png")
        )
    }

    @Test
    fun assetsOnDisk_containAll600Frames25StripsAnd48ShimeFramesAndDecodeCleanly() {
        val assetDir = listOf(
            File("../assets/characters/knight"),
            File("assets/characters/knight")
        ).firstOrNull { it.exists() }
        assertNotNull("Knight Android asset directory must exist on disk", assetDir)

        val shell1k = File(assetDir!!, "Knight_shell_1k.png")
        assertTrue("Missing Knight_shell_1k.png", shell1k.exists() && shell1k.length() > 1000L)
        val decodedShell1k = javax.imageio.ImageIO.read(shell1k)
        assertNotNull("Knight_shell_1k.png must decode via ImageIO", decodedShell1k)
        assertTrue(decodedShell1k.width >= 512 && decodedShell1k.height >= 512)

        for (i in 1..48) {
            val shime = File(assetDir, "shime$i.png")
            assertTrue("Missing shime$i.png", shime.exists() && shime.length() > 200L)
        }

        for (actDef in CompanionActionRegistry.getActionsForShell("knight_shimeji")) {

            val stripFile = File(assetDir, "sheets/${actDef.key}_strip.png")
            assertTrue("Missing 24fps strip: ${stripFile.path}", stripFile.exists() && stripFile.length() > 256L)
            val decodedStrip = javax.imageio.ImageIO.read(stripFile)
            assertNotNull("Strip ${actDef.key} must decode cleanly as RGBA PNG", decodedStrip)
            assertEquals("Strip ${actDef.key} width must be 6144 (24 * 256)", 6144, decodedStrip.width)
            assertEquals("Strip ${actDef.key} height must be 256", 256, decodedStrip.height)

            // Verify transparent background corner & non-empty pixel presence in frame 0 and frame 12
            val cornerAlpha = (decodedStrip.getRGB(0, 0) ushr 24) and 0xFF
            assertEquals("Strip ${actDef.key} top-left corner must be transparent", 0, cornerAlpha)
            var nonTransparent = 0
            for (y in 40 until 236 step 8) {
                for (x in 40 until 216 step 8) {
                    if (((decodedStrip.getRGB(x, y) ushr 24) and 0xFF) > 16) nonTransparent++
                    if (((decodedStrip.getRGB(12 * 256 + x, y) ushr 24) and 0xFF) > 16) nonTransparent++
                }
            }
            assertTrue("Strip ${actDef.key} frames 0 and 12 must contain visible sprite pixels", nonTransparent >= 10)
        }
    }
}

