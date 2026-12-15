package com.ghostnshell.mobile

import android.util.Xml
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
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
    Canvas(modifier) {
        scale(size.width / 24f, size.height / 24f, Offset.Zero) {
            rotate(-9f - 8f * progress, Offset(12f, 18f)) {
                drawRoundRect(ink.copy(alpha = .45f), Offset(2f, 2.2f), Size(14f, 18f), CornerRadius(3.5f))
            }
            rotate(5f + 5f * progress, Offset(14f, 14f)) {
                drawRoundRect(ink, Offset(6.5f, 3.5f), Size(15f, 18f), CornerRadius(3.6f))
                val face = Path().apply {
                    moveTo(9.5f, 15.5f)
                    lineTo(9.5f, 11f)
                    cubicTo(9.5f, 5.3f, 18.5f, 5.3f, 18.5f, 11f)
                    lineTo(18.5f, 15.5f)
                    quadraticTo(18f, 17f, 16.2f, 15.4f)
                    quadraticTo(14f, 18f, 11.8f, 15.4f)
                    quadraticTo(10f, 17f, 9.5f, 15.5f)
                }
                drawPath(face, Color.White)
                for (x in listOf(12.4f, 15.6f)) drawRoundRect(Color(0xFF232831), Offset(x - .7f, 10f), Size(1.4f, 2.5f), CornerRadius(1f))
            }
        }
    }
}

/** The pilot's two eyes inside a speech balloon. Shared by both docks and the overlay. */
internal object ChatMark {
    private val silhouette = android.graphics.Path().apply {
        moveTo(8f, 3f)
        lineTo(16f, 3f)
        cubicTo(20f, 3f, 22f, 6f, 22f, 10.5f)
        cubicTo(22f, 15f, 19.5f, 18f, 15.5f, 18f)
        lineTo(11.4f, 18f)
        quadTo(9.5f, 20f, 5.5f, 21f)
        quadTo(4.8f, 21f, 5.1f, 20.3f)
        lineTo(6.2f, 17.6f)
        cubicTo(.1f, 16f, .6f, 3f, 8f, 3f)
        close()
    }

    fun draw(canvas: android.graphics.Canvas, centerX: Float, centerY: Float, side: Float,
        body: android.graphics.Paint, eyes: android.graphics.Paint? = null) {
        canvas.save()
        canvas.translate(centerX - side * .5f, centerY - side * .5f)
        canvas.scale(side / 24f, side / 24f)
        canvas.drawPath(silhouette, body)
        if (eyes != null) {
            canvas.drawRoundRect(8.3f, 8.2f, 10.7f, 12.7f, 1.2f, 1.2f, eyes)
            canvas.drawRoundRect(13.3f, 8.2f, 15.7f, 12.7f, 1.2f, 1.2f, eyes)
        }
        canvas.restore()
    }
}
