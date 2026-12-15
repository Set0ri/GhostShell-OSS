package com.ghostnshell.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.str
import com.ghostnshell.mobile.TrayGlyph
import com.ghostnshell.mobile.TraySymbol
import com.ghostnshell.overlay.SpriteAssetRenderer

/** Show the actual party, including duplicate shells. No capture starts during deployment. */
@Composable
internal fun DeploymentPreview(engineHandle: Long) {
    val theme = LocalGhostTheme.current
    val context = LocalContext.current
    val loader = remember(context) { SpriteAssetRenderer(context.applicationContext) }
    val ids = remember(engineHandle) {
        NativeEngine.executeRpcMap(engineHandle, "engine.get_world_state").arr("companions")
            .orEmpty().mapNotNull { (it as? Map<*, *>)?.get("shell_id") as? String }
    }
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy((-10).dp)) {
            ids.take(3).forEach { ShellAvatar(it, loader, 38.dp) }
        }
        Text(if (ids.size > 1) "Your swarm · ${ids.size} shells" else "Your shell",
            color = theme.chrome.secondary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
internal fun ScreenPerceptionSheet(
    engineHandle: Long, onDismiss: () -> Unit, onSnapshot: () -> Unit, onShare: () -> Unit, onModel: () -> Unit,
) {
    BackHandler(onBack = onDismiss)
    val theme = LocalGhostTheme.current
    val configured = remember(engineHandle) {
        val hub = NativeEngine.executeRpcMap(engineHandle, "ai.get_hub_state")
        hub.arr("providers").orEmpty().filterIsInstance<Map<*, *>>()
            .any { it["provider"] == hub.str("active_provider") && it["has_key"] == true }
    }
    Box(Modifier.fillMaxSize().background(Color.Black.copy(.48f)).systemBarsPadding()) {
        Box(Modifier.matchParentSize().clickable(remember { MutableInteractionSource() }, null, onClick = onDismiss))
        LiquidGlassCard(Modifier.align(Alignment.BottomCenter).padding(14.dp).widthIn(max = 500.dp).fillMaxWidth(),
            containerColorOverride = theme.chrome.elevated, contentPadding = 20.dp) {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Screen perception", color = theme.textPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                Text("Shells only see what you choose to share.",
                    color = theme.textSecondary, fontSize = 15.sp, lineHeight = 21.sp)
                VisionChoice(TrayGlyph.CAMERA, "Take a snapshot",
                    "Review in chat before sending.", onSnapshot)
                VisionChoice(TrayGlyph.SHARE, "Share screen",
                    "Send a frame with each message until you stop.", onShare)
                if (!configured) {
                    VisionChoice(TrayGlyph.MAGIC, "Set up AI",
                        "Choose a model that can see images.", onModel)
                }
                GlassPillButton("Dismiss", onDismiss, Modifier.fillMaxWidth())
            }
        }
    }
}

@Composable
private fun VisionChoice(glyph: TrayGlyph, title: String, hint: String, action: () -> Unit) {
    val theme = LocalGhostTheme.current
    val tap = remember { MutableInteractionSource() }
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(theme.chrome.pill)
        .clickable(tap, null, role = Role.Button, onClick = action).padding(12.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.size(42.dp).background(theme.chrome.elevated, CircleShape), contentAlignment = Alignment.Center) {
            TraySymbol(glyph, Modifier.size(24.dp), theme.chrome.secondary, tap)
        }
        Column(Modifier.weight(1f)) {
            Text(title, fontSize = 16.sp, color = theme.chrome.ink, fontWeight = FontWeight.SemiBold)
            Text(hint, fontSize = 13.sp, lineHeight = 18.sp, color = theme.textSecondary)
        }
    }
}
