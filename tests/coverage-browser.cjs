// Run locally with Playwright via NODE_PATH. All page requests are intercepted
// and served from the app folder. No sign-in or database is required.
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '../app');
const origin = 'https://color-safari.test';
const mime = {'.js':'text/javascript', '.html':'text/html', '.css':'text/css', '.jpg':'image/jpeg', '.png':'image/png', '.webp':'image/webp', '.gif':'image/gif', '.svg':'image/svg+xml', '.webmanifest':'application/manifest+json'};
const injected = `
import {createDrawEngine} from './draw-engine.js';
import {createBookPreview} from './book-preview.js';
window.makeEngine = (canvas = document.createElement('canvas')) => createDrawEngine(canvas);
window.saved = [];
window.owner = 'test';
window.neon = {
  unlocked: false,
  owned() { return this.unlocked; },
  open(onUnlocked) { this.confirm = onUnlocked; },
  subscribe(update) { this.update = update; },
};
window.preview = createBookPreview({
  neon: window.neon,
  getOwner: () => window.owner,
  onGuestSave(resume) { window.finishLogin = resume; },
  onArtworkSaved() {}, onBookOpened() {}, onHome() {}, onFinish() {},
  saveArtworks: async (_, items) => { window.saved.push(...items); return items.map(item => ({...item, revision:1})); }
});
`;

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
    const errors = [];
    page.setDefaultTimeout(5000);
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',async route => {
      const url = new URL(route.request().url());
      const file = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
      const target = path.resolve(root, file);
      if (url.origin !== origin || !target.startsWith(root + '/')) return route.abort();
      try {
        let body = file === 'app.js' ? injected : await fs.readFile(target);
        if (file === 'index.html' && !body.includes('coverage.css')) {
          body = body.toString().replace('</head>', '<link rel="stylesheet" href="coverage.css"></head>');
        }
        await route.fulfill({body,contentType:mime[path.extname(file)] || 'application/octet-stream'});
      } catch { await route.fulfill({status:404,body:''}); }
    });
    await page.goto(origin);
    assert.deepEqual(errors, []);
    await page.evaluate(async () => {
      const engine = window.makeEngine();
      const check = expected => {
        const actual = engine.coverage().percent;
        if (actual !== expected) throw Error('Expected ' + expected + '%, got ' + actual + '%');
      };
      const point = {x:10,y:10};
      const template = document.createElement('canvas');
      template.width = template.height = 100;
      const ctx = template.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0,0,100,100);
      ctx.fillStyle = '#000';
      ctx.fillRect(48,0,4,100);
      const book = template.toDataURL();
      await engine.loadPage(book);
      check(0);
      engine.fill(point, '#ffffff', 'crayon');
      check(50);
      engine.fill({x:80,y:10}, '#ffffff', 'watercolor');
      check(100);
      const saved = engine.snapshot();
      engine.clear();
      check(0);
      await engine.restore(saved);
      check(100);
      engine.startStroke(point, '#ffffff', 'eraser', 'draw');
      engine.moveStroke({x:60,y:20});
      engine.endStroke();
      if (engine.coverage().percent >= 100) throw Error('Eraser left all coverage.');
      engine.undo();
      check(100);
      engine.fill(point, '#ffffff','eraser');
      check(50);
      engine.undo();
      check(100);
      engine.startStroke(point, '#ffffff', 'eraser', 'highlight');
      engine.endStroke();
      check(100);
      engine.clear();
      engine.startStroke(point, '#ffffff', 'pen', 'draw');
      engine.moveStroke({x:45,y:15});
      engine.endStroke();
      if (!engine.coverage().started) throw Error('No stroke coverage.');
      engine.undo();
      check(0);
      await engine.loadPage('assets/blank-canvas.svg', null, true);
      for (const brush of ['pencil','crayon','pen','watercolor','paint']) {
        engine.fill(point, '#ffffff', brush);
        check(100);
        engine.undo();
        check(0);
      }
      engine.reset();

      const canvas = document.createElement('canvas');
      const glow = window.makeEngine(canvas);
      await glow.loadPage(book, null, true);
      glow.startStroke({x:15, y:50}, '#ff0088', 'paint', 'neon');
      glow.moveStroke({x:85, y:50});
      await new Promise(requestAnimationFrame);
      const ctxGlow = canvas.getContext('2d');
      const green = y => ctxGlow.getImageData(50, y, 1, 1).data[1];
      if (!(green(50) > green(55) && green(55) < green(62) && green(62) < green(85))) {
        throw Error('Neon is missing its bright core, colored tube or diffuse halo.');
      }
      const pixels = () => ctxGlow.getImageData(0, 0, canvas.width, canvas.height).data;
      const preview = pixels();
      glow.endStroke();
      const glowing = glow.snapshot();
      if (pixels().some((v, i) => v !== preview[i])) throw Error('Neon changed on pointer release.');
      glow.undo();
      if (glow.coverage().started) throw Error('Undo left part of the glow behind.');
      if (!await glow.restore(glowing)) throw Error('Could not restore Neon.');
      // PNG decoding can round a translucent channel by one when compositing
      // back onto white. Compare every rendered channel, not the file bytes.
      if (pixels().some((v, i) => Math.abs(v - preview[i]) > 1)) throw Error('Neon changed on reopen.');
      glow.startStroke({x:50, y:50}, '#ffffff', 'eraser', 'draw');
      glow.endStroke();
      glow.snapshot();
      if (green(55) !== 255) throw Error('Eraser left Neon behind.');
      glow.reset();
      window.preview.openOwnedPage({bookId:'jungle-safari',index:0});
    });
    const meter = page.locator('.studio-header .page-coverage');
    await meter.waitFor();
    for (const [width,height] of [[300,600],[320,685],[375,812],[390,844],[844,390],[820,1180],[1280,900]]) {
      await page.setViewportSize({width,height});
      const fits = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll('.studio-header > *')].map(el=>el.getBoundingClientRect());
        return boxes[0].right <= boxes[1].left && boxes[1].right <= boxes[2].left && boxes[2].right <= innerWidth;
      });
      assert.ok(fits, 'Header overlaps at ' + width);
    }
    const preview = page.locator('#studio-post-dialog');
    const send = page.locator('#studio-post-send');
    const save = page.locator('#studio-save-draft');
    const notice = page.locator('#studio-sharing-notice');
    const back = page.locator('#studio-post-close');
    await page.locator('#studio-share').click();
    await notice.waitFor();
    assert.match(await notice.innerText(), /Everyone signed in/);
    assert.match(await page.locator('#studio-post-caption').innerText(), /0% colored/);
    assert.ok(await send.isVisible());
    assert.ok(await send.isEnabled());
    assert.equal(await page.evaluate(() => window.saved.length), 0);
    for (const [width, height] of [[320,685], [390,844], [844,390], [1280,900]]) {
      await page.setViewportSize({width,height});
      assert.ok(await preview.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'Preview overflows at ' + width);
      assert.ok(await page.locator('#art-download').isVisible());
    }
    await back.click();
    await preview.waitFor({state:'hidden'});
    assert.ok(await page.locator('#draw-studio').isVisible());

    // A guest can sign in to keep an unfinished drawing, including title and tags.
    await page.evaluate(() => { window.owner = null; });
    await page.locator('[data-studio-mode=draw]').click();
    await page.locator('#studio-canvas').click();
    await page.locator('#studio-share').click();
    assert.equal(await notice.isVisible(), false);
    assert.equal(await send.isVisible(), false);
    assert.equal(await send.isDisabled(), true);
    await send.dispatchEvent('click');
    await page.locator('#art-title-input').fill('Rain forest');
    await page.locator('#art-tags-open').click();
    await page.locator('#art-tag-input').fill('Leaves');
    await page.locator('#art-tag-add').click();
    await page.locator('#art-tag-done').click();
    await save.click();
    assert.equal(await page.evaluate(() => window.saved.length), 0);
    await page.evaluate(() => { window.owner = 'test'; window.finishLogin(); });
    await page.waitForFunction(() => window.saved.length === 1);
    assert.deepEqual(await page.evaluate(() => {
      const {kind, title, tags, coverage, drawing} = window.saved[0];
      return [kind, title, tags, coverage < 100, !!drawing?.ink];
    }), ['draft', 'Rain forest', ['Leaves'], true, true]);
    assert.equal(await page.evaluate(() => window.saved.some(item => item.kind === 'post')), false);
    await back.click();
    await page.locator('#studio-share').click();
    assert.equal(await page.locator('#art-title-input').inputValue(), 'Rain forest');
    await send.click();
    await preview.waitFor({state:'hidden'});
    assert.deepEqual(await page.evaluate(() => {
      const item = window.saved.find(row => row.kind === 'post');
      return [item.title, item.tags, item.coverage < 100, !!item.drawing, item.art.startsWith('data:image/jpeg;')];
    }), ['Rain forest', ['Leaves'], true, false, true]);
    await page.evaluate(() => {
      window.saved = [];
      window.preview.close();
      window.preview.openOwnedPage({bookId:'blank-canvas', index:0});
    });
    await meter.waitFor();
    const neonButton = page.locator('[data-studio-mode=neon]');
    const miniNeon = page.locator('[data-mini-mode=neon]');
    await neonButton.click();
    assert.equal(await neonButton.getAttribute('aria-pressed'), 'false');
    await page.evaluate(() => {
      window.neon.unlocked = true;
      window.neon.update();
      window.neon.confirm();
    });
    assert.equal(await neonButton.getAttribute('aria-pressed'), 'true');
    assert.equal(await miniNeon.getAttribute('aria-pressed'), 'true');
    await page.evaluate(() => {
      window.neon.unlocked = false;
      window.neon.update();
    });
    assert.equal(await miniNeon.getAttribute('aria-pressed'), 'false');
    await page.locator('[data-studio-mode=fill]').click();
    await page.locator('#studio-canvas').click();
    assert.equal(await meter.innerText(), '100%');
    await page.waitForFunction(()=>window.saved.length>0);
    assert.equal(await page.evaluate(()=>window.saved[0].coverage),100);
    await page.evaluate(()=>{ window.preview.close(); window.preview.openDraft(window.saved[0]); });
    await meter.waitFor();
    assert.equal(await meter.innerText(), '100%');
    await page.locator('#studio-share').click();
    await notice.waitFor();
    await send.click();
    await page.waitForFunction(()=>window.saved.some(item=>item.kind==='post'));
    assert.equal(await page.evaluate(()=>window.saved.at(-1).coverage),100);
    assert.deepEqual(errors, []);
    console.log('PASS coverage, all materials, undo, eraser, seven header sizes, blank canvas, autosave, guest draft, explicit sharing at partial and full coverage.');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
