// autisk R13 QA: cover-fit + composition across viewport sizes. Entry screen + in-game board.
// Each viewport gets a FRESH browser profile (own userDataDir) so shoji-door localStorage gate
// runs identically each time. Server: http://localhost:8303 (autisk's own, ROOT-fixed).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = process.argv[2] || 'frames-viewports';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const VIEWPORTS = [
  { w: 1280, h: 900, name: '1280x900' },
  { w: 1920, h: 1080, name: '1920x1080' },
  { w: 1366, h: 768, name: '1366x768' },
];

const errors = [];
const reqfails = [];
function wire(page, tag) {
  page.on('console', m => { if (m.type() === 'error') errors.push(tag + ': ' + m.text()); });
  page.on('pageerror', e => errors.push(tag + ': PAGEERROR ' + e.message));
  page.on('requestfailed', req => reqfails.push(tag + ': ' + req.url() + ' :: ' + (req.failure() && req.failure().errorText)));
}

for (const vp of VIEWPORTS) {
  const b = await puppeteer.launch({
    executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await b.newPage();
  wire(page, vp.name);
  await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 1 });
  await page.goto('http://localhost:8303', { waitUntil: 'load' });
  await sleep(2700); // shoji doors open
  await page.screenshot({ path: `${OUT}/entry-${vp.name}.png` });

  // Escape to idle, then start a round to see the in-game board at this viewport
  await page.keyboard.press('Escape');
  await sleep(700);
  await page.screenshot({ path: `${OUT}/idle-${vp.name}.png` });
  const startBtn = await page.$('#btn-action');
  if (startBtn) { await startBtn.click(); }
  await sleep(1600);
  await page.screenshot({ path: `${OUT}/board-${vp.name}.png` });
  await sleep(2000);
  await page.screenshot({ path: `${OUT}/board-late-${vp.name}.png` });
  await b.close();
}

console.log('requestfailed:', reqfails.length ? reqfails.join(' | ') : 'NONE');
console.log('console errors:', errors.length ? errors.join(' | ') : 'NONE');
console.log('DONE');
