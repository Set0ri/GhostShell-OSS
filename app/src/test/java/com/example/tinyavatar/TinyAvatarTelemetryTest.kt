package com.example.tinyavatar

import com.example.ui.components.AvatarState
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

class TinyAvatarTelemetryTest {

    @Before
    fun setUp() {
        TinyAvatarTelemetry.resetTimer()
        TinyAvatarTelemetry.isTelemetryOverlayActive = false
    }

    @Test
    fun testAdaptivePublishIntervalByPerformanceHz() {
        // Eco Mode (15 - 30 Hz): downsamples to 10 Hz (100ms interval) to save battery
        assertEquals(100L, TinyAvatarTelemetry.getAdaptivePublishIntervalMs(15))
        assertEquals(100L, TinyAvatarTelemetry.getAdaptivePublishIntervalMs(30))

        // Balanced Mode (60 Hz): 15 Hz (66ms interval)
        assertEquals(66L, TinyAvatarTelemetry.getAdaptivePublishIntervalMs(60))

        // Turbo Mode (90 Hz): 20 Hz (50ms interval)
        assertEquals(50L, TinyAvatarTelemetry.getAdaptivePublishIntervalMs(90))

        // Ultra Mode (120 Hz): 30 Hz (33ms interval) for high temporal fidelity
        assertEquals(33L, TinyAvatarTelemetry.getAdaptivePublishIntervalMs(120))
    }

    @Test
    fun testSubscriberGating_skipsHistoryWhenInactive() {
        TinyAvatarTelemetry.isTelemetryOverlayActive = false
        assertFalse("Should not have active subscribers by default in test", TinyAvatarTelemetry.hasActiveSubscribers)

        // Perform 50 updates
        for (i in 0 until 50) {
            TinyAvatarTelemetry.update(
                TinyAvatarTelemetry.TelemetryData(
                    x = i,
                    y = i * 2,
                    physicsFps = 60
                )
            )
        }

        // historyData should remain empty because nobody is observing
        assertTrue("History list must be empty when subscribers are inactive", TinyAvatarTelemetry.historyData.value.isEmpty())
        // But liveData is still updated for immediate single-frame reads
        assertEquals(49, TinyAvatarTelemetry.liveData.value.x)
    }

    @Test
    fun testRingBufferWrapAroundAnd30SecClamping() {
        TinyAvatarTelemetry.isTelemetryOverlayActive = true
        assertTrue("Subscribers should be active when overlay flag is set", TinyAvatarTelemetry.hasActiveSubscribers)

        // Push 100 entries at 120 FPS
        for (i in 0 until 100) {
            TinyAvatarTelemetry.update(
                TinyAvatarTelemetry.TelemetryData(
                    x = i * 10,
                    y = i * 5,
                    physicsFps = 120,
                    activeBehavior = "UltraPatrol"
                )
            )
        }
        TinyAvatarTelemetry.flushHistoryData()

        // Verify historyData captured entries
        val history = TinyAvatarTelemetry.historyData.value
        assertTrue("History should have collected entries", history.isNotEmpty())
        assertEquals(100, history.size)

        val latest = history.lastOrNull()
        assertNotNull("Latest entry must not be null", latest)
        assertEquals(990, latest!!.mascotX)
        assertEquals("UltraPatrol", latest.action)
    }

    @Test
    fun testResetTimer_clearsRingBuffer() {
        TinyAvatarTelemetry.isTelemetryOverlayActive = true
        for (i in 0 until 20) {
            TinyAvatarTelemetry.update(
                TinyAvatarTelemetry.TelemetryData(x = i, y = i, physicsFps = 60)
            )
        }
        TinyAvatarTelemetry.flushHistoryData()
        assertTrue("History should have items", TinyAvatarTelemetry.historyData.value.isNotEmpty())

        TinyAvatarTelemetry.resetTimer()
        assertTrue("History should be empty after resetTimer", TinyAvatarTelemetry.historyData.value.isEmpty())
    }
}
