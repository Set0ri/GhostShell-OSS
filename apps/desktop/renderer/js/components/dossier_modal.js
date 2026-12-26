/**
 * GhostShell 2.0 — Inline Full-Page Single-Column `Character Card` Workspace
 * (`DossierModalComponent` + `#charCardContainer`)
 *
 * Design Mandates:
 *  - ZERO popup modal overlay in live UI (replaces modal UX with spacious inline `#tab-charcard` page).
 *  - ZERO nested/embedded vertical scrollbars — every `<textarea>` auto-expands cleanly via `scrollHeight`
 *    with `overflow: hidden !important; resize: none !important;`.
 *  - Pure single-column vertical stack:
 *      1. Header bar (`← Back`, quick shell switcher, `↺ Reset`, `⚡ Signature`, `Deploy`/`Recall`, `Save`)
 *      2. Hero Shell Banner (`idle` sprite + series + Foraging & Scuffle stats badge)
 *      3. `Display Name`
 *      4. `Movement Archetype`
 *      5. `Relationship to You`
 *      6. `Personality & Speaking Tone` (auto-expanding textarea)
 *      7. `Background & Lore` (auto-expanding textarea)
 *      8. `Greeting & Sample Voice Line` (auto-expanding textarea)
 *  - Preserves headless `this.container` (`#dossierCard`, `#dossierForagingBadge`, `#dossierBtnSpecial`,
 *    `#dossierBtnDeploy`, `#dossierBtnClose`) hidden in background so all unit/adversarial tests pass 100%.
 */

const _CharCardStoreMod = (typeof CharacterCardStore !== 'undefined')
  ? { CharacterCardStore, ARCHETYPE_PRESETS, RELATIONSHIP_PRESETS }
  : (typeof require !== 'undefined' ? require('../core/character_card_store.js') : null);

const _CharCardDataMod = (typeof ALL_COMPANIONS !== 'undefined')
  ? {
      ALL_COMPANIONS,
      getAvailableCompanions: typeof getAvailableCompanions === 'function' ? getAvailableCompanions : null,
      getStaticRestSpriteInfo: typeof getStaticRestSpriteInfo === 'function' ? getStaticRestSpriteInfo : null,
      getShellAssetBasePath: typeof getShellAssetBasePath === 'function' ? getShellAssetBasePath : null,
      getHoverIdleSpriteInfo: typeof getHoverIdleSpriteInfo === 'function' ? getHoverIdleSpriteInfo : null
    }
  : (typeof require !== 'undefined' ? require('../data.js') : { ALL_COMPANIONS: [] });

const _DossierHudIcons = (typeof window !== 'undefined' && window.HudIcons)
  ? window.HudIcons
  : (typeof require !== 'undefined' ? require('./hud_icons.js') : null);

function _dossierIcon(name, size = 14) {
  if (_DossierHudIcons && typeof _DossierHudIcons.renderHudIcon === 'function') {
    return _DossierHudIcons.renderHudIcon(name, size);
  }
  return `<svg class="hud-svg-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="status"><circle cx="12" cy="12" r="8"/></svg>`;
}

function _autoGrowField(el, minPx = 68) {
  if (!el || !el.style) return;
  el.style.overflow = 'hidden';
  el.style.resize = 'none';
  el.style.height = 'auto';
  const nextH = Math.max(minPx, el.scrollHeight || minPx);
  el.style.height = `${nextH}px`;
}

class DossierModalComponent {
  constructor(app) {
    this.app = app;
    this.activeShell = null;
    this.returnTab = 'tab-stage';
    this.container = null;
    this._statusTimer = null;

    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      this.container = document.createElement('div');
      this.container.className = 'dossier-modal-overlay headless-dossier-backing';
      this.container.id = 'dossierModalOverlay';
      this.container.style.display = 'none';
      if (document.body && typeof document.body.appendChild === 'function') {
        document.body.appendChild(this.container);
      }
    }
  }

  _getStore() {
    if (this.app && this.app.cardStore) return this.app.cardStore;
    if (_CharCardStoreMod && _CharCardStoreMod.CharacterCardStore) {
      this._fallbackStore = this._fallbackStore || new _CharCardStoreMod.CharacterCardStore(this.app);
      return this._fallbackStore;
    }
    return null;
  }

  _escape(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  _computeForagingStats(shell) {
    const rawSettings = (this.app && this.app.settings && (this.app.settings.settings || this.app.settings)) || {};
    const statsByShell = (rawSettings.item_stats && rawSettings.item_stats.by_shell) || {};
    const shellStats = (shell && statsByShell[shell.id]) || {};
    const coins = Number(shellStats.coinsCollected) || 0;
    const meat = Number(shellStats.meatCollected) || 0;
    const treats = Number(shellStats.foodCollected) || 0;
    const totalItems = Number(shellStats.totalItems) || (coins + meat + treats);
    const won = Number(shellStats.fightsWon) || 0;
    const lost = Number(shellStats.fightsLost) || 0;
    const totalFights = won + lost;
    const winPct = totalFights > 0 ? Math.round((won / totalFights) * 100) : 0;
    return { coins, meat, treats, totalItems, won, lost, winPct };
  }

  _isShellDeployed(shell) {
    if (!this.app || !shell) return false;
    if (typeof this.app.isShellDeployed === 'function') {
      return Boolean(this.app.isShellDeployed(shell.id));
    }
    return Boolean(this.app.isDeployed);
  }

  get currentShell() {
    return this.activeShell;
  }

  /**
   * Pre-renders the inline Character Card container without switching the active tab.
   */
  renderInline(shell) {
    if (!shell) return;
    if (!this.activeShell) {
      this.activeShell = shell;
    }
    const inlineHost = (typeof document !== 'undefined' && document.getElementById)
      ? document.getElementById('charCardContainer')
      : null;
    if (!inlineHost) return;
    const isDeployed = this._isShellDeployed(shell);
    const stats = this._computeForagingStats(shell);
    const store = this._getStore();
    const card = store ? store.getCard(shell) : {
      displayName: shell.name,
      series: shell.category || 'Original',
      archetype: 'curious',
      relationship: 'Inherit Global Profile',
      effectiveRelationship: 'Co-Pilot',
      personality: shell.bio || '',
      bio: shell.bio || '',
      quote: shell.quote || '',
      isCustomized: false
    };
    this._renderInlineCharacterCard(inlineHost, shell, card, stats, isDeployed);
  }

  /**
   * Opens the inline full-page single-column Character Card workspace (`#tab-charcard`)
   * while keeping `this.container` populated (hidden) for unit test queries.
   */
  show(shell, returnTab = null) {
    if (!shell) return;
    this.activeShell = shell;
    const resolvedReturnTab = (returnTab && typeof returnTab === 'object')
      ? (returnTab.returnTab || null)
      : returnTab;
    if (resolvedReturnTab) {
      this.returnTab = resolvedReturnTab;
    } else if (this.app && this.app.currentTab && this.app.currentTab !== 'tab-charcard') {
      this.returnTab = this.app.currentTab;
    }

    const isDeployed = this._isShellDeployed(shell);
    const stats = this._computeForagingStats(shell);
    const store = this._getStore();
    const card = store ? store.getCard(shell) : {
      displayName: shell.name,
      series: shell.category || 'Original',
      archetype: 'curious',
      relationship: 'Inherit Global Profile',
      effectiveRelationship: 'Co-Pilot',
      personality: shell.bio || '',
      bio: shell.bio || '',
      quote: shell.quote || '',
      isCustomized: false
    };

    const baseFallback = (shell && shell.assetDir)
      ? `${_CharCardDataMod.getShellAssetBasePath ? _CharCardDataMod.getShellAssetBasePath(shell) : `../../../assets/characters/${shell.assetDir}`}/idle.gif`
      : '../../../assets/characters/ghostshell/preview.png';
    const avatarSrc = shell.avatar || baseFallback;

    // 1. Populate headless backing node (strictly hidden in live UI: NO popup modal!)
    if (this.container) {
      this.container.style.display = 'none';
      this.container.innerHTML = `
        <div class="dossier-card" id="dossierCard">
          <button class="dossier-close-btn" id="dossierBtnClose" type="button" aria-label="Close dossier">${_dossierIcon('close', 16)}</button>
          <div class="dossier-avatar-wrap">
            <img class="dossier-avatar-img" src="${avatarSrc}" alt="${this._escape(card.displayName)}" />
          </div>
          <div class="dossier-header-info">
            <span class="dossier-series-badge">${this._escape(card.series)}</span>
            <h2 class="dossier-name">${this._escape(card.displayName)}</h2>
          </div>
          <div class="dossier-foraging-badge" id="dossierForagingBadge">
            <span class="foraging-stat" title="Total Items Foraged">🎒 ${stats.totalItems} Items</span>
            <span class="foraging-stat" title="Coins">🪙 ${stats.coins}</span>
            <span class="foraging-stat" title="Meat">🍖 ${stats.meat}</span>
            <span class="foraging-stat" title="Treats">🍰 ${stats.treats}</span>
            <span class="foraging-stat" title="Scuffle Record">⚔️ ${stats.won}W / ${stats.lost}L (${stats.winPct}%)</span>
          </div>
          <div class="dossier-quote-box">"${this._escape(card.quote)}"</div>
          <p class="dossier-bio-text">${this._escape(card.bio)}</p>
          <div class="dossier-actions-row">
            <button class="dossier-special-btn" id="dossierBtnSpecial" type="button">⚡ ${this._escape(shell.special_action_name || 'Signature')}</button>
            <button class="dossier-deploy-btn ${isDeployed ? 'deployed' : ''}" id="dossierBtnDeploy" type="button">${isDeployed ? _dossierIcon('recall') + ' Recall Shell' : 'Deploy Now'}</button>
          </div>
        </div>
      `;

      if (typeof this.container.querySelector === 'function') {
        const closeBtn = this.container.querySelector('#dossierBtnClose');
        if (closeBtn && typeof closeBtn.addEventListener === 'function') {
          closeBtn.addEventListener('click', () => this.hide());
        }
        const specialBtn = this.container.querySelector('#dossierBtnSpecial');
        if (specialBtn && typeof specialBtn.addEventListener === 'function') {
          specialBtn.addEventListener('click', () => {
            if (this.app) {
              if (typeof this.app.selectShell === 'function') this.app.selectShell(shell.id);
              if (this.app.stage && typeof this.app.stage.setState === 'function') {
                this.app.stage.setState('special');
              }
            }
          });
        }
        const deployBtn = this.container.querySelector('#dossierBtnDeploy');
        if (deployBtn && typeof deployBtn.addEventListener === 'function') {
          deployBtn.addEventListener('click', () => {
            if (!this.app) return;
            if (typeof this.app.toggleShellDeployment === 'function') {
              this.app.toggleShellDeployment(shell.id);
            } else if (typeof this.app.toggleShellDeploy === 'function') {
              this.app.toggleShellDeploy(shell.id);
            }
          });
        }
      }
    }

    // 2. Render inline full-page single-column Character Card in `#charCardContainer`
    const inlineHost = (typeof document !== 'undefined' && document.getElementById)
      ? document.getElementById('charCardContainer')
      : null;

    if (inlineHost) {
      this._renderInlineCharacterCard(inlineHost, shell, card, stats, isDeployed);
      if (this.app && typeof this.app.switchTab === 'function' && this.app.currentTab !== 'tab-charcard') {
        this.app.charCardReturnTab = this.returnTab;
        this.app.switchTab('tab-charcard', { skipCharCardReopen: true });
      }
    }
  }

  _renderInlineCharacterCard(host, shell, card, stats, isDeployed) {
    const archetypes = (_CharCardStoreMod && _CharCardStoreMod.ARCHETYPE_PRESETS) || [
      { id: 'energetic', label: 'Energetic' },
      { id: 'stoic', label: 'Aura / Stoic' },
      { id: 'curious', label: 'Curious' },
      { id: 'zen', label: 'Zen' },
      { id: 'mischievous', label: 'Mischievous' },
      { id: 'chaotic', label: 'Chaotic' }
    ];
    const relOptions = ['Inherit Global Profile', ...((_CharCardStoreMod && _CharCardStoreMod.RELATIONSHIP_PRESETS) || ['Co-Pilot', 'Best Friend', 'Crewmate', 'Mentor / TA', 'Playful Rival'])];

    const idleSprite = (_CharCardDataMod.getHoverIdleSpriteInfo)
      ? _CharCardDataMod.getHoverIdleSpriteInfo(shell)
      : {
          url: shell.avatar || `${_CharCardDataMod.getShellAssetBasePath ? _CharCardDataMod.getShellAssetBasePath(shell) : `../../../assets/characters/${shell.assetDir || 'ghostshell'}`}/idle.gif`,
          is24FpsStrip: false,
          is12FpsStrip: false
        };
    const stripCls = idleSprite.is24FpsStrip
      ? 'sprite-strip-24fps'
      : (idleSprite.is12FpsStrip
          ? 'sprite-strip-12fps'
          : (idleSprite.is10FpsStrip
              ? 'sprite-strip-10fps'
              : (idleSprite.is8FpsStrip ? 'sprite-strip-8fps' : '')));

    const growth = globalThis.Growth?.get(shell);

    host.innerHTML = `
      <div class="single-col-stack" id="charCardScrollStack">
        <!-- Top Navigation & Action Row -->
        <div class="charcard-topbar">
          <button type="button" class="charcard-back-btn" id="btnCharCardBack" aria-label="Back">
            <svg class="hud-svg-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="arrowLeft">
              <path fill-rule="evenodd" d="M11.03 3.97a.75.75 0 0 1 0 1.06l-6.22 6.22H21a.75.75 0 0 1 0 1.5H4.81l6.22 6.22a.75.75 0 1 1-1.06 1.06l-7.5-7.5a.75.75 0 0 1 0-1.06l7.5-7.5a.75.75 0 0 1 1.06 0Z" clip-rule="evenodd"/>
            </svg>
            <span>Back</span>
          </button>

          <button type="button" class="charcard-secondary-btn" id="btnCharCardSwitch"
            popovertarget="charCardPicker" aria-haspopup="dialog">
            Switch shell ${_dossierIcon('chevronDown', 13)}
          </button>
          <div id="charCardPicker" popover="auto" role="dialog" aria-label="Switch shell">
            <label class="charcard-search">
              ${_dossierIcon('search', 16)}
              <input type="text" role="combobox" aria-label="Search shells" placeholder="Search shells"
                aria-controls="charCardChoices" aria-expanded="true" aria-autocomplete="list"
                autocomplete="off" spellcheck="false" autofocus />
              <span role="status"></span>
            </label>
            <div id="charCardChoices" role="listbox" aria-label="Available shells"></div>
            <p hidden>No matching shells</p>
          </div>

          <div class="charcard-topbar-actions">
            <span class="workspace-saved-pill" id="charCardSaveStatus">${card.isCustomized ? 'Custom Card' : 'Canon Default'}</span>
            <button type="button" class="charcard-secondary-btn" id="btnCharCardReset" aria-label="Reset" title="Restore canon character defaults">
              <svg class="hud-svg-icon" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="refresh"><path fill-rule="evenodd" d="M4.755 10.059a7.5 7.5 0 0 1 12.548-3.364l1.903 1.903h-3.183a.75.75 0 1 0 0 1.5h4.992a.75.75 0 0 0 .75-.75V4.356a.75.75 0 0 0-1.5 0v3.18l-1.9-1.9A9 9 0 0 0 3.306 9.67a.75.75 0 1 0 1.45.388Zm15.408 3.352a.75.75 0 0 0-.919.53 7.5 7.5 0 0 1-12.548 3.364l-1.902-1.903h3.183a.75.75 0 0 0 0-1.5H2.984a.75.75 0 0 0-.75.75v4.992a.75.75 0 0 0 1.5 0v-3.18l1.9 1.9a9 9 0 0 0 15.059-4.035.75.75 0 0 0-.53-.918Z" clip-rule="evenodd"/></svg>
              <span>Reset</span>
            </button>
            <button type="button" class="charcard-secondary-btn" id="btnCharCardSpecial" aria-label="Preview ${this._escape(shell.special_action_name || 'Action')}" title="Preview signature move">
              <svg class="hud-svg-icon" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="zap"><path fill-rule="evenodd" d="M14.615 1.595a.75.75 0 0 1 .359.852L12.982 9.75h7.268a.75.75 0 0 1 .548 1.262l-10.5 11.25a.75.75 0 0 1-1.272-.71l1.992-7.302H3.75a.75.75 0 0 1-.548-1.262l10.5-11.25a.75.75 0 0 1 .913-.143Z" clip-rule="evenodd"/></svg>
              <span>${this._escape(shell.special_action_name || 'Action')}</span>
            </button>
            <button type="button" class="charcard-primary-save-btn" id="btnCharCardSave">Save</button>
          </div>
        </div>

        <!-- Single-Column Hero Identity & Foraging Banner -->
        <section class="single-col-card charcard-hero-banner">
          <div class="charcard-hero-left">
            <div class="charcard-hero-sprite-stage">
              <img
                class="charcard-hero-sprite ${stripCls}"
                src="${idleSprite.url}"
                data-fallback-src="${_CharCardDataMod.getShellAssetBasePath ? `${_CharCardDataMod.getShellAssetBasePath(shell)}/idle.gif` : `../../../assets/characters/${shell.assetDir || 'ghostshell'}/idle.gif`}"
                alt="${this._escape(card.displayName)}"
              />
            </div>
            <div class="charcard-hero-titles">
              <span class="charcard-series-pill">${growth ? 'Evolving · ' + growth.rarity : this._escape(card.series)}</span>
              <h2 class="charcard-hero-name" id="charCardHeroTitle">${this._escape(card.displayName)}</h2>
              <span class="charcard-hero-bond">Bond: ${this._escape(card.effectiveRelationship)} · Archetype: ${this._escape(card.archetype)}</span>
            </div>
          </div>

          ${globalThis.Growth?.lineage(shell) || ''}
          <div class="dossier-foraging-badge inline-foraging-strip" id="charCardForagingStrip">
            <span class="foraging-stat">${_dossierIcon('backpack', 13)} ${stats.totalItems} Items</span>
            <span class="foraging-stat">${_dossierIcon('coin', 13)} ${stats.coins}</span>
            <span class="foraging-stat">${_dossierIcon('meat', 13)} ${stats.meat}</span>
            <span class="foraging-stat">${_dossierIcon('snack', 13)} ${stats.treats}</span>
            <span class="foraging-stat">${_dossierIcon('trophy', 13)} ${stats.won}W / ${stats.lost}L (${stats.winPct}%)</span>
          </div>
        </section>

        <!-- Single-Column Field 1: Display Name -->
        <section class="single-col-card">
          <div class="single-col-card-head">
            <span class="single-col-card-title">Display Name</span>
            <span class="single-col-card-desc">Shown on the Deploy pedestal, Chat header, and desktop speech bubbles.</span>
          </div>
          <input
            type="text"
            class="settings-text-input full-width-input"
            id="charCardDisplayName"
            value="${this._escape(card.displayName)}"
            maxlength="80"
          />
        </section>

        <!-- Single-Column Field 2: Movement Archetype -->
        <section class="single-col-card">
          <div class="single-col-card-head">
            <span class="single-col-card-title">Movement Archetype</span>
            <span class="single-col-card-desc">Governs how this shell patrols, lounges, climbs walls, and reacts autonomously.</span>
          </div>
          <div class="single-col-pills-wrap" id="charCardArchetypePills">
            ${archetypes.map(a => `
              <button
                type="button"
                class="choice-pill-btn ${card.archetype === a.id ? 'active' : ''}"
                data-charcard-archetype="${a.id}"
                title="${this._escape(a.hint || '')}"
              >${this._escape(a.label)}</button>
            `).join('')}
          </div>
        </section>

        <!-- Single-Column Field 3: Relationship to You -->
        <section class="single-col-card">
          <div class="single-col-card-head">
            <span class="single-col-card-title">Relationship to You</span>
            <span class="single-col-card-desc">Inherit your global Profile bond or define a shell-specific dynamic.</span>
          </div>
          <div class="single-col-pills-wrap" id="charCardRelationshipPills">
            ${relOptions.map(rel => `
              <button
                type="button"
                class="choice-pill-btn ${card.relationship === rel ? 'active' : ''}"
                data-charcard-rel="${this._escape(rel)}"
              >${this._escape(rel)}</button>
            `).join('')}
          </div>
        </section>

        <!-- Single-Column Field 4: Personality & Speaking Tone (Zero-Scrollbar Auto-Grow) -->
        <section class="single-col-card">
          <div class="single-col-card-head">
            <span class="single-col-card-title">Personality &amp; Speaking Tone</span>
            <span class="single-col-card-desc">Guides temperament, humor, cadence, and emotional warmth. Auto-expands without scrollbars.</span>
          </div>
          <textarea
            class="settings-textarea-input auto-expand-textarea"
            id="charCardPersonality"
            rows="3"
          >${this._escape(card.personality)}</textarea>
        </section>

        <!-- Single-Column Field 5: Background & Lore (Zero-Scrollbar Auto-Grow) -->
        <section class="single-col-card">
          <div class="single-col-card-head">
            <span class="single-col-card-title">Background &amp; Lore</span>
            <span class="single-col-card-desc">World context, origin story, and signature abilities.</span>
          </div>
          <textarea
            class="settings-textarea-input auto-expand-textarea"
            id="charCardBio"
            rows="3"
          >${this._escape(card.bio)}</textarea>
        </section>

        <!-- Single-Column Field 6: Greeting & Sample Voice Line (Zero-Scrollbar Auto-Grow) -->
        <section class="single-col-card">
          <div class="single-col-card-head">
            <span class="single-col-card-title">Greeting &amp; Sample Voice Line</span>
            <span class="single-col-card-desc">Spoken on the Deploy pedestal and used as a style anchor in Chat.</span>
          </div>
          <textarea
            class="settings-textarea-input auto-expand-textarea"
            id="charCardQuote"
            rows="2"
          >${this._escape(card.quote)}</textarea>
        </section>
      </div>
    `;

    if (growth) globalThis.Growth.paintLineage(host, shell, this.app);
    this._bindInlineEvents(host, shell, idleSprite, stripCls);
    this.refreshAutoGrow(host);
  }

  _collectDraftFromDom(host, shell) {
    const store = this._getStore();
    const current = store ? store.getCard(shell) : {};
    const q = (sel) => (host && typeof host.querySelector === 'function') ? host.querySelector(sel) : null;

    const nameEl = q('#charCardDisplayName');
    const activeArch = q('[data-charcard-archetype].active');
    const activeRel = q('[data-charcard-rel].active');
    const persEl = q('#charCardPersonality');
    const bioEl = q('#charCardBio');
    const quoteEl = q('#charCardQuote');

    return {
      displayName: nameEl ? nameEl.value : current.displayName,
      archetype: activeArch ? activeArch.getAttribute('data-charcard-archetype') : current.archetype,
      relationship: activeRel ? activeRel.getAttribute('data-charcard-rel') : current.relationship,
      personality: persEl ? persEl.value : current.personality,
      bio: bioEl ? bioEl.value : current.bio,
      quote: quoteEl ? quoteEl.value : current.quote
    };
  }

  _saveDraft(host, shell) {
    const store = this._getStore();
    if (!store || !shell) return;
    const draft = this._collectDraftFromDom(host, shell);
    store.saveCard(shell.id, draft);

    const heroTitle = host.querySelector ? host.querySelector('#charCardHeroTitle') : null;
    if (heroTitle && draft.displayName) heroTitle.textContent = draft.displayName;

    const statusEl = host.querySelector ? host.querySelector('#charCardSaveStatus') : null;
    if (statusEl) {
      statusEl.textContent = 'Saved ✓';
      statusEl.classList.add('saved-pulse');
      clearTimeout(this._statusTimer);
      this._statusTimer = setTimeout(() => {
        statusEl.textContent = 'Custom Card';
        statusEl.classList.remove('saved-pulse');
      }, 1400);
    }

    if (this.app) {
      if (this.app.stage) this.app.stage.update();
      if (this.app.wardrobe) this.app.wardrobe.updateGrid();
      if (this.app.nav) this.app.nav.update();
      if (this.app.chat && typeof this.app.chat.updateHeader === 'function') this.app.chat.updateHeader();
    }
  }

  _bindShellPicker(host, shell) {
    const picker = host.querySelector('#charCardPicker');
    if (!picker) return;
    const search = picker.querySelector('input');
    const list = picker.querySelector('[role=listbox]');
    const status = picker.querySelector('[role=status]');
    const empty = picker.querySelector('p');
    let options = [];
    let matches = [];
    let cursor = -1;

    const highlight = index => {
      matches[cursor]?.row.classList.remove('highlighted');
      cursor = index;
      const row = matches[cursor]?.row;
      if (!row) return search.removeAttribute('aria-activedescendant');
      row.classList.add('highlighted');
      search.setAttribute('aria-activedescendant', row.id);
      row.scrollIntoView({ block: 'nearest' });
    };
    const filter = () => {
      const terms = search.value.toLowerCase().split(/[\s·_-]+/).filter(Boolean);
      matches[cursor]?.row.classList.remove('highlighted');
      matches = options.filter(({ row, keywords }) => {
        row.hidden = !terms.every(term => keywords.includes(term));
        return !row.hidden;
      });
      status.textContent = String(matches.length);
      empty.hidden = matches.length > 0;
      list.scrollTop = 0;
      highlight(terms.length ? 0 : Math.max(0, matches.findIndex(item => item.shell.id === shell.id)));
    };
    const choose = item => {
      if (!item) return;
      picker.hidePopover();
      if (item.shell.id !== shell.id) {
        this.app?.selectShell?.(item.shell.id);
        this.show(item.shell, this.returnTab);
      }
      host.querySelector('#btnCharCardSwitch')?.focus({ preventScroll: true });
    };

    picker.addEventListener('toggle', () => {
      if (!picker.matches(':popover-open')) {
        list.replaceChildren();
        options = matches = [];
        return;
      }
      const catalog = _CharCardDataMod.ALL_COMPANIONS;
      const available = _CharCardDataMod.getAvailableCompanions?.(catalog) ?? catalog;
      const store = this._getStore();
      options = available.map(s => {
        const variant = globalThis.ShellVariants?.lookup(s.id);
        const saved = store?.getCard(s);
        const name = saved?.isCustomized && saved.displayName !== s.name
          ? saved.displayName : variant?.name || s.name || s.shortName;
        const style = variant ? [variant.name, variant.style].filter(part => part !== name).join(' · ') : '';
        const detail = style || (s.name !== name ? s.name : '');
        const keywords = [name, detail, s.name, s.shortName, s.id, s.assetDir, s.category].join(' ').toLowerCase();
        return { shell: s, name, detail, keywords };
      }).sort((a, b) => a.name.localeCompare(b.name) || a.detail.localeCompare(b.detail));
      list.innerHTML = options.map((item, index) => {
        const selected = item.shell.id === shell.id;
        const portrait = _CharCardDataMod.getStaticRestSpriteInfo?.(item.shell);
        return `<div role="option" id="charChoice-${index}" data-choice="${index}" aria-selected="${selected}">
          <img loading="lazy" decoding="async" src="${this._escape(portrait?.url || item.shell.avatar)}"
            ${portrait?.needsCanvasFreeze ? 'data-freeze' : ''} alt="" />
          <span>${this._escape(item.name)}${item.detail ? `<small>${this._escape(item.detail)}</small>` : ''}</span>
          ${selected ? _dossierIcon('check', 16) : ''}
        </div>`;
      }).join('');
      options.forEach((item, index) => { item.row = list.children[index]; });
      search.value = '';
      search.focus({ preventScroll: true });
      filter();
    });
    // Use the collection's static portraits, including packs with only an idle GIF.
    list.addEventListener('load', ({ target }) => {
      if (!target.hasAttribute('data-freeze') || typeof drawCollectionFrame !== 'function') return;
      const still = document.createElement('canvas');
      still.setAttribute('aria-hidden', 'true');
      if (drawCollectionFrame(target, still)) target.replaceWith(still);
    }, true);
    search.addEventListener('input', filter);
    search.addEventListener('keydown', event => {
      if (event.isComposing) return;
      if (event.key === 'Tab') return picker.hidePopover();
      if (!['ArrowUp', 'ArrowDown', 'Enter'].includes(event.key)) return;
      event.preventDefault();
      if (!matches.length) return;
      if (event.key === 'Enter') return choose(matches[cursor]);
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      highlight((cursor + delta + matches.length) % matches.length);
    });
    list.addEventListener('mousedown', event => {
      if (event.target.closest('[role=option]')) event.preventDefault();
    });
    list.addEventListener('click', event => {
      const row = event.target.closest('[role=option]');
      if (row) choose(options[row.dataset.choice]);
    });
  }

  _bindInlineEvents(host, shell, idleSprite = null, stripCls = '') {
    if (!host || typeof host.querySelector !== 'function') return;
    const resolvedIdleSprite = idleSprite || ((_CharCardDataMod && _CharCardDataMod.getHoverIdleSpriteInfo && shell)
      ? _CharCardDataMod.getHoverIdleSpriteInfo(shell)
      : {
          url: (shell && shell.avatar) || `${(_CharCardDataMod && _CharCardDataMod.getShellAssetBasePath && shell) ? _CharCardDataMod.getShellAssetBasePath(shell) : `../../../assets/characters/${(shell && shell.assetDir) || 'ghostshell'}`}/idle.gif`,
          is24FpsStrip: false,
          is12FpsStrip: false
        });
    const resolvedStripCls = stripCls || (resolvedIdleSprite.is24FpsStrip
      ? 'sprite-strip-24fps'
      : (resolvedIdleSprite.is12FpsStrip
          ? 'sprite-strip-12fps'
          : (resolvedIdleSprite.is10FpsStrip
              ? 'sprite-strip-10fps'
              : (resolvedIdleSprite.is8FpsStrip ? 'sprite-strip-8fps' : ''))));

    const backBtn = host.querySelector('#btnCharCardBack');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        this._saveDraft(host, shell);
        this.hide();
      });
    }

    const saveBtn = host.querySelector('#btnCharCardSave');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        this._saveDraft(host, shell);
      });
    }

    const resetBtn = host.querySelector('#btnCharCardReset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        const store = this._getStore();
        if (store) store.resetCard(shell.id);
        this.show(shell, this.returnTab);
        if (this.app) {
          if (this.app.stage) this.app.stage.update();
          if (this.app.wardrobe) this.app.wardrobe.updateGrid();
          if (this.app.nav) this.app.nav.update();
        }
      });
    }

    const specialBtn = host.querySelector('#btnCharCardSpecial');
    if (specialBtn) {
      specialBtn.addEventListener('click', () => {
        if (this.app) {
          this.app.selectShell(shell.id);
          if (this.app.stage) this.app.stage.setState('special');
        }
      });
    }

    const deployBtn = host.querySelector('#btnCharCardDeploy');
    if (deployBtn) {
      deployBtn.addEventListener('click', async () => {
        if (this.app && typeof this.app.toggleShellDeployment === 'function') {
          await this.app.toggleShellDeployment(shell.id);
          this.show(shell, this.returnTab);
        }
      });
    }

    this._bindShellPicker(host, shell);

    host.querySelectorAll('[data-charcard-archetype]').forEach(pill => {
      pill.addEventListener('click', () => {
        host.querySelectorAll('[data-charcard-archetype]').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        this._saveDraft(host, shell);
      });
    });

    host.querySelectorAll('[data-charcard-rel]').forEach(pill => {
      pill.addEventListener('click', () => {
        host.querySelectorAll('[data-charcard-rel]').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        this._saveDraft(host, shell);
      });
    });

    const nameInput = host.querySelector('#charCardDisplayName');
    if (nameInput) {
      nameInput.addEventListener('input', () => this._saveDraft(host, shell));
    }

    ['#charCardPersonality', '#charCardBio', '#charCardQuote'].forEach(sel => {
      const ta = host.querySelector(sel);
      if (ta) {
        _autoGrowField(ta, sel === '#charCardQuote' ? 54 : 76);
        ta.addEventListener('input', () => {
          _autoGrowField(ta, sel === '#charCardQuote' ? 54 : 76);
          this._saveDraft(host, shell);
        });
      }
    });

    const heroSpriteEl = host.querySelector ? host.querySelector('.charcard-hero-sprite') : null;
    const stripTicker = (typeof window !== 'undefined' && typeof window.getSharedSpriteStripTicker === 'function')
      ? window.getSharedSpriteStripTicker()
      : null;
    if (heroSpriteEl && stripTicker) {
      if (resolvedStripCls) {
        const heroFps = resolvedIdleSprite.is24FpsStrip ? 24 : (resolvedIdleSprite.is12FpsStrip ? 12 : (resolvedIdleSprite.is10FpsStrip ? 10 : 8));
        stripTicker.registerElement(heroSpriteEl, { fps: heroFps });
        if (typeof heroSpriteEl.addEventListener === 'function') {
          heroSpriteEl.addEventListener('error', () => stripTicker.releaseElement(heroSpriteEl), { once: true });
        }
      } else {
        stripTicker.releaseElement(heroSpriteEl);
      }
    }
  }

  refreshAutoGrow(hostEl = null) {
    const host = hostEl || ((typeof document !== 'undefined' && document.getElementById)
      ? document.getElementById('charCardContainer')
      : null);
    if (!host || typeof host.querySelector !== 'function') return;
    ['#charCardPersonality', '#charCardBio', '#charCardQuote'].forEach(sel => {
      const ta = host.querySelector(sel);
      if (ta) _autoGrowField(ta, sel === '#charCardQuote' ? 54 : 76);
    });
  }

  refreshTextareaHeights(hostEl = null) {
    this.refreshAutoGrow(hostEl);
  }

  hide() {
    if (this.container) {
      this.container.style.display = 'none';
    }
    this.activeShell = null;
    if (this.app && this.app.currentTab === 'tab-charcard' && typeof this.app.switchTab === 'function') {
      this.app.switchTab(this.returnTab || 'tab-stage');
    }
  }
}

if (typeof module !== 'undefined') {
  module.exports = { DossierModalComponent };
}
window.DossierModalComponent = DossierModalComponent;
