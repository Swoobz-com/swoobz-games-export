/* Round 2 driver: mythical buy scene, tier previews via the VISIBLE demo buttons,
 * prize pool, PUSH flap visibility, change line. Run with server on 8322. */
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const fs = require('fs');
const path = require('path');
const FRAMES = path.join(__dirname, 'frames');
if (!fs.existsSync(FRAMES)) fs.mkdirSync(FRAMES, { recursive: true });
const shot = (p, n) => p.screenshot({ path: path.join(FRAMES, n + '.png') });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: 'new'
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 960 });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('requestfailed', r => errors.push('REQFAIL ' + r.url()));

  await page.goto('http://127.0.0.1:8322/?dev=1', { waitUntil: 'networkidle0' });
  await sleep(400);
  await shot(page, 'e1-idle');

  // real buy: Z4 with forced mythical -> red takeover scene
  await page.evaluate(() => { window.__rz.setBalance(25000); window.__rz.forceTier('mythical'); window.__rz.select(3); window.__rz.vend(); });
  await sleep(2300);
  await shot(page, 'e2-chute-flap');   // PUSH flap must be visible + red
  await page.evaluate(() => window.__rz.claim());
  await sleep(3400);
  await shot(page, 'e3-mythical-scene');
  const live = await page.evaluate(() => document.getElementById('reveal-live').textContent);
  const scene = await page.evaluate(() => document.querySelector('.reveal').className);
  await page.evaluate(() => window.__rz.claimAll());
  await sleep(400);

  // tier preview via the VISIBLE button (click, not dev hook)
  const clickPreview = async (tier, name) => {
    await page.click('.demo-tier-btn[data-tier="' + tier + '"]');
    await sleep(3200);
    await shot(page, name);
    const cls = await page.evaluate(() => document.querySelector('.reveal').className);
    const tag = await page.evaluate(() => document.getElementById('reveal-preview-tag').hidden);
    const w = await page.evaluate(() => document.getElementById('wallet-amount').textContent);
    await page.click('#claim-all');
    await sleep(300);
    return { cls, previewTagShown: !tag, wallet: w };
  };
  const pvRare = await clickPreview('rare', 'e4-preview-rare');
  const pvLegend = await clickPreview('legendary', 'e5-preview-legendary');
  const pvMyth = await clickPreview('mythical', 'e6-preview-mythical');
  const badge = await page.evaluate(() => document.getElementById('collection-count').textContent);

  // prize pool
  await page.click('#prizes-btn');
  await sleep(900);
  await shot(page, 'e7-prizes-top');
  await page.evaluate(() => { document.querySelector('.prizes').scrollTop = 99999; });
  await sleep(600);
  await shot(page, 'e8-prizes-bottom');
  await page.click('#prizes-close');

  // mobile idle (no modal open this time)
  await page.setViewport({ width: 412, height: 915 });
  await sleep(500);
  await shot(page, 'e9-mobile-idle');

  console.log(JSON.stringify({
    mythical_live: live, mythical_scene: scene,
    pvRare, pvLegend, pvMyth, badge_after_previews: badge,
    console_errors: errors.slice(0, 10), error_count: errors.length
  }, null, 2));
  await browser.close();
})().catch(e => { console.error('DRIVER FAIL', e); process.exit(1); });
