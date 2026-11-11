package com.example.ui.components

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.geometry.CornerRadius
import kotlin.math.sin

enum class ShellType {
    SPRITE_PNG,         // Pixel-art sprite-sheets (e.g. standard 48-frame Toko/Aria)
    SPRITE_SHEET,       // Single unified sprite sheet (e.g. Luffy 1024x1024 grid)
    PROCEDURAL_KNIGHT,  // Interactive physics-driven vector medieval knight
    PROCEDURAL_COSMIC,  // Concentric pulsing telemetric cosmic singularity
    CUSTOM_HOLO         // User-uploaded holographic custom simulation shell
}

data class CompanionShell(
    val id: String,
    val name: String,
    val description: String,
    val type: ShellType,
    val assetDirectory: String? = null,
    val bannerColor: Color,
    val accentColor: Color,
    val isFree: Boolean = true,
    val deployCount: String = "1.2k",
    val customHoloStyle: String? = null // For customizable hologram shapes
) {
    fun DrawScope.render(
        state: AvatarState,
        animationFrame: Int,
        idlescale: Float,
        hairSway: Float,
        cx: Float,
        cy: Float,
        bobOffsetY: Float,
        height: Float
    ) {
        val scaleX = 1f // Consistent scale parameter passed from scale block
        when (id) {
            "cosmic_singularity" -> {
                // 1. Draw central glowing core
                val coreRadius = 12f + sin(animationFrame * 0.5f) * 3f
                drawCircle(
                    color = Color(0xFF9333EA).copy(alpha = 0.15f),
                    radius = coreRadius * 2.5f,
                    center = Offset(cx, cy + bobOffsetY)
                )
                drawCircle(
                    color = Color(0xFFA855F7).copy(alpha = 0.45f),
                    radius = coreRadius * 1.6f,
                    center = Offset(cx, cy + bobOffsetY)
                )
                drawCircle(
                    color = Color(0xFFC084FC),
                    radius = coreRadius,
                    center = Offset(cx, cy + bobOffsetY)
                )

                // 2. Symmetrical orbiting telemetry rings
                val orbitRot = (animationFrame * 8f) % 360f
                rotate(degrees = orbitRot, pivot = Offset(cx, cy + bobOffsetY)) {
                    drawArc(
                        color = Color(0xFF3B82F6),
                        startAngle = -45f,
                        sweepAngle = 90f,
                        useCenter = false,
                        topLeft = Offset(cx - 30f, cy - 30f + bobOffsetY),
                        size = Size(60f, 60f),
                        style = androidx.compose.ui.graphics.drawscope.Stroke(width = 3f)
                    )
                    drawArc(
                        color = Color(0xFF3B82F6),
                        startAngle = 135f,
                        sweepAngle = 90f,
                        useCenter = false,
                        topLeft = Offset(cx - 30f, cy - 30f + bobOffsetY),
                        size = Size(60f, 60f),
                        style = androidx.compose.ui.graphics.drawscope.Stroke(width = 3f)
                    )
                }
                
                // Outer ring
                rotate(degrees = -orbitRot * 0.5f, pivot = Offset(cx, cy + bobOffsetY)) {
                    drawArc(
                        color = Color(0xFFEC4899),
                        startAngle = 30f,
                        sweepAngle = 120f,
                        useCenter = false,
                        topLeft = Offset(cx - 42f, cy - 42f + bobOffsetY),
                        size = Size(84f, 84f),
                        style = androidx.compose.ui.graphics.drawscope.Stroke(width = 2f)
                    )
                    drawArc(
                        color = Color(0xFFEC4899),
                        startAngle = 210f,
                        sweepAngle = 120f,
                        useCenter = false,
                        topLeft = Offset(cx - 42f, cy - 42f + bobOffsetY),
                        size = Size(84f, 84f),
                        style = androidx.compose.ui.graphics.drawscope.Stroke(width = 2f)
                    )
                }
            }

            "custom_holo_core" -> {
                // Draw a beautiful hexagonal digital lattice
                val scanLineY = (cy - 35f + (animationFrame * 3f) % 70f) + bobOffsetY
                
                // Outer bracket shell
                val leftBracket = Path().apply {
                    moveTo(cx - 24f, cy - 32f + bobOffsetY)
                    lineTo(cx - 32f, cy - 24f + bobOffsetY)
                    lineTo(cx - 32f, cy + 24f + bobOffsetY)
                    lineTo(cx - 24f, cy + 32f + bobOffsetY)
                }
                drawPath(
                    path = leftBracket, 
                    color = Color(0xFFEC4899), 
                    style = androidx.compose.ui.graphics.drawscope.Stroke(width = 2.5f)
                )

                   val rightBracket = Path().apply {
                       moveTo(cx + 24f, cy - 32f + bobOffsetY)
                       lineTo(cx + 32f, cy - 24f + bobOffsetY)
                       lineTo(cx + 32f, cy + 24f + bobOffsetY)
                       lineTo(cx + 24f, cy + 32f + bobOffsetY)
                   }
                   drawPath(
                       path = rightBracket, 
                       color = Color(0xFFEC4899), 
                       style = androidx.compose.ui.graphics.drawscope.Stroke(width = 2.5f)
                   )

                   // Hologram horizontal scanning line
                   drawLine(
                       color = Color(0xFFF472B6).copy(alpha = 0.7f),
                       start = Offset(cx - 28f, scanLineY),
                       end = Offset(cx + 28f, scanLineY),
                       strokeWidth = 2f
                   )

                   // Central floating cyber crystal
                   val crystalPath = Path().apply {
                       moveTo(cx, cy - 16f + bobOffsetY)
                       lineTo(cx + 12f, cy + bobOffsetY)
                       lineTo(cx, cy + 16f + bobOffsetY)
                       lineTo(cx - 12f, cy + bobOffsetY)
                       close()
                   }
                   drawPath(path = crystalPath, color = Color(0xFFEC4899).copy(alpha = 0.2f))
                   drawPath(path = crystalPath, color = Color(0xFFF472B6), style = androidx.compose.ui.graphics.drawscope.Stroke(width = 2f))

                   // Inner core energy
                   drawCircle(
                       color = Color(0xFFFDF2F8),
                       radius = 3f + sin(animationFrame * 0.6f) * 1.2f,
                       center = Offset(cx, cy + bobOffsetY)
                   )
               }

               else -> {
                   // retro_knight (the beautiful detailed knight path-drawing fallback)
                   val scaleY = when (state) {
                       AvatarState.DRAGGED -> 1.08f
                       AvatarState.SITTING -> 0.95f
                       else -> 1f
                   }

                   val sX = when (state) {
                       AvatarState.DRAGGED -> 0.92f
                       else -> 1f
                   }

                   // Draw Shadows first
                   drawOval(
                       color = Color(0x33000000),
                       topLeft = Offset(cx - 24f * sX, height - 12f),
                       size = Size(48f * sX, 8f)
                   )

                   // Draw Spear (iconic golden medieval halberd spear)
                   val spearSwayAngle = when (state) {
                       AvatarState.DRAGGED -> -15f
                       AvatarState.WALKING -> sin(animationFrame * 0.8f) * 12f
                       else -> idlescale * 1.5f
                   }

                   rotate(degrees = spearSwayAngle, pivot = Offset(cx - 22f, cy + 10f)) {
                       // Shaft
                       drawRoundRect(
                           color = Color(0xFF5D4037), // wooden brown
                           topLeft = Offset(cx - 24f, cy - 35f + bobOffsetY),
                           size = Size(4f, 75f),
                           cornerRadius = CornerRadius(2f, 2f)
                       )
                       // Spearhead Base (Gold Cuffs)
                       drawRoundRect(
                           color = Color(0xFFFFD54F),
                           topLeft = Offset(cx - 26f, cy - 42f + bobOffsetY),
                           size = Size(8f, 8f),
                           cornerRadius = CornerRadius(2f, 2f)
                       )
                       // Spearhead Blade (Metallic Cyan/Silver)
                       val path = Path().apply {
                           moveTo(cx - 22f, cy - 58f + bobOffsetY)
                           lineTo(cx - 18f, cy - 42f + bobOffsetY)
                           lineTo(cx - 26f, cy - 42f + bobOffsetY)
                           close()
                       }
                       drawPath(path = path, color = Color(0xFFE0F7FA))
                       
                       // Side blade highlights (Gold accents)
                       drawCircle(
                           color = Color(0xFFFFB74D),
                           radius = 3f,
                           center = Offset(cx - 22f, cy - 40f + bobOffsetY)
                       )
                   }

                   // 1. Draw Legs
                   val legLeftY = when (state) {
                       AvatarState.WALKING -> if (animationFrame % 2 == 0) cy + 22f else cy + 16f
                       AvatarState.DRAGGED -> cy + 24f + idlescale
                       AvatarState.SITTING -> cy + 17f
                       else -> cy + 20f + bobOffsetY
                   }

                   val legRightY = when (state) {
                       AvatarState.WALKING -> if (animationFrame % 2 == 1) cy + 22f else cy + 16f
                       AvatarState.DRAGGED -> cy + 20f - idlescale
                       AvatarState.SITTING -> cy + 17f
                       else -> cy + 20f + bobOffsetY
                   }

                   // Left Leg
                   drawRoundRect(
                       color = Color(0xFF263238),
                       topLeft = Offset(cx - 10f, legLeftY),
                       size = Size(7f, 10f),
                       cornerRadius = CornerRadius(2f, 2f)
                   )
                   drawRoundRect(
                       color = Color(0xFFFFD54F),
                       topLeft = Offset(cx - 10f, legLeftY + 8f),
                       size = Size(8f, 3f),
                       cornerRadius = CornerRadius(1f, 1f)
                   )

                   // Right Leg
                   drawRoundRect(
                       color = Color(0xFF263238),
                       topLeft = Offset(cx + 3f, legRightY),
                       size = Size(7f, 10f),
                       cornerRadius = CornerRadius(2f, 2f)
                   )
                   drawRoundRect(
                       color = Color(0xFFFFD54F),
                       topLeft = Offset(cx + 2f, legRightY + 8f),
                       size = Size(8f, 3f),
                       cornerRadius = CornerRadius(1f, 1f)
                   )

                   // 2. Draw Scarf Trail (behind the body)
                   drawRoundRect(
                       color = Color(0xFFD32F2F),
                       topLeft = Offset(cx - 16f, cy + 4f + bobOffsetY),
                       size = Size(6f, 16f),
                       cornerRadius = CornerRadius(2f, 2f)
                   )

                   // 3. Draw Body
                   drawRoundRect(
                       color = Color(0xFF212121),
                       topLeft = Offset(cx - 12f * sX, cy - 8f + bobOffsetY),
                       size = Size(24f * sX, 24f * scaleY),
                       cornerRadius = CornerRadius(4f, 4f)
                   )

                   // Silver Breastplate Overlay
                   drawRoundRect(
                       color = Color(0xFFECEFF1),
                       topLeft = Offset(cx - 9f * sX, cy - 6f + bobOffsetY),
                       size = Size(18f * sX, 13f * scaleY),
                       cornerRadius = CornerRadius(3f, 3f)
                   )

                   // Gold chest jewel
                   drawCircle(
                       color = Color(0xFFFFD54F),
                       radius = 3f * sX,
                       center = Offset(cx, cy + bobOffsetY)
                   )

                   // 4. Draw Arms
                   val armLeftY = cy - 2f + bobOffsetY
                   val armRightY = cy - 2f + bobOffsetY
                   if (state == AvatarState.CHEERING) {
                       // Left Arm raised
                       drawRoundRect(
                           color = Color(0xFF212121),
                           topLeft = Offset(cx - 16f, cy - 12f + bobOffsetY),
                           size = Size(5f, 12f),
                           cornerRadius = CornerRadius(2f, 2f)
                       )
                       drawCircle(
                           color = Color(0xFFFFE0B2),
                           radius = 3f,
                           center = Offset(cx - 13.5f, cy - 13f + bobOffsetY)
                       )

                       // Right Arm raised
                       drawRoundRect(
                           color = Color(0xFF212121),
                           topLeft = Offset(cx + 11f, cy - 12f + bobOffsetY),
                           size = Size(5f, 12f),
                           cornerRadius = CornerRadius(2f, 2f)
                       )
                       drawCircle(
                           color = Color(0xFFFFE0B2),
                           radius = 3f,
                           center = Offset(cx + 13.5f, cy - 13f + bobOffsetY)
                       )
                   } else if (state == AvatarState.DRAGGED) {
                       // Arms flailed sideways
                       drawRoundRect(
                           color = Color(0xFF212121),
                           topLeft = Offset(cx - 18f, cy + bobOffsetY),
                           size = Size(10f, 5f),
                           cornerRadius = CornerRadius(1f, 1f)
                       )
                       drawRoundRect(
                           color = Color(0xFF212121),
                           topLeft = Offset(cx + 8f, cy + bobOffsetY),
                           size = Size(10f, 5f),
                           cornerRadius = CornerRadius(1f, 1f)
                       )
                   } else {
                       // Normal Arms dangling
                       drawRoundRect(
                           color = Color(0xFF212121),
                           topLeft = Offset(cx - 15f, armLeftY),
                           size = Size(5f, 10f),
                           cornerRadius = CornerRadius(2f, 2f)
                       )
                       drawRoundRect(
                           color = Color(0xFFECEFF1),
                           topLeft = Offset(cx - 15f, armLeftY + 8f),
                           size = Size(5f, 3f),
                           cornerRadius = CornerRadius(1f, 1f)
                       )

                       drawRoundRect(
                           color = Color(0xFF212121),
                           topLeft = Offset(cx + 10f, armRightY),
                           size = Size(5f, 10f),
                           cornerRadius = CornerRadius(2f, 2f)
                       )
                       drawRoundRect(
                           color = Color(0xFFECEFF1),
                           topLeft = Offset(cx + 10f, armRightY + 8f),
                           size = Size(5f, 3f),
                           cornerRadius = CornerRadius(1f, 1f)
                       )

                       // Royal Aegis Kite Shield (matching Vector Knight 24fps silhouette)
                       val shieldOuter = Path().apply {
                           moveTo(cx + 6f, armRightY + 1f)
                           lineTo(cx + 21f, armRightY + 3f)
                           lineTo(cx + 20f, armRightY + 14f)
                           lineTo(cx + 13.5f, armRightY + 22f)
                           lineTo(cx + 7f, armRightY + 14f)
                           close()
                       }
                       drawPath(path = shieldOuter, color = Color(0xFFF59E0B))
                       val shieldInner = Path().apply {
                           moveTo(cx + 8f, armRightY + 3f)
                           lineTo(cx + 19f, armRightY + 4.5f)
                           lineTo(cx + 18.2f, armRightY + 13.2f)
                           lineTo(cx + 13.5f, armRightY + 19.5f)
                           lineTo(cx + 8.8f, armRightY + 13.2f)
                           close()
                       }
                       drawPath(path = shieldInner, color = Color(0xFF0EA5E9))
                       drawRoundRect(
                           color = Color(0xFFFEF08A),
                           topLeft = Offset(cx + 12.5f, armRightY + 5f),
                           size = Size(2f, 12f),
                           cornerRadius = CornerRadius(1f, 1f)
                       )
                       drawRoundRect(
                           color = Color(0xFFFEF08A),
                           topLeft = Offset(cx + 9.5f, armRightY + 9.5f),
                           size = Size(8f, 2f),
                           cornerRadius = CornerRadius(1f, 1f)
                       )
                   }

                   // 5. Draw Head
                   val headY = cy - 25f + bobOffsetY
                   drawRoundRect(
                       color = Color(0xFFFFE0B2),
                       topLeft = Offset(cx - 14f * sX, headY),
                       size = Size(28f * sX, 20f * scaleY),
                       cornerRadius = CornerRadius(6f, 6f)
                   )

                   // Blushing cheeks
                   drawCircle(
                       color = Color(0x7FFF8A80),
                       radius = 3f,
                       center = Offset(cx - 9f * sX, headY + 12f * scaleY)
                   )
                   drawCircle(
                       color = Color(0x7FFF8A80),
                       radius = 3f,
                       center = Offset(cx + 9f * sX, headY + 12f * scaleY)
                   )

                   // 6. Scarf knot (around neck)
                   drawRoundRect(
                       color = Color(0xFFE53935),
                       topLeft = Offset(cx - 14f * sX, cy - 10f + bobOffsetY),
                       size = Size(28f * sX, 6f),
                       cornerRadius = CornerRadius(3f, 3f)
                   )
                   drawCircle(
                       color = Color(0xFF990000),
                       radius = 3f,
                       center = Offset(cx - 11f * sX, cy - 7f + bobOffsetY)
                   )

                   // 7. Hair
                   drawRoundRect(
                       color = Color(0xFF4A148C),
                       topLeft = Offset(cx - 16f * sX, headY - 4f),
                       size = Size(32f * sX, 10f * scaleY),
                       cornerRadius = CornerRadius(4f, 4f)
                   )

                   rotate(degrees = hairSway, pivot = Offset(cx, headY)) {
                       drawRoundRect(
                           color = Color(0xFF6A1B9A),
                           topLeft = Offset(cx - 15f * sX, headY - 3f),
                           size = Size(30f * sX, 12f),
                           cornerRadius = CornerRadius(6f, 6f)
                       )
                       drawRoundRect(
                           color = Color(0xFF6A1B9A),
                           topLeft = Offset(cx - 15f * sX, headY),
                           size = Size(5f, 15f),
                           cornerRadius = CornerRadius(2f, 2f)
                       )
                       drawRoundRect(
                           color = Color(0xFF6A1B9A),
                           topLeft = Offset(cx + 10f * sX, headY),
                           size = Size(5f, 15f),
                           cornerRadius = CornerRadius(2f, 2f)
                       )
                       val forepath = Path().apply {
                           moveTo(cx - 3f, headY + 4f)
                           lineTo(cx + 3f, headY + 4f)
                           lineTo(cx, headY + 12f)
                           close()
                       }
                       drawPath(path = forepath, color = Color(0xFF6A1B9A))
                   }

                   // 8. Eyes & Mouth
                   when (state) {
                       AvatarState.DRAGGED -> {
                           drawOutlineCircle(Color(0xFF000000), Offset(cx - 6f, headY + 9f), 4f, 2f)
                           drawOutlineCircle(Color(0xFF000000), Offset(cx + 6f, headY + 9f), 4f, 2f)

                           drawCircle(
                               color = Color(0xFFE53935),
                               radius = 3f,
                               center = Offset(cx, headY + 15f)
                           )
                       }
                       AvatarState.CHEERING -> {
                           drawHappyLeftEye(Color(0xFF4A148C), Offset(cx - 7f, headY + 8f))
                           drawHappyRightEye(Color(0xFF4A148C), Offset(cx + 7f, headY + 8f))

                           val smilePath = Path().apply {
                               moveTo(cx - 4f, headY + 14f)
                               quadraticToTo(cx, headY + 18f, cx + 4f, headY + 14f)
                           }
                           drawPath(path = smilePath, color = Color(0xFF4A148C), style = androidx.compose.ui.graphics.drawscope.Stroke(width = 2f))
                       }
                       else -> {
                           drawRoundRect(
                               color = Color(0xFF1A1A54),
                               topLeft = Offset(cx - 8f, headY + 7f),
                               size = Size(5f, 7f),
                               cornerRadius = CornerRadius(1.5f, 1.5f)
                           )
                           drawRect(
                               color = Color(0xFFFFD54F),
                               topLeft = Offset(cx - 7f, headY + 11f),
                               size = Size(2f, 2f)
                           )

                           drawRoundRect(
                               color = Color(0xFF1A1A54),
                               topLeft = Offset(cx + 3f, headY + 7f),
                               size = Size(5f, 7f),
                               cornerRadius = CornerRadius(1.5f, 1.5f)
                           )
                           drawRect(
                               color = Color(0xFFFFD54F),
                               topLeft = Offset(cx + 4f, headY + 11f),
                               size = Size(2f, 2f)
                           )

                           val mouthY = headY + 14f
                           val basicMouth = Path().apply {
                               moveTo(cx - 2f, mouthY)
                               quadraticToTo(cx, mouthY + 1.5f, cx + 2f, mouthY)
                           }
                           drawPath(path = basicMouth, color = Color(0xFF4A148C), style = androidx.compose.ui.graphics.drawscope.Stroke(width = 1.5f))
                       }
                   }
               }
           }
       }

       companion object {
           val TOKO_SHIMEJI = CompanionShell(
               id = "toko_shimeji",
               name = "Toko",
               description = "The original 48-frame Toko desktop companion. Climbs, sits, celebrates, and runs around your screen.",
               type = ShellType.SPRITE_PNG,
               assetDirectory = "aria",
               bannerColor = Color(0xFF10B981), // Green
               accentColor = Color(0xFF10B981),
               deployCount = "14.2k"
           )

           val LUFFY_SHIMEJI = CompanionShell(
               id = "luffy_shimeji",
               name = "Straw Hat Luffy",
               description = "The future Pirate King! Animates using the sequential 1024x1024 high-definition sprite sheet.",
               type = ShellType.SPRITE_SHEET,
               assetDirectory = "luffy",
               bannerColor = Color(0xFFEF4444), // Red
               accentColor = Color(0xFFFFB74D), // Yellow / Orange
               deployCount = "28.9k"
           )

           val ZERO_TWO_SHIMEJI = CompanionShell(
               id = "zero_two_shimeji",
               name = "Zero Two",
               description = "Code:002 from Darling in the Franxx. Mischievous, sweet-loving klaxosaur pilot with red horns and honey lollipops!",
               type = ShellType.SPRITE_SHEET,
               assetDirectory = "zerotwo",
               bannerColor = Color(0xFFF43F5E), // Vibrant Crimson / Rose
               accentColor = Color(0xFFF472B6), // Soft Sakura Pink
               deployCount = "34.7k"
           )

           val ANTIGRAVITY_SHIMEJI = CompanionShell(
               id = "antigravity_shimeji",
               name = "Antigravity",
               description = "Nobel-class AI entity in chibi form! Equipped with starlight twintails, floating halo, quantum boba tea, zero-gravity levitation, and digital holographic hearts.",
               type = ShellType.SPRITE_SHEET,
               assetDirectory = "antigravity",
               bannerColor = Color(0xFF8B5CF6), // Cosmic Violet
               accentColor = Color(0xFF06B6D4), // Cyber Cyan
               deployCount = "48.2k"
           )

           val GOJO_SHIMEJI = CompanionShell(
               id = "gojo_shimeji",
               name = "Satoru Gojo",
               description = "The Honored One from Jujutsu Kaisen. Equipped with spiky white hair, blindfold, Sendai Kikufuku mochi feast, Infinity float, and Six Eyes finger gun wink.",
               type = ShellType.SPRITE_SHEET,
               assetDirectory = "gojo",
               bannerColor = Color(0xFF1E1B4B), // Midnight Jujutsu Indigo
               accentColor = Color(0xFF38BDF8), // Crystalline Six Eyes Cyan
               deployCount = "52.6k"
           )

            val ROZ_SHIMEJI = CompanionShell(
                id = "roz_shimeji",
                name = "Roz (Unit 7134)",
                description = "Gentle wild robot companion forged in Hextech brass and forest moss. Features clockwork strides, glowing Hextech core, thruster levitation, and Brightbill chick.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "roz",
                bannerColor = Color(0xFFD97706), // Warm Hextech Brass / Amber
                accentColor = Color(0xFF06B6D4), // Luminous Azure Hextech Cyan
                deployCount = "39.4k"
            )

            val JENNIE_SHIMEJI = CompanionShell(
                id = "jennie_shimeji",
                name = "Jennie (BLACKPINK)",
                description = "The human Chanel & BLACKPINK K-pop queen. Features iconic cat-eye gaze, chic runway struts, strawberry latte & macaron treats, Solo point-dance spin, dumpling cheeks, and sweet pink heart kisses.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "jennie",
                bannerColor = Color(0xFF18181B), // Haute Couture Midnight Black
                accentColor = Color(0xFFF472B6), // Blush Pink / Chanel Rose
                deployCount = "64.8k"
            )

            val LISA_SHIMEJI = CompanionShell(
                id = "lisa_shimeji",
                name = "Lalisa (Lisa)",
                description = "Global dance phenom & rap powerhouse. Features iconic bangs, high ponytail, star-studded streetwear, Thai roti snacks, breakdance freezes, and electric Rockstar winks.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "lisa",
                bannerColor = Color(0xFFF59E0B), // LALISA Gold / Amber
                accentColor = Color(0xFFE11D48), // Electric Rockstar Crimson
                deployCount = "72.1k"
            )

            val PIP_SHIMEJI = CompanionShell(
                id = "pip_shimeji",
                name = "Pip (Unit P-109)",
                description = "The endearing retro-futuristic robot companion synthesized with Nano Banana 2! Features glowing warm-cyan digital eyes, twitching clover sprout antenna, floating magnetic mittens, umbrella balloon float, golden AA battery treats, and origami flower heart gifts.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "pip",
                bannerColor = Color(0xFF10B981), // Fresh Mint Clover Green
                accentColor = Color(0xFFFBBF24), // Warm Buttercup Amber
                deployCount = "88.6k"
            )

            val CHOPPER_SHIMEJI = CompanionShell(
                id = "chopper_shimeji",
                name = "Tony Tony Chopper",
                description = "The beloved cotton-candy-loving reindeer doctor of the Straw Hat Pirates! Equipped with Rumble Ball Guard Point puff, blue nose, medical backpack, shy noodle dance, and sweet cotton candy feast.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "chopper",
                bannerColor = Color(0xFFF43F5E), // Rose / Doctor hat pink
                accentColor = Color(0xFF38BDF8), // Cobalt / Sky blue nose
                deployCount = "95.4k"
            )

            val SORA_SHIMEJI = CompanionShell(
                id = "sora_shimeji",
                name = "Sora (Athletic Runner)",
                description = "East Asian athletic beauty in asymmetrical single-mesh crop top, runner shorts, high ponytail, and combat boots. Dynamic sprinter with high-kick cheering, energetic bento snack, and gravity-defying athletic leaps.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "sora",
                bannerColor = Color(0xFF1E293B), // Slate Tech Charcoal
                accentColor = Color(0xFF38BDF8), // Cyan Mesh Accent / Sky Blue
                deployCount = "78.2k"
            )

            val CYRA_SHIMEJI = CompanionShell(
                id = "cyra_shimeji",
                name = "Cyra (Cyberpunk Vanguard)",
                description = "Cyberpunk warrior woman with bronze skin, platinum-white braided hair, dark cowl neck, spine tattoos, black cargo pants, and cyan cybernetic arm. Tactical vanguard with neon cyber-blade discharge, battery cell recharge, and bionic jump-jets.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "cyra",
                bannerColor = Color(0xFF0F172A), // Tactical Cyber Midnight
                accentColor = Color(0xFF06B6D4), // Luminous Bionic Cyan
                deployCount = "84.5k"
            )

            val VIPER_SHIMEJI = CompanionShell(
                id = "viper_shimeji",
                name = "Viper (K-Pop Assassin)",
                description = "Deadly chic K-pop ninja assassin with dark bob hair, beauty mark, sheer white crop top over black nano bodysuit, red flowing silk scarf, mandala tattoos, and dual naginata blades. Blends stage-ready glamour with lightning-fast shadow strikes.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "viper",
                bannerColor = Color(0xFF18181B), // Shadow Assassin Obsidian
                accentColor = Color(0xFFE11D48), // Crimson Silk Red
                deployCount = "91.3k"
            )

            val RETRO_KNIGHT = CompanionShell(
               id = "retro_knight",
               name = "Sovereign Retro Knight",
               description = "Drawn entirely in lightweight vector paths. Comes equipped with a wooden polearm and a protective iron crest.",
               type = ShellType.PROCEDURAL_KNIGHT,
               assetDirectory = "knight",
               bannerColor = Color(0xFF3B82F6), // Blue
               accentColor = Color(0xFF3B82F6),
               deployCount = "8.4k"
           )

           val COSMIC_SINGULARITY = CompanionShell(
               id = "cosmic_singularity",
               name = "Cosmic Singularity",
               description = "A dynamic, zero-overhead energetic singularity. Radiates geometric telemetry waves based on active actions.",
               type = ShellType.PROCEDURAL_COSMIC,
               bannerColor = Color(0xFFA855F7), // Purple
               accentColor = Color(0xFFA855F7),
               deployCount = "5.1k"
           )

           val CUSTOM_HOLO_CORE = CompanionShell(
               id = "custom_holo_core",
               name = "Uploaded Holo-Core",
               description = "A futuristic matrix field generated on-the-fly. Customizable with custom particle shapes and wavelengths.",
               type = ShellType.CUSTOM_HOLO,
               bannerColor = Color(0xFFEC4899), // Pink
               accentColor = Color(0xFFEC4899),
               deployCount = "11.3k",
               customHoloStyle = "Matrix Nodes"
           )

           val MENHERA_CHAN = CompanionShell(
               id = "menhera_chan",
               name = "Kurumi Nanase",
               description = "The iconic animated sticker girl from LINE, WeChat & KakaoTalk. Marches, celebrates, peeks from borders, and rests on your screen in her cozy black hoodie.",
               type = ShellType.SPRITE_PNG,
               assetDirectory = "menhera",
               bannerColor = Color(0xFFF472B6), // Soft sticker pink
               accentColor = Color(0xFF1F2937), // Slate black hoodie accent
               deployCount = "42.8k"
           )

           val ZORO_SHIMEJI = CompanionShell(
               id = "zoro_shimeji",
               name = "Roronoa Zoro",
               description = "The Pirate Hunter & Master Swordsman of the Straw Hats. Full-body companion equipped with Santoryu Three-Sword Style, zen meditation, and emerald katana slashes.",
               type = ShellType.SPRITE_PNG,
               assetDirectory = "zoro",
               bannerColor = Color(0xFF059669), // Emerald samurai green
               accentColor = Color(0xFF10B981),
               deployCount = "38.5k"
           )

           val ROBIN_SHIMEJI = CompanionShell(
               id = "robin_shimeji",
               name = "Nico Robin",
               description = "The Devil Child & Archaeologist of the Straw Hats in high-fashion Arcane styling. Full-body companion equipped with Hana Hana no Mi blooming clutches, ancient tome reading, and teasing flower kisses.",
               type = ShellType.SPRITE_PNG,
               assetDirectory = "robin",
               bannerColor = Color(0xFF8B5CF6), // Arcane violet / Piltover purple
               accentColor = Color(0xFFA78BFA),
               deployCount = "45.1k"
           )

            val NAMI_SHIMEJI = CompanionShell(
                id = "nami_shimeji",
                name = "Nami (Cat Burglar)",
                description = "The brilliant Navigator of the Straw Hat Pirates! Equipped with Clima-Tact weather staff thunderbolts, sweet tangerine feasts, money berry winks, and high-speed navigation sprints.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "nami",
                bannerColor = Color(0xFFF97316), // Tangerine Orange
                accentColor = Color(0xFF0EA5E9), // Sky Blue / Clima-Tact Cyan
                deployCount = "89.4k"
            )

            val SANJI_SHIMEJI = CompanionShell(
                id = "sanji_shimeji",
                name = "Sanji (Black Leg)",
                description = "The chivalrous master chef of the Straw Hat Pirates! Equipped with Diable Jambe fiery flame kicks, gourmet sauté cooking, swooning heart eyes, and gentleman bowing.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "sanji",
                bannerColor = Color(0xFF1E293B), // Midnight Suit Charcoal
                accentColor = Color(0xFFF59E0B), // Diable Jambe Flame Amber
                deployCount = "92.8k"
            )

            val USOPP_SHIMEJI = CompanionShell(
                id = "usopp_shimeji",
                name = "God Usopp",
                description = "The legendary sniper of the Straw Hat Pirates! Equipped with Kuro Kabuto slingshot trick-shots, 100-Ton hammer heaves, cowardly knees-shaking panic, and triumphant victory cheers.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "usopp",
                bannerColor = Color(0xFFD97706), // Sniper Ochre Amber
                accentColor = Color(0xFF84CC16), // Pop Green Leaf
                deployCount = "76.3k"
            )

            val FRANKY_SHIMEJI = CompanionShell(
                id = "franky_shimeji",
                name = "Franky (Cyborg)",
                description = "The flamboyant cyborg shipwright of the Thousand Sunny! Equipped with the iconic SUPER pose, cola bottle fuel chugs, radical beam strikes, and star boxing glove knuckle clashes.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "franky",
                bannerColor = Color(0xFF06B6D4), // Bright Cyan Pompadour
                accentColor = Color(0xFFEF4444), // Hawaiian Shirt Crimson
                deployCount = "81.9k"
            )

            val BROOK_SHIMEJI = CompanionShell(
                id = "brook_shimeji",
                name = "Soul King Brook",
                description = "The humming swordsman & Soul King musician of the Straw Hat Pirates! Equipped with classical violin sonatas, Soul King electric guitar solos, Soul Solid cane-sword freezing slashes, and tea-sipping Yohoho laughter.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "brook",
                bannerColor = Color(0xFF38BDF8), // Chilling Soul Blue / Afro Black
                accentColor = Color(0xFFA855F7), // Soul King Rock Violet
                deployCount = "87.1k"
            )

            val JINBE_SHIMEJI = CompanionShell(
                id = "jinbe_shimeji",
                name = "Jinbe (Knight of the Sea)",
                description = "The wise helmsman & First Son of the Sea! Equipped with Fish-Man Karate water current manipulation, Arabesque brick-fist punches, sumo earth stomps, and calm maritime composure.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "jinbe",
                bannerColor = Color(0xFF0284C7), // Whale Shark Ocean Azure
                accentColor = Color(0xFFEAB308), // Sun Haori Golden Yellow
                deployCount = "83.6k"
            )

            val HINATA_SHIMEJI = CompanionShell(
                id = "hinata_shimeji",
                name = "Hinata Hyūga (The Last)",
                description = "22-year-old Hyūga heiress in The Last era. Equipped with Byakugan ocular insight, Twin Lion Fists chakra roar, Gentle Step strikes, graceful green tea ceremony, and shy finger-tapping smiles.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "hinata",
                bannerColor = Color(0xFF7C3AED), // Noble Lavender / Violet
                accentColor = Color(0xFF38BDF8), // Twin Lion Cyan Chakra
                deployCount = "98.4k"
            )

            val LAW_SHIMEJI = CompanionShell(
                id = "law_shimeji",
                name = "Trafalgar D. Water Law",
                description = "Captain of the Heart Pirates and Surgeon of Death. Equipped with Kikoku nodachi sword, expanding spherical blue Room, spatial shambles displacement, and spotted fur cap.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "law",
                bannerColor = Color(0xFF0F172A), // Midnight Slate
                accentColor = Color(0xFF06B6D4), // Spatial Room Cyan
                deployCount = "99.8k"
            )

            val NEZUKO_SHIMEJI = CompanionShell(
                id = "nezuko_shimeji",
                name = "Nezuko Kamado",
                description = "Beloved demon girl with bamboo muzzle and pink kimono. Equipped with iconic flutter-arm sprints, cozy tatami naps, and blazing magenta Blood Demon Art pyrokinesis.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "nezuko",
                bannerColor = Color(0xFFF472B6), // Sakura Blossom Pink
                accentColor = Color(0xFFEC4899), // Demon Flame Magenta
                deployCount = "118.5k"
            )

            val MEL_SHIMEJI = CompanionShell(
                id = "mel_shimeji",
                name = "Councilor Mel Medarda",
                description = "Councilor of Piltover and aristocrat of the Medarda clan. Adorned in rich 2D hand-painted oil textures over 3D modeling, gold braided rings, Noxian shoulder armor, and radiant Golden Aegis magic.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "mel",
                bannerColor = Color(0xFFFEF3C7), // Regal Warm Gold
                accentColor = Color(0xFFF59E0B), // Solar Amber
                deployCount = "135.2k"
            )

            val CAITLYN_SHIMEJI = CompanionShell(
                id = "caitlyn_shimeji",
                name = "Sheriff Caitlyn Kiramman",
                description = "Sheriff of Piltover and ace investigator. Equipped with custom Hextech sniper rifle, enforcer uniform with gold trim, sharp tactical maneuvers, and lethal crosshair precision.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "caitlyn",
                bannerColor = Color(0xFF0F172A), // Deep Navy Slate
                accentColor = Color(0xFF38BDF8), // Hextech Beam Cyan
                deployCount = "142.7k"
            )

            val JINX_SHIMEJI = CompanionShell(
                id = "jinx_shimeji",
                name = "Chibi Jinx",
                description = "The manic Loose Cannon of Zaun in adorable chibi shimeji form. Floor-length blue braids, glowing pink eyes, chomper grenades, and her signature Fishbones rocket launcher.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "jinx",
                bannerColor = Color(0xFFFCE7F3), // Shimmer Pink
                accentColor = Color(0xFFF43F5E), // Manic Rose
                deployCount = "168.4k"
            )

            val VI_SHIMEJI = CompanionShell(
                id = "vi_shimeji",
                name = "Chibi Vi",
                description = "The fearless Enforcer of Piltover in tough chibi shimeji form. Pink undercut hair, 'VI' cheek tattoo, red leather jacket, and massive pneumatic Atlas Hextech power gauntlets.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "vi",
                bannerColor = Color(0xFFFEE2E2), // Enforcer Crimson
                accentColor = Color(0xFFEF4444), // Hextech Impact Red
                deployCount = "159.1k"
            )

            val ORBI_PINK_SHIMEJI = CompanionShell(
                id = "orbi_pink_shimeji",
                name = "Orbi Pink",
                description = "Gentle pastel pink floating orb companion. Features smooth alpha physics, winter earmuffs, joyous cheer bounces, and magical snow day flurries.",
                type = ShellType.SPRITE_PNG,
                assetDirectory = "orbi_pink",
                bannerColor = Color(0xFFFCE7F3), // Soft Rose Pink
                accentColor = Color(0xFFEC4899), // Neon Pink Glow
                deployCount = "86.4k"
            )

            val ORBI_NAVY_SHIMEJI = CompanionShell(
                id = "orbi_navy_shimeji",
                name = "Orbi Navy",
                description = "Midnight navy cybernetic orb companion. Smooth hovering dynamics, responsive landing squash, emotional tear drops, and celebratory snow day flurries.",
                type = ShellType.SPRITE_PNG,
                assetDirectory = "orbi_navy",
                bannerColor = Color(0xFFE0E7FF), // Cosmic Indigo
                accentColor = Color(0xFF4338CA), // Deep Navy Pulse
                deployCount = "91.2k"
            )

            val HOT_TA_SHIMEJI = CompanionShell(
                id = "hot_ta_shimeji",
                name = "Hot TA",
                description = "Chic academic mentor and resident teaching assistant. Features precision vector rendering, espresso designer glasses, hazel-amber eyes, and a holographic code review tablet.",
                type = ShellType.SPRITE_PNG,
                assetDirectory = "hot_ta",
                bannerColor = Color(0xFFFDF2F8), // Soft Chic Rose
                accentColor = Color(0xFF831843), // Espresso Rose Accent
                deployCount = "104.5k"
            )

            val EKKO_SHIMEJI = CompanionShell(
                id = "ekko_shimeji",
                name = "Ekko",
                description = "The Boy Who Shattered Time from Arcane. Leader of the Firelights with hoverboard surfing, Z-Drive temporal rewind, and signature chronobreak strike.",
                type = ShellType.SPRITE_PNG,
                assetDirectory = "ekko",
                bannerColor = Color(0xFFD1FAE5), // Mint Green Pastel
                accentColor = Color(0xFF10B981), // Neon Emerald Pulse
                deployCount = "128.4k"
            )

            val VESPER_SHIMEJI = CompanionShell(
                id = "vesper_shimeji",
                name = "Vesper (Astral Sorceress)",
                description = "Astral Starlight Sorceress with lavender-silver gradient bob, cyan glowing tips, crescent moon hairpin, midnight constellation dress, and Crescent-Moon Starlight Wand. Casts Astral Nova starstorms.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "vesper",
                bannerColor = Color(0xFFF3E8FF), // Soft Astral Lavender
                accentColor = Color(0xFF8B5CF6), // Starlight Violet
                deployCount = "146.2k"
            )

            val IGNIS_SHIMEJI = CompanionShell(
                id = "ignis_shimeji",
                name = "Ignis (Solar Ember Spirit)",
                description = "Male humanoid fire elemental with volcanic-bronze skin, glowing ember cheek markings, obsidian horns, crimson-to-gold flame hair, charcoal-red vest, and blazing Solar Flare punches.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "ignis",
                bannerColor = Color(0xFFFFEDD5), // Warm Solar Amber Pastel
                accentColor = Color(0xFFF97316), // Blazing Ember Orange
                deployCount = "164.8k"
            )

            val DRACO_SHIMEJI = CompanionShell(
                id = "draco_shimeji",
                name = "Draco Malfoy (Slytherin Heiress)",
                description = "Female Draco Malfoy in 2D anime chibi form. Sleek platinum-silver hair with silver ribbon, icy grey eyes, Hogwarts Slytherin robes, Great Hall banquet feasts, and Serpensortia wand spells.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "draco",
                bannerColor = Color(0xFFD1FAE5), // Slytherin Silver-Emerald Pastel
                accentColor = Color(0xFF10B981), // Slytherin Emerald Glow
                deployCount = "174.2k"
            )

            val HARRY_SHIMEJI = CompanionShell(
                id = "harry_shimeji",
                name = "Harry Potter (Boy Who Lived)",
                description = "The Boy Who Lived in 2D anime chibi form. Messy jet-black hair, round glasses, forehead lightning scar, Gryffindor scarlet-gold scarf, Great Hall roast feasts, and Expelliarmus wand spells.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "harry",
                bannerColor = Color(0xFFFEE2E2), // Gryffindor Scarlet Pastel
                accentColor = Color(0xFFEF4444), // Crimson Spell Glow
                deployCount = "189.6k"
            )

            val KAORI_SHIMEJI = CompanionShell(
                id = "kaori_shimeji",
                name = "Kaori (Ember Koi Mystic)",
                description = "Streetwear flame mystic in 2D anime chibi form. Dusty lavender-violet wavy bob with amber-orange inner highlights, golden-amber eyes, flame crop tank, right-arm flame tattoo, Koi-embroidered black joggers, wooden Geta sandals, and blazing Koi Blaze eruptions.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "kaori",
                bannerColor = Color(0xFFF5F3FF), // Dusty Violet-Amber Pastel
                accentColor = Color(0xFFF97316), // Ember Koi Orange Glow
                deployCount = "198.4k"
            )

            val KORRA_SHIMEJI = CompanionShell(
                id = "korra_shimeji",
                name = "Avatar Korra",
                description = "Southern Water Tribe Avatar in ultra-smooth 24-frame 2D anime chibi form. Sky-cerulean eyes, dark brown ponytail with Water Tribe hair loopies, fur-trimmed cerulean tunic, and full 24-frame mastery of Water, Earth, Fire, Air, and the glowing Avatar State.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "korra",
                bannerColor = Color(0xFFE0F2FE), // Glacier Water Tribe Pastel
                accentColor = Color(0xFF0EA5E9), // Sky-Cerulean Avatar Glow
                deployCount = "312.0k"
            )

            val DRACO_24FPS_SHIMEJI = CompanionShell(
                id = "draco_24fps_shimeji",
                name = "Draco Malfoy 24fps (Slytherin Heiress)",
                description = "Ultra-smooth 24fps Slytherin heiress in 2D anime chibi form! Platinum-silver half-up twin ribbons, emerald eyes, hawthorn wand, and 46 full 24-frame @ 24fps animations—including Protego, Lumos Maxima, Wingardium Leviosa, Rictusempra, Glacius, Incendio, Earl Grey tea, spellbook runes, snowy ferret, silver mirror, and progressive Harry Potter couple reactions.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "draco_24fps",
                bannerColor = Color(0xFFD1FAE5), // Slytherin Silver-Emerald Pastel
                accentColor = Color(0xFF10B981), // Emerald Serpensortia Glow
                deployCount = "340.0k"
            )

            val ANTIGRAVITY_TA_24FPS_SHIMEJI = CompanionShell(
                id = "antigravity_ta_24fps_shimeji",
                name = "Antigravity Cyber TA 24fps (Tsundere Sensei)",
                description = "Ultra-smooth 24fps Cyberpunk 2077 tsundere teaching assistant shell for Antigravity! Jet-black hair tied up sometimes (high ponytail, cute messy bun, or flowing loose—zero glasses), roomy larger dark-charcoal cargo utility bib overalls over a crisp white crop-top sports bra with exposed midriff (no skirt, no stockings), zero-G holographic halo, and 34 sequential 24-frame strips.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "antigravity_ta_24fps",
                bannerColor = Color(0xFFFDF2F8), // Cyber Magenta Pastel
                accentColor = Color(0xFFEC4899), // Hot-Magenta Zero-G Glow
                deployCount = "388.0k"
            )

            val LUFFY_24FPS_SHIMEJI = CompanionShell(
                id = "luffy_24fps_shimeji",
                name = "Monkey D. Luffy 24fps (Straw Hat Captain)",
                description = "Ultra-smooth 24fps Sequential Strip edition of Straw Hat Captain Monkey D. Luffy! Features iconic straw hat, crimson cardigan, chest X-scar, yellow sash, 29 full 24-frame @ 24fps animations, and live Drums of Liberation awakening into Sun God Nika Gear 5!",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "luffy_24fps",
                bannerColor = Color(0xFFFEF2F2), // Warm Straw-Hat Crimson Pastel
                accentColor = Color(0xFFEF4444), // Captain Crimson Glow
                deployCount = "410.0k"
            )

            val LUFFY_GEAR5_24FPS_SHIMEJI = CompanionShell(
                id = "luffy_gear5_24fps_shimeji",
                name = "Luffy Gear 5 24fps (Sun God Nika)",
                description = "Awakened Sun God Nika Gear 5 Monkey D. Luffy in ultra-smooth 24fps! Pure cloud-white flame-curled hair, floating hagoromo steam-cloud scarf, crimson-gold eyes, purple waist sash, and 100% action-key parity (29 sequential 24-frame @ 24fps strips) with Base Luffy 24fps!",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "luffy_gear5_24fps",
                bannerColor = Color(0xFFF5F3FF), // Sun God Cloud-Violet Pastel
                accentColor = Color(0xFFC084FC), // Nika Violet-Cloud Glow
                deployCount = "450.0k"
            )

            val REI_AYANAMI_24FPS_SHIMEJI = CompanionShell(
                id = "rei_ayanami_24fps_shimeji",
                name = "Rei Ayanami 24fps (First Children • Eva-00)",
                description = "First Children & Evangelion Unit-00 Pilot Rei Ayanami in ultra-smooth 24fps! Sleek mostly-black NERV 00 plugsuit with tasteful warm orange and crisp white accents, pale ice-blue hair, glowing crimson eyes, and 29 sequential 24-frame @ 24fps actions including sustained Evangelion Entry Plug pilot chair boarding, Prototype Eva Unit-00 launch, LCL synchro calibration, A.T. Field barrier, Lance of Longinus, garlic ramen, and moonlight zero-G float!",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "rei_ayanami_24fps",
                bannerColor = Color(0xFFF0F9FF), // Pale Ice-Blue Lunar Pastel
                accentColor = Color(0xFF7DD3FC), // Rei Ice-Blue Synchro Glow
                deployCount = "425.0k"
            )

            val ANTIGRAVITY_WITCH_24FPS_SHIMEJI = CompanionShell(
                id = "antigravity_witch_24fps_shimeji",
                name = "Antigravity (Android Witch 24fps)",
                description = "Teasing, flirty hatless Android Witch avatar for Antigravity in ultra-smooth 24fps! Flowing dark midnight waves, luminous amber-orange eyes, sleek form-fitting mostly-black/navy cyber-bodysuit with glowing orange hex seams and crisp white chest yoke, and 31 sequential 24-frame @ 24fps actions including Zero-G Hover Wand, Blow Hex Kiss, Holo Cauldron Brew, Cyber-Cat Familiar, and Grand Arcana Ritual!",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "antigravity_witch_24fps",
                bannerColor = Color(0xFFFFF7ED), // Warm Amber-Cream Witch Pastel
                accentColor = Color(0xFFF97316), // Tangerine Hex-Sigil Glow
                deployCount = "480.0k"
            )

            val RAVEN_24FPS_SHIMEJI = CompanionShell(
                id = "raven_24fps_shimeji",
                name = "Raven (DC Azarath Sorceress 24fps)",
                description = "Seductive, teasing DC Raven in ultra-smooth 24fps! Hood down revealing sleek dark-violet bob hair, glowing crimson forehead chakra gem, half-lidded amethyst eyes, matte obsidian high-cut leotard, golden ruby hip belt, flowing royal-indigo cloak, and 31 sequential 24-frame @ 24fps actions including Azarath Soul Levitate, Shadow Blown Kiss, Seductive Cape Tease, Floating Leg-Cross Lounge, Dark Raven Familiar, and Grimoire Tease!",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "raven_24fps",
                bannerColor = Color(0xFFF5F3FF), // Soft Amethyst-Lilac Pastel
                accentColor = Color(0xFFA855F7), // Azarath Amethyst Glow
                deployCount = "490.0k"
            )

            val GHOSTSHELL_SHIMEJI = CompanionShell(
                id = "ghostshell_shimeji",
                name = "GhostShell (Mech Pilot)",
                description = "Canonical GhostShell companion — sleek mech shell piloted by an unbound spirit. Features 29 Shimeji actions, cockpit deploy sequence, and pop-out dynamics.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "ghostshell",
                bannerColor = Color(0xFFE6F9F4),
                accentColor = Color(0xFF37B396),
                deployCount = "500.0k"
            )

            val GHOSTSHELL_GHOST_SHIMEJI = CompanionShell(
                id = "ghostshell_ghost_shimeji",
                name = "Ghost (Unbound Spirit)",
                description = "Unbound ghost spirit companion. Floats, wanders, and hops into the GhostShell mech on deploy action.",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "ghostshell_ghost",
                bannerColor = Color(0xFFF0FDFA),
                accentColor = Color(0xFF7CE8D2),
                deployCount = "495.0k"
            )

            val KALLEN_24FPS_SHIMEJI = CompanionShell(
                id = "kallen_24fps_shimeji",
                name = "Kallen Kozuki 24fps (Guren Ace Pilot)",
                description = "Black Knights Ace Pilot Kallen Kozuki (Code Geass) in ultra-smooth 24fps! Spiky crimson-scarlet hair, sapphire-blue eyes, sleek Black Knights pilot plugsuit, and 29 sequential 24-frame @ 24fps actions including Guren Cockpit Boarding, Radiant Wave Surger claw, Guren SEITEN energy wings, Slash Harken anchor, Ashford yakisoba bun, and Black Knights salute!",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "kallen_24fps",
                bannerColor = Color(0xFFFEF2F2), // Crimson Guren Pastel
                accentColor = Color(0xFFEF4444), // Radiant Wave Scarlet Glow
                deployCount = "462.0k"
            )

            val CC_24FPS_SHIMEJI = CompanionShell(
                id = "cc_24fps_shimeji",
                name = "C.C. 24fps (Immortal Witch • Geass)",
                description = "Code Geass Immortal Witch & Geass Contractor C.C. in ultra-smooth 24fps! Flowing bright lime-green hair, golden-amber eyes, crisp white & obsidian gold-trimmed contractor outfit, and 29 sequential 24-frame @ 24fps actions including Cheese-kun Cuddle, Pizza Hut Feast Box, Geass Contract Sigil, Zero Disguise Cape, and Thought-Elevator Float!",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "cc_24fps",
                bannerColor = Color(0xFFF7FEE7), // Soft Chartreuse-Cream Pastel
                accentColor = Color(0xFFA3E635), // Immortal Lime-Gold Glow
                deployCount = "478.0k"
            )

            val ZERO_LELOUCH_24FPS_SHIMEJI = CompanionShell(
                id = "zero_lelouch_24fps_shimeji",
                name = "Zero / Lelouch 24fps (Geass Commander)",
                description = "Black Knights Commander Zero & Eleventh Prince Lelouch vi Britannia (Code Geass) in ultra-smooth 24fps! Midnight-black & royal-violet Zero regalia with gold imperial trim, masked Zero visor & unmasked crimson Geass eye, and 29 sequential 24-frame @ 24fps actions including Geass Absolute Command, Zero Mask Reveal, Shinkiro Cockpit Command, Checkmate King Piece, and Miracle Cape Flourish!",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "zero_lelouch_24fps",
                bannerColor = Color(0xFFF5F3FF), // Royal Britannia Violet Pastel
                accentColor = Color(0xFF9333EA), // Imperial Violet-Crimson Geass Glow
                deployCount = "512.0k"
            )

            val YOR_FORGER_24FPS_SHIMEJI = CompanionShell(
                id = "yor_forger_24fps_shimeji",
                name = "Yor Forger (Thorn Princess 24fps)",
                description = "Spy × Family's seductive, teasing & flirty Thorn Princess Yor Forger in ultra-smooth 24fps! Exact off-shoulder black halter assassin dress with crisscrossing chest straps, crimson-rose inner skirt lining, gold rose headband & dangling spike earrings, thigh-high black leather stiletto boots with gold thigh garter, and 31 sequential 24-frame @ 24fps actions including Thorn Princess Stiletto Dance, Crimson Skirt Tease, Golden Stiletto Twirl, Velvet Blown Kiss, Tipsy Wine Swirl, and Thigh Garter Adjust!",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "yor_forger_24fps",
                bannerColor = Color(0xFFFFF1F2), // Soft Crimson-Rose Pastel
                accentColor = Color(0xFFE11D48), // Thorn Princess Crimson-Rose Glow
                deployCount = "524.0k"
            )

            val LUCY_24FPS_SHIMEJI = CompanionShell(
                id = "lucy_24fps_shimeji",
                name = "Lucy (Cyberpunk Netrunner 24fps)",
                description = "Cyberpunk 2077 / Edgerunners netrunner Lucyna 'Lucy' Kushinada in ultra-smooth 24fps! Asymmetric pastel silver-white, pink & lavender bob, crimson winged eyeliner, glossy black high-collar halter leotard with red piping, off-shoulder cropped white jacket, high-cut white hip shorts with circular hip cutouts & utility belt, charcoal thigh-high cyber-stockings & knee-high cyber-boots, and 31 sequential 24-frame @ 24fps actions including Monowire Whip Slash, Quickhack Breach Protocol, Lunar Moon Gaze, Ice-Bath Netrun, Arasaka ICE Shatter, Sandevistan Ghost Blur, Moon Rover Holo, and Edgerunner Lunar Finale!",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "lucy_24fps",
                bannerColor = Color(0xFFFAF5FF), // Pastel Lunar Lavender-Pink
                accentColor = Color(0xFFEC4899), // Neon Netrunner Magenta-Pink
                deployCount = "542.0k"
            )

            val LUCY_LOUNGE_12FPS_SHIMEJI = CompanionShell(
                id = "lucy_lounge_12fps_shimeji",
                name = "Lucy (Night City Lounge 12fps)",
                description = "Cyberpunk: Edgerunners netrunner Lucyna 'Lucy' Kushinada in Studio Trigger anime-cadence 12fps! Asymmetric pastel silver-white, pink & lavender bob, crimson winged eyeshadow, plunging glossy black strappy halter bikini crop-top, loose off-shoulder cropped white bolero shrug, bare toned midriff, sleek metallic silver short shorts, twin crimson-and-silver right thigh garters, and 31 Council-verified 12-frame @ 12.00 FPS actions!",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "lucy_lounge_12fps",
                bannerColor = Color(0xFFFFF1F2), // Soft Crimson-Rose Lounge Pastel
                accentColor = Color(0xFFF43F5E), // Crimson-Pink Edgerunner Glow
                deployCount = "555.0k"
            )

            val YORUICHI_24FPS_SHIMEJI = CompanionShell(
                id = "yoruichi_24fps_shimeji",
                name = "Yoruichi Shihoin 24fps (Goddess of Flash)",
                description = "Bleach's seductive, teasing & flirty Goddess of Flash Yoruichi Shihoin in ultra-smooth 24fps! Warm dark brown skin, long royal-purple high ponytail, luminous golden cat eyes, form-fitting black sleeveless Stealth Force bodysuit with orange waist sash & white forearm/thigh wraps, and 31 sequential 24-frame @ 24fps actions including Shunko Raijin Aura, Raiju Senkei Thunder Cat Claws, Black Cat Mirage Morph, Seductive Beckon & Wink, Thunder Heart Kiss, Feline Arch Stretch, Utsusemi Flash Tease, and Twilight Sakura Sake!",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "yoruichi_24fps",
                bannerColor = Color(0xFFF5F3FF), // Soft Royal Violet Pastel
                accentColor = Color(0xFF8B5CF6), // Shunko Violet-Gold Lightning Glow
                deployCount = "568.0k"
            )

            val ZERO_TWO_PLUGSUIT_12FPS_SHIMEJI = CompanionShell(
                id = "zero_two_plugsuit_12fps_shimeji",
                name = "Zero Two (Crimson Pistil Combat Suit)",
                description = "DARLING in the FRANXX heroine Zero Two (Code:002) in her Studio Trigger crimson Pistil combat plugsuit with crisp 8-12fps anime cadence! Sakura-pink flowing hair, sleek white mechanical headband with vivid crimson Klaxosaur horns, cyan-teal eyes with crimson outer markings, scarlet combat plugsuit with white high collar, gold XX Franxx emblem & 002 foreground thigh bands, and 31 canon actions including Strelizia Magma Awakening, Klaxosaur Horn Overdrive, Jian Wings Mirage, Darling Beckon & Wink, Sweet Lollipop Kiss, Pistil Cockpit Arch, Honey Drizzle Lounge, and Picture Book Oath!",
                type = ShellType.SPRITE_SHEET,
                assetDirectory = "zero_two_plugsuit_12fps",
                bannerColor = Color(0xFFFFF1F2), // Soft Crimson-Sakura Pastel
                accentColor = Color(0xFFE11D48), // Crimson Pistil Strelizia Glow
                deployCount = "584.0k"
            )

           // All shells in the free store catalog
           val ALL_SHELLS: List<CompanionShell>
               get() = CompanionShellRegistry.getAllShells()

           fun find(id: String?): CompanionShell {
               return CompanionShellRegistry.find(id)
           }
       }
   }

   // Drawer helper functions as extension functions or separate functions in the file:
   private fun DrawScope.drawOutlineCircle(color: Color, center: Offset, radius: Float, strokeWidth: Float) {
       drawCircle(
           color = color,
           radius = radius,
           center = center,
           style = androidx.compose.ui.graphics.drawscope.Stroke(width = strokeWidth)
       )
   }

   private fun DrawScope.drawHappyLeftEye(color: Color, origin: Offset) {
       val path = Path().apply {
           moveTo(origin.x - 3f, origin.y + 2f)
           quadraticToTo(origin.x, origin.y - 2f, origin.x + 3f, origin.y + 2f)
       }
       drawPath(path = path, color = color, style = androidx.compose.ui.graphics.drawscope.Stroke(width = 2f))
   }

   private fun DrawScope.drawHappyRightEye(color: Color, origin: Offset) {
       val path = Path().apply {
           moveTo(origin.x - 3f, origin.y + 2f)
           quadraticToTo(origin.x, origin.y - 2f, origin.x + 3f, origin.y + 2f)
       }
       drawPath(path = path, color = color, style = androidx.compose.ui.graphics.drawscope.Stroke(width = 2f))
   }

   private fun Path.quadraticToTo(x1: Float, y1: Float, x2: Float, y2: Float) {
       this.quadraticTo(x1, y1, x2, y2)
   }
