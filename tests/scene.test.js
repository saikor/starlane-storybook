const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../miniprogram/core/scene');

test('copy creates an independent instance and undo restores the complete pre-action scene', () => {
  const first = core.apply(core.emptyScene(), { type: 'add', id: 'a', assetId: 'rabbit', x: .2, y: .3 });
  const history = core.commit(core.createHistory(first), core.apply(first, { type: 'copy', id: 'a', newId: 'b' }));
  const moved = core.apply(history.scene, { type: 'move', id: 'b', x: .9, y: .8 });
  assert.equal(moved.items[0].x, .2);
  assert.equal(history.scene.items[1].x, .28);
  assert.deepEqual(core.undo(core.commit(history, moved)).scene, history.scene);
  assert.deepEqual(core.undo(history).scene, first);
});

test('a drag with multiple intermediate positions creates one history entry when committed', () => {
  const history = core.createHistory(core.apply(core.emptyScene(), { type: 'add', id: 'a', assetId: 'cake' }));
  let draft = history.scene;
  for (let i = 1; i < 20; i += 1) draft = core.apply(draft, { type: 'move', id: 'a', x: i / 20, y: .4 });
  const end = core.commit(history, draft);
  assert.equal(end.past.length, 1);
  assert.deepEqual(core.undo(end).scene, history.scene);
});

test('off-stage coordinates clamp, round trips survive changes to the viewport', () => {
  const scene = core.apply(core.emptyScene(), { type: 'add', id: 'a', assetId: 'cookie', x: -3, y: 9 });
  assert.equal(scene.items[0].x, 0); assert.equal(scene.items[0].y, 1);
  for (const bounds of [{ width: 510, height: 300 }, { width: 680, height: 400 }]) {
    const item = { ...scene.items[0], x: .3, y: .7 };
    const px = core.toPixels(item, bounds, 60);
    const restored = core.fromPixels(px.px, px.py, bounds, 60);
    assert.ok(Math.abs(restored.x - .3) < 1e-12);
    assert.ok(Math.abs(restored.y - .7) < 1e-12);
  }
});

test('front and remove keep meaningful order and reject duplicate instance ids', () => {
  let scene = core.emptyScene();
  scene = core.apply(scene, { type: 'add', id: 'a', assetId: 'rabbit' });
  scene = core.apply(scene, { type: 'add', id: 'b', assetId: 'bear' });
  assert.equal(core.apply(scene, { type: 'copy', id: 'a', newId: 'b' }), scene);
  const front = core.apply(scene, { type: 'front', id: 'a' });
  assert.deepEqual(front.items.map((item) => item.id), ['b', 'a']);
  assert.deepEqual(core.apply(front, { type: 'remove', id: 'b' }).items.map((item) => item.id), ['a']);
  assert.equal(scene.items.length, 2);
});

test('invalid or future scene data does not enter history', () => {
  const history = core.createHistory(core.emptyScene());
  assert.equal(core.commit(history, { background: 'bad', items: [] }), history);
  assert.equal(core.validScene({ background: 'shop', items: [{ id: 'a', assetId: 'unknown', x: 0, y: 0, expression: 'happy' }] }), false);
  assert.equal(core.validScene({ background: 'shop', items: Array(core.MAX_ITEMS + 1).fill({}) }), false);
});
