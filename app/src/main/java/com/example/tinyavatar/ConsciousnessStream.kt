package com.example.tinyavatar

import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min
import kotlin.random.Random

/**
 * Internal & External Stream of Consciousness + Shared WorldBlackboard (GhostShell 1.0).
 *
 * Provides:
 *  - [CircularRingBuffer]: Zero-GC pre-allocated bounded ring buffer
 *  - [WorldBlackboard]: Shared habitat state (spatial, sensory, world) & 256-event bus
 *  - [ShellConsciousness]: Per-companion continuous drives, valence/arousal affect,
 *    memory ring buffer, LLM prompt sampler, and Boltzmann Softmax utility behavior sampler
 */
class ConsciousnessException(
    val code: String,
    override val message: String
) : RuntimeException(message)

class CircularRingBuffer<T>(capacity: Int = 64) {
    val capacity: Int = max(2, capacity)
    private val buffer = arrayOfNulls<Any?>(this.capacity)
    private var head = 0
    var size: Int = 0
        private set

    private val lock = Any()

    fun push(item: T): T = synchronized(lock) {
        buffer[head] = item
        head = (head + 1) % capacity
        if (size < capacity) size++
        item
    }

    @Suppress("UNCHECKED_CAST")
    fun toList(): List<T> = synchronized(lock) {
        if (size == 0) return emptyList()
        val out = ArrayList<T>(size)
        val start = (head - size + capacity) % capacity
        for (i in 0 until size) {
            out.add(buffer[(start + i) % capacity] as T)
        }
        out
    }

    fun sampleRecent(limit: Int = 8, predicate: ((T) -> Boolean)? = null): List<T> {
        val all = toList()
        val filtered = if (predicate != null) all.filter(predicate) else all
        return if (filtered.size <= limit) filtered else filtered.takeLast(limit)
    }

    fun clear() = synchronized(lock) {
        buffer.fill(null)
        head = 0
        size = 0
    }
}

enum class PerceptOrigin {
    INTERNAL,
    EXTERNAL,
    WORLD_AI
}

data class SpatialSnapshot(
    var cursorX: Int = 540,
    var cursorY: Int = 1200,
    var cursorIdleMs: Long = 0L,
    var screenWidth: Int = 1080,
    var screenHeight: Int = 2400,
    var floorY: Int = 2160,
    var activeWindowTitle: String = ""
)

data class SensorySnapshot(
    var activityType: String = "idle",
    var saliencyRatio: Double = 0.0,
    var flowStateScore: Double = 0.25,
    var privacyShieldPaused: Boolean = false,
    var activeModalities: List<String> = listOf("attachment", "screenshot")
)

data class WorldHabitatSnapshot(
    var phase: WorldPhase = WorldPhase.AMBIENT_WANDER,
    var excitement: Double = 0.30,
    var activeItemCount: Int = 0,
    var swarmSize: Int = 1,
    var lastSpeechAtMs: Long = 0L,
    var lastSpeechShellId: String? = null
)

data class WorldEvent(
    val seq: Long,
    val timestampMs: Long,
    val type: String,
    val salience: Double,
    val payload: Map<String, Any?> = emptyMap()
)

class WorldBlackboard(eventCapacity: Int = 256) {
    private val lock = Any()
    private var eventSeq = 0L
    private val listeners = LinkedHashMap<String, (WorldEvent) -> Unit>()

    val spatial = SpatialSnapshot()
    val sensory = SensorySnapshot()
    val world = WorldHabitatSnapshot()
    val eventBus = CircularRingBuffer<WorldEvent>(eventCapacity)

    fun updateSpatial(block: SpatialSnapshot.() -> Unit): SpatialSnapshot = synchronized(lock) {
        spatial.apply(block).copy()
    }

    fun updateSensory(block: SensorySnapshot.() -> Unit): SensorySnapshot = synchronized(lock) {
        sensory.apply(block).copy()
    }

    fun updateWorld(block: WorldHabitatSnapshot.() -> Unit): WorldHabitatSnapshot = synchronized(lock) {
        world.apply(block).copy()
    }

    fun emitEvent(
        type: String,
        payload: Map<String, Any?> = emptyMap(),
        salience: Double = 0.5,
        nowMs: Long = System.currentTimeMillis()
    ): WorldEvent {
        val evt: WorldEvent
        val snapshotListeners: List<(WorldEvent) -> Unit>
        synchronized(lock) {
            eventSeq += 1L
            evt = WorldEvent(
                seq = eventSeq,
                timestampMs = nowMs,
                type = type,
                salience = salience.coerceIn(0.0, 1.0),
                payload = payload
            )
            eventBus.push(evt)
            snapshotListeners = listeners.values.toList()
        }
        snapshotListeners.forEach { cb ->
            try {
                cb(evt)
            } catch (_: Throwable) {}
        }
        return evt
    }

    fun recordModalityPercept(modalityId: String, percept: SensoryPercept) {
        updateSensory {
            saliencyRatio = percept.saliencyRatio
        }
        emitEvent(
            type = "MODALITY_PERCEPT",
            payload = mapOf(
                "modalityId" to modalityId,
                "kind" to percept.kind,
                "summary" to percept.summary,
                "saliencyRatio" to percept.saliencyRatio
            ),
            salience = percept.salience
        )
    }

    fun recordUserActivity(
        activityType: String,
        cursorX: Int? = null,
        cursorY: Int? = null
    ) {
        updateSpatial {
            if (cursorX != null) this.cursorX = cursorX
            if (cursorY != null) this.cursorY = cursorY
            this.cursorIdleMs = 0L
        }
        updateSensory {
            this.activityType = activityType
        }
    }

    fun onEvent(listenerId: String, callback: (WorldEvent) -> Unit) = synchronized(lock) {
        listeners[listenerId] = callback
    }

    fun offEvent(listenerId: String) = synchronized(lock) {
        listeners.remove(listenerId)
    }
}

data class ConsciousnessDrives(
    var energy: Double = 0.82,
    var curiosity: Double = 0.55,
    var socialDrive: Double = 0.45,
    var focusRespect: Double = 0.35,
    var playfulness: Double = 0.58,
    var appetite: Double = 0.30
)

data class ConsciousnessAffect(
    var valence: Double = 0.30,
    var arousal: Double = 0.42
)

data class ConsciousnessLocation(
    var x: Float = 540f,
    var y: Float = 1800f,
    var vx: Float = 0f,
    var vy: Float = 0f,
    var borderCondition: String = "Floor",
    var state: String = "idle",
    var isFacingRight: Boolean = true,
    var isPinned: Boolean = false,
    var isSnoozed: Boolean = false
)

data class SwarmDirective(
    var role: SwarmRole = SwarmRole.SOLO,
    var targetItemId: String? = null,
    var partnerShellId: String? = null,
    var slotX: Int? = null,
    var expiresAtMs: Long = 0L
)

data class ConsciousnessEntry(
    val seq: Long,
    val timestampMs: Long,
    val shellId: String,
    val origin: PerceptOrigin,
    val modality: String,
    val type: String,
    val salience: Double,
    val summary: String,
    val metadata: Map<String, Any?> = emptyMap()
)

data class ConsciousnessPacket(
    val type: String,
    val origin: PerceptOrigin = PerceptOrigin.INTERNAL,
    val modality: String = "internal",
    val summary: String = type,
    val salience: Double = 0.5,
    val valenceDelta: Double = 0.0,
    val arousalDelta: Double = 0.0,
    val drivesDelta: Map<String, Double> = emptyMap(),
    val swarmDirective: SwarmDirective? = null,
    val metadata: Map<String, Any?> = emptyMap()
)

data class MoodDescriptor(
    val id: String,
    val label: String,
    val icon: String,
    val valence: Double,
    val arousal: Double
)

data class BehaviorCandidate(
    val action: String,
    val weight: Double = 1.0
)

data class SampledBehaviorResult(
    val selectedAction: String,
    val probabilities: Map<String, Double>,
    val mood: MoodDescriptor
)

data class ConsciousnessPromptContext(
    val shellId: String,
    val moodDescriptor: String,
    val drives: ConsciousnessDrives,
    val affect: ConsciousnessAffect,
    val location: ConsciousnessLocation,
    val worldPhase: WorldPhase,
    val recentConsciousness: List<ConsciousnessEntry>
) {
    fun formatPromptBlock(): String {
        val recentSummary = if (recentConsciousness.isEmpty()) {
            "none"
        } else {
            recentConsciousness.joinToString(" | ") { "${it.type}: ${it.summary}" }
        }
        return buildString {
            append("Mood: $moodDescriptor (valence=${"%.2f".format(affect.valence)}, arousal=${"%.2f".format(affect.arousal)})")
            append(" | Habitat Phase: $worldPhase")
            append(" | Drives: energy=${"%.2f".format(drives.energy)}, curiosity=${"%.2f".format(drives.curiosity)}, playfulness=${"%.2f".format(drives.playfulness)}, appetite=${"%.2f".format(drives.appetite)}")
            append(" | Pose: ${location.state} on ${location.borderCondition} (pinned=${location.isPinned}, snoozed=${location.isSnoozed})")
            append(" | Recent Stream: $recentSummary")
        }
    }
}

class ShellConsciousness(
    val shellId: String,
    val archetypeId: String = "BALANCED",
    var worldBlackboard: WorldBlackboard? = null,
    ringCapacity: Int = 64
) {
    private val lock = Any()
    private var seq = 0L

    val drives = ConsciousnessDrives()
    val affect = ConsciousnessAffect()
    val location = ConsciousnessLocation()
    val swarmDirective = SwarmDirective()
    val ring = CircularRingBuffer<ConsciousnessEntry>(ringCapacity)

    init {
        when (archetypeId.uppercase()) {
            "HYPERACTIVE" -> {
                drives.energy = 0.92
                drives.playfulness = 0.80
                affect.arousal = 0.62
            }
            "SERENE" -> {
                drives.focusRespect = 0.65
                drives.playfulness = 0.35
                affect.arousal = 0.25
            }
            "INQUISITIVE" -> {
                drives.curiosity = 0.82
                drives.socialDrive = 0.60
            }
        }
    }

    fun feed(packet: ConsciousnessPacket?): ConsciousnessEntry {
        if (packet == null || packet.type.isBlank()) {
            throw ConsciousnessException("INVALID_PACKET", "Consciousness packet requires a non-blank type")
        }
        return synchronized(lock) {
            affect.valence = (affect.valence + packet.valenceDelta).coerceIn(-1.0, 1.0)
            affect.arousal = (affect.arousal + packet.arousalDelta).coerceIn(0.0, 1.0)

            packet.drivesDelta.forEach { (k, delta) ->
                when (k) {
                    "energy" -> drives.energy = (drives.energy + delta).coerceIn(0.0, 1.0)
                    "curiosity" -> drives.curiosity = (drives.curiosity + delta).coerceIn(0.0, 1.0)
                    "socialDrive" -> drives.socialDrive = (drives.socialDrive + delta).coerceIn(0.0, 1.0)
                    "focusRespect" -> drives.focusRespect = (drives.focusRespect + delta).coerceIn(0.0, 1.0)
                    "playfulness" -> drives.playfulness = (drives.playfulness + delta).coerceIn(0.0, 1.0)
                    "appetite" -> drives.appetite = (drives.appetite + delta).coerceIn(0.0, 1.0)
                }
            }

            packet.swarmDirective?.let { dir ->
                swarmDirective.role = dir.role
                swarmDirective.targetItemId = dir.targetItemId
                swarmDirective.partnerShellId = dir.partnerShellId
                if (dir.slotX != null) swarmDirective.slotX = dir.slotX
                swarmDirective.expiresAtMs = dir.expiresAtMs
            }

            seq += 1L
            val entry = ConsciousnessEntry(
                seq = seq,
                timestampMs = System.currentTimeMillis(),
                shellId = shellId,
                origin = packet.origin,
                modality = packet.modality,
                type = packet.type,
                salience = packet.salience.coerceIn(0.0, 1.0),
                summary = packet.summary.take(280),
                metadata = packet.metadata
            )
            ring.push(entry)
            entry
        }
    }

    fun updateLocation(block: ConsciousnessLocation.() -> Unit): ConsciousnessLocation = synchronized(lock) {
        location.apply(block).copy()
    }

    fun integrateHomeostasis(
        dtSec: Double = 1.0,
        isDormant: Boolean = false,
        isZenMode: Boolean = false,
        swarmSizeOverride: Int? = null
    ): ConsciousnessDrives = synchronized(lock) {
        val dt = dtSec.coerceIn(0.05, 5.0)
        val trait = classifyActionTrait(location.state)
        val restingOrDormant = location.isSnoozed || isDormant

        drives.energy = (drives.energy - trait.energyCost * 0.12 * dt).coerceIn(0.05, 1.0)
        if (restingOrDormant) {
            drives.energy = (drives.energy + 0.06 * dt).coerceIn(0.05, 1.0)
        }

        drives.appetite = (drives.appetite + 0.004 * dt).coerceIn(0.0, 1.0)
        val isCalmPose = trait.calm >= 0.8 || restingOrDormant
        drives.playfulness = (drives.playfulness + (if (isCalmPose) 0.008 else -0.006) * dt).coerceIn(0.05, 1.0)

        val wb = worldBlackboard
        if (wb != null) {
            val targetFlow = if (isZenMode) 1.0 else wb.sensory.flowStateScore.coerceIn(0.0, 1.0)
            drives.focusRespect = (drives.focusRespect + (targetFlow - drives.focusRespect) * min(1.0, 0.35 * dt)).coerceIn(0.0, 1.0)

            val sal = wb.sensory.saliencyRatio.coerceIn(0.0, 1.0)
            val targetCuriosity = (0.3 + sal * 0.7).coerceIn(0.1, 1.0)
            drives.curiosity = (drives.curiosity + (targetCuriosity - drives.curiosity) * min(1.0, 0.25 * dt)).coerceIn(0.05, 1.0)

            val peers = (swarmSizeOverride ?: wb.world.swarmSize) > 1
            val targetSocial = if (peers) 0.65 else 0.25
            drives.socialDrive = (drives.socialDrive + (targetSocial - drives.socialDrive) * min(1.0, 0.15 * dt)).coerceIn(0.05, 1.0)
        }

        val baselineValence = 0.25
        val baselineArousal = if (restingOrDormant) 0.10 else (0.35 + (1.0 - drives.focusRespect) * 0.20)
        affect.valence = (affect.valence + (baselineValence - affect.valence) * 0.06 * dt).coerceIn(-1.0, 1.0)
        affect.arousal = (affect.arousal + (baselineArousal - affect.arousal) * 0.08 * dt).coerceIn(0.0, 1.0)

        if (swarmDirective.expiresAtMs > 0L && System.currentTimeMillis() > swarmDirective.expiresAtMs) {
            swarmDirective.role = SwarmRole.SOLO
            swarmDirective.targetItemId = null
            swarmDirective.partnerShellId = null
            swarmDirective.expiresAtMs = 0L
        }

        drives.copy()
    }

    fun getMoodDescriptor(): MoodDescriptor = synchronized(lock) {
        when {
            location.isSnoozed || drives.energy < 0.18 ->
                MoodDescriptor("sleepy", "Drowsy", "snooze", affect.valence, affect.arousal)
            location.isPinned ->
                MoodDescriptor("anchored", "Anchored", "pin", affect.valence, affect.arousal)
            drives.focusRespect >= 0.72 ->
                MoodDescriptor("focused", "Locked-In", "sparkle", affect.valence, affect.arousal)
            affect.valence >= 0.55 && affect.arousal >= 0.62 ->
                MoodDescriptor("hyped", "Hyped", "fps", affect.valence, affect.arousal)
            drives.curiosity >= 0.68 ->
                MoodDescriptor("curious", "Inquisitive", "vision", affect.valence, affect.arousal)
            affect.valence < -0.15 ->
                MoodDescriptor("restless", "Restless", "cycle", affect.valence, affect.arousal)
            affect.arousal <= 0.35 ->
                MoodDescriptor("serene", "Serene", "moon", affect.valence, affect.arousal)
            else ->
                MoodDescriptor("spirited", "Spirited", "telemetry", affect.valence, affect.arousal)
        }
    }

    /**
     * Boltzmann Softmax utility behavior sampler conditioned on internal drives, affect, and WorldPhase.
     */
    fun sampleBehavior(
        candidates: List<BehaviorCandidate>,
        temperature: Double = 0.45,
        rng: () -> Double = { Random.nextDouble() }
    ): SampledBehaviorResult = synchronized(lock) {
        if (candidates.isEmpty()) {
            return SampledBehaviorResult("idle", mapOf("idle" to 1.0), getMoodDescriptor())
        }
        val phase = worldBlackboard?.world?.phase ?: WorldPhase.AMBIENT_WANDER
        val temp = temperature.coerceIn(0.08, 2.5)

        val utilities = candidates.map { cand ->
            val trait = classifyActionTrait(cand.action)
            var u = max(0.05, cand.weight) * 0.35
            u += trait.calm * drives.focusRespect * 1.35
            u += trait.playful * drives.playfulness * drives.energy * 1.15
            u += trait.exploratory * drives.curiosity * 0.85
            u -= trait.energyCost * (1.0 - drives.energy) * 1.10

            when (phase) {
                WorldPhase.CALM_FOCUS, WorldPhase.RESTFUL_SLUMBER -> {
                    u += trait.calm * 1.15
                    u -= trait.playful * 0.95
                }
                WorldPhase.PLAYFUL_BURST -> {
                    u += trait.playful * 0.90
                }
                WorldPhase.AMBIENT_WANDER -> {
                    u += trait.exploratory * 0.35
                }
            }
            if (swarmDirective.role == SwarmRole.SPECTATOR) {
                u += trait.calm * 0.65
            }
            u
        }

        val maxU = utilities.maxOrNull() ?: 0.0
        val exps = utilities.map { exp((it - maxU) / temp) }
        val sumExp = exps.sum().coerceAtLeast(1e-9)
        val probs = LinkedHashMap<String, Double>()
        candidates.forEachIndexed { idx, c ->
            probs[c.action] = (probs[c.action] ?: 0.0) + (exps[idx] / sumExp)
        }

        var r = rng().coerceIn(0.0, 0.999999)
        var chosen = candidates.last().action
        for ((act, p) in probs) {
            r -= p
            if (r <= 0.0) {
                chosen = act
                break
            }
        }

        SampledBehaviorResult(
            selectedAction = chosen,
            probabilities = probs,
            mood = getMoodDescriptor()
        )
    }

    fun samplePromptContext(maxEvents: Int = 6): ConsciousnessPromptContext = synchronized(lock) {
        val mood = getMoodDescriptor()
        ConsciousnessPromptContext(
            shellId = shellId,
            moodDescriptor = mood.label,
            drives = drives.copy(),
            affect = affect.copy(),
            location = location.copy(),
            worldPhase = worldBlackboard?.world?.phase ?: WorldPhase.AMBIENT_WANDER,
            recentConsciousness = ring.sampleRecent(maxEvents)
        )
    }

    fun getSnapshot(): ConsciousnessPromptContext = samplePromptContext(maxEvents = 8)

    private data class ActionTrait(
        val calm: Double,
        val playful: Double,
        val exploratory: Double,
        val energyCost: Double
    )

    private fun classifyActionTrait(actionName: String): ActionTrait {
        val lower = actionName.lowercase()
        return when {
            lower.contains("sit") || lower.contains("sleep") || lower.contains("snooze") || lower.contains("idle") || lower.contains("sprawl") ->
                ActionTrait(calm = 1.0, playful = 0.05, exploratory = 0.05, energyCost = -0.15)
            lower.contains("jump") || lower.contains("dash") || lower.contains("cheer") || lower.contains("run") || lower.contains("bounce") ->
                ActionTrait(calm = 0.0, playful = 1.0, exploratory = 0.55, energyCost = 0.85)
            lower.contains("climb") || lower.contains("crawl") || lower.contains("ceiling") || lower.contains("wall") ->
                ActionTrait(calm = 0.15, playful = 0.65, exploratory = 1.0, energyCost = 0.60)
            else ->
                ActionTrait(calm = 0.45, playful = 0.35, exploratory = 0.65, energyCost = 0.25)
        }
    }
}
