package com.example.tinyavatar

/**
 * Autonomous Cognitive Chat Cadence.
 *
 * Defines how frequently the companion speaks or reflects on background activities.
 * Strictly zero raw Unicode emojis — uses vector `iconName` keys.
 */
enum class CognitiveChatFrequency(
    val key: String,
    val title: String,
    val subtitle: String,
    val intervalSeconds: Int,
    val iconName: String,
    val emoji: String = ""
) {
    ACTIVE(
        key = "ACTIVE",
        title = "Active",
        subtitle = "Lively & chatty companion (~2.5 mins).",
        intervalSeconds = 150,
        iconName = "tray_talk"
    ),
    BALANCED(
        key = "BALANCED",
        title = "Balanced",
        subtitle = "Thoughtful reflections (~5 mins).",
        intervalSeconds = 300,
        iconName = "sparkles"
    ),
    RELAXED(
        key = "RELAXED",
        title = "Relaxed",
        subtitle = "Speaks only periodically (~10 mins).",
        intervalSeconds = 600,
        iconName = "moon"
    ),
    MUTED(
        key = "MUTED",
        title = "Mute",
        subtitle = "Silent companion. Speaks only when prompted.",
        intervalSeconds = Int.MAX_VALUE,
        iconName = "minus"
    );

    companion object {
        fun fromKey(key: String?): CognitiveChatFrequency {
            if (key.isNullOrBlank()) return ACTIVE
            return entries.find { it.key.equals(key, ignoreCase = true) }
                ?: fromLegacyMuteLevel(key)
        }

        /**
         * Gracefully migrate legacy SharedPreferences string values from "companion_mute_level".
         */
        fun fromLegacyMuteLevel(legacyKey: String): CognitiveChatFrequency {
            return when (legacyKey.uppercase()) {
                "TALK_OFTEN" -> ACTIVE
                "TALK_RARELY" -> RELAXED
                "DONT_SHOW_BUBBLE" -> MUTED
                "HIDE_UNTIL_CLICKED" -> BALANCED
                "BUBBLE_ALWAYS" -> ACTIVE
                else -> ACTIVE
            }
        }
    }
}

/**
 * Visual Presentation Style for Companion Dialogue.
 *
 * Defaults to `COMPACT_BADGE` (Shell UI Rig L1a standalone `28x27.dp` vector notification bubble)
 * so background autonomous thoughts queue into `unreadCount` + L1a bubble first.
 */
enum class DialogueBubbleStyle(
    val key: String,
    val title: String,
    val subtitle: String,
    val iconName: String,
    val emoji: String = ""
) {
    COMPACT_BADGE(
        key = "COMPACT_BADGE",
        title = "Compact Notification Bubble",
        subtitle = "Sculpted L1a vector bubble with unread badge above companion's head.",
        iconName = "chat_unread"
    ),
    FLOATING_BALLOON(
        key = "FLOATING_BALLOON",
        title = "Direct Speech Modal",
        subtitle = "Minimal L2 speech modal with word-count auto-dismiss.",
        iconName = "tray_talk"
    ),
    HIDDEN(
        key = "HIDDEN",
        title = "Hide Chat Bubble",
        subtitle = "Completely hide overhead chat notification & speech bubbles.",
        iconName = "eye_off"
    );

    companion object {
        fun fromKey(key: String?): DialogueBubbleStyle {
            if (key.isNullOrBlank()) return COMPACT_BADGE
            return entries.find { it.key.equals(key, ignoreCase = true) }
                ?: fromLegacyMuteLevel(key)
        }

        fun fromLegacyMuteLevel(legacyKey: String): DialogueBubbleStyle {
            return when (legacyKey.trim().uppercase()) {
                "BUBBLE_ALWAYS", "SHOWCHATMESSAGE", "SHOW_CHAT_MESSAGE", "SHOW CHAT MESSAGE" -> FLOATING_BALLOON
                "HIDDEN", "HIDE_CHAT_BUBBLE", "HIDECHATBUBBLE", "HIDE BUBBLE", "HIDE CHAT BUBBLE" -> HIDDEN
                else -> COMPACT_BADGE
            }
        }
    }
}
