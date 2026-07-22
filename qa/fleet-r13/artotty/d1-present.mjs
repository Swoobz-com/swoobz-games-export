// Artotty D1 — shoji doors (loading) + entry screen + intro beats over the R10 plates.
// Server: 8301 (my own). Fresh profile => doors + entry engage. Attaches reqfail+console listeners.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'frames';
mkdirSync(OUT, { recursive: true });
const URL = 'http://localhost:8301';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const errors = [], reqfails = [];
const assetStatus = {};
function wire(page) {
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  page.on('requestfailed', req => reqfails.push(req.url() + ' :: ' + (req.failure() && req.failure().errorText)));
  page.on('response', res => { assetStatus[res.url().split('/').pop().split('?')[0]] = res.status(); });
}
const vis = (page, id) => page.evaluate((i) => { const e = document.getElementById(i); return !!e && !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; }, id);

const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage(); wire(page);
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });

// --- shoji doors: catch them CLOSED early, then mid-slide ---
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.screenshot({ path: `${OUT}/01-doors-closed.png` });
await sleep(500);
await page.screenshot({ path: `${OUT}/02-doors-sliding.png` });
await sleep(2400); // doors fully open, entry present
await page.screenshot({ path: `${OUT}/03-entry.png` });
console.log('entry overlay visible:', await vis(page, 'entry-overlay'));

// --- confirm entry -> intro beats over the plates ---
const startBtn = await page.$('#entry-start');
await startBtn.click();
const beats = [[900, '04-intro-exterior-abyss'], [3400, '05-intro-trapline'], [5200, '06-intro-shaft'],
  [7700, '07-intro-land-hatchroom'], [9000, '08-intro-boss-loom'], [10500, '09-intro-dialogue']];
let prev = 0;
for (const [t, name] of beats) { await sleep(t - prev); prev = t; await page.screenshot({ path: `${OUT}/${name}.png` }); }
console.log('intro overlay still up:', await vis(page, 'intro-overlay'));

// --- mobile portrait entry (primary surface) ---
const mp = await b.newPage(); wire(mp);
await mp.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
await mp.goto(URL, { waitUntil: 'domcontentloaded' });
await sleep(3000);
await mp.screenshot({ path: `${OUT}/10-entry-mobile.png` });

console.log('asset status (key):', JSON.stringify(Object.fromEntries(Object.entries(assetStatus).filter(([k]) => /webp|png|js|css|html/.test(k)))));
console.log('requestfailed:', reqfails.length ? reqfails.join(' | ') : 'NONE');
console.log('console errors:', errors.length ? errors.join(' | ') : 'NONE');
await b.close();
console.log('D1 DONE');
