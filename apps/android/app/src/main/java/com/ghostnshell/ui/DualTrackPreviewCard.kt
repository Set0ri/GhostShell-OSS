package com.ghostnshell.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.nativeCanvas
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Paint
import android.graphics.RectF
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.runtime.State
import androidx.compose.runtime.produceState
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.security.MessageDigest
import java.util.Locale
import kotlin.math.sin
import kotlin.math.abs

internal fun buildCanonicalFixtureCelBytes(): ByteArray {
    val celWidth = 64
    val celHeight = 64
    val celBytes = ByteArray(celWidth * celHeight * 4)
    for (y in 0 until celHeight) {
        for (x in 0 until celWidth) {
            val idx = (y * celWidth + x) * 4
            celBytes[idx] = ((x * 4) and 0xFF).toByte()
            celBytes[idx + 1] = ((y * 4) and 0xFF).toByte()
            celBytes[idx + 2] = 0xC8.toByte()
            celBytes[idx + 3] = if (x in 16..47 && y in 12..59) 0xFF.toByte() else 0x00
        }
    }
    return celBytes
}

internal fun sha256Hex(bytes: ByteArray): String {
    val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
    return digest.joinToString("") { "%02x".format(it) }
}

internal const val PILOT_STRIP = "characters/ghostshell/sheets/idle_strip.png"
internal const val PILOT_FILE = "ghostshell_idle_strip.png"

internal data class StudioFrames(val frames: List<Bitmap>, val digest: String)

internal fun previewFrames(bytes: ByteArray): StudioFrames? {
    val options = BitmapFactory.Options().apply { inJustDecodeBounds = true; inSampleSize = 1 }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)
    if (options.outWidth <= 0 || options.outHeight <= 0) return null
    options.inJustDecodeBounds = false
    while (options.outWidth / options.inSampleSize > 6144 ||
        options.outHeight / options.inSampleSize > 512) {
        options.inSampleSize *= 2
    }
    val sheet = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options) ?: return null
    val count = if (sheet.width % sheet.height == 0) (sheet.width / sheet.height).coerceAtLeast(1) else 1
    val cells = if (count in 2..24) List(count) { i ->
        Bitmap.createBitmap(sheet, i * sheet.height, 0, sheet.height, sheet.height)
    } else listOf(sheet)
    return StudioFrames(cells, sha256Hex(bytes))
}

/** Display the unmodified original and source digest beside every motion comparison. */
@Composable
fun DualTrackPreviewCard(
    engineHandle: Long = 0L,
    secondaryMotionAmplitude: Float = 1.0f,
    onAmplitudeChange: ((Float) -> Unit)? = null,
    modifier: Modifier = Modifier,
    upload: Pair<String, String>? = null,
) {
    val theme = LocalGhostTheme.current
    val assets = LocalContext.current.assets
    val source by androidx.compose.runtime.key(engineHandle, upload) {
        produceState<StudioFrames?>(null) {
            value = withContext(Dispatchers.IO) {
                val bytes = if (upload == null) assets.open(PILOT_STRIP).use { it.readBytes() }
                    else android.util.Base64.decode(upload.second, android.util.Base64.DEFAULT)
                previewFrames(bytes)
            }
        }
    }
    val phase = rememberInfiniteTransition(label = "Studio motion").animateFloat(
        initialValue = 0f, targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(1000, easing = LinearEasing), RepeatMode.Restart),
        label = "Source frame",
    )
    LiquidGlassCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("Motion preview", color = theme.textPrimary, fontSize = 18.sp, fontWeight = FontWeight.Bold)
            Text(upload?.first ?: "GhostShell · Mech Pilot", color = theme.textSecondary, fontSize = 14.sp,
                maxLines = 1, overflow = TextOverflow.Ellipsis)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                for (original in listOf(true, false)) {
                    val tint = if (original) theme.accents.jade else theme.accentTertiary
                    Column(Modifier.weight(1f).clip(RoundedCornerShape(20.dp))
                        .background(tint.copy(.09f)).padding(10.dp),
                        horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(if (original) "Original" else "Motion", Modifier
                            .background(theme.effectiveCardColor(false), RoundedCornerShape(30.dp))
                            .padding(horizontal = 14.dp, vertical = 5.dp), color = tint, fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold)
                        val stage = Modifier.fillMaxWidth().aspectRatio(1f).padding(4.dp)
                        val clip = source
                        if (clip == null) Box(stage)
                        else if (original) RawBaseZeroMotionCanvas(clip, phase, stage)
                        else SecondaryMotionTrackBCanvas(clip, phase, secondaryMotionAmplitude, stage)
                    }
                }
            }
            source?.let { strip ->
                Text("SHA-256  " + strip.digest.take(16) + "…", color = theme.textMuted, fontFamily = FontFamily.Monospace, fontSize = 11.sp)
            }
            if (onAmplitudeChange != null) GlassSlider(
                label = "Movement", valueText = String.format(Locale.US, "%.2f×", secondaryMotionAmplitude),
                value = secondaryMotionAmplitude, valueRange = 0f..2.5f, onValueChange = onAmplitudeChange,
            )
        }
    }
}

private fun StudioFrames.frame(t: Float) = frames[(t * frames.size).toInt() % frames.size]

@Composable
private fun RawBaseZeroMotionCanvas(strip: StudioFrames, phase: State<Float>, modifier: Modifier) {
    val paint = remember { Paint(Paint.FILTER_BITMAP_FLAG) }
    val bounds = remember { RectF() }
    Canvas(modifier) {
        bounds.set(0f, 0f, size.width, size.height)
        drawContext.canvas.nativeCanvas.drawBitmap(strip.frame(phase.value), null, bounds, paint)
    }
}

@Composable
private fun SecondaryMotionTrackBCanvas(
    strip: StudioFrames, phase: State<Float>, amplitude: Float, modifier: Modifier,
) {
    val paint = remember { Paint(Paint.FILTER_BITMAP_FLAG) }
    val divisions = 12
    val points = remember { FloatArray((divisions + 1) * (divisions + 1) * 2) }
    Canvas(modifier) {
        val t = phase.value
        val angle = t * 6.283185f
        val bitmap = strip.frame(t)
        // The cockpit leads the torso slightly. The arms follow in opposition and the soles stay planted.
        val lead = sin(angle) * .016f
        val spread = sin(angle - .5f) * .045f
        val lift = sin(2f * angle) * .011f
        val swing = sin(angle - .7f) * .059f
        var index = 0
        for (row in 0..divisions) {
            val y = row.toFloat() / divisions
            val free = ((.86f - y) * 5f).coerceIn(0f, 1f)
            for (col in 0..divisions) {
                val x = col.toFloat() / divisions
                val arm = ((abs(x - .5f) - .18f) * 6f).coerceIn(0f, 1f)
                val head = ((.52f - y) * 5f).coerceIn(0f, 1f)
                val dx = head * lead + (x - .5f) * arm * spread
                val dy = lift + arm * (x - .5f) * swing
                points[index++] = (x + dx * free * amplitude) * size.width
                points[index++] = (y + dy * free * amplitude) * size.height
            }
        }
        drawContext.canvas.nativeCanvas.drawBitmapMesh(bitmap, divisions, divisions, points, 0, null, 0, paint)
    }
}
