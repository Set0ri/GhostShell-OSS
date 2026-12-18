/**
 * View 6: Consolidated Auto-Saving Settings Cascade + 7 Continuous Physics/Scale Sliders (`settings_cascade.js`)
 *
 * Zero manual Save buttons: every change auto-saves atomically via the 150ms
 * debounced Rust `DebouncedSettingsStore` across `System -> Main Shell -> Other Shells`,
 * plus all 7 continuous v1 parity sliders (`#scaleSlider` + live `8px-300px` preview stage,
 * `#partnerScaleSlider`, `#paceSlider`, `#gravitySlider`, `#bounceSlider`, `#frictionSlider`,
 * `#itemSpawnIntervalSlider` + foraging leaderboard), `#inputUserPriorities`, 4 Swarm Presets,
 * `Local Sandbox Vision`, and per-shell lighting overrides.
 */

import { icon } from '../icons.js';
import { createPrintView } from '../print_view.js';
import {
  callRpc,
  ensureShellAssets,
  escapeHtml,
  getShellFallbackSvgDataUri,
  getShellSpriteUrl,
  showToast,
} from '../rpc_client.js';
import { SWARM_PRESETS, isStrip24FpsUrl } from '../shimeji_catalog.js';
import { SHELL_SIZE_3_PRESETS, computeCompanionPixelSize } from '../shell_ui_wings.js';


const uiState = {
  tier: 'main_shell',
  companionId: 'aria',
  userDisplayName: 'Explorer',
  userPriorities: 'Deep coding focus, smooth 60-120Hz animations, non-intrusive reminders',
  chatMode: 'Default',
  modelOverride: 'Default',
  customInitial: 'Phrase',
  customFollowUp: 'Generative',
  speechCadence: 'Default',
  physicalBehavior: 'Default',
  chatDisplayMode: 'Default',
  randomSeed: 42,
  perfMode: 'Balanced',
  customFps: 90,
  customHz: 120,
  lightingEnabled: true,
  hoverModalEnabled: true,
  doNotDisturb: false,
  previewLightingOn: true,
  maxConcurrency: 4,
  primaryScaleRatio: 0.50,
  primaryScalePct: 50,
  partnerScaleRatio: 0.50,
  partnerScalePct: 50,
  paceMultiplier: 1.0,
  gravityScale: 1.0,
  bounceRestitution: 0.45,
  floorFriction: 0.88,
  autoItemSpawns: true,
  itemSpawnIntervalSecs: 20,
  localSandboxCapture: true,
  shellLightingOverrides: {},
  shellLightingOff: new Set(),
};

/** Friendly status pill for the on-device Gemma model (`"NotInstalled"`, `{ Downloading: {...} }`, ...). */
function renderGemmaStatusPill(status) {
  const key = typeof status === 'string' ? status : Object.keys(status || { Unknown: 1 })[0] || 'Unknown';
  const label = key.replace(/([a-z])([A-Z])/g, '$1 $2');
  const tone = /^(Ready|Installed|Verified)/.test(key) ? 'emerald' : /Download|Verif/.test(key) ? 'amber' : '';
  return `<span class="pill-badge ${tone}">${escapeHtml(label)}</span>`;
}

/** Human-readable chips for a resolved behavior profile (replaces raw JSON dumps). */
function renderResolutionChips(profile) {
  const p = profile && typeof profile === 'object' ? profile : {};
  const words = (v) => String(v ?? '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').trim();
  const chatAi = (() => {
    const v = p.chat_ai;
    if (v && typeof v === 'object') {
      const inner = v.Custom || v.custom || v;
      return `Custom (${words(inner.initial || '?')} then ${words(inner.follow_up || '?')})`;
    }
    return words(v || 'Default');
  })();
  const chips = [
    ['Replies', chatAi],
    ['Shows', words(p.chat_display_mode || 'Default')],
    ['Talks', words(p.speech_cadence || 'Default')],
    ['Moves', words(p.physical_behavior || 'Default')],
    ['Model', p.model_override ? words(p.model_override) : 'Auto'],
  ];
  return chips
    .map(([k, v]) => `<span class="resolution-chip"><span class="resolution-key">${escapeHtml(k)}</span>${escapeHtml(v)}</span>`)
    .join('');
}

function isShellLightEffectiveOn(sid) {
  return typeof uiState.shellLightingOverrides?.[sid] === 'boolean'
    ? uiState.shellLightingOverrides[sid]
    : Boolean(uiState.lightingEnabled);
}

function hydrateUiFromCascade(data) {
  const cascade = data?.cascade || {};
  const customPerf = data?.custom_perf || {};
  const sysPerf = cascade.system?.performance_mode;

  uiState.userDisplayName = (typeof cascade.user_display_name === 'string' && cascade.user_display_name.trim())
    ? cascade.user_display_name.trim()
    : 'Explorer';
  if (typeof cascade.user_focus_priorities === 'string' && cascade.user_focus_priorities.trim()) {
    uiState.userPriorities = cascade.user_focus_priorities;
  }
  if (Number(cascade.primary_size_scale) > 0) {
    uiState.primaryScaleRatio = Number(cascade.primary_size_scale);
    uiState.primaryScalePct = Math.round(uiState.primaryScaleRatio * 100);
  }
  if (Number(cascade.secondary_size_scale) > 0) {
    uiState.partnerScaleRatio = Number(cascade.secondary_size_scale);
    uiState.partnerScalePct = Math.round(uiState.partnerScaleRatio * 100);
  }
  if (typeof cascade.hover_modal_enabled === 'boolean') {
    uiState.hoverModalEnabled = cascade.hover_modal_enabled;
  } else if (typeof data?.hover_modal_enabled === 'boolean') {
    uiState.hoverModalEnabled = data.hover_modal_enabled;
  } else {
    uiState.hoverModalEnabled = true;
  }
  if (typeof cascade.do_not_disturb === 'boolean') {
    uiState.doNotDisturb = cascade.do_not_disturb;
  } else if (typeof data?.do_not_disturb === 'boolean') {
    uiState.doNotDisturb = data.do_not_disturb;
  } else {
    uiState.doNotDisturb = false;
  }
  if (Number(cascade.pace_multiplier) > 0) {
    uiState.paceMultiplier = Number(cascade.pace_multiplier);
  }
  if (Number(cascade.gravity_scale) > 0) {
    uiState.gravityScale = Number(cascade.gravity_scale);
  }
  if (Number(cascade.bounce_restitution) > 0) {
    uiState.bounceRestitution = Number(cascade.bounce_restitution);
  }
  if (Number(cascade.floor_friction) > 0) {
    uiState.floorFriction = Number(cascade.floor_friction);
  }
  if (typeof cascade.auto_item_spawn_enabled === 'boolean') {
    uiState.autoItemSpawns = cascade.auto_item_spawn_enabled;
  }
  if (Number(cascade.item_spawn_interval_secs) >= 5) {
    uiState.itemSpawnIntervalSecs = Math.round(Number(cascade.item_spawn_interval_secs));
  }
  if (typeof cascade.local_sandbox_capture === 'boolean') {
    uiState.localSandboxCapture = cascade.local_sandbox_capture;
  }

  const ALL_PERF_MODES = ['Eco', 'Balanced', 'Turbo', 'Ultra', 'HighestPerformance', 'HighestQuality', 'Custom'];
  const perfMapMode = typeof data?.performance_mode?.mode === 'string' ? data.performance_mode.mode : null;
  if (perfMapMode && ALL_PERF_MODES.includes(perfMapMode)) {
    uiState.perfMode = perfMapMode;
    if (Number(data.performance_mode.target_fps) > 0) {
      uiState.customFps = Number(data.performance_mode.target_fps);
    }
    if (Number(data.performance_mode.physics_hz) > 0) {
      uiState.customHz = Number(data.performance_mode.physics_hz);
    }
  } else if (typeof sysPerf === 'string' && ALL_PERF_MODES.includes(sysPerf)) {
    uiState.perfMode = sysPerf;
  } else if (sysPerf && typeof sysPerf === 'object' && sysPerf.Custom) {
    uiState.perfMode = 'Custom';
    uiState.customFps = Number(sysPerf.Custom.target_fps || uiState.customFps || 90);
    uiState.customHz = Number(sysPerf.Custom.physics_hz || uiState.customHz || 120);
  }
  if (typeof data?.performance_mode?.lighting_enabled === 'boolean') {
    uiState.lightingEnabled = data.performance_mode.lighting_enabled;
  } else if (typeof customPerf.lighting_enabled === 'boolean') {
    uiState.lightingEnabled = customPerf.lighting_enabled;
  }
  if (Number(customPerf.max_concurrency) > 0) {
    uiState.maxConcurrency = Number(customPerf.max_concurrency);
  }
  uiState.shellLightingOverrides =
    cascade.per_shell_lighting_overrides && typeof cascade.per_shell_lighting_overrides === 'object'
      ? cascade.per_shell_lighting_overrides
      : {};
  uiState.shellLightingOff = new Set(
    Object.entries(uiState.shellLightingOverrides)
      .filter(([, enabled]) => enabled === false)
      .map(([sid]) => sid),
  );
  uiState.previewLightingOn = isShellLightEffectiveOn(uiState.companionId);

  let tierObj = {};
  let rawDisplayMode = 'Default';
  let rawModelOverride = 'Default';
  if (uiState.tier === 'system') {
    tierObj = cascade.system || {};
    rawDisplayMode = tierObj.default_chat_display_mode ?? tierObj.chat_display_mode ?? 'NotificationBubble';
    rawModelOverride = tierObj.default_model_override ?? tierObj.model_override ?? 'Default';
  } else if (uiState.tier === 'main_shell') {
    tierObj = cascade.main_shell || {};
    rawDisplayMode = cascade.main_shell_chat_display_mode ?? tierObj.chat_display_mode ?? 'Default';
    rawModelOverride = cascade.main_shell_model_override ?? tierObj.model_override ?? 'Default';
  } else if (uiState.tier === 'other_shells') {
    tierObj = cascade.other_shells_default || {};
    rawDisplayMode = cascade.other_shells_default_chat_display_mode ?? tierObj.chat_display_mode ?? 'Default';
    rawModelOverride = cascade.other_shells_default_model_override ?? tierObj.model_override ?? 'Default';
  } else {
    tierObj = (cascade.other_shells && cascade.other_shells[uiState.companionId]) || {};
    rawDisplayMode =
      (cascade.other_shell_chat_display_modes && cascade.other_shell_chat_display_modes[uiState.companionId])
      ?? tierObj.chat_display_mode
      ?? 'Default';
    rawModelOverride =
      (cascade.other_shell_model_overrides && cascade.other_shell_model_overrides[uiState.companionId])
      ?? tierObj.model_override
      ?? 'Default';
    const perShellScale = Number(
      cascade.per_shell_size_scales?.[uiState.companionId] ?? tierObj.size_scale ?? 0,
    );
    if (perShellScale > 0) {
      uiState.primaryScaleRatio = perShellScale;
      uiState.primaryScalePct = Math.round(perShellScale * 100);
    }
  }
  uiState.modelOverride = (typeof rawModelOverride === 'string' && rawModelOverride.trim())
    ? rawModelOverride.trim()
    : 'Default';

  const rawChat = uiState.tier === 'system'
    ? (tierObj.default_chat_ai ?? tierObj.chat_ai)
    : tierObj.chat_ai;
  if (!rawChat || (uiState.tier === 'system' && rawChat === 'Default')) {
    uiState.chatMode = uiState.tier === 'system' ? 'Static' : 'Default';
  } else if (typeof rawChat === 'string') {
    const modeAliases = {
      Phrase: 'Static',
      Static: 'Static',
      Generative: 'Generative',
      Api: 'API',
      API: 'API',
      Antigravity: 'Antigravity',
    };
    uiState.chatMode = modeAliases[rawChat] || rawChat;
  } else if (typeof rawChat === 'object' && rawChat.Custom) {
    uiState.chatMode = 'Custom';
    uiState.customInitial = rawChat.Custom.initial || 'Phrase';
    uiState.customFollowUp = rawChat.Custom.follow_up || 'Generative';
  } else {
    uiState.chatMode = uiState.tier === 'system' ? 'Static' : 'Default';
  }

  const rawSpeech = uiState.tier === 'system'
    ? (tierObj.default_speech_cadence ?? tierObj.speech_cadence)
    : tierObj.speech_cadence;
  const rawPhys = uiState.tier === 'system'
    ? (tierObj.default_physical_behavior ?? tierObj.physical_behavior)
    : tierObj.physical_behavior;

  uiState.chatDisplayMode = (!rawDisplayMode || (uiState.tier === 'system' && rawDisplayMode === 'Default'))
    ? (uiState.tier === 'system' ? 'NotificationBubble' : 'Default')
    : rawDisplayMode;
  uiState.speechCadence = (!rawSpeech || (uiState.tier === 'system' && rawSpeech === 'Default'))
    ? (uiState.tier === 'system' ? 'Chill' : 'Default')
    : rawSpeech;
  if (rawPhys && typeof rawPhys === 'object' && rawPhys.Random !== undefined) {
    uiState.physicalBehavior = 'Random';
    uiState.randomSeed = Number(rawPhys.Random || 42);
  } else if (!rawPhys || (uiState.tier === 'system' && rawPhys === 'Default')) {
    uiState.physicalBehavior = uiState.tier === 'system' ? 'Balanced' : 'Default';
  } else {
    uiState.physicalBehavior = rawPhys;
  }
}

let userDisplayDebounceTimer = null;
let prioritiesDebounceTimer = null;

export async function renderSettingsCascadeView(container) {
  if (userDisplayDebounceTimer) {
    clearTimeout(userDisplayDebounceTimer);
    userDisplayDebounceTimer = null;
  }
  if (prioritiesDebounceTimer) {
    clearTimeout(prioritiesDebounceTimer);
    prioritiesDebounceTimer = null;
  }

  const [data, catalogRes, swarmStatus, hubState] = await Promise.all([
    callRpc('settings.get_cascade', {
      main_shell_id: uiState.companionId,
      companion_id: uiState.companionId,
    }),
    callRpc('catalog.list_shells', {}),
    callRpc('swarm.get_status', {}).catch(() => ({ leaderboard: [] })),
    callRpc('ai.get_hub_state', {}).catch(() => ({ models: [] })),
  ]);
  const allShells = catalogRes.shells || [];
  const hubModels = Array.isArray(hubState?.models) && hubState.models.length > 0
    ? hubState.models
    : (Array.isArray(hubState?.providers)
      ? hubState.providers.flatMap((p) =>
          Array.isArray(p?.models)
            ? p.models.map((m) => ({ ...m, provider: m.provider || p.provider }))
            : [],
        )
      : []);
  hydrateUiFromCascade(data);
  await ensureShellAssets([uiState.companionId]);

  const isSystemTier = uiState.tier === 'system';
  const chatOptions = isSystemTier
    ? ['Static', 'Generative', 'API', 'Antigravity', 'Custom']
    : ['Default', 'Static', 'Generative', 'API', 'Antigravity', 'Custom'];
  const cadenceOptions = isSystemTier
    ? ['None', 'Idle', 'Chill', 'Zen', 'Active', 'Emotional']
    : ['Default', 'None', 'Idle', 'Chill', 'Zen', 'Active', 'Emotional'];
  const physicalOptions = isSystemTier
    ? ['Idle', 'Zen', 'Chill', 'Balanced', 'Active', 'Emotional', 'Random']
    : ['Default', 'Idle', 'Zen', 'Chill', 'Balanced', 'Active', 'Emotional', 'Random'];

  const modelOverrideChoices = [
    { id: 'Default', label: isSystemTier ? 'Default (Active AI Hub Model)' : 'Default (Inherit Cascade)' },
    { id: 'Generative', label: 'Local Gemma Q4_K_M' },
    { id: 'Antigravity', label: 'Antigravity Agent' },
  ];
  const seenModelIds = new Set(modelOverrideChoices.map((c) => c.id));
  for (const m of hubModels) {
    if (m && m.id && !seenModelIds.has(m.id)) {
      seenModelIds.add(m.id);
      modelOverrideChoices.push({
        id: m.id,
        label: `${m.name || m.display_name || m.id} (${m.provider || 'cloud'})`,
      });
    }
  }
  if (uiState.modelOverride && !seenModelIds.has(uiState.modelOverride)) {
    modelOverrideChoices.push({ id: uiState.modelOverride, label: uiState.modelOverride });
  }

  const formatScaleReadout = (ratio, pctFallback) => {
    const px = computeCompanionPixelSize(ratio);
    const matched = SHELL_SIZE_3_PRESETS.find((p) => Math.abs(p.scale - ratio) < 0.015);
    if (matched) {
      return `${matched.pctLabel} (${px}px)`;
    }
    return `${Math.round(ratio * 200)}% (${px}px)`;
  };
  const previewPx = computeCompanionPixelSize(uiState.primaryScaleRatio || (uiState.primaryScalePct / 100));
  const partnerPreviewPx = computeCompanionPixelSize(uiState.partnerScaleRatio || (uiState.partnerScalePct / 100));
  const companionLabel = uiState.companionId === 'aria' ? 'Toko' : uiState.companionId;
  const previewUrl = getShellSpriteUrl(uiState.companionId);
  const previewStrip = isStrip24FpsUrl(previewUrl, uiState.companionId);
  const leaderboard = Array.isArray(swarmStatus?.leaderboard) && swarmStatus.leaderboard.length > 0
    ? swarmStatus.leaderboard.slice(0, 8)
    : allShells.slice(0, 8).map((s, idx) => ({
        shell_id: s.id,
        name: s.name,
        items_foraged: Math.max(0, 8 - idx),
        wins: Math.max(0, 4 - Math.floor(idx / 2)),
        losses: idx % 2,
      }));

  container.innerHTML = `
    <section class="glass-card back-prefs" id="settingsCardBacks" style="margin-bottom:16px;"></section>
    <div class="view-grid-2" style="margin-bottom:16px;">
      <section class="glass-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Behavior &amp; speech</h2>
            <p class="section-desc">Set defaults for everyone, then fine-tune your main companion or any single companion. Changes save instantly.</p>
          </div>
          <span class="pill-badge emerald" id="autosave-pill">${icon('check', 13)} Auto-Saved (${data.debounce_ms}ms)</span>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
          <div>
            <label style="font-size:12px;color:var(--text-secondary);display:block;margin-bottom:4px;">Cascade Scope Tier</label>
            <select id="cascade-tier" class="glass-select">
              <option value="main_shell" ${uiState.tier === 'main_shell' ? 'selected' : ''}>Main Shell Override</option>
              <option value="other_shells" ${uiState.tier === 'other_shells' ? 'selected' : ''}>All Other Shells Default</option>
              <option value="other_shell" ${uiState.tier === 'other_shell' ? 'selected' : ''}>Specific Other Shell</option>
              <option value="system" ${uiState.tier === 'system' ? 'selected' : ''}>System Global Default</option>
            </select>
          </div>
          <div>
            <label style="font-size:12px;color:var(--text-secondary);display:block;margin-bottom:4px;">Target Shell ID</label>
            <select id="cascade-shell-id" class="glass-select">
              ${allShells.map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === uiState.companionId ? 'selected' : ''}>${s.id === 'aria' ? 'Toko' : escapeHtml(s.name) + ' (' + escapeHtml(s.id) + ')'}</option>`).join('')}
            </select>
          </div>
        </div>

        <div style="margin-bottom:12px;">
          <label style="font-size:12px;color:var(--text-secondary);display:block;margin-bottom:4px;">User Display Name ({{user}})</label>
          <input id="cascade-user-display-name" type="text" maxlength="64" class="glass-input" value="${escapeHtml(uiState.userDisplayName)}" placeholder="Explorer" />
        </div>

        <div style="margin-bottom:12px;">
          <label style="font-size:12px;color:var(--text-secondary);display:block;margin-bottom:4px;">User Focus Priorities &amp; Ambient Context</label>
          <textarea id="inputUserPriorities" rows="2" class="glass-textarea" placeholder="What are you focusing on right now?">${escapeHtml(uiState.userPriorities)}</textarea>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
          <div>
            <label style="font-size:12px;color:var(--text-secondary);display:block;margin-bottom:4px;">Chat AI Routing Mode</label>
            <select id="cascade-chat-ai" class="glass-select">
              ${chatOptions.map((m) => `<option value="${m}" ${uiState.chatMode === m ? 'selected' : ''}>${m}</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="font-size:12px;color:var(--text-secondary);display:block;margin-bottom:4px;">Chat Display Mode</label>
            <select id="cascade-display-mode" class="glass-select">
              ${isSystemTier ? '' : `<option value="Default" ${uiState.chatDisplayMode === 'Default' ? 'selected' : ''}>Default (Inherit Cascade)</option>`}
              <option value="NotificationBubble" ${uiState.chatDisplayMode === 'NotificationBubble' ? 'selected' : ''}>Notification Bubble (Badge Until Clicked)</option>
              <option value="ShowChatMessage" ${uiState.chatDisplayMode === 'ShowChatMessage' ? 'selected' : ''}>Show Chat Message (Auto-Open Dialog)</option>
              <option value="HideChatBubble" ${uiState.chatDisplayMode === 'HideChatBubble' ? 'selected' : ''}>Hide Chat Bubble (Completely Hidden)</option>
            </select>
          </div>
        </div>

        <div style="margin-bottom:12px;">
          <label style="font-size:12px;color:var(--text-secondary);display:block;margin-bottom:4px;">Tier Model Override (Cloud / Local Route)</label>
          <select id="cascade-model-override" class="glass-select">
            ${modelOverrideChoices.map((c) => `<option value="${escapeHtml(c.id)}" ${uiState.modelOverride === c.id ? 'selected' : ''}>${escapeHtml(c.label)}</option>`).join('')}
          </select>
        </div>

        <div id="custom-chat-split" style="display:${uiState.chatMode === 'Custom' ? 'grid' : 'none'};grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
          <div>
            <label style="font-size:11.5px;color:var(--text-secondary);">Initial Trigger</label>
            <select id="custom-initial" class="glass-select">
              ${['Phrase', 'Generative', 'Api', 'Antigravity'].map((t) => `<option value="${t}" ${uiState.customInitial === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="font-size:11.5px;color:var(--text-secondary);">Follow-Up Trigger</label>
            <select id="custom-followup" class="glass-select">
              ${['Phrase', 'Generative', 'Api', 'Antigravity'].map((t) => `<option value="${t}" ${uiState.customFollowUp === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
          <div>
            <label style="font-size:12px;color:var(--text-secondary);display:block;margin-bottom:4px;">Speech Behavior / Cadence</label>
            <select id="cascade-cadence" class="glass-select">
              ${cadenceOptions.map((c) => `<option value="${c}" ${uiState.speechCadence === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="font-size:12px;color:var(--text-secondary);display:block;margin-bottom:4px;">Physical Behavior</label>
            <select id="cascade-physical" class="glass-select">
              ${physicalOptions.map((p) => `<option value="${p}" ${uiState.physicalBehavior === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="resolution-grid">
          <div class="resolution-card" aria-label="Effective Main Shell Resolution" title="Effective Main Shell Resolution">
            <div class="resolution-title">Your main companion</div>
            <div class="chip-row">${renderResolutionChips(data.resolved_preview?.main_shell)}</div>
          </div>
          <div class="resolution-card" aria-label="Effective Other Shell Resolution" title="Effective Other Shell Resolution (${escapeHtml(companionLabel)})">
            <div class="resolution-title">${escapeHtml(companionLabel)}</div>
            <div class="chip-row">${renderResolutionChips(data.resolved_preview?.other_shell)}</div>
          </div>
        </div>
      </section>

      <section class="glass-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Performance &amp; privacy</h2>
            <p class="section-desc">Smoothness, living light, screen-vision privacy, quick crews, and the on-device model.</p>
          </div>
        </div>

        <div style="margin-bottom:12px;">
          <label style="font-size:12px;color:var(--text-secondary);display:block;margin-bottom:4px;">Performance Tier</label>
          <select id="perf-mode-select" class="glass-select">
            <option value="Eco" ${uiState.perfMode === 'Eco' ? 'selected' : ''}>Eco (30 FPS / 30 Hz / Battery Saver / Aura Off)</option>
            <option value="Balanced" ${uiState.perfMode === 'Balanced' ? 'selected' : ''}>Balanced (60 FPS / 60 Hz / Adaptive Grid)</option>
            <option value="Turbo" ${uiState.perfMode === 'Turbo' ? 'selected' : ''}>Turbo (90 FPS / 90 Hz / High Responsiveness)</option>
            <option value="Ultra" ${uiState.perfMode === 'Ultra' ? 'selected' : ''}>Ultra (120 FPS / 120 Hz / Full Volumetric Shaders)</option>
            <option value="HighestPerformance" ${uiState.perfMode === 'HighestPerformance' ? 'selected' : ''}>Highest Performance (120 FPS / 120 Hz / &lt;=0.35ms / Aura Off)</option>
            <option value="HighestQuality" ${uiState.perfMode === 'HighestQuality' ? 'selected' : ''}>Highest Quality (120 FPS / 120 Hz / Full Living Light)</option>
            <option value="Custom" ${uiState.perfMode === 'Custom' ? 'selected' : ''}>Custom (Granular FPS, Hz, Lighting &amp; Concurrency)</option>
          </select>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:14px;">
          <div>
            <label style="font-size:11px;color:var(--text-secondary);">Target FPS</label>
            <input id="perf-fps" type="number" min="15" max="240" class="glass-input" value="${uiState.customFps}" />
          </div>
          <div>
            <label style="font-size:11px;color:var(--text-secondary);">Physics Hz</label>
            <input id="perf-hz" type="number" min="15" max="500" class="glass-input" value="${uiState.customHz}" />
          </div>
          <div>
            <label style="font-size:11px;color:var(--text-secondary);">Concurrency</label>
            <input id="perf-concurrency" type="number" min="1" max="32" class="glass-input" value="${uiState.maxConcurrency}" />
          </div>
        </div>

        <label style="display:flex;align-items:center;gap:10px;margin-bottom:10px;font-size:13px;cursor:pointer;">
          <input type="checkbox" id="perf-lighting" ${uiState.lightingEnabled ? 'checked' : ''} />
          <span>Enable Living Light Radial Aura, Floor Pool &amp; Starlight Motes</span>
        </label>

        <label style="display:flex;align-items:center;gap:10px;margin-bottom:10px;font-size:13px;cursor:pointer;">
          <input type="checkbox" id="chkHoverModalEnabled" ${uiState.hoverModalEnabled ? 'checked' : ''} />
          <span>On-Hover Shell Modal (show minimal companion status &amp; unread pill on hover)</span>
        </label>

        <label style="display:flex;align-items:center;gap:10px;margin-bottom:10px;font-size:13px;cursor:pointer;">
          <input type="checkbox" id="chkDoNotDisturb" ${uiState.doNotDisturb ? 'checked' : ''} />
          <span>Do Not Disturb (turn off notification bubble &amp; autonomous messages)</span>
        </label>

        <label style="display:flex;align-items:center;gap:10px;margin-bottom:10px;font-size:13px;cursor:pointer;">
          <input type="checkbox" id="chkHideChatBubble" ${uiState.chatDisplayMode === 'HideChatBubble' ? 'checked' : ''} />
          <span>Hide Chat Bubble (completely hide overhead notification &amp; speech bubbles)</span>
        </label>

        <label style="display:flex;align-items:center;gap:10px;margin-bottom:14px;font-size:13px;cursor:pointer;">
          <input type="checkbox" id="chkLocalSandboxCapture" ${uiState.localSandboxCapture ? 'checked' : ''} />
          <span>Local Sandbox Vision Privacy Guard (strip sensitive window chrome)</span>
        </label>

        <div style="margin-bottom:14px;">
          <div style="font-size:12px;font-weight:600;margin-bottom:6px;">One-Click Swarm Squad Presets</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            ${SWARM_PRESETS.map((p) => `
              <button class="btn" data-swarm-preset="${escapeHtml(p.id)}" title="${escapeHtml(p.desc)}" style="justify-content:flex-start;">
                ${icon('users', 13)} <span>${escapeHtml(p.label)}</span>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="kv-row">
          <span>Local Gemma (~1.50 GB Q4_K_M)</span>
          ${renderGemmaStatusPill(data.gemma_status)}
        </div>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button class="btn" id="btn-settings-gemma-dl">Download / Verify Gemma</button>
          <button class="btn btn-danger" id="btn-settings-gemma-rm">Remove Gemma Weights</button>
        </div>
      </section>
    </div>

    <div class="view-grid-2">
      <section class="glass-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Size &amp; speed</h2>
            <p class="section-desc">Resize companions from tiny to giant and set how briskly they move — with a live preview.</p>
          </div>
          <button class="btn btn-subtle" id="btnPreviewLightingToggle">${icon('sun', 13)} Stage Light: ${uiState.previewLightingOn ? 'ON' : 'OFF'}</button>
        </div>

        <div class="slider-block">
          <div style="display:flex;justify-content:space-between;font-size:12px;">
            <strong>Primary Companion Scale</strong>
            <span class="mono-val" id="scaleSliderReadout">${formatScaleReadout(uiState.primaryScaleRatio, uiState.primaryScalePct)}</span>
          </div>
          <input id="scaleSlider" type="range" min="1" max="250" step="1" value="${uiState.primaryScalePct}" style="width:100%;margin-top:6px;accent-color:#818cf8;" />
          <div class="slider-preset-row">
            ${SHELL_SIZE_3_PRESETS.map((p) => `<button class="preset-chip ${Math.abs(uiState.primaryScaleRatio - p.scale) < 0.015 ? 'active' : ''}" data-canonical-size-ratio="${p.scale}" data-primary-preset="${Math.round(p.scale * 100)}" title="${escapeHtml(p.toastLabel)}">${escapeHtml(p.pctLabel)} (${p.px}px)</button>`).join('')}
          </div>
        </div>

        <div class="scale-preview-stage" id="settingsScalePreviewStage">
          <div
            id="previewAuraOrb"
            style="position:absolute;bottom:22px;width:${Math.max(24, Math.round(previewPx * 0.9))}px;height:${Math.max(12, Math.round(previewPx * 0.35))}px;border-radius:50%;background:radial-gradient(ellipse at center, rgba(129,140,248,0.45), transparent 76%);display:${uiState.previewLightingOn ? 'block' : 'none'};pointer-events:none;"
          ></div>
          <img
            id="settingsPreviewSprite"
            class="${previewStrip ? 'sprite-strip-24fps' : ''}"
            src="${escapeHtml(previewUrl)}"
            style="width:${previewPx}px;height:${previewPx}px;object-fit:contain;background-image:none;"
            data-fallback-src="${escapeHtml(getShellFallbackSvgDataUri(uiState.companionId))}"
            alt="${escapeHtml(companionLabel)}"
          />
          <span class="pill-badge" id="settingsPreviewBadge" style="margin-top:8px;">${escapeHtml(companionLabel)} &middot; ${previewPx}px</span>
        </div>

        <div class="slider-block" style="margin-top:10px;">
          <div style="display:flex;justify-content:space-between;font-size:12px;">
            <strong>Partner / Swarm Scale</strong>
            <span class="mono-val" id="partnerScaleReadout">${formatScaleReadout(uiState.partnerScaleRatio, uiState.partnerScalePct)}</span>
          </div>
          <input id="partnerScaleSlider" type="range" min="1" max="250" step="1" value="${uiState.partnerScalePct}" style="width:100%;margin-top:6px;accent-color:#2dd4bf;" />
          <div class="slider-preset-row">
            ${SHELL_SIZE_3_PRESETS.map((p) => `<button class="preset-chip ${Math.abs(uiState.partnerScaleRatio - p.scale) < 0.015 ? 'active' : ''}" data-partner-canonical-ratio="${p.scale}" data-partner-preset="${Math.round(p.scale * 100)}" title="${escapeHtml(p.toastLabel)}">${escapeHtml(p.pctLabel)} (${p.px}px)</button>`).join('')}
          </div>
        </div>

        <div class="slider-block">
          <div style="display:flex;justify-content:space-between;font-size:12px;">
            <strong>Locomotion Pace Multiplier</strong>
            <span class="mono-val" id="paceSliderReadout">${uiState.paceMultiplier.toFixed(2)}x</span>
          </div>
          <input id="paceSlider" type="range" min="0.25" max="2.00" step="0.05" value="${uiState.paceMultiplier}" style="width:100%;margin-top:6px;accent-color:#f472b6;" />
          <div class="slider-preset-row">
            ${[0.25, 0.5, 1.0, 1.5, 2.0].map((v) => `<button class="preset-chip ${Math.abs(uiState.paceMultiplier - v) < 0.02 ? 'active' : ''}" data-pace-preset="${v}">${v.toFixed(2).replace(/\.00$/, '.0')}x</button>`).join('')}
          </div>
        </div>
      </section>

      <section class="glass-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Physics &amp; treats</h2>
            <p class="section-desc">Gravity, bounce and friction, how often treats fall, and per-companion lighting.</p>
          </div>
        </div>

        <div class="slider-block">
          <div style="display:flex;justify-content:space-between;font-size:12px;">
            <span>Gravity Scale (0.50G–3.00G)</span>
            <span class="mono-val" id="gravityReadout">${uiState.gravityScale.toFixed(2)}G</span>
          </div>
          <input id="gravitySlider" type="range" min="0.50" max="3.00" step="0.05" value="${uiState.gravityScale}" style="width:100%;margin-top:4px;accent-color:#818cf8;" />
        </div>

        <div class="slider-block">
          <div style="display:flex;justify-content:space-between;font-size:12px;">
            <span>Bounce Restitution (0.10–0.95)</span>
            <span class="mono-val" id="bounceReadout">${uiState.bounceRestitution.toFixed(2)}</span>
          </div>
          <input id="bounceSlider" type="range" min="0.10" max="0.95" step="0.05" value="${uiState.bounceRestitution}" style="width:100%;margin-top:4px;accent-color:#2dd4bf;" />
        </div>

        <div class="slider-block">
          <div style="display:flex;justify-content:space-between;font-size:12px;">
            <span>Floor Friction (0.70–0.99)</span>
            <span class="mono-val" id="frictionReadout">${uiState.floorFriction.toFixed(2)}</span>
          </div>
          <input id="frictionSlider" type="range" min="0.70" max="0.99" step="0.01" value="${uiState.floorFriction}" style="width:100%;margin-top:4px;accent-color:#fbbf24;" />
        </div>

        <div class="slider-block">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
            <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
              <input type="checkbox" id="chkAutoItemSpawns" ${uiState.autoItemSpawns ? 'checked' : ''} />
              <span>Auto Foraging Spawns (5s–60s)</span>
            </label>
            <span class="mono-val" id="itemSpawnReadout">${uiState.itemSpawnIntervalSecs}s</span>
          </div>
          <input id="itemSpawnIntervalSlider" type="range" min="5" max="60" step="1" value="${uiState.itemSpawnIntervalSecs}" style="width:100%;margin-top:4px;accent-color:#34d399;" />
          <div style="display:flex;gap:6px;margin-top:8px;">
            <button class="btn" data-settings-drop="coin">${icon('coins', 13)} Drop Coin</button>
            <button class="btn" data-settings-drop="meat">${icon('utensils', 13)} Drop Meat</button>
            <button class="btn" data-settings-drop="treat">${icon('popcorn', 13)} Drop Treat</button>
          </div>
        </div>

        <div style="margin-top:10px;">
          <div style="font-size:12px;font-weight:600;margin-bottom:6px;">Top-8 Foraging &amp; Scuffle Leaderboard + Shell Lighting</div>
          <div style="max-height:156px;overflow-y:auto;">
            ${leaderboard.map((entry) => {
              const sid = entry.shell_id || entry.id;
              const lightOn = isShellLightEffectiveOn(sid);
              return `
                <div class="kv-row" style="padding:6px 10px;">
                  <span><strong>${escapeHtml(entry.name || sid)}</strong> <span style="font-size:11px;color:var(--text-secondary);">(${Number(entry.wins || 0)}W-${Number(entry.losses || 0)}L &middot; ${Number(entry.items_foraged || 0)} items)</span></span>
                  <button class="preset-chip ${lightOn ? 'active' : ''}" data-shell-light="${escapeHtml(sid)}">${icon('sun', 11)} ${lightOn ? 'Light ON' : 'Muted'}</button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </section>
    </div>
  `;

  createPrintView().bindBackSettings(container.querySelector('#settingsCardBacks'));

  // Switching scope tier or target shell inspects & hydrates that shell's cascade without overwriting it!
  container.querySelector('#cascade-tier')?.addEventListener('change', async (e) => {
    uiState.tier = e.target.value;
    await renderSettingsCascadeView(container);
  });

  container.querySelector('#cascade-shell-id')?.addEventListener('change', async (e) => {
    uiState.companionId = e.target.value || 'aria';
    await renderSettingsCascadeView(container);
  });

  const userDisplayInput = container.querySelector('#cascade-user-display-name');
  const saveUserDisplayNameInPlace = async (rawValue, notifyToast = false) => {
    const val = (rawValue || '').trim() || 'Explorer';
    uiState.userDisplayName = val;
    await callRpc('settings.update_cascade', {
      tier: uiState.tier,
      companion_id: uiState.companionId,
      user_display_name: val,
    });
    if (notifyToast) {
      showToast(`Auto-saved user display name -> ${val}`);
    }
  };

  userDisplayInput?.addEventListener('input', (e) => {
    if (userDisplayDebounceTimer) clearTimeout(userDisplayDebounceTimer);
    const pendingVal = e.target.value;
    userDisplayDebounceTimer = setTimeout(() => {
      userDisplayDebounceTimer = null;
      saveUserDisplayNameInPlace(pendingVal, false).catch(() => {});
    }, 150);
  });

  userDisplayInput?.addEventListener('change', async (e) => {
    if (userDisplayDebounceTimer) {
      clearTimeout(userDisplayDebounceTimer);
      userDisplayDebounceTimer = null;
    }
    const normalized = (e.target.value || '').trim() || 'Explorer';
    e.target.value = normalized;
    await saveUserDisplayNameInPlace(normalized, true);
  });

  const prioritiesInput = container.querySelector('#inputUserPriorities');
  prioritiesInput?.addEventListener('input', (e) => {
    if (prioritiesDebounceTimer) clearTimeout(prioritiesDebounceTimer);
    const val = e.target.value;
    uiState.userPriorities = val;
    prioritiesDebounceTimer = setTimeout(() => {
      prioritiesDebounceTimer = null;
      callRpc('settings.update_cascade', {
        tier: 'system',
        user_focus_priorities: val,
      }).catch(() => {});
    }, 180);
  });

  const pushAutoSave = async () => {
    uiState.tier = container.querySelector('#cascade-tier').value;
    uiState.companionId = container.querySelector('#cascade-shell-id').value || 'aria';
    uiState.userDisplayName = (container.querySelector('#cascade-user-display-name')?.value || '').trim() || 'Explorer';
    uiState.chatMode = container.querySelector('#cascade-chat-ai').value;
    uiState.modelOverride = container.querySelector('#cascade-model-override')?.value || 'Default';
    uiState.chatDisplayMode = container.querySelector('#cascade-display-mode').value;
    uiState.customInitial = container.querySelector('#custom-initial').value;
    uiState.customFollowUp = container.querySelector('#custom-followup').value;
    uiState.speechCadence = container.querySelector('#cascade-cadence').value;
    uiState.physicalBehavior = container.querySelector('#cascade-physical').value;

    const chatPayload = uiState.chatMode === 'Custom'
      ? { Custom: { initial: uiState.customInitial, follow_up: uiState.customFollowUp } }
      : uiState.chatMode;

    await callRpc('settings.update_cascade', {
      tier: uiState.tier,
      main_shell_id: uiState.companionId,
      companion_id: uiState.companionId,
      user_display_name: uiState.userDisplayName,
      chat_ai: chatPayload,
      model_override: uiState.modelOverride,
      chat_display_mode: uiState.chatDisplayMode,
      speech_cadence: uiState.speechCadence,
      physical_behavior: uiState.physicalBehavior,
      random_seed: uiState.randomSeed,
    });
    showToast('Auto-saved settings cascade atomically');
    await renderSettingsCascadeView(container);
  };

  [
    '#cascade-chat-ai',
    '#cascade-model-override',
    '#cascade-display-mode',
    '#custom-initial',
    '#custom-followup',
    '#cascade-cadence',
    '#cascade-physical',
  ].forEach((sel) => {
    const el = container.querySelector(sel);
    if (el) el.addEventListener('change', pushAutoSave);
  });

  const syncPreviewStageLight = () => {
    uiState.previewLightingOn = isShellLightEffectiveOn(uiState.companionId);
    const orb = container.querySelector('#previewAuraOrb');
    if (orb) orb.style.display = uiState.previewLightingOn ? 'block' : 'none';
    const btn = container.querySelector('#btnPreviewLightingToggle');
    if (btn) btn.innerHTML = `${icon('sun', 13)} Stage Light: ${uiState.previewLightingOn ? 'ON' : 'OFF'}`;
  };

  const syncLeaderboardLightChips = () => {
    container.querySelectorAll('[data-shell-light]').forEach((btn) => {
      const sid = btn.getAttribute('data-shell-light');
      const lightOn = isShellLightEffectiveOn(sid);
      btn.classList.toggle('active', lightOn);
      btn.innerHTML = `${icon('sun', 11)} ${lightOn ? 'Light ON' : 'Muted'}`;
    });
  };

  const pushPerfAutoSave = async (e) => {
    const triggerId = e?.target?.id || '';
    const selectedMode = container.querySelector('#perf-mode-select').value;
    uiState.maxConcurrency = parseInt(container.querySelector('#perf-concurrency').value || '4', 10);

    if (triggerId === 'perf-mode-select' && selectedMode !== 'Custom') {
      uiState.perfMode = selectedMode;
      const res = await callRpc('engine.set_performance_mode', {
        mode: selectedMode,
        max_concurrency: uiState.maxConcurrency,
      });
      if (Number(res?.target_fps) > 0) uiState.customFps = Number(res.target_fps);
      if (Number(res?.physics_hz) > 0) uiState.customHz = Number(res.physics_hz);
      if (typeof res?.lighting_enabled === 'boolean') uiState.lightingEnabled = res.lighting_enabled;
      const fpsInp = container.querySelector('#perf-fps');
      const hzInp = container.querySelector('#perf-hz');
      const lightInp = container.querySelector('#perf-lighting');
      if (fpsInp) fpsInp.value = String(uiState.customFps);
      if (hzInp) hzInp.value = String(uiState.customHz);
      if (lightInp) lightInp.checked = Boolean(uiState.lightingEnabled);
      syncPreviewStageLight();
      syncLeaderboardLightChips();
      showToast(`Auto-saved Performance Mode -> ${uiState.perfMode}`);
      return;
    }

    if ((triggerId === 'perf-fps' || triggerId === 'perf-hz') && selectedMode !== 'Custom') {
      uiState.perfMode = 'Custom';
      const modeSel = container.querySelector('#perf-mode-select');
      if (modeSel) modeSel.value = 'Custom';
    } else {
      uiState.perfMode = selectedMode;
    }
    uiState.customFps = parseInt(container.querySelector('#perf-fps').value || '90', 10);
    uiState.customHz = parseInt(container.querySelector('#perf-hz').value || '120', 10);
    uiState.lightingEnabled = container.querySelector('#perf-lighting').checked;
    syncPreviewStageLight();
    syncLeaderboardLightChips();

    await callRpc('engine.set_performance_mode', {
      mode: uiState.perfMode,
      target_fps: uiState.customFps,
      physics_hz: uiState.customHz,
      lighting_enabled: uiState.lightingEnabled,
      max_concurrency: uiState.maxConcurrency,
    });
    showToast(`Auto-saved Performance Mode -> ${uiState.perfMode}`);
  };

  ['#perf-mode-select', '#perf-fps', '#perf-hz', '#perf-concurrency', '#perf-lighting'].forEach((sel) => {
    const el = container.querySelector(sel);
    if (el) el.addEventListener('change', pushPerfAutoSave);
  });

  container.querySelector('#chkHoverModalEnabled')?.addEventListener('change', async (e) => {
    uiState.hoverModalEnabled = Boolean(e.target.checked);
    try {
      await callRpc('settings.update_cascade', {
        tier: 'system',
        hover_modal_enabled: uiState.hoverModalEnabled,
      });
    } catch (_) {}
    showToast(`On-Hover Shell Modal -> ${uiState.hoverModalEnabled ? 'ON' : 'OFF'}`);
  });

  container.querySelector('#chkDoNotDisturb')?.addEventListener('change', async (e) => {
    uiState.doNotDisturb = Boolean(e.target.checked);
    try {
      await callRpc('settings.update_cascade', {
        tier: 'system',
        do_not_disturb: uiState.doNotDisturb,
      });
    } catch (_) {}
    showToast(`Do Not Disturb -> ${uiState.doNotDisturb ? 'ON' : 'OFF'}`);
  });

  container.querySelector('#chkHideChatBubble')?.addEventListener('change', async (e) => {
    const hideNow = Boolean(e.target.checked);
    const modeSel = container.querySelector('#cascade-display-mode');
    const nextMode = hideNow ? 'HideChatBubble' : 'NotificationBubble';
    if (modeSel) modeSel.value = nextMode;
    uiState.chatDisplayMode = nextMode;
    await pushAutoSave();
  });

  container.querySelector('#chkLocalSandboxCapture')?.addEventListener('change', async (e) => {
    uiState.localSandboxCapture = e.target.checked;
    try {
      await callRpc('settings.update_cascade', {
        tier: 'system',
        local_sandbox_capture: uiState.localSandboxCapture,
      });
    } catch (_) {}
    showToast(`Local Sandbox Vision -> ${uiState.localSandboxCapture ? 'Active' : 'Off'}`);
  });

  // 1. Primary Scale Slider + 3 Canonical Size Presets + Live Stage Preview
  const applyPrimaryScale = async (pctVal, commitRpc = false, exactRatio = null) => {
    const hasExact = exactRatio != null && Number.isFinite(Number(exactRatio)) && Number(exactRatio) > 0;
    const pct = hasExact
      ? Math.max(1, Math.min(250, Math.round(Number(exactRatio) * 100)))
      : Math.max(1, Math.min(250, Math.round(Number(pctVal) || 50)));
    const ratio = hasExact ? Number(exactRatio) : pct / 100;
    uiState.primaryScaleRatio = ratio;
    uiState.primaryScalePct = pct;
    const px = computeCompanionPixelSize(ratio);
    const slider = container.querySelector('#scaleSlider');
    const readout = container.querySelector('#scaleSliderReadout');
    const sprite = container.querySelector('#settingsPreviewSprite');
    const badge = container.querySelector('#settingsPreviewBadge');
    const orb = container.querySelector('#previewAuraOrb');
    if (slider) slider.value = String(pct);
    if (readout) readout.textContent = formatScaleReadout(ratio, pct);
    if (sprite) {
      sprite.style.width = `${px}px`;
      sprite.style.height = `${px}px`;
    }
    if (badge) badge.textContent = `${uiState.companionId} · ${px}px`;
    if (orb) {
      orb.style.width = `${Math.max(24, Math.round(px * 0.9))}px`;
      orb.style.height = `${Math.max(12, Math.round(px * 0.35))}px`;
    }
    container.querySelectorAll('[data-canonical-size-ratio]').forEach((chip) => {
      const cr = Number(chip.getAttribute('data-canonical-size-ratio'));
      chip.classList.toggle('active', Math.abs(ratio - cr) < 0.015);
    });
    if (commitRpc) {
      const isPerShell = uiState.tier === 'other_shell';
      const payload = isPerShell
        ? { tier: 'other_shell', companion_id: uiState.companionId, shell_id: uiState.companionId, shell_size_scale: ratio, size_scale: ratio }
        : { tier: 'system', primary_size_scale: ratio };
      try { await callRpc('settings.update_cascade', payload); } catch (_) {}
      try {
        if (isPerShell) {
          const snapRes = await callRpc('engine.get_snapshots', {});
          const matching = (snapRes?.companions || []).filter((c) => c.shell_id === uiState.companionId);
          for (const mc of matching) {
            await callRpc('ui.companion_control', {
              companion_id: mc.id ?? mc.companion_id,
              command: 'set_scale',
              scale: ratio,
              persist_per_shell: true,
            });
          }
        } else {
          await callRpc('ui.companion_control', { companion_id: 1, command: 'set_scale', scale: ratio });
        }
      } catch (_) {}
    }
  };

  container.querySelector('#scaleSlider')?.addEventListener('input', (e) => applyPrimaryScale(e.target.value, false));
  container.querySelector('#scaleSlider')?.addEventListener('change', (e) => applyPrimaryScale(e.target.value, true));
  container.querySelectorAll('[data-primary-preset]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const exactRatio = chip.getAttribute('data-canonical-size-ratio');
      applyPrimaryScale(chip.getAttribute('data-primary-preset'), true, exactRatio);
    });
  });

  container.querySelector('#btnPreviewLightingToggle')?.addEventListener('click', (e) => {
    uiState.previewLightingOn = !uiState.previewLightingOn;
    const orb = container.querySelector('#previewAuraOrb');
    if (orb) orb.style.display = uiState.previewLightingOn ? 'block' : 'none';
    e.currentTarget.innerHTML = `${icon('sun', 13)} Stage Light: ${uiState.previewLightingOn ? 'ON' : 'OFF'}`;
  });

  // 2. Partner Scale Slider + 3 Canonical Size Presets
  const applyPartnerScale = async (pctVal, commitRpc = false, exactRatio = null) => {
    const hasExact = exactRatio != null && Number.isFinite(Number(exactRatio)) && Number(exactRatio) > 0;
    const pct = hasExact
      ? Math.max(1, Math.min(250, Math.round(Number(exactRatio) * 100)))
      : Math.max(1, Math.min(250, Math.round(Number(pctVal) || 50)));
    const ratio = hasExact ? Number(exactRatio) : pct / 100;
    uiState.partnerScaleRatio = ratio;
    uiState.partnerScalePct = pct;
    const slider = container.querySelector('#partnerScaleSlider');
    const readout = container.querySelector('#partnerScaleReadout');
    if (slider) slider.value = String(pct);
    if (readout) readout.textContent = formatScaleReadout(ratio, pct);
    container.querySelectorAll('[data-partner-canonical-ratio]').forEach((chip) => {
      const cr = Number(chip.getAttribute('data-partner-canonical-ratio'));
      chip.classList.toggle('active', Math.abs(ratio - cr) < 0.015);
    });
    if (commitRpc) {
      try {
        await callRpc('settings.update_cascade', {
          tier: 'system',
          secondary_size_scale: ratio,
        });
      } catch (_) {}
    }
  };
  container.querySelector('#partnerScaleSlider')?.addEventListener('input', (e) => applyPartnerScale(e.target.value, false));
  container.querySelector('#partnerScaleSlider')?.addEventListener('change', (e) => applyPartnerScale(e.target.value, true));
  container.querySelectorAll('[data-partner-preset]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const exactRatio = chip.getAttribute('data-partner-canonical-ratio');
      applyPartnerScale(chip.getAttribute('data-partner-preset'), true, exactRatio);
    });
  });

  // 3. Pace Slider
  const applyPace = async (val, commitRpc = false) => {
    const p = Math.max(0.25, Math.min(2.0, Number(val) || 1.0));
    uiState.paceMultiplier = p;
    const slider = container.querySelector('#paceSlider');
    const readout = container.querySelector('#paceSliderReadout');
    if (slider) slider.value = String(p);
    if (readout) readout.textContent = `${p.toFixed(2)}x`;
    if (commitRpc) {
      try {
        await callRpc('settings.update_cascade', {
          tier: 'system',
          pace_multiplier: p,
        });
      } catch (_) {}
    }
  };
  container.querySelector('#paceSlider')?.addEventListener('input', (e) => applyPace(e.target.value, false));
  container.querySelector('#paceSlider')?.addEventListener('change', (e) => applyPace(e.target.value, true));
  container.querySelectorAll('[data-pace-preset]').forEach((chip) => {
    chip.addEventListener('click', () => applyPace(chip.getAttribute('data-pace-preset'), true));
  });

  // 4, 5, 6, 7. Physics & Foraging Sliders
  const bindPhysicsSlider = (sel, readoutSel, stateKey, rpcField, fmtFn) => {
    const el = container.querySelector(sel);
    const ro = container.querySelector(readoutSel);
    if (!el) return;
    el.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      uiState[stateKey] = v;
      if (ro) ro.textContent = fmtFn(v);
    });
    el.addEventListener('change', async (e) => {
      const v = Number(e.target.value);
      uiState[stateKey] = v;
      if (ro) ro.textContent = fmtFn(v);
      try {
        await callRpc('settings.update_cascade', {
          tier: 'system',
          [rpcField]: v,
        });
      } catch (_) {}
    });
  };

  bindPhysicsSlider('#gravitySlider', '#gravityReadout', 'gravityScale', 'gravity_scale', (v) => `${v.toFixed(2)}G`);
  bindPhysicsSlider('#bounceSlider', '#bounceReadout', 'bounceRestitution', 'bounce_restitution', (v) => v.toFixed(2));
  bindPhysicsSlider('#frictionSlider', '#frictionReadout', 'floorFriction', 'floor_friction', (v) => v.toFixed(2));
  bindPhysicsSlider('#itemSpawnIntervalSlider', '#itemSpawnReadout', 'itemSpawnIntervalSecs', 'item_spawn_interval_secs', (v) => `${Math.round(v)}s`);

  container.querySelector('#chkAutoItemSpawns')?.addEventListener('change', async (e) => {
    uiState.autoItemSpawns = e.target.checked;
    try {
      await callRpc('settings.update_cascade', {
        tier: 'system',
        auto_item_spawn_enabled: uiState.autoItemSpawns,
      });
    } catch (_) {}
  });

  container.querySelectorAll('[data-settings-drop]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const itemType = btn.getAttribute('data-settings-drop');
      try {
        await callRpc('engine.spawn_item', { item_type: itemType, x: 540, y: 260 });
      } catch (_) {
        try { await callRpc('swarm.drop_item', { item_type: itemType, x: 540, y: 260 }); } catch (_2) {}
      }
      showToast(`Dropped ${itemType} onto desktop floor`);
    });
  });

  container.querySelectorAll('[data-swarm-preset]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const pid = btn.getAttribute('data-swarm-preset');
      const preset = SWARM_PRESETS.find((p) => p.id === pid);
      if (!preset) return;
      if (pid && pid.includes('straw_hat')) {
        try {
          await callRpc('swarm.spawn_straw_hats', { layout: 'Line' });
        } catch (_) {}
      } else {
        const snapRes = await callRpc('engine.get_snapshots', {}).catch(() => ({ companions: [] }));
        const existingShells = new Set(
          (snapRes?.companions || []).map((c) => String(c.shell_id || '').toLowerCase()),
        );
        for (let i = 0; i < preset.shells.length; i += 1) {
          const sid = preset.shells[i];
          if (existingShells.has(String(sid).toLowerCase())) continue;
          try {
            await callRpc('engine.spawn_companion', {
              shell_id: sid,
              x: 340 + i * 165,
              y: 420,
            });
            existingShells.add(String(sid).toLowerCase());
          } catch (_) {}
        }
      }
      showToast(`Deployed Swarm Preset: ${preset.label}`);
    });
  });

  container.querySelectorAll('[data-shell-light]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sid = btn.getAttribute('data-shell-light');
      const nextOn = !isShellLightEffectiveOn(sid);
      uiState.shellLightingOverrides[sid] = nextOn;
      if (!nextOn) uiState.shellLightingOff.add(sid);
      else uiState.shellLightingOff.delete(sid);
      btn.classList.toggle('active', nextOn);
      btn.innerHTML = `${icon('sun', 11)} ${nextOn ? 'Light ON' : 'Muted'}`;
      syncPreviewStageLight();
      try {
        await callRpc('settings.update_cascade', {
          tier: 'other_shell',
          companion_id: sid,
          shell_lighting_override: { shell_id: sid, enabled: nextOn },
        });
      } catch (_) {}
    });
  });

  container.querySelector('#btn-settings-gemma-dl').addEventListener('click', async (e) => {
    const dlBtn = e.currentTarget;
    dlBtn.disabled = true;
    try {
      const checkRes = await callRpc('onboarding.update', { action: 'verify_file' }).catch(() => null);
      if (checkRes?.verified || checkRes?.gemma?.status === 'Ready') {
        showToast('Verified Local Gemma Q4_K_M weights on disk');
        await renderSettingsCascadeView(container);
        return;
      }
      await callRpc('onboarding.update', { action: 'toggle_gemma', checked: true });
      const dlStart = await callRpc('onboarding.update', { action: 'start_download', async_download: true });
      if (dlStart?.gemma?.status === 'Ready') {
        showToast('Local Gemma Q4_K_M verified and ready');
        await renderSettingsCascadeView(container);
        return;
      }
      showToast('Started real streaming download of Local Gemma Q4_K_M...');
      const pollTimer = setInterval(async () => {
        try {
          const st = await callRpc('onboarding.get_state', {});
          const gs = st?.gemma?.status;
          if (!gs || gs === 'NotInstalled') {
            clearInterval(pollTimer);
            await renderSettingsCascadeView(container);
          } else if (gs === 'Ready') {
            clearInterval(pollTimer);
            showToast('Local Gemma Q4_K_M SHA-256 verified and ready');
            await renderSettingsCascadeView(container);
          } else if (typeof gs === 'object' && gs.Failed) {
            clearInterval(pollTimer);
            showToast(`Gemma download failed: ${gs.Failed}`);
            await renderSettingsCascadeView(container);
          }
        } catch (_) {
          clearInterval(pollTimer);
        }
      }, 450);
      if (pollTimer && typeof pollTimer.unref === 'function') pollTimer.unref();
    } catch (err) {
      showToast(err?.message || 'Unable to start Gemma download');
      dlBtn.disabled = false;
    }
  });

  container.querySelector('#btn-settings-gemma-rm').addEventListener('click', async () => {
    await callRpc('onboarding.update', { action: 'remove' });
    showToast('Removed Local Gemma weights');
    await renderSettingsCascadeView(container);
  });
}
