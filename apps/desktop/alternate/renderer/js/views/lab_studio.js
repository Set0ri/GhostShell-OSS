/**
 * View 7: Telemetry Lab, Progressive-Reveal Character Studio, 37-Action XML Bench, GenUI & MCP Bridge (`lab_studio.js`)
 *
 * Enforces:
 * - Progressive step locking (`Step 1 -> Step 2 -> Step 3 -> Step 4 -> Completed`)
 *   with real `<input type="file" accept=".png,.gif">` Base64 sprite upload slicing
 *   via `studio.compile` + `compileStudioUpload`.
 * - Live Real OS CPU % & RAM GB (`getOsTelemetry`) alongside Rust Engine Real-Time &
 *   Estimated CPU/GPU/RAM telemetry + `FeatureEligibilityGovernor` frame-budget bar + `COPY LOG`.
 * - Searchable 37-Action Shimeji XML & Character Signature Test Bench (`SHIMEJI_37_BENCH_ACTIONS`).
 * - Live Bounding-Box + 4-Tier Foveated Rings toggle (`lab.toggle_bounding_boxes`).
 * - `< 0.2ms` `GenUiLookupEngine` benchmark + `genui_predownload` pre-caching button.
 * - `McpClientBridge` productivity tools (`Google Tasks`, `Browser Control`, `Email`) +
 *   Structured Error Ring Buffer.
 */

import { spriteTransform } from '../sprite_orientation.js';
import { icon } from '../icons.js';
import {
  callRpc,
  compileStudioUpload,
  escapeHtml,
  getOsTelemetry,
  getShellFallbackSvgDataUri,
  getShellSpriteUrl,
  getShellBundle,
  resolveCompanionSpriteFrame,
  registerResolvedShellBundle,
  showToast,
} from '../rpc_client.js';
import { SHIMEJI_37_BENCH_ACTIONS, isElasticGear5Shell, isStrip24FpsUrl, resolveActionDescriptor } from '../shimeji_catalog.js';
import { registerStripImage, releaseStripImage } from '../sprite_strip_stepper.js';
import { triggerGear5Transform } from '../shell_ui_wings.js';

let lastGenUiResult = null;
let lastMcpResult = null;
let uploadedSpriteBlobs = [];
let lastCompiledStudioBundle = null;
let benchSearchQuery = '';
let activeBenchAction = '';
let activeQaBehavior = 'stand';

const QA_BEHAVIOR_SUITE = [
  { id: 'left_wall_climb', label: 'Left wall climb', actionKey: 'climb', facingLeft: true },
  { id: 'right_wall_climb', label: 'Right wall climb', actionKey: 'climb', facingLeft: false },
  { id: 'floor_crawl', label: 'Crawl on floor', actionKey: 'crawl', facingLeft: true },
  { id: 'ceiling_crawl', label: 'Crawl on ceiling', actionKey: 'ceiling', facingLeft: false },
  { id: 'high_jump', label: 'Jump very high', actionKey: 'jump', facingLeft: false },
  { id: 'balloon', label: 'Float all the way down', actionKey: 'balloon', facingLeft: true },
  { id: 'fall', label: 'Free fall', actionKey: 'fall', facingLeft: true },
  { id: 'land', label: 'Land + squash', actionKey: 'land', facingLeft: true },
  { id: 'walk_left', label: 'Walk left', actionKey: 'walk', facingLeft: true },
  { id: 'walk_right', label: 'Walk right', actionKey: 'walk', facingLeft: false },
  { id: 'run_left', label: 'Run left', actionKey: 'run', facingLeft: true },
  { id: 'run_right', label: 'Run right', actionKey: 'run', facingLeft: false },
  { id: 'sit', label: 'Sit / rest', actionKey: 'sit', facingLeft: true },
  { id: 'sleep', label: 'Sleep / snooze', actionKey: 'sleep', facingLeft: true },
  { id: 'stand', label: 'Idle / stand', actionKey: 'idle', facingLeft: true },
  { id: 'cheer', label: 'Cheer', actionKey: 'cheer', facingLeft: false },
  { id: 'meat_feast', label: 'Treat feast', actionKey: 'meat_feast', facingLeft: false },
];
let labCustomPerf = {
  target_fps: 90,
  physics_hz: 120,
  max_concurrency: 4,
  lighting_enabled: true,
};

const STAGE_LEVEL_MAP = {
  Step1Description: 1,
  Step2References: 2,
  Step3Pipeline: 3,
  Step4RecipesAndAssemble: 4,
  Completed: 5,
};

const PIPELINE_WIRE_MAP = {
  Gif: 'GIF',
  Strip1xN: 'STRIP_1XN',
  Cel24Fps: 'CEL_24FPS',
  Atlas6x6: 'ATLAS_6X6',
  VectorRig: 'VECTOR_RIG',
};

export async function renderLabStudioView(container) {
  const [telemetry, studio, status, osStats, cascadeData, upstreamsRes, snapsRes] = await Promise.all([
    callRpc('lab.get_telemetry', {}),
    callRpc('studio.get_state', {}),
    callRpc('engine.status', {}),
    getOsTelemetry(),
    callRpc('settings.get_cascade', {}),
    callRpc('mcp.get_upstreams', {}).catch(() => ({ upstreams: {} })),
    callRpc('engine.get_snapshots', {}).catch(() => ({ companions: [] })),
  ]);
  const liveComps = snapsRes?.companions || [];
  const activeShellId = liveComps[0]?.shell_id || cascadeData?.resolved_preview?.main_shell_id || 'antigravity';
  const activeQaSpec = QA_BEHAVIOR_SUITE.find((b) => b.id === activeQaBehavior) || QA_BEHAVIOR_SUITE[14];
  const live = liveComps[0];
  const sample = live?.active_action === activeQaSpec.id
    ? resolveCompanionSpriteFrame(activeShellId, live)
    : null;
  const qaSpriteUrl = sample?.url || getShellSpriteUrl(activeShellId, activeQaSpec.actionKey) || getShellSpriteUrl(activeShellId, 'idle');
  const qaStyle = spriteTransform(getShellBundle(activeShellId)?.folder_name || activeShellId,
    sample?.descriptor.key || activeQaSpec.actionKey, qaSpriteUrl, sample ? live.facing_left : activeQaSpec.facingLeft);
  const qaBaseIdleUrl = getShellSpriteUrl(activeShellId, 'idle');
  const qaFallbackUri = getShellFallbackSvgDataUri(activeShellId, '#818cf8');
  const qaDescriptor = resolveActionDescriptor(liveComps[0]?.locomotion_state ?? 0, activeQaBehavior);
  const mcpUpstreams = upstreamsRes?.upstreams && typeof upstreamsRes.upstreams === 'object'
    ? upstreamsRes.upstreams
    : {};
  const mcpUpstreamEntries = Object.entries(mcpUpstreams);

  const hud = telemetry.hud || {};
  const timing = hud.timing || {};
  const resources = hud.resources || {};
  const bboxes = hud.bounding_boxes || {};
  const recentErrors = Array.isArray(telemetry.recent_errors) ? telemetry.recent_errors : [];

  const stageLevel = typeof studio.stage === 'number'
    ? studio.stage
    : (STAGE_LEVEL_MAP[studio.stage] || 1);
  const unlocked = Math.min(4, stageLevel);
  const currentStep = Math.min(4, stageLevel);
  const isCompleted = stageLevel >= 5 || Boolean(studio.final_manifest);
  const selectedPipeline = PIPELINE_WIRE_MAP[studio.step3?.pipeline] || studio.step3?.pipeline || 'STRIP_1XN';
  const step1Traits = Array.isArray(studio.step1?.personality_traits) && studio.step1.personality_traits.length > 0
    ? studio.step1.personality_traits.join(',')
    : 'curious,warm,witty';
  const bboxActive = Boolean(bboxes.show_shell_hitbox);
  const perfModeLabel = (typeof status.performance_config?.mode === 'string' && status.performance_config.mode)
    || (typeof cascadeData?.performance_mode?.mode === 'string' && cascadeData.performance_mode.mode)
    || (typeof status.performance_mode === 'string' ? status.performance_mode : (status.performance_mode?.mode || 'Balanced'));
  if (Number(status.performance_config?.target_fps) > 0) {
    labCustomPerf.target_fps = Number(status.performance_config.target_fps);
  } else if (status.performance_mode && typeof status.performance_mode === 'object' && status.performance_mode.Custom) {
    labCustomPerf.target_fps = Number(status.performance_mode.Custom.target_fps || labCustomPerf.target_fps);
  }
  if (Number(status.performance_config?.physics_hz) > 0) {
    labCustomPerf.physics_hz = Number(status.performance_config.physics_hz);
  } else if (status.performance_mode && typeof status.performance_mode === 'object' && status.performance_mode.Custom) {
    labCustomPerf.physics_hz = Number(status.performance_mode.Custom.physics_hz || labCustomPerf.physics_hz);
  }
  if (typeof status.performance_config?.lighting_enabled === 'boolean') {
    labCustomPerf.lighting_enabled = status.performance_config.lighting_enabled;
  } else if (typeof cascadeData?.performance_mode?.lighting_enabled === 'boolean') {
    labCustomPerf.lighting_enabled = cascadeData.performance_mode.lighting_enabled;
  } else if (typeof cascadeData?.custom_perf?.lighting_enabled === 'boolean') {
    labCustomPerf.lighting_enabled = cascadeData.custom_perf.lighting_enabled;
  }
  if (Number(status.performance_config?.max_concurrency) > 0) {
    labCustomPerf.max_concurrency = Number(status.performance_config.max_concurrency);
  } else if (Number(cascadeData?.custom_perf?.max_concurrency) > 0) {
    labCustomPerf.max_concurrency = Number(cascadeData.custom_perf.max_concurrency);
  }

  const frameTimeMs = Number(timing.frame_time_ms ?? 0.35);
  const targetBudgetMs = Number(timing.fps || 60) >= 100 ? 8.33 : 16.67;
  const frameBudgetPct = Math.min(100, Math.max(2, Math.round((frameTimeMs / targetBudgetMs) * 100)));
  const governorHealthy = frameBudgetPct <= 75;

  const filteredBenchActions = SHIMEJI_37_BENCH_ACTIONS.filter((a) => {
    if (!benchSearchQuery.trim()) return true;
    const q = benchSearchQuery.trim().toLowerCase();
    return a.id.toLowerCase().includes(q) || a.label.toLowerCase().includes(q);
  });

  container.innerHTML = `
    <section class="glass-card" style="margin-bottom:18px;">
      <div class="section-header">
        <div>
          <h2 class="section-title">Create a character</h2>
          <p class="section-desc">Four quick steps — each unlocks the next. ${isCompleted ? 'All done!' : `Step ${stageLevel} of 4`}</p>
        </div>
        <button class="btn btn-subtle" id="btn-studio-reset">Reset Wizard</button>
      </div>

      <div class="studio-steps-row">
        ${[
          [1, '1. Identity & Traits'],
          [2, '2. Upload PNG/GIF & Anchor'],
          [3, '3. Animation Pipeline'],
          [4, '4. Slice, Compile & Spawn'],
        ].map(([num, label]) => `
          <div class="studio-step-pill ${stageLevel >= num ? 'unlocked' : ''} ${currentStep === num && !isCompleted ? 'current' : ''}">
            <div style="font-size:12.5px;font-weight:700;">${label}</div>
            <div style="font-size:11px;color:var(--text-secondary);margin-top:3px;">
              ${stageLevel > num || isCompleted ? 'Completed' : (stageLevel === num ? 'Unlocked & Ready' : 'Locked until prior step completes')}
            </div>
          </div>
        `).join('')}
      </div>

      <div class="view-grid-2">
        <div>
          <h4 style="margin:0 0 8px;font-size:13px;">Step 1 — Character Identity</h4>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
            <input id="st-name" class="glass-input" placeholder="Character Name" value="${escapeHtml(studio.step1?.name || 'Celeste')}" />
            <input id="st-traits" class="glass-input" placeholder="Traits (comma)" value="${escapeHtml(step1Traits)}" />
          </div>
          <input id="st-desc" class="glass-input" style="margin-bottom:8px;" placeholder="Short concept description" value="${escapeHtml(studio.step1?.description || 'Astral navigator companion')}" />
          <button class="btn btn-primary" id="btn-step1">${icon('check', 14)} Validate Step 1</button>
        </div>

        <div id="studio-panel-step2" data-unlocked="${unlocked >= 2}" style="opacity:${unlocked >= 2 ? 1 : 0.42};pointer-events:${unlocked >= 2 ? 'auto' : 'none'};">
          <h4 style="margin:0 0 8px;font-size:13px;">Step 2 — Upload Sprite PNG/GIF &amp; Ground Anchor</h4>
          <div style="display:grid;grid-template-columns:2fr 1fr;gap:8px;margin-bottom:8px;">
            <input id="st-files" class="glass-input" value="${escapeHtml(uploadedSpriteBlobs.map((u) => u.name).join(',') || 'idle_01.png,walk_01.png,walk_02.png')}" />
            <input id="st-anchor" type="number" class="glass-input" value="${Number(studio.step2?.anchor_points?.[0]?.y ?? 236)}" placeholder="Anchor Y" />
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <label class="btn" style="cursor:pointer;">
              ${icon('upload', 14)} Upload PNG / GIF
              <input id="st-upload-file" type="file" accept=".png,.gif,image/png,image/gif" multiple style="display:none;" />
            </label>
            <button class="btn btn-primary" id="btn-step2">${icon('check', 14)} Validate Step 2 (${uploadedSpriteBlobs.length} blobs)</button>
          </div>
        </div>

        <div id="studio-panel-step3" data-unlocked="${unlocked >= 3}" style="opacity:${unlocked >= 3 ? 1 : 0.42};pointer-events:${unlocked >= 3 ? 'auto' : 'none'};">
          <h4 style="margin:0 0 8px;font-size:13px;">Step 3 — Select Animation Pipeline</h4>
          <div style="display:flex;gap:8px;">
            <select id="st-pipeline" class="glass-select">
              <option value="STRIP_1XN" ${selectedPipeline === 'STRIP_1XN' ? 'selected' : ''}>STRIP_1XN (Horizontal Strip)</option>
              <option value="GIF" ${selectedPipeline === 'GIF' ? 'selected' : ''}>GIF (Animated 89a)</option>
              <option value="CEL_24FPS" ${selectedPipeline === 'CEL_24FPS' ? 'selected' : ''}>CEL_24FPS (Exact 24.000fps Dithered Cel)</option>
              <option value="ATLAS_6X6" ${selectedPipeline === 'ATLAS_6X6' ? 'selected' : ''}>ATLAS_6X6 (36-Cell Sheet)</option>
              <option value="VECTOR_RIG" ${selectedPipeline === 'VECTOR_RIG' ? 'selected' : ''}>VECTOR_RIG (Procedural Rig)</option>
            </select>
            <button class="btn btn-primary" id="btn-step3">Lock Pipeline</button>
          </div>
        </div>

        <div id="studio-panel-step4" data-unlocked="${unlocked >= 4}" style="opacity:${unlocked >= 4 ? 1 : 0.42};pointer-events:${unlocked >= 4 ? 'auto' : 'none'};">
          <h4 style="margin:0 0 8px;font-size:13px;">Step 4 — Slice Frames, Compose Recipes &amp; Spawn</h4>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <input id="st-recipes" class="glass-input" style="flex:1;min-width:120px;" value="eat_popcorn" />
            <button class="btn btn-primary" id="btn-step4">${icon('sparkles', 14)} Compile &amp; Spawn Shell</button>
          </div>
        </div>
      </div>
      ${studio.final_manifest ? `<div class="kv-row" style="margin-top:12px;"><span>Compiled Playable Shell (${escapeHtml(studio.final_manifest.id)})</span><span class="mono-val">${lastCompiledStudioBundle ? `${lastCompiledStudioBundle.frames_sliced} frames sliced · Spawned #${lastCompiledStudioBundle.spawned_companion_id || 'ready'}` : escapeHtml(studio.final_manifest.name)}</span></div>` : ''}
    </section>

    <div class="view-grid-2" style="margin-bottom:18px;">
      <section class="glass-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Performance</h2>
            <p class="section-desc">Live frame timing, CPU, memory and GPU — plus debug overlays for hitboxes and awareness rings.</p>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn" id="btn-copy-lab-log" title="Copy Diagnostics JSON">${icon('copy', 13)} COPY LOG</button>
            <button class="btn ${bboxActive ? 'btn-primary' : ''}" id="btn-toggle-bbox">
              ${bboxActive ? 'Hide Hitbox & Rings' : 'Show Hitbox & Rings'}
            </button>
          </div>
        </div>

        <div style="margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--text-secondary);margin-bottom:4px;">
            <span>FeatureEligibilityGovernor Frame Budget (${frameTimeMs.toFixed(3)}ms / ${targetBudgetMs}ms)</span>
            <span class="pill-badge ${governorHealthy ? 'emerald' : 'amber'}" style="font-size:10px;padding:1px 7px;">${governorHealthy ? 'ALL FEATURES ELIGIBLE' : 'THROTTLE GUARD'}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${frameBudgetPct}%;"></div>
          </div>
        </div>

        <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;">
          <label style="font-size:12px;color:var(--text-secondary);white-space:nowrap;">Lab Performance Tier:</label>
          <select id="lab-perf-select" class="glass-select">
            <option value="Eco" ${perfModeLabel === 'Eco' ? 'selected' : ''}>Eco (30 FPS / Aura Off)</option>
            <option value="Balanced" ${perfModeLabel === 'Balanced' ? 'selected' : ''}>Balanced (60 FPS)</option>
            <option value="Turbo" ${perfModeLabel === 'Turbo' ? 'selected' : ''}>Turbo (90 FPS)</option>
            <option value="Ultra" ${perfModeLabel === 'Ultra' ? 'selected' : ''}>Ultra (120 FPS / Full Shaders)</option>
            <option value="HighestPerformance" ${perfModeLabel === 'HighestPerformance' ? 'selected' : ''}>HighestPerformance (120 FPS / Aura Off)</option>
            <option value="HighestQuality" ${perfModeLabel === 'HighestQuality' ? 'selected' : ''}>HighestQuality (120 FPS)</option>
            <option value="Custom" ${perfModeLabel === 'Custom' ? 'selected' : ''}>Custom (Granular FPS / Hz / Lighting)</option>
          </select>
        </div>

        <div id="lab-custom-perf-row" style="display:${perfModeLabel === 'Custom' ? 'grid' : 'none'};grid-template-columns:1fr 1fr 1fr auto;gap:8px;align-items:end;margin-bottom:10px;">
          <div>
            <label style="font-size:10.5px;color:var(--text-secondary);">FPS</label>
            <input id="lab-perf-fps" type="number" min="15" max="240" class="glass-input" value="${labCustomPerf.target_fps}" />
          </div>
          <div>
            <label style="font-size:10.5px;color:var(--text-secondary);">Physics Hz</label>
            <input id="lab-perf-hz" type="number" min="15" max="500" class="glass-input" value="${labCustomPerf.physics_hz}" />
          </div>
          <div>
            <label style="font-size:10.5px;color:var(--text-secondary);">Threads</label>
            <input id="lab-perf-concurrency" type="number" min="1" max="32" class="glass-input" value="${labCustomPerf.max_concurrency}" />
          </div>
          <label style="display:flex;align-items:center;gap:5px;font-size:11.5px;padding-bottom:8px;cursor:pointer;">
            <input id="lab-perf-lighting" type="checkbox" ${labCustomPerf.lighting_enabled ? 'checked' : ''} />
            <span>Aura</span>
          </label>
        </div>

        <div class="kv-row">
          <span>Engine FPS / Frame Time / Jitter</span>
          <span class="mono-val">${Number(timing.fps ?? 60).toFixed(1)} FPS · ${frameTimeMs.toFixed(3)} ms · ${Number(timing.physics_tick_jitter_us ?? 12)} &micro;s</span>
        </div>
        ${osStats ? `
          <div class="kv-row">
            <span>Host OS Real CPU &amp; System Memory</span>
            <span class="mono-val">${Number(osStats.os_cpu_percent).toFixed(1)}% OS CPU · ${Number(osStats.os_ram_used_gb).toFixed(2)} / ${Number(osStats.os_ram_total_gb).toFixed(1)} GB (${Number(osStats.os_ram_percent).toFixed(1)}%)</span>
          </div>
          <div class="kv-row">
            <span>Desktop Host Process RSS</span>
            <span class="mono-val">${Number(osStats.process_rss_mb).toFixed(1)} MB RSS (${Number(osStats.process_heap_mb).toFixed(1)} MB JS Heap)</span>
          </div>
        ` : ''}
        <div class="kv-row">
          <span>Engine CPU (Measured vs Estimated)</span>
          <span class="mono-val">${Number(resources.cpu_usage_pct ?? 2.4).toFixed(1)}% engine · ${Number(resources.estimated_cpu_pct ?? 2.7).toFixed(1)}% est</span>
        </div>
        <div class="kv-row">
          <span>GPU Compute &amp; VRAM Footprint</span>
          <span class="mono-val">${Number(telemetry.estimated_gpu_percent ?? resources.gpu_compute_pct ?? 1.8).toFixed(2)}% GPU · ${Number(resources.gpu_memory_mb ?? 48.0).toFixed(1)} MB VRAM</span>
        </div>
        <div class="kv-row">
          <span>Hitbox &amp; 48/160/320/640px Foveated Debugger</span>
          <span class="mono-val" id="bbox-status-val">${bboxActive ? 'ENABLED' : 'OFF'}</span>
        </div>

        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
          <input id="genui-id" class="glass-input" style="flex:1;min-width:150px;" placeholder="Widget ID (blank = 128d cosine scan)" value="weather_card" />
          <button class="btn btn-primary" id="btn-genui-query">${icon('zap', 14)} Benchmark GenUI</button>
          <button class="btn" id="btn-genui-predownload" title="Pre-download high-utility GenUI components">${icon('download', 14)} Predownload</button>
        </div>
        ${lastGenUiResult ? `
          <div class="kv-row" style="margin-top:10px;">
            <span>Lookup: ${lastGenUiResult.elapsed_us} &micro;s (${lastGenUiResult.elapsed_ms} ms) · Catalog: ${lastGenUiResult.catalog_size}</span>
            <span class="pill-badge ${lastGenUiResult.sla_under_0_2ms ? 'emerald' : 'rose'}">${lastGenUiResult.sla_under_0_2ms ? '&lt; 0.2ms PASS' : 'SLOW'}</span>
          </div>
        ` : ''}
      </section>

      <section class="glass-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Connected tools</h2>
            <p class="section-desc">Let companions use your tasks, browser and email through MCP connectors.</p>
          </div>
          <span class="pill-badge ${mcpUpstreamEntries.length > 0 ? 'emerald' : ''}">${mcpUpstreamEntries.length} Upstream${mcpUpstreamEntries.length === 1 ? '' : 's'}</span>
        </div>

        <div style="display:grid;grid-template-columns:110px 1fr 1fr auto;gap:6px;margin-bottom:10px;align-items:center;">
          <select id="mcp-upstream-ns" class="glass-select">
            <option value="*">All (*)</option>
            <option value="tasks">tasks</option>
            <option value="browser">browser</option>
            <option value="email">email</option>
          </select>
          <input id="mcp-upstream-url" class="glass-input" placeholder="HTTP/SSE URL (e.g. http://127.0.0.1:8787/mcp)" />
          <input id="mcp-upstream-cmd" class="glass-input" placeholder="Or stdio cmd (e.g. npx -y @mcp/server)" />
          <button class="btn" id="btn-save-mcp-upstream" title="Bind live external MCP server">${icon('plus', 13)} Bind</button>
        </div>
        ${mcpUpstreamEntries.length > 0 ? `
          <div style="margin-bottom:10px;">
            ${mcpUpstreamEntries.map(([ns, cfg]) => `
              <div class="kv-row" style="padding:4px 8px;">
                <span><code>${escapeHtml(ns)}</code> &rarr; <span class="mono-val">${escapeHtml(cfg.endpoint_url || `${cfg.command || ''} ${(cfg.args || []).join(' ')}`.trim())}</span></span>
                <button class="btn btn-subtle" data-clear-mcp-ns="${escapeHtml(ns)}" style="padding:2px 8px;font-size:11px;">Local</button>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div style="display:flex;gap:8px;margin-bottom:10px;">
          <select id="mcp-tool-select" class="glass-select">
            <option value="tasks.list_tasks">Google Tasks — tasks.list_tasks</option>
            <option value="tasks.create_task">Google Tasks — tasks.create_task</option>
            <option value="tasks.update_task">Google Tasks — tasks.update_task</option>
            <option value="browser.navigate">Browser Control — browser.navigate</option>
            <option value="browser.open_tab">Browser Control — browser.open_tab</option>
            <option value="browser.scrape_text">Browser Control — browser.scrape_text</option>
            <option value="browser.screenshot">Browser Control — browser.screenshot</option>
            <option value="email.list_threads">Email — email.list_threads</option>
            <option value="email.draft_message">Email — email.draft_message</option>
            <option value="email.send_email">Email — email.send_email</option>
          </select>
          <button class="btn btn-primary" id="btn-run-mcp">Invoke MCP</button>
        </div>
        ${lastMcpResult ? `<pre id="mcp-result-pre" class="glass-input mono-val" style="margin:0;max-height:150px;overflow:auto;">${escapeHtml(JSON.stringify(lastMcpResult, null, 2))}</pre>` : ''}

        <div class="section-header" style="margin-top:16px;margin-bottom:8px;">
          <div>
            <h3 class="section-title" style="font-size:14.5px;">Recent issues</h3>
            <p class="section-desc">${recentErrors.length} recent diagnostic records</p>
          </div>
          <button class="btn btn-subtle" id="btn-log-diag-error">Emit Test Event</button>
        </div>
        <div style="max-height:130px;overflow:auto;">
          ${recentErrors.length > 0 ? recentErrors.slice(0, 6).map((err) => `
            <div class="kv-row">
              <span><span class="pill-badge ${err.severity === 'Error' || err.severity === 'Critical' ? 'rose' : 'amber'}">${escapeHtml(err.severity)}</span> <code>${escapeHtml(err.subsystem)}#${err.code}</code></span>
              <span class="mono-val">${escapeHtml(err.message)}</span>
            </div>
          `).join('') : '<div class="kv-row"><span>Ring buffer clean — 0 errors recorded</span><span class="pill-badge emerald">HEALTHY</span></div>'}
        </div>
      </section>
    </div>

    <section class="glass-card" style="margin-bottom:18px;">
      <div class="section-header">
        <div>
          <h2 class="section-title">Animation test bench</h2>
          <p class="section-desc">Play any of the 37 actions — including signature moves like Gear 5 — on your main companion.</p>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <input id="lab-bench-search" class="glass-input" style="width:220px;" placeholder="Filter 37 actions..." value="${escapeHtml(benchSearchQuery)}" />
          <span class="pill-badge">${filteredBenchActions.length} / ${SHIMEJI_37_BENCH_ACTIONS.length}</span>
        </div>
      </div>

      <div class="lab-xml-bench-grid" id="lab-xml-bench-grid">
        ${filteredBenchActions.map((act) => `
          <button class="shimeji-action-chip ${activeBenchAction === act.id ? 'active' : ''}" data-lab-action="${escapeHtml(act.id)}" title="${escapeHtml(act.id)}">
            ${icon('wand', 11)} ${escapeHtml(act.label)}
          </button>
        `).join('')}
      </div>
    </section>

    <section class="glass-card" id="lab-qa-behavior-section">
      <div class="section-header">
        <div>
          <h2 class="section-title">Behavior &amp; animation QA lab</h2>
          <p class="section-desc">Trigger isolated locomotion behaviors on your active shell and compare raw base frames against live motion transforms.</p>
        </div>
        <span class="pill-badge" id="qa-state-readout">
          ${escapeHtml(activeShellId)} &middot; state ${liveComps[0]?.locomotion_state ?? 0} (${escapeHtml(liveComps[0]?.action || qaDescriptor.key)})
        </span>
      </div>

      <div class="qa-behavior-grid" id="qa-behavior-grid">
        ${QA_BEHAVIOR_SUITE.map((item) => `
          <button class="shimeji-action-chip ${activeQaBehavior === item.id ? 'active' : ''}" data-qa-behavior="${escapeHtml(item.id)}">
            ${icon('play', 11)} ${escapeHtml(item.label)}
          </button>
        `).join('')}
      </div>

      <div class="qa-dual-track-grid">
        <div class="qa-track-card">
          <div class="qa-track-label">${icon('layers', 12)} Raw Base Animation (Unmodified 1:1 / 0 deg)</div>
          <div class="qa-stage-box">
            <img id="qa-raw-base-img" class="qa-preview-img ${isStrip24FpsUrl(qaBaseIdleUrl, activeShellId) ? 'sprite-strip-24fps' : ''}" src="${escapeHtml(qaBaseIdleUrl)}" data-fallback="${escapeHtml(qaFallbackUri)}" alt="Raw base sprite" draggable="false" />
          </div>
        </div>
        <div class="qa-track-card">
          <div class="qa-track-label">${icon('sparkles', 12)} Active Behavior Preview (${escapeHtml(activeQaSpec.label)})</div>
          <div class="qa-stage-box">
            <img id="qa-live-preview-img" class="qa-preview-img ${isStrip24FpsUrl(qaSpriteUrl, activeShellId) ? 'sprite-strip-24fps' : ''}" style="transform:${qaStyle.transform};transform-origin:${qaStyle.transformOrigin || "center"};" src="${escapeHtml(qaSpriteUrl)}" data-fallback="${escapeHtml(qaFallbackUri)}" alt="Live behavior sprite" draggable="false" />
          </div>
        </div>
      </div>
    </section>
  `;

  ['#qa-raw-base-img', '#qa-live-preview-img'].forEach((sel) => {
    const imgEl = container.querySelector(sel);
    if (!imgEl) return;
    if (imgEl.classList.contains('sprite-strip-24fps')) {
      registerStripImage(imgEl);
    } else {
      releaseStripImage(imgEl);
    }
    imgEl.addEventListener('error', () => {
      releaseStripImage(imgEl);
      imgEl.classList.remove('sprite-strip-24fps');
      const fb = imgEl.getAttribute('data-fallback');
      if (fb && imgEl.src !== fb) imgEl.src = fb;
    });
  });

  container.querySelectorAll('[data-qa-behavior]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const behaviorId = btn.getAttribute('data-qa-behavior');
      if (!behaviorId) return;
      activeQaBehavior = behaviorId;
      const latestSnaps = await callRpc('engine.get_snapshots', {}).catch(() => ({ companions: [] }));
      const targetId = latestSnaps?.companions?.[0]?.id ?? liveComps[0]?.id ?? 1;
      await callRpc('ui.companion_control', {
        companion_id: targetId,
        command: 'set_action',
        action: behaviorId,
        duration_secs: 8.0,
      });
      await callRpc('engine.tick', { dt_seconds: 0.016 }).catch(() => {});
      showToast(`QA Behavior active -> ${behaviorId}`);
      await renderLabStudioView(container);
    });
  });

  container.querySelector('#btn-copy-lab-log')?.addEventListener('click', async () => {
    const dump = JSON.stringify({ status, telemetry, osStats }, null, 2);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(dump);
      }
      showToast('Copied structured Lab Telemetry & Ring Buffer JSON to clipboard');
    } catch (_) {
      showToast('Diagnostics snapshot prepared');
    }
  });

  const benchInput = container.querySelector('#lab-bench-search');
  benchInput?.addEventListener('input', async (e) => {
    benchSearchQuery = e.target.value;
    await renderLabStudioView(container);
    const nextInp = container.querySelector('#lab-bench-search');
    if (nextInp && typeof nextInp.focus === 'function') {
      nextInp.focus();
      if (typeof nextInp.setSelectionRange === 'function') {
        nextInp.setSelectionRange(benchSearchQuery.length, benchSearchQuery.length);
      }
    }
  });

  container.querySelectorAll('[data-lab-action]').forEach((chip) => {
    chip.addEventListener('click', async () => {
      const actionId = chip.getAttribute('data-lab-action');
      activeBenchAction = actionId;
      container.querySelectorAll('[data-lab-action]').forEach((c) => c.classList.toggle('active', c === chip));
      const snaps = await callRpc('engine.get_snapshots', {}).catch(() => ({ companions: [] }));
      const comps = snaps?.companions || [];
      if (actionId === 'gear_5_transform') {
        const luffyComps = comps.filter((c) => isElasticGear5Shell(c.shell_id));
        const targets = luffyComps.length > 0 ? luffyComps : [comps[0] || { id: 1, shell_id: 'elastic_captain' }];
        for (const tc of targets) {
          await triggerGear5Transform(tc.id, tc.shell_id, callRpc);
        }
      } else {
        await callRpc('ui.companion_control', {
          companion_id: comps[0]?.id ?? 1,
          command: 'set_action',
          action: actionId,
          duration_secs: 5.5,
        });
      }
      showToast(`Dispatched bench action -> ${actionId}`);
    });
  });

  container.querySelector('#btn-studio-reset').addEventListener('click', async () => {
    uploadedSpriteBlobs = [];
    lastCompiledStudioBundle = null;
    await callRpc('studio.reset', {});
    await renderLabStudioView(container);
  });

  container.querySelector('#btn-step1').addEventListener('click', async () => {
    try {
      await callRpc('studio.step1', {
        name: container.querySelector('#st-name').value,
        description: container.querySelector('#st-desc').value,
        bio: 'Created in GhostNShell 2.0 Progressive Character Studio',
        speech_cadence: 'Chill',
        personality_traits: container.querySelector('#st-traits').value.split(',').map((s) => s.trim()).filter(Boolean),
      });
      showToast('Step 1 complete -> Step 2 unlocked');
      await renderLabStudioView(container);
    } catch (err) {
      showToast(err.message);
    }
  });

  container.querySelector('#st-upload-file')?.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const loaded = await Promise.all(
      files.map(
        (file) =>
          new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const raw = String(reader.result || '');
              const base64 = raw.includes(',') ? raw.split(',')[1] : raw;
              resolve({ name: file.name, data_base64: base64 });
            };
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          })
      )
    );
    uploadedSpriteBlobs = loaded.filter(Boolean);
    showToast(`Loaded ${uploadedSpriteBlobs.length} PNG/GIF sprite file(s) ready for slicing`);
    await renderLabStudioView(container);
  });

  container.querySelector('#btn-step2')?.addEventListener('click', async () => {
    try {
      await callRpc('studio.step2', {
        image_filenames: container.querySelector('#st-files').value.split(',').map((s) => s.trim()).filter(Boolean),
        anchor_y: parseFloat(container.querySelector('#st-anchor').value || '236'),
      });
      showToast('Step 2 complete -> Step 3 unlocked');
      await renderLabStudioView(container);
    } catch (err) {
      showToast(err.message);
    }
  });

  container.querySelector('#btn-step3')?.addEventListener('click', async () => {
    try {
      await callRpc('studio.step3', {
        pipeline: container.querySelector('#st-pipeline').value,
      });
      showToast('Step 3 complete -> Step 4 unlocked');
      await renderLabStudioView(container);
    } catch (err) {
      showToast(err.message);
    }
  });

  container.querySelector('#btn-step4')?.addEventListener('click', async () => {
    try {
      const recipes = container.querySelector('#st-recipes').value.split(',').map((s) => s.trim()).filter(Boolean);
      const chosenPipe = container.querySelector('#st-pipeline')?.value || selectedPipeline;
      const slug = (studio.step1?.name || 'custom_shell')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'custom_shell';
      const targetShellId = slug.endsWith('_shimeji') ? slug : `${slug}_shimeji`;

      let diskBundle = null;
      if (uploadedSpriteBlobs.length > 0 || window.ghostHost?.compileStudioUpload) {
        const uploadPayload = {
          shellId: targetShellId,
          character_id: targetShellId,
          pipeline: chosenPipe,
          recipe: recipes[0] || 'eat_popcorn',
        };
        if (uploadedSpriteBlobs.length > 0) {
          uploadPayload.fileName = uploadedSpriteBlobs[0].name;
          uploadPayload.base64Data = uploadedSpriteBlobs[0].data_base64;
        }
        const compiled = await compileStudioUpload(uploadPayload);
        if (compiled && compiled.resolved_bundle) {
          diskBundle = compiled.resolved_bundle;
          registerResolvedShellBundle(targetShellId, diskBundle);
        }
      }

      const res = await callRpc('studio.compile', {
        pipeline: chosenPipe,
        recipe_ids: recipes,
        reference_images: uploadedSpriteBlobs.map((u) => ({
          filename: u.name,
          bytes_base64: u.data_base64,
        })),
        spawn: true,
      });
      if (diskBundle && res.shell_id) {
        registerResolvedShellBundle(res.shell_id, diskBundle);
      }
      lastCompiledStudioBundle = res;
      showToast(`Compiled & spawned ${res.shell_id} (${res.frames_sliced} frames sliced)!`);
      await renderLabStudioView(container);
    } catch (err) {
      showToast(err.message || 'Studio compile failed');
    }
  });

  const applyLabPerfMode = async (e) => {
    const triggerId = e?.target?.id || '';
    const selectedMode = container.querySelector('#lab-perf-select').value;
    labCustomPerf.max_concurrency = parseInt(container.querySelector('#lab-perf-concurrency')?.value || String(labCustomPerf.max_concurrency), 10);

    if (triggerId === 'lab-perf-select' && selectedMode !== 'Custom') {
      await callRpc('engine.set_performance_mode', {
        mode: selectedMode,
        max_concurrency: labCustomPerf.max_concurrency,
      });
      showToast(`Performance tier updated to ${selectedMode}`);
      await renderLabStudioView(container);
      return;
    }

    const mode = (triggerId === 'lab-perf-fps' || triggerId === 'lab-perf-hz') && selectedMode !== 'Custom'
      ? 'Custom'
      : selectedMode;
    labCustomPerf.target_fps = parseInt(container.querySelector('#lab-perf-fps')?.value || String(labCustomPerf.target_fps), 10);
    labCustomPerf.physics_hz = parseInt(container.querySelector('#lab-perf-hz')?.value || String(labCustomPerf.physics_hz), 10);
    labCustomPerf.lighting_enabled = Boolean(container.querySelector('#lab-perf-lighting')?.checked ?? labCustomPerf.lighting_enabled);
    await callRpc('engine.set_performance_mode', {
      mode,
      target_fps: labCustomPerf.target_fps,
      physics_hz: labCustomPerf.physics_hz,
      max_concurrency: labCustomPerf.max_concurrency,
      lighting_enabled: labCustomPerf.lighting_enabled,
    });
    showToast(`Performance tier updated to ${mode}`);
    await renderLabStudioView(container);
  };

  ['#lab-perf-select', '#lab-perf-fps', '#lab-perf-hz', '#lab-perf-concurrency', '#lab-perf-lighting'].forEach((sel) => {
    container.querySelector(sel)?.addEventListener('change', applyLabPerfMode);
  });

  container.querySelector('#btn-toggle-bbox').addEventListener('click', async () => {
    const res = await callRpc('lab.toggle_bounding_boxes', {});
    showToast(`Hitbox & 48/160/320/640px Foveated Rings ${res.enabled ? 'Enabled' : 'Disabled'}`);
    await renderLabStudioView(container);
  });

  container.querySelector('#btn-genui-query').addEventListener('click', async () => {
    const wid = container.querySelector('#genui-id').value;
    lastGenUiResult = await callRpc('genui.query', {
      widget_id: wid,
      force_vector_scan: wid.trim().length === 0,
    });
    await renderLabStudioView(container);
  });

  container.querySelector('#btn-genui-predownload').addEventListener('click', async () => {
    const wid = (container.querySelector('#genui-id').value || 'weather_card').trim();
    const res = await callRpc('genui.predownload', {
      component_ids: [wid, 'task_card', 'pomodoro_ring', 'system_hud'],
    });
    showToast(`Pre-cached ${(res.cached_components || []).length} GenUI components (${res.catalog_size} total)`);
    await renderLabStudioView(container);
  });

  container.querySelector('#btn-save-mcp-upstream')?.addEventListener('click', async () => {
    const ns = container.querySelector('#mcp-upstream-ns')?.value || '*';
    const url = (container.querySelector('#mcp-upstream-url')?.value || '').trim();
    const rawCmd = (container.querySelector('#mcp-upstream-cmd')?.value || '').trim();
    const tokens = rawCmd ? rawCmd.split(/\s+/).filter(Boolean) : [];
    const command = tokens[0] || '';
    const args = tokens.slice(1);
    await callRpc('mcp.configure_upstream', {
      namespace: ns,
      endpoint_url: url || undefined,
      command: command || undefined,
      args,
    });
    showToast(url || command ? `Bound MCP upstream (${ns})` : `Reset MCP (${ns}) to local bridge`);
    await renderLabStudioView(container);
  });

  container.querySelectorAll('[data-clear-mcp-ns]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ns = btn.getAttribute('data-clear-mcp-ns');
      await callRpc('mcp.configure_upstream', { namespace: ns, endpoint_url: '', command: '', args: [] });
      showToast(`Reverted MCP (${ns}) to local bridge`);
      await renderLabStudioView(container);
    });
  });

  container.querySelector('#btn-run-mcp').addEventListener('click', async () => {
    const mcpMethod = container.querySelector('#mcp-tool-select').value;
    let sampleParams = {};
    if (mcpMethod === 'tasks.create_task') {
      sampleParams = { title: 'Review GhostNShell 2.0 release', notes: 'Verify zero-border Liquid-Glass parity' };
    } else if (mcpMethod === 'tasks.update_task') {
      sampleParams = { task_id: 'task_1', status: 'completed' };
    } else if (mcpMethod === 'browser.navigate' || mcpMethod === 'browser.open_tab') {
      sampleParams = { url: 'https://antigravity.google/ghostnshell', title: 'GhostNShell Docs' };
    } else if (mcpMethod === 'email.draft_message' || mcpMethod === 'email.send_email') {
      sampleParams = { to: 'team@example.com', subject: 'GhostNShell 2.0 Verified', body: 'All 50 shells & MCP tools online.' };
    }
    lastMcpResult = await callRpc('mcp.client_call', { mcp_method: mcpMethod, mcp_params: sampleParams });
    await renderLabStudioView(container);
  });

  container.querySelector('#btn-log-diag-error').addEventListener('click', async () => {
    await callRpc('lab.log_error', {
      subsystem: 'telemetry-hud',
      code: 2040,
      message: 'Diagnostic heartbeat verified (<0.2ms frame budget)',
      severity: 'Info',
    });
    showToast('Recorded structured diagnostic event');
    await renderLabStudioView(container);
  });
}
