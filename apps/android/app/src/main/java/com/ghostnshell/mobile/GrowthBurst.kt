package com.ghostnshell.mobile

import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Typeface
import kotlin.math.cos
import kotlin.math.sin

/** Same glint, rollover and arc of sparks on the card and the floating Android overlay. */
internal class GrowthBurst(private val event: GrowthEvent) {
    val duration = if (event.levelUp) 2700 else 1800
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        textAlign = Paint.Align.CENTER
        textSize = 13f
    }
    private val tint = if (event.slug == "milk_pastoral_hd") 0xffffafd9.toInt() else 0xff84ffd2.toInt()
    private val gold = 0xffffd485.toInt()
    private val text = event.label
    private val half = paint.measureText(text)/2 + 19f
    private val star = Path().apply {
        moveTo(0f,-1f)
        quadTo(.1f,-.1f, 1f,0f); quadTo(.1f,.1f, 0f,1f)
        quadTo(-.1f,.1f, -1f,0f); quadTo(-.1f,-.1f, 0f,-1f)
        close()
    }

    fun draw(c: Canvas, cx: Float, cy: Float, maxWidth: Float, density: Float, elapsed: Float?) {
        val ms = elapsed ?: 1250f
        val alpha = minOf(1f, ms/130f, (duration-ms)/280f).coerceAtLeast(0f)
        val pop = if (elapsed == null) 1f else 1f + .06f * sin(minOf(1f,ms/490f)*3.14159f)
        val scale = minOf(density*pop, maxWidth/(2*half+10))
        c.save()
        c.translate(cx,cy + if (elapsed == null) 0f else 12*density*(1-ms/duration))
        c.scale(scale,scale)
        fun color(rgb: Int, opacity: Float = 1f) {
            paint.color = rgb
            paint.alpha = (255 * opacity * alpha).toInt().coerceIn(0,255)
        }
        val light = if (event.levelUp) gold else tint
        color(0xff081328.toInt(), .95f)
        c.drawRoundRect(-half,-21f,half,21f,21f,21f,paint)
        color(if (event.levelUp) gold else 0xfff0faff.toInt())
        c.drawText(text,0f,1f,paint)
        val radius = half-18f
        val rollover = event.levelUp && event.progress.fraction < 1f
        val start = if (rollover && ms >= 560) 0f else event.before
        val end = if (rollover && ms < 560) 1f else event.progress.fraction
        val t = ((if (rollover && ms >= 560) ms-560 else ms) / 530f).coerceIn(0f,1f)
        val x = radius*(2*(start+(end-start)*t*(2-t))-1)
        color(light,.23f)
        c.drawRoundRect(-radius,8f,radius,10.5f,2f,2f,paint)
        color(light)
        c.drawRoundRect(-radius,8f,x,10.5f,2f,2f,paint)
        if (elapsed != null) {
            c.drawCircle(x,9.25f,2f,paint)
            val wide = event.levelUp || event.lucky
            val count = if (wide) 28 else 7
            repeat(count) { i ->
                val p = (ms-i%6*62)/(if (wide) 1240f else 790f)
                if (p <= 0f || p >= 1f) return@repeat
                val reach = p*(2-p)*(12+i*23%31)
                val dx = if (wide) cos(i*2.4f)*(half-4+reach) else radius*(2f*i/count-1)
                val dy = if (wide) sin(i*2.4f)*(17+reach) else 11-reach
                val r = 1f + i%3 * .75f
                color(if (i%2 == 0) gold else tint, minOf(1f,p*6,(1-p)*1.5f))
                c.save()
                c.translate(dx,dy); c.scale(r, r*1.3f)
                c.drawPath(star,paint)
                c.restore()
            }
        }
        c.restore()
    }
}
