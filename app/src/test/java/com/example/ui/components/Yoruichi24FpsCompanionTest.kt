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
class Yoruichi24FpsCompanionTest {

    private val coreActions = listOf(
        "idle", "walk", "run", "dash", "sit", "meat", "meat_feast", "sleep",
        "jump", "fall", "landing", "climb", "crawl", "ceiling", "peek",
        "dragged", "balloon", "cheer", "blush", "star_eyes", "special"
    )

    private val yoruichiSignatureActions = listOf(
        "seductive_beckon_wink", "blown_thunder_kiss", "cat_stretch_arch",
        "ponytail_swish_charm", "black_cat_morph_tease", "shunko_raijin_aura",
        "raiju_senkei_thunder_cat", "shunpo_afterimage_tease",
        "sakura_sake_cup_tease", "shihoin_crest_ritual"
    )

    @Test
    fun shellRegistry_resolvesYoruichi24FpsAndAllShortAliases() {
        val yoruichi = CompanionShellRegistry.find("yoruichi_24fps_shimeji")
        assertEquals("yoruichi_24fps_shimeji", yoruichi.id)
        assertEquals("yoruichi_24fps", yoruichi.assetDirectory)
        assertEquals(ShellType.SPRITE_SHEET, yoruichi.type)

        for (alias in listOf(
            "yoruichi_24fps",
            "yoruichi",
            "yoruichi_shihoin",
            "shihoin",
            "  SHIHOIN  ",
            "  Yoruichi_Shihoin  "
        )) {
            assertEquals("Alias '$alias' failed resolution", yoruichi.id, CompanionShellRegistry.find(alias).id)
        }

        val allIds = CompanionShellRegistry.getAllShells().map { it.id }
        assertTrue(allIds.contains("yoruichi_24fps_shimeji"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("yoruichi_24fps"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("yoruichi"))

        for (id in listOf(
            "yoruichi_24fps_shimeji",
            "yoruichi_24fps",
            "yoruichi",
            "yoruichi_shihoin",
            "shihoin"
        )) {
            assertTrue("Missing $id in LOCOMOTION_STRIP_SHELLS", LOCOMOTION_STRIP_SHELLS.contains(id))
            assertTrue("Missing $id in FULL_24FPS_STRIP_SHELLS", FULL_24FPS_STRIP_SHELLS.contains(id))
        }
    }

    @Test
    fun actionRegistry_exposesAll31YoruichiAndCoreActionsAt24Fps() {
        val actions = CompanionActionRegistry.getActionsForShell("yoruichi_24fps_shimeji")
        val aliasActions = CompanionActionRegistry.getActionsForShell("yoruichi")

        assertEquals(31, actions.size)
        assertEquals(actions.map { it.key }, aliasActions.map { it.key })
        assertEquals((coreActions + yoruichiSignatureActions).toSet(), actions.map { it.key }.toSet())

        for (actDef in actions) {
            assertEquals(24, actDef.customActionFrames.size)
            assertEquals("actions/${actDef.key}/frame_0.png", actDef.customActionFrames.first())
            assertEquals("actions/${actDef.key}/frame_23.png", actDef.customActionFrames.last())
            assertEquals(42L, actDef.frameDelayMs)
        }
    }

    @Test
    fun lightingProfileAndVoiceCommands_matchElectron1To1() {
        val light = CompanionLighting.profileFor("yoruichi_24fps")
        val lightByShell = CompanionLighting.profileFor("yoruichi_24fps_shimeji")
        val lightByAlias = CompanionLighting.profileFor("shihoin")
        assertNotNull(light)
        assertEquals(0x8B5CF6, light!!.auraRgb)
        assertEquals(0xFBBF24, light.accentRgb)
        assertEquals(6, light.motes)
        assertEquals(light, lightByShell)
        assertEquals(light, lightByAlias)

        val sitCmd = VoiceCommandEngine.parse("hey yoruichi sit down")
        assertTrue(sitCmd is VoiceCommandResult.Success)
        assertEquals(MascotCommand.SIT, (sitCmd as VoiceCommandResult.Success).command)

        val jumpCmd = VoiceCommandEngine.parse("shihoin jump")
        assertTrue(jumpCmd is VoiceCommandResult.Success)
        assertEquals(MascotCommand.JUMP, (jumpCmd as VoiceCommandResult.Success).command)
    }

    @Test
    fun frameMapperStripResolverAndPipeline_enforceInvariantsAndSustained7200MsHold() {
        val mapper = Yoruichi24FpsFrameMapper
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

        for (act in yoruichiSignatureActions) {
            assertTrue("Missing $act in isCustomSoloOrCoupleAction", TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction(act))
            assertTrue("Missing $act in is24FrameCustomPlayback", TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "yoruichi_24fps_shimeji"))
            assertEquals("yoruichi_24fps" to act, resolve24FpsStripPlacement("yoruichi_24fps_shimeji", AvatarState.CHEERING, customActionName = act))
            assertEquals("yoruichi_24fps" to act, resolve24FpsStripPlacement("yoruichi", AvatarState.CHEERING, customActionName = act))
        }

        assertEquals("yoruichi_24fps" to "meat", resolve24FpsStripPlacement("yoruichi_24fps_shimeji", AvatarState.SITTING, customFrameIndex = 34))
        assertEquals("yoruichi_24fps" to "peek", resolve24FpsStripPlacement("yoruichi_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 15))
        assertEquals("yoruichi_24fps" to "jump", resolve24FpsStripPlacement("yoruichi_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 26))
        assertEquals("yoruichi_24fps" to "special", resolve24FpsStripPlacement("yoruichi_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 38))

        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("seductive_beckon_wink"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("blown_thunder_kiss"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("shunko_raijin_aura"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("raiju_senkei_thunder_cat"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("shihoin_crest_ritual"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("cat_stretch_arch"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("black_cat_morph_tease"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("sakura_sake_cup_tease"))
        assertEquals(AvatarState.WALKING, TinyAvatarBehaviorEngine.mapActionToAvatarState("shunpo_afterimage_tease"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("ponytail_swish_charm"))

        val yoruichiShell = CompanionShellRegistry.find("yoruichi_24fps_shimeji")
        val descLower = yoruichiShell.description.lowercase()
        assertTrue(descLower.contains("goddess of flash"))
        assertTrue(descLower.contains("shunko raijin aura"))
        assertTrue(descLower.contains("stealth force bodysuit"))

        val sustainedYoruichiActions = listOf(
            "black_cat_morph_tease", "shunko_raijin_aura", "raiju_senkei_thunder_cat",
            "shunpo_afterimage_tease", "sakura_sake_cup_tease", "shihoin_crest_ritual",
            "special", "meat_feast"
        )
        for (sAct in sustainedYoruichiActions) {
            assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs(sAct, "yoruichi_24fps_shimeji"))
            assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs(sAct, "yoruichi"))
            assertEquals(7200L, TinyAvatarAnimationPipeline.defaultCustomActionDurationMs(sAct, "yoruichi_24fps_shimeji"))
            assertEquals(432, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks(sAct, "yoruichi_24fps_shimeji", 60))
            assertEquals(864, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks(sAct, "yoruichi_24fps_shimeji", 120))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(sAct, "yoruichi_24fps_shimeji"))
        }

        assertEquals(4500L, CompanionActionRegistry.getActionHoldDurationMs("seductive_beckon_wink", "yoruichi_24fps_shimeji"))
        assertEquals(6000L, TinyAvatarAnimationPipeline.defaultCustomActionDurationMs("seductive_beckon_wink", "yoruichi_24fps_shimeji"))
    }

    @Test
    fun assetsOnDisk_containAll31FullStrips93ThirdStripsAnd744FramesAndDecodeCleanly() {
        val assetDir = listOf(
            File("../assets/characters/yoruichi_24fps"),
            File("assets/characters/yoruichi_24fps")
        ).firstOrNull { it.exists() }
        if (assetDir == null) return

        val shell1k = File(assetDir, "Yoruichi_24fps_shell_1k.png")
        assertTrue("Missing Yoruichi_24fps_shell_1k.png", shell1k.exists() && shell1k.length() > 1000L)

        for (i in 1..48) {
            val shime = File(assetDir, "shime$i.png")
            assertTrue("Missing yoruichi_24fps/shime$i.png", shime.exists() && shime.length() > 200L)
        }

        for (actDef in CompanionActionRegistry.getActionsForShell("yoruichi_24fps_shimeji")) {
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
    fun pipeline_sustainedYoruichiHoldRemains7200MsAcrossMidActionFpsSwitchesAndDockedMode() {
        val context = androidx.test.core.app.ApplicationProvider.getApplicationContext<android.content.Context>()
        val scope = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob())
        try {
            val pipeline = TinyAvatarAnimationPipeline(context, scope)
            pipeline.activeShellId = "yoruichi_24fps_shimeji"
            pipeline.currentX = 500
            pipeline.floatX = 500f
            pipeline.currentY = 1800
            pipeline.floatY = 1800f
            pipeline.targetY = 1800

            val tickMethod = TinyAvatarAnimationPipeline::class.java
                .getDeclaredMethod("tick", Int::class.javaPrimitiveType, Float::class.javaPrimitiveType)
                .apply { isAccessible = true }

            pipeline.setTargetFps(30)
            pipeline.forceAction("shunko_raijin_aura", suppressBubble = true)
            assertEquals(216, pipeline.customActionRemainingTicks)

            repeat(60) {
                tickMethod.invoke(pipeline, 30, 1f / 30f)
            }
            assertEquals("shunko_raijin_aura", pipeline.customActionName)

            pipeline.setTargetFps(120)
            assertEquals(624, pipeline.customActionRemainingTicks)

            repeat(600) {
                tickMethod.invoke(pipeline, 120, 1f / 120f)
            }
            assertEquals("shunko_raijin_aura", pipeline.customActionName)
            assertEquals("shunko_raijin_aura", pipeline.activeActionName)

            repeat(24) {
                tickMethod.invoke(pipeline, 120, 1f / 120f)
            }
            assertNull(pipeline.customActionName)
            assertEquals("Stand", pipeline.activeActionName)
            assertEquals(AvatarState.IDLE, pipeline.avatarState)

            pipeline.setTargetFps(60)
            pipeline.isDocked = true
            pipeline.forceAction("sakura_sake_cup_tease", suppressBubble = true)
            assertEquals(432, pipeline.customActionRemainingTicks)
            repeat(431) {
                tickMethod.invoke(pipeline, 60, 1f / 60f)
            }
            assertEquals("sakura_sake_cup_tease", pipeline.customActionName)
            tickMethod.invoke(pipeline, 60, 1f / 60f)
            assertNull(pipeline.customActionName)
            assertEquals("Stand", pipeline.activeActionName)
            assertEquals(AvatarState.IDLE, pipeline.avatarState)
        } finally {
            scope.coroutineContext[kotlinx.coroutines.Job]?.cancel()
        }
    }
}
