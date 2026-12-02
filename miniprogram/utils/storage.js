const { emptyScene, validScene } = require('../core/scene');
const KEY = 'starlane_scene_v1';
const BACKUP_KEY = 'starlane_scene_backup_v1';

function decode(raw) {
  if (!raw || raw.schemaVersion !== 1 || !validScene(raw.scene)) return null;
  return JSON.parse(JSON.stringify(raw.scene));
}

function createStorage(api) {
  let blocked = false;
  let lastGood = null;
  return {
    load() {
      try {
        const raw = api.getStorageSync(KEY);
        if (raw === '' || raw === undefined || raw === null) {
          // A backup may survive an interrupted/manual deletion of the primary slot.
          const backup = decode(api.getStorageSync(BACKUP_KEY));
          lastGood = backup;
          return { scene: backup || emptyScene(), status: backup ? 'recovered' : 'new' };
        }
        const scene = decode(raw);
        if (scene) { lastGood = scene; return { scene, status: 'loaded' }; }
        const backup = decode(api.getStorageSync(BACKUP_KEY));
        // Do not overwrite unreadable/possibly newer data without adult consent.
        blocked = true;
        lastGood = backup;
        return { scene: backup || emptyScene(), status: backup ? 'recovered-blocked' : 'blocked' };
      } catch (error) {
        blocked = true;
        return { scene: emptyScene(), status: 'blocked' };
      }
    },
    save(scene) {
      if (blocked) return { ok: false, reason: 'protected' };
      if (!validScene(scene)) return { ok: false, reason: 'invalid' };
      const envelope = { schemaVersion: 1, scene: JSON.parse(JSON.stringify(scene)) };
      try {
        if (lastGood) api.setStorageSync(BACKUP_KEY, { schemaVersion: 1, scene: lastGood });
        api.setStorageSync(KEY, envelope);
        lastGood = envelope.scene;
        return { ok: true };
      } catch (error) {
        return { ok: false, reason: 'write' };
      }
    },
    allowReplacement() { blocked = false; }
  };
}
module.exports = { KEY, BACKUP_KEY, decode, createStorage };
