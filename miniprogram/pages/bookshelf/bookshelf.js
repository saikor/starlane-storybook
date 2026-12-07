const core = require('../../core/books');
const { covers } = require('../../config/covers');
const { materials } = require('../../config/materials');
const { createLibraryStorage } = require('../../utils/library-storage');

Page({
  data: { covers, books: [], activeBookId: '', choosing: false, editingBookId: '', saveFailed: false, storageProtected: false, message: '', busy: false },
  onLoad() { this._store = createLibraryStorage(wx); },
  onShow() {
    // A failed write must remain retryable; never reload over the in-memory unsaved library.
    if (!this._dirty) {
      const loaded = this._store.load();
      this._library = loaded.library;
      this.setData({ storageProtected: loaded.status.includes('blocked'), saveFailed: loaded.status.includes('blocked'), message: loaded.status === 'migrated' ? '上次的小场景，已经装进第一本故事书啦' : loaded.status.includes('blocked') ? '旧作品已保护，请家长帮忙' : '每一本，都是你自己的小世界' });
      if (loaded.status === 'migrated') { this._dirty = true; this._save(); }
    }
    this._render();
  },
  _render() {
    this.setData({
      activeBookId: this._library.activeBookId,
      books: this._library.books.map((book) => ({
        ...book,
        cover: covers.find((cover) => cover.id === book.coverId),
        pageCount: book.pages.length,
        preview: book.pages[0].scene.items.slice(-10).map((item) => ({ ...item, left: item.x * 84, top: item.y * 72, image: materials.find((material) => material.id === item.assetId).image })),
        previewBackground: book.pages[0].scene.background
      }))
    });
  },
  _save() {
    const wasFailure = this.data.saveFailed;
    const result = this._store.save(this._library);
    this._dirty = !result.ok;
    this.setData({ saveFailed: !result.ok });
    if (!result.ok) this.setData({ message: result.reason === 'protected' ? '旧作品已保护，请家长帮忙' : '这次还没保存好，请点“重试保存”' });
    else if (wasFailure) this.setData({ message: '作品都保存好了，接着讲吧' });
    return result.ok;
  },
  _change(next) {
    this._library = next;
    this._dirty = true;
    const saved = this._save();
    this._render();
    return saved;
  },
  onNew() {
    if (this.data.storageProtected) { this.onRetry(); return; }
    if (this._dirty && !this._save()) return;
    this.setData({ choosing: true, editingBookId: '' });
  },
  onCancelCover() { this.setData({ choosing: false, editingBookId: '' }); },
  onEditCover(event) { this.setData({ choosing: true, editingBookId: event.currentTarget.dataset.id }); },
  onChooseCover(event) {
    if (this.data.busy || !this.data.choosing) return;
    const coverId = event.currentTarget.dataset.cover;
    if (!covers.some((cover) => cover.id === coverId)) return;
    const editing = this.data.editingBookId;
    const book = editing ? null : core.createBook(coverId);
    const next = editing ? core.changeCover(this._library, editing, coverId) : core.addBook(this._library, book);
    // Close the picker even if saving fails, so a second click cannot create a duplicate book.
    this.setData({ choosing: false, editingBookId: '' });
    if (this._change(next) && book) this._open(book.id);
  },
  onOpen(event) { this._open(event.currentTarget.dataset.id); },
  onContinue() { this._open(this._library.activeBookId); },
  _open(bookId) {
    if (this.data.busy || !this._library.books.some((book) => book.id === bookId)) return;
    if (this._dirty && !this._save()) return;
    this._library = core.selectPage(this._library, bookId, this._library.books.find((book) => book.id === bookId).activePageId);
    if (!this._save()) return;
    this.setData({ busy: true });
    // Keep studio at the root: a native navigation back button must not bypass save-failure handling.
    wx.redirectTo({ url: `/pages/studio/studio?bookId=${encodeURIComponent(bookId)}`, fail: () => wx.showToast({ title: '暂时没打开，再点一次试试。', icon: 'none' }), complete: () => this.setData({ busy: false }) });
  },
  onParentDelete(event) {
    if (this.data.storageProtected || (this._dirty && !this._save())) return;
    const id = event.currentTarget.dataset.id;
    const book = this._library.books.find((entry) => entry.id === id);
    if (!book) return;
    wx.showModal({ title: '请家长确认', content: `移走《${book.title}》及其全部页面。请先确认不需要保留，再输入“删除”。`, editable: true, placeholderText: '输入 删除 确认', confirmText: '确认移走', cancelText: '保留', success: (result) => {
      if (result.confirm && result.content && result.content.trim() === '删除') this._change(core.removeBook(this._library, id));
    } });
  },
  onRetry() {
    if (!this.data.storageProtected) { this._save(); return; }
    wx.showModal({ title: '请家长帮忙', content: '旧书架数据无法读取，已停止覆盖。取消保留原件；确认后将用当前可见书架替换新版本存档，旧单页源存档不改动。', confirmText: '确认替换', cancelText: '保留原件', success: (result) => {
      if (!result.confirm) return;
      this._store.allowReplacement(); this.setData({ storageProtected: false }); this._save();
    } });
  }
});
