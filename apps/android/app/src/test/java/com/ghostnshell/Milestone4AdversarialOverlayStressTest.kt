package com.ghostnshell

import android.content.Context
import android.graphics.Bitmap
import android.provider.Settings
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import androidx.test.core.app.ApplicationProvider
import com.ghostnshell.engine.SpriteCache
import com.ghostnshell.overlay.GhostOverlayService
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowChoreographer
import org.robolectric.shadows.ShadowSettings
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

/**
 * Empirical Adversarial Test Suite for Milestone M4:
 * 1. Android WindowManager Satellite Overlay flags (Scenario 1 — Variant B)
 *    - Mascot touch handles use `FLAG_NOT_TOUCH_MODAL or FLAG_NOT_FOCUSABLE`.
 *    - L5 Talk Composer drops `FLAG_NOT_FOCUSABLE` exclusively when `chatOpen == true` to allow IME input.
 * 2. SpriteCache 32MB Memory Bounding & High-Concurrency Multithreading
 *    - Memory allocation exceeding 32MB strictly bounds to <= 32MB via LRU eviction without crash or OOM.
 *    - Concurrent multithreaded gets and puts without deadlock or ConcurrentModificationException.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class Milestone4AdversarialOverlayStressTest : EngineFixtureTest() {

    @Before
    fun setUp() {
        @Suppress("DEPRECATION")
        ShadowChoreographer.setPostFrameCallbackDelay(16)
        val sh = NativeEngine.getSharedHandleOrNull()
        if (sh != 0L) NativeEngine.destroy(sh)
        GhostOverlayService.isActive = false
        SpriteCache.evictAll()
    }

    @After
    fun tearDown() {
        val sh = NativeEngine.getSharedHandleOrNull()
        if (sh != 0L) NativeEngine.destroy(sh)
        GhostOverlayService.isActive = false
        SpriteCache.evictAll()
    }

    // =========================================================================
    // 1. ADVERSARIAL TEST: WindowManager Satellite Overlay Flags (Variant B)
    // =========================================================================

    @Test
    fun testAdversarialWindowManagerTouchHandlesAndTalkComposerFlags() {
        ShadowSettings.setCanDrawOverlays(true)
        val context = ApplicationProvider.getApplicationContext<Context>()
        assertTrue("Overlay permission must be granted in test environment", Settings.canDrawOverlays(context))

        val controller = Robolectric.buildService(GhostOverlayService::class.java)
        val service = controller.create().startCommand(0, 1).get()

        try {
            assertTrue("Overlay service must start actively", GhostOverlayService.isActive)
            val stage = service.shellView
            assertNotNull("Shell stage view must be initialized", stage)

            // Verify initial active touch handle flags
            val primaryHandleLp = service.touchHandleLp
            assertNotNull("Primary touch handle LayoutParams must exist", primaryHandleLp)
            val flags = primaryHandleLp!!.flags
            assertTrue(
                "Touch handle MUST set FLAG_NOT_FOCUSABLE to avoid intercepting key events",
                (flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0,
            )
            assertTrue(
                "Touch handle MUST set FLAG_NOT_TOUCH_MODAL so outside touches pass to other windows",
                (flags and WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL) != 0,
            )

            // Spawn multiple companions and verify ALL touch handles adhere to the flag contract
            val h = NativeEngine.getSharedHandleOrNull()
            assertTrue("Engine handle must be valid", h != 0L)
            NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "cyber_ta", "x" to 300, "y" to 400))
            NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "aria", "x" to 500, "y" to 400))
            stage!!.syncFromEngine()
            // Touch windows are reconciled on frame ticks. Drive the tick in this paused looper.
            service.syncTouchHandlePosition(stage.currentSnapshots(), service.resources.displayMetrics.density)
            service.refreshWorldHud()

            val handles = service.companionTouchHandles
            assertTrue("Should have multiple companion touch handles registered", handles.size >= 2)
            for ((cid, pair) in handles) {
                val (_, handleLp) = pair
                assertTrue(
                    "Companion $cid touch handle MUST have FLAG_NOT_FOCUSABLE",
                    (handleLp.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0,
                )
                assertTrue(
                    "Companion $cid touch handle MUST have FLAG_NOT_TOUCH_MODAL",
                    (handleLp.flags and WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL) != 0,
                )
            }

            // Verify L5 Talk Composer initial closed state carries FLAG_NOT_FOCUSABLE
            val tcLp = service.talkComposerLp
            assertNotNull("Talk composer LayoutParams must exist", tcLp)
            assertTrue(
                "Closed Talk Composer MUST carry FLAG_NOT_FOCUSABLE to prevent stealing input",
                (tcLp!!.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0,
            )
            assertTrue(
                "Talk Composer MUST carry FLAG_NOT_TOUCH_MODAL",
                (tcLp.flags and WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL) != 0,
            )

            // Adversarial Transition 1: Open chat via open_reply
            val activeCid = service.activeCompanionId
            NativeEngine.executeRpcMap(
                h,
                "ui.companion_control",
                mapOf("companion_id" to activeCid, "command" to "open_reply", "open" to true),
            )
            service.refreshWorldHud()

            assertEquals(
                "Opening chat MUST drop FLAG_NOT_FOCUSABLE on talkComposerLp so soft keyboard (IME) can type",
                0,
                tcLp.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            )
            assertTrue(
                "Open Talk Composer MUST still carry FLAG_NOT_TOUCH_MODAL",
                (tcLp.flags and WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL) != 0,
            )
            assertTrue(
                "Wing-Shell window MUST strictly maintain FLAG_NOT_FOCUSABLE even when chat is open",
                (service.trayLayoutParams!!.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0,
            )

            // Adversarial Transition 2: Rapidly toggle chat open/close 20 times back-to-back
            for (i in 0 until 20) {
                val shouldOpen = (i % 2 == 0)
                NativeEngine.executeRpcMap(
                    h,
                    "ui.companion_control",
                    mapOf("companion_id" to activeCid, "command" to "open_reply", "open" to shouldOpen),
                )
                service.refreshWorldHud()

                if (shouldOpen) {
                    assertEquals(
                        "Iteration $i: open chat MUST drop FLAG_NOT_FOCUSABLE",
                        0,
                        tcLp.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
                    )
                } else {
                    assertTrue(
                        "Iteration $i: closed chat MUST restore FLAG_NOT_FOCUSABLE",
                        (tcLp.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0,
                    )
                }
            }

            // Final state: ensure closing chat via close_ui cleanly restores FLAG_NOT_FOCUSABLE
            NativeEngine.executeRpcMap(
                h,
                "ui.companion_control",
                mapOf("companion_id" to activeCid, "command" to "close_ui"),
            )
            service.refreshWorldHud()
            assertTrue(
                "Final closed state MUST have FLAG_NOT_FOCUSABLE restored",
                (tcLp.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0,
            )
        } finally {
            controller.destroy()
        }
    }

    // =========================================================================
    // 2. ADVERSARIAL TEST: SpriteCache 32MB Memory Bounding Under Heavy Load
    // =========================================================================

    @Test
    fun testSpriteCacheHeavyAllocationMemoryCapAndEviction() {
        SpriteCache.evictAll()
        assertEquals(0, SpriteCache.sizeKb())
        assertEquals(32 * 1024, SpriteCache.maxSizeKb()) // 32768 KB

        // 1 Cel Bitmap of 512x512 ARGB_8888 is 512 * 512 * 4 = 1,048,576 bytes = 1024 KB = 1 MB
        val numBitmaps = 48 // 48 MB total allocation > 32 MB limit
        val createdBitmaps = mutableListOf<Bitmap>()

        for (i in 0 until numBitmaps) {
            val bmp = Bitmap.createBitmap(512, 512, Bitmap.Config.ARGB_8888)
            createdBitmaps.add(bmp)
            val key = "sprite_cel_frame_$i"
            SpriteCache.put(key, bmp)

            val currentKb = SpriteCache.sizeKb()
            assertTrue(
                "SpriteCache size ($currentKb KB) must strictly never exceed 32MB limit (32768 KB) at step $i",
                currentKb <= 32 * 1024,
            )
        }

        // Final cache size must be exactly at or near the 32MB cap
        val finalKb = SpriteCache.sizeKb()
        assertTrue("Final cache size ($finalKb KB) must be capped at 32MB", finalKb <= 32 * 1024)
        assertTrue("Final cache size ($finalKb KB) should be full (>= 31MB)", finalKb >= 31 * 1024)

        // The oldest frames (e.g. 0..10) MUST have been evicted by LRU
        assertFalse("Oldest frame 0 must have been evicted", SpriteCache.contains("sprite_cel_frame_0"))
        assertNull("Get on evicted frame 0 must return null", SpriteCache.get("sprite_cel_frame_0"))
        assertNull("getImageBitmap on evicted frame 0 must return null", SpriteCache.getImageBitmap("sprite_cel_frame_0"))

        // The newest frames (e.g. 40..47) MUST be present
        for (i in 40 until 48) {
            assertTrue("Recent frame $i must be retained", SpriteCache.contains("sprite_cel_frame_$i"))
            assertNotNull("Get on recent frame $i must return non-null", SpriteCache.get("sprite_cel_frame_$i"))
            assertNotNull("getImageBitmap on recent frame $i must return non-null", SpriteCache.getImageBitmap("sprite_cel_frame_$i"))
        }

        // Test evictAll clears everything cleanly
        SpriteCache.evictAll()
        assertEquals("Cache size after evictAll must be 0 KB", 0, SpriteCache.sizeKb())
        assertFalse("Frame 47 must not be present after evictAll", SpriteCache.contains("sprite_cel_frame_47"))
    }

    // =========================================================================
    // 3. ADVERSARIAL TEST: SpriteCache Multithreaded Concurrency & Deadlock Stress
    // =========================================================================

    @Test
    fun testSpriteCacheMultithreadedConcurrentStressWithoutDeadlock() {
        SpriteCache.evictAll()
        val numThreads = 16
        val iterationsPerThread = 200
        val threadPool = Executors.newFixedThreadPool(numThreads)
        val startLatch = CountDownLatch(1)
        val doneLatch = CountDownLatch(numThreads)
        val errorDetected = AtomicBoolean(false)
        val errorMsg = StringBuilder()
        val opsCompleted = AtomicInteger(0)

        // Create a pool of reusable bitmaps of various sizes
        val sampleBitmaps = Array(8) { idx ->
            val dim = 64 * (idx + 1) // 64 to 512
            Bitmap.createBitmap(dim, dim, Bitmap.Config.ARGB_8888)
        }

        for (t in 0 until numThreads) {
            threadPool.execute {
                try {
                    startLatch.await()
                    for (i in 0 until iterationsPerThread) {
                        val key = "thread_${t}_key_${i % 20}"
                        val bmp = sampleBitmaps[i % sampleBitmaps.size]

                        when (i % 5) {
                            0, 1 -> {
                                SpriteCache.put(key, bmp)
                            }
                            2 -> {
                                val retrieved = SpriteCache.get(key)
                                if (retrieved != null && retrieved.isRecycled) {
                                    errorDetected.set(true)
                                    errorMsg.append("Retrieved recycled bitmap for key $key\n")
                                }
                            }
                            3 -> {
                                SpriteCache.getImageBitmap(key)
                            }
                            4 -> {
                                SpriteCache.contains(key)
                                val size = SpriteCache.sizeKb()
                                if (size > 32 * 1024) {
                                    errorDetected.set(true)
                                    errorMsg.append("Cache size exceeded 32MB during concurrency: $size KB\n")
                                }
                            }
                        }
                        opsCompleted.incrementAndGet()
                    }
                } catch (ex: Throwable) {
                    errorDetected.set(true)
                    errorMsg.append("Thread $t threw exception: ${ex.message}\n")
                } finally {
                    doneLatch.countDown()
                }
            }
        }

        // Fire all threads simultaneously
        val startTime = System.currentTimeMillis()
        startLatch.countDown()

        val finishedInTime = doneLatch.await(10, TimeUnit.SECONDS)
        val durationMs = System.currentTimeMillis() - startTime
        threadPool.shutdown()

        assertTrue("All concurrent operations must finish within 10s without deadlock (took ${durationMs}ms)", finishedInTime)
        assertFalse("No concurrent errors or invariant violations permitted: $errorMsg", errorDetected.get())
        assertEquals(numThreads * iterationsPerThread, opsCompleted.get())

        val finalSize = SpriteCache.sizeKb()
        assertTrue("Post-concurrency cache size ($finalSize KB) must be <= 32MB", finalSize <= 32 * 1024)
        println("[EMPIRICAL] Concurrency stress completed: ${opsCompleted.get()} ops across $numThreads threads in ${durationMs}ms without deadlock.")
    }
}
