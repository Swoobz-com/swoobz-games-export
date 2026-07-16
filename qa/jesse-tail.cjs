'use strict';
const path = require('path');
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://127.0.0.1:8311/';
const OUT = path.resolve(__dirname, 'frames');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox','--disable-setuid-sandbox','--force-color-profile=srgb','--hide-scrollbars','--mute-audio'] });
  const page = await browser.newPage();
  const click = (sel) => page.evaluate((s) => { const el = document.querySelector(s); if (el) el.click(); return !!el; }, sel);
  const shot = (name, full) => page.screenshot({ path: path.join(OUT, name), fullPage: !!full });
  await page.setViewport({ width: 1366, height: 900, deviceScaleFactor: 1 });
  await page.goto(BASE, { waitUntil: 'load' });
  await wait(800);
  await click('[data-key="A"]'); await wait(150); await click('[data-key="3"]'); await wait(300);
  await click('[data-key="OK"]'); await wait(2200);
  await click('#push-flap'); await wait(2900);
  await click('#claim-all'); await wait(500);
  await shot('jesse-08-after-vend-idle.png', true);
  await click('#collection-btn'); await wait(600);
  await shot('jesse-07-collection.png', false);
  // MOBILE
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(BASE, { waitUntil: 'load' }); await wait(800);
  await shot('jesse-09-mobile-idle.png', true);
  await browser.close();
}
run().catch((e) => { console.error('DRIVER_FAIL', e); process.exit(1); });
