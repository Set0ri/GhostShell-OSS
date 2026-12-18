package com.ghostnshell.mobile

import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Style
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.stateDescription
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
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

private enum class CardDesign(val prefix: String) {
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

@Composable
private fun BackPicker(modifier: Modifier, design: CardDesign, finish: String, choose: (CardDesign) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box(modifier) {
        Box(Modifier.size(48.dp).clip(CircleShape).clickable(role = Role.Button) { open = true }
            .semantics { stateDescription = design.name }
            .padding(6.dp).background(Color(0x99101526), CircleShape), contentAlignment = Alignment.Center) {
            Icon(Icons.Rounded.Style, "Choose card back", Modifier.size(20.dp), tint = Color.White)
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false },
            shape = RoundedCornerShape(22.dp), containerColor = Color(0xff191c26),
            tonalElevation = 0.dp, shadowElevation = 12.dp, modifier = Modifier.width(190.dp)) {
            CardDesign.entries.forEach { item ->
                val selected = design == item
                val art = backImage("textures/card-backs/${item.prefix}$finish.webp", sample = 8)
                Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp).clip(RoundedCornerShape(15.dp))
                    .background(if (selected) Color(0x1fffffff) else Color.Transparent)
                    .selectable(selected, role = Role.RadioButton) { open = false; choose(item) }
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(28.dp, 42.dp).clip(RoundedCornerShape(5.dp))) {
                        if (art != null) Image(art, null, Modifier.matchParentSize())
                    }
                    Text(item.name, Modifier.weight(1f), color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                    if (selected) Icon(Icons.Rounded.Check, null, Modifier.size(18.dp), tint = Color.White)
                }
            }
        }
    }
}

@Composable
internal fun ShellBack(
    title: String, description: String, edition: JSONObject?, number: Int, tilt: State<Offset>?, visible: Boolean,
) {
    val motion = remember { shellMotionEnabled() }
    val finish = edition?.optString("rarity")?.lowercase()?.takeIf { it in finishes } ?: "classic"
    val prefs = LocalContext.current.getSharedPreferences("shelldex", android.content.Context.MODE_PRIVATE)
    var design by remember(prefs) {
        val saved = prefs.getString("cardBack", null)
        mutableStateOf(CardDesign.entries.find { it.name == saved } ?: CardDesign.Eclipse)
    }
    val pearl = design == CardDesign.Pearl
    val platePath = "textures/card-backs/${design.prefix}$finish"
    val plate = backImage("$platePath.webp")
    // Keep the previous print in place while a selection is decoding.
    var previous by remember(finish) { mutableStateOf<ImageBitmap?>(null) }
    if (plate != null) SideEffect { previous = plate }
    val foil = if (pearl) "textures/card-backs/$finish" else platePath
    val mask = if (motion) backImage("$foil-foil.png") else null
    val logo = backImage("textures/card-backs/logo.png")
    if (!visible) return
    val name = edition?.optString("title").orEmpty().ifBlank { title }
    val story = edition?.optString("story").orEmpty().ifBlank { description }
    BoxWithConstraints(Modifier.fillMaxSize().background(if (pearl) Color(0xfff3ece3) else Color(0xff080f20))
        .semantics { contentDescription = listOf(title, name, story).distinct().filter { it.isNotBlank() }.joinToString(". ") }) {
        val unit = maxWidth / 360f
        val density = LocalDensity.current
        fun type(n: Float) = with(density) { (unit * n).toSp() }
        (plate ?: previous)?.let {
            Image(it, if (plate != null) "${design.name} card back" else null,
                Modifier.matchParentSize(), contentScale = ContentScale.FillBounds)
        }
        if (mask != null && plate != null) Image(mask, null, Modifier.matchParentSize()
            .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
            .drawWithContent {
                val pose = tilt?.value ?: Offset.Zero
                if (pose == Offset.Zero) return@drawWithContent
                drawContent()
                val x = size.width * (.3f + pose.x * 1.55f + pose.y * .72f)
                val ramp = Offset(size.width * .32f, size.height * .11f)
                val center = Offset(x, size.height * .35f)
                drawRect(Brush.linearGradient(listOf(Color.Transparent, Color(0xa587f5ff),
                    Color.White, Color(0xbaffb5ef), Color.Transparent), center - ramp, center + ramp),
                    alpha = (pose.getDistance() * 5).coerceIn(0f, .8f), blendMode = BlendMode.SrcIn)
            }, contentScale = ContentScale.FillBounds)
        if (logo != null) Image(logo, null, Modifier.offset(unit * 24, unit * 24).size(unit * 31),
            colorFilter = if (pearl) ColorFilter.tint(Color(0xff8c5a35)) else null)
        BackPicker(Modifier.align(Alignment.TopEnd).padding(top = 8.dp, end = 56.dp), design, finish) {
            design = it
            prefs.edit().putString("cardBack", it.name).apply()
        }
        Text("#" + number.toString().padStart(3, '0'),
            modifier = Modifier.align(Alignment.BottomStart).padding(unit * 26, unit * 24),
            color = if (pearl) Color(0xff493327) else Color(0xffedf0fa),
            fontFamily = FontFamily.Monospace, fontSize = type(14f),
            letterSpacing = type(1f), fontWeight = FontWeight.Medium)
    }
}
