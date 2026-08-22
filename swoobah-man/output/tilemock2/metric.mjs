/* metric.mjs — THE instrument. One file, imported by both the reference bar and
 * the tile measurement, so "same instrument on both" is a property of the call
 * graph and not a claim in a report.
 *
 * ⚠ THE "50 px/tile" IN THE LINE ABOVE WAS RETIRED ON 2026-08-22. See PXT below.
 * Everything here operates on an image whose tile size the CALLER states or the
 * ruler DERIVES — nothing here knows a tile size on its own any more.
 */
import { lumB, hsv, s2l, isLavaPx, median, quant, meanOf } from './lib2.mjs';

/* ── THE RULER OF RECORD, DERIVED ───────────────────────────────────────────
 * This module is imported by both the reference bar and the tile measurement,
 * so whatever it calls "the tile size" becomes the tile size of the whole round.
 * It is now a DERIVATION, taken from the camera/lattice solve of the board being
 * measured. RULER SWEEP, 2026-08-22 — output/ruler/RULER.json. */
export { tilePxOf, requireTilePx, refCellPx, ourCellPx, renderTilePx, RETIRED }
  from '../ruler/ruler.mjs';

/* ── ✗ STRUCK 2026-08-22 — RETIRED, NOT DELETED ─────────────────────────────
 *      export const PXT = 50;      // px per tile, the reference's own scale
 *
 * IT WAS NEVER THE REFERENCE'S OWN SCALE. The reference is a pitched photograph
 * and its px/cell is 21.17 at y=120 rising to 28.19 at y=630 — it is not one
 * number at all (output/stonescale/STONESCALE.json ruler.ref.pxPerCell, measured
 * by output/stonescale/ssfit.mjs). 50 was only ever true of OUR board at OUR
 * camera, and only as a RENDER TARGET.
 *
 * This constant had NO derivation site. The trail behind it ends at an ASSUMED
 * 46 px (output/tilemock/refscale.mjs:4-5) and a say() string ASSERTING 50
 * (output/tilemock2/refbar.mjs:35). It inverted a recorded stone-size verdict
 * and stood for months — output/stonescale/CONTRADICTION.txt:84,:169.
 *
 * IT IS KEPT EXPORTED ON PURPOSE. output/ruler/_control-scale.mjs runs its
 * must-fail arm through this very export; if it were deleted the control would
 * lose the ability to demonstrate that it can see the defect. Do not read it as
 * a tile size. Anything that needs one calls tilePxOf / ourCellPx / refCellPx /
 * renderTilePx above. */
export const PXT = 50;              // ✗ RETIRED 2026-08-22 — see the block above

/* ── masks ──────────────────────────────────────────────────────────────── */

/** warm mask (lava OR dot), then split into pool lava vs dot by component size */
export function masks(img) {
  const n = img.w * img.h;
  const warm = new Uint8Array(n);
  const Y = new Float64Array(n);
  const R = new Float64Array(n), B = new Float64Array(n), rw = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4, r = img.d[o], g = img.d[o + 1], b = img.d[o + 2];
    Y[i] = lumB(r, g, b);
    const lr = s2l(r), lg = s2l(g), lb = s2l(b);
    R[i] = lr; B[i] = lb;
    /* WARMTH = the r chromaticity coordinate, linear R/(R+G+B). Bounded in
     * [0,1]. The pre-registered R/B blows up on this reference because linear
     * blue in cool shadowed basalt is ~0.002, so the ratio reached 37 and its
     * mean was governed by a handful of pixels. See PREREG amendment 2. */
    rw[i] = (lr + lg + lb) > 1e-9 ? lr / (lr + lg + lb) : 0;
    warm[i] = isLavaPx(r, g, b) ? 1 : 0;
  }
  const { lab, sizes } = cc(warm, img.w, img.h);
  const pool = new Uint8Array(n), dot = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (!warm[i]) continue;
    if (sizes[lab[i]] > 400) pool[i] = 1; else dot[i] = 1;
  }
  return { warm, pool, dot, Y, R, B, rw };
}

/** 4-connected component labelling of a binary mask */
export function cc(mask, w, h) {
  const lab = new Int32Array(w * h).fill(-1);
  const sizes = [];
  const stack = new Int32Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || lab[s] >= 0) continue;
    const id = sizes.length; let sz = 0, sp = 0;
    stack[sp++] = s; lab[s] = id;
    while (sp) {
      const p = stack[--sp]; sz++;
      const x = p % w, y = (p / w) | 0;
      if (x > 0 && mask[p - 1] && lab[p - 1] < 0) { lab[p - 1] = id; stack[sp++] = p - 1; }
      if (x < w - 1 && mask[p + 1] && lab[p + 1] < 0) { lab[p + 1] = id; stack[sp++] = p + 1; }
      if (y > 0 && mask[p - w] && lab[p - w] < 0) { lab[p - w] = id; stack[sp++] = p - w; }
      if (y < h - 1 && mask[p + w] && lab[p + w] < 0) { lab[p + w] = id; stack[sp++] = p + w; }
    }
    sizes.push(sz);
  }
  return { lab, sizes };
}

/** exact squared Euclidean distance transform (Felzenszwalb & Huttenlocher) */
export function edt(mask, w, h) {
  const INF = 1e20;
  const f = new Float64Array(Math.max(w, h));
  const dd = new Float64Array(Math.max(w, h));
  const v = new Int32Array(Math.max(w, h));
  const z = new Float64Array(Math.max(w, h) + 1);
  const D = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) D[i] = mask[i] ? 0 : INF;
  const pass = (get, set, n) => {
    for (let i = 0; i < n; i++) f[i] = get(i);
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s;
      for (;;) {
        s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
        if (s <= z[k]) k--; else break;
      }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      dd[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
    for (let i = 0; i < n; i++) set(i, dd[i]);
  };
  for (let x = 0; x < w; x++) pass((i) => D[i * w + x], (i, val) => { D[i * w + x] = val; }, h);
  for (let y = 0; y < h; y++) pass((i) => D[y * w + i], (i, val) => { D[y * w + i] = val; }, w);
  const out = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = Math.sqrt(D[i]);
  return out;
}

/* ── GAP 1 — per-stone shading ──────────────────────────────────────────── */

const CRACK_R = 6;           // box radius, px at 50 px/tile
const MIN_AREA = 120, MAX_AREA = 12000;
/* watershed seeding — tuned on the REFERENCE ONLY, by eye, against
 * REF-AUDIT-OUTLINE-*.png, before the tile existed. */
export const SEG = { sigma: 1.2, lmR: 5, k: 1.02, minSeed: 8 };
void CRACK_R;

/** box mean of Y over stone pixels only (cracks are relative to their own stone) */
function localMean(Y, valid, w, h, r) {
  const S = new Float64Array((w + 1) * (h + 1));
  const N = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = (y + 1) * (w + 1) + (x + 1);
    S[o] = (valid[i] ? Y[i] : 0) + S[o - 1] + S[o - (w + 1)] - S[o - (w + 1) - 1];
    N[o] = (valid[i] ? 1 : 0) + N[o - 1] + N[o - (w + 1)] - N[o - (w + 1) - 1];
  }
  const out = new Float64Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(w - 1, x + r);
    const y0 = Math.max(0, y - r), y1 = Math.min(h - 1, y + r);
    const a = (y1 + 1) * (w + 1) + (x1 + 1), b = y0 * (w + 1) + (x1 + 1);
    const c = (y1 + 1) * (w + 1) + x0, d = y0 * (w + 1) + x0;
    const s = S[a] - S[b] - S[c] + S[d], n = N[a] - N[b] - N[c] + N[d];
    out[y * w + x] = n > 0 ? s / n : 0;
  }
  return out;
}

/** separable gaussian blur of Y over stone pixels only */
function blurStone(Y, stone, w, h, sigma) {
  const r = Math.max(1, Math.ceil(sigma * 3));
  const k = new Float64Array(2 * r + 1);
  let ks = 0;
  for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma)); ks += k[i + r]; }
  for (let i = 0; i < k.length; i++) k[i] /= ks;
  const t = new Float64Array(w * h), tn = new Float64Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, sn = 0;
    for (let i = -r; i <= r; i++) {
      const xx = x + i; if (xx < 0 || xx >= w) continue;
      const p = y * w + xx; if (!stone[p]) continue;
      s += Y[p] * k[i + r]; sn += k[i + r];
    }
    t[y * w + x] = s; tn[y * w + x] = sn;
  }
  const o = new Float64Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, sn = 0;
    for (let i = -r; i <= r; i++) {
      const yy = y + i; if (yy < 0 || yy >= h) continue;
      const p = yy * w + x; if (tn[p] <= 0) continue;
      s += t[p] * k[i + r]; sn += tn[p] * k[i + r];
    }
    o[y * w + x] = sn > 0 ? s / sn : 0;
  }
  return o;
}

/** binary max-heap on a float key, storing int payloads */
class Heap {
  constructor(cap) { this.k = new Float64Array(cap); this.v = new Int32Array(cap); this.n = 0; }
  push(key, val) {
    let i = this.n++;
    if (i >= this.k.length) {
      const nk = new Float64Array(this.k.length * 2), nv = new Int32Array(this.v.length * 2);
      nk.set(this.k); nv.set(this.v); this.k = nk; this.v = nv;
    }
    this.k[i] = key; this.v[i] = val;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.k[p] >= this.k[i]) break;
      [this.k[p], this.k[i]] = [this.k[i], this.k[p]];
      [this.v[p], this.v[i]] = [this.v[i], this.v[p]];
      i = p;
    }
  }
  pop() {
    const top = this.v[0];
    this.n--;
    if (this.n > 0) {
      this.k[0] = this.k[this.n]; this.v[0] = this.v[this.n];
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < this.n && this.k[l] > this.k[m]) m = l;
        if (r < this.n && this.k[r] > this.k[m]) m = r;
        if (m === i) break;
        [this.k[m], this.k[i]] = [this.k[i], this.k[m]];
        [this.v[m], this.v[i]] = [this.v[i], this.v[m]];
        i = m;
      }
    }
    return top;
  }
}

/** Segment cobbles by MARKER WATERSHED.
 *  Thresholding the grout and flood-filling what is left does not work on this
 *  reference: one leak in one crack merges the whole causeway network into a
 *  single component. Instead: seed on each cobble's own crown (brighter than
 *  its neighbourhood), then flood downhill from brightest to darkest so the
 *  region boundaries settle in the dark grout by construction. Each region is
 *  then eroded 2 px so the grout itself is not counted as the stone's shadow.
 *
 * ── seedM / floodM — THE PRE-GLOW SEAM (added 2026-08-20) ──────────────────
 *
 * THE DEFECT THIS CLOSES, diagnosed in output/stones/FIXPOP/FIXPOP.txt and NOT
 * re-derived here. Both of this segmenter's load-bearing assumptions are
 * assumptions about the GROUT, and a lit seam breaks both:
 *
 *   (1) SEEDING assumes a cobble's crown is the only thing above its own local
 *       mean. A lit seam is above its local mean too, so the seam joins the
 *       crowns it touches into ONE seed component — the seed count falls
 *       4820 -> 2785 (-42%) on a stone mask that moved by 0.15%.
 *   (2) FLOODING assumes the boundary between two labels settles in the DARK
 *       grout "by construction". On a lit board the grout is the BRIGHT part,
 *       so the heap pops it first and one label races along the seam into its
 *       neighbour's body.
 *
 * The merged bodies are then deleted downstream by the compactness cut and the
 * 12000-px ceiling, so the counted population falls 1135 -> 488 and the
 * survivors are the low-lift residue. NEITHER the cut nor the ceiling is the
 * cause and neither is touched here.
 *
 * THE FIX IS A SOURCE, NOT A HEURISTIC. A stone is a GEOMETRIC object and the
 * crack term is a LIGHTING term — it does not move a stone (FIXPOP measured the
 * stone mask unchanged to 0.15%). So the partition is derived from the PRE-GLOW
 * field, which the renderer knows exactly (`V.RECESS.crackA(0)`), and the
 * statistics are then read off the LIT image over that partition. There is no
 * "what is a lit seam" classifier to tune, and therefore nothing to tune it on.
 *
 *   seedM   the masks the SEEDS and the seeding domain come from.
 *   floodM  the masks the FLOOD descends. Defaults to seedM, which is what a
 *           caller wants: (2) above is as real as (1), and a partition seeded
 *           correctly but flooded on a lit board still has its boundaries
 *           dragged along the seams. Passing floodM = M explicitly is the
 *           SEEDS-ONLY variant, kept so that choice can be MEASURED rather than
 *           argued (see output/stones/SEEDFIX/).
 *
 * THE DEFAULT IS A STRICT NO-OP. seedM = null gives SM = M and FM = SM, so the
 * two branches below collapse to the exact expressions this function had before
 * the parameters existed — the same single blurStone call, the same `stone`,
 * the same `Yb`. Every existing caller passes three arguments (depth.mjs,
 * basegrad.mjs, fixpop.mjs, recon.mjs, stones.mjs, gap1split.mjs, refdiag.mjs,
 * measureAll below), so no published number moves. That is not asserted: the
 * pre-edit file is kept verbatim at output/stones/SEEDFIX/metric-8777e45.mjs
 * and the two are run side by side on the crack-OFF board, the crack-ON board
 * and the reference photograph, comparing `lab`, `keep`, `nSeed` and every
 * downstream statistic exactly.
 */
export function cobbles(img, M, roiMask, seedM = null, floodM = null) {
  const w = img.w, h = img.h, n = w * h;
  const SM = seedM || M;
  const FM = floodM || SM;
  const stoneS = new Uint8Array(n);
  for (let i = 0; i < n; i++) stoneS[i] = SM.warm[i] ? 0 : 1;
  const YbS = blurStone(SM.Y, stoneS, w, h, SEG.sigma);
  const lm = localMean(YbS, stoneS, w, h, SEG.lmR);
  const seed = new Uint8Array(n);
  for (let i = 0; i < n; i++) seed[i] = stoneS[i] && YbS[i] > SEG.k * lm[i] ? 1 : 0;
  let stone = stoneS, Yb = YbS;
  if (FM !== SM) {
    stone = new Uint8Array(n);
    for (let i = 0; i < n; i++) stone[i] = FM.warm[i] ? 0 : 1;
    Yb = blurStone(FM.Y, stone, w, h, SEG.sigma);
  }
  const S = cc(seed, w, h);
  const lab = new Int32Array(n).fill(-1);
  const heap = new Heap(1 << 18);
  let nlab = 0;
  const remap = new Int32Array(S.sizes.length).fill(-1);
  for (let id = 0; id < S.sizes.length; id++) if (S.sizes[id] >= SEG.minSeed) remap[id] = nlab++;
  for (let i = 0; i < n; i++) {
    if (S.lab[i] < 0 || remap[S.lab[i]] < 0) continue;
    lab[i] = remap[S.lab[i]];
    heap.push(Yb[i], i);
  }
  while (heap.n) {
    const p = heap.pop(), L = lab[p], x = p % w, y = (p / w) | 0;
    const tryN = (q) => {
      if (lab[q] >= 0 || !stone[q]) return;
      lab[q] = L; heap.push(Yb[q], q);
    };
    if (x > 0) tryN(p - 1);
    if (x < w - 1) tryN(p + 1);
    if (y > 0) tryN(p - w);
    if (y < h - 1) tryN(p + w);
  }
  /* erode each region by 2 px */
  const keep = new Uint8Array(n);
  for (let i = 0; i < n; i++) keep[i] = lab[i] >= 0 ? 1 : 0;
  for (let pass = 0; pass < 2; pass++) {
    const nk = new Uint8Array(keep);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!keep[i]) continue;
      const L = lab[i];
      const bad = (q) => q < 0 || q >= n || !keep[q] || lab[q] !== L;
      if (bad(x > 0 ? i - 1 : -1) || bad(x < w - 1 ? i + 1 : -1) ||
          bad(y > 0 ? i - w : -1) || bad(y < h - 1 ? i + w : -1)) nk[i] = 0;
    }
    keep.set(nk);
  }
  const buckets = new Map(), outside = new Set();
  for (let i = 0; i < n; i++) {
    if (lab[i] < 0) continue;
    if (!roiMask[i]) { outside.add(lab[i]); continue; }
    if (!keep[i]) continue;
    let a = buckets.get(lab[i]);
    if (!a) { a = []; buckets.set(lab[i], a); }
    a.push(i);
  }
  const comps = [];
  for (const [id, px] of buckets) {
    if (outside.has(id)) continue;                    // clipped by the ROI edge
    if (px.length < MIN_AREA || px.length > MAX_AREA) continue;
    comps.push({ id, px, area: px.length });
  }
  return { comps, lab, keep, nSeed: nlab };
}

/** per-cobble least-squares luminance gradient -> a light direction estimate */
export function lightAxis(img, C, M) {
  const w = img.w;
  let sx = 0, sy = 0, nn = 0;
  const dirs = [];
  for (const c of C.comps) {
    let mx = 0, my = 0;
    for (const p of c.px) { mx += p % w; my += (p / w) | 0; }
    mx /= c.px.length; my /= c.px.length;
    let Sxx = 0, Sxy = 0, Syy = 0, Sxz = 0, Syz = 0;
    for (const p of c.px) {
      const dx = (p % w) - mx, dy = ((p / w) | 0) - my, dz = M.Y[p];
      Sxx += dx * dx; Sxy += dx * dy; Syy += dy * dy; Sxz += dx * dz; Syz += dy * dz;
    }
    const det = Sxx * Syy - Sxy * Sxy;
    if (Math.abs(det) < 1e-9) continue;
    const a = (Sxz * Syy - Syz * Sxy) / det, b = (Syz * Sxx - Sxz * Sxy) / det;
    const m = Math.hypot(a, b);
    if (m < 1e-12) continue;
    dirs.push([a / m, b / m]);
    sx += a / m; sy += b / m; nn++;
  }
  const m = Math.hypot(sx, sy);
  return { L: m > 1e-9 ? [sx / m, sy / m] : [0, -1], R: nn ? m / nn : 0, n: nn, dirs };
}

const FRAC = 0.35;   // top / bottom share of a cobble's pixels along L

/** lit/shadow ratio per cobble along a FIXED axis L */
export function shadingRatios(img, C, M, L) {
  const w = img.w;
  const out = [];
  for (const c of C.comps) {
    const t = c.px.map((p) => ({ t: (p % w) * L[0] + (((p / w) | 0)) * L[1], y: M.Y[p] }));
    t.sort((a, b) => a.t - b.t);
    const k = Math.max(4, Math.floor(t.length * FRAC));
    let lo = 0, hi = 0;
    for (let i = 0; i < k; i++) lo += t[i].y;
    for (let i = t.length - k; i < t.length; i++) hi += t[i].y;
    lo /= k; hi /= k;
    if (lo <= 0) continue;
    out.push({ ratio: hi / lo, area: c.area, lit: hi, shadow: lo });
  }
  return out;
}

/* ── GAP 3 — spill ──────────────────────────────────────────────────────── */

export const NEAR = [1, 8], FAR = 18;

export function spillCurve(img, M, roiMask) {
  const w = img.w, h = img.h;
  const dLava = edt(M.pool, w, h);
  const dDot = edt(M.dot, w, h);
  const bins = [];
  const BW = 2;
  for (let b = 0; b < 15; b++) bins.push({ lo: b * BW, hi: (b + 1) * BW, Y: [], W: [] });
  let nearY = [], farY = [], nearW = [], farW = [];
  for (let i = 0; i < w * h; i++) {
    if (!roiMask[i]) continue;
    if (M.warm[i]) continue;                       // stone only
    if (dDot[i] < 8) continue;                     // dot halo excluded
    const d = dLava[i];
    if (d < 1 || d > 60) continue;
    const warmth = M.rw[i];
    const b = Math.min(bins.length - 1, Math.floor(d / BW));
    bins[b].Y.push(M.Y[i]); bins[b].W.push(warmth);
    if (d >= NEAR[0] && d < NEAR[1]) { nearY.push(M.Y[i]); nearW.push(warmth); }
    if (d >= FAR) { farY.push(M.Y[i]); farW.push(warmth); }
  }
  const S_Y = meanOf(nearY) / meanOf(farY);
  const S_W = meanOf(nearW) / meanOf(farW);
  return {
    bins: bins.map((b) => ({ lo: b.lo, hi: b.hi, n: b.Y.length, Y: meanOf(b.Y), W: meanOf(b.W) })),
    S_Y, S_W, nNear: nearY.length, nFar: farY.length,
    farY: meanOf(farY), nearYm: meanOf(nearY), farW: meanOf(farW), nearWm: meanOf(nearW),
  };
}

/* ── area fractions ─────────────────────────────────────────────────────── */
export function areaFractions(img, M, roiMask) {
  let n = 0, warm = 0, pool = 0, dot = 0;
  for (let i = 0; i < img.w * img.h; i++) {
    if (!roiMask[i]) continue;
    n++;
    if (M.warm[i]) warm++;
    if (M.pool[i]) pool++;
    if (M.dot[i]) dot++;
  }
  return { n, warm: warm / n, pool: pool / n, dot: dot / n };
}

/* ── ONE entry point, called by refbar.mjs, control.mjs and tilemeasure.mjs ── */
export function measureAll(img, roiMask, fixedL) {
  const w = img.w, h = img.h;
  const M = masks(img);
  const C = cobbles(img, M, roiMask);
  const LA = lightAxis(img, C, M);
  const L = fixedL || LA.L;
  const dPool = edt(M.pool, w, h);
  const gradAway = (p) => {
    const x = p % w, y = (p / w) | 0;
    const gx = dPool[y * w + Math.min(w - 1, x + 1)] - dPool[y * w + Math.max(0, x - 1)];
    const gy = dPool[Math.min(h - 1, y + 1) * w + x] - dPool[Math.max(0, y - 1) * w + x];
    const m = Math.hypot(gx, gy);
    return m > 1e-9 ? [gx / m, gy / m] : [0, -1];
  };
  const ratioAlong = (c, A) => {
    const t = c.px.map((p) => ({ t: (p % w) * A[0] + (((p / w) | 0)) * A[1], y: M.Y[p] }));
    t.sort((a, b) => a.t - b.t);
    const k = Math.max(4, Math.floor(t.length * FRAC));
    let lo = 0, hi = 0;
    for (let i = 0; i < k; i++) lo += t[i].y;
    for (let i = t.length - k; i < t.length; i++) hi += t[i].y;
    return (hi / k) / (lo / k);
  };
  let rng = 12345;
  const rnd = () => (rng = (rng * 1664525 + 1013904223) >>> 0) / 4294967296;
  const fixed = [], toward = [], rand = [], fit = [], areas = [];
  for (const c of C.comps) {
    let mx = 0, my = 0;
    for (const p of c.px) { mx += p % w; my += (p / w) | 0; }
    mx /= c.px.length; my /= c.px.length;
    let Sxx = 0, Sxy = 0, Syy = 0, Sxz = 0, Syz = 0;
    for (const p of c.px) {
      const dx = (p % w) - mx, dy = ((p / w) | 0) - my, dz = M.Y[p];
      Sxx += dx * dx; Sxy += dx * dy; Syy += dy * dy; Sxz += dx * dz; Syz += dy * dz;
    }
    const det = Sxx * Syy - Sxy * Sxy; if (Math.abs(det) < 1e-9) continue;
    const a = (Sxz * Syy - Syz * Sxy) / det, b = (Syz * Sxx - Sxz * Sxy) / det;
    const m = Math.hypot(a, b); if (m < 1e-12) continue;
    const away = gradAway(((my | 0) * w + (mx | 0)));
    const ang = rnd() * 6.2831853;
    fixed.push(ratioAlong(c, L));
    toward.push(ratioAlong(c, [-away[0], -away[1]]));
    rand.push(ratioAlong(c, [Math.cos(ang), Math.sin(ang)]));
    fit.push(ratioAlong(c, [a / m, b / m]));
    areas.push(c.area);
  }
  /* neighbour step, off the UN-eroded labels */
  const live = new Set(C.comps.map((c) => c.id));
  const meanY = new Map();
  for (const c of C.comps) { let s = 0; for (const p of c.px) s += M.Y[p]; meanY.set(c.id, s / c.px.length); }
  const seen = new Set(), steps = [];
  for (let p = 0; p < w * h; p++) {
    const id = C.lab[p];
    if (id < 0 || !live.has(id)) continue;
    for (const q of [p + 1, p + w]) {
      if (q >= w * h) continue;
      const j = C.lab[q];
      if (j < 0 || j === id || !live.has(j)) continue;
      const key = id < j ? `${id},${j}` : `${j},${id}`;
      if (seen.has(key)) continue; seen.add(key);
      steps.push(Math.abs(Math.log(meanY.get(id) / meanY.get(j))));
    }
  }
  const SP = spillCurve(img, M, roiMask);
  const A = areaFractions(img, M, roiMask);
  return {
    M, C, LA, L,
    gap1: {
      n: fixed.length,
      fixedMed: median(fixed), fixedP25: quant(fixed, 0.25), fixedP75: quant(fixed, 0.75),
      fixedP90: quant(fixed, 0.9), fixedP10: quant(fixed, 0.1),
      flat: fixed.filter((v) => v < 1.10).length / (fixed.length || 1),
      towardMed: median(toward), randMed: median(rand), fitMed: median(fit),
      fitP75: quant(fit, 0.75), randP75: quant(rand, 0.75),
      stepMed: median(steps), stepP90: quant(steps, 0.9), stepN: steps.length,
      areaMed: median(areas), areaP10: quant(areas, 0.1), areaP90: quant(areas, 0.9),
      hist: (() => { const H = new Array(12).fill(0); for (const v of fixed) H[Math.min(11, Math.max(0, Math.floor((v - 1) / 0.1)))]++; return H; })(),
      fixedAll: fixed,
    },
    gap3: SP, area: A,
  };
}

export { median, quant, meanOf, hsv };
