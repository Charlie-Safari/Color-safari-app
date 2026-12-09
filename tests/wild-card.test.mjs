import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCloudArtwork } from '../app/cloud-artwork.js';

const owner = 'supabase:artist';
function mock(response) {
  const calls = [];
  const cloud = createCloudArtwork({
    auth: { getSession: async () => ({ data: { session: { user: { id: 'artist' } } } }) },
    rpc: async (name, args) => {
      calls.push([name, args]);
      return { data: response };
    },
  });
  return { calls, redeem: cloud.redeemWildCard };
}
const receipt = { status: 'claimed', tokens: 100000000, royal_coins: 100000000, remaining: 0, message: null };

test('Wild card submits only the code for the current artist and accepts large receipts', async () => {
  const { calls, redeem } = mock(receipt);
  await assert.rejects(redeem('supabase:other', 'example'), /Sign in/);
  await assert.rejects(redeem(null, 'example'), /Sign in/);
  assert.deepEqual(calls, []);
  assert.deepEqual(await redeem(owner, '  Example  '), receipt);
  assert.deepEqual(calls, [['safari_redeem_wild_card', { p_code: 'Example' }]]);
});

test('Wild card distinguishes denied claims from successful claims', async () => {
  for (const status of ['invalid', 'expired', 'already_claimed', 'rate_limited']) {
    assert.deepEqual(await mock({ status }).redeem(owner, 'example'), { status });
  }
  const unlimited = { ...receipt, tokens: 100, royal_coins: 10, remaining: null };
  assert.deepEqual(await mock(unlimited).redeem(owner, 'example'), unlimited);
  for (const bad of [null, {}, { ...receipt, tokens: 0 }, { ...receipt, remaining: -1 },
    { ...receipt, royal_coins: 0.5 }, { ...receipt, message: 'other' }]) {
    await assert.rejects(mock(bad).redeem(owner, 'example'), /confirm/);
  }
});
