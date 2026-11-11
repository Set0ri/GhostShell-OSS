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
class YorForger24FpsCompanionTest {

    private val coreActions = listOf(
        "idle", "walk", "run", "dash", "sit", "meat", "meat_feast", "sleep",
        "jump", "fall", "landing", "climb", "crawl", "ceiling", "peek",
        "dragged", "balloon", "cheer", "blush", "star_eyes", "special"
    )

    private val yorSignatureActions = listOf(
        "velvet_blown_kiss", "come_hither_beckon", "crimson_skirt_tease",
        "golden_stiletto_twirl", "tipsy_wine_swirl", "halter_strap_tease",
        "sidelock_hair_twirl", "thigh_garter_adjust", "flustered_shy_blush",
        "thorn_princess_stiletto_dance"
    )

    @Test
    fun shellRegistry_resolvesYorForger24FpsAndAllShortAliases() {
        val yor = CompanionShellRegistry.find("yor_forger_24fps_shimeji")
        assertEquals("yor_forger_24fps_shimeji", yor.id)
        assertEquals("yor_forger_24fps", yor.assetDirectory)
        assertEquals(ShellType.SPRITE_SHEET, yor.type)

        for (alias in listOf(
            "yor_forger_24fps",
            "yor_forger",
            "yor",
            "thorn_princess",
            "  THORN_PRINCESS  ",
            "  Yor_Forger  "
        )) {
            assertEquals("Alias '$alias' failed resolution", yor.id, CompanionShellRegistry.find(alias).id)
        }

        val allIds = CompanionShellRegistry.getAllShells().map { it.id }
        assertTrue(allIds.contains("yor_forger_24fps_shimeji"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("yor_forger_24fps"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("thorn_princess"))

        for (id in listOf(
            "yor_forger_24fps_shimeji",
            "yor_forger_24fps",
            "yor_forger",
            "yor",
            "thorn_princess"
        )) {
            assertTrue("Missing $id in LOCOMOTION_STRIP_SHELLS", LOCOMOTION_STRIP_SHELLS.contains(id))
            assertTrue("Missing $id in FULL_24FPS_STRIP_SHELLS", FULL_24FPS_STRIP_SHELLS.contains(id))
        }
    }

    @Test
    fun actionRegistry_exposesAll31YorForgerAndCoreActionsAt24Fps() {
        val actions = CompanionActionRegistry.getActionsForShell("yor_forger_24fps_shimeji")
        val aliasActions = CompanionActionRegistry.getActionsForShell("thorn_princess")

        assertEquals(31, actions.size)
        assertEquals(actions.map { it.key }, aliasActions.map { it.key })
        assertEquals((coreActions + yorSignatureActions).toSet(), actions.map { it.key }.toSet())

        for (actDef in actions) {
            assertEquals(24, actDef.customActionFrames.size)
            assertEquals("actions/${actDef.key}/frame_0.png", actDef.customActionFrames.first())
            assertEquals("actions/${actDef.key}/frame_23.png", actDef.customActionFrames.last())
            assertEquals(42L, actDef.frameDelayMs)
        }
    }

    @Test
    fun lightingProfileAndVoiceCommands_matchElectron1To1() {
        val light = CompanionLighting.profileFor("yor_forger_24fps")
        val lightByShell = CompanionLighting.profileFor("yor_forger_24fps_shimeji")
        val lightByAlias = CompanionLighting.profileFor("thorn_princess")
        assertNotNull(light)
        assertEquals(0xE11D48, light!!.auraRgb)
        assertEquals(0xFBBF24, light.accentRgb)
        assertEquals(6, light.motes)
        assertEquals(light, lightByShell)
        assertEquals(light, lightByAlias)

        val sitCmd = VoiceCommandEngine.parse("hey yor sit down")
        assertTrue(sitCmd is VoiceCommandResult.Success)
        assertEquals(MascotCommand.SIT, (sitCmd as VoiceCommandResult.Success).command)

        val jumpCmd = VoiceCommandEngine.parse("thorn jump")
        assertTrue(jumpCmd is VoiceCommandResult.Success)
        assertEquals(MascotCommand.JUMP, (jumpCmd as VoiceCommandResult.Success).command)
    }

    @Test
    fun frameMapperStripResolverAndPipeline_enforceInvariantsAndSustained7200MsHold() {
        val mapper = YorForger24FpsFrameMapper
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

        for (act in yorSignatureActions) {
            assertTrue("Missing $act in isCustomSoloOrCoupleAction", TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction(act))
            assertTrue("Missing $act in is24FrameCustomPlayback", TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "yor_forger_24fps_shimeji"))
            assertEquals("yor_forger_24fps" to act, resolve24FpsStripPlacement("yor_forger_24fps_shimeji", AvatarState.CHEERING, customActionName = act))
            assertEquals("yor_forger_24fps" to act, resolve24FpsStripPlacement("thorn_princess", AvatarState.CHEERING, customActionName = act))
        }

        assertEquals("yor_forger_24fps" to "meat", resolve24FpsStripPlacement("yor_forger_24fps_shimeji", AvatarState.SITTING, customFrameIndex = 34))
        assertEquals("yor_forger_24fps" to "peek", resolve24FpsStripPlacement("yor_forger_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 15))
        assertEquals("yor_forger_24fps" to "jump", resolve24FpsStripPlacement("yor_forger_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 26))
        assertEquals("yor_forger_24fps" to "special", resolve24FpsStripPlacement("yor_forger_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 38))

        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("velvet_blown_kiss"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("thorn_princess_stiletto_dance"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("golden_stiletto_twirl"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("tipsy_wine_swirl"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("crimson_skirt_tease"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("halter_strap_tease"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("thigh_garter_adjust"))

        val yorShell = CompanionShellRegistry.find("yor_forger_24fps_shimeji")
        val descLower = yorShell.description.lowercase()
        assertTrue("Yor description must reflect black halter dress", descLower.contains("black halter"))
        assertTrue("Yor description must reflect crimson skirt lining", descLower.contains("crimson"))
        assertTrue("Yor description must reflect gold rose headband", descLower.contains("rose headband"))
        assertTrue("Yor description must reflect thigh-high boots", descLower.contains("thigh-high"))

        val sustainedYorActions = listOf(
            "crimson_skirt_tease", "golden_stiletto_twirl", "tipsy_wine_swirl",
            "thigh_garter_adjust", "thorn_princess_stiletto_dance", "special", "meat_feast"
        )
        for (sAct in sustainedYorActions) {
            assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs(sAct, "yor_forger_24fps_shimeji"))
            assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs(sAct, "thorn_princess"))
            assertEquals(7200L, TinyAvatarAnimationPipeline.defaultCustomActionDurationMs(sAct, "yor_forger_24fps_shimeji"))
            assertEquals(432, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks(sAct, "yor_forger_24fps_shimeji", 60))
            assertEquals(864, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks(sAct, "yor_forger_24fps_shimeji", 120))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(sAct, "yor_forger_24fps_shimeji"))
        }

        assertEquals(4500L, CompanionActionRegistry.getActionHoldDurationMs("velvet_blown_kiss", "yor_forger_24fps_shimeji"))
        assertEquals(6000L, TinyAvatarAnimationPipeline.defaultCustomActionDurationMs("velvet_blown_kiss", "yor_forger_24fps_shimeji"))
    }

    @Test
    fun assetsOnDisk_containAll31FullStrips93ThirdStripsAnd744FramesAndDecodeCleanly() {
        val assetDir = listOf(
            File("../assets/characters/yor_forger_24fps"),
            File("assets/characters/yor_forger_24fps")
        ).firstOrNull { it.exists() }
        if (assetDir == null) return

        val shell1k = File(assetDir, "Yor_forger_24fps_shell_1k.png")
        assertTrue("Missing Yor_forger_24fps_shell_1k.png", shell1k.exists() && shell1k.length() > 1000L)

        for (i in 1..48) {
            val shime = File(assetDir, "shime$i.png")
            assertTrue("Missing yor_forger_24fps/shime$i.png", shime.exists() && shime.length() > 200L)
        }

        for (actDef in CompanionActionRegistry.getActionsForShell("yor_forger_24fps_shimeji")) {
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
    fun pipeline_sustainedYorHoldRemains7200MsAcrossMidActionFpsSwitchesAndDockedMode() {
        val context = androidx.test.core.app.ApplicationProvider.getApplicationContext<android.content.Context>()
        val scope = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob())
        try {
            val pipeline = TinyAvatarAnimationPipeline(context, scope)
            pipeline.activeShellId = "yor_forger_24fps_shimeji"
            pipeline.currentX = 500
            pipeline.floatX = 500f
            pipeline.currentY = 1800
            pipeline.floatY = 1800f
            pipeline.targetY = 1800

            val tickMethod = TinyAvatarAnimationPipeline::class.java
                .getDeclaredMethod("tick", Int::class.javaPrimitiveType, Float::class.javaPrimitiveType)
                .apply { isAccessible = true }

            pipeline.setTargetFps(30)
            pipeline.forceAction("thorn_princess_stiletto_dance", suppressBubble = true)
            assertEquals(216, pipeline.customActionRemainingTicks)

            repeat(60) {
                tickMethod.invoke(pipeline, 30, 1f / 30f)
            }
            assertEquals("thorn_princess_stiletto_dance", pipeline.customActionName)

            pipeline.setTargetFps(120)
            assertEquals(624, pipeline.customActionRemainingTicks)

            repeat(600) {
                tickMethod.invoke(pipeline, 120, 1f / 120f)
            }
            assertEquals("thorn_princess_stiletto_dance", pipeline.customActionName)
            assertEquals("thorn_princess_stiletto_dance", pipeline.activeActionName)

            repeat(24) {
                tickMethod.invoke(pipeline, 120, 1f / 120f)
            }
            assertNull(pipeline.customActionName)
            assertEquals("Stand", pipeline.activeActionName)
            assertEquals(AvatarState.IDLE, pipeline.avatarState)

            pipeline.setTargetFps(60)
            pipeline.isDocked = true
            pipeline.forceAction("tipsy_wine_swirl", suppressBubble = true)
            assertEquals(432, pipeline.customActionRemainingTicks)
            repeat(431) {
                tickMethod.invoke(pipeline, 60, 1f / 60f)
            }
            assertEquals("tipsy_wine_swirl", pipeline.customActionName)
            tickMethod.invoke(pipeline, 60, 1f / 60f)
            assertNull(pipeline.customActionName)
            assertEquals("Stand", pipeline.activeActionName)
            assertEquals(AvatarState.IDLE, pipeline.avatarState)
        } finally {
            scope.coroutineContext[kotlinx.coroutines.Job]?.cancel()
        }
    }
}
