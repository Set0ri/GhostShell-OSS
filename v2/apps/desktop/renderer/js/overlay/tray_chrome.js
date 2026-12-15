// @ts-check
/**
 * L4/L6 Two-Tone 3-Button Spine & Outward-Expanding Satellite Wing (`tray_chrome.js`)
 *
 * Modular builder and frame synchronizer for the constant-height (`126px`) companion tray:
 * - Collapsed (`46 x 126px`): darker 3-button spine (`Talk`, `Vision`, 8-tooth Gear `Settings`)
 * - Expanded `Vision` (`132 x 126px`): `2x3` sensory matrix (`Voice`, `Snap`, `Attach`, `Live Share`, `Clip`, `Scan`)
 * - Expanded `Settings` (`172 x 126px`): `3x3` controls matrix (`Signature`, `Pin`, `Snooze`, `Size`, `Living Light`, `Theme`, `Drop Treat`, `Center`, `Dismiss`)
 */

import { filledIcon } from '../icons.js';
import {
  callRpc,
  escapeHtml,
  showToast,
} from '../rpc_client.js';
import {
  cycleLiquidTheme,
  getCharacterSignatureAction,
  getStoredLiquidTheme,
} from '../shimeji_catalog.js';
import {
  formatCompactBadgeCount,
  formatSizePresetLabel,
} from '../shell_ui_wings.js';

export const TREAT_CYCLE = Object.freeze([
  Object.freeze({ itemType: 'meat', trayIcon: 'trayMeat', tipLabel: 'Drop Meat' }),
  Object.freeze({ itemType: 'coin', trayIcon: 'trayCoin', tipLabel: 'Drop Gold Coin' }),
  Object.freeze({ itemType: 'treat', trayIcon: 'trayCake', tipLabel: 'Drop Cake' }),
]);

/**
 * Builds the L4/L6 Two-Tone Outward-Expanding 3-Button-High Tray DOM and wires all interactive controls.
 *
 * @param {import('../types/rpc_contracts.js').CompanionSnapshot} comp
 * @param {string} displayName
 * @param {{
 *   getEffectiveScale: () => number,
 *   getTreatCycleIndex: () => number,
 *   setTreatCycleIndex: (idx: number) => void,
 *   isPinned: () => boolean,
 *   setPinned: (pinned: boolean) => void,
 *   isSnoozed: () => boolean,
 *   onSnoozeToggle: (sleeping: boolean, ev: any) => Promise<void>,
 *   onCycleScale: () => Promise<any>,
 *   onThemeSynced: (themeId: string) => void,
 *   onToggleLighting: () => Promise<boolean>,
 *   onDropForageItem: (itemType: string) => Promise<void>,
 *   onOpenTalkFromRail: () => Promise<void>,
 *   onDismiss: () => Promise<void>,
 *   onContextAction: (cmd: string) => Promise<void>,
 *   sensory: any,
 *   onSyncSensoryButtons: () => void,
 * }} callbacks
 * @returns {any}
 */
export function buildFloatingTrayDom(comp, displayName, callbacks) {
  const tray = /** @type {any} */ (document.createElement('div'));
  tray.className = 'shell-floating-tray action-dock-wing shell-wing-surface right-wing collapsed is-collapsed';
  tray.dataset.mode = 'rail';
  tray.style.display = 'none';
  tray.addEventListener('pointerdown', (/** @type {any} */ e) => e.stopPropagation());

  const sig = getCharacterSignatureAction(comp.shell_id);

  tray.innerHTML = `
    <div class="wing-floating-tip" aria-hidden="true"></div>

    <div class="wing-capsule-clip">
      <div class="wing-icon-rail wing-rail-spine" role="toolbar" aria-label="Companion 3-button tray">
        <button type="button" class="wing-rail-btn rail-icon-btn" data-dock="open-chat" data-rail="talk" data-tip="Talk" title="Talk (T)" aria-label="Talk (T)" style="--stagger-idx:0">
          <span class="rail-btn-icon-wrap">
            ${filledIcon('trayTalk', 17)}
            <span class="rail-notif-green-dot" aria-hidden="true">
              <span class="rail-notif-count"></span>
            </span>
          </span>
        </button>
        <button type="button" class="wing-rail-btn rail-icon-btn" data-wing-rail="vision" data-rail="vision" data-tip="Vision" title="Vision (V)" aria-label="Vision (V)" style="--stagger-idx:1">
          ${filledIcon('trayVision', 17)}
        </button>
        <button type="button" class="wing-rail-btn rail-icon-btn" data-wing-rail="settings" data-rail="controls" data-tip="Settings" title="Settings (S)" aria-label="Settings (S)" style="--stagger-idx:2">
          ${filledIcon('trayControls', 17)}
        </button>
      </div>

      <div class="dock-main-area wing-outward-drawer" style="display:none;" aria-hidden="true">
        <div class="wing-header-title sr-only">
          <span class="wing-title-name">${escapeHtml(displayName)}</span>
          <span class="wing-title-id">#${comp.id} ${escapeHtml(comp.shell_id)}</span>
          <span class="snooze-pill-label"></span>
        </div>

        <div class="wing-outward-grid is-controls-grid dock-quick-actions" data-tab-body="settings">
          <button type="button" class="tray-mini-btn" data-act="signature" data-cmd="signature" data-tip="${escapeHtml(sig.label || 'Signature')}" aria-label="Signature move" style="--col-idx:0">
            ${filledIcon('traySparkles', 15)}
          </button>
          <button type="button" class="tray-mini-btn" data-dock="pin" data-cmd="pin" data-tip="Pin Spot" aria-label="Pin spot" style="--col-idx:0">
            ${filledIcon('trayPin', 15)}
          </button>
          <button type="button" class="tray-mini-btn" data-dock="snooze" data-cmd="snooze" data-tip="Snooze" aria-label="Snooze" style="--col-idx:0">
            ${filledIcon('trayMoon', 15)}
          </button>

          <button type="button" class="tray-mini-btn" data-dock="size" data-cmd="cycle_scale" data-tip-kind="scale" data-tip="Size" aria-label="Cycle 3 companion size presets" style="--col-idx:1">
            ${filledIcon('trayScale', 15)}
          </button>
          <button type="button" class="tray-mini-btn active is-active" data-dock="lighting" data-cmd="lighting" data-tip="Living Light" aria-label="Toggle living light" style="--col-idx:1">
            ${filledIcon('traySun', 15)}
          </button>
          <button type="button" class="tray-mini-btn" data-dock="theme" data-cmd="cycle_theme" data-tip-kind="theme" data-tip="Theme" aria-label="Cycle liquid-glass theme" style="--col-idx:1">
            ${filledIcon('trayTheme', 15)}
          </button>

          <button type="button" class="tray-mini-btn" data-dock="drop-treat" data-cmd="drop_treat" data-tip-kind="treat" data-tip="Drop Meat" aria-label="Drop treat" style="--col-idx:2">
            ${filledIcon('trayMeat', 15)}
          </button>
          <button type="button" class="tray-mini-btn" data-dock="center" data-cmd="center" data-tip="Center" aria-label="Center stage" style="--col-idx:2">
            ${filledIcon('trayCenter', 15)}
          </button>
          <button type="button" class="tray-mini-btn danger is-danger" data-dock="dismiss" data-cmd="dismiss" data-tip="Dismiss" aria-label="Dismiss companion" style="--col-idx:2">
            ${filledIcon('trayDismiss', 15)}
          </button>
        </div>

        <div class="wing-outward-grid is-vision-grid wing-vision-panel" data-tab-body="vision" style="display:none;">
          <button type="button" class="tray-mini-btn" data-act="mic" data-cmd="toggle_mic" data-tip="Voice Command" aria-label="Voice Command" style="--col-idx:0">
            ${filledIcon('trayMic', 15)}
          </button>
          <button type="button" class="tray-mini-btn" data-act="screenshot" data-cmd="snap_screen" data-tip="Screen Snap" aria-label="Screen Snap" style="--col-idx:0">
            ${filledIcon('trayCamera', 15)}
          </button>
          <button type="button" class="tray-mini-btn" data-act="attach" data-cmd="attach_photo" data-tip="Attach File" aria-label="Attach File" style="--col-idx:0">
            ${filledIcon('trayAttach', 15)}
          </button>

          <button type="button" class="tray-mini-btn" data-act="screenshare" data-cmd="toggle_share" data-tip="Live Share" aria-label="Live Screen Share" style="--col-idx:1">
            ${filledIcon('trayScreen', 15)}
          </button>
          <button type="button" class="tray-mini-btn" data-act="record" data-cmd="record_clip" data-tip="8s Clip" aria-label="Record 8s Clip" style="--col-idx:1">
            ${filledIcon('trayVideo', 15)}
          </button>
          <button type="button" class="tray-mini-btn" data-act="scan" data-cmd="scan_screen" data-tip="Visual Scan" aria-label="Visual Stage Scan" style="--col-idx:1">
            ${filledIcon('trayScan', 15)}
          </button>
        </div>
      </div>
    </div>
  `;

  const tipEl = tray.querySelector('.wing-floating-tip');
  const mainArea = tray.querySelector('.dock-main-area');
  const controlsGrid = tray.querySelector('[data-tab-body="settings"]');
  const visionGrid = tray.querySelector('[data-tab-body="vision"]');
  const settingsBtn = tray.querySelector('[data-wing-rail="settings"]');
  const visionBtn = tray.querySelector('[data-wing-rail="vision"]');
  const treatBtn = tray.querySelector('[data-dock="drop-treat"]');

  /** @type {'settings'|'vision'|null} */
  let activeRail = null;
  /** @type {any} */
  let hoveredTipBtn = null;

  const resolveTipText = (/** @type {any} */ btn) => {
    if (!btn) return '';
    const kind = btn.getAttribute('data-tip-kind');
    if (kind === 'scale') {
      return `Size: ${formatSizePresetLabel(callbacks.getEffectiveScale())}`;
    }
    if (kind === 'theme') {
      return `Theme: ${getStoredLiquidTheme()}`;
    }
    if (kind === 'treat') {
      const idx = callbacks.getTreatCycleIndex();
      return TREAT_CYCLE[idx % TREAT_CYCLE.length].tipLabel;
    }
    if (btn.getAttribute('data-rail') === 'talk') {
      const unread = Number(comp.unread_count) || 0;
      return unread > 0 ? `Talk (${formatCompactBadgeCount(unread)})` : 'Talk';
    }
    return btn.getAttribute('data-tip') || '';
  };

  const showFloatingTip = (/** @type {any} */ btn) => {
    if (!tipEl || !btn) return;
    const label = resolveTipText(btn);
    if (!label) return;
    tipEl.textContent = label;
    if (typeof tray.getBoundingClientRect === 'function' && typeof btn.getBoundingClientRect === 'function') {
      const hostRect = tray.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      if (hostRect && hostRect.width > 0) {
        const centerX = Math.round(btnRect.left - hostRect.left + btnRect.width * 0.5);
        const clampedX = Math.max(24, Math.min(hostRect.width - 24, centerX));
        tipEl.style.left = `${clampedX}px`;
      }
    }
    tipEl.classList.add('is-visible');
  };

  tray.querySelectorAll('button[data-tip]').forEach((/** @type {any} */ btn) => {
    btn.addEventListener('pointerenter', (/** @type {any} */ e) => {
      if (e?.pointerType === 'touch') return;
      hoveredTipBtn = btn;
      showFloatingTip(btn);
    });
    btn.addEventListener('pointerleave', () => {
      if (hoveredTipBtn === btn) {
        hoveredTipBtn = null;
        tipEl?.classList.remove('is-visible');
      }
    });
  });

  const applyLocalMode = (/** @type {'settings'|'vision'|null} */ mode) => {
    activeRail = mode;
    const isExpanded = mode === 'settings' || mode === 'vision';
    tray.classList.toggle('collapsed', !isExpanded);
    tray.classList.toggle('is-collapsed', !isExpanded);
    tray.classList.toggle('is-expanded', isExpanded);
    tray.dataset.mode = mode || 'rail';
    mainArea.style.display = isExpanded ? 'flex' : 'none';
    mainArea.setAttribute('aria-hidden', String(!isExpanded));
    if (controlsGrid) controlsGrid.style.display = mode === 'settings' ? 'grid' : 'none';
    if (visionGrid) visionGrid.style.display = mode === 'vision' ? 'grid' : 'none';
    settingsBtn?.classList.toggle('active', mode === 'settings');
    settingsBtn?.classList.toggle('is-active', mode === 'settings');
    visionBtn?.classList.toggle('active', mode === 'vision');
    visionBtn?.classList.toggle('is-active', mode === 'vision');
  };

  tray._applyExpandedMode = applyLocalMode;

  settingsBtn?.addEventListener('click', async (/** @type {any} */ e) => {
    e.stopPropagation();
    const nextOpen = activeRail !== 'settings';
    const nextMode = nextOpen ? 'settings' : null;
    applyLocalMode(nextMode);
    comp.expanded_mode = nextMode;
    comp.expanded_panel_open = nextOpen;
    await callRpc('ui.companion_control', {
      companion_id: comp.id,
      command: 'set_expanded_mode',
      mode: nextMode,
    });
  });

  visionBtn?.addEventListener('click', async (/** @type {any} */ e) => {
    e.stopPropagation();
    const nextOpen = activeRail !== 'vision';
    const nextMode = nextOpen ? 'vision' : null;
    applyLocalMode(nextMode);
    comp.expanded_mode = nextMode;
    comp.expanded_panel_open = nextOpen;
    await callRpc('ui.companion_control', {
      companion_id: comp.id,
      command: 'set_expanded_mode',
      mode: nextMode,
    });
  });

  treatBtn?.addEventListener(
    'wheel',
    (/** @type {any} */ e) => {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      const cur = callbacks.getTreatCycleIndex();
      const step = Number(e.deltaY) < 0 ? -1 : 1;
      const nextIdx = (cur + step + TREAT_CYCLE.length) % TREAT_CYCLE.length;
      callbacks.setTreatCycleIndex(nextIdx);
      treatBtn.innerHTML = filledIcon(TREAT_CYCLE[nextIdx].trayIcon, 15);
      if (hoveredTipBtn === treatBtn) showFloatingTip(treatBtn);
    },
    { passive: false }
  );

  tray.querySelectorAll('[data-dock]').forEach((/** @type {any} */ btn) => {
    btn.addEventListener('click', async (/** @type {any} */ e) => {
      e.stopPropagation();
      const cmd = btn.getAttribute('data-dock');
      if (cmd === 'center') {
        await callRpc('ui.companion_control', { companion_id: comp.id, command: 'center' });
        showToast(`Centered ${comp.shell_id} on desktop floor`);
      } else if (cmd === 'pin') {
        const nextPin = !callbacks.isPinned();
        callbacks.setPinned(nextPin);
        comp.is_pinned = nextPin;
        btn.classList.toggle('active', nextPin);
        btn.classList.toggle('is-active', nextPin);
        await callRpc('ui.companion_control', { companion_id: comp.id, command: 'pin', pinned: nextPin });
        showToast(nextPin ? `Pinned ${comp.shell_id}` : `Unpinned ${comp.shell_id}`);
      } else if (cmd === 'snooze') {
        const sleeping = !callbacks.isSnoozed();
        btn.classList.toggle('active', sleeping);
        btn.classList.toggle('is-active', sleeping);
        await callbacks.onSnoozeToggle(sleeping, e);
      } else if (cmd === 'size') {
        await callbacks.onCycleScale();
        if (hoveredTipBtn === btn) showFloatingTip(btn);
      } else if (cmd === 'theme') {
        const next = cycleLiquidTheme(getStoredLiquidTheme());
        callbacks.onThemeSynced(next.id);
        await callRpc('theme.set', { theme: next.id }).catch(() => {});
        if (hoveredTipBtn === btn) showFloatingTip(btn);
        showToast(`Liquid-Glass Theme: ${next.label}`);
      } else if (cmd === 'lighting') {
        const lit = await callbacks.onToggleLighting();
        btn.classList.toggle('active', lit);
        btn.classList.toggle('is-active', lit);
      } else if (cmd === 'drop-treat') {
        const idx = callbacks.getTreatCycleIndex();
        const entry = TREAT_CYCLE[idx % TREAT_CYCLE.length];
        await callbacks.onDropForageItem(entry.itemType);
        const nextIdx = (idx + 1) % TREAT_CYCLE.length;
        callbacks.setTreatCycleIndex(nextIdx);
        btn.innerHTML = filledIcon(TREAT_CYCLE[nextIdx].trayIcon, 15);
        if (hoveredTipBtn === btn) showFloatingTip(btn);
      } else if (cmd === 'open-chat') {
        applyLocalMode(null);
        tray.classList.remove('is-visible');
        tray.style.display = 'none';
        await callbacks.onOpenTalkFromRail();
      } else if (cmd === 'dismiss') {
        await callbacks.onDismiss();
      }
    });
  });

  tray.querySelectorAll('[data-act]').forEach((/** @type {any} */ btn) => {
    btn.addEventListener('click', async (/** @type {any} */ e) => {
      e.stopPropagation();
      const act = btn.getAttribute('data-act');
      if (act === 'signature') {
        const liveSig = getCharacterSignatureAction(comp.shell_id);
        await callbacks.onContextAction(liveSig.isGear5Morph ? 'gear_5_transform' : 'signature_emote');
      } else if (act === 'mic') {
        await callbacks.sensory.toggleSpeechRecognition(comp.id);
        callbacks.onSyncSensoryButtons();
      } else if (act === 'attach') {
        await callbacks.sensory.openFileAttachmentPicker(comp.id);
      } else if (act === 'screenshot' || act === 'scan') {
        await callbacks.sensory.captureScreenAndSend(comp.id);
      } else if (act === 'record') {
        if (callbacks.sensory.clipCapturing) callbacks.sensory.cancelScreenClip();
        else await callbacks.sensory.recordScreenClip(comp.id, 8000);
      } else if (act === 'screenshare') {
        const r = await callbacks.sensory.toggleLiveScreenShare(comp.id);
        btn.classList.toggle('active', Boolean(r.active));
        btn.classList.toggle('is-active', Boolean(r.active));
      }
    });
  });

  return tray;
}

/**
 * Synchronizes L4/L6 tray spine badges, active toggle buttons, expanded drawer state, and spatial wing side.
 *
 * @param {any} node
 * @param {import('../types/rpc_contracts.js').CompanionSnapshot} comp
 * @param {{
 *   effectiveSnoozed: boolean,
 *   unreadCount: number,
 *   chromeLayout: any,
 *   px: number,
 *   py: number,
 *   trayOpenNow: boolean,
 *   chatOpenNow: boolean,
 * }} ctx
 */
export function syncTrayChromeFrame(node, comp, ctx) {
  // Sync Tray Talk Spine Badge Transfer
  const railNotifDot = node.tray.querySelector('.rail-notif-green-dot');
  const railNotifCount = node.tray.querySelector('.rail-notif-count');
  const showRailBadge = !ctx.effectiveSnoozed && Boolean(comp.button_tray_open) && ctx.unreadCount > 0;
  if (railNotifDot) {
    if (ctx.unreadCount > 0 && railNotifCount) {
      const compactCount = formatCompactBadgeCount(ctx.unreadCount);
      if (railNotifCount.textContent !== compactCount) railNotifCount.textContent = compactCount;
      railNotifDot.classList.toggle('is-nine-plus', compactCount === '9+');
    }
    railNotifDot.classList.toggle('is-visible', showRailBadge);
  }

  // Sync L4/L6 Tray Expanded Mode from Snapshot
  const snapExpandedMode =
    comp.expanded_mode === 'vision' || comp.expanded_mode === 'settings'
      ? comp.expanded_mode
      : comp.expanded_panel_open && node.tray.dataset.mode === 'vision'
      ? 'vision'
      : comp.expanded_panel_open
      ? 'settings'
      : null;
  const curTrayMode = node.tray.dataset.mode === 'rail' ? null : node.tray.dataset.mode;
  if (comp.button_tray_open && snapExpandedMode !== curTrayMode && typeof node.tray._applyExpandedMode === 'function') {
    node.tray._applyExpandedMode(snapExpandedMode);
  } else if (!comp.button_tray_open && curTrayMode !== null && typeof node.tray._applyExpandedMode === 'function') {
    node.tray._applyExpandedMode(null);
  }

  node.tray.classList.toggle('is-visible', ctx.trayOpenNow);
  node.tray.style.display = ctx.trayOpenNow ? 'block' : 'none';
  if (ctx.trayOpenNow && ctx.chromeLayout?.wing) {
    const { side } = ctx.chromeLayout.wing;
    if (node.tray.dataset.wingSide !== side || !node.tray.classList.contains(side)) {
      node.tray.classList.remove('right-wing', 'left-wing', 'vertical-dock');
      node.tray.classList.add(side);
      node.tray.dataset.wingSide = side;
    }
    node.tray.style.left = `${Math.round(ctx.chromeLayout.wing.left - ctx.px)}px`;
    node.tray.style.top = `${Math.round(ctx.chromeLayout.wing.top - ctx.py)}px`;
    node.tray.style.right = 'auto';
    node.tray.style.bottom = 'auto';
  }
  node.tray.classList.toggle('stacked-above-chat', Boolean(ctx.chatOpenNow && ctx.trayOpenNow));

  const snoozeLabel = node.tray.querySelector('.snooze-pill-label');
  if (snoozeLabel) {
    if ((comp.snooze_k || 0) > 0) {
      const snoozeSecs = Math.min(300, 5 * (2 ** Math.min((comp.snooze_k || 1) - 1, 6)));
      snoozeLabel.textContent = `Bubble quiet for ${snoozeSecs}s`;
    } else {
      if (snoozeLabel.textContent) snoozeLabel.textContent = '';
    }
  }
}
