/* Two jobs:
 *   1. VERIFY that the grid I read out of Tim's screenshot is really his --
 *      re-draw it over the plate so it can be held against his own picture.
 *      Every number I quote about his map is worthless if this read is wrong.
 *   2. Show WHERE the rock rims cut through cells (his "the rocks are a little
 *      bit in the tiles"), and what a smaller collision body buys.
 */
import { readFileSync } from 'node:fs';
import { loadRaw, writePNG } from './_xl-lib.mjs';
import { execSync } from 'node:child_process';

const OUT = 'output/boardxl/tim/';
const T = JSON.parse(readFileSync(OUT + 'timcheck.json', 'utf8'));
const COLS = 29, ROWS = 19;

/* the flat plate, decoded through the same .raw cache the rest of the bench uses */
let flat;
try { flat = loadRaw('flat'); } catch { flat = null; }
if (!flat) {
  console.log('  decoding FLAT-plate.png ...');
  execSync('node _qa-xl-decode-flat.mjs', { stdio: 'inherit' });
  flat = loadRaw('flat');
}

const W = flat.w, H = flat.h;
const CW = W / COLS, CH = H / ROWS;
const px = Buffer.from(flat.data);

function blend(x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 4;
  px[o] = px[o] * (1 - a) + r * a;
  px[o + 1] = px[o + 1] * (1 - a) + g * a;
  px[o + 2] = px[o + 2] * (1 - a) + b * a;
}
function box(x0, y0, x1, y1, r, g, b, a) {
  for (let y = Math.max(0, Math.round(y0)); y < Math.min(H, Math.round(y1)); y++)
    for (let x = Math.max(0, Math.round(x0)); x < Math.min(W, Math.round(x1)); x++) blend(x, y, r, g, b, a);
}
function line(x0, y0, x1, y1, w, r, g, b, a) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
    for (let dy = -w; dy <= w; dy++) for (let dx = -w; dx <= w; dx++)
      blend(Math.round(x + dx), Math.round(y + dy), r, g, b, a);
  }
}
function ring(cx, cy, rad, w, r, g, b, a) {
  const n = Math.ceil(rad * 8);
  for (let i = 0; i < n; i++) {
    const t = i / n * Math.PI * 2;
    for (let d = -w; d <= w; d++)
      blend(Math.round(cx + Math.cos(t) * (rad + d)), Math.round(cy + Math.sin(t) * (rad + d)), r, g, b, a);
  }
}

const at = {};
T.cells.forEach((c) => { at[c.c + ',' + c.r] = c; });
const wall = (c, r) => (c < 0 || r < 0 || c >= COLS || r >= ROWS) ? true : !!at[c + ',' + r].marked;

/* --- straddlers: a cell that is neither clearly lava nor clearly stone.
 * These are exactly the cells where the painted rim cuts through. --- */
let straddle = 0;
for (const k in at) {
  const c = at[k];
  if (c.lava > 0.20 && c.lava < 0.80) {
    straddle++;
    box(c.c * CW, c.r * CH, (c.c + 1) * CW, (c.r + 1) * CH, 255, 190, 40, 0.30);
  }
}

/* --- his wall/floor frontier, so the read can be checked against his shot --- */
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  const w = wall(c, r);
  if (c < COLS - 1 && w !== wall(c + 1, r)) {
    line((c + 1) * CW, r * CH, (c + 1) * CW, (r + 1) * CH, 3, 0, 0, 0, 0.65);
    line((c + 1) * CW, r * CH, (c + 1) * CW, (r + 1) * CH, 1, 255, 255, 255, 1);
  }
  if (r < ROWS - 1 && w !== wall(c, r + 1)) {
    line(c * CW, (r + 1) * CH, (c + 1) * CW, (r + 1) * CH, 3, 0, 0, 0, 0.65);
    line(c * CW, (r + 1) * CH, (c + 1) * CW, (r + 1) * CH, 1, 255, 255, 255, 1);
  }
}

/* --- what a body narrower than the corridor buys: a 0.62-cell disc at every
 * walkable centre never touches a rim that eats up to 19% off each side --- */
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  if (wall(c, r)) continue;
  ring((c + .5) * CW, (r + .5) * CH, CW * 0.31, 0, 60, 230, 255, 0.55);
}

writePNG(OUT + 'TIM-marking-verify.png', W, H, px);
console.log(`  wrote ${OUT}TIM-marking-verify.png`);
console.log(`  straddler cells tinted amber: ${straddle}`);

/* ---------------- playability of HIS map ---------------- */
function nbrs(c, r) {
  const o = [];
  [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]].forEach((p) => {
    if (p[0] >= 0 && p[1] >= 0 && p[0] < COLS && p[1] < ROWS && !wall(p[0], p[1])) o.push(p);
  });
  return o;
}
let total = 0, start = null;
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (!wall(c, r)) { total++; if (!start) start = [c, r]; }
const seen = new Set([start.join(',')]);
const st = [start];
while (st.length) {
  const [c, r] = st.pop();
  nbrs(c, r).forEach((p) => { const k = p.join(','); if (!seen.has(k)) { seen.add(k); st.push(p); } });
}
let dead = 0, plaza = 0;
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  if (!wall(c, r) && nbrs(c, r).length <= 1) dead++;
  if (r < ROWS - 1 && c < COLS - 1 && !wall(c, r) && !wall(c + 1, r) && !wall(c, r + 1) && !wall(c + 1, r + 1)) plaza++;
}
let sym = 0;
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (wall(c, r) === wall(COLS - 1 - c, r)) sym++;

console.log('\nPLAYABILITY OF TIM\'S MAP (as read back)');
console.log('  walkable          ', total, '/ 551');
console.log('  connected         ', seen.size === total ? 'yes' : 'NO -- ' + (total - seen.size) + ' cells cut off');
console.log('  dead ends         ', dead);
console.log('  open 2x2 blocks   ', plaza, plaza > 40 ? '  <- corridors are wider than one cell' : '');
console.log('  mirror symmetric  ', (100 * sym / 551).toFixed(1) + '% of cells match their mirror');
