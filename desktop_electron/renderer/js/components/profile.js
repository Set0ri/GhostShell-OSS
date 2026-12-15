/**
 * GhostShell 2.0 — Pure Single-Column `Profile` Workspace (`ProfileComponent`)
 *
 * Strictly zero 2-column layouts, zero borders, and zero embedded `<textarea>` scrollbars.
 * Manages:
 *  1. `Your Name or Callsign` (`user_name` — live-updates Left Rail Presence Capsule)
 *  2. `Default Relationship to You` (`user_relationship` — Co-Pilot, Best Friend, Crewmate, Mentor / TA, Playful Rival)
 *  3. `Current Projects & Priorities` (`user_priorities` — auto-expanding zero-scrollbar `<textarea>`)
 *  4. `Shell Character Cards` — clean single-column list of every shell with quick search & `Edit Card` button
 */

const _ProfileStoreMod = (typeof CharacterCardStore !== 'undefined')
  ? { CharacterCardStore, RELATIONSHIP_PRESETS }
  : (typeof require !== 'undefined' ? require('../core/character_card_store.js') : { RELATIONSHIP_PRESETS: ['Co-Pilot', 'Best Friend', 'Crewmate', 'Mentor / TA', 'Playful Rival'] });

const _ProfileDataMod = (typeof ALL_COMPANIONS !== 'undefined')
  ? {
      ALL_COMPANIONS,
      getAvailableCompanions: typeof getAvailableCompanions === 'function' ? getAvailableCompanions : null,
      getStaticRestSpriteInfo: typeof getStaticRestSpriteInfo === 'function' ? getStaticRestSpriteInfo : null
    }
  : (typeof require !== 'undefined' ? require('../data.js') : { ALL_COMPANIONS: [] });

function autoExpandTextarea(el, minHeight = 52) {
  if (!el || !el.style) return;
  el.style.overflow = 'hidden';
  el.style.resize = 'none';
  el.style.height = 'auto';
  const targetH = Math.max(minHeight, el.scrollHeight || minHeight);
  el.style.height = `${targetH}px`;
}

class ProfileComponent {
  constructor(app) {
    this.app = app;
    this.container = (typeof document !== 'undefined' && document.getElementById)
      ? document.getElementById('profileContainer')
      : null;
    this.cardSearchQuery = '';
    this.statusToastTimer = null;
  }

  _getStore() {
    if (this.app && this.app.cardStore) return this.app.cardStore;
    if (_ProfileStoreMod.CharacterCardStore) {
      this._localStore = this._localStore || new _ProfileStoreMod.CharacterCardStore(this.app);
      return this._localStore;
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

  render() {
    if (!this.container) return;
    const store = this._getStore();
    const profile = store ? store.getProfile() : { userName: '', relationship: 'Co-Pilot', priorities: '' };
    const presets = _ProfileStoreMod.RELATIONSHIP_PRESETS || ['Co-Pilot', 'Best Friend', 'Crewmate', 'Mentor / TA', 'Playful Rival'];

    this.container.innerHTML = `
      <div class="single-col-stack" id="profileScrollStack">
        <div class="workspace-page-header">
          <div class="workspace-page-titles">
            <h1 class="workspace-main-title">Profile</h1>
            <p class="workspace-sub-title">Your identity, default interpersonal bond, and per-shell Character Cards.</p>
          </div>
          <span class="workspace-saved-pill" id="profileSavedBadge" aria-live="polite">Synced</span>
        </div>

        <!-- Card 1: Your Name or Callsign -->
        <section class="single-col-card" id="profileNameCard">
          <div class="single-col-card-head">
            <span class="single-col-card-title">Your Name or Callsign</span>
            <span class="single-col-card-desc">How your shells address you in chat and desktop speech bubbles.</span>
          </div>
          <input
            type="text"
            class="settings-text-input full-width-input"
            id="profileUserName"
            value="${this._escape(profile.userName)}"
            placeholder="e.g. Captain"
            maxlength="64"
          />
        </section>

        <!-- Card 2: Default Relationship to You -->
        <section class="single-col-card" id="profileRelationshipCard">
          <div class="single-col-card-head">
            <span class="single-col-card-title">Default Relationship to You</span>
            <span class="single-col-card-desc">Sets the default interpersonal tone across every deployed shell unless overridden in its Character Card.</span>
          </div>
          <div class="single-col-pills-wrap" id="profileRelPills">
            ${presets.map(rel => `
              <button
                type="button"
                class="choice-pill-btn ${profile.relationship === rel ? 'active' : ''}"
                data-profile-rel="${this._escape(rel)}"
              >${this._escape(rel)}</button>
            `).join('')}
          </div>
        </section>

        <!-- Card 3: Current Projects & Priorities (Auto-Expanding Zero-Scrollbar Textarea) -->
        <section class="single-col-card" id="profilePrioritiesCard">
          <div class="single-col-card-head">
            <span class="single-col-card-title">Current Projects &amp; Priorities</span>
            <span class="single-col-card-desc">Optional context your shells keep in mind while assisting you. Expands automatically as you type.</span>
          </div>
          <textarea
            class="settings-textarea-input auto-expand-textarea"
            id="profileUserPriorities"
            rows="2"
            placeholder="e.g. Shipping GhostShell 2.0 spatial UI, deep focus mornings, concise technical feedback..."
          >${this._escape(profile.priorities)}</textarea>
        </section>

        <!-- Card 4: Single-Column Shell Character Cards Directory -->
        <section class="single-col-card" id="profileShellCardsDirectory">
          <div class="single-col-card-head-inline">
            <div class="single-col-card-head">
              <span class="single-col-card-title">Shell Character Cards</span>
              <span class="single-col-card-desc">Customize personality, background lore, archetype, and greeting per shell.</span>
            </div>
            <input
              type="text"
              class="settings-text-input compact-filter-input"
              id="profileShellSearch"
              placeholder="Filter shells..."
              value="${this._escape(this.cardSearchQuery)}"
            />
          </div>

          <div class="profile-shell-list" id="profileShellCardsList"></div>
        </section>
      </div>
    `;

    this._renderShellCardsList();
    this._bindEvents();
    this.refreshAutoGrow();
  }

  _renderShellCardsList() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    const listEl = document.getElementById('profileShellCardsList');
    if (!listEl) return;

    const store = this._getStore();
    const rawCompanions = (_ProfileDataMod.ALL_COMPANIONS || []);
    const isLiveBrowserWindow = (typeof window !== 'undefined' && window.location && (window.location.protocol === 'file:' || window.location.protocol === 'http:') && !window.__TEST_MODE__);
    const companions = (isLiveBrowserWindow && typeof _ProfileDataMod.getAvailableCompanions === 'function')
      ? _ProfileDataMod.getAvailableCompanions(rawCompanions)
      : rawCompanions;
    const q = (this.cardSearchQuery || '').trim().toLowerCase();

    const filtered = companions.filter(s => {
      if (!q) return true;
      const card = store ? store.getCard(s) : { displayName: s.name, series: s.category };
      return (
        (card.displayName || '').toLowerCase().includes(q) ||
        (s.shortName || '').toLowerCase().includes(q) ||
        (s.category || '').toLowerCase().includes(q)
      );
    });

    const getRest = _ProfileDataMod.getStaticRestSpriteInfo || ((s) => ({
      url: s.avatar || `../../assets/characters/${s.assetDir || 'ghostshell'}/idle.gif`
    }));

    listEl.innerHTML = filtered.slice(0, 24).map(shell => {
      const card = store ? store.getCard(shell) : {
        displayName: shell.name,
        series: shell.category,
        archetype: 'curious',
        effectiveRelationship: 'Co-Pilot',
        isCustomized: false
      };
      const rest = getRest(shell);
      const isSelected = Boolean(this.app && this.app.currentShellId === shell.id);

      return `
        <div class="profile-shell-row ${isSelected ? 'active-shell-row' : ''}" data-open-charcard="${shell.id}">
          <div class="profile-shell-row-left">
            <img
              class="profile-shell-row-sprite"
              src="${rest.url}"
              data-fallback-src="../../assets/characters/ghostshell/preview.png"
              alt="${this._escape(shell.shortName || shell.name)}"
            />
            <div class="profile-shell-row-meta">
              <div class="profile-shell-row-title-line">
                <span class="profile-shell-row-name">${this._escape(card.displayName)}</span>
                ${card.isCustomized ? '<span class="charcard-custom-tag">Custom</span>' : ''}
              </div>
              <span class="profile-shell-row-sub">${this._escape(card.series)} · ${this._escape(card.effectiveRelationship)} · ${this._escape(card.archetype)}</span>
            </div>
          </div>

          <button
            type="button"
            class="profile-edit-card-btn"
            data-edit-charcard-btn="${shell.id}"
          >
            <span>Edit Card</span>
            <svg class="hud-svg-icon" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="chevronRight">
              <path fill-rule="evenodd" d="M16.28 11.47a.75.75 0 0 1 0 1.06l-7.5 7.5a.75.75 0 0 1-1.06-1.06L14.69 12 7.72 5.03a.75.75 0 0 1 1.06-1.06l7.5 7.5Z" clip-rule="evenodd"/>
            </svg>
          </button>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('[data-open-charcard]').forEach(row => {
      row.addEventListener('click', () => {
        const shellId = row.getAttribute('data-open-charcard');
        if (this.app && typeof this.app.openCharacterCard === 'function') {
          this.app.openCharacterCard(shellId, 'tab-profile');
        }
      });
    });
  }

  _flashSaved() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    const badge = document.getElementById('profileSavedBadge');
    if (!badge) return;
    badge.textContent = 'Saved ✓';
    badge.classList.add('saved-pulse');
    clearTimeout(this.statusToastTimer);
    this.statusToastTimer = setTimeout(() => {
      badge.textContent = 'Synced';
      badge.classList.remove('saved-pulse');
    }, 1400);
  }

  _bindEvents() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    const store = this._getStore();

    const nameInput = document.getElementById('profileUserName');
    if (nameInput) {
      nameInput.addEventListener('input', (e) => {
        if (store) {
          store.saveProfile({ userName: e.target.value });
        }
        if (this.app && this.app.nav) this.app.nav.update();
        if (this.app && this.app.chat && typeof this.app.chat.updateHeader === 'function') {
          this.app.chat.updateHeader();
        }
        this._flashSaved();
      });
    }

    const relWrap = document.getElementById('profileRelPills');
    if (relWrap && typeof relWrap.querySelectorAll === 'function') {
      relWrap.querySelectorAll('[data-profile-rel]').forEach(btn => {
        btn.addEventListener('click', () => {
          const rel = btn.getAttribute('data-profile-rel');
          relWrap.querySelectorAll('[data-profile-rel]').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          if (store) {
            store.saveProfile({ relationship: rel });
          }
          if (this.app && this.app.nav) this.app.nav.update();
          if (this.app && this.app.chat && typeof this.app.chat.updateHeader === 'function') {
            this.app.chat.updateHeader();
          }
          this._renderShellCardsList();
          this._flashSaved();
        });
      });
    }

    const prioArea = document.getElementById('profileUserPriorities');
    if (prioArea) {
      autoExpandTextarea(prioArea, 60);
      prioArea.addEventListener('input', (e) => {
        autoExpandTextarea(prioArea, 60);
        if (store) {
          store.saveProfile({ priorities: e.target.value });
        }
        this._flashSaved();
      });
    }

    const searchInput = document.getElementById('profileShellSearch');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.cardSearchQuery = e.target.value || '';
        this._renderShellCardsList();
      });
    }
  }

  refreshAutoGrow() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    const prioArea = document.getElementById('profileUserPriorities');
    if (prioArea) autoExpandTextarea(prioArea, 60);
  }

  update() {
    this.render();
  }
}

if (typeof module !== 'undefined') {
  module.exports = { ProfileComponent, autoExpandTextarea };
}
window.ProfileComponent = ProfileComponent;
window.autoExpandTextarea = autoExpandTextarea;
