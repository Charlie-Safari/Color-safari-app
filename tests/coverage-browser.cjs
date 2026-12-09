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
window.makeEngine = () => createDrawEngine(document.createElement('canvas'));
window.saved = [];
window.preview = createBookPreview({
  getOwner: () => 'test', onArtworkSaved() {}, onBookOpened() {}, onHome() {}, onFinish() {},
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
    await page.evaluate(() => { window.preview.close(); window.preview.openOwnedPage({bookId:'blank-canvas', index:0}); });
    await meter.waitFor();
    await page.locator('[data-studio-mode=fill]').click();
    await page.locator('#studio-canvas').click();
    assert.equal(await meter.innerText(), '100%');
    await page.waitForFunction(()=>window.saved.length>0);
    assert.equal(await page.evaluate(()=>window.saved[0].coverage),100);
    await page.evaluate(()=>{ window.preview.close(); window.preview.openDraft(window.saved[0]); });
    await meter.waitFor();
    assert.equal(await meter.innerText(), '100%');
    await page.locator('#studio-share').click();
    await page.locator('#studio-post-send').click();
    await page.waitForFunction(()=>window.saved.some(item=>item.kind==='post'));
    assert.equal(await page.evaluate(()=>window.saved.at(-1).coverage),100);
    assert.deepEqual(errors, []);
    console.log('PASS coverage, all materials, undo, eraser, seven header sizes, blank canvas, autosave, reopen and post.');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
