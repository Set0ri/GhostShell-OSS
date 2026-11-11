package com.example.tinyavatar

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToLong

/**
 * Multi-Strata Deterministic Fixed-Timestep Heartbeat Clock (GhostShell 1.0).
 *
 * Strata:
 *  - [HeartbeatStratum.KINEMATICS]:      24.0 Hz Clean default (41.67 ms), downshifts to 12.0 Hz when dormant
 *  - [HeartbeatStratum.SENSORY_SPATIAL]: 4.0 Hz spatial & cursor-idle perception
 *  - [HeartbeatStratum.CONSCIOUSNESS]:   1.0 Hz homeostatic drive integration & governor pressure check
 *  - [HeartbeatStratum.WORLD_DIRECTOR]:  0.2 Hz (every 5s) World AI phase, foraging roles & clean item drops
 */
enum class HeartbeatStratum(
    val defaultHz: Double,
    val dormantHz: Double,
    val maxCatchupSteps: Int
) {
    KINEMATICS(defaultHz = 24.0, dormantHz = 12.0, maxCatchupSteps = 4),
    SENSORY_SPATIAL(defaultHz = 4.0, dormantHz = 2.0, maxCatchupSteps = 2),
    CONSCIOUSNESS(defaultHz = 1.0, dormantHz = 0.5, maxCatchupSteps = 2),
    WORLD_DIRECTOR(defaultHz = 0.2, dormantHz = 0.1, maxCatchupSteps = 2)
}

class HeartbeatClockException(
    val code: String,
    override val message: String
) : RuntimeException(message)

data class StratumTelemetry(
    val stratum: HeartbeatStratum,
    val baseHz: Double,
    val effectiveHz: Double,
    val tickCount: Long,
    val p50CostMs: Double,
    val p95CostMs: Double,
    val subscriberCount: Int,
    val lastError: String?
)

data class HeartbeatTelemetry(
    val isRunning: Boolean,
    val isDormant: Boolean,
    val kinematicsHz: Double,
    val strata: Map<HeartbeatStratum, StratumTelemetry>
)

class HeartbeatClock(
    kinematicsHz: Double = 24.0,
    val maxFrameDeltaMs: Double = 100.0,
    private val nowMsProvider: () -> Double = { System.nanoTime() / 1_000_000.0 }
) {
    private data class Subscriber(
        val id: String,
        val priority: Int,
        val callback: (dtSec: Double, nowMs: Double, tickCount: Long) -> Unit
    )

    private class StratumBucket(
        var baseHz: Double,
        val dormantHz: Double,
        val maxCatchupSteps: Int
    ) {
        var accumulatorMs: Double = 0.0
        var tickCount: Long = 0L
        var lastError: String? = null
        val subscribers = mutableListOf<Subscriber>()
        val costRingMs = DoubleArray(32)
        var costCount = 0
        var costCursor = 0

        fun recordCost(costMs: Double) {
            costRingMs[costCursor] = costMs
            costCursor = (costCursor + 1) % costRingMs.size
            if (costCount < costRingMs.size) costCount++
        }

        fun percentile(p: Double): Double {
            if (costCount == 0) return 0.0
            val copy = costRingMs.copyOf(costCount).also { it.sort() }
            val idx = ((copy.size - 1) * p).toInt().coerceIn(0, copy.size - 1)
            return ((copy[idx] * 1000.0).roundToLong()) / 1000.0
        }
    }

    private val lock = Any()
    private val buckets = LinkedHashMap<HeartbeatStratum, StratumBucket>()

    @Volatile
    var isRunning: Boolean = false
        private set

    @Volatile
    var isDormant: Boolean = false
        private set

    private var lastStepMs: Double? = null
    private var loopJob: Job? = null

    init {
        HeartbeatStratum.entries.forEach { stratum ->
            val initialHz = if (stratum == HeartbeatStratum.KINEMATICS) {
                kinematicsHz.coerceIn(1.0, 240.0)
            } else {
                stratum.defaultHz
            }
            buckets[stratum] = StratumBucket(
                baseHz = initialHz,
                dormantHz = stratum.dormantHz,
                maxCatchupSteps = stratum.maxCatchupSteps
            )
        }
    }

    fun getEffectiveHz(stratum: HeartbeatStratum): Double = synchronized(lock) {
        val bucket = buckets[stratum]
            ?: throw HeartbeatClockException("INVALID_STRATUM", "Unknown stratum: $stratum")
        if (isDormant) min(bucket.baseHz, bucket.dormantHz) else bucket.baseHz
    }

    fun setKinematicsHz(hz: Double) = synchronized(lock) {
        val clamped = hz.coerceIn(6.0, 240.0)
        buckets[HeartbeatStratum.KINEMATICS]?.baseHz = clamped
    }

    fun setDormant(dormant: Boolean) = synchronized(lock) {
        isDormant = dormant
    }

    fun subscribe(
        stratum: HeartbeatStratum,
        id: String,
        priority: Int = 50,
        callback: (dtSec: Double, nowMs: Double, tickCount: Long) -> Unit
    ): () -> Unit {
        if (id.isBlank()) {
            throw HeartbeatClockException("INVALID_SUBSCRIBER_ID", "Subscriber id must not be blank")
        }
        synchronized(lock) {
            val bucket = buckets[stratum]
                ?: throw HeartbeatClockException("INVALID_STRATUM", "Unknown stratum: $stratum")
            bucket.subscribers.removeAll { it.id == id }
            bucket.subscribers.add(Subscriber(id = id, priority = priority, callback = callback))
            bucket.subscribers.sortByDescending { it.priority }
        }
        return { unsubscribe(stratum, id) }
    }

    fun unsubscribe(stratum: HeartbeatStratum, id: String): Boolean = synchronized(lock) {
        val bucket = buckets[stratum] ?: return@synchronized false
        bucket.subscribers.removeAll { it.id == id }
    }

    /**
     * Advances all 4 strata deterministically up to [explicitNowMs].
     * Applies [maxFrameDeltaMs] spiral-of-death clamping on OS sleep/resume spikes.
     */
    fun step(explicitNowMs: Double? = null) {
        val nowMs = explicitNowMs ?: nowMsProvider()
        val prevMs = synchronized(lock) {
            val prev = lastStepMs
            lastStepMs = nowMs
            prev
        }
        if (prevMs == null) return

        val rawDeltaMs = max(0.0, nowMs - prevMs)
        val clampedDeltaMs = min(rawDeltaMs, maxFrameDeltaMs)

        for (stratum in HeartbeatStratum.entries) {
            val snapshotSubscribers: List<Subscriber>
            val periodMs: Double
            val dtSec: Double
            var stepsToRun = 0

            synchronized(lock) {
                val bucket = buckets[stratum] ?: continue
                val effHz = if (isDormant) min(bucket.baseHz, bucket.dormantHz) else bucket.baseHz
                if (effHz <= 0.0) continue
                periodMs = 1000.0 / effHz
                dtSec = 1.0 / effHz
                bucket.accumulatorMs += clampedDeltaMs

                while (bucket.accumulatorMs + 1e-6 >= periodMs && stepsToRun < bucket.maxCatchupSteps) {
                    bucket.accumulatorMs = max(0.0, bucket.accumulatorMs - periodMs)
                    stepsToRun++
                }
                if (bucket.accumulatorMs > periodMs * bucket.maxCatchupSteps) {
                    bucket.accumulatorMs = 0.0
                }
                snapshotSubscribers = if (stepsToRun > 0) bucket.subscribers.toList() else emptyList()
            }

            repeat(stepsToRun) {
                val t0 = nowMsProvider()
                val currentTick = synchronized(lock) {
                    val b = buckets[stratum]!!
                    b.tickCount += 1L
                    b.tickCount
                }
                for (sub in snapshotSubscribers) {
                    try {
                        sub.callback(dtSec, nowMs, currentTick)
                    } catch (t: Throwable) {
                        synchronized(lock) {
                            buckets[stratum]?.lastError = "${sub.id}: ${t.message ?: t::class.simpleName}"
                        }
                    }
                }
                val elapsed = max(0.0, nowMsProvider() - t0)
                synchronized(lock) {
                    buckets[stratum]?.recordCost(elapsed)
                }
            }
        }
    }

    fun start(scope: CoroutineScope) {
        synchronized(lock) {
            if (isRunning) return
            isRunning = true
            lastStepMs = nowMsProvider()
        }
        loopJob?.cancel()
        loopJob = scope.launch(Dispatchers.Default) {
            while (isActive && isRunning) {
                step()
                val effHz = getEffectiveHz(HeartbeatStratum.KINEMATICS).coerceAtLeast(1.0)
                val sleepMs = max(4L, (1000.0 / effHz * 0.5).roundToLong())
                delay(sleepMs)
            }
        }
    }

    fun stop() {
        synchronized(lock) {
            isRunning = false
            lastStepMs = null
        }
        loopJob?.cancel()
        loopJob = null
    }

    fun destroy() {
        stop()
        synchronized(lock) {
            buckets.values.forEach { it.subscribers.clear() }
        }
    }

    fun getTelemetry(): HeartbeatTelemetry = synchronized(lock) {
        val map = LinkedHashMap<HeartbeatStratum, StratumTelemetry>()
        for ((stratum, bucket) in buckets) {
            val effHz = if (isDormant) min(bucket.baseHz, bucket.dormantHz) else bucket.baseHz
            map[stratum] = StratumTelemetry(
                stratum = stratum,
                baseHz = bucket.baseHz,
                effectiveHz = effHz,
                tickCount = bucket.tickCount,
                p50CostMs = bucket.percentile(0.50),
                p95CostMs = bucket.percentile(0.95),
                subscriberCount = bucket.subscribers.size,
                lastError = bucket.lastError
            )
        }
        HeartbeatTelemetry(
            isRunning = isRunning,
            isDormant = isDormant,
            kinematicsHz = getEffectiveHz(HeartbeatStratum.KINEMATICS),
            strata = map
        )
    }
}
