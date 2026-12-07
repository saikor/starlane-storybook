const { emptyScene, validScene } = require('./scene');
const { covers } = require('../config/covers');
const MAX_PAGES = 3;
const clone = (value) => JSON.parse(JSON.stringify(value));
let sequence = 0;
function newId(prefix = 'id') { sequence += 1; return `${prefix}_${Date.now()}_${sequence}`; }
function emptyLibrary() { return { books: [], activeBookId: '' }; }
function createBook(coverId = 'berry', scene = emptyScene(), id = newId) {
  const cover = covers.find((entry) => entry.id === coverId) || covers[0];
  const page = { id: id('page'), scene: clone(scene) };
  return { id: id('book'), coverId: cover.id, title: cover.title, pages: [page], activePageId: page.id };
}
function validLibrary(library) {
  if (!library || !Array.isArray(library.books) || typeof library.activeBookId !== 'string') return false;
  const ids = new Set();
  function unique(id) { if (typeof id !== 'string' || !id || ids.has(id)) return false; ids.add(id); return true; }
  return library.books.every((book) => book && unique(book.id)
    && covers.some((cover) => cover.id === book.coverId) && typeof book.title === 'string' && book.title.length <= 40
    && Array.isArray(book.pages) && book.pages.length >= 1 && book.pages.length <= MAX_PAGES
    && book.pages.some((page) => page && page.id === book.activePageId)
    && book.pages.every((page) => page && unique(page.id) && validScene(page.scene)))
    && (library.books.length === 0 ? library.activeBookId === '' : library.books.some((book) => book.id === library.activeBookId));
}
function addBook(library, book) {
  const next = { ...clone(library), books: [...clone(library.books), clone(book)], activeBookId: book.id };
  return validLibrary(next) ? next : library;
}
function replaceBook(library, book) {
  if (!library.books.some((entry) => entry.id === book.id)) return library;
  const next = { ...clone(library), books: library.books.map((entry) => clone(entry.id === book.id ? book : entry)), activeBookId: book.id };
  return validLibrary(next) ? next : library;
}
function setPageScene(library, bookId, pageId, scene) {
  const original = library.books.find((book) => book.id === bookId);
  if (!original || !original.pages.some((page) => page.id === pageId) || !validScene(scene)) return library;
  const book = clone(original);
  book.pages.find((page) => page.id === pageId).scene = clone(scene);
  book.activePageId = pageId;
  return replaceBook(library, book);
}
function selectPage(library, bookId, pageId) {
  const book = library.books.find((entry) => entry.id === bookId);
  if (!book || !book.pages.some((page) => page.id === pageId)) return library;
  return replaceBook(library, { ...book, activePageId: pageId });
}
function appendPage(library, bookId, copyPageId, id = newId) {
  const original = library.books.find((book) => book.id === bookId);
  if (!original || original.pages.length >= MAX_PAGES) return library;
  const source = copyPageId && original.pages.find((page) => page.id === copyPageId);
  if (copyPageId && !source) return library;
  const scene = source ? clone(source.scene) : emptyScene();
  scene.items.forEach((item) => { item.id = id('item'); });
  const page = { id: id('page'), scene };
  return replaceBook(library, { ...clone(original), pages: [...clone(original.pages), page], activePageId: page.id });
}
function changeCover(library, bookId, coverId) {
  const book = library.books.find((entry) => entry.id === bookId);
  const cover = covers.find((entry) => entry.id === coverId);
  if (!book || !cover) return library;
  return replaceBook(library, { ...book, coverId, title: cover.title });
}
function removeBook(library, bookId) {
  const books = library.books.filter((book) => book.id !== bookId).map(clone);
  return { books, activeBookId: books.some((book) => book.id === library.activeBookId) ? library.activeBookId : books.length ? books[0].id : '' };
}
module.exports = { MAX_PAGES, newId, emptyLibrary, createBook, validLibrary, addBook, replaceBook, setPageScene, selectPage, appendPage, changeCover, removeBook };
