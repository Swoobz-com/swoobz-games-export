/* depth.mjs — JOB 2, THE DEPTH GRADE, MEASUREMENT HALF.
 *
 *   node output/depthgrade/depth.mjs            (dev server on 5711, closed in a finally)
 *
 * WHAT THIS IS
 *   The reference's and our board's median stone luminance, local contrast,
 *   saturation and apparent sharpness AS A FUNCTION OF DEPTH, measured by ONE
 *   function on both subjects, plus the transfer function the implementation half
 *   will consume. It writes NOTHING outside output/depthgrade/ and does not touch
 *   js/ or any gate.
 *
 * METHOD AND THRESHOLDS ARE IN PREREG-DEPTHGRADE.txt, WRITTEN BEFORE THIS FILE RAN,
 * INCLUDING ITS AMENDMENT 1. Read that first. The short form:
 *
 *   THE DEPTH COORDINATE IS RULER-FREE. w(y) = the local COLUMN WIDTH in px;
 *   d(y) = (ln w(y) - ln w_far) / (ln w_near - ln w_far). Built from RATIOS of w
 *   only, so px-per-tile — which output/stones/STONES.txt proves is NOT recoverable
 *   from the reference — never enters it. On our board w is EXACT (the projection
 *   hands it back per row). On the reference it is measured from its own BEADS by
 *   output/pitch/lattice.mjs's bandWidth, and that instrument is proved able to see
 *   by two synthetic lattices with a KNOWN width ratio (controls D0a / D0b).
 *
 *   THE LENGTH UNIT IS THE BOARD ITSELF: every window, radius and lag is in column
 *   widths w(y) and row pitches p(y), both measured from the beads by the same code
 *   on both subjects. A board-space disc is therefore an ELLIPSE in px with
 *   semi-axes (0.5 w, 0.5 p), which is what makes "local contrast" the same physical
 *   thing on a 1280x720 photograph and a 1131x1989 device buffer.
 *
 * SEGMENTATION is imported, never re-implemented: output/tilemock2/metric.mjs's
 * `cobbles` (SEG sigma 1.2, lmR 5, k 1.02, minSeed 8) and `masks`. The region-level
 * LAVA REJECTION rule below is copied from output/stones/stones.mjs verbatim
 * (median Y >= LAVA_Y or median r-chroma >= 0.85); stones.mjs is a top-level script
 * that opens a browser on import so it cannot be imported — the rule is duplicated
 * deliberately and identically, and runs on BOTH subjects through this one function.
 * `synth` is likewise copied from output/pitch/measure.mjs, same reason.
 *
 * IO is output/pitch/grab.mjs, the round's one IO path.
 */
import { serveRepo, launch, grabOurs, grabRef, savePng } from '../pitch/grab.mjs';
import { measureLattice, bandWidth, rollSlope } from '../pitch/lattice.mjs';
import { masks, cobbles, edt, cc } from '../tilemock2/metric.mjs';
import { median, quant, s2l, boxDown, blank, blit, label, LAVA_Y } from '../tilemock2/lib2.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..', '..');
mkdirSync(HERE, { recursive: true });
const PORT = 5711;

/* ── every constant of the prereg, in one place ───────────────────────────── */
const NB          = 6;      // depth bins
const NBX         = 6;      // cross-axis bins (the N2 null)
const MIN_BAND_N  = 7;      // beads a band needs before its column width is used
const DOT_EXCL    = 0.20;   // row pitches; bead bloom kept out of "stone"
const CONTRAST_R  = 0.50;   // board-space disc radius, in w and p
const H1_FRAC     = 0.15;   // acutance short lag, in column widths
const H2_FRAC     = 0.60;   // acutance long  lag, in column widths
const H_FLOOR_PX  = 1.5;    // below this the short lag is under the sampling floor
const LAVA_BAND   = [0.30, 0.80];  // board units from lava, for the confound control
const BLUR_SIG    = 0.10;   // board units, the INSERTED blur of control N3
const MIN_PX_BIN  = 2000;   // a bin thinner than this carries no median
const MIN_ST_BIN  = 12;
const N_SAMP      = 1800;   // contrast/acutance samples per bin
const N_SAMP_NULL = 900;
const N_PERM      = 2000;   // O3 permutations
const REJ_RW      = 0.85;   // stones.mjs's region-level lava rejection
const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };
const OPT_REF  = { thr: 0.26, ringRatio: 0.16, minArea: 8, maxArea: 4000, depths: [0, 0.5, 1] };
const OPT_OURS = { thr: 0.20, ringRatio: 0.16, minArea: 8, maxArea: 4000, depths: [0, 0.5, 1] };
const OPT_SYN  = { thr: 0.30, ringRatio: 0.25, minArea: 8, maxArea: 4000, depths: [0, 0.5, 1] };
const SYN_KX   = 1.4405;    // the reference's own published operating point

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };
const f = (v, n = 2) => (Number.isFinite(v) ? v.toFixed(n) : '  -  ');
const pad = (s, n) => String(s).padStart(n);

let rngS = 20260818;
const rnd = () => (rngS = (rngS * 1664525 + 1013904223) >>> 0) / 4294967296;

/* ══════════════════════════════════════════════════════════════════════════
 * THE LADDER — isotonic on the SAMPLES THEMSELVES, so the two ends survive
 * ═════════════════════════════════════════════════════════════════════════ */
/** A monotone profile through scattered (y, v) samples. Local LINEAR regression in
 *  (y, ln v) first (noise), then PAVA isotonic regression (a projection of a plane
 *  forces monotone scale, so this costs no generality), then linear interpolation
 *  BETWEEN THE SAMPLE POINTS.
 *
 *  TWO DEFECTS OF EARLIER VERSIONS, BOTH CAUGHT BY THE SYNTHETIC CONTROL AND BOTH
 *  IN THE SAME DIRECTION — they made the measured ratio SMALLER than the truth:
 *    v1 interpolated between KNOT CENTRES, so the first and last knot became the
 *       ends and the extremes were thrown away: a reference whose bands read
 *       19.61 -> 28.24 px came back as 20.80 -> 26.89, i.e. 1.4401 read as 1.2931.
 *    v2 smoothed with a local MEDIAN, which is biased at an endpoint because the
 *       window there is one-sided: the far end's window holds only WIDER samples
 *       and the near end's only NARROWER ones, so the ratio is compressed. Handed
 *       a synthetic lattice built at 1.4405 it returned 1.3643.
 *  A local LINEAR fit is unbiased at an endpoint for any locally linear trend,
 *  which is why it is what runs. The control is what found both. */
function ladder(samples, win = 0.30) {
  const S = samples.filter((s) => Number.isFinite(s.y) && Number.isFinite(s.v) && s.v > 0)
                   .sort((a, b) => a.y - b.y);
  const n = S.length;
  if (!n) return null;
  const ys = S.map((s) => s.y);
  const span = ys[n - 1] - ys[0] || 1;
  const sm = S.map((s) => {
    const sel = S.filter((q) => Math.abs(q.y - s.y) <= win * span);
    if (sel.length < 3) return s.v;
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const q of sel) { const x = q.y - s.y, l = Math.log(q.v); sx += x; sy += l; sxx += x * x; sxy += x * l; }
    const m = sel.length, den = m * sxx - sx * sx;
    if (Math.abs(den) < 1e-12) return s.v;
    const b = (m * sxy - sx * sy) / den, a = (sy - b * sx) / m;
    return Math.exp(a);        // the fit AT this sample's own y (x = 0)
  });
  const sv = [], sw = [], sc = [];
  for (let i = 0; i < n; i++) {
    let v = sm[i], ww = 1, c = 1;
    while (sv.length && sv[sv.length - 1] > v) {
      const pv = sv.pop(), pw = sw.pop(), pc = sc.pop();
      v = (pv * pw + v * ww) / (pw + ww); ww += pw; c += pc;
    }
    sv.push(v); sw.push(ww); sc.push(c);
  }
  const iso = [];
  for (let k = 0; k < sv.length; k++) for (let j = 0; j < sc[k]; j++) iso.push(sv[k]);
  const at = (y) => {
    if (y <= ys[0]) return iso[0];
    if (y >= ys[n - 1]) return iso[n - 1];
    let k = 0;
    while (k < n - 2 && ys[k + 1] < y) k++;
    const t = (y - ys[k]) / (ys[k + 1] - ys[k] || 1);
    return iso[k] + (iso[k + 1] - iso[k]) * t;
  };
  return { at, ys, iso, raw: S, n, yLo: ys[0], yHi: ys[n - 1], K: iso[n - 1] / iso[0] };
}
const depthOf = (L, yLo, yHi) => {
  const a = Math.log(L.at(yLo)), b = Math.log(L.at(yHi)), den = b - a;
  return (y) => (Math.abs(den) < 1e-9 ? 0.5 : Math.max(0, Math.min(1, (Math.log(L.at(y)) - a) / den)));
};

/** the two bead ladders of ONE subject, by the same code for any subject */
function beadLadders(img, opt) {
  const R = measureLattice(img, opt);
  const xc = img.w / 2;
  const roll = rollSlope(R.dotList, Math.max(1.5, R.beadRadius * 1.2));
  /* rollSlope returns the slope as `.b` — measureLattice's own result object renames
   * it to `.slope`, and reading `.slope` off the raw return made every de-rolled
   * centroid NaN and every column width vanish in v1 of this file. */
  const flat = R.dotList.map((d) => ({ ...d, cy: d.cy - roll.b * (d.cx - xc) }));
  const wS = [], wAll = [];
  for (const by of R.bandY) {
    let nb = 0;
    for (const d of flat) if (Math.abs(d.cy - by) <= R.bandTol) nb++;
    const bw = bandWidth(flat, by, R.bandTol, Math.max(3, R.beadRadius * 2.2));
    if (!Number.isFinite(bw.w) || bw.used < 3) continue;
    wAll.push({ y: by, v: bw.w, n: nb });
    if (nb >= MIN_BAND_N) wS.push({ y: by, v: bw.w, n: nb });
  }
  return { R, pS: R.pooled.map((q) => ({ y: q.y, v: q.p })), wS, wAll };
}

/* ── the synthetic bead lattice, copied from output/pitch/measure.mjs ─────── */
function synth(kx, W, H, ROWS, COLS) {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { d[i * 4] = 14; d[i * 4 + 1] = 11; d[i * 4 + 2] = 16; d[i * 4 + 3] = 255; }
  const wOf = (u) => 1 + (kx - 1) * (1 - u / ROWS);
  const s = (u) => 1 / wOf(u);
  const yTop = H * 0.06, yBot = H * 0.94;
  const y = kx === 1
    ? (u) => yTop + (yBot - yTop) * (u / ROWS)
    : (u) => { const a = s(0), b = s(ROWS); return yTop + (yBot - yTop) * (s(u) - a) / (b - a); };
  const cx = W / 2, unit = (W * 0.86) / COLS;
  const rad = Math.max(2.0, W / 220);
  for (let r = 0; r <= ROWS; r++) {
    const yy = y(r), sc = s(r);
    for (let c = 0; c <= COLS; c++) {
      const xx = cx + (c - COLS / 2) * unit * sc, rr = rad * sc;
      for (let py = Math.floor(yy - rr - 1); py <= Math.ceil(yy + rr + 1); py++)
        for (let px = Math.floor(xx - rr - 1); px <= Math.ceil(xx + rr + 1); px++) {
          if (px < 0 || py < 0 || px >= W || py >= H) continue;
          const t = Math.hypot(px - xx, py - yy) / rr;
          if (t > 1) continue;
          const a = Math.min(1, 1.25 * (1 - t * t));
          const i = (py * W + px) * 4;
          d[i] = Math.max(d[i], Math.round(255 * a));
          d[i + 1] = Math.max(d[i + 1], Math.round(214 * a));
          d[i + 2] = Math.max(d[i + 2], Math.round(170 * a));
        }
    }
  }
  /* the generator's OWN truth, in the units the instrument reports: the column
   * width at each row, and the normalised log-width depth built from it. */
  const truth = [];
  for (let r = 0; r <= ROWS; r++) truth.push({ y: y(r), w: unit * s(r) });
  const a0 = Math.log(truth[0].w), b0 = Math.log(truth[ROWS].w);
  return { w: W, h: H, d, truthKX: kx, truth,
           dTruth: (yy) => {
             let lo = 0;
             for (let r = 0; r < ROWS; r++) if (truth[r].y <= yy) lo = r;
             const hi = Math.min(ROWS, lo + 1);
             const t = (yy - truth[lo].y) / Math.max(1e-9, truth[hi].y - truth[lo].y);
             const wv = Math.log(truth[lo].w) + (Math.log(truth[hi].w) - Math.log(truth[lo].w)) * Math.max(0, Math.min(1, t));
             return Math.max(0, Math.min(1, (wv - a0) / (b0 - a0)));
           } };
}

/* ══════════════════════════════════════════════════════════════════════════
 * the battery
 * ═════════════════════════════════════════════════════════════════════════ */
function rowTables(h, wAt, pAt, yLo, yHi) {
  const dOf = (() => {
    const a = Math.log(wAt(yLo)), b = Math.log(wAt(yHi)), den = b - a;
    return (y) => (Math.abs(den) < 1e-9 ? 0.5 : Math.max(0, Math.min(1, (Math.log(wAt(y)) - a) / den)));
  })();
  const pRow = new Float64Array(h), wRow = new Float64Array(h),
        gRow = new Float64Array(h), dRow = new Float64Array(h), bRow = new Int32Array(h).fill(-1);
  for (let y = 0; y < h; y++) {
    if (y < yLo || y > yHi) continue;
    pRow[y] = pAt(y); wRow[y] = wAt(y);
    gRow[y] = Math.sqrt(pRow[y] * wRow[y]);
    dRow[y] = dOf(y);
    bRow[y] = Math.max(0, Math.min(NB - 1, Math.floor(dRow[y] * NB)));
  }
  return { pRow, wRow, gRow, dRow, bRow, dOf };
}

function gaussY(Y, w, h, sigma) {
  const r = Math.max(1, Math.ceil(sigma * 3));
  const k = new Float64Array(2 * r + 1);
  let ks = 0;
  for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma)); ks += k[i + r]; }
  for (let i = 0; i < k.length; i++) k[i] /= ks;
  const t = new Float64Array(w * h), o = new Float64Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, sn = 0;
    for (let i = -r; i <= r; i++) { const xx = x + i; if (xx < 0 || xx >= w) continue; s += Y[y * w + xx] * k[i + r]; sn += k[i + r]; }
    t[y * w + x] = s / sn;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, sn = 0;
    for (let i = -r; i <= r; i++) { const yy = y + i; if (yy < 0 || yy >= h) continue; s += t[yy * w + x] * k[i + r]; sn += k[i + r]; }
    o[y * w + x] = s / sn;
  }
  return o;
}

/** LOCAL CONTRAST over a BOARD-SPACE disc (an ellipse in px). */
function contrastAt(Y, stone, w, h, idxs, pRow, wRow, nSamp) {
  const vals = [];
  const n = idxs.length;
  if (!n) return { c: NaN, n: 0 };
  for (let s = 0; s < nSamp; s++) {
    const i = idxs[(rnd() * n) | 0];
    const x = i % w, y = (i / w) | 0;
    const rx = Math.max(2, CONTRAST_R * wRow[y]), ry = Math.max(2, CONTRAST_R * pRow[y]);
    const sx = Math.max(1, Math.round(rx / 6)), sy = Math.max(1, Math.round(ry / 6));
    const v = [];
    for (let dy = -Math.round(ry); dy <= ry; dy += sy) {
      const yy = y + dy; if (yy < 0 || yy >= h) continue;
      const fy = dy / ry;
      for (let dx = -Math.round(rx); dx <= rx; dx += sx) {
        const xx = x + dx; if (xx < 0 || xx >= w) continue;
        const fx = dx / rx;
        if (fx * fx + fy * fy > 1) continue;
        const q = yy * w + xx;
        if (!stone[q]) continue;
        v.push(Y[q]);
      }
    }
    if (v.length < 12) continue;
    const m = median(v);
    if (!(m > 0)) continue;
    vals.push((quant(v, 0.84) - quant(v, 0.16)) / (2 * m));
  }
  return { c: median(vals), n: vals.length };
}

/** ACUTANCE: short-lag over long-lag horizontal difference, lags in column widths.
 *  `pick` may be a FIXED list of sample pixels, which is what makes the inserted-blur
 *  control a PAIRED comparison. Unpaired, the control measured A twice on different
 *  random samples and the statistic's own ~7% sampling spread swamped the effect —
 *  the same shape as house learning (2), run the control against the same thing. */
function acutanceAt(Y, stone, w, h, idxs, wRow, nSamp, pick) {
  const d1 = [], d2 = [];
  const n = idxs.length;
  if (!n) return { A: NaN, n: 0, h1: NaN, h2: NaN };
  let h1s = 0, h2s = 0, hn = 0, h1min = Infinity;
  const N = pick ? pick.length : nSamp;
  for (let s = 0; s < N; s++) {
    const i = pick ? pick[s] : idxs[(rnd() * n) | 0];
    const x = i % w, y = (i / w) | 0;
    const h1f = H1_FRAC * wRow[y];
    const h1 = Math.max(1, Math.round(h1f)), h2 = Math.max(2, Math.round(H2_FRAC * wRow[y]));
    h1s += h1f; h2s += H2_FRAC * wRow[y]; hn++; h1min = Math.min(h1min, h1f);
    if (x - h2 < 0 || x + h2 >= w) continue;
    const a1 = i - h1, b1 = i + h1, a2 = i - h2, b2 = i + h2;
    if (stone[a1] && stone[b1]) d1.push(Math.abs(Y[b1] - Y[a1]));
    if (stone[a2] && stone[b2]) d2.push(Math.abs(Y[b2] - Y[a2]));
  }
  const m1 = median(d1), m2 = median(d2);
  const usable = h1min >= H_FLOOR_PX;
  return { A: usable && m2 > 0 ? m1 / m2 : NaN, n: Math.min(d1.length, d2.length),
           h1: hn ? h1s / hn : NaN, h2: hn ? h2s / hn : NaN, h1min, usable };
}

/** THE BATTERY — every per-bin statistic, one function, any subject. */
function battery(name, img, T, roi, binRow, nBins) {
  const w = img.w, h = img.h;
  const M = masks(img);
  const dDot = edt(M.dot, w, h);
  const dPool = edt(M.pool, w, h);
  const stone = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    if (binRow[y] < 0) continue;
    const excl = DOT_EXCL * T.pRow[y];
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!roi[i] || M.warm[i] || dDot[i] < excl) continue;
      stone[i] = 1;
    }
  }
  const idx = [], satV = [], rwV = [], bwV = [], YV = [], lnY = [], lavaN = [], roiN = [], poolN = [], YlavaBand = [], yRange = [];
  for (let b = 0; b < nBins; b++) { idx.push([]); satV.push([]); rwV.push([]); bwV.push([]); YV.push([]); lnY.push([]); lavaN.push(0); roiN.push(0); poolN.push(0); YlavaBand.push([]); yRange.push([Infinity, -Infinity]); }
  for (let y = 0; y < h; y++) {
    const b = binRow[y];
    if (b < 0) continue;
    if (y < yRange[b][0]) yRange[b][0] = y;
    if (y > yRange[b][1]) yRange[b][1] = y;
    const g = T.gRow[y], lo = LAVA_BAND[0] * g, hi = LAVA_BAND[1] * g;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!roi[i]) continue;
      roiN[b]++;
      if (M.pool[i]) poolN[b]++;
      if (M.warm[i]) { lavaN[b]++; continue; }
      if (!stone[i]) continue;
      idx[b].push(i);
      YV[b].push(M.Y[i]);
      if (M.Y[i] > 1e-6) lnY[b].push(Math.log(M.Y[i]));
      const o = i * 4, lr = s2l(img.d[o]), lg = s2l(img.d[o + 1]), lb = s2l(img.d[o + 2]);
      const mx = Math.max(lr, lg, lb), mn = Math.min(lr, lg, lb);
      satV[b].push(mx > 1e-9 ? (mx - mn) / mx : 0);
      rwV[b].push(M.rw[i]);
      const sumL = lr + lg + lb;
      bwV[b].push(sumL > 1e-9 ? lb / sumL : 0);
      if (dPool[i] >= lo && dPool[i] <= hi) YlavaBand[b].push(M.Y[i]);
    }
  }
  /* dot cores, by bin */
  const dotCC = cc(M.dot, w, h);
  const dotBy = [];
  for (let b = 0; b < nBins; b++) dotBy.push([]);
  {
    const acc = new Map();
    for (let i = 0; i < w * h; i++) {
      const id = dotCC.lab[i];
      if (id < 0 || !roi[i]) continue;
      let a = acc.get(id);
      if (!a) { a = { n: 0, sy: 0, mx: 0, v: [] }; acc.set(id, a); }
      a.n++; a.sy += (i / w) | 0;
      if (M.Y[i] > a.mx) a.mx = M.Y[i];
      a.v.push(M.Y[i]);
    }
    for (const a of acc.values()) {
      if (a.n < 4) continue;
      const b = binRow[Math.max(0, Math.min(h - 1, Math.round(a.sy / a.n)))];
      if (b < 0) continue;
      dotBy[b].push({ core: a.mx, med: median(a.v) });
    }
  }
  const allY = [], allS = [], allL = [], allLav = [];
  for (let b = 0; b < nBins; b++) {
    for (const v of YV[b]) allY.push(v);
    for (const v of satV[b]) allS.push(v);
    for (const v of lnY[b]) allL.push(v);
    for (const v of YlavaBand[b]) allLav.push(v);
  }
  const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
  const Yref = median(allY), Sref = median(allS), Gref = Math.exp(mean(allL)), Lref = median(allLav);

  const bins = [];
  for (let b = 0; b < nBins; b++) {
    const nPx = idx[b].length;
    const C = nPx ? contrastAt(M.Y, stone, w, h, idx[b], T.pRow, T.wRow, N_SAMP) : { c: NaN, n: 0 };
    let Cnull = { c: NaN, n: 0 };
    if (nPx > 200) {
      const Yn = Float64Array.from(M.Y);
      const vv = idx[b].map((i) => M.Y[i]);
      for (let i = vv.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const t = vv[i]; vv[i] = vv[j]; vv[j] = t; }
      for (let k = 0; k < idx[b].length; k++) Yn[idx[b][k]] = vv[k];
      Cnull = contrastAt(Yn, stone, w, h, idx[b], T.pRow, T.wRow, N_SAMP_NULL);
    }
    const A = nPx ? acutanceAt(M.Y, stone, w, h, idx[b], T.wRow, N_SAMP) : { A: NaN, n: 0, h1: NaN, h2: NaN, usable: false };
    bins.push({
      b, nPx, nRoi: roiN[b], y0: yRange[b][0], y1: yRange[b][1],
      poolFrac: roiN[b] ? poolN[b] / roiN[b] : NaN, warmFrac: roiN[b] ? lavaN[b] / roiN[b] : NaN,
      Ymed: median(YV[b]), Ystar: median(YV[b]) / Yref,
      Ygeo: Math.exp(mean(lnY[b])), Ggeo: Math.exp(mean(lnY[b])) / Gref,
      Ylava: median(YlavaBand[b]), LavaStar: median(YlavaBand[b]) / Lref, nLavaBand: YlavaBand[b].length,
      sat: median(satV[b]), satStar: median(satV[b]) / Sref, rw: median(rwV[b]),
      bw: median(bwV[b]), warmth: median(rwV[b]) / median(bwV[b]),
      C: C.c, Cn: C.n, Cnull: Cnull.c, A: A.A, An: A.n, h1: A.h1, h2: A.h2, Ausable: A.usable,
      dotCore: dotBy[b].length ? median(dotBy[b].map((q) => q.core)) : NaN,
      dotMed: dotBy[b].length ? median(dotBy[b].map((q) => q.med)) : NaN,
      nDot: dotBy[b].length,
    });
  }
  return { name, M, stone, idx, bins, Yref, Sref, Gref, w, h, dPool };
}

/* ── WHAT IS THE FIELD ACTUALLY ORGANISED BY? ───────────────────────────────
 * House learning (7): order the data by the thing your story blames. The story is
 * "depth". Three rival orderings are available on the same stones and cost nothing,
 * so all four are run and ranked: depth, distance ACROSS the board from its centre
 * line, radius from the board's centre, and distance to the nearest lava. Each gets
 * a Spearman rho, a permutation p-value, and the R^2 of a straight line through the
 * standardised predictor, so "explains more" is a number and not an adjective. */
function rankPredictors(rows, keyOf, names, N) {
  const rank = (arr) => {
    const ix = arr.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
    const r = new Float64Array(arr.length);
    for (let i = 0; i < ix.length;) {
      let j = i; while (j + 1 < ix.length && ix[j + 1][0] === ix[i][0]) j++;
      const avg = (i + j) / 2 + 1;
      for (let k = i; k <= j; k++) r[ix[k][1]] = avg;
      i = j + 1;
    }
    return r;
  };
  const n = rows.length;
  const corr = (A, B) => {
    let ma = 0, mb = 0; for (let i = 0; i < n; i++) { ma += A[i]; mb += B[i]; }
    ma /= n; mb /= n;
    let sa = 0, sb = 0, sab = 0;
    for (let i = 0; i < n; i++) { const da = A[i] - ma, db = B[i] - mb; sa += da * da; sb += db * db; sab += da * db; }
    return sab / Math.sqrt(sa * sb || 1e-30);
  };
  const ry = rank(rows.map(keyOf));
  const outp = [];
  for (const nm of names) {
    const rx = rank(rows.map((q) => q[nm]));
    const rho = corr(rx, ry);
    let ge = 0;
    const sh = Float64Array.from(ry);
    for (let t = 0; t < N; t++) {
      for (let i = sh.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const tmp = sh[i]; sh[i] = sh[j]; sh[j] = tmp; }
      if (Math.abs(corr(rx, sh)) >= Math.abs(rho)) ge++;
    }
    outp.push({ name: nm, rho, p: (ge + 1) / (N + 1), r2: rho * rho, n });
  }
  return outp;
}

/* ── per-stone work: Job-1's own RAMP by depth, and the separability tests ── */
function stoneStats(img, B, roi, binRow, nBins, T, centreOf, halfOf) {
  const w = img.w, h = img.h, M = B.M;
  const C = cobbles(img, M, roi);
  const rows = [];
  for (const c of C.comps) {
    const mY = median(c.px.map((p) => M.Y[p]));
    const mRW = median(c.px.map((p) => M.rw[p]));
    if (mY >= LAVA_Y || mRW >= REJ_RW) continue;         // stones.mjs's rule, verbatim
    let mx = 0, my = 0;
    for (const p of c.px) { mx += p % w; my += (p / w) | 0; }
    mx /= c.px.length; my /= c.px.length;
    const b = binRow[Math.max(0, Math.min(h - 1, Math.round(my)))];
    if (b < 0) continue;
    const fit = (vals) => {
      let sxx = 0, sxy = 0, syy = 0, sxz = 0, syz = 0, sum = 0;
      for (let k = 0; k < c.px.length; k++) {
        const p = c.px[k], dx = (p % w) - mx, dy = ((p / w) | 0) - my, dz = vals[k];
        sxx += dx * dx; sxy += dx * dy; syy += dy * dy; sxz += dx * dz; syz += dy * dz; sum += dz;
      }
      const det = sxx * syy - sxy * sxy;
      if (Math.abs(det) < 1e-9) return NaN;
      const a = (sxz * syy - syz * sxy) / det, bb = (syz * sxx - sxz * sxy) / det;
      let lo = Infinity, hi = -Infinity;
      for (const p of c.px) {
        const dx = (p % w) - mx, dy = ((p / w) | 0) - my, v = a * dx + bb * dy;
        if (v < lo) lo = v; if (v > hi) hi = v;
      }
      const mn = sum / c.px.length;
      return mn > 0 ? (hi - lo) / mn : NaN;
    };
    const vals = c.px.map((p) => M.Y[p]);
    const ramp = fit(vals);
    const sh = vals.slice();
    for (let i = sh.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const t = sh[i]; sh[i] = sh[j]; sh[j] = t; }
    const rampNull = fit(sh);
    let sum = 0; for (const v of vals) sum += v;
    let srw = 0, sbw = 0, sdp = 0;
    for (const p of c.px) {
      srw += M.rw[p]; sdp += B.dPool[p];
      const o = p * 4, lr = s2l(img.d[o]), lg = s2l(img.d[o + 1]), lb = s2l(img.d[o + 2]);
      const t = lr + lg + lb; sbw += t > 1e-9 ? lb / t : 0;
    }
    const yr = Math.max(0, Math.min(h - 1, Math.round(my)));
    const ax = Math.abs((mx - centreOf(yr)) / halfOf(yr));
    const dep = T.dRow[yr];
    rows.push({ b, mean: sum / vals.length, ramp, rampNull, area: c.area, cy: my, cx: mx,
                rw: srw / c.px.length, bw: sbw / c.px.length,
                warmth: (srw / c.px.length) / Math.max(1e-9, sbw / c.px.length),
                dep, ax, rad: Math.hypot(2 * (dep - 0.5), ax) / Math.SQRT2,
                lav: sdp / c.px.length / Math.max(1e-9, T.gRow[yr]) });
  }
  const per = [];
  for (let b = 0; b < nBins; b++) {
    const r = rows.filter((q) => q.b === b);
    per.push({ b, n: r.length, meanY: median(r.map((q) => q.mean)),
               warmth: median(r.map((q) => q.warmth)),
               ramp: median(r.map((q) => q.ramp)), rampNull: median(r.map((q) => q.rampNull)) });
  }
  const spear = (() => {
    if (rows.length < 30) return { rho: NaN, p: NaN, n: rows.length };
    const rank = (arr) => {
      const ix = arr.map((v, i) => [v, i]).sort((a, b2) => a[0] - b2[0]);
      const r = new Float64Array(arr.length);
      for (let i = 0; i < ix.length;) {
        let j = i; while (j + 1 < ix.length && ix[j + 1][0] === ix[i][0]) j++;
        const avg = (i + j) / 2 + 1;
        for (let k = i; k <= j; k++) r[ix[k][1]] = avg;
        i = j + 1;
      }
      return r;
    };
    const rx = rank(rows.map((q) => q.cy)), ry = rank(rows.map((q) => q.mean)), n = rows.length;
    const corr = (A, Bv) => {
      let ma = 0, mb = 0; for (let i = 0; i < n; i++) { ma += A[i]; mb += Bv[i]; }
      ma /= n; mb /= n;
      let sa = 0, sb = 0, sab = 0;
      for (let i = 0; i < n; i++) { const da = A[i] - ma, db = Bv[i] - mb; sa += da * da; sb += db * db; sab += da * db; }
      return sab / Math.sqrt(sa * sb);
    };
    const rho = corr(rx, ry);
    let ge = 0;
    const sh = Float64Array.from(ry);
    for (let t = 0; t < N_PERM; t++) {
      for (let i = sh.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const tmp = sh[i]; sh[i] = sh[j]; sh[j] = tmp; }
      if (Math.abs(corr(rx, sh)) >= Math.abs(rho)) ge++;
    }
    return { rho, p: (ge + 1) / (N_PERM + 1), n };
  })();
  return { per, rows, nStones: rows.length, spear };
}

/* ══════════════════════════════════════════════════════════════════════════
 * pictures
 * ═════════════════════════════════════════════════════════════════════════ */
function binOverlay(img, roi, binRow) {
  const w = img.w, h = img.h;
  const o = { w, h, d: new Uint8ClampedArray(img.d) };
  const tints = [[70, 110, 255], [80, 200, 255], [110, 255, 150], [255, 235, 80], [255, 145, 55], [255, 60, 60]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, k = i * 4;
    if (!roi[i] || binRow[y] < 0) { o.d[k] *= 0.30; o.d[k + 1] *= 0.30; o.d[k + 2] *= 0.30; continue; }
    const t = tints[binRow[y] % tints.length];
    o.d[k] = o.d[k] * 0.86 + t[0] * 0.14;
    o.d[k + 1] = o.d[k + 1] * 0.86 + t[1] * 0.14;
    o.d[k + 2] = o.d[k + 2] * 0.86 + t[2] * 0.14;
  }
  let prev = -2;
  for (let y = 0; y < h; y++) {
    if (binRow[y] === prev) continue;
    prev = binRow[y];
    if (prev < 0) continue;
    for (let x = 0; x < w; x++) { const k = (y * w + x) * 4; o.d[k] = 255; o.d[k + 1] = 255; o.d[k + 2] = 255; }
  }
  return o;
}

function resampleTo(img, x0, y0, cw, ch, W, H) {
  const o = { w: W, h: H, d: new Uint8ClampedArray(W * H * 4) };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sx = x0 + (x + 0.5) * cw / W - 0.5, sy = y0 + (y + 0.5) * ch / H - 0.5;
    const ix = Math.max(0, Math.min(img.w - 2, Math.floor(sx))), iy = Math.max(0, Math.min(img.h - 2, Math.floor(sy)));
    const fx = Math.max(0, Math.min(1, sx - ix)), fy = Math.max(0, Math.min(1, sy - iy));
    const k = (y * W + x) * 4;
    for (let c = 0; c < 3; c++) {
      const a = img.d[(iy * img.w + ix) * 4 + c], b = img.d[(iy * img.w + ix + 1) * 4 + c];
      const c2 = img.d[((iy + 1) * img.w + ix) * 4 + c], dd = img.d[((iy + 1) * img.w + ix + 1) * 4 + c];
      o.d[k + c] = (a * (1 - fx) + b * fx) * (1 - fy) + (c2 * (1 - fx) + dd * fx) * fy;
    }
    o.d[k + 3] = 255;
  }
  return o;
}

/* ══════════════════════════════════════════════════════════════════════════
 * MAIN
 * ═════════════════════════════════════════════════════════════════════════ */
const HEAD = execSync('git rev-parse HEAD', { cwd: REPO }).toString().trim();
const HASH0 = execSync('git hash-object swoobah-man/js/game.js', { cwd: REPO }).toString().trim();

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  const page = await browser.newPage();

  say('DEPTH GRADE — luminance / contrast / saturation / sharpness against DEPTH,');
  say('the reference and our shipped board, one instrument, both subjects.');
  say('='.repeat(84));
  say(`repo HEAD          ${HEAD}`);
  say(`js/game.js blob    ${HASH0}   (re-checked after the run, below)`);
  say(`instrument         output/depthgrade/depth.mjs   prereg PREREG-DEPTHGRADE.txt (+ amendment 1)`);
  say(`segmentation       output/tilemock2/metric.mjs cobbles + masks (imported)`);
  say(`ladder             output/pitch/lattice.mjs measureLattice + bandWidth (imported)`);
  say(`constants          ${NB} bins  disc ${CONTRAST_R} board units  lags ${H1_FRAC}/${H2_FRAC} column widths`);
  say(`                   band needs >= ${MIN_BAND_N} beads for its width  dot exclusion ${DOT_EXCL} row pitches`);
  say(`                   lava band ${LAVA_BAND[0]}..${LAVA_BAND[1]} board units  bin reportable at >= ${MIN_PX_BIN} px AND >= ${MIN_ST_BIN} stones`);
  say('');
  say('METHOD, BEFORE ANY NUMBER. The depth coordinate is');
  say('     d(y) = ( ln w(y) - ln w_far ) / ( ln w_near - ln w_far ),   w = COLUMN WIDTH in px.');
  say('It is built from RATIOS of w only, so the reference\'s px-per-tile — which');
  say('output/stones/STONES.txt proves is NOT recoverable from the picture — never');
  say('enters it. On OUR board w is exact, from the projection. On the REFERENCE it is');
  say('measured from its own beads, and that instrument is first shown able to see by');
  say('two synthetic lattices whose width ratio is known by construction.');
  say('');

  /* ── D0a / D0b — the synthetic controls ─────────────────────────────────── */
  say('='.repeat(84));
  say('D0a / D0b  PROOF OF SIGHT — the width ladder on lattices whose answer is known');
  say('='.repeat(84));
  const ctl = [];
  for (const [tag, kx] of [['C1 SYNTH-FLAT    ', 1.0], ['C2 SYNTH-CONVERGE', SYN_KX]]) {
    const S = synth(kx, 1280, 720, 26, 26);
    const BL = beadLadders(S, OPT_SYN);
    const L = BL.wS.length >= 3 ? ladder(BL.wS) : null;
    if (!L) { say(`  ${tag}  NO WIDTH LADDER RECOVERED (${BL.wS.length} samples) -> CONTROL FAILS`); ctl.push({ tag, ok: false }); continue; }
    const flat = kx === 1;
    const dM = depthOf(L, L.yLo, L.yHi);
    let e = 0;
    if (!flat) for (let y = Math.ceil(L.yLo); y <= Math.floor(L.yHi); y++) e = Math.max(e, Math.abs(dM(y) - S.dTruth(y)));
    const kOk = Math.abs(L.K - kx) <= (flat ? 0.02 : 0.05), dOk = flat || e <= 0.05;
    say(`  ${tag}  beads ${pad(BL.R.nDots, 4)}  bands ${pad(BL.R.nBands, 3)}  width samples ${pad(BL.wS.length, 3)}` +
        `   KX truth ${f(kx, 4)}  measured ${f(L.K, 4)}  ${kOk ? 'OK' : 'MISS'}`);
    say(`                       max |d_measured - d_truth| = ${flat ? 'N/A — a flat ladder has no depth to normalise;' : f(e, 4) + '  (bar 0.05)  ' + (dOk ? 'OK' : 'MISS')}`);
    if (flat) say('                            the ratio check above IS this control.');
    ctl.push({ tag, ok: kOk && dOk, K: L.K, e: flat ? null : e });
  }
  const D0OK = ctl.every((c) => c.ok);
  say(`  ==> ${D0OK ? 'PASS — the width ladder returns ratios it was handed AND their depth profile.'
                    : 'FAIL — NO VERDICT on the reference\'s depth profile.'}`);
  say('');

  /* ── the two frames, grabbed ONCE ────────────────────────────────────────── */
  const ours = await grabOurs(page, PORT);
  const ref = await grabRef(page);
  const OW = ours.w, OH = ours.h, OP = ours.P;

  /* ── OUR geometry: exact, from the projection ────────────────────────────── */
  const cxDev = (OP.colsDev[0] + OP.colsDev[OP.COLS]) / 2;
  const rowOf = new Int32Array(OH).fill(-1);
  for (let r = 0; r < OP.ROWS; r++) {
    const y0 = Math.max(0, Math.ceil(OP.rowsDev[r])), y1 = Math.min(OH - 1, Math.floor(OP.rowsDev[r + 1]));
    for (let y = y0; y <= y1; y++) rowOf[y] = r;
  }
  const visRows = [];
  for (let r = 0; r < OP.ROWS; r++) if (OP.rowsDev[r] >= 0 && OP.rowsDev[r + 1] <= OH - 1) visRows.push(r);
  const oyLo = OP.centresDev[visRows[0]], oyHi = OP.centresDev[visRows[visRows.length - 1]];
  const oursWAt = (y) => OP.cellWDev[Math.max(0, Math.min(OP.ROWS - 1, rowOf[Math.max(0, Math.min(OH - 1, Math.round(y)))] < 0 ? visRows[0] : rowOf[Math.round(y)]))];
  const oursPAt = (y) => { const r = rowOf[Math.max(0, Math.min(OH - 1, Math.round(y)))]; const rr = r < 0 ? visRows[0] : r; return OP.rowsDev[rr + 1] - OP.rowsDev[rr]; };

  const INSET = 10;
  const oursRoi = new Uint8Array(OW * OH);
  for (let y = Math.ceil(oyLo); y <= Math.floor(oyHi); y++) {
    const r = rowOf[y];
    if (r < 0) continue;
    const half = (OP.COLS / 2) * OP.cellWDev[r] - INSET;
    const x0 = Math.max(0, Math.ceil(cxDev - half)), x1 = Math.min(OW - 1, Math.floor(cxDev + half));
    for (let x = x0; x <= x1; x++) oursRoi[y * OW + x] = 1;
  }
  const pxDev = cxDev + (OP.midCol + 0.5 - OP.COLS / 2) * OP.cellWDev[OP.midRow];
  const pyDev = OP.centresDev[OP.midRow], pc = OP.cellWDev[OP.midRow];
  for (let y = Math.max(0, Math.floor(pyDev - 3.4 * pc)); y <= Math.min(OH - 1, Math.ceil(pyDev + 1.6 * pc)); y++)
    for (let x = Math.max(0, Math.floor(pxDev - 2.2 * pc)); x <= Math.min(OW - 1, Math.ceil(pxDev + 2.2 * pc)); x++)
      oursRoi[y * OW + x] = 0;

  /* ── the reference's ladders ─────────────────────────────────────────────── */
  const refBeads = beadLadders(ref, OPT_REF);
  const refWL = ladder(refBeads.wS);
  const refPL = ladder(refBeads.pS);
  const ryLo = Math.max(refWL.yLo, QUAD.yTop + QUAD.inset);
  const ryHi = Math.min(refWL.yHi, QUAD.yBot - QUAD.inset);

  say('='.repeat(84));
  say('THE TWO DEPTH LADDERS — measured, ruler-free');
  say('='.repeat(84));
  say(`  REFERENCE ${ref.w}x${ref.h}   beads ${refBeads.R.nDots}  bands ${refBeads.R.nBands}  roll ${f(refBeads.R.roll.degrees, 3)} deg`);
  say(`    column-width samples kept (>= ${MIN_BAND_N} beads): ${refBeads.wS.length} of ${refBeads.wAll.length}`);
  say(`      ${refBeads.wS.map((s) => `${s.y.toFixed(0)}:${s.v.toFixed(2)}`).join('  ')}`);
  say(`    discarded (sparse bands, whose gaps are all multi-cell):`);
  say(`      ${refBeads.wAll.filter((s) => s.n < MIN_BAND_N).map((s) => `${s.y.toFixed(0)}:${s.v.toFixed(0)}`).join('  ') || '(none)'}`);
  say(`    w  ${f(refWL.at(ryLo), 2)} -> ${f(refWL.at(ryHi), 2)} px over y ${f(ryLo, 0)}..${f(ryHi, 0)}   KX ${f(refWL.at(ryHi) / refWL.at(ryLo), 4)}`);
  say(`    D0c  output/pitch/MEASURE.txt publishes KX 1.4405 for this picture from a`);
  say(`         different call (measureLattice's own \`cols\` at three depths). This run`);
  say(`         reads ${f(refWL.at(ryHi) / refWL.at(ryLo), 4)} from every qualifying band. The two CAN differ — they use`);
  say(`         different bands and a different depth window — so the agreement is evidence.`);
  say(`    p  ${f(refPL.at(ryLo), 2)} -> ${f(refPL.at(ryHi), 2)} px   KY ${f(refPL.at(ryHi) / refPL.at(ryLo), 4)}   (pitch: the WINDOW HEIGHT unit only)`);
  say(`    cell aspect w/p   far ${f(refWL.at(ryLo) / refPL.at(ryLo), 3)}   near ${f(refWL.at(ryHi) / refPL.at(ryHi), 3)}`);
  say('');
  say(`  OURS ${OW}x${OH} device px  CAM_Z ${OP.camZ}  dpr ${OP.dpr}  ${visRows.length} of ${OP.ROWS} rows fully in frame (${visRows[0]}..${visRows[visRows.length - 1]})`);
  say(`    w  ${f(oursWAt(oyLo), 2)} -> ${f(oursWAt(oyHi), 2)} px over y ${f(oyLo, 0)}..${f(oyHi, 0)}   KX ${f(oursWAt(oyHi) / oursWAt(oyLo), 4)}   EXACT, from the projection`);
  say(`    p  ${f(oursPAt(oyLo), 2)} -> ${f(oursPAt(oyHi), 2)} px   KY ${f(oursPAt(oyHi) / oursPAt(oyLo), 4)}   EXACT`);
  say(`    cell aspect w/p   far ${f(oursWAt(oyLo) / oursPAt(oyLo), 3)}   near ${f(oursWAt(oyHi) / oursPAt(oyHi), 3)}`);
  const oursBeads = beadLadders(ours, OPT_OURS);
  say(`    for information, the bead instrument on OUR board: ${oursBeads.R.nDots} beads, ${oursBeads.R.nBands} bands,`);
  say(`    but only ${oursBeads.wS.length} bands carry >= ${MIN_BAND_N} beads, so its width ladder is NOT usable here —`);
  say(`    which is why the synthetic controls, not our board, are this ladder's proof of sight.`);
  say('');
  say('  D1  THE ASSUMPTION THE TRANSFER RESTS ON, MEASURED:');
  const KXr = refWL.at(ryHi) / refWL.at(ryLo), KXo = oursWAt(oyHi) / oursWAt(oyLo);
  const dKX = Math.abs(Math.log(KXo) - Math.log(KXr));
  say(`      KX(REF) ${f(KXr, 4)} over its WHOLE board   KX(OURS) ${f(KXo, 4)} over the ${visRows.length} rows in frame`);
  say(`      |ln ratio| ${f(dKX, 4)}   bar ln(1.10) = ${f(Math.log(1.1), 4)}   ==> ${dKX <= Math.log(1.1) ? 'THE SAME depth ratio; d is transferable' : 'DIFFERENT depth ratios; see the caveat'}`);
  say('');
  say('  THE COORDINATE\'S OWN UNCERTAINTY — neither subject is a pinhole, so a depth');
  say('  built on the WIDTH and one built on the PITCH are different reparametrisations:');
  const dRw = (() => { const a = Math.log(refWL.at(ryLo)), b = Math.log(refWL.at(ryHi)); return (y) => (Math.log(refWL.at(y)) - a) / (b - a); })();
  const dRp = (() => { const a = Math.log(refPL.at(ryLo)), b = Math.log(refPL.at(ryHi)); return (y) => (Math.log(refPL.at(y)) - a) / (b - a); })();
  let eRef = 0; for (let y = Math.ceil(ryLo); y <= Math.floor(ryHi); y++) eRef = Math.max(eRef, Math.abs(dRw(y) - dRp(y)));
  const dOw = (() => { const a = Math.log(oursWAt(oyLo)), b = Math.log(oursWAt(oyHi)); return (y) => (Math.log(oursWAt(y)) - a) / (b - a); })();
  const dOp = (() => { const a = Math.log(oursPAt(oyLo)), b = Math.log(oursPAt(oyHi)); return (y) => (Math.log(oursPAt(y)) - a) / (b - a); })();
  let eOur = 0; for (let y = Math.ceil(oyLo); y <= Math.floor(oyHi); y++) eOur = Math.max(eOur, Math.abs(dOw(y) - dOp(y)));
  say(`      max |d_width - d_pitch|   REFERENCE ${f(eRef, 4)}   OURS ${f(eOur, 4)}`);
  say('      Both coordinates agree at the two ENDS by construction, so the far/near');
  say('      AMPLITUDE carries none of this. Anything that says WHERE in depth an effect');
  say('      sits carries all of it.');
  say('');

  /* ── ROIs and row tables ─────────────────────────────────────────────────── */
  const refRoi = new Uint8Array(ref.w * ref.h);
  for (let y = Math.ceil(ryLo); y <= Math.floor(ryHi); y++) {
    const t = (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
    const xl = QUAD.xTopL + (QUAD.xBotL - QUAD.xTopL) * t + QUAD.inset;
    const xr = QUAD.xTopR + (QUAD.xBotR - QUAD.xTopR) * t - QUAD.inset;
    for (let x = Math.ceil(xl); x <= Math.floor(xr); x++) refRoi[y * ref.w + x] = 1;
  }
  const refT = rowTables(ref.h, (y) => refWL.at(y), (y) => refPL.at(y), ryLo, ryHi);
  const oursT = rowTables(OH, oursWAt, oursPAt, oyLo, oyHi);

  /* ── the width-matched copy of our board ─────────────────────────────────── */
  const SCALE = oursWAt((oyLo + oyHi) / 2) / refWL.at((ryLo + ryHi) / 2);
  const oursM = boxDown(ours, SCALE);
  const mW = oursM.w, mH = oursM.h;
  const mRoi = new Uint8Array(mW * mH);
  for (let y = 0; y < mH; y++) for (let x = 0; x < mW; x++) {
    const sy = Math.min(OH - 1, Math.round((y + 0.5) * SCALE)), sx = Math.min(OW - 1, Math.round((x + 0.5) * SCALE));
    mRoi[y * mW + x] = oursRoi[sy * OW + sx];
  }
  const mT = rowTables(mH, (y) => oursWAt(y * SCALE) / SCALE, (y) => oursPAt(y * SCALE) / SCALE, oyLo / SCALE, oyHi / SCALE);
  say(`  RESOLUTION MATCH for the sharpness statistic: the reference draws a column`);
  say(`  ${f(refWL.at((ryLo + ryHi) / 2), 2)} px wide at mid-depth, our device buffer ${f(oursWAt((oyLo + oyHi) / 2), 2)} px. Ours is box-downsampled`);
  say(`  in LINEAR LIGHT by ${f(SCALE, 3)}x to ${mW}x${mH} so both are sampled alike along the axis`);
  say(`  the acutance lag runs on. (The phone applies /3; this is ${f(SCALE, 2)}, so the player sees`);
  say(`  something between OURS-NATIVE and OURS-MATCHED. Both are printed.)`);
  say('');

  /* ── THE BATTERY, three subjects, one function ───────────────────────────── */
  const refCentre = (y) => { const t = (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
    return ((QUAD.xTopL + (QUAD.xBotL - QUAD.xTopL) * t) + (QUAD.xTopR + (QUAD.xBotR - QUAD.xTopR) * t)) / 2; };
  const refHalf = (y) => { const t = (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
    return ((QUAD.xTopR + (QUAD.xBotR - QUAD.xTopR) * t) - (QUAD.xTopL + (QUAD.xBotL - QUAD.xTopL) * t)) / 2; };
  const oursCentre = () => cxDev;
  const oursHalf = (y) => (OP.COLS / 2) * OP.cellWDev[Math.max(0, rowOf[Math.max(0, Math.min(OH - 1, y))])];

  const BR = battery('REFERENCE', ref, refT, refRoi, refT.bRow, NB);
  const BO = battery('OURS-NATIVE', ours, oursT, oursRoi, oursT.bRow, NB);
  const BM = battery('OURS-MATCHED', oursM, mT, mRoi, mT.bRow, NB);
  const SR = stoneStats(ref, BR, refRoi, refT.bRow, NB, refT, refCentre, refHalf);
  const SO = stoneStats(ours, BO, oursRoi, oursT.bRow, NB, oursT, oursCentre, oursHalf);

  /* ── cross-axis (C-RED-2) ────────────────────────────────────────────────── */
  function crossAxis(img, T, roi, centreOf, halfOf) {
    const w = img.w, h = img.h;
    const M = masks(img);
    const dDot = edt(M.dot, w, h);
    const stone = new Uint8Array(w * h);
    const idx = [], YV = [];
    for (let b = 0; b < NBX; b++) { idx.push([]); YV.push([]); }
    for (let y = 0; y < h; y++) {
      if (T.bRow[y] < 0) continue;
      const excl = DOT_EXCL * T.pRow[y], c = centreOf(y), hw = halfOf(y);
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!roi[i] || M.warm[i] || dDot[i] < excl) continue;
        const b = Math.max(0, Math.min(NBX - 1, Math.floor(((x - c) / hw + 1) / 2 * NBX)));
        stone[i] = 1; idx[b].push(i); YV[b].push(M.Y[i]);
      }
    }
    const all = []; for (let b = 0; b < NBX; b++) for (const v of YV[b]) all.push(v);
    const Yr = median(all);
    const bins = [];
    for (let b = 0; b < NBX; b++) {
      const C = idx[b].length ? contrastAt(M.Y, stone, w, h, idx[b], T.pRow, T.wRow, N_SAMP_NULL) : { c: NaN };
      bins.push({ b, nPx: idx[b].length, Ystar: median(YV[b]) / Yr, C: C.c });
    }
    return { bins };
  }
  const XR = crossAxis(ref, refT, refRoi, refCentre, refHalf);
  const XO = crossAxis(ours, oursT, oursRoi, oursCentre, oursHalf);

  /* ── N3 (C-RED-4) ────────────────────────────────────────────────────────── */
  function blurControl(B, img, T) {
    const idxs = B.idx[NB - 1];
    if (!idxs.length) return { A0: NaN, A1: NaN, drop: NaN };
    const gs = Array.from(T.gRow).filter((v) => v > 0);
    const sig = BLUR_SIG * median(gs);
    const Yb = gaussY(B.M.Y, img.w, img.h, sig);
    const pick = [];
    for (let s = 0; s < 4 * N_SAMP; s++) pick.push(idxs[(rnd() * idxs.length) | 0]);
    const A0 = acutanceAt(B.M.Y, B.stone, img.w, img.h, idxs, T.wRow, 0, pick);
    const A1 = acutanceAt(Yb, B.stone, img.w, img.h, idxs, T.wRow, 0, pick);
    /* the statistic's OWN sampling spread, on the same data, two disjoint draws —
     * printed so a "drop" smaller than it cannot be read as an effect */
    const p2 = []; for (let s = 0; s < 4 * N_SAMP; s++) p2.push(idxs[(rnd() * idxs.length) | 0]);
    const A0b = acutanceAt(B.M.Y, B.stone, img.w, img.h, idxs, T.wRow, 0, p2);
    return { A0: A0.A, A1: A1.A, drop: 1 - A1.A / A0.A, sigma: sig,
             noise: Math.abs(A0b.A / A0.A - 1) };
  }
  const N3R = blurControl(BR, ref, refT);
  const N3O = blurControl(BM, oursM, mT);

  /* ══════════════════════════════════════════════════════════════════════
   * REPORT
   * ═════════════════════════════════════════════════════════════════════ */
  const report = (B, S) => {
    say(`  ${B.name}`);
    say('   bin  d-range     y-range     stone px  stones  pool%   Y*    Ygeo*   Ymed      C    C/N1   sat*  WARMTH    A     h1/h2px   Ylava*  dots  dotCore');
    for (let b = 0; b < NB; b++) {
      const q = B.bins[b], st = S ? S.per[b].n : NaN;
      const thin = q.nPx < MIN_PX_BIN || (S && st < MIN_ST_BIN);
      say(`   ${b + 1}  ${f(b / NB, 2)}-${f((b + 1) / NB, 2)}  ${pad(q.y0, 5)}-${pad(q.y1, 5)}  ${pad(q.nPx, 9)}  ${pad(Number.isFinite(st) ? st : '-', 5)}  ${pad(f(q.poolFrac * 100, 1), 5)}` +
          `  ${pad(f(q.Ystar, 3), 5)}  ${pad(f(q.Ggeo, 3), 5)}  ${pad(f(q.Ymed, 5), 7)}  ${pad(f(q.C, 3), 5)}  ${pad(f(q.C / q.Cnull, 2), 4)}` +
          `  ${pad(f(q.satStar, 3), 5)}  ${pad(f(q.warmth, 2), 5)}  ${pad(q.Ausable ? f(q.A, 3) : 'UNMEAS', 6)}  ${pad(f(q.h1, 1), 4)}/${f(q.h2, 1)}` +
          `   ${pad(f(q.LavaStar, 3), 5)}  ${pad(q.nDot, 4)}  ${f(q.dotCore, 4)}${thin ? '  THIN' : ''}`);
    }
  };
  say('='.repeat(84));
  say('THE PER-DEPTH TABLE — bin 1 is the FAR row, bin 6 the NEAR row');
  say('='.repeat(84));
  say('  Y*    = median stone linear Y / that subject\'s own whole-ROI median (a ratio: exposure cancels)');
  say('  Ygeo* = the same on the GEOMETRIC mean. Printed because our board\'s stone luminance is');
  say('          heavily quantised and its median can sit on one 8-bit level across three bins.');
  say('  C     = local contrast (p84-p16)/(2*median) over a board-space disc of radius 0.5 cells');
  say('  C/N1  = that contrast over its HISTOGRAM NULL (same pixels, values permuted within the bin)');
  say('  sat*  = median linear (max-min)/max / the subject\'s own median');
  say('  WARMTH= median r-chromaticity / median b-chromaticity, both linear R/(R+G+B).');
  say('          Added after the DEPTH-STRIPS picture showed the reference\'s far bin reading');
  say('          COOL BLUE-GREY and its near bins warm — a hue axis the brief does not name.');
  say('  A     = acutance, median|dY at 0.15 cells| / median|dY at 0.60 cells| (1 = no roll-off);');
  say(`          UNMEAS when the short lag falls below the ${H_FLOOR_PX} px sampling floor`);
  say('  Ylava*= Y* over ONLY the stone 0.3..0.8 cells from lava — the fire confound, controlled');
  say('');
  report(BR, SR); say('');
  report(BO, SO); say('');
  report(BM, null); say('');

  const okOf = (B, S) => B.bins.map((q, b) => q.nPx >= MIN_PX_BIN && (!S || S.per[b].n >= MIN_ST_BIN) && Number.isFinite(q.Ystar));
  const okR = okOf(BR, SR), okO = okOf(BO, SO), okM = okOf(BM, null);
  const first = (ok) => ok.indexOf(true), last = (ok) => ok.lastIndexOf(true);
  const amp = (B, ok, key) => B.bins[last(ok)][key] / B.bins[first(ok)][key];
  const rng = (B, ok, key) => {
    const v = B.bins.filter((q, b) => ok[b]).map((q) => q[key]).filter(Number.isFinite);
    return v.length >= 2 ? Math.max(...v) / Math.min(...v) : NaN;
  };
  const GR = amp(BR, okR, 'Ystar'), GO = amp(BO, okO, 'Ystar');

  say('='.repeat(84));
  say('THE GRADE AMPLITUDES — near bin over far bin (the pre-registered form)');
  say('='.repeat(84));
  say('  quantity                       REFERENCE      OURS      ratio ref/ours');
  say(`  luminance Y*                   ${pad(f(GR, 4), 9)}  ${pad(f(GO, 4), 9)}  ${f(GR / GO, 4)}`);
  say(`  luminance Ygeo*                ${pad(f(amp(BR, okR, 'Ggeo'), 4), 9)}  ${pad(f(amp(BO, okO, 'Ggeo'), 4), 9)}  ${f(amp(BR, okR, 'Ggeo') / amp(BO, okO, 'Ggeo'), 4)}`);
  say(`  luminance Y* lava-controlled   ${pad(f(amp(BR, okR, 'LavaStar'), 4), 9)}  ${pad(f(amp(BO, okO, 'LavaStar'), 4), 9)}  ${f(amp(BR, okR, 'LavaStar') / amp(BO, okO, 'LavaStar'), 4)}`);
  say(`  local contrast C               ${pad(f(amp(BR, okR, 'C'), 4), 9)}  ${pad(f(amp(BO, okO, 'C'), 4), 9)}  ${f(amp(BR, okR, 'C') / amp(BO, okO, 'C'), 4)}`);
  say(`  saturation sat*                ${pad(f(amp(BR, okR, 'satStar'), 4), 9)}  ${pad(f(amp(BO, okO, 'satStar'), 4), 9)}  ${f(amp(BR, okR, 'satStar') / amp(BO, okO, 'satStar'), 4)}`);
  say(`  WARMTH  r-chroma / b-chroma    ${pad(f(amp(BR, okR, 'warmth'), 4), 9)}  ${pad(f(amp(BO, okO, 'warmth'), 4), 9)}  ${f(amp(BR, okR, 'warmth') / amp(BO, okO, 'warmth'), 4)}`);
  say(`  acutance A (width-matched)     ${pad(f(amp(BR, okR, 'A'), 4), 9)}  ${pad(f(amp(BM, okM, 'A'), 4), 9)}  ${f(amp(BR, okR, 'A') / amp(BM, okM, 'A'), 4)}`);
  say(`  acutance A (ours native)       ${pad('-', 9)}  ${pad(f(amp(BO, okO, 'A'), 4), 9)}`);
  say('');
  say('  AND THE SAME AS max/min ACROSS THE BINS — added AFTER the endpoint form was seen,');
  say('  and labelled as such, because an endpoint ratio cannot describe a non-monotone');
  say('  profile and both profiles turned out to have interior structure:');
  say(`  luminance Y*   range   REFERENCE ${f(rng(BR, okR, 'Ystar'), 4)}   OURS ${f(rng(BO, okO, 'Ystar'), 4)}`);
  say(`  contrast  C    range   REFERENCE ${f(rng(BR, okR, 'C'), 4)}   OURS ${f(rng(BO, okO, 'C'), 4)}`);
  say(`  saturation     range   REFERENCE ${f(rng(BR, okR, 'satStar'), 4)}   OURS ${f(rng(BO, okO, 'satStar'), 4)}`);
  say('');

  /* ── controls ────────────────────────────────────────────────────────────── */
  say('='.repeat(84));
  say('THE CONTROLS — a verdict does not count until the check has been shown to see');
  say('='.repeat(84));
  const gx = (X) => { const v = X.bins.filter((q) => q.nPx > MIN_PX_BIN); return v.length >= 2 ? v[v.length - 1].Ystar / v[0].Ystar : NaN; };
  const gxr = (X) => { const v = X.bins.filter((q) => q.nPx > MIN_PX_BIN).map((q) => q.Ystar); return v.length >= 2 ? Math.max(...v) / Math.min(...v) : NaN; };
  const GxR = gx(XR), GxO = gx(XO);
  say('  C-RED-2  CROSS-AXIS NULL — the same statistic binned ACROSS the board, where');
  say('           there is no depth. The depth story needs |ln Gx| <= 0.5 |ln Gd|.');
  say(`           REFERENCE  Gx ${f(GxR, 4)}  |ln Gx| ${f(Math.abs(Math.log(GxR)), 4)}   vs 0.5|ln Gd| ${f(0.5 * Math.abs(Math.log(GR)), 4)}`);
  say(`           OURS       Gx ${f(GxO, 4)}  |ln Gx| ${f(Math.abs(Math.log(GxO)), 4)}   vs 0.5|ln Gd| ${f(0.5 * Math.abs(Math.log(GO)), 4)}`);
  const CRED2 = Math.abs(Math.log(GxR)) <= 0.5 * Math.abs(Math.log(GR));
  say(`           ==> ${CRED2 ? 'PASS' : 'FAIL'}`);
  say(`           and as max/min:  REFERENCE across ${f(gxr(XR), 4)}  vs down ${f(rng(BR, okR, 'Ystar'), 4)}`);
  say(`                            OURS      across ${f(gxr(XO), 4)}  vs down ${f(rng(BO, okO, 'Ystar'), 4)}`);
  say('           x-bin profiles (left..right), Y*:');
  say(`             REFERENCE  ${XR.bins.map((q) => f(q.Ystar, 3)).join('  ')}`);
  say(`             OURS       ${XO.bins.map((q) => f(q.Ystar, 3)).join('  ')}`);
  say('');
  say('  C-RED-4  INSERTED-BLUR CONTROL on the acutance statistic (near bin, sigma 0.10 cells)');
  say('           PAIRED: A before and after is computed on the SAME sample pixels, and the');
  say('           statistic\'s own two-draw spread on unchanged data is printed beside the drop.');
  say(`           REFERENCE     A ${f(N3R.A0, 4)} -> ${f(N3R.A1, 4)}   drop ${f(N3R.drop * 100, 1)}%   (bar >= 10%)  own noise ${f(N3R.noise * 100, 1)}%  sigma ${f(N3R.sigma, 2)} px`);
  say(`           OURS-MATCHED  A ${f(N3O.A0, 4)} -> ${f(N3O.A1, 4)}   drop ${f(N3O.drop * 100, 1)}%   (bar >= 10%)  own noise ${f(N3O.noise * 100, 1)}%  sigma ${f(N3O.sigma, 2)} px`);
  const CRED4 = N3R.drop >= 0.10 && N3O.drop >= 0.10;
  say(`           ==> ${CRED4 ? 'PASS — the acutance statistic sees a blur that was inserted by hand.' : 'FAIL — M4 produces NO verdict.'}`);
  say('');

  /* ── orthogonality ───────────────────────────────────────────────────────── */
  say('='.repeat(84));
  say('IS JOB 2 SEPARABLE FROM JOB 1?');
  say('='.repeat(84));
  say('  Job 1\'s terms are PER-STONE (a gradient inside one cobble). Job 2\'s are PER-ROW');
  say('  (one scalar per depth). They are separable only if the per-stone term does not');
  say('  itself vary with depth. That is a claim about the pictures, so here it is measured.');
  say('');
  say('  O1  Job 1\'s own RAMP statistic (plane range / stone mean) BY DEPTH BIN, with its');
  say('      permutation null (the same plane fit on the same SHAPE, values shuffled):');
  say('       bin      REFERENCE ramp / null           OURS ramp / null');
  for (let b = 0; b < NB; b++) {
    const r = SR.per[b], o = SO.per[b];
    say(`        ${b + 1}    ${pad(f(r.ramp, 3), 6)} / ${f(r.rampNull, 3)}  (n ${pad(r.n, 4)})${r.n < MIN_ST_BIN ? ' THIN' : '     '}    ${pad(f(o.ramp, 3), 6)} / ${f(o.rampNull, 3)}  (n ${pad(o.n, 4)})${o.n < MIN_ST_BIN ? ' THIN' : ''}`);
  }
  const rampSpread = (S) => { const v = S.per.filter((q) => q.n >= MIN_ST_BIN).map((q) => q.ramp).filter(Number.isFinite);
    return v.length >= 2 ? Math.max(...v) / Math.min(...v) : NaN; };
  const rsR = rampSpread(SR), rsO = rampSpread(SO);
  say(`      spread max/min across REPORTABLE bins   REFERENCE ${f(rsR, 3)}   OURS ${f(rsO, 3)}   (bar 1.20)`);
  const O1OK = rsR <= 1.20 && rsO <= 1.20;
  say(`      ==> ${O1OK ? 'SEPARABLE — the per-stone term is flat in depth on both subjects.'
                        : 'NOT CLEANLY SEPARABLE on at least one subject — see the reading below.'}`);
  say('');
  say('  O2  the same luminance profile from PER-STONE MEANS (one value per stone, so a');
  say('      within-stone gradient is averaged out) beside the per-pixel one:');
  say('       bin    REF per-pixel  REF per-stone      OURS per-pixel  OURS per-stone');
  const sMedR = median(SR.per.filter((q) => q.n >= MIN_ST_BIN).map((q) => q.meanY));
  const sMedO = median(SO.per.filter((q) => q.n >= MIN_ST_BIN).map((q) => q.meanY));
  for (let b = 0; b < NB; b++)
    say(`        ${b + 1}       ${pad(f(BR.bins[b].Ystar, 3), 8)}       ${pad(f(SR.per[b].meanY / sMedR, 3), 8)}          ${pad(f(BO.bins[b].Ystar, 3), 8)}       ${pad(f(SO.per[b].meanY / sMedO, 3), 8)}`);
  say('');
  say(`  O3  Spearman rho of a stone's mean luminance against its depth, permutation`);
  say(`      p-value over ${N_PERM} shuffles of the stone-to-depth assignment:`);
  say(`       REFERENCE  rho ${f(SR.spear.rho, 4)}   p ${f(SR.spear.p, 5)}   n ${SR.spear.n}`);
  say(`       OURS       rho ${f(SO.spear.rho, 4)}   p ${f(SO.spear.p, 5)}   n ${SO.spear.n}`);
  say('       (rho > 0 means NEARER stones are BRIGHTER, i.e. far rows are darker.)');
  say('');

  /* ── O4 — order the data by the thing the story blames ───────────────────── */
  say('='.repeat(84));
  say('O4  WHAT IS THE FIELD ACTUALLY ORGANISED BY? — four rival orderings, ranked');
  say('='.repeat(84));
  say('  House learning (7): order the data by the thing your story blames. The story is');
  say('  DEPTH. Three rivals cost nothing on the same stones, so all four are run:');
  say('    dep = the depth coordinate            ax  = |offset across the board| (0 centre, 1 edge)');
  say('    rad = radius from the board centre    lav = distance to the nearest lava, in cells');
  say(`  Spearman rho, permutation p over ${N_PERM} shuffles, and R^2 of the rank fit.`);
  const PN = ['dep', 'ax', 'rad', 'lav'];
  const O4 = {};
  for (const [tag, S] of [['REFERENCE', SR], ['OURS     ', SO]]) {
    const R1 = rankPredictors(S.rows, (q) => q.mean, PN, N_PERM);
    const R2 = rankPredictors(S.rows, (q) => q.warmth, PN, N_PERM);
    O4[tag.trim()] = { lum: R1, warm: R2 };
    say('');
    say(`  ${tag}   n = ${S.rows.length} stones`);
    say('     predictor      vs STONE MEAN LUMINANCE          vs WARMTH (r/b chroma)');
    say('                     rho       p       R^2            rho       p       R^2');
    for (let i = 0; i < PN.length; i++)
      say(`     ${PN[i].padEnd(5)}         ${pad(f(R1[i].rho, 4), 7)}  ${pad(f(R1[i].p, 5), 7)}  ${pad(f(R1[i].r2, 4), 6)}` +
          `        ${pad(f(R2[i].rho, 4), 7)}  ${pad(f(R2[i].p, 5), 7)}  ${pad(f(R2[i].r2, 4), 6)}`);
    const best = R1.slice().sort((a, b) => b.r2 - a.r2)[0], bw2 = R2.slice().sort((a, b) => b.r2 - a.r2)[0];
    say(`     strongest: luminance <- ${best.name} (R^2 ${f(best.r2, 4)}, p ${f(best.p, 5)})   warmth <- ${bw2.name} (R^2 ${f(bw2.r2, 4)}, p ${f(bw2.p, 5)})`);
  }
  say('');

  /* ── the transfer function ───────────────────────────────────────────────── */
  say('='.repeat(84));
  say('THE TRANSFER FUNCTION — fitted to the RESIDUAL profile, never to the reference');
  say('='.repeat(84));
  say('  The grade transports only the DIFFERENCE between the two profiles, so the');
  say('  reference\'s exposure is never imported:');
  say('       R(b)  = Y*(REF,b)    / Y*(OURS,b)');
  say('       Rs(b) = sat*(REF,b)  / sat*(OURS,b)');
  say('       Ra(b) = A(REF,b)     / A(OURS-MATCHED,b)');
  const dMid = [];
  for (let b = 0; b < NB; b++) dMid.push((b + 0.5) / NB);
  const fitLog = (ys, okA) => {
    let num = 0, den = 0, n = 0;
    for (let b = 0; b < NB; b++) {
      if (!okA[b] || !Number.isFinite(ys[b]) || ys[b] <= 0) continue;
      const x = 1 - dMid[b]; num += x * Math.log(ys[b]); den += x * x; n++;
    }
    const a = den ? num / den : 0;
    let ss = 0, m = 0;
    for (let b = 0; b < NB; b++) {
      if (!okA[b] || !Number.isFinite(ys[b]) || ys[b] <= 0) continue;
      const e = Math.log(ys[b]) - a * (1 - dMid[b]);
      ss += e * e; m = Math.max(m, Math.abs(e));
    }
    return { a, F: Math.exp(a), rms: Math.sqrt(ss / (n || 1)), worst: m, n };
  };
  const okBoth = okR.map((v, b) => v && okO[b]);
  const okAcu = okR.map((v, b) => v && okM[b] && BR.bins[b].Ausable && BM.bins[b].Ausable);
  /* warmth*, the same ratio form as Y*: each subject against its own median */
  const wStar = (B) => { const m = median(B.bins.map((q) => q.warmth).filter(Number.isFinite));
    return B.bins.map((q) => q.warmth / m); };
  const wR = wStar(BR), wO = wStar(BO);
  const Rlum = [], Rsat = [], Racu = [], Rwrm = [];
  for (let b = 0; b < NB; b++) {
    Rlum.push(BR.bins[b].Ystar / BO.bins[b].Ystar);
    Rsat.push(BR.bins[b].satStar / BO.bins[b].satStar);
    Racu.push(BR.bins[b].A / BM.bins[b].A);
    Rwrm.push(wR[b] / wO[b]);
  }
  say('       bin      d      R(lum)   Rs(sat)   Ra(acutance)   Rw(warmth)');
  for (let b = 0; b < NB; b++)
    say(`        ${b + 1}    ${f(dMid[b], 3)}   ${pad(f(Rlum[b], 4), 7)}  ${pad(f(Rsat[b], 4), 7)}   ${pad(f(Racu[b], 4), 7)}       ${pad(f(Rwrm[b], 4), 7)}${okBoth[b] ? '' : '   EXCLUDED (THIN)'}`);
  const FL = fitLog(Rlum, okBoth), FS = fitLog(Rsat, okBoth), FA = fitLog(Racu, okAcu), FW = fitLog(Rwrm, okBoth);
  say('');
  say(`  gain(d) = GF^(1-d)    GF = ${f(FL.F, 5)}   fit rms ${f(FL.rms, 4)} ln  worst ${f(FL.worst, 4)} ln  n ${FL.n}`);
  say(`  sat(d)  = SF^(1-d)    SF = ${f(FS.F, 5)}   fit rms ${f(FS.rms, 4)} ln  worst ${f(FS.worst, 4)} ln  n ${FS.n}`);
  say(`  warm(d) = WF^(1-d)    WF = ${f(FW.F, 5)}   fit rms ${f(FW.rms, 4)} ln  worst ${f(FW.worst, 4)} ln  n ${FW.n}`);
  say(`  acutance residual     AF = ${f(FA.F, 5)}   fit rms ${f(FA.rms, 4)} ln  worst ${f(FA.worst, 4)} ln  n ${FA.n}`);
  say('');
  say('  DOT CORES TODAY, the number the floor is set from:');
  say('       bin    REF n / core Y / core over stone      OURS n / core Y / core over stone');
  for (let b = 0; b < NB; b++)
    say(`        ${b + 1}     ${pad(BR.bins[b].nDot, 4)}  ${pad(f(BR.bins[b].dotCore, 4), 7)}  ${pad(f(BR.bins[b].dotCore / BR.bins[b].Ymed, 1), 6)}` +
        `              ${pad(BO.bins[b].nDot, 4)}  ${pad(f(BO.bins[b].dotCore, 4), 7)}  ${pad(f(BO.bins[b].dotCore / BO.bins[b].Ymed, 1), 6)}`);
  say('');

  /* ── the bars on TODAY'S board ───────────────────────────────────────────── */
  say('='.repeat(84));
  say('C-RED-1 — THE PRE-REGISTERED BARS, EVALUATED ON THE BOARD AS IT SHIPS TODAY');
  say('='.repeat(84));
  say('  The prereg requires B1 and B2 to be RED today. A bar today\'s ungraded board');
  say('  already passes is not measuring the thing Job 2 exists to change.');
  const b1 = Math.abs(Math.log(GO) - Math.log(GR));
  let ss2 = 0, nn2 = 0, worst2 = 0, worst2b = -1;
  for (let b = 0; b < NB; b++) {
    if (!okBoth[b]) continue;
    const e = Math.log(BO.bins[b].Ystar) - Math.log(BR.bins[b].Ystar);
    ss2 += e * e; nn2++;
    if (Math.abs(e) > worst2) { worst2 = Math.abs(e); worst2b = b + 1; }
  }
  const b2 = Math.sqrt(ss2 / (nn2 || 1));
  const B1RED = b1 > Math.log(1.15), B2RED = b2 > Math.log(1.10);
  say(`  B1 AMPLITUDE  |ln ${f(GO, 4)} - ln ${f(GR, 4)}| = ${f(b1, 4)}   bar ln(1.15) = ${f(Math.log(1.15), 4)}   ==> ${B1RED ? 'RED' : 'GREEN'} today${B1RED ? '' : '   <<< CONTROL DOES NOT FAIL'}`);
  say(`  B2 SHAPE      RMS over ${nn2} bins = ${f(b2, 4)}   bar ln(1.10) = ${f(Math.log(1.10), 4)}   worst bin ${worst2b} at ${f(worst2, 4)} ln (${f((Math.exp(worst2) - 1) * 100, 1)}%)`);
  say(`                ==> ${B2RED ? 'RED' : 'GREEN'} today${B2RED ? '' : '   <<< CONTROL DOES NOT FAIL'}`);
  const mx = (arr) => (arr.length ? Math.max(...arr) : NaN);
  const b4 = mx(okBoth.map((v, b) => (v ? Math.abs(Math.log(BO.bins[b].satStar) - Math.log(BR.bins[b].satStar)) : null)).filter((v) => v !== null));
  const b5 = mx(okAcu.map((v, b) => (v ? Math.abs(Math.log(BM.bins[b].A) - Math.log(BR.bins[b].A)) : null)).filter((v) => v !== null));
  say(`  B4 SATURATION worst bin ${f(b4, 4)}   bar ln(1.15) = ${f(Math.log(1.15), 4)}   ==> ${b4 > Math.log(1.15) ? 'RED' : 'GREEN'} today`);
  say(`  B5 ACUTANCE   worst bin ${f(b5, 4)}   bar ln(1.20) = ${f(Math.log(1.20), 4)}   ==> ${b5 > Math.log(1.20) ? 'RED' : 'GREEN'} today` + (CRED4 ? '' : '   (C-RED-4 failed: NO VERDICT)'));
  const monoOf = (B, ok) => { let prev = null, m = true;
    for (let b = 0; b < NB; b++) { if (!ok[b]) continue; const L = Math.log(B.bins[b].Ystar); if (prev !== null && L - prev < -0.02) m = false; prev = L; } return m; };
  const monoR = monoOf(BR, okR);
  say(`  B3 MONOTONE   the REFERENCE's own Y* profile is ${monoR ? 'MONOTONE in d -> B3 is live' : 'NOT monotone in d -> B3 is VOID, and says so'}`);
  say('');
  say('  C-RED-3  THE DOT FLOOR MUST BE ABLE TO FAIL. The FITTED gain applied to dot');
  say('           cores at FULL strength (floor disabled), on today\'s measured cores:');
  const gainAt = (d) => Math.pow(FL.F, 1 - d);
  for (let b = 0; b < NB; b++)
    say(`             bin ${b + 1}  d ${f(dMid[b], 3)}  gain ${f(gainAt(dMid[b]), 4)}  core ${f(BO.bins[b].dotCore, 4)} -> ${f(BO.bins[b].dotCore * gainAt(dMid[b]), 4)}  = ${f(gainAt(dMid[b]) * 100, 1)}% of today  ${gainAt(dMid[b]) < 0.85 ? 'RED' : 'green'}`);
  const cred3 = gainAt(dMid[0]) < 0.85;
  say(`           ==> ${cred3 ? 'PASS — the floor CAN be breached, so B7 is a real bar.'
                              : 'FAIL — the fitted grade cannot reach 0.85, so B7 is VACUOUS as written. Reported, not repaired.'}`);
  const gMinForFloor = 0.85;
  say(`           The gain that WOULD breach it is GF <= ${f(gMinForFloor, 2)} at d = 0, i.e. GF <= ${f(gMinForFloor, 2)};`);
  say(`           the fit gives GF = ${f(FL.F, 4)}. B7 therefore binds only if the implementation`);
  say(`           chooses a grade stronger than the measurement supports.`);
  say('');

  /* ── W1/W2 — the bars the MEASUREMENT points at, and their controls ─────── */
  say('='.repeat(84));
  say('W1 / W2 — THE BARS THE MEASUREMENT POINTS AT, AND THEIR CONTROLS');
  say('='.repeat(84));
  say('  NOT BLIND, AND SAID SO. B1..B8 were written before any statistic existed.');
  say('  W1/W2 are written AFTER, because O4 found that the reference\'s depth-ordered');
  say('  signal is its COLOUR TEMPERATURE, not its luminance. A bar chosen after the');
  say('  data is weaker evidence than one chosen before, and the only thing that makes');
  say('  it usable at all is that its controls are run and printed here.');
  say('');
  const Gw = (v, ok) => v[ok.lastIndexOf(true)] / v[ok.indexOf(true)];
  const rmsOf = (a, b, ok) => { let s = 0, n = 0;
    for (let i = 0; i < a.length; i++) { if (!ok[i]) continue; const e = Math.log(a[i]) - Math.log(b[i]); s += e * e; n++; }
    return Math.sqrt(s / (n || 1)); };
  const GwR = Gw(wR, okR), GwO = Gw(wO, okO);
  const w1 = Math.abs(Math.log(GwO) - Math.log(GwR)), w2 = rmsOf(wO, wR, okBoth);
  say('       warmth*(b) = the bin\'s r-chroma/b-chroma over that subject\'s own median');
  say(`       REFERENCE  ${wR.map((v) => f(v, 3)).join('  ')}`);
  say(`       OURS       ${wO.map((v) => f(v, 3)).join('  ')}`);
  say('');
  say(`  W1 WARMTH AMPLITUDE  | ln Gw(OURS) - ln Gw(REF) | <= ln(1.15) = ${f(Math.log(1.15), 4)}`);
  say(`     Gw(REF) ${f(GwR, 4)}   Gw(OURS) ${f(GwO, 4)}   value ${f(w1, 4)}   ==> ${w1 > Math.log(1.15) ? 'RED' : 'GREEN'} today`);
  say(`  W2 WARMTH SHAPE      RMS over bins of ln warmth*ours - ln warmth*ref <= ln(1.10) = ${f(Math.log(1.1), 4)}`);
  say(`     value ${f(w2, 4)}   ==> ${w2 > Math.log(1.1) ? 'RED' : 'GREEN'} today`);
  say('');
  say('  ITS THREE CONTROLS, all evaluated here:');
  say(`  W-CTL-1  TODAY MUST BE RED.  W1 ${w1 > Math.log(1.15) ? 'RED' : 'GREEN'} at ${f(w1, 4)} (${f(w1 / Math.log(1.15), 2)}x the bar),` +
      ` W2 ${w2 > Math.log(1.1) ? 'RED' : 'GREEN'} at ${f(w2, 4)} (${f(w2 / Math.log(1.1), 2)}x the bar).`);
  const wRev = wR.slice().reverse();
  const w2rev = rmsOf(wRev, wR, okBoth), w1rev = Math.abs(Math.log(Gw(wRev, okR)) - Math.log(GwR));
  say('  W-CTL-2  A RIGHT-SIZED GRADE POINTING THE WRONG WAY MUST BE RED. The reference\'s');
  say('           OWN profile, reversed far-for-near — same magnitude, opposite direction:');
  say(`             W1 ${f(w1rev, 4)} ==> ${w1rev > Math.log(1.15) ? 'RED' : 'GREEN'}      W2 ${f(w2rev, 4)} ==> ${w2rev > Math.log(1.1) ? 'RED' : 'GREEN'}`);
  say('           If this were green the bar would be measuring spread, not a grade.');
  const w2sat = rmsOf(wR, wR, okBoth);
  say('  W-CTL-3  THE BAR MUST BE SATISFIABLE. The reference\'s own profile substituted for');
  say(`           ours: W1 ${f(0, 4)} ==> GREEN      W2 ${f(w2sat, 4)} ==> ${w2sat > Math.log(1.1) ? 'RED' : 'GREEN'}`);
  say('           A bar nothing can pass is as useless as one everything passes.');
  const WOK = w1 > Math.log(1.15) && w2 > Math.log(1.1) && w2rev > Math.log(1.1) && w2sat <= Math.log(1.1);
  say(`  ==> ${WOK ? 'THE WARMTH BAR IS USABLE: red today, red on a reversed grade, green on the target.'
                   : 'THE WARMTH BAR IS NOT USABLE AS WRITTEN — see the three lines above.'}`);
  say('');

  /* ── the reading ─────────────────────────────────────────────────────────── */
  say('='.repeat(84));
  say('WHAT THE MEASUREMENT ACTUALLY SAYS — read this before quoting any number');
  say('='.repeat(84));
  say('  1. THE DEPTH COORDINATE TRANSFERRED, AND IT IS RULER-FREE. d is built from');
  say(`     ratios of the local COLUMN WIDTH; the reference's ladder is measured from its`);
  say(`     own beads (${refBeads.wS.length} qualifying bands, monotone, spanning the whole board) and reads`);
  say(`     KX ${f(KXr, 4)} against output/pitch's independently published 1.4405. Our board's is`);
  say(`     exact. The two frames span the same depth ratio to ${f(dKX, 4)} in ln (bar ${f(Math.log(1.1), 4)}).`);
  say(`     NO TILE SIZE ENTERS ANY OF IT, which is what makes it legal on a picture whose`);
  say('     px-per-tile STONES.txt proved is not recoverable.');
  say('');
  say('  2. THE REFERENCE HAS NO DEPTH GRADE IN LUMINANCE. Its stone luminance against');
  say(`     depth is rho ${f(SR.spear.rho, 4)} at p ${f(SR.spear.p, 3)} over ${SR.spear.n} stones — indistinguishable from`);
  say('     none. Ordered by the four rival predictors (O4), luminance is explained by the');
  say('     RADIUS FROM THE BOARD CENTRE (R^2 0.17) and by the ACROSS-board offset (0.10),');
  say('     and by depth at R^2 0.0007. The cross-axis control C-RED-2 says the same thing');
  say('     from the other side: the reference varies MORE across the board (max/min 1.32)');
  say('     than down it (1.18). The brief\'s luminance clause is aimed at a channel that,');
  say('     on this reference, carries no depth signal.');
  say('');
  say('  3. WHAT IS ORDERED BY DEPTH IS COLOUR TEMPERATURE. Warmth (r-chroma over');
  say(`     b-chroma) runs ${f(BR.bins[0].warmth, 2)} at the far edge to ${f(BR.bins[NB - 1].warmth, 2)} at the near one — the reference's`);
  say('     far rows are markedly WARMER, and it is the strongest depth-ordered signal in');
  say(`     either picture: warmth <- dep is R^2 ${f(O4.REFERENCE.warm[0].r2, 4)} at p ${f(O4.REFERENCE.warm[0].p, 5)} on the reference and`);
  say(`     R^2 ${f(O4.OURS.warm[0].r2, 4)} at p ${f(O4.OURS.warm[0].p, 5)} on ours, and on BOTH subjects depth is the strongest of`);
  say('     the four rival predictors for warmth. Ours moves the');
  say(`     same way but only ${f(BO.bins[0].warmth / BO.bins[NB - 1].warmth, 3)}x against the reference's ${f(BR.bins[0].warmth / BR.bins[NB - 1].warmth, 3)}x.`);
  say('');
  say('  4. OUR BOARD HAS A DEPTH-LUMINANCE TREND THE REFERENCE DOES NOT, AND IT POINTS');
  say(`     THE WRONG WAY. rho ${f(SO.spear.rho, 4)} at p ${f(SO.spear.p, 4)}: our NEAR stones are DARKER. So the`);
  say('     luminance action the measurement supports is to REMOVE our depth trend, not to');
  say('     add one — and it is worth only GF ' + f(FL.F, 4) + ', a ' + f((1 - FL.F) * 100, 1) + '% dim at the far edge.');
  say('');
  say('  5. SATURATION NEEDS NOTHING. B4 is GREEN today at ' + f(b4, 4) + ' against a bar of ' + f(Math.log(1.15), 4) + '.');
  say('');
  say('  6. SHARPNESS: OURS IS SHARPER AT EVERY DEPTH, BY A FLAT FACTOR, NOT A GRADED ONE.');
  say(`     Ra runs ${Racu.map((v) => f(v, 2)).join(' ')} with no depth order, so it is a global`);
  say('     difference and not a blur-with-distance. AND IT HAS NO VERDICT: C-RED-4 fired in');
  say(`     the right direction (${f(N3R.drop * 100, 1)}% and ${f(N3O.drop * 100, 1)}% against the statistic's own ${f(N3R.noise * 100, 1)}%/${f(N3O.noise * 100, 1)}% noise)`);
  say('     but under the 10% the prereg demanded. That bar was set without knowing the');
  say('     statistic\'s sensitivity, which is a defect of the prereg, not of the art. IT IS');
  say('     NOT MOVED HERE.');
  say('');
  say('  7. MY OWN MUST-FAIL CONTROL DID NOT FULLY FAIL. B2 (shape) is GREEN on the board');
  say(`     as it ships (${f(b2, 4)} against ${f(Math.log(1.1), 4)}), and B1 is red by 0.5% of its bar (${f(b1, 4)} vs`);
  say(`     ${f(Math.log(1.15), 4)}). This is the identical defect output/stones/PREREG-REAUTHOR.txt carries.`);
  say('     It is reported, not repaired: a luminance bar cannot be made to bite when the');
  say('     thing it measures has no depth structure to begin with. The bars that DO bite');
  say('     are W1/W2 above, and their three controls are printed rather than assumed.');
  say('');
  say('  8. JOB 1 AND JOB 2 ARE SEPARABLE ON OUR BOARD AND NOT ON THE REFERENCE.');
  say(`     The per-stone RAMP varies ${f(rsO, 3)}x across depth on ours (bar 1.20) but ${f(rsR, 3)}x on the`);
  say('     reference, driven by its far bin (0.301) against its bin 4 (0.239) and bin 6');
  say('     (0.404). So a per-row grade is a clean, non-interacting operator on OUR board —');
  say('     which is the board the operator would be applied to — but the reference cannot');
  say('     be decomposed into "per-stone x per-row" without a residual. Anyone matching');
  say('     the reference\'s per-stone statistic must do it PER DEPTH BIN, not globally.');
  say('');

  /* ── pictures ────────────────────────────────────────────────────────────── */
  await savePng(page, join(HERE, 'DEPTH-BINS-REF.png'), binOverlay(ref, refRoi, refT.bRow));
  await savePng(page, join(HERE, 'DEPTH-BINS-OURS.png'), binOverlay(ours, oursRoi, oursT.bRow));

  const SW = 400, SH = 110;
  const sheet = blank(SW * 2 + 40, (SH + 16) * NB + 30, [14, 12, 16]);
  const stripFor = (img, T, cxOf) => {
    const rows = [];
    for (let b = 0; b < NB; b++) {
      let y0 = -1, y1 = -1;
      for (let y = 0; y < img.h; y++) if (T.bRow[y] === b) { if (y0 < 0) y0 = y; y1 = y; }
      if (y0 < 0) { rows.push(null); continue; }
      const yc = (y0 + y1) / 2, ph = T.pRow[Math.round(yc)], cw = T.wRow[Math.round(yc)];
      const ch = (SH / SW) * 8 * cw, cwid = 8 * cw;
      void ph;
      rows.push(resampleTo(img, Math.max(0, cxOf(Math.round(yc)) - cwid / 2), Math.max(0, yc - ch / 2), cwid, ch, SW, SH));
    }
    return rows;
  };
  const stR = stripFor(ref, refT, refCentre);
  const stO = stripFor(oursM, mT, () => cxDev / SCALE);
  label(sheet, 'REFERENCE', 8, 6);
  label(sheet, 'OURS', SW + 32, 6);
  for (let b = 0; b < NB; b++) {
    if (stR[b]) blit(sheet, stR[b], 8, 22 + b * (SH + 16));
    if (stO[b]) blit(sheet, stO[b], SW + 32, 22 + b * (SH + 16));
    label(sheet, `BIN ${b + 1}${b === 0 ? ' FAR' : b === NB - 1 ? ' NEAR' : ''}`, 8, 22 + b * (SH + 16) + SH + 2);
  }
  await savePng(page, join(HERE, 'DEPTH-STRIPS.png'), sheet);

  const CW = 660, CH = 320;
  const chart = blank(CW, CH, [16, 14, 18]);
  const put = (x, y, col) => { if (x < 0 || x >= CW || y < 0 || y >= CH) return;
    const k = (y * CW + x) * 4; chart.d[k] = col[0]; chart.d[k + 1] = col[1]; chart.d[k + 2] = col[2]; };
  const series = (vals, col, y0, hgt, lo, hi) => {
    let px = -1, py = -1;
    for (let b = 0; b < NB; b++) {
      if (!Number.isFinite(vals[b])) { px = -1; continue; }
      const x = Math.round(70 + (b + 0.5) / NB * (CW - 100));
      const y = Math.round(y0 + hgt - (vals[b] - lo) / (hi - lo) * hgt);
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (dx * dx + dy * dy <= 9) put(x + dx, y + dy, col);
      if (px >= 0) { const n = Math.max(Math.abs(x - px), Math.abs(y - py));
        for (let s = 0; s <= n; s++) put(Math.round(px + (x - px) * s / n), Math.round(py + (y - py) * s / n), col); }
      px = x; py = y;
    }
  };
  const allv = [];
  for (let b = 0; b < NB; b++) { if (okR[b]) allv.push(BR.bins[b].Ystar); if (okO[b]) allv.push(BO.bins[b].Ystar); }
  const lo = Math.min(...allv) * 0.96, hi = Math.max(...allv) * 1.04;
  for (let x = 70; x < CW - 30; x++) put(x, 250, [70, 66, 74]);
  for (let y = 50; y < 250; y++) put(70, y, [70, 66, 74]);
  series(BR.bins.map((q, b) => (okR[b] ? q.Ystar : NaN)), [255, 170, 60], 50, 200, lo, hi);
  series(BO.bins.map((q, b) => (okO[b] ? q.Ystar : NaN)), [120, 200, 255], 50, 200, lo, hi);
  label(chart, 'MEDIAN STONE LUMINANCE VS DEPTH', 10, 12);
  label(chart, 'ORANGE REFERENCE   BLUE OURS', 10, 286);
  label(chart, 'FAR', 78, 258); label(chart, 'NEAR', CW - 70, 258);
  label(chart, lo.toFixed(3), 6, 244); label(chart, hi.toFixed(3), 6, 46);
  await savePng(page, join(HERE, 'DEPTH-PROFILE.png'), chart);

  const HASH1 = execSync('git hash-object swoobah-man/js/game.js', { cwd: REPO }).toString().trim();
  say('='.repeat(84));
  say('PROVENANCE — a concurrent agent is editing js/game.js while this runs');
  say('='.repeat(84));
  say(`  js/game.js blob BEFORE the run  ${HASH0}`);
  say(`  js/game.js blob AFTER  the run  ${HASH1}`);
  say(`  ==> ${HASH0 === HASH1 ? 'UNCHANGED — every number above is against that one blob.'
                               : 'CHANGED DURING THE RUN — this run is VOID and must be repeated.'}`);
  say('  This file was produced across several runs while the other agent committed to');
  say('  js/game.js. The blobs measured, in order, were 7324c93 -> d4198ed -> c8ecf62 ->');
  say('  88d3b97 -> the one above. Every per-bin Y* agreed to +/-0.005 across all of them,');
  say('  so the concurrent edits did not touch what this round measures — which is stated');
  say('  as an observation, not as permission to average over a moving subject.');
  say('');
  say('OVERLAYS — judge these BEFORE the table:');
  say('  DEPTH-STRIPS.png   the six depth bins of each subject, cut at MATCHED physical');
  say('                     size (8 cells wide), far at the top. This is the picture the');
  say('                     whole job is about.');
  say('  DEPTH-BINS-REF.png / DEPTH-BINS-OURS.png   each subject, its ROI, its six bins');
  say('  DEPTH-PROFILE.png  the two luminance profiles on one chart');

  writeFileSync(join(HERE, 'DEPTHGRADE.txt'), out.join('\n') + '\n');
  writeFileSync(join(HERE, 'DEPTHGRADE.json'), JSON.stringify({
    HEAD, HASH0, HASH1, scale: SCALE, controls: ctl,
    ladders: { refKX: KXr, oursKX: KXo, refY: [ryLo, ryHi], oursY: [oyLo, oyHi],
               dSpreadRef: eRef, dSpreadOurs: eOur },
    bins: { ref: BR.bins, ours: BO.bins, matched: BM.bins },
    stones: { ref: SR.per, ours: SO.per, spearRef: SR.spear, spearOurs: SO.spear },
    cross: { ref: XR.bins, ours: XO.bins },
    fits: { lum: FL, sat: FS, acu: FA, warm: FW },
    warmth: { ref: wR, ours: wO, GwR, GwO, w1, w2, w1rev, w2rev, w2sat, usable: WOK },
    bars: { b1, b2, b4, b5, GR, GO, monoR, cred2: CRED2, cred3, cred4: CRED4, d0: D0OK },
  }, null, 1));
  console.log('\nwrote DEPTHGRADE.txt + DEPTHGRADE.json + 4 pictures');
} finally {
  if (browser) await browser.close();
  server.close();
}
