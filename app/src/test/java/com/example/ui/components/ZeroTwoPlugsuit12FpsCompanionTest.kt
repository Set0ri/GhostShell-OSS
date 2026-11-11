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
class ZeroTwoPlugsuit12FpsCompanionTest {

    private val actions8Fps = setOf(
        "idle", "sit", "sleep", "fall", "landing", "crawl",
        "ceiling", "peek", "dragged", "balloon", "blush", "star_eyes"
    )

    private val actions10Fps = setOf(
        "meat", "jump", "climb", "cheer",
        "darling_beckon_wink", "honey_lollipop_kiss", "pistil_cockpit_arch", "horn_tap_hair_sway"
    )

    private val actions12Fps = setOf(
        "walk", "run", "dash", "meat_feast", "special",
        "jian_wings_embrace", "strelizia_stampede_awakening", "klaxosaur_horn_overdrive",
        "strelizia_thruster_glide", "honey_jar_drizzle_tease", "xx_storybook_oath"
    )

    private val zeroTwoSignatureActions = listOf(
        "darling_beckon_wink", "honey_lollipop_kiss", "pistil_cockpit_arch",
        "horn_tap_hair_sway", "jian_wings_embrace", "strelizia_stampede_awakening",
        "klaxosaur_horn_overdrive", "strelizia_thruster_glide",
        "honey_jar_drizzle_tease", "xx_storybook_oath"
    )

    @Test
    fun shellRegistry_resolvesZeroTwoPlugsuitAliasesAndPreservesLegacyZeroTwo() {
        val legacy = CompanionShellRegistry.find("zero_two_shimeji")
        assertEquals("zero_two_shimeji", legacy.id)
        assertEquals("zerotwo", legacy.assetDirectory)
        assertEquals("zero_two_shimeji", CompanionShellRegistry.find("zerotwo").id)

        val plugsuit = CompanionShellRegistry.find("zero_two_plugsuit_12fps_shimeji")
        assertEquals("zero_two_plugsuit_12fps_shimeji", plugsuit.id)
        assertEquals("zero_two_plugsuit_12fps", plugsuit.assetDirectory)
        assertEquals(ShellType.SPRITE_SHEET, plugsuit.type)

        for (alias in listOf(
            "zero_two_plugsuit_12fps",
            "zero_two_plugsuit",
            "zero_two_combat_suit",
            "zero_two_suit",
            "code_002",
            "002_plugsuit",
            "  ZERO_TWO_PLUGSUIT  ",
            "  Code_002  "
        )) {
            assertEquals("Alias '$alias' failed resolution", plugsuit.id, CompanionShellRegistry.find(alias).id)
        }

        val allIds = CompanionShellRegistry.getAllShells().map { it.id }
        assertTrue(allIds.contains("zero_two_plugsuit_12fps_shimeji"))
        assertTrue(allIds.contains("zero_two_shimeji"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("zero_two_plugsuit_12fps"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("zero_two_plugsuit"))

        for (id in listOf(
            "zero_two_plugsuit_12fps_shimeji",
            "zero_two_plugsuit_12fps",
            "zero_two_plugsuit",
            "zero_two_combat_suit",
            "zero_two_suit",
            "code_002",
            "002_plugsuit"
        )) {
            assertTrue("Missing $id in LOCOMOTION_STRIP_SHELLS", LOCOMOTION_STRIP_SHELLS.contains(id))
            assertTrue("Missing $id in FULL_24FPS_STRIP_SHELLS", FULL_24FPS_STRIP_SHELLS.contains(id))
            assertTrue("Missing $id in ZERO_TWO_VARIABLE_STRIP_SHELLS", ZERO_TWO_VARIABLE_STRIP_SHELLS.contains(id))
        }
    }

    @Test
    fun actionRegistry_exposesAll31Variable8And10And12FrameActionsTotaling308Frames() {
        val actions = CompanionActionRegistry.getActionsForShell("zero_two_plugsuit_12fps_shimeji")
        val aliasActions = CompanionActionRegistry.getActionsForShell("zero_two_plugsuit")

        assertEquals(31, actions.size)
        assertEquals(actions.map { it.key }, aliasActions.map { it.key })
        assertEquals(actions8Fps + actions10Fps + actions12Fps, actions.map { it.key }.toSet())

        var totalFrames = 0
        for (actDef in actions) {
            val expectedCount = when (actDef.key) {
                in actions8Fps -> 8
                in actions10Fps -> 10
                in actions12Fps -> 12
                else -> fail("Unexpected action key ${actDef.key}").let { 0 }
            }
            val expectedDelay = when (expectedCount) {
                8 -> 125L
                10 -> 100L
                else -> 83L
            }
            assertEquals("Wrong frame count for ${actDef.key}", expectedCount, actDef.customActionFrames.size)
            assertEquals("actions/${actDef.key}/frame_0.png", actDef.customActionFrames.first())
            assertEquals("actions/${actDef.key}/frame_${expectedCount - 1}.png", actDef.customActionFrames.last())
            assertEquals("Wrong delay for ${actDef.key}", expectedDelay, actDef.frameDelayMs)
            totalFrames += actDef.customActionFrames.size
        }
        assertEquals(308, totalFrames)
    }

    @Test
    fun lightingProfileAndVoiceCommands_matchElectron1To1() {
        val light = CompanionLighting.profileFor("zero_two_plugsuit_12fps")
        val lightByShell = CompanionLighting.profileFor("zero_two_plugsuit_12fps_shimeji")
        val lightByAlias = CompanionLighting.profileFor("code_002")
        assertNotNull(light)
        assertEquals(0xE11D48, light!!.auraRgb)
        assertEquals(0x38BDF8, light.accentRgb)
        assertEquals(6, light.motes)
        assertEquals(light, lightByShell)
        assertEquals(light, lightByAlias)

        val sitCmd = VoiceCommandEngine.parse("hey plugsuit sit down")
        assertTrue(sitCmd is VoiceCommandResult.Success)
        assertEquals(MascotCommand.SIT, (sitCmd as VoiceCommandResult.Success).command)

        val jumpCmd = VoiceCommandEngine.parse("strelizia jump")
        assertTrue(jumpCmd is VoiceCommandResult.Success)
        assertEquals(MascotCommand.JUMP, (jumpCmd as VoiceCommandResult.Success).command)
    }

    @Test
    fun frameMapperStripResolverAndPipeline_enforceInvariantsAndSustained7200MsHold() {
        val mapper = ZeroTwoPlugsuit12FpsFrameMapper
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

        for (act in zeroTwoSignatureActions) {
            assertTrue("Missing $act in isCustomSoloOrCoupleAction", TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction(act))
            assertTrue("Missing $act in is24FrameCustomPlayback", TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "zero_two_plugsuit_12fps_shimeji"))
            assertEquals("zero_two_plugsuit_12fps" to act, resolve24FpsStripPlacement("zero_two_plugsuit_12fps_shimeji", AvatarState.CHEERING, customActionName = act))
            assertEquals("zero_two_plugsuit_12fps" to act, resolve24FpsStripPlacement("zero_two_plugsuit", AvatarState.CHEERING, customActionName = act))
        }

        assertEquals("zero_two_plugsuit_12fps" to "meat", resolve24FpsStripPlacement("zero_two_plugsuit_12fps_shimeji", AvatarState.SITTING, customFrameIndex = 34))
        assertEquals("zero_two_plugsuit_12fps" to "peek", resolve24FpsStripPlacement("zero_two_plugsuit_12fps_shimeji", AvatarState.IDLE, customFrameIndex = 15))
        assertEquals("zero_two_plugsuit_12fps" to "jump", resolve24FpsStripPlacement("zero_two_plugsuit_12fps_shimeji", AvatarState.IDLE, customFrameIndex = 26))
        assertEquals("zero_two_plugsuit_12fps" to "special", resolve24FpsStripPlacement("zero_two_plugsuit_12fps_shimeji", AvatarState.IDLE, customFrameIndex = 38))

        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("darling_beckon_wink"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("honey_lollipop_kiss"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("jian_wings_embrace"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("strelizia_stampede_awakening"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("klaxosaur_horn_overdrive"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("xx_storybook_oath"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("pistil_cockpit_arch"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("honey_jar_drizzle_tease"))
        assertEquals(AvatarState.WALKING, TinyAvatarBehaviorEngine.mapActionToAvatarState("strelizia_thruster_glide"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("horn_tap_hair_sway"))

        val shell = CompanionShellRegistry.find("zero_two_plugsuit_12fps_shimeji")
        val descLower = shell.description.lowercase()
        assertTrue(descLower.contains("pistil combat plugsuit"))
        assertTrue(descLower.contains("strelizia"))
        assertTrue(descLower.contains("klaxosaur"))

        val sustainedZeroTwoActions = listOf(
            "jian_wings_embrace", "strelizia_stampede_awakening", "klaxosaur_horn_overdrive",
            "strelizia_thruster_glide", "honey_jar_drizzle_tease", "xx_storybook_oath",
            "special", "meat_feast"
        )
        for (sAct in sustainedZeroTwoActions) {
            assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs(sAct, "zero_two_plugsuit_12fps_shimeji"))
            assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs(sAct, "zero_two_plugsuit"))
            assertEquals(7200L, TinyAvatarAnimationPipeline.defaultCustomActionDurationMs(sAct, "zero_two_plugsuit_12fps_shimeji"))
            assertEquals(432, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks(sAct, "zero_two_plugsuit_12fps_shimeji", 60))
            assertEquals(864, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks(sAct, "zero_two_plugsuit_12fps_shimeji", 120))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(sAct, "zero_two_plugsuit_12fps_shimeji"))
        }

        assertEquals(4500L, CompanionActionRegistry.getActionHoldDurationMs("darling_beckon_wink", "zero_two_plugsuit_12fps_shimeji"))
        assertEquals(6000L, TinyAvatarAnimationPipeline.defaultCustomActionDurationMs("darling_beckon_wink", "zero_two_plugsuit_12fps_shimeji"))
    }

    @Test
    fun assetsOnDisk_containAll31VariableStrips93PartStripsAnd308FramesAndDecodeCleanly() {
        val assetDir = listOf(
            File("../assets/characters/zero_two_plugsuit_12fps"),
            File("assets/characters/zero_two_plugsuit_12fps")
        ).firstOrNull { it.exists() }
        if (assetDir == null) return

        val shell1k = File(assetDir, "Zero_two_plugsuit_12fps_shell_1k.png")
        assertTrue("Missing Zero_two_plugsuit_12fps_shell_1k.png", shell1k.exists() && shell1k.length() > 1000L)

        for (i in 1..48) {
            val shime = File(assetDir, "shime$i.png")
            assertTrue("Missing zero_two_plugsuit_12fps/shime$i.png", shime.exists() && shime.length() > 200L)
        }

        for (actDef in CompanionActionRegistry.getActionsForShell("zero_two_plugsuit_12fps_shimeji")) {
            val nFrames = actDef.customActionFrames.size
            for (relPath in actDef.customActionFrames) {
                val frameFile = File(assetDir, relPath)
                assertTrue("Missing frame ${frameFile.path}", frameFile.exists() && frameFile.length() > 200L)
            }

            val fullStrip = File(assetDir, "sheets/${actDef.key}_strip.png")
            val decodedFull = ImageIO.read(fullStrip)
            assertNotNull(decodedFull)
            assertEquals(256 * nFrames, decodedFull.width)
            assertEquals(256, decodedFull.height)

            val expectedPartWidths = when (nFrames) {
                8 -> listOf(768, 768, 512)
                10 -> listOf(1024, 768, 768)
                else -> listOf(1024, 1024, 1024)
            }
            for (partIdx in 1..3) {
                val partFile = File(assetDir, "sheets/${actDef.key}_strip_part$partIdx.png")
                val decodedPart = ImageIO.read(partFile)
                assertNotNull(decodedPart)
                assertEquals(expectedPartWidths[partIdx - 1], decodedPart.width)
                assertEquals(256, decodedPart.height)
                assertEquals(0, (decodedPart.getRGB(0, 0) ushr 24) and 0xFF)
            }
        }
    }

    @Test
    fun pipeline_sustainedZeroTwoHoldRemains7200MsAcrossMidActionFpsSwitchesAndDockedMode() {
        val context = androidx.test.core.app.ApplicationProvider.getApplicationContext<android.content.Context>()
        val scope = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob())
        try {
            val pipeline = TinyAvatarAnimationPipeline(context, scope)
            pipeline.activeShellId = "zero_two_plugsuit_12fps_shimeji"
            pipeline.currentX = 500
            pipeline.floatX = 500f
            pipeline.currentY = 1800
            pipeline.floatY = 1800f
            pipeline.targetY = 1800

            val tickMethod = TinyAvatarAnimationPipeline::class.java
                .getDeclaredMethod("tick", Int::class.javaPrimitiveType, Float::class.javaPrimitiveType)
                .apply { isAccessible = true }

            pipeline.setTargetFps(30)
            pipeline.forceAction("strelizia_stampede_awakening", suppressBubble = true)
            assertEquals(216, pipeline.customActionRemainingTicks)

            repeat(60) {
                tickMethod.invoke(pipeline, 30, 1f / 30f)
            }
            assertEquals("strelizia_stampede_awakening", pipeline.customActionName)

            pipeline.setTargetFps(120)
            assertEquals(624, pipeline.customActionRemainingTicks)

            repeat(600) {
                tickMethod.invoke(pipeline, 120, 1f / 120f)
            }
            assertEquals("strelizia_stampede_awakening", pipeline.customActionName)
            assertEquals("strelizia_stampede_awakening", pipeline.activeActionName)

            repeat(24) {
                tickMethod.invoke(pipeline, 120, 1f / 120f)
            }
            assertNull(pipeline.customActionName)
            assertEquals("Stand", pipeline.activeActionName)
            assertEquals(AvatarState.IDLE, pipeline.avatarState)

            pipeline.setTargetFps(60)
            pipeline.isDocked = true
            pipeline.forceAction("honey_jar_drizzle_tease", suppressBubble = true)
            assertEquals(432, pipeline.customActionRemainingTicks)
            repeat(431) {
                tickMethod.invoke(pipeline, 60, 1f / 60f)
            }
            assertEquals("honey_jar_drizzle_tease", pipeline.customActionName)
            tickMethod.invoke(pipeline, 60, 1f / 60f)
            assertNull(pipeline.customActionName)
            assertEquals("Stand", pipeline.activeActionName)
            assertEquals(AvatarState.IDLE, pipeline.avatarState)
        } finally {
            scope.coroutineContext[kotlinx.coroutines.Job]?.cancel()
        }
    }
}
