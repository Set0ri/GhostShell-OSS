package com.ghostnshell.engine

import com.ghostnshell.mobile.ShellSizing
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToLong

enum class SwarmFoveatedTier(val maxRadiusPx: Float) {
    CONTACT(48f),
    NEAR(160f),
    SOCIAL(320f),
    PERIPHERAL(640f);

    companion object {
        fun classifyDistance(distPx: Float): SwarmFoveatedTier? {
            if (!distPx.isFinite() || distPx < 0f || distPx > PERIPHERAL.maxRadiusPx) return null
            return when {
                distPx <= CONTACT.maxRadiusPx -> CONTACT
                distPx <= NEAR.maxRadiusPx -> NEAR
                distPx <= SOCIAL.maxRadiusPx -> SOCIAL
                else -> PERIPHERAL
            }
        }
    }
}

data class SwarmNeighborMatch(
    val companionId: Int,
    val shellId: String,
    val distance: Float,
    val tier: SwarmFoveatedTier,
    val dx: Float,
    val dy: Float,
) {
    fun toMap(): Map<String, Any?> = linkedMapOf(
        "companion_id" to companionId,
        "shell_id" to shellId,
        "distance" to distance,
        "tier" to tier.name,
        "dx" to dx,
        "dy" to dy,
    )
}

enum class ShimejiArchetype(
    val walkSpeed: Float,
    val jumpProb: Float,
    val climbProb: Float,
    val hoverZeroG: Boolean,
    val defaultCadence: String,
    val defaultPhysical: String,
) {
    COSMIC_FLOAT(72f, 0.08f, 0.05f, true, "Zen", "Zen"),
    CHIBI_CELEBRATOR(105f, 0.22f, 0.18f, false, "Active", "Active"),
    METHODICAL_NAVIGATOR(84f, 0.06f, 0.14f, false, "Chill", "Balanced"),
    TIMID_CURIOUS(68f, 0.10f, 0.16f, false, "Idle", "Chill"),
    ALOOF_CONFIDENT(92f, 0.12f, 0.12f, false, "Chill", "Balanced"),
    DYNAMIC_RUSHER(155f, 0.28f, 0.26f, false, "Active", "Active"),
    HYPERACTIVE(185f, 0.35f, 0.30f, false, "Emotional", "Active"),
    STOIC_WANDERER(62f, 0.04f, 0.08f, false, "Zen", "Idle");

    companion object {
        fun fromName(raw: String): ShimejiArchetype =
            entries.firstOrNull { it.name.equals(raw.trim(), ignoreCase = true) } ?: CHIBI_CELEBRATOR
    }
}

data class PerformanceModeState(
    var mode: String = "Balanced",
    var customTargetFps: Int = 60,
    var customPhysicsHz: Int = 120,
    var customMaxTickMs: Float = 0.55f,
    var lightingEnabled: Boolean = true,
    var presetLightingOverride: Boolean? = null,
    var maxConcurrency: Int = 4,
    var hardwareBoost: Boolean = true,
) {
    fun targetFps(): Int = when (mode) {
        "Eco" -> 30
        "Turbo" -> 90
        "HighestPerformance", "HighestQuality", "Ultra" -> 120
        "Custom" -> customTargetFps.coerceIn(15, 240)
        else -> 60
    }

    fun physicsHz(): Int = when (mode) {
        "Eco" -> 30
        "Turbo" -> 90
        "HighestPerformance", "HighestQuality", "Ultra" -> 120
        "Custom" -> customPhysicsHz.coerceIn(15, 500)
        else -> 60
    }

    fun maxTickBudgetMs(): Float = when (mode) {
        "HighestPerformance", "Eco" -> 0.35f
        "Turbo" -> 0.70f
        "HighestQuality", "Ultra" -> 0.80f
        "Custom" -> customMaxTickMs.coerceIn(0.10f, 5.0f)
        else -> 0.50f
    }

    fun isLightingActive(): Boolean = when (mode) {
        "Custom" -> lightingEnabled
        "HighestPerformance", "Eco" -> presetLightingOverride ?: false
        else -> presetLightingOverride ?: true
    }

    fun toMap(): Map<String, Any?> = linkedMapOf(
        "mode" to mode,
        "target_fps" to targetFps(),
        "physics_hz" to physicsHz(),
        "max_tick_budget_ms" to maxTickBudgetMs(),
        "lighting_enabled" to isLightingActive(),
        "preset_lighting_override" to presetLightingOverride,
        "max_concurrency" to maxConcurrency,
        "hardware_boost" to hardwareBoost,
    )
}

class VelocityRingBuffer(private val capacity: Int = 6) {
    private val vxSamples = FloatArray(capacity)
    private val vySamples = FloatArray(capacity)
    private var writeIdx = 0
    private var count = 0

    fun clear() {
        writeIdx = 0
        count = 0
    }

    fun push(vx: Float, vy: Float) {
        if (!vx.isFinite() || !vy.isFinite()) return
        vxSamples[writeIdx] = vx
        vySamples[writeIdx] = vy
        writeIdx = (writeIdx + 1) % capacity
        if (count < capacity) count++
    }

    fun averageVelocity(): Pair<Float, Float> {
        if (count == 0) return 0f to 0f
        var sx = 0f
        var sy = 0f
        for (i in 0 until count) {
            sx += vxSamples[i]
            sy += vySamples[i]
        }
        return (sx / count) to (sy / count)
    }
}

class NotificationBubbleState(
    var unreadMessageCount: Int = 0,
    var chatDialogOpen: Boolean = false,
    var messageModalOpen: Boolean = false,
    var pendingUnreadText: String = "",
    var draftText: String = "",
    var k: Int = 0,
    var snoozeUntil: Double = 0.0,
) {
    var ambientPeekStartSec: Double = 0.0
    var ambientPeekEndSec: Double = 0.0
    var ambientCycleIdx: Int = 0
    var ambientNeedsAnchor: Boolean = false
    var hoverGraceAppliedThisPeek: Boolean = false

    fun isVisible(
        nowSec: Double,
        isSnoozed: Boolean = false,
        buttonTrayOpen: Boolean = false,
        expandedPanelOpen: Boolean = false,
        isDragging: Boolean = false,
        isHovered: Boolean = false,
        doNotDisturb: Boolean = false,
    ): Boolean {
        if (doNotDisturb || unreadMessageCount <= 0) return false
        if (isSnoozed || chatDialogOpen || messageModalOpen || isDragging) {
            return false
        }
        if (nowSec < snoozeUntil) return false

        if (ambientNeedsAnchor || nowSec < ambientPeekStartSec) {
            ambientNeedsAnchor = false
            val start = max(snoozeUntil, nowSec)
            ambientPeekStartSec = start
            ambientPeekEndSec = start + INITIAL_PEEK_SEC
            ambientCycleIdx = 0
            hoverGraceAppliedThisPeek = false
        }

        while (nowSec >= ambientPeekEndSec) {
            val restSec = calculateAmbientRestMs(ambientCycleIdx) / 1000.0
            val nextStart = ambientPeekEndSec + restSec
            val nextEnd = nextStart + REMINDER_PEEK_SEC
            if (nowSec < nextStart) {
                if (isHovered) {
                    ambientPeekStartSec = nowSec
                    ambientPeekEndSec = nowSec + HOVER_GRACE_SEC
                    hoverGraceAppliedThisPeek = true
                    return true
                }
                return false
            }
            ambientCycleIdx += 1
            ambientPeekStartSec = nextStart
            ambientPeekEndSec = nextEnd
            hoverGraceAppliedThisPeek = false
        }

        if (isHovered && !hoverGraceAppliedThisPeek && (ambientPeekEndSec - nowSec) < HOVER_GRACE_SEC) {
            ambientPeekEndSec = nowSec + HOVER_GRACE_SEC
            hoverGraceAppliedThisPeek = true
        }

        return nowSec >= ambientPeekStartSec && nowSec < ambientPeekEndSec
    }

    fun applyHoverNotifGrace(nowSec: Double): Boolean {
        if (unreadMessageCount <= 0 || nowSec < snoozeUntil) return false
        if (ambientNeedsAnchor || ambientPeekEndSec <= 0.0) {
            ambientNeedsAnchor = false
            ambientPeekStartSec = nowSec
            ambientPeekEndSec = nowSec + INITIAL_PEEK_SEC
            ambientCycleIdx = 0
            hoverGraceAppliedThisPeek = false
        }
        if (nowSec >= ambientPeekEndSec) {
            ambientPeekStartSec = nowSec
            ambientPeekEndSec = nowSec + HOVER_GRACE_SEC
            hoverGraceAppliedThisPeek = true
            return true
        }
        if (!hoverGraceAppliedThisPeek) {
            ambientPeekEndSec = max(ambientPeekEndSec, nowSec) + HOVER_GRACE_SEC
            hoverGraceAppliedThisPeek = true
            return true
        }
        return false
    }

    fun triggerUnaddressedSnooze(nowSec: Double): Double {
        if (unreadMessageCount <= 0) return 0.0
        val dur = calculateSnoozeDuration(k)
        snoozeUntil = nowSec + dur
        k += 1
        ambientNeedsAnchor = true
        ambientCycleIdx = 0
        hoverGraceAppliedThisPeek = false
        return dur
    }

    /**
     * Message-First 2.0 Contract:
     * Acknowledges unread notifications into the standalone L2 Companion Speech Modal (`messageModalOpen = true`)
     * WITHOUT opening the L5 Reply Input Composer (`chatDialogOpen = false`).
     * Returns promoted `pendingUnreadText` if present.
     */
    fun acknowledgeUnreadToMessage(): String {
        val promoted = pendingUnreadText.takeIf { it.isNotBlank() }.orEmpty()
        pendingUnreadText = ""
        messageModalOpen = true
        chatDialogOpen = false
        unreadMessageCount = 0
        k = 0
        snoozeUntil = 0.0
        resetAmbientTimers()
        return promoted
    }

    fun openReplyComposer(): String {
        val promoted = pendingUnreadText.takeIf { it.isNotBlank() }.orEmpty()
        pendingUnreadText = ""
        chatDialogOpen = true
        messageModalOpen = true
        unreadMessageCount = 0
        k = 0
        snoozeUntil = 0.0
        resetAmbientTimers()
        return promoted
    }

    fun onBubbleClick(): Boolean {
        if (unreadMessageCount > 0 || pendingUnreadText.isNotBlank()) {
            acknowledgeUnreadToMessage()
            return true
        }
        messageModalOpen = true
        chatDialogOpen = false
        return true
    }

    fun pushIncomingMessage(previewText: String = "", nowSec: Double = 0.0) {
        unreadMessageCount += 1
        if (previewText.isNotBlank()) {
            pendingUnreadText = previewText.trim()
        }
        if (nowSec > 0.0) {
            val start = max(snoozeUntil, nowSec)
            ambientPeekStartSec = start
            ambientPeekEndSec = start + INITIAL_PEEK_SEC
            ambientNeedsAnchor = false
        } else {
            ambientNeedsAnchor = true
        }
        ambientCycleIdx = 0
        hoverGraceAppliedThisPeek = false
    }

    fun clearAllForSnooze() {
        unreadMessageCount = 0
        pendingUnreadText = ""
        chatDialogOpen = false
        messageModalOpen = false
        k = 0
        snoozeUntil = 0.0
        resetAmbientTimers()
    }

    fun clearForDoNotDisturb() {
        unreadMessageCount = 0
        pendingUnreadText = ""
        if (!chatDialogOpen) {
            messageModalOpen = false
        }
        k = 0
        snoozeUntil = 0.0
        resetAmbientTimers()
    }

    fun resetAmbientTimers() {
        ambientPeekStartSec = 0.0
        ambientPeekEndSec = 0.0
        ambientCycleIdx = 0
        ambientNeedsAnchor = false
        hoverGraceAppliedThisPeek = false
    }

    companion object {
        const val INITIAL_PEEK_SEC: Double = 5.200
        const val REMINDER_PEEK_SEC: Double = 3.800
        const val HOVER_GRACE_SEC: Double = 3.200

        fun calculateSnoozeDuration(k: Int): Double {
            if (k < 0) return 0.0
            if (k >= 6) return 300.0
            return min(300.0, 5.0 * 2.0.pow(k.toDouble()))
        }

        fun calculateAmbientRestMs(cycleIdx: Int): Long {
            val safeIdx = cycleIdx.coerceAtLeast(0)
            if (safeIdx >= 6) return 45_000L
            return min(45_000L, (12_000.0 * 1.65.pow(safeIdx.toDouble())).roundToLong())
        }
    }
}

class ShellUiStateMachineKt(
    var shellX: Float = 240f,
    var shellY: Float = 640f,
) {
    var buttonTrayOpen: Boolean = false
    var expandedMode: String? = null
    var expandedPanelOpen: Boolean
        get() = expandedMode != null
        set(value) {
            expandedMode = if (value) (expandedMode ?: "settings") else null
        }
    var autoOpenChatOnUnread: Boolean = false
    var isDragging: Boolean = false
    var isHovered: Boolean = false
    var isNotifHovered: Boolean = false
    var pinnedExceededTapSlop: Boolean = false
    var dragStartPos: Pair<Float, Float>? = null
    val bubble: NotificationBubbleState = NotificationBubbleState()
    val dragHistory: VelocityRingBuffer = VelocityRingBuffer()

    fun isAttentiveHoldActive(): Boolean {
        if (isDragging) return false
        return isHovered || isNotifHovered || dragStartPos != null || buttonTrayOpen || expandedMode != null || bubble.chatDialogOpen
    }

    fun hasAnyOpenChrome(): Boolean =
        buttonTrayOpen || expandedMode != null || bubble.chatDialogOpen || bubble.messageModalOpen

    fun closeAllUi(nowSec: Double, triggerSnooze: Boolean = false) {
        val hadOpen = buttonTrayOpen || expandedMode != null || bubble.chatDialogOpen
        buttonTrayOpen = false
        expandedMode = null
        bubble.chatDialogOpen = false
        bubble.messageModalOpen = false
        if (triggerSnooze && hadOpen && bubble.unreadMessageCount > 0) {
            bubble.triggerUnaddressedSnooze(nowSec)
        }
    }

    fun onPointerDown(x: Float, y: Float) {
        if (x.isFinite() && y.isFinite()) {
            dragStartPos = x to y
            isDragging = false
            pinnedExceededTapSlop = false
            dragHistory.clear()
        }
    }

    fun onPointerMove(x: Float, y: Float, dtSec: Float = 1f / 60f, isPinned: Boolean = false): Boolean {
        if (!x.isFinite() || !y.isFinite()) return false
        val start = dragStartPos ?: return false
        val dx = x - start.first
        val dy = y - start.second
        if (!dx.isFinite() || !dy.isFinite()) return false
        val safeDt = dtSec.coerceIn(0.002f, 0.20f)
        if (isPinned) {
            val dist = hypot(dx, dy)
            if (dist.isFinite() && dist >= DRAG_THRESHOLD_PX) {
                pinnedExceededTapSlop = true
            }
            return false
        }
        if (isDragging) {
            shellX += dx
            shellY += dy
            dragHistory.push(dx / safeDt, dy / safeDt)
            dragStartPos = x to y
            return false
        }
        val dist = hypot(dx, dy)
        if (dist.isFinite() && dist >= DRAG_THRESHOLD_PX) {
            isDragging = true
            isHovered = false
            isNotifHovered = false
            // Tuck all open chrome during grab while preserving draftText and unreadMessageCount without snooze penalty
            buttonTrayOpen = false
            expandedMode = null
            bubble.chatDialogOpen = false
            bubble.messageModalOpen = false
            shellX += dx
            shellY += dy
            dragHistory.push(dx / safeDt, dy / safeDt)
            dragStartPos = x to y
            return true
        }
        return false
    }

    fun onPointerUp(nowSec: Double): String {
        if (isDragging) {
            isDragging = false
            dragStartPos = null
            return "DragCompleted"
        }
        val cancelledByPin = pinnedExceededTapSlop
        pinnedExceededTapSlop = false
        dragStartPos = null
        if (cancelledByPin) {
            return "PinnedTapCancelled"
        }
        return handleShellClick(nowSec)
    }

    fun handleShellClick(nowSec: Double): String {
        // Case A (chatOpen && !wingOpen) — Flow 1: 1-Click Mode Switch to 3-Button Tray
        if (bubble.chatDialogOpen && !buttonTrayOpen && expandedMode == null) {
            bubble.chatDialogOpen = false
            bubble.messageModalOpen = false
            buttonTrayOpen = true
            expandedMode = null
            return "SwitchedToTray"
        }
        // Case B (buttonTrayOpen || expandedMode != null): Close everything to Pure Ambient Idle + exponential snooze
        if (buttonTrayOpen || expandedMode != null) {
            buttonTrayOpen = false
            expandedMode = null
            bubble.chatDialogOpen = false
            bubble.messageModalOpen = false
            bubble.triggerUnaddressedSnooze(nowSec)
            return "UiClosed"
        }
        // Case C (Idle or standalone messageModalOpen == true && !chatOpen) — Variant B
        if (autoOpenChatOnUnread && bubble.unreadMessageCount > 0) {
            bubble.acknowledgeUnreadToMessage()
            buttonTrayOpen = false
            expandedMode = null
            return "MessageOpened"
        }
        buttonTrayOpen = true
        expandedMode = null
        bubble.chatDialogOpen = false
        // Keep standalone bubble.messageModalOpen untouched for Variant B coexistence!
        return "TrayOpened"
    }

    companion object {
        const val DRAG_THRESHOLD_PX: Float = 5.0f

        fun normalizeExpandedMode(raw: String?): String? {
            val clean = raw?.trim()?.lowercase().orEmpty()
            return when (clean) {
                "vision" -> "vision"
                "settings", "controls", "control" -> "settings"
                "", "none", "null", "closed" -> null
                else -> "settings"
            }
        }
    }
}

data class ActionVisualHookKt(
    val actionId: String,
    val auraHex: String = "#818CF8",
    val radiusScale: Float = 1.25f,
    val auraIntensity: Float = 0.72f,
    val pulseSpeedHz: Float = 1.6f,
) {
    fun toMap(): Map<String, Any?> = linkedMapOf(
        "action_id" to actionId,
        "aura_hex" to auraHex,
        "radius_scale" to radiusScale,
        "aura_intensity" to auraIntensity,
        "pulse_speed_hz" to pulseSpeedHz,
    )
}

data class ShellSettingsProfileKt(
    var chatAiMode: String = "Default",
    var customInitialTrigger: String = "Phrase",
    var customFollowUpTrigger: String = "Generative",
    var speechCadence: String = "Default",
    var physicalBehavior: String = "Default",
    var randomSeed: Long = 42L,
    var chatDisplayMode: String = "Default",
    var modelOverride: String = "Default",
) {
    fun toMap(): Map<String, Any?> = linkedMapOf(
        "chat_ai" to if (chatAiMode == "Custom") {
            linkedMapOf("Custom" to linkedMapOf("initial" to customInitialTrigger, "follow_up" to customFollowUpTrigger))
        } else chatAiMode,
        "speech_cadence" to speechCadence,
        "physical_behavior" to physicalBehavior,
        "random_seed" to randomSeed,
        "chat_display_mode" to chatDisplayMode,
        "model_override" to modelOverride,
    )
}

class SettingsCascadeKt {
    var systemChatAi: String = "Default"
    var systemCustomInitial: String = "Phrase"
    var systemCustomFollowUp: String = "Generative"
    var systemSpeechCadence: String = "Default"
    var systemPhysicalBehavior: String = "Default"
    var systemRandomSeed: Long = 42L
    var systemChatDisplayMode: String = "NotificationBubble"
    var systemModelOverride: String = "Default"
    var systemPerformanceMode: String = "Balanced"
    var userDisplayName: String = "Explorer"
    var userFocusPriorities: String = ""
    var primarySizeScale: Float = ShellSizing.DEFAULT
    var secondarySizeScale: Float = ShellSizing.DEFAULT
    var hoverModalEnabled: Boolean = true
    var doNotDisturb: Boolean = false
    val perShellSizeScales: MutableMap<String, Float> = LinkedHashMap()
    var paceMultiplier: Float = 1.0f
    var gravityScale: Float = 1.0f
    var bounceRestitution: Float = 0.62f
    var floorFriction: Float = 0.92f
    var autoItemSpawnEnabled: Boolean = false
    var itemSpawnIntervalSecs: Float = 20f
    val perShellLightingOverrides: MutableMap<String, Boolean> = LinkedHashMap()
    var hd2dStagePreset: String = "google_dark"
    var visionMode: String = "ONESHOT"
    var visionHz: Int = 2
    var localSandboxCapture: Boolean = false
    var hardwareBoost: Boolean = true
    val mainShell: ShellSettingsProfileKt = ShellSettingsProfileKt()
    val otherShellsDefault: ShellSettingsProfileKt = ShellSettingsProfileKt()
    val otherShells: MutableMap<String, ShellSettingsProfileKt> = LinkedHashMap()
    val characterDefaults: MutableMap<String, ShellSettingsProfileKt> = LinkedHashMap()
    var lastModifiedMs: Long = 0L
    var isDirty: Boolean = false

    fun resolveSizeScale(shellId: String, isMain: Boolean): Float {
        val norm = ShellCatalogData.normalizeShellId(shellId)
        val explicit = perShellSizeScales[shellId] ?: perShellSizeScales[norm]
        val base = explicit ?: if (isMain) primarySizeScale else secondarySizeScale
        return base.coerceIn(0.01f, 2.50f)
    }

    fun isShellLightingEnabled(shellId: String, globalLightingActive: Boolean): Boolean {
        val norm = ShellCatalogData.normalizeShellId(shellId)
        return perShellLightingOverrides[shellId] ?: perShellLightingOverrides[norm] ?: globalLightingActive
    }

    fun resolveEffective(
        shellId: String,
        isMain: Boolean,
        ignorePerShell: Boolean = false,
        hasCloudKey: Boolean = false,
    ): ShellSettingsProfileKt {
        val norm = ShellCatalogData.normalizeShellId(shellId)
        val charDef = characterDefaults[shellId] ?: characterDefaults[norm] ?: ShellSettingsProfileKt(
            chatAiMode = "Generative",
            speechCadence = "Chill",
            physicalBehavior = "Balanced",
            chatDisplayMode = "Default",
            modelOverride = "Default",
        )
        val perOther = if (!isMain && !ignorePerShell) (otherShells[shellId] ?: otherShells[norm]) else null
        val blanket = if (!isMain) otherShellsDefault else null
        val primary = if (isMain) mainShell else perOther
        val resolvedChat = when {
            primary != null && primary.chatAiMode != "Default" -> primary.chatAiMode
            blanket != null && blanket.chatAiMode != "Default" -> blanket.chatAiMode
            systemChatAi != "Default" -> systemChatAi
            charDef.chatAiMode != "Default" -> {
                if (charDef.chatAiMode == "Generative" && hasCloudKey) "API" else charDef.chatAiMode
            }
            else -> if (hasCloudKey) "API" else "Generative"
        }
        val (resolvedInit, resolvedFollow) = when {
            primary != null && primary.chatAiMode == "Custom" -> primary.customInitialTrigger to primary.customFollowUpTrigger
            blanket != null && blanket.chatAiMode == "Custom" -> blanket.customInitialTrigger to blanket.customFollowUpTrigger
            systemChatAi == "Custom" -> systemCustomInitial to systemCustomFollowUp
            charDef.chatAiMode == "Custom" -> charDef.customInitialTrigger to charDef.customFollowUpTrigger
            else -> systemCustomInitial to systemCustomFollowUp
        }
        val resolvedSpeech = when {
            primary != null && primary.speechCadence != "Default" -> primary.speechCadence
            blanket != null && blanket.speechCadence != "Default" -> blanket.speechCadence
            systemSpeechCadence != "Default" -> systemSpeechCadence
            charDef.speechCadence != "Default" -> charDef.speechCadence
            else -> "Chill"
        }
        val (resolvedPhys, resolvedSeed) = when {
            primary != null && primary.physicalBehavior != "Default" -> primary.physicalBehavior to primary.randomSeed
            blanket != null && blanket.physicalBehavior != "Default" -> blanket.physicalBehavior to blanket.randomSeed
            systemPhysicalBehavior != "Default" -> systemPhysicalBehavior to systemRandomSeed
            charDef.physicalBehavior != "Default" -> charDef.physicalBehavior to charDef.randomSeed
            else -> "Balanced" to (primary?.randomSeed ?: blanket?.randomSeed ?: systemRandomSeed)
        }
        val resolvedDisp = when {
            primary != null && primary.chatDisplayMode != "Default" -> primary.chatDisplayMode
            blanket != null && blanket.chatDisplayMode != "Default" -> blanket.chatDisplayMode
            systemChatDisplayMode != "Default" -> systemChatDisplayMode
            charDef.chatDisplayMode != "Default" -> charDef.chatDisplayMode
            else -> "NotificationBubble"
        }
        val resolvedModel = when {
            primary != null && primary.modelOverride.isNotBlank() && primary.modelOverride != "Default" -> primary.modelOverride
            blanket != null && blanket.modelOverride.isNotBlank() && blanket.modelOverride != "Default" -> blanket.modelOverride
            systemModelOverride.isNotBlank() && systemModelOverride != "Default" -> systemModelOverride
            charDef.modelOverride.isNotBlank() && charDef.modelOverride != "Default" -> charDef.modelOverride
            else -> "Default"
        }
        return ShellSettingsProfileKt(
            chatAiMode = resolvedChat,
            customInitialTrigger = resolvedInit,
            customFollowUpTrigger = resolvedFollow,
            speechCadence = resolvedSpeech,
            physicalBehavior = resolvedPhys,
            randomSeed = resolvedSeed,
            chatDisplayMode = resolvedDisp,
            modelOverride = resolvedModel,
        )
    }

    fun toMap(): Map<String, Any?> = linkedMapOf(
        "user_display_name" to userDisplayName,
        "user_focus_priorities" to userFocusPriorities,
        "primary_size_scale" to primarySizeScale,
        "secondary_size_scale" to secondarySizeScale,
        "hover_modal_enabled" to hoverModalEnabled,
        "do_not_disturb" to doNotDisturb,
        "per_shell_size_scales" to LinkedHashMap(perShellSizeScales),
        "pace_multiplier" to paceMultiplier,
        "gravity_scale" to gravityScale,
        "bounce_restitution" to bounceRestitution,
        "floor_friction" to floorFriction,
        "auto_item_spawn_enabled" to autoItemSpawnEnabled,
        "item_spawn_interval_secs" to itemSpawnIntervalSecs,
        "per_shell_lighting_overrides" to LinkedHashMap(perShellLightingOverrides),
        "hd2d_stage_preset" to hd2dStagePreset,
        "vision_mode" to visionMode,
        "vision_hz" to visionHz,
        "local_sandbox_capture" to localSandboxCapture,
        "hardware_boost" to hardwareBoost,
        "system" to linkedMapOf(
            "default_chat_ai" to if (systemChatAi == "Custom") {
                linkedMapOf("Custom" to linkedMapOf("initial" to systemCustomInitial, "follow_up" to systemCustomFollowUp))
            } else systemChatAi,
            "default_speech_cadence" to systemSpeechCadence,
            "default_physical_behavior" to systemPhysicalBehavior,
            "random_seed" to systemRandomSeed,
            "default_chat_display_mode" to systemChatDisplayMode,
            "default_model_override" to systemModelOverride,
            "performance_mode" to systemPerformanceMode,
            "user_display_name" to userDisplayName,
            "user_focus_priorities" to userFocusPriorities,
            "primary_size_scale" to primarySizeScale,
            "secondary_size_scale" to secondarySizeScale,
            "hover_modal_enabled" to hoverModalEnabled,
            "do_not_disturb" to doNotDisturb,
            "pace_multiplier" to paceMultiplier,
            "gravity_scale" to gravityScale,
            "bounce_restitution" to bounceRestitution,
            "floor_friction" to floorFriction,
            "auto_item_spawn_enabled" to autoItemSpawnEnabled,
            "item_spawn_interval_secs" to itemSpawnIntervalSecs,
            "hd2d_stage_preset" to hd2dStagePreset,
            "vision_mode" to visionMode,
            "vision_hz" to visionHz,
            "local_sandbox_capture" to localSandboxCapture,
            "hardware_boost" to hardwareBoost,
            "auto_save_interval_ms" to 150,
        ),
        "main_shell" to mainShell.toMap(),
        "main_shell_chat_display_mode" to mainShell.chatDisplayMode,
        "other_shells_default" to otherShellsDefault.toMap(),
        "other_shells_default_chat_display_mode" to otherShellsDefault.chatDisplayMode,
        "other_shells" to otherShells.mapValues { it.value.toMap() },
        "other_shell_chat_display_modes" to LinkedHashMap<String, String>().apply {
            otherShells.forEach { (sid, prof) ->
                if (prof.chatDisplayMode.isNotBlank() && prof.chatDisplayMode != "Default") {
                    put(sid, prof.chatDisplayMode)
                }
            }
        },
    )
}
