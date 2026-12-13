import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { exploreLayout } from '../app/explore-categories.js';

const catalog = [
  'create', 'photo', 'under-the-sea', 'fantasy', 'puzzles', 'stories', 'animals', 'dinosaurs',
  'space', 'nature', 'places', 'adventures', 'holidays', 'greeting-cards', 'heritage',
  'anime', 'gif', 'sci-fi', 'party', 'black-light', 'mental-health', 'color-your-memories',
  'spiritual', 'retro', 'awareness-and-support',
];

test('Kinder includes Dinosaurs next to Animals and finishes with the two studios', () => {
  assert.deepEqual(exploreLayout('kinder'), [
    'under-the-sea', 'fantasy', 'puzzles', 'stories', 'animals', 'dinosaurs', 'space', 'nature',
    'places', 'adventures', 'holidays', 'greeting-cards', 'create', 'photo',
  ]);
  for (const unknown of [undefined, null, 'unassigned', 'constructor']) {
    assert.deepEqual(exploreLayout(unknown), exploreLayout('kinder'));
  }
});

test('Explorer starts with the studios and includes Heritage without Spiritual', () => {
  const layout = exploreLayout('explorer');
  assert.deepEqual(layout.slice(0, 2), ['create', 'photo']);
  assert.deepEqual([...layout].sort(), [...exploreLayout('kinder'), 'heritage', 'anime', 'gif', 'sci-fi'].sort());
});

test('all three 13+ layouts contain every category once, ending with Awareness and Support', () => {
  for (const tier of ['adventurer', 'seeker', 'guide']) {
    const layout = exploreLayout(tier);
    assert.deepEqual([...layout].sort(), [...catalog].sort(), tier);
    assert.equal(layout.at(-1), 'awareness-and-support');
  }
  assert.deepEqual(exploreLayout('adventurer').slice(0, 4), ['create', 'photo', 'animals', 'fantasy']);
  assert.deepEqual(exploreLayout('seeker').slice(0, 4), ['create', 'photo', 'puzzles', 'mental-health']);
  assert.deepEqual(exploreLayout('guide').slice(0, 4), ['greeting-cards', 'holidays', 'mental-health', 'color-your-memories']);
  assert.ok(exploreLayout('guide').indexOf('retro') < exploreLayout('seeker').indexOf('retro'));
});

test('every illustrated category has its own symbol in the Explore artwork', async () => {
  const svg = await readFile(new URL('../app/assets/collection-trails.svg', import.meta.url), 'utf8');
  for (const id of catalog.filter(id => id !== 'create' && id !== 'photo')) {
    assert.match(svg, new RegExp('<symbol id="' + id + '"'), id);
  }
});
