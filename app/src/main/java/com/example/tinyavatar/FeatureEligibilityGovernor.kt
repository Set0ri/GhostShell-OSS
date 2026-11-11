package com.example.tinyavatar

/**
 * Strongly typed registry of optional, secondary AI and sensory features in GhostShell.
 */
enum class OptionalFeature(
    val id: String,
    val displayName: String,
    val iconName: String,
    val shortDescription: String
) {
    STREAMING_SPEECH(
        id = "streaming_speech",
        displayName = "Real-Time Token Streaming",
        iconName = "chat",
        shortDescription = "Streams conversational speech character-by-character as generated"
    ),
    AUTONOMOUS_TOOLS(
        id = "autonomous_tools",
        displayName = "AI Companion Tool Calling",
        iconName = "telemetry",
        shortDescription = "Allows Gemini to autonomously execute shell actions, pose changes & theme switches"
    ),
    LIVE_VISION_STREAM(
        id = "live_vision_stream",
        displayName = "Live Sensory Perception",
        iconName = "eye",
        shortDescription = "Continuous 1–5Hz screen stream analysis via MediaProjection"
    ),
    DEV_TELEMETRY_HUD(
        id = "dev_telemetry_hud",
        displayName = "Real-Time Telemetry HUD",
        iconName = "settings_gear",
        shortDescription = "Live frame rate, physics velocity & touch-insets debug HUD overlay"
    ),
    VOLUMETRIC_HD2D_BG(
        id = "volumetric_hd2d_bg",
        displayName = "Volumetric HD2D Atmosphere",
        iconName = "theme",
        shortDescription = "Dynamic ambient motes, depth particles, and volumetric lighting shaders"
    );

    companion object {
        fun fromId(id: String?): OptionalFeature? {
            return entries.find { it.id.equals(id, ignoreCase = true) }
        }
    }
}

/**
 * Relative battery drain and thermal footprint indicator.
 */
enum class PowerTier(val label: String, val symbol: String) {
    LOW("Low Power", "⚡"),
    MEDIUM("Moderate Power", "⚡⚡"),
    HIGH("Heavy Power", "⚡⚡⚡")
}

/**
 * Metrics representing the CPU, frame time, power, and memory overhead of a feature.
 */
data class PerformanceImpactMetric(
    val cpuPercent: Float,
    val frameOverheadMs: Float,
    val powerTier: PowerTier,
    val memoryMb: Int,
    val networkDescription: String
)

/**
 * Result of evaluating an optional feature against the active system performance mode.
 */
data class FeatureEligibility(
    val feature: OptionalFeature,
    val isEligible: Boolean,
    val statusBadge: String,
    val reason: String,
    val fallbackBehavior: String,
    val impact: PerformanceImpactMetric
)

/**
 * Cumulative performance budget calculation for all currently active features.
 */
data class SystemPerformanceBudget(
    val mode: PerformanceMode,
    val activeFeaturesCount: Int,
    val totalCpuPercent: Float,
    val totalFrameOverheadMs: Float,
    val frameBudgetMs: Float,
    val budgetUtilizationPercent: Float,
    val aggregatePowerTier: PowerTier,
    val isOverBudget: Boolean,
    val budgetHealth: String
)

/**
 * Pure, deterministic rules engine governing feature eligibility and performance impact.
 * Ensures heavy background sensory and AI loops do not compromise responsiveness,
 * particularly in Super Performant / Eco battery-saver modes.
 */
object FeatureEligibilityGovernor {

    /**
     * Get intrinsic static performance impact of an optional feature.
     */
    fun getImpact(feature: OptionalFeature): PerformanceImpactMetric {
        return when (feature) {
            OptionalFeature.STREAMING_SPEECH -> PerformanceImpactMetric(
                cpuPercent = 1.4f,
                frameOverheadMs = 0.35f,
                powerTier = PowerTier.LOW,
                memoryMb = 2,
                networkDescription = "~8 KB/stream"
            )
            OptionalFeature.AUTONOMOUS_TOOLS -> PerformanceImpactMetric(
                cpuPercent = 2.2f,
                frameOverheadMs = 0.50f,
                powerTier = PowerTier.MEDIUM,
                memoryMb = 4,
                networkDescription = "~15 KB/tool-loop"
            )
            OptionalFeature.LIVE_VISION_STREAM -> PerformanceImpactMetric(
                cpuPercent = 7.5f,
                frameOverheadMs = 2.80f,
                powerTier = PowerTier.HIGH,
                memoryMb = 18,
                networkDescription = "~120 KB/sec"
            )
            OptionalFeature.DEV_TELEMETRY_HUD -> PerformanceImpactMetric(
                cpuPercent = 0.9f,
                frameOverheadMs = 0.25f,
                powerTier = PowerTier.LOW,
                memoryMb = 1,
                networkDescription = "0 KB"
            )
            OptionalFeature.VOLUMETRIC_HD2D_BG -> PerformanceImpactMetric(
                cpuPercent = 2.8f,
                frameOverheadMs = 0.85f,
                powerTier = PowerTier.MEDIUM,
                memoryMb = 6,
                networkDescription = "0 KB"
            )
        }
    }

    /**
     * Evaluates whether a feature is eligible to run under the given performance mode.
     */
    fun evaluate(
        feature: OptionalFeature,
        mode: PerformanceMode,
        isBatterySaverActive: Boolean = false
    ): FeatureEligibility {
        val impact = getImpact(feature)

        // In ECO mode or when Android OS Battery Saver is active, restrict heavy features
        if (mode == PerformanceMode.ECO || isBatterySaverActive) {
            return when (feature) {
                OptionalFeature.LIVE_VISION_STREAM -> FeatureEligibility(
                    feature = feature,
                    isEligible = false,
                    statusBadge = "🚫 Ineligible in Eco Mode",
                    reason = "Continuous screen capture draws heavy GPU & display pipeline in 33.3ms budget",
                    fallbackBehavior = "Instant One-Shot Snapshot only",
                    impact = impact
                )
                OptionalFeature.STREAMING_SPEECH -> FeatureEligibility(
                    feature = feature,
                    isEligible = false,
                    statusBadge = "🚫 Ineligible in Eco Mode",
                    reason = "Continuous chunked token recomposition is throttled to eliminate CPU wakeups",
                    fallbackBehavior = "Batch single-turn text delivery",
                    impact = impact
                )
                OptionalFeature.AUTONOMOUS_TOOLS -> FeatureEligibility(
                    feature = feature,
                    isEligible = false,
                    statusBadge = "🚫 Ineligible in Eco Mode",
                    reason = "Autonomous multi-turn tool loops paused to preserve battery and thermal headroom",
                    fallbackBehavior = "Direct conversational dialogue only",
                    impact = impact
                )
                OptionalFeature.VOLUMETRIC_HD2D_BG -> FeatureEligibility(
                    feature = feature,
                    isEligible = false,
                    statusBadge = "🚫 Ineligible in Eco Mode",
                    reason = "Volumetric particle and shader loops paused in battery saving mode",
                    fallbackBehavior = "Static subtle backdrop",
                    impact = impact
                )
                OptionalFeature.DEV_TELEMETRY_HUD -> FeatureEligibility(
                    feature = feature,
                    isEligible = true,
                    statusBadge = "● Throttled (10Hz)",
                    reason = "Overlay telemetry rate reduced from 60Hz to 10Hz to save CPU",
                    fallbackBehavior = "10Hz low-frequency polling",
                    impact = impact.copy(cpuPercent = 0.3f, frameOverheadMs = 0.1f)
                )
            }
        }

        // In BALANCED (60Hz) mode, all features eligible except live vision which is warned
        if (mode == PerformanceMode.BALANCED) {
            return if (feature == OptionalFeature.LIVE_VISION_STREAM) {
                FeatureEligibility(
                    feature = feature,
                    isEligible = true,
                    statusBadge = "● Eligible (1–2 Hz)",
                    reason = "Active 60Hz mode allows 1–2Hz streaming perception",
                    fallbackBehavior = "Throttled to 2 Hz max",
                    impact = impact
                )
            } else {
                FeatureEligibility(
                    feature = feature,
                    isEligible = true,
                    statusBadge = "● Eligible",
                    reason = "Fully supported within 16.7ms standard frame budget",
                    fallbackBehavior = "Standard operation",
                    impact = impact
                )
            }
        }

        // In TURBO (90Hz) and ULTRA (120Hz), all features are 100% eligible
        return FeatureEligibility(
            feature = feature,
            isEligible = true,
            statusBadge = "● Ultra High Perf",
            reason = "Maximum responsiveness available with hardware acceleration",
            fallbackBehavior = "Unconstrained high-performance mode",
            impact = impact
        )
    }

    /**
     * Compute cumulative system performance budget for an active set of optional features.
     */
    fun calculateCumulativeBudget(
        activeFeatures: Set<OptionalFeature>,
        mode: PerformanceMode,
        isBatterySaverActive: Boolean = false
    ): SystemPerformanceBudget {
        var totalCpu = 0f
        var totalFrameOverhead = 0f
        var highPowerCount = 0
        var mediumPowerCount = 0

        for (feat in activeFeatures) {
            val eval = evaluate(feat, mode, isBatterySaverActive)
            if (eval.isEligible) {
                totalCpu += eval.impact.cpuPercent
                totalFrameOverhead += eval.impact.frameOverheadMs
                when (eval.impact.powerTier) {
                    PowerTier.HIGH -> highPowerCount++
                    PowerTier.MEDIUM -> mediumPowerCount++
                    PowerTier.LOW -> {}
                }
            }
        }

        val frameBudget = mode.frameBudgetMs
        val utilizationPercent = ((totalFrameOverhead / frameBudget) * 100f).coerceIn(0f, 150f)
        val isOverBudget = utilizationPercent > 80f

        val aggPowerTier = when {
            highPowerCount > 0 -> PowerTier.HIGH
            mediumPowerCount > 1 -> PowerTier.HIGH
            mediumPowerCount > 0 -> PowerTier.MEDIUM
            else -> PowerTier.LOW
        }

        val health = when {
            utilizationPercent <= 25f -> "Optimal (Minimal Load)"
            utilizationPercent <= 55f -> "Balanced (Healthy)"
            utilizationPercent <= 80f -> "Heavy (Noticeable Drain)"
            else -> "Over Budget (Frame Drops Likely)"
        }

        return SystemPerformanceBudget(
            mode = mode,
            activeFeaturesCount = activeFeatures.size,
            totalCpuPercent = totalCpu,
            totalFrameOverheadMs = totalFrameOverhead,
            frameBudgetMs = frameBudget,
            budgetUtilizationPercent = utilizationPercent,
            aggregatePowerTier = aggPowerTier,
            isOverBudget = isOverBudget,
            budgetHealth = health
        )
    }
}
