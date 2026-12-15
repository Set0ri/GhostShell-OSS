package com.ghostnshell.mobile

import androidx.compose.ui.draw.drawWithContent
import android.content.res.AssetManager
import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.*
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** The same prints and landing heights as the desktop Shelldex. No rasterized labels or sprites. */
internal object ShellPrints {
    private val scenes = object : LruCache<String, ImageBitmap>(16 * 1024) {
        override fun sizeOf(key: String, value: ImageBitmap) = value.width * value.height / 256
    }
    private var index: JSONObject? = null

    @Synchronized
    fun edition(assets: AssetManager, id: String): JSONObject? {
        val catalog = index ?: assets.open("still-worlds/index.json").bufferedReader().use {
            JSONObject(it.readText()).also { json -> index = json }
        }
        val key = when (val name = id.substringAfterLast('/').lowercase().removeSuffix("_shimeji")) {
            "toko" -> "aria"
            "ghost" -> "ghostshell_ghost"
            "ghostshell_mech" -> "ghostshell"
            "antigravity_ta", "antigravity_ta_24fps" -> "cyber_ta"
            "antigravity_witch", "antigravity_witch_24fps" -> "starlight_witch"
            else -> name
        }
        return catalog.optJSONObject(key)
    }

    fun cached(art: String) = scenes.get(art)
    fun load(assets: AssetManager, art: String): ImageBitmap? =
        cached(art) ?: assets.open("still-worlds/$art.webp").use {
            BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = 2 })
                ?.asImageBitmap()?.also { bitmap -> scenes.put(art, bitmap) }
        }
}

/** The pedestal preloads the two neighboring prints using the same cache as the grid. */
@Composable
internal fun rememberPrintImage(art: String): ImageBitmap? = key(art) {
    val assets = LocalContext.current.assets
    val image by produceState(ShellPrints.cached(art), assets, art) {
        if (art.isNotEmpty() && value == null) {
            value = withContext(Dispatchers.IO) {
                try {
                    ShellPrints.load(assets, art)
                } catch (_: java.io.IOException) {
                    null
                }
            }
        }
    }
    image
}

@Composable
internal fun ShellPrint(
    id: String, title: String, sprite: ImageBitmap?, modifier: Modifier = Modifier,
    reversed: Boolean = false, description: String = "", tilt: State<Offset>? = null,
) {
    val assets = LocalContext.current.assets
    val edition = remember(assets, id) { ShellPrints.edition(assets, id) }
    val art = edition?.getString("art").orEmpty()
    val glow = remember(art) {
        edition?.let { Color(android.graphics.Color.parseColor(it.getString("glow"))) } ?: Color(0xffb3e5df)
    }
    val scene = rememberPrintImage(art)
    val angle by animateFloatAsState(if (reversed) 180f else 0f, tween(390), label = "Turn shell card")
    val back = angle > 90f
    val shape = RoundedCornerShape(percent = 6)
    BoxWithConstraints(modifier.aspectRatio(2f / 3f).graphicsLayer {
        rotationY = if (back) angle - 180f else angle
        cameraDistance = 15f * density
    }.clip(shape).drawWithContent {
        drawContent()
        val pose = tilt?.value ?: Offset.Zero
        if (pose != Offset.Zero && !back) {
            val light = Offset(size.width * (.5f + pose.x * .44f), size.height * (.5f + pose.y * .44f))
            drawRect(Brush.radialGradient(listOf(glow.copy(alpha = .15f * pose.getDistance()), Color.Transparent),
                center = light, radius = size.width * .74f))
        }
    }.background(Color(0xff101527)).border(.75.dp, Color.White.copy(.15f), shape)) {
        val width = maxWidth
        val height = maxHeight
        scene?.let {
            Image(it, null, Modifier.fillMaxSize().graphicsLayer {
                val pose = tilt?.value ?: Offset.Zero
                scaleX = 1f + .05f * pose.getDistance()
                scaleY = scaleX
                translationX = -pose.x * size.width * .022f
                translationY = -pose.y * size.height * .018f
            }, contentScale = ContentScale.Crop)
        }
        if (back) {
            val story = edition?.optString("story").orEmpty().ifBlank { description }
            val traits = listOf("affinity", "nature", "peak").mapNotNull { edition?.optString(it)?.ifBlank { null } }
            Column(Modifier.fillMaxSize().background(Color(0xde080c19)).padding(10.dp)
                .border(1.dp, glow.copy(.48f), RoundedCornerShape(9.dp)).padding(14.dp)
                .verticalScroll(rememberScrollState()), horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically)) {
                ShellMark(Modifier.size(34.dp), glow)
                Text(edition?.getString("rarity")?.uppercase() ?: "SHELLDEX",
                    color = glow, fontSize = 11.sp, letterSpacing = 2.sp, fontWeight = FontWeight.Bold)
                Text(edition?.getString("title") ?: title, color = Color.White, fontFamily = FontFamily.Serif,
                    fontSize = 22.sp, lineHeight = 26.sp, textAlign = TextAlign.Center)
                if (story.isNotBlank()) Text(story, color = Color(0xffebebf6), fontSize = 14.sp,
                    lineHeight = 20.sp, textAlign = TextAlign.Center)
                if (traits.isNotEmpty()) Text(traits.joinToString(" · "), color = glow,
                    fontSize = 12.sp, textAlign = TextAlign.Center)
            }
            return@BoxWithConstraints
        }
        if (art != "ink" && art != "void") {
            Box(Modifier.fillMaxSize().background(Brush.verticalGradient(
                0.56f to Color.Transparent, 1f to Color(0xb0040612))))
        }
        val actor = width * (if (edition == null) .56f else .195f)
        val floor = height * ((edition?.getDouble("floor")?.toFloat() ?: 64f) / 100f)
        Box(Modifier.align(Alignment.TopCenter).offset(y = floor - actor * .92f).size(actor).graphicsLayer {
            val pose = tilt?.value ?: Offset.Zero
            translationX = pose.x * size.width * .085f
            translationY = pose.y * size.height * .055f
        }) {
            Canvas(Modifier.fillMaxSize()) {
                drawOval(if (art == "void") glow.copy(.23f) else Color.Black.copy(.28f),
                    Offset(size.width * .19f, size.height * .87f), size.copy(size.width * .62f, size.height * .1f))
            }
            val lift = if (art == "void" || art == "tide") -.1f else 0f
            if (sprite != null) Image(sprite, title, Modifier.fillMaxSize().offset(y = actor * lift),
                colorFilter = if (art == "ink") ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(.08f) }) else null)
            else ShellMark(Modifier.fillMaxSize().padding(actor * .14f))
        }
        val rank = edition?.getString("rarity")
        val fire = art == "fire"
        val ink = art == "ink"
        val spaced = art == "void" || art == "ghostshell"
        val printName = when (art) {
            "void" -> "GHOST"
            "fire", "ghostshell" -> title.uppercase()
            "tide" -> "Antigravity"
            else -> title
        }
        // Front typography scales as part of the illustration. The detail title and reverse use system type.
        val density = LocalDensity.current
        fun type(fraction: Float, min: Float = 0f) = with(density) {
            (width.value * fraction).coerceAtLeast(min).dp.toSp()
        }
        val nameSize = type(when {
            fire -> .148f
            spaced -> .059f
            ink || rank == "Legendary" -> .113f
            title.length > 13 -> .085f
            else -> .096f
        }, 10f)
        val serif = ink || rank == "Legendary"
        val shade = if (ink) null else Shadow(Color.Black.copy(.8f), Offset(0f, 1f), 6f)
        Column(Modifier.align(Alignment.BottomCenter).fillMaxWidth()
            .padding(horizontal = width * .07f, vertical = height * (if (spaced) .064f else .043f)),
            verticalArrangement = Arrangement.spacedBy(width * .009f),
            horizontalAlignment = when {
                fire -> Alignment.End
                rank == "Rare" -> Alignment.Start
                else -> Alignment.CenterHorizontally
            }) {
            if (rank != null && !ink && !spaced) {
                val symbol = when (art) { "lunar" -> "☾  "; "fire" -> "ϟ  "; else -> "" }
                Text(symbol + rank.uppercase(), color = glow, fontWeight = FontWeight.Bold, maxLines = 1,
                    fontSize = type(.049f, 9f), letterSpacing = type(.009f),
                    style = androidx.compose.ui.text.TextStyle(shadow = shade))
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(printName, maxLines = 1, overflow = TextOverflow.Ellipsis,
                    color = when { ink -> Color(0xff291c1b); spaced -> glow; fire -> Color(0xffffedc9); else -> Color.White },
                    fontSize = nameSize, fontFamily = if (serif) FontFamily.Serif else FontFamily.SansSerif,
                    fontStyle = if (ink || rank == "Epic") FontStyle.Italic else FontStyle.Normal,
                    fontWeight = when { fire -> FontWeight.Black; serif -> FontWeight.Normal; else -> FontWeight.Bold },
                    letterSpacing = type(if (art == "void") .036f else if (spaced) .016f else 0f),
                    style = androidx.compose.ui.text.TextStyle(shadow = shade))
                if (ink) Text("神\n話", Modifier.padding(start = 4.dp).graphicsLayer { rotationZ = 4f }
                    .background(glow, RoundedCornerShape(1.dp)).padding(2.dp),
                    fontSize = type(.04f, 8f), lineHeight = type(.046f, 9f), color = Color.White)
            }
            if (rank == "Rare" || rank == "Epic") {
                Text(edition.getString("title"), color = Color.White.copy(.92f), fontSize = type(.054f, 10f),
                    maxLines = 1, style = androidx.compose.ui.text.TextStyle(shadow = shade))
            }
        }
    }
}
