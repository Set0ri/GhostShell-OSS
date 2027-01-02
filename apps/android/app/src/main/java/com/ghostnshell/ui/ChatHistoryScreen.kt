package com.ghostnshell.ui

import kotlinx.coroutines.withContext
import kotlinx.coroutines.Dispatchers
import com.ghostnshell.mobile.StarBurst
import com.ghostnshell.mobile.ThinkingLights
import com.ghostnshell.mobile.messageArrival
import androidx.compose.runtime.collectAsState
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.togetherWith
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.fadeOut
import androidx.compose.animation.fadeIn
import androidx.compose.animation.AnimatedContent
import com.ghostnshell.mobile.PhoneControl
import com.ghostnshell.mobile.TrayGlyph
import com.ghostnshell.mobile.TraySymbol
import android.graphics.BitmapFactory
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Image
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.automirrored.rounded.ScreenShare
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.numLong
import com.ghostnshell.engine.str
import com.ghostnshell.mobile.ShellPortrait
import com.ghostnshell.motion.AnimatedShellIcon
import com.ghostnshell.overlay.SpriteAssetRenderer
import com.ghostnshell.sensory.ScreenShare
import com.ghostnshell.sensory.chatParams
import java.text.SimpleDateFormat
import java.util.Base64
import java.util.Date
import java.util.Locale
import kotlinx.coroutines.launch

private data class ChatTarget(val id: Int, val shell: String, val name: String)

@Composable
fun ChatHistoryScreen(
    engineHandle: Long,
    attachedPhoto: Pair<String, String>? = null,
    onRequestPhotoAttach: () -> Unit = {},
    onClearAttachedPhoto: () -> Unit = {},
    onMicDictate: ((String) -> Unit) -> Unit = {},
    onVisionCaptureTrigger: (suspend () -> String?)? = null,
    micListening: Boolean = false,
    onLiveShareTrigger: () -> Unit = {},
    onOpenBudget: (() -> Unit)? = null,
    onShowTheme: () -> Unit = {},
    stageCompanionId: Int? = null,
) {
    val theme = LocalGhostTheme.current
    val scope = rememberCoroutineScope()
    var messages by remember { mutableStateOf<List<Map<String, Any?>>>(emptyList()) }
    var hubState by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var draftText by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf("") }
    val keyboard = WindowInsets.ime.getBottom(LocalDensity.current) > 0
    var shortcuts by remember { mutableStateOf("") }
    var isStreaming by remember { mutableStateOf(false) }
    var pending by remember { mutableStateOf<Map<String, Any?>?>(null) }
    var arrivalId by remember { mutableStateOf<Any?>(null) }
    var loaded by remember(engineHandle) { mutableStateOf(false) }
    LaunchedEffect(arrivalId) {
        if (arrivalId != null) {
            kotlinx.coroutines.delay(950)
            arrivalId = null
        }
    }

    val context = LocalContext.current
    val loader = remember(context) { SpriteAssetRenderer(context.applicationContext) }
    var targets by remember { mutableStateOf(emptyList<ChatTarget>()) }
    var selectedId by rememberSaveable { mutableStateOf<Int?>(null) }
    val target = targets.find { it.id == selectedId }
        ?: targets.find { it.id == stageCompanionId } ?: targets.firstOrNull()
    val name = target?.name ?: "Shells"
    val sid = target?.shell ?: "ghostshell"

    suspend fun loadConversation(afterSend: Boolean = false) {
        val world = NativeEngine.executeRpcAsync(engineHandle, "engine.get_world_state")
        @Suppress("UNCHECKED_CAST")
        targets = (world.arr("companions") as? List<Map<String, Any?>>).orEmpty().map {
            val shell = it.str("shell_id")
            ChatTarget(it.numInt("companion_id"), shell,
                MobileUiFormatters.formatShellDisplay(shell, it.str("name"), "", 0L).cleanTitle)
        }
        val res = NativeEngine.executeRpcAsync(engineHandle, "chat.get_history")
        @Suppress("UNCHECKED_CAST")
        val history = (res.arr("messages") as? List<Map<String, Any?>>).orEmpty()
        hubState = NativeEngine.executeRpcAsync(engineHandle, "ai.get_hub_state")
        if (afterSend && history.lastOrNull()?.get("id") != messages.lastOrNull()?.get("id")) {
            arrivalId = history.lastOrNull()?.get("id")
        }
        messages = history
        pending = null
        loaded = true
    }

    val overlayTurn by com.ghostnshell.overlay.GhostOverlayService.chatRevision.collectAsState()
    LaunchedEffect(engineHandle, overlayTurn) { loadConversation(afterSend = loaded) }
    BackHandler(shortcuts.isNotEmpty()) { shortcuts = "" }

    var note by remember { mutableStateOf("") }
    var confirmAnalysis by remember { mutableStateOf<Any?>(null) }
    var confirmShare by remember { mutableStateOf(false) }
    var confirmClear by remember { mutableStateOf(false) }
    val sharing = ScreenShare.owner != null
    val provider = hubState.str("active_provider")
    val current = hubState.arr("providers")?.filterIsInstance<Map<*, *>>()?.find { it["provider"] == provider }
    val configured = current?.get("has_key") == true
    val model = current?.get("selected_model") as? String ?: current?.get("default_model") as? String
    val history = rememberLazyListState()
    // Newest message is at index zero, so even a reply taller than the viewport
    // stays anchored to the input when the keyboard opens.
    LaunchedEffect(pending != null, messages.lastOrNull()?.get("id")) {
        if (pending != null) history.scrollToItem(0)
        else if (arrivalId != null && history.firstVisibleItemIndex <= 1) history.animateScrollToItem(0)
    }

    fun sendMessage(rawMsg: String) {
        val prompt = rawMsg.trim()
        if ((prompt.isEmpty() && attachedPhoto == null) || isStreaming || micListening) return
        val effective = prompt.ifEmpty { "Describe this image." }
        val action = effective.startsWith("/") && effective.substringBefore(" ") != "/vision"
        val photo = if (action) null else attachedPhoto
        val capture = effective.substringBefore(" ") == "/vision"
        if (effective.substringBefore(" ").equals("/clear", ignoreCase = true)) {
            confirmClear = true
            return
        }
        if (!action && (capture || photo != null || sharing) && !configured) {
            note = "Choose a vision model in Set up AI first."
            return
        }
        if (sharing && ScreenShare.frame == null && photo == null && !action) {
            note = "Waiting for the first screen frame. Try again in a moment."
            return
        }
        note = ""
        shortcuts = ""
        com.ghostnshell.mobile.MobileGrowth.get(context).earn(sid, if (action) "play" else "chat")
        isStreaming = true
        scope.launch {
            try {
                val image = if (capture && photo == null && !sharing) {
                    onVisionCaptureTrigger?.invoke() ?: run {
                        note = "No screen captured. Your draft is here."
                        return@launch
                    }
                } else photo?.second ?: ScreenShare.frame
                if (sharing && image == null && !action) {
                    note = "Sharing ended. Tap send to send text only."
                    return@launch
                }
                // The engine commits both sides together. Show the outgoing turn while the request runs.
                pending = mapOf("role" to "user", "text" to effective, "image_base64" to photo?.second)
                val result = NativeEngine.executeRpcAsync(engineHandle, "talk_bar.send", chatParams(effective, image, target?.id))
                if (result.isEmpty() || result["error"] != null || result.bool("trigger_vision_capture")) {
                    note = "Couldn’t send. Try again."
                    return@launch
                }
                if (!action && result.str("reply").isBlank()) {
                    note = if (result.bool("is_snoozed")) "Wake this shell to chat." else "No reply received. Your draft is saved here."
                    return@launch
                }
                val fallback = !action && configured && !result.bool("used_paid_api") && result.str("route_used") != "SlashCommand"
                if (fallback) {
                    note = "Local reply. Check the model, key and spending limit."
                } else {
                    if (rawMsg == draftText) draftText = ""
                    if (photo != null) onClearAttachedPhoto()
                }
                loadConversation(afterSend = true)
            } catch (cancel: kotlinx.coroutines.CancellationException) {
                throw cancel
            } catch (_: Exception) {
                note = "Couldn’t send. Your draft is saved here."
            } finally {
                pending = null
                isStreaming = false
            }
        }
    }

    if (confirmAnalysis != null && sharing && configured) AlertDialog(
        onDismissRequest = { confirmAnalysis = null },
        title = { Text("Allow proactive observations?") },
        text = { Text("Send changing screen snapshots, including visible text, to $provider every few minutes during this share. Your shell may react and occasionally comment. Provider charges may apply.") },
        dismissButton = { TextButton({ confirmAnalysis = null }) { Text("Keep passive") } },
        confirmButton = { TextButton({
            if (confirmAnalysis === ScreenShare.owner) ScreenShare.approve(provider)
            confirmAnalysis = null
        }) { Text("Allow this session") } },
    )
    if (confirmShare) AlertDialog(
        onDismissRequest = { confirmShare = false },
        title = { Text("Share your screen?") },
        text = { Text("Android will ask what to share. Each message you send can include the latest frame for your AI provider. Stop sharing here or in Android.") },
        dismissButton = { TextButton({ confirmShare = false }) { Text("Cancel") } },
        confirmButton = { TextButton({ confirmShare = false; onLiveShareTrigger() }) { Text("Choose screen") } },
    )

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 14.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        if (confirmClear) {
            AlertDialog(
                onDismissRequest = { confirmClear = false },
                title = { Text("Clear this conversation?") },
                text = { Text("All messages in this history will be removed.") },
                dismissButton = { TextButton(onClick = { confirmClear = false }) { Text("Cancel") } },
                confirmButton = {
                    TextButton(onClick = {
                        NativeEngine.executeRpcMap(engineHandle, "chat.clear_history")
                        if (draftText.trim().substringBefore(" ").equals("/clear", true)) draftText = ""
                        scope.launch { loadConversation() }
                        confirmClear = false
                    }) { Text("Clear") }
                },
            )
        }
        var menu by remember { mutableStateOf(false) }
        val modelTap = remember { MutableInteractionSource() }
        if (!keyboard) Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Row(Modifier.weight(1f).clip(RoundedCornerShape(18.dp)).clickable(modelTap, null, role = Role.Button,
                onClickLabel = "Choose a model") { onOpenBudget?.invoke() }.padding(horizontal = 5.dp, vertical = 5.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                ShellAvatar(sid, loader, 50.dp)
                Column(Modifier.weight(1f)) {
                    Text(name, fontWeight = FontWeight.Bold, fontSize = 19.sp, color = theme.textPrimary,
                        maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(if (configured) model ?: provider else "Set up AI", Modifier.weight(1f, fill = false),
                            color = theme.chrome.selectedText, fontSize = 13.sp, fontWeight = FontWeight.SemiBold,
                            maxLines = 1, overflow = TextOverflow.Ellipsis)
                        AnimatedShellIcon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, null, Modifier.size(16.dp), theme.chrome.selectedText, modelTap)
                    }
                }
            }
            Box {
                ChatIcon(Icons.Rounded.MoreHoriz, "Chat options") { menu = true }
                DropdownMenu(menu, { menu = false }, containerColor = theme.effectiveCardColor(true).copy(alpha = 1f),
                    shape = RoundedCornerShape(18.dp)) {
                    DropdownMenuItem(text = { Text("Appearance", color = theme.textPrimary) },
                        leadingIcon = { AnimatedShellIcon(Icons.Rounded.Palette, null, tint = theme.accentTertiary) },
                        onClick = { menu = false; onShowTheme() })
                    if (messages.isNotEmpty() && !isStreaming) DropdownMenuItem(text = { Text("Clear history", color = theme.textPrimary) },
                        leadingIcon = { AnimatedShellIcon(Icons.Rounded.DeleteSweep, null, tint = theme.accentQuaternary) },
                        enabled = !isStreaming, onClick = { menu = false; confirmClear = true })
                }
            }
        }

        BoxWithConstraints(Modifier.weight(1f).fillMaxWidth()) {
            if (!loaded) return@BoxWithConstraints
            if (messages.isEmpty() && pending == null) {
                if (maxHeight >= 200.dp) {
                    Column(Modifier.fillMaxSize().padding(horizontal = 12.dp), horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterVertically)) {
                        val preview by produceState<android.graphics.Bitmap?>(null, sid, loader) {
                            value = withContext(Dispatchers.IO) { loader.loadPreviewBitmap(sid) }
                        }
                        ShellPortrait(sid, name, preview?.takeUnless { it.isRecycled }?.asImageBitmap(), theme.isLight, compact = this@BoxWithConstraints.maxHeight < 335.dp)
                        Text(if (target == null) "Say hello" else "Hi, I’m $name", fontSize = 24.sp,
                            fontWeight = FontWeight.Bold, color = theme.textPrimary, textAlign = TextAlign.Center)
                        if (!configured && shortcuts.isEmpty() && !keyboard && this@BoxWithConstraints.maxHeight > 295.dp) {
                            Text("Connect a model to chat.",
                                color = theme.textSecondary, fontSize = 15.sp, lineHeight = 21.sp, textAlign = TextAlign.Center)
                        }
                        if (this@BoxWithConstraints.maxHeight > 340.dp && shortcuts.isEmpty() && !keyboard) {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                GlassPillButton("Cheer", { sendMessage("/cheer") }, icon = Icons.Rounded.Celebration, iconColor = theme.accentQuaternary, enabled = !isStreaming)
                                GlassPillButton("Focus", { sendMessage("/zen") }, icon = Icons.Rounded.NightsStay, iconColor = theme.accentTertiary, enabled = !isStreaming)
                            }
                        }
                    }
                }
            } else {
                LazyColumn(state = history, reverseLayout = true, modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(vertical = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp, Alignment.Bottom)) {
                    val outgoing = pending
                    if (outgoing != null) {
                        item(key = "pending-turn") {
                            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                ChatBubbleItem(outgoing, loader, fresh = true)
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    ShellAvatar(sid, loader, 34.dp)
                                    ThinkingLights(theme.chrome.accent)
                                }
                            }
                        }
                    }
                    items(messages.asReversed(), key = { it["id"] ?: it.hashCode() }) {
                        ChatBubbleItem(it, loader, fresh = arrivalId != null && it["id"] == arrivalId)
                    }
                }
            }
        }
        if (note.isNotEmpty()) Text(note, fontSize = 14.sp, color = theme.textSecondary)
        if (sharing && configured) {
            TextButton(onClick = {
                if (ScreenShare.approval == null) confirmAnalysis = ScreenShare.owner
                else ScreenShare.approve(null)
            }) { Text(if (ScreenShare.approval == null) "Visual comments · Passive" else "Proactive · Stop analysis") }
        }
        if (sharing) ActivityRow("Sharing screen", Icons.AutoMirrored.Rounded.ScreenShare) {
            ScreenShare.owner?.stopLiveScreenShare()
        }
        if (micListening) ActivityRow("Listening…", Icons.Rounded.GraphicEq) { onMicDictate {} }

        AnimatedContent(targetState = shortcuts, contentAlignment = Alignment.BottomCenter,
            transitionSpec = {
                (fadeIn(tween(165, 40)) + slideInVertically(spring(.87f, 480f)) { it / 4 }) togetherWith
                    (fadeOut(tween(115)) + slideOutVertically(tween(135)) { it / 5 })
            }, label = "Composer tools") { panel ->
            if (panel.isEmpty()) return@AnimatedContent
            val toolShape = RoundedCornerShape(PhoneControl.TRAY_RADIUS.dp)
            Row(Modifier.fillMaxWidth().clip(toolShape).background(theme.chrome.drawer).padding(6.dp),
                verticalAlignment = Alignment.CenterVertically) {
                when (panel) {
                    "+" -> {
                        ChatTool("Photo", Icons.Rounded.PhotoLibrary) { shortcuts = ""; onRequestPhotoAttach() }
                        ChatTool(if (sharing) "Stop sharing" else "Share screen", Icons.AutoMirrored.Rounded.ScreenShare) {
                            shortcuts = ""
                            when {
                                sharing -> ScreenShare.owner?.stopLiveScreenShare()
                                configured -> confirmShare = true
                                else -> onOpenBudget?.invoke()
                            }
                        }
                        ChatTool("Shells", Icons.Rounded.AlternateEmail, "Mention a shell") { shortcuts = "@" }
                        ChatTool("Actions", Icons.Rounded.Bolt, "Quick actions") { shortcuts = "/" }
                    }
                    "@" -> {
                        ChatIcon(Icons.Rounded.ChevronLeft, "Back to tools") { shortcuts = "+" }
                        if (targets.isEmpty()) Text("Add a shell in Shelldex first.", color = theme.textSecondary, fontSize = 14.sp)
                        LazyColumn(Modifier.weight(1f).heightIn(max = if (keyboard) 105.dp else 166.dp),
                            verticalArrangement = Arrangement.spacedBy(3.dp)) {
                            items(targets, key = { it.id }) { recipient ->
                                Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp))
                                    .background(if (target?.id == recipient.id) theme.chrome.selection else Color.Transparent)
                                    .clickable(role = Role.Button, onClickLabel = "Message ${recipient.name}") {
                                        selectedId = recipient.id
                                        shortcuts = ""
                                    }.padding(horizontal = 14.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                    ShellAvatar(recipient.shell, loader, 40.dp)
                                    Text(recipient.name, Modifier.weight(1f), color = theme.textPrimary, fontSize = 15.sp)
                                    if (recipient.id == target?.id) AnimatedShellIcon(Icons.Rounded.Check, "Selected",
                                        Modifier.size(21.dp), theme.chrome.accent)
                                }
                            }
                        }
                    }
                    "/" -> {
                        ChatIcon(Icons.Rounded.ChevronLeft, "Back to tools") { shortcuts = "+" }
                        ChatTool("Snapshot", Icons.Rounded.Screenshot) {
                            shortcuts = ""
                            if (configured) draftText = "/vision " + draftText.removePrefix("/vision ")
                            else onOpenBudget?.invoke()
                        }
                        ChatTool("Cheer", Icons.Rounded.Celebration) { sendMessage("/cheer") }
                        ChatTool("Snooze", Icons.Rounded.Bedtime) { sendMessage("/snooze") }
                        ChatTool("Focus", Icons.Rounded.Spa) { sendMessage("/zen") }
                    }
                }
            }
        }

        LiquidGlassCard(Modifier.fillMaxWidth(), elevated = true, cornerRadius = PhoneControl.COMPOSER_RADIUS.dp, contentPadding = PhoneControl.gap,
            containerColorOverride = theme.chrome.elevated) {
            Column {
                if (attachedPhoto != null) {
                    val thumb = rememberChatPreview(attachedPhoto.second)
                    Row(Modifier.padding(start = 10.dp, top = 6.dp), verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        if (thumb != null) Image(thumb.asImageBitmap(), "Attached photo", Modifier.size(54.dp)
                            .clip(RoundedCornerShape(12.dp)), contentScale = ContentScale.Crop)
                        Column(Modifier.weight(1f)) {
                            Text("Photo attached", color = theme.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.Medium)
                            Text(attachedPhoto.first, color = theme.textSecondary, fontSize = 12.sp,
                                maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        ChatIcon(Icons.Rounded.Close, "Remove attachment", enabled = !isStreaming) {
                            onClearAttachedPhoto()
                            note = ""
                        }
                    }
                }
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    val angle by animateFloatAsState(if (shortcuts.isEmpty()) 0f else 45f, spring(.7f, 510f), label = "Toggle tools")
                    ChatIcon(Icons.Rounded.Add, if (shortcuts.isEmpty()) "Attach photo or share screen" else "Close tools",
                        enabled = !isStreaming, angle = angle) {
                        note = ""
                        shortcuts = if (shortcuts.isEmpty()) "+" else ""
                    }
                    val shownDraft = if (pending?.get("text") == draftText.trim()) "" else draftText
                    BasicTextField(value = shownDraft, onValueChange = {
                        if (it.length > draftText.length) com.ghostnshell.mobile.MobileGrowth.get(context).earn(sid,"typing")
                        draftText = it; note = ""
                    },
                        modifier = Modifier.weight(1f).padding(horizontal = 4.dp, vertical = 10.dp),
                        textStyle = TextStyle(color = theme.textPrimary, fontSize = 16.sp, lineHeight = 22.sp),
                        cursorBrush = SolidColor(theme.accentPrimary), readOnly = isStreaming,
                        maxLines = if (keyboard) 2 else 4,
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
                        keyboardActions = KeyboardActions(onSend = { sendMessage(draftText) }),
                        decorationBox = { input ->
                            if (shownDraft.isEmpty()) Text("Message $name", color = theme.textSecondary,
                                fontSize = 16.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            input()
                        })
                    val ready = draftText.isNotBlank() || attachedPhoto != null
                    val dictate = {
                        shortcuts = ""
                        onMicDictate { spoken -> draftText = if (draftText.isBlank()) spoken else "$draftText $spoken" }
                    }
                    androidx.compose.animation.AnimatedVisibility(visible = ready && !micListening && !isStreaming,
                        enter = fadeIn(tween(120)) + androidx.compose.animation.expandHorizontally(tween(180)),
                        exit = fadeOut(tween(85)) + androidx.compose.animation.shrinkHorizontally(tween(130))) {
                        ChatIcon(Icons.Rounded.Mic, "Voice dictation", enabled = !isStreaming, onClick = dictate)
                    }
                    val mode = when {
                        isStreaming -> ComposerMode.Wait
                        micListening -> ComposerMode.Stop
                        ready -> ComposerMode.Send
                        else -> ComposerMode.Voice
                    }
                    AnimatedContent(mode, transitionSpec = {
                        (fadeIn(tween(110, 40)) + slideInVertically(tween(160)) { it / 3 }) togetherWith
                            (fadeOut(tween(90)) + slideOutVertically(tween(110)) { -it / 3 })
                    }, label = "Composer action") { action ->
                        when (action) {
                            ComposerMode.Wait -> Box(Modifier.size(48.dp), contentAlignment = Alignment.Center) {
                                if (pending == null) ThinkingLights(theme.chrome.accent)
                                else AnimatedShellIcon(Icons.Rounded.MoreHoriz, null, Modifier.size(24.dp), theme.chrome.secondary)
                            }
                            ComposerMode.Send -> ChatIcon(Icons.AutoMirrored.Rounded.Send, "Send",
                                primary = true, enabled = mode == action) { sendMessage(draftText) }
                            ComposerMode.Stop -> ChatIcon(Icons.Rounded.Stop, "Stop listening",
                                primary = true, enabled = mode == action, onClick = dictate)
                            ComposerMode.Voice -> ChatIcon(Icons.Rounded.Mic, "Voice dictation",
                                primary = true, enabled = mode == action, onClick = dictate)
                        }
                    }
                }
            }
        }
    }
}

private enum class ComposerMode { Voice, Stop, Send, Wait }

@Composable
private fun ActivityRow(label: String, icon: ImageVector, onStop: () -> Unit) {
    val theme = LocalGhostTheme.current
    Row(Modifier.fillMaxWidth().padding(start = 12.dp), verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        AnimatedShellIcon(icon, null, Modifier.size(20.dp), theme.accentQuaternary)
        Text(label, Modifier.weight(1f), color = theme.textPrimary, fontSize = 15.sp)
        TextButton(onClick = onStop) { Text("Stop", color = theme.accentPrimary) }
    }
}

@Composable
private fun ChatIcon(icon: ImageVector, label: String, primary: Boolean = false,
    enabled: Boolean = true, angle: Float = 0f, onClick: () -> Unit) {
    val theme = LocalGhostTheme.current
    val tap = remember { MutableInteractionSource() }
    val ink = if (primary) theme.chrome.elevated else theme.chrome.secondary
    Box(Modifier.size(48.dp).clip(CircleShape).clickable(tap, null, enabled = enabled, role = Role.Button, onClick = onClick)
        .padding(3.dp).background(if (primary) theme.chrome.ink else theme.chrome.pill, CircleShape),
        contentAlignment = Alignment.Center) {
        AnimatedShellIcon(icon, label, Modifier.size(25.dp).rotate(angle), ink.copy(alpha = if (enabled) 1f else .5f), tap, enabled)
    }
}

@Composable
private fun RowScope.ChatTool(label: String, icon: ImageVector, description: String? = null, onClick: () -> Unit) {
    val theme = LocalGhostTheme.current
    val tap = remember { MutableInteractionSource() }
    val color = theme.chrome.secondary
    val order = when (icon) {
        Icons.Rounded.PhotoLibrary, Icons.Rounded.Screenshot -> 0
        Icons.AutoMirrored.Rounded.ScreenShare, Icons.Rounded.Celebration -> 1
        Icons.Rounded.AlternateEmail, Icons.Rounded.Bedtime -> 2
        else -> 3
    }
    val arrival = remember { Animatable(0f) }
    LaunchedEffect(Unit) { arrival.animateTo(1f, tween(230, order * 32)) }
    Column(Modifier.weight(1f).graphicsLayer {
        alpha = arrival.value
        translationY = (1f - arrival.value) * 12.dp.toPx()
    }.clip(PhoneControl.button).clickable(tap, null, role = Role.Button, onClick = onClick)
        .padding(horizontal = 4.dp, vertical = 10.dp), horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Box(Modifier.size(40.dp).background(theme.chrome.pill, CircleShape), contentAlignment = Alignment.Center) {
            val glyph = when (icon) {
                Icons.Rounded.PhotoLibrary -> TrayGlyph.PHOTO
                Icons.Rounded.Screenshot -> TrayGlyph.CAMERA
                Icons.AutoMirrored.Rounded.ScreenShare -> TrayGlyph.SHARE
                Icons.Rounded.Bolt -> TrayGlyph.BOLT
                Icons.Rounded.AlternateEmail -> TrayGlyph.SWARM
                Icons.Rounded.Bedtime -> TrayGlyph.MOON
                Icons.Rounded.Spa -> TrayGlyph.CENTER
                else -> TrayGlyph.LIGHT
            }
            TraySymbol(glyph, Modifier.size(25.dp), color, tap, description)
        }
        Text(label, color = theme.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold,
            textAlign = TextAlign.Center, lineHeight = 15.sp)
    }
}

@Composable
private fun rememberChatPreview(encoded: String): android.graphics.Bitmap? {
    val bitmap by produceState<android.graphics.Bitmap?>(null, encoded) {
        value = if (encoded.isEmpty()) null else withContext(Dispatchers.Default) { decodeBase64ThumbSafe(encoded) }
    }
    return bitmap
}

@Composable
private fun ChatBubbleItem(msg: Map<String, Any?>, loader: SpriteAssetRenderer, fresh: Boolean) {
    val theme = LocalGhostTheme.current
    val isUser = msg.str("role") == "user"
    val author = msg.str("author", msg.str("character_name", "Companion")).substringBefore(" (")
    val text = msg.str("text")
    val tsMs = msg.numLong("timestamp_ms", msg.numLong("timestamp_secs", 0) * 1000)
    val time = remember(tsMs) {
        if (tsMs == 0L) "" else SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(tsMs))
    }
    val photo = rememberChatPreview(msg.str("image_base64", msg.str("image_preview_b64")))
    val action = if (isUser) when (text) {
        "/cheer" -> "Cheer" to Icons.Rounded.Celebration
        "/zen" -> "Focus" to Icons.Rounded.NightsStay
        "/snooze" -> "Snooze" to Icons.Rounded.Bedtime
        "/wake" -> "Wake" to Icons.Rounded.WbSunny
        else -> null
    } else null
    Row(Modifier.fillMaxWidth().messageArrival(fresh, isUser)
        .semantics {
            if (time.isNotEmpty()) stateDescription = time
            if (fresh && !isUser) liveRegion = LiveRegionMode.Polite
        }, horizontalArrangement = Arrangement.spacedBy(9.dp, if (isUser) Alignment.End else Alignment.Start),
        verticalAlignment = Alignment.Top) {
        if (!isUser) {
            var play by remember { mutableIntStateOf(0) }
            Box(Modifier.size(48.dp).clickable(remember { MutableInteractionSource() }, null,
                role = Role.Button, onClickLabel = "Play with $author") { play++ }, contentAlignment = Alignment.Center) {
                ShellAvatar(msg.str("shell_id", "ghostshell"), loader, 40.dp)
                StarBurst(if (play > 0) play + 1 else if (fresh) 1 else 0, theme.chrome.accent,
                    Modifier.requiredSize(72.dp), hearts = play % 2 == 1)
            }
        }
        Column(Modifier.weight(1f, fill = false).then(if (isUser) Modifier.padding(start = 32.dp) else Modifier.padding(end = 8.dp))
            .background(if (isUser) theme.chrome.selection else theme.chrome.elevated,
                if (isUser) RoundedCornerShape(18.dp, 18.dp, 6.dp, 18.dp) else RoundedCornerShape(6.dp, 18.dp, 18.dp, 18.dp))
            .padding(horizontal = 16.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            if (!isUser) Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(author, Modifier.weight(1f, fill = false), color = theme.chrome.selectedText, fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(time, color = theme.chrome.secondary, fontSize = 11.sp)
            }
            if (photo != null) Image(photo.asImageBitmap(), "Attached image", Modifier.size(142.dp)
                .clip(PhoneControl.button), contentScale = ContentScale.Fit)
            if (action != null) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AnimatedShellIcon(action.second, null, Modifier.size(18.dp), theme.chrome.selectedText)
                    Text(action.first, color = theme.chrome.selectedText, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                }
            } else SelectionContainer { Text(text, color = theme.chrome.ink, fontSize = 16.sp, lineHeight = 23.sp) }
        }
    }
}

internal fun decodeBase64ThumbSafe(b64: String): android.graphics.Bitmap? =
    runCatching {
        val raw = Base64.getDecoder().decode(b64)
        val opts = BitmapFactory.Options().apply { inSampleSize = 2 }
        BitmapFactory.decodeByteArray(raw, 0, raw.size, opts)
    }.getOrNull()
