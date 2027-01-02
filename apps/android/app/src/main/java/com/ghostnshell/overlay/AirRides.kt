package com.ghostnshell.overlay

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.util.LruCache
import com.ghostnshell.engine.JsonCodec
import com.ghostnshell.engine.ShellCatalogData
import com.ghostnshell.engine.numDouble
import com.ghostnshell.engine.obj
import com.ghostnshell.engine.str

/** Geometry comes from the same measured paintings and foot lines as desktop. */
internal data class AirRide(
    val art: String, val name: String, val width: Float, val ratio: Float,
    val deck: Float, val standing: Float,
) {
    val belowFeet = (standing + width * ratio * (1 - deck) - 1).coerceAtLeast(0f)

    fun button(mode: String) = when (mode) {
        "fly" -> "Land · $name"
        "hover" -> "Resume flight · $name"
        else -> "Fly · $name"
    }

    fun fit(half: Float, w: Float, h: Float) =
        minOf(half, w / (2f * width.coerceAtLeast(1f)), h / (2f * (1f + belowFeet)))
}

internal class AirRides(private val context: Context) {
    private val profiles by lazy {
        val raw = context.assets.open("rides/index.json").bufferedReader().use { it.readText() }
        val index = JsonCodec.parseObject(raw)
        index.keys.associateWith { key ->
            val item = checkNotNull(index.obj(key))
            AirRide(item.str("art"), item.str("label"), item.numDouble("width").toFloat(),
                item.numDouble("ratio").toFloat(), item.numDouble("deck").toFloat(),
                item.numDouble("standing").toFloat())
        }
    }
    private val paints = object : LruCache<String, Bitmap>(8 * 1024 * 1024) {
        override fun sizeOf(key: String, value: Bitmap) = value.allocationByteCount
    }
    private val brush = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val dest = RectF()

    fun profile(shell: String): AirRide? = profiles[shell] ?: profiles[ShellCatalogData.normalizeShellId(shell)]

    // The canvas origin is the bottom center of the untrimmed idle cell.
    fun draw(canvas: Canvas, ride: AirRide, size: Float) {
        val bitmap = paints.get(ride.art) ?: context.assets.open("rides/${ride.art}.webp").use {
            BitmapFactory.decodeStream(it)
        }?.also { paints.put(ride.art, it) } ?: return
        val width = size * ride.width
        val height = width * ride.ratio
        val top = (ride.standing - 1f) * size - height * ride.deck
        dest.set(-width / 2, top, width / 2, top + height)
        canvas.drawBitmap(bitmap, null, dest, brush)
    }
}
