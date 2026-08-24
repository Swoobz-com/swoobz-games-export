/* XL BOARD — STEP 6: WHAT GRID IS THE PLATE ACTUALLY ON?
 *
 * The gate said mapspec's 29 x 19 does not describe this painting. That leaves
 * the question Tim actually has to decide: re-paint the art to match the spec,
 * or re-derive the spec from the art. The second is only on the table if the
 * painting is on a regular lattice AT ALL — an AI-painted maze can easily be
 * drawn freehand, in which case there is no integer grid to recover and the
 * decision makes itself.
 *
 * So: rectify the plate through Tim's traced board edge, threshold the lava,
 * and for every candidate lattice (nx x ny, plus a sub-cell phase) measure how
 * many cells come out CLEAN — almost all lava or almost all stone rather than
 * straddling an edge. A painting drawn on a grid has a sharp peak at that grid.
 * A freehand painting has no peak worth the name.
 *
 * This does not choose anything. It reports what is recoverable.
 */
import { readFileSync } from 'node:fs';
import { loadRaw, px, canvas, homography, applyH, COLS, ROWS } from './_xl-lib.mjs';

const OUT = 'output/boardxl/';
const plate = loadRaw('plate');
const seeds = JSON.parse(readFileSync(OUT + 'corner-seeds.json', 'utf8'));
const Hm = homography([[0, 0], [1, 0], [1, 1], [0, 1]], [seeds.tl, seeds.tr, seeds.br, seeds.bl]);

// ── rectified lava mask in unit board space ────────────────────────────────
const RW = 1450, RH = 950;
const mask = new Uint8Array(RW * RH);
const isHot = (p) => p[0] >= 120 && p[0] - p[2] >= 55;
let hotN = 0;
for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
  const [X, Y] = applyH(Hm, (x + 0.5) / RW, (y + 0.5) / RH);
  if (isHot(px(plate, X, Y))) { mask[y * RW + x] = 1; hotN++; }
}
console.log(`\n  rectified ${RW}x${RH}; lava is ${(100 * hotN / (RW * RH)).toFixed(1)}% of the board area`);

// integral image for O(1) rectangle sums
const I = new Int32Array((RW + 1) * (RH + 1));
for (let y = 0; y < RH; y++) {
  let run = 0;
  for (let x = 0; x < RW; x++) {
    run += mask[y * RW + x];
    I[(y + 1) * (RW + 1) + x + 1] = I[y * (RW + 1) + x + 1] + run;
  }
}
const sum = (x0, y0, x1, y1) => {
  x0 = Math.max(0, Math.min(RW, Math.round(x0))); x1 = Math.max(0, Math.min(RW, Math.round(x1)));
  y0 = Math.max(0, Math.min(RH, Math.round(y0))); y1 = Math.max(0, Math.min(RH, Math.round(y1)));
  if (x1 <= x0 || y1 <= y0) return { hot: 0, n: 0 };
  return {
    hot: I[y1 * (RW + 1) + x1] - I[y0 * (RW + 1) + x1] - I[y1 * (RW + 1) + x0] + I[y0 * (RW + 1) + x0],
    n: (x1 - x0) * (y1 - y0),
  };
};

/* CLEAN = the cell is decisively one thing. The inner 70% of each cell is
 * measured, not the whole cell: a correct lattice still has the pool LIP
 * inside the boundary cells, and scoring the lip would punish the right
 * answer. */
const INSET = 0.15;
function cleanFrac(nx, ny, ou, ov) {
  const cw = RW / nx, chh = RH / ny;
  let clean = 0, tot = 0;
  for (let r = 0; r < ny; r++) for (let c = 0; c < nx; c++) {
    const x0 = (c + INSET + ou) * cw, x1 = (c + 1 - INSET + ou) * cw;
    const y0 = (r + INSET + ov) * chh, y1 = (r + 1 - INSET + ov) * chh;
    const s = sum(x0, y0, x1, y1);
    if (s.n < 12) continue;
    const f = s.hot / s.n;
    tot++;
    if (f < 0.10 || f > 0.90) clean++;
  }
  return tot ? clean / tot : 0;
}

const results = [];
for (let ny = 7; ny <= 30; ny++) {
  for (let nx = 9; nx <= 44; nx++) {
    let bestF = 0, bo = [0, 0];
    for (let ou = -0.45; ou <= 0.45; ou += 0.15) for (let ov = -0.45; ov <= 0.45; ov += 0.15) {
      const f = cleanFrac(nx, ny, ou, ov);
      if (f > bestF) { bestF = f; bo = [ou, ov]; }
    }
    results.push({ nx, ny, f: bestF, ou: bo[0], ov: bo[1] });
  }
}
results.sort((a, b) => b.f - a.f);

console.log('\n  ── best lattices by CLEAN-CELL fraction ──');
for (const r of results.slice(0, 12)) {
  console.log(`    ${String(r.nx).padStart(2)} x ${String(r.ny).padStart(2)}   ${(100 * r.f).toFixed(1)}% clean` +
    `   phase (${r.ou.toFixed(2)}, ${r.ov.toFixed(2)})   aspect ${(r.nx / r.ny).toFixed(2)}`);
}
const spec = results.find((r) => r.nx === COLS && r.ny === ROWS);
console.log(`\n    mapspec's own ${COLS} x ${ROWS}: ${(100 * spec.f).toFixed(1)}% clean` +
  `  — rank ${results.indexOf(spec) + 1} of ${results.length}`);

/* A LATTICE THAT IS ONLY GOOD BECAUSE IT IS FINE. 44 x 30 cells are small
 * enough that almost any cell falls entirely inside one region, so the score
 * rises with cell count whatever the painting looks like. The honest read is
 * the score RELATIVE to that trend, so print the trend. */
console.log('\n  ── the same score against a same-size lattice on SHUFFLED art (the trend line) ──');
console.log('    (a real grid beats the trend; a freehand painting sits on it)');
const shuf = new Uint8Array(RW * RH);
{ /* phase-scramble: keep the region-size statistics, destroy the alignment, by
   * rolling each row by a fixed pseudo-random amount */
  let s = 12345;
  for (let y = 0; y < RH; y++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const off = s % RW;
    for (let x = 0; x < RW; x++) shuf[y * RW + x] = mask[y * RW + (x + off) % RW];
  }
}
const I2 = new Int32Array((RW + 1) * (RH + 1));
for (let y = 0; y < RH; y++) {
  let run = 0;
  for (let x = 0; x < RW; x++) { run += shuf[y * RW + x]; I2[(y + 1) * (RW + 1) + x + 1] = I2[y * (RW + 1) + x + 1] + run; }
}
const sum2 = (x0, y0, x1, y1) => {
  x0 = Math.max(0, Math.min(RW, Math.round(x0))); x1 = Math.max(0, Math.min(RW, Math.round(x1)));
  y0 = Math.max(0, Math.min(RH, Math.round(y0))); y1 = Math.max(0, Math.min(RH, Math.round(y1)));
  if (x1 <= x0 || y1 <= y0) return { hot: 0, n: 0 };
  return { hot: I2[y1 * (RW + 1) + x1] - I2[y0 * (RW + 1) + x1] - I2[y1 * (RW + 1) + x0] + I2[y0 * (RW + 1) + x0], n: (x1 - x0) * (y1 - y0) };
};
for (const [nx, ny] of [[COLS, ROWS], [results[0].nx, results[0].ny]]) {
  const cw = RW / nx, chh = RH / ny;
  let clean = 0, tot = 0;
  for (let r = 0; r < ny; r++) for (let c = 0; c < nx; c++) {
    const s = sum2((c + INSET) * cw, (r + INSET) * chh, (c + 1 - INSET) * cw, (r + 1 - INSET) * chh);
    if (s.n < 12) continue;
    const f = s.hot / s.n; tot++;
    if (f < 0.10 || f > 0.90) clean++;
  }
  const real = results.find((q) => q.nx === nx && q.ny === ny);
  console.log(`    ${nx} x ${ny}:  real art ${(100 * real.f).toFixed(1)}%   scrambled art ${(100 * clean / tot).toFixed(1)}%` +
    `   → lattice signal ${(100 * (real.f - clean / tot)).toFixed(1)} points`);
}

// ── picture: the winning lattice drawn on the rectified plate ──────────────
{
  const top = results[0];
  const cv = canvas(RW, RH);
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const [X, Y] = applyH(Hm, (x + 0.5) / RW, (y + 0.5) / RH);
    const p = px(plate, X, Y);
    cv.set(x, y, p[0], p[1], p[2], 255);
  }
  const cw = RW / top.nx, chh = RH / top.ny;
  for (let c = 0; c <= top.nx; c++) cv.line((c + top.ou) * cw, 0, (c + top.ou) * cw, RH, 60, 255, 255, 170, 1);
  for (let r = 0; r <= top.ny; r++) cv.line(0, (r + top.ov) * chh, RW, (r + top.ov) * chh, 60, 255, 255, 170, 1);
  cv.save(OUT + 'DIAG-best-lattice.png');
  console.log(`\n  wrote ${OUT}DIAG-best-lattice.png  (${top.nx} x ${top.ny}, the best-fitting lattice for the PAINTING)\n`);
}
