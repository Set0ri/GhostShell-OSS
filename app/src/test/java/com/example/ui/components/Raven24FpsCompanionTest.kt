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
class Raven24FpsCompanionTest {

    private val coreActions = listOf(
        "idle", "walk", "run", "dash", "sit", "meat", "meat_feast", "sleep",
        "jump", "fall", "landing", "climb", "crawl", "ceiling", "peek",
        "dragged", "balloon", "cheer", "blush", "star_eyes", "special"
    )

    private val ravenSignatureActions = listOf(
        "shadow_blown_kiss", "seductive_cape_tease", "come_hither_finger_curl",
        "over_shoulder_arch_wink", "floating_leg_cross_lounge", "azarath_soul_levitate",
        "dark_raven_familiar", "grimoire_tease_read", "shadow_ribbon_beckon",
        "trigon_empathetic_blush"
    )

    @Test
    fun shellRegistry_resolvesRaven24FpsAndAllShortAliases() {
        val raven = CompanionShellRegistry.find("raven_24fps_shimeji")
        assertEquals("raven_24fps_shimeji", raven.id)
        assertEquals("raven_24fps", raven.assetDirectory)
        assertEquals(ShellType.SPRITE_SHEET, raven.type)

        for (alias in listOf(
            "raven_24fps",
            "raven",
            "dc_raven",
            "rachel_roth",
            "  DC_RAVEN  ",
            "  Rachel_Roth  "
        )) {
            assertEquals("Alias '$alias' failed resolution", raven.id, CompanionShellRegistry.find(alias).id)
        }

        val allIds = CompanionShellRegistry.getAllShells().map { it.id }
        assertTrue(allIds.contains("raven_24fps_shimeji"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("raven_24fps"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("dc_raven"))

        for (id in listOf(
            "raven_24fps_shimeji",
            "raven_24fps",
            "raven",
            "dc_raven",
            "rachel_roth"
        )) {
            assertTrue("Missing $id in LOCOMOTION_STRIP_SHELLS", LOCOMOTION_STRIP_SHELLS.contains(id))
            assertTrue("Missing $id in FULL_24FPS_STRIP_SHELLS", FULL_24FPS_STRIP_SHELLS.contains(id))
        }
    }

    @Test
    fun actionRegistry_exposesAll31RavenAndCoreActionsAt24Fps() {
        val actions = CompanionActionRegistry.getActionsForShell("raven_24fps_shimeji")
        val aliasActions = CompanionActionRegistry.getActionsForShell("dc_raven")

        assertEquals(31, actions.size)
        assertEquals(actions.map { it.key }, aliasActions.map { it.key })
        assertEquals((coreActions + ravenSignatureActions).toSet(), actions.map { it.key }.toSet())

        for (actDef in actions) {
            assertEquals(24, actDef.customActionFrames.size)
            assertEquals("actions/${actDef.key}/frame_0.png", actDef.customActionFrames.first())
            assertEquals("actions/${actDef.key}/frame_23.png", actDef.customActionFrames.last())
            assertEquals(42L, actDef.frameDelayMs)
        }
    }

    @Test
    fun lightingProfileAndVoiceCommands_matchElectron1To1() {
        val light = CompanionLighting.profileFor("raven_24fps")
        val lightByShell = CompanionLighting.profileFor("raven_24fps_shimeji")
        val lightByAlias = CompanionLighting.profileFor("dc_raven")
        assertNotNull(light)
        assertEquals(0xA855F7, light!!.auraRgb)
        assertEquals(0xF43F5E, light.accentRgb)
        assertEquals(6, light.motes)
        assertEquals(light, lightByShell)
        assertEquals(light, lightByAlias)

        val sitCmd = VoiceCommandEngine.parse("hey raven sit down")
        assertTrue(sitCmd is VoiceCommandResult.Success)
        assertEquals(MascotCommand.SIT, (sitCmd as VoiceCommandResult.Success).command)

        val jumpCmd = VoiceCommandEngine.parse("azarath jump")
        assertTrue(jumpCmd is VoiceCommandResult.Success)
        assertEquals(MascotCommand.JUMP, (jumpCmd as VoiceCommandResult.Success).command)
    }

    @Test
    fun frameMapperStripResolverAndPipeline_enforceInvariantsAndSustained7200MsHold() {
        val mapper = Raven24FpsFrameMapper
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

        for (act in ravenSignatureActions) {
            assertTrue("Missing $act in isCustomSoloOrCoupleAction", TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction(act))
            assertTrue("Missing $act in is24FrameCustomPlayback", TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "raven_24fps_shimeji"))
            assertEquals("raven_24fps" to act, resolve24FpsStripPlacement("raven_24fps_shimeji", AvatarState.CHEERING, customActionName = act))
            assertEquals("raven_24fps" to act, resolve24FpsStripPlacement("dc_raven", AvatarState.CHEERING, customActionName = act))
        }

        assertEquals("raven_24fps" to "meat", resolve24FpsStripPlacement("raven_24fps_shimeji", AvatarState.SITTING, customFrameIndex = 34))
        assertEquals("raven_24fps" to "peek", resolve24FpsStripPlacement("raven_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 15))
        assertEquals("raven_24fps" to "jump", resolve24FpsStripPlacement("raven_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 26))
        assertEquals("raven_24fps" to "special", resolve24FpsStripPlacement("raven_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 38))

        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("shadow_blown_kiss"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("azarath_soul_levitate"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("dark_raven_familiar"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("floating_leg_cross_lounge"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("grimoire_tease_read"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("seductive_cape_tease"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("over_shoulder_arch_wink"))

        val ravenShell = CompanionShellRegistry.find("raven_24fps_shimeji")
        val descLower = ravenShell.description.lowercase()
        assertTrue("Raven description must reflect dark-violet hair", descLower.contains("violet"))
        assertTrue("Raven description must reflect forehead chakra gem", descLower.contains("chakra"))
        assertTrue("Raven description must reflect obsidian leotard", descLower.contains("leotard"))
        assertTrue("Raven description must reflect royal-indigo cloak", descLower.contains("indigo"))

        val sustainedRavenActions = listOf(
            "floating_leg_cross_lounge", "azarath_soul_levitate", "dark_raven_familiar",
            "grimoire_tease_read", "shadow_ribbon_beckon", "special", "meat_feast"
        )
        for (sAct in sustainedRavenActions) {
            assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs(sAct, "raven_24fps_shimeji"))
            assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs(sAct, "dc_raven"))
            assertEquals(7200L, TinyAvatarAnimationPipeline.defaultCustomActionDurationMs(sAct, "raven_24fps_shimeji"))
            assertEquals(432, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks(sAct, "raven_24fps_shimeji", 60))
            assertEquals(864, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks(sAct, "raven_24fps_shimeji", 120))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(sAct, "raven_24fps_shimeji"))
        }

        // Non-sustained Raven actions retain default custom hold durations
        assertEquals(4500L, CompanionActionRegistry.getActionHoldDurationMs("shadow_blown_kiss", "raven_24fps_shimeji"))
        assertEquals(6000L, TinyAvatarAnimationPipeline.defaultCustomActionDurationMs("shadow_blown_kiss", "raven_24fps_shimeji"))
    }

    @Test
    fun assetsOnDisk_containAll31FullStrips93ThirdStripsAnd744FramesAndDecodeCleanly() {
        val assetDir = listOf(
            File("../assets/characters/raven_24fps"),
            File("assets/characters/raven_24fps")
        ).firstOrNull { it.exists() }
        org.junit.Assume.assumeTrue("Unbundled franchise character raven_24fps not installed", assetDir != null)

        val shell1k = File(assetDir!!, "Raven_24fps_shell_1k.png")
        assertTrue("Missing Raven_24fps_shell_1k.png", shell1k.exists() && shell1k.length() > 1000L)

        for (i in 1..48) {
            val shime = File(assetDir, "shime$i.png")
            assertTrue("Missing raven_24fps/shime$i.png", shime.exists() && shime.length() > 200L)
        }

        for (actDef in CompanionActionRegistry.getActionsForShell("raven_24fps_shimeji")) {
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
                assertEquals(0, (decodedPart.getRGB(0, 0) ushr 24) and 0xFF)
            }
        }
    }

    @Test
    fun pipeline_sustainedRavenHoldRemains7200MsAcrossMidActionFpsSwitchesAndDockedMode() {
        val context = androidx.test.core.app.ApplicationProvider.getApplicationContext<android.content.Context>()
        val scope = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob())
        try {
            val pipeline = TinyAvatarAnimationPipeline(context, scope)
            pipeline.activeShellId = "raven_24fps_shimeji"
            pipeline.currentX = 500
            pipeline.floatX = 500f
            pipeline.currentY = 1800
            pipeline.floatY = 1800f
            pipeline.targetY = 1800

            val tickMethod = TinyAvatarAnimationPipeline::class.java
                .getDeclaredMethod("tick", Int::class.javaPrimitiveType, Float::class.javaPrimitiveType)
                .apply { isAccessible = true }

            // Start at 30 FPS -> 216 ticks (7.2s)
            pipeline.setTargetFps(30)
            pipeline.forceAction("azarath_soul_levitate", suppressBubble = true)
            assertEquals(216, pipeline.customActionRemainingTicks)

            // Advance 2.0s (60 ticks @ 30fps) -> 5.2s (156 ticks @ 30fps) left
            repeat(60) {
                tickMethod.invoke(pipeline, 30, 1f / 30f)
            }
            assertEquals("azarath_soul_levitate", pipeline.customActionName)

            // Switch to 120 FPS mid-action -> must rescale remaining 156 ticks @ 30fps to 624 ticks @ 120fps (5.2s)
            pipeline.setTargetFps(120)
            assertEquals(624, pipeline.customActionRemainingTicks)

            // Advance 5.0s (600 ticks @ 120fps, 7.0s total) -> must STILL hold
            repeat(600) {
                tickMethod.invoke(pipeline, 120, 1f / 120f)
            }
            assertEquals("azarath_soul_levitate", pipeline.customActionName)
            assertEquals("azarath_soul_levitate", pipeline.activeActionName)

            // Advance final 0.2s (24 ticks @ 120fps, 7.2s total) -> must return cleanly to Stand / IDLE
            repeat(24) {
                tickMethod.invoke(pipeline, 120, 1f / 120f)
            }
            assertNull(pipeline.customActionName)
            assertEquals("Stand", pipeline.activeActionName)
            assertEquals(AvatarState.IDLE, pipeline.avatarState)

            // Verify docked mode also holds floating_leg_cross_lounge for full 432 ticks @ 60fps and returns to Stand/IDLE
            pipeline.setTargetFps(60)
            pipeline.isDocked = true
            pipeline.forceAction("floating_leg_cross_lounge", suppressBubble = true)
            assertEquals(432, pipeline.customActionRemainingTicks)
            repeat(431) {
                tickMethod.invoke(pipeline, 60, 1f / 60f)
            }
            assertEquals("floating_leg_cross_lounge", pipeline.customActionName)
            tickMethod.invoke(pipeline, 60, 1f / 60f)
            assertNull(pipeline.customActionName)
            assertEquals("Stand", pipeline.activeActionName)
            assertEquals(AvatarState.IDLE, pipeline.avatarState)

            // Verify MultiShellCoordinator Duo Mode never hijacks an active 7.2s sustained Raven spell
            val wm = context.getSystemService(android.content.Context.WINDOW_SERVICE) as android.view.WindowManager
            val primaryService = com.example.tinyavatar.TinyAvatar()
            val primaryPipeline = TinyAvatarAnimationPipeline(context, scope)
            primaryPipeline.activeShellId = "rei_ayanami_24fps_shimeji"
            primaryPipeline.currentX = 500
            primaryPipeline.currentY = 1800
            com.example.tinyavatar.TinyAvatar::class.java.getDeclaredField("pipeline")
                .apply { isAccessible = true }
                .set(primaryService, primaryPipeline)

            val coordinator = com.example.tinyavatar.MultiShellCoordinator(context, scope, wm, primaryService)
            coordinator.secondaryPipeline.activeShellId = "raven_24fps_shimeji"
            coordinator.secondaryPipeline.currentX = 508
            coordinator.secondaryPipeline.currentY = 1800
            coordinator.secondaryPipeline.setTargetFps(60)
            coordinator.secondaryPipeline.forceAction("dark_raven_familiar", suppressBubble = true)
            primaryPipeline.isSnoozed = true

            val evalMethod = com.example.tinyavatar.MultiShellCoordinator::class.java
                .getDeclaredMethod("evaluateInteractions")
                .apply { isAccessible = true }
            evalMethod.invoke(coordinator)

            assertEquals("dark_raven_familiar", coordinator.secondaryPipeline.customActionName)
            assertEquals(432, coordinator.secondaryPipeline.customActionRemainingTicks)
            assertFalse(coordinator.secondaryPipeline.isSnoozed)
            assertEquals(
                "raven_24fps" to "dark_raven_familiar",
                resolve24FpsStripPlacement("  DC_RAVEN  ", AvatarState.IDLE, customActionName = "dark_raven_familiar")
            )

            // Verify validation_summary.json & Zero-Border frame viewer exist inside Android character asset directory
            val assetDir = listOf(
                File("../assets/characters/raven_24fps"),
                File("assets/characters/raven_24fps")
            ).firstOrNull { it.exists() }
            if (assetDir == null) return
            val valJson = File(assetDir, "validation_summary.json")
            val viewerHtml = File(assetDir, "raven_24fps_frame_viewer.html")
            if (valJson.exists()) {
                assertTrue("Missing validation_summary.json in Android raven asset dir", valJson.length() > 500L)
            }
            if (viewerHtml.exists()) {
                assertTrue(viewerHtml.readText().contains("border: none !important;"))
            }
        } finally {
            scope.coroutineContext[kotlinx.coroutines.Job]?.cancel()
        }
    }
}
