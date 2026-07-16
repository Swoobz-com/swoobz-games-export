'use strict';
const path = require('path');
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = path.resolve(__dirname, 'frames');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox', '--force-color-profile=srgb', '--hide-scrollbars', '--mute-audio'] });
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  await page.goto('http://127.0.0.1:8311/', { waitUntil: 'load' });
  await wait(700);
  const t0 = Date.now();
  const rr = async () => page.evaluate(() => {
    const r = document.querySelectorAll('.legend-row')[2].getBoundingClientRect();
    return r.y;
  });
  console.log('t=', Date.now()-t0, 'y=', await rr());
  await page.screenshot({ path: path.join(OUT, 'touch-DEBUG-idle.png'), fullPage: true });
  console.log('t=', Date.now()-t0, 'y=', await rr());
  // measure the SAME selectors main driver measures, in the SAME order, timing each
  const sels = ['#btn-sound', '[data-key="A"]', '[data-key="1"]', '[data-key="2"]', '[data-key="3"]', '[data-key="OK"]', '[data-key="CLR"]', '.legend-row', '#push-flap', '#hatch', '#collection-btn', '.pack'];
  for (const s of sels) {
    const box = await page.evaluate((sel) => { const el = document.querySelector(sel); const r = el.getBoundingClientRect(); return { y: r.y, h: r.height }; }, s);
    console.log('t=', Date.now()-t0, s, JSON.stringify(box));
  }
  console.log('FINAL y=', await rr());
  await browser.close();
})();
