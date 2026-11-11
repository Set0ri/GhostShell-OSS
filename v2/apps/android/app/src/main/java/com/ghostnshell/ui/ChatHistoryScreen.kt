package com.ghostnshell.ui

import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.AttachFile
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DeleteSweep
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numLong
import com.ghostnshell.engine.str
import java.text.SimpleDateFormat
import java.util.Base64
import java.util.Date
import java.util.Locale
import kotlinx.coroutines.launch

/**
 * Full-Screen Companion Chat Tab (`ChatHistoryScreen.kt`).
 *
 * - Persistent scrollable multi-turn bubble history (`chat.get_history` / `chat.clear_history`)
 * - Inline attached photo previews, `HH:mm` timestamps, and route badges
 * - Quick `@mention` & `/slash` command chips (`/vision`, `/cheer`, `/snooze`, `/zen`, `/clear`)
 * - Borderless circular pill input bar with Photo Attach, Mic dictation, and Blue Send / Red Stop button
 */
@Composable
fun ChatHistoryScreen(
    engineHandle: Long,
    attachedPhoto: Pair<String, String>? = null,
    onRequestPhotoAttach: () -> Unit = {},
    onClearAttachedPhoto: () -> Unit = {},
    onMicDictate: ((String) -> Unit) -> Unit = {},
    onVisionCaptureTrigger: (() -> Unit)? = null,
) {
    val theme = LocalGhostTheme.current
    val scope = rememberCoroutineScope()
    var messages by remember { mutableStateOf<List<Map<String, Any?>>>(emptyList()) }
    var draftText by remember { mutableStateOf("") }
    var isStreaming by remember { mutableStateOf(false) }

    fun reloadHistory() {
        val res = NativeEngine.executeRpcMap(engineHandle, "chat.get_history")
        @Suppress("UNCHECKED_CAST")
        messages = (res.arr("messages") as? List<Map<String, Any?>>).orEmpty()
    }

    LaunchedEffect(engineHandle) {
        val res = NativeEngine.executeRpcAsync(engineHandle, "chat.get_history")
        @Suppress("UNCHECKED_CAST")
        messages = (res.arr("messages") as? List<Map<String, Any?>>).orEmpty()
    }

    fun sendMessage(rawMsg: String) {
        val clean = rawMsg.trim()
        if ((clean.isEmpty() && attachedPhoto == null) || isStreaming) return
        val effective = clean.ifEmpty { "Look at this attached photo" }
        draftText = ""
        onClearAttachedPhoto()
        isStreaming = true
        scope.launch {
            try {
                val sendRes = NativeEngine.executeRpcAsync(engineHandle, "talk_bar.send", mapOf("message" to effective))
                if (sendRes.bool("trigger_vision_capture") && onVisionCaptureTrigger != null) {
                    onVisionCaptureTrigger.invoke()
                    val mm = NativeEngine.executeRpcAsync(engineHandle, "ui.multimodal", mapOf("action" to "status"))
                    if (mm.bool("has_visual_capture")) {
                        NativeEngine.executeRpcAsync(engineHandle, "talk_bar.send", mapOf("message" to effective))
                    }
                }
                val res = NativeEngine.executeRpcAsync(engineHandle, "chat.get_history")
                @Suppress("UNCHECKED_CAST")
                messages = (res.arr("messages") as? List<Map<String, Any?>>).orEmpty()
            } finally {
                isStreaming = false
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        // Header Card
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Companion Dialogue (${messages.size} turns)",
                        color = GhostGlassPalette.TextPrimary,
                        fontSize = 16.5.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = "Supports @mention routing, /vision, /cheer, /snooze, /zen & photo context",
                        color = GhostGlassPalette.TextSecondary,
                        fontSize = 11.5.sp,
                    )
                }
                GlassPillButton(
                    text = "Clear",
                    icon = Icons.Rounded.DeleteSweep,
                    onClick = {
                        NativeEngine.executeRpcMap(engineHandle, "chat.clear_history")
                        reloadHistory()
                    },
                )
            }
        }

        // Scrollable Multi-Turn Bubble History
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .clip(RoundedCornerShape(22.dp))
                .background(theme.cardTranslucent),
        ) {
            if (messages.isEmpty()) {
                Box(modifier = Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
                    Text(
                        text = "Start a conversation below, tag @ghostshell or @vesper, or tap /vision to ask about your screen.",
                        color = GhostGlassPalette.TextSecondary,
                        fontSize = 13.sp,
                    )
                }
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    items(items = messages, key = { it.str("id", it.hashCode().toString()) }) { msg ->
                        ChatBubbleItem(msg = msg)
                    }
                }
            }
        }

        // Attached Photo Preview Pill + Quick Chips + Borderless Pill Input Bar
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (attachedPhoto != null) {
                    val thumbBmp = remember(attachedPhoto.second.hashCode()) {
                        decodeBase64ThumbSafe(attachedPhoto.second)
                    }
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(theme.cardElevated)
                            .padding(horizontal = 10.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        if (thumbBmp != null) {
                            Image(
                                bitmap = thumbBmp.asImageBitmap(),
                                contentDescription = attachedPhoto.first,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.size(24.dp).clip(RoundedCornerShape(6.dp)),
                            )
                        }
                        Text(text = "Photo attached (${attachedPhoto.first})", color = GhostGlassPalette.TextPrimary, fontSize = 11.5.sp)
                        Icon(
                            imageVector = Icons.Rounded.Close,
                            contentDescription = "Remove attachment",
                            tint = GhostGlassPalette.AccentRose,
                            modifier = Modifier
                                .size(16.dp)
                                .clickable(role = Role.Button) {
                                    NativeEngine.executeRpcMap(engineHandle, "ui.multimodal", mapOf("action" to "clear_attachments"))
                                    onClearAttachedPhoto()
                                },
                        )
                    }
                }

                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    for (chip in listOf("@ghostshell ", "@vesper ", "@aria ", "/vision", "/cheer", "/snooze", "/zen", "/clear")) {
                        GlassPillButton(
                            text = chip.trim(),
                            onClick = {
                                if (chip.startsWith("@")) {
                                    draftText = if (draftText.startsWith("@")) draftText else "$chip$draftText"
                                } else {
                                    sendMessage(chip)
                                }
                            },
                        )
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(999.dp))
                        .background(theme.cardElevated)
                        .padding(horizontal = 8.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .clickable(role = Role.Button, onClick = onRequestPhotoAttach),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.AttachFile,
                            contentDescription = "Attach photo",
                            tint = theme.accentPrimary,
                            modifier = Modifier.size(19.dp),
                        )
                    }

                    TextField(
                        value = draftText,
                        onValueChange = { draftText = it },
                        placeholder = {
                            Text(
                                text = "Ask anything, @ to mention, / for actions",
                                color = GhostGlassPalette.TextSecondary,
                                fontSize = 12.5.sp,
                            )
                        },
                        singleLine = true,
                        colors = TextFieldDefaults.colors(
                            focusedContainerColor = Color.Transparent,
                            unfocusedContainerColor = Color.Transparent,
                            disabledContainerColor = Color.Transparent,
                            focusedIndicatorColor = Color.Transparent,
                            unfocusedIndicatorColor = Color.Transparent,
                            disabledIndicatorColor = Color.Transparent,
                            focusedTextColor = GhostGlassPalette.TextPrimary,
                            unfocusedTextColor = GhostGlassPalette.TextPrimary,
                        ),
                        modifier = Modifier.weight(1f),
                    )

                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .clickable(role = Role.Button) {
                                onMicDictate { spoken ->
                                    draftText = if (draftText.isBlank()) spoken else "$draftText $spoken"
                                }
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Mic,
                            contentDescription = "Voice dictation",
                            tint = GhostGlassPalette.AccentEmerald,
                            modifier = Modifier.size(19.dp),
                        )
                    }

                    val sendBg = if (isStreaming) Color(0xFFEA4335) else Color(0xFF1A73E8)
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .shadow(6.dp, CircleShape, clip = false)
                            .clip(CircleShape)
                            .background(sendBg)
                            .clickable(role = Role.Button) {
                                if (isStreaming) {
                                    isStreaming = false
                                } else {
                                    sendMessage(draftText)
                                }
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = if (isStreaming) Icons.Rounded.Stop else Icons.AutoMirrored.Rounded.Send,
                            contentDescription = if (isStreaming) "Stop" else "Send",
                            tint = Color.White,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ChatBubbleItem(msg: Map<String, Any?>) {
    val theme = LocalGhostTheme.current
    val isUser = msg.str("role") == "user"
    val author = msg.str("author", if (isUser) "You" else "Companion")
    val text = msg.str("text")
    val route = msg.str("route")
    val tsMs = msg.numLong("timestamp_ms", System.currentTimeMillis())
    val timeStr = remember(tsMs) { SimpleDateFormat("HH:mm", Locale.US).format(Date(tsMs)) }
    val imgB64 = msg.str("image_base64")
    val imgBmp = remember(imgB64.hashCode()) {
        if (imgB64.isNotEmpty()) decodeBase64ThumbSafe(imgB64) else null
    }

    val bubbleBg = if (isUser) {
        theme.accentPrimary
    } else {
        theme.cardElevated
    }
    val bubbleFg = if (isUser) {
        if (theme.isLight) Color.White else Color(0xFF070B14)
    } else {
        GhostGlassPalette.TextPrimary
    }

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = if (isUser) Arrangement.End else Arrangement.Start,
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 290.dp)
                .shadow(6.dp, RoundedCornerShape(18.dp), clip = false)
                .clip(RoundedCornerShape(18.dp))
                .background(bubbleBg)
                .padding(horizontal = 12.dp, vertical = 9.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Text(
                    text = author,
                    color = if (isUser) bubbleFg.copy(alpha = 0.88f) else theme.accentSecondary,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                if (!isUser && route.isNotEmpty()) {
                    Text(text = "· $route", color = GhostGlassPalette.TextMuted, fontSize = 10.sp)
                }
                Spacer(modifier = Modifier.width(4.dp))
                Text(
                    text = timeStr,
                    color = if (isUser) bubbleFg.copy(alpha = 0.72f) else GhostGlassPalette.TextMuted,
                    fontSize = 10.sp,
                )
            }
            if (imgBmp != null) {
                Image(
                    bitmap = imgBmp.asImageBitmap(),
                    contentDescription = "Attached image",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(120.dp)
                        .clip(RoundedCornerShape(12.dp)),
                )
            }
            Text(text = text, color = bubbleFg, fontSize = 13.sp)
        }
    }
}

private fun decodeBase64ThumbSafe(b64: String): android.graphics.Bitmap? =
    runCatching {
        val raw = Base64.getDecoder().decode(b64)
        val opts = BitmapFactory.Options().apply { inSampleSize = 2 }
        BitmapFactory.decodeByteArray(raw, 0, raw.size, opts)
    }.getOrNull()
