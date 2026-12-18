package com.ghostnshell.mobile

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.Dp
import kotlin.math.PI
import kotlin.math.cos

// Match the 64-unit reveal SVGs in shared/shelldex/growth/icons on a native
// canvas. The meter and the mark share one clock, stopped at zero for stills.
private object Art {
    private fun path(data: String) = PathParser().parsePathString(data).toPath()
    val sapling = path("M32 57C29 46 32 32 32 21")
    val stem = path("M32 55C30 47 31 36 34 28")
    val left = path("M30 39C14 41 5 34 4 19C19 17 30 23 30 39Z")
    val leftVein = path("M4 19Q18 21 30 39C30 23 19 17 4 19Z")
    val right = path("M29 32C30 14 42 6 59 7C59 23 48 34 29 32Z")
    val rightVein = path("M29 32C30 14 42 6 59 7Q42 12 29 32Z")
    val core = path("M32 58C18 57 18 46 26 38Q25 44 30 42Q37 35 34 25C52 42 45 57 32 58Z")
    val heart = path("M32 58Q22 53 33 43Q42 55 32 58Z")
    val ember = path("M0 -3.5 2.4 0 0 3.5 -2.4 0Z")
    val crown = path("M6 21Q26 44 32 13Q38 44 58 21L50 46Q32 41 14 46Z")
    val band = path("M16 53Q32 49 48 53")
    val gem = path("M32 30L35.3 35 32 40 28.7 35Z")

    private fun colors(from: Float, to: Float, vararg rgb: Long) =
        Brush.verticalGradient(rgb.map { Color(it) }, startY = from, endY = to)
    val ocean = colors(19f,39f,0xff70ffe0,0xff2ddccc,0xff2194cc)
    val jade = colors(19f,39f,0xff81fac3,0xff26d5ad,0xff159ca3)
    val mint = colors(8f,35f,0xffdaffed,0xff81fac3,0xff26d5ad)
    val light = colors(7f,32f,0xfff5fdff,0xffdaffed,0xff81fac3)
    val back = colors(8f,56f,0xff4decff,0xff588bff,0xff9456ff)
    val front = colors(8f,56f,0xfff5fdff,0xffddfffd,0xff4decff)
    val flame = colors(4f,59f,0xffffadae,0xffff648f,0xffac5aff)
    val rose = colors(25f,58f,0xfffff9ee,0xffffabd9)
    val lilac = colors(13f,46f,0xffffe4ff,0xffe4baff,0xffab77ff)
    val turn = floatArrayOf(.12f,.21f,.26f,.29f,.32f,.35f,.38f,.41f,.44f,.48f,.53f,.60f,.69f)
    val ease = CubicBezierEasing(.42f,0f,.23f,1f)
}

internal fun evolutionPulse(t: Float, a: Float, peak: Float, b: Float): Float {
    if (t <= a || t >= b) return 0f
    return if (t < peak) Art.ease.transform((t-a)/(peak-a)) else 1-Art.ease.transform((t-peak)/(b-peak))
}

private fun DrawScope.leaf(left: Boolean, shade: Brush) {
    drawPath(if (left) Art.left else Art.right, if (left) shade else Art.mint)
    drawPath(if (left) Art.leftVein else Art.rightVein, if (left) Art.mint else Art.light)
}

private fun DrawScope.seedling(t: Float) {
    val stretch = 1 - .21f*evolutionPulse(t,.08f,.22f,.37f) + .07f*evolutionPulse(t,.22f,.37f,.46f) +
        .025f*evolutionPulse(t,.46f,.57f,.73f)
    scale(1f, stretch, Offset(32f,55f)) {
        drawPath(Art.stem, Color(0xff81fac3), style = Stroke(5.7f, cap = StrokeCap.Round))
        repeat(2) { side ->
            val left = side == 0
            val pivot = if (left) Offset(30f,39f) else Offset(29f,32f)
            val time = t - side * .025f
            val fold = evolutionPulse(time,.11f,.23f,.36f)
            val angle = 28*fold - 9*evolutionPulse(time,.23f,.36f,.46f) + 3*evolutionPulse(time,.36f,.46f,.56f) -
                2*evolutionPulse(time,.46f,.56f,.74f)
            rotate(if (left) angle else -angle, pivot) {
                scale(1-.37f*fold, 1-.2f*fold, pivot) {
                    leaf(left, Art.jade)
                }
            }
        }
    }
}

// Keep the two Seedling leaves and open a second pair a beat later.
private fun DrawScope.sapling(t: Float) {
    val stretch = 1 - .28f*evolutionPulse(t,.08f,.22f,.37f) + .055f*evolutionPulse(t,.22f,.37f,.48f) -
        .03f*evolutionPulse(t,.37f,.48f,.58f) + .014f*evolutionPulse(t,.48f,.58f,.72f)
    fun branch(left: Boolean, x: Float, y: Float, sx: Float, sy: Float, delay: Float) {
        val time = t - delay
        val fold = evolutionPulse(time,.10f,.22f,.35f)
        val rebound = .03f*evolutionPulse(time,.22f,.35f,.45f) - .02f*evolutionPulse(time,.35f,.45f,.55f) +
            .01f*evolutionPulse(time,.45f,.55f,.66f)
        val angle = 26*fold - 8*evolutionPulse(time,.22f,.35f,.45f) +
            4*evolutionPulse(time,.35f,.45f,.55f) - 2*evolutionPulse(time,.45f,.55f,.66f)
        translate(x,y) {
            scale(sx,sy,Offset.Zero) {
                rotate(if (left) angle else -angle,Offset.Zero) {
                    scale(1-.31f*fold+rebound,1-.2f*fold+rebound,Offset.Zero) {
                        translate(if (left) -30f else -29f, if (left) -39f else -32f) {
                            leaf(left, Art.ocean)
                        }
                    }
                }
            }
        }
    }
    scale(1f, stretch, Offset(32f,57f)) {
        drawPath(Art.sapling, Color(0xff62f3d8), style = Stroke(5.1f, cap = StrokeCap.Round))
        branch(true, 31f,47f,.98f,.93f,0f)
        branch(false,32f,44f,.9f,.74f,.02f)
        branch(true, 31f,26f,.74f,.74f,.06f)
        branch(false,32f,22f,.66f,.68f,.08f)
    }
}

private fun DrawScope.genome(t: Float, path: Path) {
    val keys = Art.turn
    val i = keys.indexOfFirst { t < it }
    val turn = if (i <= 0) 0f else i-1 + (t-keys[i-1])/(keys[i]-keys[i-1])
    fun dx(y: Float) = 13.4f * cos((y-8)*PI/22 + turn*PI/6).toFloat()
    rotate(18f, Offset(32f,32f)) {
        path.reset()
        repeat(9) { rung ->
            val y = 10 + 5.5f*rung
            val x = dx(y)
            path.moveTo(32-x,y)
            path.lineTo(32+x,y)
        }
        drawPath(path, Color(0xff588bff), style = Stroke(2.6f, cap = StrokeCap.Round))
        repeat(2) { side ->
            val direction = if (side == 0) -1 else 1
            path.reset()
            path.moveTo(32 + direction*dx(8f), 8f)
            for (row in 1..24) {
                val y = 8 + 2f*row
                path.lineTo(32 + direction*dx(y),y)
            }
            drawPath(path, if (side == 0) Art.back else Art.front,
                style = Stroke(4.6f, cap = StrokeCap.Round, join = StrokeJoin.Round))
        }
    }
}

// Pin the base while the three tips trade height twice per sweep.
private fun DrawScope.wildfire(t: Float, path: Path) {
    val squeeze = evolutionPulse(t,.06f,.22f,.35f)
    val flare = evolutionPulse(t,.22f,.35f,.46f)
    val settle = evolutionPulse(t,.35f,.46f,.56f)
    val echo = evolutionPulse(t,.46f,.56f,.72f)
    val sx = 1 + .08f*squeeze - .06f*flare + .02f*settle - .02f*echo
    val sy = 1 - .21f*squeeze + .04f*flare - .05f*settle + .02f*echo
    val u = kotlin.math.sin(4*PI*t).toFloat()
    val heat = (1 - cos(4*PI*t).toFloat()) / 2
    scale(sx,sy,Offset(32f,59f)) {
        path.reset()
        path.moveTo(33f,59f)
        path.cubicTo(8f,59f,4f,36f,20+3*u,20+4*u)
        path.quadraticTo(16+u,33f,24+u,34+2*u)
        path.cubicTo(18-3*u,18+2*u,36+6*u,17f,32+5*u,4+2*u)
        path.quadraticTo(53-2*u,20-u,42f,34-3*u)
        path.quadraticTo(50-u,32-2*u,51-2*u,23-5*u)
        path.cubicTo(62f,43f,49f,59f,33f,59f)
        drawPath(path, Art.flame)
        val pivot = Offset(32f,58f)
        rotate(-3+9*heat, pivot) {
            scale(1f,.92f+.16f*heat,pivot) {
                drawPath(Art.core, Art.rose)
                drawPath(Art.heart, Color.White)
            }
        }
    }
    repeat(2) { side ->
        val age = t - side*.075f
        if (age <= .25f || age >= .60f) return@repeat
        val alpha = evolutionPulse(age,.25f,.36f,.60f)
        val rise = if (age < .36f) 5-7*alpha else -15+13*alpha
        translate(12f+40*side,18f-side+rise) {
            scale(.28f+.72f*alpha, Offset.Zero) {
                drawPath(Art.ember, if (side == 0) Color(0xffff8ba4) else Color(0xffffe1ef), alpha)
            }
        }
    }
}

private fun DrawScope.sovereign(t: Float) {
    val lift = 3*evolutionPulse(t,.14f,.24f,.35f) - 2*evolutionPulse(t,.24f,.35f,.48f) + .9f*evolutionPulse(t,.35f,.48f,.66f)
    translate(top = lift) {
        drawPath(Art.crown, Art.lilac)
        drawCircle(Color(0xffffe4ff), 3.6f, Offset(6f,16f))
        drawCircle(Color(0xffffe4ff), 3.6f, Offset(58f,16f))
    }
    val pop = 1-.24f*evolutionPulse(t-.025f,.14f,.24f,.34f)+.13f*evolutionPulse(t-.025f,.24f,.34f,.42f)
    drawCircle(Color.White, 4.6f*pop, Offset(32f,9f))
    val dim = evolutionPulse(t-.022f,.14f,.24f,.37f)
    scale(1-.17f*dim+.06f*evolutionPulse(t-.022f,.24f,.37f,.47f), Offset(32f,52f)) {
        drawPath(Art.band, Color(0xffe4baff), 1-.45f*dim, style = Stroke(4.7f, cap = StrokeCap.Round))
    }
    scale(1-.45f*evolutionPulse(t-.034f,.15f,.25f,.38f)+.16f*evolutionPulse(t-.034f,.25f,.38f,.48f), Offset(32f,35f)) {
        drawPath(Art.gem, Color.White)
    }
}

@Composable
internal fun EvolutionEmblem(form: String, diameter: Dp, clock: State<Float>? = null) {
    val curve = remember { Path() }
    Canvas(Modifier.size(diameter)) {
        val t = clock?.value ?: 0f
        scale(size.width / 64f, pivot = Offset.Zero) {
            when (form) {
                "baby" -> genome(t, curve)
                "adolescent" -> seedling(t)
                "adult" -> sapling(t)
                "ancient" -> wildfire(t, curve)
                "legendary" -> sovereign(t)
            }
        }
    }
}
