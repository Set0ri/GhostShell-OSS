/**
 * GhostNShell 2.0 — Shell UI Rig Shared Types, Presets & Constants (`types.js`)
 *
 * @typedef {Object} Rect
 * @property {number} left
 * @property {number} top
 * @property {number} right
 * @property {number} bottom
 *
 * @typedef {Object} SafeViewport
 * @property {number} width
 * @property {number} height
 * @property {number} safeLeft
 * @property {number} safeTop
 * @property {number} safeRight
 * @property {number} safeBottom
 * @property {number} imeHeight
 * @property {'desktop' | 'mobile_portrait' | 'mobile_landscape'} mode
 *
 * @typedef {Object} MotionTokens
 * @property {number} shellScale
 * @property {number} uiScale
 * @property {number} notifScale
 * @property {number} shellFps
 * @property {number} chatFreqSec
 * @property {number} enterMs
 * @property {number} exitMs
 * @property {number} morphMs
 * @property {number} staggerMs
 * @property {number} springOvershoot
 * @property {number} hoverDwellMs
 * @property {boolean} hoverModalEnabled
 * @property {boolean} doNotDisturb
 * @property {boolean} hideChatBubble
 * @property {number} dragThresholdPx
 * @property {number} glassBlurPx
 * @property {number} surfaceAlpha
 * @property {number} simulatedLatencyMs
 *
 * @typedef {Object} TranscriptEntry
 * @property {string} id
 * @property {'you' | 'them'} sender
 * @property {string} text
 * @property {boolean} [streaming]
 * @property {boolean} [typing]
 * @property {number} ts
 */

export const DEFAULT_MOTION_TOKENS = Object.freeze({
  shellScale: 1.0,
  uiScale: 1.0,
  notifScale: 1.0,
  shellFps: 24,
  chatFreqSec: 25,
  enterMs: 220,
  exitMs: 150,
  morphMs: 260,
  staggerMs: 28,
  springOvershoot: 1.32,
  hoverDwellMs: 140,
  hoverModalEnabled: true,
  doNotDisturb: false,
  hideChatBubble: false,
  dragThresholdPx: 5,
  glassBlurPx: 48,
  surfaceAlpha: 0.80,
  simulatedLatencyMs: 550,
});

export const SHELL_SCALE_PRESETS = Object.freeze([0.5, 0.75, 1.0, 1.25, 1.5, 1.85]);

/** Clean 3-preset Size toggle for the Shell UI Settings Tray (`Small 75%` / `Default 100%` / `Large 145%`) */
export const SHELL_SIZE_3_PRESETS = Object.freeze([
  { id: 'small', scale: 0.75, shortLabel: 'S · 75%', toastLabel: 'Small (75%)' },
  { id: 'default', scale: 1.0, shortLabel: 'M · 100%', toastLabel: 'Default (100%)' },
  { id: 'large', scale: 1.45, shortLabel: 'L · 145%', toastLabel: 'Large (145%)' },
]);

export const SHELL_FPS_PRESETS = Object.freeze([8, 12, 16, 24, 30, 60]);

/** `0` = Off; positive values = seconds between autonomous incoming chat notifications */
export const CHAT_FREQ_PRESETS = Object.freeze([0, 4, 8, 12, 25, 60]);

/**
 * Formats a chat frequency value in seconds (`0` -> `'Off'`, `12` -> `'12s'`).
 * @param {number} sec
 * @returns {string}
 */
export function formatChatFreqLabel(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return s <= 0 ? 'Off' : `${s}s`;
}

/**
 * Formats an unread notification badge count using compact single-digit + `9+` best practice
 * (`1..9` -> `'1'..'9'`, `>= 10` -> `'9+'`) so the green badge dot stays circular and compact.
 * @param {number} count
 * @returns {string}
 */
export function formatCompactBadgeCount(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n <= 0) return '';
  return n > 9 ? '9+' : String(n);
}

export const SLASH_COMMANDS = Object.freeze([
  { cmd: '/meat', label: '/meat', sublabel: 'Drop juicy Pirate Meat to forage' },
  { cmd: '/coin', label: '/coin', sublabel: 'Drop a gleaming Gold Coin' },
  { cmd: '/cake', label: '/cake', sublabel: 'Drop Strawberry Shortcake treat' },
  { cmd: '/snooze', label: '/snooze', sublabel: 'Enter peaceful Zzz sleep (mutes UI & alerts)' },
  { cmd: '/wake', label: '/wake', sublabel: 'Wake sleeping companion' },
  { cmd: '/pin', label: '/pin', sublabel: 'Pin or unpin companion spot' },
  { cmd: '/hover', label: '/hover', sublabel: 'Toggle shell on-hover status modal' },
  { cmd: '/dnd', label: '/dnd', sublabel: 'Toggle Do Not Disturb (turn off bubbles & messages)' },
  { cmd: '/size', label: '/size', sublabel: 'Toggle 3 size presets (S / M / L)' },
  { cmd: '/theme', label: '/theme', sublabel: 'Switch UI theme preset' },
  { cmd: '/light', label: '/light', sublabel: 'Toggle Living Light floor aura' },
  { cmd: '/signature', label: '/signature', sublabel: 'Signature move / suit morph' },
  { cmd: '/center', label: '/center', sublabel: 'Recall companion to center floor' },
  { cmd: '/walk', label: '/walk', sublabel: 'Release hold & patrol floor' },
  { cmd: '/climb', label: '/climb', sublabel: 'Scale nearest screen wall' },
  { cmd: '/jump', label: '/jump', sublabel: 'Spring upward impulse' },
  { cmd: '/clear', label: '/clear', sublabel: 'Clear active chat bubble' },
]);

export const QUICK_BENCH_ACTIONS = Object.freeze([
  'idle', 'walk', 'run', 'dash', 'jump', 'climb',
  'ceiling', 'sit', 'sleep', 'cheer', 'blush', 'eat_popcorn',
  'special', 'duel', 'forage', 'wave', 'study', 'meditate',
]);

export const SAMPLE_SPEECH_LINES = Object.freeze({
  short: 'Hey! Ready when you are.',
  medium: 'Hover over this speech bubble to pause its timer, or click anywhere on it to reply!',
  long: 'Testing multi-line edge clamping and dynamic beak tracking! Even if you drag me to the top-right ceiling corner or far-left wall, this bubble stays 100% inside the safe screen bounds.',
});

export const SAMPLE_UNREAD_SNIPPETS = Object.freeze([
  'Quick thought — want to check how the expanded tray feels?',
  'I found a shiny gold coin near the taskbar corner!',
  'Ping! Click this badge to expand Talk & reset backoff.',
  'Try switching to Mobile mode at the top bar!',
]);

export const PROACTIVE_COMPANION_MESSAGES = Object.freeze({
  ghostshell: [
    'Mech telemetry green — hover my chat badge to preview, or click to reply!',
    'Patrolling the taskbar perimeter. Need me to pin in place while you code?',
    'Quick check-in: try dismissing my tray without reading to feel exponential snooze.',
    'Cockpit sensors spotted a clean edge — want me to climb the right screen wall?',
  ],
  ghostshell_ghost: [
    'Boo! Drifting out of the mech suit for a quick stretch.',
    'Floating softly — hover this glass bubble to peek before opening chat!',
    'Everything feels weightless at 24 FPS. Try 12 FPS for anime on-twos!',
  ],
  luffy_24fps: [
    'Hey!! Do we have any snacks or popcorn down by the taskbar?!',
    'I spotted an adventure on the other side of your monitor!',
    'Tap my chat bubble — lets set sail or try a spring jump!',
  ],
  pikachu_24fps: [
    'Pika-pi! Static sparks are charged and ready whenever you need a break!',
    'Pika? Noticed you working hard — hover here for a quick peek!',
  ],
  rei_ayanami_24fps: [
    'Quiet check-in. Standing by near the edge until you need me.',
    'All systems nominal. Click this bubble anytime to talk.',
  ],
  frieren_24fps: [
    'I found an obscure UI grimoire tucked behind your dock...',
    'No rush to reply — if you dismiss me, I will snooze politely.',
  ],
  gengar_24fps: [
    'Hehehe... hiding in your ambient drop shadow!',
    'Peek-a-boo from the corner! Click the bubble if you dare.',
  ],
  default: SAMPLE_UNREAD_SNIPPETS,
});

export const EDGE_TELEPORT_ZONES = Object.freeze([
  { id: 'tl', label: 'Top-Left', nx: 0.04, ny: 0.08, pose: 'ceiling' },
  { id: 'tc', label: 'Ceiling', nx: 0.50, ny: 0.07, pose: 'ceiling' },
  { id: 'tr', label: 'Top-Right', nx: 0.96, ny: 0.08, pose: 'ceiling' },
  { id: 'ml', label: 'Left Wall', nx: 0.04, ny: 0.52, pose: 'climb' },
  { id: 'mc', label: 'Center', nx: 0.50, ny: 0.58, pose: 'idle' },
  { id: 'mr', label: 'Right Wall', nx: 0.96, ny: 0.52, pose: 'climb' },
  { id: 'bl', label: 'Bottom-Left', nx: 0.05, ny: 1.0, pose: 'idle' },
  { id: 'bc', label: 'Floor', nx: 0.48, ny: 1.0, pose: 'idle' },
  { id: 'br', label: 'Bottom-Right', nx: 0.95, ny: 1.0, pose: 'idle' },
]);

/**
 * Computes proportional reading TTL in milliseconds for an overhead speech bubble:
 * $\text{TTL} = \text{clamp}(3.5 + 0.38 \cdot N_{\text{words}}, 4.5, 12.0)\text{ s}$
 * @param {string} text
 * @returns {number}
 */
export function computeSpeechReadingTtlMs(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  const secs = Math.max(4.5, Math.min(12.0, 3.5 + 0.38 * words));
  return Math.round(secs * 1000);
}
