package com.example.tinyavatar

import androidx.compose.foundation.background
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.unit.dp

fun Modifier.debugBounds(
    enabled: Boolean,
    label: String = "",
    color: Color = Color.Magenta
): Modifier {
    return if (enabled) {
        this.background(color.copy(alpha = 0.2f)).drawWithContent {
            drawContent()
            drawRect(color = color, style = Stroke(width = 1.dp.toPx()))
            if (label.isNotEmpty()) {
                val paint = android.graphics.Paint().apply {
                    textSize = 28f
                    this.color = android.graphics.Color.WHITE
                    setShadowLayer(3f, 0f, 0f, android.graphics.Color.BLACK)
                }
                drawContext.canvas.nativeCanvas.drawText(label, 5f, 30f, paint)
            }
        }
    } else {
        this
    }
}
