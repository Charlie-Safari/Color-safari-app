import test from 'node:test';
import assert from 'node:assert/strict';
import { numberBookPages, coloringPageCount, coloringPageNumber } from '../app/book-numbering.js';
import { artworkLabel, collections, defaultBookId, findOwnedPage, ownedPages } from '../app/coloring-pages.js';
import { bookQuote, catalogPrice, wholeBookPrice } from '../app/pricing.js';

test('mixed editions use separate coloring and Roman sequences without charging for extras', () => {
  const extra = { colorable: false };
  const sheets = [extra, { slug: 'a' }, extra, extra, { slug: 'b' }, extra, { slug: 'c' }, extra];
  const book = { kind: 'book', ...numberBookPages(sheets) };
  assert.deepEqual(book.sheets.map(page => page.pageNumber), ['I', 1, 'II', 'III', 2, 'IV', 3, 'V']);
  assert.equal(extra.pageNumber, undefined);
  assert.deepEqual(book.pages.map(page => page.slug), ['a', 'b', 'c']);
  assert.deepEqual(ownedPages(book).map(page => page.slug), ['a', 'b']);
  assert.deepEqual(book.pages.map((_, index) => catalogPrice(book, index)), [0, 0, 1]);
  assert.equal(book.totalPages, 3);
  assert.equal(coloringPageCount(book), '3 coloring pages');
  assert.equal(wholeBookPrice(book.totalPages), 2.25);
  assert.match(bookQuote(book), /2\.25/);
});

test('extra sheets in any position keep save indexes stable and use subtractive Roman notation', () => {
  const extra = { colorable: false };
  const numbered = numberBookPages([{ slug: 'a' }, ...Array(49).fill(extra), { slug: 'b' }]);
  assert.deepEqual(numbered.pages.map(page => page.pageNumber), [1, 2]);
  assert.equal(numbered.sheets[9].pageNumber, 'IX');
  assert.equal(numbered.sheets[49].pageNumber, 'XLIX');
  assert.equal(numbered.totalPages, 2);
  assert.equal(numberBookPages([extra]).totalPages, 0);
  assert.equal(coloringPageCount(numberBookPages([extra, {}])), '1 coloring page');
});

test('Jungle preview has no guessed total and preserves links, labels and the page 3 lock', () => {
  const book = collections[defaultBookId];
  assert.equal(book.totalPages, null);
  assert.equal(coloringPageCount(book), '2 coloring pages in this preview');
  assert.equal(book.sheets[0].pageNumber, 'I');
  assert.equal(book.sheets[0].image, book.cover);
  assert.equal(ownedPages(book).length, 2);
  assert.equal(book.lockedPreview, true);
  assert.equal(coloringPageNumber(book, 2), 3);
  for (const [index, slug] of ['jungle-hide-and-seek', 'toucan-by-the-stream'].entries()) {
    assert.deepEqual(findOwnedPage(slug), { bookId: defaultBookId, index });
    assert.equal(artworkLabel({ page: index }), 'Jungle Safari · Page ' + (index + 1));
  }
  assert.equal(artworkLabel({ bookId: 'blank-canvas', page: 0 }), 'Original drawing');
  assert.equal(artworkLabel({ bookId: 'awareness-and-support', page: 0 }), 'Awareness and Support · Afghan Women');
});
