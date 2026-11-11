package com.example.ui.components

import com.example.tinyavatar.TinyAvatarAnimationPipeline
import com.example.tinyavatar.TinyAvatarBehaviorEngine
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
class ReiAyanami24FpsCompanionTest {

    private val coreActions = listOf(
        "idle", "walk", "run", "dash", "sit", "meat", "meat_feast", "sleep",
        "jump", "fall", "landing", "climb", "crawl", "ceiling", "peek",
        "dragged", "balloon", "cheer", "blush", "star_eyes", "special"
    )

    private val evangelionSignatureActions = listOf(
        "eva_entry_plug_boarding", "eva_unit00_launch", "at_field_barrier",
        "lance_of_longinus_throw", "lcl_synchro_calibration",
        "gendos_glasses_memory", "rei_warm_smile", "moonlight_zero_g_float"
    )

    @Test
    fun shellRegistry_resolvesReiAyanami24FpsAndAllShortAliases() {
        val rei = CompanionShellRegistry.find("rei_ayanami_24fps_shimeji")
        assertEquals("rei_ayanami_24fps_shimeji", rei.id)
        assertEquals("rei_ayanami_24fps", rei.assetDirectory)
        assertEquals(ShellType.SPRITE_SHEET, rei.type)

        assertEquals(rei.id, CompanionShellRegistry.find("rei_ayanami_24fps").id)
        assertEquals(rei.id, CompanionShellRegistry.find("rei_ayanami").id)
        assertEquals(rei.id, CompanionShellRegistry.find("rei").id)
        assertEquals(rei.id, CompanionShellRegistry.find("  REI_AYANAMI  ").id)
        assertEquals(rei.id, CompanionShellRegistry.find("  Rei  ").id)

        val allIds = CompanionShellRegistry.getAllShells().map { it.id }
        assertTrue(allIds.contains("rei_ayanami_24fps_shimeji"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("rei_ayanami_24fps"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("rei"))

        for (id in listOf("rei_ayanami_24fps_shimeji", "rei_ayanami_24fps", "rei_ayanami", "rei")) {
            assertTrue("Missing $id in LOCOMOTION_STRIP_SHELLS", LOCOMOTION_STRIP_SHELLS.contains(id))
            assertTrue("Missing $id in FULL_24FPS_STRIP_SHELLS", FULL_24FPS_STRIP_SHELLS.contains(id))
        }
    }

    @Test
    fun actionRegistry_exposesAll29EvangelionAndCoreActionsAt24Fps() {
        val actions = CompanionActionRegistry.getActionsForShell("rei_ayanami_24fps_shimeji")
        val aliasActions = CompanionActionRegistry.getActionsForShell("rei")

        assertEquals(29, actions.size)
        assertEquals(actions.map { it.key }, aliasActions.map { it.key })
        assertEquals((coreActions + evangelionSignatureActions).toSet(), actions.map { it.key }.toSet())

        for (actDef in actions) {
            assertEquals(24, actDef.customActionFrames.size)
            assertEquals("actions/${actDef.key}/frame_0.png", actDef.customActionFrames.first())
            assertEquals("actions/${actDef.key}/frame_23.png", actDef.customActionFrames.last())
            assertEquals(42L, actDef.frameDelayMs)
        }
    }

    @Test
    fun lightingProfile_matchesElectronRgbAndMotes1To1() {
        val light = CompanionLighting.profileFor("rei_ayanami_24fps")
        val lightByShell = CompanionLighting.profileFor("rei_ayanami_24fps_shimeji")
        assertNotNull(light)
        assertEquals(0x7DD3FC, light!!.auraRgb)
        assertEquals(0xF43F5E, light.accentRgb)
        assertEquals(6, light.motes)
        assertEquals(light, lightByShell)
    }

    @Test
    fun frameMapperStripResolverAndPipeline_enforceInvariantsAndBoundaryCases() {
        val mapper = ReiAyanami24FpsFrameMapper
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

        for (act in evangelionSignatureActions) {
            assertTrue("Missing $act in isCustomSoloOrCoupleAction", TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction(act))
            assertTrue("Missing $act in is24FrameCustomPlayback", TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "rei_ayanami_24fps_shimeji"))
            assertEquals("rei_ayanami_24fps" to act, resolve24FpsStripPlacement("rei_ayanami_24fps_shimeji", AvatarState.CHEERING, customActionName = act))
            assertEquals("rei_ayanami_24fps" to act, resolve24FpsStripPlacement("rei", AvatarState.CHEERING, customActionName = act))
        }

        assertEquals("rei_ayanami_24fps" to "meat", resolve24FpsStripPlacement("rei_ayanami_24fps_shimeji", AvatarState.SITTING, customFrameIndex = 34))
        assertEquals("rei_ayanami_24fps" to "peek", resolve24FpsStripPlacement("rei_ayanami_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 15))
        assertEquals("rei_ayanami_24fps" to "jump", resolve24FpsStripPlacement("rei_ayanami_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 26))
        assertEquals("rei_ayanami_24fps" to "special", resolve24FpsStripPlacement("rei_ayanami_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 38))
        assertEquals("luffy_24fps" to "special", resolve24FpsStripPlacement("luffy_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 40))
        assertEquals("luffy_gear5_24fps" to "peek", resolve24FpsStripPlacement("luffy_gear5_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 16))
        assertEquals("antigravity_ta_24fps" to "jump", resolve24FpsStripPlacement("antigravity_ta_24fps_shimeji", AvatarState.IDLE, customFrameIndex = 28))
        assertEquals("draco_24fps" to "eat", resolve24FpsStripPlacement("draco_24fps_shimeji", AvatarState.SITTING, customFrameIndex = 34))

        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("eva_entry_plug_boarding"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("eva_unit00_launch"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("at_field_barrier"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("lance_of_longinus_throw"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("rei_warm_smile"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("moonlight_zero_g_float"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("lcl_synchro_calibration"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("gendos_glasses_memory"))

        val reiShell = CompanionShellRegistry.find("rei_ayanami_24fps_shimeji")
        val descLower = reiShell.description.lowercase()
        assertTrue("Rei description must reflect mostly-black plugsuit", descLower.contains("black"))
        assertTrue("Rei description must reflect warm orange accents", descLower.contains("orange"))
        assertTrue("Rei description must reflect crisp white accents", descLower.contains("white"))

        val sustainedEvangelionActions = listOf(
            "eva_entry_plug_boarding", "eva_unit00_launch", "lcl_synchro_calibration",
            "at_field_barrier", "lance_of_longinus_throw", "special", "meat_feast"
        )
        for (sAct in sustainedEvangelionActions) {
            assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs(sAct, "rei_ayanami_24fps_shimeji"))
            assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs(sAct, "rei"))
            assertEquals(7200L, TinyAvatarAnimationPipeline.defaultCustomActionDurationMs(sAct, "rei_ayanami_24fps_shimeji"))
            assertEquals(432, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks(sAct, "rei_ayanami_24fps_shimeji", 60))
            assertEquals(864, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks(sAct, "rei_ayanami_24fps_shimeji", 120))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(sAct, "rei_ayanami_24fps_shimeji"))
        }
        assertEquals(4500L, CompanionActionRegistry.getActionHoldDurationMs("gomu_gomu_pistol", "luffy_24fps_shimeji"))
        assertEquals(360, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks("gomu_gomu_pistol", "luffy_24fps_shimeji", 60))
    }

    @Test
    fun assetsOnDisk_containAll29FullStrips87ThirdStripsAnd696FramesAndDecodeCleanly() {
        val assetDir = listOf(
            File("../assets/characters/rei_ayanami_24fps"),
            File("assets/characters/rei_ayanami_24fps")
        ).firstOrNull { it.exists() }
        if (assetDir == null) return

        val shell1k = File(assetDir, "Rei_ayanami_24fps_shell_1k.png")
        assertTrue("Missing Rei_ayanami_24fps_shell_1k.png", shell1k.exists() && shell1k.length() > 1000L)

        for (i in 1..48) {
            val shime = File(assetDir, "shime$i.png")
            assertTrue("Missing rei_ayanami_24fps/shime$i.png", shime.exists() && shime.length() > 200L)
        }

        for (actDef in CompanionActionRegistry.getActionsForShell("rei_ayanami_24fps_shimeji")) {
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
    fun pipeline_sustainedEvangelionHoldRemains7200MsAcrossMidActionFpsSwitchesAndDockedMode() {
        val context = androidx.test.core.app.ApplicationProvider.getApplicationContext<android.content.Context>()
        val scope = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob())
        try {
            val pipeline = TinyAvatarAnimationPipeline(context, scope)
            pipeline.activeShellId = "rei_ayanami_24fps_shimeji"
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
            pipeline.forceAction("eva_entry_plug_boarding", suppressBubble = true)
            assertEquals(216, pipeline.customActionRemainingTicks)

            // Advance 2.0s (60 ticks @ 30fps) -> 5.2s (156 ticks @ 30fps) left
            repeat(60) {
                tickMethod.invoke(pipeline, 30, 1f / 30f)
            }
            assertEquals("eva_entry_plug_boarding", pipeline.customActionName)

            // Switch to 120 FPS mid-action -> must rescale remaining 156 ticks @ 30fps to 624 ticks @ 120fps (5.2s)!
            pipeline.setTargetFps(120)
            assertEquals(624, pipeline.customActionRemainingTicks)

            // Advance 5.0s (600 ticks @ 120fps, 7.0s total) -> must STILL hold!
            repeat(600) {
                tickMethod.invoke(pipeline, 120, 1f / 120f)
            }
            assertEquals("eva_entry_plug_boarding", pipeline.customActionName)
            assertEquals("eva_entry_plug_boarding", pipeline.activeActionName)

            // Advance final 0.2s (24 ticks @ 120fps, 7.2s total) -> must return cleanly to Stand / IDLE!
            repeat(24) {
                tickMethod.invoke(pipeline, 120, 1f / 120f)
            }
            assertNull(pipeline.customActionName)
            assertEquals("Stand", pipeline.activeActionName)
            assertEquals(AvatarState.IDLE, pipeline.avatarState)

            // Verify docked mode also holds eva_unit00_launch for full 432 ticks @ 60fps and returns to Stand/IDLE
            pipeline.setTargetFps(60)
            pipeline.isDocked = true
            pipeline.forceAction("eva_unit00_launch", suppressBubble = true)
            assertEquals(432, pipeline.customActionRemainingTicks)
            repeat(431) {
                tickMethod.invoke(pipeline, 60, 1f / 60f)
            }
            assertEquals("eva_unit00_launch", pipeline.customActionName)
            tickMethod.invoke(pipeline, 60, 1f / 60f)
            assertNull(pipeline.customActionName)
            assertEquals("Stand", pipeline.activeActionName)
            assertEquals(AvatarState.IDLE, pipeline.avatarState)
            assertEquals(500, pipeline.currentX)
            assertEquals(1800, pipeline.currentY)
        } finally {
            scope.coroutineContext[kotlinx.coroutines.Job]?.cancel()
        }
    }
}
