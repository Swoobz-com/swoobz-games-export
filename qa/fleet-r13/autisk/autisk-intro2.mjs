// autisk R13 QA v2: DRIFT-CORRECTED intro beat capture + heartbeat burst.
// v1 (autisk-intro.mjs) used sleep(t-prev) without accounting for screenshot I/O time, so by beat
// ~11.5s the real elapsed time had already drifted past BEATS.END(16000) -- frame 09 showed the
// LIVE GAME BOARD instead of the intro. Fix: schedule against absolute wall-clock target = clickTime + t,
// sleeping only (target - now). deviceScaleFactor lowered to 1 (from 2) to cut PNG encode time.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = process.argv[2] || 'frames-intro2';
mkdirSync(OUT, { recursive: true });
mkdirSync(OUT + '/heartbeat', { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, Math.max(0, ms)));

const errors = [];
const reqfails = [];
function wire(page) {
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  page.on('requestfailed', req => reqfails.push(req.url() + ' :: ' + (req.failure() && req.failure().errorText)));
}

const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage();
wire(page);
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
await page.goto('http://localhost:8303', { waitUntil: 'load' });
await sleep(2700); // shoji doors open
await page.screenshot({ path: OUT + '/00-entry.png' });
const startBtn = await page.$('#entry-start');
const t0 = Date.now();
await startBtn.click();

const beats = [
  [800, '01-exterior-abyss'], [2400, '02-preplunge'], [3400, '03-trapline-drop'],
  [4400, '04-drop-start'], [5800, '05-shaft-fall'], [7100, '06-pre-land'],
  [7500, '07-land-hatchroom'], [8500, '08-boss-loom-in'], [9500, '09-line1-typing'],
  [10600, '10-heart-started'], [11600, '11-line2-nameplate'], [13800, '12-line3'],
  [15900, '13-pre-end'], [16400, '14-post-end-game'],
];
for (const [t, name] of beats) {
  const target = t0 + t; const now = Date.now();
  await sleep(target - now);
  const actual = Date.now() - t0;
  await page.screenshot({ path: OUT + '/' + name + '__t' + actual + 'ms.png' });
}
await b.close();

// ---- heartbeat burst on a fresh profile, drift-corrected, lower DPI for speed ----
const b2 = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page2 = await b2.newPage();
wire(page2);
await page2.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
await page2.goto('http://localhost:8303', { waitUntil: 'load' });
await sleep(2700);
const startBtn2 = await page2.$('#entry-start');
const t1 = Date.now();
await startBtn2.click();
// heartbeat begins at BEATS.HEART=9600; sample 9200..13200 every 100ms nominal (drift-corrected)
for (let t = 9200; t <= 13200; t += 100) {
  const target = t1 + t; const now = Date.now();
  await sleep(target - now);
  const actual = Date.now() - t1;
  const idx = String(actual).padStart(6, '0');
  await page2.screenshot({ path: OUT + '/heartbeat/hb-' + idx + 'ms.png', clip: { x: 400, y: 0, width: 480, height: 900 } });
}
await b2.close();

console.log('requestfailed:', reqfails.length ? reqfails.join(' | ') : 'NONE');
console.log('console errors:', errors.length ? errors.join(' | ') : 'NONE');
console.log('DONE');
