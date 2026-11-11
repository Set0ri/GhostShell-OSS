package com.example.ui.components

import com.example.tinyavatar.MascotCommand
import com.example.tinyavatar.TinyAvatarAnimationPipeline
import com.example.tinyavatar.TinyAvatarBehaviorEngine
import com.example.tinyavatar.VoiceCommandEngine
import com.example.tinyavatar.VoiceCommandResult
import com.example.ui.components.overlay.CompanionLighting
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File
import javax.imageio.ImageIO

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class Lucy24FpsCompanionTest {

    private val coreActions = listOf(
        "idle", "walk", "run", "dash", "sit", "meat", "meat_feast", "sleep",
        "jump", "fall", "landing", "climb", "crawl", "ceiling", "peek",
        "dragged", "balloon", "cheer", "blush", "star_eyes", "special"
    )

    private val lucySignatureActions = listOf(
        "monowire_whip_slash", "quickhack_breach_protocol", "lunar_moon_gaze",
        "ice_bath_netrun", "arasaka_ice_shatter", "holo_smoke_exhale",
        "flirty_visor_wink", "sandevistan_ghost_blur", "moon_rover_holo",
        "edgerunner_lunar_finale"
    )

    @Test
    fun shellRegistry_resolvesLucy24FpsAndAllShortAliases() {
        val lucy = CompanionShellRegistry.find("lucy_24fps_shimeji")
        assertEquals("lucy_24fps_shimeji", lucy.id)
        assertEquals("lucy_24fps", lucy.assetDirectory)
        assertEquals(ShellType.SPRITE_SHEET, lucy.type)

        for (alias in listOf(
            "lucy_24fps",
            "lucy",
            "lucyna",
            "edgerunner_lucy",
            "cyberpunk_lucy",
            "  LUCY  ",
            "  Edgerunner_Lucy  "
        )) {
            assertEquals("Alias '$alias' failed resolution", lucy.id, CompanionShellRegistry.find(alias).id)
        }

        val allIds = CompanionShellRegistry.getAllShells().map { it.id }
        assertTrue(allIds.contains("lucy_24fps_shimeji"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("lucy_24fps"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("lucy"))

        for (id in listOf(
            "lucy_24fps_shimeji",
            "lucy_24fps",
            "lucy",
            "lucyna",
            "edgerunner_lucy",
            "cyberpunk_lucy"
        )) {
            assertTrue("Missing $id in LOCOMOTION_STRIP_SHELLS", LOCOMOTION_STRIP_SHELLS.contains(id))
            assertTrue("Missing $id in FULL_24FPS_STRIP_SHELLS", FULL_24FPS_STRIP_SHELLS.contains(id))
        }
    }

    @Test
    fun actionRegistry_exposesAll31LucyAndCoreActionsAt24Fps() {
        val actions = CompanionActionRegistry.getActionsForShell("lucy_24fps_shimeji")
        val aliasActions = CompanionActionRegistry.getActionsForShell("edgerunner_lucy")

        assertEquals(31, actions.size)
        assertEquals(actions.map { it.key }, aliasActions.map { it.key })
        assertEquals((coreActions + lucySignatureActions).toSet(), actions.map { it.key }.toSet())

        for (actDef in actions) {
            assertEquals(24, actDef.customActionFrames.size)
            assertEquals("actions/${actDef.key}/frame_0.png", actDef.customActionFrames.first())
            assertEquals("actions/${actDef.key}/frame_23.png", actDef.customActionFrames.last())
            assertEquals(42L, actDef.frameDelayMs)
        }
    }

    @Test
    fun lightingProfileAndVoiceCommands_matchElectron1To1() {
        val light = CompanionLighting.profileFor("lucy_24fps")
        val lightByShell = CompanionLighting.profileFor("lucy_24fps_shimeji")
        assertNotNull(light)
        assertEquals(0xEC4899, light!!.auraRgb)
        assertEquals(0xFACC15, light.accentRgb)
        assertEquals(6, light.motes)
        assertEquals(light, lightByShell)

        val sitCmd = VoiceCommandEngine.parse("hey lucy sit down")
        assertTrue(sitCmd is VoiceCommandResult.Success)
        assertEquals(MascotCommand.SIT, (sitCmd as VoiceCommandResult.Success).command)

        val jumpCmd = VoiceCommandEngine.parse("edgerunner lucyna jump")
        assertTrue(jumpCmd is VoiceCommandResult.Success)
        assertEquals(MascotCommand.JUMP, (jumpCmd as VoiceCommandResult.Success).command)
    }

    @Test
    fun frameMapperStripResolverAndPipeline_enforceInvariantsAndSustained7200MsHold() {
        val mapper = Lucy24FpsFrameMapper
        for (idx in listOf(-10, 0, 1, 11, 12, 13, 14, 20, 21, 30, 34, 38, 48, 999)) {
            val mapped = mapper.mapFrame(idx, AvatarState.SITTING)
            assertFalse(mapped in mapper.WALL_CLIMB_FRAMES)
            assertFalse(mapped in mapper.CRAWLING_FRAMES)
        }
        assertEquals(1, mapper.mapFrame(4, AvatarState.WALKING))
        assertEquals(2, mapper.mapFrame(2, AvatarState.WALKING))
        assertEquals(20, mapper.mapFrame(20, AvatarState.WALKING))
        assertEquals(4, mapper.mapFrame(4, AvatarState.FALLING))
        assertEquals(22, mapper.mapFrame(22, AvatarState.FALLING))
        assertEquals(18, mapper.mapFrame(18, AvatarState.FALLING))
        assertEquals(19, mapper.mapFrame(19, AvatarState.FALLING))

        for (st in AvatarState.values()) {
            assertTrue(mapper.getFallbackFrameForState(st, -42) in 1..48)
            assertTrue(mapper.getFallbackFrameForState(st, 999) in 1..48)
        }

        for (act in lucySignatureActions) {
            assertTrue("Missing $act in isCustomSoloOrCoupleAction", TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction(act))
            assertTrue("Missing $act in is24FrameCustomPlayback", TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "lucy_24fps_shimeji"))
            assertEquals("lucy_24fps" to act, resolve24FpsStripPlacement("lucy_24fps_shimeji", AvatarState.CHEERING, customActionName = act))
            assertEquals("lucy_24fps" to act, resolve24FpsStripPlacement("lucy", AvatarState.CHEERING, customActionName = act))
        }

        assertEquals("lucy_24fps" to "meat", resolve24FpsStripPlacement("lucy_24fps_shimeji", AvatarState.SITTING, customFrameIndex = 34))
        assertEquals("lucy_24fps" to "peek", resolve24FpsStripPlacement("lucy_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 15))
        assertEquals("lucy_24fps" to "jump", resolve24FpsStripPlacement("lucy_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 26))
        assertEquals("lucy_24fps" to "special", resolve24FpsStripPlacement("lucy_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 38))

        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("monowire_whip_slash"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("quickhack_breach_protocol"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("lunar_moon_gaze"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("ice_bath_netrun"))
        assertEquals(AvatarState.WALKING, TinyAvatarBehaviorEngine.mapActionToAvatarState("sandevistan_ghost_blur"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("holo_smoke_exhale"))

        val lucyShell = CompanionShellRegistry.find("lucy_24fps_shimeji")
        val descLower = lucyShell.description.lowercase()
        assertTrue(descLower.contains("cyberpunk"))
        assertTrue(descLower.contains("monowire"))
        assertTrue(descLower.contains("jacket"))

        val sustainedLucyActions = listOf(
            "monowire_whip_slash", "quickhack_breach_protocol", "lunar_moon_gaze",
            "ice_bath_netrun", "arasaka_ice_shatter", "sandevistan_ghost_blur",
            "moon_rover_holo", "edgerunner_lunar_finale", "special", "meat_feast"
        )
        for (sAct in sustainedLucyActions) {
            assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs(sAct, "lucy_24fps_shimeji"))
            assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs(sAct, "lucy"))
            assertEquals(7200L, TinyAvatarAnimationPipeline.defaultCustomActionDurationMs(sAct, "lucy_24fps_shimeji"))
            assertEquals(432, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks(sAct, "lucy_24fps_shimeji", 60))
            assertEquals(864, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks(sAct, "lucy_24fps_shimeji", 120))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(sAct, "lucy_24fps_shimeji"))
        }

        // Non-sustained Lucy actions retain default custom hold durations
        assertEquals(4500L, CompanionActionRegistry.getActionHoldDurationMs("flirty_visor_wink", "lucy_24fps_shimeji"))
        assertEquals(6000L, TinyAvatarAnimationPipeline.defaultCustomActionDurationMs("flirty_visor_wink", "lucy_24fps_shimeji"))
    }

    @Test
    fun assetsOnDisk_containAll31FullStrips93ThirdStripsAnd744FramesAndDecodeCleanly() {
        val assetDir = listOf(
            File("../assets/characters/lucy_24fps"),
            File("assets/characters/lucy_24fps")
        ).firstOrNull { it.exists() }
        org.junit.Assume.assumeTrue("Unbundled character lucy_24fps not present", assetDir != null)

        val shell1k = File(assetDir!!, "Lucy_24fps_shell_1k.png")
        assertTrue("Missing Lucy_24fps_shell_1k.png", shell1k.exists() && shell1k.length() > 1000L)

        for (i in 1..48) {
            val shime = File(assetDir, "shime$i.png")
            assertTrue("Missing lucy_24fps/shime$i.png", shime.exists() && shime.length() > 200L)
        }

        for (actDef in CompanionActionRegistry.getActionsForShell("lucy_24fps_shimeji")) {
            for (relPath in actDef.customActionFrames) {
                val frameFile = File(assetDir, relPath)
                assertTrue("Missing frame ${frameFile.path}", frameFile.exists() && frameFile.length() > 200L)
            }

            val fullStrip = File(assetDir, "sheets/${actDef.key}_strip.png")
            val decodedFull = ImageIO.read(fullStrip)
            assertNotNull(decodedFull)
            assertEquals(6144, decodedFull.width)
            assertEquals(256, decodedFull.height)

            for (partIdx in 1..3) {
                val partFile = File(assetDir, "sheets/${actDef.key}_strip_part$partIdx.png")
                val decodedPart = ImageIO.read(partFile)
                assertNotNull(decodedPart)
                assertEquals(2048, decodedPart.width)
                assertEquals(256, decodedPart.height)
            }
        }
    }
}
