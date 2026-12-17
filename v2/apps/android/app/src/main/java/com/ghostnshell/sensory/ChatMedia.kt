package com.ghostnshell.sensory

import com.ghostnshell.overlay.ScreenLedges
import android.content.ContentResolver
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import java.io.ByteArrayOutputStream
import java.util.Base64

internal data class ChatPhoto(val name: String, val jpeg: String, val thumbnail: Bitmap)

// A draft owns its photo. Never truncate a compressed file or put an unsent photo
// into the engine's shared media history.
internal fun readChatPhoto(resolver: ContentResolver, uri: Uri): ChatPhoto? = runCatching {
    val name = runCatching {
        resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
            if (it.moveToFirst()) it.getString(0) else null
        }
    }.getOrNull()?.take(80) ?: "Photo"
    val bitmap = if (Build.VERSION.SDK_INT >= 28) {
        ImageDecoder.decodeBitmap(ImageDecoder.createSource(resolver, uri)) { decoder, info, _ ->
            decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            val size = info.size
            val ratio = (1440f / maxOf(size.width, size.height)).coerceAtMost(1f)
            decoder.setTargetSize(maxOf(1, (size.width * ratio).toInt()), maxOf(1, (size.height * ratio).toInt()))
        }
    } else {
        val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) }
        val edge = maxOf(options.outWidth, options.outHeight)
        if (edge <= 0) return null
        options.inJustDecodeBounds = false
        while (edge / options.inSampleSize.coerceAtLeast(1) > 1440) options.inSampleSize = options.inSampleSize.coerceAtLeast(1) * 2
        resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) } ?: return null
    }
    val jpeg = encodeChatJpeg(bitmap)
    val scale = (120f / maxOf(bitmap.width, bitmap.height)).coerceAtMost(1f)
    val thumb = Bitmap.createScaledBitmap(bitmap, maxOf(1, (bitmap.width * scale).toInt()), maxOf(1, (bitmap.height * scale).toInt()), true)
    if (bitmap !== thumb) bitmap.recycle()
    ChatPhoto(name, jpeg, thumb)
}.getOrNull()

internal fun encodeChatJpeg(bitmap: Bitmap): String {
    val bytes = ByteArrayOutputStream()
    var current = bitmap
    while (true) {
        bytes.reset()
        check(current.compress(Bitmap.CompressFormat.JPEG, 82, bytes))
        if (bytes.size() <= 750_000) break
        val smaller = Bitmap.createScaledBitmap(current, maxOf(1, current.width / 2), maxOf(1, current.height / 2), true)
        if (current !== bitmap) current.recycle()
        current = smaller
    }
    if (current !== bitmap) current.recycle()
    return Base64.getEncoder().encodeToString(bytes.toByteArray())
}

// Projection is process-wide. Either surface can stop the session that owns it.
internal object ScreenShare {
    var owner by mutableStateOf<AndroidSensoryController?>(null)
        private set
    class Approval(val provider: String) {
        var next = 0L
        var nextLine = 0L
        var lastLine = ""
        var busy = false
        var frameNumber = -1L
    }
    var approval by mutableStateOf<Approval?>(null)
        private set
    var number = 0L
        private set
    fun approve(provider: String?) {
        approval = if (owner == null || provider.isNullOrBlank()) null else Approval(provider)
    }
    @Volatile var frame: String? = null
        private set
    fun start(controller: AndroidSensoryController) {
        if (controller !== owner) owner?.stopLiveScreenShare()
        approval = null
        frame = null
        ScreenLedges.clearShare()
        owner = controller
    }
    fun update(controller: AndroidSensoryController, jpeg: String) {
        if (controller === owner) { frame = jpeg; number++ }
    }
    fun stop(controller: AndroidSensoryController) {
        if (controller === owner) {
            approval = null
            frame = null
            ScreenLedges.clearShare()
            owner = null
        }
    }
}

internal fun chatParams(message: String, jpeg: String? = null, target: Int? = null): Map<String, Any?> = buildMap {
    put("message", message)
    if (target != null) put("companion_id", target)
    put("include_latest_visual", false)
    val image = jpeg ?: ScreenShare.frame
    if (!image.isNullOrEmpty() && (!message.startsWith("/") || message.substringBefore(" ") == "/vision")) {
        put("images", listOf(mapOf("mime_type" to "image/jpeg", "data_base64" to image)))
    }
}
