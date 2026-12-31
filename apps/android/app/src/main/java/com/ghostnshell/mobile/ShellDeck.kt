package com.ghostnshell.mobile

import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.view.Surface
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.gestures.detectDragGesturesAfterLongPress
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.PagerState
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.PointerEventPass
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
import kotlinx.coroutines.flow.drop
import kotlin.math.abs
import kotlin.math.log2

// One transient level per preview. Each face fits that level to its own floor.
internal val LocalCharacterZoom = compositionLocalOf { 0f }

@Stable
internal class CharacterZoom {
    var level by mutableFloatStateOf(0f)
    var pinching by mutableStateOf(false)

    @Composable
    fun amount(): State<Float> = animateFloatAsState(
        level, if (pinching || !shellMotionEnabled()) snap() else tween(260),
        label = "Character zoom",
    )

    @Composable
    fun Button(chrome: FloatingChrome, surface: Color) {
        val active = level > 0f
        CircleAction(
            if (active) Icons.Rounded.ZoomOut else Icons.Rounded.ZoomIn,
            if (active) "Reset character zoom" else "Zoom in on character",
            if (active) chrome.selectedText else chrome.ink,
            if (active) chrome.selection else surface,
        ) { level = if (active) 0f else 1f }
    }
}

// Leave the first finger to the card, pager or stage. After a pinch, consume
// both releases so lifting the last finger cannot flip the card or jump.
internal fun Modifier.characterPinch(zoom: CharacterZoom, enabled: Boolean) =
    if (!enabled) this else pointerInput(zoom) {
        awaitEachGesture {
            awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
            try {
                do {
                    val event = awaitPointerEvent(PointerEventPass.Initial)
                    if (event.changes.count { it.pressed } >= 2) {
                        zoom.pinching = true
                        val factor = event.calculateZoom()
                        if (factor.isFinite() && factor > 0f) {
                            zoom.level = (zoom.level + log2(factor)).coerceIn(0f, 1f)
                        }
                    }
                    if (zoom.pinching) event.changes.forEach { it.consume() }
                } while (event.changes.any { it.pressed })
            } finally {
                zoom.pinching = false
            }
        }
    }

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

internal enum class CardFace { Front, Details, Back;
    fun next() = entries[(ordinal + 1) % entries.size]
}

internal typealias PrintContent = @Composable (Int, Modifier, CardFace, State<Offset>, Boolean) -> Unit

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun PrintPager(
    pager: PagerState, ids: List<String>, expanded: Boolean, modifier: Modifier,
    face: CardFace, tilt: State<Offset>, onTap: (Int) -> Unit, print: PrintContent,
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
            }.then(if (expanded) Modifier.shadow(8.dp, RoundedCornerShape(percent = 6), clip = false,
                ambientColor = Color(0x50101A2C), spotColor = Color(0x60101A2C)) else Modifier)
                .clip(RoundedCornerShape(percent = 6))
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
                    else -> "Show " + face.next().name.lowercase()
                }) { onTap(index) }
            CompositionLocalProvider(LocalCharacterZoom provides (if (focused) LocalCharacterZoom.current else 0f)) {
                print(index, card, if (focused) face else CardFace.Front, pose, expanded)
            }
        }
    }
}

/** The inline deck owns scrolling. Its pedestal reads the same fractional page at draw time.
 * Keep this outside both lazy cells so either can be scrolled off screen independently. */
@Stable
internal class ShellCarousel(val ids: List<String>, initial: String) {
    val pager = PagerState(ids.indexOf(initial).coerceAtLeast(0)) { ids.size }
    var attached by mutableStateOf(false)
    val current: String? get() = ids.getOrNull(pager.currentPage)

    fun select(id: String) {
        val page = ids.indexOf(id)
        if (page >= 0 && (page != pager.currentPage || pager.currentPageOffsetFraction != 0f)) {
            pager.requestScrollToPage(page)
        }
    }
}

@Composable
internal fun rememberShellCarousel(
    ids: List<String>, selected: String, onSettled: (String) -> Unit,
): ShellCarousel {
    // A search or a sort can change every index. Restore by identity, never by old page number.
    val carousel = remember(ids) { ShellCarousel(ids, selected) }
    val latestSettled by rememberUpdatedState(onSettled)
    LaunchedEffect(carousel, selected) { carousel.select(selected) }
    LaunchedEffect(carousel) {
        // Initial layout (including a filtered result) is not a user selection.
        snapshotFlow { carousel.pager.settledPage }.drop(1).collect { page ->
            ids.getOrNull(page)?.let(latestSettled)
        }
    }
    return carousel
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
internal fun SingleCardDeck(
    carousel: ShellCarousel, ink: Color, onOpen: (String) -> Unit, print: PrintContent,
) {
    val ids = carousel.ids
    if (ids.isEmpty()) return
    val pager = carousel.pager
    DisposableEffect(carousel) {
        carousel.attached = true
        onDispose { carousel.attached = false }
    }
    val zero = remember { mutableStateOf(Offset.Zero) }
    val scope = rememberCoroutineScope()
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        val maxHeight = LocalConfiguration.current.screenHeightDp.dp * .63f
        PrintPager(pager, ids, false, Modifier.fillMaxWidth().heightIn(max = maxHeight), CardFace.Front, zero, {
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
    shelf: StyleShelf, selected: String, title: String, chrome: FloatingChrome,
    onSelect: (String) -> Unit, onClose: () -> Unit, print: PrintContent,
    hatchDeploy: (() -> Unit)? = null,
    headerAction: @Composable () -> Unit = {},
    actions: @Composable ColumnScope.() -> Unit,
) {
    val ids = shelf.ids
    if (ids.isEmpty()) return
    // Some devices measure a platform dialog at display height, then place its origin
    // below the status bar. Bound the interactive area to the host's visible frame.
    val host = LocalView.current
    val config = LocalConfiguration.current
    val frame = remember(host, config) { android.graphics.Rect().also { host.getWindowVisibleDisplayFrame(it) } }
    val height = with(LocalDensity.current) { frame.height().toDp() }
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        val window = (LocalView.current.parent as? androidx.compose.ui.window.DialogWindowProvider)?.window
        LaunchedEffect(window, chrome.light) {
            if (window == null) return@LaunchedEffect
            window.addFlags(android.view.WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS)
            window.setLayout(android.view.ViewGroup.LayoutParams.MATCH_PARENT, android.view.ViewGroup.LayoutParams.MATCH_PARENT)
            window.setBackgroundDrawable(android.graphics.drawable.ColorDrawable(android.graphics.Color.TRANSPARENT))
            if (android.os.Build.VERSION.SDK_INT >= 29) window.isNavigationBarContrastEnforced = false
        }
        // A focusable popup can switch the system icons to white. Keep the exposed
        // area behind the system bars dark enough while the deck is not focused.
        val focused = LocalWindowInfo.current.isWindowFocused
        LaunchedEffect(window, focused, chrome.light) {
            if (window == null) return@LaunchedEffect
            window.setDimAmount(if (chrome.light && !focused) .5f else 0f)
            val bars = androidx.core.view.WindowCompat.getInsetsController(window, window.decorView)
            bars.isAppearanceLightStatusBars = chrome.light
            bars.isAppearanceLightNavigationBars = chrome.light
        }
        val pager = rememberPagerState(initialPage = ids.indexOf(selected).coerceAtLeast(0)) { ids.size }
        var face by rememberSaveable { mutableStateOf(CardFace.Front) }
        val backSettings = rememberBackSettings()
        var choosingBack by remember(face) { mutableStateOf(false) }
        val manager = LocalContext.current.getSystemService(SensorManager::class.java)
        val sensor = remember(manager) {
            if (shellMotionEnabled()) manager?.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR)
                ?: manager?.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR) else null
        }
        var enabled by rememberSaveable { mutableStateOf(true) }
        val tilt = deviceTilt(sensor, enabled)
        LaunchedEffect(pager.currentPage, ids) { ids.getOrNull(pager.currentPage)?.let(onSelect) }
        val slot = shelf.slots[pager.currentPage]
        val family = styleOf(slot.id)?.name?.takeIf { slot.ids.size > 1 }
        val assets = LocalContext.current.assets
        val glow = remember(assets, slot.id) {
            ShellPrints.edition(assets, slot.id)?.optString("glow")?.takeIf { it.isNotBlank() }
                ?.let { Color(android.graphics.Color.parseColor(it)) } ?: chrome.accent
        }
        val paper = lerp(chrome.elevated, chrome.spine, if (chrome.light) .23f else .8f)
        val wash = lerp(paper, glow, if (chrome.light) .19f else .09f)
        Column(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(paper, wash, paper)))
            .wrapContentSize(Alignment.TopCenter)
            .heightIn(max = if (height.value > 0f) height else config.screenHeightDp.dp)
            .fillMaxSize().padding(top = 8.dp, bottom = 12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Row(Modifier.widthIn(max = 510.dp).fillMaxWidth().padding(start = 20.dp, end = 12.dp),
                verticalAlignment = Alignment.CenterVertically) {
                Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(family ?: title, Modifier.weight(1f, fill = false), fontSize = 23.sp, letterSpacing = (-.6).sp,
                        maxLines = 1, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.Bold, color = chrome.ink)
                    if (family != null) StylePicker(slot, shelf.choose, chrome, Modifier.widthIn(max = 128.dp))
                }
                headerAction()
                if (sensor != null) {
                    CircleAction(Icons.Rounded.ScreenRotation, if (enabled) "Disable motion tilt" else "Enable motion tilt",
                        if (enabled) chrome.selectedText else chrome.secondary,
                        Color.Transparent) { enabled = !enabled }
                }
                CircleAction(Icons.Rounded.Close, "Close details", chrome.ink, chrome.pill, onClose)
            }
            val zoom = remember(slot.id) { CharacterZoom() }
            val amount by zoom.amount()
            CompositionLocalProvider(LocalBackSettings provides backSettings, LocalHatchDeploy provides hatchDeploy,
                LocalCharacterZoom provides amount) {
                PrintPager(pager, ids, true, Modifier.fillMaxWidth().weight(1f).padding(vertical = 8.dp)
                    .characterPinch(zoom, face != CardFace.Back),
                    face, tilt, { face = face.next() }, print)
            }
            // Swipe the pager for adjacent cards, leaving one full-size touch target per control.
            val tight = config.screenWidthDp < 370
            Row(Modifier.widthIn(max = 490.dp).fillMaxWidth().padding(horizontal = if (tight) 4.dp else 10.dp)
                .shadow(7.dp, CircleShape, ambientColor = Color(0x64101A2C), spotColor = Color(0x70101A2C))
                .background(chrome.elevated).padding(5.dp), verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(if (tight) 2.dp else 6.dp)) {
                if (face == CardFace.Back) Spacer(Modifier.size(48.dp)) else zoom.Button(chrome, chrome.pill)
                Row(Modifier.clip(CircleShape).background(chrome.pill)) {
                    CardFace.entries.forEach { option ->
                        val symbol = when (option) {
                            CardFace.Front -> Icons.Rounded.Photo
                            CardFace.Details -> Icons.Rounded.Info
                            CardFace.Back -> Icons.Rounded.Style
                        }
                        val editBack = option == CardFace.Back && face == option
                        Box(Modifier.size(48.dp).clip(CircleShape)
                            .background(if (face == option) chrome.selection else Color.Transparent)
                            .selectable(face == option, role = Role.Tab) {
                                if (editBack) choosingBack = true else face = option
                            },
                            contentAlignment = Alignment.Center) {
                            Icon(symbol, if (editBack) "Choose card back" else option.name, Modifier.size(19.dp),
                                tint = if (face == option) chrome.selectedText else chrome.secondary)
                            if (editBack && choosingBack) BackPicker(slot.id, backSettings) { choosingBack = false }
                        }
                    }
                }
                Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(5.dp), content = actions)
            }
        }
    }
}

@Composable
internal fun DeckAction(
    label: String, icon: ImageVector, chrome: FloatingChrome, modifier: Modifier = Modifier,
    primary: Boolean = false, enabled: Boolean = true, onClick: () -> Unit,
) {
    val ink = if (primary) chrome.elevated else chrome.ink
    val compact = LocalConfiguration.current.screenWidthDp / LocalDensity.current.fontScale < 335
    Row(modifier.heightIn(min = 50.dp).clip(CircleShape)
        .background(if (primary) chrome.ink.copy(alpha = if (enabled) 1f else .45f) else Color.Transparent)
        .clickable(enabled = enabled, role = Role.Button, onClick = onClick).padding(horizontal = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(7.dp, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically) {
        if (!compact || primary) Icon(icon, null, Modifier.size(19.dp), tint = ink)
        Text(label, color = ink, fontWeight = FontWeight.SemiBold, fontSize = 14.sp,
            maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}
