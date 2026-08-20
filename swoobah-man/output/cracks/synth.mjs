/* synth.mjs — GROUND TRUTH. Two synthetic fields whose answers are known by
 * construction, built the way output/stones/stones.mjs C1 built its Voronoi
 * cobble fields: so that "the detector can see a crack" and "the coordinate is
 * band-width invariant" are MEASURED before either real subject is touched.
 *
 * SYN-C  cracks of KNOWN width and KNOWN peak-to-flank ratio, at KNOWN
 *        distances from pools that carry a KNOWN shore rim, plus DARK seams of
 *        a known count. Gives the width/ratio recovery curve, the crack-vs-
 *        shore confusion matrix, and the glow-fraction control.
 * SYN-U  parallel lava stripes leaving stone bands of TWO known widths. The
 *        band coordinate u must read the same at the same FRACTIONAL position
 *        in both, or it is not transferable between a causeway and a block.
 *
 * The cracks here are deliberately bright enough that the repo's own pixel
 * classifier (lib2.isLavaPx) calls them LAVA — because that is what the
 * reference's molten seams do, and a control that avoided the case would be
 * validating a detector against a picture the real one is not.
 */
import { l2s } from '../tilemock2/lib2.mjs';

const LUM = (p) => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
/** paint one pixel from a target LINEAR luminance and a chromatic mix */
function put(img, i, Y, p) {
  const k = Y / LUM(p), o = i * 4;
  img.d[o] = l2s(k * p[0]); img.d[o + 1] = l2s(k * p[1]); img.d[o + 2] = l2s(k * p[2]);
  img.d[o + 3] = 255;
}

const STONE_P = [0.40, 0.35, 0.25];   // cool basalt: rw 0.40  bw 0.25  warmth 1.60
const HOT_P   = [0.62, 0.30, 0.08];   // molten:      rw 0.62  bw 0.08  warmth 7.75
const LAVA_P  = [0.70, 0.26, 0.04];
const STONE_Y = 0.020;                // the reference's own median stone Y is ~0.020
const LAVA_Y_S = 0.320;

/* the shore rim: a pool lights the stone it touches. Amplitude and length are
 * chosen to be COMPARABLE with the crack peaks, so the confusion matrix is a
 * real test and not a walkover. */
const SHORE_A = 3.0, SHORE_L = 7.0;

let rs = 20260818;
const rnd = () => (rs = (rs * 1664525 + 1013904223) >>> 0) / 4294967296;

function noiseField(w, h, sigmaCells) {
  const N = new Float64Array(w * h);
  const gw = Math.ceil(w / sigmaCells) + 2, gh = Math.ceil(h / sigmaCells) + 2;
  const g = new Float64Array(gw * gh);
  for (let i = 0; i < gw * gh; i++) g[i] = rnd() * 2 - 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = x / sigmaCells, fy = y / sigmaCells;
    const x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = g[y0 * gw + x0], b = g[y0 * gw + x0 + 1];
    const c = g[(y0 + 1) * gw + x0], d = g[(y0 + 1) * gw + x0 + 1];
    N[y * w + x] = (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
  }
  return N;
}

/** distance from a point to a segment */
function dSeg(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy;
  let t = L2 > 0 ? ((px - x0) * dx + (py - y0) * dy) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (x0 + t * dx), py - (y0 + t * dy));
}

/* ── SYN-C ───────────────────────────────────────────────────────────────── */
export function synCracks() {
  rs = 20260818;
  const w = 900, h = 620;
  const img = { w, h, d: new Uint8ClampedArray(w * h * 4) };
  /* three pools, left/right/bottom, leaving a wide stone mass in the middle */
  const pools = [
    { x0: 0, y0: 0, x1: 150, y1: h },
    { x0: 750, y0: 0, x1: w, y1: h },
    { x0: 260, y0: 500, x1: 640, y1: h },
  ];
  const inPool = (x, y) => pools.some((p) => x >= p.x0 && x < p.x1 && y >= p.y0 && y < p.y1);
  /* distance to the nearest pool, exactly, from the rectangles themselves */
  const dPool = (x, y) => Math.min(...pools.map((p) => {
    const dx = Math.max(p.x0 - x, 0, x - (p.x1 - 1));
    const dy = Math.max(p.y0 - y, 0, y - (p.y1 - 1));
    return Math.hypot(dx, dy);
  }));

  /* THE CRACKS. width in px x peak ratio, four of each, laid at distances from
   * the pools that span the whole stone mass so the confusion matrix is not
   * decided by one placement. */
  const WID = [1.5, 2.5, 4.0, 6.0];
  const RAT = [1.5, 2.5, 4.0, 8.0];
  const cracks = [];
  let k = 0;
  for (let iw = 0; iw < WID.length; iw++) for (let ir = 0; ir < RAT.length; ir++) {
    const col = k % 4, row = (k / 4) | 0; k++;
    const cx = 200 + col * 130 + 30, cy = 60 + row * 105;
    /* alternate orientation so no result can be an axis artefact */
    const ang = (k % 2 ? 0.28 : 1.32) + (k % 3) * 0.20;
    const L = 78;
    cracks.push({ x0: cx - Math.cos(ang) * L / 2, y0: cy - Math.sin(ang) * L / 2,
                  x1: cx + Math.cos(ang) * L / 2, y1: cy + Math.sin(ang) * L / 2,
                  w: WID[iw], ratio: RAT[ir] });
  }
  /* THE DARK SEAMS — the same geometry, ratio < 1. Their count sets the true
   * glow fraction: 16 bright and 16 dark of identical length => 0.500. */
  const darks = cracks.map((c, i) => ({ ...c, ratio: 1 / RAT[i % RAT.length], y0: c.y0 + 52, y1: c.y1 + 52 }))
    .filter((c) => c.y1 < 470 && c.y0 < 470);

  const mott = noiseField(w, h, 40);
  const grain = noiseField(w, h, 2.2);
  const trueCrack = new Uint8Array(w * h), trueDark = new Uint8Array(w * h);
  const trueShore = new Uint8Array(w * h), poolMask = new Uint8Array(w * h);

  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (inPool(x, y)) {
      poolMask[i] = 1;
      put(img, i, LAVA_Y_S * (1 + 0.10 * mott[i]), LAVA_P);
      continue;
    }
    const d = dPool(x, y);
    let Y = STONE_Y * (1 + 0.22 * mott[i] + 0.07 * grain[i]);
    let p = STONE_P.slice();
    /* the shore rim */
    const sh = SHORE_A * Math.exp(-d / SHORE_L);
    if (sh > 0.02) {
      const mixS = Math.min(0.85, sh / (1 + sh));
      Y *= (1 + sh);
      p = p.map((v, j) => v * (1 - mixS) + HOT_P[j] * mixS);
      if (d <= 2.5 * SHORE_L) trueShore[i] = 1;
    }
    /* the cracks */
    let gmax = 0, rmax = 1;
    for (const c of cracks) {
      const dd = dSeg(x, y, c.x0, c.y0, c.x1, c.y1);
      const g = Math.exp(-4 * Math.LN2 * (dd / c.w) * (dd / c.w));
      if (g > gmax) { gmax = g; rmax = c.ratio; }
      if (dd <= 1.6) trueCrack[i] = 1;
    }
    if (gmax > 0.004) {
      Y *= (1 + (rmax - 1) * gmax);
      const mixC = Math.min(0.9, gmax * 0.95);
      p = p.map((v, j) => v * (1 - mixC) + HOT_P[j] * mixC);
    }
    let dmax = 0, drat = 1;
    for (const c of darks) {
      const dd = dSeg(x, y, c.x0, c.y0, c.x1, c.y1);
      const g = Math.exp(-4 * Math.LN2 * (dd / c.w) * (dd / c.w));
      if (g > dmax) { dmax = g; drat = c.ratio; }
      if (dd <= 1.6) trueDark[i] = 1;
    }
    if (dmax > 0.004) Y *= (1 + (drat - 1) * dmax);
    put(img, i, Math.max(1e-4, Y), p);
  }
  return { img, cracks, darks, poolMask, trueCrack, trueDark, trueShore,
           dPoolFn: dPool, WID, RAT, SHORE_A, SHORE_L };
}

/* ── SYN-U ───────────────────────────────────────────────────────────────── */
/** Horizontal lava stripes leaving stone bands of two KNOWN widths. The true
 *  coordinate of a pixel in a band of width W whose nearest edge is d away is
 *  u_true = d / (W/2) — exactly what bandCoord must return, in both bands. */
export function synBands() {
  rs = 991;
  const w = 420, h = 700;
  const img = { w, h, d: new Uint8ClampedArray(w * h * 4) };
  const LAVA_W = 26;
  const BANDS = [30, 70, 30, 70, 46];
  const rows = [];
  let y = 40;
  for (const bwid of BANDS) { rows.push({ y0: y, y1: y + bwid, w: bwid }); y += bwid + LAVA_W; }
  const poolMask = new Uint8Array(w * h);
  const uTrue = new Float32Array(w * h).fill(NaN);
  const mott = noiseField(w, h, 30);
  for (let yy = 0; yy < h; yy++) {
    const band = rows.find((r) => yy >= r.y0 && yy < r.y1);
    for (let x = 0; x < w; x++) {
      const i = yy * w + x;
      if (!band) { poolMask[i] = 1; put(img, i, LAVA_Y_S, LAVA_P); continue; }
      const d = Math.min(yy - band.y0 + 0.5, band.y1 - yy - 0.5);
      uTrue[i] = Math.min(1, d / (band.w / 2));
      put(img, i, STONE_Y * (1 + 0.2 * mott[i]), STONE_P);
    }
  }
  return { img, poolMask, uTrue, rows, LAVA_W };
}
