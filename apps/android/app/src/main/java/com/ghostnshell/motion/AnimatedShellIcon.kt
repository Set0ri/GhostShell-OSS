package com.ghostnshell.motion

import com.ghostnshell.mobile.TrayDrawing
import com.ghostnshell.mobile.TrayGlyph
import com.ghostnshell.mobile.TraySymbol
import androidx.compose.foundation.layout.size
import androidx.compose.ui.unit.dp
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.interaction.FocusInteraction
import androidx.compose.foundation.interaction.HoverInteraction
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.input.pointer.pointerInput
import kotlinx.coroutines.launch

/** Preserve the vector's tint, RTL mirroring, accessible label and intrinsic size. */
@Composable
internal fun AnimatedShellIcon(
    imageVector: ImageVector,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    tint: Color = LocalContentColor.current,
    interactionSource: InteractionSource? = null,
    enabled: Boolean = true,
) {
    val key = imageVector.name.substringAfterLast('.')
    // Match action glyphs at the boundary shared by both Android apps. Leave
    // directional navigation and unrelated Material icons to the platform.
    val glyph = when (key) {
        "Chat", "ChatBubble", "Message", "Forum" -> TrayGlyph.CHAT
        "Settings" -> TrayGlyph.TOOLS
        "Science" -> TrayGlyph.LAB
        "Mic" -> TrayGlyph.MIC
        "CameraAlt", "Screenshot" -> TrayGlyph.CAMERA
        "PhotoLibrary" -> TrayGlyph.PHOTO
        "ScreenShare" -> TrayGlyph.SHARE
        "Videocam" -> TrayGlyph.RECORD
        "PushPin" -> TrayGlyph.PIN
        "Bedtime", "Snooze" -> TrayGlyph.MOON
        "LightMode", "WbSunny" -> TrayGlyph.LIGHT
        "Palette" -> TrayGlyph.PALETTE
        "CenterFocusStrong" -> TrayGlyph.CENTER
        "AutoAwesome" -> TrayGlyph.MAGIC
        "PlayArrow" -> TrayGlyph.PLAY
        "Stop", "StopCircle" -> TrayGlyph.STOP
        "Send" -> TrayGlyph.SEND
        "Add" -> TrayGlyph.PLUS
        "Close" -> TrayGlyph.CLOSE
        "Bolt" -> TrayGlyph.BOLT
        "Speed" -> TrayGlyph.GAUGE
        else -> null
    }
    if (glyph != null) {
        TraySymbol(glyph, modifier.size(24.dp), tint, interactionSource, contentDescription, enabled = enabled)
        return
    }
    Icon(
        imageVector = imageVector,
        contentDescription = contentDescription,
        modifier = if (enabled) modifier.shellIconMotion(key, tint, interactionSource) else modifier,
        tint = tint,
    )
}

/** Observe the host button when available. A standalone icon only observes
 * pointer events and never consumes a tap or adds a clickable semantics node. */
@Composable
internal fun Modifier.shellIconMotion(
    name: String,
    color: Color,
    source: InteractionSource? = null,
    filledPath: String? = null,
    live: Boolean = false,
    tray: TrayDrawing? = null,
    enabled: Boolean = true,
): Modifier {
    if (!enabled) return if (tray == null) this else drawWithContent {
        tray.draw(drawContext.canvas.nativeCanvas, size.minDimension, color.toArgb(), 0f)
    }
    val motion = remember(name, filledPath) { ShellIconMotion(name, filledPath) }
    if (live) {
        val clock = rememberInfiniteTransition(label = "Capture")
        val progress = clock.animateFloat(
            initialValue = 0f, targetValue = 1f,
            animationSpec = infiniteRepeatable(tween(ShellIconMotion.LIVE_PERIOD_MS, easing = LinearEasing)),
            label = name
        )
        return drawWithContent {
            if (tray == null) drawContent() else tray.draw(drawContext.canvas.nativeCanvas, size.minDimension, color.toArgb(), progress.value, true)
            motion.drawLive(drawContext.canvas.nativeCanvas, size.minDimension, color.toArgb(), progress.value)
        }
    }
    val phase = remember(name) { Animatable(0f) }
    val scope = rememberCoroutineScope()
    fun play(press: Boolean = false) {
        if (!press && phase.isRunning) return
        scope.launch {
            phase.snapTo(0f)
            phase.animateTo(1f, tween(ShellIconMotion.DURATION_MS, easing = LinearEasing))
        }
    }
    LaunchedEffect(phase, source) {
        source?.interactions?.collect { event ->
            when (event) {
                is HoverInteraction.Enter -> play()
                is HoverInteraction.Exit -> if (motion.hoverOnly) phase.snapTo(0f)
                is PressInteraction.Press -> if (!motion.hoverOnly) play(press = true)
                is FocusInteraction.Focus -> if (!motion.hoverOnly) play()
            }
        }
    }
    val observed = if (source != null) this else pointerInput(phase) {
        awaitPointerEventScope {
            while (true) {
                val event = awaitPointerEvent()
                when (event.type) {
                    PointerEventType.Press -> if (!motion.hoverOnly) play(press = true)
                    PointerEventType.Enter -> {
                        if (!motion.hoverOnly || event.changes.any { it.type != PointerType.Touch && !it.pressed }) play()
                    }
                    PointerEventType.Exit -> if (motion.hoverOnly) scope.launch { phase.snapTo(0f) }
                }
            }
        }
    }
    return observed.drawWithContent {
        val t = phase.value
        motion.draw(drawContext.canvas.nativeCanvas, size.minDimension, color.toArgb(), t) {
            if (tray == null) drawContent() else tray.draw(drawContext.canvas.nativeCanvas, size.minDimension, color.toArgb(), t)
        }
    }
}
