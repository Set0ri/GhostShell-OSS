package com.ghostnshell.motion

import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import androidx.core.graphics.PathParser
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/** Draws one interaction in a 24-unit SVG viewBox on either Android renderer. */
internal class ShellIconMotion(name: String, filledPath: String? = null) {
    // Compose Material vectors, filled SVG paths and the overlay drawables
    // use different names for the same actions.
    private val key = when (name) {
        "ChatBubble" -> "chat"
        "ChevronLeft", "KeyboardArrowLeft" -> "chevron_left"
        "ChevronRight", "KeyboardArrowRight" -> "chevron_right"
        "ExpandMore" -> "chevron_down"
        "ExpandLess" -> "chevron_up"
        "GridView" -> "dashboard"
        "ViewList" -> "sliders"
        "Add" -> "plus"
        "ShoppingBag" -> "Checkroom"
        "PhotoLibrary", "Screenshot" -> "camera"
        "ArrowUpward" -> "send"
        "GraphicEq", "BarChart" -> "activity"
        "AlternateEmail" -> "at_sign"
        "Undo" -> "reply"
        "MoreHoriz" -> "chat"
        "CloseFullscreen" -> "collapse"
        "Bedtime", "NightsStay" -> "moon"
        "Celebration", "Spa", "Landscape" -> "sparkles"
        "vision" -> "eye"
        "Mic" -> "mic"
        "CameraAlt" -> "camera"
        "AttachFile", "paperclip" -> "clip"
        "ScreenShare" -> "screenshare"
        "Videocam" -> "video"
        "PushPin" -> "pin"
        "moon_star", "Snooze" -> "snooze"
        "AutoAwesome" -> "sparkles"
        "Palette" -> "palette"
        "Fastfood" -> "treat"
        "CenterFocusStrong" -> "center"
        "Delete", "dismiss_trash" -> "dismiss"
        "recall" -> "power"
        "KeyboardArrowDown" -> "chevron_down"
        "ArrowBack" -> "arrow_left"
        "ArrowForward" -> "arrow_right"
        "AddCircle" -> "plus"
        "Clear", "Close" -> "close"
        "Cancel" -> "x_circle"
        "Check" -> "check"
        "CheckCircle" -> "check_circle"
        "ContentCopy" -> "copy"
        "CloudDownload" -> "download"
        "GridOn" -> "dashboard"
        "Layers" -> "deploy"
        "LightMode" -> "sun"
        "Memory" -> "cpu"
        "PlayArrow" -> "play"
        "Refresh" -> "refresh"
        "Science" -> "labs"
        "Search" -> "search"
        "Send" -> "send_right"
        "arrow_up" -> "send"
        "Speed" -> "gauge"
        "Bolt" -> "zap"
        "Stop", "StopCircle", "stop_square" -> "stop"
        "Tune" -> "sliders"
        else -> name
    }
    val hoverOnly = key == "eye" || key == "tray_vision"

    companion object {
        const val DURATION_MS = 650
        const val LIVE_PERIOD_MS = 1200
        private val sparkTrail = PathParser.createPathFromPathData("M2 21L7 16M6 22L9 19")
        private val tick = PathParser.createPathFromPathData("M5 12L10 17L19 7")
        private val glint = PathParser.createPathFromPathData("M0 -4Q.4 -.4 4 0Q.4 .4 0 4Q-.4 .4 -4 0Q-.4 -.4 0 -4Z")
        private val sleep = PathParser.createPathFromPathData("M14 5h5l-5 5h5M19 1h4l-4 4h4")
        private val impact = PathParser.createPathFromPathData("M9 20L5 18M15 20L19 18")
        private val upload = PathParser.createPathFromPathData("M8 5L12 2L16 5")

        // Both renderers use these offsets for the moving details of their own glyphs.
        fun dotLift(t: Float, index: Int) = beat(t, .25f * index, .5f)
        fun blink(t: Float): Float {
            val close = beat(t, 0f, .65f)
            return close * close
        }
        private fun beat(t: Float, start: Float, duration: Float): Float {
            val p = (t - start) / duration
            return if (p <= 0f || p >= 1f) 0f else sin(PI * p).toFloat()
        }
    }

    private val chat = filledPath?.takeIf { key == "tray_talk" && "ZM8.3 10" in it }?.let {
        PathParser.createPathFromPathData(it.substringBefore("ZM8.3 10") + "Z")
    }
    private val eye = filledPath?.takeIf { key == "tray_vision" && "Zm0 10.8" in it }?.let {
        Eye(it.substringBefore("Zm0 10.8") + "Z")
    }

    // Match the tray SVG's smiling lid while keeping the iris centered.
    private class Eye(outline: String) {
        private val open = PathParser.createNodesFromPathData(outline)
        private val closed = PathParser.createNodesFromPathData(
            "M12 9C8.2 9 5 10.6 3 13a1.4 1.4 0 0 0 2.1 1.85C7.1 12.8 9.2 11.8 12 11.8" +
                "s4.9 1 6.9 3.05a1.4 1.4 0 0 0 2.1-1.85C19 10.6 15.8 9 12 9Z"
        )
        private val lid = PathParser.deepCopyNodes(open)

        fun shape(path: Path, close: Float) {
            path.rewind()
            PathParser.interpolatePathDataNodes(lid, close, open, closed)
            PathParser.nodesToPath(lid, path)
            path.fillType = Path.FillType.EVEN_ODD
            val y = 12f - 1.6f * close
            val ring = 3.8f * (1f - close)
            val pupil = 2f * (1f - close)
            path.addOval(8.2f + .8f * close, y - ring, 15.8f - .8f * close, y + ring, Path.Direction.CW)
            path.addOval(10f + .4f * close, y - pupil, 14f - .4f * close, y + pupil, Path.Direction.CW)
        }
    }
    private val cutouts = Path()
    private val ink = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        strokeWidth = 1.5f
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }

    private fun drawWave(canvas: Canvas, swing: Float) {
        for (i in 0..3) {
            val x = if (i < 2) 2f + i * 3 else 19f + (i - 2) * 3
            val h = 2 + (if (i % 2 == 0) swing else -swing) * 1.5f
            canvas.drawLine(x, 9 - h, x, 9 + h, ink)
        }
    }

    // Animate just the status detail. Leave the control's silhouette still.
    fun drawLive(canvas: Canvas, size: Float, color: Int, t: Float) {
        val saved = canvas.save()
        canvas.scale(size / 24f, size / 24f)
        ink.style = Paint.Style.STROKE
        ink.color = color
        val pulse = beat(t, 0f, 1f)
        when (key) {
            "mic" -> drawWave(canvas, sin(2 * PI * t).toFloat())
            "screenshare", "live_share" -> {
                ink.alpha = (ink.alpha * pulse).toInt()
                canvas.translate(0f, 2f - 3f * t)
                canvas.drawPath(upload, ink)
            }
            "video", "clip_8s" -> {
                ink.style = Paint.Style.FILL
                ink.color = 0xFFFF656E.toInt()
                ink.alpha = 255 - (145 * pulse).toInt()
                canvas.drawCircle(19f, 4f, 2.5f, ink)
            }
        }
        canvas.restoreToCount(saved)
    }

    fun draw(canvas: Canvas, size: Float, color: Int, t: Float, drawOriginal: () -> Unit) {
        if (size <= 0f || t <= 0f || t >= 1f) {
            drawOriginal()
            return
        }
        val unit = size / 24f
        val rise = beat(t, 0f, 1f)
        val swing = sin(2 * PI * t).toFloat()
        val flash = beat(t, .12f, .66f)
        val base = canvas.save()
        canvas.scale(unit, unit)
        val art = canvas.save()
        when (key) {
            "chat", "tray_talk" -> canvas.scale(1 + .06f * swing, 1 - .09f * swing, 12f, 12f)
            "settings", "tray_controls" -> canvas.rotate(90f * t - 15f * swing, 12f, 12f)
            "mic" -> canvas.translate(0f, -1.3f * swing)
            "camera" -> canvas.scale(1 - .17f * flash, 1 - .17f * flash, 12f, 12f)
            "clip", "attach" -> canvas.rotate(20 * swing, 15f, 6f)
            "screenshare", "live_share" -> canvas.translate(0f, 1.8f * swing)
            "video", "clip_8s" -> canvas.rotate(-12 * swing, 8f, 12f)
            "scan", "visual_scan" -> canvas.scale(1 - .16f * rise, 1 - .16f * rise, 12f, 12f)
            "signature" -> canvas.rotate(22 * swing, 12f, 12f)
            "pin" -> canvas.translate(0f, -3 * beat(t, 0f, .45f) + beat(t, .45f, .3f))
            "moon", "snooze" -> canvas.rotate(-20 * swing, 12f, 17f)
            "size_scale", "size" -> canvas.scale(1 - .22f * swing, 1 - .22f * swing, 4f, 20f)
            "spark", "sparkle" -> canvas.rotate(90 * t, 12f, 12f)
            "palette", "theme_palette" -> canvas.rotate(-15 * swing, 12f, 12f)
            "treat_coin" -> canvas.scale(cos(2 * PI * t).toFloat(), 1f, 12f, 12f)
            "treat_cake" -> canvas.scale(1 + .09f * swing, 1 - .18f * swing, 12f, 20f)
            "treat", "treat_meat" -> {
                canvas.translate(0f, -2 * rise)
                canvas.rotate(-16 * swing, 12f, 12f)
            }
            "center" -> canvas.rotate(-18 * swing, 12f, 12f)
            "dismiss" -> canvas.rotate(-14 * swing, 12f, 20f)
            "power" -> canvas.scale(1 - .2f * swing, 1 - .2f * swing, 12f, 12f)
            "chevron_down" -> canvas.translate(0f, 3 * rise)
            "plus" -> canvas.rotate(90 * t - 20 * swing, 12f, 12f)
            "close" -> canvas.rotate(-90 * t, 12f, 12f)
            "slash" -> canvas.rotate(22 * swing, 12f, 12f)
            "at_sign" -> canvas.rotate(-30 * swing, 12f, 12f)
            "send" -> canvas.translate(0f, -3 * rise + 2 * swing)
            "send_right" -> canvas.translate(3 * rise - 2 * swing, 0f)
            "reply", "reply_left" -> canvas.translate(2 * swing, -rise)
            "hover_chat", "notif_bubble" -> {
                canvas.translate(0f, -2 * rise)
                canvas.rotate(-9 * swing, 12f, 20f)
            }
            "shield_check" -> canvas.translate(0f, -2 * swing)
            "gauge" -> canvas.rotate(-24 * swing, 12f, 14f)
            "zap" -> canvas.translate(swing, -2 * swing)
            "deploy" -> canvas.translate(0f, 1.6f * swing - 1.3f * rise)
            "chevron_up" -> canvas.translate(0f, -3 * rise)
            "arrow_left", "chevron_left" -> canvas.translate(-3 * rise + swing, 0f)
            "arrow_right", "chevron_right" -> canvas.translate(3 * rise - swing, 0f)
            "sidebar_expand" -> canvas.scale(1 + .16f * rise, 1f, 3f, 12f)
            "sidebar_collapse" -> canvas.scale(1 - .25f * rise, 1f, 3f, 12f)
            "sliders" -> canvas.scale(1 - .19f * swing, 1f, 12f, 12f)
            "expand" -> canvas.scale(1 - .22f * swing, 1 - .22f * swing, 12f, 12f)
            "collapse" -> canvas.scale(1 - .28f * rise, 1 - .28f * rise, 12f, 12f)
            "search" -> {
                canvas.translate(-1.5f * swing, -rise)
                canvas.scale(1 + .1f * rise, 1 + .1f * rise, 10f, 10f)
            }
            "user", "Groups" -> canvas.rotate(10 * swing, 12f, 21f)
            "check", "check_circle" -> canvas.scale(1 - .18f * swing, 1 + .08f * swing, 12f, 12f)
            "x_circle" -> canvas.rotate(-18 * swing, 12f, 12f)
            "minus" -> canvas.translate(0f, 3 * swing)
            "sun" -> canvas.rotate(45 * t, 12f, 12f)
            "contrast" -> canvas.scale(cos(2 * PI * t).toFloat(), 1f, 12f, 12f)
            "sparkles", "AutoFixHigh" -> canvas.rotate(19 * swing, 12f, 12f)
            "ghost", "logo", "logo_mark" -> {
                canvas.translate(1.5f * swing, -2 * rise)
                canvas.rotate(7 * swing, 12f, 18f)
            }
            "pencil" -> canvas.translate(-2 * swing, -2 * beat(t, .3f, .5f))
            "copy" -> canvas.translate(2 * rise, -1.8f * rise)
            "chat_unread" -> canvas.rotate(-10 * swing, 12f, 18f)
            "Notification", "Notifications", "bell_off" -> canvas.rotate(21 * sin(4 * PI * t).toFloat() * rise, 12f, 4f)
            "download" -> canvas.translate(0f, 2.5f * rise - 1.5f * swing)
            "FileUpload", "UploadFile" -> canvas.translate(0f, -2.5f * rise + 1.5f * swing)
            "sort_new_asc", "sort_pop_asc", "sort_az_asc" -> canvas.translate(0f, -2 * swing)
            "sort_new_desc", "sort_pop_desc", "sort_az_desc" -> canvas.translate(0f, 2 * swing)
            "play" -> canvas.translate(2.7f * rise - swing, 0f)
            "FastForward" -> canvas.translate(3 * beat(t, 0f, .5f) + 2 * beat(t, .5f, .5f), 0f)
            "refresh", "Sync" -> canvas.rotate(360 * t, 12f, 12f)
            "SwapVert" -> canvas.rotate(180 * t, 12f, 12f)
            "labs" -> canvas.rotate(-14 * swing, 12f, 18f)
            "cpu", "DeveloperMode" -> canvas.scale(1 - .16f * flash, 1 - .16f * flash, 12f, 12f)
            "waveform", "activity" -> canvas.scale(1f, 1 + .23f * swing, 12f, 12f)
            "dashboard" -> canvas.rotate(90 * t - 9 * swing, 12f, 12f)
            "RocketLaunch" -> canvas.translate(2 * rise - swing, -2 * rise + swing)
            "Checkroom" -> canvas.rotate(16 * swing, 12f, 5f)
            "Favorite" -> {
                val pulse = 1 + .14f * beat(t, .04f, .35f) + .09f * beat(t, .44f, .42f)
                canvas.scale(pulse, pulse, 12f, 12f)
            }
            "DeleteSweep" -> canvas.translate(3 * swing, 0f)
            "Key", "LockOpen" -> canvas.rotate(-32 * rise, 9f, 12f)
            "Extension" -> canvas.rotate(13 * swing, 8f, 16f)
            "Warning", "BugReport" -> canvas.translate(1.6f * sin(6 * PI * t).toFloat() * rise, 0f)
            "TouchApp" -> canvas.translate(0f, -2 * flash)
            "Save" -> canvas.scale(1 + .07f * swing, 1 - .15f * swing, 12f, 21f)
            "Savings" -> canvas.translate(0f, -2 * beat(t, .25f, .55f))
            "Wallpaper" -> canvas.scale(1 + .09f * rise, 1 + .09f * rise, 12f, 12f)
            "stop" -> canvas.scale(1 - .3f * flash, 1 - .3f * flash, 12f, 12f)
        }
        ink.color = color
        ink.style = Paint.Style.FILL
        if (eye != null) {
            eye.shape(cutouts, blink(t))
            canvas.drawPath(cutouts, ink)
        } else if (chat != null) {
            cutouts.set(chat)
            cutouts.fillType = Path.FillType.EVEN_ODD
            for (i in 0..2) cutouts.addCircle(8.3f + 3.7f * i, 11.15f - 2.8f * dotLift(t, i), 1.15f, Path.Direction.CW)
            canvas.drawPath(cutouts, ink)
        } else {
            canvas.scale(1 / unit, 1 / unit)
            drawOriginal()
        }
        canvas.restoreToCount(art)
        ink.alpha = (ink.alpha * rise).toInt()
        ink.style = Paint.Style.STROKE
        when (key) {
            "check", "check_circle" -> canvas.drawPath(tick, ink)
            "RocketLaunch" -> canvas.drawPath(sparkTrail, ink)
            "TouchApp" -> canvas.drawCircle(10f, 7f, 6 * t, ink)
            "labs" -> {
                ink.style = Paint.Style.FILL
                canvas.drawCircle(9f, 9 - 6 * t, 1.3f, ink)
                canvas.drawCircle(15f, 6 - 3 * t, .9f, ink)
            }
            "scan", "visual_scan" -> canvas.drawLine(3f, 5 + 14 * t, 21f, 5 + 14 * t, ink)
            "pin" -> canvas.drawPath(impact, ink)
            "moon", "snooze" -> canvas.drawPath(sleep, ink)
            "screenshare", "live_share" -> canvas.drawPath(upload, ink)
            "center" -> canvas.drawCircle(12f, 12f, 3 + 9 * t, ink)
            "mic" -> drawWave(canvas, swing)
            "theme_palette", "palette" -> {
                ink.style = Paint.Style.FILL
                for (i in 0..2) {
                    val pigment = when (i) {
                        0 -> 0xFA7C83
                        1 -> 0xFFBE45
                        else -> 0x40C9BE
                    }
                    ink.color = (ink.alpha shl 24) or pigment
                    canvas.drawCircle(6f + 6 * i, 8 - 5 * dotLift(t, i), 1.9f, ink)
                }
            }
            "eye", "tray_vision" -> {
                ink.style = Paint.Style.FILL
                ink.color = (ink.alpha shl 24) or 0xFFB66E
                canvas.translate(19.5f, 5f)
                canvas.rotate(100 * t)
                canvas.scale(.85f * flash, .85f * flash)
                canvas.drawPath(glint, ink)
            }
            "camera", "signature", "treat_coin", "sparkles", "AutoFixHigh", "chat_unread", "copy" -> {
                ink.style = Paint.Style.FILL
                canvas.translate(18f, 5f)
                canvas.rotate(100 * t)
                canvas.scale(flash, flash)
                canvas.drawPath(glint, ink)
            }
        }
        canvas.restoreToCount(base)
    }
}
