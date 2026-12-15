package com.example.ui.screens

import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.material.icons.rounded.ArrowUpward
import com.ghostnshell.motion.AnimatedShellIcon
import android.content.Context
import android.content.Intent
import android.speech.RecognizerIntent
import android.util.Log
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.ChatMessage
import com.example.data.CompanionProfile
import com.example.data.CompanionRepository
import com.example.network.GeminiBrain
import com.example.ui.components.TerminalChatBubble
import com.example.ui.components.overlay.CompanionTheme
import com.example.ui.components.icons.CompanionVectorIcon
import kotlinx.coroutines.launch

@Composable
fun InlineMinimalChatPanel(
    chatHistory: List<ChatMessage>,
    profile: CompanionProfile,
    repository: CompanionRepository,
    theme: CompanionTheme,
    onDialogueChange: (String) -> Unit
) {
    val coroutineScope = rememberCoroutineScope()
    val geminiBrain = remember { GeminiBrain() }
    val lazyListState = rememberLazyListState()

    val context = LocalContext.current
    var textInput by remember { mutableStateOf("") }
    var isThinking by remember { mutableStateOf(false) }
    var attachedImageBase64 by remember { mutableStateOf<String?>(null) }
    var attachedImageBitmap by remember { mutableStateOf<android.graphics.Bitmap?>(null) }
    var attachedVideoClip by remember { mutableStateOf<com.example.tinyavatar.ExportedVideoClipAttachment?>(null) }

    val appGetContentLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri != null) {
            Log.d("InlineMinimalChatPanel", "[IMAGE_PICKER] Fallback selected Uri: $uri. Processing asynchronously...")
            coroutineScope.launch {
                when (val state = com.example.tinyavatar.ImageAttachmentManager.processUri(context, uri)) {
                    is com.example.tinyavatar.AttachmentState.Success -> {
                        Log.i("InlineMinimalChatPanel", "[IMAGE_PICKER] Fallback processed successfully.")
                        attachedVideoClip = null
                        attachedImageBase64 = state.base64
                        attachedImageBitmap = state.thumbnail
                    }
                    is com.example.tinyavatar.AttachmentState.Error -> {
                        Log.e("InlineMinimalChatPanel", "[IMAGE_PICKER] Fallback processing failed: ${state.message}")
                        attachedImageBase64 = null
                        attachedImageBitmap = null
                        Toast.makeText(context, "Attachment Error: ${state.message}", Toast.LENGTH_LONG).show()
                    }
                    else -> {
                        Log.d("InlineMinimalChatPanel", "[IMAGE_PICKER] Fallback state: $state")
                        attachedImageBase64 = null
                        attachedImageBitmap = null
                    }
                }
            }
        } else {
            Log.d("InlineMinimalChatPanel", "[IMAGE_PICKER] Fallback cancelled by user.")
        }
    }

    val appImagePickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            Log.d("InlineMinimalChatPanel", "[IMAGE_PICKER] Selected Uri: $uri. Processing asynchronously...")
            coroutineScope.launch {
                when (val state = com.example.tinyavatar.ImageAttachmentManager.processUri(context, uri)) {
                    is com.example.tinyavatar.AttachmentState.Success -> {
                        Log.i("InlineMinimalChatPanel", "[IMAGE_PICKER] Processed successfully.")
                        attachedVideoClip = null
                        attachedImageBase64 = state.base64
                        attachedImageBitmap = state.thumbnail
                    }
                    is com.example.tinyavatar.AttachmentState.Error -> {
                        Log.e("InlineMinimalChatPanel", "[IMAGE_PICKER] Processing failed: ${state.message}")
                        attachedImageBase64 = null
                        attachedImageBitmap = null
                        Toast.makeText(context, "Attachment Error: ${state.message}", Toast.LENGTH_LONG).show()
                    }
                    else -> {
                        Log.d("InlineMinimalChatPanel", "[IMAGE_PICKER] Idle/processing state.")
                        attachedImageBase64 = null
                        attachedImageBitmap = null
                    }
                }
            }
        } else {
            Log.d("InlineMinimalChatPanel", "[IMAGE_PICKER] Picker cancelled by user.")
        }
    }

    val speechRecognizerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == android.app.Activity.RESULT_OK && result.data != null) {
            val matches = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            if (!matches.isNullOrEmpty()) {
                Log.i("InlineMinimalChatPanel", "[VOICE] Recognized Speech text: ${matches[0]}")
                textInput = listOf(textInput.trim(), matches[0].trim()).filter { it.isNotEmpty() }.joinToString(" ")
            } else {
                Log.w("InlineMinimalChatPanel", "[VOICE] No speech results matches.")
            }
        } else {
            Log.d("InlineMinimalChatPanel", "[VOICE] Speech overlay closed or cancelled. Code: ${result.resultCode}")
        }
    }

    var previous by remember { mutableStateOf(chatHistory.lastOrNull()) }
    var arriving by remember { mutableStateOf<ChatMessage?>(null) }
    LaunchedEffect(chatHistory.lastOrNull(), isThinking) {
        val newest = chatHistory.lastOrNull() ?: return@LaunchedEffect
        if (newest != previous) arriving = newest
        previous = newest
        lazyListState.animateScrollToItem(chatHistory.lastIndex + if (isThinking) 1 else 0)
        kotlinx.coroutines.delay(450L)
        arriving = null
    }

    fun send() {
        if (isThinking || (textInput.isBlank() && attachedImageBase64 == null)) return
        val msg = textInput
        val imgToSend = attachedImageBase64
        val bmpToSend = attachedImageBitmap
        attachedVideoClip = null
        textInput = ""
        attachedImageBase64 = null
        attachedImageBitmap = null
        isThinking = true
        coroutineScope.launch {
            val savedImageUri = try {
                if (bmpToSend != null && !bmpToSend.isRecycled) {
                    com.example.tinyavatar.ImageStorageManager.saveBitmapToInternalStorage(context, bmpToSend)
                } else if (!imgToSend.isNullOrBlank()) {
                    com.example.tinyavatar.ImageStorageManager.saveBase64ToInternalStorage(context, imgToSend)
                } else null
            } catch (e: Exception) {
                Log.w("InlineMinimalChatPanel", "Failed to cache image to disk: ${e.message}")
                null
            }

            repository.addChatMessage(ChatMessage(isUser = true, text = msg, imageUri = savedImageUri?.toString(), imageBase64 = null))
            com.example.tinyavatar.GhostShellEngineHub.worldBlackboard.recordUserActivity("chat")
            com.example.tinyavatar.GhostShellEngineHub.worldBlackboard.emitEvent(
                type = "USER_CHAT",
                payload = mapOf("shellId" to profile.selectedShellId, "channel" to "app_chat"),
                salience = 0.85
            )
            val consciousness = com.example.tinyavatar.GhostShellEngineHub.getOrCreateConsciousness(profile.selectedShellId)
            consciousness.feed(
                com.example.tinyavatar.ConsciousnessPacket(
                    type = "USER_CHAT",
                    origin = com.example.tinyavatar.PerceptOrigin.EXTERNAL,
                    summary = "User chatted: ${msg.take(120)}",
                    salience = 0.86,
                    valenceDelta = 0.14,
                    arousalDelta = 0.08,
                    drivesDelta = mapOf("socialDrive" to 0.22, "curiosity" to 0.10)
                )
            )
            val consciousnessContext = consciousness.samplePromptContext().formatPromptBlock()
            val replyText = geminiBrain.talkToAvatar(
                userMessage = msg,
                companionLevel = 1,
                friendshipTier = profile.name,
                strength = 10,
                wisdom = 10,
                charisma = 10,
                historicConversation = chatHistory,
                base64Image = imgToSend,
                userName = profile.userName,
                userPriorities = profile.userPriorities,
                context = context,
                consciousnessContext = consciousnessContext
            )
            repository.addChatMessage(ChatMessage(isUser = false, text = replyText))
            onDialogueChange(replyText)
            isThinking = false
        }
    }

    Card(
        modifier = Modifier.fillMaxSize(),
        colors = CardDefaults.cardColors(containerColor = Color.Transparent)
    ) {
        Column(modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)) {
            val name = profile.name.substringBefore(" (")
            val currentShell = remember(profile.selectedShellId) {
                com.example.ui.components.CompanionShellRegistry.find(profile.selectedShellId)
            }
            val portrait = rememberShelldexBitmap(resolveShellAssetPreviewPath(currentShell))
            Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                if (portrait != null) Image(portrait, null, Modifier.size(40.dp))
                else com.ghostnshell.mobile.ShellMark(Modifier.size(40.dp))
                Text(name, color = theme.panelTextPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            }
            Box(modifier = Modifier.weight(1f)) {
                if (chatHistory.isEmpty()) {
                    Column(Modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterVertically)) {
                        com.ghostnshell.mobile.ShellPortrait(currentShell.id, name, portrait, theme == CompanionTheme.GOOGLE_LIGHT, compact = true)
                        Text("Hi, I’m $name", color = theme.panelTextPrimary, fontSize = 23.sp, fontWeight = FontWeight.Bold)
                        Text("Type a message or attach a photo.", color = theme.panelTextSecondary,
                            fontSize = 15.sp, textAlign = TextAlign.Center)
                    }
                } else {
                    LazyColumn(
                        state = lazyListState,
                        modifier = Modifier.fillMaxSize(),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        items(chatHistory) { msg ->
                            TerminalChatBubble(msg = msg, theme = theme, companionName = profile.name, fresh = msg === arriving)
                        }
                        if (isThinking) item {
                            com.ghostnshell.mobile.ThinkingLights(theme.accentColor, Modifier.padding(10.dp))
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Embedded 4s Video Clip Attachment Preview Banner (Zero Borders)
            if (attachedVideoClip != null) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 8.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(theme.accentColor.copy(alpha = 0.10f))
                        .padding(8.dp)
                ) {
                    CompanionVectorIcon(
                        name = "fps",
                        color = theme.accentColor,
                        size = 18.dp
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Clip preview (${attachedVideoClip!!.frameCount} keyframes)",
                            color = theme.panelTextPrimary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Ephemeral RAM buffer • Motion ${(attachedVideoClip!!.motionIntensity * 100).toInt()}%",
                            color = theme.panelTextSecondary.copy(alpha = 0.85f),
                            fontSize = 10.sp
                        )
                    }
                    Box(
                        modifier = Modifier
                            .size(24.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(theme.panelTextSecondary.copy(alpha = 0.15f))
                            .clickable {
                                attachedVideoClip = null
                                attachedImageBase64 = null
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        CompanionVectorIcon(
                            name = "close",
                            color = theme.panelTextPrimary,
                            size = 14.dp,
                            modifier = Modifier.semantics { contentDescription = "Remove video clip" }
                        )
                    }
                }
            }

            // Embedded Image Attachment Preview Card inside the App Chat Panel
            if (attachedImageBitmap != null) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 8.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(theme.panelTextSecondary.copy(alpha = 0.05f))
                        .padding(6.dp)
                ) {
                    Image(
                        bitmap = attachedImageBitmap!!.asImageBitmap(),
                        contentDescription = "Attached photo preview",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(48.dp)
                            .clip(RoundedCornerShape(6.dp))
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Image attached",
                            color = theme.panelTextPrimary,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Will be sent with next whisper",
                            color = theme.panelTextSecondary.copy(alpha = 0.8f),
                            fontSize = 11.sp
                        )
                    }
                    // Remove button
                    Box(
                        modifier = Modifier
                            .size(24.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(theme.panelTextSecondary.copy(alpha = 0.15f))
                            .clickable {
                                attachedImageBase64 = null
                                attachedImageBitmap = null
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        CompanionVectorIcon(
                            name = "close",
                            color = theme.panelTextPrimary,
                            size = 14.dp,
                            modifier = Modifier.semantics { contentDescription = "Remove image" }
                        )
                    }
                }
            }

            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp))
                .background(theme.panelBg).padding(5.dp), verticalAlignment = Alignment.CenterVertically) {
                    // Attach Image Button
                    Box(
                        modifier = Modifier
                            .size(48.dp)
                            .semantics { contentDescription = "Attach photo" }
                            .clip(RoundedCornerShape(6.dp))
                            .clickable {
                                try {
                                    appImagePickerLauncher.launch(
                                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                    )
                                } catch (e: Exception) {
                                    Log.e("InlineMinimalChatPanel", "PickVisualMedia launcher failed, launching GetContent fallback", e)
                                    try {
                                        appGetContentLauncher.launch("image/*")
                                    } catch (ex: Exception) {
                                        Log.e("InlineMinimalChatPanel", "GetContent legacy launcher also failed", ex)
                                        Toast.makeText(context, "No compatible photo picker found", Toast.LENGTH_SHORT).show()
                                    }
                                }
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        CompanionVectorIcon(
                            name = "attach",
                            color = theme.accentColor,
                            size = 22.dp
                        )
                    }



                    // Attach 4s RAM Video Clip Button
                    Box(
                        modifier = Modifier
                            .size(48.dp)
                            .semantics { contentDescription = "Attach screen clip" }
                            .clip(RoundedCornerShape(6.dp))
                            .clickable {
                                val registry = com.example.tinyavatar.GhostShellEngineHub.sensoryRegistry
                                try {
                                    val clip = registry.exportVideoClipForChat()
                                    attachedImageBitmap = null
                                    attachedVideoClip = clip
                                    attachedImageBase64 = clip.previewBase64
                                } catch (e: Exception) {
                                    Toast.makeText(context, e.message ?: "Record a clip before attaching a frame.", Toast.LENGTH_SHORT).show()
                                }
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        CompanionVectorIcon(
                            name = "fps",
                            color = theme.accentColor,
                            size = 22.dp
                        )
                    }



                BasicTextField(
                    value = textInput,
                    onValueChange = { textInput = it },
                    textStyle = TextStyle(color = theme.panelTextPrimary, fontSize = 16.sp),
                    cursorBrush = SolidColor(theme.panelTextPrimary),
                    modifier = Modifier.weight(1f).padding(vertical = 9.dp, horizontal = 5.dp),
                    maxLines = 4,
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
                    keyboardActions = KeyboardActions(onSend = { send() }),
                    decorationBox = { inner ->
                        Box {
                            if (textInput.isEmpty()) Text("Message", maxLines = 1, color = theme.panelTextSecondary, fontSize = 16.sp)
                            inner()
                        }
                    }
                )
                    // Voice Dictation Button (Microphone Intent)
                    Box(
                        modifier = Modifier
                            .size(48.dp)
                            .semantics { contentDescription = "Voice dictation" }
                            .clip(RoundedCornerShape(6.dp))
                            .clickable {
                                val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                                    putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                                    putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak to ${profile.name}")
                                }
                                try {
                                    speechRecognizerLauncher.launch(intent)
                                } catch (e: Exception) {
                                    Toast.makeText(context, "Voice typing not supported on this device", Toast.LENGTH_SHORT).show()
                                }
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        CompanionVectorIcon(
                            name = "mic",
                            color = theme.accentColor,
                            size = 22.dp
                        )
                    }



                    if (textInput.isNotBlank() || attachedImageBase64 != null || isThinking) Box(
                        modifier = Modifier
                            .size(48.dp)
                            .semantics { if (isThinking) contentDescription = "Stop" }
                            .clip(if (isThinking) RoundedCornerShape(8.dp) else CircleShape)
                            .background(
                                if (isThinking) Color(0xFF2B2C2F)
                                else if (textInput.isNotBlank() || attachedImageBase64 != null) theme.accentColor
                                else theme.accentColor.copy(alpha = 0.35f)
                            )
                            .clickable(enabled = (textInput.isNotBlank() || attachedImageBase64 != null) || isThinking) {
                                if (isThinking) {
                                    isThinking = false
                                    return@clickable
                                }
                                send()
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        if (isThinking) {
                            Box(
                                modifier = Modifier
                                    .size(10.dp)
                                    .clip(RoundedCornerShape(2.dp))
                                    .background(Color(0xFFEA4335))
                            )
                        } else {
                            AnimatedShellIcon(
                                imageVector = Icons.Rounded.ArrowUpward,
                                contentDescription = "Send",
                                tint = Color.White,
                                modifier = Modifier.size(23.dp)
                            )
                        }
                    }
                }
            }
        }
    }
