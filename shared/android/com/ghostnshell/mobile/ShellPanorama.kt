package com.ghostnshell.mobile

import android.content.res.AssetManager
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.drawable.Animatable
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.os.Build
import android.widget.ImageView
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.*
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.Locale

private val paper = Color(0xff0c101a)
private val quiet = Color(0xffe1f5ff)
private val glass = Color.White.copy(.105f)
private data class PanoramaLayout(val preview: List<String>, val tray: List<List<String>>)

private object PrintCatalog {
    private var layout: PanoramaLayout? = null

    @Synchronized
    fun layout(assets: AssetManager): PanoramaLayout = layout ?: runCatching {
        val source = assets.open("shelldex/panorama.json").bufferedReader().use { JSONObject(it.readText()) }
        require(source.getInt("version") == 1)
        val preview = source.getJSONArray("preview")
        val tray = source.getJSONArray("tray")
        PanoramaLayout(List(preview.length()) { preview.getString(it) }, List(tray.length()) { i ->
            val column = tray.getJSONArray(i)
            List(column.length()) { column.getString(it) }
        })
    }.getOrElse {
        PanoramaLayout(listOf("idle"), listOf(listOf("actions")))
    }.also { layout = it }

    private var entries: Map<String, JSONObject>? = null

    private var stats: JSONObject? = null

    @Synchronized
    fun stats(assets: AssetManager, slug: String, entry: JSONObject?): JSONObject? {
        val index = stats ?: runCatching {
            assets.open("shelldex/stats.json").bufferedReader().use { JSONObject(it.readText()).getJSONObject("editions") }
        }.getOrElse { JSONObject() }.also { stats = it }
        return index.optJSONObject(slug)?.takeIf { it.optString("sha256") == entry?.optString("sha256") }
    }

    @Synchronized
    fun read(assets: AssetManager, slug: String): JSONObject? {
        val index = entries ?: runCatching {
            val json = assets.open("shelldex/registry.json").bufferedReader().use { JSONObject(it.readText()) }
            buildMap {
                for (section in listOf("shells", "included")) {
                    val rows = json.optJSONArray(section) ?: continue
                    for (i in 0 until rows.length()) {
                        val entry = rows.getJSONObject(i)
                        put(entry.getString("slug"), entry)
                    }
                }
            }
        }.getOrDefault(emptyMap()).also { entries = it }
        return index[slug]
    }
}

private data class PrintFacts(
    val actions: List<String> = emptyList(), val review: String = "",
    val highlights: List<Pair<String, String>> = emptyList(),
    val pages: List<List<Pair<String, String>>> = List(3) { emptyList() }
)

private fun printFacts(assets: AssetManager, slug: String, edition: JSONObject?): PrintFacts {
    val entry = PrintCatalog.read(assets, slug)
    val files = assets.list("characters/$slug").orEmpty()
    val clips = files.filter { it.matches(Regex("[a-z0-9_-]+\\.gif")) }.map { it.removeSuffix(".gif") }
    val layout = PrintCatalog.layout(assets)
    val actions = (layout.preview.filter { it == "idle" || it in clips } + clips.sorted()).distinct()
    val bundled = files.isNotEmpty()
    val stats = PrintCatalog.stats(assets, slug, entry)
    val generation = entry?.optJSONObject("generation") ?: stats?.optJSONObject("generation")
    val author = entry?.optString("author")?.takeUnless {
        it.isBlank() || it in listOf("Local Migration", "Local Studio", "Community Creator")
    }
    val generator = generation?.optString("generated_by")?.takeIf { it.isNotBlank() }
        ?: author?.takeIf { it == "OpenAI Codex" }
    val creator = author ?: if (bundled && generator == null) "GhostShell" else null
    val model = generation?.optString("image_model")
    val terms = entry?.optString("license").orEmpty().ifBlank { if (bundled) "CC-BY-4.0" else "Unspecified" }
    val bytes = entry?.optLong("sizeBytes") ?: 0L
    val size = if (bundled) "Included" else if (bytes > 0) String.format(Locale.ROOT, "%.1f MB", bytes / 1e6).replace(".0 MB", " MB") else "—"
    val review = entry?.optString("status").orEmpty().ifBlank { "Unspecified" }
    val forms = stats?.optInt("forms")?.takeIf { it > 1 }
    val downloads = stats?.takeIf { it.optString("downloadUrl") == entry?.optString("downloadUrl") }
        ?.optLong("downloads", -1L)?.takeIf { it >= 0L }
    val nature = edition?.optString("nature")?.takeIf { it.isNotBlank() }
    val signature = entry?.optString("specialActionName")?.takeIf { it.isNotBlank() }
    val named = entry?.optJSONArray("actions")?.length()?.takeIf { it > 0 }
        ?: stats?.optInt("actions")?.takeIf { it > 0 } ?: clips.size.takeIf { it > 0 }
    val clipCount = entry?.optInt("clipFiles")?.takeIf { it > 0 }
    val highlights = layout.tray.mapNotNull { column ->
        column.firstNotNullOfOrNull { key ->
            when (key) {
                "downloads" -> downloads?.let { (if (it == 1L) "Download" else "Downloads") to String.format(Locale.US, "%,d", it) }
                "actions" -> named?.let { (if (it == 1) "Action" else "Actions") to it.toString() }
                "clips" -> clipCount?.let { (if (it == 1) "Clip" else "Clips") to it.toString() }
                "forms" -> forms?.let { "Forms" to it.toString() }
                "nature" -> nature?.let { "Nature" to it }
                "signature" -> signature?.let { "Signature" to it }
                "review" -> review.takeUnless { it == "Unspecified" }?.let { "Review" to it }
                else -> null
            }
        }
    }
    fun rows(vararg pairs: Pair<String,String?>) = pairs.mapNotNull { (key, value) ->
        value?.takeIf { it.isNotBlank() }?.let { key to it }
    }
    val pages = listOf(
        rows("Creator" to creator?.takeUnless { it == generator },
            "Generated by" to generator?.takeUnless { it == model }, "Image model" to model,
            "Image tool" to generation?.optString("image_tool")?.takeUnless { it == model || it == generator },
            "Pipeline" to generation?.optString("animation_pipeline"), "Generated" to generation?.optString("generated_on")),
        rows((if (bundled) "Source" else "ZIP size") to size.takeUnless { it == "—" }, "Terms" to terms,
            "Frame rate" to entry?.optInt("fps")?.takeIf { it > 0 }?.let { "$it fps" }, "Review" to review,
            "Pack ID" to slug, "ZIP SHA-256" to entry?.optString("sha256")),
        rows("Title" to edition?.optString("title"), "Signature" to signature, "Category" to entry?.optString("category"))
    )
    return PrintFacts(actions, review, highlights, pages)
}

// Same 28 × 24 motion glyph as the desktop print.
@Composable
private fun MotionMark(label: String, modifier: Modifier) {
    val mark = remember {
        PathParser().parsePathString(
            "M15.6 2.5H24a3.1 3.1 0 0 1 3.06 3.63l-2.22 12.8a3.1 3.1 0 0 1-3.06 2.57h-8.4a3.1 3.1 0 0 1-3.06-3.63l2.22-12.8a3.1 3.1 0 0 1 3.06-2.57Z" +
                "M17 7.5v9l6.5-4.5Z"
        ).toPath().apply { fillType = PathFillType.EvenOdd }
    }
    Canvas(modifier.semantics { contentDescription = label }) {
        scale(size.width / 28, size.height / 24, Offset.Zero) {
            drawLine(quiet.copy(.45f), Offset(3.5f, 7.5f), Offset(2f, 16.5f), 2.2f, StrokeCap.Round)
            drawLine(quiet.copy(.75f), Offset(9f, 5f), Offset(6.7f, 19f), 2.2f, StrokeCap.Round)
            drawPath(mark, quiet)
        }
    }
}

// Only decode the requested clip. Leaving this face releases the drawable.
@Composable
internal fun PrintActor(slug: String, action: String, sprite: ImageBitmap?, title: String, modifier: Modifier) {
    val context = LocalContext.current
    val animate = shellMotionEnabled()
    val path = if (slug in evolvingIds) rememberGrowth().path(slug, action) else "characters/$slug/$action.gif"
    val drawable by produceState<Drawable?>(null, path, animate) {
        value = null
        if (action == "idle" && !animate) return@produceState
        value = withContext(Dispatchers.IO) {
            if (path == null) return@withContext null
            runCatching {
                if (Build.VERSION.SDK_INT >= 28 && animate) {
                    ImageDecoder.decodeDrawable(ImageDecoder.createSource(context.assets, path))
                } else context.assets.open(path).use { BitmapDrawable(context.resources, BitmapFactory.decodeStream(it)) }
            }.getOrNull()
        }
    }
    Box(modifier.semantics { contentDescription = title }) {
        val clip = drawable
        if (clip != null) {
            AndroidView(factory = { ImageView(it).apply { scaleType = ImageView.ScaleType.FIT_CENTER } },
                update = { it.setImageDrawable(clip) }, modifier = Modifier.fillMaxSize())
            DisposableEffect(clip) {
                (clip as? Animatable)?.start()
                onDispose { (clip as? Animatable)?.stop() }
            }
        } else if (sprite != null) Image(sprite, null, Modifier.fillMaxSize(), contentScale = ContentScale.Fit)
        else ShellMark(Modifier.fillMaxSize().padding(6.dp))
    }
}

@Composable
private fun EvolutionStory(edition: JSONObject, u: Dp, glow: Color) {
    val density = LocalDensity.current
    fun type(amount: Float) = with(density) { (u * amount).toSp() }
    SelectionContainer {
        Column(Modifier.fillMaxWidth().heightIn(min = u * 34.6f), horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceEvenly) {
            Text(edition.optString("title"), fontFamily = FontFamily.Serif, fontSize = type(5.2f), color = Color.White)
            Text(edition.optString("story"), Modifier.semantics { contentDescription = "Story" },
                color = quiet, fontSize = type(3.35f), lineHeight = type(4.7f), textAlign = TextAlign.Center)
            Row(Modifier.fillMaxWidth().padding(top = u * 1.6f)) {
                listOf(Triple("Affinity", "affinity", Icons.Rounded.Public),
                    Triple("Nature", "nature", Icons.Rounded.AutoAwesome),
                    Triple("Peak hour", "peak", Icons.Rounded.Schedule)).forEach { (label, key, glyph) ->
                    Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                        Icon(glyph, label, Modifier.size(u * 4.4f), tint = glow)
                        Text(edition.optString(key), Modifier.padding(top = u * 1.2f),
                            color = Color.White, fontSize = type(3.35f), fontWeight = FontWeight.Medium)
                    }
                }
            }
        }
    }
}

@Composable
internal fun ShellPanorama(id: String, title: String, number: Int, edition: JSONObject?, scene: ImageBitmap?, sprite: ImageBitmap?, glow: Color) {
    val assets = LocalContext.current.assets
    val slug = ShellPrints.slug(id)
    val growth = rememberGrowth()
    val progress = growth.visible(id)
    val evolving = progress != null
    var reveal by remember(slug) { mutableStateOf<String?>(null) }
    reveal?.let { GrowthReveal(slug,it) { reveal = null } }
    val facts by produceState(PrintFacts(), slug) {
        value = withContext(Dispatchers.IO) { printFacts(assets, slug, edition) }
    }
    var expanded by remember(id) { mutableStateOf(false) }
    var tab by remember(id, facts.pages[0].isEmpty()) { mutableIntStateOf(if (evolving || facts.pages[0].isEmpty()) 2 else 0) }
    var index by remember(id) { mutableIntStateOf(0) }
    val actions = if (slug in evolvingIds && Build.VERSION.SDK_INT >= 28) growth.actions else facts.actions
    val current = actions.getOrNull(index) ?: "idle"
    BoxWithConstraints(Modifier.fillMaxSize().background(paper)) {
        val u = maxWidth / 100
        val density = LocalDensity.current
        fun type(amount: Float) = with(density) { (u * amount).toSp() }
        val floor = (edition?.optDouble("floor", 54.0) ?: 54.0).toFloat() * 1.5f
        val feet = minOf(floor, when { expanded -> 60f; evolving -> if (progress?.ready == true) 61f else 66f; else -> 77f })
        val actor = when { expanded -> 37f; evolving -> 52f; else -> 43f }
        val stage = when { expanded -> 94; evolving -> if (progress?.ready == true) 81 else 87; else -> 110 }
        if (scene != null) Image(scene, null, Modifier.fillMaxSize().offset(y = u * (feet - floor)), contentScale = ContentScale.Crop)
        Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().height(u * (150 - stage)).background(paper))
        Box(Modifier.fillMaxWidth().height(u * stage)) {
            Box(Modifier.fillMaxSize().background(Brush.verticalGradient(
                0f to Color.Black.copy(.18f), .56f to Color.Transparent, 1f to paper)))
            PrintActor(slug, current, sprite, title, Modifier.align(Alignment.TopCenter)
                .offset(y = u * (feet - actor * .92f)).size(u * actor)
                .then(if (evolving) Modifier.clickable(onClickLabel = "Pet $title") { growth.earn(slug,"tap") } else Modifier))
            Text("#" + number.toString().padStart(3, '0'), color = Color.White, fontFamily = FontFamily.Monospace,
                fontSize = type(3.2f), modifier = Modifier.padding(u * 6))
            if (progress != null && !expanded) {
                Row(Modifier.align(Alignment.TopEnd).padding(top = u*2, end = u*2)) {
                    if (progress.index > 0) IconButton(onClick = { reveal = "evolve" },modifier = Modifier.size(u*12)) {
                        Icon(Icons.Rounded.PlayArrow,"Replay evolution",Modifier.size(u*8).background(Color.Black.copy(.45f),CircleShape).padding(u),tint = Color.White)
                    }
                    IconButton(onClick = { growth.hatch(slug); reveal = "hatch" },modifier = Modifier.size(u*12)) {
                        HatchIcon(slug, if (progress.hatched) "Replay hatch" else "Hatch $title",
                            Modifier.size(u*9).background(Color.Black.copy(.5f),CircleShape).padding(u*.75f))
                    }
                }
            } else Icon(if (facts.review == "Approved") Icons.Rounded.CheckCircle else Icons.Rounded.Info, facts.review,
                Modifier.align(Alignment.TopEnd).padding(u * 5).size(u * 7).background(Color.Black.copy(.45f), CircleShape)
                    .padding(u * 1), tint = if (facts.review == "Approved") Color(0xffa4ffdf) else Color.White)
        }
        if (actions.size > 1 && !expanded) {
            Row(Modifier.align(Alignment.TopCenter).offset(y = u * (if (evolving) 3f else 84f)).clip(CircleShape).background(Color(0xc609131a)),
                verticalAlignment = Alignment.CenterVertically) {
                @Composable fun arrow(delta: Int) {
                    Box(Modifier.size(u * 11).clickable(role = Role.Button) {
                        index = (index + delta + actions.size) % actions.size
                        if (evolving) growth.earn(slug,"play")
                    }, contentAlignment = Alignment.Center) {
                        Icon(if (delta < 0) Icons.Rounded.ChevronLeft else Icons.Rounded.ChevronRight,
                            if (delta < 0) "Previous action" else "Next action", Modifier.size(u * 5), tint = Color.White)
                    }
                }
                arrow(-1)
                Text(current.replace('_', ' ').replaceFirstChar { it.uppercase() }, Modifier.widthIn(u * 11, u * 48),
                    color = Color.White, textAlign = TextAlign.Center, fontSize = type(3.3f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                arrow(1)
            }
        }
        if (evolving) GrowthNotice(Modifier.align(Alignment.TopCenter).offset(y = u*16),slug)
        Column(Modifier.align(Alignment.BottomCenter).padding(horizontal = u * (if (evolving) 3.5f else 6f))
            .padding(bottom = u * (if (evolving) 2.3f else 4f)),
            horizontalAlignment = Alignment.CenterHorizontally) {
            if (expanded) {
                Row(Modifier.fillMaxWidth().height(u * 11).padding(start = u * 2),
                    verticalAlignment = Alignment.CenterVertically) {
                    val font = when { title.length > 11 -> 5f; title.length > 7 -> 6f; else -> 8.7f }
                    Text(title, Modifier.weight(1f), color = Color.White, fontFamily = FontFamily.Serif,
                        fontSize = type(font), maxLines = 2, lineHeight = type(font * 1.08f), overflow = TextOverflow.Ellipsis)
                    Row(Modifier.fillMaxHeight().background(Color(0x69080614), CircleShape)
                        .border(1.dp, Color.White.copy(.07f), CircleShape).padding(u * .9f),
                        horizontalArrangement = Arrangement.spacedBy(u * .5f)) {
                        listOf("Credits", "Pack", "Edition").forEachIndexed { i, name ->
                            val active = tab == i
                            val tint = if (active) paper else quiet
                            Row(Modifier.width(u * if (active) 23f else 9.5f).fillMaxHeight().clip(CircleShape)
                                .background(if (active) quiet else Color.Transparent)
                                .selectable(active, role = Role.Tab) { tab = i },
                                horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                                val glyph = when (i) {
                                    0 -> Icons.Rounded.Edit
                                    1 -> Icons.Rounded.Inventory2
                                    else -> Icons.Rounded.Style
                                }
                                Icon(glyph, name, Modifier.size(u * 4.2f), tint = tint)
                                if (active) Text(name, Modifier.padding(start = u * 1.4f), color = tint,
                                    fontSize = type(3.05f), fontWeight = FontWeight.SemiBold, maxLines = 1)
                            }
                        }
                    }
                }
                Spacer(Modifier.height(u * 4))
                key(tab) {
                    val rows = facts.pages[tab]
                    val rowUnits = rows.size.coerceAtLeast(1) + if (rows.lastOrNull()?.first == "ZIP SHA-256") .5f else 0f
                    val shape = RoundedCornerShape(u * 4.5f)
                    Column(Modifier.fillMaxWidth().height(u * 39).clip(shape)
                        .background(Brush.linearGradient(listOf(Color(0x0effffff), Color(0x07ffffff))))
                        .pointerInput(Unit) { detectTapGestures(onTap = {}) }
                        .verticalScroll(rememberScrollState()).padding(horizontal = u * 4, vertical = u * 2.2f)) {
                        if (tab == 2 && evolving && edition != null) {
                            EvolutionStory(edition, u, glow)
                        } else if (rows.isEmpty()) {
                            Text("No credits recorded", color = quiet, fontSize = type(3.35f))
                        } else rows.forEach { (name, value) ->
                            val code = name == "Pack ID" || name == "ZIP SHA-256"
                            val glyph = when (name) {
                                "Creator" -> Icons.Rounded.Person
                                "Generated by", "Image model" -> Icons.Rounded.Memory
                                "Image tool" -> Icons.Rounded.Photo
                                "Pipeline" -> Icons.Rounded.Layers
                                "Generated" -> Icons.Rounded.CalendarToday
                                "Terms" -> Icons.Rounded.VerifiedUser
                                "Frame rate" -> Icons.Rounded.Speed
                                "Review" -> Icons.Rounded.SignalCellularAlt
                                "Pack ID" -> Icons.Rounded.Terminal
                                "ZIP SHA-256" -> Icons.Rounded.Tag
                                "Signature" -> Icons.Rounded.AutoAwesome
                                "Title" -> Icons.Rounded.Style
                                "Category" -> Icons.Rounded.Sell
                                else -> Icons.Rounded.Inventory2
                            }
                            Row(Modifier.fillMaxWidth().heightIn(min = u * (34.6f / rowUnits)),
                                verticalAlignment = Alignment.CenterVertically) {
                                Icon(glyph, name, Modifier.size(u * 4.2f), tint = quiet)
                                Spacer(Modifier.width(u * 2.8f))
                                SelectionContainer {
                                    Text(value, color = if (code) Color(0xffd5dbe5) else Color.White,
                                        fontFamily = if (code) FontFamily.Monospace else FontFamily.Default,
                                        fontWeight = FontWeight.Medium, fontSize = type(if (code) 2.95f else 3.35f),
                                        lineHeight = type(4.2f))
                                }
                            }
                        }
                    }
                }
                Spacer(Modifier.height(u * 2.5f))
            } else if (progress != null) {
                GrowthPanel(slug,title,progress,u,glow,sprite) { reveal = it }
            } else {
                Text(title, color = Color.White, fontSize = type(if (title.length > 14) 6.7f else 9.5f),
                    fontFamily = FontFamily.Serif, textAlign = TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis,
                    lineHeight = type(if (title.length > 14) 7.2f else 10f))
                Spacer(Modifier.height(u * 8))
            }
            val source = remember { MutableInteractionSource() }
            val focused by source.collectIsFocusedAsState()
            Row(Modifier.fillMaxWidth().height(u * 13).background(Color.White.copy(.055f), RoundedCornerShape(u * 4.5f))
                .clickable(interactionSource = source, indication = null, role = Role.Button,
                    onClickLabel = if (expanded) "Hide specifications" else "Credits and specifications") { expanded = !expanded }
                .padding(end = u * 2), verticalAlignment = Alignment.CenterVertically) {
                facts.highlights.forEachIndexed { i, (label, value) ->
                    val icon = when (label) {
                        "Download", "Downloads" -> Icons.Rounded.Download
                        "Forms" -> Icons.Rounded.Layers
                        "Nature", "Signature" -> Icons.Rounded.AutoAwesome
                        "Review" -> Icons.Rounded.Verified
                        else -> null
                    }
                    if (i != 0) Box(Modifier.size(1.dp, u * 5).background(glass))
                    val pointer = remember { MutableInteractionSource() }
                    val hovered by pointer.collectIsHoveredAsState()
                    Box(Modifier.weight(if (value.length > 7) 1.5f else 1f).fillMaxHeight().hoverable(pointer),
                        contentAlignment = Alignment.Center) {
                        Row(Modifier.padding(horizontal = u), verticalAlignment = Alignment.CenterVertically) {
                            if (icon == null) MotionMark(label, Modifier.size(u * 5.6f, u * 4.8f))
                            else Icon(icon, label, Modifier.size(u * 4.7f), tint = quiet)
                            Text(value, Modifier.padding(start = u * 1.8f), color = Color.White,
                                fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center, maxLines = 2,
                                fontSize = type(if (value.length > 12) 2.85f else 3.65f), lineHeight = type(4f))
                        }
                        if (hovered || focused) Text(label, Modifier.align(Alignment.TopCenter).offset(y = u * -8.5f)
                            .background(Color(0xff24333f), RoundedCornerShape(u * 2.3f))
                            .padding(horizontal = u * 2.4f, vertical = u * 1.55f),
                            color = Color.White, fontSize = type(2.95f), fontWeight = FontWeight.Medium, maxLines = 1)
                    }
                }
                Icon(if (expanded) Icons.Rounded.KeyboardArrowDown else Icons.Rounded.KeyboardArrowUp, null,
                    Modifier.size(u * 7).background(glass, CircleShape).padding(u), tint = quiet)
            }
        }
    }
}

/** Reuse the same deck for a single result opened outside the collection grid. */
@Composable
internal fun SingleShellViewer(
    id: String, title: String, description: String, sprite: ImageBitmap?, chrome: FloatingChrome,
    onClose: () -> Unit, actionLabel: String, onAction: () -> Unit
) {
    val shelf = remember(id) { StyleShelf(listOf(StyleSlot(listOf(id), id))) {} }
    ExpandedDeck(shelf, id, title, chrome, {}, onClose, print = { _, modifier, face, pose, _ ->
        ShellPrint(id, title, sprite, modifier, face, description, pose, listOf(id))
    }) {
        DeckAction(actionLabel, Icons.AutoMirrored.Rounded.ArrowForward, chrome, Modifier.fillMaxWidth(), primary = true) {
            onClose()
            onAction()
        }
    }
}

// Only a tapped community result requests a portrait. Never download a pack here.
@Composable
internal fun rememberCatalogPortrait(slug: String): ImageBitmap? = key(slug) {
    val assets = LocalContext.current.assets
    val result by produceState<ImageBitmap?>(null, slug) {
        if (!slug.matches(Regex("[a-z0-9_]+"))) return@produceState
        value = withContext(Dispatchers.IO) {
            if (ShellPrints.edition(assets, slug)?.has("evolutionLevels") == true) {
                val baby = runCatching {
                    assets.open("shelldex/portraits/$slug.png").use { BitmapFactory.decodeStream(it)?.asImageBitmap() }
                }.getOrNull()
                if (baby != null) return@withContext baby
            }
            val entry = PrintCatalog.read(assets, slug) ?: return@withContext null
            val ref = entry.optString("previewRef")
            val file = if (ref.matches(Regex("[0-9a-f]{40}"))) "Shelldex/$ref/previews/$slug.png"
                else "GhostShell-OSS/6e49f770d22c21f901739352cdc21de124e72af1/assets/store_previews/$slug/preview.png"
            runCatching {
                val url = java.net.URL("https://raw.githubusercontent.com/Set0ri/$file")
                val connection = url.openConnection() as java.net.HttpURLConnection
                try {
                    connection.connectTimeout = 4000
                    connection.readTimeout = 5000
                    connection.instanceFollowRedirects = false
                    if (connection.responseCode != 200) return@runCatching null
                    connection.inputStream.use { BitmapFactory.decodeStream(it)?.asImageBitmap() }
                } finally { connection.disconnect() }
            }.getOrNull()
        }
    }
    result
}
