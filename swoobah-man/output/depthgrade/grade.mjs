/* grade.mjs — JOB 2'S TRANSFER FUNCTION. ROW INDEX IN, GRADE OUT.
 *
 * NOT WIRED INTO THE GAME. Nothing imports this yet, by design: Job 2's
 * implementation half runs separately and collides on js/game.js with another
 * agent. This file is the thing that half consumes, plus a self-test of the bounds
 * it has to honour.
 *
 *   node output/depthgrade/grade.mjs        prints the table and runs the bounds
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * READ THIS BEFORE IMPLEMENTING ANY OF IT
 * ─────────────────────────────────────────────────────────────────────────────
 * The measurement that produced these constants is output/depthgrade/DEPTHGRADE.txt
 * and its headline is that THE BRIEF'S LUMINANCE CLAUSE IS AIMED AT THE WRONG
 * CHANNEL. On the reference:
 *
 *     stone luminance vs depth      rho  0.026   p 0.635   R^2 0.0007   (nothing)
 *     stone luminance vs RADIUS     rho -0.412   p 0.0005  R^2 0.170
 *     WARMTH        vs depth        rho -0.356   p 0.0005  R^2 0.126
 *
 * So `gain` below is nearly a no-op and is kept only because the brief names it;
 * `warm` is the channel that actually carries the reference's depth. An
 * implementation that ships `gain` and skips `warm` will have moved the number
 * this round says does not move and left the one that does.
 *
 * Every constant here was FITTED TO THE RESIDUAL — the reference's per-depth
 * profile DIVIDED BY ours — so the grade transports only the difference and never
 * the reference's exposure. The form is one-parameter and log-linear in d, which
 * makes `value at d = 1 is exactly 1` a property of the FORM, not of the fit: that
 * is what makes B6 ("near rows change least") a bound rather than an intention.
 * ─────────────────────────────────────────────────────────────────────────────
 */

/* ══ THE CONSTANTS — every one of them, and where it came from ═══════════════
 * Measured 2026-08-18 against repo HEAD aa4199ee on branch
 * swoobah/mobile-p0-and-mote-discipline, js/game.js blob recorded at the top of
 * DEPTHGRADE.txt. Re-derive by re-running output/depthgrade/depth.mjs. */
export const K = {
  /* the luminance residual. GF is the multiplier at the FAR edge (d = 0).
   * 0.9566 = a 4.3% dim, fit rms 0.068 ln over 6 bins. It is small because the
   * reference has no depth-luminance grade; what this actually corrects is OUR
   * OWN trend (rho -0.211, p 0.0005: our near stones are darker than our far ones,
   * which the reference's are not). */
  GF: 0.9566,
  G_MIN: 0.90,        // the clamp of B8. The ONLY scalar allowed to move if a gate tips.

  /* saturation. SF > 1 by 1.5% at the far edge, i.e. indistinguishable from none;
   * B4 was already GREEN today at 0.0655 against a bar of 0.1398 ln. Kept at its
   * fitted value so the function is complete, and expected to do nothing. */
  SF: 1.0152,
  S_MIN: 0.90,

  /* THE ONE THAT MATTERS. Warmth = linear r-chromaticity over b-chromaticity.
   * The reference runs 2.75 at its far edge to 1.71 at its near one (1.60x);
   * ours runs 1.59 to 1.40 (1.14x). WF is the residual: how much warmer our FAR
   * edge has to become, relative to our near edge, to land on the reference's
   * profile. Fit rms is printed by depth.mjs beside it. */
  WF: 1.1788,         // fit rms 0.1043 ln, worst 0.1731 ln — SEE THE WARNING BELOW
  W_MAX: 1.40,        // clamp: no row may be pushed warmer than this factor

  /* THE MEASURED PROFILE ITSELF, because the one-parameter fit does NOT describe
   * it well and pretending otherwise is how a grade lands in the wrong place. The
   * reference's warmth*, far to near, is
   *      1.502  1.103  1.062  0.938  0.918  0.938
   * i.e. the effect is CONCENTRATED IN THE FAR BIN — bin 1 sits 36% above bin 2
   * and bins 2..6 are nearly flat. WF^(1-d) spreads that over the whole board and
   * carries a 0.10 ln residual for it. Two honest options for the implementation,
   * and the choice is Tim's:
   *   (a) ship WF as the smooth ramp above — under-warms the far edge, over-warms
   *       the middle, and is the form this round pre-registered;
   *   (b) ship WARM_TABLE below as a lookup on d, which reproduces the profile
   *       exactly and admits it is a curve, not a ramp.
   * BEFORE PICKING (b): bin 1 is also the bin against the far ROI boundary, where
   * the board's outer rim and the cave behind it are closest. This round did NOT
   * separate "the far rows are warmer" from "the board's far RIM is warmer", and
   * a lookup would bake in whichever it is. That separation is one more ROI split
   * and is not done here. */
  WARM_TABLE: [1.502, 1.103, 1.062, 0.938, 0.918, 0.938],   // ref warmth*, far -> near
  OURS_TABLE: [1.087, 1.045, 1.004, 0.996, 0.981, 0.954],   // ours warmth*, far -> near

  /* blur. NO VERDICT: the acutance statistic's inserted-blur control (C-RED-4)
   * moved 7.9% / 6.5% against the pre-registered 10%, so M4 produced no verdict
   * and BF IS DELIBERATELY ZERO. The measurement did find our board sharper than
   * the reference at every depth (Ra 0.76 0.79 0.75 0.86 0.86 0.91) but with NO
   * depth order — a flat offset, not a blur-with-distance. A depth-graded blur is
   * therefore NOT supported by anything this round measured. Do not set BF from
   * the Ra numbers; they say "sharper everywhere", which is a different job. */
  BF: 0.0,

  /* the dot-core floor of B7. Dot cores today: ours run 0.36..0.48 linear Y at
   * 26..33x the local stone. A dot may lose brightness only more slowly than the
   * stone it sits on. */
  DOT_FLOOR: 0.85,

  /* the near-rows-change-least bound of B6 */
  NEAR_D: 0.85,
  NEAR_TOL: 0.02,
};

/** option (b): the reference's own warmth profile as a lookup on d, expressed as
 *  the RESIDUAL over ours so it transports only the difference — the same rule the
 *  fitted constants follow. Linear in d between bin centres, 1.0 pinned at d = 1. */
export function warmTable(d) {
  const n = K.WARM_TABLE.length;
  const res = K.WARM_TABLE.map((v, i) => v / K.OURS_TABLE[i]);
  const scale = res[n - 1];                       // pin the near end to exactly 1
  const r = res.map((v) => v / scale);
  const x = Math.max(0, Math.min(1, d)) * n - 0.5;
  if (x <= 0) return r[0];
  if (x >= n - 1) return r[n - 1];
  const i = Math.floor(x), t = x - i;
  return r[i] + (r[i + 1] - r[i]) * t;
}

/* ══ THE DEPTH COORDINATE ════════════════════════════════════════════════════
 * d = ( ln w(row) - ln w(farRow) ) / ( ln w(nearRow) - ln w(farRow) ),
 * w = the projected COLUMN WIDTH of that row. Ruler-free: it is a ratio of two
 * lengths in the same image, so no px-per-tile enters — which is the whole reason
 * it could be measured on a reference photograph whose tile size is NOT
 * recoverable (output/stones/STONES.txt C0/C0b).
 *
 * In the engine this is free and exact:
 *     w(row) = povX(1, row + 0.5) - povX(0, row + 0.5)
 * and farRow / nearRow are the first and last rows on screen. Pass those three.
 *
 * DO NOT substitute the row INDEX for d. Row index is linear; d is log-scale, and
 * on the board measured here the two differ by up to 0.15 in the middle of the
 * frame. DO NOT substitute a pitch-based depth either: the same measurement found
 * |d_width - d_pitch| up to 0.16 on both subjects, because neither projection is
 * a pinhole. The constants above are fitted in the WIDTH coordinate. */
export function depthOfRow(row, widthOfRow, farRow, nearRow) {
  const a = Math.log(widthOfRow(farRow)), b = Math.log(widthOfRow(nearRow));
  if (!(Math.abs(b - a) > 1e-9)) return 1;               // a flat camera: no depth
  const t = (Math.log(widthOfRow(row)) - a) / (b - a);
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

/* ══ THE TRANSFER FUNCTION ═══════════════════════════════════════════════════ */
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * @param {number} d   normalised log-width depth, 0 at the far row, 1 at the near
 * @param {number} [cellPx] the row's projected column width in px — only needed
 *                          if BF is ever taken off zero, since blur is the one
 *                          term with a length in it
 * @returns {{gain:number, sat:number, warm:number, blurPx:number, dotGain:number}}
 */
export function grade(d, cellPx = 0) {
  const u = 1 - clamp(d, 0, 1);                 // 0 at the near row, 1 at the far
  const gain = clamp(Math.pow(K.GF, u), K.G_MIN, 1);
  const sat = clamp(Math.pow(K.SF, u), K.S_MIN, Math.max(1, K.SF));
  const warm = clamp(Math.pow(K.WF, u), 1 / K.W_MAX, K.W_MAX);
  return { gain, sat, warm, blurPx: K.BF * u * cellPx, dotGain: Math.max(gain, K.DOT_FLOOR) };
}

/** the whole grade for a row, which is the signature the implementation wants */
export function gradeRow(row, widthOfRow, farRow, nearRow) {
  const d = depthOfRow(row, widthOfRow, farRow, nearRow);
  return { d, ...grade(d, widthOfRow(row)) };
}

/* ══ HOW `warm` IS APPLIED, stated so it cannot be guessed wrong ══════════════
 * `warm` is a RATIO of r-chromaticity to b-chromaticity, so it is applied as an
 * opposed scaling of the linear R and B channels — and then the triple is
 * renormalised so LUMINANCE IS UNCHANGED. That is what keeps the warmth term
 * orthogonal to the gain term; without the renormalisation the two channels fight
 * and neither lands on its own target. G is left alone because it carries 0.7152
 * of Y and moving it makes the renormalisation do all the work. */
export function applyWarm(lr, lg, lb, warm) {
  const k = Math.sqrt(warm);
  const Y0 = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  let r = lr * k, b = lb / k;
  const Y1 = 0.2126 * r + 0.7152 * lg + 0.0722 * b;
  const s = Y1 > 1e-9 ? Y0 / Y1 : 1;
  return [r * s, lg * s, b * s];
}

/** the whole per-pixel operator, for reference. STONE ONLY: dots take dotGain and
 *  no warmth (a bead is a light source, not a lit surface), and lava is untouched
 *  — a depth grade over fire would dim the thing the board reads its depth from. */
export function applyToStone(lr, lg, lb, g) {
  const [r, gg, b] = applyWarm(lr, lg, lb, g.warm);       // hue, luminance-preserving
  const Y = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
  const mix = (c) => Y + (c - Y) * g.sat;                 // saturation about own luma
  return [mix(r) * g.gain, mix(gg) * g.gain, mix(b) * g.gain];   // then luminance
}

/* ══ THE BOUNDS, AS A SELF-TEST ══════════════════════════════════════════════
 * B6 is stated as a BOUND on this function, not as an intention, so it is
 * checkable without rendering anything. Run this file to check it. */
export function checkBounds() {
  const fails = [];
  let prev = null;
  for (let i = 0; i <= 100; i++) {
    const d = i / 100, g = grade(d, 50);
    if (d >= K.NEAR_D && Math.abs(g.gain - 1) > K.NEAR_TOL)
      fails.push(`B6 near-rows: |gain(${d.toFixed(2)}) - 1| = ${Math.abs(g.gain - 1).toFixed(4)} > ${K.NEAR_TOL}`);
    if (d >= K.NEAR_D && Math.abs(g.warm - 1) > 0.05)
      fails.push(`B6 near-rows: |warm(${d.toFixed(2)}) - 1| = ${Math.abs(g.warm - 1).toFixed(4)} > 0.05`);
    if (prev !== null && g.gain < prev.gain - 1e-12)
      fails.push(`B6 monotone: gain fell from d ${(d - 0.01).toFixed(2)} to ${d.toFixed(2)}`);
    if (g.gain < K.G_MIN - 1e-12 || g.gain > 1 + 1e-12)
      fails.push(`B6 range: gain(${d.toFixed(2)}) = ${g.gain.toFixed(4)} outside [${K.G_MIN}, 1]`);
    if (g.dotGain < K.DOT_FLOOR - 1e-12)
      fails.push(`B7 dot floor: dotGain(${d.toFixed(2)}) = ${g.dotGain.toFixed(4)} < ${K.DOT_FLOOR}`);
    if (g.blurPx < 0) fails.push('blur negative');
    prev = g;
  }
  const one = grade(1, 50);
  if (Math.abs(one.gain - 1) > 1e-12 || Math.abs(one.warm - 1) > 1e-12 || one.blurPx !== 0)
    fails.push('the near row is not the identity, which the log-linear form should force');
  /* the luminance-preservation property of applyWarm */
  for (const [r, g2, b] of [[0.02, 0.012, 0.006], [0.10, 0.05, 0.02], [0.004, 0.004, 0.005]]) {
    const Y0 = 0.2126 * r + 0.7152 * g2 + 0.0722 * b;
    const [r1, g1, b1] = applyWarm(r, g2, b, 1.234);
    const Y1 = 0.2126 * r1 + 0.7152 * g1 + 0.0722 * b1;
    if (Math.abs(Y1 / Y0 - 1) > 1e-9) fails.push(`applyWarm changed luminance by ${(Y1 / Y0 - 1).toExponential(2)}`);
  }
  return fails;
}

/* ══ MUST-FAIL CONTROL FOR THIS FILE ═════════════════════════════════════════
 * A bounds check that nothing can fail is not a check. This mutates the constants
 * to a grade that VIOLATES B6 and B7 and requires checkBounds to catch it. */
export function checkBoundsControl() {
  const save = { GF: K.GF, WF: K.WF, DOT_FLOOR: K.DOT_FLOOR, G_MIN: K.G_MIN };
  K.GF = 0.55; K.WF = 2.20; K.DOT_FLOOR = 0.0; K.G_MIN = 0.0;   // a grade nobody should ship
  const caught = checkBounds();
  Object.assign(K, save);
  return caught;
}

/* `file://${argv[1]}` does NOT equal import.meta.url on Windows (three slashes and
 * a drive letter), so this guard is written with the URL machinery instead of
 * string arithmetic. Written as a comparison that silently fails, this file ran to
 * exit 0 and printed nothing — the signature of house learning (1). */
if (import.meta.url === new URL(`file://${process.argv[1]}`, 'file:///').href ||
    import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').replace(/^[A-Za-z]:/, (m) => m))) {
  console.log('JOB 2 TRANSFER FUNCTION — row index in, grade out');
  console.log('='.repeat(72));
  console.log(`  GF ${K.GF}   SF ${K.SF}   WF ${K.WF}   BF ${K.BF} (no verdict, deliberately zero)`);
  console.log(`  clamps: G_MIN ${K.G_MIN}  S_MIN ${K.S_MIN}  W_MAX ${K.W_MAX}  DOT_FLOOR ${K.DOT_FLOOR}`);
  console.log('');
  console.log('     d     gain      sat      warm    blurPx   dotGain');
  for (let i = 0; i <= 10; i++) {
    const d = i / 10, g = grade(d, 50);
    console.log(`  ${d.toFixed(2)}   ${g.gain.toFixed(4)}   ${g.sat.toFixed(4)}   ${g.warm.toFixed(4)}   ${g.blurPx.toFixed(3)}    ${g.dotGain.toFixed(4)}`);
  }
  console.log('');
  const f1 = checkBounds();
  console.log(`  BOUNDS (B6 / B7 / identity at d=1 / luminance-preserving warm): ${f1.length ? 'FAIL' : 'PASS'}`);
  for (const s of f1) console.log(`    ${s}`);
  const c = checkBoundsControl();
  console.log(`  MUST-FAIL CONTROL — the same check on GF 0.55 / WF 2.20 / no floor:`);
  console.log(`    ${c.length} violations caught${c.length ? ' -> the check CAN fail' : ' -> THE CHECK IS BLIND'}`);
  for (const s of c.slice(0, 4)) console.log(`      ${s}`);
  process.exit(f1.length === 0 && c.length > 0 ? 0 : 1);
}
