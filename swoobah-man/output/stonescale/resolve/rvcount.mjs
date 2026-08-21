/* rvcount.mjs — THE STATISTIC. Stones per channel width.
 *
 * PREREG-RESOLVE ①, verbatim, and this file implements exactly it and nothing
 * more: "A channel is a causeway/wall band bounded on both sides by lava
 * (reference) or by lava (ours). A 'stone across the channel' is a segmented
 * component whose centroid lies inside the band, counted along a transect
 * perpendicular to the band's long axis."
 *
 * THE CHANNEL IS ITS OWN RULER. Nothing in this file reads a px/cell, a PXT, a
 * COB_S or any other scale constant. The number it returns is a COUNT of
 * components between two lava edges, so every px/cell in this repo could be
 * wrong and it would still be right. That is why PREREG ① calls it decisive.
 *
 * ONE DEFINITION, APPLIED TO BOTH SIDES, and the code path is literally the same
 * function for the reference, for our board and for the synthetic control.
 */
import { lumB, hsv, isLavaPx, median, quant, cc } from './rvlib.mjs';
import { segment, pruneSmall, PARAMS } from './rvseg.mjs';

/* a region is LAVA (and so is not a stone) if this share of its pixels is warm-
 * hued and saturated. The reference's pools carry a dark shore rim that fails
 * lib2.mjs:96's LUMINANCE bar and so is not "pool", but it is unmistakably lava
 * by hue: MEASURED at the causeway crossing in rvprofile.mjs, the shore pixel is
 * hue 1.0 sat 0.61 while the stone one pixel further in is hue 347 sat 0.39, and
 * NO stone pixel on either board sampled there has a hue inside [0,60].
 * Our board's warm MORTAR does fall inside it — but mortar is a watershed RIDGE,
 * not a basin, so it is never a region in the first place. */
export const LAVA_HUE = 60, LAVA_SAT = 0.50, LAVA_SHARE = 0.80;
/* ⚠ LAVA_SHARE IS 0.80 AND NOT A HALF, AND THAT WAS MEASURED. A watershed region
 * owns the ridge pixels around its stone, so on a board whose mortar is WARM —
 * ours — a small cobble's region can be a third warm by area. At 0.55 the test
 * threw away real cobbles wherever the mortar was a large area fraction, i.e.
 * exactly where the cobbles are smallest, which would have biased this round in
 * favour of its own conclusion. A genuine lava-shore region is ~100% warm, so
 * 0.80 still catches every one of them. Set on the synthetic control. */

/** px, at PARAMS.BANDPX: the shortest crossing that counts as crossing a stone.
 *  Applied identically to the instrument and to the control's ground truth. */
export const MINRUN = 2;

/** bilinear resample of an RGBA image by an arbitrary factor k (out = in * k) */
export function resample(img, k) {
  const w = Math.max(1, Math.round(img.w * k)), h = Math.max(1, Math.round(img.h * k));
  const out = { w, h, d: new Uint8ClampedArray(w * h * 4) };
  for (let y = 0; y < h; y++) {
    const sy = Math.min(img.h - 1.001, Math.max(0, (y + 0.5) / k - 0.5));
    const y0 = Math.floor(sy), fy = sy - y0;
    for (let x = 0; x < w; x++) {
      const sx = Math.min(img.w - 1.001, Math.max(0, (x + 0.5) / k - 0.5));
      const x0 = Math.floor(sx), fx = sx - x0;
      const o = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const a = img.d[(y0 * img.w + x0) * 4 + c], b = img.d[(y0 * img.w + x0 + 1) * 4 + c];
        const cc2 = img.d[((y0 + 1) * img.w + x0) * 4 + c], dd = img.d[((y0 + 1) * img.w + x0 + 1) * 4 + c];
        out.d[o + c] = a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + cc2 * (1 - fx) * fy + dd * fx * fy;
      }
      out.d[o + 3] = 255;
    }
  }
  return out;
}

/** pool = warm components larger than `minPool` px. Everything else is surface. */
export function poolOf(img, minPool) {
  const n = img.w * img.h, warm = new Uint8Array(n), Y = new Float64Array(n);
  const hueOK = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4, r = img.d[o], g = img.d[o + 1], b = img.d[o + 2];
    Y[i] = lumB(r, g, b);
    warm[i] = isLavaPx(r, g, b) ? 1 : 0;
    const t = hsv(r, g, b);
    hueOK[i] = (t.h <= LAVA_HUE && t.s > LAVA_SAT) ? 1 : 0;
  }
  const { lab, comps } = cc(warm, img.w, img.h);
  const big = new Uint8Array(comps.length);
  for (const c of comps) big[c.id] = c.size > minPool ? 1 : 0;
  const pool = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (warm[i] && big[lab[i]]) pool[i] = 1;
  return { pool, warm, Y, hueOK, lab, comps };
}

/** the runs of NOT-pool along one transect, each bounded by pool at BOTH ends */
function bandsOnLine(pool, len, at) {
  const out = [];
  let i = 0;
  while (i < len && !pool[at(i)]) i++;            // must START in pool
  while (i < len) {
    while (i < len && pool[at(i)]) i++;
    if (i >= len) break;
    const s = i;
    while (i < len && !pool[at(i)]) i++;
    if (i >= len) break;                           // ran off the end: not bounded
    out.push([s, i - 1]);
  }
  return out;
}

/**
 * THE MEASUREMENT, on one already-extracted channel strip.
 *
 * @param strip  RGBA image whose long axis is X and whose channel runs left-right
 *               (so the transects are COLUMNS and "across the channel" is Y).
 *               Callers transpose vertical channels into this frame.
 * @param opt.minPool     px, the pool-component floor, at the strip's scale
 * @param opt.dead        optional Uint8Array, transects touching it are dropped
 * @param opt.centre      the y the channel is expected to contain
 */
export function measureStrip(strip, opt = {}) {
  const w = strip.w, h = strip.h;
  const minPool = opt.minPool ?? 400;
  const { pool, Y, hueOK } = poolOf(strip, minPool);

  /* the surface to segment: everything that is not pool */
  const surf = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) surf[i] = pool[i] ? 0 : 1;

  const S = segment(Y, w, h, surf, opt.over || null);
  const minArea = (opt.over && opt.over.MINAREA) || PARAMS.MINAREA;
  const labW = pruneSmall(S.W.lab, w, h, surf, minArea);
  const labT = pruneSmall(S.T.lab, w, h, surf, minArea);

  /* per-region lava classification, done once for each arm */
  const lavaShare = (opt.over && opt.over.LAVA_SHARE) || LAVA_SHARE;
  const lavaOf = (lab) => {
    let K = 0; for (let i = 0; i < w * h; i++) if (lab[i] + 1 > K) K = lab[i] + 1;
    const tot = new Int32Array(K), warmN = new Int32Array(K);
    for (let i = 0; i < w * h; i++) { const k = lab[i]; if (k < 0) continue; tot[k]++; if (hueOK[i]) warmN[k]++; }
    const isLava = new Uint8Array(K);
    for (let k = 0; k < K; k++) isLava[k] = tot[k] && warmN[k] / tot[k] >= lavaShare ? 1 : 0;
    return isLava;
  };
  const lavaW = lavaOf(labW), lavaT = lavaOf(labT);

  const rows = [];
  const centre = opt.centre ?? (h / 2);
  for (let x = 0; x < w; x++) {
    const at = (y) => y * w + x;
    const bs = bandsOnLine(pool, h, at);
    if (!bs.length) continue;
    /* THE band on this transect = the bounded run that contains the channel's
     * own centre line. A transect that has no such run is not on the channel. */
    const cy = opt.centres ? opt.centres[x] : centre;
    if (!(cy >= 0)) continue;
    let band = null;
    for (const b of bs) if (cy >= b[0] && cy <= b[1]) band = b;
    if (!band) continue;
    if (opt.dead) { let bad = false; for (let y = band[0]; y <= band[1]; y++) if (opt.dead[at(y)]) { bad = true; break; } if (bad) continue; }
    const width = band[1] - band[0] + 1;
    /* ── THE MINIMUM CROSSING, AND WHY IT IS NOT A FUDGE ──────────────────
     * A transect that clips the corner of a stone for one pixel has not
     * crossed it, and calling that "a stone across the channel" inflates the
     * count of whichever board has more corners in the way. MINRUN is applied
     * IDENTICALLY here and in the control's ground truth (rvctrl.mjs), so it
     * is one definition scored against itself rather than a tolerance granted
     * to the instrument. It was introduced during the synthetic tuning, before
     * any real subject had been segmented, because the coarse rungs of the
     * ladder read 2 against a truth of 3 that was counting corner clips. */
    const seq = (lab, isLava) => {
      const run = new Map();
      let prev = -2, len = 0;
      const flush = () => { if (prev >= 0 && len >= MINRUN && !isLava[prev]) run.set(prev, 1); };
      for (let y = band[0]; y <= band[1]; y++) {
        const k = lab[at(y)];
        if (k === prev) { len++; continue; }
        flush(); prev = k; len = 1;
      }
      flush();
      return run.size;
    };
    rows.push({ x, y0: band[0], y1: band[1], width, nW: seq(labW, lavaW), nT: seq(labT, lavaT) });
  }
  return { rows, labW, labT, lavaW, lavaT, pool, surf, G: S.G, w, h };
}

export const stat = (a) => ({
  n: a.length,
  med: median(a),
  p25: quant(a, 0.25), p75: quant(a, 0.75),
  p10: quant(a, 0.10), p90: quant(a, 0.90),
  mean: a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN,
});
