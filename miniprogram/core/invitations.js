const { tasks } = require('../config/invitations');
const clone = (value) => JSON.parse(JSON.stringify(value));
function settings(raw) { return { range: raw && raw.range === 20 ? 20 : 10, regrouping: Boolean(raw && raw.regrouping === true) }; }
function available(kind, options) {
  const config = settings(options);
  return tasks.filter((task) => task.kind === kind && (!task.limit || task.limit === config.range)
    && !(task.kind === 'math' && config.range === 20 && !config.regrouping && task.regrouping));
}
function answer(task) { return task.operator === '+' ? task.a + task.b : task.a - task.b; }
function createSession(taskId, sessionId) {
  if (!tasks.some((task) => task.id === taskId) || typeof sessionId !== 'string' || !sessionId) return null;
  return { id: sessionId, taskId, status: 'playing', answer: null, bowls: [0, 0], cups: [], assignments: {}, assisted: false, visual: false, replays: 0, checks: 0, review: null };
}
function evaluate(session) {
  const task = tasks.find((entry) => entry.id === session.taskId);
  if (task.kind === 'math') return Number.isInteger(session.answer) && session.answer === answer(task);
  if (task.kind === 'match') return Array.from({ length: task.people }, (_, index) => session.cups[index] === 1).every(Boolean);
  if (task.kind === 'share') return session.bowls.every((value) => value > 0) && session.bowls[0] + session.bowls[1] === task.total && (!task.equal || session.bowls[0] === session.bowls[1]);
  return task.items.every((item) => session.assignments[item.id] === item.bin);
}
function reduce(session, action) {
  if (!session || ['done', 'cancelled'].includes(session.status)) return session;
  const task = tasks.find((entry) => entry.id === session.taskId);
  if (!task) return session;
  const next = clone(session);
  if (action.type === 'cancel') { next.status = 'cancelled'; return next; }
  if (action.type === 'replay') { next.replays += 1; return next; }
  if (action.type === 'visual') { next.visual = true; return next; }
  if (action.type === 'check') {
    if (next.status !== 'playing') return session;
    next.status = 'review'; next.review = { ok: evaluate(next) }; next.checks += 1; return next;
  }
  if (action.type === 'finish') {
    if (next.status !== 'review' || !next.review || !next.review.ok) return session;
    next.status = 'done'; return next;
  }
  if (action.type === 'resume') { next.status = 'playing'; next.review = null; return next; }
  if (action.type === 'assist') {
    if (task.kind === 'math') next.answer = answer(task);
    if (task.kind === 'share') next.bowls = task.equal ? [task.total / 2, task.total / 2] : [1, task.total - 1];
    if (task.kind === 'match') next.cups = Array(task.people).fill(1);
    if (task.kind === 'sort') task.items.forEach((item) => { next.assignments[item.id] = item.bin; });
    next.assisted = true; next.visual = true;
  } else if (action.type === 'answer' && task.kind === 'math') {
    if (!Number.isInteger(action.value) || action.value < 0 || action.value > task.limit) return session;
    next.answer = action.value;
  } else if (action.type === 'share' && task.kind === 'share') {
    if (![0, 1].includes(action.bowl) || ![-5, -1, 1, 5].includes(action.amount)) return session;
    next.bowls[action.bowl] += action.amount;
    if (next.bowls.some((value) => value < 0) || next.bowls[0] + next.bowls[1] > task.total) return session;
  } else if (action.type === 'cup' && task.kind === 'match') {
    if (!Number.isInteger(action.index) || action.index < 0 || action.index >= task.people) return session;
    next.cups[action.index] = next.cups[action.index] === 1 ? 0 : 1;
  } else if (action.type === 'assign' && task.kind === 'sort') {
    if (!task.items.some((item) => item.id === action.item) || !task.bins.some((bin) => bin.id === action.bin)) return session;
    next.assignments[action.item] = action.bin;
  } else return session;
  next.status = 'playing'; next.review = null;
  return next;
}
function summary(session) {
  if (!session || !['done', 'cancelled'].includes(session.status)) return null;
  const task = tasks.find((entry) => entry.id === session.taskId);
  return { id: session.id, taskId: task.id, kind: task.kind, outcome: session.status === 'done' ? 'completed' : 'cancelled', help: session.assisted ? 'assistant' : session.visual ? 'visual' : 'none', checks: session.checks, replays: session.replays };
}
module.exports = { settings, available, answer, createSession, evaluate, reduce, summary };
