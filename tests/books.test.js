const test = require('node:test');
const assert = require('node:assert/strict');
const books = require('../miniprogram/core/books');
const scene = require('../miniprogram/core/scene');

test('copying a page creates new ids without sharing scene objects or changing the source', () => {
  const originalScene = scene.apply(scene.emptyScene(), { type: 'add', id: 'rabbit-a', assetId: 'rabbit', x: .2, y: .4 });
  const book = books.createBook('berry', originalScene);
  const original = books.addBook(books.emptyLibrary(), book);
  const copied = books.appendPage(original, book.id, book.activePageId);
  const pages = copied.books[0].pages;
  assert.equal(pages.length, 2);
  assert.notEqual(pages[0].id, pages[1].id);
  assert.notEqual(pages[0].scene.items[0].id, pages[1].scene.items[0].id);
  const changed = books.setPageScene(copied, book.id, pages[1].id, scene.apply(pages[1].scene, { type: 'move', id: pages[1].scene.items[0].id, x: .9, y: .1 }));
  assert.equal(changed.books[0].pages[0].scene.items[0].x, .2);
  assert.equal(copied.books[0].pages[1].scene.items[0].x, .2);
  assert.equal(original.books[0].pages.length, 1);
});

test('three pages is a hard cap; invalid page source and duplicate ids cannot corrupt library', () => {
  const book = books.createBook();
  let library = books.addBook(books.emptyLibrary(), book);
  assert.equal(books.addBook(library, book), library);
  assert.equal(books.appendPage(library, book.id, 'missing'), library);
  library = books.appendPage(library, book.id, null);
  library = books.appendPage(library, book.id, null);
  assert.equal(books.appendPage(library, book.id, book.activePageId), library);
  assert.equal(books.validLibrary(library), true);
  assert.equal(library.books[0].pages.length, 3);
});

test('selecting and covering books preserve page order and other books', () => {
  const first = books.createBook('berry'); const second = books.createBook('sunny');
  let library = books.addBook(books.addBook(books.emptyLibrary(), first), second);
  library = books.appendPage(library, first.id, null);
  const pageOrder = library.books[0].pages.map((page) => page.id);
  library = books.changeCover(library, first.id, 'mint');
  assert.deepEqual(library.books[0].pages.map((page) => page.id), pageOrder);
  assert.equal(library.books[1].coverId, 'sunny');
  library = books.selectPage(library, first.id, first.pages[0].id);
  assert.equal(library.activeBookId, first.id);
  assert.equal(library.books[0].activePageId, first.pages[0].id);
  assert.equal(books.validLibrary(books.removeBook(books.removeBook(library, first.id), second.id)), true);
});
