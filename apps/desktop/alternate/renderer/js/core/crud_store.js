// @ts-check
/**
 * Resilient Strongly-Typed Local + RPC Fallback CRUD Store (`crud_store.js`)
 *
 * Provides `GhostCrudError` and `createCrudStore` with:
 * - Deterministic `{ ok, data, error, recoveredFromFallback }` `CrudResult<T>` envelopes
 * - Automatic corrupt-JSON detection, forensic backup (`<key>:corrupt_backup`), and self-healing reset
 * - Runtime `schemaGuard(value, id)` validation on `create`, `update`, and hydrated reads
 * - Optional synchronous or asynchronous `rpcFallback` hydration when storage is missing or corrupt
 */

import { CRUD_ERROR_CODES } from '../types/rpc_contracts.js';

/**
 * @template T
 * @typedef {import('../types/rpc_contracts.js').CrudResult<T>} CrudResult
 */

/**
 * @typedef {import('../types/rpc_contracts.js').CrudErrorEnvelope} CrudErrorEnvelope
 */

/**
 * Minimal Web-Storage-compatible key/value interface (`localStorage` or in-memory adapter).
 *
 * @typedef {Object} KeyValueStorageLike
 * @property {(key: string) => string | null} getItem
 * @property {(key: string, value: string) => void} setItem
 * @property {(key: string) => void} removeItem
 */

/**
 * Strongly-typed CRUD domain error convertible to a serializable `CrudErrorEnvelope`.
 */
export class GhostCrudError extends Error {
  /**
   * @param {'INVALID_ID'|'ALREADY_EXISTS'|'NOT_FOUND'|'SCHEMA_REJECTED'|'STORAGE_CORRUPT'|'STORAGE_IO_ERROR'|'RPC_FALLBACK_FAILED'} code
   * @param {string} message
   * @param {{ namespace?: string, entityId?: string | null, cause?: unknown }} [meta]
   */
  constructor(code, message, meta = {}) {
    super(message);
    this.name = 'GhostCrudError';
    this.code = code;
    this.namespace = String(meta.namespace || 'default');
    this.entityId = meta.entityId != null ? String(meta.entityId) : null;
    this.causeMessage = meta.cause instanceof Error
      ? meta.cause.message
      : (meta.cause != null ? String(meta.cause) : null);
  }

  /**
   * @returns {CrudErrorEnvelope}
   */
  toEnvelope() {
    return {
      code: this.code,
      message: this.message,
      namespace: this.namespace,
      entityId: this.entityId,
      cause: this.causeMessage,
    };
  }
}

/**
 * Creates an isolated in-memory `Storage`-compatible adapter when `window.localStorage` is unavailable.
 *
 * @returns {KeyValueStorageLike}
 */
export function createMemoryStorageAdapter() {
  /** @type {Map<string, string>} */
  const mem = new Map();
  return {
    getItem(key) {
      return mem.has(key) ? (mem.get(key) ?? null) : null;
    },
    setItem(key, value) {
      mem.set(String(key), String(value));
    },
    removeItem(key) {
      mem.delete(String(key));
    },
  };
}

/**
 * Deep-clones plain JSON-compatible values so callers cannot mutate internal state by reference.
 *
 * @template T
 * @param {T} val
 * @returns {T}
 */
function cloneValue(val) {
  if (val === null || typeof val !== 'object') {
    return val;
  }
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(val);
    } catch (_) {
      // Fall through to JSON clone
    }
  }
  return JSON.parse(JSON.stringify(val));
}

/**
 * @param {unknown} val
 * @returns {val is PromiseLike<any>}
 */
function isThenable(val) {
  return Boolean(val && (typeof val === 'object' || typeof val === 'function') && typeof (/** @type {any} */ (val)).then === 'function');
}

/**
 * @template T
 * @param {T} data
 * @param {boolean} [recoveredFromFallback=false]
 * @returns {CrudResult<T>}
 */
function okResult(data, recoveredFromFallback = false) {
  return {
    ok: true,
    data,
    error: null,
    recoveredFromFallback: Boolean(recoveredFromFallback),
  };
}

/**
 * @template T
 * @param {GhostCrudError} err
 * @param {boolean} [recoveredFromFallback=false]
 * @returns {CrudResult<T>}
 */
function errResult(err, recoveredFromFallback = false) {
  return {
    ok: false,
    data: null,
    error: err.toEnvelope(),
    recoveredFromFallback: Boolean(recoveredFromFallback),
  };
}

/**
 * Normalizes a seed map or array from `defaultFactory()` / `rpcFallback()` into a plain record dictionary.
 *
 * @template T
 * @param {unknown} seed
 * @param {((value: unknown, id: string) => boolean) | undefined} schemaGuard
 * @returns {Record<string, T>}
 */
function normalizeSeedMap(seed, schemaGuard) {
  /** @type {Record<string, T>} */
  const out = {};
  if (!seed || typeof seed !== 'object') {
    return out;
  }
  if (Array.isArray(seed)) {
    seed.forEach((item, idx) => {
      const candidateId =
        item && typeof item === 'object' && typeof (/** @type {any} */ (item)).id === 'string'
          ? (/** @type {any} */ (item)).id
          : String(idx);
      if (!schemaGuard || safeCheckSchema(schemaGuard, item, candidateId).valid) {
        out[candidateId] = cloneValue(/** @type {T} */ (item));
      }
    });
    return out;
  }
  for (const [k, v] of Object.entries(/** @type {Record<string, unknown>} */ (seed))) {
    if (!k) continue;
    if (!schemaGuard || safeCheckSchema(schemaGuard, v, k).valid) {
      out[k] = cloneValue(/** @type {T} */ (v));
    }
  }
  return out;
}

/**
 * @param {(value: unknown, id: string) => boolean} schemaGuard
 * @param {unknown} value
 * @param {string} id
 * @returns {{ valid: boolean, reason: string | null }}
 */
function safeCheckSchema(schemaGuard, value, id) {
  try {
    const passed = Boolean(schemaGuard(value, id));
    return {
      valid: passed,
      reason: passed ? null : `Schema guard rejected entity '${id}'`,
    };
  } catch (err) {
    return {
      valid: false,
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Creates a strongly-typed, self-healing CRUD store scoped to `namespace`.
 *
 * @template T
 * @param {Object} options
 * @param {string} options.namespace - Logical store namespace (e.g. `'companion_prefs'`, `'shell_presets'`).
 * @param {KeyValueStorageLike} [options.storage] - Backing `Storage` implementation (defaults to `localStorage` or memory).
 * @param {string} [options.storageKey] - Optional explicit storage key override (defaults to `'ghostnshell:crud:' + namespace`).
 * @param {(value: unknown, id: string) => boolean} [options.schemaGuard] - Runtime type/schema predicate.
 * @param {() => Record<string, T> | T[]} [options.defaultFactory] - Factory producing clean fallback state on reset or corruption.
 * @param {(ctx: { operation: string, namespace: string, id?: string | null, reason?: string }) => (Record<string, T> | T | null | Promise<Record<string, T> | T | null>)} [options.rpcFallback] - Optional fallback provider when storage is corrupt or record is missing.
 */
export function createCrudStore(options) {
  if (!options || typeof options.namespace !== 'string' || !options.namespace.trim()) {
    throw new GhostCrudError(
      CRUD_ERROR_CODES.INVALID_ID,
      'createCrudStore requires a non-empty string namespace',
      { namespace: 'unknown' }
    );
  }

  const namespace = options.namespace.trim();
  const storageKey = options.storageKey || `ghostnshell:crud:${namespace}`;
  const backupKey = `${storageKey}:corrupt_backup`;
  const schemaGuard = typeof options.schemaGuard === 'function' ? options.schemaGuard : undefined;
  const defaultFactory = typeof options.defaultFactory === 'function' ? options.defaultFactory : undefined;
  const rpcFallback = typeof options.rpcFallback === 'function' ? options.rpcFallback : undefined;

  /** @type {KeyValueStorageLike} */
  const backingStorage =
    options.storage ||
    (typeof globalThis !== 'undefined' && globalThis.localStorage && typeof globalThis.localStorage.getItem === 'function'
      ? globalThis.localStorage
      : createMemoryStorageAdapter());

  /**
   * @param {unknown} id
   * @returns {GhostCrudError | null}
   */
  function validateId(id) {
    if (typeof id !== 'string' || id.trim().length === 0) {
      return new GhostCrudError(
        CRUD_ERROR_CODES.INVALID_ID,
        `Entity ID in '${namespace}' must be a non-empty string`,
        { namespace, entityId: id != null ? String(id) : null }
      );
    }
    return null;
  }

  /**
   * Persists the normalized record dictionary into `backingStorage`.
   *
   * @param {Record<string, T>} map
   * @returns {GhostCrudError | null}
   */
  function writeMap(map) {
    try {
      const payload = JSON.stringify({
        version: 1,
        namespace,
        records: map,
      });
      backingStorage.setItem(storageKey, payload);
      return null;
    } catch (err) {
      return new GhostCrudError(
        CRUD_ERROR_CODES.STORAGE_IO_ERROR,
        `Failed to persist '${namespace}' CRUD state`,
        { namespace, cause: err }
      );
    }
  }

  /**
   * Builds fallback map from `defaultFactory` (and synchronous `rpcFallback` if provided).
   *
   * @param {string} reason
   * @returns {{ map: Record<string, T>, pendingAsync: Promise<Record<string, T>> | null }}
   */
  function buildRecoveredMap(reason) {
    const baseSeed = defaultFactory ? defaultFactory() : {};
    const baseMap = normalizeSeedMap(baseSeed, schemaGuard);
    if (!rpcFallback) {
      writeMap(baseMap);
      return { map: baseMap, pendingAsync: null };
    }
    try {
      const fbRes = rpcFallback({ operation: 'recover', namespace, id: null, reason });
      if (isThenable(fbRes)) {
        const pendingAsync = Promise.resolve(fbRes)
          .then((resolved) => {
            const merged = resolved ? { ...baseMap, ...normalizeSeedMap(resolved, schemaGuard) } : baseMap;
            writeMap(merged);
            return merged;
          })
          .catch(() => {
            writeMap(baseMap);
            return baseMap;
          });
        return { map: baseMap, pendingAsync };
      }
      const merged = fbRes ? { ...baseMap, ...normalizeSeedMap(fbRes, schemaGuard) } : baseMap;
      writeMap(merged);
      return { map: merged, pendingAsync: null };
    } catch (_) {
      writeMap(baseMap);
      return { map: baseMap, pendingAsync: null };
    }
  }

  /**
   * Reads and validates the stored JSON map, automatically recovering from corrupt JSON or malformed payloads.
   * Also checks raw `namespace` key if a caller/test seeded corrupt or legacy JSON directly under `namespace`.
   *
   * @returns {{ map: Record<string, T>, recovered: boolean, pendingAsync: Promise<Record<string, T>> | null, ioError: GhostCrudError | null }}
   */
  function loadState() {
    let raw = null;
    let usedLegacyNamespaceKey = false;
    try {
      raw = backingStorage.getItem(storageKey);
      if (raw === null && storageKey !== namespace) {
        const altRaw = backingStorage.getItem(namespace);
        if (altRaw !== null) {
          raw = altRaw;
          usedLegacyNamespaceKey = true;
        }
      }
    } catch (err) {
      const rec = buildRecoveredMap('storage_get_error');
      return {
        map: rec.map,
        recovered: true,
        pendingAsync: rec.pendingAsync,
        ioError: new GhostCrudError(
          CRUD_ERROR_CODES.STORAGE_IO_ERROR,
          `Storage getItem failed for '${namespace}'`,
          { namespace, cause: err }
        ),
      };
    }

    if (raw === null || raw === undefined || raw === '') {
      const initialMap = defaultFactory ? normalizeSeedMap(defaultFactory(), schemaGuard) : {};
      if (defaultFactory) {
        writeMap(initialMap);
      }
      return { map: initialMap, recovered: false, pendingAsync: null, ioError: null };
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (_) {
      try {
        backingStorage.setItem(backupKey, raw);
        if (usedLegacyNamespaceKey) {
          backingStorage.removeItem(namespace);
        }
      } catch (_ignore) {
        // Ignore backup write errors when storage quota is full
      }
      const rec = buildRecoveredMap('corrupt_json');
      return { map: rec.map, recovered: true, pendingAsync: rec.pendingAsync, ioError: null };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      try {
        backingStorage.setItem(backupKey, raw);
        if (usedLegacyNamespaceKey) {
          backingStorage.removeItem(namespace);
        }
      } catch (_ignore) {
        // Ignore backup write errors
      }
      const rec = buildRecoveredMap('invalid_root_shape');
      return { map: rec.map, recovered: true, pendingAsync: rec.pendingAsync, ioError: null };
    }

    const rawRecords =
      parsed.records && typeof parsed.records === 'object' && !Array.isArray(parsed.records)
        ? parsed.records
        : parsed;

    /** @type {Record<string, T>} */
    const cleanMap = {};
    let droppedInvalid = false;
    for (const [id, entry] of Object.entries(rawRecords)) {
      if (id === 'version' || id === 'namespace' || id === 'records') {
        if (rawRecords === parsed) continue;
      }
      if (schemaGuard && !safeCheckSchema(schemaGuard, entry, id).valid) {
        droppedInvalid = true;
        continue;
      }
      cleanMap[id] = /** @type {T} */ (entry);
    }

    if (droppedInvalid) {
      writeMap(cleanMap);
    }

    return {
      map: cleanMap,
      recovered: droppedInvalid,
      pendingAsync: null,
      ioError: null,
    };
  }

  return {
    namespace,
    storageKey,
    backupKey,

    /**
     * Reads a single entity by `id`, falling back to `rpcFallback` when absent if configured.
     *
     * @param {string} id
     * @returns {CrudResult<T> | Promise<CrudResult<T>>}
     */
    read(id) {
      const idErr = validateId(id);
      if (idErr) return errResult(idErr);
      const key = id.trim();
      const state = loadState();

      const finishRead = (/** @type {Record<string, T>} */ map, /** @type {boolean} */ wasRecovered) => {
        if (Object.prototype.hasOwnProperty.call(map, key)) {
          return okResult(cloneValue(map[key]), wasRecovered);
        }
        if (rpcFallback) {
          try {
            const fb = rpcFallback({ operation: 'read', namespace, id: key, reason: 'not_found' });
            if (isThenable(fb)) {
              return Promise.resolve(fb).then(
                (resolvedVal) => {
                  if (resolvedVal !== null && resolvedVal !== undefined) {
                    if (!schemaGuard || safeCheckSchema(schemaGuard, resolvedVal, key).valid) {
                      map[key] = cloneValue(/** @type {T} */ (resolvedVal));
                      writeMap(map);
                      return okResult(cloneValue(map[key]), true);
                    }
                  }
                  return errResult(
                    new GhostCrudError(CRUD_ERROR_CODES.NOT_FOUND, `Entity '${key}' not found in '${namespace}'`, {
                      namespace,
                      entityId: key,
                    }),
                    wasRecovered
                  );
                },
                (fbErr) =>
                  errResult(
                    new GhostCrudError(
                      CRUD_ERROR_CODES.RPC_FALLBACK_FAILED,
                      `RPC fallback failed while reading '${key}' in '${namespace}'`,
                      { namespace, entityId: key, cause: fbErr }
                    ),
                    wasRecovered
                  )
              );
            }
            if (fb !== null && fb !== undefined) {
              if (!schemaGuard || safeCheckSchema(schemaGuard, fb, key).valid) {
                map[key] = cloneValue(/** @type {T} */ (fb));
                writeMap(map);
                return okResult(cloneValue(map[key]), true);
              }
            }
          } catch (fbErr) {
            return errResult(
              new GhostCrudError(
                CRUD_ERROR_CODES.RPC_FALLBACK_FAILED,
                `RPC fallback threw while reading '${key}' in '${namespace}'`,
                { namespace, entityId: key, cause: fbErr }
              ),
              wasRecovered
            );
          }
        }
        return errResult(
          new GhostCrudError(CRUD_ERROR_CODES.NOT_FOUND, `Entity '${key}' not found in '${namespace}'`, {
            namespace,
            entityId: key,
          }),
          wasRecovered
        );
      };

      if (state.pendingAsync) {
        return state.pendingAsync.then((healedMap) => finishRead(healedMap, true));
      }
      return finishRead(state.map, state.recovered);
    },

    /**
     * Lists all valid entities currently stored in `namespace`.
     *
     * @returns {CrudResult<T[]> | Promise<CrudResult<T[]>>}
     */
    list() {
      const state = loadState();
      if (state.pendingAsync) {
        return state.pendingAsync.then((healedMap) =>
          okResult(Object.values(healedMap).map((v) => cloneValue(v)), true)
        );
      }
      return okResult(
        Object.values(state.map).map((v) => cloneValue(v)),
        state.recovered
      );
    },

    /**
     * Creates a new entity under `id`. Fails with `ALREADY_EXISTS` if `id` is already present,
     * or `SCHEMA_REJECTED` if `schemaGuard` rejects `value`.
     *
     * @param {string} id
     * @param {T} value
     * @returns {CrudResult<T>}
     */
    create(id, value) {
      const idErr = validateId(id);
      if (idErr) return errResult(idErr);
      const key = id.trim();
      const state = loadState();

      if (Object.prototype.hasOwnProperty.call(state.map, key)) {
        return errResult(
          new GhostCrudError(
            CRUD_ERROR_CODES.ALREADY_EXISTS,
            `Entity '${key}' already exists in '${namespace}'`,
            { namespace, entityId: key }
          ),
          state.recovered
        );
      }

      if (schemaGuard) {
        const check = safeCheckSchema(schemaGuard, value, key);
        if (!check.valid) {
          return errResult(
            new GhostCrudError(
              CRUD_ERROR_CODES.SCHEMA_REJECTED,
              check.reason || `Schema guard rejected '${key}'`,
              { namespace, entityId: key }
            ),
            state.recovered
          );
        }
      }

      const cloned = cloneValue(value);
      state.map[key] = cloned;
      const writeErr = writeMap(state.map);
      if (writeErr) return errResult(writeErr, state.recovered);
      return okResult(cloneValue(cloned), state.recovered);
    },

    /**
     * Updates an existing entity under `id` via shallow object merge or `(current, id) => next` updater function.
     * Validates the candidate update with `schemaGuard` before mutating storage.
     *
     * @param {string} id
     * @param {Partial<T> | ((current: T, id: string) => T)} patchOrUpdater
     * @returns {CrudResult<T>}
     */
    update(id, patchOrUpdater) {
      const idErr = validateId(id);
      if (idErr) return errResult(idErr);
      const key = id.trim();
      const state = loadState();

      if (!Object.prototype.hasOwnProperty.call(state.map, key)) {
        return errResult(
          new GhostCrudError(
            CRUD_ERROR_CODES.NOT_FOUND,
            `Cannot update missing entity '${key}' in '${namespace}'`,
            { namespace, entityId: key }
          ),
          state.recovered
        );
      }

      const current = cloneValue(state.map[key]);
      /** @type {T} */
      let candidate;
      try {
        if (typeof patchOrUpdater === 'function') {
          const fn = /** @type {(current: T, id: string) => T} */ (patchOrUpdater);
          candidate = fn(current, key);
        } else if (
          current !== null &&
          typeof current === 'object' &&
          !Array.isArray(current) &&
          patchOrUpdater !== null &&
          typeof patchOrUpdater === 'object' &&
          !Array.isArray(patchOrUpdater)
        ) {
          candidate = /** @type {T} */ ({ ...current, ...patchOrUpdater });
        } else {
          candidate = /** @type {T} */ (patchOrUpdater);
        }
      } catch (err) {
        return errResult(
          new GhostCrudError(
            CRUD_ERROR_CODES.SCHEMA_REJECTED,
            `Updater function threw for '${key}' in '${namespace}'`,
            { namespace, entityId: key, cause: err }
          ),
          state.recovered
        );
      }

      if (schemaGuard) {
        const check = safeCheckSchema(schemaGuard, candidate, key);
        if (!check.valid) {
          return errResult(
            new GhostCrudError(
              CRUD_ERROR_CODES.SCHEMA_REJECTED,
              check.reason || `Schema guard rejected updated value for '${key}'`,
              { namespace, entityId: key }
            ),
            state.recovered
          );
        }
      }

      const cloned = cloneValue(candidate);
      state.map[key] = cloned;
      const writeErr = writeMap(state.map);
      if (writeErr) return errResult(writeErr, state.recovered);
      return okResult(cloneValue(cloned), state.recovered);
    },

    /**
     * Removes an existing entity by `id` and returns the removed value in `data`.
     *
     * @param {string} id
     * @returns {CrudResult<T>}
     */
    remove(id) {
      const idErr = validateId(id);
      if (idErr) return errResult(idErr);
      const key = id.trim();
      const state = loadState();

      if (!Object.prototype.hasOwnProperty.call(state.map, key)) {
        return errResult(
          new GhostCrudError(
            CRUD_ERROR_CODES.NOT_FOUND,
            `Cannot remove missing entity '${key}' in '${namespace}'`,
            { namespace, entityId: key }
          ),
          state.recovered
        );
      }

      const removed = cloneValue(state.map[key]);
      delete state.map[key];
      const writeErr = writeMap(state.map);
      if (writeErr) return errResult(writeErr, state.recovered);
      return okResult(removed, state.recovered);
    },

    /**
     * Resets the store back to `defaultFactory()` (or an empty dictionary when omitted).
     *
     * @returns {CrudResult<T[]>}
     */
    reset() {
      const resetMap = defaultFactory ? normalizeSeedMap(defaultFactory(), schemaGuard) : {};
      const writeErr = writeMap(resetMap);
      if (writeErr) return errResult(writeErr, false);
      return okResult(
        Object.values(resetMap).map((v) => cloneValue(v)),
        false
      );
    },
  };
}
