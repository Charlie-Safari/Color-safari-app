import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCloudArtwork } from '../app/cloud-artwork.js';

const artist = 'supabase:artist';
const wallet = {
  balance_quarters: 640, royal_coins: 1, neon_owned: true, plan: 'cs-plus',
  monthly_winnings: 0, spin_limit: 5, spin_reward: null, next_spin_at: '2027-01-04',
  expires_at: '2027-02-01', paid_until: '2027-02-03',
};

function setup(receipt) {
  const calls = [];
  const cloud = createCloudArtwork({
    auth: { getSession: async () => ({ data: { session: { user: { id: 'artist' } } } }) },
    rpc: async (name, args) => {
      calls.push([name, args]);
      return { data: receipt };
    },
  });
  return { cloud, calls };
}

test('redemptions bind to the current artist and send no amounts or expiry dates', async () => {
  const { cloud, calls } = setup({ status: 'purchased', wallet });
  await assert.rejects(cloud.buyNeon('supabase:other', 'tokens'), /Sign in/);
  await assert.rejects(cloud.redeemPlus(null), /Sign in/);
  for (const currency of ['tokens', 'royal']) await cloud.buyNeon(artist, currency);
  await cloud.redeemPlus(artist);
  assert.deepEqual(calls, [
    ['safari_buy_neon', { p_owner: 'artist', p_currency: 'tokens' }],
    ['safari_buy_neon', { p_owner: 'artist', p_currency: 'royal' }],
    ['safari_redeem_plus', { p_owner: 'artist' }],
  ]);
});

test('a receipt must confirm the promised unlock, including a CS+ end date', async () => {
  const invalid = { ...wallet, paid_until: null, neon_owned: false };
  const { cloud } = setup({ status: 'purchased', wallet: invalid });
  await assert.rejects(cloud.buyNeon(artist, 'royal'), /confirm/);
  await assert.rejects(cloud.redeemPlus(artist), /confirm/);
  const denied = { status: 'insufficient', wallet: { ...invalid, plan: 'standard', royal_coins: 0 } };
  assert.deepEqual(await setup(denied).cloud.redeemPlus(artist), denied);
  const owned = { status: 'owned', wallet };
  assert.deepEqual(await setup(owned).cloud.buyNeon(artist, 'royal'), owned);
  await assert.rejects(setup({ ...owned, wallet: { ...wallet, royal_coins: -1 } }).cloud.redeemPlus(artist), /Invalid Exchange/);
});
