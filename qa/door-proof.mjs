/* Shoji-door loading-screen proof. Captures: (a) closed doors at first paint (window 'load' delayed to
 * exercise the slow-plate path), (b) a true mid-open slide over the fully-painted entry, (c) fully open —
 * betting panel, doors gone, stake chip clickable. Frames -> frames-doors/. Run from qa/ with serve.mjs on :8178. */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'frames-doors';
mkdirSync(OUT, { recursive: true });
const URL = 'http://localhost:8178';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

// ---- (a) CLOSED doors — delay the heavy plates + font so 'load' fires late (the slow-plate path
//         the 2500ms cap protects), giving a clean window to catch the doors before they slide. ----
const p1 = await browser.newPage();
await p1.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await p1.setRequestInterception(true);
p1.on('request', (req) => {
  const u = req.url();
  if (/\.webp|fonts\.(googleapis|gstatic)/.test(u)) { setTimeout(() => req.continue(), 1800); }
  else req.continue();
});
const t0 = Date.now();
await p1.goto(URL, { waitUntil: 'domcontentloaded' });
const wait = 250 - (Date.now() - t0); if (wait > 0) await new Promise(r => setTimeout(r, wait));
await p1.screenshot({ path: `${OUT}/a-closed.png` });
const aState = await p1.evaluate(() => { const d = document.getElementById('shoji-doors'); return { hidden: !!(d && d.hidden), open: !!(d && d.classList.contains('is-open')) }; });
await p1.close();

// ---- (b)+(c) — no throttle, so the entry is fully painted behind the doors. Catch the slide ~90ms in
//         (out-expo front-loads the travel: ~45% open reads as a clear mid-slide), then fully open. ----
const p2 = await browser.newPage();
await p2.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await p2.goto(URL, { waitUntil: 'load' });
await p2.waitForFunction(() => { const d = document.getElementById('shoji-doors'); return d && d.classList.contains('is-open'); }, { timeout: 6000 });
await new Promise(r => setTimeout(r, 90));           // ~90ms into the 1.1s out-expo slide
await p2.screenshot({ path: `${OUT}/b-midopen.png` });
await p2.waitForFunction(() => { const d = document.getElementById('shoji-doors'); return !d || d.hidden; }, { timeout: 6000 });
await new Promise(r => setTimeout(r, 200));
await p2.screenshot({ path: `${OUT}/c-open.png` });
const stakeBefore = await p2.evaluate(() => document.getElementById('entry-stake').textContent);
const chip = await p2.$('.entry-chip[data-bet="500"]');   // the "5" stake chip
const bb = await chip.boundingBox();
await p2.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
await new Promise(r => setTimeout(r, 120));
const stakeAfter = await p2.evaluate(() => document.getElementById('entry-stake').textContent);
await p2.screenshot({ path: `${OUT}/c2-chip-clicked.png` });
const cState = await p2.evaluate(() => { const d = document.getElementById('shoji-doors'); const e = document.getElementById('entry-overlay'); return { doorsHidden: !!(d && d.hidden), entryShown: !!(e && !e.hidden) }; });

console.log('(a) closed  :', JSON.stringify(aState), '(expect hidden:false, open:false)');
console.log('(c) doors   :', JSON.stringify(cState), '(expect doorsHidden:true, entryShown:true)');
console.log('(c) stake chip click:', stakeBefore, '->', stakeAfter, '(expect 5.00 after clicking the "5" chip)');
await browser.close();
console.log('captured a-closed / b-midopen / c-open / c2-chip-clicked in', OUT + '/');
