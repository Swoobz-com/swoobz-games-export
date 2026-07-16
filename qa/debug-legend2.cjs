'use strict';
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  await page.goto('http://127.0.0.1:8311/', { waitUntil: 'load' });
  for (const ms of [100, 300, 500, 700, 1000, 1500]) {
    await wait(ms === 100 ? 100 : ms - [100,300,500,700,1000,1500][[100,300,500,700,1000,1500].indexOf(ms)-1] || ms);
  }
  await wait(200);
  const box = await page.evaluate(() => {
    const r = document.querySelectorAll('.legend-row')[2].getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, scrollY: window.scrollY, docHeight: document.documentElement.scrollHeight };
  });
  console.log('final box', box);
  // now tap via touchscreen at same coords immediately after evaluate (no re-render race)
  await page.touchscreen.tap(box.x + box.w/2, box.y + box.h/2);
  await wait(300);
  const mini = await page.evaluate(() => document.getElementById('mini-text').textContent);
  console.log('mini after tap', mini);
  await browser.close();
})();
