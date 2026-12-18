package com.ghostnshell.engine

/**
 * Pure-Kotlin, zero-dependency RFC 8259 JSON parser and serializer.
 * Guarantees identical JSON-RPC 2.0 behavior on both Android ART devices and pure JVM unit tests.
 */
object JsonCodec {

    fun stringify(value: Any?): String {
        val sb = StringBuilder(256)
        writeValue(sb, value)
        return sb.toString()
    }

    private fun writeValue(sb: StringBuilder, value: Any?) {
        when (value) {
            null -> sb.append("null")
            is Boolean -> sb.append(if (value) "true" else "false")
            is Int, is Long, is Short, is Byte -> sb.append(value.toString())
            is Double -> {
                if (value.isNaN() || value.isInfinite()) sb.append("0.0")
                else sb.append(if (value == value.toLong().toDouble() && value > -1e15 && value < 1e15) {
                    val s = value.toString()
                    if (s.endsWith(".0")) s.dropLast(2) else s
                } else value.toString())
            }
            is Float -> {
                if (value.isNaN() || value.isInfinite()) sb.append("0.0")
                else writeValue(sb, value.toDouble())
            }
            is Number -> sb.append(value.toString())
            is CharSequence -> writeEscapedString(sb, value.toString())
            is Map<*, *> -> {
                sb.append('{')
                var first = true
                for ((k, v) in value) {
                    if (k == null) continue
                    if (!first) sb.append(',')
                    first = false
                    writeEscapedString(sb, k.toString())
                    sb.append(':')
                    writeValue(sb, v)
                }
                sb.append('}')
            }
            is Iterable<*> -> {
                sb.append('[')
                var first = true
                for (item in value) {
                    if (!first) sb.append(',')
                    first = false
                    writeValue(sb, item)
                }
                sb.append(']')
            }
            is ByteArray -> {
                sb.append('[')
                for (i in value.indices) {
                    if (i > 0) sb.append(',')
                    sb.append(value[i].toInt() and 0xFF)
                }
                sb.append(']')
            }
            is Array<*> -> {
                sb.append('[')
                for (i in value.indices) {
                    if (i > 0) sb.append(',')
                    writeValue(sb, value[i])
                }
                sb.append(']')
            }
            else -> writeEscapedString(sb, value.toString())
        }
    }

    private fun writeEscapedString(sb: StringBuilder, s: String) {
        sb.append('"')
        for (ch in s) {
            when (ch) {
                '"' -> sb.append("\\\"")
                '\\' -> sb.append("\\\\")
                '\b' -> sb.append("\\b")
                '\u000C' -> sb.append("\\f")
                '\n' -> sb.append("\\n")
                '\r' -> sb.append("\\r")
                '\t' -> sb.append("\\t")
                else -> {
                    if (ch.code < 0x20) {
                        sb.append("\\u")
                        sb.append(ch.code.toString(16).padStart(4, '0'))
                    } else {
                        sb.append(ch)
                    }
                }
            }
        }
        sb.append('"')
    }

    fun parseObject(json: String): Map<String, Any?> {
        val parsed = parse(json)
        @Suppress("UNCHECKED_CAST")
        return parsed as? Map<String, Any?> ?: emptyMap()
    }

    fun parse(json: String): Any? {
        val parser = Parser(json)
        val value = parser.readValue()
        parser.skipWhitespace()
        return value
    }

    private class Parser(private val src: String) {
        private var pos: Int = 0
        private val len: Int = src.length

        fun skipWhitespace() {
            while (pos < len) {
                val c = src[pos]
                if (c == ' ' || c == '\n' || c == '\r' || c == '\t') pos++ else break
            }
        }

        fun readValue(): Any? {
            skipWhitespace()
            if (pos >= len) throw IllegalArgumentException("Unexpected end of JSON")
            return when (val c = src[pos]) {
                '{' -> readObject()
                '[' -> readArray()
                '"' -> readString()
                't' -> readLiteral("true", true)
                'f' -> readLiteral("false", false)
                'n' -> readLiteral("null", null)
                '-', in '0'..'9' -> readNumber()
                else -> throw IllegalArgumentException("Unexpected char '$c' at $pos")
            }
        }

        private fun readLiteral(expected: String, result: Any?): Any? {
            if (src.regionMatches(pos, expected, 0, expected.length)) {
                pos += expected.length
                return result
            }
            throw IllegalArgumentException("Expected '$expected' at $pos")
        }

        private fun readObject(): Map<String, Any?> {
            pos++ // '{'
            skipWhitespace()
            val map = LinkedHashMap<String, Any?>()
            if (pos < len && src[pos] == '}') {
                pos++
                return map
            }
            while (pos < len) {
                skipWhitespace()
                if (pos >= len || src[pos] != '"') {
                    throw IllegalArgumentException("Expected string key at $pos")
                }
                val key = readString()
                skipWhitespace()
                if (pos >= len || src[pos] != ':') {
                    throw IllegalArgumentException("Expected ':' at $pos")
                }
                pos++
                val value = readValue()
                map[key] = value
                skipWhitespace()
                if (pos < len && src[pos] == ',') {
                    pos++
                    continue
                } else if (pos < len && src[pos] == '}') {
                    pos++
                    return map
                } else {
                    throw IllegalArgumentException("Expected ',' or '}' at $pos")
                }
            }
            throw IllegalArgumentException("Unterminated JSON object")
        }

        private fun readArray(): List<Any?> {
            pos++ // '['
            skipWhitespace()
            val list = ArrayList<Any?>()
            if (pos < len && src[pos] == ']') {
                pos++
                return list
            }
            while (pos < len) {
                list.add(readValue())
                skipWhitespace()
                if (pos < len && src[pos] == ',') {
                    pos++
                    continue
                } else if (pos < len && src[pos] == ']') {
                    pos++
                    return list
                } else {
                    throw IllegalArgumentException("Expected ',' or ']' at $pos")
                }
            }
            throw IllegalArgumentException("Unterminated JSON array")
        }

        private fun readString(): String {
            pos++ // '"'
            val sb = StringBuilder()
            while (pos < len) {
                val c = src[pos++]
                if (c == '"') return sb.toString()
                if (c == '\\') {
                    if (pos >= len) throw IllegalArgumentException("Unterminated escape")
                    when (val esc = src[pos++]) {
                        '"' -> sb.append('"')
                        '\\' -> sb.append('\\')
                        '/' -> sb.append('/')
                        'b' -> sb.append('\b')
                        'f' -> sb.append('\u000C')
                        'n' -> sb.append('\n')
                        'r' -> sb.append('\r')
                        't' -> sb.append('\t')
                        'u' -> {
                            if (pos + 4 > len) throw IllegalArgumentException("Short unicode escape")
                            val code = src.substring(pos, pos + 4).toInt(16)
                            pos += 4
                            sb.append(code.toChar())
                        }
                        else -> sb.append(esc)
                    }
                } else {
                    sb.append(c)
                }
            }
            throw IllegalArgumentException("Unterminated string")
        }

        private fun readNumber(): Number {
            val start = pos
            if (pos < len && src[pos] == '-') pos++
            var isFloat = false
            while (pos < len && src[pos] in '0'..'9') pos++
            if (pos < len && src[pos] == '.') {
                isFloat = true
                pos++
                while (pos < len && src[pos] in '0'..'9') pos++
            }
            if (pos < len && (src[pos] == 'e' || src[pos] == 'E')) {
                isFloat = true
                pos++
                if (pos < len && (src[pos] == '+' || src[pos] == '-')) pos++
                while (pos < len && src[pos] in '0'..'9') pos++
            }
            val token = src.substring(start, pos)
            return if (isFloat) {
                token.toDouble()
            } else {
                token.toLongOrNull() ?: token.toDouble()
            }
        }
    }
}

fun Map<String, Any?>.str(key: String, default: String = ""): String =
    (this[key] as? String) ?: default

fun Map<String, Any?>.optStr(key: String): String? =
    (this[key] as? String)?.takeIf { it.isNotEmpty() }

fun Map<String, Any?>.bool(key: String, default: Boolean = false): Boolean =
    (this[key] as? Boolean) ?: default

fun Map<String, Any?>.optBool(key: String): Boolean? =
    this[key] as? Boolean

fun Map<String, Any?>.numDouble(key: String, default: Double = 0.0): Double =
    (this[key] as? Number)?.toDouble() ?: default

fun Map<String, Any?>.optDouble(key: String): Double? =
    (this[key] as? Number)?.toDouble()

fun Map<String, Any?>.numLong(key: String, default: Long = 0L): Long =
    (this[key] as? Number)?.toLong() ?: default

fun Map<String, Any?>.numInt(key: String, default: Int = 0): Int =
    (this[key] as? Number)?.toInt() ?: default

@Suppress("UNCHECKED_CAST")
fun Map<String, Any?>.obj(key: String): Map<String, Any?>? =
    this[key] as? Map<String, Any?>

fun Map<String, Any?>.arr(key: String): List<Any?>? =
    this[key] as? List<Any?>
