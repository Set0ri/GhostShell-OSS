package com.ghostnshell.mobile

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.DropdownMenu
import androidx.compose.foundation.Image
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.DpOffset
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.abs

internal data class ShellStyle(val name: String, val label: String, val icon: String, val order: Int)
internal fun styleOf(id: String) = shellStyles[id.removeSuffix("_shimeji")]
internal fun styleKey(id: String) = styleOf(id)?.name ?: "id:$id"
internal fun styleMatches(id: String, name: String, query: String): Boolean {
    val style = styleOf(id)
    val terms = listOfNotNull(name, id, style?.name, style?.label).joinToString(" ")
    return query.trim().split(' ', '·').all { terms.contains(it, ignoreCase = true) }
}

internal data class StyleSlot(val ids: List<String>, val id: String) {
    val key = styleKey(id)
    fun step(direction: Int) = ids[(ids.indexOf(id) + direction + ids.size) % ids.size]
}

internal fun styleSlots(ids: List<String>, active: String, choices: Map<String, String>): List<StyleSlot> =
    ids.groupBy(::styleKey).map { (key, members) ->
        val sorted = members.sortedBy { styleOf(it)?.order ?: 0 }
        StyleSlot(sorted, choices[key]?.takeIf { it in sorted } ?: active.takeIf { it in sorted } ?: sorted.first())
    }

internal class StyleShelf(val slots: List<StyleSlot>, val choose: (String) -> Unit) {
    val ids = slots.map { it.id }
}

// Paging and searching are previews. Only the original onClick/onDeploy handlers change a live shell.
@Composable
internal fun rememberStyleShelf(ids: List<String>, active: String, onChange: (String) -> Unit = {}): StyleShelf {
    var choices by rememberSaveable { mutableStateOf(mapOf<String, String>()) }
    return StyleShelf(remember(ids, active, choices) { styleSlots(ids, active, choices) }) { id ->
        choices = choices + (styleKey(id) to id)
        onChange(id)
    }
}

private fun Modifier.styleSwipe(slot: StyleSlot, choose: (String) -> Unit) =
    pointerInput(slot) {
        var distance = 0f
        detectHorizontalDragGestures(
            onDragStart = { distance = 0f },
            onHorizontalDrag = { change, dx -> change.consume(); distance += dx },
            onDragEnd = {
                if (abs(distance) > 24.dp.toPx()) choose(slot.step(if (distance < 0f) 1 else -1))
            },
        )
    }

@Composable
internal fun StyleCard(
    slot: StyleSlot, choose: (String) -> Unit, modifier: Modifier = Modifier,
    inPager: Boolean = false, compact: Boolean = false, expanded: Boolean = false, numbered: Boolean = false,
    chrome: FloatingChrome = FloatingChrome.Night, content: @Composable () -> Unit,
) {
    val latest by rememberUpdatedState(choose)
    val multi = slot.ids.size > 1
    val swipe = if (multi && !inPager) Modifier.styleSwipe(slot) { latest(it) } else Modifier
    Box(modifier.then(swipe)) {
        // A different edition needs fresh sprite, print layers and gesture handlers.
        key(slot.id) { content() }
        if (multi && !expanded) {
            StylePicker(slot, choose, chrome,
                Modifier.align(if (compact) Alignment.BottomCenter else Alignment.TopCenter)
                    .padding(horizontal = 6.dp).padding(top = if (numbered) 18.dp else 0.dp),
                onArt = true, swipeable = inPager)
        }
    }
}

@Composable
internal fun StylePicker(
    slot: StyleSlot, choose: (String) -> Unit, chrome: FloatingChrome, modifier: Modifier = Modifier,
    onArt: Boolean = false, swipeable: Boolean = true,
) {
    val style = styleOf(slot.id) ?: return
    val latest by rememberUpdatedState(choose)
    var open by remember(slot.id) { mutableStateOf(false) }
    val step: (Int) -> Unit = { choose(slot.step(it)) }
    val label = if (onArt) Color.White else chrome.ink
    val tint = if (onArt) Color.White else chrome.selectedText
    val fill = if (onArt) Color(0xDB171B2D) else chrome.selection
    Box(modifier.heightIn(min = 48.dp)
        .then(if (swipeable) Modifier.styleSwipe(slot) { latest(it) } else Modifier),
        contentAlignment = Alignment.Center) {
        Row(Modifier.clip(CircleShape).background(fill), verticalAlignment = Alignment.CenterVertically) {
            Row(Modifier.weight(1f, fill = false).heightIn(min = if (onArt) 32.dp else 36.dp)
                .clickable(role = Role.Button, onClickLabel = "Next style") { step(1) }
                .clearAndSetSemantics {
                    contentDescription = style.name + ", " + style.label + ", style " +
                        (slot.ids.indexOf(slot.id) + 1) + " of " + slot.ids.size
                    role = Role.Button
                    onClick("Next style") { step(1); true }
                    customActions = listOf(CustomAccessibilityAction("Previous style") { step(-1); true })
                }.padding(start = if (onArt) 10.dp else 12.dp),
                horizontalArrangement = Arrangement.spacedBy(5.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(styleIcon(style), null, Modifier.size(if (onArt) 14.dp else 16.dp), tint = tint)
                Text(style.label, color = label, maxLines = 1, fontSize = if (onArt) 12.sp else 14.sp,
                    fontWeight = FontWeight.SemiBold, overflow = TextOverflow.Ellipsis)
            }
            Box(Modifier.size(if (onArt) 32.dp else 36.dp).clickable(role = Role.Button) { open = true },
                contentAlignment = Alignment.Center) {
                Icon(if (open) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                    "Choose " + style.name + " style", Modifier.size(18.dp), tint = label)
            }
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false },
            offset = DpOffset(0.dp, 2.dp), shape = RoundedCornerShape(22.dp),
            containerColor = chrome.elevated, tonalElevation = 0.dp, shadowElevation = 12.dp,
            modifier = Modifier.width(224.dp).heightIn(max = 350.dp)) {
            slot.ids.forEach { id ->
                val option = styleOf(id) ?: return@forEach
                val assets = LocalContext.current.assets
                val edition = remember(id, assets) { ShellPrints.edition(assets, id) }
                val art = rememberPrintImage(edition?.optString("art").orEmpty())
                val subtitle = edition?.optString("title").orEmpty()
                val selected = id == slot.id
                Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp).clip(RoundedCornerShape(15.dp))
                    .background(if (selected) chrome.selection else Color.Transparent)
                    .selectable(selected, role = Role.RadioButton) {
                        open = false
                        if (!selected) choose(id)
                    }.padding(start = 9.dp, end = 12.dp, top = 9.dp, bottom = 9.dp),
                    horizontalArrangement = Arrangement.spacedBy(11.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(40.dp).clip(RoundedCornerShape(10.dp)).background(chrome.pill),
                        contentAlignment = Alignment.Center) {
                        if (art != null) Image(art, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
                        else Icon(styleIcon(option), null, Modifier.size(20.dp), tint = chrome.selectedText)
                    }
                    Column(Modifier.weight(1f)) {
                        Text(option.label, color = chrome.ink, fontWeight = FontWeight.SemiBold,
                            fontSize = 15.sp, lineHeight = 20.sp)
                        if (subtitle.isNotBlank() && subtitle != option.label)
                            Text(subtitle, color = chrome.secondary, fontSize = 12.sp, lineHeight = 17.sp)
                    }
                    if (selected) Icon(Icons.Rounded.Check, null, Modifier.size(20.dp), tint = chrome.selectedText)
                }
            }
        }
    }
}

private fun styleIcon(style: ShellStyle) = when (style.icon) {
    "moon" -> Icons.Rounded.DarkMode
    "flower" -> Icons.Rounded.LocalFlorist
    "sun" -> Icons.Rounded.LightMode
    "pen" -> Icons.Rounded.Edit
    "wave" -> Icons.Rounded.Waves
    "bolt" -> Icons.Rounded.Bolt
    "pixel" -> Icons.Rounded.GridView
    "paper" -> Icons.Rounded.Send
    "flame" -> Icons.Rounded.LocalFireDepartment
    else -> Icons.Rounded.AutoAwesome
}
