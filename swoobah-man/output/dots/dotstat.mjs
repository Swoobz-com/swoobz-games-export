/* THE DOT STATISTICS — the reference's dots and ours, measured by ONE function.
 *
 * THE COMPLAINT IS "THE DOTS READ AS A PEGBOARD", which is a claim about four
 * things that can each be a number, so each of them is one:
 *
 *   PITCH        how far apart the dots are, from the dots themselves
 *   SIZE         the bead's own diameter and the glow's, in TILES and as a
 *                fraction of the pitch — "how much of its cell a dot owns"
 *   SHAPE        core-to-halo: a tight hot core with a fast falloff, or a fat
 *                soft blob. FWHM / D10 on the same radial profile.
 *   VARIANCE     the coefficient of variation of the per-dot peak and of the
 *                per-dot integrated ink. A manufactured lattice has none.
 *   INK SHARE    what fraction of the ROI's total linear luminance the dots
 *                own. This is the "dominates the frame" number.
 *
 * SYMMETRY IS THE WHOLE POINT. The reference is a JPEG of a 3D render and ours
 * is a Canvas2D frame; the only defensible comparison is the SAME detector and
 * the SAME profile code run over both, at the SAME 50 px/tile, so `dotsOf()` is
 * called twice and nothing is special-cased per image.
 *
 * THE BOARD GETS A SECOND, INDEPENDENT INK SHARE and that is the instrument's
 * own control: the same frame is rendered with the dots removed from the grid,
 * and the difference in total ink is the dots' contribution measured WITHOUT
 * the detector. If the detector's number and the difference disagree, the
 * detector is wrong. The reference cannot be rendered twice, which is exactly
 * why the board's agreement has to be shown.
 *
 *   node dotstat.mjs [--tag NAME] [--git REF] [port]
 *
 * --git serves js/game.js out of that commit instead of the working tree, so
 * BEFORE and AFTER are measured by one process through one code path.
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { masks, cc, edt, PXT } from '../tilemock2/metric.mjs';
/* ── ✗ THE PXT IMPORTED ABOVE IS RETIRED (2026-08-22) ───────────────────────
 * It is still imported because it is still the RENDER TARGET this file shoots
 * our board at (devW = round(PXT/per*V.W), below) — but it was ALSO being used
 * as the ruler for the REFERENCE crop, which is a different image at a
 * different scale. Every "REFERENCE ... / TILE" row was therefore ~2.04x too
 * small. Each subject now carries its OWN tile size (`tile` on each row).
 * ⚠ THE REFERENCE COLUMN'S "/ TILE" ROWS MOVE — output/ruler/SWEEP.txt. */
import { refCellPx, renderTilePx } from '../ruler/ruler.mjs';
const REF_CELL = refCellPx();
import { openPage, loadPixels, savePixels, crop, median, quant, meanOf, REF }
  from '../tilemock2/lib2.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
mkdirSync(HERE, { recursive: true });

const argv = process.argv.slice(2);
const tagI = argv.indexOf('--tag');
const TAG = tagI >= 0 ? argv[tagI + 1] : 'AFTER';
const gitI = argv.indexOf('--git');
const GITREF = gitI >= 0 ? argv[gitI + 1] : null;
const PORT = Number(argv.find((a) => /^\d+$/.test(a)) || 5471);

const out = [];
const say = (s) => { out.push(s); console.log(s); };

/* ── THE DETECTOR AND THE PROFILE — one function, run on both images ──────── */

/** Every dot in `img`, with its own radial profile.
 *
 *  The dot MASK is the pre-registered one: `masks()` splits the warm mask into
 *  POOL (component > 400 px) and DOT (everything smaller), and it is the same
 *  split that produced the reference's own 2.87% dot-area bar. Nothing here
 *  re-implements it.
 *
 *  A dot is kept when it is on STONE — at least `CLEAR` px of non-warm ground
 *  between its centroid and any pool — because a bead sitting in the lava's
 *  own spill has no floor to be measured against, and both images have some.
 */
const CLEAR = 5;          // px of stone between a dot centroid and any pool
const RMAX = 30;          // px, 0.6 tile — as far out as a profile is read
function dotsOf(img, stoneY) {
  const w = img.w, h = img.h, n = w * h;
  const M = masks(img);
  const { lab, sizes } = cc(M.dot, w, h);
  const dPool = edt(M.pool, w, h);
  /* centroid + peak of every dot component */
  const acc = new Map();
  for (let i = 0; i < n; i++) {
    if (!M.dot[i]) continue;
    const L = lab[i];
    if (sizes[L] < 6) continue;                  // JPEG speckle, not a bead
    let a = acc.get(L);
    if (!a) { a = { sx: 0, sy: 0, n: 0, peak: 0 }; acc.set(L, a); }
    a.sx += i % w; a.sy += (i / w) | 0; a.n++;
    if (M.Y[i] > a.peak) a.peak = M.Y[i];
  }
  const dots = [];
  for (const a of acc.values()) {
    const cx = a.sx / a.n, cy = a.sy / a.n;
    const ci = ((cy | 0) * w + (cx | 0));
    if (dPool[ci] < CLEAR) continue;             // in the pool's own spill
    if (cx < RMAX || cy < RMAX || cx > w - RMAX || cy > h - RMAX) continue;
    dots.push({ cx, cy, area: a.n, peak: a.peak });
  }
  /* PITCH, from the dots themselves and not from the tile grid — the reference
   * does not put one dot per tile and ours does, and that difference is a
   * finding rather than something to normalise away. */
  const nn = [];
  for (let i = 0; i < dots.length; i++) {
    let best = Infinity;
    for (let j = 0; j < dots.length; j++) {
      if (i === j) continue;
      const dx = dots[i].cx - dots[j].cx, dy = dots[i].cy - dots[j].cy;
      const d = Math.hypot(dx, dy);
      if (d < best) best = d;
    }
    if (isFinite(best)) nn.push(best);
  }
  const pitch = median(nn);

  /* THE RADIAL PROFILE. Ring means of linear luminance out to RMAX, with the
   * floor taken as the ROI's own STONE median — not as a local annulus, which
   * at a 1-tile pitch would be sitting on the neighbour's glow. */
  const RING = RMAX + 1;
  for (const d of dots) {
    const sum = new Float64Array(RING), cnt = new Float64Array(RING);
    const x0 = Math.max(0, Math.floor(d.cx - RMAX)), x1 = Math.min(w - 1, Math.ceil(d.cx + RMAX));
    const y0 = Math.max(0, Math.floor(d.cy - RMAX)), y1 = Math.min(h - 1, Math.ceil(d.cy + RMAX));
    let ink = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const r = Math.hypot(x - d.cx, y - d.cy);
        if (r > RMAX) continue;
        const i = y * w + x;
        const k = Math.round(r);
        sum[k] += M.Y[i]; cnt[k]++;
        if (!M.pool[i]) ink += Math.max(0, M.Y[i] - stoneY);
      }
    }
    const prof = new Float64Array(RING);
    for (let k = 0; k < RING; k++) prof[k] = cnt[k] ? sum[k] / cnt[k] : NaN;
    /* a centroid is not on a pixel centre, so ring 0 can be empty; carry the
     * first ring that has pixels forward rather than emitting a NaN */
    for (let k = 1; k < RING; k++) if (!Number.isFinite(prof[k])) prof[k] = prof[k - 1];
    for (let k = RING - 2; k >= 0; k--) if (!Number.isFinite(prof[k])) prof[k] = prof[k + 1];
    d.prof = prof;
    d.ink = ink;
    /* THE PEAK IS THE MEAN OF THE CENTRE, not the hottest single pixel — on a
     * JPEG the hottest pixel is noise, and on a canvas it is one antialiased
     * sample. Everything inside 1.5 px of the centroid. */
    let ps = 0, pn = 0;
    for (let y = Math.floor(d.cy - 2); y <= Math.ceil(d.cy + 2); y++) {
      for (let x = Math.floor(d.cx - 2); x <= Math.ceil(d.cx + 2); x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        if (Math.hypot(x - d.cx, y - d.cy) > 1.5) continue;
        ps += M.Y[y * w + x]; pn++;
      }
    }
    const pk = pn ? ps / pn : prof[0];
    d.pk = pk;
    const amp = pk - stoneY;
    d.amp = amp;
    d.d50 = crossing(prof, stoneY + amp * 0.5) * 2;
    d.d10 = crossing(prof, stoneY + amp * 0.1) * 2;
  }
  /* THE HOTTEST INK ANY DOT CARRIES, as a colour and not as a luminance —
   * "never #FFFFFF" is a claim about a hex, so it is measured as one. */
  let hot = { Y: -1, hex: '-', at: null };
  for (const d of dots) {
    const x0 = Math.max(0, Math.floor(d.cx - 8)), x1 = Math.min(w - 1, Math.ceil(d.cx + 8));
    const y0 = Math.max(0, Math.floor(d.cy - 8)), y1 = Math.min(h - 1, Math.ceil(d.cy + 8));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * w + x;
      if (M.Y[i] <= hot.Y) continue;
      const o = i * 4;
      hot = { Y: M.Y[i], at: [x, y],
              hex: '#' + [img.d[o], img.d[o + 1], img.d[o + 2]]
                .map((v) => v.toString(16).padStart(2, '0')).join('') };
    }
  }
  /* HOW MANY PIXELS ARE PURE WHITE anywhere in the ROI. */
  let white = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    if (img.d[o] === 255 && img.d[o + 1] === 255 && img.d[o + 2] === 255) white++;
  }

  /* INK SHARE, over the UNION of the dots' own footprints — every pixel counted
   * ONCE. At the reference's 2.6-dots-per-tile pitch a per-dot disk sum triple-
   * counts the stone between beads; this cannot. The footprint radius is each
   * image's OWN measured D10 radius times FOOT, so neither image is integrated
   * over a window chosen to suit it. */
  const FOOT = 2.0;
  const own = new Uint8Array(n);
  const rMed = median(dots.map((d) => d.d10)) / 2 * FOOT;
  for (const d of dots) {
    const R = (Number.isFinite(d.d10) ? d.d10 / 2 : rMed) * FOOT;
    const x0 = Math.max(0, Math.floor(d.cx - R)), x1 = Math.min(w - 1, Math.ceil(d.cx + R));
    const y0 = Math.max(0, Math.floor(d.cy - R)), y1 = Math.min(h - 1, Math.ceil(d.cy + R));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (Math.hypot(x - d.cx, y - d.cy) <= R) own[y * w + x] = 1;
    }
  }
  let unionInk = 0, unionPx = 0, total = 0;
  for (let i = 0; i < n; i++) {
    total += M.Y[i];
    if (!own[i] || M.pool[i]) continue;
    unionPx++;
    unionInk += Math.max(0, M.Y[i] - stoneY);
  }
  return { dots, pitch, M, hot, white, unionInk, unionPx, total, rFoot: rMed };
}

/** The radius at which the ring profile last falls below `t`, linearly
 *  interpolated. NaN when it never does inside RMAX. */
function crossing(prof, t) {
  for (let k = 1; k < prof.length; k++) {
    if (!(prof[k] < t)) continue;
    const a = prof[k - 1], b = prof[k];
    if (!(a > t)) return k;
    return (k - 1) + (a - t) / (a - b);
  }
  return NaN;
}

const cv = (a) => {
  const m = meanOf(a);
  return Math.sqrt(meanOf(a.map((v) => (v - m) * (v - m)))) / m;
};

/** The ROI's stone floor: the median linear luminance of ground that is neither
 *  warm nor within 12 px of anything warm. Same rule on both images. */
function stoneFloor(img) {
  const M = masks(img);
  const dW = edt(M.warm, img.w, img.h);
  const v = [];
  for (let i = 0; i < img.w * img.h; i++) if (!M.warm[i] && dW[i] >= 12) v.push(M.Y[i]);
  return { floor: median(v), n: v.length };
}

/** Total linear ink in the ROI. */
function totalInk(img) {
  const M = masks(img);
  let s = 0;
  for (let i = 0; i < img.w * img.h; i++) s += M.Y[i];
  return s;
}

/* ── the board, at 50 px/tile ─────────────────────────────────────────────── */

let GAME = null;
if (GITREF) {
  GAME = execFileSync('git', ['show', `${GITREF}:swoobah-man/js/game.js`],
    { cwd: join(ROOT, '..'), maxBuffer: 64 * 1024 * 1024 });
}
const INDEX = (await readFile(join(ROOT, 'index.html'), 'utf8'))
  .replace('<script src="js/game.js"></script>', GAME ? '<script src="/_g.js"></script>' : '<script src="js/game.js"></script>');

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') {
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      res.end(INDEX); return;
    }
    if (rel === '/_g.js') {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(GAME); return;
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

const ROI_PX = 700;
const shots = await page.evaluate(async (ROI_PX, PXT) => {
  const G = window.SwoobahGame, V = G.VIEW;
  const z = V.CAM.zoom();
  const per = (V.povX(1, V.ROWS / 2 + 0.5) - V.povX(0, V.ROWS / 2 + 0.5));
  const devW = Math.round(PXT / per * V.W);
  function shot(noDots) {
    const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    V.CAM.zoom(z);
    const s = G.newGame();
    s.player.x = 12 * V.TILE + V.TILE / 2;
    s.player.y = 25 * V.TILE + V.TILE / 2;
    if (noDots) for (let i = 0; i < s.grid.orbs.length; i++) { s.grid.orbs[i] = false; s.grid.power[i] = false; }
    x.clearRect(0, 0, cv.width, cv.height);
    G.render(s);
    s.player.x = -9999; s.player.y = -9999;
    for (const h of (s.hunters || [])) { h.x = -9999; h.y = -9999; }
    x.clearRect(0, 0, cv.width, cv.height);
    G.render(s);
    const cx = (cv.width - ROI_PX) >> 1;
    const cy = Math.round(cv.height * 0.20);
    const d = x.getImageData(cx, cy, ROI_PX, ROI_PX);
    let bin = '';
    const CH = 32768;
    for (let i = 0; i < d.data.length; i += CH) bin += String.fromCharCode.apply(null, d.data.subarray(i, i + CH));
    return { b64: btoa(bin), cx, cy };
  }
  const treat = shot(false), noDot = shot(true);
  return { treat, noDot, z, devW, per,
           consts: { COIN_R: G.COIN.R, HALO_R: V.DOT.HALO_R, HALO_A: V.DOT.HALO_A, TILE: V.TILE } };
}, ROI_PX, PXT);
await browser.close();
server.close();

const un = (r) => ({ w: ROI_PX, h: ROI_PX, d: new Uint8ClampedArray(Buffer.from(r.b64, 'base64')) });
const board = un(shots.treat), boardNo = un(shots.noDot);

/* ── the reference, native, not resampled ─────────────────────────────────── */
const { browser: b2, page: p2 } = await openPage();
const refFull = await loadPixels(p2, REF);
/* THE SAME 700-WIDE WINDOW ON THE BOARD INTERIOR that SIDE-BY-SIDE.png crops,
 * so the picture Tim has been looking at is the picture that was measured. */
const ref = crop(refFull, 330, 120, 700, Math.min(700, refFull.h - 120));

say(`  DOT STATISTICS — ${TAG}${GITREF ? `  (js/game.js from git ${GITREF})` : '  (working tree)'}`);
say('  ' + '-'.repeat(76));
say(`  board rendered ${shots.devW} device px wide so a mid-board cell is ${PXT} px · CAM_Z ${shots.z}`);
say(`  ROI ${ROI_PX}x${ROI_PX} = ${(ROI_PX / PXT).toFixed(0)}x${(ROI_PX / PXT).toFixed(0)} cells (OUR board, at the render target)`);
say(`  RULERS: ours ${PXT} px/tile (render target) · reference ${REF_CELL.at(360).toFixed(2)} px/cell at the crop's mid depth`);
say('          — one number per SUBJECT. ✗ before 2026-08-22 both columns divided by 50; see output/ruler/SWEEP.txt.');
say(`  reference ${refFull.w}x${refFull.h} native, crop ${ref.w}x${ref.h} at 330,120 — the SIDE-BY-SIDE window`);
say('');

const rows = [];
for (const [nm, img] of [['REFERENCE', ref], ['BOARD', board]]) {
  const sf = stoneFloor(img);
  const D = dotsOf(img, sf.floor);
  const { dots, pitch } = D;
  const ink = D.total;
  const dotInk = D.unionInk;
  /* THE RULER OF THIS SUBJECT, not of the other one. The reference crop is
   * crop(refFull, 330, 120, 700, ...) so its depths are y 120..600 of the
   * reference frame and its mid depth is 360. Our board is rendered so a
   * MID-BOARD cell is the render target. RULER SWEEP 2026-08-22. */
  const tile = nm === 'REFERENCE' ? REF_CELL.at(360) : renderTilePx('25x50', 'dots/dotstat.mjs');
  const r = {
    nm, n: dots.length, pitch, stone: sf.floor, tile,
    hot: D.hot, white: D.white, unionPx: D.unionPx, roiPx: img.w * img.h,
    tilePitch: tile,
    dotsPerTile: tile / pitch,
    area: median(dots.map((d) => d.area)),
    beadD: median(dots.map((d) => 2 * Math.sqrt(d.area / Math.PI))),
    d50: median(dots.map((d) => d.d50)),
    d10: median(dots.map((d) => d.d10)),
    pk: median(dots.map((d) => d.pk)),
    amp: median(dots.map((d) => d.amp)),
    cvPk: cv(dots.map((d) => d.pk)),
    cvInk: cv(dots.map((d) => d.ink)),
    cvArea: cv(dots.map((d) => d.area)),
    inkShare: dotInk / ink,
    ink, dotInk,
  };
  rows.push(r);
}
const [R, B] = rows;

const f = (v, d = 3) => (Number.isFinite(v) ? v.toFixed(d) : '  n/a');
say('  ' + 'statistic'.padEnd(44) + 'REFERENCE'.padStart(12) + 'BOARD'.padStart(12) + '   ratio');
say('  ' + '-'.repeat(76));
const line = (lbl, a, b, d = 3, inv) => {
  const rr = (inv ? a / b : b / a);
  say('  ' + lbl.padEnd(44) + f(a, d).padStart(12) + f(b, d).padStart(12) + '   ' + f(rr, 2) + 'x');
};
say('  ' + 'dots detected'.padEnd(44) + String(R.n).padStart(12) + String(B.n).padStart(12));
line('dot PITCH, px (nearest neighbour, median)', R.pitch, B.pitch, 2);
line('  = dots per TILE', R.dotsPerTile, B.dotsPerTile, 3);
say('');
line('BEAD diameter, px (equiv-area of warm core)', R.beadD, B.beadD, 2);
line('  bead diameter / TILE', R.beadD / R.tile, B.beadD / B.tile, 3);
line('  bead diameter / PITCH', R.beadD / R.pitch, B.beadD / B.pitch, 3);
say('');
line('GLOW D50 (FWHM) diameter, px', R.d50, B.d50, 2);
line('  D50 / TILE', R.d50 / R.tile, B.d50 / B.tile, 3);
line('  D50 / PITCH', R.d50 / R.pitch, B.d50 / B.pitch, 3);
line('GLOW D10 diameter, px', R.d10, B.d10, 2);
line('  D10 / TILE', R.d10 / R.tile, B.d10 / B.tile, 3);
line('  D10 / PITCH', R.d10 / R.pitch, B.d10 / B.pitch, 3);
line('CORE-TO-HALO  D50 / D10', R.d50 / R.d10, B.d50 / B.d10, 3);
say('');
line('peak Ylin at the dot centre', R.pk, B.pk, 4);
line('amplitude over the stone floor', R.amp, B.amp, 4);
say('  ' + 'stone floor Ylin'.padEnd(44) + f(R.stone, 5).padStart(12) + f(B.stone, 5).padStart(12));
say('');
line('VARIANCE  CV of peak Ylin', R.cvPk, B.cvPk, 4);
line('VARIANCE  CV of per-dot ink', R.cvInk, B.cvInk, 4);
line('VARIANCE  CV of bead area', R.cvArea, B.cvArea, 4);
say('');
line('INK SHARE — dots / all ROI ink', R.inkShare, B.inkShare, 5);
say('  ' + 'per-dot ink, mean'.padEnd(44) +
    f(R.dotInk / R.n, 3).padStart(12) + f(B.dotInk / B.n, 3).padStart(12) +
    '   ' + f((B.dotInk / B.n) / (R.dotInk / R.n), 2) + 'x');
line('  the dots\' footprint, % of the ROI', R.unionPx / R.roiPx, B.unionPx / B.roiPx, 4);
say('');
say('  ' + 'HOTTEST dot pixel'.padEnd(44) +
    `${R.hot.hex} Y=${f(R.hot.Y, 3)}`.padStart(12) + `   ${B.hot.hex} Y=${f(B.hot.Y, 3)}`);
say('  ' + 'pure #FFFFFF pixels in the ROI'.padEnd(44) +
    String(R.white).padStart(12) + String(B.white).padStart(12));

/* ── THE CONTROL: the same ink share WITHOUT the detector ─────────────────── */
const inkOn = totalInk(board), inkOff = totalInk(boardNo);
const byDiff = (inkOn - inkOff) / inkOn;
say('');
say('  CONTROL — the board\'s ink share measured a SECOND way, with no detector');
say(`    same frame, dots removed from the grid: total ROI ink ${inkOn.toFixed(0)} -> ${inkOff.toFixed(0)}`);
say(`    ink share BY DIFFERENCE ${(byDiff * 100).toFixed(3)}%   ·   BY DETECTOR ${(B.inkShare * 100).toFixed(3)}%`);
say(`    ${Math.abs(byDiff - B.inkShare) / byDiff < 0.35 ? 'THE TWO AGREE' : 'THE TWO DISAGREE — the detector is not to be trusted'}` +
    `  (the detector also carries the baked ember seat, which the grid switch does not remove)`);

say('');
say('  the shipped constants this is a measurement of:');
say(`    COIN_R ${shots.consts.COIN_R} logical px · TILE ${shots.consts.TILE} · DOT_HALO_R ${shots.consts.HALO_R} · DOT_HALO_A ${shots.consts.HALO_A}`);

writeFileSync(join(HERE, `DOTSTAT-${TAG}.txt`), out.join('\n') + '\n');
writeFileSync(join(HERE, `DOTSTAT-${TAG}.json`), JSON.stringify({ ref: R, board: B, byDiff, consts: shots.consts }, null, 1));
await savePixels(p2, join(HERE, `ROI-${TAG}-dotson.png`), board);
await savePixels(p2, join(HERE, `ROI-${TAG}-dotsoff.png`), boardNo);
await savePixels(p2, join(HERE, 'ROI-REFERENCE.png'), ref);
await b2.close();
console.log(`\nwrote DOTSTAT-${TAG}.txt`);
