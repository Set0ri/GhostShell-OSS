import { deferred } from './deferred.mjs';
import assert from 'node:assert/strict';
import {
  ensureShellAssets, getShellBundle, getPopcornBundle, invalidateShellAsset, registerResolvedShellBundle,
} from '../renderer/js/rpc_client.js';

const requests = [];
const host = {
  resolveAssets(ids) {
    const request = deferred();
    requests.push({ ids, ...request });
    return request.promise;
  },
};
globalThis.window = { ghostHost: host };

const first = ensureShellAssets(['alpha', 'beta', 'alpha']);
const duplicate = ensureShellAssets(['ALPHA']);
assert.deepEqual(requests.map(r => r.ids), [['alpha', 'beta']]);
invalidateShellAsset('Alpha');
const second = ensureShellAssets(['alpha']);
requests[1].resolve({ shells: { alpha: { revision: 2 } }, eat_popcorn: { revision: 2 } });
await second;
requests[0].resolve({ shells: { alpha: { revision: 1 }, beta: { revision: 1 } }, eat_popcorn: { revision: 1 } });
await Promise.all([first, duplicate]);
assert.equal(getShellBundle('alpha').revision, 2);
assert.equal(getShellBundle('beta').revision, 1);
assert.equal(getPopcornBundle().revision, 2);
await ensureShellAssets(['alpha', 'beta']);
assert.equal(requests.length, 2);

const fallback = deferred();
const started = deferred();
host.rpc = () => { started.resolve(); return fallback.promise; };
const pending = ensureShellAssets(['gamma']);
requests[2].resolve({});
await started.promise;
registerResolvedShellBundle('Gamma', { revision: 3 });
fallback.resolve({ compiled_sprites: { idle_png_base64: 'old' } });
await pending;
assert.equal(getShellBundle('gamma').revision, 3);
invalidateShellAsset('gamma');
assert.equal(getShellBundle('Gamma'), null);

const failed = ensureShellAssets(['delta']);
requests[3].reject(new Error('drive offline'));
await assert.rejects(failed, /drive offline/);
const retry = ensureShellAssets(['delta']);
requests[4].resolve({ shells: { delta: { revision: 4 } } });
await retry;
assert.equal(getShellBundle('delta').revision, 4);

const removed = ensureShellAssets(['epsilon']);
invalidateShellAsset('epsilon');
requests[5].resolve({ shells: { epsilon: { revision: 1 } } });
await removed;
assert.equal(getShellBundle('epsilon'), null);
console.log('Asset batching, invalidation, reversed completion, registration and retry passed.');
