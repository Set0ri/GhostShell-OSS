package com.ghostnshell

import com.ghostnshell.overlay.locomotionPose
import com.ghostnshell.overlay.ScreenExplorer
import com.ghostnshell.overlay.ScreenLedges
import com.ghostnshell.overlay.Ledge
import org.robolectric.annotation.GraphicsMode
import com.ghostnshell.overlay.OverlayVectorIcons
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
import com.ghostnshell.sensory.ScreenCaptureService
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.Assert.assertNull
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
class GhostNShellRobolectricOverlayTest : EngineFixtureTest() {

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
    @GraphicsMode(GraphicsMode.Mode.NATIVE)
    fun conversationSwipesAreDirectionalAndNeverSendOrLoseDrafts() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val dp = context.resources.displayMetrics.density
        var dismissed = 0
        var minimized = 0
        var sent = 0
        val bubble = com.ghostnshell.overlay.OverlaySpeechBubbleController(context, dp, onDismiss = { dismissed++ })
        val tray = com.ghostnshell.overlay.OverlayTrayBuilder.buildExpandableTray(context, dp,
            onToggleChat = { if (!it) minimized++ }, onSendChat = { _, _ -> sent++ })
        val width = (296 * dp).toInt()
        fun measure(v: View) {
            v.measure(View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED))
            v.layout(0, 0, v.measuredWidth, v.measuredHeight)
        }
        fun swipe(v: View, dx: Float, dy: Float, cancelled: Boolean = false) {
            val start = android.os.SystemClock.uptimeMillis()
            fun event(action: Int, ms: Long, fraction: Float) {
                val e = MotionEvent.obtain(start, start + ms, action, v.width * .5f + dx * dp * fraction,
                    v.height * .6f + dy * dp * fraction, 0)
                v.dispatchTouchEvent(e)
                e.recycle()
            }
            event(MotionEvent.ACTION_DOWN, 0L, 0f)
            event(MotionEvent.ACTION_MOVE, 40L, .5f)
            event(if (cancelled) MotionEvent.ACTION_CANCEL else MotionEvent.ACTION_UP, 100L, 1f)
        }
        bubble.showOrUpdateSpeech("GhostShell", "Hello.")
        bubble.alignWithComposer(width)
        measure(bubble.root)
        assertEquals(width, bubble.root.measuredWidth)
        assertTrue(bubble.root.height < 110 * dp)
        assertTrue(bubble.replyButton.right <= bubble.closeButton.left)
        assertTrue(bubble.replyButton.width >= 48 * dp && bubble.closeButton.width >= 48 * dp)
        swipe(bubble.root, 140f, 2f, cancelled = true)
        swipe(bubble.root, 16f, -118f)
        swipe(bubble.root, 34f, 0f)
        assertEquals(0, dismissed)
        swipe(bubble.root, -134f, 5f)
        assertEquals(1, dismissed)
        tray.chatRow.visibility = View.VISIBLE
        tray.chatInput.setText("Keep my draft")
        measure(tray.chatRow)
        swipe(tray.chatRow, 90f, 3f)
        swipe(tray.chatRow, 2f, -110f)
        swipe(tray.chatRow, 4f, 82f, cancelled = true)
        assertEquals(0, minimized)
        swipe(tray.chatRow, 4f, 82f)
        assertEquals(1, minimized)
        assertEquals(0, sent)
        assertEquals("Keep my draft", tray.chatInput.text.toString())
    }

    @Test
    fun holdingATrayIconPreviewsWithoutActivatingOrChangingItsBounds() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val dp = context.resources.displayMetrics.density
        var selected = false
        val tray = com.ghostnshell.overlay.OverlayTrayBuilder.buildExpandableTray(context, dp,
            onDockCommand = { selected = true })
        tray.root.visibility = View.VISIBLE
        tray.setExpandedModeUi("settings")
        tray.root.measure(View.MeasureSpec.UNSPECIFIED, View.MeasureSpec.UNSPECIFIED)
        tray.root.layout(0, 0, tray.root.measuredWidth, tray.root.measuredHeight)
        val size = tray.root.width to tray.root.height
        val row = tray.settingsGrid.getChildAt(0) as android.widget.LinearLayout
        val pin = row.getChildAt(1)
        val pos = IntArray(2)
        pin.getLocationOnScreen(pos)
        val clock = android.os.SystemClock.uptimeMillis()
        fun press(action: Int) {
            val event = MotionEvent.obtain(clock, clock, action, pos[0] + pin.width/2f, pos[1] + pin.height/2f, 0)
            tray.root.dispatchTouchEvent(event)
            event.recycle()
        }
        press(MotionEvent.ACTION_DOWN)
        assertTrue(pin.performLongClick())
        assertEquals("Pin", tray.hintLabel.text.toString())
        tray.root.measure(View.MeasureSpec.UNSPECIFIED, View.MeasureSpec.UNSPECIFIED)
        assertEquals(size, tray.root.measuredWidth to tray.root.measuredHeight)
        press(MotionEvent.ACTION_UP)
        assertFalse(selected)
        pin.performClick()
        assertTrue(selected)
    }

    @Test
    fun composerFiltersCrewAndGroupActionsWithoutReplacingText() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val tray = com.ghostnshell.overlay.OverlayTrayBuilder.buildExpandableTray(context,
            context.resources.displayMetrics.density, mentionCandidatesProvider = { listOf("ghostshell", "vesper") })
        fun find(view: View, name: String): View? {
            if (view.visibility != View.VISIBLE) return null
            if (view.contentDescription?.toString()?.startsWith(name) == true) return view
            if (view is android.view.ViewGroup) for (i in 0 until view.childCount) {
                find(view.getChildAt(i), name)?.let { return it }
            }
            return null
        }
        tray.chatRow.visibility = View.VISIBLE
        tray.chatInput.setText("@ve")
        assertNull(find(tray.chatRow, "GhostShell,"))
        find(tray.chatRow, "Vesper,")!!.performClick()
        assertEquals("@vesper ", tray.chatInput.text.toString())
        tray.chatInput.setText("/all d")
        find(tray.chatRow, "Dance together,")!!.performClick()
        assertEquals("/all dance ", tray.chatInput.text.toString())
        tray.chatInput.setText("An unsent note")
        find(tray.chatRow, "Message tools")!!.performClick()
        find(tray.chatRow, "Mention a shell")!!.performClick()
        find(tray.chatRow, "GhostShell,")!!.performClick()
        assertEquals("@ghostshell An unsent note", tray.chatInput.text.toString())
        tray.updateMicState(true)
        assertNotNull(find(tray.chatRow, "Stop listening"))
        assertNull(find(tray.chatRow, "Send"))
        tray.updateMicState(false)
        assertNotNull(find(tray.chatRow, "Send"))
    }

    @Test
    fun messageComposerAndShellStaySeparateWithKeyboardOpen() {
        for (feet in 28..456 step 4) {
            val placement = com.ghostnshell.overlay.OverlaySatelliteMath.resolveShellChromeLayout(
                mascotX = 12f, mascotY = feet.toFloat(), mascotHalfPx = 11f,
                screenWidthPx = 360, screenHeightPx = 464, dp = 1f,
                wingOpen = false, wingWidthPx = 56, wingHeightPx = 162,
                messageOpen = true, messageWidthPx = 336, messageHeightPx = 108,
                chatOpen = true, chatWidthPx = 336, chatHeightPx = 64,
            )
            val reply = placement.messageY
            val input = placement.talkY
            assertEquals(12, placement.talkX)
            assertEquals(placement.talkX, placement.messageX)
            if (feet < 380) assertEquals(392, input)
            assertTrue(reply + 108 <= input)
            assertTrue(reply >= 8 && reply + 108 <= 456)
            assertTrue(input >= 8 && input + 64 <= 456)
            assertTrue(reply + 108 <= input || input + 64 <= reply)
            assertTrue(reply + 108 <= feet - 22 || reply >= feet)
            assertTrue(input + 64 <= feet - 22 || input >= feet)
        }
    }

    @Test
    @GraphicsMode(GraphicsMode.Mode.NATIVE)
    fun longMobileRepliesScrollWithoutLosingTheReplyAction() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val dp = context.resources.displayMetrics.density
        val bubble = com.ghostnshell.overlay.OverlaySpeechBubbleController(context, dp, onDismiss = {})
        val message = "A small shell is perched above the keyboard. ".repeat(50).trim()
        bubble.showOrUpdateSpeech("GhostShell", message)
        bubble.limitReadingHeight((108 * dp).toInt())
        val width = View.MeasureSpec.makeMeasureSpec((312 * dp).toInt(), View.MeasureSpec.AT_MOST)
        bubble.root.measure(width, View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED))
        bubble.root.layout(0, 0, bubble.root.measuredWidth, bubble.root.measuredHeight)
        assertEquals(message, bubble.bodyLabel.text.toString())
        val reader = bubble.bodyLabel.parent as View
        assertTrue("Reply ${bubble.bodyLabel.height}px must scroll within ${reader.height}px",
            reader.canScrollVertically(1))
        reader.scrollBy(0, (32 * dp).toInt())
        assertTrue(reader.scrollY > 0)
        assertTrue(bubble.root.measuredHeight < 285 * dp)
        assertTrue(bubble.replyButton.height >= (48 * dp).toInt())
        bubble.hide()
    }

    @Test
    fun routesPreferBroadControlsAndRespectTheScreenEdges() {
        val pixels = IntArray(128 * 160)
        for (y in 76..104) for (x in 12..100) pixels[y * 128 + x] = 0xfffefefe.toInt()
        for (y in 45..49) for (x in 32..42) pixels[y * 128 + x] = -1
        val edges = ScreenLedges.findEdges(pixels, 128, 160)
        assertEquals(listOf(76, 105), edges.map { it[2] })
        assertTrue(ScreenLedges.findEdges(IntArray(128 * 160), 128, 160).isEmpty())
        val journey = ScreenExplorer(0)
        val card = Ledge("card", 36f, 405f, 980f)
        val dock = Ledge("controls", 36f, 770f, 1410f)
        assertEquals(listOf(dock, card), journey.plan(listOf(dock, card), 400f, 810, 1800, 25f, 0))
        assertEquals(25f, journey.plan(emptyList(), 125f, 810, 1800, 25f, 0).single().left, .01f)
        assertEquals(785f, journey.plan(emptyList(), 590f, 810, 1800, 25f, 1).single().left, .01f)
        assertEquals("ClimbWall", locomotionPose("Stand", 6))
        assertEquals("CeilingCrawl", locomotionPose("idle", 7))
        assertEquals("CeilingHang", locomotionPose("CeilingHang", 7))
        assertEquals("SitDangleLegs", locomotionPose("SitDangleLegs", 8))
    }

    @Test
    fun tapOpensTheSelectedShellTrayAndChatWithoutLaunchingAnActivity() {
        ShadowSettings.setCanDrawOverlays(true)
        val controller = Robolectric.buildService(GhostOverlayService::class.java)
        val service = controller.create().startCommand(0, 1).get()
        try {
            val engine = NativeEngine.getSharedHandleOrNull()
            val stage = service.shellView!!
            val id = NativeEngine.executeRpcMap(engine, "engine.spawn_companion",
                mapOf("shell_id" to "vesper")).numInt("companion_id")
            stage.syncFromEngine()
            service.syncTouchHandlePosition(stage.currentSnapshots(), service.resources.displayMetrics.density)
            val handle = service.companionTouchHandles.getValue(id).first
            val tray = service.trayWidgets!!
            val app = org.robolectric.Shadows.shadowOf(service.application)
            fun tap() {
                val start = android.os.SystemClock.uptimeMillis()
                for (action in listOf(MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP)) {
                    val time = if (action == MotionEvent.ACTION_DOWN) start else start + 85
                    val event = MotionEvent.obtain(start, time, action, 80f, 256f, 0)
                    try { assertTrue(handle.dispatchTouchEvent(event)) } finally { event.recycle() }
                }
            }

            tap()
            assertEquals(id, service.activeCompanionId)
            assertEquals(View.VISIBLE, tray.root.visibility)
            assertEquals(View.GONE, tray.chatRow.visibility)
            assertNull(app.nextStartedActivity)
            tap()
            assertEquals(View.GONE, tray.root.visibility)
            tap()
            val chat = (0 until tray.spineColumn.childCount).map { tray.spineColumn.getChildAt(it) }
                .single { it.contentDescription == "Chat" }
            assertTrue(chat.performClick())
            assertEquals(id, service.activeCompanionId)
            assertEquals(View.VISIBLE, tray.chatRow.visibility)
            assertNull(app.nextStartedActivity)
        } finally {
            controller.destroy()
        }
    }

    @Test
    fun overlayComposerDeliversAReplyAcrossWorldRefreshes() {
        ShadowSettings.setCanDrawOverlays(true)
        val controller = Robolectric.buildService(GhostOverlayService::class.java)
        val service = controller.create().startCommand(0, 1).get()
        try {
            val tray = service.trayWidgets!!
            val bubble = service.speechBubble!!
            val h = NativeEngine.getSharedHandleOrNull()
            val id = service.activeCompanionId
            fun find(node: View, text: String): View? {
                if (node.contentDescription?.toString() == text) return node
                if (node is android.view.ViewGroup) for (i in 0 until node.childCount) {
                    find(node.getChildAt(i), text)?.let { return it }
                }
                return null
            }
            service.refreshWorldHud()
            assertNotNull(find(tray.settingsGrid, "Fly · Phantom skiff"))
            com.ghostnshell.overlay.ShellShortcuts.control(h, id, "open_reply", mapOf("open" to true))
            service.refreshWorldHud()
            assertEquals(View.VISIBLE, tray.chatRow.visibility)
            val before = GhostOverlayService.chatRevision.value
            tray.chatInput.setText("Hi there")
            assertTrue(requireNotNull(find(tray.chatRow, "Send")).performClick())
            val looper = org.robolectric.Shadows.shadowOf(android.os.Looper.getMainLooper())
            for (tick in 1..150) {
                looper.idleFor(java.time.Duration.ofMillis(10))
                if (GhostOverlayService.chatRevision.value > before) break
                Thread.sleep(10)
            }
            assertTrue("Send never delivered", GhostOverlayService.chatRevision.value > before)
            assertTrue("The reply has text", bubble.bodyLabel.text.isNotBlank())
            assertTrue(tray.chatInput.text.isEmpty())
            repeat(5) { service.refreshWorldHud() }
            assertEquals(View.VISIBLE, bubble.root.visibility)
            assertEquals(View.VISIBLE, bubble.bodyLabel.visibility)
            bubble.dismissModal()
            service.refreshWorldHud()
            assertEquals(View.GONE, bubble.root.visibility)
        } finally {
            controller.destroy()
        }
    }

    @Test
    @GraphicsMode(GraphicsMode.Mode.NATIVE)
    fun airRideFitsInsideTheTouchWindowWithNoFloorShadow() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val rides = com.ghostnshell.overlay.AirRides(context)
        val ride = requireNotNull(rides.profile("ghostshell"))
        assertEquals("Fly · Phantom skiff", ride.button(""))
        assertEquals("Resume flight · Phantom skiff", ride.button("hover"))
        assertEquals("Land · Phantom skiff", ride.button("fly"))
        val half = ride.fit(450f, 360f, 280f)
        assertTrue(half * 2 * ride.width <= 360.01f)
        assertTrue(half * 2 * (1 + ride.belowFeet) <= 280.01f)
        val bmp = Bitmap.createBitmap(360, 280, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        canvas.translate(180f, half * 2)
        rides.draw(canvas, ride, half * 2)
        val pixels = IntArray(bmp.width * bmp.height)
        bmp.getPixels(pixels, 0, bmp.width, 0, 0, bmp.width, bmp.height)
        assertTrue("Expected real craft artwork", pixels.count { (it ushr 24) > 200 } > 1000)

        val h = NativeEngine.create()
        try {
            NativeEngine.spawnCompanion(h, 1, 540f, 550f, "ghostshell")
            val stage = ShellOverlayView(context, h, isObserverMode = true)
            stage.layout(0, 0, 540, 1100)
            stage.syncFromEngine()
            val snap = stage.currentSnapshots().first()
            stage.updateSnapshots(listOf(snap.copy(y = 550f, contactShadowY = 2199f, contactShadowOpacity = 1f)))
            val frame = Bitmap.createBitmap(540, 1100, Bitmap.Config.ARGB_8888)
            stage.draw(Canvas(frame))
            for (x in 0 until frame.width) assertEquals(0, frame.getPixel(x, 1098))
        } finally {
            NativeEngine.destroy(h)
        }
    }

    @Test
    @GraphicsMode(GraphicsMode.Mode.NATIVE)
    fun overlayDrawsOneOpaqueSpriteAndClearsItsPreviousPose() {
        ShadowSettings.setCanDrawOverlays(true)
        val controller = Robolectric.buildService(GhostOverlayService::class.java)
        val service = controller.create().startCommand(0, 1).get()
        try {
            val stage = service.shellView!!
            val density = service.resources.displayMetrics.density
            stage.layout(0, 0, 480, 960)
            val start = stage.currentSnapshots().first()
            val id = start.companionId
            val shell = stage.companionMetaFor(id)!!.str("shell_id")
            // A solid marker in Robolectric's temporary Studio directory makes a
            // stale pose or a second copy distinguishable from the lighting pass.
            val file = File(service.filesDir, "studio_shells/$shell/frame_000.png")
            file.parentFile!!.mkdirs()
            val marker = android.graphics.Color.MAGENTA
            val sprite = Bitmap.createBitmap(32, 32, Bitmap.Config.ARGB_8888)
            sprite.eraseColor(marker)
            file.outputStream().use { sprite.compress(Bitmap.CompressFormat.PNG, 100, it) }
            val pose = start.copy(x = 240f, y = 480f, screenWidth = 480, screenHeight = 960,
                scaleX = .24f, scaleY = .24f, rotation = 0f)
            stage.updateSnapshots(listOf(pose))
            service.syncTouchHandlePosition(listOf(pose), density)
            val (handle, lp) = service.companionTouchHandles.getValue(id)
            handle.layout(0, 0, lp.width, lp.height)
            assertEquals(1f, lp.alpha, 0f)
            assertEquals(0, lp.flags and WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE)
            assertTrue(stage.spriteInHandle!!.invoke(id))
            val bitmap = Bitmap.createBitmap(lp.width, lp.height, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bitmap)
            fun markerCount(bmp: Bitmap): Int {
                val pixels = IntArray(bmp.width * bmp.height)
                bmp.getPixels(pixels, 0, bmp.width, 0, 0, bmp.width, bmp.height)
                return pixels.count { it == marker }
            }
            bitmap.eraseColor(android.graphics.Color.GREEN)
            handle.draw(canvas)
            val original = markerCount(bitmap)
            assertTrue("Full-opacity sprite missing", original > 100)
            assertEquals(0, bitmap.getPixel(0, 0))
            val background = Bitmap.createBitmap(480, 960, Bitmap.Config.ARGB_8888)
            stage.draw(Canvas(background))
            assertEquals("No duplicate on the pass-through stage", 0, markerCount(background))
            service.syncTouchHandlePosition(listOf(pose.copy(scaleX = .12f, scaleY = .12f)), density)
            handle.draw(canvas)
            assertTrue("Previous frame survived the redraw", markerCount(bitmap) in 1..original / 2)
            handle.visibility = View.INVISIBLE
            stage.draw(Canvas(background))
            assertTrue("Still visible behind the tray", markerCount(background) > 100)
        } finally {
            controller.destroy()
        }
    }

    @Test
    fun dragCancellationPinningAndIndependentDiagnostics() {
        ShadowSettings.setCanDrawOverlays(true)
        val controller = Robolectric.buildService(GhostOverlayService::class.java)
        val service = controller.create().startCommand(0, 1).get()
        try {
            val engine = NativeEngine.getSharedHandleOrNull()
            val stage = service.shellView!!
            val density = service.resources.displayMetrics.density
            val id = NativeEngine.executeRpcMap(engine, "engine.spawn_companion",
                mapOf("shell_id" to "vesper")).numInt("companion_id")
            stage.syncFromEngine()
            service.syncTouchHandlePosition(stage.currentSnapshots(), density)
            val handle = service.companionTouchHandles.getValue(id).first
            val target = service.closeTargetView!!
            val count = stage.currentSnapshots().size
            val snap = stage.currentSnapshots().first { it.companionId == id }
            val corner = snap.copy(x = 0f, y = 0f)
            val frame = stage.shellFrame(corner)
            assertEquals("87 px at 420 dpi", 87f, frame.half * 2 * 2.625f / density, .01f)
            assertEquals("Touch area stays 48 dp", (48 * density).toInt(), service.companionTouchHandles.getValue(id).second.width)
            val size = (48 * density).toInt()
            handle.layout(0, 0, size, size)
            assertEquals(android.graphics.Rect(0, 0, size, size), handle.systemGestureExclusionRects.single())
            handle.layout(0, 0, size * 3, size * 3)
            assertEquals(android.graphics.Rect(0, size, size * 3, size * 2), handle.systemGestureExclusionRects.single())
            handle.layout(0, 0, size, size)
            assertEquals(frame.half, frame.x, .001f)
            assertEquals(frame.half, frame.centerY, .001f)
            service.syncTouchHandlePosition(stage.currentSnapshots().map { if (it == snap) corner else it }, density)
            val lp = service.companionTouchHandles.getValue(id).second
            assertEquals(0, lp.x)
            assertEquals(0, lp.y)
            val hud = service.diagnosticsHud!!.root
            GhostOverlayService.setTelemetryEnabled(true)
            assertEquals(View.VISIBLE, hud.visibility)
            assertFalse(stage.boundingBoxesEnabled)
            NativeEngine.executeRpcMap(engine, "lab.toggle_bounding_boxes", mapOf("enabled" to true))
            stage.syncFromEngine()
            GhostOverlayService.setTelemetryEnabled(false)
            assertEquals(View.GONE, hud.visibility)
            assertTrue(stage.boundingBoxesEnabled)

            fun drag(release: Int, pinned: Boolean = false) {
                fun touch(action: Int, time: Long, x: Float, y: Float) {
                    val event = MotionEvent.obtain(1000L, time, action, x, y, 0)
                    try { assertTrue(handle.dispatchTouchEvent(event)) } finally { event.recycle() }
                }
                touch(MotionEvent.ACTION_DOWN, 1000, 20f, 20f)
                touch(MotionEvent.ACTION_MOVE, 1050, 60f * density, 100f * density)
                assertEquals(if (pinned) View.GONE else View.VISIBLE, target.visibility)
                // Deliberately offset the window to catch display-vs-window coordinate regressions.
                target.layout(120, 390, 440, 710)
                val origin = IntArray(2)
                target.getLocationOnScreen(origin)
                val x = origin[0] + target.width / 2f
                val y = origin[1] + target.height / 2f
                touch(MotionEvent.ACTION_MOVE, 1100, x, y)
                assertEquals(!pinned, target.isSnapped)
                touch(release, 1150, x, y)
                assertEquals(View.GONE, target.visibility)
            }
            drag(MotionEvent.ACTION_CANCEL)
            assertEquals(count, stage.currentSnapshots().size)
            fun pin() {
                NativeEngine.executeRpcMap(engine, "ui.companion_control", mapOf("companion_id" to id, "command" to "pin"))
                stage.syncFromEngine()
            }
            pin()
            drag(MotionEvent.ACTION_UP, pinned = true)
            assertEquals(count, stage.currentSnapshots().size)
            pin()
            drag(MotionEvent.ACTION_UP)
            assertEquals(count - 1, stage.currentSnapshots().size)
            assertFalse(service.companionTouchHandles.containsKey(id))
            assertTrue(service.activeCompanionId != id)
        } finally {
            GhostOverlayService.setTelemetryEnabled(false)
            controller.destroy()
        }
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
            val originFlag = WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
            assertEquals("Stage and handles share an inset origin",
                stageLp.flags and originFlag, handleLp.flags and originFlag)

            val trayLp = service.trayLayoutParams!!
            assertTrue(
                "Closed tray must carry FLAG_NOT_FOCUSABLE so Back key is never stolen",
                (trayLp.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0,
            )

            // Dashboard capture now owns its foreground notification independently of the overlay.
            val capture = Robolectric.buildService(ScreenCaptureService::class.java).create()
            val intent = Intent(context, ScreenCaptureService::class.java)
            try {
                capture.get().onBind(intent).enterForeground()
                capture.get().onUnbind(intent)
            } finally {
                capture.destroy()
            }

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

            // Case C (Variant B): tap on companion while standalone L2 speech modal is open -> opens 126dp Wing-Shell while keeping L2 speech modal VISIBLE
            val downVarB = MotionEvent.obtain(900L, 900L, MotionEvent.ACTION_DOWN, 120f, 240f, 0)
            val upVarB = MotionEvent.obtain(900L, 916L, MotionEvent.ACTION_UP, 121f, 241f, 0)
            service.touchHandleView!!.dispatchTouchEvent(downVarB)
            service.touchHandleView!!.dispatchTouchEvent(upVarB)
            downVarB.recycle()
            upVarB.recycle()
            assertEquals(View.VISIBLE, service.trayWidgets!!.root.visibility)
            assertEquals(View.VISIBLE, service.speechBubble!!.root.visibility)
            assertEquals(View.GONE, service.trayWidgets!!.chatRow.visibility)

            // Click the header Reply action on L2 speech modal -> opens decoupled L5 Talk Composer (closing Wing-Shell) & drops FLAG_NOT_FOCUSABLE on talkComposerLp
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

            // Case A (Flow 1): tap on companion while L5 Talk Composer is open -> closes BOTH Talk Composer & L2 Speech Modal (preserving draft), opens 126dp Wing-Shell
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

            // Case B: tap on companion while 126dp Wing-Shell is open -> closes entire UI to Pure Ambient Idle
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
    @GraphicsMode(GraphicsMode.Mode.NATIVE)
    fun filledTrayArtRespondsAndSettles() {
        for (glyph in OverlayVectorIcons.Glyph.entries) {
            val drawable = OverlayVectorIcons.icon(glyph, android.graphics.Color.BLUE, 72)
            drawable.setBounds(0, 0, 72, 72)
            fun rendered(level: Int): Bitmap {
                drawable.level = level
                return Bitmap.createBitmap(72, 72, Bitmap.Config.ARGB_8888).also { drawable.draw(Canvas(it)) }
            }
            val rest = rendered(0)
            assertTrue("Unstable resting frame for $glyph", rest.sameAs(rendered(10000)))
            if (glyph in listOf(OverlayVectorIcons.Glyph.CHAT, OverlayVectorIcons.Glyph.EYE,
                    OverlayVectorIcons.Glyph.SETTINGS, OverlayVectorIcons.Glyph.SCAN,
                    OverlayVectorIcons.Glyph.CAMERA, OverlayVectorIcons.Glyph.SCREENSHARE,
                    OverlayVectorIcons.Glyph.PIN, OverlayVectorIcons.Glyph.AT_SIGN)) {
                assertFalse("No motion for $glyph", rest.sameAs(rendered(3500)))
            }
        }
    }

    @Test
    @GraphicsMode(GraphicsMode.Mode.NATIVE)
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
    fun speechAndQuickActionsTargetOnlyTheAvailableCrew() {
        val h = NativeEngine.create(810, 1800, newTempDir("crew_commands_"), spawnDefaults = true)
        try {
            val sim = NativeEngine.getManagedRuntime(h)!!.sim
            val other = NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "vesper")).numInt("companion_id")
            val first = sim.companions.first()
            val second = sim.companions.first { it.companionId == other }
            val sensor = AndroidSensoryController(ApplicationProvider.getApplicationContext(), { h }, { other })
            val count = sim.companions.size
            sensor.handleSpokenCommand("Everyone, jump!")
            assertTrue(sim.companions.all { it.currentActionName == "Jump" })
            assertEquals(count, sim.companions.size)
            sensor.handleSpokenCommand("Wave")
            assertEquals("Wave", second.currentActionName)
            assertEquals("Jump", first.currentActionName)
            val actions = com.ghostnshell.overlay.ShellShortcuts
            actions.control(h, first.companionId, "snooze", mapOf("snoozed" to true))
            sensor.handleSpokenCommand("All shells dance")
            assertTrue(first.isSnoozed)
            assertEquals("Dance", second.currentActionName)
            actions.control(h, first.companionId, "wake")
            actions.control(h, first.companionId, "pin")
            assertEquals(count - 1, actions.play(h, "wave", other, all = true))
            assertTrue(sim.companions.filter { it != first }.all { it.currentActionName == "Wave" })
            assertEquals("Sit", first.currentActionName)
            assertTrue(first.isPinned)
            assertNull(actions.groupVoice("Everyone jumps to conclusions"))
            assertNull(actions.groupVoice("Don't make everyone jump"))
            assertEquals(count, sim.companions.size)
        } finally {
            NativeEngine.destroy(h)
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

            val recordings = NativeEngine.getManagedRuntime(h)!!.multimodal.recordings
            val before = recordings.size
            sensory.stopClipCapture()
            assertEquals("Stopping an unstarted recording must not create a clip", before, recordings.size)
        } finally {
            Locale.setDefault(prevLocale)
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun expandedTrayLeavesTheShellTappableOnNarrowPhones() {
        for (width in listOf(320, 360, 412)) for (feet in listOf(64, 320, 630)) {
            val x = width / 2
            val placement = com.ghostnshell.overlay.OverlaySatelliteMath.resolveShellChromeLayout(
                mascotX = x.toFloat(), mascotY = feet.toFloat(), mascotHalfPx = 30f,
                screenWidthPx = width, screenHeightPx = 640, dp = 1f,
                wingOpen = true, wingWidthPx = 220, wingHeightPx = 162,
                messageOpen = true, messageWidthPx = 196, messageHeightPx = 64,
                chatOpen = false, chatWidthPx = 288, chatHeightPx = 108,
            )
            assertTrue(placement.wingX in 8..(width - 228))
            assertTrue(placement.wingY in 8..470)
            assertTrue(placement.wingY + 162 <= feet - 60 || placement.wingY >= feet)
            assertTrue(placement.messageY + 64 <= placement.wingY || placement.messageY >= placement.wingY + 162)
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
                wingWidthPx = (56 * dp).toInt(),
                wingHeightPx = (162 * dp).toInt(),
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
                placement.messageX - (placement.wingX + (56 * dp).toInt()) >= (18 * dp).toInt(),
            )

            // The finger target starts larger than the compact shell and grows with it.
            assertEquals((48 * dp).toInt(), baseHandleWidth)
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

            // 1-Click Wake via tap on companion touch handle -> wakes companion while keeping Wing-Shell GONE!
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
