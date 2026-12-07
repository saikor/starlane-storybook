const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { KEY } = require('../miniprogram/utils/library-storage');
const legacy = require('../miniprogram/utils/storage');
const { emptyScene } = require('../miniprogram/core/scene');
const sourcePath = path.resolve(__dirname, '../miniprogram/pages/bookshelf/bookshelf.js');
function shelf(data = {}) {
  let definition;
  const memory = structuredClone(data); const routes = [];
  const api = { getStorageSync(key) { return memory[key]; }, setStorageSync(key, value) { memory[key] = structuredClone(value); }, redirectTo(options) { routes.push(options.url); options.complete(); }, showToast() {}, showModal() {} };
  vm.runInNewContext(fs.readFileSync(sourcePath, 'utf8'), { require: createRequire(sourcePath), wx: api, Page(value) { definition = value; } });
  const page = { ...definition, data: structuredClone(definition.data), setData(value) { Object.assign(this.data, value); } };
  page.onLoad(); page.onShow();
  return { page, api, memory, routes };
}
const choose = { currentTarget: { dataset: { cover: 'berry' } } };

test('new cover selection is idempotent after picker closes; navigation opens the created book', () => {
  const { page, memory, routes } = shelf();
  page.onNew(); page.onChooseCover(choose); page.onChooseCover(choose);
  assert.equal(page._library.books.length, 1);
  assert.equal(memory[KEY].library.books.length, 1);
  assert.equal(routes.length, 1);
  assert.ok(routes[0].includes(page._library.books[0].id));
});

test('failed creation is retained in memory and retry saves without another duplicate', () => {
  const { page, api, memory, routes } = shelf();
  const write = api.setStorageSync;
  api.setStorageSync = () => { throw Error('quota'); };
  page.onNew(); page.onChooseCover(choose);
  assert.equal(page.data.saveFailed, true); assert.equal(routes.length, 0);
  page.onShow(); assert.equal(page._library.books.length, 1);
  api.setStorageSync = write; page.onRetry();
  assert.equal(memory[KEY].library.books.length, 1);
  assert.equal(page.data.saveFailed, false);
});

test('legacy single-page migration is saved only to v2 and preview references old art', () => {
  const old = { schemaVersion: 1, scene: emptyScene() };
  const { page, memory } = shelf({ [legacy.KEY]: old });
  assert.equal(page.data.books.length, 1);
  assert.equal(memory[KEY].schemaVersion, 2);
  assert.deepEqual(memory[legacy.KEY], old);
});

test('parent deletion requires matching confirmation text, cancellation leaves saved book', () => {
  const { page, api, memory } = shelf();
  page.onNew(); page.onChooseCover(choose);
  const event = { currentTarget: { dataset: { id: page._library.books[0].id } } };
  api.showModal = (options) => options.success({ confirm: true, content: 'no' });
  page.onParentDelete(event); assert.equal(memory[KEY].library.books.length, 1);
  api.showModal = (options) => options.success({ confirm: false, content: '删除' });
  page.onParentDelete(event); assert.equal(memory[KEY].library.books.length, 1);
  api.showModal = (options) => options.success({ confirm: true, content: '删除' });
  page.onParentDelete(event); assert.equal(memory[KEY].library.books.length, 0);
});
