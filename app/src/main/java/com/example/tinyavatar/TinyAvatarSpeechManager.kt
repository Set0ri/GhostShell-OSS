package com.example.tinyavatar

import com.example.ui.components.overlay.OverlayGeometry
import kotlinx.coroutines.flow.MutableStateFlow
import kotlin.math.roundToInt

object TinyAvatarSpeechManager {

    /**
     * Dispatches companion speech according to canonical Shell UI Rig rules:
     *  - Total silence when `isSnoozed == true` or `muteLevel == MUTED`.
     *  - Autonomous background thoughts under default `COMPACT_BADGE` queue into `unreadCountFlow` + L1a vector bubble
     *    (unless L2/L5 conversation UI is already actively open).
     *  - User-initiated responses (or `FLOATING_BALLOON`) open L2 with word-count TTL `clamp(3.5 + 0.38 * words, 4.5, 12.0)s`.
     */
    fun saySomething(
        text: String,
        isAutonomous: Boolean = false,
        muteLevel: String,
        bubbleSpeechTextFlow: MutableStateFlow<String>,
        showBubbleFlow: MutableStateFlow<Boolean>,
        isBubbleCollapsedFlow: MutableStateFlow<Boolean>,
        bubbleStyle: DialogueBubbleStyle = DialogueBubbleStyle.COMPACT_BADGE,
        onSetSpeechTicks: (Int) -> Unit,
        shellId: String = "primary",
        isSnoozed: Boolean = false,
        isConversationOpen: Boolean = false,
        unreadCountFlow: MutableStateFlow<Int>? = null,
        onUnreadQueued: (() -> Unit)? = null,
        onSetSpeechTtlMs: ((Long) -> Unit)? = null,
        doNotDisturb: Boolean = false
    ) {
        if (isSnoozed || text.isBlank()) {
            return
        }

        if (doNotDisturb) {
            bubbleSpeechTextFlow.value = ""
            showBubbleFlow.value = false
            isBubbleCollapsedFlow.value = false
            unreadCountFlow?.value = 0
            return
        }

        if (bubbleStyle == DialogueBubbleStyle.HIDDEN && isAutonomous) {
            bubbleSpeechTextFlow.value = ""
            showBubbleFlow.value = false
            isBubbleCollapsedFlow.value = false
            unreadCountFlow?.value = 0
            return
        }

        val freq = CognitiveChatFrequency.fromKey(muteLevel)
        if (freq == CognitiveChatFrequency.MUTED) {
            bubbleSpeechTextFlow.value = ""
            showBubbleFlow.value = false
            isBubbleCollapsedFlow.value = false
            unreadCountFlow?.value = 0
            return
        }

        val permit = GhostShellEngineHub.worldAiDirector.tryAcquireSpeechPermit(
            shellId = shellId.ifBlank { "primary" },
            userInitiated = !isAutonomous
        )
        if (isAutonomous && !permit.permitted) {
            return
        }

        val ttlMs = OverlayGeometry.computeSpeechWordCountTtlMs(text)
        val legacyTicks = if (isAutonomous) 240 else 300

        val shouldQueueAsUnreadL1a = isAutonomous &&
            bubbleStyle == DialogueBubbleStyle.COMPACT_BADGE &&
            !isConversationOpen

        if (shouldQueueAsUnreadL1a) {
            bubbleSpeechTextFlow.value = text
            showBubbleFlow.value = false
            isBubbleCollapsedFlow.value = true
            if (unreadCountFlow != null) {
                unreadCountFlow.value = (unreadCountFlow.value + 1).coerceAtMost(OverlayGeometry.MAX_UNREAD_PER_SHELL)
            }
            onUnreadQueued?.invoke()
        } else {
            bubbleSpeechTextFlow.value = text
            showBubbleFlow.value = true
            isBubbleCollapsedFlow.value = false
            unreadCountFlow?.value = 0
            onSetSpeechTicks(legacyTicks)
            onSetSpeechTtlMs?.invoke(ttlMs)
        }
    }
}
