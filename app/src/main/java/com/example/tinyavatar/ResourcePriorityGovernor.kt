package com.example.tinyavatar

import kotlin.math.max
import kotlin.math.roundToInt

/**
 * ResourcePriorityGovernor — Priority Allocator, Feature Toggles & Hysteresis Load-Shedder (GhostShell 1.0).
 *
 * Ships with 5 curated default configurations:
 *  - [GovernorProfileId.CLEAN] (Default): 24 FPS native sprite cadence, attachment + on-demand screenshot
 *  - [GovernorProfileId.ECO]:             30 FPS battery saver, local heuristics only
 *  - [GovernorProfileId.BALANCED]:        60 FPS balanced responsiveness
 *  - [GovernorProfileId.TURBO]:           90 FPS + rolling 4s RAM video keyframe buffer
 *  - [GovernorProfileId.ULTRA]:           120 FPS + video + delta-gated LiveShare co-presence
 */
enum class QualityLevel {
    FULL,
    REDUCED,
    MINIMAL,
    SHED
}

enum class GovernorProfileId(
    val label: String,
    val emoji: String,
    val targetFps: Int,
    val frameBudgetMs: Float,
    val cpuBudgetPct: Float,
    val maxRequestsPerHour: Int,
    val maxSwarm: Int,
    val defaultEnabledChannels: Set<String>
) {
    CLEAN(
        label = "Clean",
        emoji = "✨",
        targetFps = 24,
        frameBudgetMs = 10.0f,
        cpuBudgetPct = 3.0f,
        maxRequestsPerHour = 15,
        maxSwarm = 3,
        defaultEnabledChannels = setOf("kinematics", "attachment", "world_ai", "screenshot", "swarm_choreography", "living_light", "cloud_cognition")
    ),
    ECO(
        label = "Eco",
        emoji = "🔋",
        targetFps = 30,
        frameBudgetMs = 9.0f,
        cpuBudgetPct = 2.5f,
        maxRequestsPerHour = 0,
        maxSwarm = 1,
        defaultEnabledChannels = setOf("kinematics", "attachment", "world_ai")
    ),
    BALANCED(
        label = "Balanced",
        emoji = "⚖️",
        targetFps = 60,
        frameBudgetMs = 10.0f,
        cpuBudgetPct = 5.5f,
        maxRequestsPerHour = 20,
        maxSwarm = 3,
        defaultEnabledChannels = setOf("kinematics", "attachment", "world_ai", "screenshot", "swarm_choreography", "living_light", "cloud_cognition")
    ),
    TURBO(
        label = "Turbo",
        emoji = "⚡",
        targetFps = 90,
        frameBudgetMs = 8.5f,
        cpuBudgetPct = 8.5f,
        maxRequestsPerHour = 40,
        maxSwarm = 4,
        defaultEnabledChannels = setOf("kinematics", "attachment", "world_ai", "screenshot", "swarm_choreography", "living_light", "cloud_cognition", "video")
    ),
    ULTRA(
        label = "Ultra",
        emoji = "🚀",
        targetFps = 120,
        frameBudgetMs = 6.8f,
        cpuBudgetPct = 12.5f,
        maxRequestsPerHour = 60,
        maxSwarm = 6,
        defaultEnabledChannels = setOf("kinematics", "attachment", "world_ai", "screenshot", "swarm_choreography", "living_light", "cloud_cognition", "video", "liveshare")
    );

    companion object {
        fun fromFps(fps: Int): GovernorProfileId = when {
            fps <= 26 -> CLEAN
            fps <= 40 -> ECO
            fps <= 75 -> BALANCED
            fps <= 105 -> TURBO
            else -> ULTRA
        }
    }
}

class ResourceGovernorException(
    val code: String,
    override val message: String
) : RuntimeException(message)

data class ResourceChannel(
    val id: String,
    val kind: String = "modality",
    val label: String = id,
    var priority: Int = 50,
    var enabled: Boolean = false,
    val canShed: Boolean = true,
    var qualityLevel: QualityLevel = QualityLevel.FULL,
    val estFrameMs: Float = 0.2f,
    val estCpuPct: Float = 0.2f
)

data class GovernorActionEvent(
    val type: String,
    val channelId: String,
    val qualityLevel: QualityLevel,
    val priority: Int
)

data class PressureEvaluationResult(
    val ratio: Float,
    val overloaded: Boolean,
    val actionTaken: GovernorActionEvent?
)

data class GovernorSnapshot(
    val profileId: GovernorProfileId,
    val targetFps: Int,
    val frameBudgetMs: Float,
    val cpuBudgetPct: Float,
    val estFrameMs: Float,
    val estCpuPct: Float,
    val channels: List<ResourceChannel>
)

class ResourcePriorityGovernor(
    initialProfile: GovernorProfileId = GovernorProfileId.CLEAN,
    val highPressureTicksRequired: Int = 3,
    val lowPressureTicksRequired: Int = 5
) {
    companion object {
        private val QUALITY_LADDER = listOf(
            QualityLevel.FULL,
            QualityLevel.REDUCED,
            QualityLevel.MINIMAL,
            QualityLevel.SHED
        )
    }

    private val lock = Any()
    private val channels = LinkedHashMap<String, ResourceChannel>()
    private val listeners = LinkedHashMap<String, (ResourcePriorityGovernor) -> Unit>()
    private var highPressureStreak = 0
    private var lowPressureStreak = 0

    var activeProfile: GovernorProfileId = initialProfile
        private set

    val targetFps: Int
        get() = activeProfile.targetFps

    init {
        registerDefaultChannels()
        applyProfile(initialProfile, notify = false)
    }

    private fun registerDefaultChannels() {
        val defaults = listOf(
            ResourceChannel("kinematics", "subsystem", "24fps Kinematics & Physics", 100, enabled = true, canShed = false, estFrameMs = 1.1f, estCpuPct = 0.7f),
            ResourceChannel("attachment", "modality", "Attachments (File / Image / Clip)", 92, enabled = true, canShed = false, estFrameMs = 0.1f, estCpuPct = 0.1f),
            ResourceChannel("world_ai", "subsystem", "World AI Director", 82, enabled = true, canShed = true, estFrameMs = 0.3f, estCpuPct = 0.25f),
            ResourceChannel("screenshot", "modality", "Screenshot Snapshot", 72, enabled = true, canShed = true, estFrameMs = 0.4f, estCpuPct = 0.35f),
            ResourceChannel("swarm_choreography", "subsystem", "Swarm Roles & Vignettes", 64, enabled = true, canShed = true, estFrameMs = 0.35f, estCpuPct = 0.3f),
            ResourceChannel("living_light", "subsystem", "Living Light & Contact Shadows", 55, enabled = true, canShed = true, estFrameMs = 0.8f, estCpuPct = 0.6f),
            ResourceChannel("cloud_cognition", "subsystem", "Cloud Multimodal Synthesis", 48, enabled = true, canShed = true, estFrameMs = 0.2f, estCpuPct = 0.2f),
            ResourceChannel("video", "modality", "Video Clip Ring Buffer (4s RAM)", 38, enabled = false, canShed = true, estFrameMs = 1.6f, estCpuPct = 1.4f),
            ResourceChannel("liveshare", "modality", "LiveShare Continuous Co-View", 25, enabled = false, canShed = true, estFrameMs = 2.8f, estCpuPct = 2.4f)
        )
        defaults.forEach { channels[it.id] = it }
    }

    fun registerChannel(channel: ResourceChannel): ResourceChannel = synchronized(lock) {
        if (channel.id.isBlank()) {
            throw ResourceGovernorException("INVALID_CHANNEL", "Channel id cannot be blank")
        }
        val copy = channel.copy(priority = channel.priority.coerceIn(1, 100))
        channels[copy.id] = copy
        copy.copy()
    }

    fun getChannel(channelId: String): ResourceChannel? = synchronized(lock) {
        channels[channelId]?.copy()
    }

    fun removeChannel(channelId: String): Boolean = synchronized(lock) {
        val ch = channels[channelId] ?: return@synchronized false
        if (!ch.canShed) return@synchronized false
        channels.remove(channelId) != null
    }

    fun listChannels(filterKind: String? = null): List<ResourceChannel> = synchronized(lock) {
        channels.values
            .filter { filterKind == null || it.kind == filterKind }
            .sortedByDescending { it.priority }
            .map { it.copy() }
    }

    fun setChannelEnabled(channelId: String, enabled: Boolean): ResourceChannel {
        val out = synchronized(lock) {
            val ch = channels[channelId]
                ?: throw ResourceGovernorException("UNKNOWN_CHANNEL", "Unknown channel: $channelId")
            if (!ch.canShed && channelId == "kinematics" && !enabled) {
                throw ResourceGovernorException("PROTECTED_CHANNEL", "Core kinematics channel cannot be disabled")
            }
            ch.enabled = enabled
            ch.qualityLevel = if (enabled) QualityLevel.FULL else QualityLevel.SHED
            ch.copy()
        }
        notifyListeners()
        return out
    }

    fun setChannelPriority(channelId: String, priority: Int): ResourceChannel {
        val out = synchronized(lock) {
            val ch = channels[channelId]
                ?: throw ResourceGovernorException("UNKNOWN_CHANNEL", "Unknown channel: $channelId")
            ch.priority = if (channelId == "kinematics") 100 else priority.coerceIn(1, 99)
            ch.copy()
        }
        notifyListeners()
        return out
    }

    fun applyProfile(profile: GovernorProfileId, notify: Boolean = true): GovernorSnapshot {
        val snap = synchronized(lock) {
            activeProfile = profile
            highPressureStreak = 0
            lowPressureStreak = 0
            val knownBuiltIns = setOf(
                "kinematics", "attachment", "world_ai", "screenshot",
                "swarm_choreography", "living_light", "cloud_cognition", "video", "liveshare"
            )
            for (ch in channels.values) {
                if (ch.id in knownBuiltIns) {
                    ch.enabled = ch.id in profile.defaultEnabledChannels
                }
                ch.qualityLevel = if (ch.enabled) QualityLevel.FULL else QualityLevel.SHED
            }
            buildSnapshotLocked()
        }
        if (notify) notifyListeners()
        return snap
    }

    fun isChannelActive(channelId: String): Boolean = synchronized(lock) {
        val ch = channels[channelId] ?: return@synchronized false
        ch.enabled && ch.qualityLevel != QualityLevel.SHED
    }

    fun evaluatePressure(
        frameOverheadMs: Float = 0f,
        cpuPct: Float = 0f,
        requestsThisHour: Int = 0
    ): PressureEvaluationResult {
        var changed = false
        val result = synchronized(lock) {
            val cloud = channels["cloud_cognition"]
            if (cloud != null && cloud.enabled && (activeProfile.maxRequestsPerHour == 0 || requestsThisHour >= activeProfile.maxRequestsPerHour)) {
                if (cloud.qualityLevel != QualityLevel.SHED) {
                    cloud.qualityLevel = QualityLevel.SHED
                    changed = true
                }
            }

            val frameRatio = if (activeProfile.frameBudgetMs > 0f) max(0f, frameOverheadMs) / activeProfile.frameBudgetMs else 0f
            val cpuRatio = if (activeProfile.cpuBudgetPct > 0f) max(0f, cpuPct) / activeProfile.cpuBudgetPct else 0f
            val peakRatio = max(frameRatio, cpuRatio)

            var action: GovernorActionEvent? = null
            if (peakRatio > 0.85f) {
                highPressureStreak++
                lowPressureStreak = 0
                if (highPressureStreak >= highPressureTicksRequired) {
                    action = degradeLowestPriorityLocked()
                    if (action != null) changed = true
                    highPressureStreak = 0
                }
            } else if (peakRatio < 0.65f) {
                lowPressureStreak++
                highPressureStreak = 0
                if (lowPressureStreak >= lowPressureTicksRequired) {
                    action = restoreHighestPriorityLocked(requestsThisHour)
                    if (action != null) changed = true
                    lowPressureStreak = 0
                }
            } else {
                highPressureStreak = 0
                lowPressureStreak = 0
            }

            PressureEvaluationResult(
                ratio = peakRatio,
                overloaded = peakRatio > 0.85f,
                actionTaken = action
            )
        }
        if (changed) notifyListeners()
        return result
    }

    private fun degradeLowestPriorityLocked(): GovernorActionEvent? {
        val victim = channels.values
            .filter { it.enabled && it.canShed && it.qualityLevel != QualityLevel.SHED }
            .minByOrNull { it.priority } ?: return null

        val idx = QUALITY_LADDER.indexOf(victim.qualityLevel)
        val next = QUALITY_LADDER[(idx + 1).coerceAtMost(QUALITY_LADDER.lastIndex)]
        victim.qualityLevel = next
        return GovernorActionEvent("BUDGET_DEGRADED", victim.id, next, victim.priority)
    }

    private fun restoreHighestPriorityLocked(requestsThisHour: Int): GovernorActionEvent? {
        val target = channels.values
            .filter { ch ->
                ch.enabled &&
                    ch.qualityLevel != QualityLevel.FULL &&
                    !(ch.id == "cloud_cognition" && (activeProfile.maxRequestsPerHour == 0 || requestsThisHour >= activeProfile.maxRequestsPerHour))
            }
            .maxByOrNull { it.priority } ?: return null

        val idx = QUALITY_LADDER.indexOf(target.qualityLevel)
        val next = QUALITY_LADDER[(idx - 1).coerceAtLeast(0)]
        target.qualityLevel = next
        return GovernorActionEvent("BUDGET_RESTORED", target.id, next, target.priority)
    }

    fun getSnapshot(): GovernorSnapshot = synchronized(lock) { buildSnapshotLocked() }

    private fun buildSnapshotLocked(): GovernorSnapshot {
        var frameSum = 0f
        var cpuSum = 0f
        for (ch in channels.values) {
            if (!ch.enabled) continue
            val mult = when (ch.qualityLevel) {
                QualityLevel.FULL -> 1.0f
                QualityLevel.REDUCED -> 0.55f
                QualityLevel.MINIMAL -> 0.25f
                QualityLevel.SHED -> 0.0f
            }
            frameSum += ch.estFrameMs * mult
            cpuSum += ch.estCpuPct * mult
        }
        return GovernorSnapshot(
            profileId = activeProfile,
            targetFps = activeProfile.targetFps,
            frameBudgetMs = activeProfile.frameBudgetMs,
            cpuBudgetPct = activeProfile.cpuBudgetPct,
            estFrameMs = (frameSum * 100f).roundToInt() / 100f,
            estCpuPct = (cpuSum * 100f).roundToInt() / 100f,
            channels = channels.values.sortedByDescending { it.priority }.map { it.copy() }
        )
    }

    fun onChange(listenerId: String, callback: (ResourcePriorityGovernor) -> Unit) = synchronized(lock) {
        listeners[listenerId] = callback
    }

    fun offChange(listenerId: String) = synchronized(lock) {
        listeners.remove(listenerId)
    }

    private fun notifyListeners() {
        val cbs = synchronized(lock) { listeners.values.toList() }
        cbs.forEach { cb ->
            try {
                cb(this)
            } catch (_: Throwable) {}
        }
    }
}
