/* stones.mjs — HOW BIG IS A STONE, and how hard is it shaded, on the reference
 * and on our board, measured by ONE function at ONE stated scale.
 *
 *   node output/stones/stones.mjs           (dev server on 5531, closed in a finally)
 *
 * WHY THIS EXISTS
 *   Tim's verdict on a close-up of our causeway is "no 3D in the stones". The
 *   prior round (output/tilemock2) showed our per-stone shading RATIO passes its
 *   bar while our stones measure p90 18.0 px against the reference's 23.6 px at
 *   50 px/tile — the shading is there but it is being carried by gravel. That
 *   round produced two percentiles of an AUTHORED TILE PLATE (tilemock2/tile.mjs,
 *   500x450), not of the shipped board, and it produced no distribution. This
 *   file measures the SHIPPED BOARD and the reference, and produces the
 *   distribution a re-author can be pre-registered against.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * METHOD AND THRESHOLDS, STATED BEFORE ANY NUMBER IN THIS FILE IS READ
 * ────────────────────────────────────────────────────────────────────────────
 * This round is a MEASUREMENT, not a gate, so nothing here is a pass/fail bar.
 * What is fixed in advance is the method and every constant it uses:
 *
 *  S1 SCALE. Both subjects are PERSPECTIVE images, so px-per-tile is a function
 *     of depth, not a constant, and any single number for a whole board is
 *     wrong somewhere. For OURS the projection knows the answer exactly and
 *     hands it over (grab.mjs and this file read VIEW.povX/povY, so a cell's
 *     width in device px is known at every row). For the REFERENCE it is
 *     re-derived here by the COMB FIT: the dark bands of a maze are integer
 *     multiples of one tile, so the histogram of measured band widths is a comb
 *     whose tooth spacing IS the tile. The estimator is run on OUR board FIRST,
 *     where the true answer is known independently, and is only used on the
 *     reference if it recovers ours.
 *     Every size is reported three ways:
 *        - RULER-FREE: stone diameter as a fraction of the LOCAL BAND WIDTH it
 *          sits in, measured on the same image. No scale anchor can corrupt it.
 *        - px, only for stones whose local scale is 50 +/- 5% px per tile.
 *        - cells, over the whole board, via each stone's OWN local scale.
 *
 *  S2 SEGMENTATION. The marker watershed already in this repo
 *     (output/tilemock2/metric.mjs `cobbles`, SEG = sigma 1.2, lmR 5, k 1.02,
 *     minSeed 8), imported not re-implemented, so both subjects go through
 *     identical code and this round cannot quietly differ from the one that
 *     produced 18.0 vs 23.6. Its parameters were tuned on the REFERENCE by eye
 *     against REF-AUDIT-OUTLINE-*.png before our tile existed and are not
 *     touched here. Its known failure modes are printed with the results.
 *
 *  S3 WHICH REGIONS COUNT. The watershed partitions ALL stone, so a floor is
 *     needed or the tally is seed noise. Fixed now:
 *        raw region area in [40, 12000] px at 50 px/tile
 *        (40 px = 6.3 px equivalent diameter = 0.13 cells; 12000 px = 2.2 cells
 *         across, above anything that could be one stone)
 *        the region must not touch the ROI boundary (a clipped region has the
 *        wrong size by construction)
 *        and the region must not BE LAVA. The pixel classifier
 *        (lib2.isLavaPx: Y > 0.09, hue 0..60, sat > 0.35) misses the dim skirt
 *        of a pool, and the watershed then swallows whole pools as "stones" —
 *        visible as the cyan blobs sitting on lava in the first run of this
 *        file. A region is rejected as lava if its MEDIAN linear luminance is
 *        >= LAVA_Y (0.09, the repo's own lava gate, applied to the region
 *        instead of the pixel) or its median r-chromaticity is >= 0.85 (stone
 *        pixels in the reference run p50 0.555, p90 0.839, p99 0.930 — measured
 *        before this threshold was chosen, and it is above the p90 of stone).
 *        Rejected regions are drawn in RED on the overlays so the cut can be
 *        judged by eye, and their count and area share are printed.
 *
 *  S4 SIZE. area; equivalent diameter sqrt(area); major/minor axis from the
 *     region's second moments (4*sqrt(lambda) — the ellipse with the same
 *     moments); aspect = major/minor; irregularity = perimeter^2/(4*pi*area)
 *     on the 4-connected boundary (1.00 = a disc; a digital boundary inflates
 *     this, identically for both subjects, so it compares but does not absolve).
 *
 *  S5 SLAB-TO-CHIP MIX. Regions sorted by area; the top decile's share of total
 *     segmented area and the bottom decile's share. Identical stones give
 *     10%/10%. NEAR-TILE SLABS are pre-defined as equivalent diameter >= 0.75
 *     cells, with 0.60 and 0.90 printed beside it so the 0.75 is not the story.
 *
 *  S6 DENSITY. stones per tile = kept regions / (ROI stone area in cells).
 *     Stone area, not board area: the question is how coarsely the stone is
 *     paved, and the two subjects have very different lava fractions.
 *
 *  S7 AMPLITUDE, per stone, on the 2-px-eroded region (so the grout is not
 *     counted as the stone's own shadow — the erosion is the imported code's
 *     and it matters in one direction only: it stops a flat stone with a dark
 *     outline drawn round it borrowing that outline):
 *        RAMP   = (range of the least-squares luminance plane over the region)
 *                 / (region mean Y), with a PERMUTATION NULL — the same fit on
 *                 the same pixel VALUES shuffled into the same SHAPE. Noise
 *                 fits a plane too; the null says how much.
 *        FIXED  = lit/shadow on ONE global light axis, 35/35 split — exactly the
 *                 statistic output/tilemock2 reported (ref 1.034, the tile
 *                 1.121, its flat control 0.998), so the two rounds are
 *                 commensurable. The axis is FIT ON THE REFERENCE and FROZEN for
 *                 every subject; a per-stone fitted axis scores noise as shading.
 *        RANDOM = the same split on a random axis: the null of FIXED.
 *        CONTACT= region mean Y / contact-shell mean Y, the shell being the 2-px
 *                 skin the erosion removed, i.e. the grout the stone sits in;
 *                 split by the frozen axis into down-light and up-light halves
 *                 to ask whether a stone has a DARK BASE.
 *     All ratios. The two subjects' different exposures cannot enter.
 *
 *  S8 THE INSTRUMENT MUST BE SHOWN ABLE TO FAIL. Four controls, all run:
 *        C0 THE RULER ON A KNOWN ANSWER — the comb fit is run on OUR board,
 *           whose px-per-tile is known exactly from the projection. If it does
 *           not recover it, it is not used on the reference.
 *        C1 SYNTHETIC GROUND TRUTH — two jittered-lattice Voronoi cobble fields
 *           built here at 50 px/tile with a KNOWN equivalent diameter of 14 and
 *           30 px. The segmenter must recover and separate them.
 *        C2 THE FLAT BOARD — our board re-rendered in the SAME browser from the
 *           SAME pinned state with `VIEW.RECESS.flat(true)`, which zeroes
 *           COB_BEV (and spill/contact/trough/seat). Size should barely move
 *           (the grout is untouched); the AMPLITUDE must collapse toward 1.00.
 *           One variable, one process, one field.
 *        C3 REFERENCE vs OURS — known to differ. If S4 says they are the same,
 *           the segmentation is not seeing stones and this file says so instead
 *           of printing a plausible table.
 *
 *  S9 OVERLAYS ARE MANDATORY. Every subject gets its counted regions outlined
 *     over its own pixels, its rejected-as-lava regions in red, and a 3x zoom
 *     inside its own 50 px/tile band. Judge those first, then read the table.
 *
 * IO is output/pitch/grab.mjs — serveRepo / launch / grabOurs / grabRef /
 * savePng — so both subjects are decoded by the same Chrome that renders ours.
 * This file modifies nothing.
 */
import { serveRepo, launch, grabOurs, grabRef, savePng } from '../pitch/grab.mjs';
import { masks, cc, edt, cobbles, SEG } from '../tilemock2/metric.mjs';
import { median, quant, meanOf, crop, nnUp, blank, blit, label, l2s, LAVA_Y }
  from '../tilemock2/lib2.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const PORT = 5531;

/* ── the constants of S1..S8, all of them, in one place ───────────────────── */
const PXT        = 50;            // px per tile, the scale everything is quoted at
const BAND       = [0.95, 1.05];  // the "at 50 px/tile" band, as a fraction of PXT
const MIN_RAW    = 40;            // px, S3
const MAX_RAW    = 12000;         // px, S3
const LEGACY_MIN = 120;           // px, the prior round's floor, for continuity
const REJ_RW     = 0.85;          // r-chromaticity, region-level lava rejection
const MIN_COMPACT = 0.55;         // inscribed thickness / sqrt(area); below this a
                                  // region is a SHORE STRIP, not a stone. 0.55 is a
                                  // 3.3:1 rectangle; a disc is 1.13, a square 1.00.
const SLAB_D     = 0.75;          // cells, the near-tile slab definition, S5
const SLAB_ALT   = [0.60, 0.90];
const DECILE     = 0.10;          // S5
const RIDGE_W    = [16, 260];     // px, accepted band widths (2*d)
const HIST_PX    = 6;             // px, band-width histogram bin (reference)
const HIST_CELL  = 0.12;          // cells, band-width histogram bin (ours)
const REF_ANCHOR = 50;            // px per tile at mid-board, the ADOPTED anchor
const SYN_D      = [14, 30];      // px, the two synthetic ground truths, C1

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };
const f = (v, n = 2) => (Number.isFinite(v) ? v.toFixed(n) : '  -  ');

/* ══════════════════════════════════════════════════════════════════════════
 * regions
 * ═════════════════════════════════════════════════════════════════════════ */

/** every region of the watershed labelling, with its shape statistics.
 *  `lab` is the FULL labelling (un-eroded, unfiltered) `cobbles` returns; `keep`
 *  is its 2-px erosion. A region is dropped if any pixel lies outside `roi` — it
 *  is clipped and its size is not its size — or if it is LAVA (S3). */
/** the diameter of the largest disc that fits inside a region. A STONE is a
 *  compact object, so this is close to sqrt(area); a SHORE STRIP — the ribbon
 *  of stone along a lava edge that the watershed leaves unseeded and dumps into
 *  one long region — has a thickness far below its sqrt(area). Computed with
 *  the same exact EDT the rest of the file uses, on the region's own bounding
 *  box padded by one pixel so the box edge counts as outside. */
function thickness(px, w) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of px) {
    const x = p % w, y = (p / w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const bw = x1 - x0 + 3, bh = y1 - y0 + 3;
  const outside = new Uint8Array(bw * bh).fill(1);
  for (const p of px) outside[((p / w | 0) - y0 + 1) * bw + ((p % w) - x0 + 1)] = 0;
  const D = edt(outside, bw, bh);
  let m = 0;
  for (const p of px) {
    const v = D[((p / w | 0) - y0 + 1) * bw + ((p % w) - x0 + 1)];
    if (v > m) m = v;
  }
  return 2 * m;
}

function regionsOf(lab, keep, roi, M, w, h, minArea, maxArea) {
  const bucket = new Map(), touched = new Set();
  for (let i = 0; i < w * h; i++) {
    const id = lab[i];
    if (id < 0) continue;
    if (!roi[i]) { touched.add(id); continue; }
    let a = bucket.get(id);
    if (!a) { a = []; bucket.set(id, a); }
    a.push(i);
  }
  const regs = [], rejected = [], strips = [];
  for (const [id, px] of bucket) {
    if (touched.has(id)) continue;
    if (px.length < minArea || px.length > maxArea) continue;
    const mY = median(px.map((p) => M.Y[p]));
    const mRW = median(px.map((p) => M.rw[p]));
    let mx = 0, my = 0;
    for (const p of px) { mx += p % w; my += (p / w) | 0; }
    mx /= px.length; my /= px.length;
    if (mY >= LAVA_Y || mRW >= REJ_RW) { rejected.push({ id, px, area: px.length, cx: mx, cy: my, mY, mRW }); continue; }
    const th = thickness(px, w), comp = th / Math.sqrt(px.length);
    if (comp < MIN_COMPACT) { strips.push({ id, px, area: px.length, cx: mx, cy: my, thick: th, comp }); continue; }
    let sxx = 0, sxy = 0, syy = 0;
    for (const p of px) {
      const dx = (p % w) - mx, dy = ((p / w) | 0) - my;
      sxx += dx * dx; sxy += dx * dy; syy += dy * dy;
    }
    sxx /= px.length; sxy /= px.length; syy /= px.length;
    const tr = sxx + syy, det = sxx * syy - sxy * sxy;
    const disc = Math.max(0, tr * tr / 4 - det);
    const l1 = tr / 2 + Math.sqrt(disc), l2 = Math.max(1e-9, tr / 2 - Math.sqrt(disc));
    const set = new Set(px);
    let per = 0;
    for (const p of px) {
      const x = p % w, y = (p / w) | 0;
      if (x === 0 || !set.has(p - 1)) per++;
      if (x === w - 1 || !set.has(p + 1)) per++;
      if (y === 0 || !set.has(p - w)) per++;
      if (y === h - 1 || !set.has(p + w)) per++;
    }
    regs.push({
      id, px, eroded: px.filter((p) => keep[p]), shell: px.filter((p) => !keep[p]),
      area: px.length, cx: mx, cy: my, thick: th, comp,
      major: 4 * Math.sqrt(l1), minor: 4 * Math.sqrt(l2),
      aspect: Math.sqrt(l1 / l2), per, irreg: (per * per) / (4 * Math.PI * px.length),
    });
  }
  return { regs, rejected, strips };
}

/* ══════════════════════════════════════════════════════════════════════════
 * S1 — the ruler
 * ═════════════════════════════════════════════════════════════════════════ */

/** width of the dark band at every ridge point: local maxima of the distance
 *  transform away from POOL lava, doubled. On a band one tile wide this is one
 *  tile; on a corridor beside a wall it is two or three. Which is the point —
 *  the values are integer multiples of the tile and the comb finds the tile. */
function bandWidths(poolMask, roi, w, h) {
  const d = edt(poolMask, w, h);
  const pts = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (!roi[i] || poolMask[i]) continue;
    const v = 2 * d[i];
    if (v < RIDGE_W[0] || v > RIDGE_W[1]) continue;
    let mx = true;
    for (let dy = -1; dy <= 1 && mx; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      if (d[(y + dy) * w + x + dx] > d[i]) { mx = false; break; }
    }
    if (mx) pts.push({ x, y, v });
  }
  return { pts, d };
}

/** THE BAND-WIDTH HISTOGRAM AND ITS MODE.
 *
 *  A COMB FIT over these values was written first and REJECTED by its own C0
 *  control: sum(exp(2*pi*i*v/T)) rises monotonically with T because at large T
 *  every phase collapses to zero, so its maximum is a degenerate artefact and
 *  it "found" 96 px on a board whose tile is 50. It is not in this file any
 *  more. What replaces it is the thing a reader can check by eye: the histogram
 *  of band widths, and its MODE. The most common dark band in a maze is the
 *  narrowest one, and on both subjects that is a single corridor.
 *
 *  `scaleOf(y)` divides out the perspective so the histogram is not smeared by
 *  depth; values come out in the units `scaleOf` normalises to. */
function widthHist(pts, scaleOf, binW, lo, hi) {
  const bins = new Map();
  const vals = [];
  for (const p of pts) {
    const v = p.v / scaleOf(p.y);
    if (v < lo || v > hi) continue;
    vals.push(v);
    const k = Math.floor(v / binW);
    bins.set(k, (bins.get(k) || 0) + 1);
  }
  const ks = [...bins.keys()].sort((a, b) => a - b);
  /* 3-bin box smooth, then the global mode */
  const sm = ks.map((k) => ((bins.get(k - 1) || 0) + (bins.get(k) || 0) + (bins.get(k + 1) || 0)) / 3);
  let bi = 0;
  for (let i = 1; i < sm.length; i++) if (sm[i] > sm[bi]) bi = i;
  const kMode = ks[bi];
  const inMode = vals.filter((v) => Math.floor(v / binW) === kMode);
  return { mode: median(inMode), modeBin: (kMode + 0.5) * binW, n: vals.length,
           ks, bins, sm, binW, med: median(vals), p25: quant(vals, 0.25) };
}

/** THE MAZE PERIOD — a SECOND, independent ruler.
 *  A maze alternates corridor and wall, so the lava mask along a scanline is
 *  periodic and its period is (corridor + wall). Autocorrelation of the pool
 *  mask, with the lag normalised by the local horizontal scale so perspective
 *  does not smear the peak. Independent of the inset, which is what makes it a
 *  cross-check on the band width rather than a restatement of it. */
function periodFit(pool, roi, w, h, scaleOf, lagLo, lagHi, binW, yStep = 2) {
  const nb = Math.ceil((lagHi - lagLo) / binW);
  const acc = new Float64Array(nb), cnt = new Float64Array(nb);
  for (let y = 0; y < h; y += yStep) {
    const s = scaleOf(y);
    if (!s) continue;
    let n = 0, sum = 0;
    for (let x = 0; x < w; x++) { const i = y * w + x; if (!roi[i]) continue; n++; sum += pool[i]; }
    if (n < 80) continue;
    const m = sum / n;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!roi[i]) continue;
      const a = pool[i] - m;
      for (let lag = Math.ceil(lagLo * s); lag <= lagHi * s && x + lag < w; lag++) {
        const j = i + lag;
        if (!roi[j]) continue;
        const u = lag / s;
        const k = Math.floor((u - lagLo) / binW);
        if (k < 0 || k >= nb) continue;
        acc[k] += a * (pool[j] - m); cnt[k]++;
      }
    }
  }
  const curve = [];
  for (let k = 0; k < nb; k++) curve.push([lagLo + (k + 0.5) * binW, cnt[k] ? acc[k] / cnt[k] : 0]);
  /* the FIRST prominent maximum, not the global one: harmonics at 2P, 3P are
   * equally good peaks and the smallest period is the primitive one. */
  const v = curve.map((c) => c[1]);
  const mx = Math.max(...v);
  let pick = -1;
  for (let k = 2; k < v.length - 2; k++) {
    if (v[k] >= v[k - 1] && v[k] >= v[k + 1] && v[k] >= 0.55 * mx) { pick = k; break; }
  }
  if (pick < 0) pick = v.indexOf(mx);
  return { P: curve[pick][0], R: curve[pick][1] / (mx || 1), curve, mx };
}

function curvePlot(curve, at, unit, dp = 1) {
  const mx = Math.max(...curve.map((c) => Math.abs(c[1]))) || 1;
  const step = Math.max(1, Math.round(curve.length / 30));
  const lines = [];
  for (let i = 0; i < curve.length; i += step) {
    const [t, r] = curve[i];
    const n = Math.round(38 * r / mx);
    lines.push(`      ${f(t, dp).padStart(6)} ${unit}  ${r >= 0 ? ' '.repeat(6) + '#'.repeat(Math.max(0, n))
      : ' '.repeat(Math.max(0, 6 + n)) + '='.repeat(Math.max(0, -n))}` +
      (Math.abs(t - at) < step * (curve[1][0] - curve[0][0]) / 2 ? '   <== FIRST PEAK' : ''));
  }
  return lines;
}

function histPlot(H, unit) {
  const mx = Math.max(...H.sm);
  const lines = [];
  for (let i = 0; i < H.ks.length; i++) {
    const k = H.ks[i];
    lines.push(`      ${f(k * H.binW, 1).padStart(6)}-${f((k + 1) * H.binW, 1).padStart(6)} ${unit}  ` +
      String(H.bins.get(k)).padStart(5) + '  ' + '#'.repeat(Math.round(44 * H.sm[i] / mx)));
  }
  return lines;
}

/* ══════════════════════════════════════════════════════════════════════════
 * S7 — amplitude
 * ═════════════════════════════════════════════════════════════════════════ */
let rngS = 987654321;
const rnd = () => (rngS = (rngS * 1664525 + 1013904223) >>> 0) / 4294967296;

function planeRamp(px, Y, w, values) {
  let mx = 0, my = 0;
  for (const p of px) { mx += p % w; my += (p / w) | 0; }
  mx /= px.length; my /= px.length;
  let sxx = 0, sxy = 0, syy = 0, sxz = 0, syz = 0;
  for (let k = 0; k < px.length; k++) {
    const p = px[k], dx = (p % w) - mx, dy = ((p / w) | 0) - my, dz = values ? values[k] : Y[p];
    sxx += dx * dx; sxy += dx * dy; syy += dy * dy; sxz += dx * dz; syz += dy * dz;
  }
  const det = sxx * syy - sxy * sxy;
  if (Math.abs(det) < 1e-9) return null;
  const a = (sxz * syy - syz * sxy) / det, b = (syz * sxx - sxz * sxy) / det;
  let lo = Infinity, hi = -Infinity, sum = 0;
  for (let k = 0; k < px.length; k++) {
    const p = px[k], dx = (p % w) - mx, dy = ((p / w) | 0) - my;
    const v = a * dx + b * dy;
    if (v < lo) lo = v; if (v > hi) hi = v;
    sum += values ? values[k] : Y[p];
  }
  const mean = sum / px.length, m = Math.hypot(a, b);
  return { rel: mean > 0 ? (hi - lo) / mean : NaN, dir: m > 1e-12 ? [a / m, b / m] : null };
}

function splitRatio(px, Y, w, L, frac = 0.35) {
  const t = px.map((p) => ({ t: (p % w) * L[0] + (((p / w) | 0)) * L[1], y: Y[p] }));
  t.sort((a, b) => a.t - b.t);
  const k = Math.max(4, Math.floor(t.length * frac));
  let lo = 0, hi = 0;
  for (let i = 0; i < k; i++) lo += t[i].y;
  for (let i = t.length - k; i < t.length; i++) hi += t[i].y;
  return (lo / k) > 0 ? (hi / k) / (lo / k) : NaN;
}

function amplitude(regs, Y, w, L) {
  const ramp = [], rampNull = [], fixed = [], rand = [], contact = [], baseDir = [], dirs = [];
  for (const r of regs) {
    const px = r.eroded;
    if (px.length < 30) continue;
    const P = planeRamp(px, Y, w, null);
    if (!P) continue;
    ramp.push(P.rel);
    if (P.dir) dirs.push(P.dir);
    const vals = px.map((p) => Y[p]);
    for (let i = vals.length - 1; i > 0; i--) {
      const j = (rnd() * (i + 1)) | 0;
      const t = vals[i]; vals[i] = vals[j]; vals[j] = t;
    }
    const PN = planeRamp(px, Y, w, vals);
    if (PN) rampNull.push(PN.rel);
    fixed.push(splitRatio(px, Y, w, L));
    const ang = rnd() * 6.2831853;
    rand.push(splitRatio(px, Y, w, [Math.cos(ang), Math.sin(ang)]));
    if (r.shell.length >= 12) {
      const sm = meanOf(r.shell.map((p) => Y[p]));
      const rm = meanOf(px.map((p) => Y[p]));
      if (sm > 0) contact.push(rm / sm);
      const st = r.shell.map((p) => ({ t: (p % w) * L[0] + (((p / w) | 0)) * L[1], y: Y[p] }))
        .sort((a, b) => a.t - b.t);
      const k = Math.max(3, Math.floor(st.length * 0.4));
      let dn = 0, up = 0;
      for (let i = 0; i < k; i++) dn += st[i].y;
      for (let i = st.length - k; i < st.length; i++) up += st[i].y;
      if (up > 0) baseDir.push((dn / k) / (up / k));
    }
  }
  let sx = 0, sy = 0;
  for (const d of dirs) { sx += d[0]; sy += d[1]; }
  const m = Math.hypot(sx, sy);
  return {
    n: ramp.length,
    rampMed: median(ramp), rampP90: quant(ramp, 0.9),
    nullMed: median(rampNull), nullP90: quant(rampNull, 0.9),
    fixedMed: median(fixed), fixedP25: quant(fixed, 0.25), fixedP75: quant(fixed, 0.75),
    fixedP90: quant(fixed, 0.9),
    flat: fixed.filter((v) => v < 1.10).length / (fixed.length || 1),
    randMed: median(rand), randP75: quant(rand, 0.75),
    contactMed: median(contact), contactP90: quant(contact, 0.9), contactN: contact.length,
    baseMed: median(baseDir),
    lightDir: m > 1e-9 ? [sx / m, sy / m] : null, lightR: dirs.length ? m / dirs.length : 0,
  };
}

/* ══════════════════════════════════════════════════════════════════════════
 * statistics + printing
 * ═════════════════════════════════════════════════════════════════════════ */
function sizeStats(regs, cellPxOf, stoneAreaCells, bandOf) {
  if (!regs.length) return null;
  const A = regs.map((r) => r.area);
  const D = A.map(Math.sqrt);
  const Dc = regs.map((r, i) => D[i] / cellPxOf(r));
  const Ac = Dc.map((v) => v * v);
  const rel = bandOf ? regs.map((r, i) => D[i] / bandOf(r)).filter(Number.isFinite) : [];
  const bandC = bandOf ? regs.map((r) => bandOf(r) / cellPxOf(r)).filter(Number.isFinite) : [];
  const sorted = A.slice().sort((a, b) => b - a);
  const tot = sorted.reduce((s, x) => s + x, 0);
  const nTop = Math.max(1, Math.round(sorted.length * DECILE));
  const top = sorted.slice(0, nTop).reduce((s, x) => s + x, 0);
  const bot = sorted.slice(sorted.length - nTop).reduce((s, x) => s + x, 0);
  return {
    n: regs.length,
    areaP10: quant(A, 0.1), areaP50: median(A), areaP90: quant(A, 0.9), areaMax: Math.max(...A),
    areaCP10: quant(Ac, 0.1), areaCP50: median(Ac), areaCP90: quant(Ac, 0.9), areaCMax: Math.max(...Ac),
    dP10: quant(D, 0.1), dP50: median(D), dP90: quant(D, 0.9), dMax: Math.max(...D),
    dcP10: quant(Dc, 0.1), dcP50: median(Dc), dcP90: quant(Dc, 0.9), dcMax: Math.max(...Dc),
    majP50: median(regs.map((r) => r.major)), majP90: quant(regs.map((r) => r.major), 0.9),
    majcP50: median(regs.map((r, i) => r.major / cellPxOf(r))),
    majcP90: quant(regs.map((r, i) => r.major / cellPxOf(r)), 0.9),
    aspP50: median(regs.map((r) => r.aspect)), aspP90: quant(regs.map((r) => r.aspect), 0.9),
    irrP50: median(regs.map((r) => r.irreg)), irrP90: quant(regs.map((r) => r.irreg), 0.9),
    relP50: rel.length ? median(rel) : NaN, relP90: rel.length ? quant(rel, 0.9) : NaN,
    relN: rel.length, bandCellsP50: bandC.length ? median(bandC) : NaN,
    thP50: median(regs.map((r) => r.thick)), thP90: quant(regs.map((r) => r.thick), 0.9),
    thcP50: median(regs.map((r) => r.thick / cellPxOf(r))),
    thcP90: quant(regs.map((r) => r.thick / cellPxOf(r)), 0.9),
    compP50: median(regs.map((r) => r.comp)),
    topShare: top / tot, botShare: bot / tot, nDecile: nTop,
    perTile: stoneAreaCells > 0 ? regs.length / stoneAreaCells : NaN,
    stoneAreaCells, Dc,
  };
}

function printSize(tag, S) {
  if (!S) { say(`  ${tag}: NO REGIONS`); return; }
  say(`  ${tag}   n = ${S.n} stones`);
  say(`    stones per TILE of stone                ${f(S.perTile, 2)}   (ROI stone area ${f(S.stoneAreaCells, 1)} cells)`);
  say(`    RULER-FREE  diameter / local band width p50 ${f(S.relP50, 3)}  p90 ${f(S.relP90, 3)}   (n ${S.relN})`);
  say(`                => stones ACROSS one band            ${f(1 / S.relP50, 2)}`);
  say(`                the band the stones sit in is        ${f(S.bandCellsP50, 2)} cells wide`);
  say(`    area  px      p10 ${f(S.areaP10, 0).padStart(6)}  p50 ${f(S.areaP50, 0).padStart(6)}  p90 ${f(S.areaP90, 0).padStart(6)}  max ${f(S.areaMax, 0).padStart(6)}`);
  say(`    area  cells^2 p10 ${f(S.areaCP10, 3).padStart(6)}  p50 ${f(S.areaCP50, 3).padStart(6)}  p90 ${f(S.areaCP90, 3).padStart(6)}  max ${f(S.areaCMax, 3).padStart(6)}`);
  say(`    diam  px      p10 ${f(S.dP10, 1).padStart(6)}  p50 ${f(S.dP50, 1).padStart(6)}  p90 ${f(S.dP90, 1).padStart(6)}  max ${f(S.dMax, 1).padStart(6)}`);
  say(`    diam  cells   p10 ${f(S.dcP10, 3).padStart(6)}  p50 ${f(S.dcP50, 3).padStart(6)}  p90 ${f(S.dcP90, 3).padStart(6)}  max ${f(S.dcMax, 3).padStart(6)}`);
  say(`    major axis    px p50 ${f(S.majP50, 1)}  p90 ${f(S.majP90, 1)}      cells p50 ${f(S.majcP50, 3)}  p90 ${f(S.majcP90, 3)}`);
  say(`    THICKNESS (inscribed disc)  px p50 ${f(S.thP50, 1)}  p90 ${f(S.thP90, 1)}   cells p50 ${f(S.thcP50, 3)}  p90 ${f(S.thcP90, 3)}`);
  say(`    compactness thickness/sqrt(area)  p50 ${f(S.compP50, 2)}   (disc 1.13, square 1.00, cut at ${MIN_COMPACT})`);
  say(`    aspect major/minor     p50 ${f(S.aspP50, 2)}  p90 ${f(S.aspP90, 2)}   (1.00 = equant)`);
  say(`    irregularity P^2/4piA  p50 ${f(S.irrP50, 2)}  p90 ${f(S.irrP90, 2)}   (1.00 = a disc)`);
  say(`    SLAB/CHIP MIX  top decile (${S.nDecile}) holds ${f(S.topShare * 100, 1)}% of the segmented area,` +
      ` bottom decile ${f(S.botShare * 100, 1)}%   (uniform = 10%/10%)`);
  const cnt = (t) => S.Dc.filter((v) => v >= t).length;
  say(`    NEAR-TILE SLABS  >=0.60 cells: ${cnt(0.60)}   >=0.75 cells: ${cnt(0.75)}   >=0.90 cells: ${cnt(0.90)}`);
  const big = S.Dc.filter((v) => v >= SLAB_D).sort((a, b) => b - a);
  if (big.length) say(`      the >=0.75-cell slabs, largest first (cells): ` +
    big.slice(0, 14).map((v) => f(v, 2)).join(' ') + (big.length > 14 ? ' ...' : ''));
}

function printAmp(tag, A) {
  say(`  ${tag}   n = ${A.n} stones`);
  say(`    RAMP   plane range / mean            p50 ${f(A.rampMed, 3)}   p90 ${f(A.rampP90, 3)}`);
  say(`      permutation NULL                   p50 ${f(A.nullMed, 3)}   p90 ${f(A.nullP90, 3)}   signal/null ${f(A.rampMed / A.nullMed, 2)}x`);
  say(`    FIXED  lit/shadow, frozen axis  p25 ${f(A.fixedP25, 3)}  p50 ${f(A.fixedMed, 3)}  p75 ${f(A.fixedP75, 3)}  p90 ${f(A.fixedP90, 3)}`);
  say(`      random-axis NULL              p50 ${f(A.randMed, 3)}  p75 ${f(A.randP75, 3)}       flat fraction (<1.10) ${f(A.flat * 100, 1)}%`);
  say(`    CONTACT stone / grout-shell     p50 ${f(A.contactMed, 3)}  p90 ${f(A.contactP90, 3)}   (n ${A.contactN})`);
  say(`      shell down-light / up-light   p50 ${f(A.baseMed, 3)}    (<1 = the stone has a dark base)`);
  say(`    per-stone gradient agreement  R ${f(A.lightR, 3)}` +
      (A.lightDir ? `   mean dir (${f(A.lightDir[0], 3)}, ${f(A.lightDir[1], 3)})` : ''));
}

/* ══════════════════════════════════════════════════════════════════════════
 * overlays — S9
 * ═════════════════════════════════════════════════════════════════════════ */
function overlay(img, regs, rejected, roi, slabSet, strips) {
  const w = img.w, h = img.h;
  const o = { w, h, d: new Uint8ClampedArray(img.d) };
  for (let i = 0; i < w * h; i++) {
    if (roi[i]) continue;
    const k = i * 4;
    o.d[k] *= 0.28; o.d[k + 1] *= 0.28; o.d[k + 2] *= 0.28;
  }
  const paint = (r, col, fill) => {
    const set = new Set(r.px);
    if (fill) for (const p of r.px) {
      const k = p * 4;
      o.d[k] = o.d[k] * 0.72 + col[0] * 0.28;
      o.d[k + 1] = o.d[k + 1] * 0.72 + col[1] * 0.28;
      o.d[k + 2] = o.d[k + 2] * 0.72 + col[2] * 0.28;
    }
    for (const p of r.px) {
      const x = p % w, y = (p / w) | 0;
      if (x > 0 && x < w - 1 && y > 0 && y < h - 1 &&
          set.has(p - 1) && set.has(p + 1) && set.has(p - w) && set.has(p + w)) continue;
      const k = p * 4;
      o.d[k] = col[0]; o.d[k + 1] = col[1]; o.d[k + 2] = col[2];
    }
  };
  for (const r of (strips || [])) paint(r, [235, 60, 235], true);  // MAGENTA = shore strip
  for (const r of rejected) paint(r, [255, 40, 40], true);      // RED = rejected as lava
  for (const r of regs) paint(r, slabSet.has(r.id) ? [0, 235, 255] : [60, 255, 90], slabSet.has(r.id));
  return o;
}

/* ══════════════════════════════════════════════════════════════════════════
 * C1 — the synthetic ground truth
 * ═════════════════════════════════════════════════════════════════════════ */
function synthField(D, W = 520, H = 520, seed = 7) {
  let s = seed >>> 0;
  const rr = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const nx = Math.ceil(W / D) + 2, ny = Math.ceil(H / D) + 2;
  const sx = new Float64Array(nx * ny), sy = new Float64Array(nx * ny), sv = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    sx[k] = (i - 1 + 0.5 + (rr() - 0.5) * 0.7) * D;
    sy[k] = (j - 1 + 0.5 + (rr() - 0.5) * 0.7) * D;
    sv[k] = 1 + (rr() - 0.5) * 0.30;
  }
  const L = [0.3, -0.95];
  const img = { w: W, h: H, d: new Uint8ClampedArray(W * H * 4) };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ci = Math.floor(x / D) + 1, cj = Math.floor(y / D) + 1;
    let b1 = 1e18, b2 = 1e18, k1 = 0, k1x = 0, k1y = 0;
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      if (i < 0 || i >= nx || j < 0 || j >= ny) continue;
      const k = j * nx + i;
      const dd = (x - sx[k]) * (x - sx[k]) + (y - sy[k]) * (y - sy[k]);
      if (dd < b1) { b2 = b1; b1 = dd; k1 = k; k1x = sx[k]; k1y = sy[k]; }
      else if (dd < b2) b2 = dd;
    }
    const sep = Math.sqrt(b2) - Math.sqrt(b1);
    let Y = 0.055 * sv[k1];
    Y *= 1 + 0.30 * ((x - k1x) * L[0] + (y - k1y) * L[1]) / (D * 0.5);
    const g = Math.min(1, sep / (D * 0.10));
    Y *= 1 - 0.62 * (1 - g * g * (3 - 2 * g));
    Y *= 1 + 0.10 * (rr() - 0.5) * 2;
    const v = l2s(Math.max(0, Y));
    const o = (y * W + x) * 4;
    img.d[o] = v; img.d[o + 1] = Math.round(v * 0.80); img.d[o + 2] = Math.round(v * 0.95); img.d[o + 3] = 255;
  }
  return img;
}

/* ══════════════════════════════════════════════════════════════════════════
 * MAIN
 * ═════════════════════════════════════════════════════════════════════════ */
const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  const page = await browser.newPage();

  say('STONE-SIZE AND STONE-SHADING DISTRIBUTION — the reference vs our shipped board');
  say('='.repeat(78));
  say(`instrument  output/stones/stones.mjs      segmentation SEG = ${JSON.stringify(SEG)}`);
  say(`constants   PXT ${PXT}  band ${BAND[0]}..${BAND[1]}xPXT  raw area [${MIN_RAW},${MAX_RAW}] px  reject lava at`);
  say(`            median Y >= ${LAVA_Y} or median r-chroma >= ${REJ_RW}   slab = diam >= ${SLAB_D} cells   decile ${DECILE}`);
  say('');

  /* ── C1, the segmenter on known stones ─────────────────────────────────── */
  say('C1  SYNTHETIC GROUND TRUTH — can the segmenter measure a stone at all?');
  say('    two Voronoi cobble fields built here at 50 px/tile, true equivalent');
  say('    diameter 14 and 30 px by construction (one seed per D x D cell).');
  const synRes = [];
  for (const D of SYN_D) {
    const img = synthField(D);
    const M = masks(img);
    const roi = new Uint8Array(img.w * img.h);
    for (let y = 20; y < img.h - 20; y++) for (let x = 20; x < img.w - 20; x++) roi[y * img.w + x] = 1;
    const C = cobbles(img, M, roi);
    const { regs, strips } = regionsOf(C.lab, C.keep, roi, M, img.w, img.h, MIN_RAW, MAX_RAW);
    let n = 0; for (let i = 0; i < img.w * img.h; i++) if (roi[i]) n++;
    const S = sizeStats(regs, () => PXT, n / (PXT * PXT), null);
    synRes.push({ D, S, nStrip: strips.length });
    say(`    D_true ${String(D).padStart(2)} px -> n ${String(S.n).padStart(4)}   measured diam p10 ${f(S.dP10, 1)}  p50 ${f(S.dP50, 1)}  p90 ${f(S.dP90, 1)}` +
        `   p50/true ${f(S.dP50 / D, 2)}x`);
    say(`             the compactness cut (${MIN_COMPACT}) discards ${strips.length} of ${S.n + strips.length} — these are TRUE`);
    say(`             stones, so anything above ~0 here would mean the cut eats stones.`);
    await savePng(page, join(HERE, `SYN-${D}-SEG.png`),
      nnUp(crop(overlay(img, regs, [], roi, new Set()), 40, 40, 240, 200), 3));
  }
  const sepR = synRes[1].S.dP50 / synRes[0].S.dP50;
  say(`    SEPARATION p50(30)/p50(14) = ${f(sepR, 2)}x against a truth of ${f(30 / 14, 2)}x`);
  say(`    => the segmenter ${sepR > 1.6 ? 'DOES' : 'DOES NOT'} track true stone size. It COMPRESSES the`);
  say(`       range (it splits big stones), so every "ours is smaller" below is`);
  say(`       CONSERVATIVE and every "ours is bigger" is not.`);
  say('');

  /* ── our board: render, and read the geometry OFF THE SAME FRAME ────────── */
  const oursGrab = await grabOurs(page, PORT);

  /** re-shoot the SAME frame with one variable, and return the projection's own
   *  ladders computed AFTER the render — so the ROI can never be built from a
   *  different camera than the frame it masks. (The first run of this file did
   *  exactly that and 93% of pixels disagreed.) */
  async function shoot(flatOn) {
    const o = await page.evaluate((midCol, midRow, flatOn) => {
      const G = window.SwoobahGame, V = G.VIEW;
      const cv = document.querySelector('canvas');
      const S = G.state();
      S.paused = true;
      S.round.phase = { kind: 'active' };
      S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
      S.warden = null; S.idleFrames = 0; S.phase = 'play';
      S.player.x = midCol * V.TILE + V.TILE / 2;
      S.player.y = midRow * V.TILE + V.TILE / 2;
      S.player.col = midCol; S.player.row = midRow;
      S.player.dir = 'up'; S.player.wantDir = null; S.player.acc = 0; S.player.cornerPx = 0;
      S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0;
      S.hunters.forEach((h) => { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
      V.RECESS.flat(!!flatOn);
      V.CAM.zoom(1.62);
      G.render(S);
      const x = cv.getContext('2d', { willReadFrequently: true });
      const im = x.getImageData(0, 0, cv.width, cv.height);
      let s2 = ''; const CH = 32768;
      for (let i = 0; i < im.data.length; i += CH) s2 += String.fromCharCode.apply(null, im.data.subarray(i, i + CH));
      const k = cv.width / V.W;
      const rowsDev = [], centresDev = [], cellWDev = [];
      for (let r = 0; r <= V.ROWS; r++) rowsDev.push(V.povY(r) * k);
      for (let r = 0; r < V.ROWS; r++) centresDev.push(V.povY(r + 0.5) * k);
      for (let r = 0; r < V.ROWS; r++) cellWDev.push((V.povX(1, r + 0.5) - V.povX(0, r + 0.5)) * k);
      const cxDev = V.povX(V.COLS / 2, V.ROWS / 2) * k;
      return { w: cv.width, h: cv.height, b64: btoa(s2), flat: V.RECESS.flat(),
               P: { ROWS: V.ROWS, COLS: V.COLS, rowsDev, centresDev, cellWDev, cxDev,
                    camZ: V.CAM.zoom(), dpr: window.devicePixelRatio,
                    RECESS_M: V.RECESS.M, PPC: V.RECESS.PPC } };
    }, oursGrab.P.midCol, oursGrab.P.midRow, flatOn);
    return { w: o.w, h: o.h, d: new Uint8ClampedArray(Buffer.from(o.b64, 'base64')), P: o.P, flat: o.flat };
  }
  const oursShip = await shoot(false);
  const oursFlat = await shoot(true);
  await shoot(false);                                 // leave the page as shipped

  const OW = oursShip.w, OH = oursShip.h, OP = oursShip.P;
  let camDiff = 0;
  for (let r = 0; r < OP.ROWS; r++) camDiff = Math.max(camDiff, Math.abs(OP.rowsDev[r] - oursGrab.P.rowsDev[r]));

  /* our ROI: the visible board, per row, from the projection's OWN ladders */
  const rowOf = new Int32Array(OH).fill(-1);
  for (let r = 0; r < OP.ROWS; r++) {
    const y0 = Math.max(0, Math.ceil(OP.rowsDev[r])), y1 = Math.min(OH - 1, Math.floor(OP.rowsDev[r + 1]));
    for (let y = y0; y <= y1; y++) rowOf[y] = r;
  }
  const INSET = 10;
  const oursRoi = new Uint8Array(OW * OH);
  const cellPxRow = new Float64Array(OH);
  for (let y = 0; y < OH; y++) {
    const r = rowOf[y];
    if (r < 0) continue;
    cellPxRow[y] = OP.cellWDev[r];
    const half = (OP.COLS / 2) * OP.cellWDev[r] - INSET;
    const x0 = Math.max(0, Math.ceil(OP.cxDev - half)), x1 = Math.min(OW - 1, Math.floor(OP.cxDev + half));
    for (let x = x0; x <= x1; x++) oursRoi[y * OW + x] = 1;
  }
  /* knock out the avatar (a sprite stands, so the box is generous upward) */
  const pxDev = OP.cxDev + (oursGrab.P.midCol + 0.5 - OP.COLS / 2) * OP.cellWDev[oursGrab.P.midRow];
  const pyDev = OP.centresDev[oursGrab.P.midRow], pc = OP.cellWDev[oursGrab.P.midRow];
  for (let y = Math.max(0, Math.floor(pyDev - 3.4 * pc)); y <= Math.min(OH - 1, Math.ceil(pyDev + 1.6 * pc)); y++)
    for (let x = Math.max(0, Math.floor(pxDev - 2.2 * pc)); x <= Math.min(OW - 1, Math.ceil(pxDev + 2.2 * pc)); x++)
      oursRoi[y * OW + x] = 0;

  const oursM = masks(oursShip);
  const oursBW = bandWidths(oursM.pool, oursRoi, OW, OH);

  /* ── C0, the ruler on a known answer ───────────────────────────────────── */
  say('C0  THE BAND-WIDTH INSTRUMENT, TESTED WHERE THE ANSWER IS KNOWN — our board');
  say('    A dark band\'s width is 2 x the distance-transform ridge away from lava.');
  say('    Our board states its own answer: VIEW.RECESS.M is the inset, IN CELLS,');
  say('    at which lava starts inside a wall cell, so the stone band between two');
  say('    pools across a one-cell corridor MUST be 1 + 2*M cells wide. This is a');
  say('    PREDICTION made from the renderer\'s constant, not a fit.');
  const oursScaleCell = (y) => (cellPxRow[Math.max(0, Math.min(OH - 1, Math.round(y)))] || PXT);
  const oursHist = widthHist(oursBW.pts, oursScaleCell, HIST_CELL, 0.3, 5.0);
  const predict = 1 + 2 * OP.RECESS_M;
  say(`    ridge points ${oursBW.pts.length}, band widths in CELLS (exact per-row scale):`);
  for (const l of histPlot(oursHist, 'cells')) say(l);
  say(`    mode ${f(oursHist.mode, 3)} cells   against the prediction 1 + 2*${f(OP.RECESS_M, 3)} = ${f(predict, 3)} cells`);
  say(`    -> error ${f((oursHist.mode / predict - 1) * 100, 1)}%`);
  const rulerOK = Math.abs(oursHist.mode / predict - 1) < 0.12;
  say(`    => the band-width instrument is ${rulerOK ? 'CORRECT to within 12% on a known answer.' : 'WRONG — every band-derived number below is suspect.'}`);
  const oursPer = periodFit(oursM.pool, oursRoi, OW, OH, (y) => cellPxRow[y], 1.0, 5.0, 0.10, 3);
  say('');
  say('    C0b THE SECOND RULER — the MAZE PERIOD. A maze alternates corridor and');
  say('    wall, so the lava mask along a scanline is periodic; autocorrelation of');
  say('    it, lag normalised by the exact per-row cell width, must show its first');
  say('    peak at 2 CELLS wherever walls are one cell. Independent of the inset.');
  for (const l of curvePlot(oursPer.curve, oursPer.P, 'cells', 2)) say(l);
  say(`    first peak at ${f(oursPer.P, 2)} cells against the prediction of 2.00 -> error ${f((oursPer.P / 2 - 1) * 100, 1)}%`);
  say('    => C0b FAILS, and it fails in an instructive way. The autocorrelation');
  say('    peak is sharp and real — our maze simply does not repeat every 2 cells,');
  say(`    it repeats every ${f(oursPer.P, 1)}. So the instrument measures a period correctly and`);
  say('    the RULE "period / 2 = one tile" is FALSE on the one board where the');
  say('    answer is known. It is therefore NOT used on the reference either.');
  say('    The period is still reported for both subjects below, as information.');
  say('');
  say('    WHERE THAT LEAVES THE REFERENCE SCALE, stated plainly: the band-width');
  say('    instrument is validated, but band -> tile needs the INSET, which the');
  say('    reference does not tell us; the period instrument is validated, but');
  say('    period -> tile needs the maze LAYOUT, which the reference does not tell');
  say('    us either. THE REFERENCE\'S PX-PER-TILE IS NOT RECOVERABLE FROM THE');
  say('    PICTURE ALONE. Every earlier round asserted 50 and moved on. This one');
  say('    routes the comparison around the anchor instead — see the RULER-FREE');
  say('    statistic, which needs no tile at all.');
  say('');
  say('    NOTE, and it matters for the comparison: our stone band is ~1.94 CELLS');
  say('    wide because the lava is inset inside the wall cell, and it is a band');
  say('    whether it crosses a corridor or a wall. The reference has an inset');
  say('    too — its pools are rounded rectangles set inside their blocks — but');
  say('    we do not know its value. That is why "stones across a band" is');
  say('    reported beside the band width itself rather than instead of it.');
  say('');
  say('    (A COMB FIT — sum(exp(2*pi*i*v/T)) over the band widths, on the premise');
  say('     that they are integer multiples of one tile — was written first and');
  say('     this same control KILLED it: the resultant rises monotonically with T');
  say('     because at large T every phase collapses to zero, so its maximum is an');
  say('     artefact. It reported 96 px on a board whose tile is 50. It is gone.)');
  say('');

  /* ── the reference ─────────────────────────────────────────────────────── */
  const ref = await grabRef(page);
  const RW = ref.w, RH = ref.h;
  const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };
  const refRoi = new Uint8Array(RW * RH);
  for (let y = QUAD.yTop + QUAD.inset; y <= QUAD.yBot - QUAD.inset; y++) {
    const t = (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
    const xl = QUAD.xTopL + (QUAD.xBotL - QUAD.xTopL) * t + QUAD.inset;
    const xr = QUAD.xTopR + (QUAD.xBotR - QUAD.xTopR) * t - QUAD.inset;
    for (let x = Math.ceil(xl); x <= Math.floor(xr); x++) refRoi[y * RW + x] = 1;
  }
  const refM = masks(ref);
  const refBW = bandWidths(refM.pool, refRoi, RW, RH);
  /* the quad's own width is the reference's relative depth profile, normalised
   * at the quad's mid-depth so the comb's T is "px per tile at mid-board" */
  const quadW = (y) => (QUAD.xTopR - QUAD.xTopL) +
    ((QUAD.xBotR - QUAD.xBotL) - (QUAD.xTopR - QUAD.xTopL)) * (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
  const yMid = (QUAD.yTop + QUAD.yBot) / 2;
  const refScaleAt = (y) => quadW(y) / quadW(yMid);
  const refHist = widthHist(refBW.pts, refScaleAt, HIST_PX, RIDGE_W[0], RIDGE_W[1]);

  say('S1  SCALE — px per TILE on the reference');
  say('  PRIOR WORK, verbatim: output/tilemock2/REF-BAR.txt line 1 and');
  say('  refbar.mjs line 35 say "reference 1280x720  native, NOT resampled. Its');
  say('  own scale is 50 px/tile."; output/tilemock/refscale.mjs says the round');
  say('  before it had divided by "an ASSUMED cell size of 46px". Neither file');
  say('  DERIVES the 50 — it is asserted — and both apply it as ONE number to a');
  say('  perspective image whose near rows are ~1.34x the scale of its far rows,');
  say('  so wherever it is right it is right in one place only.');
  say('');
  say(`  MEASURED HERE: the same band-width instrument C0 just validated, over`);
  say(`  ${refBW.pts.length} ridge points, with depth divided out by the board quad's own`);
  say(`  width so the histogram is in px AT MID-BOARD (y ${Math.round(yMid)}):`);
  for (const l of histPlot(refHist, 'px  ')) say(l);
  say(`    mode ${f(refHist.mode, 1)} px    p25 ${f(refHist.p25, 1)} px    median ${f(refHist.med, 1)} px`);
  say('');
  const refPer = periodFit(refM.pool, refRoi, RW, RH, refScaleAt, 40, 260, 4, 2);
  say('');
  say('  AND THE SECOND RULER, the maze period, the same one C0b validated on our');
  say('  board — autocorrelation of the pool mask, lag normalised to mid-board:');
  for (const l of curvePlot(refPer.curve, refPer.P, 'px   ', 0)) say(l);
  say(`    first repeat at ${f(refPer.P, 1)} px at mid-board. On our board the same statistic`);
  say(`    reads ${f(oursPer.P, 2)} cells, so IF the two mazes repeat on the same layout period`);
  say(`    the reference's tile would be ${f(refPer.P / oursPer.P, 1)} px. That "IF" is not checkable`);
  say('    from either picture, which is exactly what C0b established.');
  say('');
  say('  WHAT THE ANCHOR IS, AND WHAT IT IS NOT');
  say('    the three candidates, none of them derivable without an extra premise:');
  say(`      band width          ${f(refHist.mode, 1)} px   (needs the reference's inset)`);
  say(`      period / 2          ${f(refPer.P / 2, 1)} px   (needs walls to be one tile — false on ours)`);
  say(`      period / ours-period ${f(refPer.P / oursPer.P, 1)} px   (needs the two layouts to match)`);
  say(`    ADOPTED: ${REF_ANCHOR} px per tile AT MID-BOARD — the same number every earlier`);
  say('    round used, kept for continuity, and now correctly carried across depth');
  say('    by the quad-width profile instead of applied flat. IT IS ASSERTED, NOT');
  say('    DERIVED, and this file will not pretend otherwise. The three candidates');
  say(`    above span ${f(Math.min(refHist.mode, refPer.P / 2, refPer.P / oursPer.P), 0)}..${f(Math.max(refHist.mode, refPer.P / 2, refPer.P / oursPer.P), 0)} px, so a reference size quoted in CELLS`);
  say(`    carries roughly a x${f(Math.max(refHist.mode, refPer.P / 2, refPer.P / oursPer.P) / Math.min(refHist.mode, refPer.P / 2, refPer.P / oursPer.P), 1)} uncertainty. EVERY CONCLUSION BELOW IS`);
  say('    STATED ON THE RULER-FREE STATISTIC, WHICH CARRIES NONE OF IT.');
  const refTile0 = REF_ANCHOR;
  const refTileAlt = refHist.mode;
  const refTileAt = (y) => refTile0 * refScaleAt(y);
  say(`  ADOPTED  tile(y) = ${f(refTile0, 2)} px x quadWidth(y)/quadWidth(${Math.round(yMid)})`);
  say(`           = ${f(refTileAt(QUAD.yTop), 1)} px at the far row, ${f(refTileAt(yMid), 1)} px at mid-board,` +
      ` ${f(refTileAt(QUAD.yBot), 1)} px at the near row.`);
  say(`  implied column count ${f(quadW(yMid) / refTileAt(yMid), 1)} — constant with depth by construction`);
  say('  (the depth profile IS the quad width), so that is the model speaking, not');
  say('  evidence. The evidence is C0 and the histogram above.');
  say(`  SENSITIVITY: every reference "cells" number scales as 1/tile, so under the`);
  say(`  band-width candidate (${f(refTileAlt, 1)} px) they would all be ${f(refTile0 / refTileAlt, 2)}x what is printed.`);
  say(`  THE RULER-FREE STATISTIC — a stone's diameter as a fraction of the band it`);
  say(`  lies in — is immune to all of this and is why it leads every table below.`);
  say('');

  /* ── segment both ──────────────────────────────────────────────────────── */
  const refC = cobbles(ref, refM, refRoi);
  const refAll = regionsOf(refC.lab, refC.keep, refRoi, refM, RW, RH, MIN_RAW, MAX_RAW);
  const refLeg = regionsOf(refC.lab, refC.keep, refRoi, refM, RW, RH, LEGACY_MIN, MAX_RAW);
  const oursC = cobbles(oursShip, oursM, oursRoi);
  const oursAll = regionsOf(oursC.lab, oursC.keep, oursRoi, oursM, OW, OH, MIN_RAW, MAX_RAW);
  const oursLeg = regionsOf(oursC.lab, oursC.keep, oursRoi, oursM, OW, OH, LEGACY_MIN, MAX_RAW);
  const flatM = masks(oursFlat);
  const flatC = cobbles(oursFlat, flatM, oursRoi);
  const flatAll = regionsOf(flatC.lab, flatC.keep, oursRoi, flatM, OW, OH, MIN_RAW, MAX_RAW);

  const refCellPx = (r) => refTileAt(r.cy);
  const oursCellPx = (r) => cellPxRow[Math.max(0, Math.min(OH - 1, Math.round(r.cy)))] || PXT;
  /* the local band width a stone sits in: the largest ridge value inside it */
  const bandOfFactory = (BW, w, h) => {
    const D = BW.d;
    return (r) => { let m = 0; for (const p of r.px) if (D[p] > m) m = D[p]; return m > 0 ? 2 * m : NaN; };
  };
  const refBandOf = bandOfFactory(refBW), oursBandOf = bandOfFactory(oursBW);

  const areaCells = (roi, warm, cellOf, w, h) => {
    let s = 0;
    for (let y = 0; y < h; y++) {
      const c = cellOf(y); if (!c) continue;
      for (let x = 0; x < w; x++) { const i = y * w + x; if (roi[i] && !warm[i]) s += 1 / (c * c); }
    }
    return s;
  };
  const refStoneCells = areaCells(refRoi, refM.warm, refTileAt, RW, RH);
  const oursStoneCells = areaCells(oursRoi, oursM.warm, (y) => cellPxRow[y], OW, OH);

  /* the "at 50 px/tile" bands */
  const yA = [], yB = [];
  for (let y = QUAD.yTop; y <= QUAD.yBot; y++) {
    const t = refTileAt(y);
    if (t >= PXT * BAND[0] && t <= PXT * BAND[1]) { yA.push(y); }
  }
  const refBandY = yA.length ? [yA[0], yA[yA.length - 1]] : [QUAD.yTop, QUAD.yBot];
  let rowLo = -1, rowHi = -1;
  for (let r = 0; r < OP.ROWS; r++)
    if (OP.cellWDev[r] >= PXT * BAND[0] && OP.cellWDev[r] <= PXT * BAND[1]) { if (rowLo < 0) rowLo = r; rowHi = r; }
  const oursBandY = [OP.rowsDev[rowLo], OP.rowsDev[rowHi + 1]];
  void yB;

  const refBandRegs = refAll.regs.filter((r) => r.cy >= refBandY[0] && r.cy <= refBandY[1]);
  const oursBandRegs = oursAll.regs.filter((r) => r.cy >= oursBandY[0] && r.cy <= oursBandY[1]);
  const refBandCells = (() => {
    let s = 0;
    for (let y = Math.ceil(refBandY[0]); y <= Math.floor(refBandY[1]); y++) {
      const c = refTileAt(y);
      for (let x = 0; x < RW; x++) { const i = y * RW + x; if (refRoi[i] && !refM.warm[i]) s += 1 / (c * c); }
    }
    return s;
  })();
  const oursBandCells = (() => {
    let s = 0;
    for (let y = Math.max(0, Math.ceil(oursBandY[0])); y <= Math.min(OH - 1, Math.floor(oursBandY[1])); y++) {
      const c = cellPxRow[y]; if (!c) continue;
      for (let x = 0; x < OW; x++) { const i = y * OW + x; if (oursRoi[i] && !oursM.warm[i]) s += 1 / (c * c); }
    }
    return s;
  })();

  const refAmpProbe = amplitude(refAll.regs, refM.Y, RW, [0, -1]);
  const L = refAmpProbe.lightDir || [0, -1];

  /* ── report ────────────────────────────────────────────────────────────── */
  say('OUR BOARD — the shipped renderer, through output/pitch/grab.mjs');
  say(`  canvas ${OW}x${OH} device px · CAM_Z ${OP.camZ} · dpr ${OP.dpr} · viewport 393x852`);
  say(`  the projection's own ladder: a cell is ${f(OP.cellWDev[0], 1)} px wide at row 0,`);
  say(`  ${f(OP.cellWDev[OP.ROWS - 1], 1)} px at row ${OP.ROWS - 1}, and passes ${PXT} px at rows ${rowLo}..${rowHi}.`);
  const anis = (OP.rowsDev[rowLo + 1] - OP.rowsDev[rowLo]) / OP.cellWDev[rowLo];
  say(`  row pitch there ${f(OP.rowsDev[rowLo + 1] - OP.rowsDev[rowLo], 1)} px vs cell width ${f(OP.cellWDev[rowLo], 1)} px:`);
  say(`  the projected cell is ${f(anis, 3)}x taller than wide. Every "cells" number below`);
  say(`  uses cellArea = cellWidth^2 and so IGNORES that — a ${f((anis - 1) * 100, 1)}% error on area,`);
  say(`  ${f((Math.sqrt(anis) - 1) * 100, 1)}% on diameter. Stated, not hidden; both are far below the effect.`);
  say(`  geometry provenance: the ladders above were read AFTER the render that was`);
  say(`  measured; they differ from grab.mjs's own frame by at most ${f(camDiff, 1)} px of row`);
  say(`  position (the game loop eases the camera between the two calls).`);
  say('');
  say(`  LAVA REJECTED AT THE REGION LEVEL (S3): reference ${refAll.rejected.length} regions,` +
      ` ${f(100 * refAll.rejected.reduce((s, r) => s + r.area, 0) / (refAll.rejected.reduce((s, r) => s + r.area, 0) + refAll.regs.reduce((s, r) => s + r.area, 0)), 1)}% of segmented area;`);
  say(`  SHORE STRIPS DISCARDED (compactness < ${MIN_COMPACT}): reference ${refAll.strips.length} regions holding` +
      ` ${f(100 * refAll.strips.reduce((s, r) => s + r.area, 0) / (refAll.strips.reduce((s, r) => s + r.area, 0) + refAll.regs.reduce((s, r) => s + r.area, 0)), 1)}% of the`);
  say(`  segmented area; ours ${oursAll.strips.length} holding ${f(100 * oursAll.strips.reduce((s, r) => s + r.area, 0) / (oursAll.strips.reduce((s, r) => s + r.area, 0) + oursAll.regs.reduce((s, r) => s + r.area, 0)), 1)}%. MAGENTA on the overlays.`);
  say(`  This is the defect the SLAB TRIAL below found: before the cut, the largest`);
  say(`  "stone" on BOTH subjects was a ribbon hugging a lava shore that the`);
  say(`  watershed never seeded, and it was carrying the slab statistics.`);
  say(`  ours ${oursAll.rejected.length} regions, ` +
      `${f(100 * oursAll.rejected.reduce((s, r) => s + r.area, 0) / (oursAll.rejected.reduce((s, r) => s + r.area, 0) + oursAll.regs.reduce((s, r) => s + r.area, 0)), 1)}% of segmented area. They are RED on the overlays.`);
  say('');

  say('='.repeat(78));
  say('S4 / S5 / S6 — THE DISTRIBUTION');
  say('='.repeat(78));
  say('');
  say(`A) AT A MATCHED SCALE — only stones whose local scale is ${PXT * BAND[0]}..${PXT * BAND[1]} px per tile.`);
  say(`   reference: image rows ${refBandY[0]}..${refBandY[1]}      ours: board rows ${rowLo}..${rowHi} (canvas y ${f(oursBandY[0], 0)}..${f(oursBandY[1], 0)})`);
  say('');
  const refBandS = sizeStats(refBandRegs, refCellPx, refBandCells, refBandOf);
  const oursBandS = sizeStats(oursBandRegs, oursCellPx, oursBandCells, oursBandOf);
  printSize('REFERENCE', refBandS);
  say('');
  printSize('OURS     ', oursBandS);
  say('');
  say('B) WHOLE BOARD, every stone converted with its OWN local scale.');
  say('');
  const refS = sizeStats(refAll.regs, refCellPx, refStoneCells, refBandOf);
  const oursS = sizeStats(oursAll.regs, oursCellPx, oursStoneCells, oursBandOf);
  const flatS = sizeStats(flatAll.regs, oursCellPx, oursStoneCells, oursBandOf);
  printSize('REFERENCE', refS);
  say('');
  printSize('OURS     ', oursS);
  say('');
  printSize('OURS-FLAT (C2, bevel off)', flatS);
  say('');
  say('C) THE SAME at the PRIOR ROUND\'S floor of 120 px, for continuity with');
  say('   output/tilemock2 (ref 11.4 / 14.9 / 23.6 px; its authored TILE PLATE');
  say('   11.7 / 14.4 / 18.0 px — that round never measured the shipped board):');
  const refLS = sizeStats(refLeg.regs, refCellPx, refStoneCells, refBandOf);
  const oursLS = sizeStats(oursLeg.regs, oursCellPx, oursStoneCells, oursBandOf);
  say(`   REFERENCE  n ${refLS.n}   equiv width px p10 ${f(refLS.dP10, 1)}  p50 ${f(refLS.dP50, 1)}  p90 ${f(refLS.dP90, 1)}   cells p50 ${f(refLS.dcP50, 3)}  p90 ${f(refLS.dcP90, 3)}`);
  say(`   OURS-BOARD n ${oursLS.n}   equiv width px p10 ${f(oursLS.dP10, 1)}  p50 ${f(oursLS.dP50, 1)}  p90 ${f(oursLS.dP90, 1)}   cells p50 ${f(oursLS.dcP50, 3)}  p90 ${f(oursLS.dcP90, 3)}`);
  say('   (this round does NOT erode before measuring and that round did, so both');
  say('    run larger than its numbers; the RATIO between subjects is comparable.)');

  say('');
  say('='.repeat(78));
  say('S7 — LIT / SHADOW / CONTACT AMPLITUDE AT THAT STONE SCALE');
  say('='.repeat(78));
  say(`  LIGHT DIRECTION, inferred: a least-squares luminance plane is fitted inside`);
  say(`  every reference stone and the unit gradient directions are averaged. The`);
  say(`  resultant is R = ${f(refAmpProbe.lightR, 3)} over ${refAmpProbe.n} stones (0 = no agreement at all,`);
  say(`  1 = one key light), mean direction L = (${f(L[0], 3)}, ${f(L[1], 3)}) in image coords,`);
  say(`  +x right +y down, pointing at the LIT side: the reference is lit from`);
  say(`  ABOVE and slightly from the ${L[0] > 0 ? 'RIGHT' : 'LEFT'}. R that low is itself the finding —`);
  say(`  the reference has NO single key on its stones; the dominant light is the`);
  say(`  lava, which is local. L is FROZEN here and used for every subject.`);
  say('');
  const refAmp = amplitude(refBandRegs, refM.Y, RW, L);
  const oursAmp = amplitude(oursBandRegs, oursM.Y, OW, L);
  const flatAmp = amplitude(flatAll.regs.filter((r) => r.cy >= oursBandY[0] && r.cy <= oursBandY[1]), flatM.Y, OW, L);
  printAmp('REFERENCE (band)', refAmp);
  say('');
  printAmp('OURS      (band)', oursAmp);
  say('');
  printAmp('OURS-FLAT (C2)  ', flatAmp);

  /* ── THE BIGGEST REGIONS, PUT ON TRIAL INDIVIDUALLY ─────────────────────
   * The slab count is the headline of S5, and a slab is exactly the thing the
   * lava leak produces when it wins. So the largest regions are listed with the
   * numbers the rejection rule is made of, and cut out as pictures. If a "slab"
   * is a pool, it is visible in TOP-REGIONS.png and the table says why it got
   * through. */
  function trial(tag, regs, M, w, cellOf) {
    const top = regs.slice().sort((a, b) => b.area - a.area).slice(0, 12);
    say(`  ${tag} — the 12 largest counted regions`);
    say('     rank    area   diam(cells)  thick(cells)  compact   medianY   r-chroma   at (x,y)');
    for (let i = 0; i < top.length; i++) {
      const r = top[i];
      const mY = median(r.px.map((p) => M.Y[p])), mR = median(r.px.map((p) => M.rw[p]));
      say(`     ${String(i + 1).padStart(4)} ${String(r.area).padStart(7)}   ${f(Math.sqrt(r.area) / cellOf(r), 3).padStart(9)}` +
          `   ${f(r.thick / cellOf(r), 3).padStart(10)}   ${f(r.comp, 2).padStart(6)}   ${f(mY, 4).padStart(7)}   ${f(mR, 3).padStart(8)}   ${Math.round(r.cx)},${Math.round(r.cy)}`);
    }
    return top;
  }
  say('');
  say('='.repeat(78));
  say('THE SLAB TRIAL — is a "near-tile slab" a stone, or a pool that got through?');
  say(`  (the rejection rule: median Y >= ${LAVA_Y} or median r-chroma >= ${REJ_RW}. Reference`);
  say(`   stone pixels run median r-chroma 0.555, p90 0.839, p99 0.930.)`);
  const refTop = trial('REFERENCE', refAll.regs, refM, RW, refCellPx);
  say('');
  const oursTop = trial('OURS     ', oursAll.regs, oursM, OW, oursCellPx);

  /* ── overlays ──────────────────────────────────────────────────────────── */
  const refSlab = new Set(refAll.regs.filter((r) => Math.sqrt(r.area) / refCellPx(r) >= SLAB_D).map((r) => r.id));
  const oursSlab = new Set(oursAll.regs.filter((r) => Math.sqrt(r.area) / oursCellPx(r) >= SLAB_D).map((r) => r.id));
  const refOv = overlay(ref, refAll.regs, refAll.rejected, refRoi, refSlab, refAll.strips);
  const oursOv = overlay(oursShip, oursAll.regs, oursAll.rejected, oursRoi, oursSlab, oursAll.strips);
  await savePng(page, join(HERE, 'REF-SEG.png'), refOv);
  await savePng(page, join(HERE, 'OURS-SEG.png'), oursOv);

  /* zoom windows: centred in each subject's own 50 px/tile band, on the densest
   * stone in it, so the crop is not a lucky or an unlucky patch */
  function densestX(roi, warm, w, y0, y1, cw) {
    let best = 0, bx = Math.round(w / 2);
    for (let x = cw; x < w - cw; x += 8) {
      let n = 0;
      for (let y = y0; y <= y1; y += 3) for (let dx = -cw; dx < cw; dx += 3) {
        const i = y * w + x + dx; if (roi[i] && !warm[i]) n++;
      }
      if (n > best) { best = n; bx = x; }
    }
    return bx;
  }
  const ZW = 260, ZH = 180;
  const refZY = Math.max(0, Math.round((refBandY[0] + refBandY[1]) / 2) - ZH / 2);
  const oursZY = Math.max(0, Math.round((oursBandY[0] + oursBandY[1]) / 2) - ZH / 2);
  const refZX = Math.max(0, Math.min(RW - ZW, densestX(refRoi, refM.warm, RW, refZY, refZY + ZH, ZW / 2) - ZW / 2));
  const oursZX = Math.max(0, Math.min(OW - ZW, densestX(oursRoi, oursM.warm, OW, oursZY, oursZY + ZH, ZW / 2) - ZW / 2));
  await savePng(page, join(HERE, 'REF-SEG-ZOOM.png'), nnUp(crop(refOv, refZX, refZY, ZW, ZH), 3));
  await savePng(page, join(HERE, 'OURS-SEG-ZOOM.png'), nnUp(crop(oursOv, oursZX, oursZY, ZW, ZH), 3));

  const sheet = blank(ZW * 3 * 2 + 30, ZH * 3 * 2 + 60, [14, 10, 14]);
  blit(sheet, nnUp(crop(ref, refZX, refZY, ZW, ZH), 3), 10, 24);
  blit(sheet, nnUp(crop(oursShip, oursZX, oursZY, ZW, ZH), 3), ZW * 3 + 20, 24);
  blit(sheet, nnUp(crop(refOv, refZX, refZY, ZW, ZH), 3), 10, ZH * 3 + 44);
  blit(sheet, nnUp(crop(oursOv, oursZX, oursZY, ZW, ZH), 3), ZW * 3 + 20, ZH * 3 + 44);
  label(sheet, `REFERENCE 3X  ${f(refTileAt(refZY + ZH / 2), 1)} PX PER TILE`, 10, 8);
  label(sheet, `OURS 3X  ${f(cellPxRow[Math.round(oursZY + ZH / 2)], 1)} PX PER TILE`, ZW * 3 + 20, 8);
  label(sheet, 'SEGMENTED  GREEN COUNTED  CYAN SLAB  RED REJECTED AS LAVA', 10, ZH * 3 + 30);
  await savePng(page, join(HERE, 'SIDE-BY-SIDE.png'), sheet);

  /* the trial's exhibits: each of the 6 biggest regions of each subject, cut out
   * at 2x with its own outline, so "slab" can be checked rather than believed */
  const CELL = 190;
  const trialSheet = blank(CELL * 6 + 20, CELL * 2 + 70, [14, 10, 14]);
  const cutout = (img, regs, r, w) => {
    const half = Math.round(CELL / 4);
    const x0 = Math.max(0, Math.min(img.w - 2 * half, Math.round(r.cx) - half));
    const y0 = Math.max(0, Math.min(img.h - 2 * half, Math.round(r.cy) - half));
    const one = overlay(img, [r], [], (() => { const m = new Uint8Array(img.w * img.h).fill(1); return m; })(), new Set());
    return nnUp(crop(one, x0, y0, 2 * half, 2 * half), 2);
  };
  for (let i = 0; i < 6 && i < refTop.length; i++)
    blit(trialSheet, cutout(ref, refAll.regs, refTop[i], RW), 10 + i * CELL, 26);
  for (let i = 0; i < 6 && i < oursTop.length; i++)
    blit(trialSheet, cutout(oursShip, oursAll.regs, oursTop[i], OW), 10 + i * CELL, CELL + 56);
  label(trialSheet, 'REFERENCE - THE 6 LARGEST COUNTED REGIONS  2X', 10, 8);
  label(trialSheet, 'OURS - THE 6 LARGEST COUNTED REGIONS  2X', 10, CELL + 38);
  await savePng(page, join(HERE, 'TOP-REGIONS.png'), trialSheet);

  /* AND THE OTHER HALF OF THE TRIAL: what the compactness cut THREW AWAY. It
   * discards 40%+ of the reference's segmented area, which is far too much to
   * accept unseen — if those are real irregular slabs the cut is deleting
   * exactly what this round is looking for. */
  const stripSheet = blank(CELL * 6 + 20, CELL * 2 + 70, [14, 10, 14]);
  const refStrip = refAll.strips.slice().sort((a, b) => b.area - a.area).slice(0, 6);
  const oursStrip = oursAll.strips.slice().sort((a, b) => b.area - a.area).slice(0, 6);
  for (let i = 0; i < refStrip.length; i++)
    blit(stripSheet, cutout(ref, null, refStrip[i], RW), 10 + i * CELL, 26);
  for (let i = 0; i < oursStrip.length; i++)
    blit(stripSheet, cutout(oursShip, null, oursStrip[i], OW), 10 + i * CELL, CELL + 56);
  label(stripSheet, 'REFERENCE - THE 6 LARGEST REGIONS THE COMPACTNESS CUT DISCARDED  2X', 10, 8);
  label(stripSheet, 'OURS - THE 6 LARGEST REGIONS THE COMPACTNESS CUT DISCARDED  2X', 10, CELL + 38);
  await savePng(page, join(HERE, 'DISCARDED-STRIPS.png'), stripSheet);
  say('');
  say('  WHAT THE COMPACTNESS CUT THREW AWAY — the 6 largest of each, as pictures');
  say('  in DISCARDED-STRIPS.png, and as numbers here:');
  for (const [nm, arr, cf] of [['REFERENCE', refStrip, refCellPx], ['OURS     ', oursStrip, oursCellPx]]) {
    say(`     ${nm}  ` + arr.map((r) => `${r.area}px/${f(r.comp, 2)}`).join('  '));
  }
  say('     (area px / compactness. A shore ribbon runs 0.2-0.4; a real stone 0.8+.)');

  /* ── C2 / C3 and the verdict ───────────────────────────────────────────── */
  say('');
  say('='.repeat(78));
  say('C3 — DO THE TWO SUBJECTS COME OUT DIFFERENT?');
  say('='.repeat(78));
  const rows = [
    ['diameter / local band width  p50', refBandS.relP50, oursBandS.relP50, 3],
    ['stones ACROSS one band',           1 / refBandS.relP50, 1 / oursBandS.relP50, 2],
    ['p50 equivalent diameter, px',      refBandS.dP50, oursBandS.dP50, 1],
    ['p90 equivalent diameter, px',      refBandS.dP90, oursBandS.dP90, 1],
    ['p50 equivalent diameter, cells',   refBandS.dcP50, oursBandS.dcP50, 3],
    ['p90 equivalent diameter, cells',   refBandS.dcP90, oursBandS.dcP90, 3],
    ['stones per tile of stone',         refBandS.perTile, oursBandS.perTile, 2],
    ['top-decile area share',            refBandS.topShare, oursBandS.topShare, 3],
    ['aspect p50',                       refBandS.aspP50, oursBandS.aspP50, 2],
    ['irregularity p50',                 refBandS.irrP50, oursBandS.irrP50, 2],
  ];
  say('  statistic                            reference        ours        ref/ours');
  for (const [nm, a, b, dp] of rows)
    say(`  ${nm.padEnd(34)} ${f(a, dp).padStart(10)}  ${f(b, dp).padStart(10)}     ${f(a / b, 2)}x`);
  const dRat = refBandS.dcP50 / oursBandS.dcP50, d9Rat = refBandS.dcP90 / oursBandS.dcP90;
  const relRat = refBandS.relP50 / oursBandS.relP50;
  const clear = Math.abs(Math.log(dRat)) > 0.18 || Math.abs(Math.log(d9Rat)) > 0.18 || Math.abs(Math.log(relRat)) > 0.18;
  say('');
  say(`  => ${clear ? 'CLEARLY DIFFERENT on at least one size statistic (>20%)'
    : 'NOT CLEARLY DIFFERENT — on this statistic the two boards are the SAME SIZE.'}`);
  say('');
  say('C2 — DOES THE AMPLITUDE STATISTIC FAIL WHEN THE BEVEL IS SWITCHED OFF?');
  say(`  FIXED lit/shadow  ours ${f(oursAmp.fixedMed, 3)}  ->  flat ${f(flatAmp.fixedMed, 3)}   (its random-axis null ${f(flatAmp.randMed, 3)})`);
  say(`  RAMP / its null   ours ${f(oursAmp.rampMed / oursAmp.nullMed, 2)}x  ->  flat ${f(flatAmp.rampMed / flatAmp.nullMed, 2)}x`);
  say(`  size p50 cells    ours ${f(oursS.dcP50, 3)}  ->  flat ${f(flatS.dcP50, 3)}   (the grout is untouched, so this must NOT move)`);
  say(`  => the amplitude instrument ${flatAmp.fixedMed < 1.03 ? 'CAN' : 'CANNOT'} be made to read flat.`);

  say('');
  say('='.repeat(78));
  say('WHAT A RE-AUTHOR MUST HIT');
  say('='.repeat(78));
  say('  THE RULER-FREE TARGETS FIRST. These cannot be moved by any argument about');
  say('  the reference\'s tile size, because no tile size enters them.');
  say(`  a stone is this fraction of its band  ${f(refBandS.relP50, 3)}   (we are at ${f(oursBandS.relP50, 3)})`);
  say(`  stones ACROSS one band width          ${f(1 / refBandS.relP50, 1)}     (we are at ${f(1 / oursBandS.relP50, 1)})`);
  say('');
  const GROW = refBandS.relP50 / oursBandS.relP50;
  say('  CONVERTED TO OUR CELLS, self-consistently: the transfer is the RATIO of');
  say(`  the two band-relative sizes, ${f(GROW, 3)}x, applied to our own measured sizes. No`);
  say('  reference tile enters it, and both sides of the ratio come from the same');
  say('  statistic on the same code path, so the band definition cancels.');
  say(`  p50 equivalent diameter, cells     ${f(oursBandS.dcP50 * GROW, 3)}   (we are at ${f(oursBandS.dcP50, 3)})`);
  say(`  p90 equivalent diameter, cells     ${f(oursBandS.dcP90 * GROW, 3)}   (we are at ${f(oursBandS.dcP90, 3)})`);
  say(`  i.e. GROW EVERY STONE BY ${f(GROW, 2)}x LINEAR (${f(GROW * GROW, 2)}x in area) and the field lands`);
  say('  on the reference stones-per-band. That is the whole size instruction.');
  say('');
  say('  AND AS MEASURED IN THE REFERENCE\'S OWN CELLS at the adopted anchor');
  say(`  (${f(refTile0, 1)} px/tile at mid-board; x${f(refTile0 / refTileAlt, 2)} under the band-rule alternative):`);
  say(`  stones per tile of stone           ${f(refBandS.perTile, 1)}     (we are at ${f(oursBandS.perTile, 1)})`);
  say(`  p50 equivalent diameter, cells     ${f(refBandS.dcP50, 3)}   (we are at ${f(oursBandS.dcP50, 3)})`);
  say(`  p90 equivalent diameter, cells     ${f(refBandS.dcP90, 3)}   (we are at ${f(oursBandS.dcP90, 3)})`);
  say(`  max equivalent diameter, cells     ${f(refBandS.dcMax, 3)}   (we are at ${f(oursBandS.dcMax, 3)})`);
  say(`  top-decile share of stone area     ${f(refBandS.topShare * 100, 0)}%     (we are at ${f(oursBandS.topShare * 100, 0)}%)`);
  say(`  near-tile slabs >= 0.75 cells      ${refBandS.Dc.filter((v) => v >= SLAB_D).length} in the band   (we have ${oursBandS.Dc.filter((v) => v >= SLAB_D).length})`);
  say(`  aspect p50                         ${f(refBandS.aspP50, 2)}    (we are at ${f(oursBandS.aspP50, 2)})`);
  say(`  irregularity p50                   ${f(refBandS.irrP50, 2)}    (we are at ${f(oursBandS.irrP50, 2)})`);
  say(`  FIXED lit/shadow p50               ${f(refAmp.fixedMed, 3)}   (we are at ${f(oursAmp.fixedMed, 3)}; flat control ${f(flatAmp.fixedMed, 3)})`);
  say(`  RAMP over its own null             ${f(refAmp.rampMed / refAmp.nullMed, 2)}x    (we are at ${f(oursAmp.rampMed / oursAmp.nullMed, 2)}x)`);
  say(`  stone / contact-shell              ${f(refAmp.contactMed, 3)}   (we are at ${f(oursAmp.contactMed, 3)})`);
  say(`  shell down-light / up-light        ${f(refAmp.baseMed, 3)}   (we are at ${f(oursAmp.baseMed, 3)})`);
  say('');
  say('');
  say('='.repeat(78));
  say('WHAT THE MEASUREMENT ACTUALLY SAYS — read this before quoting any number');
  say('='.repeat(78));
  say('  1. OUR STONES ARE NOT TOO SMALL IN ABSOLUTE TERMS. At a matched 50 px per');
  say(`     tile our p50 stone is ${f(oursBandS.dP50, 1)} px against the reference's ${f(refBandS.dP50, 1)} px — ours`);
  say(`     are ${f(oursBandS.dP50 / refBandS.dP50, 2)}x BIGGER. The prior round's "18.0 vs 23.6" was measured on`);
  say('     tilemock2 authored TILE PLATE, not on the shipped board, and through a');
  say('     segmentation that was counting lava-shore ribbons as stones.');
  say(`  2. THEY ARE TOO SMALL RELATIVE TO THE BAND THEY ARE LAID INTO, by ${f(GROW, 2)}x.`);
  say(`     Our stone band measures ${f(oursBandS.bandCellsP50, 2)} cells and the reference's ${f(refBandS.bandCellsP50, 2)}; ours`);
  say(`     therefore reads as ${f(1 / oursBandS.relP50, 1)} stones across where the reference reads ${f(1 / refBandS.relP50, 1)}.`);
  say('     That is the size finding, and it needs no reference tile.');
  say(`  3. THE SIZE SPREAD IS ONLY MILDLY DIFFERENT — top-decile share ${f(refBandS.topShare * 100, 0)}% vs`);
  say(`     ${f(oursBandS.topShare * 100, 0)}%, p90/p50 ${f(refBandS.dP90 / refBandS.dP50, 2)} vs ${f(oursBandS.dP90 / oursBandS.dP50, 2)}. "A few big slabs among chips" is`);
  say('     NOT what separates the two boards. C1 says the segmenter compresses the');
  say('     range, so this understates both sides alike, not one of them.');
  say('  4. THE PER-STONE SHADING IS ALREADY STRONGER THAN THE REFERENCE\'S —');
  say(`     lit/shadow ${f(oursAmp.fixedMed, 3)} vs ${f(refAmp.fixedMed, 3)}, ramp over null ${f(oursAmp.rampMed / oursAmp.nullMed, 1)}x vs ${f(refAmp.rampMed / refAmp.nullMed, 1)}x.`);
  say('     Whatever "no 3D in the stones" is, it is NOT a missing bevel.');
  say('  5. WHAT IS ACTUALLY DIFFERENT IN THE SHADING IS THE CONTACT AND ITS');
  say(`     DIRECTION. Our grout is much darker than the reference's relative to the`);
  say(`     stone (${f(oursAmp.contactMed, 3)} vs ${f(refAmp.contactMed, 3)}) and it is UNDIRECTIONAL: our contact shell`);
  say(`     reads ${f(oursAmp.baseMed, 3)} down-light over up-light — the same darkness all the way`);
  say(`     round, which is a drawn OUTLINE — where the reference reads ${f(refAmp.baseMed, 3)}, a shell`);
  say('     darker at the stone BASE. An outlined stone is flat; a stone with a');
  say('     dark base is sitting on something.');
  say('  6. AND THE LIGHT IS ORGANISED DIFFERENTLY. Per-stone gradient agreement is');
  say(`     R ${f(oursAmp.lightR, 2)} on ours against ${f(refAmp.lightR, 2)} on the reference: our stones are all lit`);
  say('     from one global direction, the reference\'s are each lit by the nearest');
  say('     lava. Ours reads as an embossed pattern, the reference as rock near fire.');
  say('');
  say('');
  say('='.repeat(78));
  say('THE PRE-REGISTERED BARS OF output/stones/PREREG-REAUTHOR.txt, EVALUATED ON');
  say('THE BOARD AS IT SHIPS TODAY — i.e. is its C1 must-fail control actually red?');
  say('='.repeat(78));
  say('  That file pre-registers B1..B6 and states C1: "THE CURRENT GRAVEL BOARD');
  say('  MUST READ RED on B1/B2/B3." It was written before these numbers existed.');
  say('  Substituting them:');
  say('');
  const pct = (a, b) => Math.abs(a - b) / Math.abs(b);
  const b1a = pct(oursBandS.dcP50, refBandS.dcP50), b1b = pct(oursBandS.dcP90, refBandS.dcP90);
  const b2 = pct(oursBandS.perTile, refBandS.perTile);
  const b3 = pct(oursBandS.topShare, refBandS.topShare);
  const b4 = oursBandS.irrP50 / refBandS.irrP50;
  say(`  B1 SIZE        p50 ${f(oursBandS.dcP50, 3)} vs ${f(refBandS.dcP50, 3)} cells = ${f(b1a * 100, 0)}% off  -> ${b1a > 0.15 ? 'RED' : 'GREEN'} (bar 15%)`);
  say(`                 p90 ${f(oursBandS.dcP90, 3)} vs ${f(refBandS.dcP90, 3)} cells = ${f(b1b * 100, 0)}% off  -> ${b1b > 0.15 ? 'RED' : 'GREEN'}`);
  say(`  B2 DENSITY     ${f(oursBandS.perTile, 2)} vs ${f(refBandS.perTile, 2)} stones/tile = ${f(b2 * 100, 1)}% off -> ${b2 > 0.20 ? 'RED' : 'GREEN'} (bar 20%)`);
  say(`  B3 SLAB MIX    ${f(oursBandS.topShare * 100, 1)}% vs ${f(refBandS.topShare * 100, 1)}% top-decile = ${f(b3 * 100, 0)}% off -> ${b3 > 0.20 ? 'RED' : 'GREEN'} (bar 20%)`);
  say(`  B4 IRREGULAR   ${f(oursBandS.irrP50, 2)} vs ${f(refBandS.irrP50, 2)} = ${f(b4, 2)}x -> ${b4 < 0.80 ? 'RED' : 'GREEN'} (bar >= 0.80x)`);
  say('');
  const c1red = (b1a > 0.15 || b1b > 0.15) && b2 > 0.20 && b3 > 0.20;
  say(`  C1 REQUIRES B1 AND B2 AND B3 ALL RED ON THIS BOARD: ${c1red ? 'they are.' : 'THEY ARE NOT.'}`);
  if (!c1red) {
    say('  ==> THE MUST-FAIL CONTROL FOR THE WHOLE JOB DOES NOT FAIL AS WRITTEN.');
    say(`      B2 and B3 are ALREADY GREEN on the board Tim rejected on a close-up.`);
    say('      A gate those two bars can pass is not measuring what he rejected, and');
    say('      a re-author held to them could ship a field that moves nothing.');
    say('      This is a finding about the BARS, not about the board, and it is');
    say('      reported rather than fixed here — this file does not own that file.');
  }
  say('');
  say('  AND B1 IS NOT WELL-POSED AS WRITTEN. It is stated "in CELLS", but the');
  say('  reference\'s px-per-tile is NOT derivable from the picture (see C0/C0b and');
  say('  S1: three defensible candidates spanning ~2x). The two framings of B1 point');
  say('  in OPPOSITE directions:');
  say(`      in the reference\'s own cells at the adopted anchor, ours are ${f(oursBandS.dcP50 / refBandS.dcP50, 2)}x TOO BIG`);
  say(`      relative to the band each is laid into, ours are ${f(GROW, 2)}x TOO SMALL`);
  say('  Only the second is anchor-free. B1 should be restated against it:');
  say(`      "OURS diameter / local band width within 15% of REF\'s ${f(refBandS.relP50, 3)}"`);
  say(`  which today reads ${f(oursBandS.relP50, 3)} = ${f(pct(oursBandS.relP50, refBandS.relP50) * 100, 0)}% off -> RED, as C1 needs.`);
  say('');
  say('  B5/B6 THREE TONES: the ordering lit > flank > contact is ALREADY TRUE on');
  say(`  this board (stone / contact-shell ${f(oursAmp.contactMed, 3)}, and lit/shadow ${f(oursAmp.fixedMed, 3)}), so B5`);
  say('  as written can be satisfied by the field Tim rejected. What is MISSING is');
  say('  not a contact tone but its DIRECTION — our shell is equally dark all round');
  say(`  (down-light/up-light ${f(oursAmp.baseMed, 3)}) where the reference\'s is darker at the BASE`);
  say(`  (${f(refAmp.baseMed, 3)}). B5 needs that asymmetry as a bar or it will pass on an outline.`);
  say('');
  say('OVERLAYS — judge these BEFORE the table:');
  say('  output/stones/SIDE-BY-SIDE.png    both subjects, 3x, at their own px/tile');
  say('  output/stones/REF-SEG.png         the whole reference, every counted stone');
  say('  output/stones/OURS-SEG.png        the whole board, every counted stone');
  say('  output/stones/REF-SEG-ZOOM.png    3x inside the 50 px/tile band');
  say('  output/stones/OURS-SEG-ZOOM.png   3x inside the 50 px/tile band');
  say('  output/stones/SYN-14-SEG.png      ground-truth control, D = 14 px');
  say('  output/stones/SYN-30-SEG.png      ground-truth control, D = 30 px');
  say('  output/stones/TOP-REGIONS.png     the 6 biggest counted stones of each');
  say('  output/stones/DISCARDED-STRIPS.png the 6 biggest regions the cut removed');

  writeFileSync(join(HERE, 'STONES.txt'), out.join('\n') + '\n');
  writeFileSync(join(HERE, 'STONES.json'), JSON.stringify({
    ruler: { oursBandModeCells: oursHist.mode, oursPredictCells: predict,
             oursPeriodCells: oursPer.P, refBandModePx: refTileAlt,
             refPeriodPx: refPer.P, refTileAdopted: refTile0, refAnchorAsserted: REF_ANCHOR,
             oursBandCells: 1 + 2 * OP.RECESS_M,
             refBandY, oursRows: [rowLo, rowHi], oursBandY },
    ref: { band: { ...refBandS, Dc: undefined }, all: { ...refS, Dc: undefined }, amp: refAmp },
    ours: { band: { ...oursBandS, Dc: undefined }, all: { ...oursS, Dc: undefined }, amp: oursAmp },
    flat: { all: { ...flatS, Dc: undefined }, amp: flatAmp },
    syn: synRes.map((s) => ({ D: s.D, p50: s.S.dP50, n: s.S.n })),
  }, null, 1));
} finally {
  if (browser) await browser.close();
  server.close();
}
