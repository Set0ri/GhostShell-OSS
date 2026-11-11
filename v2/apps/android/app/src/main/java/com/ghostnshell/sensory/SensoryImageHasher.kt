package com.ghostnshell.sensory

import android.graphics.Bitmap
import android.media.ImageReader
import java.io.ByteArrayOutputStream
import java.util.Base64

object SensoryImageHasher {

    fun acquireLatestBitmap(reader: ImageReader?): Bitmap? {
        if (reader == null) return null
        val image = runCatching { reader.acquireLatestImage() }.getOrNull() ?: return null
        return try {
            val plane = image.planes.firstOrNull() ?: return null
            val width = image.width
            val height = image.height
            val pixelStride = plane.pixelStride
            val rowStride = plane.rowStride
            val rowPadding = rowStride - pixelStride * width
            val padded = Bitmap.createBitmap(width + rowPadding / pixelStride, height, Bitmap.Config.ARGB_8888)
            padded.copyPixelsFromBuffer(plane.buffer)
            val cropped = Bitmap.createBitmap(padded, 0, 0, width, height)
            if (cropped !== padded) padded.recycle()
            cropped
        } catch (_: Throwable) {
            null
        } finally {
            runCatching { image.close() }
        }
    }

    fun bitmapToJpegBase64(bmp: Bitmap, quality: Int): String {
        val bos = ByteArrayOutputStream()
        bmp.compress(Bitmap.CompressFormat.JPEG, quality, bos)
        return Base64.getEncoder().encodeToString(bos.toByteArray())
    }

    fun computeDHash64FromBitmap(bmp: Bitmap): Long {
        val scaled = Bitmap.createScaledBitmap(bmp, 9, 8, true)
        val lum = IntArray(9 * 8)
        for (y in 0 until 8) {
            for (x in 0 until 9) {
                val px = scaled.getPixel(x, y)
                val r = (px shr 16) and 0xFF
                val g = (px shr 8) and 0xFF
                val b = px and 0xFF
                lum[y * 9 + x] = (r * 299 + g * 587 + b * 114) / 1000
            }
        }
        if (scaled !== bmp) scaled.recycle()
        return computeDHash64FromLuminance(lum)
    }

    fun computeDHash64FromLuminance(grid9x8: IntArray): Long {
        require(grid9x8.size >= 72) { "Expected 9x8 luminance grid" }
        var hash = 0L
        var bit = 0
        for (y in 0 until 8) {
            val rowOff = y * 9
            for (x in 0 until 8) {
                if (grid9x8[rowOff + x] < grid9x8[rowOff + x + 1]) {
                    hash = hash or (1L shl bit)
                }
                bit++
            }
        }
        return hash
    }

    fun hammingDistance64(a: Long, b: Long): Int =
        java.lang.Long.bitCount(a xor b)
}
