/* WACKER MOLE — IS THE ART ACTUALLY ONE GRID?
 *
 *   node art/_qa-pixelgrid.mjs
 *
 * A 16-bit look is not a palette, it is a GRID. If the crew render with 2px
 * blocks and the fight cloud with 8px blocks, every individual asset can be
 * beautiful and the screen still reads as a collage, because the eye reads
 * block size as "which world is this from".
 *
 * That is measurable, so it is measured rather than argued about:
 *   NATIVE BLOCK  = median run of identical adjacent pixels in the source file.
 *                   A true pixel-art sprite drawn on an 8x grid has runs of 8.
 *   RENDER SCALE  = the width the game actually draws it at / its source width.
 *   EFFECTIVE     = native x scale. THIS is what the player sees, and it is the
 *                   only number that matters for cohesion.
 *
 * The gate is on the SPREAD, not on any single value — there is no correct
 * absolute block size, only a consistent one.
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, unlinkSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';

const CHROME = String.raw`C:\Program Files\Google\Chrome\Application\chrome.exe`;
const ROOT = resolve('.');
const A = (f) => join(ROOT, 'assets', f);
const PORT = 5337;

/* every shipped asset, with how the game sizes it */
const ASSETS = [
  { f: 'crew-safe-rabbit.png',   role: 'crew',    measure: '.plush' },
  { f: 'crew-bust-fox.png',      role: 'crew',    measure: '.plush' },
  { f: 'crew-mad-monster.png',   role: 'crew',    measure: '.plush' },
  { f: 'crew-wild-gecko.png',    role: 'crew',    measure: '.plush' },
  { f: 'crew-bold-blackfuzz.png',role: 'crew',    measure: '.plush' },
  { f: 'crew-steady-panda.png',  role: 'crew',    measure: '.plush' },
  { f: 'cloud-2-boilB.png',      role: 'cloud',   measure: 'cloud' },
  { f: 'cloud-0-impact.png',     role: 'cloud',   measure: 'cloud' },
  { f: 'hole-back.png',          role: 'hole',    measure: '.pit' },
  { f: 'hole-front.png',         role: 'hole',    measure: '.lip' },
  { f: 'rooftop.png',            role: 'rooftop', measure: 'rooftop' },
].filter(a => existsSync(A(a.f)));

/* ── 1. native block size, straight from the file ── */
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 900));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });
let native, rendered;
try {
  const tmp = join(ROOT, 'assets', '._grid-tmp.html');
  writeFileSync(tmp, '<!doctype html><meta charset="utf-8"><title>grid</title>', 'utf8');
  const page = await browser.newPage();
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  const payload = ASSETS.map(a => ({ f: a.f, uri: 'data:image/png;base64,' + readFileSync(A(a.f)).toString('base64') }));
  native = await page.evaluate(async (payload) => {
    const out = {};
    for (const { f, uri } of payload) {
      const img = new Image(); img.src = uri; await img.decode();
      const W = img.naturalWidth, H = img.naturalHeight;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, W, H).data;
      const runs = [];
      const step = Math.max(1, Math.floor(H / 260));          // sample rows
      for (let y = 0; y < H; y += step) {
        let run = 1;
        for (let x = 1; x < W; x++) {
          const i = (y * W + x) * 4, j = (y * W + x - 1) * 4;
          const same = d[i] === d[j] && d[i + 1] === d[j + 1] && d[i + 2] === d[j + 2] && d[i + 3] === d[j + 3];
          const opaque = d[i + 3] > 128;
          if (same) run++;
          else { if (run > 1 && run < W * 0.4 && opaque) runs.push(run); run = 1; }
        }
      }
      runs.sort((a, b) => a - b);
      out[f] = { w: W, h: H, block: runs.length ? runs[Math.floor(runs.length / 2)] : 1, n: runs.length };
    }
    return out;
  }, payload);
  try { unlinkSync(tmp); } catch {}

  /* ── 2. the width the GAME actually draws each thing at ── */
  const p2 = await browser.newPage();
  await p2.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  await p2.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle0' });
  await p2.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => {}))));
  await new Promise(r => setTimeout(r, 300));
  rendered = await p2.evaluate(() => {
    const px = (sel) => { const e = document.querySelector(sel); return e ? e.getBoundingClientRect().width : null; };
    const board = document.getElementById('board').getBoundingClientRect().width;
    const crew = px('.plush');
    // the cloud is sized as a % of .crew by the .cloud rule
    const cs = getComputedStyle(document.querySelector('.crew') || document.body);
    const cloudPct = 2.65;   // .cloud { width: 265% }
    return {
      '.plush': crew,
      'cloud': crew ? crew * cloudPct : null,
      '.pit': px('.pit'),
      '.lip': px('.lip'),
      // .board background-size: 330% auto
      'rooftop': board * 3.30,
    };
  });
  await p2.close();
} finally { await browser.close(); srv.kill(); }

/* THE METRIC, and why the obvious one is wrong.
 *
 * The first version of this gate multiplied the median run of identical pixels
 * by the render scale and called that the "effective block". That measures how
 * FLAT the artwork is, not what grid it sits on — the fox has larger areas of
 * one colour than the monster, so it scored 3x chunkier while being drawn at
 * exactly the same resolution. A metric that moves when the subject changes,
 * and not when the grid changes, cannot answer "is this one grid".
 *
 * The unambiguous measure is SCREEN PIXELS PER SOURCE PIXEL. If every asset is
 * drawn at the same ratio, every asset's pixels are the same size on screen,
 * which is the entire claim. Run length is still printed, as a description of
 * the art rather than a verdict on it. */
console.log('\n  IS THE ART ONE GRID?\n');
console.log('  asset                    source    drawn at   SCREEN px PER SOURCE px   flatness');
const eff = [];
for (const a of ASSETS) {
  const n = native[a.f];
  const drawn = rendered[a.measure];
  if (!n || !drawn) { console.log('  ' + a.f.padEnd(24) + ' (not on screen)'); continue; }
  const e = drawn / n.w;
  eff.push({ role: a.role, f: a.f, e });
  console.log('  ' + a.f.padEnd(24) + (n.w + 'px').padStart(8) + (drawn.toFixed(0) + 'px').padStart(11) +
    e.toFixed(3).padStart(22) + String(n.block).padStart(11));
}

const byRole = {};
for (const r of eff) (byRole[r.role] ||= []).push(r.e);
console.log('\n  by role:');
for (const [role, arr] of Object.entries(byRole)) {
  const m = arr.reduce((s, v) => s + v, 0) / arr.length;
  console.log('    ' + role.padEnd(10) + m.toFixed(2) + 'px');
}
const all = eff.map(r => r.e);
const spread = Math.max(...all) / Math.min(...all);
console.log(`\n  spread across every asset: ${spread.toFixed(2)}x  (${Math.min(...all).toFixed(2)}px .. ${Math.max(...all).toFixed(2)}px)`);
console.log(spread <= 1.08
  ? '  -> reads as ONE grid.\n'
  : '  -> *** MIXED GRIDS. The chunkiest asset will read as a different world. ***\n');
process.exit(spread <= 1.08 ? 0 : 1);
