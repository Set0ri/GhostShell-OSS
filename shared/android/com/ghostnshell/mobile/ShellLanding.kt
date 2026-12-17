package com.ghostnshell.mobile

import androidx.compose.animation.core.*
import androidx.compose.animation.Crossfade
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.scrollable
import androidx.compose.foundation.pager.PagerDefaults
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.ui.platform.LocalContext
import androidx.compose.foundation.Image
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.motion.AnimatedShellIcon
import com.ghostnshell.motion.shellIconMotion
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.semantics.clearAndSetSemantics
import kotlin.math.abs
import kotlin.math.roundToInt

@Composable
internal fun CircleAction(
    icon: ImageVector, label: String, tint: Color, surface: Color = tint.copy(alpha = .09f),
    onClick: () -> Unit,
) {
    val source = remember { MutableInteractionSource() }
    Box(Modifier.size(48.dp).clip(CircleShape)
        .clickable(source, null, role = Role.Button, onClick = onClick)
        .padding(3.dp).background(surface, CircleShape), contentAlignment = Alignment.Center) {
        AnimatedShellIcon(icon, label, Modifier.size(22.dp), tint, source)
    }
}

/** Both layouts keep the same grid, item keys and scroll position. */
@Composable
internal fun rememberCardView(): MutableState<Boolean> {
    val prefs = LocalContext.current.getSharedPreferences("shelldex", android.content.Context.MODE_PRIVATE)
    val cards = remember(prefs) { mutableStateOf(prefs.getBoolean("cards", true)) }
    LaunchedEffect(cards.value) {
        if (prefs.getBoolean("cards", true) != cards.value) prefs.edit().putBoolean("cards", cards.value).apply()
    }
    return cards
}

@Composable
internal fun CollectionBar(
    ink: Color, chrome: FloatingChrome, cards: Boolean, searching: Boolean,
    onJump: () -> Unit, onSearch: () -> Unit, onLayout: (Boolean) -> Unit,
) {
    val deck = remember { MutableInteractionSource() }
    val search = remember { MutableInteractionSource() }
    val accent = chrome.accent
    val fan by animateFloatAsState(if (cards) 1f else 0f, spring(.7f, 460f), label = "Card fan")
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Row(Modifier.weight(1f).heightIn(min = 48.dp).clip(RoundedCornerShape(14.dp))
            .clickable(deck, null, role = Role.Button, onClickLabel = "Scroll to collection", onClick = onJump)
            .semantics { heading() }, verticalAlignment = Alignment.CenterVertically) {
            ShelldexMark(Modifier.size(25.dp).shellIconMotion("deploy", accent, deck), accent, fan)
            Text("Shelldex", Modifier.padding(start = 7.dp), color = ink, fontSize = 21.sp,
                fontWeight = FontWeight.Bold, letterSpacing = (-.5).sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Box(Modifier.size(48.dp).clip(CircleShape).clickable(search, null, role = Role.Button, onClick = onSearch),
            contentAlignment = Alignment.Center) {
            AnimatedShellIcon(if (searching) Icons.Rounded.Close else Icons.Rounded.Search,
                if (searching) "Close search" else "Search collection", Modifier.size(22.dp), ink, search)
        }
        Box(Modifier.selectableGroup(), contentAlignment = Alignment.CenterStart) {
            Box(Modifier.size(96.dp, 42.dp).background(chrome.pill, PhoneControl.button))
            Box(Modifier.offset(x = (4f + (1f - fan) * 48f).dp).size(40.dp, 34.dp)
                .background(chrome.selection, PhoneControl.indicator))
            Row {
                listOf(true, false).forEach { grid ->
                    val choice = remember { MutableInteractionSource() }
                    Box(Modifier.size(48.dp).clip(PhoneControl.button)
                        .selectable(grid == cards, choice, null, role = Role.RadioButton) { if (grid != cards) onLayout(grid) },
                        contentAlignment = Alignment.Center) {
                        AnimatedShellIcon(if (grid) Icons.Rounded.GridView else Icons.Rounded.Style,
                            if (grid) "Grid view" else "Single card view", Modifier.size(21.dp),
                            if (grid != cards) chrome.secondary else chrome.selectedText, choice)
                    }
                }
            }
        }
    }
}

/** A drag, an arrow tap and an interrupted settle all share the same signed page offset. */
private class PedestalSwipe(private val scope: CoroutineScope, private val browse: (Int) -> Unit) {
    var position by mutableFloatStateOf(0f)
    private var animation: Job? = null

    fun interrupt() { animation?.cancel() }

    fun settle(target: Int) {
        interrupt()
        animation = scope.launch {
            val duration = (120 + abs(target - position) * 180).roundToInt()
            animate(position, target.toFloat(), animationSpec = tween(duration)) { p, _ -> position = p }
            if (target != 0) {
                browse(target)
                // Changing shell cancels this scope. Ease back if the engine rejected the switch.
                delay(500)
                animate(position, 0f, animationSpec = tween(180)) { p, _ -> position = p }
            }
        }
    }
}

/** The two Android hosts own their service lifecycle and the sprite source. */
@Composable
internal fun ShellLanding(
    id: String, title: String, subtitle: String, active: Boolean,
    background: Color, ink: Color, accent: Color, chrome: FloatingChrome,
    onToggle: () -> Unit, carousel: ShellCarousel, onBrowse: (String) -> Unit, onControls: (() -> Unit)? = null,
    onIslands: (() -> Unit)? = null,
    busy: Boolean = false, shellCount: Int = 1,
    recallOther: (() -> Unit)? = null,
    scrollPx: () -> Int,
    sprite: @Composable (String, Modifier) -> Unit,
) {
    val scope = rememberCoroutineScope()
    val hop = remember { Animatable(0f) }
    val pager = carousel.pager.takeIf { carousel.attached }
    val canBrowse = carousel.ids.size > 1
    val index = carousel.ids.indexOf(id).coerceAtLeast(0)
    fun neighbor(step: Int): String? {
        if (!canBrowse) return null
        val n = index + step
        return if (pager == null) carousel.ids[(n + carousel.ids.size) % carousel.ids.size]
            else carousel.ids.getOrNull(n)
    }
    val previousId = neighbor(-1)
    val nextId = neighbor(1)
    val latestBrowse by rememberUpdatedState(onBrowse)
    val swipe = key(id, previousId, nextId, pager) {
        val pageScope = rememberCoroutineScope()
        remember { PedestalSwipe(pageScope) { step ->
            (if (step < 0) previousId else nextId)?.let(latestBrowse)
        } }
    }
    fun stepBy(step: Int) {
        if (pager == null) swipe.settle(step)
        else scope.launch { pager.animateScrollToPage((pager.currentPage + step).coerceIn(carousel.ids.indices),
            animationSpec = spring(dampingRatio = .96f, stiffness = 340f)) }
    }
    fun position() = if (pager == null) swipe.position
        else (pager.currentPage - index + pager.currentPageOffsetFraction).coerceIn(-1f, 1f)
    val menu = remember { MutableInteractionSource() }
    val glass = chrome.elevated.copy(alpha = .96f)
    val current = rememberBackdrop(id)
    val previous = previousId?.let { rememberBackdrop(it) }
    val next = nextId?.let { rememberBackdrop(it) }
    val compact = LocalConfiguration.current.screenWidthDp < 340
    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
        // The exact same pager and snap behavior drive either gesture, including interruptions.
        val gesture = if (pager != null) Modifier.scrollable(
            state = pager, orientation = Orientation.Horizontal, enabled = canBrowse,
            reverseDirection = LocalLayoutDirection.current == LayoutDirection.Ltr,
            flingBehavior = PagerDefaults.flingBehavior(pager),
        ) else Modifier.pointerInput(swipe, canBrowse) {
            if (!canBrowse) return@pointerInput
            val travel = size.width * .66f
            detectHorizontalDragGestures(
                onDragStart = { swipe.interrupt() },
                onDragCancel = { swipe.settle(0) },
                onDragEnd = {
                    val distance = swipe.position * travel
                    swipe.settle(when {
                        distance > 44.dp.toPx() -> 1
                        distance < -44.dp.toPx() -> -1
                        else -> 0
                    })
                },
            ) { change, dx ->
                change.consume()
                swipe.position = (swipe.position - dx / travel).coerceIn(-1f, 1f)
            }
        }
        Column(Modifier.widthIn(max = 580.dp).fillMaxWidth().then(gesture),
            horizontalAlignment = Alignment.CenterHorizontally) {
            // Measure the scene directly so a settled swipe updates the title, gesture handlers and
            // layers together, even when the grid cell's constraints have not changed.
            Box(Modifier.fillMaxWidth().stageHeight(compact), contentAlignment = Alignment.Center) {
                Canvas(Modifier.fillMaxSize().clip(RoundedCornerShape(25.dp))
                    .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }) {
                    val p = position()
                    val scroll = scrollPx().coerceAtMost(size.height.toInt())
                    // Blend in a stable left-to-right order, even when currentPage changes at 50%.
                    if (p < 0f && previous != null) {
                        drawBackdrop(previous, -1f - p, scroll, 1f, background)
                        drawBackdrop(current, -p, scroll, 1f + p, background)
                    } else {
                        drawBackdrop(current, -p, scroll, 1f, background)
                        if (p > 0f && next != null) drawBackdrop(next, 1f - p, scroll, p, background)
                    }
                    // Only the artwork drifts. Leave the controls and pedestal grounded.
                    drawRect(Brush.verticalGradient(.61f to Color.Black, .8f to Color.Black.copy(.7f),
                        1f to Color.Transparent), blendMode = BlendMode.DstIn)
                }
                Canvas(Modifier.fillMaxSize()) { drawPlinth(background) }
                if (onIslands != null || onControls != null) Row(
                    Modifier.align(Alignment.TopCenter).fillMaxWidth().padding(6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (onIslands != null) {
                        Row(Modifier.heightIn(min = 48.dp).clip(PhoneControl.button)
                            .clickable(menu, null, role = Role.Button, onClick = onIslands)
                            .padding(3.dp).background(glass, PhoneControl.button).padding(horizontal = if (compact) 12.dp else 14.dp), verticalAlignment = Alignment.CenterVertically) {
                            AnimatedShellIcon(Icons.Rounded.Landscape, null, Modifier.size(22.dp), chrome.secondary, menu)
                            Text("Islands", Modifier.padding(start = 7.dp), color = ink, fontWeight = FontWeight.SemiBold)
                        }
                    }
                    Spacer(Modifier.weight(1f))
                    if (onControls != null) CircleAction(Icons.Rounded.Tune, "Stage controls", chrome.ink, glass, onControls)
                }
                if (previousId != null) {
                    Box(Modifier.align(Alignment.CenterStart).padding(start = 6.dp)) {
                        CircleAction(Icons.Rounded.ChevronLeft, "Previous shell", ink, glass) { stepBy(-1) }
                    }
                }
                if (nextId != null) {
                    Box(Modifier.align(Alignment.CenterEnd).padding(end = 6.dp)) {
                        CircleAction(Icons.Rounded.ChevronRight, "Next shell", ink, glass) { stepBy(1) }
                    }
                }
                Box(Modifier.fillMaxHeight(.62f).aspectRatio(1f, matchHeightConstraintsFirst = true).graphicsLayer {
                    translationY = size.height * .09f - hop.value * 32.dp.toPx()
                    rotationZ = hop.value * -6f
                }.clickable(remember { MutableInteractionSource() }, null, role = Role.Button, onClickLabel = "Make $title jump") {
                    scope.launch {
                        hop.animateTo(1f, tween(160))
                        hop.animateTo(0f, spring(.48f, 470f))
                    }
                }) {
                    // Incoming and outgoing sprites travel farther than their backgrounds.
                    for (page in -1..1) {
                        val shell = when (page) { -1 -> previousId; 1 -> nextId; else -> id } ?: continue
                        key(shell, if (previousId == nextId) page else 0) {
                            Box(Modifier.fillMaxSize().clearAndSetSemantics {}.graphicsLayer {
                                val offset = (page - position()).coerceIn(-1f, 1f)
                                alpha = 1f - abs(offset)
                                translationX = offset * size.width * .56f
                                // Keep the Mech Pilot's feet planted as the smaller sprite slides in.
                                transformOrigin = TransformOrigin(.5f, .88f)
                                val body = if (shell.removeSuffix("_shimeji").removeSuffix("_mech").equals("ghostshell", true)) ShellSizing.DEFAULT / ShellSizing.REFERENCE else 1f
                                scaleX = body * (1f - abs(offset) * .12f)
                                scaleY = scaleX
                            }) { sprite(shell, Modifier.fillMaxSize()) }
                        }
                    }
                }
            }
            Crossfade(title to subtitle, animationSpec = tween(155), label = "Shell name") { (name, detail) ->
                Column(Modifier.fillMaxWidth().padding(horizontal = 18.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(name, color = ink, fontWeight = FontWeight.Bold, fontSize = 25.sp, lineHeight = 29.sp,
                        letterSpacing = (-.65).sp, textAlign = TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    Text(detail, color = ink.copy(alpha = .82f), fontSize = 14.sp, lineHeight = 20.sp,
                        textAlign = TextAlign.Center, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
            Spacer(Modifier.height(if (compact) 8.dp else 12.dp))
            DeployControl(active, busy, shellCount > 1, ink, accent, chrome, onToggle, recallOther)
            if (!compact) Spacer(Modifier.height(8.dp))
        }
    }
}

internal data class Backdrop(val image: ImageBitmap?, val floor: Float, val glow: Color)

@Composable
internal fun rememberBackdrop(id: String): Backdrop {
    val assets = LocalContext.current.assets
    val print = remember(assets, id) { ShellPrints.edition(assets, id) }
    val image = rememberPrintImage(print?.optString("art").orEmpty())
    return remember(print, image) {
        Backdrop(image, (print?.optDouble("floor", 54.0)?.toFloat() ?: 54f) / 100f,
            print?.let { Color(android.graphics.Color.parseColor(it.getString("glow"))) } ?: Color(0xff9ddce8))
    }
}

internal fun DrawScope.drawBackdrop(scene: Backdrop, shift: Float, scroll: Int, opacity: Float, base: Color) {
    val bitmap = scene.image
    if (bitmap == null) {
        drawRect(Brush.verticalGradient(listOf(base, lerp(base, scene.glow, .42f), base)), alpha = opacity)
        return
    }
    // Align each print's illustrated ground with the plinth. Overscan keeps both sides covered.
    val w = maxOf(size.width * 1.12f, size.height * bitmap.width / bitmap.height + 1f)
    val h = w * bitmap.height / bitmap.width
    val x = (size.width - w) * .5f + size.width * .055f * shift
    val y = (size.height * .79f - h * scene.floor + scroll * .15f).coerceIn(size.height - h, 0f)
    drawImage(bitmap, dstOffset = IntOffset(x.roundToInt(), y.roundToInt()),
        dstSize = IntSize(w.roundToInt(), h.roundToInt()), alpha = opacity, filterQuality = FilterQuality.Low)
    val center = Offset(size.width * .5f, size.height * .51f)
    val radius = size.height * .53f
    drawCircle(Brush.radialGradient(listOf(scene.glow.copy(.23f), Color.Transparent), center, radius),
        radius, center, alpha = opacity)
}

private fun DrawScope.drawPlinth(base: Color) {
    val w = size.width
    val h = size.height
    val night = base.luminance() < .45f
    val cx = w * .5f
    val cy = h * .80f
    val rx = minOf(w * .265f, h * .43f)
    val ry = h * .062f
    val rim = if (night) Color(0xffb2aeed) else Color(0xfffcffff)
    val top = if (night) Color(0xff5b5885) else Color(0xffc8d7e8)
    val side = if (night) Color(0xff27283e) else Color(0xff91a6c3)
    val depth = h * .044f
    drawOval(Color.Black.copy(.15f), Offset(cx - rx, cy + depth - ry * .52f), Size(rx * 2f, ry * 1.85f))
    val band = Brush.horizontalGradient(listOf(side, lerp(side, top, .7f), side), cx - rx, cx + rx)
    drawOval(band, Offset(cx - rx, cy + depth - ry), Size(rx * 2f, ry * 2f))
    drawRect(band, Offset(cx - rx, cy), Size(rx * 2f, depth))
    drawOval(rim, Offset(cx - rx, cy - ry), Size(rx * 2f, ry * 2f))
    drawOval(Brush.verticalGradient(listOf(rim, top), cy - ry, cy + ry),
        Offset(cx - rx * .985f, cy - ry * .95f), Size(rx * 1.97f, ry * 1.77f))
    drawOval(side.copy(.58f), Offset(cx - rx * .44f, cy - ry * .44f), Size(rx * .88f, ry * .84f))
}

@Composable
internal fun DeployControl(
    active: Boolean, busy: Boolean, swarm: Boolean, ink: Color, accent: Color, chrome: FloatingChrome,
    onToggle: () -> Unit, recallOther: (() -> Unit)?,
) {
    @Composable
    fun action(recall: Boolean, onClick: () -> Unit) {
        val source = remember { MutableInteractionSource() }
        val color = if (recall) ink else if (accent.luminance() > .32f) Color(0xFF071B21) else Color.White
        Row(Modifier.clip(PhoneControl.button).background(if (recall) chrome.pill else accent)
            .clickable(source, null, enabled = !busy, role = Role.Button, onClick = onClick)
            .heightIn(min = 48.dp).padding(horizontal = PhoneControl.inset, vertical = 9.dp),
            horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
            TraySymbol(when { recall -> TrayGlyph.RECALL; swarm -> TrayGlyph.SWARM; else -> TrayGlyph.SOLO },
                Modifier.size(23.dp), color, source)
            val label = when {
                recall -> if (busy) "Recalling…" else "Recall"
                busy && recallOther == null -> "Deploying…"
                else -> "Deploy"
            }
            Text(label, Modifier.padding(start = 8.dp), fontSize = 15.sp, lineHeight = 18.sp,
                textAlign = TextAlign.Center, fontWeight = FontWeight.SemiBold, color = color)
        }
    }
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(PhoneControl.gap)) {
        action(active, onToggle)
        if (recallOther != null) action(true, recallOther)
    }
    Text(when {
        active -> "Tap for tools · Drag to × to recall"
        recallOther != null -> "Deploy replaces the current lineup"
        else -> "Home screen and other apps"
    }, Modifier.padding(top = 7.dp, start = 8.dp, end = 8.dp),
        color = ink.copy(.82f), fontSize = 13.sp, lineHeight = 17.sp, textAlign = TextAlign.Center)
}

/** Keep the horizon and controls fixed while the scene changes between Solo and Swarm. */
internal fun Modifier.stageHeight(compact: Boolean) = layout { measurable, bounds ->
    val height = (bounds.maxWidth * .64f).roundToInt()
        .coerceIn(166.dp.roundToPx(), (if (compact) 170 else 246).dp.roundToPx())
    val child = measurable.measure(bounds.copy(minHeight = height, maxHeight = height))
    layout(child.width, child.height) { child.place(0, 0) }
}
