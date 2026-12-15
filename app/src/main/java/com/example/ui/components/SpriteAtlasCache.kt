package com.example.ui.components

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.Collections
import java.util.concurrent.ConcurrentHashMap

/**
 * SpriteBounds
 * Represents the tight, non-transparent bounding box for a sprite animation cell.
 */
data class SpriteBounds(val x: Int, val y: Int, val width: Int, val height: Int)

/**
 * SpriteAtlasCache
 * High-performance texture atlas & frame bounds cache.
 *
 * Pre-indexes bounding boxes and caches native [ImageBitmap] instances to eliminate:
 * - CPU stalls from per-frame `bitmap.getPixel()` scanning on the UI thread
 * - GC pressure from repeated `Bitmap.asImageBitmap()` wrapper allocations
 */
object SpriteAtlasCache {
    private val pngBitmapCache = ConcurrentHashMap<String, Bitmap>()
    private val pngImageBitmapCache = ConcurrentHashMap<String, ImageBitmap>()

    private val sheetBitmapCache = ConcurrentHashMap<String, Bitmap>()
    private val sheetImageBitmapCache = ConcurrentHashMap<String, ImageBitmap>()

    private val boundsCache = ConcurrentHashMap<String, SpriteBounds>()

    /**
     * Retrieves or decodes a sprite sheet bitmap, caching both raw Bitmap and Compose ImageBitmap.
     */
    fun getSpriteSheet(context: Context, assetDirectory: String): Pair<Bitmap, ImageBitmap>? {
        val key = CharacterAssets.directory(assetDirectory)
        val existingBitmap = sheetBitmapCache[key]
        val existingImageBitmap = sheetImageBitmapCache[key]
        if (existingBitmap != null && existingImageBitmap != null) {
            return Pair(existingBitmap, existingImageBitmap)
        }

        val candidates = listOf(
            "characters/$key/Luffy_shell_1k.png",
            "characters/$key/ZeroTwo_shell_1k.png",
            "characters/$key/Antigravity_shell_1k.png",
            "characters/$key/Gojo_shell_1k.png",
            "characters/$key/Roz_shell_1k.png",
            "characters/$key/Jennie_shell_1k.png",
            "characters/$key/Lisa_shell_1k.png",
            "characters/$key/Pip_shell_1k.png",
            "characters/$key/Chopper_shell_1k.png",
            "characters/$key/Nami_shell_1k.png",
            "characters/$key/Sanji_shell_1k.png",
            "characters/$key/Usopp_shell_1k.png",
            "characters/$key/Franky_shell_1k.png",
            "characters/$key/Brook_shell_1k.png",
            "characters/$key/Jinbe_shell_1k.png",
            "characters/$key/Hinata_shell_1k.png",
            "characters/$key/Sora_shell_1k.png",
            "characters/$key/Cyra_shell_1k.png",
            "characters/$key/Viper_shell_1k.png",
            "characters/$key/spritesheet.png",
            "characters/$key/Knight_shell_1k.png",
            "characters/$key/Antigravity_ta_24fps_shell_1k.png",
            "characters/$key/Luffy_24fps_shell_1k.png",
            "characters/$key/Luffy_gear5_24fps_shell_1k.png",
            "characters/$key/Rei_ayanami_24fps_shell_1k.png",
            "characters/$key/Antigravity_witch_24fps_shell_1k.png",
            "characters/$key/Raven_24fps_shell_1k.png",
            "characters/$key/Kallen_24fps_shell_1k.png",
            "characters/$key/Cc_24fps_shell_1k.png",
            "characters/$key/Zero_lelouch_24fps_shell_1k.png",
            "characters/$key/Yor_forger_24fps_shell_1k.png",
            "characters/$key/Lucy_24fps_shell_1k.png",
            "characters/$key/Lucy_lounge_12fps_shell_1k.png",
            "characters/$key/Yoruichi_24fps_shell_1k.png",
            "characters/$key/Zero_two_plugsuit_12fps_shell_1k.png",
            "characters/$key/sheet.png"
        )
        var bitmap: Bitmap? = null
        for (path in candidates) {
            try {
                CharacterAssets.open(context.assets, path).use { stream ->
                    bitmap = BitmapFactory.decodeStream(stream)
                }
                if (bitmap != null) break
            } catch (_: Exception) {}
        }
        val resolved = bitmap ?: return null

        val imageBitmap = resolved.asImageBitmap()
        sheetBitmapCache[key] = resolved
        sheetImageBitmapCache[key] = imageBitmap
        return Pair(resolved, imageBitmap)
    }

    /**
     * Retrieves or decodes a standalone PNG frame bitmap, caching both raw Bitmap and Compose ImageBitmap.
     */
    fun getAssetBitmap(context: Context, assetDirectory: String, filename: String): Pair<Bitmap, ImageBitmap>? {
        val dir = CharacterAssets.directory(assetDirectory)
        val key = "$dir/$filename"
        val existingBitmap = pngBitmapCache[key]
        val existingImageBitmap = pngImageBitmapCache[key]
        if (existingBitmap != null && existingImageBitmap != null) {
            return Pair(existingBitmap, existingImageBitmap)
        }

        var bitmap: Bitmap? = null
        try {
            CharacterAssets.open(context.assets, "characters/$dir/$filename").use { stream ->
                bitmap = BitmapFactory.decodeStream(stream)
            }
        } catch (_: Exception) {
            // Knight has its own vector renderer when no optional bitmap is installed.
            if (dir != "aria" && dir != "knight") {
                try {
                    context.assets.open("characters/aria/$filename").use { stream ->
                        bitmap = BitmapFactory.decodeStream(stream)
                    }
                } catch (_: Exception) {}
            }
        }
        val resolved = bitmap ?: return null

        val imageBitmap = resolved.asImageBitmap()
        pngBitmapCache[key] = resolved
        pngImageBitmapCache[key] = imageBitmap
        return Pair(resolved, imageBitmap)
    }

    /**
     * Retrieves cached sprite frame bounds or computes them with fast boundary detection.
     */
    fun getSpriteBounds(
        bitmap: Bitmap,
        cellX: Int,
        cellY: Int,
        cellW: Int,
        cellH: Int,
        cacheKey: String
    ): SpriteBounds {
        return boundsCache.getOrPut(cacheKey) {
            computeSpriteBounds(bitmap, cellX, cellY, cellW, cellH)
        }
    }

    /**
     * Asynchronously pre-warms all frame bounds for a sprite sheet on a background IO thread.
     */
    suspend fun preloadSheetBounds(
        bitmap: Bitmap,
        shellId: String,
        cols: Int,
        rows: Int
    ) = withContext(Dispatchers.Default) {
        val frameWidthFloat = bitmap.width.toFloat() / cols
        val frameHeightFloat = bitmap.height.toFloat() / rows
        val frameWidth = frameWidthFloat.toInt()
        val frameHeight = frameHeightFloat.toInt()
        val totalFrames = cols * rows

        for (index in 0 until totalFrames) {
            val cacheKey = "${shellId}_$index"
            if (boundsCache.containsKey(cacheKey)) continue

            val col = index % cols
            val row = index / cols
            val x = (col * frameWidthFloat).toInt().coerceIn(0, bitmap.width - frameWidth)
            val y = (row * frameHeightFloat).toInt().coerceIn(0, bitmap.height - frameHeight)

            val bounds = computeSpriteBounds(bitmap, x, y, frameWidth, frameHeight)
            boundsCache[cacheKey] = bounds
        }
    }

    private fun computeSpriteBounds(
        bitmap: Bitmap,
        cellX: Int,
        cellY: Int,
        cellW: Int,
        cellH: Int
    ): SpriteBounds {
        var minX = cellW
        var maxX = -1
        var minY = cellH
        var maxY = -1

        for (y in 0 until cellH) {
            val py = cellY + y
            if (py >= bitmap.height) continue
            for (x in 0 until cellW) {
                val px = cellX + x
                if (px >= bitmap.width) continue
                val pixel = bitmap.getPixel(px, py)
                val alpha = (pixel ushr 24) and 0xff
                if (alpha > 20) {
                    if (x < minX) minX = x
                    if (x > maxX) maxX = x
                    if (y < minY) minY = y
                    if (y > maxY) maxY = y
                }
            }
        }

        return if (minX <= maxX && minY <= maxY) {
            val width = maxX - minX + 1
            val height = maxY - minY + 1
            SpriteBounds(minX, minY, width, height)
        } else {
            SpriteBounds(0, 0, cellW, cellH)
        }
    }

    /**
     * Loads `characters/<dir>/sheets/<action>_strip.png` produced by the strip locomotion
     * pipeline (tools/build_strip_locomotion.py): one row of square cells, native facing LEFT.
     * Unlike [getAssetBitmap] there is NO fallback to another character; missing strips are
     * negative-cached so the lookup costs nothing on later frames.
     */
    fun getLocomotionStrip(context: Context, assetDirectory: String, action: String): LocomotionStrip? {
        val key = "${CharacterAssets.directory(assetDirectory)}/sheets/${action}_strip.png"
        stripCache[key]?.let { return it }
        if (key in missingStrips) return null
        val bitmap = try {
            CharacterAssets.open(context.assets, "characters/$key").use { BitmapFactory.decodeStream(it) }
        } catch (_: Exception) {
            null
        }
        if (bitmap == null || bitmap.height <= 0 || bitmap.width < bitmap.height) {
            missingStrips.add(key)
            return null
        }
        val strip = LocomotionStrip(bitmap.asImageBitmap(), bitmap.height, bitmap.width / bitmap.height)
        stripCache[key] = strip
        return strip
    }

    /**
     * Loads GPU-safe 3x8 segmented 24fps strips (`sheets/<action>_strip_part1..3.png`, each
     * `2048x256` = 8 cells of 256px, staying well below `GL_MAX_TEXTURE_SIZE = 4096` on all
     * mobile GPUs). Returns `null` when a character only ships a single `sheets/<action>_strip.png`.
     */
    fun getSegmented24FpsStrips(context: Context, assetDirectory: String, action: String): List<LocomotionStrip>? {
        val baseKey = "${CharacterAssets.directory(assetDirectory)}/sheets/${action}_strip_parts"
        segmentedStripCache[baseKey]?.let { return it }
        if (baseKey in missingSegmentedStrips) return null

        val parts = ArrayList<LocomotionStrip>(3)
        for (partIdx in 1..3) {
            val relPath = "characters/${CharacterAssets.directory(assetDirectory)}/sheets/${action}_strip_part$partIdx.png"
            val bitmap = try {
                CharacterAssets.open(context.assets, relPath).use { BitmapFactory.decodeStream(it) }
            } catch (_: Exception) {
                null
            }
            if (bitmap == null || bitmap.height <= 0 || bitmap.width < bitmap.height) {
                missingSegmentedStrips.add(baseKey)
                return null
            }
            parts.add(LocomotionStrip(bitmap.asImageBitmap(), bitmap.height, bitmap.width / bitmap.height))
        }
        segmentedStripCache[baseKey] = parts
        return parts
    }

    fun clear() {
        pngBitmapCache.clear()
        pngImageBitmapCache.clear()
        sheetBitmapCache.clear()
        sheetImageBitmapCache.clear()
        boundsCache.clear()
        stripCache.clear()
        missingStrips.clear()
        segmentedStripCache.clear()
        missingSegmentedStrips.clear()
    }

    internal const val MAX_CACHED_STRIPS = 16

    private fun <V> createBoundedLruMap(maxEntries: Int): MutableMap<String, V> =
        Collections.synchronizedMap(
            object : LinkedHashMap<String, V>(maxEntries + 8, 0.75f, true) {
                override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, V>?): Boolean =
                    size > maxEntries
            }
        )

    internal fun cachedStripCount(): Int = stripCache.size
    internal fun cachedSegmentedStripCount(): Int = segmentedStripCache.size

    internal fun putStripForTest(key: String, strip: LocomotionStrip) {
        stripCache[key] = strip
    }

    internal fun putSegmentedStripForTest(key: String, parts: List<LocomotionStrip>) {
        segmentedStripCache[key] = parts
    }

    private val stripCache: MutableMap<String, LocomotionStrip> = createBoundedLruMap(MAX_CACHED_STRIPS)
    private val missingStrips: MutableSet<String> = ConcurrentHashMap.newKeySet()
    private val segmentedStripCache: MutableMap<String, List<LocomotionStrip>> = createBoundedLruMap(MAX_CACHED_STRIPS)
    private val missingSegmentedStrips: MutableSet<String> = ConcurrentHashMap.newKeySet()
}

/**
 * A decoded 1xN locomotion strip: [frameCount] square cells of [cellSize] px. Cells use the
 * same 256px idle-normalized canvas as the shell's other frames, so drawing a full cell into
 * the avatar box keeps idle and walk at the same on-screen size.
 */
data class LocomotionStrip(val image: ImageBitmap, val cellSize: Int, val frameCount: Int)
