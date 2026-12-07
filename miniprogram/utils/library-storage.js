const books = require('../core/books');
const legacy = require('./storage');
const KEY = 'starlane_library_v2';
const BACKUP_KEY = 'starlane_library_backup_v2';
const absent = (value) => value === undefined || value === null || value === '';
function decode(raw) {
  return raw && raw.schemaVersion === 2 && books.validLibrary(raw.library) ? JSON.parse(JSON.stringify(raw.library)) : null;
}
function createLibraryStorage(api) {
  let blocked = false;
  let lastGood = null;
  return {
    load() {
      blocked = false;
      lastGood = null;
      try {
        const raw = api.getStorageSync(KEY);
        if (!absent(raw)) {
          const library = decode(raw);
          if (library) { lastGood = library; return { library, status: 'loaded' }; }
          const backup = decode(api.getStorageSync(BACKUP_KEY));
          blocked = true;
          lastGood = backup;
          return { library: backup || books.emptyLibrary(), status: backup ? 'recovered-blocked' : 'blocked' };
        }
        const rawBackup = api.getStorageSync(BACKUP_KEY);
        const backup = decode(rawBackup);
        if (backup) { lastGood = backup; return { library: backup, status: 'recovered' }; }
        if (!absent(rawBackup)) {
          blocked = true;
          return { library: books.emptyLibrary(), status: 'blocked' };
        }
        const old = api.getStorageSync(legacy.KEY);
        const oldBackup = api.getStorageSync(legacy.BACKUP_KEY);
        const scene = legacy.decode(old) || legacy.decode(oldBackup);
        if (scene) {
          // Deterministic book/page identities prevent duplicates if a migration write is retried.
          let counter = 0;
          const book = books.createBook('berry', scene, (prefix) => `legacy_${prefix}_${++counter}`);
          return { library: books.addBook(books.emptyLibrary(), book), status: 'migrated' };
        }
        if (!absent(old) || !absent(oldBackup)) {
          blocked = true;
          return { library: books.emptyLibrary(), status: 'blocked' };
        }
        return { library: books.emptyLibrary(), status: 'new' };
      } catch (error) {
        blocked = true;
        return { library: books.emptyLibrary(), status: 'blocked' };
      }
    },
    save(library) {
      if (blocked) return { ok: false, reason: 'protected' };
      if (!books.validLibrary(library)) return { ok: false, reason: 'invalid' };
      const envelope = { schemaVersion: 2, library: JSON.parse(JSON.stringify(library)) };
      try {
        if (lastGood) api.setStorageSync(BACKUP_KEY, { schemaVersion: 2, library: lastGood });
        api.setStorageSync(KEY, envelope);
        lastGood = envelope.library;
        return { ok: true };
      } catch (error) { return { ok: false, reason: 'write' }; }
    },
    allowReplacement() { blocked = false; }
  };
}
module.exports = { KEY, BACKUP_KEY, decode, createLibraryStorage };
