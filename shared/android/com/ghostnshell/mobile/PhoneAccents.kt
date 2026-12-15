package com.ghostnshell.mobile

import androidx.compose.ui.graphics.Color

/** Consistent action colors across the two Compose hosts and Android window overlays. */
internal data class PhoneAccents(
    val blue: Color, val jade: Color, val violet: Color, val amber: Color,
) {
    companion object {
        val Day = PhoneAccents(Color(0xff184cc4), Color(0xff006653), Color(0xff6530b5), Color(0xff963b06))
        val Night = PhoneAccents(Color(0xff9dcaff), Color(0xff78ebc8), Color(0xffd1b5ff), Color(0xffffbd72))
        fun forLightMode(light: Boolean) = if (light) Day else Night
    }
}
