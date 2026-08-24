/* Tim drew one line down the left of a corridor and two down the right: the
 * ring road is two lanes wide and he wants one. The route grid's cell must
 * therefore BE one corridor, so measure the corridor in pixels rather than in
 * cells -- his 40x22 cells are not square, so "two cells wide" means 87 px one
 * way and 104 px the other, which is not a measurement of the painting.
 *
 * Method: distance transform of the walkable (non-lava) region on the flat
 * plate. On the medial axis, 2 x distance = the corridor's true width.
 */
import { readFileSync } from 'node:fs';
import { loadRaw } from './_xl-lib.mjs';

const flat = loadRaw('flat');
const W = flat.w, H = flat.h, D = flat.data;

/* walkable = not lava, same classifier as the rest of the bench */
const free = new Uint8Array(W * H);
for (let i = 0, o = 0; i < W * H; i++, o += 4)
  free[i] = (D[o] >= 120 && D[o] - D[o + 2] >= 55) ? 0 : 1;

/* two-pass chamfer distance transform (3,4 weights, /3 to get pixels) */
const INF = 1 << 28;
const dist = new Int32Array(W * H);
for (let i = 0; i < W * H; i++) dist[i] = free[i] ? INF : 0;
const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : dist[y * W + x];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  if (!dist[i]) continue;
  dist[i] = Math.min(dist[i], at(x - 1, y) + 3, at(x, y - 1) + 3,
                     at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4);
}
for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
  const i = y * W + x;
  if (!dist[i]) continue;
  dist[i] = Math.min(dist[i], at(x + 1, y) + 3, at(x, y + 1) + 3,
                     at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4);
}

/* medial axis: a pixel no closer to lava than any 4-neighbour */
const hist = new Map();
let ridge = 0;
for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
  const i = y * W + x;
  if (!free[i]) continue;
  const d = dist[i];
  if (d < 6) continue;                     /* skip the 2 px lip along a rim */
  if (d < dist[i - 1] || d < dist[i + 1] || d < dist[i - W] || d < dist[i + W]) continue;
  const width = Math.round(2 * d / 3);
  hist.set(width, (hist.get(width) || 0) + 1);
  ridge++;
}
const rows = [...hist.entries()].sort((a, b) => a[0] - b[0]).filter((r) => r[1] >= ridge * 0.004);
const max = Math.max(...rows.map((r) => r[1]));
console.log('CORRIDOR WIDTH ON THE PAINTED BOARD  (' + ridge + ' medial-axis pixels, ' + W + 'x' + H + ' flat)');
rows.forEach(([w, n]) => console.log('  ' + String(w).padStart(4) + ' px  ' +
  String(n).padStart(6) + '  ' + '#'.repeat(Math.round(40 * n / max))));

/* weighted stats over the ridge, ignoring the wide plazas */
let s = 0, n = 0;
[...hist.entries()].forEach(([w, c]) => { if (w >= 30 && w <= 220) { s += w * c; n += c; } });
const mode = [...hist.entries()].filter(([w]) => w >= 30 && w <= 220)
  .sort((a, b) => b[1] - a[1])[0];
console.log('\n  mode  ' + mode[0] + ' px      mean ' + (s / n).toFixed(0) + ' px   (30-220 px band)');

console.log('\nROUTE GRIDS WHOSE CELL IS ONE CORRIDOR');
console.log('  cols x rows   cell px      off-square   cells across a ' + mode[0] + ' px corridor');
for (let dc = 12; dc <= 28; dc++) {
  const dr = Math.round(dc * H / W);
  const cx = W / dc, cy = H / dr;
  const off = Math.abs(cy / cx - 1) * 100;
  const across = mode[0] / cx;
  const flag = (Math.abs(across - 1) < 0.18 && off < 2.5) ? '   <-- one cell IS one corridor' : '';
  console.log('  ' + String(dc).padStart(2) + ' x ' + String(dr).padStart(2) +
    '     ' + cx.toFixed(0) + ' x ' + cy.toFixed(0) +
    '     ' + off.toFixed(1) + '%' +
    '        ' + across.toFixed(2) + flag);
}
