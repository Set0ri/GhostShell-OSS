package com.ghostnshell.mobile

import kotlin.math.abs
import kotlinx.coroutines.delay
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.animation.fadeOut
import androidx.compose.animation.fadeIn
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.expandVertically
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalAccessibilityManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.clickable
import android.view.accessibility.AccessibilityManager
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.filterIsInstance
import kotlin.math.PI
import kotlin.math.sin

private enum class Destination(val label: String) {
    Shells("Shells"), Chat("Chat"), Lab("Lab"), Settings("Settings")
}

@Stable
internal class DockState {
    var visible by mutableStateOf(true)
    var touching by mutableStateOf(false)
}

@Composable
internal fun rememberDockState(destination: Any, paused: Boolean): DockState {
    val state = remember { DockState() }
    val manager = LocalContext.current.getSystemService(AccessibilityManager::class.java)
    var exploring by remember(manager) { mutableStateOf(manager?.isTouchExplorationEnabled == true) }
    DisposableEffect(manager) {
        val listener = AccessibilityManager.TouchExplorationStateChangeListener { exploring = it }
        manager?.addTouchExplorationStateChangeListener(listener)
        onDispose { manager?.removeTouchExplorationStateChangeListener(listener) }
    }
    val pinned = exploring || LocalInputModeManager.current.inputMode == InputMode.Keyboard
    val timeout = LocalAccessibilityManager.current?.calculateRecommendedTimeoutMillis(4500L,
        containsIcons = true, containsText = true, containsControls = true) ?: 4500L
    LaunchedEffect(destination, paused, pinned) { state.visible = true }
    LaunchedEffect(state.visible, state.touching, destination, paused, pinned, timeout) {
        if (pinned) state.visible = true
        if (state.visible && !state.touching && !paused && !pinned) {
            delay(timeout)
            state.visible = false
        }
    }
    return state
}

// Observe without consuming. Horizontal pedestal swipes, taps, flings and the IME keep their handlers.
internal fun Modifier.trackDock(state: DockState) = pointerInput(state) {
    val threshold = 18.dp.toPx()
    awaitEachGesture {
        val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
        state.touching = true
        try {
            var origin = down.position
            var last = origin
            var direction = 0f
            do {
                val event = awaitPointerEvent(PointerEventPass.Initial)
                val finger = event.changes.firstOrNull { it.id == down.id } ?: break
                val delta = finger.position.y - last.y
                if (delta * direction < 0f) origin = last
                if (delta != 0f) direction = delta
                last = finger.position
                val travel = last - origin
                if (abs(travel.y) > threshold && abs(travel.y) > abs(travel.x) * 1.35f) {
                    state.visible = travel.y > 0f
                    origin = last
                }
            } while (finger.pressed)
        } finally {
            state.touching = false
        }
    }
}

@Composable
internal fun PhoneDock(state: DockState, selected: Int, background: Color, chrome: FloatingChrome, onSelect: (Int) -> Unit) {
    Box(Modifier.fillMaxWidth().heightIn(min = 24.dp), contentAlignment = Alignment.BottomCenter) {
        if (!state.visible) {
            Box(Modifier.size(88.dp, 24.dp).semantics { contentDescription = "Show navigation" }
                .clickable(role = Role.Button) { state.visible = true }, contentAlignment = Alignment.Center) {
                Canvas(Modifier.size(28.dp, 8.dp)) {
                    val line = chrome.secondary.copy(alpha = .65f)
                    val tip = Offset(center.x, 2.dp.toPx())
                    drawLine(line, Offset(1.dp.toPx(), size.height - 1.dp.toPx()), tip, 2.dp.toPx(), StrokeCap.Round)
                    drawLine(line, Offset(size.width - 1.dp.toPx(), size.height - 1.dp.toPx()), tip, 2.dp.toPx(), StrokeCap.Round)
                }
            }
        }
        AnimatedVisibility(state.visible, enter = expandVertically(tween(205), expandFrom = Alignment.Bottom) + fadeIn(tween(155)),
            exit = shrinkVertically(tween(180), shrinkTowards = Alignment.Bottom) + fadeOut(tween(135))) {
            DockContents(selected, background, chrome, onSelect)
        }
    }
}

@Composable
private fun DockContents(selected: Int, background: Color, chrome: FloatingChrome, onSelect: (Int) -> Unit) {
    Row(Modifier.fillMaxWidth().background(background).selectableGroup().padding(horizontal = 4.dp)) {
        Destination.entries.forEachIndexed { index, tab ->
            val active = selected == index
            val source = remember { MutableInteractionSource() }
            val highlight = animateFloatAsState(if (active) 1f else 0f, spring(.78f, 570f), label = "Dock selection")
            val beat = remember { Animatable(1f) }
            LaunchedEffect(source) {
                source.interactions.filterIsInstance<PressInteraction.Release>().collectLatest {
                    beat.snapTo(0f)
                    beat.animateTo(1f, tween(510, easing = LinearEasing))
                }
            }
            Column(Modifier.weight(1f).clip(PhoneControl.button)
                .selectable(active, source, null, role = Role.Tab) { onSelect(index) }
                .padding(vertical = 7.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Box(Modifier.height(34.dp), contentAlignment = Alignment.Center) {
                    // Selection changes the layer, never the measured width of a tab.
                    Box(Modifier.size(54.dp, 32.dp).graphicsLayer {
                        alpha = highlight.value.coerceIn(0f, 1f)
                        scaleX = .72f + .28f * highlight.value
                    }.background(chrome.selection, PhoneControl.indicator))
                    DockArt(tab, chrome, active, beat)
                }
                Text(tab.label, color = if (active) chrome.selectedText else chrome.secondary, fontSize = 12.sp,
                    lineHeight = 17.sp, fontWeight = if (active) FontWeight.Bold else FontWeight.Medium, maxLines = 1)
            }
        }
    }
}

private val flask = Path().apply {
    moveTo(10.5f, 5f); lineTo(17.5f, 5f); lineTo(17.5f, 10f); lineTo(24.1f, 20.1f)
    cubicTo(26f, 23f, 23.8f, 25f, 21f, 25f); lineTo(7f, 25f)
    cubicTo(4.2f, 25f, 2f, 23f, 3.9f, 20.1f); lineTo(10.5f, 10f); close()
}
private val potion = Path().apply {
    moveTo(9.6f, 15.1f); quadraticBezierTo(13f, 13.2f, 15f, 15f)
    quadraticBezierTo(17f, 16.2f, 19.2f, 15.8f); lineTo(22.5f, 21f)
    quadraticBezierTo(23.8f, 23.2f, 20.2f, 23.2f); lineTo(7.8f, 23.2f)
    quadraticBezierTo(4.2f, 23.2f, 5.5f, 21f); close()
}

@Composable
private fun DockArt(tab: Destination, chrome: FloatingChrome, active: Boolean, beat: Animatable<Float, AnimationVector1D>) {
    val main = if (active) chrome.accent else chrome.secondary
    val paper = chrome.surface
    val detail = if (active) chrome.selectedText else chrome.secondary
    val art = Modifier.size(28.dp).graphicsLayer {
        val t = beat.value
        val hop = sin(t * PI).toFloat()
        translationY = -hop * 2.dp.toPx()
        scaleX = 1f + .08f * hop
        scaleY = 1f + .12f * hop
        rotationZ = when (tab) {
            Destination.Shells -> 10f * sin(2 * PI * t).toFloat() * hop
            Destination.Chat -> -8f * hop
            Destination.Lab -> 14f * sin(2 * PI * t).toFloat() * hop
            Destination.Settings -> 45f * FastOutSlowInEasing.transform(t)
        }
    }
    if (tab == Destination.Shells) {
        ShellMark(art)
        return
    }
    val body = remember(main) { Paint().apply { color = main } }
    val face = remember(paper) { Paint().apply { color = paper } }
    Canvas(art) {
        val lift = sin(PI * beat.value).toFloat()
        scale(size.width / 28f, size.height / 28f, Offset.Zero) {
            when (tab) {
                Destination.Chat -> {
                    drawRoundRect(main.copy(.28f), Offset(7f, 6f - lift * 2f), Size(19.5f, 16f), CornerRadius(7f))
                    drawRoundRect(main.copy(.28f), Offset(20f, 18f - lift * 2f), Size(4.5f, 6f), CornerRadius(2f))
                    ChatMark.draw(drawContext.canvas.nativeCanvas, 12f, 14f, 25f, body.asFrameworkPaint(), face.asFrameworkPaint())
                }
                Destination.Lab -> {
                    drawPath(flask, main)
                    drawRoundRect(detail, Offset(8.3f, 3f), Size(11.4f, 3.4f), CornerRadius(1.7f))
                    drawPath(potion, paper.copy(.82f))
                    drawCircle(detail, 1.35f, Offset(11.3f, 18.7f))
                    drawCircle(detail, 1.35f, Offset(16.7f, 18.7f))
                    drawCircle(main, 1.9f, Offset(22.4f, 8.6f - lift * 3.8f))
                    drawCircle(main.copy(.68f), 1.2f, Offset(6.4f, 9.7f - lift * 2f))
                }
                Destination.Settings -> {
                    repeat(8) { tooth ->
                        rotate(45f * tooth, Offset(14f, 14f)) {
                            drawRoundRect(main, Offset(11.3f, 1.9f), Size(5.4f, 7f), CornerRadius(2.3f))
                        }
                    }
                    drawCircle(main, 9.9f, Offset(14f, 14f))
                    drawCircle(paper, 5.5f, Offset(14f, 14f))
                    rotate(-45f * FastOutSlowInEasing.transform(beat.value), Offset(14f, 14f)) {
                        for (i in 0..1) drawRoundRect(detail, Offset(10.9f + i * 4.1f, 11.9f), Size(2.1f, 4.2f), CornerRadius(1.05f))
                    }
                }
                else -> Unit
            }
        }
    }
}
