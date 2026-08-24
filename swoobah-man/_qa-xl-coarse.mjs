/* Measurement C said the painting stops being a plaza-field at roughly half
 * our current resolution. That is a decision, so it needs a picture, not a
 * table: draw the candidate grids straight onto the plate with the walls read
 * off the paint, the corridor centre-line bodies, and the cell borders.
 *
 * Two sources per size:
 *   PAINT  - walls read off the plate at the given threshold
 *   TIM    - his own 29x19 marking coarsened by majority vote, so his work is
 *            not thrown away when the grid changes
 */
import { readFileSync } from 'node:fs';
import { loadRaw, writePNG } from './_xl-lib.mjs';

const OUT = 'output/boardxl/tim/';
const T = JSON.parse(readFileSync(OUT + 'timcheck.json', 'utf8'));
const SC = 29, SR = 19;
const flat = loadRaw('flat');
const W = flat.w, H = flat.h, D = flat.data;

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

const tim = new Uint8Array(SC * SR);
T.cells.forEach((c) => { tim[c.r * SC + c.c] = c.marked ? 1 : 0; });

function fromPaint(cols, rows, thr) {
  const g = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
    g[r * cols + c] = frac(c * W / cols, r * H / rows, (c + 1) * W / cols, (r + 1) * H / rows) >= thr ? 1 : 0;
  return g;
}
function fromTim(cols, rows) {
  const g = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let w = 0, n = 0;
    const c0 = c * SC / cols, c1 = (c + 1) * SC / cols;
    const r0 = r * SR / rows, r1 = (r + 1) * SR / rows;
    for (let sr = Math.floor(r0); sr < Math.ceil(r1); sr++)
      for (let sc = Math.floor(c0); sc < Math.ceil(c1); sc++) {
        if (sc >= SC || sr >= SR) continue;
        /* weight by how much of the source cell the target cell covers */
        const ow = Math.min(c1, sc + 1) - Math.max(c0, sc);
        const oh = Math.min(r1, sr + 1) - Math.max(r0, sr);
        if (ow <= 0 || oh <= 0) continue;
        const a = ow * oh;
        n += a; w += a * tim[sr * SC + sc];
      }
    g[r * cols + c] = n && w / n >= 0.5 ? 1 : 0;
  }
  return g;
}

function stats(g, cols, rows) {
  const wl = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows) ? 1 : g[r * cols + c];
  let total = 0, start = -1;
  for (let i = 0; i < g.length; i++) if (!g[i]) { total++; if (start < 0) start = i; }
  const seen = new Uint8Array(g.length); seen[start] = 1;
  const st = [start]; let reach = 1;
  while (st.length) {
    const k = st.pop(), c = k % cols, r = (k - c) / cols;
    [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]].forEach((p) => {
      if (p[0] < 0 || p[1] < 0 || p[0] >= cols || p[1] >= rows) return;
      const m = p[1] * cols + p[0];
      if (!g[m] && !seen[m]) { seen[m] = 1; reach++; st.push(m); }
    });
  }
  let dead = 0, plaza = 0, sym = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (wl(c, r) === wl(cols - 1 - c, r)) sym++;
    if (wl(c, r)) continue;
    let d = 0;
    [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]].forEach((p) => { if (!wl(p[0], p[1])) d++; });
    if (d <= 1) dead++;
    if (!wl(c + 1, r) && !wl(c, r + 1) && !wl(c + 1, r + 1)) plaza++;
  }
  return { total, connected: reach === total, cut: total - reach, dead, plaza,
           plazaPct: +(100 * plaza / total).toFixed(1), sym: +(100 * sym / (cols * rows)).toFixed(1) };
}

function render(g, cols, rows, name) {
  const px = Buffer.from(flat.data);
  const cw = W / cols, ch = H / rows;
  const blend = (x, y, r, gg, b, a) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const o = (y * W + x) * 4;
    px[o] = px[o] * (1 - a) + r * a; px[o + 1] = px[o + 1] * (1 - a) + gg * a; px[o + 2] = px[o + 2] * (1 - a) + b * a;
  };
  const line = (x0, y0, x1, y1, w, r, gg, b, a) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      for (let dy = -w; dy <= w; dy++) for (let dx = -w; dx <= w; dx++) blend(Math.round(x + dx), Math.round(y + dy), r, gg, b, a);
    }
  };
  const disc = (cx, cy, rad, r, gg, b, a) => {
    for (let y = Math.round(cy - rad); y <= cy + rad; y++)
      for (let x = Math.round(cx - rad); x <= cx + rad; x++)
        if ((x - cx) ** 2 + (y - cy) ** 2 <= rad * rad) blend(x, y, r, gg, b, a);
  };
  const wl = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows) ? 1 : g[r * cols + c];

  /* faint cell borders so the resolution is visible */
  for (let c = 1; c < cols; c++) line(c * cw, 0, c * cw, H, 0, 255, 255, 255, 0.13);
  for (let r = 1; r < rows; r++) line(0, r * ch, W, r * ch, 0, 255, 255, 255, 0.13);

  /* Swoobah at 0.6 of a cell, on the corridor centre line */
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
    if (!wl(c, r)) disc((c + .5) * cw, (r + .5) * ch, Math.min(cw, ch) * 0.30, 90, 235, 255, 0.30);

  /* the wall/floor frontier */
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const w = wl(c, r);
    if (c < cols - 1 && w !== wl(c + 1, r)) {
      line((c + 1) * cw, r * ch, (c + 1) * cw, (r + 1) * ch, 4, 0, 0, 0, 0.7);
      line((c + 1) * cw, r * ch, (c + 1) * cw, (r + 1) * ch, 1, 255, 255, 255, 1);
    }
    if (r < rows - 1 && w !== wl(c, r + 1)) {
      line(c * cw, (r + 1) * ch, (c + 1) * cw, (r + 1) * ch, 4, 0, 0, 0, 0.7);
      line(c * cw, (r + 1) * ch, (c + 1) * cw, (r + 1) * ch, 1, 255, 255, 255, 1);
    }
  }
  writePNG(OUT + name, W, H, px);
  return name;
}

const CAND = [
  ['paint', 14, 10, 0.25], ['paint', 13, 9, 0.25], ['paint', 15, 10, 0.25], ['tim', 14, 10, null],
];
console.log('  size    source   walkable  connected  deadEnds  plazas          symmetry');
for (const [src, cols, rows, thr] of CAND) {
  const g = src === 'paint' ? fromPaint(cols, rows, thr) : fromTim(cols, rows);
  const s = stats(g, cols, rows);
  const name = `COARSE-${cols}x${rows}-${src}.png`;
  render(g, cols, rows, name);
  console.log('  ' + (cols + 'x' + rows).padEnd(7) + ' ' + src.padEnd(8) +
    String(s.total).padStart(6) + '     ' + (s.connected ? 'yes' : 'NO(' + s.cut + ')').padEnd(11) +
    String(s.dead).padStart(6) + '   ' + String(s.plaza).padStart(4) + ' (' + s.plazaPct + '%)   ' +
    s.sym + '%   -> ' + name);
  /* print the grid so it can be read without opening anything */
  let out = '';
  for (let r = 0; r < rows; r++) {
    let l = '    ';
    for (let c = 0; c < cols; c++) l += g[r * cols + c] ? '#' : '.';
    out += l + '\n';
  }
  process.stdout.write(out);
}
