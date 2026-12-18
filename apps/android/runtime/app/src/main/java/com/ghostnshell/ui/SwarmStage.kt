package com.ghostnshell.ui

import android.animation.ValueAnimator
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.core.withInfiniteAnimationFrameMillis
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.graphics.withTranslation
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import com.ghostnshell.R
import com.ghostnshell.mobile.*
import com.ghostnshell.overlay.SpriteAssetRenderer
import kotlin.math.sin

@Composable
internal fun StageModeSwitch(swarm: Boolean, chrome: FloatingChrome, onSelect: (Boolean) -> Unit) {
    val cell = if (LocalConfiguration.current.fontScale > 1.15f) 115.dp else 92.dp
    val offset by animateDpAsState(if (swarm) cell else 0.dp, tween(190), label = "Mode indicator")
    Box(Modifier.padding(top = 5.dp).selectableGroup(), contentAlignment = Alignment.CenterStart) {
        Box(Modifier.size(cell * 2 + 8.dp, 40.dp).background(chrome.elevated.copy(.97f), PhoneControl.button))
        Box(Modifier.offset(x = offset + 4.dp).size(cell, 32.dp).background(chrome.selection, PhoneControl.indicator))
        Row(Modifier.padding(horizontal = 4.dp)) {
            listOf(false, true).forEach { group ->
                val source = remember { MutableInteractionSource() }
                val tint = if (group == swarm) chrome.selectedText else chrome.secondary
                Row(Modifier.width(cell).heightIn(min = 48.dp)
                    .selectable(group == swarm, source, null, role = Role.RadioButton) {
                        if (group != swarm) onSelect(group)
                    }, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center) {
                    TraySymbol(if (group) TrayGlyph.SWARM else TrayGlyph.SOLO, Modifier.size(21.dp), tint, source)
                    Text(if (group) "Swarm" else "Solo", Modifier.padding(start = 6.dp),
                        color = tint, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, maxLines = 1)
                }
            }
        }
    }
}

private enum class Cue { Drop, Cheer, Jump }

@Composable
internal fun SwarmStage(
    crew: List<String>, loader: SpriteAssetRenderer, live: Boolean, busy: Boolean,
    onEdit: () -> Unit, onToggle: () -> Unit, recallOther: (() -> Unit)?,
) {
    val theme = LocalGhostTheme.current
    val chrome = theme.chrome
    val scenes = listOf(R.drawable.swarm_dusk, R.drawable.swarm_night, R.drawable.swarm_dawn)
    var scene by rememberSaveable { mutableIntStateOf(0) }
    var paused by rememberSaveable { mutableStateOf(!ValueAnimator.areAnimatorsEnabled()) }
    var gathered by rememberSaveable { mutableStateOf(false) }
    var cue by remember { mutableStateOf<Cue?>(null) }
    var start by remember { mutableLongStateOf(0) }
    var target by remember { mutableIntStateOf(0) }
    val time = remember { mutableLongStateOf(0) }
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    LaunchedEffect(lifecycle, paused) {
        if (paused) return@LaunchedEffect
        lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            var last = withInfiniteAnimationFrameMillis { it }
            while (true) {
                val frame = withInfiniteAnimationFrameMillis { it }
                if (frame - last >= 33) {
                    time.longValue += (frame - last).coerceAtMost(64)
                    last = frame
                }
            }
        }
    }
    fun play(effect: Cue) {
        paused = false
        start = time.longValue
        cue = effect
    }
    val compact = LocalConfiguration.current.screenWidthDp < 340
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.widthIn(max = 580.dp).fillMaxWidth().stageHeight(compact)
            .clip(RoundedCornerShape(25.dp))) {
            Crossfade(scene, animationSpec = tween(530), label = "Time of day") {
                Image(painterResource(scenes[it]), null, Modifier.fillMaxSize(), contentScale = ContentScale.FillBounds)
            }
            // Reuse complete action frames from the overlay, with a separate clock and no world RPCs.
            val spread = androidx.compose.animation.core.animateFloatAsState(
                if (gathered) .68f else .94f, tween(600), label = "Gather")
            val columns = if (crew.size > 5) (crew.size + 1) / 2 else crew.size.coerceAtLeast(1)
            val labels = remember(crew) { crew.joinToString { MobileUiFormatters.formatShellDisplay(it, "", "", 0L).cleanTitle } }
            Canvas(Modifier.fillMaxSize().semantics { contentDescription = "Swarm stage. $labels" }
                .pointerInput(crew, gathered) {
                    detectTapGestures { point ->
                        val x = (point.x / size.width - .5f) / spread.value + .5f
                        val first = if (crew.size > columns && point.y > size.height * .64f) columns else 0
                        val count = minOf(columns, crew.size - first)
                        if (count == 0) return@detectTapGestures
                        val slot = (x - .5f) * columns + count * .5f
                        target = first + slot.toInt().coerceIn(0, count - 1)
                        play(Cue.Jump)
                    }
                }) {
                val now = time.longValue
                val gap = size.width * spread.value / columns
                val half = minOf(size.height * (if (crew.size > columns) .123f else .18f), size.width * .42f / columns)
                for (i in 0..11) {
                    val pulse = sin(now / 910f + i * 3.9f)
                    drawCircle(Color(0xffffecae).copy(alpha = .54f + .36f * pulse), (.95f + pulse * .35f).dp.toPx(),
                        Offset(size.width * ((i * .387f + .05f) % 1f), size.height * (.71f + .06f * sin(i * 2.4f)) + pulse * 4.dp.toPx()))
                }
                crew.forEachIndexed { i, sid ->
                    val row = i / columns
                    val count = minOf(columns, crew.size - row * columns)
                    val x = size.width * .5f + (i % columns - (count - 1) * .5f) * gap
                    val floor = size.height * (if (crew.size > columns && row == 0) .68f else .875f)
                    val elapsed = now - start - if (cue == Cue.Jump) 0 else i * 90L
                    val drop = cue == Cue.Drop && elapsed in 0..560
                    val jump = cue == Cue.Jump && i == target && elapsed in 0..610
                    val cheer = cue == Cue.Cheer && elapsed in 0..1550
                    val lift = when {
                        drop -> floor * (1f - (elapsed / 560f) * (elapsed / 560f))
                        jump -> size.height * .22f * sin(elapsed * 3.14159f / 610f)
                        else -> 0f
                    }
                    val action = when {
                        drop -> "Fall"
                        jump -> "Jump"
                        cheer -> "Cheer"
                        else -> "Idle"
                    }
                    val clock = if (drop || jump || cheer) elapsed else now + 167L * i
                    drawOval(Color(0x55231A3F), Offset(x - half * .63f, floor - half * .12f), Size(half * 1.26f, half * .2f))
                    drawContext.canvas.nativeCanvas.withTranslation(x, floor - lift) {
                        loader.drawCompanionSprite(this, sid, action, 0, (clock / 42L).toInt(), half, clock)
                    }
                }
            }
        }
        Row(Modifier.padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center) {
            CircleAction(Icons.Rounded.Groups, "Edit swarm", chrome.selectedText, chrome.selection, onEdit)
            CircleAction(if (gathered) Icons.Rounded.UnfoldMore else Icons.Rounded.CenterFocusStrong,
                if (gathered) "Spread out" else "Gather", chrome.secondary, Color.Transparent) { gathered = !gathered }
            CircleAction(Icons.Rounded.VerticalAlignBottom, "Sky drop", chrome.secondary, Color.Transparent) { play(Cue.Drop) }
            CircleAction(Icons.Rounded.Celebration, "Cheer", chrome.secondary, Color.Transparent) { play(Cue.Cheer) }
            CircleAction(Icons.Rounded.Landscape, "Change scene", chrome.secondary, Color.Transparent) { scene = (scene + 1) % scenes.size }
            CircleAction(if (paused) Icons.Rounded.PlayArrow else Icons.Rounded.Pause,
                if (paused) "Play stage" else "Pause stage", chrome.secondary, Color.Transparent) { paused = !paused }
        }
        Spacer(Modifier.height(if (compact) 4.dp else 8.dp))
        DeployControl(live, busy, true, theme.textPrimary, theme.accentPrimary, chrome, onToggle, recallOther)
        if (!compact) Spacer(Modifier.height(8.dp))
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun CrewPicker(
    catalog: List<String>, crew: List<String>, loader: SpriteAssetRenderer,
    onDismiss: () -> Unit, onDone: (List<String>) -> Unit,
) {
    val theme = LocalGhostTheme.current
    var draft by rememberSaveable(crew) { mutableStateOf(crew) }
    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = theme.bgDeep,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 18.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("Edit swarm", Modifier.weight(1f), color = theme.textPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold)
            GlassPillButton("Done", { onDone(draft) }, enabled = draft.size >= 2, primary = true, compact = true)
        }
        Text(if (draft.size < 2) "Choose at least two shells." else "Tap Deploy to use this lineup.",
            Modifier.padding(horizontal = 18.dp, vertical = 8.dp), fontSize = 14.sp, color = theme.textSecondary)
        val shelf = rememberStyleShelf(catalog, crew.firstOrNull().orEmpty())
        LazyVerticalGrid(GridCells.Adaptive(98.dp), contentPadding = PaddingValues(12.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(shelf.slots, key = { it.key }) { slot ->
                val id = slot.id
                StyleCard(slot, shelf.choose, compact = true, chrome = theme.chrome) {
                    val selected = id in draft
                    Box(Modifier.clip(PhoneControl.button)
                        .background(if (selected) theme.chrome.selection else theme.chrome.pill)
                        .toggleable(selected, role = Role.Checkbox) { draft = if (it) draft + id else draft - id }) {
                        Column(Modifier.fillMaxWidth().padding(8.dp).padding(bottom = if (slot.ids.size > 1) 34.dp else 0.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                            ShellAvatar(id, loader, 60.dp)
                            Text(MobileUiFormatters.formatShellDisplay(id, "", "", 0L).cleanTitle,
                                color = theme.textPrimary, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        if (selected) Icon(Icons.Rounded.CheckCircle, null,
                            Modifier.align(Alignment.TopEnd).padding(6.dp).size(20.dp), tint = theme.chrome.selectedText)
                    }
                }
            }
        }
    }
}
