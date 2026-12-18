/**
 * PermissionGate — Per-Modality Consent State Machine, Privacy Shutter & Window Redaction
 *
 * Shared across Electron Main Process (`main.js`) and Renderer (`overlay_app.js` / `app.js`).
 * Enforces explicit permission states per sensory modality and blocks capture when
 * Privacy Shutter is active or a sensitive foreground window title is detected.
 */

const PermissionState = Object.freeze({
  UNASKED: 'UNASKED',
  IMPLICIT_USER_INTENT: 'IMPLICIT_USER_INTENT',
  SESSION_ONLY: 'SESSION_ONLY',
  GRANTED: 'GRANTED',
  DENIED: 'DENIED'
});

const PermissionDenialCode = Object.freeze({
  OK: 'OK',
  PRIVACY_SHIELD_ACTIVE: 'PRIVACY_SHIELD_ACTIVE',
  PRIVACY_SHIELD_PAUSED: 'PRIVACY_SHIELD_ACTIVE',
  SENSITIVE_WINDOW_REDACTED: 'SENSITIVE_WINDOW_REDACTED',
  SENSITIVE_WINDOW_BLOCKED: 'SENSITIVE_WINDOW_REDACTED',
  PERMISSION_DENIED: 'PERMISSION_DENIED',
  CONSENT_REQUIRED: 'CONSENT_REQUIRED',
  PERMISSION_REQUIRED: 'CONSENT_REQUIRED',
  UNKNOWN_MODALITY: 'UNKNOWN_MODALITY'
});

const DEFAULT_SENSITIVE_WINDOW_KEYWORDS = Object.freeze([
  '1password',
  'bitwarden',
  'keepass',
  'lastpass',
  'dashlane',
  'incognito',
  'inprivate',
  'private browsing',
  'tor browser',
  'seed phrase',
  'metamask'
]);

const DEFAULT_MODALITY_PERMISSIONS = Object.freeze({
  attachment: PermissionState.IMPLICIT_USER_INTENT,
  screenshot: PermissionState.IMPLICIT_USER_INTENT, // Clean default allows explicit user Vision Scan; background auto-capture requires session/explicit grant
  video: PermissionState.UNASKED,
  liveshare: PermissionState.UNASKED
});

class PermissionGateError extends Error {
  constructor(code, message, modalityId = null) {
    super(message);
    this.name = 'PermissionGateError';
    this.code = code;
    this.modalityId = modalityId;
  }
}

class PermissionGate {
  constructor(options = {}) {
    this._permissions = new Map();
    this._listeners = new Map();
    this.privacyShieldPaused = Boolean(options.privacyShieldPaused);

    const initialKeywords = Array.isArray(options.sensitiveKeywords)
      ? options.sensitiveKeywords
      : DEFAULT_SENSITIVE_WINDOW_KEYWORDS;
    this._sensitiveKeywords = new Set(
      initialKeywords.map((k) => String(k || '').trim().toLowerCase()).filter(Boolean)
    );

    const defaults = Object.assign({}, DEFAULT_MODALITY_PERMISSIONS, options.initialPermissions || {});
    for (const [modId, state] of Object.entries(defaults)) {
      this._permissions.set(modId, state);
    }
  }

  registerModalityPermission(modalityId, initialState = PermissionState.UNASKED) {
    if (!modalityId || typeof modalityId !== 'string') {
      throw new PermissionGateError('INVALID_MODALITY', 'modalityId must be a non-empty string');
    }
    if (!this._permissions.has(modalityId)) {
      this._permissions.set(modalityId, initialState);
    }
    return this._permissions.get(modalityId);
  }

  getPermission(modalityId) {
    return this._permissions.get(modalityId) || PermissionState.UNASKED;
  }

  setPermission(modalityId, state) {
    if (!modalityId || typeof modalityId !== 'string') {
      throw new PermissionGateError('INVALID_MODALITY', 'modalityId must be a non-empty string');
    }
    const validStates = Object.values(PermissionState);
    if (!validStates.includes(state)) {
      throw new PermissionGateError('INVALID_PERMISSION_STATE', `Unsupported permission state: ${state}`, modalityId);
    }
    this._permissions.set(modalityId, state);
    this._emit({ type: 'PERMISSION_UPDATED', modalityId, state });
    return state;
  }

  revokePermission(modalityId) {
    return this.setPermission(modalityId, PermissionState.DENIED);
  }

  setPrivacyShieldPaused(paused) {
    const next = Boolean(paused);
    if (this.privacyShieldPaused === next) return next;
    this.privacyShieldPaused = next;
    this._emit({ type: 'PRIVACY_SHIELD_CHANGED', paused: next });
    return next;
  }

  setPrivacyShield(paused) {
    return this.setPrivacyShieldPaused(paused);
  }

  addSensitiveKeyword(keyword) {
    const norm = String(keyword || '').trim().toLowerCase();
    if (!norm) return false;
    this._sensitiveKeywords.add(norm);
    return true;
  }

  removeSensitiveKeyword(keyword) {
    const norm = String(keyword || '').trim().toLowerCase();
    return this._sensitiveKeywords.delete(norm);
  }

  listSensitiveKeywords() {
    return Array.from(this._sensitiveKeywords.values());
  }

  isWindowTitleSensitive(windowTitle) {
    if (!windowTitle || typeof windowTitle !== 'string') return false;
    const lower = windowTitle.toLowerCase();
    for (const kw of this._sensitiveKeywords.values()) {
      if (kw && lower.includes(kw)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Evaluates whether a sensory modality is permitted to capture right now.
   *
   * @param {string} modalityId
   * @param {Object} [context]
   * @param {string} [context.activeWindowTitle]
   * @param {boolean} [context.userInitiated] Explicit user click (e.g. Vision button or Attach)
   */
  evaluateAccess(modalityId, context = {}) {
    if (!modalityId || typeof modalityId !== 'string') {
      return {
        allowed: false,
        state: PermissionState.DENIED,
        code: PermissionDenialCode.UNKNOWN_MODALITY,
        message: 'Unknown sensory modality.'
      };
    }

    const isAttachment = modalityId === 'attachment';

    // 1. Global Privacy Shutter pauses all screen/ambient capture (explicit user file drops remain allowed unless denied)
    if (this.privacyShieldPaused && !isAttachment) {
      return {
        allowed: false,
        state: this.getPermission(modalityId),
        code: PermissionDenialCode.PRIVACY_SHIELD_ACTIVE,
        message: 'Privacy Shutter is active; screen perception is paused.'
      };
    }

    // 2. Sensitive window auto-redaction
    if (!isAttachment && context.activeWindowTitle && this.isWindowTitleSensitive(context.activeWindowTitle)) {
      return {
        allowed: false,
        state: this.getPermission(modalityId),
        code: PermissionDenialCode.SENSITIVE_WINDOW_REDACTED,
        message: 'Sensitive foreground window detected; capture automatically paused.'
      };
    }

    const state = this.getPermission(modalityId);
    if (state === PermissionState.DENIED) {
      return {
        allowed: false,
        state,
        code: PermissionDenialCode.PERMISSION_DENIED,
        message: `Permission for '${modalityId}' has been denied.`
      };
    }

    if (state === PermissionState.IMPLICIT_USER_INTENT) {
      if (isAttachment || Boolean(context.userInitiated)) {
        return {
          allowed: true,
          state,
          code: PermissionDenialCode.OK,
          message: 'Explicit user intent permitted.'
        };
      }
      return {
        allowed: false,
        state,
        code: PermissionDenialCode.CONSENT_REQUIRED,
        message: `Unprompted background capture for '${modalityId}' requires explicit session or permanent permission.`
      };
    }

    if (state === PermissionState.UNASKED) {
      if (Boolean(context.userInitiated)) {
        return {
          allowed: true,
          state,
          code: PermissionDenialCode.OK,
          message: 'One-shot explicit user action permitted.'
        };
      }
      return {
        allowed: false,
        state,
        code: PermissionDenialCode.CONSENT_REQUIRED,
        message: `Explicit consent is required before enabling '${modalityId}'.`
      };
    }

    return {
      allowed: true,
      state,
      code: PermissionDenialCode.OK,
      message: 'Access permitted.'
    };
  }

  /**
   * Clears `SESSION_ONLY` permissions on session teardown so continuous modes (`liveshare`)
   * never resume silently across restarts without fresh session intent.
   */
  clearSessionGrants() {
    for (const [modId, state] of this._permissions.entries()) {
      if (state === PermissionState.SESSION_ONLY) {
        this._permissions.set(modId, PermissionState.UNASKED);
      }
    }
  }

  toPersistedObject() {
    const out = {};
    for (const [modId, state] of this._permissions.entries()) {
      // Never persist SESSION_ONLY as permanent GRANTED across app restarts
      out[modId] = state === PermissionState.SESSION_ONLY ? PermissionState.UNASKED : state;
    }
    return {
      privacyShieldPaused: this.privacyShieldPaused,
      permissions: out,
      sensitiveKeywords: this.listSensitiveKeywords()
    };
  }

  getSnapshot() {
    const perms = {};
    for (const [modId, state] of this._permissions.entries()) {
      perms[modId] = state;
    }
    return {
      privacyShieldPaused: this.privacyShieldPaused,
      permissions: perms,
      sensitiveKeywords: this.listSensitiveKeywords()
    };
  }

  hydrate(persisted) {
    if (!persisted || typeof persisted !== 'object') return;
    if (persisted.privacyShieldPaused !== undefined) {
      this.privacyShieldPaused = Boolean(persisted.privacyShieldPaused);
    }
    const incomingPerms = (persisted.permissions && typeof persisted.permissions === 'object')
      ? persisted.permissions
      : ((persisted.grants && typeof persisted.grants === 'object') ? persisted.grants : null);
    if (incomingPerms) {
      for (const [modId, st] of Object.entries(incomingPerms)) {
        if (Object.values(PermissionState).includes(st)) {
          this._permissions.set(modId, st);
        }
      }
    }
    if (Array.isArray(persisted.sensitiveKeywords) && persisted.sensitiveKeywords.length > 0) {
      this._sensitiveKeywords = new Set(
        persisted.sensitiveKeywords.map((k) => String(k || '').trim().toLowerCase()).filter(Boolean)
      );
    }
  }

  onChange(id, cb) {
    if (!id || typeof cb !== 'function') return false;
    this._listeners.set(id, cb);
    return true;
  }

  offChange(id) {
    return this._listeners.delete(id);
  }

  _emit(evt) {
    for (const cb of this._listeners.values()) {
      try {
        cb(evt, this);
      } catch (_) {}
    }
  }
}

if (typeof window !== 'undefined') {
  window.PermissionState = PermissionState;
  window.PermissionDenialCode = PermissionDenialCode;
  window.PermissionGate = PermissionGate;
  window.PermissionGateError = PermissionGateError;
  window.PermissionGateLib = { PermissionState, PermissionDenialCode, PermissionGate, PermissionGateError };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    PermissionState,
    PermissionDenialCode,
    DEFAULT_SENSITIVE_WINDOW_KEYWORDS,
    DEFAULT_MODALITY_PERMISSIONS,
    PermissionGate,
    PermissionGateError
  };
}
