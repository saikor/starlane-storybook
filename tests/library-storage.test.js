const test = require('node:test');
const assert = require('node:assert/strict');
const books = require('../miniprogram/core/books');
const scenes = require('../miniprogram/core/scene');
const storage = require('../miniprogram/utils/library-storage');
const legacy = require('../miniprogram/utils/storage');
const envelope = (library) => ({ schemaVersion: 2, library });
function memory(data = {}) { return { data, getStorageSync(key) { return this.data[key]; }, setStorageSync(key, value) { this.data[key] = structuredClone(value); } }; }

test('migrates an old single page once, retaining all original source keys', () => {
  const scene = scenes.apply(scenes.emptyScene(), { type: 'add', id: 'old-rabbit', assetId: 'rabbit', x: .4, y: .7 });
  const old = { schemaVersion: 1, scene };
  const api = memory({ [legacy.KEY]: old });
  const store = storage.createLibraryStorage(api);
  const loaded = store.load();
  assert.equal(loaded.status, 'migrated');
  assert.deepEqual(loaded.library.books[0].pages[0].scene, scene);
  assert.equal(store.save(loaded.library).ok, true);
  assert.deepEqual(api.data[legacy.KEY], old);
  const second = storage.createLibraryStorage(api).load();
  assert.equal(second.status, 'loaded'); assert.equal(second.library.books.length, 1);
});

test('failed migration writes preserve original; repeated migration identities are stable', () => {
  const old = { schemaVersion: 1, scene: scenes.emptyScene() };
  const api = memory({ [legacy.KEY]: old });
  api.setStorageSync = () => { throw Error('quota'); };
  const store = storage.createLibraryStorage(api); const loaded = store.load();
  assert.equal(store.save(loaded.library).ok, false);
  const retry = storage.createLibraryStorage(api).load();
  assert.deepEqual(retry.library, loaded.library);
  assert.deepEqual(api.data[legacy.KEY], old);
  assert.equal(api.data[storage.KEY], undefined);
});

test('roundtrip keeps book order, page order and current page and retries failed writes', () => {
  const api = memory(); const store = storage.createLibraryStorage(api); store.load();
  const first = books.createBook(); const second = books.createBook('mint');
  let library = books.addBook(books.addBook(books.emptyLibrary(), first), second);
  library = books.appendPage(library, first.id, first.activePageId);
  assert.equal(store.save(library).ok, true);
  const restored = storage.createLibraryStorage(api).load();
  assert.deepEqual(restored.library, library);
  const previous = structuredClone(api.data[storage.KEY]);
  const write = api.setStorageSync;
  api.setStorageSync = function (key, value) { if (key === storage.KEY) throw Error('quota'); write.call(this, key, value); };
  const next = books.changeCover(library, first.id, 'sunny');
  assert.equal(store.save(next).ok, false);
  assert.deepEqual(api.data[storage.KEY], previous);
  api.setStorageSync = write;
  assert.equal(store.save(next).ok, true);
  assert.deepEqual(storage.createLibraryStorage(api).load().library, next);
});

test('unknown primary with valid backup remains protected until explicit replacement', () => {
  const library = books.addBook(books.emptyLibrary(), books.createBook());
  const future = { schemaVersion: 999, raw: 'keep' };
  const api = memory({ [storage.KEY]: future, [storage.BACKUP_KEY]: envelope(library) });
  const store = storage.createLibraryStorage(api);
  assert.equal(store.load().status, 'recovered-blocked');
  assert.equal(store.save(library).reason, 'protected');
  assert.deepEqual(api.data[storage.KEY], future);
  store.allowReplacement(); assert.equal(store.save(library).ok, true);
});

test('missing primary cannot silently overwrite a malformed sole backup', () => {
  const raw = { schemaVersion: 99, keep: true };
  const api = memory({ [storage.BACKUP_KEY]: raw });
  const store = storage.createLibraryStorage(api);
  assert.equal(store.load().status, 'blocked');
  assert.equal(store.save(books.emptyLibrary()).ok, false);
  assert.deepEqual(api.data[storage.BACKUP_KEY], raw);
});

test('recovers missing primary from library backup and old legacy backup', () => {
  const library = books.addBook(books.emptyLibrary(), books.createBook());
  assert.equal(storage.createLibraryStorage(memory({ [storage.BACKUP_KEY]: envelope(library) })).load().status, 'recovered');
  const api = memory({ [legacy.KEY]: { broken: true }, [legacy.BACKUP_KEY]: { schemaVersion: 1, scene: scenes.emptyScene() } });
  assert.equal(storage.createLibraryStorage(api).load().status, 'migrated');
  assert.deepEqual(api.data[legacy.KEY], { broken: true });
});
