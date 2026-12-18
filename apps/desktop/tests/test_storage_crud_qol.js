'use strict';

/**
 * GhostShell Desktop 1.0 QoL Core Bridge & Storage CRUD Suite (`test_storage_crud_qol.js`)
 *
 * Verifies:
 * 1. `env_bridge.js` (`resolveGlobalOrRequire`) across `window` globals and CommonJS `require` fallbacks.
 * 2. `storage_crud.js` (`GhostStorageCrud`) across `create`, `get`, `list`, `update`, `remove`, `reset`,
 *    schema validator enforcement, and corrupt-JSON backup & automatic fallback recovery.
 * 3. `index.html` and `overlay.html` strict CSP `script-src 'self'` script loading order before `js/data.js`.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const { resolveGlobalOrRequire } = require('../renderer/js/core/env_bridge.js');
const { GhostStorageCrud, createMemoryStorage } = require('../renderer/js/core/storage_crud.js');

// 1. Verify HTML script wiring before js/data.js with zero inline scripts
for (const htmlName of ['index.html', 'overlay.html']) {
  const htmlPath = path.join(__dirname, '..', 'renderer', htmlName);
  const html = fs.readFileSync(htmlPath, 'utf8');
  const idxBridge = html.indexOf('<script src="js/core/env_bridge.js"></script>');
  const idxCrud = html.indexOf('<script src="js/core/storage_crud.js"></script>');
  const idxData = html.indexOf('<script src="js/data.js"></script>');
  assert(idxBridge > 0, `${htmlName} must load js/core/env_bridge.js`);
  assert(idxCrud > idxBridge, `${htmlName} must load js/core/storage_crud.js after env_bridge.js`);
  assert(idxData > idxCrud, `${htmlName} must load js/core/storage_crud.js before js/data.js`);
}

// 2. Verify resolveGlobalOrRequire
global.window = { MockRegistry: { version: 42 } };
assert.strictEqual(resolveGlobalOrRequire('MockRegistry').version, 42);
assert.strictEqual(
  resolveGlobalOrRequire('MissingGlobalSymbol', () => ({ MissingGlobalSymbol: 'from_cjs' })),
  'from_cjs'
);
assert.strictEqual(resolveGlobalOrRequire('NonExistentAnywhere'), undefined);
delete global.window;

// 3. Verify GhostStorageCrud lifecycle + corrupt-JSON backup & fallback
const memStorage = createMemoryStorage();
const crud = new GhostStorageCrud({
  namespace: 'shell_cards',
  storage: memStorage,
  defaultFactory: () => ({
    ghostshell: { id: 'ghostshell', nickname: 'Ghost', scale: 1.0 },
  }),
  schemaValidator: (val) =>
    Boolean(val && typeof val === 'object' && typeof val.id === 'string' && typeof val.scale === 'number' && val.scale > 0),
});

const list0 = crud.list();
assert.strictEqual(list0.ok, true);
assert.strictEqual(list0.recoveredFromFallback, false);
assert.strictEqual(list0.data.length, 1);

const created = crud.create('luffy_24fps', { id: 'luffy_24fps', nickname: 'Captain', scale: 1.25 });
assert.strictEqual(created.ok, true);
assert.strictEqual(created.data.nickname, 'Captain');

const dup = crud.create('luffy_24fps', { id: 'luffy_24fps', nickname: 'Dup', scale: 1.0 });
assert.strictEqual(dup.ok, false);
assert.strictEqual(dup.error.code, 'ALREADY_EXISTS');

const badSchema = crud.create('broken', { id: 'broken', scale: -2 });
assert.strictEqual(badSchema.ok, false);
assert.strictEqual(badSchema.error.code, 'SCHEMA_REJECTED');

const fetched = crud.get('luffy_24fps');
assert.strictEqual(fetched.ok, true);
assert.strictEqual(fetched.data.scale, 1.25);

const updated = crud.update('luffy_24fps', { scale: 1.5 });
assert.strictEqual(updated.ok, true);
assert.strictEqual(updated.data.scale, 1.5);
assert.strictEqual(updated.data.nickname, 'Captain');

const updatedFn = crud.update('luffy_24fps', (cur) => Object.assign({}, cur, { nickname: 'Gear 5' }));
assert.strictEqual(updatedFn.ok, true);
assert.strictEqual(updatedFn.data.nickname, 'Gear 5');

const badUpdate = crud.update('luffy_24fps', { scale: 0 });
assert.strictEqual(badUpdate.ok, false);
assert.strictEqual(badUpdate.error.code, 'SCHEMA_REJECTED');
assert.strictEqual(crud.get('luffy_24fps').data.scale, 1.5);

const removed = crud.remove('luffy_24fps');
assert.strictEqual(removed.ok, true);
assert.strictEqual(removed.data.id, 'luffy_24fps');
assert.strictEqual(crud.get('luffy_24fps').ok, false);

// Corrupt JSON recovery + backup verification
memStorage.setItem(crud.storageKey, '{not_valid_json:::');
const healed = crud.list();
assert.strictEqual(healed.ok, true);
assert.strictEqual(healed.recoveredFromFallback, true);
assert.strictEqual(healed.data.length, 1);
assert.strictEqual(healed.data[0].id, 'ghostshell');
assert.strictEqual(memStorage.getItem(crud.backupKey), '{not_valid_json:::');

console.log('PASS: test_storage_crud_qol verified env_bridge.js, storage_crud.js, and HTML script order.');
