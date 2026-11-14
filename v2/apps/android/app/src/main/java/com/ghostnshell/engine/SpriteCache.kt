package com.ghostnshell.engine

import android.graphics.Bitmap
import android.util.LruCache
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.max

/**
 * GhostNShell 2.0 — Standalone 32MB LRU Bitmap & Compose ImageBitmap Cache (`SpriteCache.kt`)
 *
 * Provides a bounded 32MB in-memory LRU cache for character sprite cels, turnaround sheets,
 * and animation strips across all Compose UI screens and overlay renderers.
 * Replaces legacy unbounded memory atlas maps and enforces strict byte accounting.
 */
object SpriteCache {
    private const val MAX_CACHE_KB = 32 * 1024 // 32 MB

    private val bitmapLru = object : LruCache<String, Bitmap>(MAX_CACHE_KB) {
        override fun sizeOf(key: String, value: Bitmap): Int =
            max(1, value.allocationByteCount / 1024)

        override fun entryRemoved(evicted: Boolean, key: String, oldValue: Bitmap, newValue: Bitmap?) {
            imageBitmapCache.remove(key)
        }
    }

    private val imageBitmapCache = ConcurrentHashMap<String, ImageBitmap>()

    fun get(key: String): Bitmap? = synchronized(bitmapLru) { bitmapLru.get(key) }

    fun getImageBitmap(key: String): ImageBitmap? {
        imageBitmapCache[key]?.let { return it }
        val bmp = get(key) ?: return null
        val img = bmp.asImageBitmap()
        imageBitmapCache[key] = img
        return img
    }

    fun put(key: String, bitmap: Bitmap) {
        synchronized(bitmapLru) { bitmapLru.put(key, bitmap) }
    }

    fun contains(key: String): Boolean = synchronized(bitmapLru) { bitmapLru.get(key) != null }

    fun sizeKb(): Int = synchronized(bitmapLru) { bitmapLru.size() }

    fun maxSizeKb(): Int = MAX_CACHE_KB

    fun evictAll() {
        synchronized(bitmapLru) { bitmapLru.evictAll() }
        imageBitmapCache.clear()
    }
}
