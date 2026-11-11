package com.example.tinyavatar

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream

/**
 * Strongly typed state machine for image attachments, adhering to "Project Svelte"
 * and "Project Butter" guidelines with robust error tracking and isolated state representation.
 */
sealed interface AttachmentState {
    object Idle : AttachmentState
    object Processing : AttachmentState
    data class Success(val base64: String, val thumbnail: Bitmap) : AttachmentState
    data class Error(val message: String, val throwable: Throwable? = null) : AttachmentState
}

object ImageAttachmentManager {
    private const val TAG = "ImageAttachmentManager"
    private const val TARGET_MAX_DIMENSION = 1024
    private const val THUMBNAIL_DIMENSION = 120

    /**
     * Highly optimized, asynchronous, memory-safe image loader and compressor.
     * Uses sub-sampling to decode large images with minimal memory footprint, preventing OutOfMemory errors,
     * and processes all compression / encoding on Dispatchers.IO to maintain 60/120 FPS UI buttery smoothness.
     */
    suspend fun processUri(context: Context, uri: Uri): AttachmentState = withContext(Dispatchers.IO) {
        Log.d(TAG, "[ATTACHMENT_START] Processing URI asynchronously: $uri")
        try {
            val contentResolver = context.contentResolver
            
            // 1. Decode bounds first to check raw dimensions without loading pixels into RAM
            val options = BitmapFactory.Options().apply {
                inJustDecodeBounds = true
            }
            contentResolver.openInputStream(uri).use { stream ->
                if (stream == null) {
                    Log.e(TAG, "Failed to open input stream for URI: $uri")
                    return@withContext AttachmentState.Error("Unable to read selected image source.")
                }
                BitmapFactory.decodeStream(stream, null, options)
            }

            val rawWidth = options.outWidth
            val rawHeight = options.outHeight
            Log.d(TAG, "[DIMENSIONS] Raw image size: ${rawWidth}x${rawHeight}")

            if (rawWidth <= 0 || rawHeight <= 0) {
                Log.e(TAG, "Invalid image dimensions decoded: ${rawWidth}x${rawHeight}")
                return@withContext AttachmentState.Error("Selected photo is empty or corrupted.")
            }

            // 2. Calculate optimal inSampleSize (sub-sampling factor)
            options.inSampleSize = calculateInSampleSize(options, TARGET_MAX_DIMENSION, TARGET_MAX_DIMENSION)
            options.inJustDecodeBounds = false
            Log.d(TAG, "[SUB_SAMPLING] Calculated inSampleSize: ${options.inSampleSize}")

            // 3. Decode the sub-sampled bitmap
            val sampledBitmap = contentResolver.openInputStream(uri).use { stream ->
                if (stream == null) {
                    return@withContext AttachmentState.Error("Unable to process image data.")
                }
                BitmapFactory.decodeStream(stream, null, options)
            }

            if (sampledBitmap == null) {
                Log.e(TAG, "Failed to decode sub-sampled bitmap from stream")
                return@withContext AttachmentState.Error("Unable to decode chosen photo.")
            }

            Log.d(TAG, "[DECODE_SUCCESS] Sub-sampled bitmap size: ${sampledBitmap.width}x${sampledBitmap.height}")

            // 4. Perform precise scaling to fit exactly within 1024px maximum if still larger
            val finalBitmap = if (sampledBitmap.width > TARGET_MAX_DIMENSION || sampledBitmap.height > TARGET_MAX_DIMENSION) {
                val ratio = sampledBitmap.width.toFloat() / sampledBitmap.height.toFloat()
                val (newWidth, newHeight) = if (ratio > 1) {
                    TARGET_MAX_DIMENSION to (TARGET_MAX_DIMENSION / ratio).toInt()
                } else {
                    (TARGET_MAX_DIMENSION * ratio).toInt() to TARGET_MAX_DIMENSION
                }
                Log.d(TAG, "[SCALING] Performing precise scale from ${sampledBitmap.width}x${sampledBitmap.height} to ${newWidth}x${newHeight}")
                val scaled = Bitmap.createScaledBitmap(sampledBitmap, newWidth, newHeight, true)
                if (scaled != sampledBitmap) {
                    sampledBitmap.recycle()
                }
                scaled
            } else {
                sampledBitmap
            }

            // 5. Generate high-fidelity lightweight thumbnail for instant visual feedback (Project Butter)
            val thumbWidth: Int
            val thumbHeight: Int
            val finalRatio = finalBitmap.width.toFloat() / finalBitmap.height.toFloat()
            if (finalRatio > 1) {
                thumbWidth = THUMBNAIL_DIMENSION
                thumbHeight = (THUMBNAIL_DIMENSION / finalRatio).toInt()
            } else {
                thumbWidth = (THUMBNAIL_DIMENSION * finalRatio).toInt()
                thumbHeight = THUMBNAIL_DIMENSION
            }
            Log.d(TAG, "[THUMBNAIL] Creating thumbnail: ${thumbWidth}x${thumbHeight}")
            val thumbnail = Bitmap.createScaledBitmap(finalBitmap, thumbWidth, thumbHeight, true)

            // 6. Compress and encode to Base64
            val outputStream = ByteArrayOutputStream()
            finalBitmap.compress(Bitmap.CompressFormat.JPEG, 75, outputStream)
            val compressedBytes = outputStream.toByteArray()
            
            // Clean up main bitmap to free memory immediately (Svelte)
            finalBitmap.recycle()
            
            val base64Str = Base64.encodeToString(compressedBytes, Base64.NO_WRAP)
            val fileSizeKb = compressedBytes.size / 1024.0
            Log.i(TAG, "[ATTACHMENT_SUCCESS] Processing finished. Payload Base64 size: ${base64Str.length} chars (~${String.format("%.1f", fileSizeKb)} KB)")

            AttachmentState.Success(base64Str, thumbnail)
        } catch (e: SecurityException) {
            Log.e(TAG, "SecurityException processing image attachment: ${e.message}", e)
            AttachmentState.Error("Permission denied: Unable to access the chosen file.", e)
        } catch (e: OutOfMemoryError) {
            Log.e(TAG, "OutOfMemoryError during bitmap processing", e)
            System.gc()
            AttachmentState.Error("Image is too large to process. Please select a smaller photo.", null)
        } catch (e: Exception) {
            Log.e(TAG, "Unexpected error processing image Uri: ${e.message}", e)
            AttachmentState.Error("Failed to import selected photo: ${e.localizedMessage}", e)
        }
    }

    /**
     * Calculates the largest power of 2 inSampleSize that keeps both dimensions
     * larger than or equal to the requested dimensions.
     */
    private fun calculateInSampleSize(options: BitmapFactory.Options, reqWidth: Int, reqHeight: Int): Int {
        val height = options.outHeight
        val width = options.outWidth
        var inSampleSize = 1

        if (height > reqHeight || width > reqWidth) {
            val halfHeight = height / 2
            val halfWidth = width / 2

            while (halfHeight / inSampleSize >= reqHeight && halfWidth / inSampleSize >= reqWidth) {
                inSampleSize *= 2
            }
        }
        return inSampleSize
    }
}
