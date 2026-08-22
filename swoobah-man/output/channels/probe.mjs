/* PROBE — the three numbers this pass is priced in, in one browser process:
 *   the GEOMETRIC lava area (the _qa-recess area check's own input)
 *   ROUTE-vs-LAVA          (the acceptance test, classifier copied from
 *                           _qa-recess.mjs so it is the same rule)
 *   the ROI at 50 px/tile, dots off, written out for chanstat.mjs
 *
 * It exists so the tuning loop costs one minute instead of ten. It is NOT a
 * gate: _qa-recess.mjs and output/recess/measure.mjs remain the gates and are
 * re-run untouched at the end.
 *
 *   node probe.mjs <tag> [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const TAG = process.argv[2] || 'probe';
const PORT = Number(process.argv[3] || 5421);
/* THE BASELINE IS THE GIT BLOB, SERVED — never the working tree with the change
 * reverted by hand. `node probe.mjs before-bd089bb 5421 bd089bb` reads the
 * committed build through the SAME classifier in the SAME process shape, so a
 * probe-to-probe delta is a property of the build and not of the harness. */
const AT = process.argv[4] || null;
mkdirSync(HERE, { recursive: true });

const OLD_GAME = AT ? execFileSync('git', ['show', `${AT}:swoobah-man/js/game.js`],
  { cwd: join(ROOT, '..'), maxBuffer: 64 * 1024 * 1024 }) : null;

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    if (OLD_GAME && rel === '/js/game.js') {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(OLD_GAME); return;
    }
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, protocolTimeout: 900000,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => {
  const g = window.SwoobahGame;
  return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast);
}, { timeout: 30000 });

import { renderTilePx } from '../ruler/ruler.mjs';
const CSS_W = 377, DPR = 2.625, DEV_W = Math.round(CSS_W * DPR), ROI_PX = 700;
/* ── ✗ STRUCK 2026-08-22 — RETIRED, NOT DELETED ─────────────────────────────
 *      const PXT = 50;
 * PXT here is a RENDER TARGET, not a ruler: "render our board so a MID-BOARD
 * cell comes out 50 device px", devW = round(PXT / per * V.W), where `per` is
 * read out of the LIVE camera solve. That is a free choice of output resolution
 * and this round's published numbers are only reproducible at it, SO THE VALUE
 * DOES NOT MOVE — only its provenance does. It now comes from output/ruler/
 * ruler.mjs's board-keyed registry, so the compact ~28x31 map candidate THROWS
 * here instead of silently inheriting the 25x50 board's number.
 * RULER SWEEP, 2026-08-22 — output/ruler/SWEEP.txt. */
const PXT = renderTilePx('25x50', 'channels/probe.mjs');   // = 50, DERIVED from the registry

const R = await page.evaluate(async (DEV_W, CSS_W, PXT, ROI_PX) => {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze || G.MAZE;
  const lum = (r, g, b) => {
    const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const out = { area: V.RECESS.lava(), whole: V.RECESS.lava(1.0), half: V.RECESS.lava(0.5) };

  /* a frame at an arbitrary device width, dots off, player and hunters parked */
  function frame(devW, zoom) {
    const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    V.CAM.zoom(zoom);
    const s = G.newGame();
    for (let i = 0; i < s.grid.orbs.length; i++) { s.grid.orbs[i] = false; s.grid.power[i] = false; }
    s.player.x = -9999; s.player.y = -9999;
    for (const h of (s.hunters || [])) { h.x = -9999; h.y = -9999; }
    x.clearRect(0, 0, cv.width, cv.height);
    G.render(s);
    return { cv, x, grid: s.grid };
  }

  /* ── ROUTE-vs-LAVA, the classifier verbatim from _qa-recess.mjs ─────────── */
  {
    const f = frame(DEV_W, 1.0001);
    const small = document.createElement('canvas');
    small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
    const sx = small.getContext('2d', { willReadFrequently: true });
    sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
    sx.drawImage(f.cv, 0, 0, small.width, small.height);
    const d = sx.getImageData(0, 0, small.width, small.height).data;
    const scale = small.width / V.W, band = V.banner(2), grid = G.newGame().grid;
    const rec = [];
    for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
      const cell = V.cell(c, r);
      if (cell.cy > band.y0 - 6 && cell.cy < band.y1 + 6) continue;
      const x0 = Math.round((cell.x0 + (cell.x1 - cell.x0) * 0.2) * scale);
      const x1 = Math.round((cell.x0 + (cell.x1 - cell.x0) * 0.8) * scale);
      const y0 = Math.round((cell.y0 + (cell.y1 - cell.y0) * 0.2) * scale);
      const y1 = Math.round((cell.y0 + (cell.y1 - cell.y0) * 0.8) * scale);
      let s = 0, n = 0;
      for (let y = y0; y <= y1; y++) { if (y < 0 || y >= small.height) continue;
        for (let x = x0; x <= x1; x++) { if (x < 0 || x >= small.width) continue;
          const i = (y * small.width + x) * 4; s += lum(d[i], d[i + 1], d[i + 2]); n++; } }
      if (!n) continue;
      rec.push({ c, r, v: s / n, wall: M.isWall(grid, c, r) ? 1 : 0 });
    }
    const all = rec.map((q) => q.v).sort((a, b) => a - b);
    let best = { err: Infinity, th: 0 };
    for (let i = 0; i < all.length - 1; i++) {
      const th = (all[i] + all[i + 1]) / 2;
      let e = 0;
      for (const q of rec) if ((q.wall && q.v <= th) || (!q.wall && q.v > th)) e++;
      if (e < best.err) best = { err: e, th };
    }
    const wrong = rec.filter((q) => (q.wall && q.v <= best.th) || (!q.wall && q.v > best.th));
    wrong.sort((a, b) => a.v - b.v);
    out.route = { cells: rec.length, wrong: wrong.length, th: best.th,
      worst: wrong.slice(0, 16).map((q) => [q.c, q.r, +q.v.toFixed(5), q.wall]) };
    /* the separation the classifier is working with */
    const wv = rec.filter((q) => q.wall).map((q) => q.v).sort((a, b) => a - b);
    const ov = rec.filter((q) => !q.wall).map((q) => q.v).sort((a, b) => a - b);
    const md = (a) => a[a.length >> 1];
    out.sep = { wallMed: md(wv), openMed: md(ov), gap: md(wv) / md(ov),
      wallD1: wv[Math.floor(wv.length * 0.1)], openD9: ov[Math.floor(ov.length * 0.9)] };
  }

  /* ── the ROI at 50 px/tile, dots off ───────────────────────────────────── */
  {
    const per = (V.povX(1, V.ROWS / 2 + 0.5) - V.povX(0, V.ROWS / 2 + 0.5));
    const devW = Math.round(PXT / per * V.W);
    const f = frame(devW, V.CAM.zoom());
    const cx = (f.cv.width - ROI_PX) >> 1, cy = Math.round(f.cv.height * 0.20);
    const roi = document.createElement('canvas');
    roi.width = ROI_PX; roi.height = ROI_PX;
    roi.getContext('2d').drawImage(f.cv, cx, cy, ROI_PX, ROI_PX, 0, 0, ROI_PX, ROI_PX);
    out.roi = roi.toDataURL('image/png');
  }
  return out;
}, DEV_W, CSS_W, PXT, ROI_PX);
await browser.close();
server.close();

writeFileSync(join(HERE, `ROI-${TAG}-dotsoff.png`), Buffer.from(R.roi.split(',')[1], 'base64'));
console.log(`\n  PROBE ${TAG}`);
console.log(`   GEOMETRIC lava area (shipped local inset)  ${(100 * R.area).toFixed(2)}%   [check bar: 22.00% +- 3.00]`
  + `  -> ${Math.abs(R.area - 0.22) <= 0.03 ? 'in band' : 'OUT OF BAND'}`);
console.log(`   controls  m=1.0 ${(100 * R.whole).toFixed(2)}%   m=0.5 ${(100 * R.half).toFixed(2)}%`);
console.log(`   ROUTE-vs-LAVA  ${R.route.wrong} of ${R.route.cells}   [bar: <= 14]  -> ${R.route.wrong <= 14 ? 'OK' : 'REGRESSED'}`);
console.log(`   separation  wall median ${R.sep.wallMed.toFixed(5)} / open median ${R.sep.openMed.toFixed(5)} = ${R.sep.gap.toFixed(3)}x`
  + `   ·  wall d1 ${R.sep.wallD1.toFixed(5)} vs open d9 ${R.sep.openD9.toFixed(5)}`);
console.log(`   worst: ${R.route.worst.map((q) => `(${q[0]},${q[1]})${q[3] ? 'W' : 'o'}`).join(' ')}`);
console.log(`   wrote ROI-${TAG}-dotsoff.png\n`);
