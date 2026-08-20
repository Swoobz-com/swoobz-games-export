/* crackdet.mjs — THE ONE COPY of "what is a crack", "what is a shore", and
 * "where in the stone band does a pixel sit". Imported by cracks.mjs (the run)
 * and by synth.mjs (the ground-truth controls), so both subjects and every
 * control go through IDENTICAL code. Nothing here renders or serves; it is
 * pure array maths over an RGBA image and the masks metric.mjs already builds.
 *
 * NOTHING IN THIS FILE IS TUNED ON THE REFERENCE. Every constant is either
 * (a) a property of the detector's own maths (the sigma ladder, the anisotropy
 * gate) chosen before either subject was measured and validated on synthetic
 * fields whose answer is known by construction, or (b) expressed in units of a
 * quantity the picture itself supplies (the detected scale sigma*, the local
 * band half-width) so it carries across two pictures at different resolutions.
 */
import { edt, cc } from '../tilemock2/metric.mjs';
import { median, quant, s2l } from '../tilemock2/lib2.mjs';

/* ── THE CONSTANTS, ALL OF THEM, BEFORE ANY NUMBER ───────────────────────── */
export const K = Object.freeze({
  /* scale space. Geometric ladder, ratio 1.5, four rungs. The narrowest rung
   * (0.9 px) is just above the Nyquist limit of a pixel grid; the widest
   * (3.04 px) is a line ~7 px across. A feature outside that span is reported
   * as SATURATED rather than measured. */
  SIGMAS: [0.90, 1.35, 2.03, 3.04],
  /* a LINE has one large curvature and one small one. |lambda2| <= ANISO*|lambda1|
   * admits a ridge whose along-line curvature is under half its across-line
   * curvature. A blob (a bead, a cobble crown) has |l2|/|l1| ~ 1 and is rejected. */
  ANISO: 0.50,
  /* a seam counts only if its own profile is at least this far from its own
   * flanks. A RATIO, so no exposure enters. Sensitivity at 1.10 and 1.50 is
   * printed beside every headline number. */
  RATIO_MIN: 1.20,
  /* the normal walk. Both in units of the detected scale sigma*, so one set of
   * numbers serves two pictures at different px-per-feature. */
  WALK_MAX_SIG: 6.0,     // how far the half-width search may run
  BG0_SIG: 1.0,          // background window starts this far outside the half-width
  BG1_SIG: 3.0,          // ... and ends here
  SIDE_SIG: 2.0,         // the crack/shore test probes this far past the half-width
  STEP: 0.5,             // px, the normal-walk sampling step
  /* a ridge pixel this close to a BEAD is discarded: a bead is a bright blob
   * with a soft halo and this round is not about beads. In units of the
   * subject's OWN median bead radius, which the picture supplies. */
  DOT_R: 3.0,
  /* the band-ridge skeleton: a stone pixel is a ridge of the lava distance
   * transform if it is >= all 8 neighbours AND at least this far from lava, so
   * single-pixel noise at a shore does not become a band centreline. */
  RIDGE_MIN_PX: 1.5,
});

/* ── linear channels ─────────────────────────────────────────────────────── */
/** r- and b-chromaticity, linear, exactly output/depthgrade/depth.mjs's pair
 *  (its lines 348-350), so a warmth number here is commensurable with that
 *  round's. metric.mjs's masks() already returns rw; bw is built the same way. */
export function chroma(img) {
  const n = img.w * img.h;
  const rw = new Float32Array(n), bw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const lr = s2l(img.d[o]), lg = s2l(img.d[o + 1]), lb = s2l(img.d[o + 2]);
    const t = lr + lg + lb;
    rw[i] = t > 1e-9 ? lr / t : 0;
    bw[i] = t > 1e-9 ? lb / t : 0;
  }
  return { rw, bw };
}

/* ── separable gaussian over the WHOLE image ─────────────────────────────── */
/* Deliberately NOT stone-only. A stone-only blur would hide the very artefact
 * the crack/shore rule exists to reject: light bleeding out of a pool across
 * its shore. Blurring everything lets the shore rims appear in the detector's
 * output, where the rule can then be shown to remove them. */
export function gauss(src, w, h, sigma) {
  const r = Math.max(1, Math.ceil(sigma * 3));
  const k = new Float64Array(2 * r + 1);
  let ks = 0;
  for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma)); ks += k[i + r]; }
  for (let i = 0; i < k.length; i++) k[i] /= ks;
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let i = -r; i <= r; i++) {
      let xx = x + i; if (xx < 0) xx = 0; if (xx >= w) xx = w - 1;
      s += src[y * w + xx] * k[i + r];
    }
    t[y * w + x] = s;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let i = -r; i <= r; i++) {
      let yy = y + i; if (yy < 0) yy = 0; if (yy >= h) yy = h - 1;
      s += t[yy * w + x] * k[i + r];
    }
    o[y * w + x] = s;
  }
  return o;
}

/* ── the multiscale ridge detector ───────────────────────────────────────── */
/**
 *  Gamma-normalised Hessian ridge detection (Lindeberg). At each scale the
 *  Hessian of the sigma-smoothed luminance is multiplied by sigma^2, which makes
 *  the response of an ideal line INDEPENDENT of its width — that is the property
 *  that lets one detector read two pictures whose px-per-feature differ, and it
 *  is the property SYN-W (synth.mjs) exists to test.
 *
 *  sign = +1 finds BRIGHT lines (lambda1 < 0), -1 finds DARK lines. Same code,
 *  one flag: "all seams glow" and "one seam in five glows" is then a ratio of
 *  two lengths measured by the identical instrument, not two instruments.
 *
 *  Returns per-pixel: on (0/1 after non-maximum suppression along the ridge
 *  normal), resp (the gamma-normalised curvature), nx/ny (the unit normal),
 *  sig (the scale that won).
 */
export function ridges(Y, w, h, sign, valid) {
  const n = w * h;
  const best = new Float32Array(n);
  const nx = new Float32Array(n), ny = new Float32Array(n);
  /* the winning scale is stored as an INDEX, not as a value. Storing the value
   * in a Float32Array and using it as a Map key silently misses — float32(0.90)
   * is not float64 0.90 — and the NMS pass then reads `undefined`. */
  const sgi = new Uint8Array(n);
  const blurs = [];
  for (let si = 0; si < K.SIGMAS.length; si++) {
    const s = K.SIGMAS[si];
    const B = gauss(Y, w, h, s);
    blurs.push(B);
    const s2 = s * s;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (valid && !valid[i]) continue;
      const hxx = (B[i - 1] - 2 * B[i] + B[i + 1]) * s2;
      const hyy = (B[i - w] - 2 * B[i] + B[i + w]) * s2;
      const hxy = (B[i - w - 1] + B[i + w + 1] - B[i - w + 1] - B[i + w - 1]) * 0.25 * s2;
      const tr = hxx + hyy, dt = hxx * hyy - hxy * hxy;
      const disc = Math.sqrt(Math.max(0, tr * tr / 4 - dt));
      let l1 = tr / 2 + disc, l2 = tr / 2 - disc;          // l1 >= l2
      /* order by MAGNITUDE: l1 is the across-line curvature */
      if (Math.abs(l2) > Math.abs(l1)) { const t = l1; l1 = l2; l2 = t; }
      /* a bright line has l1 < 0 (concave across itself) */
      const r = -sign * l1;
      if (r <= 0) continue;
      if (Math.abs(l2) > K.ANISO * Math.abs(l1)) continue;  // blob, not line
      if (r <= best[i]) continue;
      best[i] = r; sgi[i] = si;
      /* eigenvector for l1: (hxy, l1-hxx) or (l1-hyy, hxy), pick the stabler */
      let vx, vy;
      if (Math.abs(hxy) > 1e-20) { vx = hxy; vy = l1 - hxx; }
      else { vx = Math.abs(hxx) >= Math.abs(hyy) ? 1 : 0; vy = 1 - vx; }
      const m = Math.hypot(vx, vy) || 1;
      nx[i] = vx / m; ny[i] = vy / m;
    }
  }
  /* NON-MAXIMUM SUPPRESSION along the normal, on the winning scale's own blur.
   * Without it a wide seam returns a solid band and every length statistic is a
   * width statistic in disguise. */
  const on = new Uint8Array(n);
  const sig = new Float32Array(n);
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const i = y * w + x;
    if (!best[i]) continue;
    const B = blurs[sgi[i]];
    sig[i] = K.SIGMAS[sgi[i]];
    const c = sign * B[i];
    const a = sign * bilinear(B, w, h, x + nx[i], y + ny[i]);
    const b = sign * bilinear(B, w, h, x - nx[i], y - ny[i]);
    if (c >= a && c >= b) on[i] = 1;
  }
  return { on, resp: best, nx, ny, sig };
}

export function bilinear(F, w, h, x, y) {
  if (x < 0) x = 0; if (y < 0) y = 0;
  if (x > w - 1.001) x = w - 1.001; if (y > h - 1.001) y = h - 1.001;
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
  const i = y0 * w + x0;
  return F[i] * (1 - fx) * (1 - fy) + F[i + 1] * fx * (1 - fy)
       + F[i + w] * (1 - fx) * fy + F[i + w + 1] * fx * fy;
}

/* ── the profile: width, peak, flanks, and WHAT IS ON EACH SIDE ──────────── */
/**
 *  For one ridge pixel: walk the normal in both directions and report
 *    w      FWHM in px  (half-level between the peak and each flank's floor)
 *    Ypk    the peak's own linear luminance (raw, unblurred)
 *    Ybg    the median of the flank window, STONE PIXELS ONLY
 *    side   [aStone, bStone] — is the segment from the half-width out to
 *           SIDE_SIG*sigma clear of warm (lava/bead) pixels on each side?
 *
 *  THE CRACK/SHORE RULE IS side[0] && side[1], and it is a statement about
 *  GEOMETRY, not about distance. A crack one pixel from a pool with stone on
 *  both sides is still a crack; a shore rim has lava on one side however far
 *  from the pool centre it sits. Stating it this way is what stops the rule
 *  truncating the very axis this round measures — see CRACKS.txt "THE BLIND
 *  ZONE" for the one place where it cannot answer.
 */
export function profile(Y, bgMask, blockMask, w, h, i, nxv, nyv, sig, sign) {
  const x = i % w, y = (i / w) | 0;
  const cap = K.WALK_MAX_SIG * sig;
  const Ypk = Y[i];
  /* ONE function serves both signs: the walk runs on sign*Y, so a dark seam is
   * measured by exactly the code that measures a bright one and the two lengths
   * stay commensurable. Every value handed back is on the TRUE Y. */
  const pk = sign * Ypk;
  const arm = (dir) => {
    let floor = pk;
    for (let s = K.STEP; s <= cap; s += K.STEP) {
      const v = sign * bilinear(Y, w, h, x + dir * nxv * s, y + dir * nyv * s);
      if (v < floor) floor = v;
    }
    const half = (pk + floor) / 2;
    let hw = NaN;
    for (let s = K.STEP; s <= cap; s += K.STEP) {
      const v = sign * bilinear(Y, w, h, x + dir * nxv * s, y + dir * nyv * s);
      if (v <= half) { hw = s; break; }
    }
    return { hw, floor };
  };
  const A = arm(+1), B = arm(-1);
  const sat = !Number.isFinite(A.hw) || !Number.isFinite(B.hw);
  const hwA = Number.isFinite(A.hw) ? A.hw : cap, hwB = Number.isFinite(B.hw) ? B.hw : cap;
  const wid = hwA + hwB;
  const bg = [];
  const sideClear = [true, true];
  for (const [d, hw, kk] of [[+1, hwA, 0], [-1, hwB, 1]]) {
    for (let s = hw + K.BG0_SIG * sig; s <= hw + K.BG1_SIG * sig; s += K.STEP) {
      const px = Math.round(x + d * nxv * s), py = Math.round(y + d * nyv * s);
      if (px < 0 || py < 0 || px >= w || py >= h) continue;
      if (bgMask[py * w + px]) continue;
      bg.push(Y[py * w + px]);
    }
    /* THE CRACK/SHORE TEST. `blockMask` is the POOL, and only the pool: a crack
     * whose own glow the pixel classifier calls lava must not disqualify itself,
     * and a neighbouring seam is not a shore. */
    for (let s = hw; s <= hw + K.SIDE_SIG * sig; s += K.STEP) {
      const px = Math.round(x + d * nxv * s), py = Math.round(y + d * nyv * s);
      if (px < 0 || py < 0 || px >= w || py >= h) { sideClear[kk] = false; break; }
      if (blockMask[py * w + px]) { sideClear[kk] = false; break; }
    }
  }
  return { wid, Ypk, Ybg: bg.length ? median(bg) : NaN, nbg: bg.length,
           sat, side: sideClear, crack: sideClear[0] && sideClear[1] };
}

/** the same window, on any per-pixel field, for the warmth channels */
export function sampleWindow(F, bgMask, w, h, i, nxv, nyv, sig, wid) {
  const x = i % w, y = (i / w) | 0;
  const hw = wid / 2, out = [];
  for (const d of [+1, -1])
    for (let s = hw + K.BG0_SIG * sig; s <= hw + K.BG1_SIG * sig; s += K.STEP) {
      const px = Math.round(x + d * nxv * s), py = Math.round(y + d * nyv * s);
      if (px < 0 || py < 0 || px >= w || py >= h) continue;
      if (bgMask[py * w + px]) continue;
      out.push(F[py * w + px]);
    }
  return out;
}

/* ── WHAT IS A POOL, WHEN A CRACK IS ALSO "LAVA" ─────────────────────────── */
/**
 *  The repo's pixel classifier (lib2.isLavaPx) calls any bright saturated warm
 *  pixel LAVA, and metric.mjs's masks() then calls any warm COMPONENT over 400
 *  px a POOL. On this reference a glowing crack network is both: bright, warm,
 *  and far more than 400 px once its seams join up. Left alone that sets the
 *  lava distance transform to ZERO inside the very stone this round measures.
 *
 *  So POOL is re-derived here by THICKNESS, which is what actually separates
 *  the two: a pool is a wide region (inscribed radius tens of px), a seam is a
 *  ribbon (inscribed radius ~1-3 px) however long it runs. The threshold is set
 *  in units of the subject's OWN median bead radius — a designed element both
 *  pictures carry — and the inscribed-radius histogram is printed for both
 *  subjects so the reader can see the gap the threshold sits in.
 */
export function warmClasses(M, w, h, poolR, rBead) {
  const n = w * h;
  /* A PER-COMPONENT thickness gate was written first and IT FAILED ITS OWN EYE
   * CONTROL: on the reference a molten crack network TOUCHES the pool it drains
   * from, so the network and the pool are ONE warm component, the component's
   * inscribed radius is the pool's, and every seam in the network was labelled
   * POOL and deleted from the stone mask. The overlay showed it — the visibly
   * molten seams of the block at (600,400) carried almost no marks.
   *
   * What separates them is LOCAL thickness, not component thickness, so the
   * operator is a MORPHOLOGICAL OPENING at radius poolR:
   *      POOL = dilate(erode(warm, poolR), poolR)  intersected with warm
   * Erosion deletes anything thinner than 2*poolR — the seams — and the
   * dilation puts the surviving pool cores back to their true boundary. Both
   * steps are exact, through the same EDT the rest of this file uses. */
  const inv = new Uint8Array(n);
  for (let i = 0; i < n; i++) inv[i] = M.warm[i] ? 0 : 1;
  const D = edt(inv, w, h);                    // distance from warm px to stone
  const core = new Uint8Array(n);
  for (let i = 0; i < n; i++) core[i] = D[i] >= poolR ? 1 : 0;
  const Dc = edt(core, w, h);
  const pool = new Uint8Array(n);
  for (let i = 0; i < n; i++) pool[i] = M.warm[i] && Dc[i] <= poolR ? 1 : 0;

  /* what the opening left behind is BEADS (round) and SEAM (everything else) */
  const rest = new Uint8Array(n);
  for (let i = 0; i < n; i++) rest[i] = M.warm[i] && !pool[i] ? 1 : 0;
  const { lab, sizes } = cc(rest, w, h);
  const invR = new Uint8Array(n);
  for (let i = 0; i < n; i++) invR[i] = rest[i] ? 0 : 1;
  const DR = edt(invR, w, h);
  const rIns = new Float64Array(sizes.length);
  for (let i = 0; i < n; i++) {
    const id = lab[i];
    if (id >= 0 && DR[i] > rIns[id]) rIns[id] = DR[i];
  }
  /* A BEAD IS A BEAD-SIZED ROUND THING, and the size clause is not decoration.
   * Without it every 4-px round fragment of a seam network counted as a bead,
   * and since each bead then blankets DOT_R * rBead of stone, 99 such "beads"
   * removed 61% of the stone in the one window whose answer was checked by eye
   * — which is exactly why the visibly molten seams there were not detected.
   * The stage decomposition in C-EYE found it; it is a bug, not a tuning knob. */
  const minA = 0.40 * Math.PI * rBead * rBead, minR = 0.50 * rBead;
  const cls = new Int8Array(sizes.length);
  for (let id = 0; id < sizes.length; id++)
    cls[id] = (rIns[id] / Math.sqrt(sizes[id]) >= 0.40 && sizes[id] >= minA && rIns[id] >= minR)
      ? 2 : 3;                                                     // 2 BEAD · 3 SEAM
  const bead = new Uint8Array(n), thin = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const id = lab[i];
    if (id < 0) continue;
    if (cls[id] === 2) bead[i] = 1; else thin[i] = 1;
  }
  return { pool, bead, thin, lab, sizes, rIns, cls, D };
}

/** dilate a binary mask by r px (exact, via the same EDT) */
export function dilate(mask, w, h, r) {
  const D = edt(mask, w, h), out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = D[i] <= r ? 1 : 0;
  return out;
}

/* ── THE RULER-FREE DEPTH-INTO-STONE COORDINATE ──────────────────────────── */
/**
 *  u(p) = dLava(p) / (dLava(p) + dRidge(p))
 *
 *  0 at the lava edge, 1 on the band's own centreline, and NO TILE ENTERS IT.
 *  It is the crack round's analogue of output/depthgrade's normalised column
 *  width: a coordinate built only from ratios of things the picture supplies.
 *  Its band-width invariance — the property that makes it transferable between
 *  a narrow causeway and a thick block — is not assumed here; it is measured on
 *  SYN-U, a synthetic with two known band widths (see synth.mjs).
 *
 *  Also returns `hb`, the band's own half-width in px at each pixel (dLava at
 *  the nearest ridge point), which is the unit every "in ruler-free units"
 *  number in this round is divided by.
 */
export function bandCoord(pool, stone, w, h) {
  const n = w * h;
  const dLava = edt(pool, w, h);
  const ridge = new Uint8Array(n);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (!stone[i] || dLava[i] < K.RIDGE_MIN_PX) continue;
    const d = dLava[i];
    let mx = true;
    for (let dy = -1; dy <= 1 && mx; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      if (dLava[(y + dy) * w + x + dx] > d) { mx = false; break; }
    }
    if (mx) ridge[i] = 1;
  }
  const dRidge = edt(ridge, w, h);
  /* hb: the half-width of the band a pixel belongs to = dLava at its nearest
   * ridge point. A nearest-label transform is overkill here; the ridge is a
   * thin set, so a bounded search around the pixel along the dRidge gradient is
   * both cheap and exact enough. Implemented as a two-pass label propagation
   * seeded on the ridge, which is exact for a 4-connected metric and within
   * one pixel of exact for the Euclidean one. */
  const hb = new Float32Array(n).fill(-1);
  const q = new Int32Array(n);
  let qh = 0, qt = 0;
  for (let i = 0; i < n; i++) if (ridge[i]) { hb[i] = dLava[i]; q[qt++] = i; }
  while (qh < qt) {
    const p = q[qh++], x = p % w, y = (p / w) | 0;
    const push = (nb) => { if (nb >= 0 && nb < n && stone[nb] && hb[nb] < 0) { hb[nb] = hb[p]; q[qt++] = nb; } };
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (y > 0) push(p - w);
    if (y < h - 1) push(p + w);
  }
  const u = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (!stone[i]) { u[i] = NaN; continue; }
    const a = dLava[i], b = dRidge[i];
    u[i] = a + b > 1e-9 ? Math.min(1, a / (a + b)) : 1;
  }
  return { u, dLava, dRidge, ridge, hb };
}

/* ── the bead radius a subject supplies about itself ─────────────────────── */
export function beadRadius(dotMask, w, h) {
  const { lab, sizes } = cc(dotMask, w, h);
  void lab;
  const r = sizes.filter((s) => s >= 4).map((s) => Math.sqrt(s / Math.PI));
  return { r: r.length ? median(r) : 2, n: r.length, p90: r.length ? quant(r, 0.9) : 2 };
}

/* ── crack SEGMENTS: 8-connected runs of the NMS skeleton ────────────────── */
/** Pixels along one crack are not independent samples. Every confidence
 *  interval in this round is taken over SEGMENTS, not pixels; the pixel-level
 *  number is printed beside it so the pseudo-replication is visible. */
export function segments(on, w, h) {
  const n = w * h, lab = new Int32Array(n).fill(-1), out = [];
  const st = new Int32Array(n);
  for (let s = 0; s < n; s++) {
    if (!on[s] || lab[s] >= 0) continue;
    const id = out.length, px = [];
    let sp = 0; st[sp++] = s; lab[s] = id;
    while (sp) {
      const p = st[--sp]; px.push(p);
      const x = p % w, y = (p / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const X = x + dx, Y2 = y + dy;
        if (X < 0 || Y2 < 0 || X >= w || Y2 >= h) continue;
        const q = Y2 * w + X;
        if (on[q] && lab[q] < 0) { lab[q] = id; st[sp++] = q; }
      }
    }
    out.push(px);
  }
  return { lab, segs: out };
}
