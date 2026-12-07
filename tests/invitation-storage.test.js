const test = require('node:test');
const assert = require('node:assert/strict');
const { createInvitationStorage, ACTIVITIES_KEY } = require('../miniprogram/utils/invitation-storage');
const { createSession, reduce } = require('../miniprogram/core/invitations');
function memory(data = {}) { return { data, getStorageSync(key) { return this.data[key]; }, setStorageSync(key, value) { this.data[key] = structuredClone(value); } }; }
const cancelled = (id) => reduce(createSession('add_7_2', id), { type: 'cancel' });

test('activity records are idempotent and capped at twenty without touching any book key', () => {
  const api = memory({ starlane_library_v2: { keep: 'books' }, starlane_scene_v1: { keep: 'old' } });
  const store = createInvitationStorage(api);
  for (let i = 0; i < 25; i += 1) assert.equal(store.record(cancelled(`session_${i}`)).ok, true);
  assert.equal(api.data[ACTIVITIES_KEY].items.length, 20);
  assert.equal(store.record(cancelled('session_24')).ok, true);
  assert.equal(api.data[ACTIVITIES_KEY].items.length, 20);
  assert.deepEqual(api.data.starlane_library_v2, { keep: 'books' });
  assert.deepEqual(api.data.starlane_scene_v1, { keep: 'old' });
});

test('unknown records remain protected and failed writes can be retried', () => {
  for (const raw of [0, false, { version: 99 }, 'unrecognized']) {
    const api = memory({ [ACTIVITIES_KEY]: raw });
    assert.equal(createInvitationStorage(api).record(cancelled('one')).reason, 'protected');
    assert.deepEqual(api.data[ACTIVITIES_KEY], raw);
  }
  const api = memory(); const store = createInvitationStorage(api); const write = api.setStorageSync;
  api.setStorageSync = () => { throw Error('quota'); };
  assert.equal(store.record(cancelled('retry')).ok, false);
  api.setStorageSync = write;
  assert.equal(store.record(cancelled('retry')).ok, true);
  assert.equal(api.data[ACTIVITIES_KEY].items.length, 1);
});
