// Offline Playwright check. Run like coverage-browser.cjs with NODE_PATH and CHROMIUM.
// Pause the module and both session checks independently to catch an entrance flash.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const origin = 'https://color-safari.test';
const root = path.resolve(__dirname, '../app');
const mock = `
function createClient() {
  const user = { id: 'artist', user_metadata: { username: 'Test artist' } };
  const gate = () => new Promise(resolve => { window.releaseAccount = resolve; });
  return {
    auth: {
      onAuthStateChange() {},
      async getSession() { return { data: { session: await gate() ? { user } : null } }; },
      async getUser() { return { data: { user: await gate() ? user : null } }; },
      async signInWithPassword() { return await gate() ? {} : { error: { code: 'invalid_credentials' } }; }
    },
    from() { throw Error('Offline gallery'); },
    async rpc() { return { error: { message: 'Offline' } }; }
  };
}
`;
(async () => {
  const browser = process.env.TEST_WEBKIT ? await webkit.launch()
    : await chromium.launch({ executablePath: process.env.CHROMIUM });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      window.audioSamples = [];
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function(target, ...options) {
        if (target === this.context.destination) {
          const analyser = this.context.createAnalyser();
          connect.call(this, analyser);
          window.audioSamples.push(analyser);
        }
        return connect.call(this, target, ...options);
      };
    });
    async function hearLoader() {
      await page.waitForFunction(() => {
        const analyser = window.audioSamples.at(-1);
        if (analyser?.context.state !== 'running') return false;
        const waveform = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(waveform);
        return waveform.some(value => Math.abs(value) > .00001);
      });
    }
    const types = { '.css': 'text/css', '.js': 'text/javascript', '.html': 'text/html', '.svg': 'image/svg+xml' };
    let loadModule;
    const moduleGate = new Promise(resolve => { loadModule = resolve; });
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      const file = url.pathname.slice(1) || 'index.html';
      const target = path.resolve(root, file);
      if (url.origin !== origin || !target.startsWith(root + '/')) return route.abort();
      if (file === 'api/username-signup') {
        const tier = route.request().postDataJSON().tier;
        return route.fulfill({ status: tier === 'guide' ? 200 : 409, json: {} });
      }
      let body = await fs.readFile(target);
      if (file === 'app.js') {
        await moduleGate;
        body = body.toString().replace("import { createClient } from '@supabase/supabase-js';", mock)
          .replace('__SUPABASE_CONFIG__', '{}').replaceAll('__LOCAL_AGREEMENT_REVIEW__', 'null');
      }
      const ext = path.extname(file);
      await route.fulfill({ body, contentType: types[ext] || 'image/' + ext.slice(1) });
    });
    const gerry = page.locator('#signup-loading');
    const entrance = page.locator('#entrance-view');
    async function release(value) {
      await page.waitForFunction(() => typeof window.releaseAccount === 'function');
      await page.evaluate(result => {
        const done = window.releaseAccount;
        delete window.releaseAccount;
        done(result);
      }, value);
    }
    async function atLaunch(extension) {
      await gerry.waitFor();
      await page.waitForFunction(() => document.querySelector('#signup-loading-art')?.naturalWidth > 0);
      assert.ok((await page.locator('#signup-loading-art').evaluate(img => img.currentSrc)).endsWith('giraffe-disco.' + extension));
      assert.equal(await entrance.isVisible(), false);
      assert.equal(await page.locator('#workspace-view').isVisible(), false);
      assert.ok(await page.evaluate(() => document.elementFromPoint(8, 8).closest('#signup-loading') !== null));
    }
    await page.goto(origin, { waitUntil: 'commit' });
    await atLaunch('gif');
    if (process.env.LAUNCH_PREVIEW) await page.screenshot({ path: process.env.LAUNCH_PREVIEW });
    loadModule();
    await release(true);
    await atLaunch('gif');
    await gerry.click({ position: { x: 24, y: 24 } });
    await hearLoader();
    await release(true);
    await page.locator('#home-panel').waitFor();
    assert.equal(await entrance.isVisible(), false);
    await gerry.waitFor({ state: 'hidden' });
    await page.click('[data-destination="explore"]');
    await page.click('#explore-create');
    await page.click('#create-magic');
    await hearLoader();
    assert.equal(await page.evaluate(() => audioSamples.length), 2);
    await page.click('[data-destination="profile"]');
    await page.waitForFunction(() => audioSamples.every(a => a.context.state === 'closed'));
    await page.click('#artist-settings-open');
    assert.equal(await page.locator('#loading-sound-setting').getAttribute('aria-checked'), 'true');
    await page.click('#loading-sound-setting');
    await page.click('#artist-settings-close');
    await page.click('[data-destination="explore"]');
    await page.click('#explore-create');
    await page.click('#create-magic');
    await page.locator('#create-loading').waitFor();
    assert.equal(await page.evaluate(() => audioSamples.length), 2);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto(origin);
    await atLaunch('png');
    await release(true);
    await release(false);
    await entrance.waitFor();
    assert.equal(await page.evaluate(() => audioSamples.length), 0, 'Mute persists on the next launch');
    assert.match(await page.locator('#auth-status').innerText(), /log in again/i);
    await page.click('#login-open');
    await page.fill('#email', 'Test artist');
    for (const valid of [false, true]) {
      await page.fill('#password', 'example only');
      await page.click('#login-button');
      await gerry.waitFor();
      await page.keyboard.press('Escape');
      assert.equal(await gerry.isVisible(), true);
      await release(valid);
      if (valid) await release(true);
      await gerry.waitFor({ state: 'hidden' });
      if (!valid) assert.match(await page.locator('#auth-status').innerText(), /try again/);
    }
    await page.locator('#home-panel').waitFor();
    await page.goto(origin + '/?color=jungle-hide-and-seek');
    await release(false);
    await page.locator('#draw-studio').waitFor();
    assert.equal(await entrance.isVisible(), false);
    await gerry.waitFor({ state: 'hidden' });
    await page.goto(origin + '/?error_code=expired');
    await release(false);
    await page.locator('#login-view').waitFor();
    assert.equal(await page.locator('#email').getAttribute('type'), 'email');
    await page.waitForURL(origin + '/');
    await page.goto(origin);
    await release(false);
    await page.click('#get-started');
    const ageGroups = [
      ['kinder', 'Kinder', '0–6'],
      ['explorer', 'Explorer', '7–12'],
      ['adventurer', 'Adventurer', '13–17'],
      ['seeker', 'Seeker', '18–34'],
      ['guide', 'Safari Guide', '35+'],
    ];
    await page.click('button[data-age-tier="seeker"]');
    await page.click('#age-change');
    assert.equal(await page.locator('#signup-details-form').isVisible(), false);
    for (const [key, name, range] of ageGroups) {
      await page.click(`button[data-age-tier="${key}"]`);
      assert.equal(await page.locator('#age-check-title').innerText(), `You picked ${name} (${range}). Is that right?`);
      await page.click('#age-correct');
      if (key === 'kinder' || key === 'explorer') {
        assert.ok(await page.evaluate(() => Boolean(document.elementFromPoint(8, 8)?.closest('#signup-exit-step'))));
        if (key === 'kinder') {
          await page.click('#signup-exit-yes');
          await page.fill('#signup-exit-code', '007');
          await page.fill('#signup-exit-repeat', '008');
          await page.click('#signup-exit-entry button[type=submit]');
          assert.equal(await page.locator('#signup-exit-repeat').evaluate(input => input.validity.customError), true);
          await page.fill('#signup-exit-repeat', '007');
          await page.click('#signup-exit-entry button[type=submit]');
        } else await page.click('#signup-exit-no');
      }
      await page.locator('#signup-details-form').waitFor();
      assert.equal(await page.locator('#signup-tier-heading').innerText(), `${name} account`);
      if (key === 'kinder' || key === 'explorer') {
        await page.fill('#signup-username', 'Test artist');
        await page.fill('#signup-password', 'example only');
        await page.fill('#signup-password-confirm', 'example only');
        await page.check('#signup-ok');
        const attempted = page.waitForRequest(req => req.url() === origin + '/api/username-signup');
        await page.click('#signup-finish');
        const payload = (await attempted).postDataJSON();
        assert.equal(payload.tier, key);
        assert.equal(payload.exitCode, key === 'kinder' ? '007' : undefined);
        await gerry.waitFor({state:'hidden'});
      }
      if (key !== 'guide') {
        await page.click('#signup-edit');
        if (key === 'kinder' || key === 'explorer') await page.click('#signup-exit-back');
      }
    }
    await page.fill('#signup-username', 'Test artist');
    await page.fill('#signup-password', 'example only');
    await page.fill('#signup-password-confirm', 'example only');
    await page.check('#signup-ok');
    const signupRequest = page.waitForRequest(request =>
      request.url() === origin + '/api/username-signup' && request.method() === 'POST');
    await page.click('#signup-finish');
    const submitted = (await signupRequest).postDataJSON();
    assert.equal(submitted.tier, 'guide');
    assert.equal(submitted.exitCode, undefined);
    await gerry.waitFor();
    await release(true);
    const start = Date.now();
    await release(true);
    await page.locator('#home-panel').waitFor({ timeout: 10000 });
    assert.ok(Date.now() - start >= 4700);
    await gerry.waitFor({ state: 'hidden' });
    assert.deepEqual(errors, []);
    console.log('PASS startup and Create sound, persisted mute, first paint, session restore and failure, reduced motion, login, guest page, email callback, signup welcome.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
