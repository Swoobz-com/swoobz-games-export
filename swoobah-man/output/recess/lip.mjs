/* THE LIP PROFILE — the reference's own four crossings, as ONE function so the
 * measurement harness and the acceptance gate cannot drift apart.
 *
 * output/tilemock/REF-PROFILE.txt measured 8,680 crossings on the reference and
 * reported, at 50 px per tile:
 *
 *     FAR   stone ABOVE, lava below   peak 2.29 at t = 0, no trough
 *     NEAR  stone BELOW, lava above   peak 1.60, trough 0.74 at t = -4
 *     LEFT  stone LEFT,  lava right   peak 1.94, trough 0.85
 *     RIGHT stone RIGHT, lava left    peak 1.90, trough 0.80
 *     lava-side contact  t = +1 over the t = 4..14 plateau: 0.67 .. 0.78
 *
 * THE INDEXING IS THE REFERENCE'S AND IT IS OFF BY ONE FROM THE OBVIOUS ONE:
 * t = 0 is the LAST NON-LAVA pixel (its own #892712 at Ylin 0.0685, under the
 * classifier's 0.09 floor) and t = +1 is the first lava pixel. Reading t = 0 as
 * the first POOL pixel instead reports a FAR peak of 8.13 where the same board
 * reads 4.60 — which is how this file came to say so.
 *
 * ── TWO ARMS WALK DOWN THE BOARD AND TWO WALK ACROSS IT, SO THERE ARE TWO
 *    RULERS AND NOT ONE ──────────────────────────────────────────────────────
 *
 * `t` is an index in PIXELS and every threshold this profile is read against is
 * a value AT a `t`, so `t` only means anything once you know how many pixels a
 * cell is. The harness fixes that by RENDER SCALE: it picks the device width
 * that puts a mid-board cell at exactly 50 device px ACROSS
 * (`PXT / (povX(1,u) - povX(0,u)) * VIEW_W`). That is a HORIZONTAL measurement,
 * and it is the only one there was.
 *
 * LEFT and RIGHT walk across a row, so that is their own ruler and it stays.
 * FAR and NEAR walk DOWN the board, and the vertical px-per-cell is a different
 * number — `povY(r+1) - povY(r)`. While POV_KY = 1 that number is the SAME at
 * every depth, so a horizontal-only normalisation is a constant scale error on
 * those two arms and nobody can see it: every crossing is off by the identical
 * factor, the profile just sits on a slightly different pixel pitch than the
 * name `t` suggests, and the thresholds were set on that pitch.
 *
 * THE MOMENT POV_KY LEAVES 1 IT STOPS BEING CONSTANT. povY becomes quadratic in
 * the row index, far rows are SHORT and near rows are TALL, and a fixed pixel
 * offset `t` is a different fraction of a cell at every depth. The FAR and NEAR
 * arms would keep printing numbers, they would just no longer be in the units
 * their thresholds live in — and they would AVERAGE crossings taken at
 * different depths, which is worse than being uniformly wrong.
 *
 * So the vertical arms take their step from the vertical px-per-cell AT THE
 * DEPTH THE CROSSING IS ON, `geo.vpc[y]`, expressed as a ratio against the
 * SAME mid-board anchor depth the horizontal render scale already uses,
 * `geo.ref`. That anchor is what keeps this a change of RULER and not of BAR:
 * at POV_KY = 1 every row height equals the anchor's, the ratio is 1.0 at every
 * depth, every sample lands on the integer pixel it landed on before, and the
 * numbers are the old numbers. At POV_KY != 1 the ratio is the depth
 * correction, and it is the only thing that moves.
 *
 * `geo` is optional. Omit it and the vertical arms fall back to the horizontal
 * ruler — which is precisely the defect above, and _qa-recess.mjs's must-fail
 * control calls it that way ON PURPOSE, on a POV_KY = 3.4584 board, to show the
 * two rulers disagree there and agree on the shipped one.
 *
 * ── AND THERE IS A THIRD NUMBER: HOW MANY PIXELS THE BUDGET GIVES A CELL ─────
 *
 * `geo` corrects for DEPTH and it corrects one axis. It cannot say anything
 * about the RESOLUTION the ROI was rendered at, and that is a separate question
 * with the same shape: `t` is an index in pixels, so doubling the render's pixel
 * budget halves the board distance one `t` covers, and the profile silently
 * stops being about the same board positions.
 *
 * `px` is that factor — PIXELS PER BOARD UNIT, where a board unit is whatever
 * one pixel was at the budget the bounds were set on (a mid-board cell at 50
 * device px across). It multiplies the ruler and nothing else: every sample
 * offset, the guard, the reach, the scan margin and the pool's own minimum area
 * scale with it, so `at(d, t)`, `plateau`, `nearMin` and `contact` keep meaning
 * the same board positions at any budget and the two budgets can be put in one
 * table. It defaults to 1, and at 1 every expression it enters is a
 * multiplication by exactly 1.0 — the existing callers get the same bits.
 *
 * WHAT IT IS FOR: the board this ships on is pitched, so a band authored in
 * CELLS is drawn into a raster that does not know the camera and then MINIFIED
 * vertically on its way to the screen. A dip that is 1.7 raster px wide can
 * land under one device pixel, and a one-pixel-wide feature measured at one
 * pixel of resolution is a feature averaged with its neighbours. Rendering the
 * SAME board area at twice the budget and reading it in the same board units is
 * how you tell "the dip is not there" from "the dip is under the ruler".
 */
import { lumB, isLavaPx } from '../tilemock2/lib2.mjs';
import { cc } from '../tilemock2/metric.mjs';

export const T = 14;

/* ── AND ONE MORE SPLIT: THE PROFILE BY DEPTH, WITHIN THE ONE ROI ─────────────
 * A cross-BUDGET comparison cannot settle "did the pitch thin this band or did
 * it only hide it", because the profile is anchored on the pool MASK BOUNDARY —
 * the outermost pixel the classifier calls pool — and that pixel sits half a
 * pixel OF THE CURRENT BUDGET inside the true edge. Double the budget and the
 * whole profile slides a quarter of a board unit outward, on any board, pitched
 * or flat. The windows scale; the anchor cannot.
 *
 * What IS clean is a split by DEPTH inside one ROI at one budget: the same
 * pools, the same anchor bias, the same everything, and only the row's own
 * vertical compression different. If the contact ratio climbs as the rows get
 * shorter, compression is doing it; if it is flat across depth, it is not.
 * Binned on the DIMENSIONLESS depth ruler so the bins mean the same thing at
 * every budget and on every camera. Report-only: nothing here enters `at`,
 * `plateau`, `contact` or `nearMin`. */
export const SCBINS = [0, 0.85, 0.95, 1.05, 99];

/* THE VERTICAL PX-PER-CELL FIELD, as browser-side source injected into every
 * page the harnesses open — the same code on the shipped build, on the flat
 * board, on the git-blob controls and on the bent-camera control, for the same
 * reason `lipProfile` itself is one function.
 *
 * It is a FORWARD map and not an inverse of povY: walk the board's own row
 * edges through the projection, convert to device px with the render's own
 * `sc = canvas.width / VIEW_W`, and hand back, for each ROI scanline, the
 * height in device px of the board row that scanline falls in. `ref` is the row
 * whose CENTRE is `ROWS/2 + 0.5` — the exact depth the horizontal render scale
 * is anchored at, so the two rulers share an anchor and differ only in axis. */
export const VPC_SRC = `
window.__VPC = function (V, sc, y0, n) {
  if (!V || typeof V.povY !== 'function' || !(sc > 0)) return null;
  var R = V.ROWS;
  var yd = new Float64Array(R + 1);
  for (var r = 0; r <= R; r++) yd[r] = V.povY(r) * sc;
  var h = new Float64Array(R);
  for (r = 0; r < R; r++) h[r] = yd[r + 1] - yd[r];
  var vpc = new Array(n), q = 0;
  for (var j = 0; j < n; j++) {
    var y = y0 + j;
    while (q < R - 1 && y >= yd[q + 1]) q++;
    while (q > 0 && y < yd[q]) q--;
    vpc[j] = h[q];
  }
  return { vpc: vpc, ref: h[Math.floor(R / 2)] };
};
`;

export function lipProfile(img, geo, px = 1) {
  const W = img.w, H = img.h, N = W * H;
  const warm = new Uint8Array(N), Y = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const o = i * 4;
    Y[i] = lumB(img.d[o], img.d[o + 1], img.d[o + 2]);
    warm[i] = isLavaPx(img.d[o], img.d[o + 1], img.d[o + 2]) ? 1 : 0;
  }
  const { lab, sizes } = cc(warm, W, H);
  const pool = new Uint8Array(N);
  /* THE MINIMUM POOL IS AN AREA, so it scales as the SQUARE of the budget. Left
   * at a flat 400 it would admit blobs at 2x that a quarter of their pixels
   * could not admit at 1x, and the two budgets would be measuring different sets
   * of pools while reporting them side by side. `400 * 1 * 1` is 400. */
  const AMIN = 400 * px * px;
  for (let i = 0; i < N; i++) if (warm[i] && sizes[lab[i]] > AMIN) pool[i] = 1;

  /* ── THE TWO RULERS, KEPT APART ON PURPOSE ────────────────────────────────
   * yRuler  the VERTICAL px-per-cell at the crossing's own depth, over the
   *         mid-board anchor. FAR and NEAR only. 1.0 everywhere at POV_KY = 1.
   * xRuler  the HORIZONTAL px-per-cell, which the render scale has already
   *         normalised at that same anchor depth. LEFT and RIGHT only, and it
   *         is 1 by construction — the pixel grid IS the horizontal ruler.
   * They are two different numbers because the two pairs of arms walk along two
   * different axes of a projection that squashes them differently. */
  const vpc = geo && geo.vpc, vref = geo && geo.ref;
  const HAS_Y = !!(vpc && vpc.length === H && vref > 0);
  const yRuler = HAS_Y
    ? (y) => vpc[y] / vref
    : () => 1;                          // no geometry: the OLD horizontal-only ruler
  const xRuler = () => 1;

  /* ONE sample, at a FRACTIONAL offset along the walk. At a ruler of exactly
   * 1.0 the offset is the integer it always was, `fr` is 0, and this returns
   * the pixel itself — bit-identical to the old integer indexing. */
  const sample = (i, q, step) => {
    const f = Math.floor(q), fr = q - f, a = i + step * f;
    if (a < 0 || a >= N) return NaN;
    if (fr === 0) return Y[a];
    const b = a + step;
    if (b < 0 || b >= N) return Y[a];
    return Y[a] * (1 - fr) + Y[b] * fr;
  };

  const dirs = { FAR: [0, -1], NEAR: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };
  const out = {};
  /* the scan margin is the profile's half-span IN PIXELS, which is T board units
   * at `px` pixels each. At px = 1 this is T and the loops start where they
   * always started. */
  const MRG = Math.round(T * px);
  for (const [nm, D] of Object.entries(dirs)) {
    const step = D[1] * W + D[0];                  // one step OUT of the pool
    const VERT = D[0] === 0;                       // FAR / NEAR walk down the board
    const ruler = VERT ? yRuler : xRuler;
    const acc = new Float64Array(2 * T + 1), cnt = new Int32Array(2 * T + 1);
    let n = 0, scMin = Infinity, scMax = -Infinity;
    /* the same accumulator, once per DEPTH BIN — see SCBINS */
    /* `bnum` and `bsum`, NOT `bn` and `bsc`: the crossing's own baseline below
     * declares `let b = 0, bn = 0` in the scan block and `sc` is the ruler, so
     * either short name is shadowed the moment it is used. */
    const NB = SCBINS.length - 1, bacc = [], bcnt = [];
    const bnum = new Int32Array(NB), bsum = new Float64Array(NB);
    for (let k = 0; k < NB; k++) { bacc.push(new Float64Array(2 * T + 1)); bcnt.push(new Int32Array(2 * T + 1)); }
    for (let y = MRG + 2; y < H - MRG - 2; y++) {
      /* THE SCALE IS THE CROSSING'S OWN DEPTH'S, not the board's. Taken per
       * scanline because that is what a depth is on this projection. */
      const sc = ruler(y);
      if (sc < scMin) scMin = sc;
      if (sc > scMax) scMax = sc;
      /* PIXELS PER BOARD UNIT HERE: the depth correction times the budget. Only
       * `q` reaches the geometry below; `sc` stays the dimensionless ruler this
       * function has always reported, so scMin/scMax do not change meaning when
       * the budget does. At px = 1, q === sc to the bit. */
      const q = sc * px;
      let bi = 0; while (bi < NB - 1 && sc >= SCBINS[bi + 1]) bi++;
      /* the guard and the reach, in PIXELS, so they cover the same CELL span
       * the samples do. `round` and not `ceil`: at a ruler of 1 +/- one ulp,
       * ceil would step to 15/17 and silently change which crossings qualify
       * on the very board this is supposed to leave alone. */
      const G = Math.max(1, Math.round(T * q));
      const reach = Math.round((T + 1) * q) + 1;
      for (let x = MRG + 2; x < W - MRG - 2; x++) {
        const i = y * W + x;
        if (!pool[i] || pool[i + step]) continue;   // the pool's own boundary px
        if (VERT && (y - reach < 0 || y + reach >= H)) continue;
        if (!VERT && (x - reach < 0 || x + reach >= W)) continue;
        let good = true;
        for (let t = 1; t <= G; t++) {              // G clean stone px going out
          const p = i + step * t;
          if (p < 0 || p >= N || pool[p] || warm[p]) { good = false; break; }
        }
        if (!good) continue;
        for (let t = 0; t < G; t++) {               // G pool px going in
          const p = i - step * t;
          if (p < 0 || p >= N || !pool[p]) { good = false; break; }
        }
        if (!good) continue;
        let b = 0, bn = 0;                          // the crossing's OWN baseline
        for (let t = 10; t <= T; t++) {
          const v = sample(i, t * q, step);
          if (isNaN(v)) { bn = 0; break; }
          b += v; bn++;
        }
        if (!bn) continue;
        b /= bn;
        if (b <= 0) continue;
        n++; bnum[bi]++; bsum[bi] += sc;
        for (let k = -T; k <= T; k++) {
          const v = sample(i, (1 - k) * q, step);
          if (isNaN(v)) continue;
          acc[k + T] += v / b; cnt[k + T]++;
          bacc[bi][k + T] += v / b; bcnt[bi][k + T]++;
        }
      }
    }
    const prof = [];
    for (let k = 0; k <= 2 * T; k++) prof.push(cnt[k] ? acc[k] / cnt[k] : NaN);
    const bins = [];
    for (let k = 0; k < NB; k++) {
      if (!bnum[k]) continue;
      const pf = [];
      for (let j = 0; j <= 2 * T; j++) pf.push(bcnt[k][j] ? bacc[k][j] / bcnt[k][j] : NaN);
      let s = 0, c = 0;
      for (let t = 4; t <= T; t++) { const v = pf[t + T]; if (!isNaN(v)) { s += v; c++; } }
      bins.push({ lo: SCBINS[k], hi: SCBINS[k + 1], n: bnum[k], sc: bsum[k] / bnum[k],
                  contact: pf[1 + T] / (s / c), far: pf[0 + T] });
    }
    out[nm] = { n, prof, scMin, scMax, bins };
  }
  const at = (d, t) => out[d].prof[t + T];
  const plateau = (d) => { let s = 0, c = 0; for (let t = 4; t <= T; t++) { const v = at(d, t); if (!isNaN(v)) { s += v; c++; } } return s / c; };
  return {
    out, at, plateau, ruled: HAS_Y, px,
    contact: (d) => at(d, 1) / plateau(d),
    nearMin: () => { let m = Infinity; for (let t = -12; t <= -1; t++) { const v = at('NEAR', t); if (!isNaN(v) && v < m) m = v; } return m; },
  };
}
