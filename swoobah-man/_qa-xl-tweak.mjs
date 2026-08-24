/* Tim: "can we tweak the layout a little bit since the lava is still in there
 *        ... the rocks are a little bit in the tiles"
 *
 * Three measurements, because "tweak" could mean three different things and
 * only one of them is worth doing:
 *
 *   A. NUDGE THE GRID. Slide and scale the lattice under HIS marking and see
 *      how much cleaner the split gets. Uses his own map as the reference
 *      rather than an abstract lattice score, so the number means something.
 *   B. HOW WIDE IS A CORRIDOR, in cells? Run-length histogram of his marking.
 *      If it is 2, the grid is twice as fine as the painting and every other
 *      symptom follows from that.
 *   C. WOULD A COARSER GRID FIX IT? Re-read the paint at each candidate size
 *      and score the thing that actually matters for a lattice game: corridors
 *      one cell wide, no plazas, connected, no dead ends.
 */
import { readFileSync } from 'node:fs';
import { loadRaw } from './_xl-lib.mjs';

const OUT = 'output/boardxl/tim/';
const T = JSON.parse(readFileSync(OUT + 'timcheck.json', 'utf8'));
const COLS = 29, ROWS = 19;
const flat = loadRaw('flat');
const W = flat.w, H = flat.h, D = flat.data;

/* binary lava mask + integral image for O(1) rectangle means */
const mask = new Uint8Array(W * H);
for (let i = 0, o = 0; i < W * H; i++, o += 4)
  mask[i] = (D[o] >= 120 && D[o] - D[o + 2] >= 55) ? 1 : 0;
const ii = new Int32Array((W + 1) * (H + 1));
for (let y = 0; y < H; y++) {
  let row = 0;
  for (let x = 0; x < W; x++) {
    row += mask[y * W + x];
    ii[(y + 1) * (W + 1) + x + 1] = ii[y * (W + 1) + x + 1] + row;
  }
}
function frac(x0, y0, x1, y1) {
  x0 = Math.max(0, Math.min(W, Math.round(x0))); x1 = Math.max(0, Math.min(W, Math.round(x1)));
  y0 = Math.max(0, Math.min(H, Math.round(y0))); y1 = Math.max(0, Math.min(H, Math.round(y1)));
  if (x1 <= x0 || y1 <= y0) return 0;
  const s = ii[y1 * (W + 1) + x1] - ii[y0 * (W + 1) + x1] - ii[y1 * (W + 1) + x0] + ii[y0 * (W + 1) + x0];
  return s / ((x1 - x0) * (y1 - y0));
}

const marked = new Uint8Array(COLS * ROWS);
T.cells.forEach((c) => { marked[c.r * COLS + c.c] = c.marked ? 1 : 0; });
const isWall = (c, r) => (c < 0 || r < 0 || c >= COLS || r >= ROWS) ? 1 : marked[r * COLS + c];

/* ================= A. nudge the grid under his marking ================= */
function separation(dx, dy, sc) {
  const cw = W * sc / COLS, ch = H * sc / ROWS;
  const ox = (W - W * sc) / 2 + dx * cw, oy = (H - H * sc) / 2 + dy * ch;
  let ws = 0, wn = 0, fs = 0, fn = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const f = frac(ox + c * cw, oy + r * ch, ox + (c + 1) * cw, oy + (r + 1) * ch);
    if (marked[r * COLS + c]) { ws += f; wn++; } else { fs += f; fn++; }
  }
  return { gap: ws / wn - fs / fn, wall: ws / wn, floor: fs / fn };
}
const base = separation(0, 0, 1);
let best = { gap: -1 };
for (let dx = -0.5; dx <= 0.5001; dx += 0.05)
  for (let dy = -0.5; dy <= 0.5001; dy += 0.05)
    for (let sc = 0.94; sc <= 1.0601; sc += 0.02) {
      const s = separation(dx, dy, sc);
      if (s.gap > best.gap) best = { ...s, dx: +dx.toFixed(2), dy: +dy.toFixed(2), sc: +sc.toFixed(2) };
    }
console.log('A. CAN A GRID NUDGE CLEAN IT UP?');
console.log('   as it sits   wall cells ' + base.wall.toFixed(3) + ' lava   floor cells ' + base.floor.toFixed(3) +
            '   separation ' + base.gap.toFixed(3));
console.log('   best nudge   wall cells ' + best.wall.toFixed(3) + ' lava   floor cells ' + best.floor.toFixed(3) +
            '   separation ' + best.gap.toFixed(3));
console.log('   that nudge is dx ' + best.dx + ' cell, dy ' + best.dy + ' cell, scale ' + best.sc +
            '   -> ' + ((best.gap - base.gap) * 100).toFixed(1) + ' points of separation gained');

/* ================= B. how wide is a corridor? ================= */
function runs(getter, n, m) {
  const hist = {};
  for (let a = 0; a < n; a++) {
    let run = 0;
    for (let b = 0; b <= m; b++) {
      const open = b < m && !getter(a, b);
      if (open) run++;
      else { if (run) hist[run] = (hist[run] || 0) + 1; run = 0; }
    }
  }
  return hist;
}
const hRuns = runs((r, c) => isWall(c, r), ROWS, COLS);
const vRuns = runs((c, r) => isWall(c, r), COLS, ROWS);
function show(h) {
  return Object.keys(h).map(Number).sort((a, b) => a - b)
    .map((k) => k + ' cells x' + h[k]).join('   ');
}
console.log('\nB. HOW WIDE IS A WALKABLE RUN IN HIS MAP?');
console.log('   across rows :', show(hRuns));
console.log('   down cols   :', show(vRuns));

/* ================= C. would a coarser grid fix it? ================= */
function evaluate(cols, rows, thr, phx, phy) {
  const cw = W / cols, ch = H / rows;
  const wall = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const f = frac((c + phx) * cw, (r + phy) * ch, (c + 1 + phx) * cw, (r + 1 + phy) * ch);
    wall[r * cols + c] = f >= thr ? 1 : 0;
  }
  const wl = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows) ? 1 : wall[r * cols + c];
  let total = 0, start = -1;
  for (let i = 0; i < wall.length; i++) if (!wall[i]) { total++; if (start < 0) start = i; }
  if (!total) return null;
  const seen = new Uint8Array(wall.length); seen[start] = 1;
  const st = [start]; let reach = 1;
  while (st.length) {
    const k = st.pop(), c = k % cols, r = (k - c) / cols;
    [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]].forEach((p) => {
      if (p[0] < 0 || p[1] < 0 || p[0] >= cols || p[1] >= rows) return;
      const m2 = p[1] * cols + p[0];
      if (!wall[m2] && !seen[m2]) { seen[m2] = 1; reach++; st.push(m2); }
    });
  }
  let dead = 0, plaza = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (wl(c, r)) continue;
    let d = 0;
    [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]].forEach((p) => { if (!wl(p[0], p[1])) d++; });
    if (d <= 1) dead++;
    if (!wl(c + 1, r) && !wl(c, r + 1) && !wl(c + 1, r + 1)) plaza++;
  }
  return { cols, rows, thr, total, reach, connected: reach === total, dead, plaza,
           plazaPct: +(100 * plaza / total).toFixed(1) };
}
console.log('\nC. RE-READ THE PAINT AT A COARSER GRID  (plazas = open 2x2 blocks; a lattice game wants 0)');
console.log('   size    thr   walkable  connected  deadEnds  plazas');
const rows2 = [];
for (const cols of [13, 14, 15, 16, 17, 19, 29]) {
  for (const rows of [9, 10, 11, 12, 13, 19]) {
    if (cols === 29 && rows !== 19) continue;
    if (cols !== 29 && rows === 19) continue;
    let bestE = null;
    for (const thr of [0.25, 0.3, 0.35, 0.4, 0.45, 0.5]) {
      const e = evaluate(cols, rows, thr, 0, 0);
      if (!e || !e.connected) continue;
      if (!bestE || e.plaza < bestE.plaza || (e.plaza === bestE.plaza && e.dead < bestE.dead)) bestE = e;
    }
    if (bestE) rows2.push(bestE);
  }
}
rows2.sort((a, b) => a.plaza - b.plaza || a.dead - b.dead);
rows2.forEach((e) => console.log('   ' + (e.cols + 'x' + e.rows).padEnd(7) +
  String(e.thr).padEnd(6) + String(e.total).padStart(6) + '     ' +
  (e.connected ? 'yes' : 'NO ').padEnd(11) + String(e.dead).padStart(6) + '   ' +
  String(e.plaza).padStart(5) + '  (' + e.plazaPct + '% of walkable)'));
