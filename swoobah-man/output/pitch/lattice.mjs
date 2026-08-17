/* lattice.mjs — THE ONE INSTRUMENT for the camera-pitch round.
 *
 * It answers exactly the three questions PREREG.txt names, and it is called by
 * the reference, by our render, and by TWO synthetic controls through this same
 * entry point — so "the same instrument measured both" is a property of the
 * call graph, not a claim in a comment.
 *
 * ── WHY IT FOLLOWS CHAINS AND DOES NOT PROJECT ──────────────────────────────
 * v1 of this file projected the dot mask onto the y axis and took the peaks as
 * rows. It failed its own control (handed a pinhole with KY 1.7227 it returned
 * 1.2045) and the overlay showed why: a projection weights a row by how many
 * dot PIXELS it has, so a row with twenty beads buries a row with two, and near
 * beads are physically larger than far ones — the estimator was biased by the
 * very foreshortening it was measuring.
 *
 * What replaced it is the thing the artwork actually offers: a border corridor
 * is a CHAIN of beads on CONSECUTIVE board rows. Walking that chain gives the
 * row pitch at every depth directly, one bead at a time, with no model, no
 * projection and no weighting. Two chains (left and right) are walked
 * independently and must agree; that agreement is a check, not a formality.
 *
 * ── WHAT IT NEVER DOES ──────────────────────────────────────────────────────
 * It never assumes a pinhole. It reports the pinhole residual so the caller can
 * see whether the model holds; KY is produced from measured bead spacings only.
 */

/* ── luminance ───────────────────────────────────────────────────────────── */
const S2L = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  const v = i / 255;
  S2L[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}
export function lumPlane(img) {
  const { w, h, d } = img;
  const L = new Float32Array(w * h);
  for (let p = 0, i = 0; p < w * h; p++, i += 4)
    L[p] = 0.2126 * S2L[d[i]] + 0.7152 * S2L[d[i + 1]] + 0.0722 * S2L[d[i + 2]];
  return L;
}
export const median = (a) => {
  if (!a.length) return NaN;
  const s = a.slice().sort((p, q) => p - q);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/* ── PASS 1: bright components ───────────────────────────────────────────── */
function components(L, w, h, thr, maxArea) {
  const seen = new Uint8Array(w * h);
  const out = [];
  const stack = new Int32Array(1 << 20);
  for (let p0 = 0; p0 < w * h; p0++) {
    if (seen[p0] || L[p0] < thr) continue;
    let sp = 0; stack[sp++] = p0; seen[p0] = 1;
    let n = 0, sx = 0, sy = 0, sl = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    let over = false;
    while (sp > 0) {
      const p = stack[--sp];
      const x = p % w, y = (p - x) / w;
      n++; sx += x; sy += y; sl += L[p];
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (n > maxArea) { over = true; }
      if (over && n > maxArea * 4) break;   // a lava pool: stop walking it
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const qx = x + dx, qy = y + dy;
        if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue;
        const q = qy * w + qx;
        if (seen[q] || L[q] < thr) continue;
        seen[q] = 1; if (sp < stack.length) stack[sp++] = q;
      }
    }
    out.push({ n, cx: sx / n, cy: sy / n, meanL: sl / n, over,
               rx: (x1 - x0 + 1) / 2, ry: (y1 - y0 + 1) / 2 });
  }
  return out;
}

/* ── PASS 2: the DARK-SURROUND test, made RELATIVE so it transfers ──────────
 * The predicate is `output/camera-on/_ember-derive.mjs`'s — a bright thing on
 * dark basalt is a pellet, a bright thing in more bright is lava — but the
 * absolute thresholds there were tuned to one 1280px plate. Here the ring is
 * sampled at the COMPONENT'S OWN radius plus a margin (so it is always outside
 * the bead, whatever the render's scale) and the bar is a RATIO against the
 * bead's own luminance (so it carries no absolute units between subjects). */
function darkSurround(L, w, h, c, ringRatio) {
  const r = Math.max(c.rx, c.ry) + Math.max(2, 0.55 * Math.max(c.rx, c.ry));
  let sum = 0, n = 0, max = 0;
  for (let a = 0; a < 16; a++) {
    const th = a * Math.PI / 8;
    const qx = Math.round(c.cx + r * Math.cos(th)), qy = Math.round(c.cy + r * Math.sin(th));
    if (qx < 0 || qy < 0 || qx >= w || qy >= h) return false;
    const v = L[qy * w + qx];
    sum += v; n++; if (v > max) max = v;
  }
  return (sum / n) < ringRatio * c.meanL;
}

/**
 * Find the dot centroids. TWO passes and one self-calibration, so the only
 * per-subject numbers are `thr` (what counts as bright) and `ringRatio` (how
 * much darker the surround must be) — both of which are then PROVEN by the
 * overlay every run writes.
 */
export function findDots(img, L, opt) {
  const { w, h } = img;
  const raw = components(L, w, h, opt.thr, opt.maxArea || 4000);
  const small = raw.filter((c) => !c.over && c.n >= (opt.minArea || 4));
  if (!small.length) return { dots: [], medArea: NaN, raw: raw.length };
  const medArea = median(small.map((c) => c.n));
  /* a bead is within a factor of the typical bead — power pellets are bigger,
   * so the upper bound is generous; lava fragments are what the surround kills */
  const sized = small.filter((c) => c.n >= 0.20 * medArea && c.n <= 14 * medArea);
  const dots = sized.filter((c) => darkSurround(L, w, h, c, opt.ringRatio));
  /* the bead size that matters is the ACCEPTED beads', not the pre-filter
   * population's — on our own render the pre-filter set is dominated by basalt
   * crack glints, which put the radius at 4.3 px when a bead is 13, and every
   * geometric gate derived from it was then too small to reach the next row. */
  const medDot = dots.length ? median(dots.map((c) => c.n)) : medArea;
  return { dots, medArea: medDot, preArea: medArea, raw: raw.length, sized: sized.length };
}

/* ── THE LATTICE'S OWN SPACING, measured from the beads ──────────────────────
 * Every geometric gate below is derived from this rather than typed in, so the
 * instrument transfers from a 1280px plate to a 1131px phone backing store
 * without a hand number. Nearest-neighbour offsets are split by dominant axis:
 * `gx` is the typical bead-to-bead step ACROSS a row, `gy` the step DOWN a
 * column. On a board with wide flat cells those two are very different numbers
 * and collapsing them into one "spacing" is what breaks the chain walk. */
export function spacing(dots) {
  const gxs = [], gys = [];
  for (const a of dots) {
    let bx = null, by = null;
    for (const b of dots) {
      if (b === a) continue;
      const dx = Math.abs(b.cx - a.cx), dy = Math.abs(b.cy - a.cy);
      const r = Math.hypot(dx, dy);
      if (dx >= dy) { if (bx === null || r < bx) bx = r; }
      else { if (by === null || r < by) by = r; }
    }
    if (bx !== null) gxs.push(bx);
    if (by !== null) gys.push(by);
  }
  return { gx: median(gxs), gy: median(gys) };
}

/* ── CHAIN WALKING — the row ladder, one bead at a time ──────────────────── */
/**
 * Follow a run of beads DOWN the image: from each bead, the next is the one
 * with the smallest y greater than this one's, within `xTol` in x and within
 * `yMax` in y. A border corridor is continuous, so consecutive beads are
 * consecutive board rows and the y difference IS that row's pitch.
 *
 * `xTol` is generous because a border column SLANTS under convergence; `yMax`
 * bounds how far a single missing bead may be bridged, and any bridged step is
 * reported so it can be divided by its integer span rather than silently
 * counted as one row.
 */
export function walkChain(dots, start, xTol, yMax) {
  const chain = [start];
  let cur = start;
  for (;;) {
    let best = null;
    for (const d of dots) {
      if (d.cy <= cur.cy + 1e-6) continue;
      if (Math.abs(d.cx - cur.cx) > xTol) continue;
      if (d.cy - cur.cy > yMax) continue;
      if (!best || d.cy < best.cy) best = d;
    }
    if (!best) break;
    chain.push(best);
    cur = best;
  }
  return chain;
}

/** Chains found by starting from every bead, deduplicated by the beads they
 *  contain, and RANKED BY THE DEPTH THEY COVER rather than by bead count. The
 *  quantity being measured is how pitch changes from the far edge of the frame
 *  to the near edge, so a 14-bead corridor sitting entirely in the top third is
 *  worth less than a 10-bead one that reaches both ends. */
export function bestChains(dots, xTol, yMax, want) {
  const span = (c) => c[c.length - 1].cy - c[0].cy;
  const scored = dots.map((s) => walkChain(dots, s, xTol, yMax))
                     .filter((c) => c.length >= 5)
                     .sort((a, b) => span(b) - span(a));
  const picked = [], used = new Set();
  for (const c of scored) {
    let overlap = 0;
    for (const d of c) if (used.has(d)) overlap++;
    if (overlap > 0.35 * c.length) continue;
    picked.push(c);
    for (const d of c) used.add(d);
    if (picked.length >= want) break;
  }
  return picked;
}

/**
 * Turn a chain into row pitches. A step whose length is close to an integer
 * multiple of the LOCAL trend is divided by that integer (one missing bead);
 * anything else is DROPPED and counted. The trend is local — a window of
 * neighbouring steps — because the whole point is that pitch varies with
 * depth, and a global median would reject the ends of a steeply pitched ladder
 * as outliers. That is exactly how v1 failed its own pinhole control.
 */
export function chainPitches(chain) {
  const steps = [];
  for (let i = 1; i < chain.length; i++)
    steps.push({ y: (chain[i].cy + chain[i - 1].cy) / 2, d: chain[i].cy - chain[i - 1].cy });
  const kept = [], dropped = [];
  const W = 5;
  for (let i = 0; i < steps.length; i++) {
    const lo = Math.max(0, i - W), hi = Math.min(steps.length, i + W + 1);
    const local = median(steps.slice(lo, hi).map((s) => s.d));
    const k = Math.max(1, Math.round(steps[i].d / local));
    const unit = steps[i].d / k;
    if (k > 4 || Math.abs(unit / local - 1) > 0.30) { dropped.push(steps[i]); continue; }
    kept.push({ y: steps[i].y, p: unit, k });
  }
  return { pitches: kept, dropped: dropped.length };
}

/* ── THE DECISION QUANTITY, AND IT IS MODEL-FREE ──────────────────────────────
 * KY is the measured pitch at the near end over the measured pitch at the far
 * end. It is NOT read off a fit: a fit is a model, and the model is the thing
 * under test. The median of the end-most measured pitches carries the noise
 * without carrying a model.
 *
 * IT IS A PROPERTY OF THE FRAME, NOT OF THE BOARD. The subjects show different
 * numbers of rows — the reference shows its whole board, our camera at CAM_Z
 * 1.62 shows part of ours — so the ratio is always reported together with the
 * row-step count it spans and with the per-step rate, which does not care how
 * many rows happen to be in shot. */
export const END_FRAC = 0.20;
export function endRatio(pitches, frac = END_FRAC) {
  if (pitches.length < 4) return null;
  const s = pitches.slice().sort((a, b) => a.y - b.y);
  const yLo = s[0].y, yHi = s[s.length - 1].y, span = yHi - yLo;
  if (!(span > 0)) return null;
  /* A WINDOW IN DEPTH, NOT A COUNT OF SAMPLES. v3 took the k end-most samples
   * and that made the answer depend on how many corridors happened to reach
   * the edge of the frame: pooling four chains put four copies of the SAME
   * first step in the window and read a steeper ratio than the ladder has.
   * The top and bottom fifth of the visible depth is a property of the
   * picture; a sample count is a property of the maze's plumbing. */
  const far = s.filter((q) => q.y <= yLo + frac * span).map((q) => q.p);
  const near = s.filter((q) => q.y >= yHi - frac * span).map((q) => q.p);
  if (far.length < 2 || near.length < 2) return null;
  const pFar = median(far), pNear = median(near);
  const steps = s.reduce((a, q) => a + q.k, 0);
  /* the per-step rate is over the ROWS ACTUALLY BETWEEN the two windows */
  const rows = Math.max(1, span / ((pFar + pNear) / 2));
  return { pFar, pNear, KY: pNear / pFar, steps, nFar: far.length, nNear: near.length,
           span, rows, perStep: Math.pow(pNear / pFar, 1 / rows) };
}

/* ── ROW BANDS — THE PRIMARY LADDER ──────────────────────────────────────────
 * A board row is a horizontal line in the image, so every bead on that row
 * shares its y whatever corridor it belongs to. Clustering bead centroids by y
 * therefore recovers the row ladder from the WHOLE picture at once, and does
 * not care whether any single corridor happens to run the full depth — which
 * neither subject's maze does. Chains stay in the file as an independent
 * cross-check on this, not as the measurement.
 *
 * EQUAL WEIGHT PER BEAD, never per pixel: a near bead is physically larger
 * than a far one, so an area-weighted estimator is biased by exactly the
 * foreshortening it is being asked to measure. That bias is what made v1 of
 * this instrument return 1.2045 for a ladder built at 1.58. */
export function rowBands(dots, tol) {
  const ys = dots.map((d) => d.cy).sort((a, b) => a - b);
  const bands = [];
  let cur = [ys[0]];
  for (let i = 1; i < ys.length; i++) {
    if (ys[i] - cur[cur.length - 1] <= tol) cur.push(ys[i]);
    else { bands.push(cur); cur = [ys[i]]; }
  }
  bands.push(cur);
  return bands.map((b) => ({ y: b.reduce((a, v) => a + v, 0) / b.length, n: b.length }));
}

/** Band positions -> row pitches, with the same local-trend integer-step
 *  discipline the chain walk uses: a board row with no beads on it anywhere
 *  leaves a double gap, and a double gap divided by two is a measurement,
 *  while a double gap counted as one row is a lie. Anything that will not
 *  resolve to an integer multiple of the LOCAL trend is dropped and counted. */
export function bandLadder(bands) {
  const steps = [];
  for (let i = 1; i < bands.length; i++)
    steps.push({ y: (bands[i].y + bands[i - 1].y) / 2, d: bands[i].y - bands[i - 1].y });
  const kept = [], dropped = [];
  const W = 4;
  for (let i = 0; i < steps.length; i++) {
    const lo = Math.max(0, i - W), hi = Math.min(steps.length, i + W + 1);
    const local = median(steps.slice(lo, hi).map((s) => s.d));
    const k = Math.max(1, Math.round(steps[i].d / local));
    const unit = steps[i].d / k;
    if (k > 4 || Math.abs(unit / local - 1) > 0.28) { dropped.push(steps[i]); continue; }
    kept.push({ y: steps[i].y, p: unit, k });
  }
  return { pitches: kept, dropped: dropped.length };
}

/** Column spacing inside one row band: adjacent-x differences among the beads
 *  whose y is within `tol` of the band, integer-step disciplined the same way
 *  the row ladder is (a corridor has holes where lava crosses it). */
export function bandWidth(dots, y, tol, minUnit) {
  const xs = dots.filter((d) => Math.abs(d.cy - y) <= tol).map((d) => d.cx).sort((a, b) => a - b);
  const gaps = [];
  for (let i = 1; i < xs.length; i++) gaps.push(xs[i] - xs[i - 1]);
  if (gaps.length < 3) return { w: NaN, n: xs.length, used: 0, base: NaN };
  /* ── THE UNIT IS THE SMALLEST REAL GAP, NOT THE TYPICAL ONE ────────────────
   * A corridor is broken by lava, so on many rows MOST adjacent-bead gaps span
   * two or three cells and the median gap is a multiple of the cell, not the
   * cell. Taking the median as the base then divides every gap by the wrong
   * integer and the whole row reports a cell that is twice as wide as it is —
   * which is how the near band came out NARROWER than the far one and KX read
   * 0.57 on a board that converges the other way.
   *
   * The low percentile is the one-cell gap: it is the smallest spacing the
   * lattice physically allows, floored at `minUnit` so a duplicate detection
   * of one bead cannot masquerade as an even smaller cell. */
  const s = gaps.slice().sort((a, b) => a - b);
  let base = s[Math.floor(0.15 * (s.length - 1))];
  if (minUnit && base < minUnit) base = s.find((g) => g >= minUnit) ?? base;
  const unit = [];
  for (const g of gaps) {
    const k = Math.max(1, Math.round(g / base));
    if (k > 5) continue;
    const u = g / k;
    if (Math.abs(u / base - 1) > 0.22) continue;
    unit.push(u);
  }
  return { w: median(unit), n: xs.length, used: unit.length, base };
}

/* ── THE MODEL CHECK — reported, never used to produce KY ────────────────── */
/** A true pinhole puts evenly spaced board rows at y_k = yV + C/(k + k0). Fit
 *  that to a chain's bead ladder and report the residual in px. */
export function pinholeFit(ys) {
  const n = ys.length;
  if (n < 5) return null;
  let best = null;
  for (let k0 = 0.05; k0 < 200; k0 *= 1.04) {
    let su = 0, sy = 0, suu = 0, suy = 0;
    for (let k = 0; k < n; k++) { const u = 1 / (k + k0); su += u; sy += ys[k]; suu += u * u; suy += u * ys[k]; }
    const den = n * suu - su * su;
    if (den === 0) continue;
    const C = (n * suy - su * sy) / den;
    const yV = (sy - C * su) / n;
    let ss = 0;
    for (let k = 0; k < n; k++) { const e = ys[k] - (yV + C / (k + k0)); ss += e * e; }
    const rms = Math.sqrt(ss / n);
    if (!best || rms < best.rms) best = { k0, C, yV, rms };
  }
  /* the same fit forced to k0 = infinity is the LINEAR ladder — the null model.
   * Reporting both is what makes the residual mean something. */
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let k = 0; k < n; k++) { sx += k; sy += ys[k]; sxx += k * k; sxy += k * ys[k]; }
  const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n;
  let ls = 0;
  for (let k = 0; k < n; k++) ls += (ys[k] - (a + b * k)) ** 2;
  return { ...best, linRms: Math.sqrt(ls / n) };
}

/* ── ROLL ────────────────────────────────────────────────────────────────────
 * The whole band method rests on "a board row is a HORIZONTAL line", which is
 * true only if the camera has no roll. That is an assumption about the picture
 * and this repo's law is that an assumption about the picture gets measured.
 * Half a degree of roll over a 1200px frame is 10px of y drift — more than a
 * far row's entire pitch — so it would not be a small error, it would smear
 * every row into its neighbour.
 *
 * Measured off the longest near-horizontal run of beads: cluster loosely, take
 * the most populated cluster, fit y = a + b x through it, and report b. The
 * centroids are then de-rolled by b before the real banding. b comes out at
 * essentially zero for a renderer whose povY does not depend on the column,
 * which is itself a check that the estimator is not inventing a tilt. */
export function rollSlope(dots, tol) {
  const bands = rowBands(dots, tol);
  let bestY = null, bestN = 0;
  for (const b of bands) if (b.n > bestN) { bestN = b.n; bestY = b.y; }
  if (bestN < 6) return { b: 0, n: bestN, rms: NaN };
  const mem = dots.filter((d) => Math.abs(d.cy - bestY) <= tol * 2);
  const n = mem.length;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (const d of mem) { sx += d.cx; sy += d.cy; sxx += d.cx * d.cx; sxy += d.cx * d.cy; }
  const den = n * sxx - sx * sx;
  if (den === 0) return { b: 0, n, rms: NaN };
  const b = (n * sxy - sx * sy) / den, a = (sy - b * sx) / n;
  let ss = 0;
  for (const d of mem) ss += (d.cy - (a + b * d.cx)) ** 2;
  return { b, n, rms: Math.sqrt(ss / n), atY: bestY };
}

/* ── THE WHOLE MEASUREMENT, one call, for one subject ────────────────────── */
export function measureLattice(img, opt) {
  const L = lumPlane(img);
  const F = findDots(img, L, opt);
  const dots = F.dots;
  const rad = Math.sqrt(F.medArea / Math.PI);
  const sp = spacing(dots);

  /* xTol must be BELOW the across-row step or the walk can hop sideways into a
   * neighbour of the same row; yMax must be ABOVE it by enough to bridge a
   * missing bead, and a corridor crossed by lava is missing beads by design. */
  const xTol = opt.xTol ?? 0.50 * sp.gx;
  const yMax = opt.yMax ?? 3.5 * sp.gy;
  const chains = bestChains(dots, xTol, yMax, opt.wantChains ?? 4);
  const perChain = chains.map((c) => {
    const cp = chainPitches(c);
    return { len: c.length, dropped: cp.dropped, pitches: cp.pitches,
             er: endRatio(cp.pitches), ys: c.map((d) => d.cy),
             span: c[c.length - 1].cy - c[0].cy,
             x0: c[0].cx, x1: c[c.length - 1].cx };
  }).filter((c) => c.pitches.length);

  /* ── THE MEASUREMENT: THE BAND LADDER ─────────────────────────────────────
   * Bands come from every bead in the picture, so the ladder spans the frame
   * even though no single corridor in either subject does. The chain walks
   * above are kept as an independent cross-check and are reported, but they
   * are not what KY is read off. */
  /* ── THE BAND TOLERANCE IS SOLVED FOR, NOT TYPED ──────────────────────────
   * It has to be well under a row's pitch or two rows merge into one band, and
   * well over the beads' own y jitter or one row splits into two. v4 derived
   * it from the nearest-neighbour spacing `gy`, which on the reference is 40px
   * against a row pitch of 12 — so the tolerance was three times the thing it
   * had to stay inside and the ladder collapsed. So: cluster once at bead
   * scale, read the ladder's OWN pitch off that, then recluster at a fraction
   * of the measured pitch. The picture states its own scale. */
  const xc = img.w / 2;
  const roll = rollSlope(dots, Math.max(1.5, rad * 1.2));
  const flat = dots.map((d) => ({ ...d, cy: d.cy - roll.b * (d.cx - xc) }));
  const seedTol = Math.max(1.5, rad * 1.2);
  const seed = rowBands(flat, seedTol);
  const seedGaps = [];
  for (let i = 1; i < seed.length; i++) seedGaps.push(seed[i].y - seed[i - 1].y);
  const pitch0 = median(seedGaps.filter((g) => g > seedTol));
  const bandTol = Math.max(1.5, Math.min(0.30 * pitch0, rad * 2.5));
  const allBands = rowBands(flat, bandTol);
  const bands = allBands.filter((b) => b.n >= (opt.minBandN ?? 2));
  const bl = bandLadder(bands);
  const pooled = bl.pitches;
  const er = endRatio(pooled);
  const KY = er ? er.KY : NaN;
  const KYs = perChain.map((c) => c.er && c.er.KY).filter(Number.isFinite);
  const spread = KYs.length > 1 ? Math.max(...KYs) - Math.min(...KYs) : 0;
  /* Q2 — cell aspect at three depths. The band must be one with enough beads
   * on it to give a column spacing at all, so the pick is the band nearest the
   * wanted depth THAT QUALIFIES, and its true y is reported rather than the
   * depth that was asked for. */
  const wide = bands.filter((b) => b.n >= (opt.minWidthN ?? 6));
  const cols = [];
  for (const f of (opt.depths || [0, 0.5, 1])) {
    if (!wide.length || !bands.length) break;
    const yWant = bands[0].y + f * (bands[bands.length - 1].y - bands[0].y);
    let pick = wide[0];
    for (const b of wide) if (Math.abs(b.y - yWant) < Math.abs(pick.y - yWant)) pick = b;
    const bw = bandWidth(flat, pick.y, bandTol, Math.max(3, rad * 2.2));
    /* the row pitch AT THAT BAND — the median of every pooled sample within
     * half a row of it, so the aspect's denominator is a local measurement and
     * not one chain's nearest step */
    const near = pooled.filter((q) => Math.abs(q.y - pick.y) <= 1.6 * sp.gy).map((q) => q.p);
    const p = near.length ? median(near) : NaN;
    cols.push({ f, y: pick.y, nDots: bw.n, w: bw.w, rowPitch: p, nPitch: near.length,
                aspect: bw.w / p });
  }

  return {
    nDots: dots.length, medArea: F.medArea, rawComponents: F.raw, sized: F.sized,
    beadRadius: rad, gx: sp.gx, gy: sp.gy, xTol, yMax, bandTol, pitch0,
    roll: { slope: roll.b, degrees: Math.atan(roll.b) * 180 / Math.PI, n: roll.n, rms: roll.rms },
    nBands: bands.length, nBandsRaw: allBands.length, bandsDropped: bl.dropped,
    pooledSamples: pooled.length,
    yRange: pooled.length ? [pooled[0].y, pooled[pooled.length - 1].y] : null,
    nFar: er ? er.nFar : 0, nNear: er ? er.nNear : 0,
    bandY: bands.map((b) => b.y),
    chains: perChain.map((c) => ({ len: c.len, dropped: c.dropped,
                                   KY: c.er ? c.er.KY : NaN,
                                   pFar: c.er ? c.er.pFar : NaN,
                                   pNear: c.er ? c.er.pNear : NaN,
                                   steps: c.er ? c.er.steps : NaN,
                                   span: c.span, x0: c.x0, x1: c.x1 })),
    chainBeads: chains.map((c) => c.map((d) => [d.cx, d.cy])),
    KY, KYspread: spread,
    pFar: er ? er.pFar : NaN,
    pNear: er ? er.pNear : NaN,
    steps: er ? er.steps : NaN,
    perStep: er ? er.perStep : NaN,
    cols,
    KX: cols.length >= 2 && cols[0].w ? cols[cols.length - 1].w / cols[0].w : NaN,
    pinhole: pinholeFit(bands.map((b) => b.y)),
    dotList: dots,
    pooled,
  };
}
