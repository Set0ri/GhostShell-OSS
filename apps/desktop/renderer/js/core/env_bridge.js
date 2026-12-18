/**
 * Isomorphic Renderer / CommonJS Module Resolution Bridge (`env_bridge.js`)
 *
 * Safely resolves shared GhostShell classes and registries across both:
 * 1. Electron `contextIsolation: true` browser `<script>` sandboxes (`window.*`, CSP `script-src 'self'`)
 * 2. Node.js CommonJS test harnesses (`require(...)` / `module.exports`)
 */
(function (root) {
  'use strict';

  /**
   * Resolves a dependency by checking `window[globalName]` / `globalThis[globalName]` first,
   * falling back to CommonJS `require` (via loader callback or module path) when running in Node.
   *
   * @param {string} globalName - Symbol name attached to `window` in renderer scripts (e.g. `'CompanionsData'`).
   * @param {(() => any) | string} [cjsFallback] - CommonJS loader callback `() => require(...)` or module specifier.
   * @param {{ unwrapNamed?: boolean }} [options] - When `unwrapNamed !== false`, unwraps `mod[globalName]` if present.
   * @returns {any}
   */
  function resolveGlobalOrRequire(globalName, cjsFallback, options) {
    if (!globalName || typeof globalName !== 'string') {
      return undefined;
    }

    const unwrapNamed = !options || options.unwrapNamed !== false;

    if (typeof window !== 'undefined' && window && window[globalName] !== undefined) {
      return window[globalName];
    }
    if (root && root[globalName] !== undefined) {
      return root[globalName];
    }
    if (typeof globalThis !== 'undefined' && globalThis && globalThis[globalName] !== undefined) {
      return globalThis[globalName];
    }

    if (cjsFallback !== undefined && cjsFallback !== null) {
      let loaded;
      if (typeof cjsFallback === 'function') {
        try {
          loaded = cjsFallback();
        } catch (_) {
          loaded = undefined;
        }
      } else if (typeof cjsFallback === 'string' && typeof require === 'function') {
        try {
          loaded = require(cjsFallback);
        } catch (_) {
          loaded = undefined;
        }
      }

      if (loaded !== undefined && loaded !== null) {
        if (unwrapNamed && (typeof loaded === 'object' || typeof loaded === 'function') && loaded[globalName] !== undefined) {
          return loaded[globalName];
        }
        return loaded;
      }
    }

    return undefined;
  }

  if (typeof window !== 'undefined' && window) {
    window.resolveGlobalOrRequire = resolveGlobalOrRequire;
    window.GhostEnvBridge = { resolveGlobalOrRequire };
  }
  if (root) {
    root.resolveGlobalOrRequire = resolveGlobalOrRequire;
    root.GhostEnvBridge = { resolveGlobalOrRequire };
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      resolveGlobalOrRequire,
    };
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
