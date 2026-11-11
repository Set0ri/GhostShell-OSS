package com.ghostnshell.engine

data class WorldItemKt(
    val id: Int,
    val itemType: String,
    var x: Float,
    var y: Float,
    var vy: Float = 0f,
    var contested: Boolean = false,
    var claimed: Boolean = false,
) {
    fun toMap(): Map<String, Any?> = linkedMapOf(
        "id" to id,
        "item_type" to itemType,
        "x" to x,
        "y" to y,
        "contested" to contested,
    )
}

data class CustomBehaviorRuleKt(
    val id: String,
    val name: String,
    val enabled: Boolean = true,
    val scope: String = "all",
    val targetId: String = "aria",
    val targetPattern: String = "",
    val messagePattern: String = "",
    val partnerPattern: String = "",
    val subsetIds: List<String> = emptyList(),
    val triggerTier: SwarmFoveatedTier = SwarmFoveatedTier.NEAR,
    val probability: Float = 1.0f,
    val playAction: String = "Cheer",
    val speakText: String = "{{char}} waves to {{target}}!",
) {
    fun matchesShell(shellId: String): Boolean {
        val norm = ShellCatalogData.normalizeShellId(shellId)
        val family = ShellCatalogData.baseCharacterFamilyId(norm)
        return when (scope.lowercase()) {
            "1", "single" -> ShellCatalogData.shellMatchesIdOrFamily(norm, targetId)
            "subset" -> subsetIds.any { ShellCatalogData.shellMatchesIdOrFamily(norm, it) }
            "pattern", "regex" -> {
                val pat = targetPattern.ifEmpty { targetId }
                SafeLinearRegexKt.matches(pat, norm, caseInsensitive = true) ||
                    (family != norm && SafeLinearRegexKt.matches(pat, family, caseInsensitive = true)) ||
                    (norm != shellId && SafeLinearRegexKt.matches(pat, shellId, caseInsensitive = true))
            }
            else -> true
        }
    }

    fun toMap(): Map<String, Any?> = linkedMapOf(
        "id" to id,
        "name" to name,
        "enabled" to enabled,
        "scope" to scope,
        "target_id" to targetId,
        "target_pattern" to targetPattern,
        "pattern" to targetPattern,
        "message_pattern" to messagePattern,
        "partner_pattern" to partnerPattern,
        "subset_ids" to subsetIds,
        "trigger_tier" to triggerTier.name,
        "probability" to probability,
        "play_action" to playAction,
        "speak_text" to speakText,
    )
}

/**
 * Guaranteed O(N) single-pass linear macro substitution (`{{char}}`, `{{user}}`, `{{target}}`).
 * Zero regex backtracking — immune to ReDoS on nested or malformed braces.
 */
object SafeLinearMacroEngineKt {
    fun substitute(template: String, context: Map<String, String>): String {
        if (template.isEmpty()) return ""
        val lookup = HashMap<String, String>(context.size * 2)
        for ((k, v) in context) lookup[k.trim()] = v
        val sb = StringBuilder(template.length + 32)
        val n = template.length
        var i = 0
        while (i < n) {
            if (template[i] == '{' && i + 3 < n && template[i + 1] == '{' && template[i + 2] != '{') {
                var end = i + 2
                var found = false
                while (end + 1 < n) {
                    if (template[end] == '}' && template[end + 1] == '}') {
                        found = true
                        break
                    }
                    if (template[end] == '{' || template[end] == '}') break
                    end++
                }
                if (found) {
                    val key = template.substring(i + 2, end).trim()
                    val value = lookup[key]
                    if (value != null) {
                        sb.append(value)
                        i = end + 2
                        continue
                    }
                }
            }
            if (template[i] == '{' && i + 1 < n) {
                var end = i + 1
                var found = false
                while (end < n) {
                    if (template[end] == '}') {
                        found = true
                        break
                    }
                    if (template[end] == '{') break
                    end++
                }
                if (found) {
                    val key = template.substring(i + 1, end).trim()
                    val value = lookup[key]
                    if (value != null) {
                        sb.append(value)
                        i = end + 1
                        continue
                    }
                }
            }
            sb.append(template[i])
            i++
        }
        return sb.toString()
    }
}

/**
 * Guaranteed O(|P| * |S|) Thompson NFA regular expression matcher with zero backtracking.
 * Caps pattern length at 512 chars and NFA states at 1024; empty or malformed syntax returns null/false.
 */
object SafeLinearRegexKt {
    const val MAX_PATTERN_LEN = 512
    private const val MAX_STATES = 1024

    sealed interface ClassItem {
        fun matches(ch: Char, ci: Boolean): Boolean
        data class Single(val t: Char) : ClassItem { override fun matches(ch: Char, ci: Boolean) = charEq(ch, t, ci) }
        data class Range(val lo: Char, val hi: Char) : ClassItem {
            override fun matches(ch: Char, ci: Boolean): Boolean =
                if (!ci) ch in lo..hi else ch in lo..hi || ch.lowercaseChar() in lo..hi || ch.uppercaseChar() in lo..hi
        }
        data class Digit(val neg: Boolean) : ClassItem { override fun matches(ch: Char, ci: Boolean) = (ch in '0'..'9') xor neg }
        data class Word(val neg: Boolean) : ClassItem { override fun matches(ch: Char, ci: Boolean) = isWord(ch) xor neg }
        data class Space(val neg: Boolean) : ClassItem { override fun matches(ch: Char, ci: Boolean) = ch.isWhitespace() xor neg }
    }

    private sealed interface Expr {
        data object Empty : Expr; data object AnchorStart : Expr; data object AnchorEnd : Expr; data object AnyChar : Expr
        data class WordBoundary(val neg: Boolean) : Expr; data class Lit(val ch: Char, val ci: Boolean) : Expr
        data class CharClass(val items: List<ClassItem>, val negate: Boolean, val ci: Boolean) : Expr
        data class Seq(val parts: List<Expr>) : Expr; data class Alt(val a: Expr, val b: Expr) : Expr
        data class Rep(val inner: Expr, val minOne: Boolean, val unbounded: Boolean) : Expr
    }

    internal sealed interface NfaState {
        data object Accept : NfaState; data class Split(val a: Int, val b: Int) : NfaState
        data class AnchorStart(val out: Int) : NfaState; data class AnchorEnd(val out: Int) : NfaState
        data class WordBoundary(val neg: Boolean, val out: Int) : NfaState; data class AnyChar(val out: Int) : NfaState
        data class Lit(val ch: Char, val ci: Boolean, val out: Int) : NfaState
        data class CharClass(val items: List<ClassItem>, val negate: Boolean, val ci: Boolean, val out: Int) : NfaState
    }

    class CompiledNfa internal constructor(internal val states: List<NfaState>, internal val start: Int) {
        fun isMatch(text: String): Boolean = execMatch(this, text)
    }

    private fun isWord(ch: Char): Boolean = ch.isLetterOrDigit() || ch == '_'
    private fun charEq(a: Char, b: Char, ci: Boolean): Boolean = if (!ci) a == b else a.equals(b, ignoreCase = true)

    fun compile(pattern: String, caseInsensitive: Boolean = false): CompiledNfa? {
        if (pattern.isEmpty() || pattern.length > MAX_PATTERN_LEN) return null
        return try {
            val pos = intArrayOf(0)
            val ci = booleanArrayOf(caseInsensitive)
            val expr = parseAlt(pattern, pos, false, ci) ?: return null
            val states = ArrayList<NfaState>(pattern.length + 4).apply { add(NfaState.Accept) }
            val start = emitExpr(states, expr, 0)
            if (start < 0) null else CompiledNfa(states, start)
        } catch (_: Throwable) { null }
    }

    fun matches(pattern: String, text: String, caseInsensitive: Boolean = false): Boolean =
        compile(pattern, caseInsensitive)?.isMatch(text) ?: false

    private fun parseAlt(s: String, pos: IntArray, inGrp: Boolean, ci: BooleanArray): Expr? {
        var left = parseSeq(s, pos, inGrp, ci) ?: return null
        while (pos[0] < s.length && s[pos[0]] == '|') {
            pos[0]++
            val right = parseSeq(s, pos, inGrp, ci) ?: return null
            left = Expr.Alt(left, right)
        }
        if (inGrp) {
            if (pos[0] >= s.length || s[pos[0]] != ')') return null
            pos[0]++
        } else if (pos[0] < s.length && s[pos[0]] == ')') return null
        return left
    }

    private fun parseSeq(s: String, pos: IntArray, inGrp: Boolean, ci: BooleanArray): Expr? {
        val parts = ArrayList<Expr>()
        while (pos[0] < s.length) {
            when (val ch = s[pos[0]]) {
                '|' -> break
                ')' -> if (inGrp) break else return null
                '*', '+', '?' -> return null
                '^' -> { pos[0]++; parts.add(Expr.AnchorStart) }
                '$' -> { pos[0]++; parts.add(Expr.AnchorEnd) }
                else -> {
                    var atom = parseAtom(s, pos, ci) ?: return null
                    while (pos[0] < s.length && (s[pos[0]] == '*' || s[pos[0]] == '+' || s[pos[0]] == '?')) {
                        val q = s[pos[0]++]
                        atom = Expr.Rep(atom, q == '+', q != '?')
                    }
                    parts.add(atom)
                }
            }
        }
        return if (parts.isEmpty()) Expr.Empty else if (parts.size == 1) parts[0] else Expr.Seq(parts)
    }

    private fun parseAtom(s: String, pos: IntArray, ci: BooleanArray): Expr? {
        val ch = s[pos[0]++]
        return when (ch) {
            '.' -> Expr.AnyChar
            '(' -> {
                val subCi = booleanArrayOf(ci[0])
                if (pos[0] < s.length && s[pos[0]] == '?') {
                    when {
                        pos[0] + 1 < s.length && s[pos[0] + 1] == ':' -> pos[0] += 2
                        pos[0] + 2 < s.length && s[pos[0] + 1] == 'i' && s[pos[0] + 2] == ')' -> { pos[0] += 3; ci[0] = true; return Expr.Empty }
                        pos[0] + 2 < s.length && s[pos[0] + 1] == 'i' && s[pos[0] + 2] == ':' -> { pos[0] += 3; subCi[0] = true }
                        else -> return null
                    }
                }
                parseAlt(s, pos, true, subCi)
            }
            '[' -> parseClass(s, pos, ci[0])
            '\\' -> {
                if (pos[0] >= s.length) return null
                when (val esc = s[pos[0]++]) {
                    'b' -> Expr.WordBoundary(false); 'B' -> Expr.WordBoundary(true)
                    'd' -> Expr.CharClass(listOf(ClassItem.Digit(false)), false, ci[0])
                    'D' -> Expr.CharClass(listOf(ClassItem.Digit(true)), false, ci[0])
                    'w' -> Expr.CharClass(listOf(ClassItem.Word(false)), false, ci[0])
                    'W' -> Expr.CharClass(listOf(ClassItem.Word(true)), false, ci[0])
                    's' -> Expr.CharClass(listOf(ClassItem.Space(false)), false, ci[0])
                    'S' -> Expr.CharClass(listOf(ClassItem.Space(true)), false, ci[0])
                    'n' -> Expr.Lit('\n', false); 'r' -> Expr.Lit('\r', false); 't' -> Expr.Lit('\t', false)
                    else -> Expr.Lit(esc, ci[0])
                }
            }
            else -> Expr.Lit(ch, ci[0])
        }
    }

    private fun parseClass(s: String, pos: IntArray, ci: Boolean): Expr? {
        val negate = if (pos[0] < s.length && s[pos[0]] == '^') { pos[0]++; true } else false
        val items = ArrayList<ClassItem>()
        var first = true
        while (pos[0] < s.length) {
            if (s[pos[0]] == ']' && !first) { pos[0]++; return Expr.CharClass(items, negate, ci) }
            first = false
            val ch = if (s[pos[0]] == '\\') {
                pos[0]++; if (pos[0] >= s.length) return null
                when (val e = s[pos[0]++]) {
                    'd' -> { items.add(ClassItem.Digit(false)); continue }; 'D' -> { items.add(ClassItem.Digit(true)); continue }
                    'w' -> { items.add(ClassItem.Word(false)); continue }; 'W' -> { items.add(ClassItem.Word(true)); continue }
                    's' -> { items.add(ClassItem.Space(false)); continue }; 'S' -> { items.add(ClassItem.Space(true)); continue }
                    'n' -> '\n'; 'r' -> '\r'; 't' -> '\t'; else -> e
                }
            } else s[pos[0]++]
            if (pos[0] + 1 < s.length && s[pos[0]] == '-' && s[pos[0] + 1] != ']') {
                pos[0]++
                val hi = if (s[pos[0]] == '\\') { pos[0]++; if (pos[0] >= s.length) return null; s[pos[0]++] } else s[pos[0]++]
                if (ch > hi) return null
                items.add(ClassItem.Range(ch, hi))
            } else items.add(ClassItem.Single(ch))
        }
        return null
    }

    private fun pushState(states: MutableList<NfaState>, s: NfaState): Int {
        if (states.size >= MAX_STATES) return -1
        val id = states.size; states.add(s); return id
    }

    private fun emitExpr(states: MutableList<NfaState>, expr: Expr, out: Int): Int {
        return when (expr) {
            Expr.Empty -> out
            Expr.AnchorStart -> pushState(states, NfaState.AnchorStart(out))
            Expr.AnchorEnd -> pushState(states, NfaState.AnchorEnd(out))
            is Expr.WordBoundary -> pushState(states, NfaState.WordBoundary(expr.neg, out))
            Expr.AnyChar -> pushState(states, NfaState.AnyChar(out))
            is Expr.Lit -> pushState(states, NfaState.Lit(expr.ch, expr.ci, out))
            is Expr.CharClass -> pushState(states, NfaState.CharClass(expr.items, expr.negate, expr.ci, out))
            is Expr.Seq -> {
                var cur = out
                for (i in expr.parts.indices.reversed()) { cur = emitExpr(states, expr.parts[i], cur); if (cur < 0) return -1 }
                cur
            }
            is Expr.Alt -> {
                val sa = emitExpr(states, expr.a, out); val sb = emitExpr(states, expr.b, out)
                if (sa < 0 || sb < 0) -1 else pushState(states, NfaState.Split(sa, sb))
            }
            is Expr.Rep -> if (!expr.unbounded) {
                val sin = emitExpr(states, expr.inner, out)
                if (sin < 0) -1 else pushState(states, NfaState.Split(sin, out))
            } else {
                val splitId = pushState(states, NfaState.Accept)
                if (splitId < 0) -1 else {
                    val sin = emitExpr(states, expr.inner, splitId)
                    if (sin < 0) -1 else { states[splitId] = NfaState.Split(sin, out); if (expr.minOne) sin else splitId }
                }
            }
        }
    }

    private fun addState(states: List<NfaState>, set: BooleanArray, stack: IntArray, root: Int, atStart: Boolean, atEnd: Boolean, atWb: Boolean) {
        var top = 1; stack[0] = root
        while (top > 0) {
            val id = stack[--top]; if (set[id]) continue; set[id] = true
            when (val st = states[id]) {
                is NfaState.Split -> { stack[top++] = st.b; stack[top++] = st.a }
                is NfaState.AnchorStart -> if (atStart) stack[top++] = st.out
                is NfaState.AnchorEnd -> if (atEnd) stack[top++] = st.out
                is NfaState.WordBoundary -> if (atWb xor st.neg) stack[top++] = st.out
                else -> {}
            }
        }
    }

    private fun execMatch(nfa: CompiledNfa, text: String): Boolean {
        val n = nfa.states.size
        var curr = BooleanArray(n); var next = BooleanArray(n); val stack = IntArray(n * 2 + 4)
        val anchored = nfa.states[nfa.start] is NfaState.AnchorStart
        addState(nfa.states, curr, stack, nfa.start, true, text.isEmpty(), text.isNotEmpty() && isWord(text[0]))
        if (curr[0]) return true
        for (i in text.indices) {
            val ch = text[i]; val atEnd = i + 1 == text.length
            val atWb = isWord(ch) != (!atEnd && isWord(text[i + 1]))
            next.fill(false); var any = false
            for (sid in 0 until n) if (curr[sid]) {
                val out = when (val st = nfa.states[sid]) {
                    is NfaState.AnyChar -> if (ch != '\n') st.out else -1
                    is NfaState.Lit -> if (charEq(ch, st.ch, st.ci)) st.out else -1
                    is NfaState.CharClass -> if ((st.items.any { it.matches(ch, st.ci) }) xor st.negate) st.out else -1
                    else -> -1
                }
                if (out >= 0) { addState(nfa.states, next, stack, out, false, atEnd, atWb); any = true }
            }
            if (!anchored) addState(nfa.states, next, stack, nfa.start, false, atEnd, atWb) else if (!any) return false
            val tmp = curr; curr = next; next = tmp
            if (curr[0]) return true
        }
        return false
    }
}
