// Run offline with NODE_PATH and CHROMIUM, as in coverage-browser.cjs.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../app');
const origin = 'https://color-safari.test';
const boot = `
import { createWorkspace } from './workspace.js';
const cloud = {
  async welcomeTour(owner, step) {
    if (owner === 'supabase:before') return null;
    const key = 'server:'+owner, saved = Number(localStorage.getItem(key));
    if (step != null) localStorage.setItem(key, Math.max(saved,step));
    return Number(localStorage.getItem(key));
  },
  async redeemWildCard(owner,code) {
    if(code.toLowerCase() !== 'safari') return {status:'invalid'};
    if (localStorage.getItem('claim:'+owner)) return {status:'already_claimed'};
    localStorage.setItem('claim:'+owner,1);
    return {status:'claimed',tokens:15,royal_coins:2,remaining:null,message:null};
  },
  async listFeed(){return [];}, async listArtwork(){return [];}, async listCurrentProjects(){return [];},
  async listUploadedPages(){return [];}, async listColorThis(){return [];}, async getArtistProfile(){return null;},
  async listDinerPages(){return [];}, async followedCollections(){return [];},
};
const workspace = createWorkspace({cloud});
window.signIn = (id) => workspace.open({id, user_metadata:{username:id}}, {provider:'supabase'});
document.getElementById('entrance-view').hidden = true;
document.getElementById('signup-loading').close();
window.signIn('after');`;
const types = {'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const errors=[];
    page.setDefaultTimeout(5000);
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*',async route => {
      const url = new URL(route.request().url());
      const name=decodeURIComponent(url.pathname.slice(1)) || 'index.html';
      const file=path.resolve(root,name);
      if(url.origin !== origin || !file.startsWith(root+'/')) return route.abort();
      try { await route.fulfill({body:name==='app.js'?boot:await fs.readFile(file),contentType:types[path.extname(name)] || 'image/'+path.extname(name).slice(1)}); }
      catch { await route.fulfill({status:404,body:''}); }
    });
    await page.goto(origin);
    const tour=page.locator('#welcome-tour');
    const code=page.locator('#wild-card-code');
    async function step(target) {
      await page.waitForFunction(selector => document.querySelector(selector)?.classList.contains('welcome-tour-target'),target);
      assert.ok(await tour.getByText('End tutorial').isVisible());
    }
    await step('[data-destination="profile"]');
    await page.locator('[data-destination="profile"]').click();
    await step('#exchange-open');
    await page.locator('#exchange-open').click();
    await step('#wild-card-open');
    await page.locator('#wild-card-open').click();
    await step('#wild-card-code');
    assert.match(await tour.innerText(),/15 tokens and 2 Royal Coins/);
    // Actual reload: the code step survives and Show me opens the correct native dialog.
    await page.reload();
    await tour.getByText('Show me').click();
    await step('#wild-card-code');
    await code.fill('oops'); await page.locator('#wild-card-submit').click();
    assert.match(await page.locator('#wild-card-status').innerText(),/Check the code/);
    await step('#wild-card-code');
    await code.fill('sAfArI'); await page.locator('#wild-card-submit').click();
    await page.locator('#wild-card-reward').waitFor();
    assert.match(await page.locator('#wild-card-awards').innerText(),/15 tokens/);
    await page.locator('#wild-card-close').click();
    await step('[data-destination="draw"]');
    await page.locator('[data-destination="draw"]').click();
    for(const selector of ['#current-projects-heading','.blank-launch','#draw-upload','#color-this-heading','#my-pages-heading','#available-heading']) {
      await step(selector); await page.locator('#welcome-tour-next').click();
    }
    await tour.waitFor({state:'hidden'});
    await page.reload(); await page.waitForFunction(() => !!window.signIn);
    assert.equal(await tour.isVisible(),false);
    await page.evaluate(() => window.signIn('before')); assert.equal(await tour.isVisible(),false);
    await page.evaluate(() => window.signIn('skip')); await step('[data-destination="profile"]');
    await page.locator('#welcome-tour-end').click(); await tour.waitFor({state:'hidden'});
    await page.evaluate(() => window.signIn('skip')); assert.equal(await tour.isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('PASS new, existing and skipped tours, mobile positioning, interrupted claim and full Draw walkthrough');
  } finally {await browser.close();}
})().catch(e => { console.error(e); process.exitCode=1; });
