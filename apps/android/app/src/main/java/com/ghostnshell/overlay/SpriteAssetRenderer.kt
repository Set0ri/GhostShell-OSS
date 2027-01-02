package com.ghostnshell.overlay

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.Movie
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.drawable.AnimatedImageDrawable
import android.graphics.drawable.Drawable
import android.os.Build
import android.util.LruCache
import com.ghostnshell.engine.JsonCodec
import com.ghostnshell.engine.ShellCatalogData
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.numDouble
import com.ghostnshell.engine.str
import java.io.File
import java.nio.ByteBuffer
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.sin

data class ParsedAssetHook(
    val actionId: String,
    val auraArgb: Int?,
    val shadowScale: Float,
    val springImpulse: Float,
)

/**
 * Real Sprite & Procedural Vector Rig Renderer (`SpriteAssetRenderer.kt`).
 * Zero asset duplication: streams directly from `context.assets` (`assets.srcDirs`)
 * and `<filesDir>/studio_shells/<shell_id>/` for user-compiled Studio shells,
 * bounded by a 24 MB `LruCache` with `inSampleSize` downsampling.
 */
class SpriteAssetRenderer(private val context: Context) {

    private val bitmapCache = object : LruCache<String, Bitmap>(32 * 1024) {
        override fun sizeOf(key: String, value: Bitmap): Int = max(1, value.allocationByteCount / 1024)
    }
    private val missingPaths = ConcurrentHashMap.newKeySet<String>()
    // A long-running service can visit hundreds of actions. Bound native
    // decoder lifetimes as well as the existing bitmap cache.
    private val animDrawableCache = object : LruCache<String, Drawable>(12) {
        override fun entryRemoved(evicted: Boolean, key: String, oldValue: Drawable, newValue: Drawable?) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && oldValue is AnimatedImageDrawable) {
                oldValue.stop()
            }
        }
    }
    @Suppress("DEPRECATION")
    private val movieCache = LruCache<String, Movie>(12)

    internal fun releaseAnimations() {
        animDrawableCache.evictAll()
        movieCache.evictAll()
    }

    private val hookCache = ConcurrentHashMap<String, ParsedAssetHook>()

    private val bmpPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val rigStroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 3f }
    private val rigFill = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val dstRect = Rect()
    private val srcRect = Rect()

    fun resolveHook(shellId: String, actionName: String): ParsedAssetHook? {
        val key = "$shellId:$actionName"
        hookCache[key]?.let { return it }
        val candidates = listOf(
            "recipes/$actionName/$actionName.hook.json",
            "characters/$shellId/$actionName.hook.json",
            "characters/$shellId/walk.hook.json",
        )
        for (path in candidates) {
            val bytes = readAssetBytes(path) ?: continue
            val obj = runCatching { JsonCodec.parseObject(bytes.decodeToString()) }.getOrNull() ?: continue
            val colArr = obj.arr("aura_color_override")
            val argb = if (colArr != null && colArr.size >= 4) {
                val r = (((colArr[0] as? Number)?.toFloat() ?: 1f) * 255f).toInt().coerceIn(0, 255)
                val g = (((colArr[1] as? Number)?.toFloat() ?: 1f) * 255f).toInt().coerceIn(0, 255)
                val b = (((colArr[2] as? Number)?.toFloat() ?: 1f) * 255f).toInt().coerceIn(0, 255)
                val a = (((colArr[3] as? Number)?.toFloat() ?: 0.5f) * 255f).toInt().coerceIn(0, 255)
                Color.argb(a, r, g, b)
            } else null
            val parsed = ParsedAssetHook(
                actionId = obj.str("action_id", actionName),
                auraArgb = argb,
                shadowScale = obj.numDouble("contact_shadow_scale", 1.0).toFloat(),
                springImpulse = obj.numDouble("spring_impulse", 0.12).toFloat(),
            )
            hookCache[key] = parsed
            return parsed
        }
        return null
    }

    fun loadPreviewBitmap(shellId: String): Bitmap? {
        val norm = ShellCatalogData.normalizeShellId(shellId)
        if (norm in com.ghostnshell.mobile.evolvingIds) {
            com.ghostnshell.mobile.MobileGrowth.get(context).path(norm)?.let { return loadAssetBitmap(it) }
        }
        loadStudioFrame(shellId, 0, maxDimPx = 384)?.let { return it }
        val dirs = candidateDirs(norm)
        for (dir in dirs) {
            for (name in listOf("preview.png", "idle.png", "shime1.png", "$dir.png")) {
                loadAssetBitmap("characters/$dir/$name", maxDimPx = 384)?.let { return it }
            }
            for (stripPath in listOf("characters/$dir/sheets/idle_strip_part1.png", "characters/$dir/sheets/idle_strip.png", "characters/$dir/idle_strip.png")) {
                val strip = loadStripBitmap(stripPath) ?: continue
                if (strip.height > 0 && strip.width >= strip.height) {
                    val cropKey = "preview_crop:$stripPath"
                    bitmapCache.get(cropKey)?.takeIf { !it.isRecycled }?.let { return it }
                    val frameW = strip.height.coerceAtMost(strip.width)
                    val cropped = runCatching { Bitmap.createBitmap(strip, 0, 0, frameW, strip.height) }.getOrNull()
                    if (cropped != null) {
                        bitmapCache.put(cropKey, cropped)
                        return cropped
                    }
                }
            }
        }
        val rigKey = "preview_rig:$norm"
        bitmapCache.get(rigKey)?.takeIf { !it.isRecycled }?.let { return it }
        return runCatching {
            val out = Bitmap.createBitmap(128, 128, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(out)
            canvas.translate(64f, 120f)
            drawCompanionSprite(canvas, shellId, "Stand", 0, 0, 52f, 0L)
            bitmapCache.put(rigKey, out)
            out
        }.getOrNull()
    }

    fun drawCompanionSprite(
        canvas: Canvas,
        shellId: String,
        actionName: String,
        locomotionState: Int,
        frameTick: Int,
        halfSizePx: Float,
        nowMs: Long,
    ) {
        val norm = ShellCatalogData.normalizeShellId(shellId)
        val half = halfSizePx.toInt().coerceAtLeast(28)
        dstRect.set(-half, -half * 2, half, 0)

        // 1. Custom Studio / Composable Store compiled frames in filesDir/studio_shells/<id>/
        val studioBmp = loadStudioFrame(shellId, frameTick)
        if (studioBmp != null) {
            canvas.drawBitmap(studioBmp, null, dstRect, bmpPaint)
            if (actionName.equals("eat_popcorn", true)) drawPopcornProp(canvas, half, nowMs, frameTick)
            return
        }

        // 2. Procedural Vector Rigs (`cosmic_singularity`, `custom_holo_core`, `vector_knight`)
        if (norm == "cosmic_singularity" || norm == "custom_holo_core" || norm == "vector_knight") {
            drawProceduralVectorRig(canvas, norm, half.toFloat(), nowMs)
            if (actionName.equals("eat_popcorn", true)) drawPopcornProp(canvas, half, nowMs, frameTick)
            return
        }

        val actionDef = ShellCatalogData.getAllActionsForShell(norm).firstOrNull { it.id.equals(actionName, true) }
        val spriteKey = resolveSpriteKey(actionName, locomotionState, actionDef?.spriteKey)
        if (norm in com.ghostnshell.mobile.evolvingIds) {
            val growth = com.ghostnshell.mobile.MobileGrowth.get(context)
            val action = actionName.lowercase().takeIf { it in growth.actions } ?: spriteKey
            val clip = growth.path(norm, action)
            if (clip != null && drawAnimatedGifAsset(canvas,clip,dstRect,nowMs)) return
            if (drawAnimatedGifAsset(canvas,checkNotNull(growth.path(norm)),dstRect,nowMs)) return
        }
        val dirs = candidateDirs(norm)

        // 3. GPU-Safe 3x8 Segmented 24fps PNG Strips (`sheets/<key>_strip_part1..3.png`) & 1xN Horizontal Strips
        val stripKeys = linkedSetOf(actionName.lowercase(), spriteKey.lowercase(), "idle")
        for (dir in dirs) {
            for (sKey in stripKeys) {
                if (drawSegmented24fpsStrip(canvas, dir, sKey, dstRect, nowMs)) {
                    if (actionName.equals("eat_popcorn", true)) drawPopcornProp(canvas, half, nowMs, frameTick)
                    return
                }
                if (drawHorizontalStripAsset(canvas, "characters/$dir/sheets/${sKey}_strip.png", dstRect, nowMs)) {
                    if (actionName.equals("eat_popcorn", true)) drawPopcornProp(canvas, half, nowMs, frameTick)
                    return
                }
                if (drawHorizontalStripAsset(canvas, "characters/$dir/${sKey}_strip.png", dstRect, nowMs)) {
                    if (actionName.equals("eat_popcorn", true)) drawPopcornProp(canvas, half, nowMs, frameTick)
                    return
                }
            }
        }

        // 4. Animated GIF (`AnimatedImageDrawable` on API 28+, `Movie` on API 26-27)
        for (dir in dirs) {
            val gifCandidates = listOf("${actionName.lowercase()}.gif", "$spriteKey.gif", "idle.gif")
            for (gif in gifCandidates) {
                if (drawAnimatedGifAsset(canvas, "characters/$dir/$gif", dstRect, nowMs)) {
                    if (norm == "knight") drawKnightCrestOverlay(canvas, half.toFloat(), nowMs)
                    if (actionName.equals("eat_popcorn", true)) drawPopcornProp(canvas, half, nowMs, frameTick)
                    return
                }
            }
        }

        // 5. Shimeji PNG frame sequence (`shime1..48.png`) or static PNG fallback
        val shimeFrames = actionDef?.shimeFrames ?: listOf(1, 2, 3)
        val pickedShime = shimeFrames[(frameTick / 6).mod(shimeFrames.size)]
        for (dir in dirs) {
            val pngCandidates = listOf("shime$pickedShime.png", "$spriteKey.png", "idle.png", "preview.png", "shime1.png")
            for (png in pngCandidates) {
                val bmp = loadAssetBitmap("characters/$dir/$png")
                if (bmp != null) {
                    canvas.drawBitmap(bmp, null, dstRect, bmpPaint)
                    if (actionName.equals("eat_popcorn", true)) drawPopcornProp(canvas, half, nowMs, frameTick)
                    return
                }
            }
        }

        // 6. Fallback geometric vector rig so rendering never blanks
        drawProceduralVectorRig(canvas, norm, half.toFloat(), nowMs)
    }

    private fun drawSegmented24fpsStrip(
        canvas: Canvas,
        dir: String,
        stripKey: String,
        bounds: Rect,
        nowMs: Long,
    ): Boolean {
        val part1Probe = "characters/$dir/sheets/${stripKey}_strip_part1.png"
        if (missingPaths.contains(part1Probe)) return false
        val (partIndexOneBased, subFrameZeroBased) = resolveSegmented24fpsFrame(nowMs, totalParts = 3, framesPerPart = 8)
        val partPath = "characters/$dir/sheets/${stripKey}_strip_part$partIndexOneBased.png"
        val partBmp = loadStripBitmap(partPath) ?: run {
            if (partIndexOneBased == 1) missingPaths.add(part1Probe)
            loadStripBitmap(part1Probe) ?: run { missingPaths.add(part1Probe); return false }
        }
        val frameH = partBmp.height.coerceAtLeast(1)
        val framesInPart = (partBmp.width / frameH).coerceAtLeast(1)
        val safeSub = subFrameZeroBased.mod(framesInPart)
        srcRect.set(safeSub * frameH, 0, (safeSub + 1) * frameH, frameH)
        canvas.drawBitmap(partBmp, srcRect, bounds, bmpPaint)
        return true
    }

    private fun resolveStripPlaybackFps(assetPath: String, frameCount: Int, explicitFps: Int = 0): Int {
        if (explicitFps > 0) return explicitFps.coerceIn(4, 60)
        val lower = assetPath.lowercase()
        if ("8fps" in lower) return 8
        if ("12fps" in lower) return 12
        if (frameCount in 2..12) return 12
        return 24
    }

    private fun drawHorizontalStripAsset(
        canvas: Canvas,
        assetPath: String,
        bounds: Rect,
        nowMs: Long,
        fps: Int = 0,
    ): Boolean {
        val bmp = loadStripBitmap(assetPath) ?: return false
        val frameH = bmp.height.coerceAtLeast(1)
        val count = (bmp.width / frameH).coerceAtLeast(1)
        if (count <= 1) return false
        val effFps = resolveStripPlaybackFps(assetPath, count, fps)
        val stepMs = (1000L / effFps.coerceIn(1, 60)).coerceAtLeast(16L)
        val idx = ((nowMs / stepMs).mod(count.toLong())).toInt()
        srcRect.set(idx * frameH, 0, (idx + 1) * frameH, frameH)
        canvas.drawBitmap(bmp, srcRect, bounds, bmpPaint)
        return true
    }

    private fun drawKnightCrestOverlay(canvas: Canvas, half: Float, nowMs: Long) {
        val pulse = 0.5f + 0.5f * sin(nowMs / 260.0).toFloat()
        rigStroke.color = Color.argb((90 + 90 * pulse).toInt(), 56, 189, 248)
        canvas.drawCircle(0f, -half * 1.85f, 7f + 2f * pulse, rigStroke)
    }

    private fun drawPopcornProp(canvas: Canvas, half: Int, nowMs: Long, frameTick: Int) {
        val propRect = Rect(-half / 2, -half, half / 2, -half / 6)
        if (drawAnimatedGifAsset(canvas, "recipes/eat_popcorn/eat_popcorn.gif", propRect, nowMs)) return
        val strip = loadAssetBitmap("recipes/eat_popcorn/eat_popcorn_strip.png")
        if (strip != null && strip.height > 0) {
            val frameW = strip.height
            val count = (strip.width / frameW).coerceAtLeast(1)
            val idx = (frameTick / 5).mod(count)
            srcRect.set(idx * frameW, 0, (idx + 1) * frameW, strip.height)
            canvas.drawBitmap(strip, srcRect, propRect, bmpPaint)
            return
        }
        rigFill.color = Color.rgb(251, 191, 36)
        canvas.drawRoundRect(RectF(propRect), 6f, 6f, rigFill)
    }

    private fun drawProceduralVectorRig(canvas: Canvas, norm: String, half: Float, nowMs: Long) {
        val t = nowMs / 1000f
        val cy = -half
        if (norm == "vector_knight" || norm.contains("knight")) {
            val swing = sin(t * 6.0).toFloat() * half * 0.16f
            val cape = Path().apply {
                moveTo(-half * 0.18f, cy - half * 0.18f)
                lineTo(-half * 0.48f - swing * 0.35f, cy + half * 0.52f)
                lineTo(-half * 0.08f, cy + half * 0.44f)
                close()
            }
            rigFill.color = Color.argb(220, 220, 38, 38)
            canvas.drawPath(cape, rigFill)
            rigStroke.color = Color.rgb(100, 116, 139)
            rigStroke.strokeWidth = 4.5f
            canvas.drawLine(-half * 0.14f, cy + half * 0.28f, -half * 0.16f + swing, cy + half * 0.72f, rigStroke)
            canvas.drawLine(half * 0.14f, cy + half * 0.28f, half * 0.16f - swing, cy + half * 0.72f, rigStroke)
            rigFill.color = Color.rgb(148, 163, 184)
            canvas.drawRoundRect(RectF(-half * 0.24f, cy - half * 0.22f, half * 0.24f, cy + half * 0.3f), 6f, 6f, rigFill)
            rigFill.color = Color.rgb(239, 68, 68)
            canvas.drawCircle(-half * 0.08f, cy - half * 0.56f, half * 0.16f, rigFill)
            rigFill.color = Color.rgb(203, 213, 225)
            canvas.drawCircle(0f, cy - half * 0.40f, half * 0.21f, rigFill)
            rigFill.color = Color.rgb(254, 240, 138)
            canvas.drawRect(-half * 0.04f, cy - half * 0.44f, half * 0.16f, cy - half * 0.37f, rigFill)
            rigStroke.color = Color.rgb(226, 232, 240)
            rigStroke.strokeWidth = 3f
            canvas.drawLine(half * 0.22f, cy - half * 0.04f, half * 0.58f, cy - half * 0.48f, rigStroke)
        } else if (norm == "cosmic_singularity") {
            rigFill.color = Color.argb(220, 91, 33, 182)
            canvas.drawCircle(0f, cy, half * 0.46f, rigFill)
            rigStroke.color = Color.argb(210, 196, 181, 253)
            for (ring in 0..2) {
                val r = half * (0.58f + ring * 0.16f)
                canvas.save()
                canvas.translate(0f, cy)
                canvas.rotate((t * 55f * (ring + 1)) % 360f)
                canvas.drawOval(RectF(-r, -r * 0.42f, r, r * 0.42f), rigStroke)
                canvas.restore()
            }
        } else {
            val path = Path()
            val r = half * 0.62f
            for (i in 0 until 6) {
                val ang = (i * 60.0 + t * 40.0) * Math.PI / 180.0
                val px = (cos(ang) * r).toFloat()
                val py = cy + (sin(ang) * r).toFloat()
                if (i == 0) path.moveTo(px, py) else path.lineTo(px, py)
            }
            path.close()
            rigFill.color = Color.argb(195, 45, 212, 191)
            canvas.drawPath(path, rigFill)
            rigStroke.color = Color.argb(235, 244, 114, 182)
            canvas.drawCircle(0f, cy, r * 0.48f, rigStroke)
        }
    }

    private fun drawAnimatedGifAsset(canvas: Canvas, assetPath: String, bounds: Rect, nowMs: Long): Boolean {
        if (missingPaths.contains(assetPath)) return false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val drawable = animDrawableCache.get(assetPath) ?: run {
                val bytes = readAssetBytes(assetPath) ?: run { missingPaths.add(assetPath); return false }
                val decoded = runCatching {
                    ImageDecoder.decodeDrawable(ImageDecoder.createSource(ByteBuffer.wrap(bytes)))
                }.getOrNull() ?: run { missingPaths.add(assetPath); return false }
                if (decoded is AnimatedImageDrawable) decoded.start()
                animDrawableCache.put(assetPath, decoded)
                decoded
            }
            drawable.bounds = bounds
            drawable.draw(canvas)
            return true
        }
        @Suppress("DEPRECATION")
        val movie = movieCache.get(assetPath) ?: run {
            val bytes = readAssetBytes(assetPath) ?: run { missingPaths.add(assetPath); return false }
            val m = Movie.decodeByteArray(bytes, 0, bytes.size) ?: run { missingPaths.add(assetPath); return false }
            movieCache.put(assetPath, m)
            m
        }
        val dur = movie.duration().takeIf { it > 0 } ?: 1000
        movie.setTime((nowMs % dur).toInt())
        val mw = movie.width().coerceAtLeast(1)
        val mh = movie.height().coerceAtLeast(1)
        canvas.save()
        canvas.translate(bounds.left.toFloat(), bounds.top.toFloat())
        canvas.scale(bounds.width().toFloat() / mw, bounds.height().toFloat() / mh)
        movie.draw(canvas, 0f, 0f)
        canvas.restore()
        return true
    }

    private fun loadStudioFrame(rawShellId: String, frameTick: Int, maxDimPx: Int = 256): Bitmap? {
        val cleanRaw = rawShellId.trim()
        if (cleanRaw.isEmpty()) return null
        val norm = ShellCatalogData.normalizeShellId(cleanRaw)
        val root = File(context.filesDir, "studio_shells")
        val dirCandidates = linkedSetOf(cleanRaw, norm, "${norm}_shimeji")
        var dir = dirCandidates.map { File(root, it) }.firstOrNull { it.isDirectory }
        if (dir == null && checkedCatalogStudioShells.add(cleanRaw)) {
            val handle = com.ghostnshell.NativeEngine.getSharedHandleOrNull()
            if (handle != null && handle != 0L) {
                val shellObj = runCatching {
                    com.ghostnshell.NativeEngine.executeRpcMap(handle, "catalog.get_shell", mapOf("shell_id" to cleanRaw))
                }.getOrNull()
                val compiled = (shellObj?.get("compiled_sprites") as? Map<*, *>)
                    ?: ((shellObj?.get("shell") as? Map<*, *>)?.get("compiled_sprites") as? Map<*, *>)
                if (compiled != null && compiled.isNotEmpty()) {
                    materializeCompiledSprites(context, cleanRaw, compiled)
                    dir = dirCandidates.map { File(root, it) }.firstOrNull { it.isDirectory }
                }
            }
        }
        val activeDir = dir ?: return null
        val frames = activeDir.listFiles { f -> f.name.startsWith("frame_") && f.name.endsWith(".png") }
            ?.sortedBy { it.name }
            .orEmpty()
        val chosen = when {
            frames.isNotEmpty() -> frames[(frameTick / 6).mod(frames.size)]
            File(activeDir, "idle.png").isFile -> File(activeDir, "idle.png")
            else -> File(activeDir, "preview.png")
        }
        if (!chosen.isFile) return null
        val key = "file:${chosen.absolutePath}:${chosen.lastModified()}:$maxDimPx"
        bitmapCache.get(key)?.let { return it }
        val bytes = runCatching { chosen.readBytes() }.getOrNull() ?: return null
        return decodeDownsampled(bytes, maxDimPx)?.also { bitmapCache.put(key, it) }
    }

    private fun loadStripBitmap(assetPath: String, maxFrameHeightPx: Int = 256): Bitmap? {
        if (missingPaths.contains(assetPath)) return null
        val key = "strip:$assetPath:$maxFrameHeightPx"
        bitmapCache.get(key)?.let { return it }
        val bytes = readAssetBytes(assetPath) ?: run { missingPaths.add(assetPath); return null }
        val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        runCatching { BitmapFactory.decodeByteArray(bytes, 0, bytes.size, boundsOpts) }
        var sample = 1
        val w = boundsOpts.outWidth
        val h = boundsOpts.outHeight
        if (w > 0 && h > 0) {
            while ((h / sample) > maxFrameHeightPx || (w / sample) > 4096) {
                sample *= 2
            }
        }
        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sample }
        return runCatching { BitmapFactory.decodeByteArray(bytes, 0, bytes.size, decodeOpts) }.getOrNull()
            ?.also { bitmapCache.put(key, it) }
    }

    private fun loadAssetBitmap(assetPath: String, maxDimPx: Int = 256): Bitmap? {
        if (missingPaths.contains(assetPath)) return null
        val key = "$assetPath:$maxDimPx"
        bitmapCache.get(key)?.let { return it }
        val bytes = readAssetBytes(assetPath) ?: run { missingPaths.add(assetPath); return null }
        return decodeDownsampled(bytes, maxDimPx)?.also { bitmapCache.put(key, it) }
    }

    private fun decodeDownsampled(bytes: ByteArray, maxDimPx: Int): Bitmap? {
        val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        runCatching { BitmapFactory.decodeByteArray(bytes, 0, bytes.size, boundsOpts) }
        var sample = 1
        val w = boundsOpts.outWidth
        val h = boundsOpts.outHeight
        if (w > 0 && h > 0) {
            while ((w / sample) > maxDimPx * 2 || (h / sample) > maxDimPx * 2) {
                sample *= 2
            }
        }
        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sample }
        return runCatching { BitmapFactory.decodeByteArray(bytes, 0, bytes.size, decodeOpts) }.getOrNull()
    }

    private fun readAssetBytes(assetPath: String): ByteArray? =
        runCatching { context.assets.open(assetPath).use { it.readBytes() } }.getOrNull()

    private val repertoires = mutableMapOf<String, Set<String>>()

    internal fun repertoire(shell: String): Set<String> = repertoires.getOrPut(shell) {
        if (ShellCatalogData.normalizeShellId(shell) in com.ghostnshell.mobile.evolvingIds)
            return@getOrPut com.ghostnshell.mobile.MobileGrowth.get(context).actions.toSet()
        candidateDirs(ShellCatalogData.normalizeShellId(shell)).firstNotNullOfOrNull { dir ->
            val clips = context.assets.list("characters/$dir").orEmpty()
                .filter { it.endsWith(".gif") }.map { it.removeSuffix(".gif") }.toSet()
            clips.takeIf { "idle" in it }
        }.orEmpty()
    }

    private fun candidateDirs(norm: String): List<String> {
        val clean = norm.trim().lowercase().removeSuffix("_shimeji")
        val result = linkedSetOf<String>()

        when (clean) {
            "luffy", "luffy_24fps", "luffy_gear5_24fps" -> {
                result.add(clean)
                result.add("luffy_24fps")
                result.add("luffy_gear5_24fps")
                result.add("luffy")
            }
            "draco", "draco_24fps", "draco_female", "slytherin_heiress" -> {
                result.add(clean)
                result.add("draco_24fps")
                result.add("draco")
            }
            "antigravity", "antigravity_ta_24fps", "antigravity_witch_24fps", "antigravity_ta", "ta" -> {
                result.add(clean)
                result.add("antigravity_ta_24fps")
                result.add("antigravity_witch_24fps")
                result.add("antigravity")
            }
            "rei_ayanami", "rei_ayanami_24fps", "rei" -> {
                result.add("rei_ayanami_24fps")
                result.add("rei_ayanami")
            }
            "raven", "raven_24fps", "dc_raven", "rachel_roth" -> {
                result.add("raven_24fps")
                result.add("raven")
            }
            "yoruichi", "yoruichi_24fps", "yoruichi_shihoin", "shihoin" -> {
                result.add("yoruichi_24fps")
                result.add("yoruichi")
            }
            "zero_two_plugsuit_12fps", "zero_two_plugsuit", "zero_two_combat_suit", "zero_two_suit", "code_002", "002_plugsuit" -> {
                result.add("zero_two_plugsuit_12fps")
                result.add("zerotwo")
            }
            "kallen", "kallen_24fps", "kallen_kozuki", "kallen_stadtfeld", "guren" -> {
                result.add("kallen_24fps")
                result.add("kallen")
            }
            "cc", "cc_24fps", "c_c", "c.c." -> {
                result.add("cc_24fps")
                result.add("cc")
            }
            "zero_lelouch", "zero_lelouch_24fps", "lelouch", "zero" -> {
                result.add("zero_lelouch_24fps")
                result.add("zero_lelouch")
            }
            "toko", "aria" -> {
                result.add("aria")
            }
            "zero_two", "zerotwo" -> {
                result.add("zerotwo")
            }
            "menhera_chan", "menhera" -> {
                result.add("menhera")
            }
            "retro_knight", "vector_knight", "knight" -> {
                result.add("knight")
            }
            else -> {
                result.add(clean)
                if (clean.endsWith("_24fps")) {
                    result.add(clean.removeSuffix("_24fps"))
                } else {
                    result.add("${clean}_24fps")
                }
            }
        }
        result.add("aria")
        return result.filter { it.isNotBlank() }
    }

    private fun resolveSpriteKey(actionName: String, loco: Int, defKey: String?): String {
        val low = actionName.lowercase()
        return when {
            low.startsWith("couple_") -> low
            low == "gear_5_transform" -> "gear_5_transform"
            low == "eat_popcorn" -> "sit"
            low == "wand_duel" || low == "serpensortia" || low == "expelliarmus" -> "special"
            defKey != null && defKey != "duel" && defKey != "couple" -> defKey
            loco == 1 -> "walk"
            loco == 2 -> "run"
            loco == 3 -> "jump"
            loco == 4 -> "fall"
            loco == 5 -> "land"
            loco == 6 -> "climb"
            loco == 7 -> "ceiling"
            loco == 8 -> "sit"
            loco == 9 -> "sleep"
            loco == 10 -> "balloon"
            loco == 11 -> "meat_feast"
            loco == 12 -> "cheer"
            loco == 13 -> "duel"
            loco == 14 -> "walk"
            loco == 15 -> "dash"
            loco == 16 -> "crawl"
            else -> "idle"
        }
    }

    companion object {
        private val checkedCatalogStudioShells = ConcurrentHashMap.newKeySet<String>()

        fun materializeCompiledSprites(
            context: Context,
            shellId: String,
            compiledSprites: Map<*, *>?,
        ): Boolean {
            val cleanId = shellId.trim().replace(Regex("[^A-Za-z0-9_.-]"), "_")
            if (cleanId.isEmpty() || compiledSprites.isNullOrEmpty()) return false
            val targetDir = File(File(context.filesDir, "studio_shells"), cleanId)
            if (!targetDir.exists() && !targetDir.mkdirs()) return false
            var wroteAny = false
            for ((rawName, rawB64) in compiledSprites) {
                val fileName = (rawName as? String)?.trim()?.replace(Regex("[^A-Za-z0-9_.-]"), "_") ?: continue
                if (!fileName.endsWith(".png", ignoreCase = true)) continue
                val b64Str = (rawB64 as? String)?.trim().orEmpty()
                if (b64Str.isEmpty()) continue
                val cleanB64 = b64Str.substringAfter("base64,", b64Str)
                val bytes = com.ghostnshell.engine.decodeBase64Clean(cleanB64) ?: continue
                if (bytes.isEmpty()) continue
                runCatching {
                    File(targetDir, fileName).writeBytes(bytes)
                    wroteAny = true
                }
            }
            if (wroteAny) {
                checkedCatalogStudioShells.remove(shellId.trim())
                checkedCatalogStudioShells.remove(cleanId)
                checkedCatalogStudioShells.remove(ShellCatalogData.normalizeShellId(cleanId))
            }
            return wroteAny
        }

        fun resolveSegmented24fpsFrame(
            nowMs: Long,
            totalParts: Int = 3,
            framesPerPart: Int = 8,
        ): Pair<Int, Int> {
            val safeParts = totalParts.coerceAtLeast(1)
            val safeFrames = framesPerPart.coerceAtLeast(1)
            val total = safeParts * safeFrames
            val globalIdx = ((nowMs.coerceAtLeast(0L) * 24L) / 1000L).mod(total.toLong()).toInt()
            val partOneBased = (globalIdx / safeFrames) + 1
            val subFrame = globalIdx % safeFrames
            return partOneBased to subFrame
        }
    }
}
