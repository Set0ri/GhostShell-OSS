// @ts-check
/**
 * Multi-layer Speech Bubble Sanitizer (`speech_sanitizer.js`)
 *
 * Strips internal OODA telemetry, desktop screenshot annotations, `<thought>`/`<think>` blocks,
 * and provider/system prefixes before rendering companion dialogue in L2 speech clouds.
 */

/**
 * Removes complete and trailing unclosed `<thought>...</thought>` and `<think>...</think>` blocks.
 *
 * @param {string} input
 * @returns {string}
 */
export function stripThoughtBlocks(input) {
  return input
    .replace(/<(thought|think)>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(thought|think)>[\s\S]*$/gi, '');
}

/**
 * Removes internal `[OODA ...]`, `[Desktop Screenshot ...]`, `[Live Screen Share ...]`,
 * and `[Attached file: ...]` bracketed telemetry annotations.
 *
 * @param {string} input
 * @returns {string}
 */
export function stripTelemetryTags(input) {
  return input
    .replace(/\[OODA[^\]]*\]/gi, '')
    .replace(/\[Desktop Screenshot[^\]]*\]/gi, '')
    .replace(/\[Live Screen Share[^\]]*\]/gi, '')
    .replace(/\[Attached file:[^\]]*\]/gi, '');
}

/**
 * Removes bracketed LLM/provider role prefixes such as `[gemini]:`, `[claude]`, `[assistant]:`.
 *
 * @param {string} input
 * @returns {string}
 */
export function stripProviderPrefixes(input) {
  return input.replace(
    /\[(gemini|claude|openai|ollama|deepseek|anthropic|system|chatgpt|assistant|bot)[^\]]*\]:?/gi,
    ''
  );
}

/**
 * Cleans leftover leading punctuation from stripped prefixes and normalizes runs of whitespace.
 *
 * @param {string} input
 * @returns {string}
 */
export function normalizeSpeechWhitespace(input) {
  return input
    .replace(/^[\s:\-\u2013\u2014]+/, '')
    .replace(/[ \t\r\f\v]+/g, ' ')
    .replace(/\n\s*\n/g, '\n')
    .trim();
}

/**
 * Multi-layer Speech Bubble Sanitizer (`sanitizeSpeechBubbleText`).
 * Strips internal OODA telemetry, desktop screenshot annotations, thought/think blocks,
 * and provider/system prefixes from companion dialogue.
 *
 * @param {unknown} raw
 * @returns {string}
 */
export function sanitizeSpeechBubbleText(raw) {
  if (!raw) return '';
  let str = String(raw);
  str = stripThoughtBlocks(str);
  str = stripTelemetryTags(str);
  str = stripProviderPrefixes(str);
  str = normalizeSpeechWhitespace(str);
  return str;
}
