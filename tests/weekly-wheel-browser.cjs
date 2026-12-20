// Offline regression check. Run with NODE_PATH and CHROMIUM as in coverage-browser.cjs.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '../app');
const origin = 'https://color-safari.test';
const mime = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.gif': 'image/gif', '.png': 'image/png', '.woff2': 'font/woff2' };

// Run the normal sign-in restore, Profile, Exchange and spin code against a
// deterministic wallet. The full app stylesheet and real controls matter here.
function fakeClient(prize, cap) {
  const user = { id: 'wheel-artist', created_at: '2020-01-01', user_metadata: { username: 'Wheel Artist' } };
  const date = new Date(Date.now() + 86400000).toISOString();
  const wallet = { spin_reward: null, spin_limit: cap, next_spin_at: date, expires_at: date,
    balance_quarters: 396, royal_coins: 3, royal_cycle_end: date, royal_spin_reward: null, monthly_winnings: 0, plan: prize % 2 ? 'standard' : 'cs-plus' };
  window.calls = 0;
  return {
    auth: {
      onAuthStateChange() {},
      async getSession() { return { data: { session: { user } } }; },
      async getUser() { return { data: { user } }; },
    },
    from() { throw Error('Offline artist data'); },
    async rpc(name) {
      if (name === 'safari_spin_wheel') {
        window.calls++;
        await new Promise(resolve => setTimeout(resolve, prize === 5 ? 730 : 30));
        wallet.spin_reward = prize;
        wallet.royal_spin_reward = prize === 5 ? 5 : 0;
        wallet.royal_coins += wallet.royal_spin_reward;
        wallet.balance_quarters += 4 * prize;
        wallet.monthly_winnings += prize;
      }
      if (name === 'safari_spin_wheel' || name === 'safari_exchange_status') return { data: { ...wallet } };
      return { error: { message: 'Offline artist data' } };
    },
  };
}

async function check(browser, prize, width, cap = 5, reduced = false) {
  const page = await browser.newPage({
    viewport: { width, height: 800 },
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    const file = url.pathname.slice(1) || 'index.html';
    if (url.origin !== origin || file.startsWith('api/')) return route.abort();
    const target = path.resolve(root, file);
    if (!target.startsWith(root + path.sep)) return route.abort();
    let body = await fs.readFile(target);
    if (file === 'app.js') {
      const mock = 'const createClient = () => (' + fakeClient.toString() + ')(' + prize + ',' + cap + ');';
      body = body.toString().replace("import { createClient } from '@supabase/supabase-js';", mock)
        .replace('__SUPABASE_CONFIG__', '{}').replaceAll('__LOCAL_AGREEMENT_REVIEW__', 'null');
    }
    await route.fulfill({ body, contentType: mime[path.extname(file)] || 'application/octet-stream' });
  });
  await page.goto(origin);
  await page.click('[data-destination="profile"]');
  await page.click('#exchange-open');
  await page.waitForFunction(() => !document.querySelector('#weekly-spin').disabled);
  assert.equal(await page.locator('#weekly-wheel details, .wheel-odds').count(), 0);
  const spin = page.locator('#weekly-spin');
  await spin.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const disc = document.getElementById('weekly-wheel-disc');
    const axle = document.querySelector('.weekly-art circle[r="22"]');
    const center = element => new DOMPoint(0, 0).matrixTransform(element.getScreenCTM());
    const fixed = center(axle);
    window.motion = { drift: 0, angle: 0, frames: 0, backwards: false };
    let previous = disc.getScreenCTM();
    function sample() {
      const point = center(disc);
      const matrix = disc.getScreenCTM();
      const rotation = Math.atan2(matrix.b, matrix.a) - Math.atan2(previous.b, previous.a);
      const delta = Math.atan2(Math.sin(rotation), Math.cos(rotation));
      previous = matrix;
      motion.angle += delta;
      motion.backwards ||= delta < -0.001;
      motion.drift = Math.max(motion.drift, Math.hypot(point.x - fixed.x, point.y - fixed.y));
      motion.frames++;
      if (!document.querySelector('#weekly-spin-result').open) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  assert.equal(await page.locator('#weekly-wheel-disc text').count(), 5);
  if (process.env.WHEEL_SCREENSHOTS) await page.locator('#weekly-wheel').screenshot({ path: 'wheel-' + width + '.png' });
  await page.evaluate(() => {
    const spin = document.querySelector('#weekly-spin');
    spin.click();
    spin.click();
  });
  await page.locator('#weekly-spin-result[open]').waitFor({ timeout: 9500 });
  const result = await page.evaluate(prize => {
    const disc = document.getElementById('weekly-wheel-disc');
    const winning = disc.children[prize - 1];
    const point = new DOMPoint(0, -70).matrixTransform(winning.getScreenCTM());
    const axle = new DOMPoint(0, 0).matrixTransform(disc.getScreenCTM());
    return { ...motion, calls, aligned: Math.abs(point.x - axle.x) < .1 && point.y < axle.y };
  }, prize);
  assert.equal(result.calls, 1);
  assert.ok(result.aligned, 'Winning wedge must stop under the top pointer');
  assert.ok(result.drift < .2, 'The center moved by ' + result.drift + 'px');
  if (!reduced) {
    assert.ok(!result.backwards);
    assert.ok(result.angle >= Math.PI * 6 && result.frames > 20);
  }
  assert.match(await page.locator('#weekly-spin-prize').innerText(), new RegExp('won ' + prize + ' token'));
  assert.equal(await page.locator('#weekly-royal-prize').isVisible(), prize === 5);
  if (prize === 5) {
    assert.match(await page.locator('#weekly-royal-prize').innerText(), /5 Royal Coins/);
    assert.match(await page.locator('#weekly-royal-progress').innerText(), /2 Royal Coins away/);
  }
  await page.locator(prize % 2 ? '#weekly-spin-close' : '#weekly-spin-collect').click();
  assert.ok(await page.locator('#weekly-spin').isDisabled());
  assert.equal(await page.evaluate(() => window.calls), 1);
  assert.deepEqual(errors, []);
  console.log({ width, prize, cap, reduced, frames: result.frames, drift: result.drift });
  await page.close();
}

(async () => {
  const browser = process.env.TEST_WEBKIT ? await webkit.launch() : await chromium.launch({ executablePath: process.env.CHROMIUM });
  try {
    const results = await Promise.allSettled([320, 390, 768, 844, 1200].map((width, i) => check(browser, i + 1, width)));
    for (const item of results) if (item.status === 'rejected') throw item.reason;
    for (let cap = 1; cap < 5; cap++) await check(browser, cap, 400 + cap, cap, true);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
