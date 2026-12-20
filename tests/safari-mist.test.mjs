import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import safariMist from '../api/safari-mist.mjs';
import { foggedThumbnail, mistCatalog } from '../server/safari-mist.mjs';
import { collections, officialOfferPage } from '../app/coloring-pages.js';
import { blackLightPages } from '../app/black-light-pages.mjs';

const first = blackLightPages[0];
const key = first.slug + ':' + first.slug;

async function peek(query, method = 'GET') {
  const response = {
    setHeader(name, value) { this[name] = value; },
    writeHead(status, headers) { this.status = status; Object.assign(this, headers); return this; },
    end(body) { this.body = body; },
  };
  await safariMist({ method, url: '/api/safari-mist?' + new URLSearchParams(query) }, response);
  assert.equal(response['Cache-Control'], 'private, no-store');
  return response;
}

test('each paid preview is blurred for publication, with no clear version under app/', async () => {
  for (const page of blackLightPages) {
    const entry = mistCatalog.get(page.slug + ':' + page.slug);
    assert.equal(entry.path, page.thumbnail);
    await assert.rejects(readFile(new URL('../app/' + entry.path, import.meta.url)), { code: 'ENOENT' });
    const clear = await readFile(entry.file);
    const published = await foggedThumbnail(entry.file);
    const original = await sharp(clear).stats();
    const mist = await sharp(published).stats();
    assert.ok(mist.sharpness < original.sharpness * .5, page.slug);
    const result = await peek({key:page.slug + ':' + page.slug, x:500, y:500});
    assert.equal(result.status, 200);
    assert.equal(result['Content-Type'], 'image/webp');
    const size = await sharp(result.body).metadata();
    const input = await sharp(clear).metadata();
    assert.equal(size.width, 2 * Math.round(Math.min(input.width,input.height) * .18));
    assert.equal(size.height, size.width);
  }
});

test('a peek returns only the requested detail and pads corners without shifting', async () => {
  const original = sharp(await readFile(mistCatalog.get(key).file));
  const { width, height } = await original.metadata();
  const pixels = await original.greyscale().raw().toBuffer();
  for (const [x, y] of [[0,0],[1000,1000],[0,1000],[1000,0],[323,484]]) {
    const result = await peek({key,x,y, size:5000});
    const { data, info } = await sharp(result.body).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const r = info.width / 2;
    let count = 0, error = 0;
    for (let j=0; j<info.height; j++) for (let i=0; i<info.width; i++) {
      const sx = Math.round(x * width / 1000) - r + i;
      const sy = Math.round(y * height / 1000) - r + j;
      const index = 4 * (j * info.width + i);
      const inside = sx>=0 && sy>=0 && sx<width && sy<height;
      assert.equal(data[index+3], inside ? 255 : 0);
      if (inside) {
        count++;
        error += Math.abs(data[index] - pixels[sy*width + sx]);
      }
    }
    assert.ok(error/count < 12, 'fragment should align with the original thumbnail');
  }
});

test('mist rejects invalid points, private paths, freebies and unknown catalog entries', async () => {
  for (const query of [{key}, {key,x:20}, {key,x:-1,y:4}, {key,x:1001,y:0}, {key,x:'2.5',y:6}]) {
    assert.equal((await peek(query)).status,400);
  }
  for (const id of ['../black-light/octopus-reef.png','jungle-safari:jungle-hide-and-seek','uploaded-page','__proto__']) {
    assert.equal((await peek({key:id,x:20,y:20})).status,404);
  }
  assert.equal((await peek({key,x:20,y:20}, 'POST')).status,405);
});

test('book samples remain free and standard bonus pages use the offer, separate from Black Light', t => {
  const id = 'fixture-bonus';
  collections[id] = {kind:'standalone',official:true,pages:[{slug:'bonus',tokenCost:1,royalCost:1}]};
  t.after(() => { delete collections[id]; });
  assert.equal(officialOfferPage(id,0).free,false);
  assert.equal(officialOfferPage(first.slug,0),null);
  assert.equal(officialOfferPage('jungle-safari',0).free,true);
  assert.equal(officialOfferPage('jungle-safari',1).free,true);
  assert.equal(officialOfferPage('jungle-safari',2),null);
});
