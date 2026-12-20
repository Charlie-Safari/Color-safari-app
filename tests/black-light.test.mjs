import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { blackLightPages } from '../app/black-light-pages.mjs';
import { collections, ownedPages, findOwnedPage, isOfficialPage } from '../app/coloring-pages.js';
import { pagePrice, pageQuote } from '../app/pricing.js';
import { exploreLayout } from '../app/explore-categories.js';
import blackLight from '../api/black-light.mjs';

test('10 individual Black Light pages offer monthly and lifetime access, never free starter pages', async () => {
  assert.equal(blackLightPages[0].id, 'octopus-reef');
  assert.deepEqual(blackLightPages.map(p => p.level), [
    ...Array(4).fill('Easy'), ...Array(3).fill('Intermediate'), ...Array(3).fill('Most Difficult'),
  ]);
  assert.equal(new Set(blackLightPages.map(p => p.id)).size, 10);
  for (const tier of ['kinder','explorer','adventurer','seeker','guide']) {
    assert.equal(exploreLayout(tier).includes('black-light'), !['kinder','explorer'].includes(tier));
  }
  for (const page of blackLightPages) {
    assert.equal(pagePrice(page.slug, 0), 1);
    assert.match(pageQuote(collections[page.slug], 0), /Rent for one month .*Buy for life · 1 Royal Coin$/);
    assert.equal(isOfficialPage(page.slug, 0), true);
    assert.equal(findOwnedPage(page.slug), undefined);
    assert.deepEqual(ownedPages(collections[page.slug]), []);
    assert.equal(page.image, undefined);
    const art = await readFile(new URL('../server/black-light/' + page.id + '.png', import.meta.url));
    assert.equal(art.readUInt32BE(16), page.width);
    assert.equal(art.readUInt32BE(20), page.height);
    const pdf = await readFile(new URL('../server/black-light/' + page.id + '.pdf', import.meta.url));
    assert.equal(pdf.toString('ascii', 0, 5), '%PDF-');
    const small = await readFile(new URL('../server/black-light/' + page.id + '.webp', import.meta.url));
    assert.ok(small.length < art.length / 10);
  }
});

test('server requires fresh authorization for each full-size PNG and PDF', async t => {
  const config = { SUPABASE_URL: 'https://example.invalid', SUPABASE_PUBLISHABLE_KEY: 'mock' };
  for (const [key, value] of Object.entries(config)) {
    const before = process.env[key];
    process.env[key] = value;
    t.after(() => { if (before === undefined) delete process.env[key]; else process.env[key] = before; });
  }
  let rights = {}, buying = '';
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.headers.authorization, 'Bearer local');
    if (buying) {
      const rpc = buying === 'own' ? 'safari_buy_black_light' : 'safari_unlock_black_light';
      assert.equal(url, config.SUPABASE_URL + '/rest/v1/rpc/' + rpc);
      assert.deepEqual(JSON.parse(options.body), { p_owner: 'artist', p_page: 'octopus-reef' });
      return Response.json({ status: 'insufficient' });
    }
    assert.equal(url, config.SUPABASE_URL + '/rest/v1/rpc/safari_black_light_access');
    assert.deepEqual(JSON.parse(options.body), { p_owner: 'artist' });
    return Response.json(rights);
  });
  async function request(action, id = 'octopus-reef', authorization = 'Bearer local') {
    const req = { headers: { authorization }, method: 'POST', url: '/api/black-light?owner=artist&action=' + action + '&id=' + id };
    const res = {
      setHeader(key, value) { this[key] = value; },
      writeHead(status) { this.status = status; return this; },
      end(body) { this.body = body; },
    };
    await blackLight(req, res);
    assert.equal(res['Cache-Control'], 'private, no-store');
    if (res.status !== 200) assert.equal(res.body, undefined);
    return res;
  }
  assert.equal((await request('png', 'octopus-reef', '')).status, 401);
  assert.equal((await request('png', '../other')).status, 400);
  for (const type of ['png','pdf','thumbnail']) {
    rights = {};
    assert.equal((await request(type)).status, 403);
    rights = { 'octopus-reef': new Date(Date.now() - 60000).toISOString() };
    assert.equal((await request(type)).status, 403);
    rights = { 'octopus-reef': new Date(Date.now() + 60000).toISOString() };
    assert.equal((await request(type, 'canopy-duet')).status, 403);
    assert.ok((await request(type)).body.length > 1000);
    rights = { 'octopus-reef': 'infinity' };
    assert.equal((await request(type, 'canopy-duet')).status, 403);
    assert.ok((await request(type)).body.length > 1000);
    rights = { 'octopus-reef': 'unknown' };
    assert.equal((await request(type)).status, 403);
  }
  for (buying of ['own', 'unlock']) {
    assert.equal((await request(buying, 'octopus-reef', '')).status, 401);
    assert.equal((await request(buying, 'unknown')).status, 400);
    const response = await request(buying);
    assert.equal(response.status, 200);
    assert.deepEqual(JSON.parse(response.body), { status: 'insufficient' });
  }
});
