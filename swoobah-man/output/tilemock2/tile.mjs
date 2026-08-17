/* tile.mjs — the revised tile. Procedural Canvas2D-class shading, written in
 * plain JS, ALL VALUE MATHS IN LINEAR LIGHT, encoded through the sRGB OETF
 * exactly once at the end. Zero credits, no network, nothing under js/ touched.
 *
 *   node output/tilemock2/tile.mjs           the tile
 *   node output/tilemock2/tile.mjs control   the deliberately FLAT control
 *
 * ONE shading pass is rendered at 240 px/tile and box-downsampled in linear
 * light to 50 px/tile (the reference's own scale) and to 24 px/tile (true size
 * at CAM_Z 1.62), so "same art at both sizes" is a property of the pixels.
 *
 * Every constant that sets a VALUE was read off the reference:
 *   far-from-lava stone   meanY 0.0194, r chromaticity 0.512   (REF-BAR.txt)
 *   spill curve           Y/far = 1 + 2.5e^-d/2.0 + 0.42e^-d/5.5, d in ref px
 *   light axis            L = (0.298,-0.955) image space: from above, slightly
 *                         right                                (REF-BAR.txt)
 *   cobble equivalent width  p10 11.4  median 14.9  p90 23.6 px @50px/tile
 *   neighbour value step  median 1.182x, p90 1.673x
 *   lava ceiling          #ffe542 at Y 0.7769 — white-hot is NOT white
 *   lip                   7 ref px = 0.14 tile, ALL shading, no dark face band
 *   dot radial profile    REF-DETAIL.txt, fitted below
 */
import { openPage, savePixels, boxDown, nnUp, loadPixels, crop, blank, blit, label, l2s, REF } from './lib2.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CONTROL = process.argv[2] === 'control';

/* ── board fragment ─────────────────────────────────────────────────────── */
/* B = a BLOCKED cell of the maze. The lava is NOT the blocked cells: it is the
 * blocked REGION eroded inward by a SUB-CELL margin. Measured independently two
 * ways against this reference: bisecting the erosion against its 22.0% lava
 * gives m = 0.469 cells, and a reference pool of 152 px inside a 4-cell island
 * at ~50 px/cell gives m = 0.48. Whole-cell erosion is wrong by a factor of
 * four (it yields 5.1% on the real LAYOUT). So the pool boundary sits just
 * under half a cell inside the wall region, and the stone margin between the
 * corridor and the lava is that 0.469 — which is why the reference has so much
 * stone at 18-48 px from any lava.
 *
 * Four rooms, all fully interior so nothing is clipped by the frame:
 *   3x4 + 3x3 + 3x4 + 3x3 blocked  ->  21.1 cells of lava in 90  =  ~21%      */
const INSET = 0.469;
const COLS = 10, ROWS = 9, T = 240;             // master px per tile
const W = COLS * T, H = ROWS * T;
const REFPX = T / 50;                            // master px per reference px
const MAP = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 1, 1, 1, 1, 0, 1, 1, 1, 0],
  [0, 1, 1, 1, 1, 0, 1, 1, 1, 0],
  [0, 1, 1, 1, 1, 0, 1, 1, 1, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 1, 1, 1, 1, 0, 1, 1, 1, 0],
  [0, 1, 1, 1, 1, 0, 1, 1, 1, 0],
  [0, 1, 1, 1, 1, 0, 1, 1, 1, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
];
/* corridor centrelines, tile coords — the dot ribbon runs along these */
const RIBBON = [
  [[0.5, 0.5], [9.5, 0.5]], [[0.5, 4.5], [9.5, 4.5]], [[0.5, 8.5], [9.5, 8.5]],
  [[0.5, 0.5], [0.5, 8.5]], [[5.5, 0.5], [5.5, 8.5]], [[9.5, 0.5], [9.5, 8.5]],
];
/* cooled crust rafts floating in the pools, tile coords + radius */
const ISLANDS = [
  [2.30, 2.20, 0.30], [3.92, 2.92, 0.22], [7.40, 2.38, 0.28], [6.92, 3.02, 0.12],
  [2.62, 6.42, 0.26], [3.90, 6.92, 0.14], [7.58, 6.58, 0.24], [8.02, 6.02, 0.11],
];

/* ── noise ──────────────────────────────────────────────────────────────── */
function h2(i, j, s) {
  let n = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(s, 83492791);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
const q5 = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function vnoise(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y);
  const fx = q5(x - i), fy = q5(y - j);
  const a = h2(i, j, s), b = h2(i + 1, j, s), c = h2(i, j + 1, s), d = h2(i + 1, j + 1, s);
  return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
}
/** fbm in [-1,1] */
function fbm(x, y, oct, s) {
  let v = 0, a = 1, n = 0, f = 1;
  for (let o = 0; o < oct; o++) { v += a * vnoise(x * f, y * f, s + o * 101); n += a; a *= 0.5; f *= 2; }
  return 2 * (v / n) - 1;
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/* ── pool field: rounded-box union per lava tile, smooth-min merged, then a
 *    two-octave ragged perturbation so the stone margin is UNEVEN ───────── */
function sdRoundBox(px, py, cx, cy, hx, hy, r) {
  const dx = Math.abs(px - cx) - (hx - r), dy = Math.abs(py - cy) - (hy - r);
  const ax = Math.max(dx, 0), ay = Math.max(dy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(dx, dy), 0) - r;
}
const smin = (a, b, k) => {
  const hh = clamp(0.5 + 0.5 * (b - a) / k, 0, 1);
  return mix(b, a, hh) - k * hh * (1 - hh);
};
void sdRoundBox; void smin;                    // superseded by the exact SDF below

/* ── cobble seeds: dart throwing with a SPATIALLY VARYING radius, so big
 *    slabs and small chips sit in patches instead of one uniform cell size ─ */
/* the reference's own cobbles: equivalent width p10 11.4 / median 14.9 /
 * p90 23.6 px at 50 px/tile = 0.23 / 0.30 / 0.47 tile. */
const RMIN = 0.185, RMAX = 0.455;               // tile units
function seedRadius(tx, ty) {
  const f = fbm(tx * 0.31, ty * 0.31, 3, 7717);
  return mix(RMIN, RMAX, sstep(-0.26, 0.30, f));
}
const GC = 0.16;                                 // seed grid cell, tiles
const GW = Math.ceil(COLS / GC) + 1, GH = Math.ceil(ROWS / GC) + 1;
const grid = Array.from({ length: GW * GH }, () => []);
const seeds = [];
{
  const step = 0.075;
  const nx = Math.ceil(COLS / step), ny = Math.ceil(ROWS / step);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const jx = h2(i, j, 991), jy = h2(i, j, 3313);
    const tx = (i + jx) * step, ty = (j + jy) * step;
    if (tx > COLS || ty > ROWS) continue;
    const r = seedRadius(tx, ty);
    let ok = true;
    const gi = Math.floor(tx / GC), gj = Math.floor(ty / GC);
    for (let b = gj - 3; b <= gj + 3 && ok; b++) for (let a = gi - 3; a <= gi + 3 && ok; a++) {
      if (a < 0 || b < 0 || a >= GW || b >= GH) continue;
      for (const k of grid[b * GW + a]) {
        const s = seeds[k];
        const dd = Math.hypot(s.x - tx, s.y - ty);
        if (dd < Math.max(r, s.r) * 0.80) { ok = false; break; }
      }
    }
    if (!ok) continue;
    const id = seeds.length;
    seeds.push({
      x: tx, y: ty, r,
      /* the reference's adjacent cobbles differ by 1.182x at the median and
       * 1.673x at p90 — that value scatter is what makes a slab field read as
       * separate stones rather than one texture. */
      alb: Math.exp((h2(i, j, 5501) - 0.5) * 2 * 0.28),        // per-stone value
      tiltX: (h2(i, j, 6607) - 0.5) * 0.58,                    // per-stone tilt
      tiltY: (h2(i, j, 7717) - 0.5) * 0.58,
      dome: mix(0.24, 0.62, h2(i, j, 8821)),                   // flat-ish crown
      bev: mix(0.024, 0.050, h2(i, j, 9931)),                  // bevel width, tiles
      grout: mix(0.7, 1.5, h2(i, j, 1063)),                    // grout depth
      hue: (h2(i, j, 2069) - 0.5) * 0.16,
    });
    grid[gj * GW + gi].push(id);
  }
}
process.stderr.write(`seeds: ${seeds.length}\n`);

/* ── buffers ────────────────────────────────────────────────────────────── */
const N = W * H;
const lava = new Uint8Array(N);
const cellId = new Int32Array(N);
const edgeF = new Float32Array(N);       // F2-F1, distance-ish to the cell wall
const heightF = new Float32Array(N);
const sdF = new Float32Array(N);         // perturbed pool SD, tiles (<0 = lava)
const ribD = new Float32Array(N);        // distance to the corridor centreline
const dotD = new Float32Array(N);        // distance to the nearest dot centre

/* dot centres, tile coords */
const DOTS = [];
for (const [[x0, y0], [x1, y1]] of RIBBON) {
  const len = Math.hypot(x1 - x0, y1 - y0), n = Math.round(len);
  for (let k = 0; k <= n; k++) {
    const t = n ? k / n : 0;
    const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    if (!DOTS.some((d) => Math.hypot(d[0] - x, d[1] - y) < 0.4)) DOTS.push([x, y]);
  }
}
process.stderr.write(`dots: ${DOTS.length}\n`);

function segDist(px, py, x0, y0, x1, y1) {
  const vx = x1 - x0, vy = y1 - y0, wx = px - x0, wy = py - y0;
  const L2 = vx * vx + vy * vy;
  const t = L2 > 0 ? clamp((wx * vx + wy * vy) / L2, 0, 1) : 0;
  return Math.hypot(px - (x0 + vx * t), py - (y0 + vy * t));
}

/* ── exact Euclidean distance transform (Felzenszwalb & Huttenlocher) ───── */
function edt(mask, w, h) {
  const INF = 1e20, mx = Math.max(w, h);
  const f = new Float64Array(mx), dd = new Float64Array(mx);
  const v = new Int32Array(mx), z = new Float64Array(mx + 1);
  const D = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) D[i] = mask[i] ? 0 : INF;
  const pass = (get, set, n) => {
    for (let i = 0; i < n; i++) f[i] = get(i);
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s;
      for (;;) { s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); if (s <= z[k]) k--; else break; }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; dd[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
    for (let i = 0; i < n; i++) set(i, dd[i]);
  };
  for (let x = 0; x < w; x++) pass((i) => D[i * w + x], (i, val) => { D[i * w + x] = val; }, h);
  for (let y = 0; y < h; y++) pass((i) => D[y * w + i], (i, val) => { D[y * w + i] = val; }, w);
  const o = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) o[i] = Math.sqrt(D[i]);
  return o;
}
/** true signed distance of a mask, master px, NEGATIVE inside */
function signedOf(mask) {
  const inv = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++) inv[i] = mask[i] ? 0 : 1;
  const a = edt(mask, W, H), b = edt(inv, W, H);
  const s = new Float32Array(mask.length);
  for (let i = 0; i < mask.length; i++) s[i] = a[i] - b[i];
  return s;
}

/* ── the pool region: the BLOCKED region eroded by the sub-cell inset ─────
 * A min of per-cell box SDFs is only a valid distance NEAR the union's
 * boundary — inside, it reports the distance to the nearest CELL wall, which
 * saturates at half a cell, so eroding it by 0.469 deletes the pool. The
 * region's true signed distance is taken from an exact EDT instead, and the
 * convex corners are rounded by a morphological opening (erode INSET+RC,
 * dilate RC) so the pools read as poured rather than cut.                   */
const RC = 0.32;                                 // corner rounding, tiles
{
  const blocked = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    blocked[y * W + x] = MAP[Math.min(ROWS - 1, (y / T) | 0)][Math.min(COLS - 1, (x / T) | 0)];
  }
  const sgnB = signedOf(blocked);
  const core = new Uint8Array(N);
  for (let i = 0; i < N; i++) core[i] = sgnB[i] < -(INSET + RC) * T ? 1 : 0;
  const dCore = edt(core, W, H);
  const opened = new Uint8Array(N);
  for (let i = 0; i < N; i++) opened[i] = dCore[i] <= RC * T ? 1 : 0;
  const sgnP = signedOf(opened);
  for (let i = 0; i < N; i++) sdF[i] = sgnP[i] / T;       // tiles, <0 inside lava
}
process.stderr.write('pool field done\n');

/* ── PASS A: geometry ───────────────────────────────────────────────────── */
for (let y = 0; y < H; y++) {
  const ty = (y + 0.5) / T;
  for (let x = 0; x < W; x++) {
    const tx = (x + 0.5) / T, i = y * W + x;

    /* ragged pool boundary — three octaves, so the stone margin is uneven */
    let sd = sdF[i]
      + 0.205 * fbm(tx * 1.30, ty * 1.30, 3, 401)
      + 0.062 * fbm(tx * 4.20, ty * 4.20, 3, 977)
      + 0.020 * fbm(tx * 11.5, ty * 11.5, 2, 1511);
    /* cooled rafts: stone islands punched back out of the pool */
    for (const [ix, iy, ir] of ISLANDS) {
      const dx = tx - ix, dy = ty - iy;
      const rr = ir * (1 + 0.30 * fbm(ix * 3 + Math.atan2(dy, dx) * 0.9, iy * 3, 2, 2131));
      const s = Math.hypot(dx, dy * 1.14) - rr + 0.035 * fbm(tx * 9, ty * 9, 2, 3121);
      sd = Math.max(sd, -s);
    }
    sdF[i] = sd;
    lava[i] = sd < 0 ? 1 : 0;

    /* domain-warped Voronoi */
    const wx = tx + 0.052 * fbm(tx * 2.9, ty * 2.9, 3, 5233);
    const wy = ty + 0.052 * fbm(tx * 2.9 + 7.7, ty * 2.9 + 3.1, 3, 6337);
    let f1 = 1e9, f2 = 1e9, id = -1;
    const gi = Math.floor(wx / GC), gj = Math.floor(wy / GC);
    for (let b = gj - 2; b <= gj + 2; b++) {
      if (b < 0 || b >= GH) continue;
      for (let a = gi - 2; a <= gi + 2; a++) {
        if (a < 0 || a >= GW) continue;
        for (const k of grid[b * GW + a]) {
          const s = seeds[k];
          const d = Math.hypot(s.x - wx, s.y - wy);
          if (d < f1) { f2 = f1; f1 = d; id = k; } else if (d < f2) f2 = d;
        }
      }
    }
    cellId[i] = id;
    edgeF[i] = (f2 - f1) * 0.5;

    /* ribbon + dot distances */
    let rd = 1e9;
    for (const [[x0, y0], [x1, y1]] of RIBBON) {
      const d = segDist(tx, ty, x0, y0, x1, y1);
      if (d < rd) rd = d;
    }
    ribD[i] = rd;
    let dd = 1e9;
    for (const [dx, dy] of DOTS) {
      const d = Math.hypot(tx - dx, ty - dy);
      if (d < dd) dd = d;
    }
    dotD[i] = dd;
  }
}
process.stderr.write('pass A done\n');

/* ── distance from lava, master px ──────────────────────────────────────── */
const dStone = edt(lava, W, H);                       // 0 inside lava
const stoneMask = new Uint8Array(N);
for (let i = 0; i < N; i++) stoneMask[i] = lava[i] ? 0 : 1;
const dLavaIn = edt(stoneMask, W, H);                 // 0 on stone: depth into lava
process.stderr.write('edt done\n');

/* ── PASS B: height field, then normals by finite difference ────────────── */
for (let i = 0; i < N; i++) {
  const s = seeds[cellId[i]];
  if (!s) { heightF[i] = 0; continue; }
  const e = edgeF[i];
  const bev = CONTROL ? 0 : sstep(0, s.bev, e);                     // rim
  const dome = CONTROL ? 0 : s.dome * sstep(0, 0.20, e);            // crown roll
  const grain = CONTROL ? 0 : 0.055 * fbm((i % W) / T * 26, ((i / W) | 0) / T * 26, 3, 7331);
  heightF[i] = bev * 0.62 + dome * 0.40 + grain * bev;
}
/* micro grain that survives at 50 px/tile: a second, coarser bump on the crown */
process.stderr.write('pass B done\n');

/* ── palette, LINEAR ────────────────────────────────────────────────────── */
/* stone albedo chosen so that far-from-lava stone lands on the reference's
 * meanY 0.0194 and r chromaticity 0.507 under the ambient+key below. */
const ALB = [0.205, 0.073, 0.105];
/* scaled by 0.78 so the MEAN of (ambient + key*ndotl) over the real surface —
 * whose crowns sit near ndotl 0.62, not the 0.35 first assumed — lands the
 * far-from-lava stone on the reference's measured meanY 0.0194. */
const AMB = [0.0663 * 0.80, 0.0663 * 0.95, 0.0663 * 1.30]; // cool purple-grey fill
const KEY = [0.2340 * 1.05, 0.2340 * 1.00, 0.2340 * 0.95]; // warm-neutral, from above
const LDIR = (() => { const v = [0.298, -0.955, 0.850], m = Math.hypot(v[0], v[1], v[2]); return [v[0] / m, v[1] / m, v[2] / m]; })();
const LAVALIGHT = [1.0, 0.085, 0.020];                    // deep red at grazing
/* lava body ramp, anchors in sRGB bytes -> linear. Ceiling is the reference's
 * own brightest pixel #ffe542; white-hot is NOT white. */
const RAMP = [
  [0.00, [0x35, 0x1a, 0x18]], [0.16, [0x5a, 0x1e, 0x15]], [0.34, [0x93, 0x2c, 0x14]],
  [0.52, [0xc6, 0x41, 0x1a]], [0.70, [0xd4, 0x4a, 0x1b]], [0.84, [0xe8, 0x5e, 0x1f]],
  [0.93, [0xfa, 0x8a, 0x28]], [1.00, [0xff, 0xe5, 0x42]],
];
const s2lf = (b) => { const c = b / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const RAMPL = RAMP.map(([t, c]) => [t, c.map(s2lf)]);
function lavaColour(t) {
  t = clamp(t, 0, 1);
  for (let k = 1; k < RAMPL.length; k++) {
    if (t <= RAMPL[k][0]) {
      const [t0, c0] = RAMPL[k - 1], [t1, c1] = RAMPL[k];
      const u = (t - t0) / (t1 - t0);
      return [mix(c0[0], c1[0], u), mix(c0[1], c1[1], u), mix(c0[2], c1[2], u)];
    }
  }
  return RAMPL[RAMPL.length - 1][1];
}

/* spill, fitted to the reference's own binned curve (REF-BAR.txt):
 *   Y/far = 1 + 2.5 e^(-d/2.0) + 0.42 e^(-d/5.5),  d in REFERENCE px  */
const FARY = 0.0191;
const spillExcess = (dRef) => 2.5 * Math.exp(-dRef / 2.0) + 0.42 * Math.exp(-dRef / 5.5);
/* the added light is albedo * LAVALIGHT * amt; this converts a wanted Y excess
 * into amt so the rendered curve lands on the reference's, not near it. */
const LLY = 0.2126 * ALB[0] * LAVALIGHT[0] + 0.7152 * ALB[1] * LAVALIGHT[1] + 0.0722 * ALB[2] * LAVALIGHT[2];

/* dot radial profile, fitted to REF-DETAIL.txt. r in reference px, and the
 * value returned is the LUMINANCE excess, so DOTCOL is normalised to unit Y. */
const dotExcess = (r) => (0.34 * Math.exp(-r / 2.6) + 0.19 * Math.exp(-((r / 3.6) ** 2))) * sstep(10, 6.5, r);
const DOTRGB = [1.0, 0.4342, 0.1946];     // #ffb37a, the reference's own dot core
const DOTY = 0.2126 * DOTRGB[0] + 0.7152 * DOTRGB[1] + 0.0722 * DOTRGB[2];
const DOTCOL = DOTRGB.map((c) => c / DOTY);

/* ── PASS C: shade ──────────────────────────────────────────────────────── */
const lin = new Float32Array(N * 3);
const px = (x, y) => y * W + x;
for (let y = 0; y < H; y++) {
  const ty = (y + 0.5) / T;
  for (let x = 0; x < W; x++) {
    const i = px(x, y), tx = (x + 0.5) / T;
    let R = 0, G = 0, B = 0;

    if (!lava[i]) {
      /* ── STONE ───────────────────────────────────────────────────────── */
      const s = seeds[cellId[i]] || seeds[0];
      /* normal from the height field */
      const hl = heightF[px(Math.max(0, x - 2), y)], hr = heightF[px(Math.min(W - 1, x + 2), y)];
      const hu = heightF[px(x, Math.max(0, y - 2))], hd = heightF[px(x, Math.min(H - 1, y + 2))];
      let nx = -(hr - hl) * 4.2, ny = -(hd - hu) * 4.2;
      if (!CONTROL) { nx += s.tiltX; ny += s.tiltY; }
      const nl = Math.hypot(nx, ny, 1);
      nx /= nl; ny /= nl; const nz = 1 / nl;

      /* grout: a varying-width crevice, softened, never a uniform outline.
       * The contact darkening is deliberately SHORT — at 50 px/tile a 2.75 px
       * ramp reads as a black net drawn round every stone, which is the
       * previous mock's coloring-book failure in a different costume. */
      const gw = 0.0115 * s.grout * (1 + 0.60 * fbm(tx * 22, ty * 22, 2, 4409));
      const groutT = sstep(0, gw, edgeF[i]);            // 0 in the crack
      const ao = mix(0.62, 1.0, sstep(0, 0.021 * s.grout, edgeF[i]));

      /* per-stone albedo */
      const av = s.alb;
      let aR = ALB[0] * av * (1 + s.hue * 0.5), aG = ALB[1] * av * (1 - s.hue * 0.4),
        aB = ALB[2] * av * (1 - s.hue * 0.8);
      /* fine surface grain */
      const gr = 1 + 0.10 * fbm(tx * 44, ty * 44, 3, 5507);
      aR *= gr; aG *= gr; aB *= gr;

      /* key + ambient */
      const ndl = Math.max(0, nx * LDIR[0] + ny * LDIR[1] + nz * LDIR[2]);
      const kf = CONTROL ? 0.647 : ndl;                 // control: flat crown only
      R = aR * (AMB[0] + KEY[0] * kf) * ao * mix(0.13, 1, groutT);
      G = aG * (AMB[1] + KEY[1] * kf) * ao * mix(0.13, 1, groutT);
      B = aB * (AMB[2] + KEY[2] * kf) * ao * mix(0.13, 1, groutT);

      /* ── SPILL ───────────────────────────────────────────────────────── */
      const dRef = dStone[i] / REFPX;
      /* direction to the nearest lava, from the gradient of the distance field */
      const gx = dStone[px(Math.min(W - 1, x + 3), y)] - dStone[px(Math.max(0, x - 3), y)];
      const gy = dStone[px(x, Math.min(H - 1, y + 3))] - dStone[px(x, Math.max(0, y - 3))];
      const gm = Math.hypot(gx, gy) || 1;
      const tox = -gx / gm, toy = -gy / gm;             // unit, stone -> lava
      /* the lip: the reference's own asymmetry. Lava BELOW the stone (the drop
       * facing camera) catches 1.44x what lava ABOVE it does, and the near edge
       * carries a short contact shadow a few px back. All shading — the
       * reference's average has NO dark vertical face band. */
      const aniso = 1 + 0.18 * toy;
      const dip = 1 - 0.16 * Math.max(0, -toy) * Math.exp(-(((dRef - 6) / 3.4) ** 2));
      /* light from the pool grazes the stone: the face turned toward it lights */
      const lz = 0.52;
      const lm2 = Math.hypot(tox, toy, lz);
      const ndlL = Math.max(0, (nx * tox + ny * toy + nz * lz) / lm2);
      const dirMod = CONTROL ? 1 : (0.58 + 0.84 * ndlL);
      const amtBase = (FARY * spillExcess(dRef)) / LLY;
      const amt = CONTROL ? 0 : amtBase * aniso * dirMod;
      R += aR * LAVALIGHT[0] * amt;
      G += aG * LAVALIGHT[1] * amt;
      B += aB * LAVALIGHT[2] * amt;
      R *= dip; G *= dip; B *= dip;

      /* glowing hairline veins in the grout near the pools */
      if (!CONTROL) {
        /* an open fissure is WIDER than a hairline of grout: at 50 px/tile a
         * 0.6 px crack is averaged away to nothing, which is why the first
         * pass showed no glowing cracks at all. The glow gets its own width. */
        const veinF = fbm(tx * 1.15, ty * 1.15, 3, 6113);
        const near = Math.exp(-dRef / 13.0);
        const vw = sstep(0.040, 0.004, edgeF[i]);
        const vein = clamp((veinF + 0.16) * 1.9, 0, 1) * near * vw;
        const vAmt = vein * 4.2;
        R += LAVALIGHT[0] * 0.055 * vAmt;
        G += LAVALIGHT[1] * 0.055 * vAmt * 2.6;
        B += LAVALIGHT[2] * 0.055 * vAmt * 3.0;
      }

      /* ── the beaded ribbon: bright cores on a fainter CONTINUOUS band, so
       *    the run reads as a ribbon of light and not as isolated beads. The
       *    dot COUNT is money and is untouched — one per cell, this is glow
       *    shape only. */
      const rRef = dotD[i] * 50;                        // reference px
      const core = dotExcess(rRef);
      const band = 0.0042 * Math.exp(-((ribD[i] * 50 / 3.6) ** 2));
      R += DOTCOL[0] * (core + band);
      G += DOTCOL[1] * (core + band);
      B += DOTCOL[2] * (core + band);
    } else {
      /* ── LAVA ────────────────────────────────────────────────────────── */
      const depth = dLavaIn[i] / REFPX;                 // ref px into the pool
      /* domain-warped heat with two ridge systems = caustic banding */
      const wx = tx + 0.16 * fbm(tx * 1.7, ty * 1.7, 3, 8117);
      const wy = ty + 0.16 * fbm(tx * 1.7 + 5.5, ty * 1.7 + 2.2, 3, 9227);
      const broad = fbm(wx * 1.15, wy * 1.15, 3, 1229);
      const c1 = fbm(wx * 2.6, wy * 2.6, 3, 1327);
      const c2 = fbm(wx * 5.4, wy * 5.4, 2, 1439);
      const ridge1 = Math.pow(1 - Math.abs(c1), 4);
      const ridge2 = Math.pow(1 - Math.abs(c2), 6);
      /* the reference's lava body is a BROAD orange field: its deciles run
       * Y 0.159..0.275 and only 0.02% of the whole image is above Y 0.7. So
       * the caustic banding is a gentle ripple on that field, not a web. */
      /* widened after measuring: the first pass held the lava deciles inside
       * 102..132 where the reference's run 89..164. Same mean, more range. */
      let heat = 0.485 + 0.105 * broad + 0.150 * ridge1 + 0.075 * ridge2
        + 0.035 * fbm(wx * 11, wy * 11, 2, 1543);
      /* white-hot cores only where both ridge systems cross — rare and small */
      heat += 0.34 * Math.pow(ridge1 * ridge2, 3.0);
      /* cooled dark crust patches, with their own hot edge */
      const cr = fbm(tx * 2.3 + 11, ty * 2.3 + 4, 4, 1637);
      const crust = sstep(0.40, 0.60, cr);
      heat = mix(heat, 0.055, crust * 0.92);
      heat += 0.30 * Math.exp(-(((cr - 0.40) / 0.045) ** 2)) * (1 - crust * 0.4);
      /* bright rim hugging the stone, and a short contact shadow under the lip */
      const rim = Math.exp(-depth / 1.55);
      heat += 0.165 * rim;
      const above = stoneMask[px(x, Math.max(0, y - Math.round(0.05 * T)))] ? 1 : 0;
      heat *= 1 - 0.13 * above * Math.exp(-depth / 2.2);
      if (CONTROL) heat = 0.52;
      const c = lavaColour(heat);
      R = c[0]; G = c[1]; B = c[2];
    }
    lin[i * 3] = R; lin[i * 3 + 1] = G; lin[i * 3 + 2] = B;
  }
}
process.stderr.write('pass C done\n');

/* ── encode ONCE ────────────────────────────────────────────────────────── */
const master = { w: W, h: H, d: new Uint8ClampedArray(N * 4) };
let maxY = 0, maxAt = 0;
for (let i = 0; i < N; i++) {
  const R = lin[i * 3], G = lin[i * 3 + 1], B = lin[i * 3 + 2];
  const Y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  if (Y > maxY) { maxY = Y; maxAt = i; }
  const o = i * 4;
  master.d[o] = l2s(R); master.d[o + 1] = l2s(G); master.d[o + 2] = l2s(B); master.d[o + 3] = 255;
}
process.stderr.write(`brightest linear Y ${maxY.toFixed(4)} at (${maxAt % W},${(maxAt / W) | 0}) ` +
  `= #${[0, 1, 2].map((k) => l2s(lin[maxAt * 3 + k]).toString(16).padStart(2, '0')).join('')}\n`);

const { browser, page } = await openPage();
const tag = CONTROL ? 'CONTROL' : 'TILE';
const at50 = boxDown(master, T / 50);
const at24 = boxDown(master, T / 24);
await savePixels(page, `${HERE}/${tag}-REFSCALE.png`, at50);
await savePixels(page, `${HERE}/${tag}-TRUESIZE.png`, at24);
await savePixels(page, `${HERE}/${tag}-TRUESIZE-NN6X.png`, nnUp(at24, 6));
if (!CONTROL) await savePixels(page, `${HERE}/TILE-MASTER.png`, master);

/* side by side with the reference at the SAME 50 px/tile */
if (!CONTROL) {
  const ref = await loadPixels(page, REF);
  const rc = crop(ref, 380, 180, at50.w, at50.h);
  const pad = 14, capH = 22;
  const sheet = blank(at50.w * 2 + pad * 3, at50.h + pad + capH + 6, [12, 9, 12]);
  blit(sheet, rc, pad, pad);
  blit(sheet, at50, pad * 2 + at50.w, pad);
  label(sheet, 'REFERENCE  MAP NEW.JPG', pad, pad + at50.h + 6);
  label(sheet, 'TILEMOCK2  SAME 50 PX/TILE', pad * 2 + at50.w, pad + at50.h + 6);
  await savePixels(page, `${HERE}/SIDE-BY-SIDE.png`, sheet);
  await savePixels(page, `${HERE}/REF-CROP-50.png`, rc);
}
await browser.close();
process.stderr.write(`wrote ${tag} at 50px/tile ${at50.w}x${at50.h} and 24px/tile ${at24.w}x${at24.h}\n`);
