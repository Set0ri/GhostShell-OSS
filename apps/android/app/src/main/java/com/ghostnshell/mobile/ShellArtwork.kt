package com.ghostnshell.mobile

import android.util.Xml
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.platform.LocalContext
import androidx.core.graphics.PathParser
import org.xmlpull.v1.XmlPullParser

// Use the same paths as the app mark at every density, including the pilot's eyes.
@Composable
internal fun ShellMark(modifier: Modifier, tint: Color? = null) {
    val assets = LocalContext.current.assets
    val paths = remember(assets) {
        assets.open("brand/svg/ghostshell-mark.svg").use { stream ->
            val reader = Xml.newPullParser().apply { setInput(stream, "UTF-8") }
            buildList {
                while (reader.next() != XmlPullParser.END_DOCUMENT) {
                    if (reader.eventType == XmlPullParser.START_TAG && reader.name == "path") {
                        val path = PathParser.createPathFromPathData(reader.getAttributeValue(null, "d")).asComposePath()
                        val color = Color(android.graphics.Color.parseColor(reader.getAttributeValue(null, "fill")))
                        add(path to color)
                    }
                }
            }
        }
    }
    Canvas(modifier) {
        scale(size.width / 1038.69f, size.height / 1000f, Offset.Zero) {
            paths.forEach { (path, color) ->
                drawPath(path, if (tint != null && color.green > color.red + .12f) tint else color)
            }
        }
    }
}

/** The pilot in a pair of collectible cards. They fan apart as the tab lifts. */
@Composable
internal fun ShelldexMark(modifier: Modifier, ink: Color, progress: Float) {
    val back = remember { PathParser.createPathFromPathData(ShellPaths.DECK_BACK).asComposePath() }
    val face = remember {
        PathParser.createPathFromPathData(ShellPaths.DECK_FACE).asComposePath().apply {
            fillType = PathFillType.EvenOdd
        }
    }
    Canvas(modifier) {
        scale(size.width / 24f, size.height / 24f, Offset.Zero) {
            rotate(-9f - 8f * progress, Offset(12f, 18f)) { drawPath(back, ink.copy(alpha = .45f)) }
            rotate(5f + 5f * progress, Offset(14f, 14f)) { drawPath(face, ink) }
        }
    }
}

/** The notification has an opaque fill, so paint the three dots in its contrast color. */
internal object ChatMark {
    private val silhouette = PathParser.createPathFromPathData(ShellPaths.CHAT.substringBefore("ZM8.3 10") + "Z")
    private val dots = PathParser.createPathFromPathData(ShellPaths.CHAT.substringAfter("Z"))

    fun draw(canvas: android.graphics.Canvas, centerX: Float, centerY: Float, side: Float,
        body: android.graphics.Paint, detail: android.graphics.Paint? = null) {
        canvas.save()
        canvas.translate(centerX - side * .5f, centerY - side * .5f)
        canvas.scale(side / 24f, side / 24f)
        canvas.drawPath(silhouette, body)
        if (detail != null) canvas.drawPath(dots, detail)
        canvas.restore()
    }
}
