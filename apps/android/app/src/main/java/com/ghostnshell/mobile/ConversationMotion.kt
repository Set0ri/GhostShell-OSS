package com.ghostnshell.mobile

import android.animation.ValueAnimator
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

// Both the portrait and the small reply use this four-point glint. Its origin is the center.
private val glint = Path().apply {
    moveTo(0f, -1f)
    cubicTo(.16f, -.24f, .24f, -.16f, 1f, 0f)
    cubicTo(.24f, .16f, .16f, .24f, 0f, 1f)
    cubicTo(-.16f, .24f, -.24f, .16f, -1f, 0f)
    cubicTo(-.24f, -.16f, -.16f, -.24f, 0f, -1f)
    close()
}
private val heart = Path().apply {
    moveTo(0f, .94f)
    cubicTo(-.28f, .66f, -1f, .22f, -1f, -.31f)
    cubicTo(-1f, -.96f, -.35f, -1.12f, 0f, -.61f)
    cubicTo(.35f, -1.12f, 1f, -.96f, 1f, -.31f)
    cubicTo(1f, .22f, .28f, .66f, 0f, .94f)
}

private fun DrawScope.spark(x: Float, y: Float, radius: Float, color: Color, tilt: Float, love: Boolean = false) {
    if (radius <= .1f) return
    translate(x, y) {
        rotate(tilt, Offset.Zero) {
            scale(radius, radius, Offset.Zero) { drawPath(if (love) heart else glint, color) }
        }
    }
}

/** One-shot feedback. No idle clock or eye motion. Reading the phase here invalidates only drawing. */
@Composable
internal fun StarBurst(trigger: Int, color: Color, modifier: Modifier, hearts: Boolean = false) {
    if (trigger == 0 || !shellMotionEnabled()) return
    val phase = remember { Animatable(1f) }
    LaunchedEffect(trigger) {
        phase.snapTo(0f)
        phase.animateTo(1f, tween(740, easing = LinearEasing))
    }
    Canvas(modifier) {
        if (phase.value >= 1f) return@Canvas
        repeat(9) { i ->
            val p = ((phase.value - i % 3 * .065f) / .87f).coerceIn(0f, 1f)
            val travel = 1f - (1f - p) * (1f - p)
            val a = (i * 2.4 + .44 * p)
            val d = (.18f + .3f * travel) * (1f - .045f * (i % 4))
            val love = hearts && i % 3 == 1
            spark(center.x + cos(a).toFloat() * size.width * d,
                center.y + sin(a).toFloat() * size.height * d - p * size.height * .11f,
                sin(PI * p).toFloat() * size.minDimension * (if (love) .054f else .038f),
                if (love) Color(0xFFFB7185) else if (i % 3 == 2) Color(0xFFF6B34A) else color,
                if (love) -12f + p * 25f else p * 110f, love)
        }
    }
}

/** A little window into the selected shell's own print. The illustration is cached between taps. */
@Composable
internal fun ShellPortrait(id: String, title: String, image: ImageBitmap?, light: Boolean, compact: Boolean = false) = key(id) {
    val scene = rememberBackdrop(id)
    val accent = if (light) Color(0xFF6754C9) else Color(0xFFC6BAFF)
    val paper = if (light) Color(0xFFE9F2FC) else Color(0xFF141A30)
    val source = remember { MutableInteractionSource() }
    var taps by remember { mutableIntStateOf(0) }
    val jump = remember { Animatable(if (shellMotionEnabled()) 0f else 1f) }
    LaunchedEffect(taps) {
        if (!shellMotionEnabled()) return@LaunchedEffect
        jump.snapTo(0f)
        jump.animateTo(1f, tween(if (taps == 0) 540 else 630, easing = LinearEasing))
    }
    val diameter = if (compact) 114.dp else 154.dp
    Box(Modifier.size(diameter * 1.6f, diameter + 16.dp), contentAlignment = Alignment.Center) {
        Box(Modifier.size(diameter).graphicsLayer {
            shape = androidx.compose.foundation.shape.CircleShape
            clip = true
            val appear = if (taps == 0) LinearOutSlowInEasing.transform(jump.value) else 1f
            scaleX = .86f + .14f * appear
            scaleY = scaleX
            alpha = appear
        }.drawWithCache {
            val fade = Brush.radialGradient(0f to Color.Transparent, .72f to Color.Transparent,
                1f to paper.copy(alpha = .32f), radius = size.width / 2f)
            val ground = Brush.radialGradient(listOf(Color.White.copy(.63f), Color.Transparent), radius = size.width * .36f)
            onDrawBehind {
                drawBackdrop(scene, 0f, 0, 1f, paper)
                drawCircle(fade)
                translate(0f, size.height * .27f) {
                    scale(1f, .21f, center) { drawCircle(ground) }
                }
            }
        })
        val art = Modifier.size(diameter * .78f).graphicsLayer {
            val p = jump.value
            val up = sin(PI * p).toFloat()
            val bounce = if (taps == 0) 1f - FastOutSlowInEasing.transform(p) else 0f
            translationY = diameter.toPx() * (.015f + bounce * .17f - up * if (taps == 0) .09f else .21f)
            rotationZ = sin(p * PI * 2).toFloat() * up * (if (taps % 2 == 0) -10f else 14f)
            scaleX = 1f - .23f * bounce
            scaleY = scaleX
            alpha = 1f - bounce
        }
        if (image == null) ShellMark(art) else Image(image, null, art)
        Canvas(Modifier.fillMaxSize()) {
            val r = diameter.toPx() * .5f
            val wave = sin(jump.value * PI).toFloat()
            val edge = if (light) Color.White else scene.glow.copy(.7f)
            drawCircle(edge, r + 2.dp.toPx(), style = Stroke(1.4.dp.toPx()))
            spark(center.x + r * 1.01f, center.y - r * .50f, 8.dp.toPx() * (1f + .32f * wave), accent, 15f + 55f * wave)
            spark(center.x + r * 1.16f, center.y - r * .67f, 3.6.dp.toPx(), Color(0xFFF6B34A), 10f)
            spark(center.x - r * 1.04f, center.y + r * .32f, 6.dp.toPx(), accent, -12f - 65f * wave)
            drawCircle(accent.copy(.5f), 2.dp.toPx(), center + Offset(-r * 1.16f, r * .14f))
        }
        StarBurst(taps, accent, Modifier.fillMaxSize(), hearts = taps % 2 == 1)
        Box(Modifier.size(diameter).semantics { contentDescription = title }
            .clickable(source, null, role = Role.Button, onClickLabel = "Play with $title") { taps++ })
    }
}

/** Three glints, only while a real request is pending. */
@Composable
internal fun ThinkingLights(ink: Color, modifier: Modifier = Modifier) {
    val phase = if (shellMotionEnabled()) {
        rememberInfiniteTransition(label = "Await reply").animateFloat(0f, 1f,
            infiniteRepeatable(tween(1080, easing = LinearEasing)), label = "Glints")
    } else null
    Canvas(modifier.size(44.dp, 24.dp).semantics { contentDescription = "Waiting for reply" }) {
        repeat(3) { i ->
            val pulse = phase?.let { (.5f + .5f * cos(2 * PI * (it.value - i * .17f))).toFloat() } ?: .6f
            spark(center.x + (i - 1) * 13.dp.toPx(), center.y - 3.dp.toPx() * pulse,
                (3f + 2.5f * pulse).dp.toPx(), ink.copy(alpha = .42f + .58f * pulse), pulse * 27f)
        }
    }
}

/** Arrival belongs to the new turn, never to an old row re-entering the viewport. */
@Composable
internal fun Modifier.messageArrival(fresh: Boolean, outgoing: Boolean): Modifier {
    if (!fresh || !shellMotionEnabled()) return this
    val position = remember { Animatable(0f) }
    LaunchedEffect(Unit) { position.animateTo(1f, spring(.77f, 470f)) }
    return graphicsLayer {
        val fraction = position.value
        alpha = (fraction * 1.65f).coerceIn(0f, 1f)
        transformOrigin = TransformOrigin(if (outgoing) .95f else .05f, 1f)
        scaleX = .94f + .06f * fraction
        scaleY = scaleX
        translationY = (1f - fraction) * 17.dp.toPx()
    }
}


// Older Android versions do not expose the animator switch. Keep optional
// feedback and sensor tilt off when the system preference cannot be read.
internal fun shellMotionEnabled() =
    android.os.Build.VERSION.SDK_INT >= 26 && ValueAnimator.areAnimatorsEnabled()
