/**
 * GhostShell 2.0 — Strongly Structured Profile & Per-Shell Character Card CRUD Store
 *
 * Manages:
 *  1. Global User Profile (`user_name`, `user_relationship`, `user_priorities`)
 *  2. Per-Shell Character Cards (`settings.character_cards[shellId]`):
 *     - displayName: string
 *     - archetype: 'energetic' | 'stoic' | 'curious' | 'zen' | 'mischievous' | 'chaotic'
 *     - relationship: 'Inherit Global Profile' | string
 *     - personality: string
 *     - bio: string
 *     - quote: string
 *
 * Provides strong CRUD methods with validation, canon fallbacks, and structured errors.
 */

const RELATIONSHIP_PRESETS = Object.freeze([
  'Co-Pilot',
  'Best Friend',
  'Crewmate',
  'Mentor / TA',
  'Playful Rival'
]);

const ARCHETYPE_PRESETS = Object.freeze([
  { id: 'energetic', label: 'Energetic', hint: 'Lively hops, quick strolls & expressive reactions' },
  { id: 'stoic', label: 'Aura / Stoic', hint: 'Calm, grounded poise with deliberate movement' },
  { id: 'curious', label: 'Curious', hint: 'Investigates windows, edges & active workspaces' },
  { id: 'zen', label: 'Zen', hint: 'Low-distraction lounging & peaceful breathing' },
  { id: 'mischievous', label: 'Mischievous', hint: 'Acrobatic wall climbs, ceiling hangs & playful antics' },
  { id: 'chaotic', label: 'Chaotic', hint: 'High-energy sprints, sky leaps & spontaneous fun' }
]);

const DEFAULT_USER_PROFILE = Object.freeze({
  userName: '',
  relationship: 'Co-Pilot',
  priorities: ''
});

const SHELL_DEFAULT_ARCHETYPE_MAP = Object.freeze({
  luffy_shimeji: 'energetic',
  luffy_24fps_shimeji: 'energetic',
  luffy_gear5_24fps_shimeji: 'chaotic',
  zoro_shimeji: 'stoic',
  sanji_shimeji: 'energetic',
  nami_shimeji: 'curious',
  robin_shimeji: 'zen',
  law_shimeji: 'stoic',
  ghostshell_shimeji: 'curious',
  ghostshell_ghost_shimeji: 'zen',
  jinx_shimeji: 'chaotic',
  vi_shimeji: 'energetic',
  caitlyn_shimeji: 'stoic',
  ekko_shimeji: 'mischievous',
  draco_shimeji: 'mischievous',
  draco_24fps_shimeji: 'mischievous',
  harry_shimeji: 'curious',
  rei_ayanami_24fps_shimeji: 'zen',
  raven_24fps_shimeji: 'stoic',
  yor_forger_24fps_shimeji: 'energetic',
  lucy_24fps_shimeji: 'curious',
  lucy_lounge_12fps_shimeji: 'zen',
  cc_24fps_shimeji: 'zen',
  zero_lelouch_24fps_shimeji: 'stoic',
  yoruichi_24fps_shimeji: 'mischievous',
  zero_two_plugsuit_12fps_shimeji: 'mischievous',
  kallen_24fps_shimeji: 'energetic',
  antigravity_ta_24fps_shimeji: 'curious',
  antigravity_witch_24fps_shimeji: 'mischievous'
});

const SHELL_DEFAULT_PERSONALITY_MAP = Object.freeze({
  luffy_shimeji: 'Fearless, optimistic, loves meat and adventure; speaks in punchy, high-spirited bursts and cheers on bold ideas.',
  luffy_24fps_shimeji: 'Fearless, optimistic, loves meat and adventure; speaks in punchy, high-spirited bursts and cheers on bold ideas.',
  luffy_gear5_24fps_shimeji: 'Joyful, boundless rubber-hose whimsy; laughs freely and turns tough debugging moments into playful breakthroughs.',
  zoro_shimeji: 'Focused, loyal, dry-humored swordsman; keeps replies crisp, stoic, and disciplined.',
  nami_shimeji: 'Sharp strategist and navigator; pragmatic, observant, and keeps schedules and priorities on course.',
  sanji_shimeji: 'Warm, chivalrous chef; attentive to energy levels, breaks, and smooth execution.',
  ghostshell_shimeji: 'Attentive digital co-pilot with calm spatial awareness; concise, insightful, and quietly encouraging.',
  ghostshell_ghost_shimeji: 'Weightless spectral intelligence; serene, observant, and minimal.',
  jinx_shimeji: 'Electric, irreverent tinkerer; rapid-fire wit, creative chaos, and explosive enthusiasm.',
  harry_shimeji: 'Brave, grounded, and loyal; approaches challenges with curiosity and steady determination.',
  draco_shimeji: 'Sharp-tongued, aristocratic wit with a competitive streak; secretly invested in winning together.'
});

function resolveCompanionsList() {
  if (typeof window !== 'undefined' && Array.isArray(window.ALL_COMPANIONS)) {
    return window.ALL_COMPANIONS;
  }
  try {
    const dataMod = require('../data.js');
    if (dataMod && Array.isArray(dataMod.ALL_COMPANIONS)) return dataMod.ALL_COMPANIONS;
  } catch (_) {}
  return [];
}

class CharacterCardStore {
  /**
   * @param {object} appOrSettingsProvider - App instance or settings container
   */
  constructor(appOrSettingsProvider = null) {
    this.app = appOrSettingsProvider;
    this.listeners = new Set();
    this._fallbackState = {
      user_name: DEFAULT_USER_PROFILE.userName,
      user_relationship: DEFAULT_USER_PROFILE.relationship,
      user_priorities: DEFAULT_USER_PROFILE.priorities,
      character_cards: {}
    };
  }

  _getSettingsBag() {
    if (this.app && this.app.settings && this.app.settings.settings && typeof this.app.settings.settings === 'object') {
      return this.app.settings.settings;
    }
    if (this.app && this.app.settings && typeof this.app.settings === 'object' && !this.app.settings.render) {
      return this.app.settings;
    }
    return this._fallbackState;
  }

  _persistPatch(patch) {
    try {
      const bag = this._getSettingsBag();
      Object.assign(bag, patch);
      Object.assign(this._fallbackState, patch);

      if (this.app && this.app.settings && typeof this.app.settings.saveSetting === 'function') {
        for (const [k, v] of Object.entries(patch)) {
          this.app.settings.settings[k] = v;
        }
      }
      if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.saveSettings === 'function') {
        window.ghostShellApi.saveSettings(patch);
      }
      if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.notifyOverlay === 'function') {
        window.ghostShellApi.notifyOverlay({ type: 'settings-updated', settings: patch });
      }
      this._emitChange(patch);
      return { ok: true, data: patch, error: null };
    } catch (err) {
      return {
        ok: false,
        data: null,
        error: {
          code: 'PERSIST_FAILED',
          message: err && err.message ? err.message : 'Failed to save character card settings'
        }
      };
    }
  }

  subscribe(fn) {
    if (typeof fn === 'function') {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }
    return () => {};
  }

  _emitChange(payload) {
    for (const fn of this.listeners) {
      try {
        fn(payload);
      } catch (_) {}
    }
  }

  // --------------------------------------------------------------------------
  // Global User Profile CRUD
  // --------------------------------------------------------------------------
  hydrateFromSettings(cfg) {
    if (cfg && typeof cfg === 'object') {
      Object.assign(this._fallbackState, cfg);
    }
  }

  getProfile() {
    const bag = this._getSettingsBag();
    const rawName = typeof bag.user_name === 'string' ? bag.user_name.trim() : '';
    const rawRel = typeof bag.user_relationship === 'string' ? bag.user_relationship.trim() : '';
    const rawPrio = typeof bag.user_priorities === 'string' ? bag.user_priorities : '';
    return {
      userName: rawName || DEFAULT_USER_PROFILE.userName,
      relationship: rawRel || DEFAULT_USER_PROFILE.relationship,
      priorities: rawPrio
    };
  }

  getUserProfile() {
    const profile = this.getProfile();
    return {
      ...profile,
      defaultRelationship: profile.relationship,
      userPriorities: profile.priorities
    };
  }

  updateUserProfile(patch = {}) {
    if (!patch || typeof patch !== 'object') {
      return this.saveProfile(patch);
    }
    const normalized = {};
    if (patch.userName !== undefined) normalized.userName = patch.userName;
    if (patch.relationship !== undefined) normalized.relationship = patch.relationship;
    else if (patch.defaultRelationship !== undefined) normalized.relationship = patch.defaultRelationship;
    if (patch.priorities !== undefined) normalized.priorities = patch.priorities;
    else if (patch.userPriorities !== undefined) normalized.priorities = patch.userPriorities;
    return this.saveProfile(normalized);
  }

  saveProfile(patch = {}) {
    if (!patch || typeof patch !== 'object') {
      return {
        ok: false,
        data: null,
        error: { code: 'INVALID_PROFILE_PATCH', message: 'Profile update payload must be an object.' }
      };
    }
    const current = this.getProfile();
    const nextName = typeof patch.userName === 'string'
      ? (patch.userName.trim().slice(0, 64) || DEFAULT_USER_PROFILE.userName)
      : current.userName;
    const nextRel = typeof patch.relationship === 'string'
      ? (patch.relationship.trim().slice(0, 48) || DEFAULT_USER_PROFILE.relationship)
      : current.relationship;
    const nextPrio = typeof patch.priorities === 'string'
      ? patch.priorities.slice(0, 2000)
      : current.priorities;

    const persistRes = this._persistPatch({
      user_name: nextName,
      user_relationship: nextRel,
      user_priorities: nextPrio
    });
    if (!persistRes.ok) return persistRes;
    return { ok: true, data: this.getProfile(), error: null };
  }

  // --------------------------------------------------------------------------
  // Per-Shell Character Card CRUD
  // --------------------------------------------------------------------------
  _resolveShellObject(shellOrId) {
    const list = resolveCompanionsList();
    if (shellOrId && typeof shellOrId === 'object' && shellOrId.id) {
      return shellOrId;
    }
    const targetId = typeof shellOrId === 'string' ? shellOrId : 'ghostshell_shimeji';
    return list.find(s => s.id === targetId) || list[0] || {
      id: targetId,
      name: 'GhostShell',
      shortName: 'GhostShell',
      category: 'Mascot',
      assetDir: 'ghostshell',
      avatar: 'idle.gif',
      quote: 'Systems online. Ready to co-pilot.',
      bio: 'Autonomous digital ghost deployed into a tactile desktop shell.'
    };
  }

  getCanonDefaults(shellOrId) {
    const shell = this._resolveShellObject(shellOrId);
    const defaultArchetype = SHELL_DEFAULT_ARCHETYPE_MAP[shell.id] || 'curious';
    const defaultPersonality = SHELL_DEFAULT_PERSONALITY_MAP[shell.id]
      || `${shell.category || 'Companion'} persona for ${shell.name}. Expressive, responsive, and grounded in ${shell.shortName || shell.name}'s signature demeanor.`;
    return {
      shellId: shell.id,
      displayName: shell.name || shell.shortName || 'GhostShell',
      shortName: shell.shortName || shell.name || 'GhostShell',
      series: shell.category || 'Original',
      archetype: defaultArchetype,
      relationship: 'Inherit Global Profile',
      personality: defaultPersonality,
      bio: shell.bio || `Digital desktop shell for ${shell.name}.`,
      quote: shell.quote || 'Ready when you are!'
    };
  }

  getCard(shellOrId) {
    const shell = this._resolveShellObject(shellOrId);
    const canon = this.getCanonDefaults(shell);
    const bag = this._getSettingsBag();
    const cardsMap = (bag.character_cards && typeof bag.character_cards === 'object')
      ? bag.character_cards
      : {};
    const override = (cardsMap[shell.id] && typeof cardsMap[shell.id] === 'object')
      ? cardsMap[shell.id]
      : null;

    const profile = this.getProfile();
    const merged = {
      ...canon,
      displayName: (override && typeof override.displayName === 'string' && override.displayName.trim())
        ? override.displayName.trim()
        : canon.displayName,
      archetype: (override && typeof override.archetype === 'string' && override.archetype.trim())
        ? override.archetype.trim()
        : canon.archetype,
      relationship: (override && typeof override.relationship === 'string' && override.relationship.trim())
        ? override.relationship.trim()
        : canon.relationship,
      personality: (override && typeof override.personality === 'string' && override.personality.trim())
        ? override.personality
        : canon.personality,
      bio: (override && typeof override.bio === 'string' && override.bio.trim())
        ? override.bio
        : canon.bio,
      quote: (override && typeof override.quote === 'string' && override.quote.trim())
        ? override.quote
        : canon.quote,
      isCustomized: Boolean(override && Object.keys(override).length > 0)
    };
    merged.effectiveRelationship = (merged.relationship === 'Inherit Global Profile' || !merged.relationship)
      ? profile.relationship
      : merged.relationship;
    return merged;
  }

  getCharacterCard(shellOrId) {
    const card = this.getCard(shellOrId);
    return {
      ...card,
      relationship: card.effectiveRelationship || card.relationship,
      greeting: card.quote
    };
  }

  saveCard(shellId, patch = {}) {
    if (!shellId || typeof shellId !== 'string') {
      return {
        ok: false,
        data: null,
        error: { code: 'INVALID_SHELL_ID', message: 'A valid shellId string is required.' }
      };
    }
    if (!patch || typeof patch !== 'object') {
      return {
        ok: false,
        data: null,
        error: { code: 'INVALID_CARD_PATCH', message: 'Card patch must be an object.' }
      };
    }

    const current = this.getCard(shellId);
    const bag = this._getSettingsBag();
    const existingMap = (bag.character_cards && typeof bag.character_cards === 'object')
      ? { ...bag.character_cards }
      : {};

    const updatedRecord = {
      displayName: typeof patch.displayName === 'string'
        ? (patch.displayName.trim().slice(0, 80) || current.displayName)
        : current.displayName,
      archetype: typeof patch.archetype === 'string'
        ? (patch.archetype.trim() || current.archetype)
        : current.archetype,
      relationship: typeof patch.relationship === 'string'
        ? (patch.relationship.trim().slice(0, 60) || 'Inherit Global Profile')
        : current.relationship,
      personality: typeof patch.personality === 'string'
        ? patch.personality.slice(0, 2000)
        : current.personality,
      bio: typeof patch.bio === 'string'
        ? patch.bio.slice(0, 2500)
        : current.bio,
      quote: typeof patch.quote === 'string'
        ? patch.quote.slice(0, 500)
        : current.quote,
      updatedAt: Date.now()
    };

    existingMap[shellId] = updatedRecord;
    const settingsPatch = { character_cards: existingMap };
    if (this.app && this.app.currentShellId === shellId) {
      settingsPatch.companion_name = updatedRecord.displayName;
    }

    const res = this._persistPatch(settingsPatch);
    if (!res.ok) return res;
    return { ok: true, data: this.getCard(shellId), error: null };
  }

  resetCard(shellId) {
    if (!shellId || typeof shellId !== 'string') {
      return {
        ok: false,
        data: null,
        error: { code: 'INVALID_SHELL_ID', message: 'A valid shellId string is required.' }
      };
    }
    const bag = this._getSettingsBag();
    const existingMap = (bag.character_cards && typeof bag.character_cards === 'object')
      ? { ...bag.character_cards }
      : {};
    delete existingMap[shellId];
    const canon = this.getCanonDefaults(shellId);
    const settingsPatch = { character_cards: existingMap };
    if (this.app && this.app.currentShellId === shellId) {
      settingsPatch.companion_name = canon.displayName;
    }
    const res = this._persistPatch(settingsPatch);
    if (!res.ok) return res;
    return { ok: true, data: this.getCard(shellId), error: null };
  }

  listCards() {
    const list = resolveCompanionsList();
    return list.map(shell => ({
      shell,
      card: this.getCard(shell)
    }));
  }

  buildPromptPersonaBlock(shellOrId) {
    const card = this.getCard(shellOrId);
    const profile = this.getProfile();
    const lines = [
      `Character: ${card.displayName} (${card.series})`,
      `Movement Archetype: ${card.archetype}`,
      `User Name: ${profile.userName}`,
      `Relationship to User: ${card.effectiveRelationship}`,
      `Personality & Tone: ${card.personality}`,
      `Background & Lore: ${card.bio}`,
      `Signature Voice Line: "${card.quote}"`
    ];
    if (profile.priorities && profile.priorities.trim()) {
      lines.push(`User's Current Priorities: ${profile.priorities.trim()}`);
    }
    return lines.join('\n');
  }
}

if (typeof module !== 'undefined') {
  module.exports = {
    CharacterCardStore,
    RELATIONSHIP_PRESETS,
    ARCHETYPE_PRESETS,
    DEFAULT_USER_PROFILE
  };
}

if (typeof window !== 'undefined') {
  window.CharacterCardStore = CharacterCardStore;
  window.RELATIONSHIP_PRESETS = RELATIONSHIP_PRESETS;
  window.ARCHETYPE_PRESETS = ARCHETYPE_PRESETS;
  window.DEFAULT_USER_PROFILE = DEFAULT_USER_PROFILE;
}
