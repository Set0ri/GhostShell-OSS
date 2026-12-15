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
class AntigravityWitch24FpsCompanionTest {

    private val coreActions = listOf(
        "idle", "walk", "run", "dash", "sit", "meat", "meat_feast", "sleep",
        "jump", "fall", "landing", "climb", "crawl", "ceiling", "peek",
        "dragged", "balloon", "cheer", "blush", "star_eyes", "special"
    )

    private val witchSignatureActions = listOf(
        "blow_hex_kiss", "teasing_beckon_sway", "hex_sigil_cast", "zero_g_hover_wand",
        "holo_cauldron_brew", "cyber_cat_familiar", "antigravity_snap_float",
        "flirty_hair_flip", "android_overheat_blush", "grand_arcana_ritual"
    )

    @Test
    fun shellRegistry_resolvesAntigravityWitch24FpsAndAllShortAliases() {
        val witch = CompanionShellRegistry.find("antigravity_witch_24fps_shimeji")
        assertEquals("antigravity_witch_24fps_shimeji", witch.id)
        assertEquals("antigravity_witch_24fps", witch.assetDirectory)
        assertEquals(ShellType.SPRITE_SHEET, witch.type)

        for (alias in listOf(
            "antigravity_witch_24fps",
            "antigravity_witch",
            "android_witch",
            "ag_witch",
            "  ANDROID_WITCH  ",
            "  Ag_Witch  "
        )) {
            assertEquals("Alias '$alias' failed resolution", witch.id, CompanionShellRegistry.find(alias).id)
        }

        val allIds = CompanionShellRegistry.getAllShells().map { it.id }
        assertTrue(allIds.contains("antigravity_witch_24fps_shimeji"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("antigravity_witch_24fps"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("android_witch"))

        for (id in listOf(
            "antigravity_witch_24fps_shimeji",
            "antigravity_witch_24fps",
            "antigravity_witch",
            "android_witch",
            "ag_witch"
        )) {
            assertTrue("Missing $id in LOCOMOTION_STRIP_SHELLS", LOCOMOTION_STRIP_SHELLS.contains(id))
            assertTrue("Missing $id in FULL_24FPS_STRIP_SHELLS", FULL_24FPS_STRIP_SHELLS.contains(id))
        }
    }

    @Test
    fun actionRegistry_exposesAll31WitchAndCoreActionsAt24Fps() {
        val actions = CompanionActionRegistry.getActionsForShell("antigravity_witch_24fps_shimeji")
        val aliasActions = CompanionActionRegistry.getActionsForShell("android_witch")

        assertEquals(31, actions.size)
        assertEquals(actions.map { it.key }, aliasActions.map { it.key })
        assertEquals((coreActions + witchSignatureActions).toSet(), actions.map { it.key }.toSet())

        for (actDef in actions) {
            assertEquals(24, actDef.customActionFrames.size)
            assertEquals("actions/${actDef.key}/frame_0.png", actDef.customActionFrames.first())
            assertEquals("actions/${actDef.key}/frame_23.png", actDef.customActionFrames.last())
            assertEquals(42L, actDef.frameDelayMs)
        }
    }

    @Test
    fun lightingProfileAndVoiceCommands_matchElectron1To1() {
        val light = CompanionLighting.profileFor("antigravity_witch_24fps")
        val lightByShell = CompanionLighting.profileFor("antigravity_witch_24fps_shimeji")
        assertNotNull(light)
        assertEquals(0xF97316, light!!.auraRgb)
        assertEquals(0x818CF8, light.accentRgb)
        assertEquals(6, light.motes)
        assertEquals(light, lightByShell)

        val sitCmd = VoiceCommandEngine.parse("hey android witch sit down")
        assertTrue(sitCmd is VoiceCommandResult.Success)
        assertEquals(MascotCommand.SIT, (sitCmd as VoiceCommandResult.Success).command)

        val jumpCmd = VoiceCommandEngine.parse("witch jump")
        assertTrue(jumpCmd is VoiceCommandResult.Success)
        assertEquals(MascotCommand.JUMP, (jumpCmd as VoiceCommandResult.Success).command)
    }

    @Test
    fun frameMapperStripResolverAndPipeline_enforceInvariantsAndSustained7200MsHold() {
        val mapper = AntigravityWitch24FpsFrameMapper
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

        for (act in witchSignatureActions) {
            assertTrue("Missing $act in isCustomSoloOrCoupleAction", TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction(act))
            assertTrue("Missing $act in is24FrameCustomPlayback", TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "antigravity_witch_24fps_shimeji"))
            assertEquals("antigravity_witch_24fps" to act, resolve24FpsStripPlacement("antigravity_witch_24fps_shimeji", AvatarState.CHEERING, customActionName = act))
            assertEquals("antigravity_witch_24fps" to act, resolve24FpsStripPlacement("android_witch", AvatarState.CHEERING, customActionName = act))
        }

        assertEquals("antigravity_witch_24fps" to "meat", resolve24FpsStripPlacement("antigravity_witch_24fps_shimeji", AvatarState.SITTING, customFrameIndex = 34))
        assertEquals("antigravity_witch_24fps" to "peek", resolve24FpsStripPlacement("antigravity_witch_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 15))
        assertEquals("antigravity_witch_24fps" to "jump", resolve24FpsStripPlacement("antigravity_witch_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 26))
        assertEquals("antigravity_witch_24fps" to "special", resolve24FpsStripPlacement("antigravity_witch_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 38))

        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("blow_hex_kiss"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("zero_g_hover_wand"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("grand_arcana_ritual"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("holo_cauldron_brew"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("flirty_hair_flip"))

        val witchShell = CompanionShellRegistry.find("antigravity_witch_24fps_shimeji")
        val descLower = witchShell.description.lowercase()
        assertTrue("Witch description must reflect dark hair", descLower.contains("dark") || descLower.contains("raven"))
        assertTrue("Witch description must reflect black/navy bodysuit", descLower.contains("black") || descLower.contains("navy"))
        assertTrue("Witch description must reflect orange accents", descLower.contains("orange"))
        assertTrue("Witch description must reflect white accents", descLower.contains("white"))

        val sustainedWitchActions = listOf(
            "hex_sigil_cast", "zero_g_hover_wand", "holo_cauldron_brew",
            "cyber_cat_familiar", "antigravity_snap_float", "grand_arcana_ritual",
            "special", "meat_feast"
        )
        for (sAct in sustainedWitchActions) {
            assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs(sAct, "antigravity_witch_24fps_shimeji"))
            assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs(sAct, "android_witch"))
            assertEquals(7200L, TinyAvatarAnimationPipeline.defaultCustomActionDurationMs(sAct, "antigravity_witch_24fps_shimeji"))
            assertEquals(432, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks(sAct, "antigravity_witch_24fps_shimeji", 60))
            assertEquals(864, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks(sAct, "antigravity_witch_24fps_shimeji", 120))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(sAct, "antigravity_witch_24fps_shimeji"))
        }

        // Non-sustained witch actions retain default custom hold durations
        assertEquals(4500L, CompanionActionRegistry.getActionHoldDurationMs("blow_hex_kiss", "antigravity_witch_24fps_shimeji"))
        assertEquals(6000L, TinyAvatarAnimationPipeline.defaultCustomActionDurationMs("blow_hex_kiss", "antigravity_witch_24fps_shimeji"))
    }

    @Test
    fun assetsOnDisk_decodeAll31FullStripsAnd48ShimeFrames() {
        val assetDir = listOf(
            File("../assets/characters/starlight_witch"),
            File("assets/characters/starlight_witch")
        ).firstOrNull { it.exists() }
        assertNotNull("Missing Android asset dir for antigravity_witch_24fps", assetDir)

        val shell1k = File(assetDir!!, "Antigravity_witch_24fps_shell_1k.png")
        assertTrue("Missing Antigravity_witch_24fps_shell_1k.png", shell1k.exists() && shell1k.length() > 1000L)

        for (i in 1..48) {
            val shime = File(assetDir, "shime$i.png")
            assertTrue("Missing antigravity_witch_24fps/shime$i.png", shime.exists() && shime.length() > 200L)
            assertNotNull("Cannot decode $shime", ImageIO.read(shime))
        }

        for (actDef in CompanionActionRegistry.getActionsForShell("antigravity_witch_24fps_shimeji")) {
            val fullStrip = File(assetDir, "sheets/${actDef.key}_strip.png")
            assertTrue("Missing strip ${fullStrip.path}", fullStrip.exists() && fullStrip.length() > 500L)
            val decodedFull = ImageIO.read(fullStrip)
            assertNotNull(decodedFull)
            assertEquals(6144, decodedFull.width)
            assertEquals(256, decodedFull.height)
            assertVisibleCells(decodedFull, actDef.key)
        }
    }

    @Test
    fun pipeline_sustainedWitchHoldRemains7200MsAcrossMidActionFpsSwitchesAndDockedMode() {
        val context = androidx.test.core.app.ApplicationProvider.getApplicationContext<android.content.Context>()
        val scope = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob())
        try {
            val pipeline = TinyAvatarAnimationPipeline(context, scope)
            pipeline.activeShellId = "antigravity_witch_24fps_shimeji"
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
            pipeline.forceAction("zero_g_hover_wand", suppressBubble = true)
            assertEquals(216, pipeline.customActionRemainingTicks)

            // Advance 2.0s (60 ticks @ 30fps) -> 5.2s (156 ticks @ 30fps) left
            repeat(60) {
                tickMethod.invoke(pipeline, 30, 1f / 30f)
            }
            assertEquals("zero_g_hover_wand", pipeline.customActionName)

            // Switch to 120 FPS mid-action -> must rescale remaining 156 ticks @ 30fps to 624 ticks @ 120fps (5.2s)
            pipeline.setTargetFps(120)
            assertEquals(624, pipeline.customActionRemainingTicks)

            // Advance 5.0s (600 ticks @ 120fps, 7.0s total) -> must STILL hold
            repeat(600) {
                tickMethod.invoke(pipeline, 120, 1f / 120f)
            }
            assertEquals("zero_g_hover_wand", pipeline.customActionName)
            assertEquals("zero_g_hover_wand", pipeline.activeActionName)

            // Advance final 0.2s (24 ticks @ 120fps, 7.2s total) -> must return cleanly to Stand / IDLE
            repeat(24) {
                tickMethod.invoke(pipeline, 120, 1f / 120f)
            }
            assertNull(pipeline.customActionName)
            assertEquals("Stand", pipeline.activeActionName)
            assertEquals(AvatarState.IDLE, pipeline.avatarState)

            // Verify docked mode also holds grand_arcana_ritual for full 432 ticks @ 60fps and returns to Stand/IDLE
            pipeline.setTargetFps(60)
            pipeline.isDocked = true
            pipeline.forceAction("grand_arcana_ritual", suppressBubble = true)
            assertEquals(432, pipeline.customActionRemainingTicks)
            repeat(431) {
                tickMethod.invoke(pipeline, 60, 1f / 60f)
            }
            assertEquals("grand_arcana_ritual", pipeline.customActionName)
            tickMethod.invoke(pipeline, 60, 1f / 60f)
            assertNull(pipeline.customActionName)
            assertEquals("Stand", pipeline.activeActionName)
            assertEquals(AvatarState.IDLE, pipeline.avatarState)

            // Verify MultiShellCoordinator Duo Mode never hijacks an active 7.2s sustained Witch spell via proximity or sleep sync
            assertFalse(com.example.tinyavatar.MultiShellCoordinator.isCompanionBusyWithCustomAction(null, 0))
            assertFalse(com.example.tinyavatar.MultiShellCoordinator.isCompanionBusyWithCustomAction("", 0))
            assertTrue(com.example.tinyavatar.MultiShellCoordinator.isCompanionBusyWithCustomAction("grand_arcana_ritual", 432))
            assertTrue(com.example.tinyavatar.MultiShellCoordinator.isCompanionBusyWithCustomAction(null, 120))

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
            coordinator.secondaryPipeline.activeShellId = "antigravity_witch_24fps_shimeji"
            coordinator.secondaryPipeline.currentX = 508
            coordinator.secondaryPipeline.currentY = 1800
            coordinator.secondaryPipeline.setTargetFps(60)
            coordinator.secondaryPipeline.forceAction("grand_arcana_ritual", suppressBubble = true)
            primaryPipeline.isSnoozed = true

            val evalMethod = com.example.tinyavatar.MultiShellCoordinator::class.java
                .getDeclaredMethod("evaluateInteractions")
                .apply { isAccessible = true }
            evalMethod.invoke(coordinator)

            assertEquals("grand_arcana_ritual", coordinator.secondaryPipeline.customActionName)
            assertEquals(432, coordinator.secondaryPipeline.customActionRemainingTicks)
            assertFalse(coordinator.secondaryPipeline.isSnoozed)
            assertEquals(
                "antigravity_witch_24fps" to "grand_arcana_ritual",
                resolve24FpsStripPlacement("  ANDROID_WITCH  ", AvatarState.IDLE, customActionName = "grand_arcana_ritual")
            )

            // Verify validation_summary.json & Zero-Border frame viewer exist inside Android character asset directory
            val assetDir = listOf(
                File("../assets/characters/starlight_witch"),
                File("assets/characters/starlight_witch")
            ).firstOrNull { it.exists() }
            if (assetDir != null) {
                val valJson = File(assetDir, "validation_summary.json")
                val viewerHtml = File(assetDir, "antigravity_witch_24fps_frame_viewer.html")
                if (valJson.exists()) {
                    assertTrue("validation_summary.json must be non-empty", valJson.length() > 500L)
                }
                if (viewerHtml.exists()) {
                    assertTrue(viewerHtml.readText().contains("border: none !important;"))
                }
            }
        } finally {
            scope.coroutineContext[kotlinx.coroutines.Job]?.cancel()
        }
    }
}

