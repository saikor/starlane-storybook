const test = require('node:test');
const assert = require('node:assert/strict');
const { createStorage, KEY, BACKUP_KEY } = require('../miniprogram/utils/storage');
const { emptyScene, apply } = require('../miniprogram/core/scene');
const envelope = (scene) => ({ schemaVersion: 1, scene });
function memory(data = {}) {
  return { data, getStorageSync(key) { return this.data[key]; }, setStorageSync(key, value) { this.data[key] = structuredClone(value); } };
}

test('saves and restores independent scene data with a last-known-good backup', () => {
  const api = memory(); const store = createStorage(api);
  assert.equal(store.load().status, 'new');
  const first = apply(emptyScene(), { type: 'add', id: 'a', assetId: 'cake' });
  assert.equal(store.save(first).ok, true);
  const second = apply(first, { type: 'move', id: 'a', x: .9, y: .5 });
  assert.equal(store.save(second).ok, true);
  assert.deepEqual(api.data[BACKUP_KEY], envelope(first));
  const restored = createStorage(api).load();
  assert.deepEqual(restored.scene, second);
  restored.scene.items[0].x = .1;
  assert.equal(api.data[KEY].scene.items[0].x, .9);
});

test('corrupt primary recovers backup without overwriting primary until adult consent', () => {
  const api = memory({ [KEY]: { schemaVersion: 99, future: 'retain me' }, [BACKUP_KEY]: envelope(emptyScene()) });
  const store = createStorage(api);
  assert.equal(store.load().status, 'recovered-blocked');
  assert.deepEqual(store.save(emptyScene()), { ok: false, reason: 'protected' });
  assert.equal(api.data[KEY].schemaVersion, 99);
  store.allowReplacement();
  assert.equal(store.save(emptyScene()).ok, true);
  assert.equal(api.data[KEY].schemaVersion, 1);
});

test('write failure reports failure and preserves a readable prior primary', () => {
  const first = emptyScene(); const api = memory({ [KEY]: envelope(first) });
  const store = createStorage(api); store.load();
  const oldWrite = api.setStorageSync;
  api.setStorageSync = function (key, value) { if (key === KEY) throw new Error('quota'); oldWrite.call(this, key, value); };
  assert.deepEqual(store.save(apply(first, { type: 'add', id: 'a', assetId: 'bear' })), { ok: false, reason: 'write' });
  assert.deepEqual(createStorage(api).load().scene, first);
});

test('read failures are protected; missing primary can recover a valid backup', () => {
  const store = createStorage({ getStorageSync() { throw new Error('unavailable'); } });
  assert.equal(store.load().status, 'blocked');
  assert.equal(store.save(emptyScene()).reason, 'protected');
  const api = memory({ [BACKUP_KEY]: envelope(emptyScene()) });
  assert.equal(createStorage(api).load().status, 'recovered');
});
