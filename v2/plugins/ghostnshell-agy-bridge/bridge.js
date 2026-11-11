#!/usr/bin/env node
'use strict';

let hookArgPresent = false;
let hookName = null;
let checkpointOverride = null;

for (let i = 2; i < process.argv.length; i++) {
  const arg = process.argv[i];
  if (arg === '--hook') {
    hookArgPresent = true;
    const next = process.argv[i + 1];
    if (next !== undefined && !next.startsWith('-')) {
      hookName = next;
      i++;
    }
  } else if (arg.startsWith('--hook=')) {
    hookArgPresent = true;
    hookName = arg.slice(7);
  } else if (arg === '--checkpoint-path') {
    const next = process.argv[i + 1];
    if (next !== undefined && !next.startsWith('-')) {
      checkpointOverride = next;
      i++;
    } else {
      checkpointOverride = '';
    }
  } else if (arg.startsWith('--checkpoint-path=')) {
    checkpointOverride = arg.slice(18);
  }
}

const HOOK_REACTIONS = {
  sessionstart: { phase: 'session_init', companionReaction: 'greet_rehydrate' },
  'session-start': { phase: 'session_init', companionReaction: 'greet_rehydrate' },
  pretooluse: { phase: 'tool_prepare', companionReaction: 'attentive_cast', decision: 'allow' },
  'pre-tool-use': { phase: 'tool_prepare', companionReaction: 'attentive_cast', decision: 'allow' },
  posttooluse: { phase: 'tool_complete', companionReaction: 'nod_acknowledge' },
  'post-tool-use': { phase: 'tool_complete', companionReaction: 'nod_acknowledge' },
  preinvocation: { phase: 'turn_prepare', companionReaction: 'focus_listen' },
  'pre-invocation': { phase: 'turn_prepare', companionReaction: 'focus_listen' },
  stop: { phase: 'session_stop', companionReaction: 'rest_settle', decision: 'allow' },
};

if (hookArgPresent) {
  if (!hookName || !hookName.trim()) {
    process.stderr.write('Error: --hook requires a non-empty hook name\n');
    process.exit(2);
  }
  const fs = require('node:fs');
  const now = Date.now();
  const lower = hookName.toLowerCase();
  const meta = HOOK_REACTIONS[lower] || { phase: 'custom_hook', companionReaction: 'idle_pulse' };

  const out = {
    hook: hookName,
    timestamp: now,
    offlineSafe: true,
    result: 'continue',
    status: 'ok',
    telemetry: {
      phase: meta.phase,
      companionReaction: meta.companionReaction,
      slaBudgetMs: 150,
    },
  };

  if (meta.decision) {
    out.decision = meta.decision;
  }

  if (lower === 'sessionstart' || lower === 'session-start') {
    const s = readCheckpointSummarySync(fs, checkpointOverride);
    if (s) {
      out.checkpointSummary = s;
      out.injectSteps = [{
        systemMessage: {
          systemMessage: `[GhostNShell 2.0 Checkpoint Rehydration] seq=${s.checkpoint_seq}, commit=${s.latest_git_commit_sha}, milestones=${s.completed_milestones_count}, active_tasks=${s.active_tasks.length}`,
        },
      }];
    }
  }

  const line = JSON.stringify(out) + '\n';
  const telemetryPath = process.env.GHOSTNSHELL_HOOK_TELEMETRY_PATH
    ? process.env.GHOSTNSHELL_HOOK_TELEMETRY_PATH.trim()
    : '';
  if (telemetryPath) {
    try {
      fs.appendFileSync(telemetryPath, line, 'utf8');
    } catch (err) {
      if (err && err.code === 'ENOENT') {
        try {
          fs.mkdirSync(require('node:path').dirname(telemetryPath), { recursive: true });
          fs.appendFileSync(telemetryPath, line, 'utf8');
        } catch (_) {
          // Never block hook execution if telemetry sink cannot be created
        }
      }
    }
  }

  fs.writeSync(1, line);
  if (typeof process.reallyExit === 'function') {
    process.reallyExit(0);
  }
  process.exit(0);
}

require('./mcp_server').startMcpStdioServer(
  () => readCheckpointSummarySync(require('node:fs'), checkpointOverride),
  checkpointOverride
);

function readCheckpointSummarySync(fs, explicitPath) {
  try {
    let targetPath;
    if (explicitPath !== null && explicitPath !== undefined) {
      const trimmedExplicit = explicitPath.trim();
      if (!trimmedExplicit) return null;
      targetPath = trimmedExplicit;
    } else if (process.env.GHOSTNSHELL_CHECKPOINT_PATH && process.env.GHOSTNSHELL_CHECKPOINT_PATH.trim()) {
      targetPath = process.env.GHOSTNSHELL_CHECKPOINT_PATH.trim();
    } else if (process.env.GHOSTSHELL_SETTINGS_PATH && process.env.GHOSTSHELL_SETTINGS_PATH.trim()) {
      const sPath = process.env.GHOSTSHELL_SETTINGS_PATH.trim();
      targetPath = sPath.endsWith('.json')
        ? require('node:path').join(require('node:path').dirname(sPath), 'PROGRESS_CHECKPOINT.json')
        : require('node:path').join(sPath, 'PROGRESS_CHECKPOINT.json');
    } else if (typeof app !== 'undefined' && app && typeof app.getPath === 'function') {
      targetPath = require('node:path').join(app.getPath('userData'), 'PROGRESS_CHECKPOINT.json');
    } else {
      targetPath = require('node:path').join(require('node:os').tmpdir(), 'ghostnshell', 'PROGRESS_CHECKPOINT.json');
    }
    const cp = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
    if (!cp || typeof cp !== 'object' || Array.isArray(cp)) {
      return null;
    }
    const m = Array.isArray(cp.completed_milestones) ? cp.completed_milestones : [];
    const a = Array.isArray(cp.active_tasks) ? cp.active_tasks : [];
    return {
      checkpoint_seq: typeof cp.checkpoint_seq === 'number' && Number.isFinite(cp.checkpoint_seq) ? (Math.trunc(cp.checkpoint_seq) || 0) : 0,
      timestamp_utc: typeof cp.timestamp_utc === 'string' ? cp.timestamp_utc : '',
      latest_git_commit_sha: typeof cp.latest_git_commit_sha === 'string' ? cp.latest_git_commit_sha : 'uncommitted',
      completed_milestones_count: m.length,
      last_milestone: m.length > 0 ? m[m.length - 1] : null,
      active_tasks: a,
      sha256_checksum: cp.sha256_checksum ?? null,
    };
  } catch (_) {
    return null;
  }
}
