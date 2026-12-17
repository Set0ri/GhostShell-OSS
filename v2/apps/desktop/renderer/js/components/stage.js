/**
 * GhostNShell 2.0 — Interactive Pedestal Stage Component (`stage.js`)
 * 1:1 Parity with GhostShell 1.0 PedestalWidget and Android StageObserverScreen.kt:
 * - Floating speech bubble (>30px clearance) with dynamic bobbing
 * - Left/Right chevrons for rapid companion cycling
 * - Ground shadow & glowing pedestal disc with subtle bobbing
 * - Tap-to-tickle jump reaction with companion voice response
 * - 8-state preview dropdown (resting, walk, climb, crawl, jump, special, cheer, sleep)
 *   plus bespoke character actions and XML bench actions
 * - 24fps horizontal sprite strip preview animation
 * - Zero borders & Zero emojis policy compliance
 */

import { icon } from '../icons.js';
import { callRpc, getShellSpriteUrl } from '../rpc_client.js';
import { getCharacterSignatureAction, isStrip24FpsUrl, SHIMEJI_35_ACTIONS } from '../shimeji_catalog.js';
import { registerStripImage, releaseStripImage } from '../sprite_strip_stepper.js';
import { applyCrayonStageBackdrop } from './crayon_stage_backdrop.js';

export class StageComponent {
  constructor(options = {}) {
    this.container = options.container || null;
    this.shells = options.shells || [];
    this.styleGroups = options.styleGroups;
    this.currentShellId = options.currentShellId || (this.shells[0]?.id || 'antigravity');
    this.currentState = 'resting';
    this.scale = options.scale !== undefined ? options.scale : 0.58;
    this.isDeployedSolo = Boolean(options.isDeployedSolo);
    this.onRecall = options.onRecall || null;
    this.onSelectShell = options.onSelectShell || (() => {});
    this.onStateChange = options.onStateChange || (() => {});

    this.states = [
      'resting',
      'walk',
      'climb',
      'crawl',
      'jump',
      'special',
      'cheer',
      'sleep',
    ];

    this.stateLabels = {
      resting: 'Resting (Idle)',
      walk: 'Walking (Floor Patrol)',
      climb: 'Climbing Wall',
      crawl: 'Ceiling Crawl',
      jump: 'Balloon Float / Leap',
      special: 'Signature / Meat Feast',
      cheer: 'Cheering & High Energy',
      sleep: 'Sleeping & Lounging',
      gear_5_transform: 'Gear 5 Sun God Awakening',
      eva_entry_plug_boarding: 'Board Evangelion Entry Plug',
      wand_duel: 'Wand Spell Clash',
      zero_g_singularity: 'Zero-G Singularity Levitate',
      pout_sneer: 'Haughty Slytherin Pout',
      potions_brew: 'Amortentia Potions Brew',
      broom_flight: 'Nimbus 2001 Flight',
      protego_shield: 'Protego Shield Charm',
      lumos_maxima: 'Lumos Maxima Beacon',
      eat_popcorn: 'Eat Popcorn Snack',
    };

    this._outsideClickHandler = null;
    this._actionHoldTimer = null;
  }

  getCurrentShell() {
    return this.shells.find((s) => s.id === this.currentShellId) || this.shells[0] || { id: this.currentShellId, name: this.currentShellId, quote: 'Systems online.' };
  }

  setShell(shellOrId) {
    const nextId = typeof shellOrId === 'string' ? shellOrId : shellOrId?.id;
    if (!nextId || nextId === this.currentShellId) return;
    this.currentShellId = nextId;
    this.currentState = 'resting';
    this.update();
  }

  setDeployedSolo(isDeployedSolo) {
    this.isDeployedSolo = Boolean(isDeployedSolo);
    const stageMascot = this.container?.querySelector('#stageMascot');
    if (stageMascot?.classList) {
      stageMascot.classList.toggle('is-deployed-departed', this.isDeployedSolo);
      stageMascot.setAttribute('title', this.isDeployedSolo ? 'On your desktop — Click to recall' : 'Tap to say hi');
    }
    const img = this.container?.querySelector('#stageMascotImg');
    if (img) img.setAttribute('aria-hidden', this.isDeployedSolo ? 'true' : 'false');
    const curShell = this.getCurrentShell();
    const depText = this.container?.querySelector('#stageDepartedText');
    if (depText && curShell) depText.textContent = `${curShell.name} on desktop — Recall`;
  }

  cycleShell(delta) {
    if (this.shells.length === 0) return;
    const groups = this.styleGroups;
    const curIdx = groups
      ? groups.findIndex(g => g.members.some(s => s.id === this.currentShellId))
      : this.shells.findIndex(s => s.id === this.currentShellId);
    const count = groups?.length ?? this.shells.length;
    const nextIdx = (curIdx + delta + count) % count;
    const nextShell = groups ? groups[nextIdx].current : this.shells[nextIdx];
    this.currentShellId = nextShell.id;
    this.currentState = 'resting';
    this.update();
    this.onSelectShell(nextShell);
  }

  _getAvatarForState(shell, state) {
    if (state === 'resting' || state === 'idle') {
      return getShellSpriteUrl(shell.id, 'idle');
    }
    if (state === 'walk') {
      return getShellSpriteUrl(shell.id, 'walk');
    }
    if (state === 'special') {
      const sig = getCharacterSignatureAction(shell.id);
      return getShellSpriteUrl(shell.id, sig.actionId || 'special');
    }
    return getShellSpriteUrl(shell.id, state);
  }

  _getBespokeActions(shell) {
    const actions = [];
    const sig = getCharacterSignatureAction(shell.id);
    if (sig?.actionId && !this.states.includes(sig.actionId)) {
      actions.push(sig.actionId);
    }
    const shellActions = Object.keys(shell.actions || {});
    for (const act of shellActions) {
      if (!this.states.includes(act) && !actions.includes(act)) {
        actions.push(act);
      }
    }
    return actions;
  }

  _buildDropdownHtml(curShell) {
    const bespoke = this._getBespokeActions(curShell);
    return `
      <div class="dropdown-group-header">Everyday</div>
      ${this.states
        .map(
          (st) => `
        <div class="dropdown-opt-item ${st === this.currentState ? 'active' : ''}" data-state="${st}">
          ${this.stateLabels[st] || st}
        </div>
      `
        )
        .join('')}
      ${bespoke.length > 0 ? `
        <div class="dropdown-group-header">Signature moves</div>
        ${bespoke
          .map(
            (act) => `
          <div class="dropdown-opt-item ${act === this.currentState ? 'active' : ''}" data-state="${act}">
            ${this.stateLabels[act] || act}
          </div>
        `
          )
          .join('')}
      ` : ''}
      <div class="dropdown-group-header">More actions</div>
      <div class="dropdown-opt-scroll">
        ${SHIMEJI_35_ACTIONS.slice(0, 14)
          .map(
            (act) => `
          <div class="dropdown-opt-item ${act.id === this.currentState ? 'active' : ''}" data-state="${act.id}">
            ${act.label}
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  render() {
    if (!this.container) return;
    const curShell = this.getCurrentShell();
    const avatarSrc = this._getAvatarForState(curShell, this.currentState);
    const isStrip = isStrip24FpsUrl(avatarSrc, curShell.id);

    this.container.innerHTML = `
      <div class="stage-crayon-backdrop-wrap" aria-hidden="true">
        <div class="stage-crayon-backdrop" id="stageCrayonBackdrop"></div>
      </div>

      <div class="floating-speech-bubble" id="stageDialogueBubble">
        ${curShell.quote || 'Ready beside you!'}
      </div>

      <div class="stage-middle-row">
        <div class="chevron-circle-btn" id="btnStagePrev" title="Previous companion">${icon('chevronLeft', 18)}</div>

        <div class="stage-mascot-center ${this.isDeployedSolo ? 'is-deployed-departed' : ''}" id="stageMascot" title="${this.isDeployedSolo ? 'On your desktop — Click to recall' : 'Tap to say hi'}">
          <div class="ground-shadow"></div>
          <img
            class="mascot-avatar-img ${isStrip ? 'sprite-strip-24fps' : ''}"
            id="stageMascotImg"
            src="${avatarSrc}"
            alt="${curShell.name}"
            aria-hidden="${this.isDeployedSolo ? 'true' : 'false'}"
          />
          <button type="button" class="stage-departed-pill" id="stageDepartedPill" title="Recall from desktop">${icon('power', 12)}<span id="stageDepartedText">${curShell.name} on desktop — Recall</span></button>
        </div>

        <div class="chevron-circle-btn" id="btnStageNext" title="Next companion">${icon('chevronRight', 18)}</div>
      </div>

      <div class="state-selector-pill" id="stageStatePill" title="Preview an animation">
        <span class="state-pill-prefix">${icon('play', 11)}</span>
        <span class="state-pill-label" id="stageStateLabel">${this.stateLabels[this.currentState] || this.currentState}</span>
        <span class="state-pill-arrow">&#9660;</span>
        <div class="stage-custom-dropdown hidden" id="stageCustomDropdown">
          ${this._buildDropdownHtml(curShell)}
        </div>
      </div>
    `;

    applyCrayonStageBackdrop(this.container.querySelector('#stageCrayonBackdrop'), curShell);
    const mascotImg = this.container.querySelector('#stageMascotImg');
    if (mascotImg) {
      if (isStrip) registerStripImage(mascotImg);
      else releaseStripImage(mascotImg);
    }
    this._bindEvents();
    this.setDeployedSolo(this.isDeployedSolo);
    this.applyScale(this.scale);
  }

  _bindEvents() {
    if (!this.container) return;

    this.container.querySelector('#btnStagePrev')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cycleShell(-1);
    });

    this.container.querySelector('#btnStageNext')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cycleShell(1);
    });

    this.container.querySelector('#stageMascot')?.addEventListener('click', () => {
      if (this.isDeployedSolo && typeof this.onRecall === 'function') {
        this.onRecall(this.getCurrentShell());
        return;
      }
      this.triggerJump();
    });

    this.container.querySelector('#stageDepartedPill')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof this.onRecall === 'function') {
        this.onRecall(this.getCurrentShell());
      }
    });

    const pill = this.container.querySelector('#stageStatePill');
    const dropdown = this.container.querySelector('#stageCustomDropdown');
    if (pill && dropdown) {
      pill.addEventListener('click', (e) => {
        if (e.target.closest('#stageCustomDropdown')) return;
        dropdown.classList.toggle('hidden');
      });

      this._bindDropdownItems(dropdown);

      if (!this._outsideClickHandler) {
        this._outsideClickHandler = (e) => {
          if (pill && !pill.contains(e.target)) {
            dropdown.classList.add('hidden');
          }
        };
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
          document.addEventListener('click', this._outsideClickHandler);
        }
      }
    }
  }

  _bindDropdownItems(dropdown) {
    if (!dropdown) return;
    dropdown.querySelectorAll('.dropdown-opt-item').forEach((item) => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const targetState = item.getAttribute('data-state');
        if (targetState) {
          this.setState(targetState);
          dropdown.classList.add('hidden');
        }
      });
    });
  }

  setState(state) {
    this.currentState = state;
    const curShell = this.getCurrentShell();
    const avatarSrc = this._getAvatarForState(curShell, state);
    const isStrip = isStrip24FpsUrl(avatarSrc, curShell.id);

    const labelEl = this.container?.querySelector('#stageStateLabel');
    if (labelEl) labelEl.textContent = this.stateLabels[state] || state;

    const img = this.container?.querySelector('#stageMascotImg');
    if (img) {
      img.src = avatarSrc;
      img.classList.toggle('sprite-strip-24fps', isStrip);
      if (isStrip) registerStripImage(img);
      else releaseStripImage(img);
    }

    const dropdown = this.container?.querySelector('#stageCustomDropdown');
    if (dropdown) {
      dropdown.querySelectorAll('.dropdown-opt-item').forEach((item) => {
        item.classList.toggle('active', item.getAttribute('data-state') === state);
      });
    }

    this.triggerJump();
    this.onStateChange(state);

    if (this._actionHoldTimer) {
      clearTimeout(this._actionHoldTimer);
      this._actionHoldTimer = null;
    }
    if (state !== 'resting') {
      this._actionHoldTimer = setTimeout(() => {
        if (this.currentState === state) {
          this.setState('resting');
        }
      }, 4500);
    }
  }

  triggerJump() {
    const mascotImg = this.container?.querySelector('#stageMascotImg');
    if (mascotImg) {
      mascotImg.style.transform = 'translateY(-28px) scale(1.15) rotate(4deg)';
      setTimeout(() => {
        if (mascotImg) mascotImg.style.transform = 'translateY(0px) scale(1) rotate(0deg)';
      }, 350);
    }

    const curShell = this.getCurrentShell();
    const tickleReplies = [
      "Hehe! That tickles! Full power activated!",
      "Ready for action! Let's build something extraordinary!",
      "Systems nominal and spirits high!",
      "High energy companion ready to deploy beside you!",
    ];
    const bubble = this.container?.querySelector('#stageDialogueBubble');
    if (bubble) {
      bubble.textContent = tickleReplies[Math.floor(Math.random() * tickleReplies.length)];
    }

    callRpc('ui.companion_control', { command: 'tickle' }).catch(() => {});
  }

  update() {
    const curShell = this.getCurrentShell();
    applyCrayonStageBackdrop(this.container?.querySelector('#stageCrayonBackdrop'), curShell);
    const bubble = this.container?.querySelector('#stageDialogueBubble');
    if (bubble) bubble.textContent = curShell.quote || 'Ready beside you!';

    const labelEl = this.container?.querySelector('#stageStateLabel');
    if (labelEl) labelEl.textContent = this.stateLabels[this.currentState] || this.currentState;

    const img = this.container?.querySelector('#stageMascotImg');
    if (img) {
      const avatarSrc = this._getAvatarForState(curShell, this.currentState);
      const isStrip = isStrip24FpsUrl(avatarSrc, curShell.id);
      img.src = avatarSrc;
      img.alt = curShell.name;
      img.classList.toggle('sprite-strip-24fps', isStrip);
      if (isStrip) registerStripImage(img);
      else releaseStripImage(img);
    }

    const dropdown = this.container?.querySelector('#stageCustomDropdown');
    if (dropdown) {
      dropdown.innerHTML = this._buildDropdownHtml(curShell);
      this._bindDropdownItems(dropdown);
    }

    this.setDeployedSolo(this.isDeployedSolo);
    this.applyScale(this.scale);
  }

  applyScale(scale) {
    this.scale = Math.max(0.01, Math.min(2.5, scale !== undefined ? scale : 0.58));
    const mascotImg = this.container?.querySelector('#stageMascotImg');
    const stageMascot = this.container?.querySelector('#stageMascot');
    const speechBubble = this.container?.querySelector('#stageDialogueBubble');
    if (!mascotImg) return;

    const scaleRatio = this.scale / 0.58;
    const baseSize = 110;
    const targetPx = Math.max(12, Math.min(240, Math.round(baseSize * scaleRatio)));

    mascotImg.style.width = `${targetPx}px`;
    mascotImg.style.height = `${targetPx}px`;

    if (stageMascot) {
      const discScale = Math.max(0.25, Math.min(1.5, 0.4 + 0.6 * scaleRatio));
      const groundShadow = stageMascot.querySelector('.ground-shadow');
      if (groundShadow) groundShadow.style.transform = `scale(${discScale})`;
    }

    if (speechBubble) {
      const bubbleLift = Math.max(0, (targetPx - 110) * 0.45);
      speechBubble.style.transform = `translateY(-${bubbleLift}px)`;
    }
  }
}
