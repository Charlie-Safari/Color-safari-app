import test from 'node:test';
import assert from 'node:assert/strict';
import { createCloudArtwork } from '../app/cloud-artwork.js';
import { isHomePost, artistStats } from '../app/profile-gallery.js';
import { normalizeTag } from '../app/art-details.js';

const owner = 'supabase:artist';
const picture = {
  id: 'one', kind: 'post', book_id: 'jungle-safari', page: 0, coverage: 100,
  title: 'Rain', tags: ['Sky'], favorite: true, updated: 21, revision: 2, thumbnail: 'image',
};
function fixture(rows = [], rpcData = null) {
  const calls = [];
  const cloud = createCloudArtwork({
    auth: { getSession: async () => ({ data: { session: { user: { id: 'artist' } } } }) },
    from(table) {
      assert.equal(table, 'safari_artworks');
      return {
        select(fields) {
          for (const field of ['coverage', 'post_removed_at', 'post_caption', 'post_tags']) {
            assert.ok(fields.split(',').includes(field));
          }
          return this;
        },
        eq(field, value) { assert.deepEqual([field, value], ['owner_id', 'artist']); return this; },
        order() { return this; },
        limit() { return { data: rows }; },
      };
    },
    rpc(name, args) { calls.push([name, args]); return { data: rpcData }; },
  });
  return { cloud, calls };
}

test('Profile counts posted work at any coverage and keeps removed artwork in the library', async () => {
  const { cloud } = fixture([
    picture, { ...picture, id: 'draft', kind: 'draft' }, { ...picture, id: 'partial', coverage: 99 },
    { ...picture, id: 'old', coverage: null, post_removed_at: '2026-12-09' }, { ...picture, id: 'removed', post_removed_at: '2026-12-09' },
  ]);
  const album = await cloud.listArtwork(owner);
  assert.deepEqual(album.filter(isHomePost).map(item => item.id), ['one', 'partial']);
  assert.equal(artistStats(album).posts, 2);
  assert.equal(album.length, 5);
  assert.ok(album.every(item => item.art === 'image' && item.favorite));
});

test('previously edited posts retain their published captions and tags', async () => {
  const { cloud } = fixture([picture, { ...picture, id: 'two', post_caption: '', post_tags: [] }]);
  const [original, edited] = await cloud.listArtwork(owner);
  assert.equal(original.postCaption, 'Rain');
  assert.deepEqual(original.postTags, ['Sky']);
  assert.equal(edited.postCaption, '');
  assert.deepEqual(edited.postTags, []);
  assert.equal(edited.title, 'Rain');
  assert.deepEqual(edited.tags, ['Sky']);
  assert.equal(normalizeTag('  ##New    moon   '), 'New moon');
});

test('post changes pass the current artist, revision and a single patch to the server', async () => {
  const { cloud, calls } = fixture();
  await assert.rejects(cloud.managePost('supabase:different', 'one', 2, {remove: true}), /Sign in/);
  await assert.rejects(cloud.managePost(owner, 'one', 2, { caption: 'Forest' }), /cannot be edited/);
  const patch = { remove: true };
  await cloud.managePost(owner, 'one', 2, patch);
  assert.deepEqual(calls, [['safari_manage_post', {
    p_owner: 'artist', p_id: 'one', p_revision: 2, p_patch: patch,
  }]]);
});

test('community feed uses the author of each published snapshot', async () => {
  const { cloud } = fixture([], [{ ...picture, owner_id: 'someone-else', author_name: 'Moon Fox',
    caption: 'Shared caption', tags: ['Public'], my_reaction: 'heart', coverage: 23 }]);
  const { items: [item] } = await cloud.listFeed(owner, null, null);
  assert.equal(item.owner, 'supabase:someone-else');
  assert.equal(item.authorName, 'Moon Fox');
  assert.equal(item.postCaption, 'Shared caption');
  assert.equal(Object.hasOwn(item, 'coverage'), false);
  assert.equal(item.myReaction, 'heart');
  assert.ok(!('drawing' in item));
});
