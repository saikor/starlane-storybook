const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { ACTIVITIES_KEY } = require('../miniprogram/utils/invitation-storage');
const sourcePath = path.resolve(__dirname, '../miniprogram/pages/invitations/invitations.js');
function invitation() {
  let definition; let back = 0; let stops = 0;
  const data = { starlane_library_v2: { keep: 'original' }, starlane_scene_v1: { keep: 'legacy' } };
  const api = { getStorageSync(key) { return data[key]; }, setStorageSync(key, value) { data[key] = structuredClone(value); }, showToast() {}, showActionSheet(options) { options.success({ tapIndex: 2 }); }, navigateBack() { back += 1; }, reLaunch() {}, createInnerAudioContext() { return { onError() {}, play() {}, stop() { stops += 1; }, destroy() {} }; } };
  vm.runInNewContext(fs.readFileSync(sourcePath, 'utf8'), { require: createRequire(sourcePath), wx: api, Page(value) { definition = value; } });
  const page = { ...definition, data: structuredClone(definition.data), setData(value) { Object.assign(this.data, value); } };
  page.onLoad();
  return { page, api, data, stats() { return { back, stops }; } };
}
const kind = (id) => ({ currentTarget: { dataset: { kind: id } } });

test('completion is explicit and logged once; choosing another invite and returning leaves books untouched', () => {
  const { page, data, stats } = invitation();
  page.onChooseKind(kind('math'));
  page.onAssist(); page.onCheck();
  assert.equal(page.data.status, 'review');
  assert.equal(data[ACTIVITIES_KEY], undefined);
  page.onFinish(); page.onFinish();
  assert.equal(data[ACTIVITIES_KEY].items.length, 1);
  assert.equal(data[ACTIVITIES_KEY].items[0].help, 'assistant');
  page.onMenu(); assert.equal(page.data.status, 'menu');
  page.onChooseKind(kind('share')); page.onReturn(); page.onUnload();
  assert.equal(data[ACTIVITIES_KEY].items.length, 2);
  assert.equal(data[ACTIVITIES_KEY].items[1].outcome, 'cancelled');
  assert.equal(stats().back, 1);
  assert.deepEqual(data.starlane_library_v2, { keep: 'original' });
  assert.deepEqual(data.starlane_scene_v1, { keep: 'legacy' });
});

test('parent settings do not change a running task; background stops sound and keeps draft', () => {
  const { page, stats } = invitation();
  page.onParentRange(); assert.equal(page.data.rangeLabel, '20以内 · 含进退位');
  page.onChooseKind(kind('math'));
  page.onAnswer({ currentTarget: { dataset: { value: '17' } } });
  const before = JSON.stringify(page._session);
  page.onHide(); page.onShow(); page.onParentRange();
  assert.equal(JSON.stringify(page._session), before);
  assert.ok(stats().stops > 0);
});

test('all four task views can be rendered, helped and reviewed', () => {
  const { page } = invitation();
  for (const id of ['math', 'match', 'share', 'sort']) {
    page.onChooseKind(kind(id));
    assert.equal(page.data.task.kind, id);
    page.onAssist(); page.onCheck();
    assert.equal(page.data.reviewOk, true);
    page.onMenu();
  }
});

test('failed activity logging is visible and retryable without blocking return to story', () => {
  const { page, api, data, stats } = invitation();
  const write = api.setStorageSync;
  api.setStorageSync = () => { throw Error('quota'); };
  page.onChooseKind(kind('math')); page.onAssist(); page.onCheck(); page.onFinish();
  assert.ok(page.data.recordNotice);
  api.setStorageSync = write; page.onShow();
  assert.equal(page.data.recordNotice, '');
  assert.equal(data[ACTIVITIES_KEY].items.length, 1);
  page.onReturn(); assert.equal(stats().back, 1);
});
