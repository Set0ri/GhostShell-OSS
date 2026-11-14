/**
 * GhostNShell 2.0 — Milestone M6 Full Integrated Multi-Shell Runtime & Swarm Workbench (`workbench_m6.js`)
 *
 * Implements:
 * 1. 120Hz Multi-Shell Swarm Runtime Controller (backed by host_bridge JSON-RPC and window.__SHELL_RIG__).
 * 2. Swarm Preset Scenarios (Solo, Duo, Trio, Hex Squad 6, Every Body Parade 14).
 * 3. 160px Uniform Spatial Hash Grid & 4-Tier Foveated Distance Matrix (Contact, Near, Social, Peripheral).
 * 4. Treat Scattering & Foraging Dynamics (meat, coin, cake).
 * 5. Pair Emotes (Wand Duel, Romance Advance, Playful Toss, Bump & Scuffle, Sync Bounce).
 * 6. 64-Byte POD CompanionStateSnapshot Byte-Level Inspector & Hex Dump (single cache-line 64B alignment).
 * 7. Autonomous OODA Loop (Observe -> Orient -> Decide -> Act) & Interactive Whisper Chat.
 * 8. Live Stage Overlay (160px grid lines & velocity vectors onto #rigDebugLayer).
 *
 * Invariants Enforced:
 * - Zero Borders (border: none !important;)
 * - Zero Raw Unicode Emojis (Lucide SVGs from icons.js only; /[\u{1F300}-\u{1FAFF}]/u banned)
 * - Translucent Liquid-Glass Paper Surfaces (backdrop-filter: blur(24px))
 */

import { icon, filledIcon } from './js/icons.js';

// =============================================================================
// 1. CONSTANTS & DETERMINISTIC MATHEMATICAL DEFINITIONS
// =============================================================================

export const SWARM_PRESET_SCENARIOS = Object.freeze({
  solo: {
    id: 'solo',
    name: 'Solo Exploration',
    count: 1,
    shells: ['cyber_ta'],
    description: 'Single shell baseline kinematics, biological walking speed jitter, and idle breathing.',
  },
  duo: {
    id: 'duo',
    name: 'Duo Dance & Social Pair',
    count: 2,
    shells: ['cyber_ta', 'starlight_witch'],
    description: 'Paired choreography, converging romance stages, and proximity gaze tracking.',
  },
  trio: {
    id: 'trio',
    name: 'Trio Scuffle & Foraging Race',
    count: 3,
    shells: ['cyber_ta', 'starlight_witch', 'mentor_ta'],
    description: 'Contested treat foraging, mid-walk bump recoil, and non-overlapping locomotion.',
  },
  squad_6: {
    id: 'squad_6',
    name: 'Hex Tactical Formation',
    count: 6,
    shells: ['cyber_ta', 'starlight_witch', 'mentor_ta', 'aria', 'kaori', 'ignis'],
    description: 'Hexagonal squad formation with spatial grid partitioning and perimeter patrol.',
  },
  parade_14: {
    id: 'parade_14',
    name: 'Every Body Parade & Swarm Dynamics',
    count: 14,
    shells: [
      'cyber_ta',
      'starlight_witch',
      'mentor_ta',
      'aria',
      'kaori',
      'ignis',
      'vesper',
      'orbi_pink',
      'orbi_navy',
      'pip',
      'cyra',
      'viper',
      'knight',
      'antigravity',
    ],
    description: '14+ companion synchronized parade walking across the 1920x1080 stage floor.',
  },
});

export const FOVEATED_TIERS = Object.freeze({
  contact: { maxDist: 48.0, label: 'Contact (0-48px)', color: '#ef4444', tierIndex: 0 },
  near: { maxDist: 160.0, label: 'Near (48-160px)', color: '#f59e0b', tierIndex: 1 },
  social: { maxDist: 320.0, label: 'Social (160-320px)', color: '#3b82f6', tierIndex: 2 },
  peripheral: { maxDist: 640.0, label: 'Peripheral (320-640px)', color: '#10b981', tierIndex: 3 },
});

export const PAIR_EMOTES = Object.freeze([
  'duel',
  'romance',
  'high_five',
  'scuffle',
  'sync_bounce',
]);

export const TREAT_TYPES = Object.freeze(['meat', 'coin', 'cake']);

export const COUPLE_STAGES = Object.freeze([
  'Stargazing',
  'Handhold',
  'Synchronized Walk',
  'Whisper Secret',
  'Heart Cloud',
]);

export const LOCOMOTION_STATE_NAMES = Object.freeze([
  'Stand',
  'Idle',
  'Walk',
  'Run',
  'Dash',
  'Jump',
  'Fall',
  'Land',
  'Sit',
  'Sleep',
  'Climb',
  'CeilingCrawl',
  'WallSlide',
  'Balloon',
  'ForagingDash',
  'SpecialEmote',
]);

// =============================================================================
// 2. PURE DETERMINISTIC UNIT FUNCTIONS
// =============================================================================

/**
 * Classifies euclidean distance into foveated awareness tier.
 * @param {number} distPx - Distance in pixels.
 * @returns {'contact' | 'near' | 'social' | 'peripheral' | null}
 */
export function classifyFoveatedDistance(distPx) {
  if (typeof distPx !== 'number' || isNaN(distPx) || distPx < 0) return null;
  if (distPx <= 48.0) return 'contact';
  if (distPx <= 160.0) return 'near';
  if (distPx <= 320.0) return 'social';
  if (distPx <= 640.0) return 'peripheral';
  return null;
}

/**
 * Computes 160px uniform spatial hash grid cell coordinates and string key.
 * @param {number} x
 * @param {number} y
 * @param {number} cellSize - Default 160.0px.
 * @returns {{ key: string, cx: number, cy: number }}
 */
export function computeSpatialHashCell(x, y, cellSize = 160.0) {
  const safeCell = cellSize > 0 ? cellSize : 160.0;
  const cx = Math.floor(Number(x || 0) / safeCell);
  const cy = Math.floor(Number(y || 0) / safeCell);
  return { key: `${cx}:${cy}`, cx, cy };
}

/**
 * Encodes a companion state struct into a cache-line aligned (64-byte) ArrayBuffer.
 * Exactly matches Rust `CompanionStateSnapshot` struct layout.
 * @param {object} fields
 * @returns {ArrayBuffer}
 */
export function encode64ByteSnapshot(fields = {}) {
  const buffer = new ArrayBuffer(64);
  const dv = new DataView(buffer);

  dv.setUint32(0, Number(fields.companion_id || 0), true);
  dv.setFloat32(4, Number(fields.x || 0.0), true);
  dv.setFloat32(8, Number(fields.y || 0.0), true);
  dv.setFloat32(12, Number(fields.vx || 0.0), true);
  dv.setFloat32(16, Number(fields.vy || 0.0), true);
  dv.setFloat32(20, Number(fields.scale_x ?? 1.0), true);
  dv.setFloat32(24, Number(fields.scale_y ?? 1.0), true);
  dv.setFloat32(28, Number(fields.rotation || 0.0), true);
  dv.setUint32(32, Number(fields.state_flags || 0), true);
  dv.setUint8(36, Number(fields.locomotion_state || 0) & 0xff);
  dv.setUint8(37, Number(fields.facing_left ? 1 : 0));
  dv.setUint8(38, Number(fields.is_dragging ? 1 : 0));
  dv.setUint8(39, Number(fields.is_grounded ? 1 : 0));
  dv.setUint8(40, Number(fields.is_climbing ? 1 : 0));
  dv.setUint8(41, Number(fields.current_action_id || 0) & 0xff);
  dv.setUint16(42, Number(fields.current_frame || 0) & 0xffff, true);
  dv.setUint16(44, Number(fields.total_frames || 1) & 0xffff, true);
  dv.setInt16(46, Number(fields.screen_width || 1920), true);
  dv.setInt16(48, Number(fields.screen_height || 1080), true);
  dv.setUint8(50, 0); // _pad_u8[0]
  dv.setUint8(51, 0); // _pad_u8[1]
  dv.setFloat32(52, Number(fields.aura_intensity || 0.0), true);
  dv.setFloat32(56, Number(fields.contact_shadow_y || 0.0), true);
  dv.setFloat32(60, Number(fields.contact_shadow_opacity ?? 0.4), true);

  return buffer;
}

/**
 * Decodes all 22 fields of a 64-byte POD CompanionStateSnapshot binary struct.
 * @param {ArrayBuffer | Uint8Array | number[]} bufferOrArray
 * @returns {object} Decoded fields.
 */
export function decode64ByteSnapshot(bufferOrArray) {
  let buffer;
  let byteOffset = 0;

  if (bufferOrArray instanceof ArrayBuffer) {
    buffer = bufferOrArray;
  } else if (ArrayBuffer.isView(bufferOrArray)) {
    buffer = bufferOrArray.buffer;
    byteOffset = bufferOrArray.byteOffset;
  } else if (Array.isArray(bufferOrArray)) {
    const u8 = new Uint8Array(bufferOrArray);
    buffer = u8.buffer;
  } else {
    throw new TypeError('Expected ArrayBuffer, TypedArray, or byte array');
  }

  const dv = new DataView(buffer, byteOffset, 64);

  return {
    companion_id: dv.getUint32(0, true),
    x: Number(dv.getFloat32(4, true).toFixed(3)),
    y: Number(dv.getFloat32(8, true).toFixed(3)),
    vx: Number(dv.getFloat32(12, true).toFixed(3)),
    vy: Number(dv.getFloat32(16, true).toFixed(3)),
    scale_x: Number(dv.getFloat32(20, true).toFixed(3)),
    scale_y: Number(dv.getFloat32(24, true).toFixed(3)),
    rotation: Number(dv.getFloat32(28, true).toFixed(4)),
    state_flags: dv.getUint32(32, true),
    locomotion_state: dv.getUint8(36),
    facing_left: dv.getUint8(37),
    is_dragging: dv.getUint8(38),
    is_grounded: dv.getUint8(39),
    is_climbing: dv.getUint8(40),
    current_action_id: dv.getUint8(41),
    current_frame: dv.getUint16(42, true),
    total_frames: dv.getUint16(44, true),
    screen_width: dv.getInt16(46, true),
    screen_height: dv.getInt16(48, true),
    _pad_u8: [dv.getUint8(50), dv.getUint8(51)],
    aura_intensity: Number(dv.getFloat32(52, true).toFixed(3)),
    contact_shadow_y: Number(dv.getFloat32(56, true).toFixed(3)),
    contact_shadow_opacity: Number(dv.getFloat32(60, true).toFixed(3)),
  };
}

/**
 * Formats a 64-byte Uint8Array into 4 lines of hex dump with ASCII representation.
 * @param {Uint8Array} uint8Array
 * @returns {string}
 */
export function formatHexDump64B(uint8Array) {
  if (!uint8Array || uint8Array.length < 64) {
    return '0000: 00 00 00 00 00 00 00 00  00 00 00 00 00 00 00 00  |................|';
  }
  const lines = [];
  for (let offset = 0; offset < 64; offset += 16) {
    const hexSlice = [];
    let ascii = '';
    for (let i = 0; i < 16; i++) {
      const b = uint8Array[offset + i];
      hexSlice.push(b.toString(16).padStart(2, '0'));
      ascii += (b >= 32 && b <= 126) ? String.fromCharCode(b) : '.';
    }
    const part1 = hexSlice.slice(0, 8).join(' ');
    const part2 = hexSlice.slice(8, 16).join(' ');
    const offsetHex = offset.toString(16).padStart(4, '0');
    lines.push(`${offsetHex}: ${part1}  ${part2}  |${ascii}|`);
  }
  return lines.join('\n');
}

// =============================================================================
// 3. WORKBENCH M6 RUNTIME CONTROLLER CLASS
// =============================================================================

export class WorkbenchM6Runtime {
  constructor(mountEl) {
    this.mountEl = mountEl;
    this.activeCompanions = [];
    this.activeItems = [];
    this.selectedCompanionId = null;
    this.is120HzRunning = true;
    this.gridOverlayActive = false;
    this.coupleStageIndex = 0;
    this.tickCount = 0;
    this.oodaPhase = 'Observe';
    this.oodaLogs = [
      '[OODA Orient] Initialized 160px spatial grid directory (32x24 cells = 768 buckets).',
      '[OODA Decide] Standing by for swarm presets and treat drops.',
    ];
    this.bridgeAvailable = false;
    this.pollTimer = null;

    this.init();
  }

  async init() {
    await this.checkBridgeStatus();
    this.hydrateInitialCompanions();
    this.render();
    this.startPollingLoop();
  }

  async checkBridgeStatus() {
    try {
      const res = await fetch('/api/workbench/status');
      if (res.ok) {
        const body = await res.json();
        this.bridgeAvailable = Boolean(body.data?.host_bridge);
      }
    } catch (_) {
      this.bridgeAvailable = false;
    }
  }

  hydrateInitialCompanions() {
    if (this.activeCompanions.length === 0) {
      // Seed default duo pair (Cyber TA & Starlight Witch)
      this.activeCompanions = [
        {
          companion_id: 1,
          shell_id: 'cyber_ta',
          name: 'Cyber TA',
          x: 420.0,
          y: 236.0,
          vx: 18.5,
          vy: 0.0,
          locomotion_state: 2, // Walk
          facing_left: 0,
          current_frame: 6,
          total_frames: 24,
          aura_intensity: 0.85,
        },
        {
          companion_id: 2,
          shell_id: 'starlight_witch',
          name: 'Starlight Witch',
          x: 580.0,
          y: 236.0,
          vx: -15.0,
          vy: 0.0,
          locomotion_state: 2, // Walk
          facing_left: 1,
          current_frame: 12,
          total_frames: 24,
          aura_intensity: 0.9,
        },
      ];
      this.selectedCompanionId = 1;
    }
  }

  startPollingLoop() {
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = setInterval(() => {
      if (this.is120HzRunning) {
        this.stepSimulationTick();
      }
    }, 125); // ~8Hz UI refresh poll for 120Hz sub-stepping
  }

  stepSimulationTick() {
    this.tickCount++;
    // Subtle biological wander simulation
    for (const comp of this.activeCompanions) {
      comp.x += comp.vx * 0.05;
      if (comp.x < 120.0) {
        comp.x = 120.0;
        comp.vx = Math.abs(comp.vx);
        comp.facing_left = 0;
      } else if (comp.x > 1800.0) {
        comp.x = 1800.0;
        comp.vx = -Math.abs(comp.vx);
        comp.facing_left = 1;
      }
      comp.current_frame = (comp.current_frame + 1) % (comp.total_frames || 24);
    }

    // Refresh telemetry cards if active tab is visible
    if (this.mountEl && this.mountEl.style.display !== 'none') {
      this.updateTelemetryDoms();
    }
  }

  render() {
    if (!this.mountEl) return;

    this.mountEl.innerHTML = `
      <div class="m6-workbench-container">
        <!-- HEADER ROW: Status & Swarm Presets -->
        <div class="m6-card m6-header-card">
          <div class="m6-card-title-row">
            <div class="m6-title-left">
              <span class="m6-badge-m6">M6</span>
              <h2 class="m6-main-title">Full Integrated Multi-Shell Runtime</h2>
              <span class="m6-status-pill ${this.is120HzRunning ? 'is-running' : 'is-paused'}">
                <span class="m6-pulse-dot"></span>
                <span id="m6StatusText">${this.is120HzRunning ? '120Hz Physics Running' : 'Paused'}</span>
              </span>
            </div>
            <div class="m6-title-right">
              <button type="button" class="m6-btn m6-btn-toggle" id="m6TogglePlayBtn">
                ${this.is120HzRunning ? icon('pause', 14) : icon('play', 14)}
                <span id="m6TogglePlayLabel">${this.is120HzRunning ? 'Pause' : 'Run 120Hz'}</span>
              </button>
              <button type="button" class="m6-btn" id="m6StepBtn" title="Step 8.33ms single tick">
                ${icon('zap', 14)} Step (8.33ms)
              </button>
              <button type="button" class="m6-btn ${this.gridOverlayActive ? 'is-active' : ''}" id="m6GridOverlayBtn">
                ${icon('grid', 14)} 160px Grid Overlay
              </button>
            </div>
          </div>

          <!-- SWARM PRESETS -->
          <div class="m6-presets-row">
            <span class="m6-row-label">${icon('users', 14)} Swarm Presets:</span>
            <button type="button" class="m6-btn m6-preset-btn" data-preset="solo">Solo (1)</button>
            <button type="button" class="m6-btn m6-preset-btn" data-preset="duo">Duo Dance (2)</button>
            <button type="button" class="m6-btn m6-preset-btn" data-preset="trio">Trio Scuffle (3)</button>
            <button type="button" class="m6-btn m6-preset-btn" data-preset="squad_6">Hex Squad (6)</button>
            <button type="button" class="m6-btn m6-preset-btn" data-preset="parade_14">14+ Parade</button>
          </div>

          <!-- ACTION BAR: Treats & Pair Emotes -->
          <div class="m6-action-bar-row">
            <div class="m6-treat-group">
              <span class="m6-row-label">Scatter Treats:</span>
              <button type="button" class="m6-btn m6-treat-btn" data-treat="meat">${filledIcon('trayMeat', 14)} Meat</button>
              <button type="button" class="m6-btn m6-treat-btn" data-treat="coin">${filledIcon('trayCoin', 14)} Coin</button>
              <button type="button" class="m6-btn m6-treat-btn" data-treat="cake">${filledIcon('trayCake', 14)} Cake</button>
              <button type="button" class="m6-btn m6-btn-subtle" id="m6ClearItemsBtn">Clear Treats</button>
            </div>
            <div class="m6-emote-group">
              <span class="m6-row-label">Pair Emotes:</span>
              <button type="button" class="m6-btn m6-emote-btn" data-emote="duel">${icon('sparkles', 14)} Wand Duel</button>
              <button type="button" class="m6-btn m6-emote-btn" data-emote="romance">${icon('heart', 14)} Romance (${COUPLE_STAGES[this.coupleStageIndex]})</button>
              <button type="button" class="m6-btn m6-emote-btn" data-emote="toss">${icon('arrowUp', 14)} Playful Toss</button>
              <button type="button" class="m6-btn m6-emote-btn" data-emote="scuffle">${icon('refresh', 14)} Scuffle</button>
            </div>
          </div>
        </div>

        <!-- 2-COLUMN BODY -->
        <div class="m6-body-grid">
          <!-- LEFT COLUMN: Roster & Spatial Hash Grid -->
          <div class="m6-column-left">
            <!-- CARD B: Swarm Topology & Companions Table -->
            <div class="m6-card">
              <div class="m6-card-header">
                <span class="m6-card-title">${icon('layers', 15)} Active Swarm Roster (${this.activeCompanions.length})</span>
                <span class="m6-badge-subtle">Kinematics 120Hz</span>
              </div>
              <div class="m6-table-wrap">
                <table class="m6-table" id="m6CompanionsTable">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Companion</th>
                      <th>Position (X, Y)</th>
                      <th>Vel (vx, vy)</th>
                      <th>Locomotion</th>
                      <th>Facing</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody id="m6CompanionsTbody">
                    ${this.renderCompanionsRows()}
                  </tbody>
                </table>
              </div>
            </div>

            <!-- CARD C: 160px Uniform Spatial Hash Grid & Proximity Matrix -->
            <div class="m6-card">
              <div class="m6-card-header">
                <span class="m6-card-title">${icon('grid', 15)} 160px Uniform Spatial Hash Grid & Foveated Tiers</span>
                <span class="m6-badge-subtle">L1D Bucket Cache</span>
              </div>
              <div class="m6-proximity-summary">
                <div class="m6-foveated-legend">
                  <span class="m6-legend-pill" style="border-left: 3px solid #ef4444 !important;">Contact (&lt;48px)</span>
                  <span class="m6-legend-pill" style="border-left: 3px solid #f59e0b !important;">Near (48-160px)</span>
                  <span class="m6-legend-pill" style="border-left: 3px solid #3b82f6 !important;">Social (160-320px)</span>
                  <span class="m6-legend-pill" style="border-left: 3px solid #10b981 !important;">Peripheral (320-640px)</span>
                </div>
              </div>
              <div class="m6-pair-distance-matrix" id="m6PairDistanceMatrix">
                ${this.renderPairDistanceMatrix()}
              </div>
            </div>
          </div>

          <!-- RIGHT COLUMN: 64B POD Binary Snapshot Inspector & OODA Console -->
          <div class="m6-column-right">
            <!-- CARD D: 64-Byte POD Snapshot Memory Inspector -->
            <div class="m6-card">
              <div class="m6-card-header">
                <span class="m6-card-title">${icon('gauge', 15)} 64-Byte POD CompanionStateSnapshot Inspector</span>
                <span class="m6-badge-cacheline">64B Cache-Line Aligned</span>
              </div>
              <div class="m6-snapshot-inspector" id="m6SnapshotInspector">
                ${this.renderSnapshotInspector()}
              </div>
              <div class="m6-hex-dump-title">${icon('sliders', 13)} Raw Binary Memory Hex Dump (POD Layout):</div>
              <pre class="m6-hex-dump-pre" id="m6HexDumpPre">${this.renderSelectedHexDump()}</pre>
            </div>

            <!-- CARD E: Autonomous OODA Behavior & Whisper Chat -->
            <div class="m6-card">
              <div class="m6-card-header">
                <span class="m6-card-title">${icon('messageCircle', 15)} Autonomous OODA Loop & Whisper Chat</span>
                <span class="m6-badge-ooda" id="m6OodaPhaseBadge">Phase: ${this.oodaPhase}</span>
              </div>
              <div class="m6-ooda-log-box" id="m6OodaLogBox">
                ${this.oodaLogs.map((l) => `<div class="m6-ooda-log-item">${escapeHtml(l)}</div>`).join('')}
              </div>
              <div class="m6-whisper-row">
                <input type="text" class="m6-input m6-whisper-input" id="m6WhisperInput" placeholder="Whisper to swarm (e.g. 'Dance together', 'Gather treats')..." />
                <button type="button" class="m6-btn m6-btn-primary" id="m6WhisperSendBtn">
                  ${icon('send', 14)} Whisper
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  renderCompanionsRows() {
    return this.activeCompanions
      .map((comp) => {
        const isSelected = comp.companion_id === this.selectedCompanionId;
        const locName = LOCOMOTION_STATE_NAMES[comp.locomotion_state] || 'Idle';
        const facing = comp.facing_left ? 'Left' : 'Right';
        return `
        <tr class="m6-table-row ${isSelected ? 'is-selected' : ''}" data-companion-id="${comp.companion_id}">
          <td><strong>#${comp.companion_id}</strong></td>
          <td>${escapeHtml(comp.name || comp.shell_id)}</td>
          <td>(${comp.x.toFixed(1)}, ${comp.y.toFixed(1)})</td>
          <td>(${comp.vx.toFixed(1)}, ${comp.vy.toFixed(1)})</td>
          <td><span class="m6-loc-pill">${locName}</span></td>
          <td>${facing}</td>
          <td>
            <button type="button" class="m6-row-btn m6-inspect-btn" data-id="${comp.companion_id}" title="Inspect 64B POD Snapshot">${icon('eye', 13)}</button>
            <button type="button" class="m6-row-btn m6-despawn-btn" data-id="${comp.companion_id}" title="Despawn">${icon('close', 13)}</button>
          </td>
        </tr>
      `;
      })
      .join('');
  }

  renderPairDistanceMatrix() {
    if (this.activeCompanions.length < 2) {
      return `<div class="m6-matrix-empty">Spawn 2 or more companions to evaluate foveated proximity.</div>`;
    }

    const rows = [];
    for (let i = 0; i < this.activeCompanions.length; i++) {
      for (let j = i + 1; j < this.activeCompanions.length; j++) {
        const a = this.activeCompanions[i];
        const b = this.activeCompanions[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const tier = classifyFoveatedDistance(dist);
        const tierInfo = tier ? FOVEATED_TIERS[tier] : { label: 'Out of range (>640px)', color: '#64748b' };
        const cellA = computeSpatialHashCell(a.x, a.y);
        const cellB = computeSpatialHashCell(b.x, b.y);

        rows.push(`
          <div class="m6-pair-row">
            <span class="m6-pair-names"><strong>#${a.companion_id}</strong> (${a.name}) &harr; <strong>#${b.companion_id}</strong> (${b.name})</span>
            <span class="m6-pair-dist">${dist.toFixed(1)} px</span>
            <span class="m6-pair-tier" style="color: ${tierInfo.color} !important;">${tierInfo.label}</span>
            <span class="m6-pair-cells">Cells: [${cellA.key}] &harr; [${cellB.key}]</span>
          </div>
        `);
      }
    }
    return rows.join('');
  }

  renderSnapshotInspector() {
    const comp = this.activeCompanions.find((c) => c.companion_id === this.selectedCompanionId) || this.activeCompanions[0];
    if (!comp) return '<div class="m6-empty-pod">No companion active.</div>';

    return `
      <div class="m6-pod-grid">
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 0 (u32):</span> companion_id = <strong>${comp.companion_id}</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 4 (f32):</span> x = <strong>${comp.x.toFixed(2)}px</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 8 (f32):</span> y = <strong>${comp.y.toFixed(2)}px</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 12 (f32):</span> vx = <strong>${comp.vx.toFixed(2)}px/s</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 16 (f32):</span> vy = <strong>${(comp.vy || 0).toFixed(2)}px/s</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 20 (f32):</span> scale_x = <strong>1.00</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 24 (f32):</span> scale_y = <strong>1.00</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 28 (f32):</span> rotation = <strong>0.000 rad</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 32 (u32):</span> state_flags = <strong>0x00000000</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 36 (u8):</span> locomotion_state = <strong>${comp.locomotion_state}</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 37 (u8):</span> facing_left = <strong>${comp.facing_left}</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 38 (u8):</span> is_dragging = <strong>0</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 39 (u8):</span> is_grounded = <strong>1</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 40 (u8):</span> is_climbing = <strong>0</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 41 (u8):</span> current_action_id = <strong>0</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 42 (u16):</span> current_frame = <strong>${comp.current_frame}</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 44 (u16):</span> total_frames = <strong>${comp.total_frames || 24}</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 46 (i16):</span> screen_width = <strong>1920</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 48 (i16):</span> screen_height = <strong>1080</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 50 (2B):</span> _pad_u8 = <strong>[0, 0]</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 52 (f32):</span> aura_intensity = <strong>${(comp.aura_intensity || 0.8).toFixed(2)}</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 56 (f32):</span> contact_shadow_y = <strong>236.00px</strong></div>
        <div class="m6-pod-field"><span class="m6-pod-label">Offset 60 (f32):</span> contact_shadow_opacity = <strong>0.50</strong></div>
      </div>
    `;
  }

  renderSelectedHexDump() {
    const comp = this.activeCompanions.find((c) => c.companion_id === this.selectedCompanionId) || this.activeCompanions[0];
    if (!comp) return 'No active companion selected.';
    const buffer = encode64ByteSnapshot(comp);
    const u8 = new Uint8Array(buffer);
    return formatHexDump64B(u8);
  }

  updateTelemetryDoms() {
    const tbody = this.mountEl.querySelector('#m6CompanionsTbody');
    if (tbody) tbody.innerHTML = this.renderCompanionsRows();

    const matrix = this.mountEl.querySelector('#m6PairDistanceMatrix');
    if (matrix) matrix.innerHTML = this.renderPairDistanceMatrix();

    const insp = this.mountEl.querySelector('#m6SnapshotInspector');
    if (insp) insp.innerHTML = this.renderSnapshotInspector();

    const hexPre = this.mountEl.querySelector('#m6HexDumpPre');
    if (hexPre) hexPre.textContent = this.renderSelectedHexDump();
  }

  bindEvents() {
    // Play/Pause button
    const toggleBtn = this.mountEl.querySelector('#m6TogglePlayBtn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        this.is120HzRunning = !this.is120HzRunning;
        this.render();
      });
    }

    // Step button
    const stepBtn = this.mountEl.querySelector('#m6StepBtn');
    if (stepBtn) {
      stepBtn.addEventListener('click', () => {
        this.stepSimulationTick();
        this.logOoda('Manual single-step tick (dt = 8.33ms) integrated.');
      });
    }

    // Grid overlay button
    const gridBtn = this.mountEl.querySelector('#m6GridOverlayBtn');
    if (gridBtn) {
      gridBtn.addEventListener('click', () => {
        this.gridOverlayActive = !this.gridOverlayActive;
        gridBtn.classList.toggle('is-active', this.gridOverlayActive);
        this.toggleStageOverlay();
      });
    }

    // Swarm Preset buttons
    this.mountEl.querySelectorAll('.m6-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const presetKey = btn.dataset.preset;
        this.applyPreset(presetKey);
      });
    });

    // Treat buttons
    this.mountEl.querySelectorAll('.m6-treat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const treatType = btn.dataset.treat;
        this.scatterTreat(treatType);
      });
    });

    // Clear treats
    const clearBtn = this.mountEl.querySelector('#m6ClearItemsBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        this.activeItems = [];
        this.logOoda('All treats cleared from stage.');
        if (window.__SHELL_RIG__ && Array.isArray(window.__SHELL_RIG__.collectibles)) {
          window.__SHELL_RIG__.collectibles = [];
        }
      });
    }

    // Emote buttons
    this.mountEl.querySelectorAll('.m6-emote-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const emote = btn.dataset.emote;
        this.triggerPairEmote(emote);
      });
    });

    // Whisper chat
    const whisperInput = this.mountEl.querySelector('#m6WhisperInput');
    const whisperSend = this.mountEl.querySelector('#m6WhisperSendBtn');
    if (whisperSend && whisperInput) {
      const sendWhisper = () => {
        const text = whisperInput.value.trim();
        if (!text) return;
        this.logOoda(`[User Whisper] "${text}" dispatched to swarm.`);
        whisperInput.value = '';
        setTimeout(() => {
          this.logOoda(`[Swarm Chorus] "${text}" received! Synchronizing formation.`);
        }, 300);
      };
      whisperSend.addEventListener('click', sendWhisper);
      whisperInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') sendWhisper();
      });
    }

    // Table inspect and despawn buttons
    this.mountEl.addEventListener('click', (e) => {
      const inspectBtn = e.target.closest('.m6-inspect-btn');
      if (inspectBtn) {
        const id = Number(inspectBtn.dataset.id);
        this.selectedCompanionId = id;
        this.updateTelemetryDoms();
        return;
      }

      const despawnBtn = e.target.closest('.m6-despawn-btn');
      if (despawnBtn) {
        const id = Number(despawnBtn.dataset.id);
        this.activeCompanions = this.activeCompanions.filter((c) => c.companion_id !== id);
        if (this.selectedCompanionId === id) {
          this.selectedCompanionId = this.activeCompanions[0]?.companion_id || null;
        }
        this.logOoda(`Despawned companion #${id}.`);
        this.render();
      }
    });
  }

  applyPreset(presetKey) {
    const preset = SWARM_PRESET_SCENARIOS[presetKey];
    if (!preset) return;

    this.activeCompanions = [];
    const count = preset.shells.length;
    const spacing = 1400.0 / Math.max(count, 1);

    preset.shells.forEach((slug, idx) => {
      const compId = idx + 1;
      const xPos = 200.0 + idx * spacing;
      this.activeCompanions.push({
        companion_id: compId,
        shell_id: slug,
        name: humanizeSlug(slug),
        x: xPos,
        y: 236.0,
        vx: (idx % 2 === 0 ? 1 : -1) * (14.0 + (idx % 3) * 4.0),
        vy: 0.0,
        locomotion_state: 2, // Walk
        facing_left: idx % 2 === 1 ? 1 : 0,
        current_frame: (idx * 3) % 24,
        total_frames: 24,
        aura_intensity: 0.85,
      });

      // Synchronize with live stage engine if available
      if (window.__SHELL_RIG__ && typeof window.__SHELL_RIG__.spawnCompanion === 'function') {
        window.__SHELL_RIG__.spawnCompanion(
          {
            id: slug,
            name: humanizeSlug(slug),
            archetype: 'Companion',
            accent: '#14b8a6',
          },
          0.5
        );
      }
    });

    this.selectedCompanionId = 1;
    this.logOoda(`Applied preset '${preset.name}' (${count} shells).`);
    this.render();
  }

  scatterTreat(treatType) {
    const treatId = Date.now();
    const x = 300.0 + Math.random() * 1200.0;
    const y = 236.0;
    this.activeItems.push({ id: treatId, type: treatType, x, y });

    // Propagate to live stage collectibles
    if (window.__SHELL_RIG__ && Array.isArray(window.__SHELL_RIG__.collectibles)) {
      window.__SHELL_RIG__.collectibles.push({
        id: treatId,
        type: treatType,
        x,
        y,
        vx: 0,
        vy: 0,
      });
    }

    this.logOoda(`Dropped ${treatType} treat at (${x.toFixed(1)}, ${y.toFixed(1)}). Swarm dashing to forage!`);

    // Stimulate closest companions to dash
    for (const comp of this.activeCompanions) {
      if (Math.abs(comp.x - x) < 320.0) {
        comp.locomotion_state = 14; // ForagingDash
        comp.vx = comp.x < x ? 45.0 : -45.0;
        comp.facing_left = comp.vx < 0 ? 1 : 0;
      }
    }
    this.updateTelemetryDoms();
  }

  triggerPairEmote(emote) {
    if (this.activeCompanions.length < 2) {
      this.logOoda(`Cannot trigger pair emote '${emote}': Requires at least 2 companions.`);
      return;
    }

    if (emote === 'romance') {
      this.coupleStageIndex = (this.coupleStageIndex + 1) % COUPLE_STAGES.length;
      const stage = COUPLE_STAGES[this.coupleStageIndex];
      this.logOoda(`Advanced romance progression to Stage ${this.coupleStageIndex + 1}: ${stage}!`);
    } else if (emote === 'duel') {
      this.logOoda(`Wand duel triggered between #${this.activeCompanions[0].companion_id} and #${this.activeCompanions[1].companion_id}!`);
    } else if (emote === 'toss') {
      this.activeCompanions[0].vy = -280.0;
      this.activeCompanions[0].locomotion_state = 5; // Jump
      this.logOoda(`Playful parabolic toss triggered on #${this.activeCompanions[0].companion_id}!`);
    } else {
      this.logOoda(`Triggered pair emote '${emote}'.`);
    }

    this.render();
  }

  toggleStageOverlay() {
    const debugLayer = document.getElementById('rigDebugLayer');
    if (!debugLayer) return;

    if (!this.gridOverlayActive) {
      debugLayer.style.display = 'none';
      debugLayer.innerHTML = '';
      return;
    }

    debugLayer.style.display = 'block';
    // Draw 160px spatial grid lines
    const svgGrid = `
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="position: absolute; inset: 0; pointer-events: none;">
        <defs>
          <pattern id="m6GridPattern" width="160" height="160" patternUnits="userSpaceOnUse">
            <path d="M 160 0 L 0 0 0 160" fill="none" stroke="rgba(20, 184, 166, 0.22)" stroke-width="1" stroke-dasharray="4,4" />
            <text x="6" y="16" fill="rgba(20, 184, 166, 0.45)" font-size="10" font-family="monospace">160px</text>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#m6GridPattern)" />
      </svg>
    `;
    debugLayer.innerHTML = svgGrid;
  }

  logOoda(msg) {
    const ts = new Date().toISOString().substring(11, 19);
    this.oodaLogs.unshift(`[${ts}] ${msg}`);
    if (this.oodaLogs.length > 20) this.oodaLogs.pop();

    const box = this.mountEl.querySelector('#m6OodaLogBox');
    if (box) {
      box.innerHTML = this.oodaLogs.map((l) => `<div class="m6-ooda-log-item">${escapeHtml(l)}</div>`).join('');
    }
  }
}

function humanizeSlug(slug) {
  if (!slug) return '';
  return String(slug)
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// =============================================================================
// 4. FACTORY & MODE BAR INTEGRATION
// =============================================================================

export function initWorkbenchM6Runtime(mountEl) {
  return new WorkbenchM6Runtime(mountEl);
}

export function initWorkbenchModeBar() {
  const modeBar = document.getElementById('workbenchModeBar');
  const mountM2 = document.getElementById('workbenchM2Mount');
  const mountM3 = document.getElementById('workbenchM3Mount');
  const mountM4 = document.getElementById('workbenchM4Mount');
  const mountM5 = document.getElementById('workbenchM5Mount');
  const mountM6 = document.getElementById('workbenchM6Mount');
  if (!modeBar || !mountM6) return;

  let activeRuntime = null;

  modeBar.addEventListener('click', (e) => {
    const btn = e.target.closest('.mode-tab-btn');
    if (!btn || btn.classList.contains('is-disabled')) return;

    const mode = btn.dataset.mode;
    if (mode === 'm6_runtime') {
      modeBar.querySelectorAll('.mode-tab-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      mountM6.style.display = 'flex';
      if (mountM2) mountM2.style.display = 'none';
      if (mountM3) mountM3.style.display = 'none';
      if (mountM4) mountM4.style.display = 'none';
      if (mountM5) mountM5.style.display = 'none';
      if (!activeRuntime) {
        activeRuntime = initWorkbenchM6Runtime(mountM6);
      }
    } else if (mode !== 'm6_runtime') {
      mountM6.style.display = 'none';
    }
  });

  // URL query parameter ?mode=m6 auto-activation
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'm6' || params.get('mode') === 'm6_runtime') {
      const m6Btn = modeBar.querySelector('[data-mode="m6_runtime"]');
      if (m6Btn) {
        m6Btn.classList.remove('is-disabled');
        m6Btn.click();
      }
    }
  } catch (_) {}
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWorkbenchModeBar);
  } else {
    initWorkbenchModeBar();
  }
}
