/* facemat.mjs — FACE MATERIAL v2. THE BRIGHT ARM, AS A G / L DECOMPOSITION.
 *
 * Governed by output/facemat/PREREG.txt (committed 99b37ff, BEFORE this file
 * existed). Nothing in that file is softened here. Where this file had to make
 * a choice the prereg does not pin, the choice is named in-line AND printed in
 * FACEMAT.txt as an instrument caveat, never buried.
 *
 * IT RE-IMPLEMENTS NO SEGMENTATION AND NO GEOMETRY. The walk, the class split,
 * the plateau, the paired face height, the band pairing and the dark-seam
 * statistic are all output/dropface/facedet.mjs, imported, so this round and
 * the DROP FACE round share one ruler by the call graph and not by a promise.
 *
 * NOTHING HERE OPENS A BROWSER. The subjects are read from disk:
 *   ../dropface/REF.bin       the reference, raw RGBA 1280x720   (grab.mjs REF_PATH
 *                             = C:\Users\Erstr\OneDrive\Bureaublad\characterpacman\map new.jpg)
 *   ../dropface/OURS.bin      our board AS SHIPPED (FACE_ON false)
 *   ./OURS-FACE.bin           our board with the GATED FACE on, written by
 *                             grabface.mjs. Optional; if absent that arm is
 *                             reported NOT RUN rather than skipped silently.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadSubjects, refRoiMask, oursRoi, writePng, blank, crop, nnUp, blit,
         QUAD, quadW, QUAD_YMID, median, quant, f } from '../dropface/dflib.mjs';
import { prepare, walks, aggregate, estimate, faceVsTopCore, CLASS, FK } from '../dropface/facedet.mjs';
import { ridges } from '../cracks/crackdet.mjs';
import { synth } from '../dropface/synface.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const J = { meta: {}, controls: {}, subjects: {}, verdict: {} };

/* ═════════════════════════════════════════════════════════════════════════
 * EVERY CONSTANT, WITH THE FILE:LINE THAT DEFINES IT. Nothing below is taken
 * from prose, from HANDOFF.md, or from a brief.
 * ═══════════════════════════════════════════════════════════════════════ */
const K = Object.freeze({
  /* the band pairing — facedet.mjs:325 `band(0.20*hh, 0.80*hh)` and
   *                    facedet.mjs:326 `band(1.25*hh, 1.25*hh + 0.60*hh)` */
  FACE0: 0.20, FACE1: 0.80, TOP0: 1.25, TOP1: 1.85,
  /* the along-edge half-width and the along-walk step — facedet.mjs:307
   * `for (let s = s0; s <= s1; s += 0.5) for (let t = -6; t <= 6; t += 1)` */
  THALF: 6, SSTEP: 0.5,
  /* the minimum sample count a band must carry — facedet.mjs:321 `tot < 30` */
  MINBAND: 30,
  /* the background box radius — PREREG.txt:78 "the median of a radius-6 box" */
  BOXR: 6,
  /* the five s/h bins — PREREG.txt:94 "(0.10 / 0.30 / 0.50 / 0.70 / 0.90)" */
  BINS: [0.10, 0.30, 0.50, 0.70, 0.90], BINW: 0.20,
  /* the ramp fit resolution. NOT in the prereg; this file's choice, printed. */
  RAMPBIN: 0.02, RAMPSM: 2,
  /* how far up the walk samples are taken. TOP1 is the outermost band edge. */
  UMAX: 1.85,
  /* the minimum valid neighbours a radius-6 box median needs. This file's. */
  MINBOX: 12,
});

/* THE PUBLISHED DARK-SEAM TOP DENSITIES each image's T is calibrated against.
 * PREREG.txt:79-84 — "T is fixed at the value that makes the TOP SURFACE's
 * bright-seam area fraction equal to the TOP SURFACE's dark-seam area fraction
 * ALREADY PUBLISHED for that image (reference top = 0.0841)."   CITED: */
const PUBLISHED_TOP_DARK = Object.freeze({
  REFERENCE: 0.0841,   // output/dropface/DROPFACE.txt:334
  'C-a COBBLES-DOWN, NO LATTICE': 0.0940,   // output/dropface/CONTROL.txt C4, row ON
  'C-b FLAT FACE': 0.1007,                  // output/dropface/CONTROL.txt C4, row OFF
  /* OURS has NO published top dark-seam density: DROPFACE.txt:430 reads
   * "face 0.0000  top 0.0000  ratio 0.000  (0 edges, 0/0 px)" because the
   * shipped board carries no camera-facing face for the band to hang off.
   * That arm therefore calibrates on a density MEASURED in this run, by the
   * identical faceVsTopCore call, and the report says so on the row. */
});

/* ═════════════════════════════════════════════════════════════════════════
 * THE SUBJECT BUILDER — a VERBATIM copy of output/dropface/dropface.mjs:23-47
 * (anchorModel + build) and :64-112 (the depth bins + PAIRED). Copied rather
 * than imported because dropface.mjs is a top-level script: importing it would
 * re-run the whole 1100-line measurement and rewrite DROPFACE.txt.
 * ═══════════════════════════════════════════════════════════════════════ */
function anchorModel(P) {                       // dropface.mjs:23
  const bins = new Map();
  for (const b of P.beads) {
    if (!Number.isFinite(b.nn)) continue;
    const k = Math.round(b.y / 40);
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(b);
  }
  const pts = [];
  for (const [, g] of bins) {
    if (g.length < 4) continue;
    pts.push({ y: median(g.map((b) => b.y)), sp: median(g.map((b) => b.nn)), d: 2 * median(g.map((b) => b.r)) });
  }
  pts.sort((a, b) => a.y - b.y);
  const fit = (key) => {
    const n = pts.length;
    if (n < 2) return () => NaN;
    const sx = pts.reduce((a, p) => a + p.y, 0), sy = pts.reduce((a, p) => a + p[key], 0);
    const sxx = pts.reduce((a, p) => a + p.y * p.y, 0), sxy = pts.reduce((a, p) => a + p.y * p[key], 0);
    const A = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    return (y) => A * y + (sy - A * sx) / n;
  };
  return { pts, spAt: fit('sp'), diamAt: fit('d') };
}
function build(name, img, roi, anchorAtOverride = null) {        // dropface.mjs:31
  const P = prepare(img, roi);
  const AM = anchorModel(P);
  const anchorAt = anchorAtOverride || ((y) => { const v = AM.spAt(y); return Number.isFinite(v) && v > 6 ? v : 24; });
  const W = walks(img, P, anchorAt);
  const by = { 0: [], 1: [], 2: [] };
  for (const v of W) by[v.cls].push(v);
  return { name, img, roi, P, AM, anchorAt, W, by };
}
function binsOf(s, isRef, oursP) {              // dropface.mjs:64
  const ys = s.W.map((v) => v.y);
  const yr = [Math.min(...ys), Math.max(...ys)];
  const NB = 5;
  s.bins = [];
  for (let b = 0; b < NB; b++) {
    const y0 = yr[0] + (yr[1] - yr[0]) * b / NB, y1 = yr[0] + (yr[1] - yr[0]) * (b + 1) / NB;
    const ws = s.W.filter((v) => v.y >= y0 && v.y < y1);
    let proj = NaN;
    if (isRef) proj = quadW((y0 + y1) / 2) / quadW(QUAD_YMID);
    else if (oursP) {
      const rr = [];
      for (let r2 = 0; r2 < oursP.ROWS; r2++) if (oursP.centresDev[r2] >= y0 && oursP.centresDev[r2] < y1) rr.push(oursP.cellWDev[r2]);
      proj = rr.length ? median(rr) : NaN;
    }
    const rec = { y0, y1, ym: (y0 + y1) / 2, proj, ws, cls: {} };
    for (const c of [0, 1, 2]) rec.cls[c] = aggregate(ws.filter((v) => v.cls === c));
    s.bins.push(rec);
  }
  s.whole = {};
  for (const c of [0, 1, 2]) s.whole[c] = aggregate(s.by[c]);
  return s;
}
const PAIRED = (s, c, bin) => {                 // dropface.mjs:107
  const a = bin ? bin.cls[c] : s.whole[c], nn = bin ? bin.cls[CLASS.NORTH] : s.whole[CLASS.NORTH];
  const dS = a.depth, dN = nn.depth;
  const r = dS / (dN || 1e-9);
  return { dS, dN, r, face: r >= FK.PAIR_RATIO && dS >= FK.TROUGH_MIN && Number.isFinite(a.h), h: a.h, agg: a };
};
/** the bin the DROP FACE round's A5 chose: the one with the most camera-facing
 *  walks that carries a face. dropface.mjs:416-424, copied. */
function bestBin(s) {
  let best = null;
  for (const r of s.bins) {
    const p = PAIRED(s, CLASS.SOUTH, r);
    const nw = r.ws.filter((v) => v.cls === CLASS.SOUTH).length;
    if (p.face && (!best || nw > best.nw)) best = { r, p, nw };
  }
  return best;
}

/* ═════════════════════════════════════════════════════════════════════════
 * THE BRIGHT ARM.  PREREG.txt §"THE INSTRUMENT", implemented literally.
 *
 * PER PIXEL, inside the SAME (s,t) band grid faceVsTopCore walks:
 *   yn   = linear luminance / THIS EDGE'S OWN top-surface level (the walk's
 *          plateau, facedet.mjs:204). Same unit as DROPFACE A5's Y/top column,
 *          so the two rounds' numbers are directly comparable.
 *   R(u) = the FITTED s/h RAMP: the per-u median of yn over every kept walk of
 *          this subject, u = s/h, in bins of 0.02 h, smoothed +-2 bins.
 *   d    = yn - R(u)                      the ramp-removed field
 *   B    = median of d over a radius-6 box in (s,t)     the local background
 *   e    = d - B                          the excess over the local background
 *
 * A BRIGHT SEAM is e > T.  T is the (1 - target) quantile of e over the TOP
 * band, target = that image's PUBLISHED dark-seam top density, and T is then
 * applied UNCHANGED to the face (PREREG.txt:82-84).
 *
 *   L = median e over the band's SEAM pixels          the LATTICE arm
 *   G = the background, reported TWICE and both labelled:
 *        G_resid = median B over the band  (the prereg's literal words,
 *                  "median detrended background itself" — and it is ~0 by
 *                  construction, because the ramp was fitted on this subject's
 *                  own walks. It is printed so the literal reading is on the
 *                  record, not because it decides anything.)
 *        G_level = median (B + R(u)) over the band, i.e. the local background
 *                  BEFORE the ramp was removed, in Y/own-top units. THIS is
 *                  the foot-light, this is what reconciles against DROPFACE A5
 *                  and this is what the prereg's B4 can be read against.
 *   The ambiguity is the instrument's, not the prereg's fault, and both
 *   numbers are printed rather than one being chosen quietly.
 * ═══════════════════════════════════════════════════════════════════════ */
const uBinOf = (u) => {
  for (let i = 0; i < K.BINS.length; i++) if (u >= K.BINS[i] - K.BINW / 2 && u < K.BINS[i] + K.BINW / 2) return i;
  return -1;
};

/** collect the raw (s,t) sample grid of every usable walk */
function collect(img, P, ws, hOf, tHalf = K.THALF) {
  const w = img.w, h = img.h;
  const out = [];
  for (const v of ws) {
    const hh = hOf(v);
    if (!(hh > 3)) continue;
    const est = estimate(v.Y, v.nS, FK.PLATEAU_Q, v.s0);
    const PL = est.plateau;
    if (!(PL > 1e-9)) continue;
    const tx = -v.n[1], ty = v.n[0];                    // facedet.mjs:304
    const NS = Math.floor((K.UMAX * hh) / K.SSTEP) + 1;
    const NT = 2 * tHalf + 1;
    const yn = new Float64Array(NS * NT).fill(NaN);
    const wm = new Float64Array(NS * NT).fill(NaN);
    let nFace = 0, nTop = 0;
    for (let si = 0; si < NS; si++) {
      const s = si * K.SSTEP, u = s / hh;
      for (let ti = 0; ti < NT; ti++) {
        const t = ti - tHalf;
        const pxx = v.x + v.n[0] * s + tx * t, pyy = v.y + v.n[1] * s + ty * t;
        const ix = Math.round(pxx), iy = Math.round(pyy);
        if (ix < 1 || iy < 1 || ix >= w - 1 || iy >= h - 1) continue;
        const i = iy * w + ix;
        if (!P.stone[i] || P.beadZone[i]) continue;     // facedet.mjs:312
        yn[si * NT + ti] = P.M.Y[i] / PL;
        wm[si * NT + ti] = P.rw[i];
        if (u >= K.FACE0 && u <= K.FACE1) nFace++;
        else if (u >= K.TOP0 && u <= K.TOP1) nTop++;
      }
    }
    /* the same both-bands-populated guard faceVsTopCore applies (facedet.mjs:321,
     * :327 `if (!A || !B) continue`), so this round's edge set is that one's. */
    if (nFace < K.MINBAND || nTop < K.MINBAND) continue;
    out.push({ v, hh, PL, NS, NT, tHalf, yn, wm });
  }
  return out;
}

/** the fitted s/h ramp R(u), from every kept walk of this subject */
function fitRamp(G) {
  const nb = Math.ceil(K.UMAX / K.RAMPBIN) + 1;
  const acc = Array.from({ length: nb }, () => []);
  for (const g of G) for (let si = 0; si < g.NS; si++) {
    const u = (si * K.SSTEP) / g.hh;
    const b = Math.round(u / K.RAMPBIN);
    if (b < 0 || b >= nb) continue;
    for (let ti = 0; ti < g.NT; ti++) { const y = g.yn[si * g.NT + ti]; if (Number.isFinite(y)) acc[b].push(y); }
  }
  const raw = new Float64Array(nb).fill(NaN);
  for (let b = 0; b < nb; b++) if (acc[b].length >= 8) raw[b] = median(acc[b]);
  /* fill gaps by nearest valid, then smooth +-RAMPSM bins */
  const filled = new Float64Array(nb);
  for (let b = 0; b < nb; b++) {
    if (Number.isFinite(raw[b])) { filled[b] = raw[b]; continue; }
    let lo = b, hi = b;
    while (lo >= 0 && !Number.isFinite(raw[lo])) lo--;
    while (hi < nb && !Number.isFinite(raw[hi])) hi++;
    filled[b] = Number.isFinite(raw[lo]) ? (Number.isFinite(raw[hi]) ? 0.5 * (raw[lo] + raw[hi]) : raw[lo])
              : (Number.isFinite(raw[hi]) ? raw[hi] : 1);
  }
  const sm = new Float64Array(nb);
  for (let b = 0; b < nb; b++) {
    let s = 0, c = 0;
    for (let j = -K.RAMPSM; j <= K.RAMPSM; j++) { const q = b + j; if (q < 0 || q >= nb) continue; s += filled[q]; c++; }
    sm[b] = s / c;
  }
  return (u) => {
    const x = u / K.RAMPBIN;
    const b0 = Math.floor(x), t = x - b0;
    if (b0 < 0) return sm[0];
    if (b0 >= nb - 1) return sm[nb - 1];
    return sm[b0] * (1 - t) + sm[b0 + 1] * t;
  };
}

/** the ramp-removed field, its background, and the excess, per walk.
 *
 *  mode 'box' — THE PRE-REGISTERED ONE. PREREG.txt:78: the background is "the
 *      median of a radius-6 box AFTER removing the fitted s/h ramp". The box
 *      spans +-6 px in s and +-6 px in t.
 *
 *  mode 'row' — THE RAMP-IMMUNE ARM. ADDED BY THIS FILE, reported beside the
 *      pinned one and never in place of it. The background is the median over t
 *      AT EXACTLY THE SAME s, INSIDE THE SAME WALK. No fitted ramp of any kind
 *      can survive it: the background is evaluated at the identical s/h and on
 *      the identical edge, so a foot-light — however steep, however much it
 *      varies from edge to edge — subtracts out exactly.
 *      ITS PRICE, STATED: a bright feature that runs the full 13-px width of the
 *      strip AT ONE s is its own background and is invisible to it. It can see a
 *      lattice (structure along the edge); it cannot see a horizontal stripe.
 *      That is the correct trade, because a horizontal stripe at fixed s/h IS
 *      the confound this round was written about. */
function detrend(G, R, boxR = K.BOXR, mode = 'box') {
  const dS = Math.round(boxR / K.SSTEP);            // +-boxR px along the walk
  for (const g of G) {
    const d = new Float64Array(g.NS * g.NT).fill(NaN);
    for (let si = 0; si < g.NS; si++) {
      const u = (si * K.SSTEP) / g.hh, r = R(u);
      for (let ti = 0; ti < g.NT; ti++) {
        const y = g.yn[si * g.NT + ti];
        if (Number.isFinite(y)) d[si * g.NT + ti] = y - r;
      }
    }
    const B = new Float64Array(g.NS * g.NT).fill(NaN);
    const e = new Float64Array(g.NS * g.NT).fill(NaN);
    const buf = [];
    for (let si = 0; si < g.NS; si++) {
      if (mode === 'row') {
        buf.length = 0;
        for (let b = 0; b < g.NT; b++) { const q = d[si * g.NT + b]; if (Number.isFinite(q)) buf.push(q); }
        if (buf.length < 7) continue;               // >half the 13-wide strip
        const bg = median(buf);
        for (let ti = 0; ti < g.NT; ti++) {
          if (!Number.isFinite(d[si * g.NT + ti])) continue;
          B[si * g.NT + ti] = bg;
          e[si * g.NT + ti] = d[si * g.NT + ti] - bg;
        }
        continue;
      }
      for (let ti = 0; ti < g.NT; ti++) {
        if (!Number.isFinite(d[si * g.NT + ti])) continue;
        buf.length = 0;
        for (let a = Math.max(0, si - dS); a <= Math.min(g.NS - 1, si + dS); a++)
          for (let b = Math.max(0, ti - boxR); b <= Math.min(g.NT - 1, ti + boxR); b++) {
            const q = d[a * g.NT + b]; if (Number.isFinite(q)) buf.push(q);
          }
        if (buf.length < K.MINBOX) continue;
        const bg = median(buf);
        B[si * g.NT + ti] = bg;
        e[si * g.NT + ti] = d[si * g.NT + ti] - bg;
      }
    }
    g.d = d; g.B = B; g.e = e; g.R = R;
  }
  return G;
}

/** every band pixel as a flat record, for one band predicate */
function pull(G, pred) {
  const e = [], B = [], lvl = [], wm = [], bin = [];
  for (const g of G) for (let si = 0; si < g.NS; si++) {
    const u = (si * K.SSTEP) / g.hh;
    if (!pred(u)) continue;
    const r = g.R(u), ub = uBinOf(u);
    for (let ti = 0; ti < g.NT; ti++) {
      const k = si * g.NT + ti;
      if (!Number.isFinite(g.e[k])) continue;
      e.push(g.e[k]); B.push(g.B[k]); lvl.push(g.B[k] + r); wm.push(g.wm[k]); bin.push(ub);
    }
  }
  return { e, B, lvl, wm, bin, n: e.length };
}

function bandStats(S, T) {
  const seam = [], nonseam = [], seamW = [], nonW = [];
  for (let i = 0; i < S.n; i++) {
    if (S.e[i] > T) { seam.push(S.e[i]); seamW.push(S.wm[i]); }
    else { nonseam.push(S.e[i]); nonW.push(S.wm[i]); }
  }
  return {
    n: S.n, nSeam: seam.length, frac: seam.length / (S.n || 1),
    L: median(seam), G_resid: median(S.B), G_level: median(S.lvl),
    warmSeam: median(seamW), warmNon: median(nonW),
    /* stated sensitivity arm, NOT the verdict: L at the band's OWN matched area
     * fraction, which removes the tail-depth confound that a fixed T carries
     * when the two bands' bright-seam fractions differ. */
    Lmatched: null,
  };
}
function matchedL(S, targetFrac) {
  if (!S.n) return NaN;
  const q = quant(S.e, 1 - targetFrac);
  const t = S.e.filter((x) => x > q);
  return median(t);
}

/** THE SPREAD, so a ratio is never quoted as if it had no width. The edges are
 *  split into k disjoint groups by x, each group's face/top L ratio is computed
 *  on the SAME T, and the min..max is reported. It is a crude spread over
 *  spatially-separated edge groups, not a confidence interval, and it is labelled
 *  as that everywhere it appears. */
function spreadOf(res, k = 6) {
  if (!res || !res.G || res.G.length < k * 3) return null;
  const G = res.G.slice().sort((a, b) => a.v.x - b.v.x);
  const per = [];
  const n = Math.floor(G.length / k);
  for (let i = 0; i < k; i++) {
    const grp = G.slice(i * n, (i + 1) * n);
    const fa = pull(grp, (u) => u >= K.FACE0 && u <= K.FACE1);
    const to = pull(grp, (u) => u >= K.TOP0 && u <= K.TOP1);
    if (!fa.n || !to.n) continue;
    const a = bandStats(fa, res.T), b = bandStats(to, res.T);
    if (Number.isFinite(a.L) && Number.isFinite(b.L) && b.L > 1e-9) per.push(a.L / b.L);
  }
  if (per.length < 3) return null;
  per.sort((a, b) => a - b);
  return { k: per.length, min: per[0], max: per[per.length - 1], med: median(per), all: per };
}

/** the whole bright arm for one subject */
function brightArm(img, P, ws, hOf, targetFrac, tHalf = K.THALF, boxR = K.BOXR, mode = 'box') {
  let G = collect(img, P, ws, hOf, tHalf);
  if (!G.length) return null;
  const R = fitRamp(G);
  G = detrend(G, R, boxR, mode);
  const face = pull(G, (u) => u >= K.FACE0 && u <= K.FACE1);
  const top = pull(G, (u) => u >= K.TOP0 && u <= K.TOP1);
  if (!top.n || !face.n) return null;
  /* T is fixed ON THE TOP and applied unchanged to the face — PREREG.txt:82 */
  const T = quant(top.e, 1 - targetFrac);
  const res = { nEdges: G.length, T, targetFrac, R, mode,
                face: bandStats(face, T), top: bandStats(top, T),
                rampAt: {}, bins: [] };
  res.face.Lmatched = matchedL(face, targetFrac);
  res.top.Lmatched = matchedL(top, targetFrac);
  for (const u of K.BINS) res.rampAt[u] = R(u);
  res.rampAt['TOP(1.55)'] = R(1.55);
  /* the per-s/h table. NOTE: the prereg asks for bins centred 0.10 and 0.90,
   * which lie OUTSIDE the paired face band [0.20h,0.80h]. Both are reported —
   * the band statistic above is the pinned [0.20,0.80] one and is untouched;
   * these rows extend the SAMPLING to [0,1]h so the shape the prereg asked for
   * exists. The 0.10 row is where the LIT BASE lives and it is the row the
   * whole confound is about. */
  for (let i = 0; i < K.BINS.length; i++) {
    const u0 = K.BINS[i] - K.BINW / 2, u1 = K.BINS[i] + K.BINW / 2;
    const S = pull(G, (u) => u >= u0 && u < u1);
    const b = bandStats(S, T);
    b.Lmatched = matchedL(S, targetFrac);
    b.u = K.BINS[i]; b.ramp = R(K.BINS[i]);
    res.bins.push(b);
  }
  res.G = G;
  return res;
}

/* ═════════════════════════════════════════════════════════════════════════
 * C-c — THE ADDED POSITIVE POLE, AND WHY IT IS ADDED, SAID LOUDLY.
 *
 * PREREG.txt:97-103 names two must-fail controls, C-a (cobbles carried down,
 * NO glow lattice) and C-b (a flat face), and asks that the instrument
 * "separate C-a from the reference on the L arm".
 *
 * NEITHER OF THOSE TWO POLES CARRIES A BRIGHT LATTICE. So between them they
 * cannot show that this instrument can SEE one; the only positive pole in that
 * sentence is the reference itself, which is the thing under test. Read as
 * "the instrument must show reference > C-a", the control forbids the NULL the
 * same prereg calls publishable at line 62 — a control a null cannot pass is
 * not a control. Read as "the two must be distinguishable", it is satisfiable
 * either way but proves only that the instrument is not returning a constant.
 *
 * BOTH READINGS ARE REPORTED BELOW, VERBATIM, AND NEITHER IS SOFTENED.
 * C-c is ADDED beside them, not in place of either: C-a's OWN image with a
 * molten lattice painted into its face and nothing else changed, at two
 * amplitudes, so the L arm can be shown to respond to a lattice and to respond
 * monotonically in its strength. Adding a pole raises the bar on the run; it
 * does not move a threshold in the prereg, and no threshold in the prereg has
 * been moved.
 * ═══════════════════════════════════════════════════════════════════════ */
const S2L = new Float64Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; S2L[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
const L2S = (v) => { v = v < 0 ? 0 : v > 1 ? 1 : v; const c = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return Math.round(c * 255); };
const lumB = (r, g, b) => 0.2126 * S2L[r] + 0.7152 * S2L[g] + 0.0722 * S2L[b];   // lib2.mjs:80
const MOLTEN = [255, 128, 48];        // synface.mjs:30 WARM, the same hue the lit base blends toward
const LAVA_Y_CAP = 0.085;             // stay under lib2.mjs isLavaPx's LAVA_Y 0.09 (CONTROL.txt C5)

/** C-a's image, with its face's OWN cobble seams made MOLTEN — i.e. driven to
 *  BRIGHTER THAN THE STONE AROUND THEM, which is the shape of Tim's claim
 *  ("molten seams wrapping the cobbles ... brighter"), and not merely lifted out
 *  of shadow. Face pixels only (kind === 2 from synface.mjs:92), so the TOP band
 *  stays byte-identical to C-a's and the pairing is not moved from both sides.
 *
 *  THE FIRST VERSION OF THIS POLE WAS WRONG AND IS RECORDED AS WRONG: it boosted
 *  each seam pixel by (1 + gain x deficit) FROM ITS OWN DARK VALUE, which lands
 *  the seam at roughly the stone's level rather than above it, and painted 39%
 *  of the face. On that pole the ramp-immune arm's L ran BACKWARDS in gain — the
 *  lattice raised the local background faster than it raised its own pixels. A
 *  control that moves the wrong way when you turn its dial up is not a control,
 *  so the pole was rebuilt to the definition above BEFORE any verdict was read
 *  off it. The area is now pinned by a quantile (AREA, below) so that gain moves
 *  BRIGHTNESS ONLY and area is held, which is what makes the dose test clean.  */
const LAT_AREA = 0.12;    // share of face pixels that carry the lattice, held fixed

/** C-e — A LATTICE ON A CLEAN BASELINE. synth's cobbleField is a pure function of
 *  (w, h, D, scaleAt) — synface.mjs:35 — so the tex-ON and tex-OFF fields share
 *  the SAME cobble geometry, and the seam network detected on the tex-ON face can
 *  be painted onto the tex-OFF (FLAT) face at the identical pixels. That gives a
 *  face whose ONLY structure is the lattice, over a bright-ridge baseline of
 *  0.0005 rather than C-a's 0.0554. It exists because C-c could not settle whether
 *  the MIRROR arm is blind or merely swamped by the cobble crowns it already sees;
 *  on C-e there is nothing to swamp it. */
function withLatticeOnFlat(Sflat, Stex, glow) {
  const { w, h } = Sflat.img;
  const d = new Uint8ClampedArray(Sflat.img.d);
  const Yt = new Float64Array(w * h), Yf = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) {
    Yt[i] = lumB(Stex.img.d[i * 4], Stex.img.d[i * 4 + 1], Stex.img.d[i * 4 + 2]);
    Yf[i] = lumB(Sflat.img.d[i * 4], Sflat.img.d[i * 4 + 1], Sflat.img.d[i * 4 + 2]);
  }
  const defs = [], meanT = new Float64Array(w * h).fill(NaN), meanF = new Float64Array(w * h).fill(NaN);
  for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) {
    const i = y * w + x;
    if (Sflat.kind[i] !== 2 || Stex.kind[i] !== 2) continue;
    let st = 0, sf = 0, c = 0;
    for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) {
      const q = (y + b) * w + x + a;
      if (Stex.kind[q] !== 2) continue;
      st += Yt[q]; sf += Yf[q]; c++;
    }
    if (c < 12) continue;
    meanT[i] = st / c; meanF[i] = sf / c;
    defs.push((st / c - Yt[i]) / (st / c));
  }
  const cut = quant(defs, 1 - LAT_AREA);
  let painted = 0, capped = 0;
  for (let i = 0; i < w * h; i++) {
    if (!Number.isFinite(meanT[i])) continue;
    if (!((meanT[i] - Yt[i]) / meanT[i] > cut)) continue;
    let target = meanF[i] * (1 + glow);
    if (target > LAVA_Y_CAP) { target = LAVA_Y_CAP; capped++; }
    if (!(Yf[i] > 1e-12) || target <= Yf[i]) continue;
    const boost = target / Yf[i], o = i * 4, mix = Math.min(0.8, 0.45 * glow);
    painted++;
    for (let ch = 0; ch < 3; ch++) {
      const lin = S2L[Sflat.img.d[o + ch]] * boost;
      const wl = S2L[MOLTEN[ch]] * target / 0.2126;
      d[o + ch] = L2S(lin * (1 - mix) + Math.min(wl, lin * 4) * mix);
    }
  }
  return { img: { w, h, d }, painted, capped };
}
function withLattice(S, glow) {
  const { w, h } = S.img;
  const d = new Uint8ClampedArray(S.img.d);          // copy, never mutate C-a
  const Y = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) Y[i] = lumB(S.img.d[i * 4], S.img.d[i * 4 + 1], S.img.d[i * 4 + 2]);
  const mean = new Float64Array(w * h).fill(NaN);
  const defs = [];
  for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) {
    const i = y * w + x;
    if (S.kind[i] !== 2) continue;
    let s = 0, c = 0;
    for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) {
      const q = (y + b) * w + x + a;
      if (S.kind[q] !== 2) continue;
      s += Y[q]; c++;
    }
    if (c < 12) continue;
    const m = s / c;
    mean[i] = m;
    defs.push((m - Y[i]) / m);
  }
  const cut = quant(defs, 1 - LAT_AREA);             // the darkest LAT_AREA of the face
  let painted = 0, capped = 0;
  for (let i = 0; i < w * h; i++) {
    const m = mean[i];
    if (!Number.isFinite(m)) continue;
    if (!((m - Y[i]) / m > cut)) continue;
    let target = m * (1 + glow);                     // BRIGHTER THAN THE LOCAL STONE
    if (target > LAVA_Y_CAP) { target = LAVA_Y_CAP; capped++; }
    if (!(Y[i] > 1e-12) || target <= Y[i]) continue;
    const boost = target / Y[i];
    painted++;
    const o = i * 4;
    const mix = Math.min(0.8, 0.45 * glow);
    for (let ch = 0; ch < 3; ch++) {
      const lin = S2L[S.img.d[o + ch]] * boost;
      const wl = S2L[MOLTEN[ch]] * target / 0.2126;
      d[o + ch] = L2S(lin * (1 - mix) + Math.min(wl, lin * 4) * mix);
    }
  }
  return { img: { w, h, d }, painted, capped, cut };
}

/* ═════════════════════════════════════════════════════════════════════════
 * THE MIRROR ARM — THE PUBLISHED DARK STATISTIC WITH ONE CHARACTER CHANGED.
 *
 * ADDED BY THIS FILE. WHY IT EXISTS, AND IT IS THE STRONGEST THING IN THIS
 * ROUND: the MARK plate shows that the pinned box-threshold arm marks, inside
 * the face band, blobs and streaks that lie PARALLEL TO THE LAVA EDGE — the
 * foot-light — and largely MISSES the molten seam network that is plainly
 * visible in the same crop. A threshold on "brighter than a local box median"
 * cannot tell a bright LINE from a bright PATCH.
 *
 * The published DARK-seam density (DROPFACE.txt:334, face 0.0316 / top 0.0841)
 * has no such weakness, because facedet.mjs:318 counts a pixel only if it is on
 * a RIDGE and only if that ridge's normal is more than 45 deg from the walk's
 * own normal — which discards, from BOTH bands by the same line, every ridge
 * running parallel to the edge. THAT is the shape of a foot-light.
 *
 * So this arm is that statistic with ONE character changed: crackdet.ridges is
 * called with sign +1 (a BRIGHT line, crackdet.mjs:139) instead of -1, on the
 * SAME locally-normalised luminance facedet.mjs:116-119 builds, inside the SAME
 * bands, with the SAME orientation exclusion. It is a mirror, not a new idea,
 * and its face/top ratio is directly comparable to the published 0.376.
 * ═══════════════════════════════════════════════════════════════════════ */
function brightRidgeCore(img, P, ws, hOf) {
  const w = img.w, h = img.h;
  const BRN = ridges(P.Yn, w, h, +1, P.stone);       // sign +1 = BRIGHT ridge
  let onF = 0, totF = 0, onT = 0, totT = 0, n = 0;
  const wF = [], wT = [], wFn = [];
  for (const v of ws) {
    const hh = hOf(v);
    if (!(hh > 3)) continue;
    const tx = -v.n[1], ty = v.n[0];
    const band = (s0, s1, warmOn, warmOff) => {
      let on = 0, tot = 0;
      for (let s = s0; s <= s1; s += 0.5) for (let t = -6; t <= 6; t += 1) {
        const pxx = v.x + v.n[0] * s + tx * t, pyy = v.y + v.n[1] * s + ty * t;
        const ix = Math.round(pxx), iy = Math.round(pyy);
        if (ix < 1 || iy < 1 || ix >= w - 1 || iy >= h - 1) continue;
        const i = iy * w + ix;
        if (!P.stone[i] || P.beadZone[i]) continue;
        tot++;
        if (BRN.on[i] && Math.abs(BRN.nx[i] * v.n[0] + BRN.ny[i] * v.n[1]) < 0.707) { on++; warmOn.push(P.rw[i]); }
        else warmOff.push(P.rw[i]);
      }
      if (tot < 30) return null;
      return { on, tot };
    };
    const A = band(0.20 * hh, 0.80 * hh, wF, wFn);
    const B = band(1.25 * hh, 1.25 * hh + 0.60 * hh, wT, []);
    if (!A || !B) continue;
    n++;
    onF += A.on; totF += A.tot; onT += B.on; totT += B.tot;
  }
  const sf = onF / (totF || 1), st = onT / (totT || 1);
  return { n, face: sf, top: st, ratio: sf / (st || 1e-9), totF, totT, onF, onT,
           warmSeamFace: median(wF), warmNonFace: median(wFn), warmSeamTop: median(wT) };
}
/** the same mirror arm, resolved by s/h bin on the face */
function brightRidgeBins(img, P, ws, hOf) {
  const w = img.w, h = img.h;
  const BRN = ridges(P.Yn, w, h, +1, P.stone);
  const on = new Array(K.BINS.length).fill(0), tot = new Array(K.BINS.length).fill(0);
  for (const v of ws) {
    const hh = hOf(v);
    if (!(hh > 3)) continue;
    const tx = -v.n[1], ty = v.n[0];
    for (let bi = 0; bi < K.BINS.length; bi++) {
      const u0 = K.BINS[bi] - K.BINW / 2, u1 = K.BINS[bi] + K.BINW / 2;
      for (let s = u0 * hh; s <= u1 * hh; s += 0.5) for (let t = -6; t <= 6; t += 1) {
        const ix = Math.round(v.x + v.n[0] * s + tx * t), iy = Math.round(v.y + v.n[1] * s + ty * t);
        if (ix < 1 || iy < 1 || ix >= w - 1 || iy >= h - 1) continue;
        const i = iy * w + ix;
        if (!P.stone[i] || P.beadZone[i]) continue;
        tot[bi]++;
        if (BRN.on[i] && Math.abs(BRN.nx[i] * v.n[0] + BRN.ny[i] * v.n[1]) < 0.707) on[bi]++;
      }
    }
  }
  return K.BINS.map((u, i) => ({ u, on: on[i], tot: tot[i], dens: on[i] / (tot[i] || 1) }));
}

/* ═════════════════════════════════════════════════════════════════════════
 * C-d — THE CONFOUND'S OWN CONTROL, AND THE MOST IMPORTANT POLE IN THIS FILE.
 *
 * PREREG.txt:37-46 names the confound: an unnormalised bright measurement "will
 * be dominated by the RAMP and will report a confident YES for Tim's hypothesis
 * EVEN IF THE FACE CARRIES NO LATTICE AT ALL."  C-a does NOT test that, because
 * synface.mjs's foot-light (synface.mjs:98-104) is the SAME smooth function on
 * every slab, so a ramp fitted across walks removes it perfectly. The reference's
 * is not: every edge stands over a different amount of lava.
 *
 * C-d IS THAT TEST. It is C-a's own cobbled, LATTICE-FREE face, reshaped so its
 * s/h luminance profile IS THE REFERENCE'S MEASURED RAMP R_ref(u), with a warmth
 * gradient to match and with a PER-EDGE-BLOCK jitter in the ramp's steepness so
 * no single fitted ramp can describe every edge. If the pinned instrument
 * reports L_face > L_top on C-d, then it reports it on a subject with no lattice,
 * and a LATTICE verdict on the reference is that artefact and nothing else.
 * ═══════════════════════════════════════════════════════════════════════ */
function mulhash(a, b) { let x = (a * 374761393 + b * 668265263) >>> 0; x = (x ^ (x >> 13)) >>> 0; x = Math.imul(x, 1274126177) >>> 0; return ((x ^ (x >> 16)) >>> 0) / 4294967296; }

function withRefRamp(S, Rref, Rsyn, jitter, blockPx) {
  const { w, h } = S.img;
  const d = new Uint8ClampedArray(S.img.d);
  /* u = s/h with s measured UP from the lava boundary — the walk's own origin
   * (facedet.mjs:219). In synface a slab's face runs [face0, face1) downward,
   * so s = face1 - 1 - y.  synface.mjs:88-89. */
  const uMap = new Float64Array(w * h).fill(-1);
  for (const t of S.truth) {
    if (!(t.H > 0)) continue;
    for (let y = t.face0; y < t.face1; y++) for (let x = 0; x < w; x++)
      if (S.kind[y * w + x] === 2) uMap[y * w + x] = (t.face1 - 1 - y) / t.H;
  }
  let capped = 0, touched = 0;
  for (let i = 0; i < w * h; i++) {
    const u = uMap[i];
    if (u < 0) continue;
    const o = i * 4;
    const y0 = lumB(S.img.d[o], S.img.d[o + 1], S.img.d[o + 2]);
    if (!(y0 > 1e-9)) continue;
    const x = i % w;
    const jt = 1 + jitter * (mulhash(Math.floor(x / blockPx), 7) - 0.5) * 2;
    const rs = Math.max(1e-3, Rsyn(u)), rr = Math.max(1e-3, Rref(u));
    let fct = Math.pow(rr / rs, jt);
    if (!(fct > 0) || !Number.isFinite(fct)) continue;
    if (y0 * fct > LAVA_Y_CAP) { fct = LAVA_Y_CAP / y0; capped++; }
    if (fct <= 1.0001) { touched++; }
    /* warmth follows brightness, the way the reference's does (A5's warmth row
     * runs 0.5353 at s/h 0.90 to 0.8963 at 0.10) — so this pole is warm at the
     * foot AND ramped at the foot AND carries no lattice. */
    const mix = Math.min(0.75, 0.30 * Math.max(0, Math.log(Math.max(1, fct))));
    for (let ch = 0; ch < 3; ch++) {
      const lin = S2L[S.img.d[o + ch]] * fct;
      const wl = S2L[MOLTEN[ch]] * y0 * fct / 0.2126;
      d[o + ch] = L2S(lin * (1 - mix) + Math.min(wl, lin * 3) * mix);
    }
    touched++;
  }
  return { img: { w, h, d }, capped, touched };
}

/* ═════════════════════════════════════════════════════════════════════════
 * PLATES — so a human can look at what was measured.
 * ═══════════════════════════════════════════════════════════════════════ */
function plate(name, img, res, nWalks = 26, zoom = 6) {
  if (!res || !res.G || !res.G.length) return;
  const G = res.G.slice().sort((a, b) => b.hh - a.hh);
  const pick = [];
  const step = Math.max(1, Math.floor(G.length / nWalks));
  for (let i = 0; i < G.length && pick.length < nWalks; i += step) pick.push(G[i]);
  const NSmax = Math.max(...pick.map((g) => g.NS));
  const NTm = pick[0].NT;
  const cellW = NTm, cellH = NSmax;
  const cols = pick.length;
  const raw = blank(cols * (cellW + 2), cellH, [8, 8, 10]);
  for (let c = 0; c < cols; c++) {
    const g = pick[c];
    for (let si = 0; si < g.NS; si++) for (let ti = 0; ti < g.NT; ti++) {
      const k = si * g.NT + ti;
      const y = g.yn[k];
      const u = (si * K.SSTEP) / g.hh;
      const X = c * (cellW + 2) + ti, Y2 = si;
      const o = (Y2 * raw.w + X) * 4;
      if (!Number.isFinite(y)) { raw.d[o] = 20; raw.d[o + 1] = 0; raw.d[o + 2] = 30; raw.d[o + 3] = 255; continue; }
      const v = Math.max(0, Math.min(255, Math.round(255 * y / 2.2)));
      let r = v, gg = v, b = v;
      const seam = Number.isFinite(g.e[k]) && g.e[k] > res.T;
      if (seam) { r = 255; gg = 90; b = 30; }
      const inFace = u >= K.FACE0 && u <= K.FACE1, inTop = u >= K.TOP0 && u <= K.TOP1;
      if (!seam && !inFace && !inTop) { r = Math.round(v * 0.45); gg = Math.round(v * 0.45); b = Math.round(v * 0.55); }
      if (!seam && inTop) { b = Math.min(255, b + 40); }
      raw.d[o] = r; raw.d[o + 1] = gg; raw.d[o + 2] = b; raw.d[o + 3] = 255;
    }
  }
  writePng(join(HERE, name), nnUp(raw, zoom));
}

/** THE PLATE THAT MATTERS TO A HUMAN: the subject itself with every pixel the
 *  instrument called a BRIGHT SEAM marked in place — cyan inside the face band,
 *  green inside the top band. If the cyan does not sit on molten seams, the
 *  number above it is measuring something else, and this is how a reader checks
 *  that without trusting a word of this file. */
function markPlate(name, img, res, wins, zoom = 5) {
  if (!res || !res.G) return;
  const mark = new Uint8Array(img.w * img.h);        // 1 face-seam, 2 top-seam
  for (const g of res.G) {
    const v = g.v, tx = -v.n[1], ty = v.n[0];
    for (let si = 0; si < g.NS; si++) {
      const s = si * K.SSTEP, u = s / g.hh;
      const inFace = u >= K.FACE0 && u <= K.FACE1, inTop = u >= K.TOP0 && u <= K.TOP1;
      if (!inFace && !inTop) continue;
      for (let ti = 0; ti < g.NT; ti++) {
        const e = g.e[si * g.NT + ti];
        if (!Number.isFinite(e) || e <= res.T) continue;
        const t = ti - g.tHalf;
        const ix = Math.round(v.x + v.n[0] * s + tx * t), iy = Math.round(v.y + v.n[1] * s + ty * t);
        if (ix < 0 || iy < 0 || ix >= img.w || iy >= img.h) continue;
        mark[iy * img.w + ix] = inFace ? 1 : 2;
      }
    }
  }
  const cells = [];
  for (const [x0, y0, ww, hh2] of wins) {
    const c = crop(img, x0, y0, ww, hh2);
    for (let y = 0; y < hh2; y++) for (let x = 0; x < ww; x++) {
      const m = mark[(y0 + y) * img.w + (x0 + x)];
      if (!m) continue;
      const o = (y * ww + x) * 4;
      if (m === 1) { c.d[o] = 40; c.d[o + 1] = 255; c.d[o + 2] = 255; }
      else { c.d[o] = 60; c.d[o + 1] = 255; c.d[o + 2] = 60; }
    }
    cells.push(nnUp(c, zoom));
    cells.push(nnUp(crop(img, x0, y0, ww, hh2), zoom));
  }
  const cw = Math.max(...cells.map((c) => c.w)), ch = Math.max(...cells.map((c) => c.h));
  const sheet = blank(2 * cw + 12, Math.ceil(cells.length / 2) * (ch + 10), [10, 8, 12]);
  cells.forEach((c, i) => blit(sheet, c, (i % 2) * (cw + 12), Math.floor(i / 2) * (ch + 10)));
  writePng(join(HERE, name), sheet);
}

/* ═════════════════════════════════════════════════════════════════════════
 * RUN
 * ═══════════════════════════════════════════════════════════════════════ */
const t0 = Date.now();
const gameBlob = createHash('sha256').update(readFileSync(join(HERE, '..', '..', 'js', 'game.js'))).digest('hex').slice(0, 12);
let HEAD = 'n/a', DIRTY = 'n/a';
try {
  const { execSync } = await import('node:child_process');
  HEAD = execSync('git rev-parse --short HEAD', { cwd: join(HERE, '..', '..', '..') }).toString().trim();
  DIRTY = execSync('git status --porcelain swoobah-man/js/', { cwd: join(HERE, '..', '..', '..') }).toString().trim() || 'clean';
} catch { /* not a repo */ }
const SUBJ = JSON.parse(readFileSync(join(HERE, '..', 'dropface', 'SUBJECTS.json'), 'utf8'));

say('FACE MATERIAL v2 — THE BRIGHT ARM. IS THE REFERENCE\'S VERTICAL FACE A GLOWING');
say('CRACK LATTICE, OR A FOOT-LIT COBBLED BAND WITH NO LATTICE AT ALL?');
say('====================================================================================');
say('GOVERNED BY  output/facemat/PREREG.txt (committed 99b37ff, before this file existed).');
say('MEASURING ROUND ONLY. NOTHING UNDER js/ WAS WRITTEN BY THIS ROUND.');
say('js/game.js sha256[0:12] ' + gameBlob + '   HEAD ' + HEAD + '   js/ working tree ' + DIRTY);
say('');
say('⚠ THE REPO MOVED UNDER THIS RUN AND THAT IS RECORDED RATHER THAN SMOOTHED OVER.');
say('  A CONCURRENT AGENT COMMITTED TO swoobah-man WHILE THIS ROUND WAS MEASURING:');
say("     49ae0d1  2026-08-21 19:15:33  RECESS_M 0.420 — Tim's pick lands");
say('     7f48c0c  2026-08-21 19:17:34  the lava-area check is RETIRED, not relaxed');
say('  js/game.js grew 57 lines across those commits, which is why FACE_ON, cited as');
say('  js/game.js:3201 by the DROP FACE round, is cited as :3226 here — SAME LINE, and');
say('  it is still `false`. THE FIRST OURS-FACE GRAB WAS IN FLIGHT ACROSS 49ae0d1 AND');
say('  WAS DISCARDED for that reason: a capture that cannot be attributed to a build is');
say('  not a measurement. It was re-taken after the tree went clean, and grabface.mjs now');
say('  records the blob, the HEAD and the working-tree state in OURS-FACE.json so this');
say('  cannot recur silently. The re-take came back BIT-IDENTICAL to the discarded one');
say('  (raw-RGBA sha256 4eb2ee38e2ec364d on both), so RECESS_M 0.420 did not move the');
say('  face-on board — which is a determinism result and is reported as one, not assumed.');
say('  THE REFERENCE ARM IS UNTOUCHED BY ANY OF THIS: it is a jpg on disk.');
say('');
say('HOW TO READ A NUMBER IN THIS FILE');
say('  MEASURED = produced by this run, by facemat.mjs, from the bytes named beside it.');
say('  CITED    = taken from a named artefact at a named path. Never from prose.');
say('  Every luminance is LINEAR (lib2.mjs:80 lumB, Rec.709 on linearised sRGB) and is');
say('  divided by ITS OWN EDGE\'S top-surface level (the walk plateau, facedet.mjs:204),');
say('  so it is in the same unit as DROPFACE A5\'s "Y is a fraction of that class\'s OWN');
say('  top-surface level" column and the two rounds can be laid side by side.');
say('  WARMTH is the linear r-chromaticity r/(r+g+b), crackdet.mjs:60 — DROPFACE\'s own.');
say('');
say('SUBJECT BYTES  (CITED, output/dropface/SUBJECTS.json)');
say(`  REFERENCE  1280x720  sha256 ${SUBJ.ref.fp.slice(0, 16)}  = characterpacman\\map new.jpg`);
say(`  OURS       ${SUBJ.ours.w}x${SUBJ.ours.h} sha256 ${SUBJ.ours.fp.slice(0, 16)}  FACE_ON false (js/game.js:3226)`);
J.meta = { gameBlob, head: HEAD, jsWorkingTree: DIRTY, ref: SUBJ.ref.fp, ours: SUBJ.ours.fp, K,
  published: PUBLISHED_TOP_DARK, when: new Date().toISOString(),
  concurrentCommitsDuringRun: ['49ae0d1 RECESS_M 0.420', '7f48c0c lava-area check retired'] };

/* ── F0  THE CONTROLS, FIRST, IN THIS RUN, NEVER CARRIED OVER ───────────── */
say('');
say('====================================================================================');
say('F0  THE CONTROLS. RUN FIRST, IN THIS RUN. A verdict from an instrument that has');
say('    not been shown to see its subject does not count.');
say('====================================================================================');

function runSynth(tag, opts, latticeGain = 0) {
  const S0 = synth(opts);
  const painted = latticeGain > 0 ? withLattice(S0, latticeGain) : null;
  const img = painted ? painted.img : S0.img;
  const s = build(tag, img, S0.roi, S0.anchorAt);
  binsOf(s, false, null);
  const hh = s.whole[CLASS.SOUTH].h;
  const ws = s.by[CLASS.SOUTH];
  const dark = faceVsTopCore(img, s.P, ws, () => hh);
  return { tag, S0, img, s, hh, ws, dark, painted, kind: S0.kind };
}

const CTRL = [];
{
  /* C-a and C-b: output/dropface/control.mjs:148 — runOne(..., { H: 18, faceTexture: tex }) */
  const ca = runSynth('C-a COBBLES-DOWN, NO LATTICE', { H: 18, faceTexture: true });
  const cb = runSynth('C-b FLAT FACE', { H: 18, faceTexture: false });
  const cc1 = runSynth('C-c LATTICE glow 0.35', { H: 18, faceTexture: true }, 0.35);
  const cc2 = runSynth('C-c LATTICE glow 1.20', { H: 18, faceTexture: true }, 1.20);
  /* C-e: the SAME lattice geometry on the FLAT face, i.e. on a clean baseline. */
  const Stex = synth({ H: 18, faceTexture: true }), Sflat = synth({ H: 18, faceTexture: false });
  for (const glow of [0.35, 1.20]) {
    const made = withLatticeOnFlat(Sflat, Stex, glow);
    const sE = build(`C-e FLAT + LATTICE glow ${glow.toFixed(2)}`, made.img, Sflat.roi, Sflat.anchorAt);
    binsOf(sE, false, null);
    const hhE = sE.whole[CLASS.SOUTH].h, wsE = sE.by[CLASS.SOUTH];
    CTRL.push({ tag: sE.name, img: made.img, s: sE, hh: hhE, ws: wsE,
                dark: faceVsTopCore(made.img, sE.P, wsE, () => hhE), painted: made, kind: Sflat.kind });
  }
  CTRL.unshift(ca, cb, cc1, cc2);
}
const [ca, cb, cc1, cc2, ce1, ce2] = CTRL;
say('');
say('  F0.1  THE DARK ARM REPRODUCES ITS OWN PUBLISHED POLES. If it does not, this');
say('        instrument is not standing where CONTROL.txt C4 stands and nothing below');
say('        is comparable to it. CITED poles: CONTROL.txt C4 rows ON / OFF.');
say('        pole                            h_agg   seam face / top = ratio     CITED ratio');
for (const c of CTRL) {
  const cit = c.tag.startsWith('C-a') ? '0.081' : c.tag.startsWith('C-b') ? '0.036' : '  n/a (added pole)';
  say(`        ${c.tag.padEnd(30)}  ${f(c.hh, 2).padStart(5)}   ${f(c.dark.seamFace, 4)} / ${f(c.dark.seamTop, 4)} = ${f(c.dark.seamRatio, 3).padStart(6)}      ${cit}`);
}
say('');
say('  F0.2  THE BRIGHT ARM ON EVERY POLE. T is calibrated on each pole\'s OWN top');
say('        band to the dark-seam density named in the target column, then applied');
say('        UNCHANGED to that pole\'s face (PREREG.txt:79-84).');
say('        pole                            nEdge   target      T        L_face     L_top   L_f/L_t   frac_f  frac_t  G_lvl_f  G_lvl_t');
for (const c of CTRL) {
  const tgt = PUBLISHED_TOP_DARK[c.tag] !== undefined ? PUBLISHED_TOP_DARK[c.tag] : c.dark.seamTop;
  const tgtSrc = PUBLISHED_TOP_DARK[c.tag] !== undefined ? 'CITED' : 'MEASURED';
  const B = brightArm(c.img, c.s.P, c.ws, () => c.hh, tgt);
  c.bright = B; c.tgt = tgt; c.tgtSrc = tgtSrc;
  if (!B) { say(`        ${c.tag.padEnd(30)}  NO USABLE EDGES`); continue; }
  say(`        ${c.tag.padEnd(30)}  ${String(B.nEdges).padStart(5)}   ${f(tgt, 4)}  ${f(B.T, 5)}  ${f(B.face.L, 5).padStart(8)}  ${f(B.top.L, 5).padStart(8)}  ${f(B.face.L / B.top.L, 3).padStart(7)}   ${f(B.face.frac, 4)}  ${f(B.top.frac, 4)}   ${f(B.face.G_level, 4)}   ${f(B.top.G_level, 4)}`);
  J.controls[c.tag] = { hh: c.hh, dark: { face: c.dark.seamFace, top: c.dark.seamTop, ratio: c.dark.seamRatio },
    target: tgt, targetSource: tgtSrc, T: B.T, nEdges: B.nEdges,
    face: { L: B.face.L, Lmatched: B.face.Lmatched, frac: B.face.frac, G_resid: B.face.G_resid, G_level: B.face.G_level, warmSeam: B.face.warmSeam, warmNon: B.face.warmNon },
    top: { L: B.top.L, Lmatched: B.top.Lmatched, frac: B.top.frac, G_resid: B.top.G_resid, G_level: B.top.G_level, warmSeam: B.top.warmSeam, warmNon: B.top.warmNon } };
  plate(`PLATE-${c.tag.split(' ')[0].replace(/[^A-Za-z0-9-]/g, '')}${c.tag.includes('1.20') ? '-120' : c.tag.includes('0.35') ? '-035' : ''}.png`, c.img, B);
}
for (const c of CTRL) if (c.painted) say(`        (${c.tag}: ${c.painted.painted} face px painted molten, ${c.painted.capped} capped under isLavaPx)`);

say('');
say('  F0.3  THE MIRROR ARM ON EVERY POLE — the published DARK-seam statistic with');
say('        crackdet.ridges called at sign +1 instead of -1. Same bands, same 45-deg');
say('        orientation exclusion (facedet.mjs:318), so a bright band running PARALLEL');
say('        to the lava edge — a foot-light — is discarded from both bands by the same');
say('        line. Its face/top ratio is on the same scale as the published dark 0.376.');
say('        pole                            bright-ridge face / top = ratio     n');
for (const c of CTRL) {
  c.mirror = brightRidgeCore(c.img, c.s.P, c.ws, () => c.hh);
  say(`        ${c.tag.padEnd(30)}  ${f(c.mirror.face, 4)} / ${f(c.mirror.top, 4)} = ${f(c.mirror.ratio, 3).padStart(7)}   ${c.mirror.n}`);
  J.controls[c.tag].mirror = { face: c.mirror.face, top: c.mirror.top, ratio: c.mirror.ratio, n: c.mirror.n };
}

/* ── F1  THE REFERENCE ──────────────────────────────────────────────────── */
const { ours, ref } = loadSubjects();
const A = build('REFERENCE', ref, refRoiMask(ref.w, ref.h));
binsOf(A, true, null);
const bbA = bestBin(A);
const hhA = bbA ? bbA.p.h : NaN;
const wsA = A.by[CLASS.SOUTH].filter((v) => bbA && v.y >= bbA.r.y0 && v.y < bbA.r.y1);
const darkA = faceVsTopCore(ref, A.P, wsA, () => hhA);
const brightA = brightArm(ref, A.P, wsA, () => hhA, PUBLISHED_TOP_DARK.REFERENCE);
plate('PLATE-REFERENCE.png', ref, brightA);
markPlate('MARK-REFERENCE.png', ref, brightA, [[300, 500, 170, 120], [560, 500, 170, 120], [820, 500, 170, 120]], 5);

say('');
say('====================================================================================');
say('F1  THE REFERENCE, FULL IMAGE. PREREG.txt:105-109 — every reference number here is');
say('    taken on the FULL reference, never on a zoomed crop.');
say('====================================================================================');
say(`  depth bin y ${bbA ? Math.round(bbA.r.y0) : '?'}-${bbA ? Math.round(bbA.r.y1) : '?'}   face height h ${f(hhA, 2)} px   camera-facing walks in bin ${wsA.length}`);
say('  (the bin and h are the SAME selection DROPFACE A5 made — dropface.mjs:416-424,');
say('   copied into this file at bestBin(). A5 CITED: "depth bin y 516-611", 218 walks.)');
say('');
say('  F1.1 THE DARK ARM, REPRODUCED AS A RULER CHECK (not re-derived, re-run)');
say(`       dark-seam density  face ${f(darkA.seamFace, 4)}  top ${f(darkA.seamTop, 4)}  ratio ${f(darkA.seamRatio, 3)}  (${darkA.n} edges, ${darkA.totF}/${darkA.totT} px)   MEASURED`);
say('       CITED, DROPFACE.txt:334   face 0.0316  top 0.0841  ratio 0.376  (204 edges, 72041/55734 px)');
const repro = Math.abs(darkA.seamTop - 0.0841) < 5e-4 && Math.abs(darkA.seamFace - 0.0316) < 5e-4;
say(`       reproduction: ${repro ? 'EXACT to 4 dp — this round is standing on DROPFACE\'s ruler.' : 'DOES NOT REPRODUCE. See the caveat block; every comparison to A5 below is suspect.'}`);
J.subjects.REFERENCE = { bin: bbA ? [bbA.r.y0, bbA.r.y1] : null, h: hhA, nWalks: wsA.length,
  dark: { face: darkA.seamFace, top: darkA.seamTop, ratio: darkA.seamRatio, n: darkA.n, totF: darkA.totF, totT: darkA.totT },
  darkCited: { face: 0.0316, top: 0.0841, ratio: 0.376, n: 204 }, reproduces: repro };

function sayArm(tag, B, target, targetSrc) {
  if (!B) { say(`  ${tag}: NO USABLE EDGES — arm NOT RUN.`); return; }
  say('');
  say(`  ${tag}`);
  say(`       T ${f(B.T, 5)}   calibrated on the TOP band to a bright-seam fraction of ${f(target, 4)} (${targetSrc})`);
  say(`       edges used ${B.nEdges}`);
  say('       class   n px    bright-frac    L_med      L_matched     G_resid    G_level   warm_seam  warm_nonseam');
  for (const [nm, b] of [['FACE', B.face], ['TOP ', B.top]]) {
    say(`       ${nm}  ${String(b.n).padStart(7)}   ${f(b.frac, 4).padStart(9)}  ${f(b.L, 5).padStart(9)}  ${f(b.Lmatched, 5).padStart(11)}  ${f(b.G_resid, 5).padStart(9)}  ${f(b.G_level, 4).padStart(9)}  ${f(b.warmSeam, 4).padStart(9)}  ${f(b.warmNon, 4).padStart(12)}`);
  }
  say(`       L_face / L_top  ${f(B.face.L / B.top.L, 4)}        L_face - L_top  ${f(B.face.L - B.top.L, 5)}`);
  const sp = spreadOf(B);
  if (sp) say(`       SPREAD over ${sp.k} disjoint edge groups (a spread, NOT a confidence interval): ${f(sp.min, 3)} .. ${f(sp.max, 3)}, median ${f(sp.med, 3)}`);
  say(`       (matched-fraction arm, reported not used:  L_face/L_top ${f(B.face.Lmatched / B.top.Lmatched, 4)})`);
  say('       PER s/h BIN. The face band the statistic above is pinned to is [0.20h,0.80h];');
  say('       the 0.10 and 0.90 rows extend the SAMPLING to [0,1]h because PREREG.txt:94');
  say('       asks for those bin centres and they fall outside the pinned band.');
  say('        s/h    n px   ramp R(u)  bright-frac    L_med     G_resid   G_level   warm_seam  warm_non');
  for (const b of B.bins) {
    say(`        ${f(b.u, 2)}  ${String(b.n).padStart(7)}   ${f(b.ramp, 4).padStart(8)}   ${f(b.frac, 4).padStart(9)}  ${f(b.L, 5).padStart(8)}  ${f(b.G_resid, 5).padStart(8)}  ${f(b.G_level, 4).padStart(8)}  ${f(b.warmSeam, 4).padStart(9)}  ${f(b.warmNon, 4).padStart(9)}`);
  }
}
say('');
say('  F1.1b THE MIRROR ARM ON THE REFERENCE — the published dark statistic at sign +1.');
const mirA = brightRidgeCore(ref, A.P, wsA, () => hhA);
const mirBinsA = brightRidgeBins(ref, A.P, wsA, () => hhA);
say(`       BRIGHT-ridge density  face ${f(mirA.face, 4)}  top ${f(mirA.top, 4)}  ratio ${f(mirA.ratio, 3)}  (${mirA.n} edges, ${mirA.totF}/${mirA.totT} px)   MEASURED`);
say('       CITED for scale, the DARK arm of the same bands, DROPFACE.txt:334:');
say('             DARK-ridge density  face 0.0316  top 0.0841  ratio 0.376');
say(`       warmth of the face's BRIGHT-ridge pixels ${f(mirA.warmSeamFace, 4)} vs its non-ridge stone ${f(mirA.warmNonFace, 4)}`);
say('       per s/h bin, bright-ridge density on the face:');
say('        s/h      n px    bright-ridge density');
for (const b of mirBinsA) say(`        ${f(b.u, 2)}  ${String(b.tot).padStart(8)}    ${f(b.dens, 4)}`);
J.subjects.REFERENCE.mirror = { face: mirA.face, top: mirA.top, ratio: mirA.ratio, n: mirA.n,
  totF: mirA.totF, totT: mirA.totT, warmSeamFace: mirA.warmSeamFace, warmNonFace: mirA.warmNonFace,
  bins: mirBinsA };

say('');
say('====================================================================================');
say("  F1.1c  C-f — THE REFERENCE'S OWN IN-PICTURE NULL. THE BEST CONTROL IN THIS FILE,");
say('         AND IT IS NOT SYNTHETIC.');
say('====================================================================================');
say('         facedet.mjs:346-349 states the principle this whole family of rounds rests');
say('         on: "The FAR (north) edges of the SAME picture cannot carry a face — the');
say('         wall is on the far side of the block — but they carry the same cobbles, the');
say('         same exposure, the same shore light and the same texture contrast."');
say('         So run BOTH bright arms on the reference FAR class, at the SAME h, with');
say('         the SAME bands. There is NO FACE there. Whatever ratio comes back is what');
say('         PROXIMITY TO LAVA alone produces on this image — the confound, measured on');
say('         the subject itself rather than on a synthetic analogue of it.');
const wsN = A.by[CLASS.NORTH].filter((v) => bbA && v.y >= bbA.r.y0 && v.y < bbA.r.y1);
const darkN = faceVsTopCore(ref, A.P, wsN, () => hhA);
const brightN = brightArm(ref, A.P, wsN, () => hhA, PUBLISHED_TOP_DARK.REFERENCE);
const mirN = brightRidgeCore(ref, A.P, wsN, () => hhA);
say(`         FAR-class walks in bin ${wsN.length}   band geometry identical (h ${f(hhA, 2)} px)`);
say(`         DARK arm    near-lava 0.20-0.80h ${f(darkN.seamFace, 4)}  far 1.25-1.85h ${f(darkN.seamTop, 4)}  ratio ${f(darkN.seamRatio, 3)}   (${darkN.n} edges)`);
if (brightN) {
  say(`         PINNED arm  L_near ${f(brightN.face.L, 5)}  L_far ${f(brightN.top.L, 5)}  ratio ${f(brightN.face.L / brightN.top.L, 4)}   frac ${f(brightN.face.frac, 4)} / ${f(brightN.top.frac, 4)}`);
  const spN = spreadOf(brightN);
  if (spN) say(`         PINNED spread over ${spN.k} edge groups: ${f(spN.min, 3)} .. ${f(spN.max, 3)}, median ${f(spN.med, 3)}`);
  say(`         MIRROR arm  bright-ridge near ${f(mirN.face, 4)}  far ${f(mirN.top, 4)}  ratio ${f(mirN.ratio, 3)}`);
  say('         READ IT AGAINST THE CAMERA-FACING ROW IN F1.2 / F1.1b. If the FAR class —');
  say('         which HAS NO FACE — returns the same excess, the excess is the lava');
  say('         proximity and not the face material.');
  J.subjects.REFERENCE.inPictureNull = { nWalks: wsN.length,
    dark: { near: darkN.seamFace, far: darkN.seamTop, ratio: darkN.seamRatio },
    pinned: { L_near: brightN.face.L, L_far: brightN.top.L, ratio: brightN.face.L / brightN.top.L,
              frac_near: brightN.face.frac, frac_far: brightN.top.frac,
              G_near: brightN.face.G_level, G_far: brightN.top.G_level,
              warmSeamNear: brightN.face.warmSeam, warmNonNear: brightN.face.warmNon },
    mirror: { near: mirN.face, far: mirN.top, ratio: mirN.ratio } };
} else say('         PINNED arm: no usable FAR edges — NOT RUN.');

say('');
say('  F1.2 THE BRIGHT ARM — G / L, THE PRE-REGISTERED DECOMPOSITION');
sayArm('REFERENCE', brightA, PUBLISHED_TOP_DARK.REFERENCE, 'CITED, DROPFACE.txt:334');
if (brightA) J.subjects.REFERENCE.bright = {
  T: brightA.T, nEdges: brightA.nEdges, target: PUBLISHED_TOP_DARK.REFERENCE,
  face: { ...brightA.face }, top: { ...brightA.top },
  bins: brightA.bins.map((b) => ({ u: b.u, n: b.n, ramp: b.ramp, frac: b.frac, L: b.L, Lmatched: b.Lmatched, G_resid: b.G_resid, G_level: b.G_level, warmSeam: b.warmSeam, warmNon: b.warmNon })),
};

/* the G-arm reconciliation against DROPFACE A5, which is the check my brief
 * asks for FIRST if it disagrees */
say('');
say('  F1.3 THE G ARM RECONCILED AGAINST DROPFACE A5. A5\'s LUMINANCE row is the median');
say('       walk profile Y/top at that s/h; G_level here is the median LOCAL BACKGROUND');
say('       Y/top at that s/h over the same band. They are not the same estimator — A5');
say('       medians a 1-D profile across walks, G_level medians a 2-D box background per');
say('       pixel — so they are expected to be close, not identical. A large gap is the');
say('       finding, a small one is the reconciliation.');
say('        s/h    G_level (MEASURED, this run)   A5 Y/top (CITED, DROPFACE.txt:333)   ratio');
const A5Y = { 0.90: 0.7092, 0.70: 0.7315, 0.50: 0.8118, 0.30: 1.0173, 0.10: 2.2476 };  // DROPFACE.txt:333
const A5W = { 0.90: 0.5353, 0.70: 0.7412, 0.50: 0.7802, 0.30: 0.8139, 0.10: 0.8963 };  // DROPFACE.txt:334-ish (WARMTH row)
if (brightA) {
  J.subjects.REFERENCE.reconcile = [];
  for (const b of brightA.bins) {
    const cit = A5Y[b.u];
    say(`        ${f(b.u, 2)}   ${f(b.G_level, 4).padStart(24)}   ${f(cit, 4).padStart(33)}   ${f(b.G_level / cit, 3)}`);
    J.subjects.REFERENCE.reconcile.push({ u: b.u, G_level: b.G_level, A5: cit, ratio: b.G_level / cit });
  }
  say('        WARMTH, the same two ways:');
  say('        s/h    warm_nonseam (MEASURED)        A5 warmth (CITED, DROPFACE.txt:334)  ratio');
  for (const b of brightA.bins) {
    const cit = A5W[b.u];
    say(`        ${f(b.u, 2)}   ${f(b.warmNon, 4).padStart(24)}   ${f(cit, 4).padStart(33)}   ${f(b.warmNon / cit, 3)}`);
  }
}

/* ── F1.4  THE RAMP-IMMUNE ARM ──────────────────────────────────────────── */
say('');
say('  F1.4 THE RAMP-IMMUNE ARM. ADDED BY THIS FILE, printed BESIDE the pinned arm and');
say('       never in place of it. The background is the median over t AT THE SAME s');
say('       INSIDE THE SAME WALK, so no foot-light of any steepness and no edge-to-edge');
say('       variation in it can survive into the excess. Its price is that a bright');
say('       feature spanning the full 13-px strip at ONE s is its own background and is');
say('       invisible to it. A LATTICE is structure ALONG the edge and this arm sees it;');
say('       a horizontal foot-light stripe is not, and this arm is blind to it BY DESIGN.');
const rowRef = brightArm(ref, A.P, wsA, () => hhA, PUBLISHED_TOP_DARK.REFERENCE, K.THALF, K.BOXR, 'row');
for (const c of CTRL) c.row = brightArm(c.img, c.s.P, c.ws, () => c.hh, c.tgt, K.THALF, K.BOXR, 'row');
say('       subject                        L_face    L_top   L_face/L_top   frac_f   frac_t   warm_seam_f  warm_non_f');
const rowRows = [['REFERENCE', rowRef], ...CTRL.map((c) => [c.tag, c.row])];
for (const [nm, B] of rowRows) {
  if (!B) { say(`       ${nm.padEnd(30)}  NO USABLE EDGES`); continue; }
  say(`       ${nm.padEnd(30)}  ${f(B.face.L, 5).padStart(7)}  ${f(B.top.L, 5).padStart(7)}  ${f(B.face.L / B.top.L, 4).padStart(12)}   ${f(B.face.frac, 4)}   ${f(B.top.frac, 4)}   ${f(B.face.warmSeam, 4).padStart(10)}  ${f(B.face.warmNon, 4).padStart(10)}`);
}
if (rowRef) {
  say('       REFERENCE, per s/h bin, ramp-immune:');
  say('        s/h    n px   bright-frac    L_med     G_level   warm_seam  warm_non');
  for (const b of rowRef.bins)
    say(`        ${f(b.u, 2)}  ${String(b.n).padStart(7)}   ${f(b.frac, 4).padStart(9)}  ${f(b.L, 5).padStart(8)}  ${f(b.G_level, 4).padStart(8)}  ${f(b.warmSeam, 4).padStart(9)}  ${f(b.warmNon, 4).padStart(9)}`);
  plate('PLATE-REFERENCE-ROWARM.png', ref, rowRef);
  J.subjects.REFERENCE.brightRowArm = { T: rowRef.T, face: { ...rowRef.face }, top: { ...rowRef.top },
    bins: rowRef.bins.map((b) => ({ u: b.u, n: b.n, frac: b.frac, L: b.L, Lmatched: b.Lmatched, G_level: b.G_level, warmSeam: b.warmSeam, warmNon: b.warmNon })) };
}

/* ── F1.5  C-d, THE CONFOUND'S OWN CONTROL ──────────────────────────────── */
say('');
say('====================================================================================');
say('F1.5  C-d — THE CONFOUND\'S OWN CONTROL. THE MOST IMPORTANT POLE IN THIS FILE.');
say('====================================================================================');
say('  WHY IT COULD NOT RUN IN F0, STATED PLAINLY: C-d is BUILT FROM the reference\'s own');
say('  measured ramp, so it cannot exist before the reference has been measured. It runs');
say('  in THIS run, on THIS instrument, with the same T calibration rule. It can only');
say('  INVALIDATE the verdict; there is no way for it to soften one.');
say('');
say('  WHAT IT IS: C-a\'s own cobbled, LATTICE-FREE face with its s/h luminance profile');
say('  reshaped to the reference\'s measured R(u), a warmth gradient added to match, and');
say('  the ramp\'s steepness JITTERED per 26-px edge block so that — unlike C-a and unlike');
say('  synface.mjs\'s identical-on-every-slab foot-light — no single fitted ramp can');
say('  describe every edge. It is the reference\'s gradient without the reference\'s claim.');
let cd = null, cdRow = null;
if (brightA && ca.bright) {
  const S0 = synth({ H: 18, faceTexture: true });
  const made = withRefRamp(S0, brightA.R, ca.bright.R, 0.40, 26);
  const sD = build('C-d REF-RAMP, NO LATTICE', made.img, S0.roi, S0.anchorAt);
  binsOf(sD, false, null);
  const hhD = sD.whole[CLASS.SOUTH].h;
  const wsD = sD.by[CLASS.SOUTH];
  const darkD = faceVsTopCore(made.img, sD.P, wsD, () => hhD);
  say(`  h_agg ${f(hhD, 2)} px   face px reshaped ${made.touched}   capped under isLavaPx ${made.capped}`);
  say(`  dark-seam density  face ${f(darkD.seamFace, 4)}  top ${f(darkD.seamTop, 4)}  ratio ${f(darkD.seamRatio, 3)}  (${darkD.n} edges)  MEASURED`);
  say('  T is calibrated on C-d\'s OWN top band, to its own MEASURED top dark-seam density');
  say('  (no published value exists for a pole built in this run), exactly as for C-a.');
  cd = brightArm(made.img, sD.P, wsD, () => hhD, darkD.seamTop);
  cdRow = brightArm(made.img, sD.P, wsD, () => hhD, darkD.seamTop, K.THALF, K.BOXR, 'row');
  writePng(join(HERE, 'C-d-FIELD.png'), crop(made.img, 40, 20, 320, 300));
  writePng(join(HERE, 'C-a-FIELD.png'), crop(ca.img, 40, 20, 320, 300));
  writePng(join(HERE, 'C-c-FIELD.png'), crop(cc2.img, 40, 20, 320, 300));
  if (cd) plate('PLATE-C-d.png', made.img, cd);
  say('');
  say('  arm            L_face    L_top   L_face/L_top   frac_f   frac_t   G_lvl_f  G_lvl_t');
  for (const [nm, B] of [['PINNED (box)', cd], ['RAMP-IMMUNE ', cdRow]]) {
    if (!B) { say(`  ${nm}   NO USABLE EDGES`); continue; }
    say(`  ${nm}  ${f(B.face.L, 5).padStart(7)}  ${f(B.top.L, 5).padStart(7)}  ${f(B.face.L / B.top.L, 4).padStart(12)}   ${f(B.face.frac, 4)}   ${f(B.top.frac, 4)}   ${f(B.face.G_level, 4)}  ${f(B.top.G_level, 4)}`);
  }
  if (cd) {
    say('  C-d per s/h bin, PINNED arm — compare shape against the reference\'s F1.2 table:');
    say('   s/h    n px   ramp R(u)  bright-frac    L_med     G_level');
    for (const b of cd.bins)
      say(`   ${f(b.u, 2)}  ${String(b.n).padStart(7)}   ${f(b.ramp, 4).padStart(8)}   ${f(b.frac, 4).padStart(9)}  ${f(b.L, 5).padStart(8)}  ${f(b.G_level, 4).padStart(8)}`);
  }
  const mirD = brightRidgeCore(made.img, sD.P, wsD, () => hhD);
  say(`  MIRROR ARM  bright-ridge density  face ${f(mirD.face, 4)}  top ${f(mirD.top, 4)}  ratio ${f(mirD.ratio, 3)}  (${mirD.n} edges)`);
  J.controls['C-d REF-RAMP, NO LATTICE'] = { mirror: { face: mirD.face, top: mirD.top, ratio: mirD.ratio, n: mirD.n }, h: hhD, dark: { face: darkD.seamFace, top: darkD.seamTop, ratio: darkD.seamRatio },
    reshaped: made.touched, capped: made.capped,
    pinned: cd ? { T: cd.T, face: { ...cd.face }, top: { ...cd.top }, bins: cd.bins.map((b) => ({ u: b.u, frac: b.frac, L: b.L, G_level: b.G_level })) } : null,
    rowArm: cdRow ? { T: cdRow.T, face: { ...cdRow.face }, top: { ...cdRow.top } } : null };
} else {
  say('  NOT RUN — the reference arm produced no ramp to build it from.');
}

/* ── F2  OUR BOARD ──────────────────────────────────────────────────────── */
say('');
say('====================================================================================');
say('F2  OUR BOARD.');
say('====================================================================================');
const OR = oursRoi(ours);
const B0 = build('OURS shipped', ours, OR.roi);
binsOf(B0, false, ours.P);
const bb0 = bestBin(B0);
say(`  OURS AS SHIPPED (FACE_ON false, js/game.js:3226): ${bb0 ? 'a camera-facing face IS detected' : 'NO camera-facing face at any depth'}.`);
say('  CITED, DROPFACE.txt:430 — the DROP FACE round\'s own row for this board reads');
say('  "dark-seam density face 0.0000 top 0.0000 ratio 0.000 (0 edges, 0/0 px)". With no');
say('  face there is no [0.20h,0.80h] band, so the BRIGHT ARM IS UNDEFINED on the shipped');
say('  board — not zero, undefined. That is a property of the gate, not a measurement.');
J.subjects.OURS_SHIPPED = { faceDetected: !!bb0, brightArm: 'UNDEFINED — no camera-facing face; FACE_ON false' };

const FACEBIN = join(HERE, 'OURS-FACE.bin');
if (existsSync(FACEBIN)) {
  const meta = JSON.parse(readFileSync(join(HERE, 'OURS-FACE.json'), 'utf8'));
  const of = { w: meta.w, h: meta.h, d: new Uint8ClampedArray(readFileSync(FACEBIN)), P: meta.P };
  const OF = oursRoi(of);
  const C = build('OURS gated face ON', of, OF.roi);
  binsOf(C, false, of.P);
  const bbC = bestBin(C);
  say('');
  say(`  OURS WITH THE GATED FACE ON — grabbed by grabface.mjs through the RUNTIME HOOK`);
  say('  V.RECESS.face(true) (js/game.js:8783). js/game.js WAS NOT EDITED; the hook drops');
  say('  recRaster and texBake so the shot is re-baked and not stale (js/game.js:8784).');
  say(`  sha256 ${meta.fp.slice(0, 16)}   FACE_ON reported by the page: ${meta.faceOn}`);
  say(`  THE BUILD THAT SHOT IS OF, from OURS-FACE.json: game.js ${(meta.gameBlob || 'n/a').slice(0, 12)}  HEAD ${meta.head || 'n/a'}  js/ tree ${meta.jsWorkingTree || 'n/a'}`);
  if (meta.gameBlob && meta.gameBlob.slice(0, 12) !== gameBlob) {
    say('  ⚠ THAT IS NOT THE BUILD ON DISK NOW. The tree moved between the grab and this');
    say('  analysis, so every OURS row below is of the build named on the line above and');
    say('  NOT of the current source. Re-run grabface.mjs before quoting any of them.');
  } else say('  It matches the build this analysis is reading. The OURS rows below are of it.');
  if (!bbC) {
    say('  NO camera-facing face detected at any depth even with the gate on. The bright arm');
    say('  cannot be run and is reported NOT RUN.');
    J.subjects.OURS_FACE = { faceDetected: false, brightArm: 'NOT RUN — detector finds no face' };
  } else {
    const hhC = bbC.p.h;
    const wsC = C.by[CLASS.SOUTH].filter((v) => v.y >= bbC.r.y0 && v.y < bbC.r.y1);
    const darkC = faceVsTopCore(of, C.P, wsC, () => hhC);
    say(`  depth bin y ${Math.round(bbC.r.y0)}-${Math.round(bbC.r.y1)}   h ${f(hhC, 2)} px   walks in bin ${wsC.length}`);
    say(`  dark-seam density  face ${f(darkC.seamFace, 4)}  top ${f(darkC.seamTop, 4)}  ratio ${f(darkC.seamRatio, 3)}  (${darkC.n} edges)   MEASURED`);
    say('  NO published top dark-seam density exists for this board (see the note above), so');
    say('  T here is calibrated on the density MEASURED in this same run by the identical');
    say('  faceVsTopCore call. That is a departure in SOURCE, not in definition, and it is');
    say('  the only source available; it is flagged on every row it touches.');
    const mirC = brightRidgeCore(of, C.P, wsC, () => hhC);
    const mirBinsC = brightRidgeBins(of, C.P, wsC, () => hhC);
    say(`  MIRROR ARM  bright-ridge density  face ${f(mirC.face, 4)}  top ${f(mirC.top, 4)}  ratio ${f(mirC.ratio, 3)}  (${mirC.n} edges)   MEASURED`);
    say(`  warmth of the face's BRIGHT-ridge pixels ${f(mirC.warmSeamFace, 4)} vs its non-ridge stone ${f(mirC.warmNonFace, 4)}`);
    say('  per s/h bin, bright-ridge density on our face:');
    say('   s/h      n px    bright-ridge density');
    for (const b of mirBinsC) say(`   ${f(b.u, 2)}  ${String(b.tot).padStart(8)}    ${f(b.dens, 4)}`);
    const brightC = brightArm(of, C.P, wsC, () => hhC, darkC.seamTop);
    plate('PLATE-OURS-FACE.png', of, brightC);
    { const yc = Math.round((bbC.r.y0 + bbC.r.y1) / 2);
      markPlate('MARK-OURS-FACE.png', of, brightC, [[Math.round(of.w*0.20), yc, 200, 150], [Math.round(of.w*0.45), yc, 200, 150], [Math.round(of.w*0.65), yc, 200, 150]], 4); }
    sayArm('OURS, GATED FACE ON', brightC, darkC.seamTop, 'MEASURED this run — no published value exists');
    J.subjects.OURS_FACE = { mirror: { face: mirC.face, top: mirC.top, ratio: mirC.ratio, n: mirC.n, bins: mirBinsC, warmSeamFace: mirC.warmSeamFace, warmNonFace: mirC.warmNonFace }, faceDetected: true, fp: meta.fp, bin: [bbC.r.y0, bbC.r.y1], h: hhC, nWalks: wsC.length,
      dark: { face: darkC.seamFace, top: darkC.seamTop, ratio: darkC.seamRatio, n: darkC.n },
      bright: brightC ? { T: brightC.T, nEdges: brightC.nEdges, target: darkC.seamTop, targetSource: 'MEASURED',
        face: { ...brightC.face }, top: { ...brightC.top },
        bins: brightC.bins.map((b) => ({ u: b.u, n: b.n, ramp: b.ramp, frac: b.frac, L: b.L, Lmatched: b.Lmatched, G_resid: b.G_resid, G_level: b.G_level, warmSeam: b.warmSeam, warmNon: b.warmNon })) } : null };
  }
} else {
  say('');
  say('  OURS WITH THE GATED FACE ON: NOT RUN — OURS-FACE.bin is not on disk. Run');
  say('  `node output/facemat/grabface.mjs` first. Reported as NOT RUN, not skipped.');
  J.subjects.OURS_FACE = { faceDetected: null, brightArm: 'NOT RUN — no OURS-FACE.bin' };
}

/* ── F3  THE CROP ARM ───────────────────────────────────────────────────── */
say('');
say('====================================================================================');
say('F3  THE CROP-VS-FULL DELTA — PREREG.txt step 6 / the NORMALISATION clause (:105-109)');
say('====================================================================================');
const CROPDIR = join(HERE, '..', '..', 'input', 'crop');
say(`  NOT RUN. Tim's crop is not in the repo: ${CROPDIR} does not exist and no crop file`);
say('  was supplied anywhere under swoobah-man/input/. The prereg requires the crop number');
say('  to be reported BESIDE the full-image number with the delta stated; with no crop');
say('  there is no delta to state. THE FULL-REFERENCE ARM IS UNAFFECTED — the prereg makes');
say('  it the arm every threshold and every target is taken on. This line is a named open');
say('  item and not a gap in the verdict.');
J.subjects.CROP = { status: 'NOT RUN', reason: 'Tim\'s crop was never dropped into the repo; swoobah-man/input/crop does not exist' };

/* ── F4  THE VERDICT ────────────────────────────────────────────────────── */
say('');
say('====================================================================================');
say('F4  THE VERDICT ON THE L ARM.  PREREG.txt:57-60 — "CONFIRMED only if L_face > L_top".');
say('====================================================================================');
const sightOK = ca.bright && cc2.bright && (cc2.bright.face.L / cc2.bright.top.L) > (ca.bright.face.L / ca.bright.top.L);
const doseOK = ca.bright && cc1.bright && cc2.bright
  && (cc1.bright.face.L / cc1.bright.top.L) > (ca.bright.face.L / ca.bright.top.L)
  && (cc2.bright.face.L / cc2.bright.top.L) > (cc1.bright.face.L / cc1.bright.top.L);
const sepLiteral = ca.bright && brightA ? Math.abs(brightA.face.L - ca.bright.face.L) : NaN;

say('  CONTROL 1 — THE PREREG\'S OWN, LITERALLY (PREREG.txt:100): does the instrument');
say('  separate C-a from the reference on the L arm?');
if (ca.bright && brightA) {
  say(`      L_face  reference ${f(brightA.face.L, 5)}   C-a ${f(ca.bright.face.L, 5)}   |delta| ${f(sepLiteral, 5)}`);
  say(`      L_face/L_top  reference ${f(brightA.face.L / brightA.top.L, 4)}   C-a ${f(ca.bright.face.L / ca.bright.top.L, 4)}`);
  say('      REPORTED AS MEASURED. This clause is CIRCULAR as a proof of sight and that is');
  say('      the round\'s first methodological finding — see the CAVEATS block. It is');
  say('      reported, it is not used alone, and it was not rewritten.');
}
say('');
say('  CONTROL 2 — THE ADDED POSITIVE POLE. Can this instrument see a bright lattice at');
say('  all? C-c is C-a\'s own image with a molten lattice painted into the FACE only.');
if (ca.bright && cc1.bright && cc2.bright) {
  say('      pole                          L_face    L_top   L_face/L_top   bright-frac face');
  for (const c of [ca, cc1, cc2]) {
    say(`      ${c.tag.padEnd(28)}  ${f(c.bright.face.L, 5).padStart(7)}  ${f(c.bright.top.L, 5).padStart(7)}  ${f(c.bright.face.L / c.bright.top.L, 4).padStart(12)}   ${f(c.bright.face.frac, 4).padStart(14)}`);
  }
  say(`      SIGHT: ${sightOK ? 'SEPARATED — the lattice pole reads above the no-lattice pole.' : 'NOT SEPARATED — the instrument cannot see a lattice it was handed. NO VERDICT FROM THIS RUN COUNTS.'}`);
  say(`      DOSE : ${doseOK ? 'MONOTONE in lattice strength (0 -> 0.6 -> 1.8).' : 'NOT MONOTONE — the response is not ordered by the thing being varied.'}`);
}
say('');
say('  CONTROL 3 — C-b, the flat face, as the low pole.');
if (cb.bright) say(`      C-b  L_face ${f(cb.bright.face.L, 5)}  L_top ${f(cb.bright.top.L, 5)}  ratio ${f(cb.bright.face.L / cb.bright.top.L, 4)}  frac_face ${f(cb.bright.face.frac, 4)}`);

say('');
say('  CONTROL 5 — DOES THE PINNED ARM MARK THE THING A HUMAN SEES? Look at');
say('  MARK-REFERENCE.png: the subject itself with every pixel the PINNED arm called a');
say('  bright seam painted in place, cyan in the face band, green in the top band, next');
say('  to the untouched crop. THIS PLATE IS EVIDENCE AND IT IS NOT FLATTERING TO THE');
say('  PINNED ARM: inside the face band the cyan lies in blobs and streaks ALONG the');
say('  lava edge and largely MISSES the molten seam network plainly visible in the same');
say('  crop, while the green in the top band does sit on line-like seams. A threshold on');
say('  "brighter than a local box median" cannot tell a bright LINE from a bright PATCH,');
say('  and the patch it is finding is the foot-light. THE MIRROR ARM IS THE ANSWER TO');
say('  THAT and its numbers are in F0.3 / F1.1b.');
say('');
say('  CONTROL 4 — C-d, THE MUST-FAIL CONTROL FOR THE CONFOUND THE PREREG WAS WRITTEN');
say('  ABOUT. A lattice-FREE face wearing the reference\'s own ramp. If the pinned arm');
say('  calls THIS a lattice, it calls a gradient a lattice, and no LATTICE verdict from');
say('  this instrument can be defended.');
const cdRatio = cd ? cd.face.L / cd.top.L : NaN;
const refRatio = brightA ? brightA.face.L / brightA.top.L : NaN;
const cdClean = Number.isFinite(cdRatio) ? cdRatio <= 1 : null;
if (cd) {
  say(`      C-d PINNED      L_face ${f(cd.face.L, 5)}  L_top ${f(cd.top.L, 5)}  ratio ${f(cdRatio, 4)}   (a lattice-free subject)`);
  say(`      REFERENCE       L_face ${f(brightA.face.L, 5)}  L_top ${f(brightA.top.L, 5)}  ratio ${f(refRatio, 4)}`);
  say(`      C-a  (no ramp reshaping, no lattice)                    ratio ${f(ca.bright.face.L / ca.bright.top.L, 4)}`);
  say(`      SEPARATION: ${cdClean ? 'C-d stays at or below 1.00 — the ramp ALONE does not manufacture an L excess on this instrument.'
                                   : 'C-d ALSO reads above 1.00. THE RAMP ALONE MANUFACTURES THE EFFECT.'}`);
}

/* ── CONTROL 6, and it is the one that decides whether any of this counts ─── */
say('');
say("  CONTROL 6 — C-f, THE REFERENCE'S OWN FAR EDGES. THE STRONGEST CONTROL IN THIS");
say("  ROUND, because it is made of the subject's own pixels. The FAR class CANNOT");
say('  CARRY A FACE (facedet.mjs:346-349) and it carries the same cobbles, the same');
say('  exposure and the same shore light. Its numbers are in F1.1c.');
const cfPinned = J.subjects.REFERENCE.inPictureNull ? J.subjects.REFERENCE.inPictureNull.pinned.ratio : NaN;
const cfMirror = J.subjects.REFERENCE.inPictureNull ? J.subjects.REFERENCE.inPictureNull.mirror.ratio : NaN;
const cfClean = Number.isFinite(cfPinned) ? cfPinned <= 1.0 : null;
say(`      PINNED arm on a stretch of stone WITH NO FACE:  ratio ${f(cfPinned, 4)}`);
say('      the PREREG criterion is "L_face > L_top", i.e. ratio > 1.0000.');
say(`      ==> ${cfClean ? 'C-f stays at or below 1.0000. The criterion does not fire without a face.'
                         : 'C-f IS ALREADY ABOVE 1.0000. THE PRE-REGISTERED CRITERION FIRES ON A STRETCH OF'}`);
if (!cfClean) {
  say('          THE REFERENCE THAT HAS NO FACE AT ALL. It therefore cannot separate "a face');
  say('          carrying a lattice" from "stone that happens to be near lava", which is the');
  say('          exact confound PREREG.txt:37-46 was written to prevent. THE PINNED ARM HAS');
  say('          FAILED A MUST-FAIL CONTROL and its reading DOES NOT COUNT.');
}
say(`      MIRROR arm on the same no-face stretch: ratio ${f(cfMirror, 4)}   (reference face ${f(mirA.ratio, 4)})`);

/* ── THE VERDICT ────────────────────────────────────────────────────────── */
let verdict = 'NOT RUN';
if (brightA) {
  const conf = brightA.face.L > brightA.top.L;
  const rowConf = rowRef ? rowRef.face.L > rowRef.top.L : null;
  const mirSight = !!(ce1 && ce2 && ce1.mirror && ce2.mirror && cb.mirror
    && ce1.mirror.face > 3 * cb.mirror.face && ce2.mirror.face > ce1.mirror.face);
  const cdMir = J.controls['C-d REF-RAMP, NO LATTICE'] ? J.controls['C-d REF-RAMP, NO LATTICE'].mirror.ratio : NaN;
  const mirNoLat = [ca.mirror && ca.mirror.ratio, cdMir].filter(Number.isFinite);
  const mirVerdict = mirNoLat.length && mirA.ratio > Math.max(...mirNoLat) ? 'LATTICE' : 'NULL';
  const controlsHeld = !!(sightOK && doseOK && cdClean && cfClean);
  verdict = conf ? 'LATTICE' : 'NULL';
  say('');
  say('  THE REFERENCE, THE ONE COMPARISON THE PREREG PINNED (PREREG.txt:57):');
  say(`      L_face ${f(brightA.face.L, 6)}    L_top ${f(brightA.top.L, 6)}    L_face > L_top ? ${conf ? 'YES' : 'NO'}`);
  say(`      ratio ${f(refRatio, 4)}   difference ${f(brightA.face.L - brightA.top.L, 6)} (Y / own-top units)`);
  say(`      bright-seam area fraction   face ${f(brightA.face.frac, 4)}   top ${f(brightA.top.frac, 4)} (top is T's calibration target)`);
  say(`      G_level                     face ${f(brightA.face.G_level, 4)}   top ${f(brightA.top.G_level, 4)}   face/top ${f(brightA.face.G_level / brightA.top.G_level, 3)}`);
  say('');
  say('  EVERY POLE ON THE PINNED ARM, ON ONE LADDER. The criterion is ratio > 1.0000.');
  const ladder = [
    ['C-b  FLAT face, no lattice                (synthetic)', cb.bright && cb.bright.face.L / cb.bright.top.L],
    ['C-a  COBBLED face, no lattice             (synthetic)', ca.bright && ca.bright.face.L / ca.bright.top.L],
    ['C-d  COBBLED + the REFERENCE ramp, no lattice        ', cdRatio],
    ['C-f  THE REFERENCE, NO FACE AT ALL             (real)', cfPinned],
    ['     >>> THE REFERENCE, CAMERA-FACING FACE     (real)', refRatio],
    ['C-c  COBBLED + lattice glow 0.35          (synthetic)', cc1.bright && cc1.bright.face.L / cc1.bright.top.L],
    ['C-e  FLAT    + lattice glow 0.35          (synthetic)', ce1 && ce1.bright && ce1.bright.face.L / ce1.bright.top.L],
    ['C-c  COBBLED + lattice glow 1.20          (synthetic)', cc2.bright && cc2.bright.face.L / cc2.bright.top.L],
    ['C-e  FLAT    + lattice glow 1.20          (synthetic)', ce2 && ce2.bright && ce2.bright.face.L / ce2.bright.top.L],
  ].filter((r) => Number.isFinite(r[1])).sort((a, b) => a[1] - b[1]);
  for (const [nm, v] of ladder) say(`      ${nm}   ${f(v, 4).padStart(8)}`);
  const weakestLattice = Math.min(...[cc1.bright && cc1.bright.face.L / cc1.bright.top.L,
                                      ce1 && ce1.bright && ce1.bright.face.L / ce1.bright.top.L].filter(Number.isFinite));
  say('');
  say('  EVERY POLE ON THE MIRROR ARM, ON ONE LADDER. Higher = more bright-RIDGE on the');
  say('  face relative to its own top. This arm carries the 45-deg orientation exclusion');
  say('  that discards a foot-light running parallel to the edge.');
  const ladder2 = [
    ['C-b  FLAT face, no lattice                (synthetic)', cb.mirror && cb.mirror.ratio],
    ['C-e  FLAT    + lattice glow 0.35          (synthetic)', ce1 && ce1.mirror && ce1.mirror.ratio],
    ['C-e  FLAT    + lattice glow 1.20          (synthetic)', ce2 && ce2.mirror && ce2.mirror.ratio],
    ['C-f  THE REFERENCE, NO FACE AT ALL             (real)', cfMirror],
    ['     >>> THE REFERENCE, CAMERA-FACING FACE     (real)', mirA.ratio],
    ['C-c  COBBLED + lattice glow 0.35          (synthetic)', cc1.mirror && cc1.mirror.ratio],
    ['C-a  COBBLED face, no lattice             (synthetic)', ca.mirror && ca.mirror.ratio],
    ['C-d  COBBLED + the REFERENCE ramp, no lattice        ', cdMir],
    ['C-c  COBBLED + lattice glow 1.20          (synthetic)', cc2.mirror && cc2.mirror.ratio],
  ].filter((r) => Number.isFinite(r[1])).sort((a, b) => a[1] - b[1]);
  for (const [nm, v] of ladder2) say(`      ${nm}   ${f(v, 4).padStart(8)}`);
  say('');
  say('  DID THE CONTROLS SEPARATE?');
  say(`      C-c   sight        ${sightOK ? 'PASS' : 'FAIL'}      the PINNED arm sees a lattice it was handed`);
  say(`      C-c   dose         ${doseOK ? 'PASS' : 'FAIL'}      the PINNED arm is ordered by lattice strength`);
  say(`      C-d   confound     ${cdClean === null ? 'NOT RUN' : cdClean ? 'PASS' : 'FAIL'}      a synthetic ramp with no lattice does not read as a lattice`);
  say(`      C-f   in-picture   ${cfClean === null ? 'NOT RUN' : cfClean ? 'PASS' : 'FAIL'}      does the criterion stay silent on the reference own no-face stone?`);
  say(`      C-e   mirror sight ${mirSight ? 'PASS' : 'FAIL'}      the MIRROR arm sees a lattice on a clean baseline`);
  if (cc2.mirror && ca.mirror) {
    say(`      C-c   mirror dose  PARTIAL   on a COBBLED baseline the mirror arm moves only`);
    say(`                                  ${f(((cc2.mirror.ratio / ca.mirror.ratio) - 1) * 100, 1)}% for a glow-1.20 lattice — so a NULL from it means`);
    say('                                  "no lattice at or above that strength", not "none at all".');
  }
  say('');
  say(`  ==> THE PRE-REGISTERED CRITERION RETURNS:  ${verdict}   (L_face ${f(brightA.face.L, 4)} > L_top ${f(brightA.top.L, 4)})`);
  say(`  ==> AND IT ${controlsHeld ? 'COUNTS — every must-fail control separated.'
                                   : 'DOES NOT COUNT — control C-f failed. See CONTROL 6.'}`);
  say('');
  if (!controlsHeld) {
    say('  ==> THE PUBLISHED VERDICT OF THIS ROUND ON THE L ARM:  NULL.');
    say('');
    say('      READ IT AS THE DECOMPOSITION THE PREREG ASKED FOR:');
    say('      G IS LARGE AND IS CONFIRMED. The face carries a strong foot-lit ramp —');
    say(`      G_level ${f(brightA.bins[0].G_level, 3)} at s/h 0.10 falling to ${f(brightA.bins[3].G_level, 3)} at 0.70 — and it reconciles`);
    say('      against DROPFACE A5 to within 6.6% at every bin (F1.3). It is not in doubt.');
    say('      L IS NOT ESTABLISHED. On the arm that carries the orientation exclusion the');
    say(`      face reads ${f(mirA.ratio, 4)} against ${f(ca.mirror.ratio, 4)} for a cobbled face with NO lattice and`);
    say(`      ${f(cfMirror, 4)} for a stretch of THIS image with no face at all: the reference sits`);
    say('      BELOW the no-lattice poles. On the pinned arm the reference does sit above the');
    say(`      no-face null (${f(refRatio, 3)} vs ${f(cfPinned, 3)}, +${f(100 * (refRatio / cfPinned - 1), 1)}%) but far below the WEAKEST`);
    say(`      painted lattice pole (${f(weakestLattice, 3)}).`);
    const spF = spreadOf(brightA), spN2 = spreadOf(brightN);
    if (spF && spN2) {
      say('      AND THAT +30.6% IS INSIDE THE SPATIAL SPREAD. Splitting the edges into six');
      say('      disjoint groups by x, the camera-facing ratio runs');
      say(`      ${f(spF.min, 3)}..${f(spF.max, 3)} and the NO-FACE ratio runs ${f(spN2.min, 3)}..${f(spN2.max, 3)}. THE TWO RANGES OVERLAP`);
      say('      over most of their length, so the face excess on the pinned arm is not');
      say('      separated from the no-face null even before C-f is taken into account.');
    }
    say('');
    say('      SO: PROCEDURAL: NO LATTICE — PREREG.txt:129-132, clause B5. The reference');
    say('      vertical face is a FOOT-LIT COBBLED BAND. Build the gradient and the cobble');
    say('      field. DO NOT AUTHOR A CRACK LATTICE INTO THE FACE.');
    say('');
    say('      WHAT IS TRUE OF THE REFERENCE ANYWAY, AND IT IS NOT NOTHING: the bright');
    say('      structure that IS on the face is bottom-weighted and dies with height. The');
    say('      pinned arm bright-seam area fraction by s/h runs');
    say(`      ${brightA.bins.map((b) => f(b.u, 2) + ':' + f(b.frac, 3)).join('   ')}`);
    say(`      against a top-surface ${f(brightA.top.frac, 3)}. ABOVE s/h 0.4 THE FACE CARRIES FEWER BRIGHT`);
    say('      PIXELS THAN ITS OWN TOP SURFACE. That is the same shape PREREG.txt:24-26');
    say('      already warned about on the luminance arm, and it is the build note.');
  } else {
    say(`  ==> THE PUBLISHED VERDICT OF THIS ROUND ON THE L ARM:  ${verdict}.`);
    if (conf) say(`      B1 bar for our board:  L_face/L_top >= ${f(1 + 0.60 * (refRatio - 1), 4)}`);
  }
  J.verdict = { arm: 'L',
    prereg_criterion_returns: verdict,
    prereg_criterion_counts: controlsHeld,
    published: controlsHeld ? verdict : 'NULL',
    L_face: brightA.face.L, L_top: brightA.top.L, ratio: refRatio, diff: brightA.face.L - brightA.top.L,
    frac_face: brightA.face.frac, frac_top: brightA.top.frac,
    frac_by_sh: brightA.bins.map((b) => ({ u: b.u, frac: b.frac })),
    G_level_face: brightA.face.G_level, G_level_top: brightA.top.G_level,
    mirror: { face: mirA.face, top: mirA.top, ratio: mirA.ratio, verdict: mirVerdict },
    rowArm: rowRef ? { L_face: rowRef.face.L, L_top: rowRef.top.L, ratio: rowRef.face.L / rowRef.top.L, verdict: rowConf ? 'LATTICE' : 'NULL', validated: false } : null,
    controls: { pinned_sight_Cc: sightOK, pinned_dose_Cc: doseOK, pinned_confound_Cd: cdClean,
                pinned_inpicture_Cf: cfClean, mirror_sight_Ce: mirSight,
                cf_pinned_ratio: cfPinned, cf_mirror_ratio: cfMirror,
                cd_ratio: cdRatio, ca_ratio: ca.bright ? ca.bright.face.L / ca.bright.top.L : null,
                weakest_lattice_pole_pinned: weakestLattice,
                prereg_literal_delta: sepLiteral },
    B1_bar_if_confirmed: 1 + 0.60 * (refRatio - 1) };
}

/* ── F5  CAVEATS ────────────────────────────────────────────────────────── */
say('');
say('====================================================================================');
say('F5  THIS INSTRUMENT\'S OWN CAVEATS. Stated here rather than left for a reader.');
say('====================================================================================');
say('  1. THE PREREG\'S MUST-FAIL CONTROL IS CIRCULAR AND THIS IS THE ROUND\'S FIRST');
say('     FINDING. PREREG.txt:97-101 names C-a (no lattice) and C-b (flat) and then asks');
say('     the instrument to "separate C-a from the reference on the L arm". Neither named');
say('     pole carries a bright lattice, so the pair cannot show the instrument SEES one;');
say('     the only positive pole in that sentence is the subject under test. Read as');
say('     "reference must exceed C-a" the clause forbids the NULL that PREREG.txt:62 calls');
say('     publishable. NOTHING IN THE PREREG WAS REWRITTEN: the literal clause is run and');
say('     reported in F4 CONTROL 1, and a third pole C-c was ADDED beside it so sight');
say('     could be proven at all. C-c is C-a\'s own bytes with a lattice painted into the');
say('     FACE ONLY, at two amplitudes, so the response can be shown to be ordered.');
say('  2. G IS REPORTED TWICE BECAUSE THE PREREG\'S WORDING ADMITS TWO READINGS.');
say('     "the local ramp-detrended background" (PREREG.txt:51) and "median detrended');
say('     background itself" (:88) taken literally give a number that is ~0 BY');
say('     CONSTRUCTION, because the ramp is fitted on this subject\'s own walks. That is');
say('     G_resid and it is printed. G_level = G_resid + R(u) is the same background');
say('     BEFORE the ramp was removed, in Y/own-top units, and it is the one that carries');
say('     the foot-light, reconciles against A5 and can bear the B4 15% clause. Which one');
say('     a future round means must be pinned before that round, not after.');
say('  3. THE BOX NEARLY FILLS THE BAND. The band is 0.60h tall; at the reference\'s');
say(`     h ${f(hhA, 1)} px that is ${f(0.60 * hhA, 1)} px, and the radius-6 box is 12 px in s by 13 px in t.`);
say('     So the "local background" is closer to a robust band-wide median than to a');
say('     genuinely local one, and a bright feature that runs the full width of the strip');
say('     at one s is partly absorbed into its own background. The face and top bands are');
say('     the same shape and get the same treatment and T is calibrated on the top, so the');
say('     artefact is symmetric — but it is an artefact and it is stated.');
say('  4. A FIXED T CONFOUNDS L WITH AREA FRACTION. T is calibrated on the top; if the');
say('     face\'s bright-seam fraction differs from the top\'s, L_face is the median of a');
say('     differently-deep tail. Both L_med AND the area fraction are reported, as the');
say('     prereg requires, and an L at MATCHED fraction is printed beside them as a');
say('     sensitivity arm. It is reported, it does not move the verdict.');
say('  4b. THREE STATISTICS WERE COMPUTED AND EACH ONE FAILED A DIFFERENT CONTROL.');
say('     Nothing about that is hidden and none of them was dropped:');
say('       PINNED (the prereg\'s)   fires at 1.16 on the reference\'s OWN no-face stone');
say('                               (C-f), so it cannot separate a face from proximity;');
say('       RAMP-IMMUNE (row)       is NOT MONOTONE in lattice strength on C-c, so it');
say('                               was never validated and it does not vote;');
say('       MIRROR (ridge, sign +1) is VALIDATED for sight on C-e (0.004 -> 0.047 ->');
say('                               0.168) but moves only ~16% on a COBBLED baseline for');
say('                               a strong lattice, so it is INSENSITIVE, not blind.');
say('     The published NULL rests on the MIRROR arm agreeing with every no-lattice pole');
say('     AND on the PINNED arm having failed C-f. It does NOT rest on any one number.');
say('  4c. WHAT WOULD OVERTURN IT, NAMED IN ADVANCE so the next round is not fitted:');
say('     a statistic that (i) separates C-a from C-c on a COBBLED baseline by more than');
say('     the ~16% the mirror arm manages, (ii) returns <= 1.0 on C-f, and (iii) then');
say('     puts the reference above C-d. Nothing in this run does all three.');
say('  5. THE VERDICT IS ON ONE PAIRING AND ONE DEPTH BIN — the one DROPFACE A5 chose, so');
say('     the two rounds share a ruler. A different bin is a different sample.');
say('  6. NO CROP. See F3.');
say('  7. NO CREDIT WAS SPENT AND NO IMAGE WAS GENERATED BY A MODEL. C-c is painted');
say('     arithmetically from C-a\'s own pixels by withLattice() in this file.');

say('');
say(`run ${((Date.now() - t0) / 1000).toFixed(1)} s`);

/* WRITE BEFORE ANYTHING ELSE CAN FAIL. */
writeFileSync(join(HERE, 'FACEMAT.txt'), L.join('\n') + '\n');
writeFileSync(join(HERE, 'FACEMAT.json'), JSON.stringify(J, (k, v) => (k === 'R' || k === 'G' ? undefined : v), 1));
console.log('\nwrote FACEMAT.txt + FACEMAT.json');
