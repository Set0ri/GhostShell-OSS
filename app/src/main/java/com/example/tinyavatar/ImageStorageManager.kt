package com.example.tinyavatar

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.util.UUID

/**
 * High-performance disk-backed image attachment manager.
 * Offloads full-resolution screenshot payloads from SQLite to internal storage,
 * preventing SQLite 2MB CursorWindowAllocationException and memory bloat.
 */
object ImageStorageManager {

    private const val TAG = "ImageStorageManager"
    private const val ATTACHMENTS_DIR = "chat_attachments"

    fun getAttachmentsDir(context: Context): File {
        val dir = File(context.filesDir, ATTACHMENTS_DIR)
        if (!dir.exists()) {
            dir.mkdirs()
        }
        return dir
    }

    /**
     * Persist a Bitmap to disk as a compressed WebP/JPEG file.
     * Returns the file URI.
     */
    suspend fun saveBitmapToInternalStorage(
        context: Context,
        bitmap: Bitmap,
        quality: Int = 85
    ): Uri = withContext(Dispatchers.IO) {
        val dir = getAttachmentsDir(context)
        val file = File(dir, "attach_${UUID.randomUUID()}.jpg")
        FileOutputStream(file).use { out ->
            bitmap.compress(Bitmap.CompressFormat.JPEG, quality, out)
            out.flush()
        }
        Log.d(TAG, "Saved bitmap attachment to disk: ${file.absolutePath} (${file.length()} bytes)")
        Uri.fromFile(file)
    }

    /**
     * Persist a Base64-encoded image string to disk.
     * Returns the file URI.
     */
    suspend fun saveBase64ToInternalStorage(
        context: Context,
        base64String: String
    ): Uri = withContext(Dispatchers.IO) {
        val dir = getAttachmentsDir(context)
        val file = File(dir, "attach_${UUID.randomUUID()}.jpg")
        val cleanBase64 = if (base64String.contains(",")) {
            base64String.substringAfter(",")
        } else {
            base64String
        }
        val bytes = Base64.decode(cleanBase64, Base64.DEFAULT)
        FileOutputStream(file).use { out ->
            out.write(bytes)
            out.flush()
        }
        Log.d(TAG, "Saved base64 attachment to disk: ${file.absolutePath} (${file.length()} bytes)")
        Uri.fromFile(file)
    }

    /**
     * Safely load a Bitmap from disk with optional max dimension downsampling to prevent OOMs.
     */
    suspend fun loadBitmapFromUri(
        context: Context,
        uri: Uri,
        maxDimension: Int = 1024
    ): Bitmap? = withContext(Dispatchers.IO) {
        try {
            val file = if (uri.scheme == "file") {
                File(uri.path ?: return@withContext null)
            } else {
                File(context.filesDir, "$ATTACHMENTS_DIR/${File(uri.path ?: "").name}")
            }
            if (!file.exists()) return@withContext null

            // First decode bounds
            val options = BitmapFactory.Options().apply {
                inJustDecodeBounds = true
            }
            BitmapFactory.decodeFile(file.absolutePath, options)

            // Compute sample size
            var sampleSize = 1
            if (options.outHeight > maxDimension || options.outWidth > maxDimension) {
                val halfHeight = options.outHeight / 2
                val halfWidth = options.outWidth / 2
                while ((halfHeight / sampleSize) >= maxDimension && (halfWidth / sampleSize) >= maxDimension) {
                    sampleSize *= 2
                }
            }

            options.inJustDecodeBounds = false
            options.inSampleSize = sampleSize
            BitmapFactory.decodeFile(file.absolutePath, options)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to load bitmap from uri: $uri", e)
            null
        }
    }

    /**
     * Periodically prune old cached attachments to respect user disk storage.
     */
    suspend fun pruneOldAttachments(
        context: Context,
        maxAgeDays: Int = 14,
        maxTotalBytes: Long = 50 * 1024 * 1024L // 50 MB
    ) = withContext(Dispatchers.IO) {
        try {
            val dir = getAttachmentsDir(context)
            val files = dir.listFiles()?.toList() ?: return@withContext
            val cutoff = System.currentTimeMillis() - (maxAgeDays * 24 * 60 * 60 * 1000L)

            // Delete aged files
            files.filter { it.lastModified() < cutoff }.forEach {
                it.delete()
            }

            // Check remaining size
            val remaining = dir.listFiles()?.sortedBy { it.lastModified() } ?: return@withContext
            var totalSize = remaining.sumOf { it.length() }
            var idx = 0
            while (totalSize > maxTotalBytes && idx < remaining.size) {
                val toDelete = remaining[idx]
                totalSize -= toDelete.length()
                toDelete.delete()
                idx++
            }
        } catch (e: Exception) {
            Log.w(TAG, "Cache pruning encountered non-fatal error: ${e.message}")
        }
    }
}
