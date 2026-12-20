// Run locally with Playwright via NODE_PATH. All page requests are intercepted
// and served from the app folder. No sign-in or database is required.
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const checkFeedPreview = require('./feed-preview-fixture.cjs');
const checkCommunityProfile = require('./community-profile-fixture.cjs');
const checkUploadGallery = require('./upload-gallery-fixture.cjs');
const root = path.join(__dirname, '../app');
const origin = 'https://color-safari.test';
const mime = {'.js':'text/javascript', '.mjs':'text/javascript', '.html':'text/html', '.css':'text/css', '.jpg':'image/jpeg', '.png':'image/png', '.webp':'image/webp', '.gif':'image/gif', '.svg':'image/svg+xml', '.webmanifest':'application/manifest+json'};
const injected = `
import {createDrawEngine} from './draw-engine.js';
import {createBookPreview} from './book-preview.js';
import {createHowTo} from './how-to.js';
createHowTo();
import {collections} from './coloring-pages.js';
window.collections = collections;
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
  foilPreview: true,
  getRentalImage: async () => window.testBlackLight,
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
        await route.fulfill({body,contentType:mime[path.extname(file)] || 'application/octet-stream'});
      } catch { await route.fulfill({status:404,body:''}); }
    });
    await page.goto(origin);
    assert.deepEqual(errors, []);
    await page.evaluate(async () => {
      const canvas = document.createElement('canvas');
      const engine = window.makeEngine(canvas);
      const source = document.createElement('canvas');
      source.width = 216;
      source.height = 120;
      const lines = source.getContext('2d');
      lines.fillStyle = '#fff';
      lines.fillRect(0, 0, 216, 120);
      lines.fillStyle = '#000';
      lines.fillRect(70, 0, 4, 120);
      lines.fillRect(142, 0, 4, 120);
      const artwork = source.toDataURL();
      await engine.loadPage(artwork, null, false, true);
      const context = canvas.getContext('2d');
      const pixel = (x, y) => [...context.getImageData(x, y, 1, 1).data].slice(0, 3);
      const expect = (ok, message) => { if (!ok) throw Error(message); };
      const middle = { x: 106, y: 60 };
      expect(!engine.startStroke(middle, '#ffffff', 'foil-copper', 'draw'), 'Foil works outside Fill');
      expect(engine.fill(middle, '#ffffff', 'foil-copper'), 'Could not fill copper foil');
      engine.snapshot();
      expect(pixel(32, 60).every(channel => channel > 250) && pixel(175, 60).every(channel => channel > 250), 'Foil escaped the selected region');
      expect(pixel(106, 60)[0] - pixel(106, 60)[1] > 22, 'Copper foil lacks its warm tint');
      expect(pixel(101, 44)[0] - pixel(78, 10)[0] > 28, 'Foil has no variation in shine');
      expect(!engine.fill(middle, '#000000', 'foil-copper'), 'Changing palette color changed the same foil');
      expect(engine.undo(), 'Cannot undo foil');
      engine.snapshot();
      expect(pixel(106, 60).every(channel => channel > 250), 'Undo left foil behind');

      const finishes = ['foil-gold', 'foil-copper', 'foil-silver'];
      for (const [i, finish] of finishes.entries()) {
        expect(engine.fill({ x: 34 + 72 * i, y: 60 }, '#ffffff', finish), 'Cannot fill ' + finish);
      }
      const draft = engine.snapshot();
      const colors = [34, 106, 178].map(x => pixel(x, 60));
      expect(colors[1][0] - colors[1][1] > colors[0][0] - colors[0][1] + 8 &&
        colors[2][2] > colors[2][0], 'Foil finishes look the same');
      engine.reset();
      await engine.loadPage(artwork, null, false, true);
      await engine.restore(draft);
      expect([34, 106, 178].every((x,i) => pixel(x, 60).every((channel, c) => Math.abs(channel - colors[i][c]) <= 3)), 'Foil changed after reopening');
    });
    await page.evaluate(async () => {
      const source = document.createElement('canvas');
      source.width = 720;
      source.height = 180;
      const template = source.getContext('2d');
      template.fillStyle = '#fff';
      template.fillRect(0, 0, 720, 180);
      const paper = source.toDataURL();
      const canvas = document.createElement('canvas');
      const engine = window.makeEngine(canvas);
      const context = canvas.getContext('2d');
      const pixel = (x, y) => [...context.getImageData(x, y, 1, 1).data].slice(0, 3);
      // Canvas readback may round a channel. Compare visible pigment rather than a single bit.
      const same = (a, b) => a.every((channel, i) => Math.abs(channel - b[i]) <= 3);
      const expect = (ok, message) => { if (!ok) throw Error(message); };
      const start = (y, brush = 'pen') => engine.startStroke({ x: 20, y }, '#000000', brush, 'draw', { rainbow: true });
      const xSamples = [30, 57, 94, 131, 168, 205, 242, 279, 316];

      await engine.loadPage(paper, null, true);
      start(60);
      engine.moveStroke({ x: 350, y: 60 });
      await new Promise(requestAnimationFrame);
      const sparse = xSamples.map(x => pixel(x, 60));
      expect(new Set(sparse.map(String)).size >= 7, 'Rainbow is missing colors in the live stroke');
      expect(!same(pixel(70, 60), pixel(76, 60)), 'Rainbow must fade between hues');
      engine.endStroke();
      expect(engine.undo(), 'Rainbow stroke cannot be undone');
      engine.snapshot();
      expect(same(pixel(94, 60), [255, 255, 255]), 'Undo left rainbow pigment on paper');

      start(60);
      for (let x = 21; x <= 350; x++) engine.moveStroke({ x, y: 60 });
      engine.endStroke();
      const saved = engine.snapshot();
      expect(xSamples.every((x, i) => same(pixel(x, 60), sparse[i])), 'Rainbow spacing depends on pointer sampling');
      engine.clear();
      await engine.restore(saved);
      expect(xSamples.every((x, i) => same(pixel(x, 60), sparse[i])), 'Reopened rainbow changed');

      for (const [i, brush] of ['pencil', 'paint', 'watercolor', 'crayon'].entries()) {
        const y = 20 + 40 * i;
        engine.clear();
        start(y, brush);
        engine.moveStroke({ x: 350, y });
        engine.endStroke();
        engine.snapshot();
        expect(xSamples.some(x => {
          const [r, g, b] = pixel(x, y);
          return Math.max(r, g, b) - Math.min(r, g, b) > 30;
        }), brush + ' did not retain rainbow pigment');
      }

      template.fillStyle = '#000';
      template.fillRect(0, 0, 720, 180);
      template.fillStyle = '#fff';
      template.fillRect(0, 0, 720, 90);
      const blackLight = source.toDataURL();
      await engine.loadPage(blackLight, null, false, true, true);
      const acrossMask = () => {
        start(20);
        engine.moveStroke({ x: 350, y: 160 });
        engine.endStroke();
        return engine.snapshot();
      };
      acrossMask();
      const normalColor = pixel(100, 54);
      expect(!same(normalColor, [255, 255, 255]), 'Normal has no rainbow pigment: ' + normalColor);
      expect(same(pixel(300, 139), [0, 0, 0]), 'Rainbow leaked outside Normal lines: ' + pixel(300, 139));
      engine.toggleInverted();
      const twoSides = acrossMask();
      const invertedColor = pixel(300, 139);
      expect(!same(invertedColor, [0, 0, 0]) && same(pixel(100, 54), [255, 255, 255]), 'Rainbow leaked onto Inverted lines');
      engine.reset();
      await engine.loadPage(blackLight, null, false, true, true);
      expect(await engine.restore(twoSides) && engine.inverted, 'Could not reopen Inverted rainbow draft');
      expect(same(pixel(300, 139), invertedColor), 'Reopened Inverted side lost pigment');
      engine.toggleInverted();
      expect(same(pixel(100, 54), normalColor), 'Reopened Normal side lost pigment');
    });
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
      await engine.loadPage(book, null, false, true, false, { allowMedia: true });
      check(0);
      const paperPixel = async (snapshot, x) => {
        const image = new Image();
        image.src = snapshot.art;
        await image.decode();
        const disk = document.createElement('canvas').getContext('2d');
        disk.drawImage(image, 0, 0);
        return disk.getImageData(x, 20, 1, 1).data[0];
      };
      engine.setMedium('jet-black');
      const dark = engine.snapshot();
      if (await paperPixel(dark, 20) > 20 || await paperPixel(dark, 49) < 235) {
        throw Error('Black paper must retain light outlines.');
      }
      engine.fill(point, '#ffffff', 'crayon');
      check(50);
      engine.fill({x:80,y:10}, '#ffffff', 'watercolor');
      check(100);
      const saved = engine.snapshot();
      engine.setMedium('cotton-canvas');
      check(100);
      if (engine.snapshot().fills !== saved.fills) throw Error('Paper changes must preserve the paint.');
      engine.clear();
      check(0);
      await engine.restore(saved);
      check(100);
      if (engine.medium !== 'jet-black') throw Error('Book draft did not restore its medium.');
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
      const clean = engine.snapshot();
      if (engine.coverage() != null || clean.coverage != null) throw Error('Blank canvas tracked coverage.');
      for (const brush of ['pencil','crayon','pen','watercolor','paint']) {
        engine.fill(point, '#ffffff', brush);
        if (engine.snapshot().fills === clean.fills) throw Error('Brush did not fill blank canvas.');
        engine.undo();
        if (engine.snapshot().fills !== clean.fills) throw Error('Undo did not restore blank canvas.');
      }
      engine.reset();

      const canvas = document.createElement('canvas');
      const glow = window.makeEngine(canvas);
      await glow.loadPage(book, null, true, true);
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
      if (green(55) < 253) throw Error('Eraser left Neon behind.');
      glow.reset();
      // Two white paths on black, including a one-pixel line. Test both
      // layouts of a two-sided draft and the original one-sided format.
      ctx.fillStyle = '#000';
      ctx.fillRect(0,0,100,100);
      ctx.fillStyle = '#fff';
      ctx.fillRect(20,0,6,100);
      ctx.fillRect(75,0,1,100);
      const url = window.testBlackLight = template.toDataURL();
      const line = {x:22,y:50};
      // Canvas readback can round a channel by one.
      const pixel = (x,y=50) => [...ctxGlow.getImageData(x,y,1,1).data].slice(0,3)
        .map(v=>v<=1 ? 0 : v>=254 ? 255 : v).join();
      const expect = (ok, message) => { if (!ok) throw Error(message); };
      await glow.loadPage(url,null,false,true,true);
      expect(!glow.inverted && !glow.fill(point,'#ff0000','pen',12),'Normal must reject black taps');
      expect(glow.fill(line,'#00ff00'),'Normal must color white lines');
      const linesOnly = glow.snapshot();
      expect(pixel(10)==='0,0,0' && pixel(22)==='0,255,0' && pixel(75)==='255,255,255' &&
        linesOnly.coverage===85,'Line isolation/coverage');
      await glow.restore(linesOnly);
      expect(!glow.inverted && pixel(22)==='0,255,0' && !glow.hasUnsavedDrawing(url),'Reopen lines only');
      expect(glow.fill({x:75,y:20},'#0000ff') && glow.snapshot().coverage===100,'Hairline is unfillable');
      expect(glow.undo() && glow.coverage().percent===85,'Line undo');
      for (const mode of ['draw','highlight','neon']) {
        glow.startStroke({x:10,y:50},'#ff0088','pen',mode);
        glow.moveStroke({x:90,y:50});
        await new Promise(requestAnimationFrame);
        expect(pixel(50)==='0,0,0' && pixel(22)!=='0,255,0',mode+' preview leaked or missing');
        glow.endStroke();
        glow.snapshot();
        expect(pixel(50)==='0,0,0' && pixel(22)!=='0,255,0',mode+' leaked or missing');
        glow.undo();
      }
      expect(glow.toggleInverted() && glow.inverted && !glow.coverage().started,'New Inverted side');
      expect(!glow.fill(line,'#ff0000','pen',12) && glow.fill(point,'#ff0000'),'Wrong Inverted target');
      const spacesFirst = glow.snapshot();
      expect(pixel(10)==='255,0,0' && pixel(22)==='255,255,255','Inverted must protect white lines');
      glow.toggleInverted();
      const linesFirst = glow.snapshot();
      expect(pixel(22)==='0,255,0' && pixel(10)==='0,0,0','Lost Normal drawing');
      glow.toggleInverted();
      expect(glow.canUndo(),'Lost Inverted undo');
      for (const mode of ['draw','highlight','neon']) {
        glow.startStroke({x:10,y:50},'#ff0088','pen',mode);
        glow.moveStroke({x:90,y:50});
        await new Promise(requestAnimationFrame);
        expect(pixel(22)==='255,255,255' && pixel(50)!=='0,0,0',mode+' Inverted preview');
        glow.endStroke();
        glow.snapshot();
        expect(pixel(22)==='255,255,255' && pixel(50)!=='0,0,0',mode+' Inverted stroke');
        glow.undo();
      }
      glow.reset();
      await glow.loadPage(url,null,false,true,true);
      await glow.restore(linesFirst);
      expect(!glow.inverted && pixel(22)==='0,255,0' && !glow.hasUnsavedDrawing(url),'Reopen Normal');
      glow.clear();
      glow.toggleInverted();
      expect(pixel(10)==='255,0,0','Clearing the lines cleared the spaces');
      await glow.restore(spacesFirst);
      expect(glow.inverted && pixel(10)==='255,0,0' && !glow.hasUnsavedDrawing(url),'Reopen Inverted');
      glow.toggleInverted();
      expect(pixel(22)==='0,255,0','Lost second side');
      // Before the switch existed, original-size layers always colored spaces.
      ctx.clearRect(0,0,100,100);
      const blankInk = template.toDataURL();
      ctx.fillStyle = '#f00';
      ctx.fillRect(0,0,20,100);
      await glow.restore({ink:blankInk, fills:template.toDataURL()});
      expect(glow.inverted && pixel(10)==='255,0,0' && pixel(22)==='255,255,255','Original single-sided draft');
      glow.toggleInverted();
      expect(!glow.coverage().started && pixel(22)==='255,255,255','Stale Normal colors');
      glow.reset();
      window.preview.openOwnedPage({bookId:'black-light-octopus-reef',index:0});
    });
    const inverted = page.getByRole('switch',{name:'Inverted'});
    await inverted.waitFor();
    const hint = page.locator('#studio-inverted-hint');
    assert.equal(await inverted.getAttribute('aria-checked'),'false');
    assert.equal(await hint.innerText(),'Color white lines');
    await page.locator('#studio-refresh').click();
    assert.match(await page.locator('#studio-refresh-note').innerText(), /white lines/);
    await page.locator('#studio-keep-color').click();
    await inverted.click();
    assert.equal(await inverted.getAttribute('aria-checked'),'true');
    await page.locator('#studio-refresh').click();
    assert.match(await page.locator('#studio-refresh-note').innerText(), /black areas/);
    await page.locator('#studio-keep-color').click();
    await page.locator('#studio-fullscreen').click();
    await page.locator('#studio-mini-toggle').click();
    assert.equal(await hint.innerText(),'Color black areas');
    await inverted.click();
    assert.equal(await hint.innerText(),'Color white lines');
    assert.equal(await inverted.getAttribute('aria-checked'),'false');
    await page.locator('#studio-fullscreen-exit').click();
    await page.evaluate(() => {
      window.preview.close();
      window.preview.openOwnedPage({bookId:'jungle-safari',index:0});
    });
    assert.equal(await inverted.count(),0);
    const meter = page.locator('.studio-header .page-coverage');
    await page.locator('#studio-canvas').waitFor();
    const bookMedium = page.locator('.studio-header .studio-medium select');
    assert.equal(await bookMedium.inputValue(), 'paper-white');
    await bookMedium.selectOption('jet-black');
    assert.equal(await page.locator('#studio-mini-menu .studio-medium select').inputValue(), 'jet-black');
    await page.locator('#studio-next').click();
    await page.waitForFunction(() => !document.querySelector('.studio-header .studio-medium select').disabled);
    assert.equal(await bookMedium.inputValue(), 'paper-white');
    await page.locator('#studio-previous').click();
    await page.waitForFunction(() => !document.querySelector('.studio-header .studio-medium select').disabled);
    assert.equal(await bookMedium.inputValue(), 'jet-black');
    await bookMedium.selectOption('paper-white');
    assert.equal(await meter.isVisible(), false);
    for (const [width,height] of [[300,600],[320,685],[375,812],[390,844],[844,390],[820,1180],[1280,900]]) {
      await page.setViewportSize({width,height});
      const fits = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll('.studio-header > *:not([hidden])')].map(el=>el.getBoundingClientRect());
        return boxes.every((box, index) => box.left >= 0 && box.right <= innerWidth &&
          boxes.slice(index + 1).every(other => box.right <= other.left || other.right <= box.left ||
            box.bottom <= other.top || other.bottom <= box.top));
      });
      assert.ok(fits, 'Header overlaps at ' + width);
      const withinScreen = await page.evaluate(() => {
        const rect = selector => document.querySelector(selector).getBoundingClientRect();
        const bar = rect('.studio-view-actions');
        const canvas = rect('.studio-sheet');
        const post = rect('#studio-share');
        return bar.left >= 0 && bar.right <= innerWidth && canvas.bottom <= bar.top &&
          post.bottom <= innerHeight && post.right <= innerWidth;
      });
      assert.ok(withinScreen, 'Page controls or save actions clipped at ' + width);
    }
    // Zoom and tool layout should never change what gets saved or posted.
    const fit = page.locator('#studio-zoom-fit');
    await page.locator('.studio-view-actions [data-page-zoom=in]').click();
    assert.notEqual(await fit.innerText(), '100%');
    await fit.click();
    assert.equal(await fit.innerText(), '100%');
    const palette = page.getByRole('combobox', { name: 'Choose a palette' });
    assert.equal(await palette.locator('option').count(), 7);
    for (const id of ['basic', 'colors33', 'keyboard88', 'pastel', 'slab', 'code', 'color-grid']) {
      await palette.selectOption(id);
      assert.equal(await page.locator('[data-palette-panel="' + id + '"]').isVisible(), true);
    }
    await page.setViewportSize({width:390, height:844});
    await page.locator('[data-panel-choice=brushes]').click();
    assert.ok(await page.locator('.studio-brushes').isVisible());
    assert.ok(await palette.isHidden());
    await page.locator('#studio-tools-toggle').click();
    assert.ok(await page.locator('#studio-tool-drawer').isHidden());
    assert.ok(await page.locator('#studio-save-direct').isVisible());
    await page.locator('[data-panel-choice=guides]').click();
    const numbers = page.locator('#studio-guides [data-guide-toggle=numbers]');
    await numbers.click();
    assert.ok(await page.locator('#studio-guides .guide-key').isVisible());
    await numbers.click();
    await page.locator('[data-panel-choice=palette]').click();
    await page.setViewportSize({width:1280,height:900});
    const reference = page.locator('#studio-guides [data-guide-toggle=reference]');
    await reference.click();
    await page.locator('.guide-reference').evaluate(el => el.decode());
    assert.ok(await page.locator('.guide-reference').isVisible());
    await reference.click();
    assert.ok(await page.locator('#studio-canvas').isVisible());
    const preview = page.locator('#studio-post-dialog');
    const send = page.locator('#studio-post-send');
    const save = page.locator('#studio-save-draft');
    const back = page.locator('#studio-post-close');
    await page.locator('#studio-share').click();
    await preview.waitFor();
    assert.equal(await preview.locator('#studio-sharing-notice').count(), 0);
    assert.doesNotMatch(await page.locator('#studio-post-caption').innerText(), /% colored/);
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
    const warning = page.locator('#post-coverage-dialog');
    await warning.waitFor();
    assert.match(await warning.innerText(), /at least 90%/i);
    await page.locator('#post-coverage-close').click();
    await warning.waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => window.saved.some(item => item.kind === 'post')), false);
    await back.click();
    await page.evaluate(() => {
      window.saved = [];
      window.preview.close();
      window.preview.openOwnedPage({bookId:'blank-canvas', index:0});
    });
    for (const tool of ['[data-studio-brush=watercolor]', '[data-mini-brush=watercolor]',
      '[data-studio-mode=draw]', '[data-mini-mode=draw]',
      '#studio-brush-section [data-rainbow-ink]', '#studio-mini-menu [data-rainbow-ink]']) {
      assert.equal(await page.locator(tool).getAttribute('aria-pressed'), 'true');
    }
    const medium = page.locator('.studio-header .studio-medium select');
    const miniMedium = page.locator('#studio-mini-menu .studio-medium select');
    const readPaper = () => page.locator('#studio-canvas').evaluate(canvas =>
      [...canvas.getContext('2d').getImageData(20, 20, 1, 1).data]);
    await page.waitForFunction(() => !document.querySelector('.studio-header .studio-medium select').disabled);
    assert.equal(await medium.inputValue(), 'cream');
    assert.deepEqual(await readPaper(), [255, 244, 223, 255]);
    assert.deepEqual(await medium.locator('optgroup[disabled]').evaluate(group =>
      [group.label, group.children.length]), ['Coming soon', 8]);
    await medium.selectOption('paper-white');
    assert.deepEqual(await readPaper(), [255, 255, 255, 255]);
    await medium.selectOption('cotton-canvas');
    assert.notDeepEqual(await readPaper(), [255, 244, 223, 255]);
    await medium.selectOption('jet-black');
    assert.deepEqual(await readPaper(), [0, 0, 0, 255]);
    assert.equal(await miniMedium.inputValue(), 'jet-black');
    assert.equal(await meter.isVisible(), false);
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
    const rainbow = page.locator('#studio-brush-section [data-rainbow-ink]');
    const miniRainbow = page.locator('#studio-mini-menu [data-rainbow-ink]');
    await page.locator('[data-studio-mode=fill]').click();
    await rainbow.click();
    assert.equal(await page.locator('[data-studio-mode=draw]').getAttribute('aria-pressed'), 'true');
    assert.equal(await miniRainbow.getAttribute('aria-pressed'), 'true');
    await page.locator('[data-studio-brush=eraser]').click();
    assert.equal(await rainbow.getAttribute('aria-pressed'), 'false');
    await rainbow.click();
    assert.equal(await page.locator('[data-studio-brush=pen]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-studio-mode=fill]').click();
    assert.equal(await rainbow.getAttribute('aria-pressed'), 'false');
    const foilPack = page.locator('[data-foil-pack]');
    await foilPack.locator('summary').click();
    await page.locator('[data-studio-mode=draw]').click();
    const silver = foilPack.getByRole('button', {name:'Silver'});
    await silver.click();
    assert.equal(await silver.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-studio-mode=fill]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-studio-brush=pen]').click();
    assert.equal(await silver.getAttribute('aria-pressed'), 'false');
    await foilPack.locator('summary').click();
    await page.locator('#studio-canvas').click();
    assert.equal(await meter.isVisible(), false);
    await page.waitForFunction(()=>window.saved.length>0);
    assert.equal(await page.evaluate(()=>window.saved[0].coverage == null),true);
    assert.equal(await page.evaluate(()=>window.saved[0].drawing.medium), 'jet-black');
    await page.evaluate(()=>{ window.preview.close(); window.preview.openDraft(window.saved[0]); });
    await medium.waitFor();
    await page.waitForFunction(() => !document.querySelector('.studio-header .studio-medium select').disabled);
    assert.equal(await medium.inputValue(), 'jet-black');
    assert.equal(await meter.isVisible(), false);
    await page.locator('#studio-share').click();
    await send.waitFor();
    await send.click();
    await page.waitForFunction(()=>window.saved.some(item=>item.kind==='post'));
    assert.equal(await page.evaluate(()=>window.saved.at(-1).coverage == null),true);

    // Restore exact pixel counts on a catalog fixture. Stale saved percentages
    // must not influence whether the framed posting screen accepts the picture.
    for (const filled of [89, 90]) {
      await page.evaluate(n => {
        window.preview.close();
        window.saved = [];
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 100;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, 100, 100);
        Object.assign(window.collections['jungle-safari'].pages[0], {
          image: canvas.toDataURL(), fillBoundary: null, width: 100, height: 100,
        });
        ctx.clearRect(0, 0, 100, 100);
        const ink = canvas.toDataURL();
        ctx.fillStyle = 'red';
        ctx.fillRect(0, 0, n, 100);
        window.preview.openDraft({ id: 'test-' + n, page: 0, bookId: 'jungle-safari',
          revision: 1, coverage: n === 89 ? 99 : 0, drawing: { ink, fills: canvas.toDataURL() } });
      }, filled);
      await page.locator('#studio-canvas').waitFor();
      // Zoom is the only percentage shown while coloring. Coverage is private.
      assert.doesNotMatch((await page.locator('#draw-studio').innerText()).replace(await fit.innerText(), ''), /\d+%/);
      await page.locator('#studio-share').click();
      assert.equal(await warning.isVisible(), false);
      assert.doesNotMatch(await preview.innerText(), /\d+%/);
      await send.click();
      if (filled === 89) {
        await warning.waitFor();
        assert.equal(await page.evaluate(() => window.saved.length), 0);
        await page.locator('#post-coverage-close').click();
        await back.click();
      } else {
        await page.waitForFunction(() => window.saved.some(item => item.kind === 'post'));
        assert.equal(await page.evaluate(() => window.saved.at(-1).coverage), 90);
        assert.equal(await warning.isVisible(), false);
      }
    }
    await checkFeedPreview(page, origin);
    await checkUploadGallery(page, origin);
    await checkCommunityProfile(page, origin);
    assert.deepEqual(errors, []);
    console.log('PASS private Posts and Notifications, reactions, subscriber names, animal avatars, upload naming, Gallery filters, framed feed previews, Draw library originals, coverage, all materials, undo, eraser, studio zoom, tool panels, palettes, guides, seven header sizes, blank canvas, autosave, guest draft, official posting threshold and blank canvas sharing.');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
