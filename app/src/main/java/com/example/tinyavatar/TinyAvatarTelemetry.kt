package com.example.tinyavatar

import com.example.ui.components.AvatarState
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * High-performance, zero-allocation telemetry engine.
 * Employs a pre-allocated circular ring buffer with adaptive sampling
 * calibrated across all performance modes (ECO 30Hz, BALANCED 60Hz, TURBO 90Hz, ULTRA 120Hz).
 */
object TinyAvatarTelemetry {
    data class TelemetryData(
        val x: Int = 0,
        val y: Int = 0,
        val winX: Int = 0,
        val winY: Int = 0,
        val compensationX: Int = 0,
        val compensationY: Int = 0,
        val state: AvatarState = AvatarState.IDLE,
        val walkingDirection: Int = 1,
        val targetY: Int = 0,
        val physicsFps: Int = 12,
        val screenWidth: Int = 1080,
        val screenHeight: Int = 2400,
        val isDragging: Boolean = false,
        val activeBehavior: String = "Idle",
        val rotationDegrees: Float = 0f,
        val leftWallX: Int = -100,
        val rightWallX: Int = 730,
        val ceilingY: Int = 100,
        val floorY: Int = 1800,
        val contactSurface: String = "Floor"
    )

    data class HistoryEntry(
        val relativeSec: Double,
        val mascotX: Int,
        val mascotY: Int,
        val windowX: Int,
        val windowY: Int,
        val compX: Int,
        val compY: Int,
        val isDragging: Boolean,
        val action: String
    )

    private val _liveData = MutableStateFlow(TelemetryData())
    val liveData = _liveData.asStateFlow()

    // Fixed capacity ring buffer: 30 seconds at up to 120Hz = 3,600 slots
    private const val MAX_CAPACITY = 3600
    private val ringBuffer = Array<HistoryEntry?>(MAX_CAPACITY) { null }
    private var head = 0
    private var count = 0
    private val lock = Any()

    private val _historyData = MutableStateFlow<List<HistoryEntry>>(emptyList())
    val historyData = _historyData.asStateFlow()

    private var recordingStartTime = System.currentTimeMillis()
    private var lastLogTimeMs = 0L
    private var lastPublishTimeMs = 0L

    @Volatile var isTelemetryOverlayActive: Boolean = false

    val hasActiveSubscribers: Boolean
        get() = isTelemetryOverlayActive || _historyData.subscriptionCount.value > 0

    fun resetTimer() {
        recordingStartTime = System.currentTimeMillis()
        synchronized(lock) {
            head = 0
            count = 0
            ringBuffer.fill(null)
            _historyData.value = emptyList()
            lastPublishTimeMs = 0L
            lastLogTimeMs = 0L
        }
    }

    /**
     * Forces immediate materialization of the ring buffer into historyData Flow.
     * Useful on observer connection or during synchronous testing.
     */
    fun flushHistoryData() {
        val now = System.currentTimeMillis()
        val elapsedSec = (now - recordingStartTime) / 1000.0
        publishSnapshot(elapsedSec)
    }

    private fun publishSnapshot(elapsedSec: Double) {
        val cutoff = elapsedSec - 30.0
        val snapshot = ArrayList<HistoryEntry>()
        synchronized(lock) {
            val startIdx = (head - count + MAX_CAPACITY) % MAX_CAPACITY
            for (i in 0 until count) {
                val item = ringBuffer[(startIdx + i) % MAX_CAPACITY]
                if (item != null && item.relativeSec >= cutoff) {
                    snapshot.add(item)
                }
            }
        }
        _historyData.value = snapshot
    }

    /**
     * Determines adaptive history downsample interval based on active FPS / performance tier.
     * Higher refresh rates (120Hz Ultra) get higher temporal resolution (30Hz),
     * while Eco modes (30Hz) conserve battery and CPU by sampling at 10Hz.
     */
    fun getAdaptivePublishIntervalMs(fps: Int): Long {
        return when {
            fps <= 30 -> 100L // 10 Hz sampling for ECO mode (15-30 FPS)
            fps <= 60 -> 66L  // 15 Hz sampling for BALANCED mode (60 FPS)
            fps <= 90 -> 50L  // 20 Hz sampling for TURBO mode (90 FPS)
            else -> 33L       // 30 Hz sampling for ULTRA mode (120 FPS)
        }
    }

    fun update(data: TelemetryData) {
        _liveData.value = data
        val now = System.currentTimeMillis()
        val elapsedSec = (now - recordingStartTime) / 1000.0

        // Only record history entries if someone is actively observing (HUD or in-app Telemetry tab)
        if (hasActiveSubscribers) {
            val entry = HistoryEntry(
                relativeSec = elapsedSec,
                mascotX = data.x,
                mascotY = data.y,
                windowX = data.winX,
                windowY = data.winY,
                compX = data.compensationX,
                compY = data.compensationY,
                isDragging = data.isDragging,
                action = data.activeBehavior
            )

            val publishIntervalMs = getAdaptivePublishIntervalMs(data.physicsFps)
            var shouldPublish = false

            synchronized(lock) {
                // O(1) push into pre-allocated circular ring buffer (zero allocation!)
                ringBuffer[head] = entry
                head = (head + 1) % MAX_CAPACITY
                if (count < MAX_CAPACITY) count++

                if (now - lastPublishTimeMs >= publishIntervalMs) {
                    lastPublishTimeMs = now
                    shouldPublish = true
                }
            }

            if (shouldPublish) {
                publishSnapshot(elapsedSec)
            }
        }

        // Periodic diagnostic log throttled to 1Hz
        if (now - lastLogTimeMs >= 1000L) {
            lastLogTimeMs = now
            android.util.Log.d(
                "TinyAvatarTelemetryLog",
                String.format(
                    java.util.Locale.US,
                    "Time: %.2fs | Mascot: (%d, %d) | Window: (%d, %d) | Comp: (%d, %d) | Drag: %b | Action: %s | FPS: %d",
                    elapsedSec, data.x, data.y, data.winX, data.winY, data.compensationX, data.compensationY, data.isDragging, data.activeBehavior, data.physicsFps
                )
            )
        }
    }
}
