// Offline regression check. Run with NODE_PATH and CHROMIUM as in coverage-browser.cjs.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '../app');

async function check(browser, prize, width, cap = 5, reduced = false) {
  const page = await browser.newPage({
    viewport: { width, height: 800 },
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => route.abort());
  await page.setContent('<div class="workspace-main"><div class="exchange-shop"><section id="weekly-wheel"></section></div></div>');
  for (const file of ['style.css', 'exchange.css', 'weekly-wheel.css']) {
    await page.addStyleTag({ path: path.join(root, file) });
  }
  const source = await fs.readFile(path.join(root, 'weekly-wheel.js'), 'utf8');
  await page.addScriptTag({ type: 'module', content: source + '\nwindow.makeWheel = createWeeklyWheel;' });
  await page.waitForFunction(() => window.makeWheel);
  await page.evaluate(({ prize, cap }) => {
    window.calls = 0;
    const account = { spin_reward: null, spin_limit: cap, next_spin_at: Date.now() + 60000,
      plan: prize % 2 ? 'standard' : 'cs-plus' };
    window.wheel = window.makeWheel({
      spin: async () => {
        window.calls++;
        await new Promise(resolve => setTimeout(resolve, prize === 5 ? 730 : 30));
        return { ...account, spin_reward: prize };
      },
      refresh() {},
    });
    wheel.render(account);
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
  }, { prize, cap });
  assert.equal(await page.locator('#weekly-wheel-disc text').count(), cap);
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
  assert.match(await page.locator('#weekly-spin-prize').innerText(), new RegExp('won ' + prize + ' coin'));
  await page.locator(prize % 2 ? '#weekly-spin-close' : '#weekly-spin-collect').click();
  assert.ok(await page.locator('#weekly-spin').isDisabled());
  assert.equal(await page.evaluate(() => window.calls), 1);
  assert.deepEqual(errors, []);
  console.log({ width, prize, cap, reduced, frames: result.frames, drift: result.drift });
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  try {
    const results = await Promise.allSettled([320, 390, 768, 844, 1200].map((width, i) => check(browser, i + 1, width)));
    for (const item of results) if (item.status === 'rejected') throw item.reason;
    for (let cap = 1; cap < 5; cap++) await check(browser, cap, 400 + cap, cap, true);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
