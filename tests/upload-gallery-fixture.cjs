// Run through coverage-browser.cjs using the app's normal workspace controls.
const assert = require('node:assert/strict');

module.exports = async function checkUploadGallery(page, origin) {
  await page.route(origin + '/app.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: "import {createWorkspace} from './workspace.js'; window.createWorkspace = createWorkspace;",
  }));
  await page.goto(origin);
  const file = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 120;
    canvas.height = 80;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 120, 80);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 12, 80, 50);
    const image = canvas.toDataURL();
    const owner = 'supabase:reader';
    const pages = new Map();
    window.uploadAttempts = [];
    const gallery = [
      ['own-draft', 'draft', 'Reader’s sketch', owner, false, null],
      ['own-post', 'post', 'Sunset skies', owner, false, null],
      ['remix-draft', 'draft', 'Still coloring', 'supabase:harmony', true, null],
      ['remix-done', 'draft', 'Holiday lights', 'supabase:harmony', true, 99],
      ['remix-post', 'post', 'Disco Gerry!', 'supabase:harmony', true, null],
      ['official', 'draft', 'Jungle', null, false, null],
    ].map(([id, kind, title, originalOwner, isRemix, finishedAt]) => ({
      id, kind, title, originalOwner, isRemix, finishedAt, owner, art: image, page: 0, updated: 125,
      bookId: originalOwner ? 'uploaded-' + id : 'jungle-safari',
      originalTitle: originalOwner ? 'Gerry Giraffe Sunset' : null,
    }));
    const workspace = window.createWorkspace({
      cloud: {
        listFeed: async () => ({items: [], next: null}),
        listColorThis: async () => [], listCurrentProjects: async () => [],
        listDinerPages: async () => [], listArtwork: async () => gallery,
        getArtistProfile: async () => ({exploredBooks: [], earnedCards: []}),
        listUploadedPages: async () => [...pages.values()],
        async saveUploadedPage(account, source, draft) {
          if (account !== owner || source.colorableTemplate !== true) throw new Error('Incorrect upload owner or line art');
          window.uploadAttempts.push(source.id);
          if (window.uploadAttempts.length === 1) throw new Error('Test failed connection');
          pages.set(source.id, {...source, original_title: source.title, colorable_template: true});
          return draft ? [{...draft, revision: 1}] : source.id;
        },
        async getUploadedPage(account, bookId) { return pages.get(bookId.slice(9)); },
        async saveArtworks(account, items) { return items.map(row => ({...row, revision: 1})); },
      },
    });
    document.getElementById('signup-loading').close();
    window.openUploadFixture = (guest = false) => workspace.open(guest ? null : {id: 'reader', user_metadata: {username: 'Reader'}},
      {provider: 'supabase', destination: 'draw'});
    window.openUploadFixture();
    return image.split(',')[1];
  });
  const image = {name:'sunset.png', mimeType:'image/png', buffer:Buffer.from(file, 'base64')};
  await page.locator('#draw-upload').click();
  await page.locator('#upload-own-file').setInputFiles(image);
  const input = page.locator('#upload-page-title');
  const save = page.locator('#upload-page-save');
  const studio = page.locator('#draw-studio');
  await input.waitFor();
  assert.equal(await studio.isVisible(), false);
  assert.equal((await page.locator('#upload-original-preview').getAttribute('src')).startsWith('data:image/png'), true);
  assert.equal(await page.evaluate(() => window.uploadAttempts.length), 0);
  await save.click();
  assert.equal(await page.evaluate(() => window.uploadAttempts.length), 0);
  await input.fill('Gerry Giraffe Sunset');
  await save.click();
  await page.waitForFunction(() => window.uploadAttempts.length === 1 && !document.querySelector('#upload-page-save').disabled);
  assert.equal(await studio.isVisible(), false);
  assert.equal(await input.inputValue(), 'Gerry Giraffe Sunset');
  await save.click();
  await studio.waitFor();
  await page.locator('#studio-canvas').waitFor();
  assert.equal(await page.evaluate(() => new Set(window.uploadAttempts).size), 1);
  await page.locator('#studio-close').click();
  await studio.waitFor({state:'hidden'});
  await page.locator('button[data-destination=draw]').click();
  const original = page.locator('#my-pages-list').getByRole('button', {name:'Color Gerry Giraffe Sunset'});
  await original.waitFor();
  assert.equal(await original.locator('img').getAttribute('src'), await page.evaluate(() => {
    const raw = document.querySelector('#my-pages-list img');
    return raw.src;
  }));
  await original.click();
  await page.locator('#studio-canvas').waitFor();
  await page.locator('#studio-close').click();
  await studio.waitFor({ state:'hidden' });

  await page.locator('button[data-destination=profile]').click();
  const cards = () => page.locator('#artist-gallery [data-artwork-id]').evaluateAll(nodes => nodes.map(n => n.dataset.artworkId).sort());
  await page.locator('[data-art-filter=my-pages]').click();
  assert.deepEqual(await cards(), ['own-draft', 'own-post']);
  await page.locator('[data-art-filter=color-this]').click();
  assert.deepEqual(await cards(), ['remix-done', 'remix-post']);
  await page.locator('[data-art-filter=in-progress]').click();
  assert.ok((await cards()).includes('official'));

  await page.evaluate(() => window.openUploadFixture(true));
  await page.locator('button[data-destination=explore]').click();
  await page.locator('#explore-photo').click();
  await page.locator('[data-photo-step=choose] [data-photo-to=upload]').click();
  await page.locator('#upload-own-file').setInputFiles(image);
  await input.waitFor();
  assert.equal(await save.innerText(), 'Start coloring');
  await input.fill('Visitor’s page');
  await save.click();
  await studio.waitFor();
  assert.equal(await page.evaluate(() => window.uploadAttempts.length), 2);
};
