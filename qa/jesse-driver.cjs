'use strict';
const path = require('path');
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://127.0.0.1:8311/';
const OUT = path.resolve(__dirname, 'frames');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--force-color-profile=srgb', '--hide-scrollbars', '--mute-audio']
  });
  const page = await browser.newPage();
  const click = (sel) => page.evaluate((s) => { const el = document.querySelector(s); if (el) el.click(); return !!el; }, sel);
  const shot = (name, full) => page.screenshot({ path: path.join(OUT, name), fullPage: !!full });
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });

  await page.setViewport({ width: 1366, height: 900, deviceScaleFactor: 1 });
  await page.goto(BASE, { waitUntil: 'load' });
  await wait(900);
  await shot('jesse-01-cold-idle.png', true);

  // dump the on-screen text a player literally reads
  const txt = await page.evaluate(() => {
    const t = (s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g,' ').trim() : null; };
    const all = (s) => Array.from(document.querySelectorAll(s)).map(e => e.innerText.replace(/\s+/g,' ').trim());
    return {
      mini: t('#mini-text'),
      marquee: t('#marquee-track'),
      legend: all('#legend .legend-row'),
      shelfChips: all('#shelves').slice(0,1),
      shelfPacks: all('#shelves .pack, #shelves [class*="pack"]').slice(0,12),
      energySr: t('#energy-sr'),
      collectionCount: t('#collection-count'),
    };
  });
  console.log('SCREEN_TEXT ' + JSON.stringify(txt, null, 1));

  // select A2 via keypad
  await click('[data-key="A"]'); await wait(180);
  await click('[data-key="2"]'); await wait(400);
  await shot('jesse-02-a2-selected.png', true);
  const miniAfter = await page.evaluate(() => document.querySelector('#mini-text') && document.querySelector('#mini-text').innerText);
  console.log('MINI_AFTER_SELECT ' + JSON.stringify(miniAfter));

  await click('[data-key="OK"]');
  await wait(650); await shot('jesse-03-vend-coil.png', true);
  await wait(800); await shot('jesse-04-vend-drop.png', true);
  await wait(750); await shot('jesse-05-hatch.png', true);

  // zoom the hatch area
  const flap = await click('#push-flap');
  await wait(2900);
  await shot('jesse-06-reveal.png', false);
  const revealTxt = await page.evaluate(() => {
    const all = (s) => Array.from(document.querySelectorAll(s)).map(e => e.innerText.replace(/\s+/g,' ').trim());
    return { cards: all('#cards .card, #cards [class*="card"]'), claimBtn: (document.querySelector('#claim-all')||{}).innerText };
  });
  console.log('REVEAL_TEXT ' + JSON.stringify(revealTxt));

  await click('#claim-all'); await wait(500);
  await click('#collection-btn'); await wait(500);
  await shot('jesse-07-collection.png', false);
  await click('#drawer-close'); await wait(200);

  // after vend: what does energy look like
  await shot('jesse-08-after-vend-idle.png', true);

  // MOBILE
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(BASE, { waitUntil: 'load' });
  await wait(800);
  await shot('jesse-09-mobile-idle.png', true);

  await browser.close();
}
run().catch((e) => { console.error('DRIVER_FAIL', e); process.exit(1); });
