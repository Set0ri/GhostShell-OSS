package com.example.tinyavatar

import android.util.Log

/**
 * A highly performant, zero-allocation circular buffer velocity tracker
 * designed for real-time gesture telemetry on mobile screens.
 * Aligns with Project Butter/Svelte performance guidelines by avoiding object allocations.
 */
class TinyAvatarVelocityTracker(private val maxSamples: Int = 8) {
    private val timestamps = LongArray(maxSamples)
    private val xCoords = FloatArray(maxSamples)
    private val yCoords = FloatArray(maxSamples)
    private var head = 0
    private var size = 0

    @Synchronized
    fun reset() {
        head = 0
        size = 0
    }

    @Synchronized
    fun addMovement(timestamp: Long, x: Float, y: Float) {
        timestamps[head] = timestamp
        xCoords[head] = x
        yCoords[head] = y
        head = (head + 1) % maxSamples
        if (size < maxSamples) {
            size++
        }
    }

    /**
     * Computes the velocity (pixels per frame/second) using recent points in the last [maxAgeMs] ms.
     * Returns a Pair of velocity components [velocityX, velocityY] in physics ticks per frame.
     */
    @Synchronized
    fun calculateVelocity(maxAgeMs: Long = 120): Pair<Float, Float> {
        if (size < 2) return Pair(0f, 0f)

        val now = System.currentTimeMillis()
        var oldestIdx = -1
        var latestIdx = -1

        // Find samples within the acceptable age window
        for (i in 0 until size) {
            val idx = (head - 1 - i + maxSamples * 2) % maxSamples
            val age = now - timestamps[idx]
            if (age <= maxAgeMs) {
                if (latestIdx == -1) {
                    latestIdx = idx
                }
                oldestIdx = idx
            } else {
                break // Chronologically sorted; older elements will also exceed limit
            }
        }

        if (oldestIdx == -1 || latestIdx == -1 || oldestIdx == latestIdx) {
            return Pair(0f, 0f)
        }

        val dtSec = (timestamps[latestIdx] - timestamps[oldestIdx]) / 1000f
        if (dtSec > 0.01f) {
            val dx = xCoords[latestIdx] - xCoords[oldestIdx]
            val dy = yCoords[latestIdx] - yCoords[oldestIdx]
            
            // Raw speed in pixels per second
            val rawVx = dx / dtSec
            val rawVy = dy / dtSec

            // Convert pixels/sec to typical physics ticks per frame (approx 40 FPS -> divide by 40)
            val vx = (rawVx / 40f).coerceIn(-100f, 100f)
            val vy = (rawVy / 40f).coerceIn(-100f, 100f)
            
            Log.d("VelocityTracker", "[VELOCITY] Tracked raw dX/dY: ($dx, $dy) over ${dtSec}s. Computed V: ($vx, $vy)")
            return Pair(vx, vy)
        }

        return Pair(0f, 0f)
    }
}
