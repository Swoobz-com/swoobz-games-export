'use strict';
/* Dense drop-burst: catch the falling MYTHIC pack in flight. Back-to-back glass clips,
   labelled by REAL elapsed ms from vend(). Also a coil-region burst to judge rotation. */
const path = require('path');
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://127.0.0.1:8311/?dev=1';
const OUT = path.resolve(__dirname, 'frames');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--force-color-profile=srgb', '--hide-scrollbars', '--mute-audio']
  });
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1.5 });
  await page.goto(BASE, { waitUntil: 'load' });
  await wait(900);
  const box = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.max(0, Math.round(r.x)), y: Math.max(0, Math.round(r.y)), width: Math.round(r.width), height: Math.round(r.height) }; }, sel);

  const glass = await box('.glass');
  // select A3 MYTHIC, vend
  await page.evaluate(() => { window.__sv.setEnergy(3); window.__sv.select(2); });
  await wait(300);
  const t0 = Date.now();
  await page.evaluate(() => window.__sv.vend());
  // back-to-back glass clips for ~2.1s
  let n = 0;
  while (Date.now() - t0 < 2100) {
    const ms = Date.now() - t0;
    await page.screenshot({ path: path.join(OUT, 'rescore-burst-' + String(n).padStart(2, '0') + '-t' + String(ms).padStart(4, '0') + '.png'), clip: glass });
    n++;
  }
  const state = await page.evaluate(() => window.__svState());
  console.log('frames=' + n + ' endState=' + state);
  await browser.close();
}
run().catch((e) => { console.error('BURST_FAIL', e); process.exit(1); });
