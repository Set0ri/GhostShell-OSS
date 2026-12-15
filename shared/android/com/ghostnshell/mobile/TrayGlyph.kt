package com.ghostnshell.mobile

import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.core.graphics.PathParser
import com.ghostnshell.motion.ShellIconMotion
import com.ghostnshell.motion.shellIconMotion
import kotlin.math.PI
import kotlin.math.sin

/** Original 24-unit silhouettes shared by the WindowManager and Compose trays.
 * Transparent details let the same art work on selected, light and dark tiles. */
internal enum class TrayGlyph(val motionKey: String, val body: String = "") {
    CHAT("chat", "M2 10.8C2 5 6.6 2.8 12 2.8S22 5 22 10.8C22 16.3 18.2 19 12 19H10L5.1 21.4Q3.9 21.9 4.2 20.4L5 16.9Q2 15 2 10.8Z"),
    VISION("eye"),
    TOOLS("settings"),
    MIC("mic", "M8 6a4 4 0 0 1 8 0v5a4 4 0 0 1-8 0ZM4 10a1.15 1.15 0 0 1 2.3 0v1a5.7 5.7 0 0 0 11.4 0v-1a1.15 1.15 0 0 1 2.3 0v1q0 6.8-6.8 8v2a1.2 1.2 0 0 1-2.4 0v-2Q4 17.8 4 11Z"),
    CAMERA("camera", "M2 9Q2 6 5 6H6.8L8.4 3.8Q9 3 10 3H14Q15 3 15.6 3.8L17.2 6H19Q22 6 22 9V17Q22 20.5 18.5 20.5H5.5Q2 20.5 2 17Z"),
    PHOTO("clip", "M2 7Q2 3 6 3H18Q22 3 22 7V17Q22 21 18 21H6Q2 21 2 17ZM4.5 16L8.1 12.2Q9 11.3 10 12.2L11.8 14L15 10.5Q16 9.6 17 10.6L19.5 13.3V17Q19.5 18.5 18 18.5H6Q4.5 18.5 4.5 17ZM6.5 8.1a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0-3.8 0Z"),
    SHARE("screenshare", "M1.5 6.7Q1.5 3.5 5 3.5H19Q22.5 3.5 22.5 6.7V14.3Q22.5 17.5 19 17.5H5Q1.5 17.5 1.5 14.3ZM6 20.5Q6 19.3 7.2 19.3H16.8A1.2 1.2 0 0 1 16.8 21.7H7.2Q6 21.7 6 20.5Z"),
    RECORD("video", "M2 8Q2 5 5 5H12.5Q15.5 5 15.5 8V16Q15.5 19 12.5 19H5Q2 19 2 16ZM17.5 9L20.5 6.8Q22 5.9 22 7.5V16.5Q22 18.1 20.5 17.2L17.5 15Z"),
    SCAN("scan","M2 8V5Q2 2 5 2H8A1.25 1.25 0 0 1 8 4.5H5.5Q4.5 4.5 4.5 5.5V8A1.25 1.25 0 0 1 2 8Z"),
    MAGIC("signature","M3 17L13.9 6.1L17.9 10.1L7 21Q5.5 22.5 4 21L3 20Q1.5 18.5 3 17ZM15.3 4.7L17 3Q18.5 1.5 20 3L21 4Q22.5 5.5 21 7L19.3 8.7Z"),
    PIN("pin","M8 2.5H16Q19 2.5 18 5L16.5 7L17 11L19.5 13.5Q21 16 18.5 16H13.2L12.9 21Q12 23.5 11.1 21L10.8 16H5.5Q3 16 4.5 13.5L7 11L7.5 7L6 5Q5 2.5 8 2.5Z"),
    MOON("moon","M10 2.5C-1 4-1 21 12 21.5Q19.5 21.5 21.5 14Q22 12.5 20.5 13C14 16.5 7.5 10 11 3.5Q11.5 2.2 10 2.5Z"),
    SIZE("size_scale","M3 15Q3 13 5 13H9Q11 13 11 15V19Q11 21 9 21H5Q3 21 3 19ZM10 4.5Q10 3 11.5 3H19Q21 3 21 5V12.5A1.5 1.5 0 0 1 18 12.5V8.2L14.2 12Q13 13.2 11.9 12.1Q10.8 11 12 9.8L15.8 6H11.5Q10 6 10 4.5Z"),
    LIGHT("spark"),
    PALETTE("palette","M12 2C-1 2-1 21 11 21.5Q14 21.5 13 18.5C12 15.2 14 14.8 17.4 15C24.4 15 23.6 2 12 2Z"),
    TREAT("treat","M20.9 11.2Q18 11 17.8 8Q13.5 8.4 13.6 3Q13.6 2 12.3 2C-1 1.8-1 21.8 12 22Q21 22 22 12.5Q22 11.3 20.9 11.2Z"),
    CENTER("center","M10.7 3.5V2.5A1.3 1.3 0 0 1 13.3 2.5V3.5Q19.5 4.6 20.5 10.7H21.5A1.3 1.3 0 0 1 21.5 13.3H20.5Q19.5 19.4 13.3 20.5V21.5A1.3 1.3 0 0 1 10.7 21.5V20.5Q4.5 19.4 3.5 13.3H2.5A1.3 1.3 0 0 1 2.5 10.7H3.5Q4.5 4.6 10.7 3.5Z"),
    HIDE("power","M7 4.7A1.55 1.55 0 0 1 8.8 7.2A6.3 6.3 0 1 0 15.2 7.2A1.55 1.55 0 0 1 17 4.7A9.4 9.4 0 1 1 7 4.7ZM10.4 3.5A1.6 1.6 0 0 1 13.6 3.5V11A1.6 1.6 0 0 1 10.4 11Z"),
    SWARM("deploy"),
    SOLO("logo"),
    RECALL("collapse","M6 7L10 3Q11.5 1.5 13 3V6H16Q22 6 22 12V17Q22 20 19 20H11A1.6 1.6 0 0 1 11 16.8H17Q18.8 16.8 18.8 15V12Q18.8 9 16 9H13V12Q11.5 13.5 10 12Z"),
}

/** Mutable scratch paths belong to one icon, never shared across surfaces or threads. */
internal class TrayDrawing(val glyph: TrayGlyph) {
    private val base = if (glyph.body.isBlank()) Path() else PathParser.createPathFromPathData(glyph.body)!!
    private val path = Path()
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val arrow = PathParser.createPathFromPathData("M7 11L12 6L17 11H13.6V14.5H10.4V11Z")!!
    private val ghost = PathParser.createPathFromPathData("M4 18V10C4-1 20-1 20 10V18Q20 22 17 20L15 18.8Q12 23 9 18.8L7 20Q4 22 4 18ZM8 9a1.3 1.3 0 0 1 2.6 0V11a1.3 1.3 0 0 1-2.6 0ZM13.4 9a1.3 1.3 0 0 1 2.6 0V11a1.3 1.3 0 0 1-2.6 0Z")!!.apply { fillType = Path.FillType.EVEN_ODD }

    fun draw(c: Canvas, side: Float, tint: Int, phase: Float, live: Boolean = false) {
        val mark = c.save()
        c.scale(side / 24f, side / 24f)
        val t = if (live) 0f else phase
        val lift = sin(PI * phase).toFloat()
        paint.color = tint
        path.set(base)
        path.fillType = Path.FillType.EVEN_ODD
        fun hole(x: Float, y: Float, r: Float) = path.addCircle(x, y, r, Path.Direction.CW)
        fun star(x: Float, y: Float, r: Float) {
            path.moveTo(x, y-r)
            path.quadTo(x+r*.18f, y-r*.18f, x+r, y)
            path.quadTo(x+r*.18f, y+r*.18f, x, y+r)
            path.quadTo(x-r*.18f, y+r*.18f, x-r, y)
            path.quadTo(x-r*.18f, y-r*.18f, x, y-r)
            path.close()
        }
        when (glyph) {
            TrayGlyph.CHAT -> for (i in 0..2) hole(7.4f + i*4.6f, 11f - 2.8f*ShellIconMotion.dotLift(t,i), 1.48f)
            TrayGlyph.VISION -> {
                val shut = ShellIconMotion.blink(t)
                val y = 12f + 2*shut
                val open = 1 - shut
                path.moveTo(1.3f, y)
                path.cubicTo(6f, y-10f+4*shut, 18f, y-10f+4*shut, 22.7f, y)
                path.cubicTo(18f, y+10f-13*shut, 6f, y+10f-13*shut, 1.3f, y)
                path.close()
                val cy = 12 - 1.4f*shut
                path.addOval(7.1f,cy-4.9f*open,16.9f,cy+4.9f*open,Path.Direction.CW)
                path.addOval(9.2f,cy-2.8f*open,14.8f,cy+2.8f*open,Path.Direction.CW)
                hole(13f,cy-1f*open,.86f*open)
            }
            TrayGlyph.TOOLS -> {
                hole(12f,12f,8.3f)
                hole(12f,12f,3.5f)
                repeat(8) {
                    c.drawRoundRect(9.9f,1.45f,14.1f,5.4f,1.25f,1.25f,paint)
                    c.rotate(45f,12f,12f)
                }
            }
            TrayGlyph.CAMERA -> {
                hole(12f,13f,4.7f)
                hole(12f,13f,2.65f*(1-lift))
                hole(18.7f,9.3f,1f)
            }
            TrayGlyph.SHARE -> path.addPath(arrow,0f,-1.1f*lift)
            TrayGlyph.RECORD -> hole(6.2f,9.3f,1.45f)
            TrayGlyph.SCAN -> {
                repeat(4) { c.drawPath(base,paint); c.rotate(90f,12f,12f) }
                path.rewind()
                star(12f,12f,6f+lift)
            }
            TrayGlyph.MAGIC -> { star(6f,6.5f,4.4f); star(18.8f,17f,3.2f) }
            TrayGlyph.MOON -> star(17f,6.6f,4.4f)
            TrayGlyph.LIGHT -> {
                hole(12f,12f,5.7f)
                repeat(8) {
                    c.drawRoundRect(10.75f,1f,13.25f,4.7f,1.25f,1.25f,paint)
                    c.rotate(45f,12f,12f)
                }
            }
            TrayGlyph.PALETTE -> { hole(6f,12.5f,1.6f); hole(8.7f,7.4f,1.6f); hole(14f,6.5f,1.6f); hole(18.1f,10.2f,1.6f) }
            TrayGlyph.TREAT -> { hole(8f,8.8f,1.6f); hole(14.6f,12f,1.5f); hole(10f,16f,1.7f); hole(19.8f,4.8f-lift,1.55f) }
            TrayGlyph.CENTER -> { hole(12f,12f,5.65f); hole(12f,12f,3f) }
            TrayGlyph.SWARM -> {
                val s = c.save()
                paint.alpha = (paint.alpha*.60f).toInt()
                c.translate(-1.6f,3f-2*lift)
                c.scale(.57f,.57f)
                c.drawPath(ghost,paint)
                c.translate(23.7f,0f)
                c.drawPath(ghost,paint)
                c.restoreToCount(s)
                paint.color = tint
                c.translate(3.25f,6f-lift)
                c.scale(.73f,.73f)
                path.set(ghost)
            }
            TrayGlyph.SOLO -> path.set(ghost)
            else -> Unit
        }
        c.drawPath(path,paint)
        c.restoreToCount(mark)
    }
}

@Composable
internal fun TraySymbol(
    glyph: TrayGlyph, modifier: Modifier, tint: Color, source: InteractionSource,
    description: String? = null, live: Boolean = false,
) {
    val art = remember(glyph) { TrayDrawing(glyph) }
    val accessible = if (description == null) modifier else modifier.semantics { contentDescription = description }
    Box(accessible.shellIconMotion(glyph.motionKey, tint, source, live = live, tray = art))
}
