'use strict';

/**
 * GhostNShell 2.0 Desktop QoL Modularity, JSDoc Contract & CRUD Store Test Suite (`test_qol_modular_crud.js`)
 *
 * Verifies:
 * 1. `renderer/js/types/rpc_contracts.js` runtime contract constants & error codes.
 * 2. `renderer/js/core/crud_store.js`: `GhostCrudError` + `createCrudStore` across
 *    `create`, `read`, `list`, `update` (object merge + updater fn), `remove`, `reset`,
 *    corrupt-JSON storage backup & self-healing recovery (`recoveredFromFallback: true`),
 *    `schemaGuard` rejection, and `rpcFallback` hydration (sync & async).
 * 3. `renderer/js/overlay/*` modular chrome exports (`speech_sanitizer.js`, `speech_and_badges.js`,
 *    `tray_chrome.js`, `talk_composer.js`) and `overlay_runtime.js` backward-compatible re-exports.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

function installMinimalMockDom() {
  class MockNode {
    constructor(tagName = 'div') {
      this.tagName = String(tagName).toUpperCase();
      this.className = '';
      this.id = '';
      this.type = '';
      this.title = '';
      this.value = '';
      this.textContent = '';
      this.innerHTML = '';
      this.dataset = {};
      this.attributes = {};
      this.style = {
        setProperty(k, v) {
          this[k] = v;
        },
      };
      this.children = [];
      this.listeners = new Map();
      this.classList = {
        add: (...cls) => {
          const cur = new Set(this.className.split(/\s+/).filter(Boolean));
          cls.forEach((c) => cur.add(c));
          this.className = Array.from(cur).join(' ');
        },
        remove: (...cls) => {
          const cur = new Set(this.className.split(/\s+/).filter(Boolean));
          cls.forEach((c) => cur.delete(c));
          this.className = Array.from(cur).join(' ');
        },
        toggle: (c, force) => {
          const cur = new Set(this.className.split(/\s+/).filter(Boolean));
          const next = force !== undefined ? Boolean(force) : !cur.has(c);
          if (next) cur.add(c);
          else cur.delete(c);
          this.className = Array.from(cur).join(' ');
        },
        contains: (c) => this.className.split(/\s+/).includes(c),
      };
    }

    setAttribute(k, v) {
      this.attributes[k] = String(v);
    }

    getAttribute(k) {
      return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null;
    }

    removeAttribute(k) {
      delete this.attributes[k];
    }

    appendChild(child) {
      this.children.push(child);
      return child;
    }

    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(fn);
    }

    querySelector() {
      return new MockNode('span');
    }

    querySelectorAll() {
      return [];
    }
  }

  globalThis.document = {
    createElement: (tag) => new MockNode(tag),
    documentElement: new MockNode('html'),
  };
  globalThis.window = {
    localStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    },
    ghostHost: {
      rpc: async () => ({}),
    },
  };
}

async function runModularCrudTests() {
  installMinimalMockDom();

  const desktopRoot = path.resolve(__dirname, '..');
  const jsconfigPath = path.join(desktopRoot, 'jsconfig.json');
  assert(fs.existsSync(jsconfigPath), 'jsconfig.json must exist in apps/desktop/alternate/');
  const jsconfig = JSON.parse(fs.readFileSync(jsconfigPath, 'utf8'));
  assert.strictEqual(jsconfig.compilerOptions.target, 'ES2022');
  assert.strictEqual(jsconfig.compilerOptions.module, 'ES2022');
  assert.strictEqual(jsconfig.compilerOptions.moduleResolution, 'bundler');
  assert.strictEqual(jsconfig.compilerOptions.checkJs, true);

  const importRenderer = (relPath) =>
    import(pathToFileURL(path.join(desktopRoot, 'renderer', 'js', relPath)).href);

  // 1. Types & Contracts
  const contracts = await importRenderer('types/rpc_contracts.js');
  assert.strictEqual(contracts.RPC_CONTRACT_VERSION, '2.0.0');
  assert.strictEqual(contracts.CRUD_ERROR_CODES.SCHEMA_REJECTED, 'SCHEMA_REJECTED');

  // 2. CRUD Store lifecycle, schemaGuard, corrupt-JSON recovery & rpcFallback
  const { GhostCrudError, createCrudStore, createMemoryStorageAdapter } = await importRenderer('core/crud_store.js');

  const customErr = new GhostCrudError('SCHEMA_REJECTED', 'Invalid scale', {
    namespace: 'prefs',
    entityId: 'luffy_24fps',
  });
  assert(customErr instanceof Error, 'GhostCrudError must extend Error');
  const errEnv = customErr.toEnvelope();
  assert.strictEqual(errEnv.code, 'SCHEMA_REJECTED');
  assert.strictEqual(errEnv.namespace, 'prefs');
  assert.strictEqual(errEnv.entityId, 'luffy_24fps');

  const storage = createMemoryStorageAdapter();
  const isCompanionPref = (val) =>
    Boolean(
      val &&
        typeof val === 'object' &&
        typeof val.shellId === 'string' &&
        typeof val.scale === 'number' &&
        val.scale >= 0.25 &&
        val.scale <= 2.0
    );

  const store = createCrudStore({
    namespace: 'companion_prefs',
    storage,
    schemaGuard: isCompanionPref,
    defaultFactory: () => ({
      ghostshell: { shellId: 'ghostshell', scale: 0.5, pinned: false },
    }),
  });

  // Initial list hydrates defaultFactory
  const initialList = store.list();
  assert.strictEqual(initialList.ok, true);
  assert.strictEqual(initialList.recoveredFromFallback, false);
  assert.strictEqual(initialList.data.length, 1);
  assert.strictEqual(initialList.data[0].shellId, 'ghostshell');

  // Create valid entity
  const created = store.create('luffy_24fps', { shellId: 'luffy_24fps', scale: 0.75, pinned: true });
  assert.strictEqual(created.ok, true);
  assert.strictEqual(created.error, null);
  assert.strictEqual(created.data.scale, 0.75);

  // Duplicate create rejected
  const dup = store.create('luffy_24fps', { shellId: 'luffy_24fps', scale: 0.5, pinned: false });
  assert.strictEqual(dup.ok, false);
  assert.strictEqual(dup.error.code, 'ALREADY_EXISTS');

  // Schema guard rejection on create
  const invalidCreate = store.create('bad_shell', { shellId: 'bad_shell', scale: 99.0 });
  assert.strictEqual(invalidCreate.ok, false);
  assert.strictEqual(invalidCreate.error.code, 'SCHEMA_REJECTED');

  // Read existing & missing
  const readLuffy = store.read('luffy_24fps');
  assert.strictEqual(readLuffy.ok, true);
  assert.strictEqual(readLuffy.data.pinned, true);

  const readMissing = store.read('non_existent');
  assert.strictEqual(readMissing.ok, false);
  assert.strictEqual(readMissing.error.code, 'NOT_FOUND');

  // Update via partial object & updater function + schema guard rejection on invalid update
  const updatedPatch = store.update('luffy_24fps', { scale: 1.0 });
  assert.strictEqual(updatedPatch.ok, true);
  assert.strictEqual(updatedPatch.data.scale, 1.0);
  assert.strictEqual(updatedPatch.data.pinned, true);

  const updatedFn = store.update('luffy_24fps', (cur) => ({ ...cur, pinned: false }));
  assert.strictEqual(updatedFn.ok, true);
  assert.strictEqual(updatedFn.data.pinned, false);

  const rejectedUpdate = store.update('luffy_24fps', { scale: -5 });
  assert.strictEqual(rejectedUpdate.ok, false);
  assert.strictEqual(rejectedUpdate.error.code, 'SCHEMA_REJECTED');
  assert.strictEqual(store.read('luffy_24fps').data.scale, 1.0, 'Failed update must preserve previous valid record');

  // Remove
  const removed = store.remove('luffy_24fps');
  assert.strictEqual(removed.ok, true);
  assert.strictEqual(removed.data.shellId, 'luffy_24fps');
  assert.strictEqual(store.read('luffy_24fps').ok, false);

  // Corrupt JSON injection -> automatic backup + fallback recovery!
  storage.setItem(store.storageKey, '{corrupt_json_payload!!!');
  const recoveredList = store.list();
  assert.strictEqual(recoveredList.ok, true, 'list() must self-heal from corrupt JSON');
  assert.strictEqual(recoveredList.recoveredFromFallback, true, 'recoveredFromFallback must be true after corrupt JSON');
  assert.strictEqual(recoveredList.data.length, 1);
  assert.strictEqual(recoveredList.data[0].shellId, 'ghostshell');
  assert.strictEqual(
    storage.getItem(store.backupKey),
    '{corrupt_json_payload!!!',
    'Corrupt JSON payload must be preserved under backupKey'
  );

  // Async rpcFallback hydration test
  const rpcStore = createCrudStore({
    namespace: 'remote_shells',
    storage: createMemoryStorageAdapter(),
    rpcFallback: async ({ id }) => {
      if (id === 'rei_ayanami_24fps') {
        return { id: 'rei_ayanami_24fps', scale: 0.5 };
      }
      return null;
    },
  });
  const hydratedRei = await rpcStore.read('rei_ayanami_24fps');
  assert.strictEqual(hydratedRei.ok, true);
  assert.strictEqual(hydratedRei.recoveredFromFallback, true);
  assert.strictEqual(hydratedRei.data.id, 'rei_ayanami_24fps');

  // Reset
  rpcStore.create('temp_shell', { id: 'temp_shell', scale: 0.5 });
  const resetRes = rpcStore.reset();
  assert.strictEqual(resetRes.ok, true);
  assert.strictEqual(resetRes.data.length, 0);

  // 3. Modular `overlay/*` submodule exports + `overlay_runtime.js` orchestrator parity
  const sanitizerMod = await importRenderer('overlay/speech_sanitizer.js');
  const badgesMod = await importRenderer('overlay/speech_and_badges.js');
  const trayMod = await importRenderer('overlay/tray_chrome.js');
  const talkMod = await importRenderer('overlay/talk_composer.js');
  const runtimeMod = await importRenderer('overlay_runtime.js');

  assert.strictEqual(typeof sanitizerMod.sanitizeSpeechBubbleText, 'function');
  assert.strictEqual(
    sanitizerMod.sanitizeSpeechBubbleText('<thought>hidden</thought>[OODA tick] [gemini]: Hello world!'),
    'Hello world!'
  );
  assert.strictEqual(runtimeMod.sanitizeSpeechBubbleText, sanitizerMod.sanitizeSpeechBubbleText);
  assert.strictEqual(typeof runtimeMod.OverlayStageController, 'function');
  assert.strictEqual(typeof runtimeMod.renderOverlayControlView, 'function');

  assert.strictEqual(typeof badgesMod.createNotificationBubbleDom, 'function');
  assert.strictEqual(typeof badgesMod.createSnoozeZzzPillDom, 'function');
  assert.strictEqual(typeof badgesMod.createSpeechModalDom, 'function');
  assert.strictEqual(typeof badgesMod.createHoverGlancePillDom, 'function');
  assert.strictEqual(typeof badgesMod.syncHoverAndBadgeState, 'function');

  assert(Array.isArray(trayMod.TREAT_CYCLE) && trayMod.TREAT_CYCLE.length === 3);
  assert.strictEqual(typeof trayMod.buildFloatingTrayDom, 'function');
  assert.strictEqual(typeof trayMod.syncTrayChromeFrame, 'function');

  assert.strictEqual(typeof talkMod.buildTalkComposerDom, 'function');
  assert.strictEqual(typeof talkMod.renderTranscriptLog, 'function');
  assert.strictEqual(typeof talkMod.syncTalkComposerFrame, 'function');

  console.log(JSON.stringify({
    qolModularCrudSuite: 'PASS',
    crudOperationsVerified: ['create', 'read', 'list', 'update', 'remove', 'reset', 'corruptRecovery', 'schemaGuard', 'rpcFallback'],
    overlaySubmodulesVerified: ['speech_sanitizer', 'speech_and_badges', 'tray_chrome', 'talk_composer', 'overlay_runtime'],
  }));
}

runModularCrudTests().catch((err) => {
  console.error('test_qol_modular_crud FAILED:', err);
  process.exit(1);
});
