package com.ghostnshell.ui

import android.app.WallpaperManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.Shader
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import kotlin.math.sin

data class HD2DStagePreset(
    val id: String,
    val label: String,
    val skyTop: Long,
    val skyBottom: Long,
    val nebulaA: Long,
    val nebulaB: Long,
    val shaftArgb: Long,
    val moteArgb: Long,
    val horizonArgb: Long,
)

/**
 * 13 Canonical v1 HD2D Volumetric Stage Atmosphere Presets & Wallpaper Exporter (`HD2DStageCanvas.kt`).
 */
object HD2DStageCatalog {
    val PRESETS: List<HD2DStagePreset> = listOf(
        HD2DStagePreset("google_light", "Google Light", 0xFFF4F7FB, 0xFFE2ECF8, 0x3860A5FA, 0x302DD4BF, 0x36FFFFFF, 0xFF3B82F6, 0x45BAE6FD),
        HD2DStagePreset("google_dark", "Google Dark", 0xFF0B101B, 0xFF162238, 0x423B82F6, 0x362DD4BF, 0x2493C5FD, 0xFF93C5FD, 0x441E3A8A),
        HD2DStagePreset("cozy_tavern", "Cozy Tavern", 0xFF1A0F0A, 0xFF351D11, 0x4DF59E0B, 0x3EF97316, 0x28FDE68A, 0xFFFBBF24, 0x52B45309),
        HD2DStagePreset("whispering_groves", "Whispering Groves", 0xFF061B14, 0xFF0E3426, 0x4534D399, 0x38A7F3D0, 0x246EE7B7, 0xFF6EE7B7, 0x48065F46),
        HD2DStagePreset("cyber_nexus", "Cyber Nexus", 0xFF09051E, 0xFF1A0E3D, 0x4D22D3EE, 0x48E879F9, 0x2867E8F9, 0xFF22D3EE, 0x527E22CE),
        HD2DStagePreset("sunset_peak", "Sunset Peak", 0xFF1E0B24, 0xFF4A192C, 0x52FB7185, 0x48FBBF24, 0x28FDBA74, 0xFFFDA4AF, 0x55BE123C),
        HD2DStagePreset("astral_cosmos", "Astral Cosmos", 0xFF050816, 0xFF101936, 0x4A818CF8, 0x3EC084FC, 0x24C7D2FE, 0xFFA5B4FC, 0x48312E81),
        HD2DStagePreset("golden_sanctuary", "Golden Sanctuary", 0xFF181206, 0xFF33250B, 0x4EFACC15, 0x3CFDE047, 0x2CFDF6B2, 0xFFFDE047, 0x4CA16207),
        HD2DStagePreset("frostfire_tundra", "Frostfire Tundra", 0xFF071624, 0xFF122C44, 0x4838BDF8, 0x3EFB7185, 0x26BAE6FD, 0xFF7DD3FC, 0x4A0369A1),
        HD2DStagePreset("emerald_cathedral", "Emerald Cathedral", 0xFF041914, 0xFF08352B, 0x4C10B981, 0x3A2DD4BF, 0x26A7F3D0, 0xFF34D399, 0x4A047857),
        HD2DStagePreset("amethyst_vault", "Amethyst Vault", 0xFF130722, 0xFF281046, 0x4CA855F7, 0x3EF472B6, 0x26E9D5FF, 0xFFD8B4FE, 0x4E6B21A8),
        HD2DStagePreset("solar_flare", "Solar Flare", 0xFF1F0905, 0xFF451409, 0x52FB923C, 0x48EF4444, 0x2AFED7AA, 0xFFFDBA74, 0x54C2410C),
        HD2DStagePreset("ocean_abyss", "Ocean Abyss", 0xFF03101F, 0xFF072540, 0x4A0EA5E9, 0x3C2DD4BF, 0x227DD3FC, 0xFF38BDF8, 0x4C0C4A6E),
    )

    fun byId(id: String): HD2DStagePreset =
        PRESETS.firstOrNull { it.id.equals(id.trim(), ignoreCase = true) }
            ?: PRESETS.first { it.id == "astral_cosmos" }

    /**
     * Renders a crisp high-resolution bitmap of the selected HD2D stage atmosphere
     * (sky gradient, dual radial nebulae, diagonal volumetric light shafts, horizon glow, and starlight motes).
     */
    fun renderWallpaperBitmap(presetId: String, widthPx: Int = 1080, heightPx: Int = 2400): Bitmap {
        val p = byId(presetId)
        val w = widthPx.coerceIn(360, 2160)
        val h = heightPx.coerceIn(640, 4096)
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = android.graphics.Canvas(bmp)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)

        // 1. Sky Vertical Gradient
        paint.shader = LinearGradient(0f, 0f, 0f, h.toFloat(), p.skyTop.toInt(), p.skyBottom.toInt(), Shader.TileMode.CLAMP)
        canvas.drawRect(0f, 0f, w.toFloat(), h.toFloat(), paint)

        // 2. Dual Radial Nebulae
        val nebRadius = w * 0.72f
        paint.shader = RadialGradient(w * 0.26f, h * 0.28f, nebRadius, p.nebulaA.toInt(), 0x00000000, Shader.TileMode.CLAMP)
        canvas.drawCircle(w * 0.26f, h * 0.28f, nebRadius, paint)

        paint.shader = RadialGradient(w * 0.76f, h * 0.46f, nebRadius * 0.9f, p.nebulaB.toInt(), 0x00000000, Shader.TileMode.CLAMP)
        canvas.drawCircle(w * 0.76f, h * 0.46f, nebRadius * 0.9f, paint)

        // 3. Diagonal Volumetric Light Shafts
        paint.shader = null
        paint.color = p.shaftArgb.toInt()
        for (i in 0 until 3) {
            val sx = w * (0.12f + i * 0.28f)
            val shaft = Path().apply {
                moveTo(sx, 0f)
                lineTo(sx + w * 0.16f, 0f)
                lineTo(sx + w * 0.42f, h.toFloat())
                lineTo(sx + w * 0.22f, h.toFloat())
                close()
            }
            canvas.drawPath(shaft, paint)
        }

        // 4. Horizon Floor Glow
        paint.shader = LinearGradient(0f, h * 0.74f, 0f, h.toFloat(), 0x00000000, p.horizonArgb.toInt(), Shader.TileMode.CLAMP)
        canvas.drawRect(0f, h * 0.74f, w.toFloat(), h.toFloat(), paint)

        // 5. Golden-Ratio Atmospheric Motes
        paint.shader = null
        paint.color = p.moteArgb.toInt()
        for (i in 0 until 24) {
            val fx = ((i * 0.618034f) % 1.0f) * w
            val fy = ((i * 0.381966f + 0.13f) % 1.0f) * (h * 0.88f)
            paint.alpha = 90 + (i % 5) * 28
            canvas.drawCircle(fx, fy, 2.5f + (i % 3) * 1.8f, paint)
        }
        return bmp
    }

    fun applyStageWallpaper(context: Context, presetId: String): Boolean {
        return runCatching {
            val dm = context.resources.displayMetrics
            val bmp = renderWallpaperBitmap(
                presetId = presetId,
                widthPx = dm.widthPixels.coerceAtLeast(720),
                heightPx = dm.heightPixels.coerceAtLeast(1280),
            )
            val wm = WallpaperManager.getInstance(context)
            wm.setBitmap(bmp)
            bmp.recycle()
            true
        }.getOrDefault(false)
    }
}

@Composable
fun HD2DStageCanvas(
    presetId: String,
    modifier: Modifier = Modifier,
) {
    val preset = HD2DStageCatalog.byId(presetId)
    val inf = rememberInfiniteTransition(label = "hd2dStageAnim")
    val phase by inf.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 9000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "hd2dMotePhase",
    )

    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height

        // 1. Sky Backdrop
        drawRect(
            brush = Brush.verticalGradient(
                colors = listOf(Color(preset.skyTop), Color(preset.skyBottom)),
            ),
        )

        // 2. Dual Volumetric Nebulae
        val rA = w * 0.68f
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(preset.nebulaA), Color.Transparent),
                center = Offset(w * 0.25f, h * 0.30f),
                radius = rA.coerceAtLeast(10f),
            ),
            radius = rA.coerceAtLeast(10f),
            center = Offset(w * 0.25f, h * 0.30f),
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(preset.nebulaB), Color.Transparent),
                center = Offset(w * 0.78f, h * 0.44f),
                radius = (rA * 0.88f).coerceAtLeast(10f),
            ),
            radius = (rA * 0.88f).coerceAtLeast(10f),
            center = Offset(w * 0.78f, h * 0.44f),
        )

        // 3. Diagonal Light Shafts
        val shaftCol = Color(preset.shaftArgb)
        for (i in 0 until 3) {
            val sx = w * (0.10f + i * 0.30f)
            val p = androidx.compose.ui.graphics.Path().apply {
                moveTo(sx, 0f)
                lineTo(sx + w * 0.14f, 0f)
                lineTo(sx + w * 0.36f, h)
                lineTo(sx + w * 0.20f, h)
                close()
            }
            drawPath(path = p, color = shaftCol)
        }

        // 4. Horizon Pedestal Glow
        drawRect(
            brush = Brush.verticalGradient(
                colors = listOf(Color.Transparent, Color(preset.horizonArgb)),
                startY = h * 0.68f,
                endY = h,
            ),
        )

        // 5. Rising Dust Motes
        val baseMote = Color(preset.moteArgb)
        for (i in 0 until 14) {
            val prog = ((phase + i * 0.618034f) % 1.0f)
            val sway = sin((phase * Math.PI * 2.0 + i)).toFloat() * 10f
            val mx = (((i * 0.273f + 0.09f) % 1.0f) * w + sway).coerceIn(4f, (w - 4f).coerceAtLeast(4f))
            val my = h * (0.95f - prog * 0.85f)
            val alpha = sin(prog * Math.PI).toFloat().coerceIn(0.08f, 0.85f)
            drawCircle(
                color = baseMote.copy(alpha = alpha * 0.72f),
                radius = (2.0f + (i % 3) * 1.1f),
                center = Offset(mx, my),
            )
        }
    }
}
