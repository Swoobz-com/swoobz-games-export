/* mocklib.mjs — THE MOCK's shared parts: pick ONE camera-facing causeway edge,
 * and paint the reference's OWN measured face profile down it.
 *
 * WHAT THIS FILE IS AND IS NOT. It is a SCREEN-SPACE COMPOSITE onto the pinned
 * render output/dropface/OURS.bin — the real shipped board, js/game.js blob
 * 71bd680d…, grabbed once by grabsubjects.mjs through the pinned instrument. It
 * is NOT a renderer change, not a board bake, and nothing it does can reach the
 * game: it reads .bin and writes .png.
 *
 * WHY A COMPOSITE RATHER THAN A REIMPLEMENTATION. A from-scratch stone shader
 * would put Tim's eye on MY stone instead of the board's, and the one question
 * this round asks is what the FACE looks like on the board we have. Every pixel
 * outside the painted band is the shipped board, bit for bit, so face-on vs
 * face-off is literally one variable.
 *
 * THE GEOMETRY, restated from facedet.mjs so this file cannot drift from it:
 * a CAMERA-FACING edge is a stone->lava boundary whose outward stone normal
 * points UP the image (the lava lies BELOW the stone). Its wall projects DOWN
 * from that boundary, over pixels that are lava today. So the face is painted
 * DOWNWARD from the current boundary and it EATS LAVA — that coupling is the
 * mock's, and the board pass's, real cost.
 *
 * THE CLASSIFIER IS NOT REIMPLEMENTED. facedet.walks() does it, called with the
 * bead exclusion disabled: that exclusion is a MEASUREMENT safeguard (a bead
 * halo inside the plateau window inflates the plateau and deepens every skirt),
 * and dropping half the columns of an edge is right for a statistic and wrong
 * for a paint. The plateau is instead taken over non-bead stone pixels only.
 */
import { prepare, walks, CLASS, FK } from './facedet.mjs';
import { s2l, l2s } from '../tilemock2/lib2.mjs';
import { gauss } from '../cracks/crackdet.mjs';
import { median, quant } from './dflib.mjs';

/* ── THE BOARD'S OWN LIGHT, copied from js/game.js (LIGHT_LIN / LIGHT_Y) ─────
 * #f4671b in linear light, and the luminance of one unit of it. Quoted so the
 * face's foot is made of the SAME light the spill and the ember seats are made
 * of, in the same form: an amount of lava light equal to a MULTIPLE OF THE
 * STONE'S OWN LUMINANCE. */
export const LIGHT_LIN = [0.8963, 0.1329, 0.0091];
export const LIGHT_Y = 0.2126 * LIGHT_LIN[0] + 0.7152 * LIGHT_LIN[1] + 0.0722 * LIGHT_LIN[2];

/* ── THE REFERENCE'S OWN VERTICAL PROFILE — DROPFACE.txt A5, verbatim ────────
 * Depth bin y 516-611, 218 camera-facing walks. s = 0 at the lava boundary and
 * s grows UP the face; Y is a fraction of that class's own top-surface level.
 * The last two rows are not samples: s/h 1.00 is the half-recovery level the
 * estimator's own definition puts there (trough + 0.5*(plateau - trough) =
 * 0.6916 + 0.5*0.3084), and s/h 1.25 is where the TRUE face top sits under the
 * C8 shallow correction (h_reported = 0.80 x H_true), at the plateau by
 * definition. Everything between is measured. */
export const REF_PROFILE = [
  [0.02, 3.6539], [0.06, 2.8925], [0.11, 2.2476], [0.15, 1.7131], [0.19, 1.3465],
  [0.24, 1.1405], [0.28, 1.0737], [0.32, 0.9742], [0.37, 0.9117], [0.41, 0.8610],
  [0.45, 0.8264], [0.50, 0.8118], [0.54, 0.7780], [0.58, 0.7487], [0.63, 0.7491],
  [0.70, 0.7315], [0.80, 0.6916], [0.90, 0.7092], [1.00, 0.8462], [1.25, 1.0000],
];
/* the measured trough, and the s/h it sits at — the boundary between "the wall
 * in shadow" and "the lava catching its foot" */
export const REF_TROUGH = 0.6916, REF_TROUGH_SH = 0.80, REF_TOP_SH = 1.25;

/** the profile at u = s / H_true (u = 0 at the foot, 1 at the top of the wall) */
export function profileAt(u) {
  const sh = u * REF_TOP_SH;
  const T = REF_PROFILE;
  if (sh <= T[0][0]) return T[0][1];
  if (sh >= T[T.length - 1][0]) return T[T.length - 1][1];
  for (let i = 1; i < T.length; i++) {
    if (sh <= T[i][0]) {
      const t = (sh - T[i - 1][0]) / (T[i][0] - T[i - 1][0]);
      return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * t;
    }
  }
  return 1;
}
/** THE SPLIT. Below the trough the profile RISES as you go down, and the only
 *  thing down there is the lava. So the WALL is the profile above the trough
 *  and the trough level held flat below it; everything above that is LAVA LIGHT
 *  and is delivered as lava light, not as grey. */
export function bodyAt(u) {
  const sh = u * REF_TOP_SH;
  return sh <= REF_TROUGH_SH ? REF_TROUGH : profileAt(u);
}
export function liftAt(u) {
  const b = bodyAt(u);
  return (profileAt(u) - b) / b;
}

/** central differences on the smooth EDT — the SAME formula facedet.outward
 *  uses (it is not exported; four lines, copied here and cited, not re-derived). */
function grad(dL, w, h, x, y) {
  const gx = dL[y * w + Math.min(w - 1, x + 1)] - dL[y * w + Math.max(0, x - 1)];
  const gy = dL[Math.min(h - 1, y + 1) * w + x] - dL[Math.max(0, y - 1) * w + x];
  const m = Math.hypot(gx, gy);
  return m > 1e-9 ? [gx / m, gy / m] : [0, -1];
}

/** bead-spacing anchor: the same construction bandshow.mjs uses (a regression of
 *  nearest-neighbour bead spacing on y), so the walk cap is the one the
 *  measurement used. */
export function anchorFrom(P) {
  const bins = new Map();
  for (const b of P.beads) {
    if (!Number.isFinite(b.nn)) continue;
    const k = Math.round(b.y / 40);
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(b);
  }
  const pts = [];
  for (const [, g] of bins) if (g.length >= 4) pts.push({ y: median(g.map((q) => q.y)), sp: median(g.map((q) => q.nn)) });
  pts.sort((a, b) => a.y - b.y);
  const n = pts.length;
  const sx = pts.reduce((a, q) => a + q.y, 0), sy = pts.reduce((a, q) => a + q.sp, 0);
  const sxx = pts.reduce((a, q) => a + q.y * q.y, 0), sxy = pts.reduce((a, q) => a + q.y * q.sp, 0);
  const A = (n * sxy - sx * sy) / (n * sxx - sx * sx), B = (sy - A * sx) / n;
  return (y) => Math.max(8, A * y + B);
}

/** Every camera-facing boundary pixel, grouped into HORIZONTAL RUNS — one run
 *  is one causeway edge. The bead exclusion is disabled for the reason at the
 *  head of this file. */
export function causewayEdges(img, P, anchorAt, cone = FK.CONE) {
  const zero = new Uint8Array(img.w * img.h);
  const WS = walks(img, { ...P, beadZone: zero }, anchorAt, cone);
  const S = WS.filter((v) => v.cls === CLASS.SOUTH);
  /* one boundary y per column: the LOWEST camera-facing boundary pixel in that
   * column of that run — a boundary band is 1 px thick by construction, but two
   * different edges can share a column, so runs are built greedily by proximity */
  const byX = new Map();
  for (const v of S) {
    if (!byX.has(v.x)) byX.set(v.x, []);
    byX.get(v.x).push(v);
  }
  const used = new Set();
  const runs = [];
  const xs = [...byX.keys()].sort((a, b) => a - b);
  for (const x0 of xs) {
    for (const seed of byX.get(x0)) {
      const key = `${seed.x},${seed.y}`;
      if (used.has(key)) continue;
      const run = [seed];
      used.add(key);
      let cy = seed.y;
      for (let x = x0 + 1; ; x++) {
        const cand = (byX.get(x) || []).filter((v) => !used.has(`${v.x},${v.y}`) && Math.abs(v.y - cy) <= 3);
        if (!cand.length) break;
        cand.sort((a, b) => Math.abs(a.y - cy) - Math.abs(b.y - cy));
        used.add(`${cand[0].x},${cand[0].y}`);
        run.push(cand[0]);
        cy = cand[0].y;
      }
      if (run.length >= 12) runs.push(run);
    }
  }
  runs.sort((a, b) => b.length - a.length);
  return { runs, allS: S, allW: WS };
}

/** how many px above (x, y0 - gap) are unbroken NON-BEAD STONE — the strip of
 *  causeway a wall may borrow its cobbles from without borrowing a dot. */
function cleanStrip(P, w, x, y0, gap) {
  let L = 0;
  for (let y = y0 - gap; y > 1; y--) {
    const i = y * w + x;
    if (!P.stone[i] || P.beadZone[i]) break;
    L++;
    if (L > 200) break;
  }
  return L;
}

/** how far down is lava, straight below (x, y0)? in px, until stone or the edge */
export function poolDepthBelow(P, w, h, x, y0) {
  let d = 0;
  for (let y = y0 + 1; y < h; y++) {
    if (!P.WC.pool[y * w + x]) break;
    d++;
  }
  return d;
}

/* ── THE FACE AS A MORPHOLOGICAL OBJECT, WHICH IS WHAT IT IS ────────────────
 *
 * A vertical wall of world height H extruded DOWN from the stone projects, under
 * a camera with no yaw, to the stone silhouette TRANSLATED DOWN THE SCREEN. So
 *
 *     FACE = ( stone translated down by 1..H )  intersected with  POOL
 *
 * and the wall's own coordinate is q = the distance up to the nearest stone,
 * u = (H - q)/H, 1 at the crown and 0 at the foot. That single definition does
 * four things a per-column run cannot: it needs no edge-orientation cone (the
 * cone is a MEASUREMENT convenience — a wall projects straight down whatever the
 * edge's plan orientation), it follows the warped outline exactly, it OCCLUDES
 * correctly (a wall taller than the gap in front of it hides that gap, which is
 * what a narrow channel at this pitch does), and it can never paint a face on a
 * far edge, because a far edge has no stone above its lava.
 */

/**
 * PAINT ONE CAUSEWAY EDGE — the stone silhouette of ONE horizontal band,
 * dropped into the lava below it.
 *   band   { y0, y1 }  the boundary rows this edge occupies (the causeway's own
 *                      south edge); nothing outside is touched
 *   K      the face height as a fraction of the LOCAL STONE BAND WIDTH
 */
export function paintFace(img, P, band, K, opts = {}) {
  const w = img.w, h = img.h;
  const TEX_DX = opts.texDx === undefined ? 41 : opts.texDx;   // so the crown is not a mirror fold
  const TEX_GAP = opts.texGap === undefined ? 10 : opts.texGap; // px of top surface skipped: the contact rim
  const TEXC = opts.texC === undefined ? 1.0 : opts.texC;       // apparent grain of the wall / of the top
  const TEX_SIGMA = opts.texSigma === undefined ? 20.0 : opts.texSigma;
  const out = { w, h, d: new Uint8ClampedArray(img.d), P: img.P };

  /* WHICH BOUNDARY PIXELS THIS EDGE IS. A stone pixel whose next pixel down is
   * pool, with its boundary row inside the band. */
  const bnd = [];
  for (let y = Math.max(1, band.y0); y <= Math.min(h - 2, band.y1); y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!P.roi[i] || !P.stone[i] || !P.WC.pool[i + w]) continue;
      bnd.push({ x, y });
    }
  const hbs = bnd.map((v) => P.BC.hb[v.y * w + v.x]).filter((q) => q > 0);
  const bandW = 2 * median(hbs);
  const H = Math.max(1, Math.round(K * bandW));

  /* THE PLATEAU — the top surface's own level for this edge. The estimator's own
   * definition (the 0.70 quantile past the first 20% of a walk of one band
   * half-width), over every boundary column of the band, bead pixels excluded
   * rather than whole columns dropped. */
  const lev = [];
  for (const v of bnd) {
    const S = Math.min(P.BC.hb[v.y * w + v.x] || 20, 80);
    for (let s = FK.PLATEAU_SKIP * S; s <= S; s += 1) {
      const y = Math.round(v.y - s);
      if (y < 0) break;
      const i = y * w + v.x;
      if (!P.stone[i] || P.beadZone[i]) continue;
      lev.push(P.M.Y[i]);
    }
  }
  const PLAT = quant(lev, FK.PLATEAU_Q);

  /* THE ILLUMINATION/TEXTURE SPLIT, AND ITS SIGMA IS NOT FREE. The donor is
   * divided by a local mean so the wall inherits the board's GRAIN and not the
   * lip's ramp. js/game.js draws cobbles at COB_S 0.286 cells = about 15 px at
   * this depth, so facedet's own sigma 6 (support +/-18 px) removes precisely the
   * cobble band — the first render of this mock came back a flat dark strip for
   * exactly that reason. TEX_SIGMA 20 removes what is bigger than about 40 px
   * (the ember seat's cell-scale glow, any residual ramp) and keeps the cobbles. */
  const Ybar = opts.Ybar || gauss(P.M.Y, w, h, TEX_SIGMA);
  /* the boundary row of each column inside the band, for the texture donor */
  const ybOf = new Map();
  for (const v of bnd) if (!ybOf.has(v.x) || v.y > ybOf.get(v.x)) ybOf.set(v.x, v.y);

  /* ONE STRIP LENGTH FOR THE WHOLE EDGE, and this one is a defect fixed by
   * looking. Per-column strip lengths made the ping-pong phase differ column by
   * column and the wall came back as vertical streaks with a dripping fringe —
   * the texture was incoherent across x, which is the one direction a stone
   * course has to be coherent in. The strip is now global, and the wall's
   * texture is COMPRESSED to fit it rather than reflected inside it, so there is
   * no mirror seam either.
   * TEXC IS NOT MEASURED AND IS FLAGGED AS SUCH. How much a vertical wall's
   * cobbles compress against the top surface's is a property of a camera this
   * renderer does not have (POV_WALL_TILES is 0; there is no wall machinery).
   * The value used is whatever fits the clean donor strip. */
  const clean = [];
  for (let k = TEX_GAP; k < 220; k++) {
    let ok = 0, tot = 0;
    for (const v of bnd) {
      const yy = v.y - k;
      if (yy < 1) continue;
      tot++;
      if (P.stone[yy * w + v.x] && !P.beadZone[yy * w + v.x]) ok++;
    }
    if (tot && ok / tot >= 0.70) clean.push(k);
  }
  const STRIP = clean.length;
  const texc = Math.min(1, Math.max(0.30, (STRIP - 1) / H)) * TEXC;

  let painted = 0, lavaInBox = 0, maxLin = 0;
  const footPix = [], bodyPix = [];
  const y1 = Math.min(h - 1, band.y1 + H + 2);
  for (let y = band.y0 + 1; y <= y1; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!P.WC.pool[i]) continue;
    /* q = distance UP to the nearest stone; the wall exists iff q <= H */
    let q = 0;
    for (let k = 1; k <= H; k++) {
      const j = (y - k) * w + x;
      if (y - k < 0) break;
      if (P.stone[j]) { q = k; break; }
    }
    if (!q) continue;
    const ybnd = y - q;
    if (ybnd < band.y0 || ybnd > band.y1) continue;      // ONE causeway edge only
    const u = (H - q) / H;                               // 1 at the crown, 0 at the foot
    /* the donor: the same board's stone, mirrored across the crown and shifted
     * along the edge so the crown is not a mirror fold. TEX_GAP skips the lit
     * contact rim, which is a 1.5-px spike a sigma-6 local mean cannot flatten. */
    /* THE DONOR ROW IS ANCHORED TO THIS COLUMN'S OWN CROWN, not to the donor
     * column's. Anchoring it to the donor's crown put a vertical seam in the wall
     * wherever the edge stepped, because the donor content jumped while the wall
     * did not. Anchored here, the donor patch SHEARS smoothly with the edge. */
    const ys0 = ybnd;
    /* THE DONOR MUST NOT BE A DOT, AND IT MUST NOT JUMP COLUMNS. The first render
     * of this picture carried the ember dots' cores and halos down the wall as
     * blurred bright ovals — a wall with the causeway's lights smeared on it. A
     * bead is a LIGHT SOURCE, not a lit surface (js/game.js says exactly that
     * where the depth grade is applied), so it cannot be texture. The second
     * render hunted for a clean donor by stepping sideways, and paid for it in
     * vertical seams wherever the hunt fired.
     * SO: ONE donor column per face column, and the wall's own coordinate is
     * PING-PONGED inside that column's clean strip — the stone between the crown
     * and the dot row. A reflection has one mirror line; a column hunt has one
     * seam per dot. */
    let t = Math.round(q * texc);
    if (t > STRIP - 1) t = STRIP - 1;
    if (t < 0) t = 0;
    const dy = clean[t];
    let si = -1;
    for (const xt of [x + TEX_DX, x - TEX_DX, x]) {
      if (xt < 1 || xt >= w - 1) continue;
      const yy = ys0 - dy;
      if (yy < 1) continue;
      const j = yy * w + xt;
      if (P.stone[j] && !P.beadZone[j]) { si = j; break; }
    }
    if (si < 0) si = Math.max(1, ys0 - dy) * w + x;
    const so = si * 4;
    const bar = Ybar[si] > 1e-9 ? Ybar[si] : 1e-9;
    const mr = s2l(img.d[so]) / bar, mg = s2l(img.d[so + 1]) / bar, mb = s2l(img.d[so + 2]) / bar;
    const body = PLAT * bodyAt(u);
    let R = mr * body, G = mg * body, B = mb * body;
    const Yb = 0.2126 * R + 0.7152 * G + 0.0722 * B;
    const kl = Yb * liftAt(u) / LIGHT_Y;
    R += LIGHT_LIN[0] * kl; G += LIGHT_LIN[1] * kl; B += LIGHT_LIN[2] * kl;
    if (R > maxLin) maxLin = R;
    const o = i * 4;
    out.d[o] = l2s(R); out.d[o + 1] = l2s(G); out.d[o + 2] = l2s(B); out.d[o + 3] = 255;
    painted++;
    const rw = (R + G + B) > 1e-9 ? R / (R + G + B) : 0;
    if (u <= 0.06) footPix.push(rw);
    if (u > 0.30 && u < 0.70) bodyPix.push(rw);
  }
  /* the lava that was available to eat: every pool px in the same box */
  for (let y = band.y0 + 1; y <= y1; y++) for (let x = 0; x < w; x++)
    if (P.WC.pool[y * w + x]) lavaInBox++;

  return {
    out, H, bandW, PLAT, K, painted, lavaInBox, maxLin, nBnd: bnd.length, STRIP, texc,
    warmFoot: median(footPix), warmBody: median(bodyPix),
    warmRatio: median(footPix) / (median(bodyPix) || 1e-9),
    x0: bnd.length ? Math.min(...bnd.map((v) => v.x)) : 0,
    x1: bnd.length ? Math.max(...bnd.map((v) => v.x)) : 0,
    yb: median(bnd.map((v) => v.y)),
  };
}

export { prepare, walks, CLASS, FK, grad };
