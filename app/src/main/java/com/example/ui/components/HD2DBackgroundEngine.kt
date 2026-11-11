package com.example.ui.components

import android.app.WallpaperManager
import android.graphics.Bitmap
import android.graphics.RadialGradient
import android.graphics.Shader
import android.content.Context
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.toArgb
import kotlin.math.sin

data class HD2DBackground(
    val id: String,
    val name: String,
    val description: String,
    val colors: List<Color>,
    val particleColor: Color,
    val beamColor: Color,
    val styleLabel: String = "2D-HD Volumetric"
)

object HD2DBackgroundEngine {
    private const val PREFS_NAME = "hd2d_background_prefs"
    private const val KEY_ACTIVE_BG = "active_bg_id"
    private const val KEY_UNLOCKED_BGS = "unlocked_bg_ids"

    // Exactly 13 pristine, highly creative, distinct 2D-HD Volumetric backgrounds
    val defaultBackgrounds = listOf(
        HD2DBackground(
            id = "google_light",
            name = "Google Workspace Light",
            description = "Clean white canvas with elegant dynamic light ray sweeps in Google colors.",
            colors = listOf(Color(0xFFFFFFFF), Color(0xFFF1F3F4), Color(0xFFE8EAED)),
            particleColor = Color(0xFF34A853), // Google Green base (cycles dynamically)
            beamColor = Color(0x1A4285F4)      // Soft Google Blue base (cycles dynamically)
        ),
        HD2DBackground(
            id = "google_dark",
            name = "Google Material Dark",
            description = "Svelte Google Dark Charcoal workspace illuminated by soft colored pulses.",
            colors = listOf(Color(0xFF202124), Color(0xFF303134), Color(0xFF171717)),
            particleColor = Color(0xFF8AB4F8), // Soft Blue base
            beamColor = Color(0x1D8AB4F8)
        ),
        HD2DBackground(
            id = "cozy_tavern",
            name = "Octopath Cozy Tavern",
            description = "Warm amber light rays streaming through stained glass windows.",
            colors = listOf(Color(0xFF0F0B07), Color(0xFF1F140A), Color(0xFF0D0A06)),
            particleColor = Color(0xFFFFD54F),
            beamColor = Color(0x28FFA726)
        ),
        HD2DBackground(
            id = "whispering_groves",
            name = "Whispering Groves",
            description = "Lush green sunbeams reflecting off ancient moss-covered bark.",
            colors = listOf(Color(0xFF040A06), Color(0xFF091F11), Color(0xFF030704)),
            particleColor = Color(0xFFA5D6A7),
            beamColor = Color(0x1E81C784)
        ),
        HD2DBackground(
            id = "cyber_nexus",
            name = "Cyber Nexus Terminal",
            description = "Neon data nodes dancing in an obsidian digital void.",
            colors = listOf(Color(0xFF06070B), Color(0xFF0D1222), Color(0xFF040508)),
            particleColor = Color(0xFF80DEEA),
            beamColor = Color(0x1F26C6DA)
        ),
        HD2DBackground(
            id = "sunset_peak",
            name = "Sunset Mountain Peak",
            description = "Vibrant orange/pink horizon with rising embers.",
            colors = listOf(Color(0xFF12080D), Color(0xFF261019), Color(0xFF0A0407)),
            particleColor = Color(0xFFFF8A65),
            beamColor = Color(0x25FF7043)
        ),
        HD2DBackground(
            id = "astral_cosmos",
            name = "Astral Spacetime",
            description = "Deep indigo and glowing orchid nebulae in distant galaxies.",
            colors = listOf(Color(0xFF05040B), Color(0xFF100922), Color(0xFF030207)),
            particleColor = Color(0xFFE040FB),
            beamColor = Color(0x22BA68C8)
        ),
        HD2DBackground(
            id = "golden_sanctuary",
            name = "Golden Sanctuary",
            description = "Radiant vertical light beams with falling sacred cherry blossoms.",
            colors = listOf(Color(0xFF0E0B04), Color(0xFF241C0A), Color(0xFF070502)),
            particleColor = Color(0xFFFFF176),
            beamColor = Color(0x2FFFFD54)
        ),
        HD2DBackground(
            id = "frostfire_tundra",
            name = "Frostfire Tundra",
            description = "Eerie glacial blue winds with drifting frozen flame sparks.",
            colors = listOf(Color(0xFF050D1A), Color(0xFF0C1B33), Color(0xFF03070D)),
            particleColor = Color(0xFF80D8FF),
            beamColor = Color(0x1F29B6F6)
        ),
        HD2DBackground(
            id = "emerald_cathedral",
            name = "Emerald Cathedral",
            description = "Sacred majestic forest hall under ancient jade glass arches.",
            colors = listOf(Color(0xFF030E06), Color(0xFF0A2211), Color(0xFF020703)),
            particleColor = Color(0xFF69F0AE),
            beamColor = Color(0x1F00E676)
        ),
        HD2DBackground(
            id = "amethyst_vault",
            name = "Amethyst Vault",
            description = "Rich royal purple reflections inside crystalline subterranean chambers.",
            colors = listOf(Color(0xFF0E0414), Color(0xFF220A33), Color(0xFF07020A)),
            particleColor = Color(0xFFE040FB),
            beamColor = Color(0x1FD500F9)
        ),
        HD2DBackground(
            id = "solar_flare",
            name = "Solar Flare Citadel",
            description = "Blazing gold light rays emanating from a cosmic hyper-star.",
            colors = listOf(Color(0xFF1F0E03), Color(0xFF3D1F07), Color(0xFF0F0601)),
            particleColor = Color(0xFFFFAB40),
            beamColor = Color(0x1FFFF6D0)
        ),
        HD2DBackground(
            id = "ocean_abyss",
            name = "Ocean Deep Abyss",
            description = "Deep abyssal marine bioluminescence drifting in quiet ocean columns.",
            colors = listOf(Color(0xFF01060F), Color(0xFF03142B), Color(0xFF000308)),
            particleColor = Color(0xFF40C4FF),
            beamColor = Color(0x1F00B0FF)
        )
    )

    fun getActiveBackground(context: Context): HD2DBackground {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val activeId = prefs.getString(KEY_ACTIVE_BG, "google_light") ?: "google_light"
        return defaultBackgrounds.find { it.id == activeId } ?: defaultBackgrounds.first()
    }

    fun setActiveBackground(context: Context, id: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_ACTIVE_BG, id).apply()
    }

    fun getUnlockedBackgrounds(context: Context): List<String> {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val unlockedSet = prefs.getStringSet(KEY_UNLOCKED_BGS, setOf("google_light", "google_dark", "astral_cosmos"))
        return unlockedSet?.toList() ?: listOf("google_light", "google_dark", "astral_cosmos")
    }

    fun unlockBackground(context: Context, id: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val current = getUnlockedBackgrounds(context).toMutableSet()
        current.add(id)
        prefs.edit().putStringSet(KEY_UNLOCKED_BGS, current).apply()
    }

    // High fidelity, completely functional procedural Bitmap generator to Set as Device Wallpaper
    fun setAsDeviceWallpaper(context: Context, background: HD2DBackground, onResult: (Boolean, String) -> Unit) {
        try {
            val wallpaperManager = WallpaperManager.getInstance(context)
            
            // Standard HD aspect ratio (1080x1920)
            val width = 1080
            val height = 1920
            val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
            val canvas = android.graphics.Canvas(bitmap)

            // Paint background colors[0]
            val basePaint = android.graphics.Paint().apply {
                color = background.colors[0].toArgb()
                style = android.graphics.Paint.Style.FILL
            }
            canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), basePaint)

            // Paint center glow
            val radialPaint = android.graphics.Paint()
            val radialShader = RadialGradient(
                width * 0.5f, height * 0.5f, width * 0.9f,
                intArrayOf(background.colors[1].toArgb(), android.graphics.Color.TRANSPARENT),
                null, Shader.TileMode.CLAMP
            )
            radialPaint.shader = radialShader
            canvas.drawCircle(width * 0.5f, height * 0.5f, width * 0.9f, radialPaint)

            // Paint bottom depth shadow
            val bottomShader = RadialGradient(
                width * 0.5f, height.toFloat(), height * 0.6f,
                intArrayOf(background.colors[2].toArgb(), android.graphics.Color.TRANSPARENT),
                null, Shader.TileMode.CLAMP
            )
            radialPaint.shader = bottomShader
            canvas.drawCircle(width * 0.5f, height.toFloat(), height * 0.6f, radialPaint)

            // Paint volumetric rays
            val beamPaint = android.graphics.Paint()
            val angles = listOf(-15f, 10f, 35f, 60f)
            for (i in angles.indices) {
                val startX = width * 0.2f + (i * width * 0.22f)
                val beamShader = RadialGradient(
                    startX, height * 0.1f, width * 0.6f,
                    intArrayOf(background.beamColor.copy(alpha = background.beamColor.alpha * 0.7f).toArgb(), android.graphics.Color.TRANSPARENT),
                    null, Shader.TileMode.CLAMP
                )
                beamPaint.shader = beamShader
                canvas.drawCircle(startX, height * 0.1f, width * 0.6f, beamPaint)
            }

            // Paint glowing particles / dust motes
            val particlePaint = android.graphics.Paint()
            for (i in 0 until 35) {
                // Procedural pseudo-random positions
                val factorX = (i * 0.029f) % 1.0f
                val factorY = (i * 0.037f) % 1.0f
                val startX = factorX * width
                val y = factorY * height
                val radius = 4f + (i % 3) * 3f

                // Outer aura
                particlePaint.color = background.particleColor.copy(alpha = 0.15f).toArgb()
                canvas.drawCircle(startX, y, radius * 2.2f, particlePaint)

                // Inner core
                particlePaint.color = background.particleColor.copy(alpha = 0.8f).toArgb()
                canvas.drawCircle(startX, y, radius, particlePaint)
            }

            // Paint vertical vignette gradient
            val vignettePaint = android.graphics.Paint()
            val vignetteShader = android.graphics.LinearGradient(
                0f, 0f, 0f, height.toFloat(),
                intArrayOf(Color.Black.copy(alpha = 0.4f).toArgb(), android.graphics.Color.TRANSPARENT, Color.Black.copy(alpha = 0.5f).toArgb()),
                null, Shader.TileMode.CLAMP
            )
            vignettePaint.shader = vignetteShader
            canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), vignettePaint)

            // Apply wallpaper to system
            wallpaperManager.setBitmap(bitmap)
            onResult(true, "Successfully set '${background.name}' as phone wallpaper!")
        } catch (e: SecurityException) {
            onResult(false, "Requires permission to set wallpaper: ${e.localizedMessage}")
        } catch (e: Exception) {
            onResult(false, "Failed to apply wallpaper: ${e.localizedMessage}")
        }
    }
}

// Beautiful Tilt-Shift Volumetric 2D-HD procedural background rendering engine
@Composable
fun HD2DVolumetricBackground(
    background: HD2DBackground,
    modifier: Modifier = Modifier
) {
    val infiniteTransition = rememberInfiniteTransition(label = "Volumetric")
    
    // Smooth cinematic pulse animation
    val timePulse by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(12000, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "TimePulse"
    )

    Canvas(modifier = modifier.fillMaxSize()) {
        val width = size.width
        val height = size.height

        // 1. Render Base Ambient Gradients (High contrast dark mood setup)
        drawRect(background.colors[0])

        // Center ambient nebula cloud
        val centerPulseX = width * 0.5f + sin(timePulse * 2f * Math.PI.toFloat()) * 40f
        val centerPulseY = height * 0.5f + sin(timePulse * 2f * Math.PI.toFloat() + 1.2f) * 60f
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(background.colors[1], Color.Transparent),
                center = Offset(centerPulseX, centerPulseY),
                radius = width * 0.9f
            ),
            radius = width * 0.9f,
            center = Offset(centerPulseX, centerPulseY)
        )

        // Bottom dark depth overlay representing depth of field (tilt-shift aesthetic)
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(background.colors[2].copy(alpha = 0.9f), Color.Transparent),
                center = Offset(width * 0.5f, height),
                radius = height * 0.6f
            ),
            radius = height * 0.6f,
            center = Offset(width * 0.5f, height)
        )

        // 2. Volumetric Light Ray Sweeps (Procedural 2D-HD Light Shafts)
        val isGoogleTheme = background.id == "google_light" || background.id == "google_dark"
        drawVolumetricBeams(width, height, timePulse, background.beamColor, isGoogleTheme)

        // 3. Ambient Floating Particles / Dust Motes
        drawParticles(width, height, timePulse, background.particleColor, isGoogleTheme)

        // 4. Top/Bottom Vignette Shadows
        val isLightBg = background.id == "google_light"
        val vignetteStartColor = if (isLightBg) Color.White.copy(alpha = 0.15f) else Color.Black.copy(alpha = 0.5f)
        val vignetteEndColor = if (isLightBg) Color.White.copy(alpha = 0.20f) else Color.Black.copy(alpha = 0.6f)
        drawRect(
            brush = Brush.verticalGradient(
                colors = listOf(vignetteStartColor, Color.Transparent, vignetteEndColor)
            )
        )
    }
}

private fun DrawScope.drawVolumetricBeams(
    width: Float,
    height: Float,
    pulse: Float,
    beamColor: Color,
    isGoogleTheme: Boolean
) {
    val angles = listOf(-15f, 10f, 35f, 60f)
    for (i in angles.indices) {
        val intensity = 0.3f + 0.7f * sin(pulse * 2f * Math.PI.toFloat() + (i * 1.5f)).toFloat()
        val beamWidth = width * 0.25f
        val startX = width * 0.2f + (i * width * 0.22f) + sin(pulse * 2f * Math.PI.toFloat()) * 30f
        
        val bColor = if (isGoogleTheme) {
            when (i % 4) {
                0 -> Color(0x134285F4) // Soft Google Blue
                1 -> Color(0x13EA4335) // Soft Google Red
                2 -> Color(0x13FBBC05) // Soft Google Yellow
                else -> Color(0x1334A853) // Soft Google Green
            }
        } else {
            beamColor
        }

        // Draw simulated diagonal light shafts
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(bColor.copy(alpha = bColor.alpha * intensity), Color.Transparent),
                center = Offset(startX, height * 0.1f),
                radius = beamWidth * 2f
            ),
            radius = beamWidth * 2f,
            center = Offset(startX, height * 0.1f)
        )
    }
}

private fun DrawScope.drawParticles(
    width: Float,
    height: Float,
    pulse: Float,
    particleColor: Color,
    isGoogleTheme: Boolean
) {
    // Render 15 deterministic floating particles moving upwards
    val seedCount = 15
    for (i in 0 until seedCount) {
        // Calculate offset values based on current time pulse
        val particleSpeed = 0.15f + (i % 3) * 0.05f
        val startX = (i * 0.07f * width) + (sin(pulse * 2f * Math.PI.toFloat() + i) * 15f)
        val rawY = height - (pulse * height * particleSpeed) - (i * height * 0.05f)
        val y = if (rawY < 0) rawY + height else rawY
        
        val radius = 4f + (i % 4) * 2f
        val alpha = 0.2f + 0.6f * sin(pulse * 2f * Math.PI.toFloat() + i).toFloat()
        
        val pColor = if (isGoogleTheme) {
            when (i % 4) {
                0 -> Color(0xFF4285F4) // Google Blue
                1 -> Color(0xFFEA4335) // Google Red
                2 -> Color(0xFFFBBC05) // Google Yellow
                else -> Color(0xFF34A853) // Google Green
            }
        } else {
            particleColor
        }

        // Dynamic soft glow point
        drawCircle(
            color = pColor.copy(alpha = alpha),
            radius = radius,
            center = Offset(startX, y)
        )
        // Fuzzy glow outline
        drawCircle(
            color = pColor.copy(alpha = alpha * 0.3f),
            radius = radius * 2.2f,
            center = Offset(startX, y)
        )
    }
}
