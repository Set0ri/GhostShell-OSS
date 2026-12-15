package com.example.ui.components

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
import com.ghostnshell.mobile.messageArrival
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
    companionName: String = "Companion",
    fresh: Boolean = false,
) {
    val bubbleBg = if (msg.isUser) theme.accentColor.copy(alpha = .15f) else Color.Transparent
    val textColor = theme.panelTextPrimary
    val senderColor = theme.panelTextSecondary

    Column(
        horizontalAlignment = if (msg.isUser) Alignment.End else Alignment.Start,
        modifier = modifier
            .fillMaxWidth()
            .messageArrival(fresh, msg.isUser)
    ) {
        if (!msg.isUser) Text(
            text = companionName.substringBefore(" ("),
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold,
            color = senderColor,
            modifier = Modifier.padding(bottom = 4.dp, start = 4.dp, end = 4.dp)
        )
        Box(
            modifier = Modifier
                .clip(
                    RoundedCornerShape(
                        topStart = 20.dp,
                        topEnd = 20.dp,
                        bottomStart = if (msg.isUser) 12.dp else 2.dp,
                        bottomEnd = if (msg.isUser) 2.dp else 12.dp
                    )
                )
                .background(bubbleBg)
                .padding(horizontal = if (msg.isUser) 14.dp else 4.dp, vertical = 10.dp)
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
