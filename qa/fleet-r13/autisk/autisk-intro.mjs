// autisk R13 QA: intro beat capture + heartbeat burst (pulse-rate check) + character webp crops.
// Server: http://localhost:8303 (autisk own, ROOT-fixed to game root).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = process.argv[2] || 'frames-intro';
mkdirSync(OUT, { recursive: true });
mkdirSync(OUT + '/heartbeat', { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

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
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 });
await page.goto('http://localhost:8303', { waitUntil: 'load' });
await sleep(2700); // shoji doors open
await page.screenshot({ path: OUT + '/00-entry.png' });
const startBtn = await page.$('#entry-start');
await startBtn.click();

const beats = [
  [800, '01-exterior-abyss'],
  [2400, '02-preplunge'],
  [3800, '03-trapline-drop'],
  [5800, '04-shaft-fall'],
  [7500, '05-land-hatchroom'],
  [8300, '06-pre-boss'],
  [8700, '07-boss-loom-in'],
  [9350, '08-line1-typing'],
  [11500, '09-line2-nameplate'],
  [13700, '10-line3'],
  [15900, '11-pre-end'],
];
let prev = 0;
for (const [t, name] of beats) { await sleep(t - prev); prev = t; await page.screenshot({ path: OUT + '/' + name + '.png' }); }
await page.screenshot({ path: OUT + '/12-end.png' });
await b.close();

// ---- second pass: dedicated heartbeat burst on a fresh profile ----
const b2 = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page2 = await b2.newPage();
wire(page2);
await page2.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 });
await page2.goto('http://localhost:8303', { waitUntil: 'load' });
await sleep(2700);
const startBtn2 = await page2.$('#entry-start');
await startBtn2.click();
// burst from 9000ms to 13000ms every 100ms => covers >2 heartbeat cycles at 72bpm (833ms period)
let bprev = 0;
for (let t = 9000; t <= 13000; t += 100) {
  await sleep(t - bprev); bprev = t;
  const idx = String(t).padStart(5, '0');
  await page2.screenshot({ path: OUT + '/heartbeat/hb-' + idx + '.png', clip: { x: 0, y: 0, width: 1280, height: 900 } });
}
await b2.close();

console.log('requestfailed:', reqfails.length ? reqfails.join(' | ') : 'NONE');
console.log('console errors:', errors.length ? errors.join(' | ') : 'NONE');
console.log('DONE');
