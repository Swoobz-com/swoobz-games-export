/* field.mjs — js/game.js's OWN recess field, ported into a node module.
 *
 * WHY THIS FILE HAD TO EXIST. PREREG F5 names output/recess/inset.mjs as route
 * A's instrument. inset.mjs is the exact FH EDT on the raw LAYOUT and NOTHING
 * ELSE — it predates BOTH the domain warp (js/game.js:3578-3605) and the
 * channel pass (js/game.js:3170 CHAN_WIDEN). Measured, that is not a detail:
 * at m = 0.469 inset.mjs reads 27.41% of the board molten and the SHIPPING
 * field reads 21.59% at the same constant m. A route A built on inset.mjs is
 * measuring a board this renderer does not draw, which is PREREG B2's own
 * failure condition applied to route A instead of to the classifier.
 *
 * SO THE FIELD IS PORTED, LINE FOR LINE, from js/game.js:
 *   heatHash / heatNoise      :2467-2481
 *   recessField               :3514-3632
 *   recessInset / RECESS_MIN_M:3500-3504
 *   every constant            :2682-2728, :3079-3080, :3170
 * and the port is CHECKED AGAINST THE PAGE rather than trusted: probe2.mjs
 * compares this module's area fraction against V.RECESS.lava() out of the live
 * renderer at four insets. A port that agrees with the thing it ports at four
 * points is a measurement; one that is merely read carefully is a hope.
 *
 * IT IS STILL BOARD SPACE AND IT IS STILL BROWSER-FREE, so route A keeps the
 * independence B1 requires: no rasteriser and no space is shared with route B.
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceConsts } from '../gated/glib.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');

/* ── THE CONSTANTS ──────────────────────────────────────────────────────────
 * ⚠ FOUR OF THEM ARE NO LONGER TYPED. RULER SWEEP, 2026-08-22.
 *
 * ✗ STRUCK, NOT DELETED — what stood here until 2026-08-22:
 *      RECESS_M:     0.469,   // js/game.js:2682  (the value under solve)
 *      CRACK_T0:     0.56,    // :3079
 *      CRACK_T1:     1.05,    // :3080
 *      CHAN_WIDEN:   0.062,   // :3170
 *
 * RECESS_M HAD DRIFTED. js/game.js:2724 has read `var RECESS_M = 0.420` since
 * 2026-08-21 (Tim picked it by eye off the dots-off ladder). The typed 0.469
 * therefore made output/veins/veins.mjs's PORT_OK gate print
 *   *** THE PORT HAS DRIFTED FROM THE SOURCE — PART A IS ABOUT A DIFFERENT BOARD ***
 * over rows that were in fact VALID: recessInset / insetField / lavaMask below
 * all take `m` as an EXPLICIT ARGUMENT and none of them reads C.RECESS_M when
 * the caller passes one, and veins.mjs always passes one (widthAt(m)). So the
 * gate was permanent red over a correct answer — which is how readers learn to
 * skim past red, and is exactly the failure mode that let four green-but-blind
 * checks survive in this tree.
 *
 * The four are now READ OUT OF js/game.js by output/gated/glib.mjs's
 * sourceConsts() — the same reader output/veins/veins.mjs already uses for its
 * SRC, so there is ONE reader and it cannot disagree with itself.
 *
 * THE STRUCK LINE NUMBERS ABOVE ARE ALSO WHY, AND THIS ROUND WATCHED IT HAPPEN.
 * Every one of them was already stale when this file was swept. Then, WHILE THE
 * SWEEP WAS RUNNING on 2026-08-22, another round turned FACE_ON on and js/game.js
 * grew by ~570 lines — so the line numbers this comment was ABOUT TO QUOTE as
 * "the correct ones" moved within the hour. A line number is not a citation of a
 * constant, it is a citation of a moment. sourceConsts matches the DECLARATION,
 * so it cannot go stale that way at all, and no number is written down here.
 * (RECESS_M was 0.420 before that edit and 0.420 after it — checked, not assumed.)
 *
 * The remaining ten are still typed and still carry line cites; they have NOT
 * moved (checked 2026-08-22) but they are the same class of hazard and the next
 * round that touches this file should read them the same way. */
const SRC_C = sourceConsts();                    // js/game.js, read not remembered
export const C = Object.freeze({
  RECESS_M:     SRC_C.RECESS_M,     // DERIVED — js/game.js `var RECESS_M`
  RECESS_DFP:   16,      // :2683
  RECESS_W1:    2.70,    // :2687
  RECESS_W2:    0.95,    // :2688
  RECESS_WARP:  0.50,    // :2689
  RECESS_WT0:   0.55,    // :2690
  RECESS_WT1:   1.10,    // :2691
  RECESS_WMIN:  0.030,   // :2703
  RECESS_WD:    3.20,    // :2720
  RECESS_DOM:   1.50,    // :2721
  RECESS_SLACK: 0.26,    // :2728
  CRACK_T0:     SRC_C.CRACK_T0,     // DERIVED — js/game.js `var CRACK_T0`
  CRACK_T1:     SRC_C.CRACK_T1,     // DERIVED — js/game.js `var CRACK_T1`
  CHAN_WIDEN:   SRC_C.CHAN_WIDEN,   // DERIVED — js/game.js `var CHAN_WIDEN`
});
/* ✗ the values that were typed here, kept so a reader who finds one of them
 * quoted in an older report can see why it disagrees. RULER SWEEP 2026-08-22. */
export const C_RETIRED = Object.freeze({
  RECESS_M: 0.469, CRACK_T0: 0.56, CRACK_T1: 1.05, CHAN_WIDEN: 0.062,
  note: 'typed until 2026-08-22; RECESS_M had drifted from js/game.js (0.420 since 2026-08-21)',
});
export const RECESS_MIN_M = C.RECESS_SLACK + 0.02;      // js/game.js:3500

/* js/game.js:2467-2481 */
function heatHash(i, j) {
  let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ 0x5f356495;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function heatNoise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = heatHash(i, j), b = heatHash(i + 1, j);
  const c = heatHash(i, j + 1), d = heatHash(i + 1, j + 1);
  const t = a + (b - a) * u;
  return t + ((c + (d - c) * u) - t) * v;
}
export function smooth01(t) { return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); }

/* js/game.js:3448-3481 — exact FH EDT, returns distance in SAMPLES */
function recessEDT(mask, w, h) {
  const INF = 1e20, n = Math.max(w, h);
  const D = new Float64Array(w * h);
  const f = new Float64Array(n), dd = new Float64Array(n);
  const v = new Int32Array(n), z = new Float64Array(n + 1);
  let i, q, k, s, x, y;
  for (i = 0; i < w * h; i++) D[i] = mask[i] ? 0 : INF;
  function pass(m) {
    k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (q = 1; q < m; q++) {
      for (;;) {
        s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
        if (s <= z[k]) k--; else break;
      }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (q = 0; q < m; q++) { while (z[k + 1] < q) k++; dd[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
  }
  for (x = 0; x < w; x++) { for (y = 0; y < h; y++) f[y] = D[y * w + x]; pass(h); for (y = 0; y < h; y++) D[y * w + x] = dd[y]; }
  for (y = 0; y < h; y++) { for (x = 0; x < w; x++) f[x] = D[y * w + x]; pass(w); for (x = 0; x < w; x++) D[y * w + x] = Math.sqrt(dd[x]); }
  return D;
}

/* ── the LAYOUT, and js/maze.js's own isWall semantics ─────────────────────
 * js/game.js:4981 wallAt() returns FALSE outside the board, so the one-cell
 * margin is OPEN and the outer ring stays a stone FRAME. Inside the board a
 * tunnel row's out-of-range column is open; that only matters at |c| >= COLS,
 * which the margin loop reaches, and wallAt short-circuits it first. */
export function layout() {
  const src = readFileSync(join(ROOT, 'js', 'maze.js'), 'utf8');
  const m = src.match(/var LAYOUT = \[([\s\S]*?)\n  \];/);
  const rows = m[1].split('\n').map((l) => { const q = l.match(/'([^']*)'/); return q ? q[1] : null; })
    .filter((s) => s !== null);
  return { LAYOUT: rows, COLS: rows[0].length, ROWS: rows.length };
}

/** js/game.js:3514-3632, verbatim in form. Returns { w,h,pad,P,d,th } with d
 *  in CELLS on a RECESS_DFP lattice with a one-cell OPEN margin all round. */
export function recessField() {
  const { LAYOUT, COLS, ROWS } = layout();
  const P = C.RECESS_DFP, pad = P;
  const w = COLS * P + 2 * pad, h = ROWS * P + 2 * pad;
  const wallAt = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS) ? false : LAYOUT[r][c] === '#';
  const open = new Uint8Array(w * h);
  let i, x, y, c, r;
  for (y = 0; y < h; y++) {
    r = Math.floor((y - pad) / P);
    for (x = 0; x < w; x++) { c = Math.floor((x - pad) / P); open[y * w + x] = wallAt(c, r) ? 0 : 1; }
  }
  const raw = recessEDT(open, w, h);
  for (i = 0; i < w * h; i++) raw[i] /= P;

  const R = P >> 1;
  const t1 = new Float64Array(w * h), th = new Float64Array(w * h);
  let mx, j;
  for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
    mx = 0;
    for (j = x - R; j <= x + R; j++) { if (j < 0 || j >= w) continue; if (raw[y * w + j] > mx) mx = raw[y * w + j]; }
    t1[y * w + x] = mx;
  }
  for (x = 0; x < w; x++) for (y = 0; y < h; y++) {
    mx = 0;
    for (j = y - R; j <= y + R; j++) { if (j < 0 || j >= h) continue; if (t1[j * w + x] > mx) mx = t1[j * w + x]; }
    th[y * w + x] = mx;
  }
  (function () {
    const tmp = new Float64Array(w * h), rr = P >> 2;
    let pass, xx, yy, jj, ss, nn;
    for (pass = 0; pass < 2; pass++) {
      for (yy = 0; yy < h; yy++) for (xx = 0; xx < w; xx++) {
        ss = 0; nn = 0;
        for (jj = xx - rr; jj <= xx + rr; jj++) { if (jj < 0 || jj >= w) continue; ss += th[yy * w + jj]; nn++; }
        tmp[yy * w + xx] = ss / nn;
      }
      for (xx = 0; xx < w; xx++) for (yy = 0; yy < h; yy++) {
        ss = 0; nn = 0;
        for (jj = yy - rr; jj <= yy + rr; jj++) { if (jj < 0 || jj >= h) continue; ss += tmp[jj * w + xx]; nn++; }
        th[yy * w + xx] = ss / nn;
      }
    }
  })();

  const d = new Float32Array(w * h);
  const at = function (sx, sy) {
    if (sx < 0) sx = 0; else if (sx > w - 1.001) sx = w - 1.001;
    if (sy < 0) sy = 0; else if (sy > h - 1.001) sy = h - 1.001;
    const ix = sx | 0, iy = sy | 0, fx2 = sx - ix, fy2 = sy - iy;
    const a0 = raw[iy * w + ix], a1 = raw[iy * w + ix + 1];
    const b0 = raw[(iy + 1) * w + ix], b1 = raw[(iy + 1) * w + ix + 1];
    return (a0 + (a1 - a0) * fx2) * (1 - fy2) + (b0 + (b1 - b0) * fx2) * fy2;
  };
  for (y = 0; y < h; y++) {
    const v = (y + 0.5 - pad) / P;
    for (x = 0; x < w; x++) {
      i = y * w + x;
      const u = (x + 0.5 - pad) / P;
      let a = C.RECESS_WARP * smooth01((th[i] - C.RECESS_WT0) / (C.RECESS_WT1 - C.RECESS_WT0));
      if (a < C.RECESS_WMIN) a = C.RECESS_WMIN;
      const dx2 = (heatNoise(u / C.RECESS_WD + 33.17, v / C.RECESS_WD + 9.71) - 0.5) * 2;
      const dy2 = (heatNoise(u / C.RECESS_WD + 61.33, v / C.RECESS_WD + 77.09) - 0.5) * 2;
      const k2 = a * C.RECESS_DOM * P;
      let rv = at(x + dx2 * k2, y + dy2 * k2);
      const n1 = heatNoise(u / C.RECESS_W1 + 13.71, v / C.RECESS_W1 + 5.29) - 0.5;
      const n2 = heatNoise(u / C.RECESS_W2 + 71.13, v / C.RECESS_W2 + 29.87) - 0.5;
      rv += a * (n1 * 2 + n2) * 0.80;
      const cap = raw[i] + C.RECESS_SLACK, flr = raw[i] - C.RECESS_SLACK;
      d[i] = rv > cap ? cap : rv < flr ? flr : rv;
    }
  }
  return { w, h, pad, P, d, th, raw, COLS, ROWS, LAYOUT };
}

/** js/game.js:3501-3504. m defaults to the shipped RECESS_M. */
export function recessInset(ck, m = C.RECESS_M) {
  const v = m - C.CHAN_WIDEN * ck;
  return v < RECESS_MIN_M ? RECESS_MIN_M : v;
}

/** the local inset at every sample, exactly as V.RECESS.lava() computes it
 *  (js/game.js:7970-7974) when called with no argument. */
export function insetField(F, m = C.RECESS_M) {
  const out = new Float32Array(F.w * F.h);
  for (let i = 0; i < F.w * F.h; i++)
    out[i] = recessInset(1 - smooth01((F.th[i] - C.CRACK_T0) / (C.CRACK_T1 - C.CRACK_T0)), m);
  return out;
}

/** the shipping geometry's lava mask over the BOARD region (the margin dropped),
 *  as a w*h mask plus the fraction V.RECESS.lava() would report. */
export function lavaMask(F, m = C.RECESS_M, constant = false) {
  const mask = new Uint8Array(F.w * F.h);
  let n = 0, tot = 0;
  for (let y = F.pad; y < F.h - F.pad; y++) for (let x = F.pad; x < F.w - F.pad; x++) {
    const i = y * F.w + x;
    tot++;
    const mi = constant ? m : recessInset(1 - smooth01((F.th[i] - C.CRACK_T0) / (C.CRACK_T1 - C.CRACK_T0)), m);
    if (F.d[i] >= mi) { mask[i] = 1; n++; }
  }
  return { mask, frac: n / tot, n, tot };
}
