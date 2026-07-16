'use strict';
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  page.on('console', m => console.log('CONSOLE', m.type(), m.text()));
  page.on('pageerror', e => console.log('PAGEERROR', e.message));
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  await page.goto('http://127.0.0.1:8311/', { waitUntil: 'load' });
  await wait(500);
  const rows = await page.$$('.legend-row');
  console.log('rowCount', rows.length);
  const box = await rows[2].boundingBox();
  console.log('box', box);
  await page.touchscreen.tap(box.x + box.width/2, box.y + box.height/2);
  await wait(300);
  const mini = await page.evaluate(() => document.getElementById('mini-text').textContent);
  const selected = await page.evaluate(() => !!document.querySelector('.pack.is-selected'));
  console.log('mini', mini, 'selected', selected);

  // also try page.tap (uses selector, dispatches touch under hood)
  await page.evaluate(() => { document.querySelectorAll('[data-key]')[0]; });
  await page.tap('[data-key="CLR"]');
  await wait(200);
  const mini2 = await page.evaluate(() => document.getElementById('mini-text').textContent);
  console.log('after CLR via page.tap', mini2);
  await page.tap('.legend-row[data-index="2"]');
  await wait(300);
  const mini3 = await page.evaluate(() => document.getElementById('mini-text').textContent);
  const selected3 = await page.evaluate(() => !!document.querySelector('.pack.is-selected'));
  console.log('after page.tap legend row idx2', mini3, selected3);
  await browser.close();
})();
