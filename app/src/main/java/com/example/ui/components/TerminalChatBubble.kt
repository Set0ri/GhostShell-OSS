package com.example.ui.components

import androidx.compose.animation.core.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import android.graphics.BitmapFactory
import android.util.Base64
import com.example.data.ChatMessage
import com.example.ui.components.overlay.CompanionTheme
import com.example.ui.theme.ActiveGold
import com.example.ui.theme.PrimaryText
import com.example.ui.theme.RoyalPurple

@Composable
fun TerminalChatBubble(
    msg: ChatMessage,
    theme: CompanionTheme,
    modifier: Modifier = Modifier,
    companionName: String = "Companion"
) {
    var isVisible by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        isVisible = true
    }

    // Organic scale-up bouncy spring (Project Butter)
    val scale by animateFloatAsState(
        targetValue = if (isVisible) 1f else 0.4f,
        animationSpec = spring(
            dampingRatio = 0.55f, // bouncy tactile pop
            stiffness = Spring.StiffnessMediumLow
        ),
        label = "BubbleScale"
    )

    val alpha by animateFloatAsState(
        targetValue = if (isVisible) 1f else 0f,
        animationSpec = tween(durationMillis = 320, easing = LinearOutSlowInEasing),
        label = "BubbleAlpha"
    )

    val bubbleBg = if (theme == CompanionTheme.GOOGLE_LIGHT) {
        if (msg.isUser) Color(0xFFE0F2FE) // High contrast clean pastel blue for light mode
        else Color(0xFFF3E8FF) // High contrast clean pastel violet for light mode
    } else {
        if (msg.isUser) Color(0x3064B5F6) // Premium frosted sky blue glass
        else Color(0x24BA68C8) // Premium frosted amethyst glass
    }

    val textColor = if (theme == CompanionTheme.GOOGLE_LIGHT) {
        if (msg.isUser) Color(0xFF0369A1) // High contrast dark sky blue text
        else Color(0xFF6B21A8) // High contrast dark violet text
    } else {
        if (msg.isUser) Color.White
        else PrimaryText
    }

    val senderColor = if (theme == CompanionTheme.GOOGLE_LIGHT) {
        if (msg.isUser) Color(0xFF025A87) // Deep slate blue
        else Color(0xFF581C87) // Deep dark purple
    } else {
        if (msg.isUser) ActiveGold
        else RoyalPurple
    }

    Column(
        horizontalAlignment = if (msg.isUser) Alignment.End else Alignment.Start,
        modifier = modifier
            .fillMaxWidth()
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
                this.alpha = alpha
                // Set transform pivot to bottom-left or bottom-right for more organic bubble rise
                transformOrigin = androidx.compose.ui.graphics.TransformOrigin(
                    pivotFractionX = if (msg.isUser) 1f else 0f,
                    pivotFractionY = 1f
                )
            }
    ) {
        Text(
            text = if (msg.isUser) "Master" else companionName,
            fontSize = 11.sp,
            fontWeight = FontWeight.Black,
            color = senderColor,
            modifier = Modifier.padding(bottom = 4.dp, start = 4.dp, end = 4.dp)
        )
        Box(
            modifier = Modifier
                .clip(
                    RoundedCornerShape(
                        topStart = 12.dp,
                        topEnd = 12.dp,
                        bottomStart = if (msg.isUser) 12.dp else 2.dp,
                        bottomEnd = if (msg.isUser) 2.dp else 12.dp
                    )
                )
                .background(bubbleBg)
                .padding(horizontal = 14.dp, vertical = 10.dp)
                .widthIn(max = 280.dp)
        ) {
            Column {
                val context = androidx.compose.ui.platform.LocalContext.current
                var imageBitmap by remember(msg.imageUri, msg.imageBase64) { mutableStateOf<androidx.compose.ui.graphics.ImageBitmap?>(null) }
                LaunchedEffect(msg.imageUri, msg.imageBase64) {
                    if (!msg.imageUri.isNullOrBlank()) {
                        val bmp = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                            try {
                                val uri = android.net.Uri.parse(msg.imageUri)
                                com.example.tinyavatar.ImageStorageManager.loadBitmapFromUri(context, uri, maxDimension = 512)
                            } catch (_: Exception) { null }
                        }
                        if (bmp != null) {
                            imageBitmap = bmp.asImageBitmap()
                        }
                    } else if (!msg.imageBase64.isNullOrBlank()) {
                        try {
                            val bytes = Base64.decode(msg.imageBase64, Base64.DEFAULT)
                            val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                            imageBitmap = bmp?.asImageBitmap()
                        } catch (_: Exception) { null }
                    }
                }
                if (imageBitmap != null) {
                    Image(
                        bitmap = imageBitmap!!,
                        contentDescription = "Message attached image",
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 140.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .padding(bottom = 6.dp),
                        contentScale = ContentScale.Crop
                    )
                }
                Text(
                    text = msg.text,
                    fontSize = 14.sp,
                    color = textColor,
                    fontWeight = FontWeight.Medium,
                    lineHeight = 19.sp
                )
            }
        }
    }
}
