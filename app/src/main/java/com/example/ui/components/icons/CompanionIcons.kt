package com.example.ui.components.icons

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * GhostShell 2.0 — Unified Filled Minimal Vector Icon Dispatcher (`CompanionVectorIcon`).
 *
 * Delegates all workspace, pedestal, overlay HUD, and settings icons to `GhostShellFilledIcons`
 * (Heroicons v2.2.0 `24/solid` + Tabler Icons v3.50.0 `filled`), while preserving the multi-layer
 * canonical brand mark for `"logo"`.
 */
@Composable
fun CompanionVectorIcon(
    name: String,
    color: Color,
    modifier: Modifier = Modifier,
    size: Dp = 24.dp
) {
    Canvas(
        modifier = modifier.size(size)
    ) {
        val w = this.size.width
        val h = this.size.height
        fun fx(val100: Float) = (val100 / 100f) * w
        fun fy(val100: Float) = (val100 / 100f) * h

        val key = name.lowercase().trim()
        if (key == "logo_mark") {
            val targetSize = minOf(w, h) * 0.94f
            val scale = targetSize / GhostShellVectorPaths.VB_WIDTH
            val ox = (w - GhostShellVectorPaths.VB_WIDTH * scale) / 2f
            val oy = (h - GhostShellVectorPaths.VB_HEIGHT * scale) / 2f
            with(GhostShellVectorPaths) {
                drawFullMark(left = ox, top = oy, scale = scale)
            }
            return@Canvas
        }
        if (key == "logo") {
            drawRoundRect(
                color = Color(0xFF28292D),
                topLeft = Offset(fx(2f), fy(2f)),
                size = Size(fx(96f), fy(96f)),
                cornerRadius = CornerRadius(fx(24f), fy(24f))
            )
            val targetSize = minOf(w, h) * 0.72f
            val scale = targetSize / GhostShellVectorPaths.VB_WIDTH
            val ox = (w - GhostShellVectorPaths.VB_WIDTH * scale) / 2f
            val oy = (h - GhostShellVectorPaths.VB_HEIGHT * scale) / 2f
            with(GhostShellVectorPaths) {
                drawFullMark(left = ox, top = oy, scale = scale)
            }
            return@Canvas
        }

        val mappedIconKey = when (key) {
            "deploy" -> "deploy"
            "chat" -> "chat"
            "chat_unread" -> "chat_unread"
            "user", "profile" -> "user"
            "sliders" -> "sliders"
            "settings", "settings_gear" -> "settings"
            "gear" -> "settings"
            "traytalk", "tray_talk" -> "tray_talk"
            "hover_chat", "hoverchatbubble" -> "hover_chat"
            "trayvision", "tray_vision" -> "tray_vision"
            "traycontrols", "tray_controls" -> "tray_controls"
            "signature", "tray_sparkles" -> "signature"
            "size", "tray_scale" -> "size"
            "treat", "treat_meat", "meat" -> "treat_meat"
            "treat_coin", "coin" -> "treat_coin"
            "treat_cake", "cake" -> "treat_cake"
            "live_share", "screen_share", "tray_screen" -> "live_share"
            "clip_8s", "video_clip", "tray_video" -> "clip_8s"
            "visual_scan", "scan", "tray_scan" -> "visual_scan"
            "theme_palette", "palette" -> "theme_palette"
            "dismiss", "trash", "dismiss_trash" -> "dismiss_trash"
            "stop", "stop_square" -> "stop_square"
            "labs", "testing" -> "labs"
            "telemetry" -> "activity"
            "ghost" -> "ghost"
            "sidebar_expand" -> "sidebar_expand"
            "sidebar_collapse" -> "sidebar_collapse"
            "contrast" -> "contrast"
            "play" -> "play"
            "minus" -> "minus"
            "close" -> "close"
            "x_circle" -> "x_circle"
            "check" -> "check"
            "check_circle" -> "check_circle"
            "pencil", "edit" -> "pencil"
            "search" -> "search"
            "download" -> "download"
            "sort_pop_desc" -> "sort_pop_desc"
            "sort_pop_asc" -> "sort_pop_asc"
            "sort_new_desc" -> "sort_new_desc"
            "sort_new_asc" -> "sort_new_asc"
            "sort_az_asc" -> "sort_az_asc"
            "sort_az_desc" -> "sort_az_desc"
            "chevron_down" -> "chevron_down"
            "chevron_up" -> "chevron_up"
            "chevron_left" -> "chevron_left"
            "chevron_right" -> "chevron_right"
            "arrow_left" -> "arrow_left"
            "arrow_right" -> "arrow_right"
            "send", "arrow_up" -> "arrow_up"
            "reply" -> "reply"
            "copy" -> "copy"
            "expand" -> "expand"
            "collapse" -> "collapse"
            "recall", "power", "exit" -> "recall"
            "navigation", "center", "recenter" -> "center"
            "cpu", "memory" -> "cpu"
            "fps", "performance", "zap", "bolt" -> "zap"
            "snooze", "sleep", "moon", "dark_mode" -> "moon_star"
            "bell_off", "dnd", "do_not_disturb", "mute" -> "bell_off"
            "pin", "push_pin" -> "pin"
            "cycle", "refresh" -> "refresh"
            "theme", "sun", "wb_sunny", "light_mode" -> "sun"
            "eye", "vision", "vision_eye" -> "vision"
            "mic" -> "mic"
            "waveform" -> "waveform"
            "attach", "paperclip" -> "paperclip"
            "sparkle", "lighting", "living_light" -> "sparkles"
            "plus" -> "plus"
            "camera" -> "camera"
            "dashboard" -> "dashboard"
            "shield", "shield_check" -> "shield_check"
            "gauge" -> "gauge"
            else -> key
        }

        with(GhostShellFilledIcons) {
            drawFilledIcon(name = mappedIconKey, color = color)
        }
    }
}
