/* facedet.mjs — THE ONE COPY of "where is a stone->lava edge", "which way does
 * it face", and "how tall is the dark skirt above it". Imported by the run
 * (dropface.mjs) and by the ground-truth control (synface.mjs), so both real
 * subjects and every synthetic go through IDENTICAL code.
 *
 * IT RE-IMPLEMENTS NO SEGMENTATION. The warm/stone split is metric.mjs's
 * masks(); the pool/bead/seam split is crackdet.warmClasses (the morphological
 * opening the crack round validated, NOT masks().pool, which calls a glowing
 * seam a pool); the band half-width and the u coordinate are crackdet.bandCoord;
 * the dark-seam skeleton is crackdet.ridges(sign = -1).
 *
 * ── THE GEOMETRY THIS FILE ENCODES, STATED BEFORE ANY NUMBER ───────────────
 * The reference's stone slabs stand ABOVE the lava and the camera looks from the
 * south, tilted down. For a slab:
 *   its SOUTH wall faces the camera. The wall projects BELOW the slab's own top
 *   surface and above the lava it stands in, so in the IMAGE the order down a
 *   column is  [top surface] -> [face] -> [lava].  A face is therefore stone
 *   pixels sitting IMMEDIATELY ABOVE a lava boundary.
 *   its NORTH wall faces away and is hidden; there the slab's top surface abuts
 *   the lava directly and the order down a column is [lava] -> [top surface].
 * So: CAMERA-FACING (south) edges are the ones whose outward stone normal points
 * UP in the image; FAR (north) edges are the ones whose normal points DOWN.
 * This was checked by eye on PEEK-REF-8X.png before the detector was written.
 */
import { masks, edt, cc } from '../tilemock2/metric.mjs';
import { warmClasses, beadRadius, bandCoord, dilate, ridges, bilinear, chroma, gauss } from '../cracks/crackdet.mjs';

/* ── EVERY THRESHOLD, FIXED BEFORE ANY NUMBER EXISTS ─────────────────────── */
export const FK = Object.freeze({
  /* an edge is CLASSIFIED only if its outward normal is within 30 deg of an
   * axis. cos 30 = 0.866. A 45-deg cone is run as a sensitivity arm. */
  CONE: 0.8660,
  CONE_ALT: 0.7071,
  STEP: 0.5,             // px, the sampling step along the outward walk
  /* how far the walk runs. TWO caps, both ruler-free: the local band half-width
   * (past it we are in another block's approach) and 1.30 local bead spacings
   * (so a subject with very wide bands does not average a whole causeway into
   * its plateau). 80 px is a hard stop, not a scale. */
  WALK_HB: 1.00,
  WALK_A: 2.00,
  WALK_CAP: 80,
  SMOOTH: 1.0,           // px sigma, along-walk, before any per-walk estimate
  /* THE PLATEAU — the top surface's own level, and the one thing the first
   * version of this estimator got wrong. A fixed outer WINDOW (the last 45% of
   * the walk) put the plateau INSIDE the face as soon as the face grew past
   * half the band, and the control caught it: a TRUE 24-px face came back as
   * "no trough" because its own body had become the reference level. The
   * plateau is now a QUANTILE of everything past the base spike, which is right
   * for any face shorter than PLATEAU_Q of the walk. */
  PLATEAU_SKIP: 0.20,    // ignore this much of the walk (the lit base) first
  PLATEAU_Q: 0.70,       // then take this quantile as the top-surface level
  PLATEAU_Q_ALT: 0.85,   // sensitivity arm
  TROUGH_HI: 0.80,       // the trough is searched over this much of the walk
  /* THE FACE/SHORE RULE. A FACE needs a TROUGH — a stretch DARKER than the top
   * surface it belongs to; a shore glow with no face decays to the plateau FROM
   * ABOVE and never goes below it.
   * TROUGH_MIN IS ONLY A BARE FLOOR ("there is a trough at all") and it is NOT
   * the presence rule, because CONTROL.txt C6 measured that an ABSOLUTE trough
   * bar is not portable: on a FACELESS field the trough a subject produces is a
   * function of its own cobble contrast, and the two real subjects sit at C 0.40
   * and C 0.52 where that floor is 0.18-0.22.
   * THE PRESENCE RULE IS PAIRED, against the FAR class of the SAME picture,
   * which cannot carry a face but carries the same cobbles, the same exposure
   * and the same shore light:  FACE <=> depth_S >= PAIR_RATIO * depth_N. */
  TROUGH_MIN: 0.05,
  PAIR_RATIO: 2.00,
  HALF: 0.50,            // the face top is the half-recovery point out of the trough
  BEAD_R: 2.0,           // bead exclusion, in the subject's own bead radii
  MIN_HB: 4.0,           // px: a band thinner than this cannot host a measurable skirt
  MIN_SEG: 6,            // px of boundary before an edge segment is counted
});

const CLASS = { SOUTH: 0, NORTH: 1, EW: 2, OTHER: 3 };
export const CLASS_NAME = ['CAMERA-FACING(S)', 'FAR(N)', 'EAST/WEST', 'oblique'];
export { CLASS };

/** Everything both subjects need, built once. */
export function prepare(img, roi) {
  const w = img.w, h = img.h, n = w * h;
  const M = masks(img);
  const BR = beadRadius(M.dot, w, h);
  const WC = warmClasses(M, w, h, 2 * BR.r, BR.r);
  const stone = new Uint8Array(n);
  for (let i = 0; i < n; i++) stone[i] = M.warm[i] ? 0 : 1;
  const BC = bandCoord(WC.pool, stone, w, h);
  const beadZone = dilate(WC.bead, w, h, FK.BEAD_R * BR.r);
  /* pool half-width: the ridge of the distance-INTO-lava transform */
  const notPool = new Uint8Array(n);
  for (let i = 0; i < n; i++) notPool[i] = WC.pool[i] ? 0 : 1;
  const dStone = edt(notPool, w, h);
  /* bead centroids + nearest-neighbour spacing */
  const B = cc(WC.bead, w, h);
  const bx = new Float64Array(B.sizes.length), by = new Float64Array(B.sizes.length);
  for (let i = 0; i < n; i++) { const id = B.lab[i]; if (id >= 0) { bx[id] += i % w; by[id] += (i / w) | 0; } }
  const beads = [];
  for (let id = 0; id < B.sizes.length; id++) {
    if (B.sizes[id] < 4) continue;
    const cxx = bx[id] / B.sizes[id], cyy = by[id] / B.sizes[id];
    if (!roi[(Math.round(cyy) * w + Math.round(cxx))]) continue;
    beads.push({ x: cxx, y: cyy, r: Math.sqrt(B.sizes[id] / Math.PI) });
  }
  for (const a of beads) {
    let best = Infinity;
    for (const b of beads) { if (a === b) continue; const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < best) best = d; }
    a.nn = best;
  }
  const { rw, bw } = chroma(img);                   // crackdet's own pair
  const DK = ridges(M.Y, w, h, -1, stone);          // the DARK-seam skeleton
  /* AND THE SAME SKELETON ON A LOCALLY-NORMALISED LUMINANCE. On the raw Y a
   * FACE is itself the strongest dark ridge for every pixel inside it, so the
   * multi-scale maximum is taken by the face and the cobble seams inside it can
   * never win — measured: the seam density inside a face came back EXACTLY 0.0
   * on a synthetic whose face carries the full cobble field. Dividing by a
   * gaussian local mean removes the face's own ramp and lets the seams compete
   * on the same footing they do on the top surface. */
  const Yb = gauss(M.Y, w, h, 6.0);
  const Yn = new Float64Array(n);
  for (let i = 0; i < n; i++) Yn[i] = Yb[i] > 1e-9 ? M.Y[i] / Yb[i] : 1;
  const DKN = ridges(Yn, w, h, -1, stone);
  return { M, BR, WC, stone, BC, beadZone, dStone, beads, rw, bw, DK, DKN, Yn, w, h, roi };
}

/** the outward unit normal at a stone pixel: the gradient of dLava (points AWAY
 *  from lava, i.e. INTO the stone). Central differences on the smooth EDT. */
function outward(dLava, w, h, x, y) {
  const gx = bilinear(dLava, w, h, x + 1, y) - bilinear(dLava, w, h, x - 1, y);
  const gy = bilinear(dLava, w, h, x, y + 1) - bilinear(dLava, w, h, x, y - 1);
  const m = Math.hypot(gx, gy);
  return m > 1e-9 ? [gx / m, gy / m] : [0, -1];
}

function gsmooth(a, sigmaSamples) {
  const r = Math.max(1, Math.ceil(sigmaSamples * 3));
  const k = [];
  let ks = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * sigmaSamples * sigmaSamples)); k.push(v); ks += v; }
  const out = new Float64Array(a.length);
  for (let i = 0; i < a.length; i++) {
    let s = 0, sn = 0;
    for (let j = -r; j <= r; j++) {
      const q = i + j; if (q < 0 || q >= a.length) continue;
      s += a[q] * k[j + r]; sn += k[j + r];
    }
    out[i] = sn > 0 ? s / sn : a[i];
  }
  return out;
}

/** Collect every classified stone->lava boundary walk.
 *  anchorAt(y) supplies the LOCAL in-picture scale used for the WALK_A cap
 *  (never for a reported height; heights are reported in px and divided by the
 *  anchors afterwards, so a wrong cap shortens a walk but cannot scale a
 *  result). */
export function walks(img, P, anchorAt, cone = FK.CONE) {
  const { w, h, stone, WC, BC, beadZone, roi, M, rw } = P;
  const dLava = BC.dLava, hb = BC.hb;
  const out = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const i = y * w + x;
    if (!roi[i] || !stone[i]) continue;
    if (dLava[i] < 1.0 || dLava[i] >= 2.0) continue;      // the 1-px boundary band
    const HB = hb[i];
    if (!(HB >= FK.MIN_HB)) continue;
    const nvec = outward(dLava, w, h, x, y);
    let cls = CLASS.OTHER;
    if (-nvec[1] >= cone) cls = CLASS.SOUTH;
    else if (nvec[1] >= cone) cls = CLASS.NORTH;
    else if (Math.abs(nvec[0]) >= cone) cls = CLASS.EW;
    if (cls === CLASS.OTHER) continue;
    const A = anchorAt(y);
    const S = Math.min(FK.WALK_HB * HB, FK.WALK_A * A, FK.WALK_CAP);
    if (S < 6) continue;
    const nS = Math.floor(S / FK.STEP) + 1;
    const Y = new Float64Array(nS), WM = new Float64Array(nS);
    let ok = true, beadHit = -1;
    for (let k = 0; k < nS; k++) {
      const px = x + nvec[0] * k * FK.STEP, py = y + nvec[1] * k * FK.STEP;
      const ix = Math.round(px), iy = Math.round(py);
      if (ix < 0 || iy < 0 || ix >= w || iy >= h || !roi[iy * w + ix]) { ok = false; break; }
      if (WC.pool[iy * w + ix] && k > 1) { ok = false; break; }
      if (beadZone[iy * w + ix] && beadHit < 0) beadHit = k;
      Y[k] = bilinear(M.Y, w, h, px, py);
      WM[k] = bilinear(rw, w, h, px, py);
    }
    /* A WALK THAT MEETS A BEAD BEFORE ITS PLATEAU IS DROPPED, not truncated: the
     * plateau IS the top surface, and a bead halo sitting in it inflates it and
     * would make any skirt look deeper. */
    if (!ok) continue;
    if (beadHit >= 0 && beadHit < nS) continue;
    out.push({ i, x, y, cls, n: nvec, S, hb: HB, Y, WM, nS, s0: dLava[i] - 0.5 });
  }
  return out;
}

/** the estimator, applied to ONE luminance profile sampled at FK.STEP px.
 *  Returns { face, h, trough, plateau, depth, base, baseH, peak } — h in PX. */
export function estimate(Y, nS, plateauQ = FK.PLATEAU_Q, s0 = 0) {
  const Ys = gsmooth(Y, FK.SMOOTH / FK.STEP);
  const p0 = Math.floor(FK.PLATEAU_SKIP * (nS - 1));
  if (nS - p0 < 6) return { face: false, why: 'short' };
  const plate = [];
  for (let k = p0; k < nS; k++) plate.push(Ys[k]);
  plate.sort((a, b) => a - b);
  const P = plate[Math.min(plate.length - 1, Math.round(plateauQ * (plate.length - 1)))];
  if (!(P > 1e-9)) return { face: false, why: 'dark plateau' };
  const tHi = Math.floor(FK.TROUGH_HI * (nS - 1));
  let T = Infinity, kT = 0;
  for (let k = 0; k <= tHi; k++) if (Ys[k] < T) { T = Ys[k]; kT = k; }
  const depth = 1 - T / P;
  const res = { plateau: P, trough: T, depth, kT, Ys };
  if (depth < FK.TROUGH_MIN) return { ...res, face: false, why: 'no trough' };
  const lvl = T + FK.HALF * (P - T);
  let kh = -1;
  for (let k = kT; k < nS; k++) if (Ys[k] >= lvl) { kh = k; break; }
  if (kh < 0) return { ...res, face: false, why: 'never recovers' };
  /* linear interpolation between the two straddling samples */
  const a = kh > 0 ? Ys[kh - 1] : Ys[kh];
  const t = Ys[kh] > a ? (lvl - a) / (Ys[kh] - a) : 0;
  /* s0 puts the origin on the LAVA BOUNDARY rather than on the first stone
   * pixel the walk could start from (whose EDT distance is ~1, not 0). */
  const hpx = (kh - 1 + t) * FK.STEP + s0;
  /* the LIT BASE: the brightest sample below the trough, and how far up it
   * stays above half way between the trough and that peak */
  let B = -Infinity, kB = 0;
  for (let k = 0; k <= kT; k++) if (Ys[k] > B) { B = Ys[k]; kB = k; }
  const blvl = T + FK.HALF * (B - T);
  let kb = kB;
  for (let k = kB; k <= kT; k++) if (Ys[k] >= blvl) kb = k;
  return { ...res, face: true, h: hpx, base: B, baseH: (kb + 0.5) * FK.STEP + s0, kB, s0 };
}

/** aggregate a set of walks into ONE median profile in PX, then estimate on it */
export function aggregate(ws, plateauQ = FK.PLATEAU_Q) {
  if (!ws.length) return { n: 0, face: false };
  const maxN = Math.max(...ws.map((v) => v.nS));
  const prof = new Float64Array(maxN), cnt = new Int32Array(maxN);
  const cols = Array.from({ length: maxN }, () => []);
  const colsW = Array.from({ length: maxN }, () => []);
  const s0s = [];
  for (const v of ws) {
    const est = estimate(v.Y, v.nS, plateauQ, v.s0);
    const P = est.plateau;
    if (!(P > 1e-9)) continue;
    s0s.push(v.s0);
    for (let k = 0; k < v.nS; k++) { cols[k].push(v.Y[k] / P); colsW[k].push(v.WM[k]); cnt[k]++; }
  }
  /* how many walks must still be alive at sample k for the aggregate to use it.
   * The first version wrote max(8, ...) — a floor of EIGHT WALKS — which made
   * every edge segment shorter than 8 px return "too few" and turned an
   * otherwise clean field into a 53% miss rate. It is a fraction of the group,
   * with a floor of 3. */
  const nMin = Math.max(3, Math.round(0.30 * ws.length));
  let use = 0;
  for (let k = 0; k < maxN; k++) if (cnt[k] >= nMin) use = k + 1;
  if (use < 10) return { n: ws.length, face: false, why: 'too few samples' };
  const med = (a) => { const b = a.slice().sort((p, q) => p - q); return b.length ? b[b.length >> 1] : NaN; };
  const warm = new Float64Array(use);
  for (let k = 0; k < use; k++) { prof[k] = med(cols[k]); warm[k] = med(colsW[k]); }
  const est = estimate(prof.subarray(0, use), use, plateauQ, med(s0s));
  return { n: ws.length, prof: Array.from(prof.subarray(0, use)), warm: Array.from(warm), use, cnt: Array.from(cnt.subarray(0, use)), ...est };
}

/** group walks of one class into connected EDGE SEGMENTS, so a spread can be
 *  taken over segments rather than over pixels that are not independent. */
export function segmentsOf(ws, w, h) {
  const key = new Map();
  for (const v of ws) key.set(v.i, v);
  const seen = new Set(), groups = [];
  for (const v of ws) {
    if (seen.has(v.i)) continue;
    const g = [], st = [v.i];
    seen.add(v.i);
    while (st.length) {
      const p = st.pop(), vv = key.get(p);
      g.push(vv);
      const x = p % w, y = (p / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const X = x + dx, Yy = y + dy;
        if (X < 0 || Yy < 0 || X >= w || Yy >= h) continue;
        const q = Yy * w + X;
        if (key.has(q) && !seen.has(q)) { seen.add(q); st.push(q); }
      }
    }
    if (g.length >= FK.MIN_SEG) groups.push(g);
  }
  return groups;
}

/* ── THE PAIRED WITHIN-STONE TEXTURE STATISTIC ─────────────────────────────
 *  Does the cobble field carry DOWN the face? Compared against the top surface
 *  of the SAME owning edge — never against a global average — because a face is
 *  darker than a top surface everywhere and a global comparison would measure
 *  the darkness, not the grain. */
export function faceVsTopCore(img, P, ws, hOf) {
  const w = img.w, h = img.h;
  const median = (a) => { if (!a.length) return NaN; const b=[...a].sort((x,y)=>x-y); const m=b.length>>1; return b.length%2?b[m]:(b[m-1]+b[m])/2; };
  const quant = (a,q) => { if (!a.length) return NaN; const b=[...a].sort((x,y)=>x-y); return b[Math.min(b.length-1,Math.max(0,Math.round(q*(b.length-1))))]; };
  const grF = [], grT = [], rat = [];
  let onF = 0, totF = 0, onT = 0, totT = 0;
  for (const v of ws) {
    const hh = hOf(v);
    if (!(hh > 3)) continue;
    const tx = -v.n[1], ty = v.n[0];              // the tangent, along the edge
    const band = (s0, s1) => {
      let on = 0, tot = 0; const ys = [];
      for (let s = s0; s <= s1; s += 0.5) for (let t = -6; t <= 6; t += 1) {
        const pxx = v.x + v.n[0] * s + tx * t, pyy = v.y + v.n[1] * s + ty * t;
        const ix = Math.round(pxx), iy = Math.round(pyy);
        if (ix < 1 || iy < 1 || ix >= w - 1 || iy >= h - 1) continue;
        const i = iy * w + ix;
        if (!P.stone[i] || P.beadZone[i]) continue;
        tot++;
        /* A SEAM COUNTS ONLY IF IT IS NOT THE FACE ITSELF. The face is a dark
         * band, so the dark-ridge detector finds it as one long ridge whose
         * normal lies ALONG the walk. Ridges within 45 deg of the walk normal
         * are therefore excluded — from BOTH regions, by the same line. */
        if (P.DKN.on[i] && Math.abs(P.DKN.nx[i] * v.n[0] + P.DKN.ny[i] * v.n[1]) < 0.707) on++;
        ys.push(P.M.Y[i]);
      }
      if (tot < 30 || ys.length < 30) return null;
      const m = median(ys);
      return { on, tot, grain: (quant(ys, 0.84) - quant(ys, 0.16)) / (2 * (m || 1e-9)) };
    };
    const A = band(0.20 * hh, 0.80 * hh);
    const B = band(1.25 * hh, 1.25 * hh + 0.60 * hh);
    if (!A || !B) continue;
    onF += A.on; totF += A.tot; onT += B.on; totT += B.tot;
    grF.push(A.grain); grT.push(B.grain);
    if (B.grain > 1e-9) rat.push(A.grain / B.grain);
  }
  const sf = onF / (totF || 1), st = onT / (totT || 1);
  return { n: grF.length, seamFace: sf, seamTop: st, seamRatio: sf / (st || 1e-9), totF, totT,
           grainFace: median(grF), grainTop: median(grT), grainRatio: median(rat) };
}

/* ── THE PAIRED ESTIMATOR — S AGAINST N, IN THE SAME PICTURE ───────────────
 *
 *  WHY IT EXISTS. The trough estimator above needs an absolute bar (TROUGH_MIN)
 *  and CONTROL.txt C6 shows that bar is not portable: the trough a FACELESS
 *  field produces is a function of that subject's own texture contrast, and the
 *  two real subjects sit at C 0.40 and C 0.52 where the floor is 0.18-0.22. An
 *  absolute trough bar therefore cannot separate "a face" from "this board's
 *  cobbles" on either of them.
 *
 *  WHAT THIS DOES INSTEAD. The FAR (north) edges of the SAME picture cannot
 *  carry a face — the wall is on the far side of the block — but they carry the
 *  same cobbles, the same exposure, the same shore light and the same texture
 *  contrast. So the difference
 *        D(s) = profile_FAR(s) - profile_CAMERA-FACING(s)
 *  is the face and nothing else, and it needs no absolute bar at all. The height
 *  is where the two profiles CONVERGE: the first s past the peak of D at which
 *  D falls below D_ZERO and stays there.
 *
 *  Its recovery against known truth is C7 in CONTROL.txt.
 */
export const PK = Object.freeze({ D_ZERO: 0.05, D_MIN: 0.08, HOLD: 4 });

export function pairedFace(aggS, aggN) {
  if (!aggS || !aggN || !aggS.prof || !aggN.prof) return { ok: false, why: 'no profile' };
  const n = Math.min(aggS.use, aggN.use);
  if (n < 12) return { ok: false, why: 'short' };
  const s0 = 0.5 * ((aggS.s0 || 0) + (aggN.s0 || 0));
  const D = new Float64Array(n);
  for (let k = 0; k < n; k++) D[k] = aggN.prof[k] - aggS.prof[k];
  /* smooth over 1 px */
  const Ds = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    let s = 0, c = 0;
    for (let j = -2; j <= 2; j++) { const q = k + j; if (q < 0 || q >= n) continue; s += D[q]; c++; }
    Ds[k] = s / c;
  }
  let kMax = 0;
  for (let k = 0; k < Math.floor(0.8 * n); k++) if (Ds[k] > Ds[kMax]) kMax = k;
  const Dmax = Ds[kMax];
  if (Dmax < PK.D_MIN) return { ok: false, why: 'no separation', Dmax, D: Array.from(Ds), s0 };
  let kh = -1;
  for (let k = kMax; k < n; k++) {
    if (Ds[k] >= PK.D_ZERO) continue;
    let held = true;
    for (let j = k; j < Math.min(n, k + PK.HOLD); j++) if (Ds[j] >= PK.D_ZERO) { held = false; break; }
    if (held) { kh = k; break; }
  }
  if (kh < 0) return { ok: false, why: 'never converges', Dmax, D: Array.from(Ds), s0 };
  const a = kh > 0 ? Ds[kh - 1] : Ds[kh];
  const t = a > Ds[kh] ? (a - PK.D_ZERO) / (a - Ds[kh]) : 0;
  return { ok: true, h: (kh - 1 + t) * FK.STEP + s0, Dmax, kMax, kh, D: Array.from(Ds), s0, n };
}
