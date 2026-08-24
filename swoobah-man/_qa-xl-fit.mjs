/* XL BOARD — STEP 3: fit the grid to the plate, then score it against
 * output/boardxl/PREREG.md. Read that file first; the bar below was fixed
 * before this script was ever run.
 *
 * Deliverables: output/boardxl/DIAG-grid-overlay.png (the grid projected onto
 * the plate, for Tim's own eyes) and output/boardxl/DIAG-cell-agreement.png
 * (which cells agree and which do not).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { loadRaw, px, canvas, homography, applyH, MAPSPEC, COLS, ROWS, cellAt } from './_xl-lib.mjs';

const OUT = 'output/boardxl/';
const plate = loadRaw('plate');
const W = plate.w, H = plate.h;
const truth = readFileSync(OUT + 'truth.bin');
const WALK = 0, LAVA = 1, UNK = 3;

const seeds = JSON.parse(readFileSync(OUT + 'corner-seeds.json', 'utf8'));

/* THE GHOST HOUSE, excluded up front and for a stated reason: mapspec codes
 * (13..15, 8..9) as 0 = lava, the art paints a white slab there, and both are
 * right — it is a chamber, not a pool. 6 cells out, 545 scored. */
const isGhost = (c, r) => c >= 13 && c <= 15 && r >= 8 && r <= 9;

// ── the plate-colour classifier ────────────────────────────────────────────
const HOT_R = 120, HOT_RB = 55;
const isHot = (p) => p[0] >= HOT_R && p[0] - p[2] >= HOT_RB;

/* Disc of sample offsets, radius 0.30 cell, in grid units: the centre plus two
 * rings of 16. The first version of this loop `break`ed out of the radius loop
 * on the r = 0 case, so every one of its 16 offsets was the cell centre — it
 * reported a perfectly bimodal 433/118 split because it was sampling ONE pixel
 * per cell 16 times. A sampler that cannot be partially hot cannot report a
 * cell that straddles a pool lip, which is exactly the cell this gate is for. */
const DISC = [[0, 0]];
for (let a = 0; a < 16; a++) {
  const th = (a / 16) * 2 * Math.PI;
  for (const rr of [0.15, 0.30]) DISC.push([Math.cos(th) * rr, Math.sin(th) * rr]);
}

function buildH(k) {
  return homography(
    [[0, 0], [COLS, 0], [COLS, ROWS], [0, ROWS]],
    [k.tl, k.tr, k.br, k.bl],
  );
}

/** Per-cell plate-colour class and trace class, for a given corner set. */
function sample(k) {
  const Hm = buildH(k);
  const colour = [], trace = [], unkFrac = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    let hot = 0, tw = 0, tl = 0, tu = 0;
    for (const [dx, dy] of DISC) {
      const [X, Y] = applyH(Hm, c + 0.5 + dx, r + 0.5 + dy);
      if (X < 0 || Y < 0 || X >= W || Y >= H) { tu++; continue; }
      if (isHot(px(plate, X, Y))) hot++;
      const t = truth[(Y | 0) * W + (X | 0)];
      if (t === UNK) tu++; else if (t === LAVA) tl++; else tw++;
    }
    const i = r * COLS + c;
    colour[i] = hot * 2 > DISC.length ? 0 : 1;         // majority hot => lava (0)
    unkFrac[i] = tu / DISC.length;
    trace[i] = tl === tw ? -1 : (tl > tw ? 0 : 1);      // 0 = lava, 1 = walkway
  }
  return { colour, trace, unkFrac, Hm };
}

/** METRIC 1 for a candidate grid (identity by default). */
function score(k, remap) {
  const s = sample(k);
  let ok = 0, n = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (isGhost(c, r)) continue;
    const want = remap ? remap(c, r) : cellAt(c, r);
    if (want === null) continue;
    n++;
    if (s.colour[r * COLS + c] === want) ok++;
  }
  return { rate: ok / n, ok, n, s };
}

// ── fit: coordinate descent on the four corners, objective O = METRIC 1 ────
let best = { tl: seeds.tl.slice(), tr: seeds.tr.slice(), br: seeds.br.slice(), bl: seeds.bl.slice() };
let bestR = score(best).rate;
console.log(`\n  seed corners from Tim's traced board edge → O = ${(100 * bestR).toFixed(2)}%`);

for (const step of [40, 24, 14, 8, 5, 3, 2, 1]) {
  let improved = true, guard = 0;
  while (improved && guard++ < 40) {
    improved = false;
    for (const key of ['tl', 'tr', 'br', 'bl']) {
      for (const axis of [0, 1]) {
        for (const sgn of [1, -1]) {
          const cand = { tl: best.tl.slice(), tr: best.tr.slice(), br: best.br.slice(), bl: best.bl.slice() };
          cand[key][axis] += sgn * step;
          const r = score(cand).rate;
          if (r > bestR + 1e-9) { best = cand; bestR = r; improved = true; }
        }
      }
    }
  }
  console.log(`    step ${String(step).padStart(2)} px → O = ${(100 * bestR).toFixed(2)}%`);
}
console.log('\n  FITTED BOARD CORNERS (plate px):');
for (const k of ['tl', 'tr', 'br', 'bl']) console.log(`    ${k}  ${best[k][0]}, ${best[k][1]}   (seed ${seeds[k][0]}, ${seeds[k][1]})`);
writeFileSync(OUT + 'fit.json', JSON.stringify({ corners: best, H: buildH(best) }, null, 2));

const fin = score(best);
const S = fin.s;

// ── the classifier's own separation, printed rather than asserted ──────────
{
  const hist = new Array(20).fill(0);
  let lo = 0, hi = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    let hot = 0;
    for (const [dx, dy] of DISC) {
      const [X, Y] = applyH(S.Hm, c + 0.5 + dx, r + 0.5 + dy);
      if (X >= 0 && Y >= 0 && X < W && Y < H && isHot(px(plate, X, Y))) hot++;
    }
    const f = hot / DISC.length;
    hist[Math.min(19, (f * 20) | 0)]++;
    if (f < 0.15) lo++; else if (f > 0.85) hi++;
  }
  console.log('\n  ── plate-colour classifier separation (fraction of a cell reading hot) ──');
  console.log('    ' + hist.map((v, i) => `${(i / 20).toFixed(2)}:${v}`).join('  '));
  console.log(`    ${lo} cells below 0.15, ${hi} above 0.85 → ${(100 * (lo + hi) / (COLS * ROWS)).toFixed(1)}% ` +
    'of cells are unambiguous. A bimodal split means the rule reads the picture, not a threshold.');
}

// ── the metrics ────────────────────────────────────────────────────────────
function metrics(remap, label) {
  let m1ok = 0, m1n = 0, m2ok = 0, m2n = 0, skipped = 0;
  const rec = { m1: { 0: [0, 0], 1: [0, 0] }, m2: { 0: [0, 0], 1: [0, 0] } };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (isGhost(c, r)) continue;
    const want = remap ? remap(c, r) : cellAt(c, r);
    if (want === null) continue;
    const i = r * COLS + c;
    m1n++; rec.m1[want][1]++;
    if (S.colour[i] === want) { m1ok++; rec.m1[want][0]++; }
    if (S.unkFrac[i] >= 0.40 || S.trace[i] === -1) { skipped++; continue; }
    m2n++; rec.m2[want][1]++;
    if (S.trace[i] === want) { m2ok++; rec.m2[want][0]++; }
  }
  const pc = (a) => (a[1] ? (100 * a[0] / a[1]).toFixed(1) + '%' : '   n/a');
  console.log(`\n  ${label}`);
  console.log(`    METRIC 1  grid vs PLATE COLOUR  ${(100 * m1ok / m1n).toFixed(2)}%   (${m1ok}/${m1n})` +
    `   lava recall ${pc(rec.m1[0])}   walkway recall ${pc(rec.m1[1])}`);
  console.log(`    METRIC 2  grid vs TIM'S TRACE   ${(100 * m2ok / m2n).toFixed(2)}%   (${m2ok}/${m2n})` +
    `   lava recall ${pc(rec.m2[0])}   walkway recall ${pc(rec.m2[1])}    [${skipped} cells under the ink band, unscored]`);
  return { m1: m1ok / m1n, m2: m2ok / m2n, r1: rec.m1, r2: rec.m2 };
}

console.log('\n══════════════════════════════════════════════════════════════════════');
const real = metrics(null, 'THE REAL GRID  (mapspec-xl.json as written)');
const c1 = metrics((c, r) => cellAt((c + 1) % COLS, r), 'CONTROL C1  grid shifted one cell right — MUST FAIL');
const c2 = metrics((c, r) => cellAt(c, ROWS - 1 - r), 'CONTROL C2  grid flipped top-to-bottom — MUST FAIL');

// ── the structural, transform-free check ───────────────────────────────────
const lavaRegions = (() => {
  const seen = Array.from({ length: ROWS }, () => new Array(COLS).fill(false));
  let n = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (cellAt(c, r) !== 0 || seen[r][c] || isGhost(c, r)) continue;
    n++;
    const st = [[c, r]]; seen[r][c] = true;
    while (st.length) {
      const [x, y] = st.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        if (cellAt(nx, ny) !== 0 || seen[ny][nx] || isGhost(nx, ny)) continue;
        seen[ny][nx] = true; st.push([nx, ny]);
      }
    }
  }
  return n;
})();
const tracedPools = Number(process.argv[2] || 21);
console.log('\n══════════════════════════════════════════════════════════════════════');
console.log('  STRUCTURAL CHECK (needs no transform at all)');
console.log(`    lava regions in mapspec-xl.json (excluding the ghost house) : ${lavaRegions}`);
console.log(`    enclosed pools Tim outlined on the plate                    : ${tracedPools}`);
console.log(`    → ${lavaRegions === tracedPools ? 'MATCH ✓' : 'MISMATCH ✗ — two pictures of the same maze have the same number of pools in them'}`);

// ── verdict against the pre-registered bar ─────────────────────────────────
const rc = (a) => a[1] ? a[0] / a[1] : 1;
const checks = [
  ['METRIC 2 >= 0.95', real.m2 >= 0.95, (100 * real.m2).toFixed(2) + '%'],
  ['METRIC 1 >= 0.95', real.m1 >= 0.95, (100 * real.m1).toFixed(2) + '%'],
  ['lava recall >= 0.90 (colour)', rc(real.r1[0]) >= 0.90, (100 * rc(real.r1[0])).toFixed(1) + '%'],
  ['walkway recall >= 0.90 (colour)', rc(real.r1[1]) >= 0.90, (100 * rc(real.r1[1])).toFixed(1) + '%'],
  ['lava recall >= 0.90 (trace)', rc(real.r2[0]) >= 0.90, (100 * rc(real.r2[0])).toFixed(1) + '%'],
  ['walkway recall >= 0.90 (trace)', rc(real.r2[1]) >= 0.90, (100 * rc(real.r2[1])).toFixed(1) + '%'],
  ['pool count matches', lavaRegions === tracedPools, `${tracedPools} vs ${lavaRegions}`],
  ['control C1 below 0.85 on both', c1.m1 < 0.85 && c1.m2 < 0.85, `${(100 * c1.m1).toFixed(1)}% / ${(100 * c1.m2).toFixed(1)}%`],
  ['control C2 below 0.85 on both', c2.m1 < 0.85 && c2.m2 < 0.85, `${(100 * c2.m1).toFixed(1)}% / ${(100 * c2.m2).toFixed(1)}%`],
];
console.log('\n══════════════════════════════════════════════════════════════════════');
console.log('  THE PRE-REGISTERED BAR');
for (const [name, pass, val] of checks) {
  console.log(`    ${pass ? 'PASS' : 'FAIL'}  ${name.padEnd(34)} ${val}`);
}
const verdict = checks.every((c) => c[1]);
console.log(`\n  STAGE 1 MAPPING GATE: ${verdict ? 'PASS' : 'FAIL'}\n`);

// ── DELIVERABLE: the grid drawn onto the plate ─────────────────────────────
{
  const SC = 2, cw = Math.round(W / SC), ch = Math.round(H / SC);
  const cv = canvas(cw, ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const p = px(plate, x * SC, y * SC);
    cv.set(x, y, p[0], p[1], p[2], 255);
  }
  const P = (u, v) => { const [X, Y] = applyH(S.Hm, u, v); return [X / SC, Y / SC]; };
  // cell shading: mapspec's own idea of lava, laid over the picture
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (cellAt(c, r) !== 0) continue;
    const q = [P(c, r), P(c + 1, r), P(c + 1, r + 1), P(c, r + 1)];
    const x0 = Math.min(...q.map((p) => p[0])), x1 = Math.max(...q.map((p) => p[0]));
    const y0 = Math.min(...q.map((p) => p[1])), y1 = Math.max(...q.map((p) => p[1]));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      // point-in-quad
      let inq = true;
      for (let i = 0; i < 4; i++) {
        const a = q[i], b = q[(i + 1) % 4];
        if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) { inq = false; break; }
      }
      if (inq) cv.set(x, y, 255, 40, 200, 90);
    }
  }
  for (let r = 0; r <= ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const a = P(c, r), b = P(c + 1, r);
      cv.line(a[0], a[1], b[0], b[1], 60, 255, 255, r % ROWS === 0 ? 255 : 150, r % ROWS === 0 ? 3 : 1);
    }
  }
  for (let c = 0; c <= COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      const a = P(c, r), b = P(c, r + 1);
      cv.line(a[0], a[1], b[0], b[1], 60, 255, 255, c % COLS === 0 ? 255 : 150, c % COLS === 0 ? 3 : 1);
    }
  }
  cv.save(OUT + 'DIAG-grid-overlay.png');
  console.log(`  wrote ${OUT}DIAG-grid-overlay.png   (cyan lattice = the 29x19 grid; magenta wash = the cells mapspec calls LAVA)`);
}

// ── DELIVERABLE: per-cell agreement ────────────────────────────────────────
{
  const SC = 2, cw = Math.round(W / SC), ch = Math.round(H / SC);
  const cv = canvas(cw, ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const p = px(plate, x * SC, y * SC);
    const g = 0.30 * p[0] + 0.59 * p[1] + 0.11 * p[2];
    cv.set(x, y, g * 0.55, g * 0.55, g * 0.6, 255);
  }
  const P = (u, v) => { const [X, Y] = applyH(S.Hm, u, v); return [X / SC, Y / SC]; };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c;
    const want = cellAt(c, r);
    const p = P(c + 0.5, r + 0.5);
    const rad = Math.max(3, Math.abs(P(c + 1, r + 0.5)[0] - P(c, r + 0.5)[0]) * 0.3);
    if (isGhost(c, r)) { cv.disc(p[0], p[1], rad, 120, 120, 140); continue; }
    const agree = S.colour[i] === want;
    // ring: what mapspec says. fill: whether the plate agrees.
    cv.disc(p[0], p[1], rad, agree ? 40 : 255, agree ? 220 : 40, agree ? 90 : 40);
    if (want === 0) cv.disc(p[0], p[1], Math.max(1, rad * 0.35), 255, 255, 255);
  }
  cv.save(OUT + 'DIAG-cell-agreement.png');
  console.log(`  wrote ${OUT}DIAG-cell-agreement.png  (green = plate agrees with mapspec, red = disagrees;` +
    ' white pip = mapspec says LAVA; grey = the 6 ghost-house cells, unscored)\n');
}
