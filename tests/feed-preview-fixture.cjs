// Use the signed-in workspace and a private, in-memory shared-outline source.
// Run via coverage-browser.cjs with the other studio and posting scenarios.
const assert = require('node:assert/strict');

module.exports = async function checkFeedPreview(page, origin) {
  await page.route(origin + '/app.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: "import {createWorkspace} from './workspace.js'; window.createWorkspace = createWorkspace;",
  }));
  await page.goto(origin);
  await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 100;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 100, 100);
    ctx.fillStyle = 'black';
    ctx.fillRect(49, 0, 2, 100);
    const image = canvas.toDataURL();
    ctx.fillStyle = 'red';
    ctx.fillRect(0, 0, 49, 100);
    const completed = canvas.toDataURL();
    const common = { bookId: 'uploaded-page', owner: 'supabase:harmony', page: 0, art: completed,
      postCaption: 'Gerry the Giraffe', postTags: ['animals'], authorName: 'Harmony 111',
      authorColor: '#165637', coverage: 99, kind: 'post', revision: 1, allowTemplate: true };
    const posts = [
      { ...common, id: 'shared' }, { ...common, id: 'private', allowTemplate: false },
      { ...common, id: 'blank', bookId: 'blank-canvas', allowTemplate: false },
      { ...common, id: 'official', bookId: 'jungle-safari', allowTemplate: false },
      { ...common, id: 'own', owner: 'supabase:reader' },
    ];
    window.savedSources = [];
    window.openedSources = [];
    window.published = [];
    const workspace = window.createWorkspace({
      cloud: {
        listFeed: async () => ({ items: posts, next: null }),
        getFeedPost: async (owner, item) => ({ ...item }),
        listArtwork: async () => [], listCurrentProjects: async () => [], listUploadedPages: async () => [],
        getArtistProfile: async () => null,
        async saveColorThis(owner, item) {
          if (owner !== 'supabase:reader' || item.id !== 'shared') throw Error('Wrong source');
          window.savedSources = [{ id: 'source', title: item.postCaption, image }];
        },
        listColorThis: async () => window.savedSources,
        async saveArtworks(owner, items) {
          if (window.failDraft && items.some(item => item.kind === 'draft')) {
            window.failDraft = false;
            throw new Error('Test offline save');
          }
          window.published.push(...items.filter(item => item.kind === 'post'));
          return items.map(item => ({ ...item, revision: 1 }));
        },
        getOwnPostSource: async (owner, id) => {
          if (owner !== 'supabase:reader' || id !== 'own') throw Error('Wrong owner');
          return 'uploaded-owned';
        },
        getUploadedPage: async (owner, bookId, options) => {
          window.openedSources.push([bookId, options.fromColorThis]);
          return { image, width: 100, height: 100, colorable_template: true };
        },
      },
    });
    document.getElementById('signup-loading').close();
    workspace.open({ id: 'reader', user_metadata: { username: 'Reader' } }, { provider: 'supabase' });
  });
  const card = id => page.locator('[data-post-id="' + id + '"]');
  const frame = page.locator('#studio-post-dialog');
  const color = frame.getByRole('button', { name: '🎨 Color this', exact: true });
  for (const id of ['private', 'blank', 'official', 'shared']) {
    const eligible = id === 'shared';
    const post = card(id);
    await post.waitFor();
    assert.equal(await post.getByRole('button', { name: '🎨 Color this', exact: true }).isVisible(), eligible);
    await post.getByRole('button', { name: 'View artwork' }).click();
    await frame.waitFor();
    assert.doesNotMatch(await frame.innerText(), /\d+%/);
    assert.equal(await color.isVisible(), eligible);
    if (eligible) {
      await color.click();
      await frame.locator('#color-this-toast.visible').waitFor();
      assert.match(await frame.locator('#color-this-toast').innerText(), /added to Draw Library/i);
    }
    await page.locator('#studio-post-close').click();
  }
  await page.locator('button[data-destination="draw"]').click();
  await page.locator('#color-this-pages').getByRole('button', { name: 'Color Gerry the Giraffe' }).click();
  const drawing = page.locator('#studio-canvas');
  await drawing.waitFor();
  async function checkOriginal() {
    const [paper, line] = await drawing.evaluate(el => {
      const ctx = el.getContext('2d');
      return [3, 50].map(x => [...ctx.getImageData(x, 3, 1, 1).data]);
    });
    // The studio paper texture can shift a channel by a few units.
    assert.ok(paper.slice(0, 3).every(channel => channel > 245));
    assert.ok(line.slice(0, 3).every(channel => channel < 20));
  }
  await checkOriginal();
  assert.deepEqual(await page.evaluate(() => window.openedSources), [['uploaded-source', true]]);
  await page.locator('[data-studio-mode=draw]').click();
  await drawing.click({ position: { x: 8, y: 8 } });
  await page.locator('#studio-share').click();
  assert.doesNotMatch(await frame.innerText(), /\d+%/);
  await page.evaluate(() => { window.failDraft = true; });
  await page.locator('#studio-post-send').click();
  await frame.getByText('Your progress couldn’t be saved. Try again.').waitFor();
  assert.equal(await page.evaluate(() => window.published.length), 0);
  await page.locator('#studio-post-send').click();
  await page.waitForFunction(() => window.published.length === 1);
  assert.equal(await page.evaluate(() => window.published[0].coverage == null), true);
  await frame.waitFor({ state: 'hidden' });
  await card('own').getByRole('button', { name: 'View artwork' }).click();
  await color.click();
  await drawing.waitFor();
  await checkOriginal();
  assert.deepEqual(await page.evaluate(() => window.openedSources.at(-1)), ['uploaded-owned', false]);
  assert.equal(await page.evaluate(() => window.savedSources.length), 1);
};
