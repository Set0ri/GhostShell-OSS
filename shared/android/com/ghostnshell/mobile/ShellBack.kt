package com.ghostnshell.mobile

import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.Icon
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import kotlin.math.PI
import kotlin.math.sin
import org.json.JSONObject

internal enum class CardDesign(val prefix: String) {
    Eclipse(""), Riemann("riemann-"), Pearl("pearl-")
}

private val finishes = setOf("classic", "rare", "epic", "legendary", "mythic", "masterpiece")

// The engraving is shared by all characters. Decode it off the main thread.
private val backImages = object : LruCache<String, ImageBitmap>(12 * 1024) {
    override fun sizeOf(key: String, value: ImageBitmap) = value.width * value.height / 256
}

@Composable
private fun backImage(file: String, sample: Int = 1): ImageBitmap? = key(file, sample) {
    val assets = LocalContext.current.assets
    val cacheKey = "$sample:$file"
    val result by produceState(backImages.get(cacheKey), assets) {
        if (value == null) value = withContext(Dispatchers.IO) {
            assets.open(file).use { input ->
                val options = BitmapFactory.Options().apply { inSampleSize = sample }
                BitmapFactory.decodeStream(input, null, options)
                    ?.asImageBitmap()?.also { backImages.put(cacheKey, it) }
            }
        }
    }
    result
}

internal class BackSettings(private val prefs: android.content.SharedPreferences) {
    private fun readDesign() = CardDesign.entries.find { it.name == prefs.getString("cardBack", null) } ?: CardDesign.Eclipse
    var design by mutableStateOf(readDesign())
        private set
    var catchLight by mutableStateOf(prefs.getBoolean("catchLight", true))
        private set

    fun refresh() {
        design = readDesign()
        catchLight = prefs.getBoolean("catchLight", true)
    }

    fun choose(item: CardDesign) {
        design = item
        prefs.edit().putString("cardBack", item.name).apply()
    }

    fun setLight(on: Boolean) {
        catchLight = on
        prefs.edit().putBoolean("catchLight", on).apply()
    }
}

@Composable
internal fun rememberBackSettings(): BackSettings {
    val prefs = LocalContext.current.getSharedPreferences("shelldex", android.content.Context.MODE_PRIVATE)
    val settings = remember(prefs) { BackSettings(prefs) }
    // The deck can open over Settings without unmounting the picker underneath.
    DisposableEffect(prefs) {
        val listener = android.content.SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == "cardBack" || key == "catchLight") settings.refresh()
        }
        prefs.registerOnSharedPreferenceChangeListener(listener)
        onDispose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
    }
    return settings
}

@Composable
internal fun CardBackSettings(ink: Color, accent: Color) {
    val settings = rememberBackSettings()
    val logo = backImage("cards/card-backs/logo.png", sample = 4)
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        val growth = rememberGrowth()
        Row(Modifier.fillMaxWidth().heightIn(min = 48.dp).toggleable(growth.enabled,
            role = Role.Switch, onValueChange = growth::toggle).padding(horizontal = 4.dp),
            verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("Shell evolution", color = ink, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                Text("Earn XP with Oden and Milk", color = ink.copy(.8f), fontSize = 12.sp)
            }
            Switch(checked = growth.enabled, onCheckedChange = null, modifier = Modifier.scale(.8f),
                colors = SwitchDefaults.colors(checkedTrackColor = accent))
        }
        Row(Modifier.fillMaxWidth().padding(start = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("Card back", color = ink, fontSize = 16.sp, fontWeight = FontWeight.SemiBold,
                modifier = Modifier.weight(1f))
            Row(Modifier.heightIn(min = 48.dp).toggleable(settings.catchLight,
                role = Role.Switch, onValueChange = settings::setLight),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("Catch the light", color = ink.copy(alpha = .84f), fontSize = 12.5.sp)
                Switch(checked = settings.catchLight, onCheckedChange = null, modifier = Modifier.scale(.8f),
                    colors = SwitchDefaults.colors(checkedTrackColor = accent.copy(alpha = .22f),
                        checkedThumbColor = accent,
                        uncheckedTrackColor = ink.copy(alpha = .12f), uncheckedThumbColor = ink.copy(alpha = .65f),
                        uncheckedBorderColor = Color.Transparent))
            }
        }
        Row(Modifier.widthIn(max = 440.dp).fillMaxWidth().selectableGroup()) {
            CardDesign.entries.forEach { item ->
                val selected = settings.design == item
                val art = backImage("cards/card-backs/${item.prefix}rare.webp", sample = 4)
                Column(
                    Modifier.weight(1f).clip(RoundedCornerShape(16.dp))
                        .selectable(selected, role = Role.RadioButton) { settings.choose(item) }
                        .padding(horizontal = 6.dp, vertical = 8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Box(contentAlignment = Alignment.BottomCenter) {
                        Box(Modifier.padding(bottom = 10.dp).widthIn(max = 106.dp).fillMaxWidth()
                            .aspectRatio(2f / 3f).shadow(if (selected) 9.dp else 4.dp, RoundedCornerShape(10.dp))
                            .background(ink.copy(alpha = .06f))) {
                            if (art != null) Image(art, null, Modifier.matchParentSize())
                            if (logo != null) Image(logo, null, Modifier.padding(6.dp).size(9.dp),
                                colorFilter = if (item == CardDesign.Pearl) ColorFilter.tint(Color(0xff8c5a35)) else null)
                        }
                        if (selected) Icon(Icons.Rounded.Check, null,
                            Modifier.size(21.dp).shadow(3.dp, CircleShape).background(accent).padding(3.dp),
                            tint = if (accent.luminance() > .2f) Color(0xff141824) else Color.White)
                    }
                    Text(item.name, color = if (selected) ink else ink.copy(alpha = .76f),
                        fontSize = 13.sp, fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal)
                }
            }
        }
    }
}

internal val LocalBackSettings = staticCompositionLocalOf<BackSettings> { error("Card back requires an expanded deck") }

private fun finishOf(edition: JSONObject?, rarity: String?) =
    (rarity ?: edition?.optString("rarity"))?.lowercase()?.takeIf { it in finishes } ?: "classic"

@Composable
internal fun BackPicker(id: String, settings: BackSettings, dismiss: () -> Unit) {
    val finish = finishOf(ShellPrints.edition(LocalContext.current.assets, id), rememberGrowth().visible(id)?.age?.rarity)
    DropdownMenu(expanded = true, onDismissRequest = dismiss,
        shape = RoundedCornerShape(22.dp), containerColor = Color(0xff191c26),
        tonalElevation = 0.dp, shadowElevation = 12.dp, modifier = Modifier.width(190.dp)) {
        CardDesign.entries.forEach { item ->
            val selected = settings.design == item
            val art = backImage("cards/card-backs/${item.prefix}$finish.webp", sample = 8)
            Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp).clip(RoundedCornerShape(15.dp))
                .background(if (selected) Color(0x1fffffff) else Color.Transparent)
                .selectable(selected, role = Role.RadioButton) { settings.choose(item); dismiss() }
                .padding(horizontal = 12.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(28.dp, 42.dp).clip(RoundedCornerShape(5.dp))) {
                    if (art != null) Image(art, null, Modifier.matchParentSize())
                }
                Text(item.name, Modifier.weight(1f), color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                if (selected) Icon(Icons.Rounded.Check, null, Modifier.size(18.dp), tint = Color.White)
            }
        }
        Row(Modifier.fillMaxWidth().heightIn(min = 48.dp)
            .toggleable(settings.catchLight, role = Role.Checkbox, onValueChange = settings::setLight)
            .padding(horizontal = 20.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("Catch the light", Modifier.weight(1f), color = Color.White, fontSize = 14.sp)
            if (settings.catchLight) Icon(Icons.Rounded.Check, null, Modifier.size(18.dp), tint = Color.White)
        }
    }
}

@Composable
internal fun ShellBack(
    title: String, description: String, edition: JSONObject?, number: Int, tilt: State<Offset>?, visible: Boolean, rarity: String? = null,
) {
    val motion = LocalWindowInfo.current.isWindowFocused && shellMotionEnabled()
    val finish = finishOf(edition, rarity)
    val settings = LocalBackSettings.current

    val design = settings.design
    val catchLight = settings.catchLight
    val pearl = design == CardDesign.Pearl
    val grade = when (finish) {
        "rare" -> Color(0xfff8dca6)
        "epic" -> Color(0xffa4deff)
        "legendary" -> Color(0xff94f4d0)
        "mythic" -> Color(0xffecbaff)
        "masterpiece" -> Color(0xffdae2ff)
        else -> Color(0xffd5e0eb)
    }
    val metal = if (pearl) lerp(Color(0xff20140e), grade, .41f) else grade
    val platePath = "cards/card-backs/${design.prefix}$finish"
    val plate = backImage("$platePath.webp")
    // Keep the previous print in place while a selection is decoding.
    var previous by remember(finish) { mutableStateOf<ImageBitmap?>(null) }
    if (plate != null) SideEffect { previous = plate }
    val foil = if (pearl) "cards/card-backs/$finish" else platePath
    val mask = if (motion) backImage("$foil-foil.png") else null
    val logo = backImage("cards/card-backs/logo.png")
    if (!visible) return
    val name = edition?.optString("title").orEmpty().ifBlank { title }
    val story = edition?.optString("story").orEmpty().ifBlank { description }
    // A cached plate may arrive in the same frame as the menu closes. Replace
    // the image and its accessible name together, including on a return to Eclipse.
    key(platePath) {
        BoxWithConstraints(Modifier.fillMaxSize().background(if (pearl) Color(0xfff3ece3) else Color(0xff080f20))
            .semantics { contentDescription = listOf(title, name, story).distinct().filter { it.isNotBlank() }.joinToString(". ") }) {
            val unit = maxWidth / 360f
            val density = LocalDensity.current
            fun type(n: Float) = with(density) { (unit * n).toSp() }
            (plate ?: previous)?.let {
                Image(it, if (plate != null) "${design.name} card back" else null,
                    Modifier.matchParentSize(), contentScale = ContentScale.FillBounds)
            }
            if (mask != null && plate != null) {
                // Draw only during the pass. No frames are requested in the quiet interval.
                val sweep = remember(platePath, catchLight) { Animatable(0f) }
                if (catchLight) LaunchedEffect(sweep) {
                    delay(220)
                    while (true) {
                        sweep.snapTo(0f)
                        sweep.animateTo(1f, tween(1250, easing = LinearEasing))
                        delay(5950)
                    }
                }
                Image(mask, null, Modifier.matchParentSize()
                .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
                .drawWithContent {
                    val pose = tilt?.value ?: Offset.Zero
                    val progress = sweep.value
                    val light = sin(PI * progress).toFloat().coerceAtLeast(0f)
                    val manual = (pose.getDistance() * 5).coerceIn(0f, .8f)
                    val strength = maxOf(manual, light * .72f)
                    if (strength == 0f) return@drawWithContent
                    drawContent()
                    val x = size.width * (.3f + pose.x * 1.55f + pose.y * .72f +
                        (progress - .5f) * 1.65f * light * (1f - manual))
                    val ramp = Offset(size.width * .32f, size.height * .11f)
                    val center = Offset(x, size.height * .35f)
                    drawRect(Brush.linearGradient(listOf(Color.Transparent, metal,
                        Color.White, lerp(metal, Color.White, .2f), Color.Transparent), center - ramp, center + ramp),
                        alpha = strength, blendMode = BlendMode.SrcIn)
                }, contentScale = ContentScale.FillBounds)
            }
            if (logo != null) Image(logo, null, Modifier.offset(unit * 24, unit * 24).size(unit * 31),
                colorFilter = ColorFilter.tint(metal))
            Text("#" + number.toString().padStart(3, '0'),
                modifier = Modifier.align(Alignment.BottomStart).padding(unit * 26, unit * 24),
                color = if (pearl) Color(0xff493327) else Color(0xffedf0fa),
                fontFamily = FontFamily.Monospace, fontSize = type(14f),
                letterSpacing = type(1f), fontWeight = FontWeight.Medium)
        }
    }
}
