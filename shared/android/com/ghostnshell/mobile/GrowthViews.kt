package com.ghostnshell.mobile

import android.annotation.SuppressLint
import android.graphics.BitmapFactory
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.*
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.*
import androidx.compose.ui.unit.*
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

@Composable
internal fun growthPortrait(id: String, index: Int? = null): ImageBitmap? {
    if (ShellPrints.slug(id) !in evolvingIds) return null
    val path = rememberGrowth().path(id, index = index) ?: return null
    return growthImage(path)
}

@Composable
private fun growthImage(path: String): ImageBitmap? {
    val assets = LocalContext.current.assets
    return key(path) {
        val result by produceState<ImageBitmap?>(null, path) {
            value = withContext(Dispatchers.IO) {
                assets.open(path).use { BitmapFactory.decodeStream(it)?.asImageBitmap() }
            }
        }
        result
    }
}

@Composable
internal fun HatchIcon(slug: String, label: String?, modifier: Modifier) {
    val egg = rememberGrowth().egg(slug)
    val image = growthImage("$GROWTH_ROOT/assets/shelldex/hatch/$egg.png")
    if (image != null) Image(image, label, modifier)
    else Icon(Icons.Rounded.Egg, label, modifier, tint = Color.White)
}

@Composable
internal fun FirstHatch(slug: String, title: String, modifier: Modifier) {
    val growth = rememberGrowth()
    var reveal by remember(slug) { mutableStateOf(false) }
    if (reveal) GrowthReveal(slug, "hatch") { reveal = false }
    if (growth.visible(slug)?.hatched != false) return
    Row(modifier.clip(CircleShape).background(Color(0xcc0b1221))
        .clickable(role = Role.Button) { growth.hatch(slug); reveal = true }
        .padding(start = 10.dp, end = 17.dp).heightIn(min = 48.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        HatchIcon(slug, null, Modifier.size(33.dp))
        Text("Hatch $title", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
internal fun GrowthNotice(modifier: Modifier = Modifier, slug: String? = null) {
    val event = rememberGrowth().event ?: return
    if (event.overlay || (slug != null && slug != event.slug)) return
    key(event) { AwardPill(event, modifier) }
}

@Composable
private fun AwardPill(event: GrowthEvent, modifier: Modifier) {
    var show by remember { mutableStateOf(System.currentTimeMillis() - event.stamp in 0..2700) }
    if (!show) return
    val phase = remember { Animatable(0f) }
    val motion = shellMotionEnabled()
    val haptics = androidx.compose.ui.platform.LocalHapticFeedback.current
    LaunchedEffect(event) {
        if (motion && event.levelUp) haptics.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.LongPress)
        if (motion) phase.animateTo(1f, tween(if (event.levelUp) 2700 else 1800, easing = LinearEasing))
        else delay(2300)
        show = false
    }
    val renderer = remember(event) { GrowthBurst(event) }
    Canvas(modifier.size(300.dp,48.dp).semantics {
        liveRegion = LiveRegionMode.Polite
        contentDescription = event.label
    }) {
        renderer.draw(drawContext.canvas.nativeCanvas, center.x, center.y, size.width, density,
            if (motion) phase.value * renderer.duration else null)
    }
}

@Composable
internal fun GrowthPanel(slug: String, title: String, p: Progress, u: Dp, glow: Color,
                         portrait: ImageBitmap?, reveal: (String) -> Unit) {
    val store = rememberGrowth()
    val density = LocalDensity.current
    fun size(n: Float) = with(density) { (u * n).toSp() }
    val motion = shellMotionEnabled()
    val fill = remember(slug) { Animatable(p.fraction) }
    LaunchedEffect(p.total, p.index, motion) {
        val grant = store.event?.takeIf { it.slug == slug && it.progress == p && System.currentTimeMillis()-it.stamp in 0..1300 }
        if (!motion || grant == null) { fill.snapTo(p.fraction); return@LaunchedEffect }
        fill.snapTo(grant.before)
        if (grant.levelUp && !p.ready && p.needed > 0) {
            fill.animateTo(1f, tween(380))
            delay(180)
            fill.snapTo(0f)
        }
        fill.animateTo(p.fraction, tween(540))
    }
    val light = if (p.ready) Color(0xffffd286) else glow
    Column(Modifier.fillMaxWidth().height(u * (if (p.ready) 69 else 64)).padding(horizontal = u*2.5f), horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.SpaceEvenly) {
        Text(p.age.rarity.uppercase(), color = glow, fontSize = size(3f), letterSpacing = size(.65f), fontWeight = FontWeight.Bold)
        Text(title, color = Color.White, fontFamily = FontFamily.Serif, fontSize = size(9.2f), lineHeight = size(10f))
        Text("Lv ${p.level} · ${p.age.name}", color = Color.White, fontSize = size(3.7f))
        Box(Modifier.fillMaxWidth(.69f).height(u * 1.15f).clip(CircleShape).background(Color.White.copy(.17f))) {
            Box(Modifier.fillMaxWidth(fill.value).fillMaxHeight().background(Brush.horizontalGradient(listOf(light,Color.White)), CircleShape))
        }
        Text(p.amount, color = if (p.ready) light else Color.White.copy(.88f), fontSize = size(3.3f))
        Box(Modifier.fillMaxWidth().padding(top = u, bottom = if (p.ready) u else u * 4)) {
            Box(Modifier.align(Alignment.Center).fillMaxWidth(.8f).height(1.dp).background(glow.copy(.28f)))
            Row(Modifier.fillMaxWidth(),verticalAlignment = Alignment.CenterVertically) {
                store.ages.forEachIndexed { i, age ->
                    val reached = i <= p.index
                    val active = i == p.index
                    val next = i == p.index + 1 && !p.ready
                    Box(Modifier.weight(1f),contentAlignment = Alignment.Center) {
                        Box(Modifier.size(u * if (active) 15 else 13).background(Color(0xff131923),CircleShape)
                            .background(glow.copy(if (active) .38f else if (next) .19f else .07f),CircleShape)
                            .semantics { contentDescription = when {
                                reached -> "${age.name}, level ${age.level}"
                                next -> "Next evolution at level ${age.level}"
                                else -> "Locked form"
                            }
                                selected = active }, contentAlignment = Alignment.Center) {
                            val image = when {
                                active -> portrait
                                reached -> growthPortrait(slug,i)
                                else -> null
                            }
                            if (image != null) Image(image,null,Modifier.fillMaxSize().padding(u))
                            else Icon(Icons.Rounded.AutoAwesome,null,Modifier.size(u*4.2f),
                                tint = glow.copy(if (next) .98f else .5f))
                        }
                        if (next) Text("Lv ${age.level}", Modifier.align(Alignment.BottomCenter).offset(y = u*4)
                            .background(Color(0xff101521),CircleShape).padding(horizontal = u*1.3f),
                            color = glow, fontWeight = FontWeight.SemiBold, fontSize = size(3f), lineHeight = size(4f))
                    }
                }
            }
        }
        if (p.ready) {
            Text("✦  Evolve $title", Modifier.clip(CircleShape).background(light)
                .clickable(role = Role.Button) { if (store.evolve(slug) != null) reveal("evolve") }
                .padding(horizontal = u*5,vertical = u*2.3f), fontWeight = FontWeight.Bold,
                color = Color(0xff352316), fontSize = size(3.6f))
        }
    }
}

internal val LocalHatchDeploy = compositionLocalOf<(() -> Unit)?> { null }

@SuppressLint("SetJavaScriptEnabled")
@Composable
internal fun GrowthReveal(slug: String, mode: String, dismiss: () -> Unit) {
    val store = rememberGrowth()
    val p = store.visible(slug) ?: return
    val index = if (mode == "hatch") 0 else p.index
    val motion = shellMotionEnabled()
    Dialog(onDismissRequest = dismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().background(Color(0xff070d18))) {
            if (motion) {
                AndroidView(factory = { context ->
                    WebView(context).apply {
                        setBackgroundColor(android.graphics.Color.rgb(7,13,24))
                        settings.apply {
                            javaScriptEnabled = true
                            blockNetworkLoads = true
                            allowContentAccess = false
                            allowFileAccess = false
                            mediaPlaybackRequiresUserGesture = false
                        }
                        webViewClient = WebViewClient()
                        loadUrl("file:///android_asset/$GROWTH_ROOT/scene.html#$slug/$index/$mode")
                    }
                },modifier = Modifier.fillMaxSize(), onRelease = { it.stopLoading(); it.destroy() })
            } else {
                Column(Modifier.align(Alignment.Center),horizontalAlignment = Alignment.CenterHorizontally) {
                    growthPortrait(slug,index)?.let { Image(it,null,Modifier.fillMaxWidth(.6f).aspectRatio(1f)) }
                    Text(if (mode == "hatch") "Welcome, " + store.name(slug) else "${p.age.name} · Level ${p.level}",
                        color = Color.White, fontSize = 24.sp, fontFamily = FontFamily.Serif)
                }
            }
            val launch = LocalHatchDeploy.current
            val feedback = androidx.compose.ui.platform.LocalHapticFeedback.current
            var done by remember { mutableStateOf(!motion) }
            LaunchedEffect(slug,mode) {
                if (motion) {
                    delay(store.beatMs(slug))
                    feedback.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.LongPress)
                    if (mode == "hatch") delay(3150)
                    done = true
                }
            }
            if (mode == "hatch" && launch != null) {
                androidx.compose.animation.AnimatedVisibility(done, Modifier.align(Alignment.BottomCenter)
                    .navigationBarsPadding().padding(bottom = 24.dp).semantics { testTag = "hatchActions" },
                    enter = if (motion) androidx.compose.animation.fadeIn(tween(360)) +
                        androidx.compose.animation.slideInVertically(tween(390)) { it/3 }
                    else androidx.compose.animation.EnterTransition.None) {
                    DeployAction(FloatingChrome.Night, false, accent = Color(0xfff5f7ff)) {
                        dismiss()
                        launch()
                    }
                }
            }
            Text(if (done) "Done" else "Skip", Modifier.align(Alignment.TopEnd).padding(18.dp)
                .clip(CircleShape).background(Color(0x99060915)).clickable(role=Role.Button,onClick=dismiss)
                .padding(horizontal = 18.dp, vertical = 13.dp), color = Color.White, fontWeight = FontWeight.SemiBold)
        }
    }
}
