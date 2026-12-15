package com.ghostnshell.overlay

import androidx.compose.ui.graphics.toArgb
import com.ghostnshell.mobile.FloatingChrome
import android.graphics.Canvas
import com.ghostnshell.mobile.TrayDrawing
import com.ghostnshell.mobile.TrayGlyph
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import com.ghostnshell.ui.GhostShellVectorPaths
import com.ghostnshell.motion.ShellIconMotion

/**
 * Pure Vector Canvas Drawables & Borderless Matte-Velvet Liquid-Glass Surface Builders (`OverlayVectorIcons.kt`).
 * Guarantees ZERO raw Unicode emojis and ZERO borders (`0.dp`) across all `WindowManager` overlay views.
 */
object OverlayVectorIcons {

    // Keep type legible over bright apps, saturated wallpapers and high-contrast launcher icons.
    val DARK_SURFACE = FloatingChrome.Night.surface.toArgb()
    val DARK_SPINE = FloatingChrome.Night.spine.toArgb()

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

    fun isLightThemeName(themeName: String?) = FloatingChrome.forName(themeName).light

    /**
     * Resolves 1:1 theme-harmonized L1a notification bubble surface gradient, 3-dot ink,
     * pulse ring RGB, and ambient borderless shadow across all 8 canonical 2.0 themes.
     */
    fun resolveNotificationBubblePalette(themeName: String?): NotificationBubblePalette {
        val norm = themeName?.trim()?.lowercase()?.replace(" ", "_").orEmpty().ifBlank { "googlelight" }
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

    fun icon(glyph: Glyph, tintArgb: Int = Color.rgb(241, 245, 249), sizePx: Int = 44, live: Boolean = false): Drawable =
        object : Drawable() {
            private val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = tintArgb
                style = Paint.Style.STROKE
                strokeWidth = (sizePx * 0.078f).coerceAtLeast(2.1f)
                strokeCap = Paint.Cap.ROUND
                strokeJoin = Paint.Join.ROUND
            }
            private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = tintArgb
                style = Paint.Style.FILL
            }

            override fun getIntrinsicWidth(): Int = sizePx
            override fun getIntrinsicHeight(): Int = sizePx

            private val art = when (glyph) {
                Glyph.CHAT -> TrayGlyph.CHAT
                Glyph.EYE -> TrayGlyph.VISION
                Glyph.SETTINGS -> TrayGlyph.TOOLS
                Glyph.MIC -> TrayGlyph.MIC
                Glyph.CAMERA -> TrayGlyph.CAMERA
                Glyph.CLIP -> TrayGlyph.PHOTO
                Glyph.SCREENSHARE -> TrayGlyph.SHARE
                Glyph.VIDEO -> TrayGlyph.RECORD
                Glyph.SCAN -> TrayGlyph.SCAN
                Glyph.SIGNATURE -> TrayGlyph.MAGIC
                Glyph.PIN -> TrayGlyph.PIN
                Glyph.MOON -> TrayGlyph.MOON
                Glyph.SIZE_SCALE -> TrayGlyph.SIZE
                Glyph.SPARK -> TrayGlyph.LIGHT
                Glyph.PALETTE -> TrayGlyph.PALETTE
                Glyph.TREAT -> TrayGlyph.TREAT
                Glyph.CENTER -> TrayGlyph.CENTER
                Glyph.POWER -> TrayGlyph.HIDE
                Glyph.AT_SIGN -> TrayGlyph.SWARM
                else -> null
            }?.let(::TrayDrawing)

            private val motion by lazy(LazyThreadSafetyMode.NONE) {
                ShellIconMotion(art?.glyph?.motionKey ?: if (glyph == Glyph.SEND) "send_right" else glyph.name.lowercase())
            }

            override fun onLevelChange(level: Int): Boolean {
                invalidateSelf()
                return true
            }

            override fun draw(canvas: Canvas) {
                if (live) {
                    drawIcon(canvas, level / 10000f)
                    motion.drawLive(canvas, bounds.width().toFloat(), tintArgb, level / 10000f)
                    return
                }
                if (level !in 1..9999) {
                    drawIcon(canvas, 0f)
                    return
                }
                val phase = level / 10000f
                motion.draw(canvas, bounds.width().toFloat(), tintArgb, phase) {
                    drawIcon(canvas, phase)
                }
            }

            private fun drawIcon(canvas: Canvas, phase: Float) {
                val b = bounds
                val cx = b.exactCenterX()
                val cy = b.exactCenterY()
                val r = (minOf(b.width(), b.height()).takeIf { it > 0 } ?: sizePx) * 0.35f
                when (glyph) {
                    Glyph.LOGO -> {
                        val targetSize = (minOf(b.width(), b.height()).takeIf { it > 0 } ?: sizePx) * 0.78f
                        GhostShellVectorPaths.drawFullMarkNative(canvas, cx, cy, targetSize)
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
                    Glyph.REPLY_LEFT -> {
                        // Crisp curved leftward reply arrow (↩)
                        canvas.drawLine(cx - r * 0.72f, cy - r * 0.16f, cx + r * 0.32f, cy - r * 0.16f, stroke)
                        canvas.drawArc(RectF(cx - r * 0.08f, cy - r * 0.16f, cx + r * 0.82f, cy + r * 0.74f), 270f, 180f, false, stroke)
                        canvas.drawLine(cx - r * 0.32f, cy - r * 0.56f, cx - r * 0.76f, cy - r * 0.16f, stroke)
                        canvas.drawLine(cx - r * 0.76f, cy - r * 0.16f, cx - r * 0.32f, cy + r * 0.24f, stroke)
                    }
                    Glyph.LOTUS -> {
                        canvas.drawOval(RectF(cx - r * 0.32f, cy - r * 0.75f, cx + r * 0.32f, cy + r * 0.55f), stroke)
                        canvas.drawLine(cx - r * 0.78f, cy + r * 0.65f, cx + r * 0.78f, cy + r * 0.65f, stroke)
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
                    Glyph.SEND -> {
                        canvas.drawLine(cx, cy + r * .93f, cx, cy - r * .92f, stroke)
                        canvas.drawLine(cx - .8f * r, cy - .12f * r, cx, cy - r * .92f, stroke)
                        canvas.drawLine(cx + .8f * r, cy - .12f * r, cx, cy - r * .92f, stroke)
                    }
                    Glyph.STOP -> {
                        canvas.drawRoundRect(RectF(cx - r * 0.56f, cy - r * 0.56f, cx + r * 0.56f, cy + r * 0.56f), r * 0.18f, r * 0.18f, fill)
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
                    else -> checkNotNull(art).draw(canvas, b.width().toFloat(), fill.color, phase, live)
                }
            }

            override fun setAlpha(alpha: Int) { stroke.alpha = alpha; fill.alpha = alpha }
            override fun setColorFilter(cf: ColorFilter?) { stroke.colorFilter = cf; fill.colorFilter = cf }
            @Deprecated("Deprecated in Java")
            override fun getOpacity(): Int = PixelFormat.TRANSLUCENT
        }
}
