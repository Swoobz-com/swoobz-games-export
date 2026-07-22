// R13 round-2 edge-feather PROOF via 1px-resolution vertical scanline.
// Reproduces the operator's method: capture the intro EXTERIOR beat at 1280x900, then sample a
// vertical line at x=500 crossing the roofline clip-path edge (~y=396-397) at 1px resolution and
// print the RGB per row. A real feather = the backdrop->fill transition spans MULTIPLE pixels;
// a hard clip = one-pixel step. Decodes the PNG by re-loading the screenshot into a canvas in a
// second tab (no Node PNG lib needed).
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'frames-r13b';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const X = 500, Y0 = 378, Y1 = 416;

const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage();
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));

await page.goto('http://localhost:8178', { waitUntil: 'load' });
await sleep(2700);                                  // let R12 shoji doors slide open
const startBtn = await page.$('#entry-start');
await startBtn.click();                             // confirm START DESCENT -> intro plays
await sleep(1000);                                  // exterior/temple beat: silhouette on screen

// sanity: silhouette wrapper visible + its blur is actually applied
const state = await page.evaluate(() => {
  const s = document.querySelector('.intro-silhouette');
  const m = document.querySelector('.intro-silhouette-mass');
  const introUp = (() => { const e = document.getElementById('intro-overlay'); return !!e && !e.hidden; })();
  const cs = m && getComputedStyle(m);
  const csb = m && getComputedStyle(m, '::before');
  return {
    introUp,
    silhouettePresent: !!s, massPresent: !!m,
    massFilter: cs && cs.filter,
    massBeforeClip: csb && csb.clipPath,
    massBeforeFilter: csb && csb.filter,
  };
});
console.log('state:', JSON.stringify(state));

const buf = await page.screenshot({ path: `${OUT}/scanline-scene.png` });
const dataUrl = 'data:image/png;base64,' + buf.toString('base64');

// decode PNG -> pixels in a 2nd tab via canvas
const dec = await b.newPage();
const rows = await dec.evaluate(async (url, x, y0, y1, w, h) => {
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
  const out = [];
  for (let y = y0; y <= y1; y++) {
    const d = ctx.getImageData(x, y, 1, 1).data;
    out.push([y, d[0], d[1], d[2]]);
  }
  return out;
}, dataUrl, X, Y0, Y1, 1280, 900);

// analysis: count how many rows are "in transition" between backdrop and fill on the green channel
const g = rows.map(r => r[2]);
const gTop = g[0], gBot = g[g.length - 1];
const lo = Math.min(gTop, gBot), hi = Math.max(gTop, gBot);
const span = hi - lo;
// a row is "mid-transition" if its green sits strictly between the endpoints by a margin
const margin = Math.max(3, span * 0.12);
const midRows = rows.filter(r => r[2] > lo + margin && r[2] < hi - margin);

console.log(`\nvertical scanline x=${X}, y=${Y0}..${Y1}  (col = [y  R  G  B])`);
for (const [y, r, gg, bb] of rows) {
  const bar = '#'.repeat(Math.round((gg - lo) / Math.max(1, span) * 24));
  console.log(String(y).padStart(3), String(r).padStart(3), String(gg).padStart(3), String(bb).padStart(3), ' ', bar);
}
console.log(`\nendpoint green: top(y${Y0})=${gTop}  bottom(y${Y1})=${gBot}  span=${span}`);
console.log(`MID-TRANSITION rows (strictly between endpoints, margin ${margin.toFixed(1)}): ${midRows.length}`);
console.log(midRows.length >= 3
  ? `VERDICT: FEATHERED — transition spans ${midRows.length} intermediate pixels (real gradient).`
  : `VERDICT: HARD EDGE — only ${midRows.length} intermediate pixels (one-step clip, fix did NOT work).`);
console.log('console errors:', errors.length ? errors.join(' | ') : 'NONE');
writeFileSync(`${OUT}/scanline.json`, JSON.stringify({ X, rows, midRows: midRows.length, span }, null, 2));
await b.close();
console.log('DONE');
