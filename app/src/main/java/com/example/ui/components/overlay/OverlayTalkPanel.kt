package com.example.ui.components.overlay

import android.graphics.Bitmap
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.components.icons.CompanionVectorIcon

@Composable
private fun ComposerSubtleIconBtn(
    iconName: String,
    tint: Color,
    hoverBg: Color,
    isActive: Boolean = false,
    onClick: () -> Unit
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    Box(
        modifier = Modifier
            .size(26.dp)
            .clip(CircleShape)
            .background(
                when {
                    isActive -> tint.copy(alpha = 0.18f)
                    isPressed -> hoverBg
                    else -> Color.Transparent
                }
            )
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                onClick = onClick
            ),
        contentAlignment = Alignment.Center
    ) {
        CompanionVectorIcon(
            name = iconName,
            color = tint,
            size = 14.5.dp
        )
    }
}

/**
 * OverlayTalkPanel (Shell UI Rig L5 — Clean Borderless 288.dp Antigravity-Style Composer).
 *
 * 1:1 parity with `GhostNShell 2.0/apps/shell_ui_rig/public/js/components/talk_bar.js`:
 *  - Width `288.dp`, `0.80f` matte-velvet liquid glass (`theme.panelBg`), `18.dp` corner radius, zero borders
 *  - Zero top header bar
 *  - Auto-grow multi-line text field (`1..4` lines) preserving `chatInputText` draft across close/reopen
 *  - Bottom action row: `[+] [Model] ... [Mic] [Send/Stop]`
 */
@Composable
fun OverlayTalkPanel(
    chatInputText: String,
    onChatInputChange: (String) -> Unit,
    loadingBrainSpeech: Boolean,
    onSayClicked: () -> Unit,
    onMicClicked: () -> Unit,
    onAttachClicked: () -> Unit,
    attachedImageBitmap: Bitmap?,
    onRemoveAttachmentClicked: () -> Unit,
    onCloseClicked: (() -> Unit)? = null,
    modifier: Modifier = Modifier,
    theme: CompanionTheme = CompanionTheme.GOOGLE_DARK,
    characterName: String = "Companion",
    isVoiceListening: Boolean = false,
    replyContextAuthor: String? = null,
    replyContextText: String? = null,
    onClearReplyContext: (() -> Unit)? = null
) {
    val sendInteraction = remember { MutableInteractionSource() }
    val focusRequester = remember { FocusRequester() }
    val models = remember { listOf("Flash", "Pro", "Local") }
    var modelIdx by remember { mutableStateOf(0) }

    LaunchedEffect(Unit) {
        try {
            focusRequester.requestFocus()
        } catch (_: Exception) {}
    }

    val composerShape = RoundedCornerShape(18.dp)
    val canSend = (chatInputText.isNotBlank() || attachedImageBitmap != null) && !loadingBrainSpeech
    val firstName = characterName.trim().split(" ").firstOrNull()?.takeIf { it.isNotBlank() } ?: "Companion"

    Column(
        modifier = modifier
            .width(OverlayGeometry.TalkPanelWidth)
            .shadow(
                elevation = 12.dp,
                shape = composerShape,
                spotColor = Color.Black.copy(alpha = 0.36f)
            )
            .clip(composerShape)
            .background(theme.panelBg)
            .padding(horizontal = 11.dp, vertical = 9.dp)
    ) {
        // Optional attached image chip inside composer (zero borders)
        if (attachedImageBitmap != null) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .padding(bottom = 6.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(theme.trayHoverBg)
                    .padding(horizontal = 7.dp, vertical = 4.dp)
            ) {
                Image(
                    bitmap = attachedImageBitmap.asImageBitmap(),
                    contentDescription = "Attached media",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(20.dp)
                        .clip(RoundedCornerShape(5.dp))
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "Image attached",
                    color = theme.panelTextPrimary,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Medium
                )
                Spacer(modifier = Modifier.width(6.dp))
                Box(
                    modifier = Modifier
                        .size(16.dp)
                        .clip(CircleShape)
                        .background(theme.trayHoverBg)
                        .clickable { onRemoveAttachmentClicked() },
                    contentAlignment = Alignment.Center
                ) {
                    CompanionVectorIcon(
                        name = "close",
                        color = theme.panelTextSecondary,
                        size = 9.dp
                    )
                }
            }
        }

        // Auto-grow multi-line text field (zero top header bar)
        BasicTextField(
            value = chatInputText,
            onValueChange = onChatInputChange,
            textStyle = TextStyle(
                color = theme.panelTextPrimary,
                fontSize = 13.sp,
                lineHeight = 18.sp,
                fontWeight = FontWeight.Normal
            ),
            cursorBrush = SolidColor(theme.accentColor),
            singleLine = false,
            minLines = 1,
            maxLines = 4,
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
            keyboardActions = KeyboardActions(onSend = {
                if (canSend) {
                    onSayClicked()
                }
            }),
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 24.dp, max = 78.dp)
                .padding(horizontal = 2.dp, vertical = 2.dp)
                .focusRequester(focusRequester),
            decorationBox = { innerTextField ->
                Box(modifier = Modifier.fillMaxWidth()) {
                    if (chatInputText.isEmpty()) {
                        Text(
                            text = when {
                                isVoiceListening -> "Listening..."
                                loadingBrainSpeech -> "Thinking..."
                                else -> "Ask $firstName anything..."
                            },
                            color = theme.panelTextSecondary.copy(alpha = 0.72f),
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Normal,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    innerTextField()
                }
            }
        )

        Spacer(modifier = Modifier.height(6.dp))

        // Antigravity-style bottom action bar: [+] [Model] ... [Mic] [Send/Stop]
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(26.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            // [+] Attach button
            ComposerSubtleIconBtn(
                iconName = "plus",
                tint = theme.panelTextSecondary,
                hoverBg = theme.trayHoverBg,
                onClick = onAttachClicked
            )

            Spacer(modifier = Modifier.width(4.dp))

            // [Model] selector pill
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .height(22.dp)
                    .clip(CircleShape)
                    .background(theme.trayHoverBg)
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null
                    ) {
                        modelIdx = (modelIdx + 1) % models.size
                    }
                    .padding(horizontal = 8.dp)
            ) {
                CompanionVectorIcon(
                    name = "signature",
                    color = theme.accentColor,
                    size = 11.dp
                )
                Spacer(modifier = Modifier.width(4.dp))
                Text(
                    text = models[modelIdx],
                    color = theme.panelTextSecondary,
                    fontSize = 10.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1
                )
            }

            Spacer(modifier = Modifier.weight(1f))

            // [Mic] voice input button
            ComposerSubtleIconBtn(
                iconName = "mic",
                tint = if (isVoiceListening) Color(0xFFEF4444) else theme.panelTextSecondary,
                hoverBg = theme.trayHoverBg,
                isActive = isVoiceListening,
                onClick = onMicClicked
            )

            Spacer(modifier = Modifier.width(5.dp))

            // [Send / Stop] circular button
            val sendScale by animateFloatAsState(
                targetValue = if (canSend || loadingBrainSpeech) 1.0f else 0.92f,
                animationSpec = spring(
                    dampingRatio = Spring.DampingRatioMediumBouncy,
                    stiffness = Spring.StiffnessMediumLow
                ),
                label = "composer_send_scale"
            )

            Box(
                modifier = Modifier
                    .size(26.dp)
                    .scale(sendScale)
                    .clip(CircleShape)
                    .background(
                        when {
                            loadingBrainSpeech -> Color(0xFFEF4444).copy(alpha = 0.22f)
                            canSend -> theme.accentColor
                            else -> theme.trayHoverBg
                        }
                    )
                    .clickable(
                        enabled = canSend || loadingBrainSpeech,
                        interactionSource = sendInteraction,
                        indication = null,
                        onClick = onSayClicked
                    ),
                contentAlignment = Alignment.Center
            ) {
                if (loadingBrainSpeech) {
                    CompanionVectorIcon(
                        name = "stop",
                        color = Color(0xFFEF4444),
                        size = 12.dp
                    )
                } else {
                    CompanionVectorIcon(
                        name = "send",
                        color = if (canSend) Color.White else theme.panelTextSecondary.copy(alpha = 0.55f),
                        size = 13.dp
                    )
                }
            }
        }
    }
}

/**
 * Compact cadence bar retained for settings / diagnostics previews (zero borders, zero raw emojis).
 */
@Composable
fun OverlayBehaviorPillBar(
    currentCadence: String = "Bal",
    onCadenceSelected: (String) -> Unit,
    onTalkClicked: () -> Unit,
    modifier: Modifier = Modifier,
    theme: CompanionTheme = CompanionTheme.GOOGLE_DARK
) {
    val modes = listOf("Active", "Bal", "Chill", "Mute")

    Row(
        modifier = modifier
            .wrapContentWidth()
            .height(42.dp)
            .shadow(elevation = 10.dp, shape = CircleShape, spotColor = Color(0x33000000))
            .clip(CircleShape)
            .background(theme.panelBg)
            .padding(horizontal = 6.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(
            modifier = Modifier
                .clip(CircleShape)
                .background(theme.accentColor.copy(alpha = 0.14f))
                .clickable { onTalkClicked() }
                .padding(horizontal = 12.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            CompanionVectorIcon(
                name = "tray_talk",
                color = theme.accentColor,
                size = 14.dp
            )
            Spacer(modifier = Modifier.width(6.dp))
            Text(
                text = "Talk",
                color = theme.panelTextPrimary,
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold
            )
        }

        Spacer(modifier = Modifier.width(8.dp))

        Row(
            modifier = Modifier
                .clip(CircleShape)
                .background(Color.Black.copy(alpha = 0.20f))
                .padding(horizontal = 3.dp, vertical = 3.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            modes.forEach { mode ->
                val isSelected = mode.equals(currentCadence, ignoreCase = true)
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(if (isSelected) CompanionTheme.EmeraldBadgeColor else Color.Transparent)
                        .clickable { onCadenceSelected(mode) }
                        .padding(horizontal = 10.dp, vertical = 5.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = mode,
                        color = if (isSelected) Color.White else theme.panelTextSecondary,
                        fontSize = 12.sp,
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.SemiBold
                    )
                }
            }
        }
    }
}
