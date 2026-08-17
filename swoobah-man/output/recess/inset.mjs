/* THE INSET, measured before a line of js/game.js is touched.
 *
 * The claim under test: whole-cell erosion of the blocked mask gives ~5% lava,
 * and a SUB-CELL inset of m = 0.469 cells reproduces the reference's 22.0%.
 *
 * The trap this file exists to avoid: a min of per-cell box SDFs saturates
 * interior distance at half a cell, so at m = 0.469 it deletes almost all the
 * lava. This uses a TRUE Euclidean distance transform (Felzenszwalb &
 * Huttenlocher, exact) on a supersampled raster, and prints BOTH so the
 * difference is a number rather than a warning.
 *
 *   node inset.mjs
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { edt } from '../tilemock2/metric.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = readFileSync(join(ROOT, 'js', 'maze.js'), 'utf8');
const m = src.match(/var LAYOUT = \[([\s\S]*?)\n  \];/);
const LAYOUT = m[1].split('\n').map((l) => {
  const q = l.match(/'([^']*)'/);
  return q ? q[1] : null;
}).filter((s) => s !== null);
const COLS = LAYOUT[0].length, ROWS = LAYOUT.length;
const blocked = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS) ? false : LAYOUT[r][c] === '#';

let nWall = 0;
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (blocked(c, r)) nWall++;
console.log(`LAYOUT ${COLS}x${ROWS} = ${COLS * ROWS} cells · ${nWall} wall (${(100 * nWall / (COLS * ROWS)).toFixed(1)}%) · ${COLS * ROWS - nWall} open`);

/* ── the supersampled mask. OUTSIDE THE BOARD COUNTS AS OPEN, deliberately:
 * that is what keeps the board's outer ring a stone FRAME (which is what the
 * reference has, with the dot ring running along it) instead of a lava moat. */
const SS = 16;                                   // samples per cell
const W = COLS * SS, H = ROWS * SS;
const open = new Uint8Array(W * H);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const c = (x / SS) | 0, r = (y / SS) | 0;
    open[y * W + x] = blocked(c, r) ? 0 : 1;
  }
}
/* d = distance from the nearest OPEN sample, in CELLS */
const dPx = edt(open, W, H);
const d = new Float64Array(W * H);
for (let i = 0; i < W * H; i++) d[i] = dPx[i] / SS;

/* the BUG, priced: a min over per-cell box SDFs. A box SDF for one cell is
 * capped at half a cell inside that cell, and min() of them never exceeds it. */
const boxSDF = new Float64Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  let best = -1e9;
  const px = (x + 0.5) / SS, py = (y + 0.5) / SS;
  for (let r = ((y / SS) | 0) - 1; r <= ((y / SS) | 0) + 1; r++) {
    for (let c = ((x / SS) | 0) - 1; c <= ((x / SS) | 0) + 1; c++) {
      if (!blocked(c, r)) continue;
      const dx = Math.min(px - c, c + 1 - px), dy = Math.min(py - r, r + 1 - py);
      const v = Math.min(dx, dy);                       // inside-box distance
      if (v > best) best = v;
    }
  }
  boxSDF[y * W + x] = best;
}

const frac = (arr, t) => {
  let n = 0;
  for (let i = 0; i < W * H; i++) if (arr[i] >= t) n++;
  return n / (W * H);
};
console.log('\n  m (cells)   TRUE EDT      min-of-box-SDF    [the bug]');
for (const t of [0.0, 0.10, 0.20, 0.30, 0.40, 0.469, 0.48, 0.50, 0.60, 0.75, 1.00]) {
  console.log(`   ${t.toFixed(3)}      ${(100 * frac(d, t)).toFixed(2).padStart(6)}%       ${(100 * frac(boxSDF, t)).toFixed(2).padStart(6)}%`);
}
console.log(`\n  whole-cell erosion (a wall cell survives only if all 4 neighbours are wall):`);
{
  let n = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (blocked(c, r) && blocked(c - 1, r) && blocked(c + 1, r) && blocked(c, r - 1) && blocked(c, r + 1)) n++;
  }
  console.log(`   ${(100 * n / (COLS * ROWS)).toFixed(2)}%  (${n} cells)   <- the 5.1% the brief names`);
}

/* ── POOL SIZE DISTRIBUTION at m = 0.469, against the reference's own ─────── */
const M_INSET = 0.469;
const lava = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) lava[i] = d[i] >= M_INSET ? 1 : 0;
/* 4-connected components, in CELL^2 units */
const lab = new Int32Array(W * H).fill(-1);
const sizes = [];
const st = new Int32Array(W * H);
for (let s = 0; s < W * H; s++) {
  if (!lava[s] || lab[s] >= 0) continue;
  const id = sizes.length; let sz = 0, sp = 0;
  st[sp++] = s; lab[s] = id;
  while (sp) {
    const p = st[--sp]; sz++;
    const x = p % W, y = (p / W) | 0;
    if (x > 0 && lava[p - 1] && lab[p - 1] < 0) { lab[p - 1] = id; st[sp++] = p - 1; }
    if (x < W - 1 && lava[p + 1] && lab[p + 1] < 0) { lab[p + 1] = id; st[sp++] = p + 1; }
    if (y > 0 && lava[p - W] && lab[p - W] < 0) { lab[p - W] = id; st[sp++] = p - W; }
    if (y < H - 1 && lava[p + W] && lab[p + W] < 0) { lab[p + W] = id; st[sp++] = p + W; }
  }
  sizes.push(sz);
}
const cells = sizes.map((s) => s / (SS * SS)).sort((a, b) => b - a);
console.log(`\n  POOLS at m = ${M_INSET}: ${cells.length} connected pools, total ${(100 * frac(d, M_INSET)).toFixed(2)}% of the board`);
console.log(`   largest 12 (cells^2): ${cells.slice(0, 12).map((v) => v.toFixed(2)).join(' · ')}`);
console.log(`   median ${cells[cells.length >> 1].toFixed(3)} · under 0.05 cell^2: ${cells.filter((v) => v < 0.05).length}`);
let big = 0;
for (const v of cells) if (v >= 1) big++;
console.log(`   pools >= 1 cell^2: ${big} · they hold ${(100 * cells.filter((v) => v >= 1).reduce((a, b) => a + b, 0) / (COLS * ROWS)).toFixed(2)}% of the board`);
