package com.ghostnshell.mobile

import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.view.Surface
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.detectDragGesturesAfterLongPress
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.PagerState
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.*
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import kotlinx.coroutines.launch
import kotlin.math.abs

/** A relative pose avoids a permanent tilt from the angle the phone is held at.
 * Game rotation excludes magnetic north. No camera, tracking service or raw gyro integration. */
@Composable
private fun deviceTilt(sensor: Sensor?, enabled: Boolean): State<Offset> {
    val manager = LocalContext.current.getSystemService(SensorManager::class.java)
    val view = LocalView.current
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    val offset = remember { mutableStateOf(Offset.Zero) }
    DisposableEffect(enabled, sensor, lifecycle, view) {
        if (!enabled || sensor == null || manager == null) return@DisposableEffect onDispose { offset.value = Offset.Zero }
        val basis = FloatArray(9)
        val rotation = FloatArray(9)
        val delta = FloatArray(3)
        var centered = false
        val listener = object : SensorEventListener {
            override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
            override fun onSensorChanged(event: SensorEvent) {
                SensorManager.getRotationMatrixFromVector(rotation, event.values)
                if (!centered) {
                    rotation.copyInto(basis)
                    centered = true
                }
                SensorManager.getAngleChange(delta, rotation, basis)
                val x = (delta[2] * 2.5f).coerceIn(-1f, 1f)
                val y = (delta[1] * 2.5f).coerceIn(-1f, 1f)
                val target = when (view.display?.rotation) {
                    Surface.ROTATION_90 -> Offset(-y, x)
                    Surface.ROTATION_180 -> Offset(-x, -y)
                    Surface.ROTATION_270 -> Offset(y, -x)
                    else -> Offset(x, y)
                }
                val distance = target - offset.value
                if (distance.getDistanceSquared() > .00016f) offset.value += distance * .22f
            }
        }
        fun stop() {
            manager.unregisterListener(listener)
            centered = false
            offset.value = Offset.Zero
        }
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_RESUME -> manager.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_GAME)
                Lifecycle.Event.ON_PAUSE -> stop()
                else -> Unit
            }
        }
        lifecycle.addObserver(observer)
        onDispose { lifecycle.removeObserver(observer); stop() }
    }
    return offset
}

internal typealias PrintContent = @Composable (Int, Modifier, Boolean, State<Offset>) -> Unit

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun PrintPager(
    pager: PagerState, ids: List<String>, expanded: Boolean, modifier: Modifier,
    flipped: Boolean, tilt: State<Offset>, onTap: (Int) -> Unit, print: PrintContent,
) {
    val feedback = LocalHapticFeedback.current
    val opening = remember { Animatable(if (expanded) .86f else 1f) }
    LaunchedEffect(opening) { opening.animateTo(1f, spring(.84f, 340f)) }
    BoxWithConstraints(modifier, contentAlignment = Alignment.Center) {
        val cardWidth = minOf(maxWidth - (if (expanded) 30.dp else 64.dp), maxHeight * (2f / 3f), 460.dp)
            .coerceAtLeast(1.dp)
        val inset = (maxWidth - cardWidth) / 2
        HorizontalPager(
            state = pager, key = { ids[it] }, pageSpacing = if (expanded) 16.dp else 8.dp,
            contentPadding = PaddingValues(horizontal = inset), modifier = Modifier.fillMaxWidth(),
        ) { index ->
            val focused = index == pager.currentPage
            var touch by remember { mutableStateOf<Offset?>(null) }
            val finger = animateOffsetAsState(touch ?: Offset.Zero, spring(.76f, 540f), label = "Card tilt")
            val pose = remember(focused, tilt) { derivedStateOf {
                when {
                    !focused -> Offset.Zero
                    touch != null || finger.value.getDistanceSquared() > .001f -> finger.value
                    else -> tilt.value * .52f
                }
            } }
            val card = Modifier.fillMaxWidth().graphicsLayer {
                val drift = ((pager.currentPage - index) + pager.currentPageOffsetFraction).coerceIn(-1f, 1f)
                scaleX = opening.value * (1f - abs(drift) * .07f - .024f * pose.value.getDistance())
                scaleY = scaleX
                rotationY = 7f * drift + pose.value.x * 10f
                rotationX = -pose.value.y * 8f
                cameraDistance = 20f * density
            }.clip(androidx.compose.foundation.shape.RoundedCornerShape(percent = 6))
                .pointerInput(ids[index]) {
                    fun position(point: Offset) = Offset(
                        (2f * point.x / size.width - 1f).coerceIn(-1f, 1f),
                        (2f * point.y / size.height - 1f).coerceIn(-1f, 1f))
                    detectDragGesturesAfterLongPress(
                        onDragStart = { touch = position(it); feedback.performHapticFeedback(HapticFeedbackType.LongPress) },
                        onDragEnd = { touch = null }, onDragCancel = { touch = null },
                    ) { change, _ -> change.consume(); touch = position(change.position) }
                }.clickable(role = Role.Button, onClickLabel = when {
                    !expanded -> "Expand card"
                    flipped -> "Show front"
                    else -> "Flip card"
                }) { onTap(index) }
            print(index, card, focused && flipped, pose)
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
internal fun SingleCardDeck(
    ids: List<String>, selected: String, ink: Color, onSelect: (String) -> Unit,
    onOpen: (String) -> Unit, print: PrintContent,
) {
    if (ids.isEmpty()) return
    val pager = rememberPagerState(initialPage = ids.indexOf(selected).coerceAtLeast(0)) { ids.size }
    val zero = remember { mutableStateOf(Offset.Zero) }
    val scope = rememberCoroutineScope()
    LaunchedEffect(selected, ids) {
        val index = ids.indexOf(selected)
        if (index >= 0 && !pager.isScrollInProgress && pager.currentPage != index) pager.scrollToPage(index)
    }
    LaunchedEffect(pager.settledPage, ids) { ids.getOrNull(pager.settledPage)?.let(onSelect) }
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        val maxHeight = LocalConfiguration.current.screenHeightDp.dp * .63f
        PrintPager(pager, ids, false, Modifier.fillMaxWidth().heightIn(max = maxHeight), false, zero, {
            if (it == pager.currentPage) onOpen(ids[it]) else scope.launch { pager.animateScrollToPage(it) }
        }, print)
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            val current = pager.currentPage
            if (current > 0) CircleAction(Icons.Rounded.ChevronLeft, "Previous card", ink, Color.Transparent) {
                scope.launch { pager.animateScrollToPage(current - 1) }
            } else Spacer(Modifier.size(48.dp))
            Text("${current + 1} / ${ids.size}", fontSize = 14.sp, color = ink, fontWeight = FontWeight.Medium)
            if (current < ids.lastIndex) CircleAction(Icons.Rounded.ChevronRight, "Next card", ink, Color.Transparent) {
                scope.launch { pager.animateScrollToPage(current + 1) }
            } else Spacer(Modifier.size(48.dp))
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
internal fun ExpandedDeck(
    ids: List<String>, selected: String, title: String, chrome: FloatingChrome,
    onSelect: (String) -> Unit, onClose: () -> Unit, print: PrintContent,
    actions: @Composable ColumnScope.() -> Unit,
) {
    if (ids.isEmpty()) return
    // The platform dialog can report the full display height while its window
    // is already inset by the system bars. Bound the deck to the activity's visible frame.
    val host = LocalView.current
    val config = LocalConfiguration.current
    val frame = remember(host, config) { android.graphics.Rect().also { host.getWindowVisibleDisplayFrame(it) } }
    val height = with(LocalDensity.current) { frame.height().toDp() }
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        val window = (LocalView.current.parent as? androidx.compose.ui.window.DialogWindowProvider)?.window
        LaunchedEffect(window) {
            window?.setLayout(android.view.ViewGroup.LayoutParams.MATCH_PARENT, android.view.ViewGroup.LayoutParams.MATCH_PARENT)
        }
        val pager = rememberPagerState(initialPage = ids.indexOf(selected).coerceAtLeast(0)) { ids.size }
        val scope = rememberCoroutineScope()
        var back by remember(pager.currentPage) { mutableStateOf(false) }
        val manager = LocalContext.current.getSystemService(SensorManager::class.java)
        val sensor = remember(manager) {
            if (shellMotionEnabled()) manager?.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR)
                ?: manager?.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR) else null
        }
        var enabled by rememberSaveable { mutableStateOf(true) }
        val tilt = deviceTilt(sensor, enabled)
        LaunchedEffect(pager.currentPage, ids) { ids.getOrNull(pager.currentPage)?.let(onSelect) }
        Column(Modifier.fillMaxSize().background(chrome.spine)
            .wrapContentSize(Alignment.TopCenter)
            .heightIn(max = if (height.value > 0f) height else config.screenHeightDp.dp)
            .fillMaxSize().padding(vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f).padding(start = 4.dp)) {
                    Text(title, fontSize = 21.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.Bold, color = chrome.ink)
                    Text("Shelldex   ${pager.currentPage + 1} / ${ids.size}", fontSize = 14.sp, color = chrome.secondary)
                }
                if (sensor != null) {
                    CircleAction(Icons.Rounded.ScreenRotation, if (enabled) "Disable motion tilt" else "Enable motion tilt",
                        if (enabled) chrome.selectedText else chrome.secondary,
                        if (enabled) chrome.selection else chrome.pill) { enabled = !enabled }
                    Spacer(Modifier.width(6.dp))
                }
                CircleAction(Icons.Rounded.Close, "Close details", chrome.ink, chrome.pill, onClose)
            }
            PrintPager(pager, ids, true, Modifier.fillMaxWidth().weight(1f).padding(vertical = 6.dp),
                back, tilt, { back = !back }, print)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                val page = pager.currentPage
                if (page > 0) CircleAction(Icons.Rounded.ChevronLeft, "Previous card", chrome.ink, Color.Transparent) {
                    scope.launch { pager.animateScrollToPage(page - 1) }
                } else Spacer(Modifier.size(48.dp))
                Box(Modifier.heightIn(min = 48.dp).clip(PhoneControl.button).clickable(role = Role.Button) { back = !back }
                    .padding(horizontal = 14.dp), contentAlignment = Alignment.Center) {
                    Text(if (back) "Show front" else "Flip card", color = chrome.selectedText, fontWeight = FontWeight.SemiBold)
                }
                if (page < ids.lastIndex) CircleAction(Icons.Rounded.ChevronRight, "Next card", chrome.ink, Color.Transparent) {
                    scope.launch { pager.animateScrollToPage(page + 1) }
                } else Spacer(Modifier.size(48.dp))
            }
            Column(Modifier.widthIn(max = 520.dp).fillMaxWidth().padding(horizontal = 14.dp),
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(5.dp), content = actions)
        }
    }
}
