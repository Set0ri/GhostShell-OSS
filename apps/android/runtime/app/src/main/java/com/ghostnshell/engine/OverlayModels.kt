package com.ghostnshell.engine

internal const val DEFAULT_THEME = "GoogleLight"

enum class SwarmFoveatedTier(val maxRadiusPx: Float) {
    CONTACT(48f),
    NEAR(160f),
    SOCIAL(320f),
    PERIPHERAL(640f);

    companion object {
        fun classifyDistance(distPx: Float): SwarmFoveatedTier? {
            if (!distPx.isFinite() || distPx < 0f || distPx > PERIPHERAL.maxRadiusPx) return null
            return when {
                distPx <= CONTACT.maxRadiusPx -> CONTACT
                distPx <= NEAR.maxRadiusPx -> NEAR
                distPx <= SOCIAL.maxRadiusPx -> SOCIAL
                else -> PERIPHERAL
            }
        }
    }
}

fun decodeBase64Clean(raw: String): ByteArray? {
    val payload = raw.substringAfter("base64,", raw)
    val out = ArrayList<Byte>((payload.length * 3) / 4 + 4)
    var buf = 0
    var bits = 0
    for (ch in payload) {
        if (ch.isWhitespace() || ch == '=') continue
        val v = when (ch) {
            in 'A'..'Z' -> ch.code - 'A'.code
            in 'a'..'z' -> ch.code - 'a'.code + 26
            in '0'..'9' -> ch.code - '0'.code + 52
            '+', '-' -> 62
            '/', '_' -> 63
            else -> return null
        }
        buf = (buf shl 6) or v
        bits += 6
        if (bits >= 8) {
            bits -= 8
            out.add(((buf shr bits) and 0xFF).toByte())
        }
    }
    return out.toByteArray()
}
