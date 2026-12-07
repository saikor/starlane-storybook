const sceneCore = require('../../core/scene');
const { materials } = require('../../config/materials');
const bookCore = require('../../core/books');
const { createLibraryStorage } = require('../../utils/library-storage');
const { createAudio } = require('../../utils/audio');

function newId() { return bookCore.newId('item'); }

Page({
  data: {
    materials,
    items: [],
    selectedId: '',
    selectedLabel: '',
    selectedCharacter: false,
    stageWidth: 1,
    stageHeight: 1,
    itemSize: 56,
    ready: false,
    canUndo: false,
    acting: false,
    muted: false,
    background: 'shop',
    saveStatus: '准备小场景…',
    saveFailed: false,
    storageProtected: false,
    bookTitle: '',
    pageNumber: 1,
    pageCount: 1,
    pageTabs: [],
    canPrevious: false,
    canNext: false,
    canAddPage: true,
    dragging: false
  },

  onLoad(options = {}) {
    this._store = createLibraryStorage(wx);
    const loaded = this._store.load();
    this._library = loaded.library;
    this._bookId = options.bookId || this._library.activeBookId;
    this._missingBook = Boolean(options.bookId && !this._library.books.some((book) => book.id === options.bookId));
    if (!this._bookId && !this._missingBook) {
      const book = bookCore.createBook();
      this._library = bookCore.addBook(this._library, book);
      this._bookId = book.id;
      this._dirty = true;
    }
    this._histories = new Map();
    const book = this._library.books.find((entry) => entry.id === this._bookId);
    this._pageId = book && book.activePageId;
    this._history = sceneCore.createHistory(book ? book.pages.find((page) => page.id === this._pageId).scene : sceneCore.emptyScene());
    if (this._pageId) this._histories.set(this._pageId, this._history);
    this._audio = createAudio(wx, (title) => wx.showToast({ title, icon: 'none' }));
    this._bounds = null;
    this._drag = null;
    this._draft = null;
    this._visible = true;
    const protectedStorage = loaded.status === 'blocked' || loaded.status === 'recovered-blocked';
    this.setData({
      storageProtected: protectedStorage,
      saveFailed: protectedStorage,
      saveStatus: protectedStorage ? '旧作品已保护，请家长处理' : loaded.status === 'loaded' ? '接着上次的故事' : loaded.status === 'recovered' ? '已找回备份作品' : loaded.status === 'migrated' ? '上次的场景，已经装进故事书' : '选一张贴纸，开始第一页吧'
    });
    this._render();
    if (this._missingBook) {
      wx.showToast({ title: '这本故事暂时找不到，回书架看看吧。', icon: 'none' });
      wx.reLaunch({ url: '/pages/bookshelf/bookshelf' });
    } else if (loaded.status === 'migrated' || this._dirty) {
      this._dirty = true;
      this._save();
    }
  },

  onReady() { this._measure(); },
  onShow() { this._visible = true; if (this._history) this._measure(); },
  onResize() { this._finishDrag(); this._measure(); },
  onHide() {
    this._visible = false;
    this._finishDrag();
    this._audio.stop();
    if (this._dirty) this._save();
  },
  onUnload() {
    this._visible = false;
    this._finishDrag();
    if (this._dirty) this._save();
    this._audio.destroy();
    clearTimeout(this._finishTimer);
  },

  _measure() {
    if (!this._visible || this._missingBook) return;
    wx.createSelectorQuery().in(this).select('.stage-wrap').boundingClientRect((rect) => {
      if (!this._visible || !rect || !rect.width || !rect.height) return;
      const width = Math.floor(Math.min(rect.width, rect.height * 1.7));
      const height = Math.floor(width / 1.7);
      const size = Math.round(Math.max(44, Math.min(70, width * .12)));
      this.setData({ stageWidth: width, stageHeight: height, itemSize: size }, () => {
        wx.createSelectorQuery().in(this).select('.stage').boundingClientRect((bounds) => {
          if (!this._visible || !bounds) return;
          this._bounds = bounds;
          this.setData({ ready: true });
          this._render();
        }).exec();
      });
    }).exec();
  },

  _render() {
    const scene = this._history.scene;
    const selected = scene.items.find((item) => item.id === this.data.selectedId);
    const metadata = selected && materials.find((item) => item.id === selected.assetId);
    const bounds = { width: this.data.stageWidth, height: this.data.stageHeight };
    const book = this._library.books.find((entry) => entry.id === this._bookId);
    const pageIndex = book ? book.pages.findIndex((page) => page.id === this._pageId) : 0;
    this.setData({
      bookTitle: book ? book.title : '回书架看看',
      pageNumber: pageIndex + 1,
      pageCount: book ? book.pages.length : 1,
      pageTabs: book ? book.pages.map((page, index) => ({ id: page.id, number: index + 1, active: page.id === this._pageId, count: page.id === this._pageId ? scene.items.length : page.scene.items.length })) : [],
      canPrevious: pageIndex > 0,
      canNext: Boolean(book && pageIndex < book.pages.length - 1),
      canAddPage: Boolean(book && book.pages.length < bookCore.MAX_PAGES),
      items: scene.items.map((item, index) => ({
        ...sceneCore.toPixels(item, bounds, this.data.itemSize),
        image: materials.find((material) => material.id === item.assetId).image,
        character: Boolean(materials.find((material) => material.id === item.assetId).character),
        layer: index + 1,
        face: item.expression === 'happy' ? '◡' : item.expression === 'sad' ? '︵' : '﹏'
      })),
      background: scene.background,
      selectedId: selected ? selected.id : '',
      selectedLabel: metadata ? metadata.label : '',
      selectedCharacter: Boolean(metadata && metadata.character),
      canUndo: this._history.past.length > 0
    });
  },

  _change(action) {
    this._finishDrag();
    const next = sceneCore.apply(this._history.scene, action);
    const history = sceneCore.commit(this._history, next);
    if (history === this._history) return false;
    this._history = history;
    this._dirty = true;
    this._render();
    this._save();
    return true;
  },

  _save() {
    if (this._missingBook) return false;
    this._histories.set(this._pageId, this._history);
    this._library = bookCore.setPageScene(this._library, this._bookId, this._pageId, this._history.scene);
    const result = this._store.save(this._library);
    this._dirty = !result.ok;
    this.setData({
      saveFailed: !result.ok,
      saveStatus: result.ok ? '整本故事已保存在这台设备' : result.reason === 'protected' ? '旧作品已保护，请家长处理' : '还没保存好，点这里重试'
    });
    return result.ok;
  },

  onAdd(event) {
    if (!this.data.ready || this.data.acting) return;
    if (this._history.scene.items.length >= sceneCore.MAX_ITEMS) {
      wx.showToast({ title: '这一页已经很热闹啦，可以挪一挪或拿走一张。', icon: 'none' });
      return;
    }
    const id = newId();
    const offset = (this._history.scene.items.length % 5) * .055;
    this._change({ type: 'add', id, assetId: event.currentTarget.dataset.asset, x: .3 + offset, y: .4 });
    this.setData({ selectedId: id });
    this._render();
  },

  onItemStart(event) {
    if (!this.data.ready) return;
    this._finishDrag();
    const id = event.currentTarget.dataset.id;
    const selected = this._history.scene.items.find((item) => item.id === id);
    if (!selected) return;
    this._drag = { id };
    this._draft = this._history.scene;
    this.setData({ selectedId: id, dragging: true });
    // Do not rebuild movable-view nodes during an active native drag.
    const material = materials.find((entry) => entry.id === selected.assetId);
    this.setData({ selectedLabel: material.label, selectedCharacter: Boolean(material.character) });
  },

  onItemChange(event) {
    if (!this._drag || event.currentTarget.dataset.id !== this._drag.id || event.detail.source !== 'touch') return;
    const { x, y } = sceneCore.fromPixels(event.detail.x, event.detail.y, this._bounds, this.data.itemSize);
    this._draft = sceneCore.apply(this._draft, { type: 'move', id: this._drag.id, x, y });
  },

  onItemEnd() {
    clearTimeout(this._finishTimer);
    // Native change can arrive at the end of the touch; inertia/animation are disabled.
    this._finishTimer = setTimeout(() => this._finishDrag(), 32);
  },
  onItemTap() { /* Prevent a tap on a sticker from also moving it through the stage. */ },

  _finishDrag() {
    clearTimeout(this._finishTimer);
    if (!this._drag) return;
    const history = sceneCore.commit(this._history, this._draft);
    this._drag = null;
    this._draft = null;
    this.setData({ dragging: false });
    const changed = history !== this._history;
    this._history = history;
    this._render();
    if (changed) { this._dirty = true; this._save(); }
  },

  onStageTap(event) {
    this._finishDrag();
    if (!this._bounds || !this.data.selectedId) return;
    const touch = event.changedTouches && event.changedTouches[0];
    if (!touch || !Number.isFinite(touch.clientX) || !Number.isFinite(touch.clientY)) return;
    const point = sceneCore.fromPixels(
      touch.clientX - this._bounds.left - this.data.itemSize / 2,
      touch.clientY - this._bounds.top - this.data.itemSize / 2,
      this._bounds,
      this.data.itemSize
    );
    this._change({ type: 'move', id: this.data.selectedId, ...point });
  },

  onCopy() {
    const id = newId();
    if (this._history.scene.items.length >= sceneCore.MAX_ITEMS) {
      wx.showToast({ title: '先拿走一张，再复制吧。', icon: 'none' }); return;
    }
    if (this._change({ type: 'copy', id: this.data.selectedId, newId: id })) {
      this.setData({ selectedId: id }); this._render();
    }
  },
  onRemove() { this._change({ type: 'remove', id: this.data.selectedId }); },
  onFront() { this._change({ type: 'front', id: this.data.selectedId }); },
  onExpression(event) { this._change({ type: 'expression', id: this.data.selectedId, value: event.currentTarget.dataset.value }); },
  onPickNext() {
    this._finishDrag();
    const items = this._history.scene.items;
    if (!items.length) return;
    const index = items.findIndex((item) => item.id === this.data.selectedId);
    this.setData({ selectedId: items[(index + 1) % items.length].id }); this._render();
  },
  onUndo() {
    this._finishDrag();
    const next = sceneCore.undo(this._history);
    if (next === this._history) return;
    this._history = next; this._dirty = true; this._render(); this._save();
  },
  onMode() { this._finishDrag(); this.setData({ acting: !this.data.acting }); },
  _canLeavePage() {
    if (this._drag) return false;
    return !this._dirty || this._save();
  },
  _showPage(library) {
    this._audio.stop();
    this._histories.set(this._pageId, this._history);
    this._library = library;
    const book = library.books.find((entry) => entry.id === this._bookId);
    this._pageId = book.activePageId;
    const page = book.pages.find((entry) => entry.id === this._pageId);
    this._history = this._histories.get(page.id) || sceneCore.createHistory(page.scene);
    this.setData({ selectedId: '' });
    this._dirty = true;
    this._render();
    this._save();
  },
  onPageSelect(event) {
    if (!this._canLeavePage()) return;
    const id = event.currentTarget.dataset.page;
    if (id === this._pageId) return;
    this._showPage(bookCore.selectPage(this._library, this._bookId, id));
  },
  onPrevious() { this._turnPage(-1); },
  onNext() { this._turnPage(1); },
  _turnPage(direction) {
    if (!this._canLeavePage()) return;
    const book = this._library.books.find((entry) => entry.id === this._bookId);
    const index = book.pages.findIndex((page) => page.id === this._pageId);
    const target = book.pages[index + direction];
    if (target) this._showPage(bookCore.selectPage(this._library, book.id, target.id));
  },
  onNewPage() { this._appendPage(false); },
  onCopyPage() { this._appendPage(true); },
  _appendPage(copy) {
    if (!this._canLeavePage()) return;
    const next = bookCore.appendPage(this._library, this._bookId, copy ? this._pageId : null);
    if (next === this._library) {
      wx.showToast({ title: '这本已有三页啦，可以继续改，也可以回书架做一本新的。', icon: 'none' });
      return;
    }
    this.setData({ acting: false });
    this._showPage(next);
  },
  onBookshelf() {
    if (!this._canLeavePage()) return;
    this._audio.stop();
    wx.reLaunch({ url: '/pages/bookshelf/bookshelf' });
  },
  onInvitations() {
    if (this._missingBook || !this._canLeavePage()) return;
    this._audio.stop();
    wx.navigateTo({ url: `/pages/invitations/invitations?muted=${this.data.muted ? '1' : '0'}`, fail: () => wx.showToast({ title: '暂时没打开，可以继续自己的故事。', icon: 'none' }) });
  },
  onBackground() { this._change({ type: 'background', value: this.data.background === 'shop' ? 'blank' : 'shop' }); },
  onSound() { this._audio.play('/assets/audio/chime.wav'); },
  onMute() {
    const muted = !this.data.muted;
    this.setData({ muted }); this._audio.setMuted(muted);
  },
  onHelp() {
    this._audio.play('/assets/audio/welcome.wav');
    wx.showModal({
      title: '一起搭个小场景',
      content: '点右边的材料搭场景，开始演时给角色配音。“复制这一页”能留下原来的布置，接着讲下一幕；也可以加一张白纸。每本最多三页，随时回书架再做一本。作品保存在这台设备。',
      showCancel: false,
      confirmText: '知道啦'
    });
  },
  onRetrySave() {
    this._finishDrag();
    if (!this.data.storageProtected) { this._save(); return; }
    wx.showModal({
      title: '请家长帮忙处理存档',
      content: '检测到无法读取的旧存档，已停止自动覆盖。取消可保留原数据继续临时玩；确认后用当前场景替换主存档，现有备份仍保留。需要排查时请先取消。',
      confirmText: '确认替换',
      cancelText: '保留原件',
      success: (result) => {
        if (!result.confirm) return;
        this._store.allowReplacement();
        this.setData({ storageProtected: false });
        this._save();
      }
    });
  }
});
