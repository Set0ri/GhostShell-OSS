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
import com.ghostnshell.motion.shellIconMotion
import kotlin.math.PI
import kotlin.math.sin

/** Original 24-unit silhouettes shared by the WindowManager and Compose trays.
 * Transparent details let the same art work on selected, light and dark tiles. */
internal enum class TrayGlyph(val motionKey: String, val body: String = "") {
    CHAT("tray_talk", ShellPaths.CHAT),
    VISION("tray_vision", ShellPaths.VISION),
    TOOLS("settings", ShellPaths.TOOLS),
    MIC("mic", ShellPaths.MIC),
    CAMERA("camera", ShellPaths.CAMERA),
    PHOTO("clip", ShellPaths.PHOTO),
    SHARE("screenshare", ShellPaths.SHARE),
    RECORD("video", ShellPaths.RECORD),
    SCAN("scan", ShellPaths.SCAN),
    MAGIC("signature", ShellPaths.MAGIC),
    PIN("pin", ShellPaths.PIN),
    MOON("moon", ShellPaths.MOON),
    SIZE("size_scale", ShellPaths.SIZE),
    LIGHT("spark", ShellPaths.LIGHT),
    PALETTE("palette", ShellPaths.PALETTE),
    TREAT("treat", ShellPaths.TREAT),
    CENTER("center", ShellPaths.CENTER),
    HIDE("dismiss", ShellPaths.HIDE),
    SWARM("deploy"),
    SOLO("deploy", ShellPaths.SOLO),
    RECALL("power", ShellPaths.RECALL),
    LAB("labs", ShellPaths.LAB),
    SEND("send", ShellPaths.SEND),
    STOP("stop", ShellPaths.STOP),
    PLUS("plus", ShellPaths.PLUS),
    CLOSE("close", ShellPaths.CLOSE),
    PLAY("play", ShellPaths.PLAY),
    GAUGE("gauge", ShellPaths.GAUGE),
    BOLT("zap", ShellPaths.BOLT),
}

/** Mutable scratch paths belong to one icon, never shared across surfaces or threads. */
internal class TrayDrawing(val glyph: TrayGlyph) {
    // Animate the lens independently of the chassis, like the SVG camera.
    private val base = if (glyph.body.isBlank()) Path() else PathParser.createPathFromPathData(
        if (glyph == TrayGlyph.CAMERA) glyph.body.substringBefore("Zm0-1.8a2") + "Z" else glyph.body
    )!!.apply { fillType = Path.FillType.EVEN_ODD }
    private val path = Path()
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val ghost = if (glyph != TrayGlyph.SWARM) null else PathParser.createPathFromPathData(ShellPaths.SOLO)!!.apply { fillType = Path.FillType.EVEN_ODD }

    fun draw(c: Canvas, side: Float, tint: Int, phase: Float, live: Boolean = false) {
        val mark = c.save()
        c.scale(side / 24f, side / 24f)
        paint.color = tint
        val lift = if (live || phase <= 0f || phase >= 1f) 0f else sin(PI * phase).toFloat()
        when (glyph) {
            TrayGlyph.CAMERA -> {
                path.set(base)
                path.addCircle(12f, 13.3f, 2f * (1f - lift), Path.Direction.CW)
                c.drawPath(path, paint)
            }
            TrayGlyph.SWARM -> {
                val pilot = checkNotNull(ghost)
                val s = c.save()
                paint.alpha = (paint.alpha * .60f).toInt()
                c.translate(-1.6f, 3f - 2 * lift)
                c.scale(.57f, .57f)
                c.drawPath(pilot, paint)
                c.translate(23.7f, 0f)
                c.drawPath(pilot, paint)
                c.restoreToCount(s)
                paint.color = tint
                c.translate(3.25f, 6f - lift)
                c.scale(.73f, .73f)
                c.drawPath(pilot, paint)
            }
            else -> c.drawPath(base, paint)
        }
        c.restoreToCount(mark)
    }
}

@Composable
internal fun TraySymbol(
    glyph: TrayGlyph, modifier: Modifier, tint: Color, source: InteractionSource?,
    description: String? = null, live: Boolean = false, enabled: Boolean = true,
) {
    val art = remember(glyph) { TrayDrawing(glyph) }
    val accessible = if (description == null) modifier else modifier.semantics { contentDescription = description }
    Box(accessible.shellIconMotion(glyph.motionKey, tint, source, filledPath = glyph.body,
        live = live, tray = art, enabled = enabled))
}
