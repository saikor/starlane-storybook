const core = require('../../core/invitations');
const { kinds, tasks, feedback } = require('../../config/invitations');
const { materials } = require('../../config/materials');
const { createAudio } = require('../../utils/audio');
const { createInvitationStorage } = require('../../utils/invitation-storage');
let sequence = 0;
const image = (id) => materials.find((item) => item.id === id).image;

Page({
  data: { kinds, task: null, status: 'menu', muted: false, rangeLabel: '10以内', choices: [], rows: [], people: [], bowls: [], bins: [], sortItems: [], selectedItem: '', remaining: 0, answer: null, visual: false, reviewOk: false, notice: '', recordNotice: '', canCheck: true },
  onLoad(options = {}) {
    this._store = createInvitationStorage(wx);
    this._settings = this._store.settings();
    this._audio = createAudio(wx, (title) => wx.showToast({ title, icon: 'none' }));
    this._audio.setMuted(options.muted === '1');
    this._cursors = {};
    this._session = null;
    this._pending = new Map();
    this.setData({ muted: options.muted === '1' });
    this._render();
  },
  onShow() { if (this._pending) this._flushRecords(); },
  onHide() { this._audio.stop(); this._flushRecords(); },
  onUnload() { this._cancel(); this._flushRecords(); this._audio.destroy(); },
  _render() {
    const session = this._session;
    const task = session && tasks.find((entry) => entry.id === session.taskId);
    const rangeLabel = this._settings.range === 10 ? '10以内' : this._settings.regrouping ? '20以内 · 含进退位' : '20以内 · 不进退位';
    if (!task) { this.setData({ task: null, status: 'menu', rangeLabel, notice: '', selectedItem: '' }); return; }
    const state = { task, rangeLabel, status: session.status, answer: session.answer, visual: session.visual, reviewOk: Boolean(session.review && session.review.ok), canCheck: task.kind !== 'math' || session.answer !== null };
    if (task.kind === 'math') {
      state.equation = `${task.a} ${task.operator === '+' ? '＋' : '－'} ${task.b} = ${session.answer === null ? '?' : session.answer}`;
      state.choices = Array.from({ length: task.limit + 1 }, (_, value) => ({ value, selected: session.answer === value }));
      const count = task.operator === '+' ? task.a + task.b : task.a;
      const result = core.answer(task);
      const cells = Array.from({ length: Math.ceil(count / 10) * 10 }, (_, index) => ({ id: index, filled: index < count, added: task.operator === '+' && index >= task.a && index < count, removed: task.operator === '-' && index >= result && index < count }));
      state.rows = Array.from({ length: cells.length / 10 }, (_, row) => ({ id: row, cells: cells.slice(row * 10, row * 10 + 10) }));
      state.visualCaption = task.operator === '+' ? `原有 ${task.a} 块，再加 ${task.b} 块` : `原有 ${task.a} 块，淡色的 ${task.b} 块送走了`;
    }
    if (task.kind === 'match') state.people = Array.from({ length: task.people }, (_, index) => ({ index, image: index % 2 ? image('bear') : image('rabbit'), cup: session.cups[index] === 1 }));
    if (task.kind === 'share') {
      state.remaining = task.total - session.bowls[0] - session.bowls[1];
      state.canAddFive = state.remaining >= 5;
      state.bowls = session.bowls.map((count, index) => ({ index, count, image: index ? image('bear') : image('rabbit'), tens: Math.floor(count / 10), ones: Array.from({ length: count % 10 }, (_, id) => ({ id })) }));
    }
    if (task.kind === 'sort') {
      state.sortItems = task.items.map((item) => ({ ...item, image: image(item.assetId), label: materials.find((entry) => entry.id === item.assetId).label, binLabel: task.bins.find((bin) => bin.id === session.assignments[item.id])?.label || '' }));
      state.bins = task.bins.map((bin) => ({ ...bin, items: state.sortItems.filter((item) => session.assignments[item.id] === bin.id) }));
      state.remaining = task.items.filter((item) => !session.assignments[item.id]).length;
    }
    this.setData(state);
  },
  _dispatch(action) {
    const next = core.reduce(this._session, action);
    if (!next || next === this._session) return false;
    this._session = next;
    this._render();
    if (next.status === 'done' || next.status === 'cancelled') this._record(next);
    return true;
  },
  onChooseKind(event) {
    if (this._session) return;
    const kind = event.currentTarget.dataset.kind;
    const options = core.available(kind, this._settings);
    if (!options.length) return;
    const cursor = this._cursors[kind] || 0;
    this._cursors[kind] = cursor + 1;
    const task = options[cursor % options.length];
    sequence += 1;
    this._session = core.createSession(task.id, `invitation_${Date.now()}_${sequence}`);
    this.setData({ notice: '', selectedItem: '' });
    this._render();
    this._audio.play(task.audio);
  },
  onAnswer(event) { if (this._dispatch({ type: 'answer', value: Number(event.currentTarget.dataset.value) })) this.setData({ notice: '' }); },
  onCup(event) { if (this._dispatch({ type: 'cup', index: Number(event.currentTarget.dataset.index) })) this.setData({ notice: '' }); },
  onShare(event) { if (this._dispatch({ type: 'share', bowl: Number(event.currentTarget.dataset.bowl), amount: Number(event.currentTarget.dataset.amount) })) this.setData({ notice: '' }); },
  onSelectItem(event) { if (this.data.status === 'done') return; this.setData({ selectedItem: event.currentTarget.dataset.item }); },
  onAssign(event) {
    if (!this.data.selectedItem) { wx.showToast({ title: '先点一张材料，再选篮子。', icon: 'none' }); return; }
    if (this._dispatch({ type: 'assign', item: this.data.selectedItem, bin: event.currentTarget.dataset.bin })) this.setData({ selectedItem: '', notice: '' });
  },
  onVisual() { this._dispatch({ type: 'visual' }); },
  onReplay() {
    if (!this._session) return;
    this._dispatch({ type: 'replay' });
    this._audio.play(this.data.task.audio);
  },
  onAssist() {
    if (this._dispatch({ type: 'assist' })) { this.setData({ notice: feedback.help.text }); this._audio.play(feedback.help.audio); }
  },
  onCheck() {
    if (this._dispatch({ type: 'check' })) {
      const result = this._session.review.ok ? feedback.ready : feedback.try;
      this.setData({ notice: result.text }); this._audio.play(result.audio);
    }
  },
  onResume() { if (this._dispatch({ type: 'resume' })) this.setData({ notice: '' }); },
  onFinish() { if (this._dispatch({ type: 'finish' })) { this.setData({ notice: feedback.done.text }); this._audio.play(feedback.done.audio); } },
  _cancel() { if (this._session && !['done', 'cancelled'].includes(this._session.status)) this._dispatch({ type: 'cancel' }); },
  _record(session) { this._pending.set(session.id, session); this._flushRecords(); },
  _flushRecords() {
    for (const [id, session] of this._pending) {
      if (this._store.record(session).ok) this._pending.delete(id);
    }
    this.setData({ recordNotice: this._pending.size ? '小记录暂时没存好，不影响你的故事' : '' });
  },
  onMenu() {
    this._cancel(); this._audio.stop(); this._session = null; this._render();
  },
  onReturn() {
    this._cancel(); this._audio.stop();
    wx.navigateBack({ delta: 1, fail: () => wx.reLaunch({ url: '/pages/bookshelf/bookshelf' }) });
  },
  onMute() { const muted = !this.data.muted; this.setData({ muted }); this._audio.setMuted(muted); },
  onParentRange() {
    if (this._session) return;
    wx.showActionSheet({ itemList: ['10以内', '20以内（不进退位）', '20以内（含进退位）'], success: (result) => {
      if (![0, 1, 2].includes(result.tapIndex)) return;
      this._settings = { range: result.tapIndex === 0 ? 10 : 20, regrouping: result.tapIndex === 2 };
      this._cursors = {}; this._render();
      if (!this._store.saveSettings(this._settings)) wx.showToast({ title: '本次已切换，下次打开可能恢复原设置。', icon: 'none' });
    } });
  }
});
