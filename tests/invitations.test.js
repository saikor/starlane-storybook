const test = require('node:test');
const assert = require('node:assert/strict');
const { tasks } = require('../miniprogram/config/invitations');
const core = require('../miniprogram/core/invitations');
const session = (id) => core.createSession(id, `test_${id}`);

test('all fixed math tasks stay within range, including zero, ten and twenty boundaries', () => {
  for (const task of tasks.filter((entry) => entry.kind === 'math')) {
    const result = core.answer(task);
    assert.ok(result >= 0 && result <= task.limit);
    assert.ok(task.a <= task.limit && task.b <= task.limit);
    assert.ok(task.audio.endsWith(`${task.id}.wav`));
  }
  assert.equal(core.answer(tasks.find((task) => task.id === 'sub_20_20')), 0);
  assert.equal(core.answer(tasks.find((task) => task.id === 'add_6_4')), 10);
  assert.equal(core.answer(tasks.find((task) => task.id === 'add_15_5')), 20);
});

test('range and regrouping are explicit, not automatically unlocked or increased', () => {
  assert.equal(core.settings({ range: 99 }).range, 10);
  assert.ok(core.available('math', { range: 10 }).every((task) => task.limit === 10));
  const basic = core.available('math', { range: 20, regrouping: false });
  assert.ok(basic.every((task) => task.limit === 20 && !task.regrouping));
  const challenge = core.available('math', { range: 20, regrouping: true });
  assert.ok(challenge.some((task) => task.id === 'add_8_5'));
  assert.ok(challenge.some((task) => task.id === 'sub_13_6'));
  for (const kind of ['math', 'match', 'share', 'sort']) assert.ok(core.available(kind, { range: 20 }).length);
});

test('wrong review is retryable, finish requires a successful review and is terminal', () => {
  let state = session('add_7_2');
  assert.equal(core.reduce(state, { type: 'finish' }), state);
  state = core.reduce(state, { type: 'answer', value: 8 });
  state = core.reduce(state, { type: 'check' });
  assert.equal(state.review.ok, false);
  assert.equal(core.reduce(state, { type: 'check' }), state);
  assert.equal(core.reduce(state, { type: 'finish' }), state);
  state = core.reduce(state, { type: 'answer', value: 9 });
  assert.equal(state.status, 'playing');
  state = core.reduce(core.reduce(state, { type: 'check' }), { type: 'finish' });
  assert.equal(state.status, 'done');
  assert.equal(core.reduce(state, { type: 'cancel' }), state);
  assert.equal(core.summary(state).checks, 2);
  assert.equal(core.summary(state).help, 'none');
});

test('numeric input rejects out-of-range or non-integer answers; replay never costs anything', () => {
  let state = session('sub_10_10');
  for (const value of [-1, 11, .5, NaN, '0']) assert.equal(core.reduce(state, { type: 'answer', value }), state);
  for (let i = 0; i < 50; i += 1) state = core.reduce(state, { type: 'replay' });
  state = core.reduce(state, { type: 'answer', value: 0 });
  assert.equal(core.evaluate(state), true);
  assert.equal(state.replays, 50);
  assert.equal(state.assisted, false);
});

test('sharing accepts several positive partitions and equality only when requested', () => {
  for (const left of [1, 2, 3, 4, 5]) {
    const state = { ...session('share_6'), bowls: [left, 6 - left] };
    assert.equal(core.evaluate(state), true);
  }
  assert.equal(core.evaluate({ ...session('share_6'), bowls: [0, 6] }), false);
  assert.equal(core.evaluate({ ...session('share_equal_8'), bowls: [3, 5] }), false);
  assert.equal(core.evaluate({ ...session('share_equal_8'), bowls: [4, 4] }), true);
  let state = session('share_12');
  assert.equal(core.reduce(state, { type: 'share', bowl: 0, amount: -1 }), state);
  state = core.reduce(state, { type: 'share', bowl: 0, amount: 5 });
  state = core.reduce(state, { type: 'share', bowl: 1, amount: 5 });
  assert.equal(core.reduce(state, { type: 'share', bowl: 1, amount: 5 }), state);
  assert.equal(state.bowls[0] + state.bowls[1], 10);
});

test('one-to-one placement can be taken back; sort allows correcting a selected destination', () => {
  let match = session('match_3');
  for (let index = 0; index < 3; index += 1) match = core.reduce(match, { type: 'cup', index });
  assert.equal(core.evaluate(match), true);
  match = core.reduce(match, { type: 'cup', index: 1 });
  assert.equal(core.evaluate(match), false);
  let sort = session('sort_snacks_shapes');
  sort = core.reduce(sort, { type: 'assign', item: 'cake', bin: 'shape' });
  assert.equal(sort.assignments.cake, 'shape');
  assert.equal(core.evaluate(sort), false);
  sort = core.reduce(sort, { type: 'assign', item: 'cake', bin: 'snack' });
  assert.equal(sort.assignments.cake, 'snack');
});

test('assistant demonstrates a valid solution but never finishes automatically', () => {
  const originalTasks = JSON.stringify(tasks);
  for (const task of tasks) {
    const state = core.reduce(session(task.id), { type: 'assist' });
    assert.equal(core.evaluate(state), true);
    assert.equal(state.status, 'playing');
    assert.equal(state.assisted, true);
    assert.equal(core.summary(state), null);
    assert.equal(core.summary(core.reduce(state, { type: 'cancel' })).help, 'assistant');
  }
  assert.equal(JSON.stringify(tasks), originalTasks);
});
