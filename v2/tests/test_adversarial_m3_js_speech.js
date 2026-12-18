'use strict';

/**
 * Empirical Adversarial Stress Test Suite for Milestone M3 — JavaScript Overlay Speech Sanitizer
 *
 * Tests `sanitizeSpeechBubbleText` exported from `apps/desktop/renderer/js/overlay_runtime.js`:
 * 1. Unclosed <thought> / <think> streaming traces
 * 2. Nested brackets and non-telemetry code/arrays (e.g. array[0], [1, 2])
 * 3. Multiline tags and complex OODA/sensory tags
 * 4. Provider headers ([gemini-1.5-pro], [claude-3-5-sonnet], [openai:gpt-4o], etc.)
 * 5. Empty string collapse behavior
 */

const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');

// Minimal mock DOM environment for importing overlay_runtime.js
class MiniElement {
  constructor(tagName = 'div') {
    this.tagName = String(tagName).toUpperCase();
    this.className = '';
    this.style = {};
    this.children = [];
    this.classList = {
      add: () => {},
      remove: () => {},
      toggle: () => {},
      contains: () => false,
    };
  }
  querySelector() { return null; }
  querySelectorAll() { return []; }
}

global.window = {
  ghostHost: { callHostRpc: async () => ({}), setOverlayClickThrough: () => {} },
  addEventListener: () => {},
  removeEventListener: () => {},
};
global.document = {
  createElement: (tag) => new MiniElement(tag),
  documentElement: new MiniElement('html'),
  body: new MiniElement('body'),
  getElementById: () => null,
  elementFromPoint: () => null,
};

async function runM3JsSpeechAdversarialTests() {
  console.log('=== Starting Adversarial M3 JavaScript Speech Sanitizer Stress Suite ===\n');

  const { sanitizeSpeechBubbleText } = await import(
    pathToFileURL(path.join(__dirname, '..', '..', 'apps', 'desktop', 'alternate', 'renderer', 'js', 'overlay_runtime.js')).href
  );

  assert.strictEqual(typeof sanitizeSpeechBubbleText, 'function', 'sanitizeSpeechBubbleText must be exported');

  // --------------------------------------------------------------------------
  // TEST 1: Unclosed <thought> / <think> Streaming Traces
  // --------------------------------------------------------------------------
  console.log('[Test 1] Unclosed <thought> and <think> Streaming Traces');
  assert.strictEqual(sanitizeSpeechBubbleText('<thought>Thinking in progress...'), '');
  assert.strictEqual(sanitizeSpeechBubbleText('<think>Streaming tokens one by one...'), '');
  assert.strictEqual(sanitizeSpeechBubbleText('<THOUGHT>Uppercase streaming thought...'), '');
  assert.strictEqual(sanitizeSpeechBubbleText('<THINK>Uppercase streaming think...'), '');

  // Trailing unclosed thought after valid user dialogue -> dialogue preserved
  assert.strictEqual(
    sanitizeSpeechBubbleText('Hello companion! <thought>thinking in the background'),
    'Hello companion!'
  );
  assert.strictEqual(
    sanitizeSpeechBubbleText('Working on it! <think>analyzing code stream...'),
    'Working on it!'
  );

  // Completed thought followed by unclosed think
  assert.strictEqual(
    sanitizeSpeechBubbleText('<thought>Step 1</thought> Intermediate text. <think>Still streaming Step 2...'),
    'Intermediate text.'
  );

  // Completed think followed by visible dialogue
  assert.strictEqual(
    sanitizeSpeechBubbleText('<think>Done pondering</think> Here is your answer!'),
    'Here is your answer!'
  );
  console.log('  -> PASS: All unclosed and completed streaming thought/think blocks correctly handled.');

  // --------------------------------------------------------------------------
  // TEST 2: Nested Brackets and Non-Telemetry Arrays
  // --------------------------------------------------------------------------
  console.log('\n[Test 2] Nested Brackets and Edge-Case Brackets');
  assert.strictEqual(
    sanitizeSpeechBubbleText('Normal array[0] and [1, 2] reference'),
    'Normal array[0] and [1, 2] reference'
  );
  assert.strictEqual(
    sanitizeSpeechBubbleText('Matrix lookup: grid[row[i]][col[j]]'),
    'Matrix lookup: grid[row[i]][col[j]]'
  );
  assert.strictEqual(
    sanitizeSpeechBubbleText('Allowed range is [10, 20] or [100, 200]'),
    'Allowed range is [10, 20] or [100, 200]'
  );
  assert.strictEqual(
    sanitizeSpeechBubbleText('See [Note: remember the milk] for details'),
    'See [Note: remember the milk] for details'
  );
  assert.strictEqual(
    sanitizeSpeechBubbleText('Markdown link [click here](https://example.com)'),
    'Markdown link [click here](https://example.com)'
  );
  assert.strictEqual(
    sanitizeSpeechBubbleText('Check out the [Attachment] section.'),
    'Check out the [Attachment] section.'
  );
  console.log('  -> PASS: Non-telemetry brackets and array indexes strictly preserved without distortion.');

  // --------------------------------------------------------------------------
  // TEST 3: Multiline Tags and Complex OODA/Sensory Tags
  // --------------------------------------------------------------------------
  console.log('\n[Test 3] Multiline Tags and Complex OODA Tags');
  assert.strictEqual(
    sanitizeSpeechBubbleText('[OODA Workspace Shift hash=12345] I noticed you switched windows.'),
    'I noticed you switched windows.'
  );
  assert.strictEqual(
    sanitizeSpeechBubbleText('[Desktop Screenshot width=1920 height=1080] Your layout is clean.'),
    'Your layout is clean.'
  );
  assert.strictEqual(
    sanitizeSpeechBubbleText('[Live Screen Share active=true] Broadcast running smoothly.'),
    'Broadcast running smoothly.'
  );
  assert.strictEqual(
    sanitizeSpeechBubbleText('[Attached file: notes.txt] I reviewed your notes.'),
    'I reviewed your notes.'
  );
  assert.strictEqual(
    sanitizeSpeechBubbleText('[OODA Workspace Shift\nhash=98765\napp=vscode] Coding mode detected!'),
    'Coding mode detected!'
  );
  assert.strictEqual(
    sanitizeSpeechBubbleText('[Desktop Screenshot\nw=1920\nh=1080]\nVisual state captured.'),
    'Visual state captured.'
  );
  console.log('  -> PASS: All complex and multiline OODA/sensory tags stripped cleanly.');

  // --------------------------------------------------------------------------
  // TEST 4: Provider Headers and Prefix Stripping
  // --------------------------------------------------------------------------
  console.log('\n[Test 4] Provider Headers and Prefix Stripping');
  assert.strictEqual(sanitizeSpeechBubbleText('[gemini-1.5-pro] Hello from Gemini!'), 'Hello from Gemini!');
  assert.strictEqual(sanitizeSpeechBubbleText('[claude-3-5-sonnet]: I am Claude.'), 'I am Claude.');
  assert.strictEqual(sanitizeSpeechBubbleText('[openai:gpt-4o]: Direct OpenAI reply.'), 'Direct OpenAI reply.');
  assert.strictEqual(sanitizeSpeechBubbleText('[deepseek-r1]: Calculation finished.'), 'Calculation finished.');
  assert.strictEqual(sanitizeSpeechBubbleText('[anthropic/claude-3.5-sonnet] Affirmed.'), 'Affirmed.');
  assert.strictEqual(sanitizeSpeechBubbleText('[ollama:llama3] Local response ready.'), 'Local response ready.');
  assert.strictEqual(sanitizeSpeechBubbleText('[system]: Instructions followed.'), 'Instructions followed.');
  assert.strictEqual(sanitizeSpeechBubbleText('[assistant]: At your service.'), 'At your service.');
  assert.strictEqual(sanitizeSpeechBubbleText('[bot] - Automated notification.'), 'Automated notification.');
  assert.strictEqual(sanitizeSpeechBubbleText('[claude]: — Ready when you are.'), 'Ready when you are.');
  console.log('  -> PASS: All provider/system headers and leading colons/dashes stripped cleanly.');

  // --------------------------------------------------------------------------
  // TEST 5: Empty String Collapse Behavior
  // --------------------------------------------------------------------------
  console.log('\n[Test 5] Empty String Collapse Behavior');
  assert.strictEqual(sanitizeSpeechBubbleText('[OODA Workspace Shift hash=12345]'), '');
  assert.strictEqual(sanitizeSpeechBubbleText('<thought>just thinking</thought>'), '');
  assert.strictEqual(sanitizeSpeechBubbleText('<think>internal monologue</think>'), '');
  assert.strictEqual(sanitizeSpeechBubbleText('[gemini-1.5-pro]: <thought>only thoughts</thought>'), '');
  assert.strictEqual(
    sanitizeSpeechBubbleText('[claude-3-5-sonnet]: [Desktop Screenshot width=1920 height=1080] <think>streaming</think>'),
    ''
  );
  assert.strictEqual(sanitizeSpeechBubbleText('[Live Screen Share active=true][Attached file: test.rs]'), '');
  assert.strictEqual(sanitizeSpeechBubbleText(''), '');
  assert.strictEqual(sanitizeSpeechBubbleText(null), '');
  assert.strictEqual(sanitizeSpeechBubbleText(undefined), '');
  assert.strictEqual(sanitizeSpeechBubbleText('   \n\t  '), '');
  console.log('  -> PASS: Telemetry-only, null, and whitespace inputs collapse strictly to empty string.');

  console.log('\n=== ALL M3 JAVASCRIPT SPEECH SANITIZER STRESS TESTS PASSED ===');
}

runM3JsSpeechAdversarialTests().catch((err) => {
  console.error('\nFAIL: M3 JavaScript Speech Sanitizer Test Failed:', err);
  process.exit(1);
});
