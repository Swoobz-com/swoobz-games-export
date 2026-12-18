import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
for (const v of [{ n: 'pixel7', w: 412, h: 915, d: 2.625, m: true }, { n: 'desktop', w: 1440, h: 900, d: 1, m: false }]) {
  const page = await browser.newPage();
  await page.setViewport({ width: v.w, height: v.h, deviceScaleFactor: v.d, isMobile: v.m, hasTouch: v.m });
  await page.goto('http://localhost:5330/?forceDraw=1,13,28,2,3,4,5,6,7,8', { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  const cells = await page.$$('.cell'); for (const i of [0, 12, 27]) await cells[i].click();
  await page.click('#play');
  await new Promise(r => setTimeout(r, 4600));
  await page.screenshot({ path: `output/shots/${v.n}-force-win.png` });
  console.log(v.n, await page.evaluate(() => ({ status: document.querySelector('#status').textContent, plate: document.querySelector('.plate .big').textContent + ' / ' + document.querySelector('.plate .sub').textContent, plateTop: Math.round(document.querySelector('.plate').getBoundingClientRect().top), thisRound: document.querySelector('#win').textContent, rung: document.querySelector('.ladder .won, .ladder .here')?.className, cellsLocked: document.querySelectorAll('.cell.lock').length, playDisabled: document.querySelector('#play').disabled, hitCells: document.querySelectorAll('.cell.hit').length, missCells: document.querySelectorAll('.cell.miss').length, drawnCells: document.querySelectorAll('.cell.drawn').length })));
  await page.close();
}
await browser.close();
