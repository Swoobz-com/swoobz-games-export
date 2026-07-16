'use strict';
const path = require('path');
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = path.resolve(__dirname, 'frames');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  await page.goto('http://127.0.0.1:8311/', { waitUntil: 'load' });
  await wait(700);

  const rr = async () => page.evaluate(() => {
    const r = document.querySelectorAll('.legend-row')[2].getBoundingClientRect();
    return { y: r.y, bottom: r.bottom, innerHeight: window.innerHeight, innerWidth: window.innerWidth };
  });
  console.log('BEFORE fullPage shot', await rr());
  await page.screenshot({ path: path.join(OUT, 'touch-DEBUG-fullpage.png'), fullPage: true });
  console.log('AFTER fullPage shot', await rr());
  await browser.close();
})();
