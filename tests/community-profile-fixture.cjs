// Exercises the normal signed-in screens with a deterministic account and published post.
const assert = require('node:assert/strict');
module.exports = async function checkCommunityProfile(page, origin) {
  await page.route(origin + '/app.js', route => route.fulfill({ contentType: 'text/javascript',
    body: "import {createWorkspace} from './workspace.js'; window.createWorkspace = createWorkspace;" }));
  await page.goto(origin);
  await page.evaluate(() => {
    const art = document.createElement('canvas').toDataURL();
    const owner = 'supabase:reader';
    const post = { id: 'post', owner, art, bookId: 'blank-canvas', page: 0, authorName: 'Reader',
      authorSubscriber: true, kind: 'post', revision: 1, postCaption: 'Ruby sky', postTags: [], templateEligible: false };
    let removed = false;
    let avatar = 'giraffe';
    window.reacted = [];
    window.removals = 0;
    window.testPlan = 'explorer';
    const cloud = {
      listFeed: async () => ({ items: removed ? [] : [post], next: null }),
      getArtwork: async () => post, getFeedPost: async () => post,
      listArtwork: async () => [], listCurrentProjects: async () => [], listUploadedPages: async () => [],
      getArtistProfile: async () => ({ avatar, displayName: 'Reader' }),
      saveArtistProfile: async (_, state) => ({ avatar: avatar = state.avatar, displayName: state.displayName }),
      react: async (_, item, reaction) => window.reacted.push(reaction),
      progress: async () => ({}),
      exchangeStatus: async () => ({ plan: window.testPlan, balance_quarters: 40, royal_coins: 1, monthly_winnings: 0,
        expires_at: new Date(Date.now() + 86400000).toISOString() }),
      listMyPosts: async () => removed ? [] : [{ id: post.id, revision: 1, caption: post.postCaption, thumbnail: art, like_count: 3 }],
      managePost: async (_, id, rev, patch) => {
        if (id !== post.id || rev !== 1 || patch.remove !== true) throw Error('Unexpected change');
        window.removals++; removed = true;
      },
      listNotifications: async () => [{ id: 1, kind: 'reaction', post_id: post.id, post_title: post.postCaption,
        emotion: 'rainbow', created_at: '2026-12-12T18:00:00Z' }],
      readNotifications: async () => {},
    };
    const workspace = window.createWorkspace({ cloud });
    document.getElementById('signup-loading').close();
    workspace.open({ id: 'reader', user_metadata: { username: 'Reader' } }, { provider: 'supabase' });
  });
  const post = page.locator('#home-artwork .artwork-card');
  await post.waitFor();
  assert.equal(await post.locator('.subscriber-name').innerText(), 'Reader');
  assert.equal(await post.getByRole('button', { name: 'Delete post' }).count(), 0);
  assert.doesNotMatch(await post.innerText(), /\d+ likes?/);
  const reactions = post.locator('.feed-reactions button');
  assert.equal(await reactions.count(), 9);
  await page.setViewportSize({ width: 320, height: 720 });
  assert.equal(await reactions.evaluateAll(nodes => new Set(nodes.map(n => Math.round(n.getBoundingClientRect().top))).size), 1);
  for (const name of ['Rainbow','Rainbow','Star']) await post.getByRole('button', { name, exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.reacted), ['rainbow','star']);
  assert.equal(await post.locator('.feed-reactions [aria-pressed]').count(), 0);
  await page.locator('[data-destination="profile"]').click();
  await page.locator('#account-name.subscriber-name').waitFor();
  assert.equal(await page.locator('#account-name + .cs-plus-star').isVisible(), false);
  await page.locator('#artist-settings-open').click();
  const jelly = page.getByRole('radio', { name: 'Jellyfish', exact: true });
  await page.locator('#artist-avatar-options label[title="Jellyfish"]').click();
  assert.equal(await jelly.isChecked(), true);
  await page.locator('#artist-form [type=submit]').click();
  await page.waitForFunction(() => document.getElementById('artist-avatar').textContent === '🪼');
  await page.locator('#artist-settings-close').click();
  await page.locator('#notifications-open').click();
  const list = page.locator('#activity-list');
  assert.match(await list.innerText(), /Ruby sky[\s\S]*🌈/);
  await list.getByRole('button', { name: 'View post' }).click();
  await page.locator('#studio-post-dialog[open]').waitFor();
  assert.equal(await page.locator('#art-title-input').evaluate(n => n.readOnly), true);
  await page.locator('#studio-post-close').click();
  await page.locator('#activity-close').click();
  await page.locator('#my-posts-open').click();
  assert.match(await list.innerText(), /3 likes/);
  await list.getByRole('button', { name: 'Delete post' }).click();
  await list.getByRole('button', { name: 'Keep post' }).click();
  assert.equal(await page.evaluate(() => window.removals), 0);
  await list.getByRole('button', { name: 'Delete post' }).click();
  await list.getByRole('button', { name: 'Delete post' }).click();
  await page.waitForFunction(() => document.querySelector('#activity-list').childElementCount === 0);
  assert.equal(await page.evaluate(() => window.removals), 1);
  await page.locator('#activity-close').click();
  await page.evaluate(() => { window.testPlan = 'standard'; });
  await page.locator('[data-destination="home"]').click();
  await page.locator('#home-empty-feed').waitFor();
  await page.locator('[data-destination="profile"]').click();
  await page.waitForFunction(() => !document.getElementById('account-name').classList.contains('subscriber-name'));
};
