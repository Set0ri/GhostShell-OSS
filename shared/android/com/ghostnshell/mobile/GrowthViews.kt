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
import androidx.compose.ui.geometry.Offset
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
import kotlinx.coroutines.launch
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
private fun EvolutionMeter(p: Progress, title: String, u: Dp, fill: Animatable<Float, AnimationVector1D>,
                           motion: Boolean, evolve: () -> Unit) {
    val form = p.next?.form ?: return
    val glow = Color(0xff758aff)
    val (middle, tip) = when (form) {
        "adolescent" -> Color(0xff32c8c9) to Color(0xff81fac3)
        "adult" -> Color(0xff2ccbd5) to Color(0xffb0ffdf)
        "ancient" -> Color(0xffe174bd) to Color(0xffffa6ae)
        "legendary" -> Color(0xffc497ff) to Color(0xffffe4ff)
        else -> Color(0xff73c2ff) to Color(0xff8df8ff)
    }
    val clock = if (motion) rememberInfiniteTransition(label = "Evolution").animateFloat(
        0f, 1f, infiniteRepeatable(tween(3200, easing = LinearEasing)), label = "Stage and light") else null
    val density = LocalDensity.current
    val diameter = (u * 10.4f).coerceIn(30.dp, 40.dp)
    Row(Modifier.fillMaxWidth(.83f), verticalAlignment = Alignment.CenterVertically) {
        Text("Lv ${p.level}", color = Color(0xffdfebff), fontSize = with(density) { (u * 3.9f).toSp() },
            fontWeight = FontWeight.SemiBold)
        Box(Modifier.weight(1f).padding(start = u * 3), contentAlignment = Alignment.CenterEnd) {
            Canvas(Modifier.fillMaxWidth().padding(end = 45.dp).height(u * 1.25f)) {
                val phase = clock?.value ?: 0f
                val intensity = .6f + .4f * evolutionPulse(phase, .26f, .37f, .54f)
                val h = size.height
                val start = Offset(h / 2, center.y)
                val end = Offset(size.width * fill.value, center.y)
                drawLine(glow.copy(.2f), start, Offset(size.width, center.y), h, StrokeCap.Round)
                if (end.x > start.x) {
                    for (i in 1..5) {
                        drawLine(glow.copy(.045f * intensity), start, end, h * (1 + i), StrokeCap.Round)
                    }
                    drawLine(Brush.horizontalGradient(0f to Color(0xffae87ff), .42f to Color(0xff8094ff),
                        .76f to middle, 1f to tip),
                        start, end, h, StrokeCap.Round)
                }
                if (phase >= .08f && phase <= .32f && end.x > start.x) {
                    val x = size.width * (phase - .08f) / .24f * 1.5f
                    val light = Brush.horizontalGradient(0f to Color.Transparent, .72f to Color(0xffcefcff),
                        .84f to Color.White, 1f to Color.Transparent, startX = x - size.width * .5f, endX = x)
                    drawLine(light, start, end, h, StrokeCap.Round)
                }
                val radius = diameter.toPx() * 1.1f
                val hub = Offset(size.width + 21.dp.toPx(), center.y)
                drawCircle(Brush.radialGradient(listOf(glow.copy(.6f * intensity), glow.copy(0f)), hub, radius), radius, hub)
            }
            Box(Modifier.size(48.dp), contentAlignment = Alignment.Center) {
                EvolutionEmblem(form, diameter, clock)
                Box(Modifier.matchParentSize().clip(CircleShape).clickable(role = Role.Button, onClick = evolve)
                    .semantics { contentDescription = "Evolve $title" })
            }
        }
    }
}

@Composable
internal fun GrowthPanel(slug: String, title: String, p: Progress, u: Dp, glow: Color,
                         portrait: ImageBitmap?, reveal: (Int) -> Unit) {
    val store = rememberGrowth()
    val density = LocalDensity.current
    fun size(n: Float) = with(density) { (u * n).toSp() }
    val motion = shellMotionEnabled()
    val fill = remember(slug) { Animatable(p.fraction) }
    val flash = remember(slug) { Animatable(0f) }
    LaunchedEffect(p.total, p.index, motion) {
        flash.snapTo(0f)
        val grant = store.event?.takeIf { it.slug == slug && it.progress == p && System.currentTimeMillis()-it.stamp in 0..1300 }
        if (!motion || grant == null) { fill.snapTo(p.fraction); return@LaunchedEffect }
        launch {
            flash.animateTo(1f, tween(240))
            flash.animateTo(0f, tween(850))
        }
        fill.snapTo(grant.before)
        if (grant.levelUp && !p.ready && p.needed > 0) {
            fill.animateTo(1f, tween(380))
            delay(180)
            fill.snapTo(0f)
        }
        fill.animateTo(p.fraction, tween(540))
    }
    Column(Modifier.fillMaxWidth().height(u * 64).padding(horizontal = u*2.5f), horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.SpaceEvenly) {
        Text(p.age.rarity.uppercase(), color = glow, fontSize = size(3f), letterSpacing = size(.65f), fontWeight = FontWeight.Bold)
        Text(title, color = Color.White, fontFamily = FontFamily.Serif, fontSize = size(9.2f), lineHeight = size(10f))
        if (p.ready) {
            EvolutionMeter(p, title, u, fill, motion) {
                store.evolve(slug)?.let { reveal(it.index) }
            }
        } else Column(Modifier.fillMaxWidth(.83f), verticalArrangement = Arrangement.spacedBy(u*2.1f)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically) {
                Text("Lv ${p.level}", color = Color.White, fontSize = size(3.9f), fontWeight = FontWeight.SemiBold)
                Text(p.amount, color = lerp(Color.White.copy(.83f),glow,flash.value),
                    fontWeight = FontWeight.Medium, fontSize = size(3.45f),
                    style = androidx.compose.ui.text.TextStyle(fontFeatureSettings = "tnum"))
            }
            Canvas(Modifier.fillMaxWidth().height(u*1.45f).semantics {
                progressBarRangeInfo = ProgressBarRangeInfo(p.fraction, 0f..1f)
            }) {
                val h = size.height
                val r = h / 2
                val end = (size.width-h)*fill.value+r
                val start = Offset(r,r)
                val tip = Offset(end,r)
                drawLine(Color.White.copy(.16f),start,Offset(size.width-r,r),h,StrokeCap.Round)
                if (fill.value > 0) {
                    drawLine(Brush.horizontalGradient(listOf(glow.copy(.68f), glow, Color.White),endX=end),
                        start,tip,h,StrokeCap.Round)
                    val radius = h*(2.3f + 2f*flash.value)
                    drawCircle(Brush.radialGradient(listOf(glow.copy(.48f),glow.copy(0f)),tip,radius),radius,tip)
                    drawCircle(Color.White,r*(1f+.48f*flash.value),tip)
                }
            }
        }
        Box(Modifier.fillMaxWidth().padding(top = u, bottom = if (p.ready) u else u * 4)) {
            val pitch = 1f / (store.ages.size + 1)
            val diameter = u * 11.7f
            val slot = Modifier.height(u * 15)
            Box(Modifier.align(Alignment.Center).fillMaxWidth(1f - pitch).height(1.dp).background(glow.copy(.28f)))
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Box(slot.weight(1f).clickable(role = Role.Button) {
                    store.hatch(slug)
                    reveal(0)
                }, contentAlignment = Alignment.Center) {
                    HatchIcon(slug, if (p.hatched) "Replay hatch" else "Hatch $title",
                        Modifier.size(diameter).background(Color(0xff131923), CircleShape)
                            .background(glow.copy(.15f), CircleShape).padding(u * 1.35f))
                }
                store.ages.forEachIndexed { i, age ->
                    val reached = i <= p.index
                    val active = i == p.index
                    val next = i == p.index + 1 && !p.ready
                    Box(slot.weight(1f).then(if (reached) Modifier
                        .clickable(role = Role.Button) {
                            if (i == 0) store.hatch(slug)
                            reveal(i)
                        } else Modifier),contentAlignment = Alignment.Center) {
                        Box(Modifier.size(if (active) u * 13.6f else diameter).background(Color(0xff131923),CircleShape)
                            .background(glow.copy(if (active) .38f else if (next) .19f else .07f),CircleShape)
                            .semantics { contentDescription = when {
                                i == 0 -> if (p.hatched) "Replay first form" else "Hatch first form"
                                reached -> "Replay level ${age.level} evolution"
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
                        if (reached && i > 0) Icon(Icons.Rounded.PlayArrow,null,
                            Modifier.align(Alignment.BottomEnd).padding(end = u * .25f, bottom = u * .5f).size(u*4.6f)
                                .background(Color(0xff121722),CircleShape).padding(u*.65f), tint = glow)
                        if (next) Text("Lv ${age.level}", Modifier.align(Alignment.BottomCenter).offset(y = u*3.1f)
                            .background(Color(0xff101521),CircleShape).padding(horizontal = u*1.3f),
                            color = glow, fontWeight = FontWeight.SemiBold, fontSize = size(3f), lineHeight = size(4f))
                    }
                }
            }
        }
    }
}

internal val LocalHatchDeploy = compositionLocalOf<(() -> Unit)?> { null }

@SuppressLint("SetJavaScriptEnabled")
@Composable
internal fun GrowthReveal(slug: String, mode: String, formIndex: Int? = null, dismiss: () -> Unit) {
    val store = rememberGrowth()
    val p = store.visible(slug) ?: return
    val index = if (mode == "hatch") 0 else (formIndex ?: p.index).takeIf { it in 1..p.index } ?: return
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
                    EvolutionEmblem(store.ages[index].form, 32.dp)
                    Text(if (mode == "hatch") "Welcome, " + store.name(slug) else store.name(slug) + " · Level " + store.ages[index].level,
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
