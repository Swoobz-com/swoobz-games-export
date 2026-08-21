/* ssdet.mjs — THE TWO STONE DETECTORS. One file, imported by BOTH the real
 * measurement (ssstone.mjs) and the synthetic ground-truth control
 * (sscontrol.mjs), so "the same instrument scored the control and the subjects"
 * is a property of the call graph and not a claim in a report. Same rule as
 * output/tilemock2/metric.mjs' header.
 *
 * BOTH detectors work in CELL UNITS, never in px. Every length below is a
 * fraction of ONE CELL, and the caller supplies pxPerCell for the depth the
 * sample was taken at. That is the whole point of PREREG STEP 1: no constant in
 * this file is a pixel count, so none of them can be secretly a scale.
 *
 * ── WHY THERE ARE TWO, AND WHAT EACH IS BLIND TO ─────────────────────────
 *
 * A — TRANSECT HALF-PERIOD COUNT. Walks one line across the band and counts
 *     significant extrema of the band-passed luminance. It is POLARITY-BLIND
 *     on purpose: in the reference a seam is a BRIGHT lava crack and in ours it
 *     is mostly DARK grout (with our own crack glow on top), so any detector
 *     that looks for "dark seams" measures a different thing on each subject.
 *     Counting extrema of |b| does not care which way the seam goes.
 *     WHAT IT IS BLIND TO, STATED IN ADVANCE: a stone that carries BOTH a lit
 *     crown and a shaded base contributes two extrema by itself, which is the
 *     same defect js/game.js:8686 already names for the earlier seam-spacing
 *     instrument ("counting our COB_BEV crown highlights as seams"). The
 *     /2 convention below absorbs exactly one such pair per stone; the SYNTHETIC
 *     CONTROL is what decides whether that convention survives, and it is run
 *     in BOTH shading styles for that reason.
 *
 * B — 2D SEAM-NETWORK SEGMENTATION. Cuts the band at high-gradient ridges and
 *     measures the AREA-WEIGHTED equivalent diameter of what is left. It has no
 *     half-period convention at all, so it fails differently from A.
 *     WHAT IT IS BLIND TO: a seam that does not close leaves two stones merged
 *     (under-count) and a noisy interior shatters one stone (over-count). Area
 *     weighting is chosen against the second: it asks "how big is the stone a
 *     random point of the causeway sits on", so a spray of slivers cannot move
 *     the answer far, while a genuine split can.
 *
 * IF A AND B DISAGREE BY MORE THAN THE CONTROL'S OWN ERROR BAR, THE ROUND SAYS
 * SO AND REPORTS A RANGE. Two instruments that agree is evidence; one
 * instrument is an assertion.
 *
 * ══ ITERATIONS, ON THE RECORD ═════════════════════════════════════════════
 * Every revision below was made against the SYNTHETIC CONTROL ONLY, where the
 * answer is authored. No real subject had been scored when they were made, and
 * the file that scores the real subjects (ssstone.mjs) did not exist yet. The
 * iteration log is kept because "the instrument was tuned" is a fact a reader
 * is entitled to, and CONTROL-ITER1-FAIL.txt is on disk beside this file.
 *
 * ITER 1 — FAILED, both detectors, badly. Recorded in CONTROL-ITER1-FAIL.txt.
 *   A: prominence >= 2.0 robust sigmas. For a quasi-periodic signal the robust
 *      sigma IS the signal, so the bar sat at ~1.9x a real extremum's own
 *      prominence and the count saturated at 5 extrema per band regardless of
 *      truth (recovered 2.4 where truth was 8.3). A relative-to-MAD prominence
 *      cannot separate signal from noise when the signal is what sets the MAD.
 *   B: Otsu on RAW |grad Y|. On the OURSLIKE style the broad crown/AO shading
 *      is a large-amplitude gradient over a whole stone, and it dominates the
 *      histogram, so Otsu's threshold landed ABOVE the seams: no seam was cut
 *      at all and the whole band came back as one component (recovered 0.26
 *      /cell at every truth from 0.77 to 8.33 — a flat line, i.e. blind).
 *
 * ITER 2 — the two fixes, each aimed at the named cause:
 *   A: THRESHOLD-FREE SIGN ALTERNATION. Count how many times the band-passed
 *      profile changes sign with hysteresis h = 0.4 robust sigmas. A stone
 *      contributes exactly two alternations IN BOTH STYLES — REFLIKE: flat body
 *      below the local mean, bright crack above it; OURSLIKE: lit crown above,
 *      shaded base/grout below — so the /2 convention is style-invariant by
 *      construction rather than by luck. Hysteresis only has to beat noise, not
 *      the signal, so it does not saturate.
 *   B: GRADIENT OF LOG LUMINANCE. A seam is a CONTRAST feature (x0.25 over 0.035
 *      cells = 40 nepers/cell); the AO ramp is a shading feature (x0.4 over 0.55
 *      cells = 1.7 nepers/cell). In log space they are 24x apart and Otsu can
 *      see the gap; in linear space they are comparable, which is why iter 1
 *      could not. Two size estimators are computed from the same segmentation —
 *      the area-weighted diameter and the border-corrected COUNT DENSITY — and
 *      the control decides which is reported.
 */

/* ── declared constants, ALL IN CELLS, fixed before any subject was scored ── */
export const K = Object.freeze({
  SAMP: 1 / 64,      // transect sampling step, cells
  SIG_SMOOTH: 0.012, // pre-smoothing, cells. Below any plausible seam width.
  PIX_FLOOR: 0.0,    // smoothing floor in PX. 0 = off. ITER 5 tried 0.4/0.7/1.0
                     // and every one of them cost accuracy at the fine end
                     // without buying any at the coarse end once the synthetic
                     // was supersampled; the sweep is in the ITERATIONS block.
  WIN_MULT: 2.5,     // pass-2 high-pass window, in multiples of the period
                     // PASS 1 measured. Derived from the data, not declared.
  HYST: 0.40,        // sign-alternation hysteresis, in local rms of b.
  TRIM: 0.16,        // fraction of the band trimmed at EACH end, to drop the
                     // lit lava lip, which is not stone.
  GRAD_SIG: 0.030,   // gradient scale for detector B, cells
  MIN_AREA: 0.004,   // a component smaller than this (cell^2) is noise, dropped
});

/* ── small maths ─────────────────────────────────────────────────────────── */
export const med = (a) => { if (!a.length) return NaN; const v = Float64Array.from(a).sort();
  const i = (v.length - 1) / 2; return v.length % 2 ? v[i] : (v[i - 0.5] + v[i + 0.5]) / 2; };
export const qnt = (a, q) => { if (!a.length) return NaN; const v = Float64Array.from(a).sort();
  const i = q * (v.length - 1), lo = Math.floor(i), hi = Math.ceil(i); return v[lo] + (v[hi] - v[lo]) * (i - lo); };

function gauss1d(a, sigma) {
  if (sigma <= 0) return a.slice();
  const r = Math.max(1, Math.ceil(sigma * 3)), k = new Float64Array(2 * r + 1);
  let s = 0;
  for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-i * i / (2 * sigma * sigma)); s += k[i + r]; }
  for (let i = 0; i < k.length; i++) k[i] /= s;
  const o = new Float64Array(a.length);
  for (let i = 0; i < a.length; i++) {
    let v = 0;
    for (let j = -r; j <= r; j++) { const p = Math.min(a.length - 1, Math.max(0, i + j)); v += a[p] * k[j + r]; }
    o[i] = v;
  }
  return o;
}

/* ── DETECTOR A — SIGN ALTERNATION WITH HYSTERESIS ────────────────────────
 *  IN   prof: luminance sampled at K.SAMP cells along the band, lip already
 *             trimmed by the caller; widthCells: the trimmed width.
 *  OUT  { stones, perCell, nAlt }   stones = nAlt/2 + 0.5
 *
 *  WHY nAlt/2. One stone crosses the local mean twice — once on its own body
 *  and once on its seam — in EITHER shading style (see the ITER 2 note above),
 *  so alternations per unit length is twice stones per unit length. The + 0.5
 *  is the half-open bookkeeping for a band trimmed at both ends, and the
 *  control is what decides whether it is right.
 */
export function detectA(prof0, widthCells, ppc) {
  /* ITER 6 — IN LOG LUMINANCE. See the ITERATIONS block. */
  const prof = Float64Array.from(prof0, (v) => Math.log(Math.max(1e-7, v)));
  /* ITER 5 — the smoothing has a PIXEL FLOOR: a detector must not be able to
   * see below the pixel it is given. */
  const a = gauss1d(prof, Math.max(K.SIG_SMOOTH, K.PIX_FLOOR / (ppc || 1e9)) / K.SAMP);
  /* PASS 1 — no length scale at all: a quadratic detrend and a global scale. */
  const b1 = detrend(a);
  const n1 = alternations(b1, K.HYST, 0);
  const per1 = widthCells / Math.max(0.5, n1 / 2 + 0.5);      // cells per stone
  /* PASS 2 — high-pass and local scale at K.WIN_MULT x the period pass 1 found.
   * The window is DERIVED FROM THE DATA, so it cannot be the thing measured. */
  const W = Math.max(4, Math.round(K.WIN_MULT * per1 / K.SAMP));
  const b2 = detrend(runningHP(a, W));
  const nAlt = alternations(b2, K.HYST, W);
  const stones = nAlt / 2 + 0.5;
  return { stones, perCell: stones / widthCells, nAlt, per1 };
}

/** sign alternations of b with hysteresis h = hyst * local rms (window winSamp;
 *  0 means one global rms). */
export function alternations(b, hyst, winSamp) {
  const n = b.length, sig = new Float64Array(n);
  if (winSamp && winSamp < n) {
    const r = Math.round(winSamp / 2);
    for (let i = 0; i < n; i++) { let s = 0, c = 0;
      for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { s += b[j] * b[j]; c++; }
      sig[i] = Math.sqrt(s / c); }
  } else { let s = 0; for (let i = 0; i < n; i++) s += b[i] * b[i];
    sig.fill(Math.sqrt(s / n)); }
  let st = 0, cnt = 0;
  for (let i = 0; i < n; i++) { const h = hyst * sig[i], v = b[i];
    if (v > h) { if (st === -1) cnt++; st = 1; } else if (v < -h) { if (st === 1) cnt++; st = -1; } }
  return cnt;
}

/** subtract a running mean of width winSamp */
export function runningHP(a, winSamp) {
  const n = a.length, o = new Float64Array(n), r = Math.round(winSamp / 2);
  for (let i = 0; i < n; i++) { let s = 0, c = 0;
    for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { s += a[j]; c++; }
    o[i] = a[i] - s / c; }
  return o;
}

/* ── ITER 4 — THE DETREND HAS NO LENGTH SCALE ─────────────────────────────
 * Iters 1-3 removed the illumination trend with a Gaussian high-pass at
 * SIG_BP = 0.60 cells. That was chosen to sit ABOVE any candidate stone, but it
 * is still a length scale, and it is a CUT-OFF: it deletes structure coarser
 * than ~0.6 cells outright. The control caught it — at authored L = 0.72 and
 * 1.30 cells detector A returned 0 alternations on most transects and reported
 * 0.40/cell where 0.77-1.39 was authored, i.e. THE INSTRUMENT WAS BLIND TO
 * EXACTLY THE COARSE END THIS ROUND EXISTS TO MEASURE. That is the same defect
 * class §4.0b names for the x2 identity: a number that is a property of the
 * kernel rather than of the picture.
 * A least-squares QUADRATIC over the transect removes the lava-glow ramp and
 * the band's own curvature with three degrees of freedom and NO characteristic
 * length, so nothing is cut off. What it cannot do is separate a single stone
 * that fills most of the band from the trend itself — a real ambiguity, which
 * is why the control also runs a 6-cell band where the coarse pole has room. */
export function detrend(a) {
  const n = a.length, out = new Float64Array(n);
  let s0 = n, s1 = 0, s2 = 0, s3 = 0, s4 = 0, t0 = 0, t1 = 0, t2 = 0;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) / (n || 1), x2 = x * x;
    s1 += x; s2 += x2; s3 += x2 * x; s4 += x2 * x2;
    t0 += a[i]; t1 += a[i] * x; t2 += a[i] * x2;
  }
  /* solve the 3x3 normal equations by Cramer */
  const M = [[s0, s1, s2], [s1, s2, s3], [s2, s3, s4]], V = [t0, t1, t2];
  const det3 = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
    - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
    + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det3(M);
  const rep = (c) => M.map((row, i) => row.map((v, j) => (j === c ? V[i] : v)));
  let c0 = 0, c1 = 0, c2 = 0;
  if (Math.abs(D) > 1e-30) { c0 = det3(rep(0)) / D; c1 = det3(rep(1)) / D; c2 = det3(rep(2)) / D; }
  else { c0 = t0 / n; }
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) / (n || 1);
    out[i] = a[i] - (c0 + c1 * x + c2 * x * x);
  }
  return out;
}

/* ── DETECTOR B2 — AUTOCORRELATION FIRST-MINIMUM LAG ──────────────────────
 *  The independent second reading of the SAME transect, and it has NO threshold
 *  at all: the lag at which the normalised autocorrelation of the detrended
 *  profile first turns back up is half of the dominant period. §4.0b's surviving
 *  lead is a half-lag number ("an instrument no bar is written on and which has
 *  no synthetic ground-truth control yet") — this is that instrument, and this
 *  round is the control it lacked.
 *  OUT { lag, perCell } with perCell = 1 / (2*lag), lag in CELLS.
 */
export function detectB2(prof0, widthCells, ppc) {
  const prof = Float64Array.from(prof0, (v) => Math.log(Math.max(1e-7, v)));
  const a = gauss1d(prof, Math.max(K.SIG_SMOOTH, K.PIX_FLOOR / (ppc || 1e9)) / K.SAMP);
  const b = detrend(a);
  const n = b.length;
  let c0 = 0; for (let i = 0; i < n; i++) c0 += b[i] * b[i];
  if (!(c0 > 0)) return null;
  const maxLag = Math.floor(n * 0.6);
  let prev = 1, lag = null;
  for (let k = 1; k <= maxLag; k++) {
    let s = 0; for (let i = 0; i + k < n; i++) s += b[i] * b[i + k];
    const r = s / c0 * (n / (n - k));
    if (k > 1 && r > prev) { lag = (k - 1) * K.SAMP; break; }
    prev = r;
  }
  if (lag === null || lag <= 0) return null;
  return { lag, perCell: 1 / (2 * lag) };
}

/* ── DETECTOR B ───────────────────────────────────────────────────────────
 *  IN   patch {w,h,Y} a rectangle of luminance RESAMPLED to `ppc` px per cell,
 *       plus a mask of which px are stone (inside the band, lip trimmed).
 *  OUT  { dEq, perCell, nComp, area }  dEq = area-weighted equivalent diameter
 *       in CELLS; perCell = 1/dEq.
 */
export function detectB(Y, mask, w, h, ppc) {
  /* LOG luminance: a seam is a CONTRAST feature and the crown/AO shading is a
   * shading feature, and only in log space are the two separable. See ITER 2. */
  const LY = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) LY[i] = Math.log(Math.max(1e-7, Y[i]));
  const sg = Math.max(0.6, K.GRAD_SIG * ppc);
  const bl = gauss2d(LY, w, h, sg);
  const G = new Float64Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const gx = bl[y * w + x + 1] - bl[y * w + x - 1], gy = bl[(y + 1) * w + x] - bl[(y - 1) * w + x];
    G[y * w + x] = Math.hypot(gx, gy);
  }
  /* Otsu on log G inside the mask — parameter-free, the same procedure
   * output/colour/METHOD.txt C-1/C-2 uses; the log is because the seam tail is
   * heavy and a linear histogram puts every seam in the last bin. */
  const vals = [];
  for (let i = 0; i < w * h; i++) if (mask[i]) vals.push(Math.log10(G[i] + 1e-6));
  if (vals.length < 50) return null;
  const gLo = qnt(vals, 0.002), gHiQ = qnt(vals, 0.998);
  const gmax = gHiQ - gLo || 1e-9, NB = 256;
  const hist = new Float64Array(NB);
  for (const v of vals) hist[Math.min(NB - 1, Math.max(0, Math.floor((v - gLo) / gmax * NB)))]++;
  let tot = vals.length, sum = 0;
  for (let i = 0; i < NB; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = -1, thrBin = 0;
  for (let i = 0; i < NB; i++) {
    wB += hist[i]; if (!wB) continue;
    const wF = tot - wB; if (!wF) break;
    sB += i * hist[i];
    const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF);
    if (v > best) { best = v; thrBin = i; }
  }
  const thr = gLo + (thrBin + 1) / NB * gmax;      // in log10 units
  const inte = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) inte[i] = mask[i] && Math.log10(G[i] + 1e-6) < thr ? 1 : 0;
  /* components, and whether each touches the mask's own border */
  const lab = new Int32Array(w * h).fill(-1), st = new Int32Array(w * h), comps = [];
  const onEdge = (p) => {
    const px = p % w, py = (p / w) | 0;
    if (px === 0 || py === 0 || px === w - 1 || py === h - 1) return true;
    return !mask[p - 1] || !mask[p + 1] || !mask[p - w] || !mask[p + w];
  };
  for (let s = 0; s < w * h; s++) {
    if (!inte[s] || lab[s] >= 0) continue;
    const id = comps.length; let sp = 0; st[sp++] = s; lab[s] = id; let size = 0, edge = false;
    while (sp) {
      const p = st[--sp], px = p % w, py = (p / w) | 0; size++;
      if (onEdge(p)) edge = true;
      if (px > 0 && inte[p - 1] && lab[p - 1] < 0) { lab[p - 1] = id; st[sp++] = p - 1; }
      if (px < w - 1 && inte[p + 1] && lab[p + 1] < 0) { lab[p + 1] = id; st[sp++] = p + 1; }
      if (py > 0 && inte[p - w] && lab[p - w] < 0) { lab[p - w] = id; st[sp++] = p - w; }
      if (py < h - 1 && inte[p + w] && lab[p + w] < 0) { lab[p + w] = id; st[sp++] = p + w; }
    }
    comps.push({ id, size, edge });
  }
  const minPx = K.MIN_AREA * ppc * ppc;
  const keep = comps.filter((c) => c.size >= minPx);
  if (!keep.length) return null;
  /* ESTIMATOR 1 — area-weighted median equivalent diameter, in CELLS. Biased
   * SMALL by the seam band, which is excluded from every component. */
  const rows = keep.map((c) => ({ d: 2 * Math.sqrt(c.size / Math.PI) / ppc, a: c.size })).sort((x, y) => x.d - y.d);
  const A = rows.reduce((s, r) => s + r.a, 0);
  let acc = 0, dEq = rows[rows.length - 1].d;
  for (const r of rows) { acc += r.a; if (acc >= A / 2) { dEq = r.d; break; } }
  /* ESTIMATOR 2 — BORDER-CORRECTED COUNT DENSITY. Counts only components that
   * do not touch the mask border, over the mask's area eroded by one stone
   * diameter (minus-sampling / Miles). A count is what PREREG STEP 2 asks for
   * and it does not care that the seam eats area. */
  let maskArea = 0;
  for (let i = 0; i < w * h; i++) if (mask[i]) maskArea++;
  const inner = keep.filter((c) => !c.edge);
  const dPx = dEq * ppc;
  /* the mask is a rectangle of the band's trimmed width by the patch height */
  let mx0 = w, mx1 = -1, my0 = h, my1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) {
    if (x < mx0) mx0 = x; if (x > mx1) mx1 = x; if (y < my0) my0 = y; if (y > my1) my1 = y;
  }
  const eff = Math.max(1, (mx1 - mx0 + 1 - dPx)) * Math.max(1, (my1 - my0 + 1 - dPx)) / (ppc * ppc);
  const density = inner.length / eff;                 // stones per cell^2
  return { dEq, perCell: 1 / dEq, perCellCount: Math.sqrt(density),
           nComp: keep.length, nInner: inner.length, areaFrac: A / maskArea, thr };
}

export function gauss2d(src, w, h, sigma) {
  const r = Math.max(1, Math.ceil(sigma * 3)), k = new Float64Array(2 * r + 1);
  let s = 0;
  for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-i * i / (2 * sigma * sigma)); s += k[i + r]; }
  for (let i = 0; i < k.length; i++) k[i] /= s;
  const t = new Float64Array(w * h), o = new Float64Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0;
    for (let j = -r; j <= r; j++) v += src[y * w + Math.min(w - 1, Math.max(0, x + j))] * k[j + r];
    t[y * w + x] = v;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0;
    for (let j = -r; j <= r; j++) v += t[Math.min(h - 1, Math.max(0, y + j)) * w + x] * k[j + r];
    o[y * w + x] = v;
  }
  return o;
}
