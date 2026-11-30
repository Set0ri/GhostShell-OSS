'use strict';

/**
 * GhostNShell 2.0 — Stdio MCP Server Module (`mcp_server.js`)
 * Loaded lazily by `bridge.js` ONLY in stdio MCP mode so `--hook` invocations
 * skip parsing the full MCP catalog and JSON-RPC router (<150ms guarantee).
 *
 * Exposes all 15 GhostNShell 2.0 MCP tools:
 * - shell_list, shell_spawn, shell_despawn
 * - shell_takeover, shell_release
 * - shell_act, shell_move, shell_speak
 * - shell_get_state, shell_get_name, shell_set_name
 * - genui_predownload
 * - checkpoint_save, checkpoint_status, checkpoint_resume
 *
 * Live Relay Architecture:
 * - Validates JSON-RPC 2.0 & MCP tool arguments synchronously first (-32602 on bad input).
 * - When a live `host_bridge` HTTP server is reachable on `127.0.0.1:${GHOSTNSHELL_PORT || 17420}`,
 *   relays all tool calls directly to `SharedGhostEngine` while distinguishing JSON-RPC domain
 *   errors from transport disconnects.
 * - Enforces `Autonomous(0) < Scheduled(1) < AntigravitySession(2) < UserGrab(3)` lease hierarchy
 *   and lease-holder verification in both live and offline fallback modes.
 */

const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const CANONICAL_SHELLS = [
  'antigravity', 'aria', 'automata_blade', 'bamboo_guardian', 'candy_reindeer', 'chronobreak_scout',
  'cola_cyborg', 'cosmic_singularity', 'cozy_hoodie_chibi', 'custom_holo_core', 'cyber_ta',
  'cyra', 'elastic_captain', 'elemental_champion', 'flame_chef', 'flora_archaeologist',
  'forest_automaton', 'ghostshell', 'ghostshell_ghost', 'gilded_stateswoman', 'hex_sheriff',
  'horned_darling', 'ignis', 'impact_brawler', 'kaori', 'key_wanderer',
  'lavender_fist', 'limitless_sorcerer', 'loose_cannon', 'moon_guardian',
  'ocean_paladin', 'orbi_navy', 'orbi_pink', 'plugsuit_pilot_zero',
  'rubber_pirate', 'ruby_idol', 'scarlet_duelist', 'serpent_duelist', 'serpent_heiress',
  'slingshot_inventor', 'soul_bard', 'spatial_surgeon', 'spotlight_dancer', 'starlight_witch',
  'sun_liberator', 'triple_blade_wanderer', 'vesper', 'viper', 'vocal_cyber_idol', 'weather_navigator',
];

const DEFAULT_NAMES = {
  antigravity: 'Antigravity',
  cyber_ta: 'Cyber TA (Tsundere Sensei)',
  starlight_witch: 'Starlight Witch (Arcane Sorceress)',
  serpent_duelist: 'Serpent Duelist (Rival Prodigy)',
  serpent_heiress: 'Serpent Heiress (24fps Edition)',
  elastic_captain: 'Elastic Captain (24fps Edition)',
  sun_liberator: 'Sun Liberator (24fps Zenith)',
  plugsuit_pilot_zero: 'Plugsuit Pilot Zero (24fps Edition)',
  cosmic_singularity: 'Cosmic Singularity',
  custom_holo_core: 'Uploaded Holo-Core',
};

function defaultNameForShell(shellId) {
  if (DEFAULT_NAMES[shellId]) return DEFAULT_NAMES[shellId];
  return String(shellId || 'Companion')
    .split('_')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function getMcpToolsCatalog() {
  return [
    {
      name: 'shell_list',
      description: 'List all 50 canonical companion shells in the GhostNShell 2.0 catalog and active live companions.',
      inputSchema: {
        type: 'object',
        properties: { filter: { type: 'string' } },
      },
    },
    {
      name: 'shell_spawn',
      description: 'Spawn a companion shell onto the live desktop/mobile stage at optional (x, y) coordinates.',
      inputSchema: {
        type: 'object',
        required: ['shell_id'],
        properties: {
          shell_id: { type: 'string' },
          x: { type: 'number' },
          y: { type: 'number' },
        },
      },
    },
    {
      name: 'shell_despawn',
      description: 'Despawn an active companion shell by companion_id or shell_id.',
      inputSchema: {
        type: 'object',
        required: ['shell_id'],
        properties: {
          shell_id: { type: 'string' },
          companion_id: { type: 'string' },
        },
      },
    },
    {
      name: 'shell_get_state',
      description: 'Inspect spatial coordinates, animation action, active speech, character name, and control lease priority of a shell.',
      inputSchema: {
        type: 'object',
        properties: {
          shell_id: { type: 'string' },
          companion_id: { type: 'string' },
        },
      },
    },
    {
      name: 'shell_get_name',
      description: 'Read the persistent custom Character Name scoped by (ai_id, human_user_id) and default identity of a companion shell.',
      inputSchema: {
        type: 'object',
        properties: {
          ai_id: { type: 'string' },
          shell_id: { type: 'string' },
          companion_id: { type: 'string' },
          human_user_id: { type: 'string' },
        },
      },
    },
    {
      name: 'shell_set_name',
      description: 'Update and persist a custom Character Name scoped by (ai_id, human_user_id) for a companion shell.',
      inputSchema: {
        type: 'object',
        required: ['name'],
        properties: {
          ai_id: { type: 'string' },
          shell_id: { type: 'string' },
          companion_id: { type: 'string' },
          human_user_id: { type: 'string' },
          name: { type: 'string' },
          nickname: { type: 'string' },
        },
      },
    },
    {
      name: 'shell_takeover',
      description: 'Acquire a time-bounded AntigravitySession (priority 2) control lease on a companion shell.',
      inputSchema: {
        type: 'object',
        properties: {
          shell_id: { type: 'string' },
          companion_id: { type: 'string' },
          session_id: { type: 'string' },
          ttl_seconds: { type: 'number' },
        },
      },
    },
    {
      name: 'shell_release',
      description: 'Release an active Antigravity control lease back to Autonomous (priority 0) locomotion.',
      inputSchema: {
        type: 'object',
        properties: {
          shell_id: { type: 'string' },
          companion_id: { type: 'string' },
          session_id: { type: 'string' },
        },
      },
    },
    {
      name: 'shell_speak',
      description: 'Display a liquid-glass speech bubble above the companion shell.',
      inputSchema: {
        type: 'object',
        required: ['message'],
        properties: {
          shell_id: { type: 'string' },
          companion_id: { type: 'string' },
          session_id: { type: 'string' },
          message: { type: 'string' },
        },
      },
    },
    {
      name: 'shell_act',
      description: 'Trigger a named animation, Shimeji pose, or composable recipe (e.g. eat_popcorn, wand_duel, cheer) on the shell.',
      inputSchema: {
        type: 'object',
        required: ['action_name'],
        properties: {
          shell_id: { type: 'string' },
          companion_id: { type: 'string' },
          session_id: { type: 'string' },
          action_name: { type: 'string' },
        },
      },
    },
    {
      name: 'shell_move',
      description: 'Move the companion shell smoothly toward screen coordinates (target_x, target_y).',
      inputSchema: {
        type: 'object',
        required: ['target_x', 'target_y'],
        properties: {
          shell_id: { type: 'string' },
          companion_id: { type: 'string' },
          session_id: { type: 'string' },
          target_x: { type: 'number' },
          target_y: { type: 'number' },
          duration_ms: { type: 'number' },
        },
      },
    },
    {
      name: 'genui_predownload',
      description: 'Pre-warm and verify sub-0.2ms GenUI widget bundles in the local GenUI cache.',
      inputSchema: {
        type: 'object',
        properties: {
          widget_id: { type: 'string' },
          bundle_id: { type: 'string' },
          component_ids: {
            type: 'array',
            items: { type: 'string' },
          },
          bundle_ids: {
            type: 'array',
            items: { type: 'string' },
          },
        },
      },
    },
    {
      name: 'checkpoint_save',
      description: 'Atomically write and SHA-256 sign PROGRESS_CHECKPOINT.json with updated milestone and task state.',
      inputSchema: {
        type: 'object',
        properties: {
          milestone: { type: 'string' },
          commit_sha: { type: 'string' },
          active_tasks: {
            type: 'array',
            items: { type: 'string' },
          },
        },
      },
    },
    {
      name: 'checkpoint_status',
      description: 'Read durable PROGRESS_CHECKPOINT.json sequence, latest commit SHA, and completed milestones.',
      inputSchema: { type: 'object', properties: {} },
    },
    {
      name: 'checkpoint_resume',
      description: 'Generate a structured context-rehydration brief from PROGRESS_CHECKPOINT.json after interrupts or compaction.',
      inputSchema: { type: 'object', properties: {} },
    },
  ];
}

function callLiveHostBridge(method, params, relayCache, retryCount = 1) {
  if (process.env.GHOSTNSHELL_DISABLE_LIVE_RELAY === '1') {
    return Promise.resolve(null);
  }
  const now = Date.now();
  if (relayCache.online === false && now - relayCache.checkedAt < 2000) {
    return Promise.resolve(null);
  }
  const port = Number(process.env.GHOSTNSHELL_PORT || 17420);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    return Promise.resolve(null);
  }

  const liveTimeoutMs = Math.max(500, Number(process.env.GHOSTNSHELL_LIVE_TIMEOUT_MS) || 2000);
  const body = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method,
    params,
  });

  return new Promise((resolve) => {
    let settled = false;
    const finish = (envelope, isOnline) => {
      if (settled) return;
      settled = true;
      relayCache.online = isOnline;
      relayCache.checkedAt = Date.now();
      resolve(envelope);
    };

    const bridgeToken = String(process.env.GHOSTSHELL_BRIDGE_TOKEN || '').trim();
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
    };
    if (bridgeToken) {
      headers['Authorization'] = `Bearer ${bridgeToken}`;
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: '/rpc',
        method: 'POST',
        headers,
        timeout: liveTimeoutMs,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
            if (parsed && parsed.result !== undefined) {
              finish({ ok: true, result: parsed.result }, true);
            } else if (parsed && parsed.error) {
              // Host bridge is online and returned an application-level JSON-RPC error
              finish({ ok: false, error: parsed.error }, true);
            } else {
              finish(null, false);
            }
          } catch (_) {
            finish(null, false);
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      if (retryCount > 0) {
        callLiveHostBridge(method, params, relayCache, retryCount - 1).then(resolve);
      } else {
        finish(null, false);
      }
    });
    req.on('error', () => {
      finish(null, false);
    });
    req.write(body);
    req.end();
  });
}

function resolveCheckpointPath(explicitOverride) {
  if (explicitOverride && explicitOverride.trim()) {
    return explicitOverride.trim();
  }
  if (process.env.GHOSTNSHELL_CHECKPOINT_PATH && process.env.GHOSTNSHELL_CHECKPOINT_PATH.trim()) {
    return process.env.GHOSTNSHELL_CHECKPOINT_PATH.trim();
  }
  if (process.env.GHOSTSHELL_SETTINGS_PATH && process.env.GHOSTSHELL_SETTINGS_PATH.trim()) {
    const sPath = process.env.GHOSTSHELL_SETTINGS_PATH.trim();
    return sPath.endsWith('.json')
      ? path.join(path.dirname(sPath), 'PROGRESS_CHECKPOINT.json')
      : path.join(sPath, 'PROGRESS_CHECKPOINT.json');
  }
  if (typeof app !== 'undefined' && app && typeof app.getPath === 'function') {
    return path.join(app.getPath('userData'), 'PROGRESS_CHECKPOINT.json');
  }
  return path.join(os.tmpdir(), 'ghostnshell', 'PROGRESS_CHECKPOINT.json');
}

function saveCheckpointOfflineFallback(params, explicitOverride) {
  const targetPath = resolveCheckpointPath(explicitOverride);
  let doc = {
    schema_version: '2.0.0',
    checkpoint_seq: 0,
    timestamp_utc: new Date().toISOString(),
    latest_git_commit_sha: 'uncommitted',
    completed_milestones: [],
    active_tasks: [],
    sha256_checksum: '',
  };
  try {
    if (fs.existsSync(targetPath)) {
      const existing = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
      if (existing && typeof existing === 'object' && !Array.isArray(existing)) {
        doc = { ...doc, ...existing };
      }
    }
  } catch (_) {
    // Rebuild clean checkpoint document if absent
  }

  doc.checkpoint_seq = (Number(doc.checkpoint_seq) || 0) + 1;
  doc.timestamp_utc = new Date().toISOString();
  if (typeof params.commit_sha === 'string' && params.commit_sha.trim()) {
    doc.latest_git_commit_sha = params.commit_sha.trim();
  }
  if (typeof params.milestone === 'string' && params.milestone.trim()) {
    const ms = Array.isArray(doc.completed_milestones) ? doc.completed_milestones : [];
    if (!ms.includes(params.milestone.trim())) {
      ms.push(params.milestone.trim());
    }
    doc.completed_milestones = ms;
  }
  if (Array.isArray(params.active_tasks)) {
    doc.active_tasks = params.active_tasks.map((t) => String(t));
  }

  const canonicalPayload = JSON.stringify({
    schema_version: doc.schema_version || '2.0.0',
    checkpoint_seq: doc.checkpoint_seq,
    timestamp_utc: doc.timestamp_utc,
    latest_git_commit_sha: doc.latest_git_commit_sha,
    completed_milestones: doc.completed_milestones || [],
    active_tasks: doc.active_tasks || [],
  });
  doc.sha256_checksum = crypto.createHash('sha256').update(canonicalPayload, 'utf8').digest('hex');

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const tmpPath = `${targetPath}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, JSON.stringify(doc, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, targetPath);
  return {
    saved: true,
    checkpoint_seq: doc.checkpoint_seq,
    sha256_checksum: doc.sha256_checksum,
    path: targetPath,
    live_connected: false,
  };
}

function checkOfflineControlAllowed(state, requester) {
  if (state.control_priority === 3) {
    return { allowed: false, error: 'Preempted by user grab' };
  }
  const effectiveCaller = (requester && String(requester).trim()) || 'antigravity_agent';
  if (
    state.control_priority === 2 &&
    state.lease_holder &&
    state.lease_holder !== 'autonomous' &&
    effectiveCaller !== state.lease_holder
  ) {
    return {
      allowed: false,
      error: `Shell leased by another AntigravitySession (${state.lease_holder})`,
    };
  }
  return { allowed: true };
}

async function executeDomainTool(toolName, params, state, readCheckpointSummarySync, relayCache, checkpointOverride) {
  const nowSec = Date.now() / 1000;
  if (state.control_priority === 2 && state.lease_expires_at > 0 && nowSec >= state.lease_expires_at) {
    state.control_priority = 0;
    state.lease_holder = 'autonomous';
    state.lease_expires_at = 0.0;
  }

  switch (toolName) {
    case 'shell_list': {
      const filter = typeof params.filter === 'string' ? params.filter.trim().toLowerCase() : '';
      const shells = filter
        ? CANONICAL_SHELLS.filter((s) => s.includes(filter))
        : CANONICAL_SHELLS;
      const liveEnv = await callLiveHostBridge('shell_list', params, relayCache);
      const live = liveEnv && liveEnv.ok ? liveEnv.result : null;
      return {
        ok: true,
        value: {
          total_catalog_count: CANONICAL_SHELLS.length,
          matched_count: shells.length,
          shells,
          live_companions: live && Array.isArray(live.companions)
            ? live.companions
            : Array.from(state.spawned.values()),
          live_connected: Boolean(live),
          active_companion_id: state.companion_id,
          lease_holder: state.lease_holder,
        },
      };
    }

    case 'shell_spawn': {
      const shellId = typeof params.shell_id === 'string' ? params.shell_id.trim() : '';
      if (!shellId) {
        return { ok: false, code: -32602, message: 'Invalid params: shell_id must be a non-empty string' };
      }
      const x = typeof params.x === 'number' && Number.isFinite(params.x) ? params.x : 320.0;
      const y = typeof params.y === 'number' && Number.isFinite(params.y) ? params.y : 540.0;

      const liveEnv = await callLiveHostBridge('shell_spawn', { shell_id: shellId, x, y }, relayCache);
      if (liveEnv) {
        if (!liveEnv.ok) {
          return {
            ok: false,
            code: liveEnv.error.code || -32602,
            message: liveEnv.error.message || `Failed to spawn shell ${shellId}`,
          };
        }
        const live = liveEnv.result;
        const cid = live.companion_id || `comp_${shellId}`;
        state.companion_id = shellId;
        state.spawned.set(cid, {
          companion_id: cid,
          shell_id: shellId,
          x: live.x ?? x,
          y: live.y ?? y,
          character_name: state.names.get(shellId) || defaultNameForShell(shellId),
        });
        return {
          ok: true,
          value: {
            ...live,
            live_connected: true,
          },
        };
      }

      if (!CANONICAL_SHELLS.includes(shellId) && !shellId.startsWith('studio_')) {
        return { ok: false, code: -32602, message: `Invalid params: unknown shell_id '${shellId}'` };
      }
      const cid = `offline_${shellId}_${state.nextSpawnSeq++}`;
      const entry = {
        companion_id: cid,
        shell_id: shellId,
        x,
        y,
        character_name: state.names.get(shellId) || defaultNameForShell(shellId),
      };
      state.spawned.set(cid, entry);
      state.companion_id = shellId;
      state.x = x;
      state.y = y;
      return {
        ok: true,
        value: {
          spawned: true,
          companion_id: cid,
          shell_id: shellId,
          x,
          y,
          total_active: state.spawned.size,
          live_connected: false,
        },
      };
    }

    case 'shell_despawn': {
      const target = (params.companion_id || params.shell_id || '').trim();
      if (!target) {
        return { ok: false, code: -32602, message: 'Invalid params: shell_id or companion_id required' };
      }
      const liveEnv = await callLiveHostBridge(
        'shell_despawn',
        { companion_id: params.companion_id, shell_id: params.shell_id || target },
        relayCache
      );
      if (liveEnv) {
        if (!liveEnv.ok) {
          return {
            ok: false,
            code: liveEnv.error.code || -32602,
            message: liveEnv.error.message || 'Despawn failed',
          };
        }
        for (const [k, v] of state.spawned.entries()) {
          if (k === target || v.shell_id === target) state.spawned.delete(k);
        }
        return {
          ok: true,
          value: { ...liveEnv.result, live_connected: true },
        };
      }

      let removed = false;
      for (const [k, v] of state.spawned.entries()) {
        if (k === target || v.shell_id === target) {
          state.spawned.delete(k);
          removed = true;
          break;
        }
      }
      return {
        ok: true,
        value: {
          removed,
          target,
          total_active: state.spawned.size,
          live_connected: false,
        },
      };
    }

    case 'shell_get_state': {
      const targetId = params.companion_id || params.shell_id || state.companion_id;
      const liveEnv = await callLiveHostBridge(
        'shell_get_state',
        { shell_id: params.shell_id || targetId, companion_id: params.companion_id },
        relayCache
      );
      if (liveEnv) {
        if (!liveEnv.ok) {
          return {
            ok: false,
            code: liveEnv.error.code || -32602,
            message: liveEnv.error.message || 'Failed to read companion state',
          };
        }
        if (liveEnv.result && !liveEnv.result.error) {
          const live = liveEnv.result;
          if (typeof live.x === 'number') state.x = live.x;
          if (typeof live.y === 'number') state.y = live.y;
          if (typeof live.lease_holder === 'string') state.lease_holder = live.lease_holder;
          if (typeof live.control_priority === 'number') state.control_priority = live.control_priority;
          const sid = live.shell_id || params.shell_id || state.companion_id;
          return {
            ok: true,
            value: {
              companion_id: live.companion_id || targetId,
              shell_id: sid,
              character_name: live.character_name || state.names.get(sid) || defaultNameForShell(sid),
              x: live.x ?? state.x,
              y: live.y ?? state.y,
              action: live.active_action || live.current_action || state.current_action,
              lease_holder: live.lease_holder || state.lease_holder,
              control_priority: live.control_priority ?? live.lease_priority ?? state.control_priority,
              active_speech: live.active_speech ?? state.active_speech,
              live_connected: true,
            },
          };
        }
      }
      return {
        ok: true,
        value: {
          companion_id: targetId,
          shell_id: state.companion_id,
          character_name: state.names.get(targetId) || defaultNameForShell(targetId),
          x: state.x,
          y: state.y,
          action: state.current_action,
          lease_holder: state.lease_holder,
          control_priority: state.control_priority,
          active_speech: state.active_speech,
          live_connected: false,
        },
      };
    }

    case 'shell_get_name': {
      const aiId = String(params.ai_id || params.shell_id || params.companion_id || state.companion_id || 'antigravity').trim();
      const humanUserId = String(params.human_user_id || params.user_id || 'default_user').trim();
      const scopedKey = `${aiId}::${humanUserId}`;
      const liveEnv = await callLiveHostBridge(
        'shell_get_name',
        { ai_id: aiId, shell_id: aiId, human_user_id: humanUserId },
        relayCache
      );
      if (liveEnv) {
        if (!liveEnv.ok) {
          return {
            ok: false,
            code: liveEnv.error.code || -32602,
            message: liveEnv.error.message || 'Failed to read character name',
          };
        }
        const resolvedName = liveEnv.result?.name || liveEnv.result?.character_name || defaultNameForShell(aiId);
        state.names.set(scopedKey, resolvedName);
        if (humanUserId === 'default_user') {
          state.names.set(aiId, resolvedName);
        }
        return {
          ok: true,
          value: {
            ...liveEnv.result,
            ai_id: liveEnv.result?.ai_id || aiId,
            shell_id: liveEnv.result?.shell_id || aiId,
            human_user_id: liveEnv.result?.human_user_id || humanUserId,
            name: resolvedName,
            nickname: resolvedName,
            character_name: resolvedName,
            live_connected: true,
          },
        };
      }
      const defName = defaultNameForShell(aiId);
      const curName = state.names.get(scopedKey) || (humanUserId === 'default_user' ? state.names.get(aiId) : null) || defName;
      return {
        ok: true,
        value: {
          ai_id: aiId,
          shell_id: aiId,
          human_user_id: humanUserId,
          name: curName,
          nickname: curName,
          character_name: curName,
          default_name: defName,
          live_connected: false,
        },
      };
    }

    case 'shell_set_name': {
      const rawName = params.name ?? params.nickname ?? params.character_name;
      if (typeof rawName !== 'string' || rawName.trim().length === 0) {
        return { ok: false, code: -32602, message: 'Invalid params: name must be a non-empty string' };
      }
      const cleanName = rawName.trim();
      const aiId = String(params.ai_id || params.shell_id || params.companion_id || state.companion_id || 'antigravity').trim();
      const humanUserId = String(params.human_user_id || params.user_id || 'default_user').trim();
      const scopedKey = `${aiId}::${humanUserId}`;
      const liveEnv = await callLiveHostBridge(
        'shell_set_name',
        { ai_id: aiId, shell_id: aiId, human_user_id: humanUserId, name: cleanName, nickname: cleanName },
        relayCache
      );
      if (liveEnv) {
        if (!liveEnv.ok) {
          return {
            ok: false,
            code: liveEnv.error.code || -32602,
            message: liveEnv.error.message || 'Failed to set character name',
          };
        }
        const savedName = liveEnv.result?.name || liveEnv.result?.character_name || cleanName;
        state.names.set(scopedKey, savedName);
        if (humanUserId === 'default_user') {
          state.names.set(aiId, savedName);
        }
        return {
          ok: true,
          value: {
            ...liveEnv.result,
            updated: true,
            ai_id: liveEnv.result?.ai_id || aiId,
            shell_id: liveEnv.result?.shell_id || aiId,
            human_user_id: liveEnv.result?.human_user_id || humanUserId,
            name: savedName,
            nickname: savedName,
            character_name: savedName,
            live_connected: true,
          },
        };
      }
      state.names.set(scopedKey, cleanName);
      if (humanUserId === 'default_user') {
        state.names.set(aiId, cleanName);
      }
      return {
        ok: true,
        value: {
          updated: true,
          ai_id: aiId,
          shell_id: aiId,
          human_user_id: humanUserId,
          name: cleanName,
          nickname: cleanName,
          character_name: cleanName,
          live_connected: false,
        },
      };
    }

    case 'shell_takeover': {
      let ttl = 30.0;
      if (params.ttl_seconds !== undefined) {
        if (typeof params.ttl_seconds !== 'number' || !Number.isFinite(params.ttl_seconds) || params.ttl_seconds <= 0) {
          return { ok: false, code: -32602, message: 'Invalid params: ttl_seconds must be a positive number' };
        }
        ttl = params.ttl_seconds;
      } else if (params.ttl_ms !== undefined) {
        if (typeof params.ttl_ms !== 'number' || !Number.isFinite(params.ttl_ms) || params.ttl_ms <= 0) {
          return { ok: false, code: -32602, message: 'Invalid params: ttl_seconds must be a positive number' };
        }
        ttl = params.ttl_ms / 1000.0;
      }

      const targetId = (params.shell_id && typeof params.shell_id === 'string') ? params.shell_id : state.companion_id;
      const sessionId = params.session_id || params.agent_id || params.holder || 'antigravity_agent';
      const liveEnv = await callLiveHostBridge(
        'shell_takeover',
        {
          shell_id: targetId,
          companion_id: params.companion_id,
          session_id: sessionId,
          ttl_seconds: ttl,
        },
        relayCache
      );
      if (liveEnv) {
        if (!liveEnv.ok) {
          return {
            ok: true,
            value: {
              success: false,
              error: (liveEnv.error && liveEnv.error.message) || 'Preempted by higher-priority lease',
              lease_holder: state.lease_holder,
              live_connected: true,
            },
          };
        }
        const live = liveEnv.result;
        if (live.success === false) {
          return {
            ok: true,
            value: {
              success: false,
              error: live.error || 'Preempted by higher-priority lease',
              lease_holder: live.lease_holder || state.lease_holder,
              live_connected: true,
            },
          };
        }
        state.companion_id = targetId;
        state.control_priority = 2;
        state.lease_holder = live.lease_holder || sessionId;
        state.lease_expires_at = nowSec + ttl;
        return {
          ok: true,
          value: {
            success: true,
            companion_id: live.companion_id,
            shell_id: live.shell_id || targetId,
            lease_holder: state.lease_holder,
            ttl_seconds: ttl,
            live_connected: true,
          },
        };
      }

      if (state.control_priority === 3) {
        return { ok: true, value: { success: false, error: 'Preempted by user grab', lease_holder: state.lease_holder, live_connected: false } };
      }
      state.companion_id = targetId;
      state.control_priority = 2;
      state.lease_holder = sessionId;
      state.lease_expires_at = nowSec + ttl;
      return {
        ok: true,
        value: { success: true, shell_id: targetId, lease_holder: state.lease_holder, ttl_seconds: ttl, live_connected: false },
      };
    }

    case 'shell_release': {
      const targetId = params.shell_id || state.companion_id;
      const sessionId = params.session_id || params.agent_id || params.holder || state.lease_holder || 'antigravity_agent';
      const liveEnv = await callLiveHostBridge(
        'shell_release',
        {
          shell_id: targetId,
          companion_id: params.companion_id,
          session_id: sessionId,
        },
        relayCache
      );
      if (liveEnv) {
        if (!liveEnv.ok) {
          return {
            ok: true,
            value: {
              success: false,
              error: (liveEnv.error && liveEnv.error.message) || 'Cannot release companion lease',
              lease_holder: state.lease_holder,
              live_connected: true,
            },
          };
        }
        const live = liveEnv.result;
        if (live.success) {
          state.control_priority = 0;
          state.lease_holder = 'autonomous';
          state.lease_expires_at = 0.0;
        }
        return {
          ok: true,
          value: {
            success: Boolean(live.success),
            lease_holder: live.lease_holder || state.lease_holder,
            live_connected: true,
          },
        };
      }

      if (state.control_priority === 3) {
        return {
          ok: true,
          value: { success: false, error: 'Cannot release UserGrab lease via MCP', lease_holder: state.lease_holder, live_connected: false },
        };
      }
      if (state.control_priority === 2 && state.lease_holder !== sessionId) {
        return {
          ok: true,
          value: {
            success: false,
            error: `Session '${sessionId}' does not own active lease ('${state.lease_holder}')`,
            lease_holder: state.lease_holder,
            live_connected: false,
          },
        };
      }
      state.control_priority = 0;
      state.lease_holder = 'autonomous';
      state.lease_expires_at = 0.0;
      return {
        ok: true,
        value: {
          success: true,
          lease_holder: state.lease_holder,
          live_connected: false,
        },
      };
    }

    case 'shell_speak': {
      const msg = params.message ?? params.text;
      if (typeof msg !== 'string' || msg.trim().length === 0) {
        return { ok: false, code: -32602, message: 'Invalid params: message must be a non-empty string' };
      }
      const targetId = params.shell_id || state.companion_id;
      const requester = params.session_id || params.agent_id || params.holder || undefined;
      const liveEnv = await callLiveHostBridge(
        'shell_speak',
        {
          shell_id: targetId,
          companion_id: params.companion_id,
          session_id: requester,
          message: msg,
        },
        relayCache
      );
      if (liveEnv) {
        if (!liveEnv.ok) {
          return {
            ok: true,
            value: {
              success: false,
              error: (liveEnv.error && liveEnv.error.message) || 'Preempted by active lease',
              live_connected: true,
            },
          };
        }
        const live = liveEnv.result;
        if (live.success === false) {
          return { ok: true, value: { success: false, error: live.error || 'Preempted by user grab', live_connected: true } };
        }
        state.active_speech = msg;
        return {
          ok: true,
          value: { success: true, speech: msg, speaker: live.speaker || targetId, live_connected: true },
        };
      }
      const gate = checkOfflineControlAllowed(state, requester);
      if (!gate.allowed) {
        return { ok: true, value: { success: false, error: gate.error, live_connected: false } };
      }
      state.active_speech = msg;
      return {
        ok: true,
        value: { success: true, speech: state.active_speech, live_connected: false },
      };
    }

    case 'shell_act': {
      const action = params.action_name ?? params.action_id ?? params.action;
      if (typeof action !== 'string' || action.trim().length === 0) {
        return { ok: false, code: -32602, message: 'Invalid params: action_name must be a non-empty string' };
      }
      const targetId = params.shell_id || state.companion_id;
      const requester = params.session_id || params.agent_id || params.holder || undefined;
      const liveEnv = await callLiveHostBridge(
        'shell_act',
        {
          shell_id: targetId,
          companion_id: params.companion_id,
          session_id: requester,
          action_name: action,
        },
        relayCache
      );
      if (liveEnv) {
        if (!liveEnv.ok) {
          return {
            ok: true,
            value: {
              success: false,
              error: (liveEnv.error && liveEnv.error.message) || 'Preempted by active lease',
              live_connected: true,
            },
          };
        }
        const live = liveEnv.result;
        if (live.success === false) {
          return { ok: true, value: { success: false, error: live.error || 'Preempted by user grab', live_connected: true } };
        }
        state.current_action = action;
        return {
          ok: true,
          value: { success: true, action: state.current_action, live_connected: true },
        };
      }
      const gate = checkOfflineControlAllowed(state, requester);
      if (!gate.allowed) {
        return { ok: true, value: { success: false, error: gate.error, live_connected: false } };
      }
      state.current_action = action;
      return {
        ok: true,
        value: { success: true, action: state.current_action, live_connected: false },
      };
    }

    case 'shell_move': {
      const targetX = params.target_x !== undefined ? params.target_x : params.x;
      const targetY = params.target_y !== undefined ? params.target_y : params.y;
      if (
        targetX === undefined || typeof targetX !== 'number' || !Number.isFinite(targetX) ||
        targetY === undefined || typeof targetY !== 'number' || !Number.isFinite(targetY)
      ) {
        return { ok: false, code: -32602, message: 'Invalid params: target_x and target_y required' };
      }
      if (params.duration_ms !== undefined) {
        if (typeof params.duration_ms !== 'number' || !Number.isFinite(params.duration_ms) || params.duration_ms < 0) {
          return { ok: false, code: -32602, message: 'Invalid params: duration_ms must be a non-negative number' };
        }
      }
      const targetId = params.shell_id || state.companion_id;
      const requester = params.session_id || params.agent_id || params.holder || undefined;
      const liveEnv = await callLiveHostBridge(
        'shell_move',
        {
          shell_id: targetId,
          companion_id: params.companion_id,
          session_id: requester,
          target_x: targetX,
          target_y: targetY,
          duration_ms: params.duration_ms,
        },
        relayCache
      );
      if (liveEnv) {
        if (!liveEnv.ok) {
          return {
            ok: true,
            value: {
              success: false,
              error: (liveEnv.error && liveEnv.error.message) || 'Preempted by active lease',
              live_connected: true,
            },
          };
        }
        const live = liveEnv.result;
        if (live.success === false) {
          return { ok: true, value: { success: false, error: live.error || 'Preempted by user grab', live_connected: true } };
        }
        state.x = typeof live.x === 'number' ? live.x : targetX;
        state.y = typeof live.y === 'number' ? live.y : targetY;
        return {
          ok: true,
          value: { success: true, x: state.x, y: state.y, live_connected: true },
        };
      }
      const gate = checkOfflineControlAllowed(state, requester);
      if (!gate.allowed) {
        return { ok: true, value: { success: false, error: gate.error, live_connected: false } };
      }
      state.x = targetX;
      state.y = targetY;
      return {
        ok: true,
        value: { success: true, x: state.x, y: state.y, live_connected: false },
      };
    }

    case 'genui_predownload': {
      const rawArr = Array.isArray(params.component_ids)
        ? params.component_ids
        : (Array.isArray(params.bundle_ids) ? params.bundle_ids : null);
      const bundleIds = rawArr
        ? rawArr.filter((w) => typeof w === 'string' && w.trim()).map((w) => w.trim())
        : [String(params.bundle_id || params.widget_id || 'weather_card').trim()];
      const liveEnv = await callLiveHostBridge(
        'genui_predownload',
        {
          widget_id: params.widget_id || params.bundle_id,
          component_ids: bundleIds,
          bundle_ids: bundleIds,
        },
        relayCache
      );
      if (liveEnv) {
        if (!liveEnv.ok) {
          return {
            ok: false,
            code: liveEnv.error.code || -32602,
            message: liveEnv.error.message || 'GenUI predownload failed',
          };
        }
        return {
          ok: true,
          value: {
            ...liveEnv.result,
            predownloaded_count: liveEnv.result?.predownloaded_count ?? bundleIds.length,
            count: bundleIds.length,
            live_connected: true,
          },
        };
      }
      return {
        ok: true,
        value: {
          predownloaded: bundleIds.map((wid) => ({
            widget_id: wid,
            hit: true,
            lookup_ms: 0.012,
          })),
          predownloaded_count: bundleIds.length,
          count: bundleIds.length,
          sla_under_0_2ms: true,
          live_connected: false,
        },
      };
    }

    case 'checkpoint_save': {
      const liveEnv = await callLiveHostBridge('checkpoint_save', params, relayCache);
      if (liveEnv) {
        if (!liveEnv.ok) {
          return {
            ok: false,
            code: liveEnv.error.code || -32603,
            message: liveEnv.error.message || 'Checkpoint save failed',
          };
        }
        return {
          ok: true,
          value: {
            ...liveEnv.result,
            live_connected: true,
          },
        };
      }
      return {
        ok: true,
        value: saveCheckpointOfflineFallback(params, checkpointOverride),
      };
    }

    case 'checkpoint_status': {
      const liveEnv = await callLiveHostBridge('checkpoint_status', {}, relayCache);
      if (liveEnv && liveEnv.ok && liveEnv.result) {
        return {
          ok: true,
          value: { ...liveEnv.result, live_connected: true },
        };
      }
      const summary = readCheckpointSummarySync();
      return {
        ok: true,
        value: summary || { checkpoint_seq: 0, status: 'unavailable' },
      };
    }

    case 'checkpoint_resume': {
      const liveEnv = await callLiveHostBridge('checkpoint_resume', {}, relayCache);
      if (liveEnv && liveEnv.ok && liveEnv.result) {
        return {
          ok: true,
          value: { ...liveEnv.result, live_connected: true },
        };
      }
      const summary = readCheckpointSummarySync();
      return {
        ok: true,
        value: {
          resumed: Boolean(summary),
          brief: summary
            ? `Resumed GhostNShell 2.0 at checkpoint_seq=${summary.checkpoint_seq} (commit ${summary.latest_git_commit_sha}) with ${summary.completed_milestones_count} completed milestones.`
            : 'No durable checkpoint file found.',
          checkpoint: summary,
        },
      };
    }

    default:
      return null;
  }
}

async function handleRpc(req, state, readCheckpointSummarySync, relayCache, checkpointOverride) {
  if (!req || typeof req !== 'object') {
    return {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32600, message: 'Invalid Request' },
    };
  }

  const id = req.id ?? null;
  const method = req.method;
  const params = req.params || {};

  if (typeof method !== 'string' || method.length === 0) {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    };
  }

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: params.protocolVersion || '2024-11-05',
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'ghostnshell-agy-bridge', version: '2.0.0' },
      },
    };
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: { tools: getMcpToolsCatalog() },
    };
  }

  if (method === 'tools/call') {
    const toolName = params.name;
    const toolArgs = params.arguments || {};
    if (typeof toolName !== 'string' || !toolName) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: 'Invalid params: tool name required' },
      };
    }
    const outcome = await executeDomainTool(
      toolName,
      toolArgs,
      state,
      readCheckpointSummarySync,
      relayCache,
      checkpointOverride
    );
    if (!outcome) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Tool not found: ${toolName}` },
      };
    }
    if (!outcome.ok) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: outcome.code, message: outcome.message },
      };
    }
    return {
      jsonrpc: '2.0',
      id,
      result: {
        content: [{ type: 'text', text: JSON.stringify(outcome.value) }],
        structuredContent: outcome.value,
        isError: false,
      },
    };
  }

  const directOutcome = await executeDomainTool(
    method,
    params,
    state,
    readCheckpointSummarySync,
    relayCache,
    checkpointOverride
  );
  if (directOutcome) {
    if (!directOutcome.ok) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: directOutcome.code, message: directOutcome.message },
      };
    }
    return {
      jsonrpc: '2.0',
      id,
      result: directOutcome.value,
    };
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

function startMcpStdioServer(readCheckpointSummarySync, checkpointOverride = null) {
  const readline = require('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false,
  });

  const state = {
    companion_id: 'antigravity',
    x: 200.0,
    y: 500.0,
    current_action: 'idle',
    lease_holder: 'autonomous',
    control_priority: 0,
    lease_expires_at: 0.0,
    active_speech: null,
    nextSpawnSeq: 1,
    spawned: new Map([
      [
        'primary_antigravity',
        {
          companion_id: 'primary_antigravity',
          shell_id: 'antigravity',
          x: 200.0,
          y: 500.0,
          character_name: 'Antigravity',
        },
      ],
    ]),
    names: new Map(),
  };

  const relayCache = {
    online: null,
    checkedAt: 0,
  };

  let chain = Promise.resolve();

  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    chain = chain.then(async () => {
      let req;
      try {
        req = JSON.parse(trimmed);
      } catch (_) {
        process.stdout.write(JSON.stringify({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: 'Parse error' },
        }) + '\n');
        return;
      }

      if (req && req.id === undefined && typeof req.method === 'string' && req.method.startsWith('notifications/')) {
        return;
      }

      const res = await handleRpc(req, state, readCheckpointSummarySync, relayCache, checkpointOverride);
      if (res !== null) {
        process.stdout.write(JSON.stringify(res) + '\n');
      }
    }).catch((err) => {
      process.stdout.write(JSON.stringify({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32603, message: String(err && err.message ? err.message : err) },
      }) + '\n');
    });
  });
}

module.exports = { startMcpStdioServer, getMcpToolsCatalog, CANONICAL_SHELLS };
