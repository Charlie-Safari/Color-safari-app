import assert from 'node:assert/strict';
import test from 'node:test';
import { artistLevel, pointsRules } from '../app/levels.js';

const empty = { started: 0, post: 0, finished: 0, complete: 0, reaction: 0, follow: 0, spent_quarters: 0 };
const level = changes => artistLevel({ ...empty, ...changes });

test('new artists start at one, and a full page is worth exactly one promotion', () => {
  assert.deepEqual(level({}), { level: 1, points: 0, prestige: 0, progress: 0, needed: 100 });
  assert.equal(pointsRules.complete, pointsRules.perLevel);
  const activity = { started: 1, post: 1, finished: 1, reaction: 1, follow: 1 };
  assert.equal(level(activity).points, 42);
  assert.equal(level({ ...activity, complete: 1 }).level, 2);
  assert.equal(level({ ...activity, complete: 1 }).progress, 42);
});
test('each crossing of level 100 grants prestige and retains excess points', () => {
  assert.equal(level({ complete: 98 }).level, 99);
  assert.deepEqual(level({ complete: 99, reaction: 1 }), { level: 1, points: 9902, prestige: 1, progress: 2, needed: 100 });
  assert.equal(level({ complete: 198 }).prestige, 2);
});
test('spending uses lifetime token quarters, ignoring unspent wallet balances', () => {
  assert.equal(level({ spent_quarters: 1, balance_quarters: 40 }).points, 2);
  assert.equal(level({ spent_quarters: 2 }).points, 5);
  assert.equal(level({ spent_quarters: 4 }).points, 10);
  assert.throws(() => level({ complete: -1 }));
  assert.equal(artistLevel(null), null);
});
