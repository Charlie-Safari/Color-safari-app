import test from 'node:test';
import assert from 'node:assert/strict';
import { collections, ownedPages } from '../app/coloring-pages.js';
import {
  offers, rates, wheelOdds, pageQuote, dollarPrice, wholeBookPrice, generationPrice, catalogPrice, pagePrice, tokenLabel,
} from '../app/pricing.js';

test('original pages and the blank canvas stay at zero, even if rates change', () => {
  for (const id of ['jungle-safari', 'blank-canvas', 'awareness-and-support']) {
    const collection = collections[id];
    for (const [index, page] of collection.pages.slice(0, id === 'jungle-safari' ? 2 : 1).entries()) {
      assert.equal(page.alwaysFree, true);
      assert.equal(pagePrice(id, index), 0);
      assert.equal(catalogPrice({ kind: 'greeting-card', pages: [page] }, 0), 0);
    }
  }
  assert.equal(pagePrice('unpublished', 0), null);
});
test('a paid page is never included just because its metadata was added', () => {
  const book = { kind: 'book', pages: [{}, {}, {}, {}] };
  assert.deepEqual(book.pages.map((_, i) => catalogPrice(book, i)), [0, 0, 1, 1]);
  assert.equal(ownedPages(book).length, 2);
  const card = { kind: 'greeting-card', pages: [{}] };
  assert.equal(catalogPrice(card, 0), 10);
  assert.equal(ownedPages(card).length, 0);
  const support = { kind: 'standalone', pages: [{}, { tokenCost: 0.5 }] };
  assert.equal(catalogPrice(support, 0), 0);
  assert.equal(catalogPrice(support, 1), 0.5);
  assert.equal(ownedPages(support).length, 1);
  for (const tokenCost of [0.1, -1, NaN, '1']) {
    assert.throws(() => catalogPrice({ kind: 'standalone', pages: [{ tokenCost }] }, 0), RangeError);
  }
});
test('whole books cost exactly 75% of the full page count, without rounding', () => {
  assert.equal(wholeBookPrice(4), 3);
  assert.equal(wholeBookPrice(15), 11.25);
  assert.equal(wholeBookPrice(22), 16.5);
  assert.equal(tokenLabel(11.25), '🪙 11.25');
  for (const bad of [0, -2, 1.5, '15', Infinity, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => wholeBookPrice(bad), RangeError);
  }
});
test('daily allowances are shared on standard and split by source on CS+', () => {
  for (const source of ['photo', 'text']) {
    assert.equal(generationPrice('standard', source), 0);
    assert.equal(generationPrice('standard', source, { photo: 1 }), 4);
    assert.equal(generationPrice('standard', source, { text: 1 }), 4);
    assert.equal(generationPrice('cs-plus', source, { text: 1, photo: 1 }), 0);
    assert.equal(generationPrice('cs-plus', source, { [source]: 2 }), 4);
  }
  assert.equal(generationPrice('cs-plus', 'text', { photo: 3, text: 1 }), 0);
  assert.equal(generationPrice('cs-plus', 'photo', { photo: 1, text: 3 }), 0);
  for (const source of ['photo', 'text']) {
    const other = source === 'text' ? 'photo' : 'text';
    assert.equal(generationPrice('explorer', source, { [source]: 1 }), 4);
    assert.equal(generationPrice('explorer', source, { [other]: 3 }), 0);
  }
  assert.equal(generationPrice('explorer', 'photo', { photo: 2 }), 4);
  assert.throws(() => generationPrice('tokens-100', 'photo'), RangeError);
  assert.throws(() => generationPrice('standard', 'text', { text: -1 }), RangeError);
});
test('one-time pack, membership benefits and welcome amount', () => {
  assert.equal(rates.signup, 10);
  const pack = offers['tokens-100'];
  const plus = offers['cs-plus'];
  assert.deepEqual([dollarPrice(pack), pack.tokens, pack.recurring], ['$10.00', 100, false]);
  assert.deepEqual([dollarPrice(offers.explorer), offers.explorer.tokens, offers.explorer.dailyPhotos], ['$1.99', 20, 1]);
  assert.deepEqual([dollarPrice(plus), plus.tokens, plus.dailyPhotos, plus.dailyText], ['$9.99', 150, 2, 2]);
  assert.deepEqual([plus.royalCoins, plus.royalMonthCost], [1, 10]);
  assert.deepEqual([rates.neonTokens, rates.neonRoyals], [15, 1]);
  assert.ok(plus.extendedPalettes && plus.goldStar && plus.monthlyCardPdfs === 1);
});

test('regular and Royal packs are separate one-time offers', () => {
  for (const [id, price, tokens, royal] of [
    ['tokens-15', '$1.99', 15, 0], ['tokens-100', '$10.00', 100, 0],
    ['royal-1', '$1.00', 0, 1], ['royal-10', '$10.00', 0, 10],
  ]) {
    const offer = offers[id];
    assert.deepEqual([dollarPrice(offer), offer.tokens ?? 0, offer.royalCoins ?? 0, offer.recurring],
      [price, tokens, royal, false]);
  }
});

test('wheel graphics and odds table reflect the base prize distributions', () => {
  assert.deepEqual(wheelOdds.standard, [35, 30, 20, 10, 5]);
  assert.deepEqual(wheelOdds.plus, [5, 10, 20, 30, 35]);
  assert.equal(offers['cs-plus'].betterWheelOdds, true);
  assert.ok(!offers.explorer.betterWheelOdds);
});

test('exclusive editions and cause allocations are explicit and never override free art', () => {
  const exclusive = { royalCost: 2 };
  const cause = { name: 'Example', centsPerToken: 2 };
  const book = { kind: 'standalone', pages: [exclusive, { tokenCost: 3, royalCost: 1, cause }] };
  assert.equal(ownedPages(book).length, 0);
  assert.equal(catalogPrice(book, 0), null);
  assert.equal(pageQuote(book, 0), 'Buy for life · 2 Royal Coins');
  assert.match(pageQuote(book, 1), /Rent for one month.*3.*Buy for life.*1 Royal Coin.*\$0\.06 to Example/);
  assert.equal(pageQuote({ ...book, kind: 'book' }, 0), '');
  assert.equal(pageQuote({ ...book, pages: [{ ...exclusive, alwaysFree: true }] }, 0), '');
  for (const invalid of [{ royalCost: 0 }, { royalCost: 1.25 }, { tokenCost: 0.25, cause }]) {
    assert.throws(() => pageQuote({ ...book, pages: [invalid] }, 0), RangeError);
  }
});
