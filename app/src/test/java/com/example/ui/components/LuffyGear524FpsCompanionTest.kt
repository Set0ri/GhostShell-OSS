package com.example.ui.components

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.example.tinyavatar.TinyAvatarAnimationPipeline
import com.example.tinyavatar.TinyAvatarBehaviorEngine
import com.example.ui.components.overlay.CompanionLighting
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File
import javax.imageio.ImageIO

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class LuffyGear524FpsCompanionTest {

    private val coreActions = listOf(
        "idle", "walk", "run", "dash", "sit", "meat", "meat_feast", "sleep",
        "jump", "fall", "landing", "climb", "crawl", "ceiling", "peek",
        "dragged", "balloon", "cheer", "blush", "star_eyes", "special"
    )

    private val sharedSignatureActions = listOf(
        "gear_5_transform", "gomu_gomu_pistol", "gomu_gomu_gatling",
        "conquerors_haki", "straw_hat_tip", "drums_of_liberation",
        "bajrang_dawn_punch", "pirate_banquet_toast"
    )

    @Test
    fun shellRegistry_resolvesBaseLuffyAndGear5AliasesWithoutRegressingLegacyLuffy() {
        val legacy = CompanionShellRegistry.find("luffy_shimeji")
        assertEquals("luffy_shimeji", legacy.id)
        assertEquals("luffy", legacy.assetDirectory)

        val luffy24 = CompanionShellRegistry.find("luffy_24fps_shimeji")
        assertEquals("luffy_24fps_shimeji", luffy24.id)
        assertEquals("luffy_24fps", luffy24.assetDirectory)
        assertEquals(ShellType.SPRITE_SHEET, luffy24.type)
        assertEquals(luffy24.id, CompanionShellRegistry.find("luffy_24fps").id)
        assertEquals(luffy24.id, CompanionShellRegistry.find("  LUFFY_24FPS  ").id)

        val gear5 = CompanionShellRegistry.find("luffy_gear5_24fps_shimeji")
        assertEquals("luffy_gear5_24fps_shimeji", gear5.id)
        assertEquals("luffy_gear5_24fps", gear5.assetDirectory)
        assertEquals(ShellType.SPRITE_SHEET, gear5.type)
        assertEquals(gear5.id, CompanionShellRegistry.find("luffy_gear5_24fps").id)
        assertEquals(gear5.id, CompanionShellRegistry.find("gear5_luffy_24fps").id)
        assertEquals(gear5.id, CompanionShellRegistry.find("luffy_gear5").id)
        assertEquals(gear5.id, CompanionShellRegistry.find("  LUFFY_GEAR5  ").id)

        val allIds = CompanionShellRegistry.getAllShells().map { it.id }
        assertTrue(allIds.contains("luffy_24fps_shimeji"))
        assertTrue(allIds.contains("luffy_gear5_24fps_shimeji"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("luffy_24fps"))
        assertFalse("Short aliases must not duplicate shells in getAllShells()", allIds.contains("luffy_gear5"))

        for (id in listOf("luffy_24fps_shimeji", "luffy_24fps", "luffy_gear5_24fps_shimeji", "luffy_gear5_24fps", "gear5_luffy_24fps", "luffy_gear5")) {
            assertTrue("Missing $id in LOCOMOTION_STRIP_SHELLS", LOCOMOTION_STRIP_SHELLS.contains(id))
            assertTrue("Missing $id in FULL_24FPS_STRIP_SHELLS", FULL_24FPS_STRIP_SHELLS.contains(id))
        }
        assertFalse("Legacy luffy_shimeji must not be forced into FULL_24FPS_STRIP_SHELLS", FULL_24FPS_STRIP_SHELLS.contains("luffy_shimeji"))
    }

    @Test
    fun actionRegistry_enforces100PercentIdentical29ActionsAt24FpsAcrossBothForms() {
        val baseActions = CompanionActionRegistry.getActionsForShell("luffy_24fps_shimeji")
        val gear5Actions = CompanionActionRegistry.getActionsForShell("luffy_gear5_24fps_shimeji")
        val gear5AliasActions = CompanionActionRegistry.getActionsForShell("luffy_gear5")

        assertEquals(29, baseActions.size)
        assertEquals(29, gear5Actions.size)
        assertEquals(baseActions.map { it.key }, gear5Actions.map { it.key })
        assertEquals(gear5Actions.map { it.key }, gear5AliasActions.map { it.key })

        val expectedSet = (coreActions + sharedSignatureActions).toSet()
        assertEquals(expectedSet, baseActions.map { it.key }.toSet())
        assertEquals(expectedSet, gear5Actions.map { it.key }.toSet())

        for (list in listOf(baseActions, gear5Actions)) {
            for (actDef in list) {
                assertEquals(24, actDef.customActionFrames.size)
                assertEquals("actions/${actDef.key}/frame_0.png", actDef.customActionFrames.first())
                assertEquals("actions/${actDef.key}/frame_23.png", actDef.customActionFrames.last())
                assertEquals(42L, actDef.frameDelayMs)
            }
        }
    }

    @Test
    fun lightingProfiles_matchElectronRgbAndMotes1To1() {
        val baseLight = CompanionLighting.profileFor("luffy_24fps")
        val baseByShell = CompanionLighting.profileFor("luffy_24fps_shimeji")
        assertNotNull(baseLight)
        assertEquals(0xEF4444, baseLight!!.auraRgb)
        assertEquals(0xFBBF24, baseLight.accentRgb)
        assertEquals(6, baseLight.motes)
        assertEquals(baseLight, baseByShell)

        val gear5Light = CompanionLighting.profileFor("luffy_gear5_24fps")
        val gear5ByShell = CompanionLighting.profileFor("luffy_gear5_24fps_shimeji")
        assertNotNull(gear5Light)
        assertEquals(0xF8FAFC, gear5Light!!.auraRgb)
        assertEquals(0xC084FC, gear5Light.accentRgb)
        assertEquals(7, gear5Light.motes)
        assertEquals(gear5Light, gear5ByShell)
    }

    @Test
    fun frameMappersAndStripResolver_enforceInvariantsAndEdgeCases() {
        for (mapper in listOf(Luffy24FpsFrameMapper, LuffyGear524FpsFrameMapper)) {
            // Sitting never maps to climb (12..14) or crawl (20..21)
            for (idx in listOf(-10, 0, 1, 11, 12, 13, 14, 20, 21, 30, 34, 38, 48, 250)) {
                val mapped = mapper.mapFrame(idx, AvatarState.SITTING)
                assertFalse(mapped in mapper.WALL_CLIMB_FRAMES)
                assertFalse(mapped in mapper.CRAWLING_FRAMES)
            }
            // Walking never triggers balloon float cell 4
            assertEquals(1, mapper.mapFrame(4, AvatarState.WALKING))
            assertEquals(2, mapper.mapFrame(2, AvatarState.WALKING))
            assertEquals(20, mapper.mapFrame(20, AvatarState.WALKING))
            // Falling preserves 4, 22, 18, 19
            assertEquals(4, mapper.mapFrame(4, AvatarState.FALLING))
            assertEquals(22, mapper.mapFrame(22, AvatarState.FALLING))
            assertEquals(18, mapper.mapFrame(18, AvatarState.FALLING))
            assertEquals(19, mapper.mapFrame(19, AvatarState.FALLING))

            for (st in AvatarState.values()) {
                assertTrue(mapper.getFallbackFrameForState(st, -42) in 1..48)
                assertTrue(mapper.getFallbackFrameForState(st, 999) in 1..48)
            }
        }

        for (act in sharedSignatureActions) {
            assertTrue(TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction(act))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "luffy_24fps_shimeji"))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "luffy_gear5_24fps_shimeji"))
            assertEquals("luffy_24fps" to act, resolve24FpsStripPlacement("luffy_24fps_shimeji", AvatarState.CHEERING, customActionName = act))
            assertEquals("luffy_gear5_24fps" to act, resolve24FpsStripPlacement("luffy_gear5_24fps_shimeji", AvatarState.CHEERING, customActionName = act))
        }

        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("gear_5_transform"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("bajrang_dawn_punch"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("pirate_banquet_toast"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("straw_hat_tip"))

        assertEquals("luffy_24fps" to "meat", resolve24FpsStripPlacement("luffy_24fps_shimeji", AvatarState.SITTING, customFrameIndex = 34))
        assertEquals("luffy_gear5_24fps" to "meat", resolve24FpsStripPlacement("luffy_gear5", AvatarState.SITTING, customFrameIndex = 34))
        assertNull(resolve24FpsStripPlacement("luffy_shimeji", AvatarState.IDLE))
    }

    @Test
    fun gear5RuntimeTransformation_resolvesTargetsAndAutoMorphsOn24FrameActionCompletion() {
        assertEquals("luffy_gear5_24fps_shimeji", TinyAvatarAnimationPipeline.resolveGear5TransformTarget("luffy_24fps_shimeji"))
        assertEquals("luffy_gear5_24fps_shimeji", TinyAvatarAnimationPipeline.resolveGear5TransformTarget("  LUFFY_24FPS  "))
        assertEquals("luffy_24fps_shimeji", TinyAvatarAnimationPipeline.resolveGear5TransformTarget("luffy_gear5_24fps_shimeji", toggleBack = true))
        assertEquals("luffy_gear5_24fps_shimeji", TinyAvatarAnimationPipeline.resolveGear5TransformTarget("luffy_gear5_24fps_shimeji", toggleBack = false))
        assertNull(TinyAvatarAnimationPipeline.resolveGear5TransformTarget("luffy_shimeji"))
        assertNull(TinyAvatarAnimationPipeline.resolveGear5TransformTarget(""))
        assertNull(TinyAvatarAnimationPipeline.resolveGear5TransformTarget(null))

        val context = ApplicationProvider.getApplicationContext<Context>()
        val scope = CoroutineScope(SupervisorJob())
        try {
            val transformedNotifications = mutableListOf<String>()
            val pipeline = TinyAvatarAnimationPipeline(context, scope)
            pipeline.onShellTransformed = { transformedNotifications.add(it) }
            pipeline.activeShellId = "luffy_24fps_shimeji"
            pipeline.currentX = 500
            pipeline.floatX = 500f
            pipeline.currentY = 1800
            pipeline.floatY = 1800f
            pipeline.targetY = 1800

            // Trigger real production `forceAction("gear_5_transform")` WITHOUT durationTicksOverride!
            // Must default to 72 ticks (24 frames * 3 ticks/frame = 1 clean pass), NOT 360 (5x loop)!
            pipeline.forceAction("gear_5_transform", suppressBubble = true)
            assertEquals("gear_5_transform must default to 72 ticks (single 24-frame pass)", 72, pipeline.customActionRemainingTicks)
            assertEquals("Non-transform 24f custom actions retain 360 ticks", 360, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks("gomu_gomu_pistol", "luffy_24fps_shimeji"))

            val tickMethod = TinyAvatarAnimationPipeline::class.java
                .getDeclaredMethod("tick", Int::class.javaPrimitiveType, Float::class.javaPrimitiveType)
                .apply { isAccessible = true }

            repeat(71) {
                tickMethod.invoke(pipeline, 60, 0.016f)
            }
            assertEquals("Before final tick, shell must still be Base Luffy", "luffy_24fps_shimeji", pipeline.activeShellId)

            // 72nd tick finishes the 24-frame sequence and triggers live metamorphosis into Gear 5 + celebratory Nika speech!
            tickMethod.invoke(pipeline, 60, 0.016f)
            assertEquals("luffy_gear5_24fps_shimeji", pipeline.activeShellId)
            assertEquals("luffy_gear5_24fps_shimeji", pipeline.activeShellIdFlow.value)
            assertEquals(listOf("luffy_gear5_24fps_shimeji"), transformedNotifications)
            assertEquals("In-place metamorphosis must preserve X coordinate", 500, pipeline.currentX)
            assertTrue("Gear 5 awakening must emit celebratory Nika speech", pipeline.bubbleSpeechTextFlow.value.contains("GEAR 5 AWAKENED"))

            // Verify mid-transform drag immediately cancels pending Gear 5 revert
            pipeline.forceAction("gear_5_transform", suppressBubble = true)
            assertEquals(72, pipeline.customActionRemainingTicks)
            pipeline.isDragging = true
            assertNull("Dragging mid-transform must cancel customActionName", pipeline.customActionName)
            assertEquals(0, pipeline.customActionRemainingTicks)
            pipeline.isDragging = false
            assertEquals("luffy_gear5_24fps_shimeji", pipeline.activeShellId)

            // Verify mid-transform snooze immediately cancels pending Gear 5 revert
            pipeline.forceAction("gear_5_transform", suppressBubble = true)
            pipeline.isSnoozed = true
            assertNull("Snoozing mid-transform must cancel customActionName", pipeline.customActionName)
            assertEquals(0, pipeline.customActionRemainingTicks)
            pipeline.isSnoozed = false
            assertEquals("luffy_gear5_24fps_shimeji", pipeline.activeShellId)

            // Verify docked mode still advances 24-frame gear_5_transform and reverts cleanly to Base Straw Hat Luffy in 72 ticks!
            pipeline.isDocked = true
            pipeline.forceAction("gear_5_transform", suppressBubble = true)
            repeat(72) {
                tickMethod.invoke(pipeline, 60, 0.016f)
            }
            assertEquals("Docked Gear 5 revert must complete in 72 ticks", "luffy_24fps_shimeji", pipeline.activeShellId)
            assertEquals(500, pipeline.currentX)
            assertEquals(1800, pipeline.currentY)
            assertTrue("Straw Hat revert must emit classic Straw Hat speech", pipeline.bubbleSpeechTextFlow.value.contains("Straw Hat"))
            pipeline.isDocked = false

            // Verify toggleBack = false vs toggleBack = true direct API
            assertEquals("luffy_gear5_24fps_shimeji", pipeline.transformGear5(toggleBack = false))
            assertEquals("luffy_gear5_24fps_shimeji", pipeline.transformGear5(toggleBack = false))
            assertEquals("luffy_24fps_shimeji", pipeline.transformGear5(toggleBack = true))
            assertEquals(
                listOf("luffy_gear5_24fps_shimeji", "luffy_24fps_shimeji", "luffy_gear5_24fps_shimeji", "luffy_24fps_shimeji"),
                transformedNotifications
            )
        } finally {
            scope.cancel()
        }
    }

    @Test
    fun assetsOnDisk_containAll58FullStrips174ThirdStripsAnd1392FramesAndDecodeCleanly() {
        for ((charDirName, shellId, shell1kName) in listOf(
            Triple("luffy_24fps", "luffy_24fps_shimeji", "Luffy_24fps_shell_1k.png"),
            Triple("luffy_gear5_24fps", "luffy_gear5_24fps_shimeji", "Luffy_gear5_24fps_shell_1k.png")
        )) {
            val assetDir = listOf(
                File("../assets/characters/$charDirName"),
                File("assets/characters/$charDirName")
            ).firstOrNull { it.exists() }
            if (assetDir == null) continue

            val shell1k = File(assetDir, shell1kName)
            assertTrue("Missing $shell1kName", shell1k.exists() && shell1k.length() > 1000L)

            for (i in 1..48) {
                val shime = File(assetDir, "shime$i.png")
                assertTrue("Missing $charDirName/shime$i.png", shime.exists() && shime.length() > 200L)
            }

            for (actDef in CompanionActionRegistry.getActionsForShell(shellId)) {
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
    }
}
