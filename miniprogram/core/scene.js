const { materialIds } = require('../config/materials');
const MAX_ITEMS = 30; // A prototype performance limit, not a reward or learning gate.
const expressions = ['happy', 'worried', 'sad'];
const clone = (value) => JSON.parse(JSON.stringify(value));
const clamp = (value) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));

function emptyScene() { return { background: 'shop', items: [] }; }

function validScene(scene) {
  if (!scene || !['shop', 'blank'].includes(scene.background) || !Array.isArray(scene.items)) return false;
  if (scene.items.length > MAX_ITEMS) return false;
  const ids = new Set();
  return scene.items.every((item) => {
    if (!item || typeof item.id !== 'string' || !item.id || ids.has(item.id)) return false;
    ids.add(item.id);
    return materialIds.includes(item.assetId) && Number.isFinite(item.x) && item.x >= 0 && item.x <= 1
      && Number.isFinite(item.y) && item.y >= 0 && item.y <= 1 && expressions.includes(item.expression);
  });
}

function apply(scene, action) {
  const next = clone(scene);
  const index = next.items.findIndex((item) => item.id === action.id);
  const item = next.items[index];
  switch (action.type) {
    case 'add':
      if (!action.id || index >= 0 || !materialIds.includes(action.assetId) || next.items.length >= MAX_ITEMS) return scene;
      next.items.push({ id: action.id, assetId: action.assetId, x: clamp(action.x), y: clamp(action.y), expression: 'happy' });
      break;
    case 'move':
      if (!item) return scene;
      item.x = clamp(action.x); item.y = clamp(action.y);
      break;
    case 'copy':
      if (!item || !action.newId || next.items.some((entry) => entry.id === action.newId) || next.items.length >= MAX_ITEMS) return scene;
      next.items.push({ ...item, id: action.newId, x: clamp(item.x + .08), y: clamp(item.y + .08) });
      break;
    case 'remove':
      if (!item) return scene;
      next.items.splice(index, 1);
      break;
    case 'front':
      if (!item) return scene;
      next.items.splice(index, 1); next.items.push(item);
      break;
    case 'expression':
      if (!item || !expressions.includes(action.value)) return scene;
      item.expression = action.value;
      break;
    case 'background':
      if (!['shop', 'blank'].includes(action.value)) return scene;
      next.background = action.value;
      break;
    default: return scene;
  }
  return JSON.stringify(next) === JSON.stringify(scene) ? scene : next;
}

function createHistory(scene) { return { scene: clone(scene), past: [] }; }
function commit(history, next) {
  if (!validScene(next) || JSON.stringify(next) === JSON.stringify(history.scene)) return history;
  return { scene: clone(next), past: [...history.past, clone(history.scene)].slice(-40) };
}
function undo(history) {
  if (!history.past.length) return history;
  return { scene: clone(history.past[history.past.length - 1]), past: history.past.slice(0, -1) };
}
function toPixels(item, bounds, size) {
  return { ...item, px: item.x * Math.max(0, bounds.width - size), py: item.y * Math.max(0, bounds.height - size) };
}
function fromPixels(x, y, bounds, size) {
  return { x: clamp(x / Math.max(1, bounds.width - size)), y: clamp(y / Math.max(1, bounds.height - size)) };
}
module.exports = { MAX_ITEMS, emptyScene, validScene, apply, createHistory, commit, undo, toPixels, fromPixels };
