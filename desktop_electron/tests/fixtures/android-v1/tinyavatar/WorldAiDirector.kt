package com.example.tinyavatar

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.random.Random

/**
 * WorldAiDirector — Game-Grade Habitat Monitor, Clean Resource Spawner & Swarm Coordinator (GhostShell 1.0).
 *
 * Responsibilities:
 *  1. Global Event & Habitat Phase Monitor ([WorldPhase.CALM_FOCUS], [WorldPhase.AMBIENT_WANDER],
 *     [WorldPhase.PLAYFUL_BURST], [WorldPhase.RESTFUL_SLUMBER])
 *  2. Clean Resource Spawning Governance ([maxConcurrentItems] = 3 clutter cap, safe drop corridors
 *     away from pointer/HUD, quiet focus/slumber gating, and persona-weighted coin/meat/food selection)
 *  3. Emergent Swarm Choreography ([SwarmRole.CHASER] / [SwarmRole.CONTESTANT] / [SwarmRole.SPECTATOR]
 *     foraging roles, anti-crowding horizontal slots, and global speech cooldown mutex)
 */
enum class WorldPhase {
    CALM_FOCUS,
    AMBIENT_WANDER,
    PLAYFUL_BURST,
    RESTFUL_SLUMBER
}

enum class SwarmRole {
    SOLO,
    CHASER,
    CONTESTANT,
    SPECTATOR,
    DUO_SYNC
}

data class WorldItemDescriptor(
    val id: String,
    val type: String,
    val x: Int,
    val y: Int,
    val state: String = "falling"
)

data class WorldCompanionState(
    val id: String,
    val x: Int,
    val y: Int,
    val isPinned: Boolean = false,
    val isSnoozed: Boolean = false,
    val isDragging: Boolean = false,
    val isAttentiveHold: Boolean = false,
    val consciousness: ShellConsciousness? = null
)

data class AvoidRect(
    val left: Int,
    val right: Int
)

data class ResourceSpawnDecision(
    val shouldSpawn: Boolean,
    val itemType: String? = null,
    val x: Int = 0,
    val y: Int = -36,
    val reason: String
)

data class ForagingRoleAssignment(
    val shellId: String,
    val itemId: String?,
    val role: SwarmRole
)

data class SpeechPermitResult(
    val permitted: Boolean,
    val reason: String
)

data class WorldDirectorTelemetry(
    val enabled: Boolean,
    val phase: WorldPhase,
    val flowStateScore: Double,
    val excitement: Double,
    val maxConcurrentItems: Int,
    val totalGovernedSpawns: Int,
    val lastSpeechShellId: String?
)

class WorldAiDirector(
    val worldBlackboard: WorldBlackboard? = null,
    val governor: ResourcePriorityGovernor? = null,
    val heartbeatClock: HeartbeatClock? = null,
    var enabled: Boolean = true,
    val maxConcurrentItems: Int = 3,
    val baseSpawnIntervalMs: Long = 25_000L,
    val dormancyIdleMs: Long = 180_000L,
    val minGlobalSpeechGapMs: Long = 12_000L
) {
    private val lock = Any()

    var phase: WorldPhase = WorldPhase.AMBIENT_WANDER
        private set
    var excitement: Double = 0.30
        private set
    var flowStateScore: Double = 0.25
        private set
    var lastItemSpawnAtMs: Long = 0L
        private set
    var lastSpeechAtMs: Long = 0L
        private set
    var lastSpeechShellId: String? = null
        private set
    var totalGovernedSpawns: Int = 0
        private set
    private val ignoredShellSpeechCounts = LinkedHashMap<String, Int>()
    private val nextShellSpeechAllowedAtMs = LinkedHashMap<String, Long>()

    init {
        worldBlackboard?.onEvent("world_ai_director") { evt ->
            onGlobalEvent(evt)
        }
    }

    private fun onGlobalEvent(evt: WorldEvent) = synchronized(lock) {
        when (evt.type) {
            "ITEM_CLAIMED" -> excitement = (excitement + 0.22).coerceIn(0.0, 1.0)
            "SWARM_DUEL", "DUO_VIGNETTE" -> excitement = (excitement + 0.28).coerceIn(0.0, 1.0)
            "USER_CHAT" -> {
                excitement = (excitement + 0.18).coerceIn(0.0, 1.0)
                flowStateScore = (flowStateScore * 0.75).coerceIn(0.0, 1.0)
            }
            "MODALITY_PERCEPT" -> {
                val sal = (evt.payload["saliencyRatio"] as? Number)?.toDouble() ?: 0.2
                if (sal > 0.4) {
                    excitement = (excitement + 0.08).coerceIn(0.0, 1.0)
                }
            }
        }
    }

    fun tick(
        nowMs: Long = System.currentTimeMillis(),
        companions: List<WorldCompanionState> = emptyList(),
        activeItems: List<WorldItemDescriptor> = emptyList(),
        avoidRects: List<AvoidRect> = emptyList(),
        autoSpawnEnabled: Boolean = true,
        rng: () -> Double = { Random.nextDouble() },
        onSpawnItem: ((type: String, x: Int, y: Int) -> Unit)? = null
    ): WorldDirectorTelemetry {
        if (!enabled) return getTelemetry()
        if (governor != null && !governor.isChannelActive("world_ai")) {
            return getTelemetry()
        }

        val wb = worldBlackboard
        synchronized(lock) {
            val activity = wb?.sensory?.activityType ?: "idle"
            val cursorIdleMs = wb?.spatial?.cursorIdleMs ?: 0L

            val targetFlow = when {
                activity == "coding" || activity == "reading" -> if (cursorIdleMs < 45_000L) 0.82 else 0.55
                activity == "gaming" -> 0.88
                activity == "idle" && cursorIdleMs >= dormancyIdleMs -> 0.05
                else -> 0.25
            }

            flowStateScore = (flowStateScore + (targetFlow - flowStateScore) * 0.35).coerceIn(0.0, 1.0)
            excitement = (excitement * 0.92).coerceIn(0.0, 1.0)

            phase = when {
                cursorIdleMs >= dormancyIdleMs -> WorldPhase.RESTFUL_SLUMBER
                flowStateScore >= 0.70 -> WorldPhase.CALM_FOCUS
                excitement >= 0.58 || activeItems.isNotEmpty() -> WorldPhase.PLAYFUL_BURST
                else -> WorldPhase.AMBIENT_WANDER
            }
        }

        heartbeatClock?.setDormant(phase == WorldPhase.RESTFUL_SLUMBER)

        wb?.updateSensory { flowStateScore = this@WorldAiDirector.flowStateScore }
        wb?.updateWorld {
            phase = this@WorldAiDirector.phase
            excitement = this@WorldAiDirector.excitement
            activeItemCount = activeItems.size
            swarmSize = companions.size
            lastSpeechAtMs = this@WorldAiDirector.lastSpeechAtMs
            lastSpeechShellId = this@WorldAiDirector.lastSpeechShellId
        }

        val choreographyActive = governor == null || governor.isChannelActive("swarm_choreography")
        if (choreographyActive && companions.isNotEmpty()) {
            arbitrateItemForaging(companions, activeItems, nowMs)
            computeAntiCrowdingSlots(companions, wb?.spatial?.screenWidth ?: 1080)
        }

        if (autoSpawnEnabled && onSpawnItem != null) {
            val decision = evaluateResourceSpawn(
                nowMs = nowMs,
                companions = companions,
                activeItems = activeItems,
                avoidRects = avoidRects,
                rng = rng
            )
            if (decision.shouldSpawn && decision.itemType != null) {
                synchronized(lock) {
                    lastItemSpawnAtMs = nowMs
                    totalGovernedSpawns++
                }
                onSpawnItem(decision.itemType, decision.x, decision.y)
                wb?.emitEvent(
                    type = "ITEM_SPAWNED",
                    payload = mapOf("origin" to "WORLD_AI", "itemType" to decision.itemType, "x" to decision.x),
                    salience = 0.55,
                    nowMs = nowMs
                )
            }
        }

        return getTelemetry()
    }

    fun evaluateResourceSpawn(
        nowMs: Long = System.currentTimeMillis(),
        companions: List<WorldCompanionState> = emptyList(),
        activeItems: List<WorldItemDescriptor> = emptyList(),
        avoidRects: List<AvoidRect> = emptyList(),
        rng: () -> Double = { Random.nextDouble() }
    ): ResourceSpawnDecision = synchronized(lock) {
        if (companions.isEmpty()) {
            return ResourceSpawnDecision(shouldSpawn = false, reason = "NO_COMPANIONS")
        }
        if (activeItems.size >= maxConcurrentItems) {
            return ResourceSpawnDecision(shouldSpawn = false, reason = "CLUTTER_CAP_REACHED")
        }
        if (phase == WorldPhase.RESTFUL_SLUMBER || phase == WorldPhase.CALM_FOCUS) {
            return ResourceSpawnDecision(shouldSpawn = false, reason = "QUIET_PHASE_$phase")
        }
        if (worldBlackboard?.sensory?.privacyShieldPaused == true) {
            return ResourceSpawnDecision(shouldSpawn = false, reason = "PRIVACY_SHIELD_PAUSED")
        }
        if (lastItemSpawnAtMs > 0L && (nowMs - lastItemSpawnAtMs) < baseSpawnIntervalMs) {
            return ResourceSpawnDecision(shouldSpawn = false, reason = "INTERVAL_COOLDOWN")
        }

        var coinW = 1.0
        var meatW = 1.0
        var foodW = 1.0
        for (c in companions) {
            val id = c.id.lowercase()
            when {
                id.contains("luffy") || id.contains("gear5") || id.contains("zoro") -> meatW += 1.25
                id.contains("nami") || id.contains("draco") -> coinW += 1.35
                id.contains("chopper") || id.contains("sanji") || id.contains("cc") || id.contains("nezuko") -> foodW += 1.25
            }
        }

        val total = coinW + meatW + foodW
        var pick = rng().coerceIn(0.0, 0.999999) * total
        val chosenType = when {
            run { pick -= coinW; pick <= 0.0 } -> "coin"
            run { pick -= meatW; pick <= 0.0 } -> "meat"
            else -> "food"
        }

        val screenW = worldBlackboard?.spatial?.screenWidth ?: 1080
        val cursorX = worldBlackboard?.spatial?.cursorX ?: -1000
        val safeX = pickSafeDropX(screenW, cursorX, avoidRects, rng)

        ResourceSpawnDecision(
            shouldSpawn = true,
            itemType = chosenType,
            x = safeX,
            y = -36,
            reason = "DIRECTOR_APPROVED"
        )
    }

    private fun pickSafeDropX(
        screenW: Int,
        cursorX: Int,
        avoidRects: List<AvoidRect>,
        rng: () -> Double
    ): Int {
        val minX = 90
        val maxX = max(minX + 120, screenW - 110)
        repeat(8) {
            val candidate = (minX + rng() * (maxX - minX)).roundToInt()
            if (abs(candidate - cursorX) < 130) return@repeat
            val overlapsHud = avoidRects.any { rect -> candidate >= rect.left - 40 && candidate <= rect.right + 40 }
            if (!overlapsHud) return candidate
        }
        return ((minX + maxX) * 0.5).roundToInt()
    }

    fun arbitrateItemForaging(
        companions: List<WorldCompanionState>,
        activeItems: List<WorldItemDescriptor>,
        nowMs: Long = System.currentTimeMillis()
    ): Map<String, SwarmRole> {
        if (companions.isEmpty() || activeItems.isEmpty()) return emptyMap()
        val available = companions.filter { !it.isPinned && !it.isSnoozed && !it.isDragging && !it.isAttentiveHold }
        if (available.isEmpty()) return emptyMap()

        val assigned = LinkedHashMap<String, SwarmRole>()
        for (item in activeItems) {
            if (item.state == "claimed" || item.state == "expired") continue
            val ranked = available
                .filter { it.id !in assigned }
                .map { c ->
                    val dist = abs(c.x - item.x)
                    val appetite = c.consciousness?.drives?.appetite ?: 0.40
                    val score = dist - appetite * 140.0
                    Triple(c, dist, score)
                }
                .sortedBy { it.third }

            if (ranked.isNotEmpty()) {
                val primary = ranked[0].first
                assigned[primary.id] = SwarmRole.CHASER
                primary.consciousness?.feed(
                    ConsciousnessPacket(
                        type = "FORAGING_ROLE",
                        origin = PerceptOrigin.WORLD_AI,
                        salience = 0.65,
                        summary = "Assigned CHASER for ${item.type}",
                        swarmDirective = SwarmDirective(
                            role = SwarmRole.CHASER,
                            targetItemId = item.id,
                            expiresAtMs = nowMs + 8000L
                        )
                    )
                )
            }
            if (ranked.size >= 2 && ranked[1].second < 480) {
                val rival = ranked[1].first
                assigned[rival.id] = SwarmRole.CONTESTANT
                rival.consciousness?.feed(
                    ConsciousnessPacket(
                        type = "FORAGING_ROLE",
                        origin = PerceptOrigin.WORLD_AI,
                        salience = 0.60,
                        summary = "Assigned CONTESTANT for ${item.type}",
                        swarmDirective = SwarmDirective(
                            role = SwarmRole.CONTESTANT,
                            targetItemId = item.id,
                            expiresAtMs = nowMs + 8000L
                        )
                    )
                )
            }
        }

        for (c in available) {
            if (c.id in assigned) continue
            assigned[c.id] = SwarmRole.SPECTATOR
            c.consciousness?.feed(
                ConsciousnessPacket(
                    type = "FORAGING_ROLE",
                    origin = PerceptOrigin.WORLD_AI,
                    salience = 0.25,
                    summary = "Observing swarm foraging as SPECTATOR",
                    swarmDirective = SwarmDirective(
                        role = SwarmRole.SPECTATOR,
                        targetItemId = null,
                        expiresAtMs = nowMs + 6000L
                    )
                )
            )
        }

        return assigned
    }

    fun computeAntiCrowdingSlots(
        companions: List<WorldCompanionState>,
        screenWidth: Int = 1080
    ): Map<String, Int> {
        if (companions.isEmpty()) return emptyMap()
        val margin = 90
        val usableW = max(200, screenWidth - margin * 2)
        val ordered = companions.sortedBy { it.x }
        val slots = LinkedHashMap<String, Int>()
        ordered.forEachIndexed { idx, comp ->
            val slotX = (margin + ((idx + 0.5) / ordered.size) * usableW).roundToInt()
            slots[comp.id] = slotX
            comp.consciousness?.swarmDirective?.slotX = slotX
        }
        return slots
    }

    fun acknowledgeShellSpeech(shellId: String) = synchronized(lock) {
        val key = shellId.ifBlank { "primary" }
        ignoredShellSpeechCounts.remove(key)
        nextShellSpeechAllowedAtMs.remove(key)
    }

    fun getIgnoredShellSpeechCount(shellId: String): Int = synchronized(lock) {
        val key = shellId.ifBlank { "primary" }
        ignoredShellSpeechCounts[key] ?: 0
    }

    fun tryAcquireSpeechPermit(
        shellId: String,
        nowMs: Long = System.currentTimeMillis(),
        userInitiated: Boolean = false
    ): SpeechPermitResult = synchronized(lock) {
        val key = shellId.ifBlank { "primary" }
        if (userInitiated) {
            ignoredShellSpeechCounts.remove(key)
            nextShellSpeechAllowedAtMs.remove(key)
            lastSpeechAtMs = nowMs
            lastSpeechShellId = key
            return SpeechPermitResult(permitted = true, reason = "USER_INITIATED")
        }
        if (phase == WorldPhase.CALM_FOCUS || phase == WorldPhase.RESTFUL_SLUMBER) {
            return SpeechPermitResult(permitted = false, reason = "SUPPRESSED_$phase")
        }
        if (lastSpeechAtMs > 0L && (nowMs - lastSpeechAtMs) < minGlobalSpeechGapMs) {
            return SpeechPermitResult(permitted = false, reason = "GLOBAL_SPEECH_COOLDOWN")
        }
        val nextAllowed = nextShellSpeechAllowedAtMs[key] ?: 0L
        if (nextAllowed > 0L && nowMs < nextAllowed) {
            return SpeechPermitResult(permitted = false, reason = "SHELL_IGNORED_BACKOFF")
        }
        val nextIgnored = (ignoredShellSpeechCounts[key] ?: 0) + 1
        ignoredShellSpeechCounts[key] = nextIgnored
        val shellCooldownMs = com.example.ui.components.overlay.OverlayGeometry.computeIgnoredShellCooldownMs(nextIgnored)
        nextShellSpeechAllowedAtMs[key] = nowMs + shellCooldownMs
        lastSpeechAtMs = nowMs
        lastSpeechShellId = key
        SpeechPermitResult(permitted = true, reason = "PERMIT_GRANTED")
    }

    fun getTelemetry(): WorldDirectorTelemetry = synchronized(lock) {
        WorldDirectorTelemetry(
            enabled = enabled,
            phase = phase,
            flowStateScore = (flowStateScore * 100.0).roundToInt() / 100.0,
            excitement = (excitement * 100.0).roundToInt() / 100.0,
            maxConcurrentItems = maxConcurrentItems,
            totalGovernedSpawns = totalGovernedSpawns,
            lastSpeechShellId = lastSpeechShellId
        )
    }

    fun getSnapshot(): WorldDirectorTelemetry = getTelemetry()
}

/**
 * Shared GhostShell 1.0 Engine Hub on Android so [TinyAvatarAnimationPipeline],
 * [InlineLabsPanel], and [InlineMinimalChatPanel] observe unified live state.
 */
object GhostShellEngineHub {
    val worldBlackboard = WorldBlackboard()
    val resourceGovernor = ResourcePriorityGovernor(GovernorProfileId.CLEAN)
    val permissionGate = SensoryPermissionGate()
    val heartbeatClock = HeartbeatClock(kinematicsHz = 24.0)
    val sensoryRegistry = SensoryModalityRegistry(
        permissionGate = permissionGate,
        governor = resourceGovernor,
        worldBlackboard = worldBlackboard
    )
    val worldAiDirector = WorldAiDirector(
        worldBlackboard = worldBlackboard,
        governor = resourceGovernor,
        heartbeatClock = heartbeatClock
    )

    private val consciousnessLock = Any()
    private val companionStreams = LinkedHashMap<String, ShellConsciousness>()

    fun getOrCreateConsciousness(shellId: String): ShellConsciousness = synchronized(consciousnessLock) {
        val norm = shellId.ifBlank { "luffy_24fps_shimeji" }
        companionStreams.getOrPut(norm) {
            val archetype = when {
                norm.contains("luffy") || norm.contains("kallen") || norm.contains("korra") -> "HYPERACTIVE"
                norm.contains("rei") || norm.contains("robin") || norm.contains("raven") -> "SERENE"
                else -> "INQUISITIVE"
            }
            ShellConsciousness(
                shellId = norm,
                archetypeId = archetype,
                worldBlackboard = worldBlackboard
            )
        }
    }
}
