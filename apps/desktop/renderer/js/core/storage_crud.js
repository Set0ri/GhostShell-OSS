/**
 * Resilient LocalStorage CRUD Helper with Corrupt-JSON Backup & Fallback (`storage_crud.js`)
 *
 * Provides `GhostStorageCrud` supporting `get`, `list`, `create`, `update`, `remove`, and `reset`
 * with structured `{ ok, data, error, recoveredFromFallback }` envelopes, automatic corrupt-JSON
 * backup (`<storageKey>.corrupt_backup`), and schema validation.
 */
(function (root) {
  'use strict';

  class GhostStorageCrudError extends Error {
    /**
     * @param {string} code
     * @param {string} message
     * @param {{ namespace?: string, id?: string | null, cause?: unknown }} [meta]
     */
    constructor(code, message, meta) {
      super(message);
      const m = meta || {};
      this.name = 'GhostStorageCrudError';
      this.code = String(code || 'CRUD_ERROR');
      this.namespace = String(m.namespace || 'default');
      this.id = m.id != null ? String(m.id) : null;
      this.causeMessage = m.cause instanceof Error ? m.cause.message : (m.cause != null ? String(m.cause) : null);
    }

    toEnvelope() {
      return {
        code: this.code,
        message: this.message,
        namespace: this.namespace,
        id: this.id,
        cause: this.causeMessage,
      };
    }
  }

  function createMemoryStorage() {
    const store = new Map();
    return {
      getItem(key) {
        return store.has(String(key)) ? store.get(String(key)) : null;
      },
      setItem(key, val) {
        store.set(String(key), String(val));
      },
      removeItem(key) {
        store.delete(String(key));
      },
    };
  }

  function cloneRecord(val) {
    if (val === null || typeof val !== 'object') {
      return val;
    }
    return JSON.parse(JSON.stringify(val));
  }

  function makeOk(data, recoveredFromFallback) {
    return {
      ok: true,
      data,
      error: null,
      recoveredFromFallback: Boolean(recoveredFromFallback),
    };
  }

  function makeErr(errObj, recoveredFromFallback) {
    return {
      ok: false,
      data: null,
      error: errObj.toEnvelope(),
      recoveredFromFallback: Boolean(recoveredFromFallback),
    };
  }

  class GhostStorageCrud {
    /**
     * @param {string | {
     *   namespace: string,
     *   storage?: { getItem: (k: string) => string | null, setItem: (k: string, v: string) => void, removeItem: (k: string) => void },
     *   storageKey?: string,
     *   defaultFactory?: () => Record<string, any>,
     *   schemaValidator?: (value: any, id: string) => boolean,
     * }} namespaceOrOptions
     * @param {Record<string, any>} [extraOptions]
     */
    constructor(namespaceOrOptions, extraOptions) {
      const opts =
        typeof namespaceOrOptions === 'string'
          ? Object.assign({ namespace: namespaceOrOptions }, extraOptions || {})
          : (namespaceOrOptions || {});

      if (!opts.namespace || typeof opts.namespace !== 'string' || !opts.namespace.trim()) {
        throw new GhostStorageCrudError('INVALID_NAMESPACE', 'GhostStorageCrud requires a non-empty string namespace');
      }

      this.namespace = opts.namespace.trim();
      this.storageKey = opts.storageKey || `ghostshell.crud.${this.namespace}`;
      this.backupKey = `${this.storageKey}.corrupt_backup`;
      this.defaultFactory = typeof opts.defaultFactory === 'function' ? opts.defaultFactory : null;
      this.schemaValidator = typeof opts.schemaValidator === 'function' ? opts.schemaValidator : null;

      const browserStorage =
        typeof window !== 'undefined' && window && window.localStorage && typeof window.localStorage.getItem === 'function'
          ? window.localStorage
          : (root && root.localStorage && typeof root.localStorage.getItem === 'function' ? root.localStorage : null);

      this.storage = opts.storage || browserStorage || createMemoryStorage();
    }

    _validateId(id) {
      if (typeof id !== 'string' || id.trim().length === 0) {
        return new GhostStorageCrudError(
          'INVALID_ID',
          `Entity id in '${this.namespace}' must be a non-empty string`,
          { namespace: this.namespace, id: id != null ? String(id) : null }
        );
      }
      return null;
    }

    _checkSchema(value, id) {
      if (!this.schemaValidator) {
        return { valid: true, reason: null };
      }
      try {
        const ok = Boolean(this.schemaValidator(value, id));
        return { valid: ok, reason: ok ? null : `Schema validator rejected '${id}'` };
      } catch (err) {
        return { valid: false, reason: err instanceof Error ? err.message : String(err) };
      }
    }

    _buildDefaultRecords() {
      if (!this.defaultFactory) return {};
      const rawSeed = this.defaultFactory();
      if (!rawSeed || typeof rawSeed !== 'object' || Array.isArray(rawSeed)) {
        return {};
      }
      const out = {};
      for (const k of Object.keys(rawSeed)) {
        if (!k) continue;
        if (this._checkSchema(rawSeed[k], k).valid) {
          out[k] = cloneRecord(rawSeed[k]);
        }
      }
      return out;
    }

    _persistRecords(records) {
      try {
        this.storage.setItem(
          this.storageKey,
          JSON.stringify({
            version: 1,
            namespace: this.namespace,
            records,
          })
        );
        return null;
      } catch (err) {
        return new GhostStorageCrudError(
          'STORAGE_WRITE_FAILED',
          `Failed writing '${this.namespace}' to storage`,
          { namespace: this.namespace, cause: err }
        );
      }
    }

    _loadRecords() {
      let raw = null;
      let usedBareNamespaceKey = false;
      try {
        raw = this.storage.getItem(this.storageKey);
        if (raw === null && this.storageKey !== this.namespace) {
          const alt = this.storage.getItem(this.namespace);
          if (alt !== null) {
            raw = alt;
            usedBareNamespaceKey = true;
          }
        }
      } catch (_) {
        const fallback = this._buildDefaultRecords();
        this._persistRecords(fallback);
        return { records: fallback, recovered: true };
      }

      if (raw === null || raw === undefined || raw === '') {
        const defaults = this._buildDefaultRecords();
        if (this.defaultFactory) {
          this._persistRecords(defaults);
        }
        return { records: defaults, recovered: false };
      }

      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (_) {
        try {
          this.storage.setItem(this.backupKey, raw);
          if (usedBareNamespaceKey && typeof this.storage.removeItem === 'function') {
            this.storage.removeItem(this.namespace);
          }
        } catch (_ignore) {}
        const fallback = this._buildDefaultRecords();
        this._persistRecords(fallback);
        return { records: fallback, recovered: true };
      }

      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        try {
          this.storage.setItem(this.backupKey, raw);
          if (usedBareNamespaceKey && typeof this.storage.removeItem === 'function') {
            this.storage.removeItem(this.namespace);
          }
        } catch (_ignore) {}
        const fallback = this._buildDefaultRecords();
        this._persistRecords(fallback);
        return { records: fallback, recovered: true };
      }

      const rawMap =
        parsed.records && typeof parsed.records === 'object' && !Array.isArray(parsed.records)
          ? parsed.records
          : parsed;

      const clean = {};
      let droppedAny = false;
      for (const k of Object.keys(rawMap)) {
        if (rawMap === parsed && (k === 'version' || k === 'namespace' || k === 'records')) {
          continue;
        }
        if (!this._checkSchema(rawMap[k], k).valid) {
          droppedAny = true;
          continue;
        }
        clean[k] = rawMap[k];
      }

      if (droppedAny) {
        this._persistRecords(clean);
      }

      return { records: clean, recovered: droppedAny };
    }

    get(id) {
      const idErr = this._validateId(id);
      if (idErr) return makeErr(idErr, false);
      const key = id.trim();
      const state = this._loadRecords();
      if (!Object.prototype.hasOwnProperty.call(state.records, key)) {
        return makeErr(
          new GhostStorageCrudError('NOT_FOUND', `Record '${key}' not found in '${this.namespace}'`, {
            namespace: this.namespace,
            id: key,
          }),
          state.recovered
        );
      }
      return makeOk(cloneRecord(state.records[key]), state.recovered);
    }

    read(id) {
      return this.get(id);
    }

    list() {
      const state = this._loadRecords();
      const items = Object.keys(state.records).map((k) => cloneRecord(state.records[k]));
      return makeOk(items, state.recovered);
    }

    create(id, value) {
      const idErr = this._validateId(id);
      if (idErr) return makeErr(idErr, false);
      const key = id.trim();
      const state = this._loadRecords();

      if (Object.prototype.hasOwnProperty.call(state.records, key)) {
        return makeErr(
          new GhostStorageCrudError('ALREADY_EXISTS', `Record '${key}' already exists in '${this.namespace}'`, {
            namespace: this.namespace,
            id: key,
          }),
          state.recovered
        );
      }

      const check = this._checkSchema(value, key);
      if (!check.valid) {
        return makeErr(
          new GhostStorageCrudError('SCHEMA_REJECTED', check.reason || `Invalid record '${key}'`, {
            namespace: this.namespace,
            id: key,
          }),
          state.recovered
        );
      }

      const cloned = cloneRecord(value);
      state.records[key] = cloned;
      const writeErr = this._persistRecords(state.records);
      if (writeErr) return makeErr(writeErr, state.recovered);
      return makeOk(cloneRecord(cloned), state.recovered);
    }

    update(id, patchOrUpdater) {
      const idErr = this._validateId(id);
      if (idErr) return makeErr(idErr, false);
      const key = id.trim();
      const state = this._loadRecords();

      if (!Object.prototype.hasOwnProperty.call(state.records, key)) {
        return makeErr(
          new GhostStorageCrudError('NOT_FOUND', `Cannot update missing record '${key}' in '${this.namespace}'`, {
            namespace: this.namespace,
            id: key,
          }),
          state.recovered
        );
      }

      const current = cloneRecord(state.records[key]);
      let nextVal;
      try {
        if (typeof patchOrUpdater === 'function') {
          nextVal = patchOrUpdater(current, key);
        } else if (
          current !== null &&
          typeof current === 'object' &&
          !Array.isArray(current) &&
          patchOrUpdater !== null &&
          typeof patchOrUpdater === 'object' &&
          !Array.isArray(patchOrUpdater)
        ) {
          nextVal = Object.assign({}, current, patchOrUpdater);
        } else {
          nextVal = patchOrUpdater;
        }
      } catch (err) {
        return makeErr(
          new GhostStorageCrudError('UPDATER_ERROR', `Updater failed for '${key}'`, {
            namespace: this.namespace,
            id: key,
            cause: err,
          }),
          state.recovered
        );
      }

      const check = this._checkSchema(nextVal, key);
      if (!check.valid) {
        return makeErr(
          new GhostStorageCrudError('SCHEMA_REJECTED', check.reason || `Invalid updated record '${key}'`, {
            namespace: this.namespace,
            id: key,
          }),
          state.recovered
        );
      }

      const cloned = cloneRecord(nextVal);
      state.records[key] = cloned;
      const writeErr = this._persistRecords(state.records);
      if (writeErr) return makeErr(writeErr, state.recovered);
      return makeOk(cloneRecord(cloned), state.recovered);
    }

    remove(id) {
      const idErr = this._validateId(id);
      if (idErr) return makeErr(idErr, false);
      const key = id.trim();
      const state = this._loadRecords();

      if (!Object.prototype.hasOwnProperty.call(state.records, key)) {
        return makeErr(
          new GhostStorageCrudError('NOT_FOUND', `Cannot remove missing record '${key}' in '${this.namespace}'`, {
            namespace: this.namespace,
            id: key,
          }),
          state.recovered
        );
      }

      const removed = cloneRecord(state.records[key]);
      delete state.records[key];
      const writeErr = this._persistRecords(state.records);
      if (writeErr) return makeErr(writeErr, state.recovered);
      return makeOk(removed, state.recovered);
    }

    reset() {
      const defaults = this._buildDefaultRecords();
      const writeErr = this._persistRecords(defaults);
      if (writeErr) return makeErr(writeErr, false);
      const items = Object.keys(defaults).map((k) => cloneRecord(defaults[k]));
      return makeOk(items, false);
    }
  }

  if (typeof window !== 'undefined' && window) {
    window.GhostStorageCrud = GhostStorageCrud;
    window.GhostStorageCrudError = GhostStorageCrudError;
  }
  if (root) {
    root.GhostStorageCrud = GhostStorageCrud;
    root.GhostStorageCrudError = GhostStorageCrudError;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      GhostStorageCrud,
      GhostStorageCrudError,
      createMemoryStorage,
    };
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
