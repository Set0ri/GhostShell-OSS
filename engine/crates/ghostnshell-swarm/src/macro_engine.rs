use std::collections::HashMap;

/// Single-pass $O(N)$ safe linear macro substitution engine.
///
/// Guaranteed immune to Regular Expression Denial of Service (ReDoS)
/// because it uses zero backtracking regexes.
pub struct SafeLinearMacroEngine;

impl SafeLinearMacroEngine {
    /// Substitute all `{key}` placeholders in `template` using `context`.
    ///
    /// Malformed inputs (unmatched braces, nested braces, trailing open braces)
    /// are emitted verbatim without panicking or infinite looping.
    pub fn substitute<S1, S2>(template: &str, context: &HashMap<S1, S2>) -> String
    where
        S1: AsRef<str> + std::hash::Hash + Eq,
        S2: AsRef<str>,
    {
        // Build a temporary fast lookup map using string references
        let mut lookup = HashMap::with_capacity(context.len());
        for (k, v) in context {
            lookup.insert(k.as_ref().trim(), v.as_ref());
        }

        Self::substitute_refs(template, &lookup)
    }

    /// Substitute using a reference map (`&str` -> `&str`).
    pub fn substitute_refs(template: &str, context: &HashMap<&str, &str>) -> String {
        let mut output = String::with_capacity(template.len() + (template.len() >> 2) + 64);
        let bytes = template.as_bytes();
        let n = bytes.len();
        let mut i = 0;

        while i < n {
            // Double-brace {{key}} fast linear scan
            if bytes[i] == b'{' && i + 3 < n && bytes[i + 1] == b'{' && bytes[i + 2] != b'{' {
                let mut end = i + 2;
                let mut found_double_close = false;
                while end + 1 < n {
                    if bytes[end] == b'}' && bytes[end + 1] == b'}' {
                        found_double_close = true;
                        break;
                    }
                    if bytes[end] == b'{' || bytes[end] == b'}' {
                        break;
                    }
                    end += 1;
                }
                if found_double_close {
                    let key = template[i + 2..end].trim();
                    if let Some(&val) = context.get(key) {
                        output.push_str(val);
                        i = end + 2;
                        continue;
                    }
                }
            }

            if bytes[i] == b'{' && i + 1 < n {
                // Look for the next closing brace '}' without nested scanning
                let mut end = i + 1;
                let mut found_close = false;
                while end < n {
                    if bytes[end] == b'}' {
                        found_close = true;
                        break;
                    }
                    if bytes[end] == b'{' {
                        // Found another open brace before close, so this is malformed
                        break;
                    }
                    end += 1;
                }

                if found_close {
                    let key = template[i + 1..end].trim();
                    if let Some(&val) = context.get(key) {
                        output.push_str(val);
                        i = end + 1;
                        continue;
                    }
                }
            }
            output.push(template[i..].chars().next().unwrap_or(' '));
            i += template[i..].chars().next().map_or(1, |c| c.len_utf8());
        }

        output
    }
}

/// Error returned when compiling a [`SafeLinearRegex`] pattern fails.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum RegexCompileError {
    PatternTooLong { len: usize, max: usize },
    TooManyStates { max: usize },
    UnexpectedToken(String),
    UnclosedGroup,
    UnclosedCharClass,
}

impl std::fmt::Display for RegexCompileError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::PatternTooLong { len, max } => write!(f, "regex length {len} exceeds cap {max}"),
            Self::TooManyStates { max } => write!(f, "regex exceeded NFA state cap {max}"),
            Self::UnexpectedToken(msg) => write!(f, "unexpected regex token: {msg}"),
            Self::UnclosedGroup => write!(f, "unclosed group '('"),
            Self::UnclosedCharClass => write!(f, "unclosed character class '['"),
        }
    }
}

impl std::error::Error for RegexCompileError {}

const MAX_REGEX_PATTERN_LEN: usize = 512;
const MAX_REGEX_NFA_STATES: usize = 1024;

fn is_word_char(ch: char) -> bool {
    ch.is_alphanumeric() || ch == '_'
}

fn char_eq(a: char, b: char, ci: bool) -> bool {
    if !ci {
        a == b
    } else if a.is_ascii() && b.is_ascii() {
        a.eq_ignore_ascii_case(&b)
    } else {
        a.to_lowercase().eq(b.to_lowercase())
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum ClassItem {
    Single(char),
    Range(char, char),
    Digit(bool),
    Word(bool),
    Space(bool),
}

impl ClassItem {
    fn matches(&self, ch: char, ci: bool) -> bool {
        match *self {
            Self::Single(t) => char_eq(ch, t, ci),
            Self::Range(lo, hi) => {
                if !ci {
                    ch >= lo && ch <= hi
                } else if ch.is_ascii() && lo.is_ascii() && hi.is_ascii() {
                    let cl = ch.to_ascii_lowercase();
                    let cu = ch.to_ascii_uppercase();
                    (ch >= lo && ch <= hi) || (cl >= lo && cl <= hi) || (cu >= lo && cu <= hi)
                } else {
                    (ch >= lo && ch <= hi)
                        || ch.to_lowercase().any(|c| c >= lo && c <= hi)
                        || ch.to_uppercase().any(|c| c >= lo && c <= hi)
                }
            }
            Self::Digit(neg) => ch.is_ascii_digit() ^ neg,
            Self::Word(neg) => is_word_char(ch) ^ neg,
            Self::Space(neg) => ch.is_whitespace() ^ neg,
        }
    }
}

#[derive(Debug, Clone)]
enum Expr {
    Empty,
    AnchorStart,
    AnchorEnd,
    WordBoundary(bool),
    Any,
    Lit(char, bool),
    Class {
        items: Vec<ClassItem>,
        negate: bool,
        ci: bool,
    },
    Seq(Vec<Expr>),
    Alt(Box<Expr>, Box<Expr>),
    Rep {
        inner: Box<Expr>,
        min_one: bool,
        unbounded: bool,
    },
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum NfaState {
    Accept,
    Split(usize, usize),
    AnchorStart(usize),
    AnchorEnd(usize),
    WordBoundary(bool, usize),
    Any(usize),
    Lit(char, bool, usize),
    Class {
        items: Vec<ClassItem>,
        negate: bool,
        ci: bool,
        out: usize,
    },
}

/// Linear-time $O(|P| \cdot |S|)$ Thompson NFA regular expression matcher with zero backtracking.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SafeLinearRegex {
    states: Vec<NfaState>,
    start: usize,
    eps_u128: Vec<[u128; 8]>,
    ascii_mask: Vec<u128>,
    state_out: Vec<u8>,
}

impl SafeLinearRegex {
    /// Compile a pattern in case-sensitive mode (unless prefixed or scoped with `(?i)`).
    pub fn compile(pattern: &str) -> Result<Self, RegexCompileError> {
        Self::compile_internal(pattern, false)
    }

    /// Compile a pattern in case-insensitive mode.
    pub fn compile_case_insensitive(pattern: &str) -> Result<Self, RegexCompileError> {
        Self::compile_internal(pattern, true)
    }

    fn compile_internal(pattern: &str, mut ci: bool) -> Result<Self, RegexCompileError> {
        if pattern.len() > MAX_REGEX_PATTERN_LEN {
            return Err(RegexCompileError::PatternTooLong {
                len: pattern.len(),
                max: MAX_REGEX_PATTERN_LEN,
            });
        }
        let chars: Vec<char> = pattern.chars().collect();
        let mut pos = 0;
        let expr = Self::parse_alt(&chars, &mut pos, false, &mut ci)?;
        let mut states = vec![NfaState::Accept];
        let start = Self::emit_expr(&mut states, &expr, 0)?;
        let mut re = Self {
            states,
            start,
            eps_u128: Vec::new(),
            ascii_mask: Vec::new(),
            state_out: Vec::new(),
        };
        if re.states.len() <= 128 {
            let mut tbl = vec![[0u128; 8]; re.states.len()];
            let mut stack = [0usize; 256];
            for (sid, row) in tbl.iter_mut().enumerate() {
                for (flags, slot) in row.iter_mut().enumerate() {
                    re.add_u128_state(
                        slot,
                        &mut stack,
                        sid,
                        (flags & 1) != 0,
                        (flags & 2) != 0,
                        (flags & 4) != 0,
                    );
                }
            }
            let mut ascii_mask = vec![0u128; 128];
            let mut state_out = vec![0u8; re.states.len()];
            for (sid, st) in re.states.iter().enumerate() {
                match st {
                    NfaState::Any(out) | NfaState::Lit(_, _, out) | NfaState::Class { out, .. } => {
                        state_out[sid] = *out as u8;
                        let bit = 1u128 << sid;
                        let mut b = 0u8;
                        while b < 128 {
                            if re.char_matches(st, b as char).is_some() {
                                ascii_mask[b as usize] |= bit;
                            }
                            b += 1;
                        }
                    }
                    _ => {}
                }
            }
            re.eps_u128 = tbl;
            re.ascii_mask = ascii_mask;
            re.state_out = state_out;
        }
        Ok(re)
    }

    fn parse_alt(
        c: &[char],
        pos: &mut usize,
        in_grp: bool,
        ci: &mut bool,
    ) -> Result<Expr, RegexCompileError> {
        let mut left = Self::parse_seq(c, pos, in_grp, ci)?;
        while *pos < c.len() && c[*pos] == '|' {
            *pos += 1;
            let right = Self::parse_seq(c, pos, in_grp, ci)?;
            left = Expr::Alt(Box::new(left), Box::new(right));
        }
        if in_grp {
            if *pos >= c.len() || c[*pos] != ')' {
                return Err(RegexCompileError::UnclosedGroup);
            }
            *pos += 1;
        } else if *pos < c.len() && c[*pos] == ')' {
            return Err(RegexCompileError::UnexpectedToken(")".into()));
        }
        Ok(left)
    }

    fn parse_seq(
        c: &[char],
        pos: &mut usize,
        in_grp: bool,
        ci: &mut bool,
    ) -> Result<Expr, RegexCompileError> {
        let mut parts = Vec::new();
        while *pos < c.len() {
            match c[*pos] {
                '|' => break,
                ')' if in_grp => break,
                ')' => return Err(RegexCompileError::UnexpectedToken(")".into())),
                '*' | '+' | '?' => {
                    return Err(RegexCompileError::UnexpectedToken(c[*pos].to_string()))
                }
                '^' => {
                    *pos += 1;
                    parts.push(Expr::AnchorStart);
                }
                '$' => {
                    *pos += 1;
                    parts.push(Expr::AnchorEnd);
                }
                _ => {
                    let mut atom = Self::parse_atom(c, pos, ci)?;
                    while *pos < c.len() && matches!(c[*pos], '*' | '+' | '?') {
                        let q = c[*pos];
                        *pos += 1;
                        atom = Expr::Rep {
                            inner: Box::new(atom),
                            min_one: q == '+',
                            unbounded: q != '?',
                        };
                    }
                    parts.push(atom);
                }
            }
        }
        Ok(if parts.is_empty() {
            Expr::Empty
        } else if parts.len() == 1 {
            parts.pop().unwrap()
        } else {
            Expr::Seq(parts)
        })
    }

    fn parse_atom(c: &[char], pos: &mut usize, ci: &mut bool) -> Result<Expr, RegexCompileError> {
        let ch = c[*pos];
        *pos += 1;
        match ch {
            '.' => Ok(Expr::Any),
            '(' => {
                let mut sub_ci = *ci;
                if *pos < c.len() && c[*pos] == '?' {
                    if *pos + 1 < c.len() && c[*pos + 1] == ':' {
                        *pos += 2;
                    } else if *pos + 2 < c.len() && c[*pos + 1] == 'i' && c[*pos + 2] == ')' {
                        *pos += 3;
                        *ci = true;
                        return Ok(Expr::Empty);
                    } else if *pos + 2 < c.len() && c[*pos + 1] == 'i' && c[*pos + 2] == ':' {
                        *pos += 3;
                        sub_ci = true;
                    } else {
                        return Err(RegexCompileError::UnexpectedToken("(?".into()));
                    }
                }
                Self::parse_alt(c, pos, true, &mut sub_ci)
            }
            '[' => Self::parse_class(c, pos, *ci),
            '\\' => Self::parse_escape(c, pos, *ci),
            _ => Ok(Expr::Lit(ch, *ci)),
        }
    }

    fn parse_escape(c: &[char], pos: &mut usize, ci: bool) -> Result<Expr, RegexCompileError> {
        if *pos >= c.len() {
            return Err(RegexCompileError::UnexpectedToken("trailing '\\'".into()));
        }
        let esc = c[*pos];
        *pos += 1;
        Ok(match esc {
            'b' => Expr::WordBoundary(false),
            'B' => Expr::WordBoundary(true),
            'd' => Expr::Class {
                items: vec![ClassItem::Digit(false)],
                negate: false,
                ci,
            },
            'D' => Expr::Class {
                items: vec![ClassItem::Digit(true)],
                negate: false,
                ci,
            },
            'w' => Expr::Class {
                items: vec![ClassItem::Word(false)],
                negate: false,
                ci,
            },
            'W' => Expr::Class {
                items: vec![ClassItem::Word(true)],
                negate: false,
                ci,
            },
            's' => Expr::Class {
                items: vec![ClassItem::Space(false)],
                negate: false,
                ci,
            },
            'S' => Expr::Class {
                items: vec![ClassItem::Space(true)],
                negate: false,
                ci,
            },
            'n' => Expr::Lit('\n', false),
            'r' => Expr::Lit('\r', false),
            't' => Expr::Lit('\t', false),
            other => Expr::Lit(other, ci),
        })
    }

    fn parse_class(c: &[char], pos: &mut usize, ci: bool) -> Result<Expr, RegexCompileError> {
        let negate = if *pos < c.len() && c[*pos] == '^' {
            *pos += 1;
            true
        } else {
            false
        };
        let mut items = Vec::new();
        let mut first = true;
        while *pos < c.len() {
            if c[*pos] == ']' && !first {
                *pos += 1;
                return Ok(Expr::Class { items, negate, ci });
            }
            first = false;
            let ch = if c[*pos] == '\\' {
                *pos += 1;
                if *pos >= c.len() {
                    return Err(RegexCompileError::UnclosedCharClass);
                }
                let e = c[*pos];
                *pos += 1;
                match e {
                    'd' => {
                        items.push(ClassItem::Digit(false));
                        continue;
                    }
                    'D' => {
                        items.push(ClassItem::Digit(true));
                        continue;
                    }
                    'w' => {
                        items.push(ClassItem::Word(false));
                        continue;
                    }
                    'W' => {
                        items.push(ClassItem::Word(true));
                        continue;
                    }
                    's' => {
                        items.push(ClassItem::Space(false));
                        continue;
                    }
                    'S' => {
                        items.push(ClassItem::Space(true));
                        continue;
                    }
                    'n' => '\n',
                    'r' => '\r',
                    't' => '\t',
                    other => other,
                }
            } else {
                let ch = c[*pos];
                *pos += 1;
                ch
            };
            if *pos + 1 < c.len() && c[*pos] == '-' && c[*pos + 1] != ']' {
                *pos += 1;
                let hi = if c[*pos] == '\\' {
                    *pos += 1;
                    if *pos >= c.len() {
                        return Err(RegexCompileError::UnclosedCharClass);
                    }
                    let e = c[*pos];
                    *pos += 1;
                    match e {
                        'd' | 'D' | 'w' | 'W' | 's' | 'S' => {
                            return Err(RegexCompileError::UnexpectedToken(format!(
                                "range -\\{e}"
                            )));
                        }
                        'n' => '\n',
                        'r' => '\r',
                        't' => '\t',
                        other => other,
                    }
                } else {
                    let h = c[*pos];
                    *pos += 1;
                    h
                };
                if ch > hi {
                    return Err(RegexCompileError::UnexpectedToken(format!(
                        "inverted range {ch}-{hi}"
                    )));
                }
                items.push(ClassItem::Range(ch, hi));
            } else {
                items.push(ClassItem::Single(ch));
            }
        }
        Err(RegexCompileError::UnclosedCharClass)
    }

    fn push_state(states: &mut Vec<NfaState>, s: NfaState) -> Result<usize, RegexCompileError> {
        if states.len() >= MAX_REGEX_NFA_STATES {
            return Err(RegexCompileError::TooManyStates {
                max: MAX_REGEX_NFA_STATES,
            });
        }
        let id = states.len();
        states.push(s);
        Ok(id)
    }

    fn emit_expr(
        states: &mut Vec<NfaState>,
        expr: &Expr,
        out: usize,
    ) -> Result<usize, RegexCompileError> {
        match expr {
            Expr::Empty => Ok(out),
            Expr::AnchorStart => Self::push_state(states, NfaState::AnchorStart(out)),
            Expr::AnchorEnd => Self::push_state(states, NfaState::AnchorEnd(out)),
            Expr::WordBoundary(neg) => Self::push_state(states, NfaState::WordBoundary(*neg, out)),
            Expr::Any => Self::push_state(states, NfaState::Any(out)),
            Expr::Lit(ch, ci) => Self::push_state(states, NfaState::Lit(*ch, *ci, out)),
            Expr::Class { items, negate, ci } => Self::push_state(
                states,
                NfaState::Class {
                    items: items.clone(),
                    negate: *negate,
                    ci: *ci,
                    out,
                },
            ),
            Expr::Seq(parts) => {
                let mut cur = out;
                for part in parts.iter().rev() {
                    cur = Self::emit_expr(states, part, cur)?;
                }
                Ok(cur)
            }
            Expr::Alt(a, b) => {
                let sa = Self::emit_expr(states, a, out)?;
                let sb = Self::emit_expr(states, b, out)?;
                Self::push_state(states, NfaState::Split(sa, sb))
            }
            Expr::Rep {
                inner,
                min_one,
                unbounded,
            } => {
                if !*unbounded {
                    let sin = Self::emit_expr(states, inner, out)?;
                    Self::push_state(states, NfaState::Split(sin, out))
                } else {
                    let split_id = Self::push_state(states, NfaState::Accept)?;
                    let sin = Self::emit_expr(states, inner, split_id)?;
                    states[split_id] = NfaState::Split(sin, out);
                    Ok(if *min_one { sin } else { split_id })
                }
            }
        }
    }

    /// Evaluate `is_match` using a 4-slot MRU front-cache + bounded thread-local compiled NFA map.
    pub fn matches_cached(pattern: &str, case_insensitive: bool, text: &str) -> bool {
        use std::rc::Rc;
        type CompiledSlot = Result<Rc<SafeLinearRegex>, RegexCompileError>;
        type CacheSlot = [Option<CompiledSlot>; 2];
        struct MruEntry {
            pat: String,
            ci: bool,
            compiled: CompiledSlot,
        }
        thread_local! {
            static MRU_CACHE: std::cell::RefCell<(usize, [Option<MruEntry>; 4])> =
                const { std::cell::RefCell::new((0, [None, None, None, None])) };
            static REGEX_CACHE: std::cell::RefCell<HashMap<String, CacheSlot>> =
                std::cell::RefCell::new(HashMap::new());
        }
        if let Some(hit) = MRU_CACHE.with(|mru| {
            let borrow = mru.borrow();
            let slots = &borrow.1;
            let mut k = 0usize;
            while k < 4 {
                if let Some(ref entry) = slots[k] {
                    if entry.ci == case_insensitive && entry.pat == pattern {
                        return Some(match entry.compiled {
                            Ok(ref re) => re.is_match(text),
                            Err(_) => false,
                        });
                    }
                }
                k += 1;
            }
            None
        }) {
            return hit;
        }
        let slot_idx = usize::from(case_insensitive);
        let compiled_slot = REGEX_CACHE.with(|cell| {
            let mut map = cell.borrow_mut();
            if let Some(Some(res)) = map.get(pattern).map(|s| &s[slot_idx]) {
                return res.clone();
            }
            if map.len() >= 256 && !map.contains_key(pattern) {
                map.clear();
            }
            let compiled = Self::compile_internal(pattern, case_insensitive).map(Rc::new);
            map.entry(pattern.to_string()).or_default()[slot_idx] = Some(compiled.clone());
            compiled
        });
        let matched = compiled_slot.as_ref().is_ok_and(|re| re.is_match(text));
        MRU_CACHE.with(|mru| {
            let mut borrow = mru.borrow_mut();
            let idx = borrow.0 & 3;
            borrow.0 = borrow.0.wrapping_add(1);
            borrow.1[idx] = Some(MruEntry {
                pat: pattern.to_string(),
                ci: case_insensitive,
                compiled: compiled_slot,
            });
        });
        matched
    }

    fn add_bool_state(
        &self,
        set: &mut [bool],
        stack: &mut [usize],
        root: usize,
        at_start: bool,
        at_end: bool,
        at_wb: bool,
    ) {
        let mut top = 1;
        stack[0] = root;
        while top > 0 {
            top -= 1;
            let id = stack[top];
            if set[id] {
                continue;
            }
            set[id] = true;
            match self.states[id] {
                NfaState::Split(a, b) => {
                    stack[top] = b;
                    stack[top + 1] = a;
                    top += 2;
                }
                NfaState::AnchorStart(out) if at_start => {
                    stack[top] = out;
                    top += 1;
                }
                NfaState::AnchorEnd(out) if at_end => {
                    stack[top] = out;
                    top += 1;
                }
                NfaState::WordBoundary(neg, out) if (at_wb ^ neg) => {
                    stack[top] = out;
                    top += 1;
                }
                _ => {}
            }
        }
    }

    fn char_matches(&self, state: &NfaState, ch: char) -> Option<usize> {
        match state {
            NfaState::Any(out) if ch != '\n' => Some(*out),
            NfaState::Lit(t, ci, out) => char_eq(ch, *t, *ci).then_some(*out),
            NfaState::Class {
                items,
                negate,
                ci,
                out,
            } => {
                let hit = items.iter().any(|it| it.matches(ch, *ci));
                (hit ^ *negate).then_some(*out)
            }
            _ => None,
        }
    }

    fn add_u128_state(
        &self,
        set: &mut u128,
        stack: &mut [usize; 256],
        root: usize,
        at_start: bool,
        at_end: bool,
        at_wb: bool,
    ) {
        let mut top = 1;
        stack[0] = root;
        while top > 0 {
            top -= 1;
            let id = stack[top];
            let bit = 1u128 << id;
            if (*set & bit) != 0 {
                continue;
            }
            *set |= bit;
            match self.states[id] {
                NfaState::Split(a, b) => {
                    stack[top] = b;
                    stack[top + 1] = a;
                    top += 2;
                }
                NfaState::AnchorStart(out) if at_start => {
                    stack[top] = out;
                    top += 1;
                }
                NfaState::AnchorEnd(out) if at_end => {
                    stack[top] = out;
                    top += 1;
                }
                NfaState::WordBoundary(neg, out) if (at_wb ^ neg) => {
                    stack[top] = out;
                    top += 1;
                }
                _ => {}
            }
        }
    }

    fn is_match_u128(&self, text: &str) -> bool {
        let len = text.len();
        let anchored = matches!(self.states[self.start], NfaState::AnchorStart(_));
        let eps = self.eps_u128.as_slice();
        if text.is_ascii() {
            let bytes = text.as_bytes();
            let mask_slice = self.ascii_mask.as_slice();
            let out_slice = self.state_out.as_slice();
            let first_w = if len > 0 {
                let b0 = bytes[0];
                b0.is_ascii_alphanumeric() || b0 == b'_'
            } else {
                false
            };
            let init_flags = 1usize | (((len == 0) as usize) << 1) | ((first_w as usize) << 2);
            let mut curr = eps[self.start][init_flags];
            if (curr & 1) != 0 {
                return true;
            }
            let start_eps = &eps[self.start];
            let mut cur_w = first_w;
            let mut i = 0usize;
            while i < len {
                let b = bytes[i];
                let at_end = i + 1 == len;
                let next_w = if !at_end {
                    let bn = bytes[i + 1];
                    bn.is_ascii_alphanumeric() || bn == b'_'
                } else {
                    false
                };
                let flags = ((at_end as usize) << 1) | (((cur_w != next_w) as usize) << 2);
                cur_w = next_w;
                let mut next = 0u128;
                let mut bits = curr & mask_slice[b as usize];
                while bits != 0 {
                    let sid = bits.trailing_zeros() as usize;
                    bits &= bits - 1;
                    next |= eps[out_slice[sid] as usize][flags];
                }
                if !anchored {
                    next |= start_eps[flags];
                } else if next == 0 {
                    return false;
                }
                curr = next;
                if (curr & 1) != 0 {
                    return true;
                }
                i += 1;
            }
            return false;
        }
        let init_flags = 1usize
            | (usize::from(len == 0) << 1)
            | (usize::from(text.chars().next().is_some_and(is_word_char)) << 2);
        let mut curr = eps[self.start][init_flags];
        if (curr & 1) != 0 {
            return true;
        }
        for (byte_idx, ch) in text.char_indices() {
            let next_byte = byte_idx + ch.len_utf8();
            let at_end = next_byte == len;
            let at_wb =
                is_word_char(ch) != text[next_byte..].chars().next().is_some_and(is_word_char);
            let flags = (usize::from(at_end) << 1) | (usize::from(at_wb) << 2);
            let mut next = 0u128;
            let mut bits = curr;
            while bits != 0 {
                let sid = bits.trailing_zeros() as usize;
                bits &= bits - 1;
                if let Some(out) = self.char_matches(&self.states[sid], ch) {
                    next |= eps[out][flags];
                }
            }
            if !anchored {
                next |= eps[self.start][flags];
            } else if next == 0 {
                return false;
            }
            curr = next;
            if (curr & 1) != 0 {
                return true;
            }
        }
        false
    }

    /// Linear-time $O(|P| \cdot |S|)$ match check using `u128` register bitsets (`<= 128` states) or `Vec<bool>`.
    pub fn is_match(&self, text: &str) -> bool {
        let n = self.states.len();
        if n <= 128 {
            self.is_match_u128(text)
        } else {
            let mut c_vec = vec![false; n];
            let mut n_vec = vec![false; n];
            let mut s_vec = vec![0usize; n * 2];
            self.is_match_bufs(text, &mut c_vec, &mut n_vec, &mut s_vec)
        }
    }

    fn is_match_bufs<'a>(
        &self,
        text: &str,
        mut curr: &'a mut [bool],
        mut next: &'a mut [bool],
        stack: &mut [usize],
    ) -> bool {
        let len = text.len();
        let anchored = matches!(self.states[self.start], NfaState::AnchorStart(_));
        let init_wb = text.chars().next().is_some_and(is_word_char);
        self.add_bool_state(curr, stack, self.start, true, len == 0, init_wb);
        if curr[0] {
            return true;
        }
        for (byte_idx, ch) in text.char_indices() {
            let next_byte = byte_idx + ch.len_utf8();
            let at_end = next_byte == len;
            let at_wb =
                is_word_char(ch) != text[next_byte..].chars().next().is_some_and(is_word_char);
            next.fill(false);
            let mut any_next = false;
            for (sid, &active) in curr.iter().enumerate() {
                if active {
                    if let Some(out) = self.char_matches(&self.states[sid], ch) {
                        self.add_bool_state(next, stack, out, false, at_end, at_wb);
                        any_next = true;
                    }
                }
            }
            if !anchored {
                self.add_bool_state(next, stack, self.start, false, at_end, at_wb);
            } else if !any_next {
                return false;
            }
            std::mem::swap(&mut curr, &mut next);
            if curr[0] {
                return true;
            }
        }
        false
    }

    #[allow(clippy::too_many_arguments)]
    fn add_span(
        &self,
        set: &mut [Option<usize>],
        stack: &mut Vec<(usize, usize)>,
        root: usize,
        st: usize,
        at_start: bool,
        at_end: bool,
        at_wb: bool,
    ) {
        stack.push((root, st));
        while let Some((id, s_byte)) = stack.pop() {
            if matches!(set[id], Some(old) if old <= s_byte) {
                continue;
            }
            set[id] = Some(s_byte);
            match self.states[id] {
                NfaState::Split(a, b) => {
                    stack.push((b, s_byte));
                    stack.push((a, s_byte));
                }
                NfaState::AnchorStart(out) if at_start => stack.push((out, s_byte)),
                NfaState::AnchorEnd(out) if at_end => stack.push((out, s_byte)),
                NfaState::WordBoundary(neg, out) if (at_wb ^ neg) => stack.push((out, s_byte)),
                _ => {}
            }
        }
    }

    /// Find the leftmost-longest match `(start_byte, end_byte)` in `text` in $O(|P| \cdot |S|)$ time.
    pub fn find(&self, text: &str) -> Option<(usize, usize)> {
        self.find_at(text, 0)
    }

    fn find_at(&self, text: &str, min_start: usize) -> Option<(usize, usize)> {
        let n_states = self.states.len();
        let mut curr: Vec<Option<usize>> = vec![None; n_states];
        let mut next: Vec<Option<usize>> = vec![None; n_states];
        let mut stack = Vec::with_capacity(n_states);
        let len = text.len();
        let mut best: Option<(usize, usize)> = None;
        let prev_w = text[..min_start]
            .chars()
            .next_back()
            .is_some_and(is_word_char);
        let init_wb = prev_w != text[min_start..].chars().next().is_some_and(is_word_char);
        self.add_span(
            &mut curr,
            &mut stack,
            self.start,
            min_start,
            min_start == 0,
            min_start == len,
            init_wb,
        );
        if let Some(st) = curr[0] {
            best = Some((st, min_start));
        }
        for (off, ch) in text[min_start..].char_indices() {
            let byte_idx = min_start + off;
            let next_byte = byte_idx + ch.len_utf8();
            let at_end = next_byte == len;
            let at_wb =
                is_word_char(ch) != text[next_byte..].chars().next().is_some_and(is_word_char);
            next.fill(None);
            for (sid, slot) in curr.iter().enumerate() {
                if let Some(st) = *slot {
                    if let Some(out) = self.char_matches(&self.states[sid], ch) {
                        self.add_span(&mut next, &mut stack, out, st, false, at_end, at_wb);
                    }
                }
            }
            if best.is_none() {
                self.add_span(
                    &mut next, &mut stack, self.start, next_byte, false, at_end, at_wb,
                );
            }
            std::mem::swap(&mut curr, &mut next);
            if let Some(st) = curr[0] {
                if best.is_none_or(|(bs, be)| st < bs || (st == bs && next_byte >= be)) {
                    best = Some((st, next_byte));
                }
            }
            if let Some((bs, _)) = best {
                if curr.iter().all(|s| s.is_none_or(|st| st > bs)) {
                    break;
                }
            }
        }
        best
    }

    /// Replace all non-overlapping matches in `text` with `replacement`.
    pub fn replace_all(&self, text: &str, replacement: &str) -> String {
        let mut out = String::with_capacity(text.len());
        let mut pos = 0;
        let mut emitted = 0;
        while pos <= text.len() {
            let Some((ms, me)) = self.find_at(text, pos) else {
                break;
            };
            out.push_str(&text[emitted..ms]);
            out.push_str(replacement);
            emitted = me;
            if me > pos {
                pos = me;
            } else if me < text.len() {
                let step = text[me..].chars().next().map_or(1, |c| c.len_utf8());
                pos = me + step;
            } else {
                break;
            }
        }
        out.push_str(&text[emitted..]);
        out
    }
}

#[cfg(test)]
mod macro_tests {
    use super::*;

    #[test]
    fn test_double_brace_char_user_target_macros() {
        let mut ctx = HashMap::new();
        ctx.insert("char", "Draco");
        ctx.insert("user", "Alex");
        ctx.insert("target", "Harry");

        let tpl = "{{char}} glances at {{target}} beside {{user}}!";
        assert_eq!(
            SafeLinearMacroEngine::substitute_refs(tpl, &ctx),
            "Draco glances at Harry beside Alex!"
        );
    }

    #[test]
    fn test_safe_linear_regex_features_and_replace() {
        let re = SafeLinearRegex::compile("(?i)^(draco|harry)\\s+casts\\s+[a-z]+!$").unwrap();
        assert!(re.is_match("Draco casts Serpensortia!"));
        assert!(!re.is_match("Ron casts Serpensortia!"));
        let tag_re = SafeLinearRegex::compile("@\\w+").unwrap();
        assert_eq!(tag_re.find("hi @luffy_01!"), Some((3, 12)));
        assert_eq!(
            tag_re.replace_all("ping @harry and @draco", "[companion]"),
            "ping [companion] and [companion]"
        );

        let wb = SafeLinearRegex::compile("(?i)\\b(draco|harry)\\b").unwrap();
        assert!(wb.is_match("Hey Draco!"));
        assert!(!wb.is_match("Hey draconian!"));
        assert!(!wb.is_match("Hey bdracob!"));
        assert_eq!(
            wb.replace_all("Draco vs draconian vs HARRY", "[wiz]"),
            "[wiz] vs draconian vs [wiz]"
        );
    }

    #[test]
    fn test_safe_linear_regex_edge_cases_and_errors() {
        let empty = SafeLinearRegex::compile("").unwrap();
        assert!(empty.is_match(""));
        assert!(empty.is_match("🌸"));
        assert!(SafeLinearRegex::compile("^$").unwrap().is_match(""));
        assert!(!SafeLinearRegex::compile("^$").unwrap().is_match("a"));

        let neg = SafeLinearRegex::compile("^[^0-9]+\\d+$").unwrap();
        assert!(neg.is_match("Gear5"));
        assert!(!neg.is_match("12345"));

        let cls_esc = SafeLinearRegex::compile("^[\\S]+$").unwrap();
        assert!(cls_esc.is_match("straw_hats"));
        assert!(!cls_esc.is_match("straw hats"));

        let cross_range = SafeLinearRegex::compile("(?i)^[Z-a]+$").unwrap();
        assert!(cross_range.is_match("Zz_Aa"));
        assert!(!cross_range.is_match("b"));

        let scoped_ci = SafeLinearRegex::compile("^(?i:draco)_HARRY$").unwrap();
        assert!(scoped_ci.is_match("DrAcO_HARRY"));
        assert!(!scoped_ci.is_match("DrAcO_harry"));

        let uni_ci = SafeLinearRegex::compile("(?i)pokémon").unwrap();
        assert!(uni_ci.is_match("POKÉMON"));

        let uni = SafeLinearRegex::compile("🌸+.*⚡").unwrap();
        assert_eq!(uni.replace_all("a🌸🌸日本語⚡b", "!"), "a!b");
        assert_eq!(
            SafeLinearRegex::compile("^")
                .unwrap()
                .replace_all("abc", ">"),
            ">abc"
        );

        assert!(SafeLinearRegex::compile("*bad").is_err());
        assert!(SafeLinearRegex::compile("bad)").is_err());
        assert!(SafeLinearRegex::compile("trail\\").is_err());
        assert!(SafeLinearRegex::compile("[z-a]").is_err());
        let state_bomb = "(a?b?c?d?e?f?g?h?)".repeat(60);
        assert!(SafeLinearRegex::compile(&state_bomb).is_err());
    }
}
