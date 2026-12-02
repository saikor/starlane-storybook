const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { KEY } = require('../miniprogram/utils/storage');
const sourcePath = path.resolve(__dirname, '../miniprogram/pages/studio/studio.js');

// Logic harness only. This does not emulate native movable-view or render WXML.
function studio(initial = {}) {
  let definition;
  const memory = structuredClone(initial);
  const scheduled = new Map();
  let timer = 0;
  const api = {
    getStorageSync(key) { return memory[key]; },
    setStorageSync(key, value) { memory[key] = structuredClone(value); },
    createSelectorQuery() {
      return { in() { return this; }, select() { return this; }, boundingClientRect(callback) { this.callback = callback; return this; }, exec() { this.callback({ left: 20, top: 40, width: 510, height: 300 }); } };
    },
    showToast() {}, showModal() {},
    createInnerAudioContext() { return { onError() {}, stop() {}, play() {}, destroy() {} }; }
  };
  vm.runInNewContext(fs.readFileSync(sourcePath, 'utf8'), {
    require: createRequire(sourcePath), wx: api, Page(value) { definition = value; },
    setTimeout(callback) { timer += 1; scheduled.set(timer, callback); return timer; },
    clearTimeout(id) { scheduled.delete(id); }
  }, { filename: sourcePath });
  const page = { ...definition, data: structuredClone(definition.data), setData(value, callback) { Object.assign(this.data, value); if (callback) callback(); } };
  page.onLoad(); page.onReady();
  return { page, api, memory, flush() { const callbacks = [...scheduled.values()]; scheduled.clear(); callbacks.forEach((callback) => callback()); } };
}
function itemEvent(id, detail = {}) { return { currentTarget: { dataset: { id } }, detail }; }

test('adding, copying, click-moving and undo preserve original and saved scene', () => {
  const { page, memory } = studio();
  page.onAdd({ currentTarget: { dataset: { asset: 'rabbit' } } });
  const original = structuredClone(page._history.scene.items[0]);
  page.onCopy();
  const copyId = page.data.selectedId;
  assert.notEqual(copyId, original.id);
  page.onStageTap({ changedTouches: [{ clientX: 450, clientY: 230 }] });
  assert.equal(page._history.scene.items[0].x, original.x);
  assert.ok(page._history.scene.items[1].x > original.x);
  assert.deepEqual(memory[KEY].scene, page._history.scene);
  page.onUndo(); page.onUndo();
  assert.equal(page._history.scene.items.length, 1);
  assert.equal(page._history.scene.items[0].id, original.id);
});

test('native drag is one undo step and is saved even when backgrounded before touchend timer', () => {
  const { page, memory, flush } = studio();
  page.onAdd({ currentTarget: { dataset: { asset: 'bear' } } });
  const id = page.data.selectedId;
  const before = JSON.stringify(page._history.scene);
  const previousSteps = page._history.past.length;
  page.onItemStart(itemEvent(id));
  page.onItemChange(itemEvent(id, { source: 'touch', x: 100, y: 70 }));
  page.onItemChange(itemEvent(id, { source: 'touch', x: 200, y: 130 }));
  assert.equal(JSON.stringify(memory[KEY].scene), before);
  page.onItemEnd(); page.onHide(); flush();
  assert.equal(page._history.past.length, previousSteps + 1);
  assert.deepEqual(memory[KEY].scene, page._history.scene);
  page.onUndo(); assert.equal(JSON.stringify(page._history.scene), before);
});

test('programmatic movable change does not create a phantom edit', () => {
  const { page } = studio();
  page.onAdd({ currentTarget: { dataset: { asset: 'cake' } } });
  const before = JSON.stringify(page._history);
  page.onItemStart(itemEvent(page.data.selectedId));
  page.onItemChange(itemEvent(page.data.selectedId, { source: '', x: 300, y: 200 }));
  page._finishDrag();
  assert.equal(JSON.stringify(page._history), before);
});

test('failed writes stay dirty and retry succeeds without pretending the first save worked', () => {
  const { page, api } = studio();
  const write = api.setStorageSync;
  api.setStorageSync = () => { throw new Error('quota'); };
  page.onAdd({ currentTarget: { dataset: { asset: 'plate' } } });
  assert.equal(page.data.saveFailed, true);
  assert.equal(page._dirty, true);
  api.setStorageSync = write;
  page.onRetrySave();
  assert.equal(page.data.saveFailed, false);
  assert.equal(page._dirty, false);
});

test('protected original is not overwritten by creation, background or cancelled replacement', () => {
  const { page, api, memory } = studio({ [KEY]: { schemaVersion: 99, retain: 'original' } });
  page.onAdd({ currentTarget: { dataset: { asset: 'plant' } } });
  page.onHide();
  assert.equal(memory[KEY].schemaVersion, 99);
  api.showModal = (options) => options.success({ confirm: false });
  page.onRetrySave();
  assert.equal(memory[KEY].schemaVersion, 99);
  assert.equal(page.data.storageProtected, true);
});
