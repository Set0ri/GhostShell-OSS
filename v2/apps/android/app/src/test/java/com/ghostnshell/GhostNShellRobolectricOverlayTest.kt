package com.ghostnshell

import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.net.Uri
import android.provider.Settings
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import androidx.test.core.app.ApplicationProvider
import com.ghostnshell.engine.StudioImageSlicer
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numDouble
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.obj
import com.ghostnshell.engine.str
import com.ghostnshell.overlay.GhostOverlayService
import com.ghostnshell.overlay.ShellOverlayView
import com.ghostnshell.sensory.AndroidSensoryController
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowChoreographer
import org.robolectric.shadows.ShadowSettings
import java.io.File
import java.nio.file.Files
import java.util.Base64
import java.util.Locale
import kotlin.math.abs

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class GhostNShellRobolectricOverlayTest {

    private fun newTempDir(prefix: String): File =
        Files.createTempDirectory(prefix).toFile().apply { deleteOnExit() }

    @Before
    fun resetSharedEngineBefore() {
        @Suppress("DEPRECATION")
        ShadowChoreographer.setPostFrameCallbackDelay(16)
        val sh = NativeEngine.getSharedHandleOrNull()
        if (sh != 0L) NativeEngine.destroy(sh)
        GhostOverlayService.isActive = false
    }

    @After
    fun resetSharedEngineAfter() {
        val sh = NativeEngine.getSharedHandleOrNull()
        if (sh != 0L) NativeEngine.destroy(sh)
        GhostOverlayService.isActive = false
    }

    @Test
    fun testOverlayServiceApi34PassThroughFlags3CaseTrayAndRotation() {
        ShadowSettings.setCanDrawOverlays(true)
        val context = ApplicationProvider.getApplicationContext<Context>()
        assertTrue(Settings.canDrawOverlays(context))

        val controller = Robolectric.buildService(GhostOverlayService::class.java)
        val service = controller.create().startCommand(0, 1).get()
        try {
            assertTrue("Overlay service must start cleanly on API 34 without SecurityException", GhostOverlayService.isActive)
            val stage = service.shellView
            assertNotNull(stage)
            val stageLp = stage!!.layoutParams as WindowManager.LayoutParams
            assertTrue(
                "Full-screen stage MUST set FLAG_NOT_TOUCHABLE so background phone touches pass through",
                (stageLp.flags and WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE) != 0,
            )
            assertTrue(
                "Full-screen stage MUST set FLAG_NOT_FOCUSABLE",
                (stageLp.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0,
            )
            assertTrue(
                "API 31+ untrusted pass-through overlay must keep alpha <= 0.80f",
                stageLp.alpha <= 0.80f,
            )

            val handleLp = service.touchHandleLp
            assertNotNull(handleLp)
            val dp = service.resources.displayMetrics.density.coerceAtLeast(1f)
            assertTrue("Touch handle must be compact (not full-screen)", handleLp!!.width in 1..(120 * dp).toInt())
            assertTrue((handleLp.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0)
            assertTrue((handleLp.flags and WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL) != 0)

            val trayLp = service.trayLayoutParams!!
            assertTrue(
                "Closed tray must carry FLAG_NOT_FOCUSABLE so Back key is never stolen",
                (trayLp.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0,
            )

            // Verify API 34 runtime FGS upgrade to mediaProjection does not throw
            val upgradeIntent = Intent(context, GhostOverlayService::class.java).apply {
                action = GhostOverlayService.ACTION_UPGRADE_MEDIA_PROJECTION
            }
            service.onStartCommand(upgradeIntent, 0, 2)

            // Push unread message -> verify standalone L1a notification bubble appears (with deferred speech)
            val h = NativeEngine.getSharedHandleOrNull()
            val cid = stage.currentSnapshots().first().companionId
            NativeEngine.executeRpcMap(h, "ui.push_message", mapOf("companion_id" to cid, "message" to "Unread ping"))
            service.refreshWorldHud()
            assertEquals(View.VISIBLE, service.bubbleBadge!!.visibility)
            assertEquals(View.GONE, service.speechBubble!!.root.visibility)

            // Click L1a notification bubble -> Message-First! Opens standalone L2 speech modal ONLY (Wing-Shell & L5 Talk Composer stay GONE)
            service.bubbleBadge!!.performClick()
            assertEquals(View.GONE, service.bubbleBadge!!.visibility)
            assertEquals(View.VISIBLE, service.speechBubble!!.root.visibility)
            assertEquals("Unread ping", service.speechBubble!!.bodyLabel.text.toString())
            assertEquals(View.GONE, service.trayWidgets!!.root.visibility)
            assertEquals(View.GONE, service.trayWidgets!!.chatRow.visibility)
            assertTrue((service.trayLayoutParams!!.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0)
            assertTrue((service.talkComposerLp!!.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0)

            // Case C (Variant B): < 5dp tap on companion while standalone L2 speech modal is open -> opens 126dp Wing-Shell while keeping L2 speech modal VISIBLE
            val downVarB = MotionEvent.obtain(900L, 900L, MotionEvent.ACTION_DOWN, 120f, 240f, 0)
            val upVarB = MotionEvent.obtain(900L, 916L, MotionEvent.ACTION_UP, 121f, 241f, 0)
            service.touchHandleView!!.dispatchTouchEvent(downVarB)
            service.touchHandleView!!.dispatchTouchEvent(upVarB)
            downVarB.recycle()
            upVarB.recycle()
            assertEquals(View.VISIBLE, service.trayWidgets!!.root.visibility)
            assertEquals(View.VISIBLE, service.speechBubble!!.root.visibility)
            assertEquals(View.GONE, service.trayWidgets!!.chatRow.visibility)

            // Click bottom-right `↩` Reply pill on L2 speech modal -> opens decoupled L5 Talk Composer (closing Wing-Shell) & drops FLAG_NOT_FOCUSABLE on talkComposerLp
            service.speechBubble!!.replyButton.performClick()
            assertEquals(View.GONE, service.trayWidgets!!.root.visibility)
            assertEquals(View.VISIBLE, service.speechBubble!!.root.visibility)
            assertEquals(View.VISIBLE, service.trayWidgets!!.chatRow.visibility)
            assertEquals(
                "Open L5 Talk Composer must drop FLAG_NOT_FOCUSABLE for soft keyboard input",
                0,
                service.talkComposerLp!!.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            )
            assertTrue(
                "Wing-Shell window always keeps FLAG_NOT_FOCUSABLE",
                (service.trayLayoutParams!!.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0,
            )

            // Type unsent draft into decoupled L5 Talk Composer
            service.trayWidgets!!.chatInput.setText("Unsent note")

            // Case A (Flow 1): < 5dp tap on companion while L5 Talk Composer is open -> closes BOTH Talk Composer & L2 Speech Modal (preserving draft), opens 126dp Wing-Shell
            val down1 = MotionEvent.obtain(1000L, 1000L, MotionEvent.ACTION_DOWN, 120f, 240f, 0)
            val up1 = MotionEvent.obtain(1000L, 1016L, MotionEvent.ACTION_UP, 121f, 241f, 0)
            service.touchHandleView!!.dispatchTouchEvent(down1)
            service.touchHandleView!!.dispatchTouchEvent(up1)
            down1.recycle()
            up1.recycle()
            assertEquals(View.VISIBLE, service.trayWidgets!!.root.visibility)
            assertEquals(View.GONE, service.trayWidgets!!.chatRow.visibility)
            assertEquals(View.GONE, service.speechBubble!!.root.visibility)
            assertTrue((service.talkComposerLp!!.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0)
            val compAfterFlow1 = NativeEngine.getManagedRuntime(h)!!.sim.companions.first { it.companionId == cid }
            assertEquals("Unsent note", compAfterFlow1.ui.bubble.draftText)

            // Case B: < 5dp tap on companion while 126dp Wing-Shell is open -> closes entire UI to Pure Ambient Idle
            val down2 = MotionEvent.obtain(2000L, 2000L, MotionEvent.ACTION_DOWN, 120f, 240f, 0)
            val up2 = MotionEvent.obtain(2000L, 2016L, MotionEvent.ACTION_UP, 120f, 240f, 0)
            service.touchHandleView!!.dispatchTouchEvent(down2)
            service.touchHandleView!!.dispatchTouchEvent(up2)
            down2.recycle()
            up2.recycle()
            assertEquals(View.GONE, service.trayWidgets!!.root.visibility)
            assertEquals(View.GONE, service.trayWidgets!!.chatRow.visibility)
            assertEquals(View.GONE, service.speechBubble!!.root.visibility)
            assertTrue((service.talkComposerLp!!.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0)

            // Verify inside `x` close button on L2 Speech Modal calls `close_message` RPC so refreshWorldHud does NOT resurrect it
            NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("tier" to "system", "chat_display_mode" to "ShowChatMessage"))
            NativeEngine.executeRpcMap(h, "ui.push_message", mapOf("companion_id" to cid, "message" to "Transient note"))
            service.refreshWorldHud()
            assertEquals(View.VISIBLE, service.speechBubble!!.root.visibility)
            service.speechBubble!!.closeButton.performClick()
            assertEquals(View.GONE, service.speechBubble!!.root.visibility)
            service.refreshWorldHud()
            assertEquals("Dismissed L2 speech modal must stay GONE across refreshWorldHud()", View.GONE, service.speechBubble!!.root.visibility)
            NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("tier" to "system", "chat_display_mode" to "NotificationBubble"))

            // Verify L3 Hover Pill + hover_modal_enabled toggle
            service.hoverPill!!.setHoveredImmediate(true)
            service.refreshWorldHud()
            assertEquals(View.VISIBLE, service.hoverPill!!.root.visibility)
            NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("hover_modal_enabled" to false))
            service.refreshWorldHud()
            assertEquals("hover_modal_enabled=false must cleanly hide L3 hover pill", View.GONE, service.hoverPill!!.root.visibility)
            NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("hover_modal_enabled" to true))

            // Orientation/config change updates world bounds cleanly
            service.onConfigurationChanged(Configuration(service.resources.configuration))
        } finally {
            controller.destroy()
        }
        assertFalse(GhostOverlayService.isActive)
    }

    @Test
    fun testShellOverlayViewRealCanvasDrawAndPreSnapFlingScaling() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val dir = newTempDir("gns_robo_stage_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = true)
        try {
            NativeEngine.executeRpcMap(h, "lab.toggle_bounding_boxes")
            NativeEngine.executeRpcMap(h, "engine.spawn_item", mapOf("item_type" to "coin", "x" to 320.0, "y" to 600.0))

            // Layout view at 540x1100 (exact 0.5x scale of 1080x2200 world)
            val view = ShellOverlayView(context, h, isObserverMode = true)
            view.measure(
                View.MeasureSpec.makeMeasureSpec(540, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(1100, View.MeasureSpec.EXACTLY),
            )
            view.layout(0, 0, 540, 1100)
            view.syncFromEngine()

            val bmp = Bitmap.createBitmap(540, 1100, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bmp)
            view.draw(canvas)

            val pixels = IntArray(540 * 1100)
            bmp.getPixels(pixels, 0, 540, 0, 0, 540, 1100)
            val nonTransparent = pixels.count { (it ushr 24) != 0 }
            assertTrue("Canvas draw must render real sprites, Living Light aura, items, and rings (got $nonTransparent px)", nonTransparent > 400)
            bmp.recycle()

            // Fast drag followed by a 200ms stationary pause before release must preserve pre-snap velocity and scale by 1/0.5 = 2x
            val snap0 = view.currentSnapshots().first()
            val hx = snap0.x * 0.5f
            val hy = snap0.y * 0.5f - 24f

            fun ev(downT: Long, evT: Long, action: Int, x: Float, y: Float): MotionEvent =
                MotionEvent.obtain(downT, evT, action, x, y, 0)

            assertTrue(view.onTouchEvent(ev(1000L, 1000L, MotionEvent.ACTION_DOWN, hx, hy)))
            assertTrue(view.onTouchEvent(ev(1000L, 1016L, MotionEvent.ACTION_MOVE, hx + 25f, hy - 10f)))
            assertTrue(view.onTouchEvent(ev(1000L, 1032L, MotionEvent.ACTION_MOVE, hx + 65f, hy - 25f)))
            assertTrue(view.onTouchEvent(ev(1000L, 1048L, MotionEvent.ACTION_MOVE, hx + 115f, hy - 40f)))
            // Stationary hold at end of drag that would zero naive VelocityTracker on ACTION_UP
            assertTrue(view.onTouchEvent(ev(1000L, 1260L, MotionEvent.ACTION_MOVE, hx + 115f, hy - 40f)))
            assertTrue(view.onTouchEvent(ev(1000L, 1270L, MotionEvent.ACTION_UP, hx + 115f, hy - 40f)))

            val flung = NativeEngine.readSnapshotsZeroCopy(NativeEngine.getDirectBuffer(h)).first { it.companionId == snap0.companionId }
            assertTrue("Pre-snap fling vx must be preserved and 2x world-scaled (got ${flung.vx})", flung.vx > 800f)
            assertTrue("Pre-snap fling vy must be preserved and 2x world-scaled (got ${flung.vy})", flung.vy < -200f)

            // ACTION_CANCEL must abort fling with zero velocity
            NativeEngine.releaseDrag(h, snap0.companionId, 0f, 0f)
            view.syncFromEngine()
            val snap1 = view.currentSnapshots().first { it.companionId == snap0.companionId }
            val cx = snap1.x * 0.5f
            val cy = snap1.y * 0.5f - 24f
            view.onTouchEvent(ev(3000L, 3000L, MotionEvent.ACTION_DOWN, cx, cy))
            view.onTouchEvent(ev(3000L, 3016L, MotionEvent.ACTION_MOVE, cx + 60f, cy - 30f))
            view.onTouchEvent(ev(3000L, 3032L, MotionEvent.ACTION_MOVE, cx + 120f, cy - 60f))
            view.onTouchEvent(ev(3000L, 3048L, MotionEvent.ACTION_CANCEL, cx + 120f, cy - 60f))
            val cancelled = NativeEngine.readSnapshotsZeroCopy(NativeEngine.getDirectBuffer(h)).first { it.companionId == snap0.companionId }
            assertEquals(0f, cancelled.vx, 1f)
            assertEquals(0f, cancelled.vy, 1f)
        } finally {
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun testRealPixelPreservingSpriteSlicerPersistenceAndCascadeParity() {
        val dir = newTempDir("gns_adv_parity_")
        val h1 = NativeEngine.create(1080, 2200, dir, spawnDefaults = true)
        try {
            // 1. Real pixel-preserving 128x64 2-cell PNG (Left 64x64 = pure Red, Right 64x64 = pure Green)
            val argb = IntArray(128 * 64) { idx ->
                val x = idx % 128
                if (x < 64) 0xFFFF0000.toInt() else 0xFF00FF00.toInt()
            }
            val pngBytes = StudioImageSlicer.encodeArgbPng(128, 64, argb)
            val comp = NativeEngine.executeRpcMap(
                h1,
                "lab.studio.compile",
                mapOf(
                    "name" to "Prism Twin",
                    "pipeline" to "STRIP_1XN",
                    "anchor_y" to 0.86,
                    "reference_images" to listOf(mapOf("filename" to "prism.png", "bytes_base64" to Base64.getEncoder().encodeToString(pngBytes))),
                ),
            )
            assertEquals(2, comp.numInt("frames_sliced"))
            val outDir = File(File(dir, "studio_shells"), "prism_twin_shimeji")
            val r0 = StudioImageSlicer.decodeRaster(File(outDir, "frame_000.png").readBytes())!!
            val r1 = StudioImageSlicer.decodeRaster(File(outDir, "frame_001.png").readBytes())!!
            assertEquals(64, r0.width)
            assertEquals(64, r1.width)
            assertEquals("Frame 0 must preserve Red pixels", 0xFFFF0000.toInt(), r0.argb[32 * 64 + 32])
            assertEquals("Frame 1 must preserve Green pixels", 0xFF00FF00.toInt(), r1.argb[32 * 64 + 32])

            // 2. Progressive 4-Step Studio unlock validation
            NativeEngine.executeRpcMap(h1, "studio.reset")
            val prematureStep2 = NativeEngine.executeRpcEnvelope(h1, "studio.step2", mapOf("image_filenames" to listOf("a.png")))
            assertNotNull("Step 2 before Step 1 must fail", prematureStep2.obj("error"))
            assertEquals(2, NativeEngine.executeRpcMap(h1, "studio.step1", mapOf("name" to "Cel Hero", "speech_cadence" to "Active")).numInt("unlocked_step"))
            assertEquals(3, NativeEngine.executeRpcMap(h1, "studio.step2", mapOf("image_filenames" to listOf("cel.png"), "anchor_y" to 0.88)).numInt("unlocked_step"))
            assertEquals(4, NativeEngine.executeRpcMap(h1, "studio.step3", mapOf("pipeline" to "CEL_24FPS")).numInt("unlocked_step"))
            assertNotNull(NativeEngine.executeRpcMap(h1, "studio.step4", mapOf("recipe_ids" to listOf("eat_popcorn"))).obj("manifest"))

            // 3. Duel spells parity (including UI chip spell IDs)
            for (spell in listOf("expelliarmus", "serpensortia", "protego_shield", "lumos_maxima", "stupefy")) {
                val d = NativeEngine.executeRpcMap(h1, "swarm.trigger_duel", mapOf("action" to spell, "draco_variant" to "draco_24fps"))
                assertTrue("Spell $spell must succeed", d.bool("success"))
            }

            // 4. PhysicalProfile multipliers & SpeechCadence == "None" + Custom Rule playAction
            val sim = NativeEngine.getManagedRuntime(h1)!!.sim
            assertEquals(0f, sim.physicalMultiplier("Idle", 1), 1e-5f)
            assertTrue(sim.physicalMultiplier("Zen", 1) < sim.physicalMultiplier("Chill", 1))
            assertTrue(sim.physicalMultiplier("Chill", 1) < sim.physicalMultiplier("Balanced", 1))
            assertTrue(sim.physicalMultiplier("Emotional", 1) < sim.physicalMultiplier("Active", 1))
            assertEquals(sim.physicalMultiplier("Random", 3, 99L), sim.physicalMultiplier("Random", 3, 99L), 1e-6f)

            NativeEngine.executeRpcMap(
                h1,
                "swarm.add_custom_rule",
                mapOf("id" to "jump_rule", "scope" to "subset", "subset_ids" to listOf("ghostshell", "antigravity", "aria"), "trigger_tier" to "Peripheral", "probability" to 1.0, "play_action" to "Jump", "speak_text" to "Hi {{target}}"),
            )
            NativeEngine.executeRpcMap(h1, "settings.update_cascade", mapOf("tier" to "system", "speech_cadence" to "None"))
            NativeEngine.tick(h1, 1f / 60f)
            val mainComp = sim.companions.first()
            assertEquals("Jump", mainComp.currentActionName)
            assertEquals("SpeechCadence None must suppress autonomous speech", "", mainComp.speechText)

            // 5. Custom Chat AI (Initial vs Follow-Up) + Configured Claude API provider/model routing
            NativeEngine.executeRpcMap(
                h1,
                "settings.update_cascade",
                mapOf("tier" to "main_shell", "chat_ai" to mapOf("Custom" to mapOf("initial" to "Antigravity", "follow_up" to "Phrase"))),
            )
            val t0 = NativeEngine.executeRpcMap(h1, "talk_bar.send", mapOf("companion_id" to mainComp.companionId, "message" to "First turn"))
            val t1 = NativeEngine.executeRpcMap(h1, "talk_bar.send", mapOf("companion_id" to mainComp.companionId, "message" to "Second turn"))
            assertEquals("Antigravity", t0.str("route_used"))
            assertEquals("Phrase", t1.str("route_used"))

            NativeEngine.executeRpcMap(h1, "ai.set_key", mapOf("provider" to "claude", "key" to "opaque-test-claude-fixture-9f8e7d6c5b4a3210"))
            NativeEngine.executeRpcMap(h1, "ai.select_model", mapOf("provider" to "claude", "model" to "claude-sonnet-4-20250514"))
            NativeEngine.executeRpcMap(h1, "settings.update_cascade", mapOf("tier" to "main_shell", "chat_ai" to "API"))
            val apiTurn = NativeEngine.executeRpcMap(h1, "talk_bar.send", mapOf("companion_id" to mainComp.companionId, "message" to "Route check"))
            assertEquals("claude", apiTurn.str("provider_used"))
            assertEquals("claude-sonnet-4-20250514", apiTurn.str("model_used"))

            // 6. Configure Custom PerformanceMode, Scuffle stats, and Personality override for disk persistence round-trip
            NativeEngine.executeRpcMap(
                h1,
                "engine.set_performance_mode",
                mapOf("mode" to "Custom", "target_fps" to 90, "physics_hz" to 180, "max_tick_ms" to 0.75, "lighting_enabled" to false, "max_concurrency" to 6),
            )
            sim.recordScuffleStat("luffy", "wins", 4)
            NativeEngine.executeRpcMap(
                h1,
                "settings.update_cascade",
                mapOf("tier" to "system", "chat_ai" to mapOf("Custom" to mapOf("initial" to "Phrase", "follow_up" to "API"))),
            )
            NativeEngine.executeRpcMap(h1, "swarm.set_personality", mapOf("shell_id" to "draco_24fps", "personality_prompt" to "Regal emerald strategist.", "quote" to "Pure silver poise."))
        } finally {
            NativeEngine.destroy(h1)
        }

        // Reload from disk and verify 100% state restoration
        val h2 = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val ws = NativeEngine.executeRpcMap(h2, "engine.get_world_state")
            val pm = ws.obj("performance_mode")!!
            assertEquals("Custom", pm.str("mode"))
            assertEquals(90, pm.numInt("target_fps"))
            assertEquals(180, pm.numInt("physics_hz"))
            assertFalse(pm.bool("lighting_enabled", true))

            val sw = NativeEngine.executeRpcMap(h2, "swarm.get_state")
            assertEquals(4, sw.obj("scuffle_leaderboard")?.obj("luffy")?.numInt("wins"))
            assertTrue("Custom rules must persist across restarts", (sw.arr("custom_rules")?.size ?: 0) >= 1)

            val casc = NativeEngine.executeRpcMap(h2, "settings.get_cascade")
            val sysCustom = casc.obj("cascade")?.obj("system")?.obj("default_chat_ai")?.obj("Custom")
            assertNotNull("System Custom Chat AI map must persist", sysCustom)
            assertEquals("Phrase", sysCustom!!.str("initial"))
            assertEquals("API", sysCustom.str("follow_up"))

            val dracoIdent = NativeEngine.executeRpcMap(h2, "swarm.get_character_name", mapOf("ai_id" to "draco_24fps"))
            assertEquals("Regal emerald strategist.", dracoIdent.str("personality_prompt"))
            assertEquals("Pure silver poise.", dracoIdent.str("quote"))
        } finally {
            NativeEngine.destroy(h2)
        }
    }

    @Test
    fun testMultiCompanionTouchHandlesVoiceWordBoundariesAnd512KbAttachment() {
        ShadowSettings.setCanDrawOverlays(true)
        val context = ApplicationProvider.getApplicationContext<Context>()
        val controller = Robolectric.buildService(GhostOverlayService::class.java)
        val service = controller.create().startCommand(0, 1).get()
        try {
            val h = NativeEngine.getSharedHandleOrNull()
            val stage = service.shellView!!
            val dp = service.resources.displayMetrics.density.coerceAtLeast(1f)
            val sp2 = NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "draco_24fps", "x" to 780.0))
            val cid2 = sp2.numInt("companion_id")
            stage.syncFromEngine()
            service.syncTouchHandlePosition(stage.currentSnapshots(), dp)
            assertTrue("Independent touch handles must exist for 2+ companions", service.companionTouchHandles.size >= 2)
            assertTrue(service.companionTouchHandles.containsKey(cid2))

            val (handle2, lp2) = service.companionTouchHandles[cid2]!!
            val dEv = MotionEvent.obtain(1000L, 1000L, MotionEvent.ACTION_DOWN, 780f, 1600f, 0)
            val mEv = MotionEvent.obtain(1000L, 1016L, MotionEvent.ACTION_MOVE, 640f, 1520f, 0)
            val uEv = MotionEvent.obtain(1000L, 1032L, MotionEvent.ACTION_UP, 640f, 1520f, 0)
            assertTrue(handle2.dispatchTouchEvent(dEv))
            assertTrue(handle2.dispatchTouchEvent(mEv))
            assertTrue(handle2.dispatchTouchEvent(uEv))
            dEv.recycle(); mEv.recycle(); uEv.recycle()
            assertEquals("Touching companion #2 handle must activate companion #2", cid2, service.activeCompanionId)
            assertEquals(handle2, service.touchHandleView)
            assertEquals(lp2, service.touchHandleLp)
            val snap2 = stage.currentSnapshots().first { it.companionId == cid2 }
            assertEquals("Companion #2 must drag to target world X", 640f, snap2.x * (service.resources.displayMetrics.widthPixels.toFloat() / snap2.screenWidth.toFloat()), 16f)

            val sensory = AndroidSensoryController(context) { h }
            sensory.handleSpokenCommand("let's dance right now")
            assertEquals("Dance", NativeEngine.getManagedRuntime(h)!!.sim.companions.first().currentActionName)
            NativeEngine.executeRpcMap(h, "ui.companion_control", mapOf("command" to "set_action", "action" to "Stand"))
            sensory.handleSpokenCommand("visit tomorrow afternoon")
            assertEquals("'visit' must NOT trigger 'Sit'", "Stand", NativeEngine.getManagedRuntime(h)!!.sim.companions.first().currentActionName)
            sensory.handleSpokenCommand("please sit here")
            assertEquals("Sit", NativeEngine.getManagedRuntime(h)!!.sim.companions.first().currentActionName)

            val bigFile = File(newTempDir("gns_uri_"), "diagram_large.png").apply { writeBytes(ByteArray(100_000) { (it % 251).toByte() }) }
            sensory.attachContentUri(Uri.fromFile(bigFile))
            val storedB64 = NativeEngine.getManagedRuntime(h)!!.multimodal.attachments.last().str("preview_base64")
            assertTrue("Attachment base64 must exceed old 64KB/512-char cap (got ${storedB64.length})", storedB64.length > 130_000)
        } finally {
            controller.destroy()
        }
    }

    @Test
    fun testInterleavedMultiCompanionTouchAndDespawnFallback() {
        ShadowSettings.setCanDrawOverlays(true)
        val controller = Robolectric.buildService(GhostOverlayService::class.java)
        val service = controller.create().startCommand(0, 1).get()
        try {
            val h = NativeEngine.getSharedHandleOrNull()!!
            val stage = service.shellView!!
            val dp = service.resources.displayMetrics.density.coerceAtLeast(1f)
            stage.syncFromEngine()
            val cid1 = stage.currentSnapshots().first().companionId
            val cid2 = NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "aria", "x" to 820.0)).numInt("companion_id")
            // Touch cid2 BEFORE stage.syncFromEngine() — stage must auto-refresh snapshots
            val downEarly = MotionEvent.obtain(10L, 10L, MotionEvent.ACTION_DOWN, 820f, 1600f, 0)
            val upEarly = MotionEvent.obtain(10L, 26L, MotionEvent.ACTION_UP, 820f, 1600f, 0)
            assertFalse("Invalid companionId <= 0 must be rejected", stage.handleCompanionTouch(0, downEarly))
            assertTrue(stage.handleCompanionTouch(cid2, downEarly))
            assertTrue(stage.handleCompanionTouch(cid2, upEarly))
            downEarly.recycle(); upEarly.recycle()

            service.syncTouchHandlePosition(stage.currentSnapshots(), dp)
            val (handle1, _) = service.companionTouchHandles[cid1]!!
            val (handle2, _) = service.companionTouchHandles[cid2]!!
            // Finger 1 starts dragging cid1, then Finger 2 touches cid2 mid-drag
            val d1 = MotionEvent.obtain(100L, 100L, MotionEvent.ACTION_DOWN, 300f, 1600f, 0)
            val m1a = MotionEvent.obtain(100L, 116L, MotionEvent.ACTION_MOVE, 360f, 1540f, 0)
            val d2 = MotionEvent.obtain(120L, 120L, MotionEvent.ACTION_DOWN, 820f, 1600f, 0)
            val m1Stale = MotionEvent.obtain(100L, 136L, MotionEvent.ACTION_MOVE, 120f, 900f, 0)
            val u1Stale = MotionEvent.obtain(100L, 152L, MotionEvent.ACTION_UP, 120f, 900f, 0)
            val m2 = MotionEvent.obtain(120L, 168L, MotionEvent.ACTION_MOVE, 740f, 1500f, 0)
            val u2 = MotionEvent.obtain(120L, 184L, MotionEvent.ACTION_UP, 740f, 1500f, 0)
            assertTrue(handle1.dispatchTouchEvent(d1)); assertTrue(handle1.dispatchTouchEvent(m1a))
            assertTrue(handle2.dispatchTouchEvent(d2))
            val sim = NativeEngine.getManagedRuntime(h)!!.sim
            val c1AfterCancel = sim.companions.first { it.companionId == cid1 }
            assertFalse("Starting drag on cid2 must cancel cid1 drag lease", c1AfterCancel.ui.isDragging)
            assertEquals("Starting drag on cid2 must release cid1 leasePriority", 0, c1AfterCancel.leasePriority)
            assertFalse("Stale handle1 MOVE must be ignored", handle1.dispatchTouchEvent(m1Stale))
            assertFalse("Stale handle1 UP must be ignored", handle1.dispatchTouchEvent(u1Stale))
            assertTrue(handle2.dispatchTouchEvent(m2)); assertTrue(handle2.dispatchTouchEvent(u2))
            d1.recycle(); m1a.recycle(); d2.recycle(); m1Stale.recycle(); u1Stale.recycle(); m2.recycle(); u2.recycle()

            // Despawning activeCompanionId (cid2) must reassign activeCompanionId to remaining cid1
            assertEquals(cid2, service.activeCompanionId)
            NativeEngine.executeRpcMap(h, "engine.despawn_companion", mapOf("companion_id" to cid2))
            stage.syncFromEngine()
            service.syncTouchHandlePosition(stage.currentSnapshots(), dp)
            assertEquals("Despawning active companion must fallback to remaining companion", cid1, service.activeCompanionId)
            assertFalse(service.companionTouchHandles.containsKey(cid2))
        } finally {
            controller.destroy()
        }
    }

    @Test
    fun testSensoryTurkishLocaleActiveCompanionAndH264MacroblockAlignment() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val h = NativeEngine.create(1080, 2200, newTempDir("gns_sensory_"), spawnDefaults = true)
        val prevLocale = Locale.getDefault()
        try {
            val cid1 = NativeEngine.getManagedRuntime(h)!!.sim.companions.first().companionId
            val cid2 = NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "draco_24fps", "x" to 700.0)).numInt("companion_id")
            NativeEngine.executeRpcMap(h, "ui.companion_control", mapOf("command" to "set_action", "companion_id" to cid1, "action" to "Stand"))
            NativeEngine.executeRpcMap(h, "ui.companion_control", mapOf("command" to "set_action", "companion_id" to cid2, "action" to "Stand"))

            Locale.setDefault(Locale.forLanguageTag("tr-TR"))
            val sensory = AndroidSensoryController(context, { h }, { cid2 })
            sensory.handleSpokenCommand("   ") // blank input must be ignored cleanly
            sensory.handleSpokenCommand("PLEASE SIT")
            val sim = NativeEngine.getManagedRuntime(h)!!.sim
            assertEquals("Turkish locale uppercase 'PLEASE SIT' must route to active companion #2", "Sit", sim.companions.first { it.companionId == cid2 }.currentActionName)
            assertEquals("Companion #1 must remain untouched when companion #2 is active", "Stand", sim.companions.first { it.companionId == cid1 }.currentActionName)

            assertEquals("540px must align to 16px H.264 macroblock", 0, AndroidSensoryController.alignVideoDimension(540, 240) % 16)
            assertEquals("Odd foldable half-width 541px must align to 16px H.264 macroblock", 0, AndroidSensoryController.alignVideoDimension(541, 240) % 16)
            assertEquals("1100px height must align to 16px H.264 macroblock", 0, AndroidSensoryController.alignVideoDimension(1100, 368) % 16)

            sensory.stopClipCapture()
            val lastClipDur = NativeEngine.getManagedRuntime(h)!!.multimodal.recordings.last().numDouble("duration_secs")
            assertTrue("Unstarted stopClipCapture duration must be bounded (< 5s, got $lastClipDur)", lastClipDur in 0.1..5.0)
        } finally {
            Locale.setDefault(prevLocale)
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun testMascotSatelliteWingsCloseTargetProximitySnoozePillAndScaledHandles() {
        // 1. Close-Target < 48dp proximity snap math
        val snapHit = com.ghostnshell.overlay.OverlaySatelliteMath.computeCloseTargetProximity(540f, 1980f, 540f, 2000f, 48f)
        assertTrue(snapHit.isSnapped)
        assertEquals(1.32f, snapHit.scale, 1e-4f)
        assertEquals(90f, snapHit.rotationDeg, 1e-4f)
        val snapMiss = com.ghostnshell.overlay.OverlaySatelliteMath.computeCloseTargetProximity(540f, 1900f, 540f, 2000f, 48f)
        assertFalse(snapMiss.isSnapped)
        assertEquals(1.0f, snapMiss.scale, 1e-4f)

        // 2. Quadrant-aware Wing Anchor Clamping (`[marginPx, screenW - wingW - marginPx]`)
        val (leftSideWingX, leftSideWingY) = com.ghostnshell.overlay.OverlaySatelliteMath.computeWingAnchorPosition(
            mascotX = 120f, mascotY = 900f, mascotHalfPx = 38f, wingWidthPx = 280, wingHeightPx = 220, screenWidthPx = 1080, screenHeightPx = 2200, marginPx = 6,
        )
        assertTrue("Mascot on left half must place wing to the right (got $leftSideWingX)", leftSideWingX > 150)
        assertTrue(leftSideWingY in 6..(2200 - 220 - 6))
        val (rightSideWingX, _) = com.ghostnshell.overlay.OverlaySatelliteMath.computeWingAnchorPosition(
            mascotX = 980f, mascotY = 900f, mascotHalfPx = 38f, wingWidthPx = 280, wingHeightPx = 220, screenWidthPx = 1080, screenHeightPx = 2200, marginPx = 6,
        )
        assertTrue("Mascot on right half must place wing to the left & inside bounds (got $rightSideWingX)", rightSideWingX in 6..(1080 - 280 - 6))

        // 3. Robolectric Service: Snooze Pill ("Zzz · Tap to wake"), Scaled Touch Handles, and Wallpaper Bitmap
        ShadowSettings.setCanDrawOverlays(true)
        val controller = Robolectric.buildService(GhostOverlayService::class.java)
        val service = controller.create().startCommand(0, 1).get()
        try {
            val h = NativeEngine.getSharedHandleOrNull()
            val stage = service.shellView!!
            val dp = service.resources.displayMetrics.density.coerceAtLeast(1f)
            val cid = stage.currentSnapshots().first().companionId
            val baseHandleWidth = service.touchHandleLp!!.width

            // 2b. Scenario 1 — Variant B Spatial Solver (`>= 18dp` lateral clearance between left-wing tray and right L2 speech modal)
            val placement = com.ghostnshell.overlay.OverlaySatelliteMath.resolveShellChromeLayout(
                mascotX = 540f,
                mascotY = 1200f,
                mascotHalfPx = 30f * dp,
                screenWidthPx = 1080,
                screenHeightPx = 2200,
                dp = dp,
                wingOpen = true,
                wingWidthPx = (46 * dp).toInt(),
                wingHeightPx = (126 * dp).toInt(),
                messageOpen = true,
                messageWidthPx = (180 * dp).toInt(),
                messageHeightPx = (64 * dp).toInt(),
                chatOpen = false,
                chatWidthPx = (240 * dp).toInt(),
                chatHeightPx = (78 * dp).toInt(),
            )
            assertEquals("horizontal", placement.variantBSplitMode)
            assertTrue("Variant B must place Wing-Shell on left-wing when horizontal space fits", placement.isLeftWing)
            assertTrue(
                "Variant B lateral clearance must be >= 18dp",
                placement.messageX - (placement.wingX + (46 * dp).toInt()) >= (18 * dp).toInt(),
            )

            // Resize companion to 175% -> touch handle scales up proportionally from 60dp default (0.50f)
            assertEquals((60 * dp).toInt(), baseHandleWidth)
            NativeEngine.executeRpcMap(h, "ui.companion_control", mapOf("companion_id" to cid, "command" to "set_size", "size_scale" to 1.75))
            stage.syncFromEngine()
            service.syncTouchHandlePosition(stage.currentSnapshots(), dp)
            assertTrue("1.75x sizeScale must enlarge touch handle (base=$baseHandleWidth, now=${service.touchHandleLp!!.width})", service.touchHandleLp!!.width > baseHandleWidth)

            // Snooze companion -> 4.8s floating Zzz wave appears, suppresses incoming notifications, fades to GONE after 4.8s, and 1-tap wakes cleanly without opening tray
            NativeEngine.executeRpcMap(h, "ui.companion_control", mapOf("companion_id" to cid, "command" to "snooze", "snoozed" to true))
            service.refreshWorldHud()
            assertEquals(View.VISIBLE, service.snoozePill!!.visibility)
            val mutedPush = NativeEngine.executeRpcMap(h, "ui.push_message", mapOf("companion_id" to cid, "message" to "Should be suppressed"))
            assertTrue(mutedPush.bool("suppressed_by_snooze"))
            assertEquals(0, mutedPush.numInt("unread_count"))
            NativeEngine.tick(h, 5.0f)
            service.refreshWorldHud()
            assertEquals("Snooze Zzz wave must auto-hide after 4.8s", View.GONE, service.snoozePill!!.visibility)

            // 1-Click Wake via < 5dp tap on companion touch handle -> wakes companion while keeping Wing-Shell GONE!
            val wakeDown = MotionEvent.obtain(3000L, 3000L, MotionEvent.ACTION_DOWN, 120f, 240f, 0)
            val wakeUp = MotionEvent.obtain(3000L, 3016L, MotionEvent.ACTION_UP, 120f, 240f, 0)
            service.touchHandleView!!.dispatchTouchEvent(wakeDown)
            service.touchHandleView!!.dispatchTouchEvent(wakeUp)
            wakeDown.recycle()
            wakeUp.recycle()
            assertFalse(NativeEngine.getManagedRuntime(h)!!.sim.companions.first { it.companionId == cid }.isSnoozed)
            assertEquals("1-Click Wake must NOT open Wing-Shell tray", View.GONE, service.trayWidgets!!.root.visibility)

            // Render HD2D stage wallpaper bitmap cleanly
            val wp = com.ghostnshell.ui.HD2DStageCatalog.renderWallpaperBitmap("cyber_nexus", 360, 640)
            assertEquals(360, wp.width)
            assertEquals(640, wp.height)
            wp.recycle()
        } finally {
            controller.destroy()
        }
    }
}
