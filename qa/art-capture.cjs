'use strict';
/* artotty live capture — dense vend transition frames + display-size crops. */
const path = require('path');
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://127.0.0.1:8311/';
const OUT = path.resolve(__dirname, 'frames');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--force-color-profile=srgb', '--hide-scrollbars', '--mute-audio']
  });
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 2 });
  await page.goto(BASE, { waitUntil: 'load' });
  await wait(700);
  const click = (sel) => page.evaluate((s) => { const el = document.querySelector(s); if (el) el.click(); return !!el; }, sel);
  const shot = (name, clip) => page.screenshot({ path: path.join(OUT, name), clip });

  // crop of the pack shelf (desktop coords, *2 dsf handled by clip in CSS px)
  const shelfBox = await page.evaluate(() => {
    const el = document.querySelector('.shelves, .machine-window, .window, .glass');
    if (!el) return null; const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  await shot('art-shelf-crop.png', shelfBox || { x: 370, y: 135, width: 380, height: 360 });

  // select A3 MYTHIC and vend, dense burst
  await click('[data-key="A"]'); await wait(140);
  await click('[data-key="3"]'); await wait(240);
  await shot('art-a3-selected.png', { x: 370, y: 135, width: 380, height: 240 });
  await click('[data-key="OK"]');
  for (let i = 0; i < 12; i++) {
    await wait(200);
    await shot('art-vend-' + String(i).padStart(2, '0') + '.png', { x: 370, y: 135, width: 540, height: 560 });
  }
  // push flap, capture chute + reveal
  await click('#push-flap');
  await wait(700);
  await shot('art-chute-lit.png', { x: 750, y: 135, width: 170, height: 560 });
  await wait(2200);
  await shot('art-reveal-full.png');
  await browser.close();
  console.log('DONE shelfBox=' + JSON.stringify(shelfBox));
}
run().catch((e) => { console.error('FAIL', e); process.exit(1); });
