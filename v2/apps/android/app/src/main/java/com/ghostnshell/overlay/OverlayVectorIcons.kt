package com.ghostnshell.overlay

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import com.ghostnshell.ui.GhostShellVectorPaths
import kotlin.math.cos
import kotlin.math.sin

/**
 * Pure Vector Canvas Drawables & Borderless Matte-Velvet Liquid-Glass Surface Builders (`OverlayVectorIcons.kt`).
 * Guarantees ZERO raw Unicode emojis and ZERO borders (`0.dp`) across all `WindowManager` overlay views.
 */
object OverlayVectorIcons {

    // Canonical 2.0 Matte-Velvet ~80% Alpha Surface Tokens (Zero Borders)
    val DARK_SURFACE: Int = Color.argb(204, 18, 24, 40)     // ~80% alpha matte-velvet
    val DARK_SPINE: Int = Color.argb(220, 14, 19, 32)       // ~86% alpha darker vertical spine
    val DARK_DRAWER: Int = Color.argb(199, 24, 32, 52)      // ~78% alpha lighter outward drawer
    val LIGHT_SURFACE: Int = Color.argb(214, 248, 250, 252) // ~84% alpha light matte-velvet
    val LIGHT_SPINE: Int = Color.argb(224, 241, 245, 249)   // ~88% alpha light spine
    val LIGHT_DRAWER: Int = Color.argb(209, 255, 255, 255)  // ~82% alpha light drawer

    val ACCENT_INDIGO: Int = Color.rgb(99, 102, 241)
    val EMERALD_BADGE: Int = Color.rgb(16, 185, 129)
    val DANGER_RED: Int = Color.rgb(239, 68, 68)

    enum class Glyph {
        LOGO,
        SPARK,
        SIGNATURE,
        BELL,
        NOTIF_BUBBLE,
        MIC,
        CLIP,
        CAMERA,
        VIDEO,
        SCREENSHARE,
        SCAN,
        CHAT,
        REPLY_LEFT,
        CENTER,
        PIN,
        MOON,
        PALETTE,
        LOTUS,
        TREAT,
        SIZE_SCALE,
        PLAY,
        CLOSE,
        SETTINGS,
        GAUGE,
        WAVE,
        STATS,
        POWER,
        SEND,
        STOP,
        EYE,
        BOLT,
        CHEVRON_DOWN,
        PLUS,
        SLASH,
        AT_SIGN,
    }

    data class NotificationBubblePalette(
        val themeId: String,
        val isLight: Boolean,
        val fillTopArgb: Int,
        val fillBottomArgb: Int,
        val dotInkArgb: Int,
        val pulseRgb: Int,
        val shadowArgb: Int,
    )

    private fun packArgb(a: Int, r: Int, g: Int, b: Int): Int =
        ((a and 0xFF) shl 24) or ((r and 0xFF) shl 16) or ((g and 0xFF) shl 8) or (b and 0xFF)

    fun isLightThemeName(themeName: String?): Boolean {
        val low = themeName?.trim()?.lowercase().orEmpty()
        return low == "googlelight" || low == "google_light" || low == "light"
    }

    /**
     * Resolves 1:1 theme-harmonized L1a notification bubble surface gradient, 3-dot ink,
     * pulse ring RGB, and ambient borderless shadow across all 8 canonical 2.0 themes.
     */
    fun resolveNotificationBubblePalette(themeName: String?): NotificationBubblePalette {
        val norm = themeName?.trim()?.lowercase()?.replace(" ", "_") ?: "obsidian"
        return when (norm) {
            "googlelight", "google_light", "light" -> NotificationBubblePalette(
                themeId = "GoogleLight",
                isLight = true,
                fillTopArgb = packArgb(250, 0xFF, 0xFF, 0xFF),
                fillBottomArgb = packArgb(246, 0xE8, 0xEE, 0xF9),
                dotInkArgb = packArgb(255, 0x0F, 0x17, 0x2A),
                pulseRgb = packArgb(255, 0x25, 0x63, 0xEB),
                shadowArgb = packArgb(56, 0x0F, 0x17, 0x2A),
            )
            "aurora" -> NotificationBubblePalette(
                themeId = "Aurora",
                isLight = false,
                fillTopArgb = packArgb(246, 0x15, 0x42, 0x4E),
                fillBottomArgb = packArgb(246, 0x0C, 0x28, 0x30),
                dotInkArgb = packArgb(255, 0xEC, 0xFE, 0xFF),
                pulseRgb = packArgb(255, 0x2D, 0xD4, 0xBF),
                shadowArgb = packArgb(96, 0x02, 0x0C, 0x10),
            )
            "sakura" -> NotificationBubblePalette(
                themeId = "Sakura",
                isLight = false,
                fillTopArgb = packArgb(246, 0x46, 0x1D, 0x3A),
                fillBottomArgb = packArgb(246, 0x2B, 0x10, 0x24),
                dotInkArgb = packArgb(255, 0xFD, 0xF2, 0xF8),
                pulseRgb = packArgb(255, 0xF4, 0x72, 0xB6),
                shadowArgb = packArgb(96, 0x10, 0x04, 0x0D),
            )
            "solaris" -> NotificationBubblePalette(
                themeId = "Solaris",
                isLight = false,
                fillTopArgb = packArgb(246, 0x46, 0x31, 0x13),
                fillBottomArgb = packArgb(246, 0x2B, 0x1D, 0x0A),
                dotInkArgb = packArgb(255, 0xFE, 0xF3, 0xC7),
                pulseRgb = packArgb(255, 0xFB, 0xBF, 0x24),
                shadowArgb = packArgb(96, 0x0F, 0x09, 0x02),
            )
            "cyber", "neon" -> NotificationBubblePalette(
                themeId = "Cyber",
                isLight = false,
                fillTopArgb = packArgb(246, 0x29, 0x1A, 0x58),
                fillBottomArgb = packArgb(246, 0x17, 0x0E, 0x36),
                dotInkArgb = packArgb(255, 0x67, 0xE8, 0xF9),
                pulseRgb = packArgb(255, 0x22, 0xD3, 0xEE),
                shadowArgb = packArgb(100, 0x05, 0x03, 0x10),
            )
            "catppuccin", "catppuccin_mocha" -> NotificationBubblePalette(
                themeId = "Catppuccin",
                isLight = false,
                fillTopArgb = packArgb(246, 0x3B, 0x3C, 0x56),
                fillBottomArgb = packArgb(246, 0x26, 0x27, 0x3A),
                dotInkArgb = packArgb(255, 0xCD, 0xD6, 0xF4),
                pulseRgb = packArgb(255, 0xCB, 0xA6, 0xF7),
                shadowArgb = packArgb(96, 0x11, 0x11, 0x1B),
            )
            "darkglass", "dark_glass" -> NotificationBubblePalette(
                themeId = "DarkGlass",
                isLight = false,
                fillTopArgb = packArgb(246, 0x1F, 0x30, 0x4D),
                fillBottomArgb = packArgb(246, 0x12, 0x1D, 0x31),
                dotInkArgb = packArgb(255, 0xF0, 0xF9, 0xFF),
                pulseRgb = packArgb(255, 0x38, 0xBD, 0xF8),
                shadowArgb = packArgb(98, 0x02, 0x08, 0x17),
            )
            else -> NotificationBubblePalette(
                themeId = "Obsidian",
                isLight = false,
                fillTopArgb = packArgb(246, 0x24, 0x30, 0x4C),
                fillBottomArgb = packArgb(246, 0x15, 0x1E, 0x32),
                dotInkArgb = packArgb(255, 0xF8, 0xFA, 0xFC),
                pulseRgb = packArgb(255, 0x81, 0x8C, 0xF8),
                shadowArgb = packArgb(98, 0x02, 0x06, 0x12),
            )
        }
    }

    fun formatCompactBadgeCount(count: Int): String = when {
        count <= 0 -> ""
        count > 9 -> "9+"
        else -> count.toString()
    }

    fun glassCardBackground(fillArgb: Int, cornerPx: Float): GradientDrawable =
        GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = cornerPx
            setColor(fillArgb)
        }

    fun sidedRoundedBackground(fillArgb: Int, leftRadiusPx: Float, rightRadiusPx: Float): GradientDrawable =
        GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadii = floatArrayOf(
                leftRadiusPx, leftRadiusPx,
                rightRadiusPx, rightRadiusPx,
                rightRadiusPx, rightRadiusPx,
                leftRadiusPx, leftRadiusPx,
            )
            setColor(fillArgb)
        }

    fun circleBackground(fillArgb: Int): GradientDrawable =
        GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(fillArgb)
        }

    fun icon(glyph: Glyph, tintArgb: Int = Color.rgb(241, 245, 249), sizePx: Int = 44): Drawable =
        object : Drawable() {
            private val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = tintArgb
                style = Paint.Style.STROKE
                strokeWidth = (sizePx * 0.088f).coerceAtLeast(2.1f)
                strokeCap = Paint.Cap.ROUND
                strokeJoin = Paint.Join.ROUND
            }
            private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = tintArgb
                style = Paint.Style.FILL
            }

            override fun getIntrinsicWidth(): Int = sizePx
            override fun getIntrinsicHeight(): Int = sizePx

            override fun draw(canvas: Canvas) {
                val b = bounds
                val cx = b.exactCenterX()
                val cy = b.exactCenterY()
                val r = (minOf(b.width(), b.height()).takeIf { it > 0 } ?: sizePx) * 0.35f
                when (glyph) {
                    Glyph.LOGO -> {
                        val targetSize = (minOf(b.width(), b.height()).takeIf { it > 0 } ?: sizePx) * 0.78f
                        GhostShellVectorPaths.drawFullMarkNative(canvas, cx, cy, targetSize)
                    }
                    Glyph.SPARK -> {
                        val p = Path().apply {
                            moveTo(cx, cy - r)
                            quadTo(cx, cy, cx + r, cy)
                            quadTo(cx, cy, cx, cy + r)
                            quadTo(cx, cy, cx - r, cy)
                            quadTo(cx, cy, cx, cy - r)
                            close()
                        }
                        canvas.drawPath(p, fill)
                    }
                    Glyph.SIGNATURE -> {
                        val mainStar = Path().apply {
                            val mr = r * 0.88f
                            moveTo(cx - r * 0.1f, cy - mr)
                            quadTo(cx - r * 0.1f, cy + r * 0.05f, cx + mr - r * 0.1f, cy + r * 0.05f)
                            quadTo(cx - r * 0.1f, cy + r * 0.05f, cx - r * 0.1f, cy + mr)
                            quadTo(cx - r * 0.1f, cy + r * 0.05f, cx - mr - r * 0.1f, cy + r * 0.05f)
                            quadTo(cx - r * 0.1f, cy + r * 0.05f, cx - r * 0.1f, cy - mr)
                            close()
                        }
                        canvas.drawPath(mainStar, stroke)
                        val sx = cx + r * 0.58f
                        val sy = cy - r * 0.58f
                        val sr = r * 0.28f
                        canvas.drawLine(sx, sy - sr, sx, sy + sr, stroke)
                        canvas.drawLine(sx - sr, sy, sx + sr, sy, stroke)
                    }
                    Glyph.BELL -> {
                        canvas.drawArc(RectF(cx - r * 0.75f, cy - r * 0.8f, cx + r * 0.75f, cy + r * 0.5f), 180f, 180f, false, stroke)
                        canvas.drawLine(cx - r * 0.9f, cy + r * 0.45f, cx + r * 0.9f, cy + r * 0.45f, stroke)
                        canvas.drawCircle(cx, cy + r * 0.78f, r * 0.18f, fill)
                    }
                    Glyph.NOTIF_BUBBLE -> {
                        val rect = RectF(cx - r * 0.92f, cy - r * 0.82f, cx + r * 0.92f, cy + r * 0.52f)
                        val dotY = cy - r * 0.15f
                        val dotR = r * 0.145f
                        val p = Path().apply {
                            fillType = Path.FillType.EVEN_ODD
                            addRoundRect(rect, r * 0.58f, r * 0.58f, Path.Direction.CW)
                            moveTo(cx - r * 0.42f, cy + r * 0.44f)
                            lineTo(cx - r * 0.76f, cy + r * 0.90f)
                            lineTo(cx - r * 0.05f, cy + r * 0.48f)
                            close()
                            addCircle(cx - r * 0.44f, dotY, dotR, Path.Direction.CCW)
                            addCircle(cx, dotY, dotR, Path.Direction.CCW)
                            addCircle(cx + r * 0.44f, dotY, dotR, Path.Direction.CCW)
                        }
                        canvas.drawPath(p, fill)
                    }
                    Glyph.MIC -> {
                        canvas.drawRoundRect(RectF(cx - r * 0.38f, cy - r * 0.9f, cx + r * 0.38f, cy + r * 0.15f), r * 0.38f, r * 0.38f, stroke)
                        canvas.drawArc(RectF(cx - r * 0.72f, cy - r * 0.35f, cx + r * 0.72f, cy + r * 0.55f), 0f, 180f, false, stroke)
                        canvas.drawLine(cx, cy + r * 0.55f, cx, cy + r * 0.92f, stroke)
                    }
                    Glyph.CLIP -> {
                        val p = Path().apply {
                            addArc(RectF(cx - r * 0.56f, cy - r * 0.88f, cx + r * 0.56f, cy - r * 0.12f), 180f, 180f)
                            lineTo(cx + r * 0.56f, cy + r * 0.46f)
                            arcTo(RectF(cx - r * 0.36f, cy + r * 0.02f, cx + r * 0.56f, cy + r * 0.90f), 0f, 180f)
                            lineTo(cx - r * 0.36f, cy - r * 0.34f)
                            arcTo(RectF(cx - r * 0.36f, cy - r * 0.58f, cx + r * 0.18f, cy - r * 0.06f), 180f, 180f)
                            lineTo(cx + r * 0.18f, cy + r * 0.40f)
                        }
                        canvas.drawPath(p, stroke)
                    }
                    Glyph.CAMERA -> {
                        canvas.drawRoundRect(RectF(cx - r * 0.9f, cy - r * 0.55f, cx + r * 0.9f, cy + r * 0.75f), r * 0.25f, r * 0.25f, stroke)
                        canvas.drawCircle(cx, cy + r * 0.1f, r * 0.34f, stroke)
                    }
                    Glyph.VIDEO -> {
                        canvas.drawRoundRect(RectF(cx - r * 0.95f, cy - r * 0.55f, cx + r * 0.35f, cy + r * 0.55f), r * 0.22f, r * 0.22f, stroke)
                        val p = Path().apply {
                            moveTo(cx + r * 0.38f, cy - r * 0.2f)
                            lineTo(cx + r * 0.95f, cy - r * 0.5f)
                            lineTo(cx + r * 0.95f, cy + r * 0.5f)
                            lineTo(cx + r * 0.38f, cy + r * 0.2f)
                            close()
                        }
                        canvas.drawPath(p, stroke)
                    }
                    Glyph.SCREENSHARE -> {
                        canvas.drawRoundRect(RectF(cx - r * 0.95f, cy - r * 0.7f, cx + r * 0.95f, cy + r * 0.5f), r * 0.2f, r * 0.2f, stroke)
                        canvas.drawLine(cx - r * 0.45f, cy + r * 0.82f, cx + r * 0.45f, cy + r * 0.82f, stroke)
                    }
                    Glyph.SCAN -> {
                        val bLen = r * 0.42f
                        val e = r * 0.88f
                        // 4 viewfinder corner brackets
                        canvas.drawLine(cx - e, cy - e + bLen, cx - e, cy - e, stroke)
                        canvas.drawLine(cx - e, cy - e, cx - e + bLen, cy - e, stroke)
                        canvas.drawLine(cx + e - bLen, cy - e, cx + e, cy - e, stroke)
                        canvas.drawLine(cx + e, cy - e, cx + e, cy - e + bLen, stroke)
                        canvas.drawLine(cx - e, cy + e - bLen, cx - e, cy + e, stroke)
                        canvas.drawLine(cx - e, cy + e, cx - e + bLen, cy + e, stroke)
                        canvas.drawLine(cx + e - bLen, cy + e, cx + e, cy + e, stroke)
                        canvas.drawLine(cx + e, cy + e - bLen, cx + e, cy + e, stroke)
                        // Center sparkle
                        val sr = r * 0.34f
                        val sp = Path().apply {
                            moveTo(cx, cy - sr)
                            quadTo(cx, cy, cx + sr, cy)
                            quadTo(cx, cy, cx, cy + sr)
                            quadTo(cx, cy, cx - sr, cy)
                            quadTo(cx, cy, cx, cy - sr)
                            close()
                        }
                        canvas.drawPath(sp, fill)
                    }
                    Glyph.CHAT -> {
                        val p = Path().apply {
                            addRoundRect(RectF(cx - r * 0.90f, cy - r * 0.78f, cx + r * 0.90f, cy + r * 0.48f), r * 0.36f, r * 0.36f, Path.Direction.CW)
                        }
                        canvas.drawPath(p, stroke)
                        canvas.drawLine(cx - r * 0.42f, cy + r * 0.48f, cx - r * 0.68f, cy + r * 0.86f, stroke)
                        canvas.drawLine(cx - r * 0.68f, cy + r * 0.86f, cx - r * 0.12f, cy + r * 0.48f, stroke)
                        val dotY = cy - r * 0.15f
                        val dotR = r * 0.125f
                        canvas.drawCircle(cx - r * 0.42f, dotY, dotR, fill)
                        canvas.drawCircle(cx, dotY, dotR, fill)
                        canvas.drawCircle(cx + r * 0.42f, dotY, dotR, fill)
                    }
                    Glyph.REPLY_LEFT -> {
                        // Crisp curved leftward reply arrow (↩)
                        canvas.drawLine(cx - r * 0.72f, cy - r * 0.16f, cx + r * 0.32f, cy - r * 0.16f, stroke)
                        canvas.drawArc(RectF(cx - r * 0.08f, cy - r * 0.16f, cx + r * 0.82f, cy + r * 0.74f), 270f, 180f, false, stroke)
                        canvas.drawLine(cx - r * 0.32f, cy - r * 0.56f, cx - r * 0.76f, cy - r * 0.16f, stroke)
                        canvas.drawLine(cx - r * 0.76f, cy - r * 0.16f, cx - r * 0.32f, cy + r * 0.24f, stroke)
                    }
                    Glyph.CENTER -> {
                        canvas.drawCircle(cx, cy, r * 0.68f, stroke)
                        canvas.drawCircle(cx, cy, r * 0.18f, fill)
                    }
                    Glyph.PIN -> {
                        canvas.drawCircle(cx, cy - r * 0.35f, r * 0.42f, stroke)
                        canvas.drawLine(cx, cy + r * 0.08f, cx, cy + r * 0.9f, stroke)
                    }
                    Glyph.MOON -> {
                        val p = Path().apply {
                            val outer = RectF(cx - r * 0.82f, cy - r * 0.82f, cx + r * 0.82f, cy + r * 0.82f)
                            val inner = RectF(cx - r * 0.28f, cy - r * 0.98f, cx + r * 1.12f, cy + r * 0.42f)
                            arcTo(outer, 35f, 240f, true)
                            arcTo(inner, 235f, -195f, false)
                            close()
                        }
                        canvas.drawPath(p, stroke)
                    }
                    Glyph.PALETTE -> {
                        canvas.drawCircle(cx, cy, r * 0.82f, stroke)
                        canvas.drawCircle(cx - r * 0.28f, cy - r * 0.2f, r * 0.14f, fill)
                        canvas.drawCircle(cx + r * 0.26f, cy - r * 0.18f, r * 0.14f, fill)
                    }
                    Glyph.LOTUS -> {
                        canvas.drawOval(RectF(cx - r * 0.32f, cy - r * 0.75f, cx + r * 0.32f, cy + r * 0.55f), stroke)
                        canvas.drawLine(cx - r * 0.78f, cy + r * 0.65f, cx + r * 0.78f, cy + r * 0.65f, stroke)
                    }
                    Glyph.TREAT -> {
                        // Sculpted meat-on-bone / treat icon
                        canvas.drawOval(RectF(cx - r * 0.86f, cy - r * 0.78f, cx + r * 0.34f, cy + r * 0.38f), stroke)
                        canvas.drawLine(cx + r * 0.18f, cy + r * 0.20f, cx + r * 0.68f, cy + r * 0.70f, stroke)
                        canvas.drawCircle(cx + r * 0.76f, cy + r * 0.60f, r * 0.17f, stroke)
                        canvas.drawCircle(cx + r * 0.60f, cy + r * 0.78f, r * 0.17f, stroke)
                    }
                    Glyph.SIZE_SCALE -> {
                        val e = r * 0.78f
                        val k = r * 0.42f
                        // Top-right expand arrow
                        canvas.drawLine(cx + r * 0.12f, cy - r * 0.12f, cx + e, cy - e, stroke)
                        canvas.drawLine(cx + e - k, cy - e, cx + e, cy - e, stroke)
                        canvas.drawLine(cx + e, cy - e, cx + e, cy - e + k, stroke)
                        // Bottom-left expand arrow
                        canvas.drawLine(cx - r * 0.12f, cy + r * 0.12f, cx - e, cy + e, stroke)
                        canvas.drawLine(cx - e + k, cy + e, cx - e, cy + e, stroke)
                        canvas.drawLine(cx - e, cy + e, cx - e, cy + e - k, stroke)
                    }
                    Glyph.PLAY -> {
                        val p = Path().apply {
                            moveTo(cx - r * 0.4f, cy - r * 0.65f)
                            lineTo(cx + r * 0.65f, cy)
                            lineTo(cx - r * 0.4f, cy + r * 0.65f)
                            close()
                        }
                        canvas.drawPath(p, fill)
                    }
                    Glyph.CLOSE -> {
                        canvas.drawLine(cx - r * 0.6f, cy - r * 0.6f, cx + r * 0.6f, cy + r * 0.6f, stroke)
                        canvas.drawLine(cx + r * 0.6f, cy - r * 0.6f, cx - r * 0.6f, cy + r * 0.6f, stroke)
                    }
                    Glyph.SETTINGS -> {
                        // Canonical 8-tooth precision gear (`0 until 8`, `45°` steps)
                        canvas.drawCircle(cx, cy, r * 0.34f, stroke)
                        canvas.drawCircle(cx, cy, r * 0.64f, stroke)
                        for (i in 0 until 8) {
                            val a = (i * 45.0) * Math.PI / 180.0
                            val x0 = cx + (r * 0.64f * cos(a)).toFloat()
                            val y0 = cy + (r * 0.64f * sin(a)).toFloat()
                            val x1 = cx + (r * 0.94f * cos(a)).toFloat()
                            val y1 = cy + (r * 0.94f * sin(a)).toFloat()
                            canvas.drawLine(x0, y0, x1, y1, stroke)
                        }
                    }
                    Glyph.GAUGE -> {
                        canvas.drawArc(RectF(cx - r * 0.85f, cy - r * 0.7f, cx + r * 0.85f, cy + r * 0.8f), 165f, 210f, false, stroke)
                        canvas.drawLine(cx, cy + r * 0.15f, cx + r * 0.48f, cy - r * 0.32f, stroke)
                    }
                    Glyph.WAVE -> {
                        canvas.drawLine(cx - r * 0.7f, cy - r * 0.25f, cx - r * 0.7f, cy + r * 0.25f, stroke)
                        canvas.drawLine(cx - r * 0.24f, cy - r * 0.75f, cx - r * 0.24f, cy + r * 0.75f, stroke)
                        canvas.drawLine(cx + r * 0.24f, cy - r * 0.48f, cx + r * 0.24f, cy + r * 0.48f, stroke)
                        canvas.drawLine(cx + r * 0.7f, cy - r * 0.85f, cx + r * 0.7f, cy + r * 0.85f, stroke)
                    }
                    Glyph.STATS -> {
                        val p = Path().apply {
                            moveTo(cx - r * 0.9f, cy + r * 0.15f)
                            lineTo(cx - r * 0.4f, cy + r * 0.15f)
                            lineTo(cx - r * 0.15f, cy - r * 0.65f)
                            lineTo(cx + r * 0.2f, cy + r * 0.65f)
                            lineTo(cx + r * 0.45f, cy - r * 0.1f)
                            lineTo(cx + r * 0.9f, cy - r * 0.1f)
                        }
                        canvas.drawPath(p, stroke)
                    }
                    Glyph.POWER -> {
                        canvas.drawArc(RectF(cx - r * 0.78f, cy - r * 0.7f, cx + r * 0.78f, cy + r * 0.85f), 305f, 290f, false, stroke)
                        canvas.drawLine(cx, cy - r * 0.92f, cx, cy - r * 0.05f, stroke)
                    }
                    Glyph.SEND -> {
                        val p = Path().apply {
                            moveTo(cx - r * 0.72f, cy + r * 0.68f)
                            lineTo(cx + r * 0.82f, cy)
                            lineTo(cx - r * 0.72f, cy - r * 0.68f)
                            lineTo(cx - r * 0.35f, cy)
                            close()
                        }
                        canvas.drawPath(p, fill)
                    }
                    Glyph.STOP -> {
                        canvas.drawRoundRect(RectF(cx - r * 0.56f, cy - r * 0.56f, cx + r * 0.56f, cy + r * 0.56f), r * 0.18f, r * 0.18f, fill)
                    }
                    Glyph.EYE -> {
                        val p = Path().apply {
                            moveTo(cx - r * 0.92f, cy)
                            quadTo(cx, cy - r * 0.78f, cx + r * 0.92f, cy)
                            quadTo(cx, cy + r * 0.78f, cx - r * 0.92f, cy)
                        }
                        canvas.drawPath(p, stroke)
                        canvas.drawCircle(cx, cy, r * 0.26f, fill)
                    }
                    Glyph.BOLT -> {
                        val p = Path().apply {
                            moveTo(cx + r * 0.12f, cy - r * 0.9f)
                            lineTo(cx - r * 0.55f, cy + r * 0.08f)
                            lineTo(cx + r * 0.05f, cy + r * 0.08f)
                            lineTo(cx - r * 0.15f, cy + r * 0.9f)
                            lineTo(cx + r * 0.55f, cy - r * 0.08f)
                            lineTo(cx - r * 0.05f, cy - r * 0.08f)
                            close()
                        }
                        canvas.drawPath(p, fill)
                    }
                    Glyph.CHEVRON_DOWN -> {
                        canvas.drawLine(cx - r * 0.62f, cy - r * 0.24f, cx, cy + r * 0.38f, stroke)
                        canvas.drawLine(cx, cy + r * 0.38f, cx + r * 0.62f, cy - r * 0.24f, stroke)
                    }
                    Glyph.PLUS -> {
                        canvas.drawLine(cx, cy - r * 0.68f, cx, cy + r * 0.68f, stroke)
                        canvas.drawLine(cx - r * 0.68f, cy, cx + r * 0.68f, cy, stroke)
                    }
                    Glyph.SLASH -> {
                        canvas.drawLine(cx + r * 0.42f, cy - r * 0.78f, cx - r * 0.42f, cy + r * 0.78f, stroke)
                    }
                    Glyph.AT_SIGN -> {
                        canvas.drawCircle(cx, cy, r * 0.34f, stroke)
                        canvas.drawArc(RectF(cx - r * 0.78f, cy - r * 0.78f, cx + r * 0.78f, cy + r * 0.78f), 35f, 295f, false, stroke)
                        canvas.drawLine(cx + r * 0.34f, cy - r * 0.34f, cx + r * 0.34f, cy + r * 0.26f, stroke)
                    }
                }
            }

            override fun setAlpha(alpha: Int) { stroke.alpha = alpha; fill.alpha = alpha }
            override fun setColorFilter(cf: ColorFilter?) { stroke.colorFilter = cf; fill.colorFilter = cf }
            @Deprecated("Deprecated in Java")
            override fun getOpacity(): Int = PixelFormat.TRANSLUCENT
        }
}
