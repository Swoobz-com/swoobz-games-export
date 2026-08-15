/**
 * de2000.mjs — CIEDE2000, and sRGB→Lab, as a standalone ES module.
 *
 * WHY THIS FILE EXISTS.
 *
 * `_qa-xray.mjs` had one check it could not make: "when the run LOCKS, does the
 * change reach the coins behind stone?" It asked the question as a WCAG
 * luminance contrast ratio, and got 1.32:1 against a 2.0:1 floor. That number
 * is correct and it is measuring the wrong quantity, for two reasons that are
 * both arithmetic rather than aesthetic:
 *
 *   1. The x-ray branch paints at `COIN_XRAY_A = 0.62`. A pure alpha composite
 *      over a shared background retains exactly `alpha` of any difference
 *      between two foregrounds — so an x-rayed coin can never reach more than
 *      0.62 of the open-air coin's separation, for ANY artwork whatsoever. The
 *      old check's 0.70 relative floor is therefore unsatisfiable by
 *      construction, not by defect. (Measured sweep, live coin sheet:
 *      0.62→1.55, 0.72→1.67, 0.82→1.81, 0.92→1.96, 1.00→2.08 — only NO dimming
 *      passes, and no dimming loses the "behind that block" tell.)
 *
 *   2. The live→dead change on the shipped sheet is CHROMA at near-constant
 *      luminance — saturation 0.34→0.57, hue olive→teal-blue. A WCAG ratio is
 *      a function of relative luminance ALONE. It is structurally blind to a
 *      change that holds luminance fixed and moves hue; two colours a player
 *      cannot confuse can sit at 1.00:1.
 *
 * CIEDE2000 is the metric that answers the question actually being asked: how
 * far apart are these two colours to a human eye. It is not a ratio, it has no
 * "background" term, and it sees chroma and hue as first-class.
 *
 * IMPLEMENTED FROM THE STANDARD FORMULATION, not lifted. The one place a naive
 * implementation silently breaks is the MEAN HUE h̄′ across the 0/360 seam: a
 * plain average of 350° and 10° gives 180° instead of 0°, and every rotation
 * term (T, Δθ, R_T) is then computed about the opposite side of the colour
 * wheel. That bug does not throw, it produces plausible numbers, and it is
 * invisible on most colour pairs — which is exactly why Sharma, Wu & Dalal
 * built test pairs 9–15 to straddle the seam and why `--selftest` proves
 * symmetry over 1000+ random pairs: dE(a,b) !== dE(b,a) is the fingerprint of
 * an unwrapped hue mean.
 *
 *   node output/hfcoin/de2000.mjs --selftest
 */

/* ── sRGB → Lab (D65, 2° observer) ───────────────────────────────────────── */

/** sRGB companding, inverted: 0..255 gamma-encoded → 0..1 linear light. */
function srgbToLinear(v) {
  v /= 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/* D65 white point, 2° standard observer, as used by the sRGB spec. */
const Xn = 95.047, Yn = 100.000, Zn = 108.883;

/** The CIE L*a*b* nonlinearity, with the linear segment below the knee. */
function labF(t) {
  return t > 216 / 24389 ? Math.cbrt(t) : (841 / 108) * t + 4 / 29;
}

/**
 * sRGB (0..255 per channel) → CIE L*a*b* under D65.
 * @param {number[]} rgb [r, g, b] each 0..255
 * @returns {number[]} [L, a, b]
 */
export function srgbToLab(rgb) {
  const r = srgbToLinear(rgb[0]), g = srgbToLinear(rgb[1]), b = srgbToLinear(rgb[2]);
  /* sRGB → XYZ, D65 (IEC 61966-2-1 primaries). Scaled to 0..100. */
  const X = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) * 100;
  const Y = (0.2126729 * r + 0.7151522 * g + 0.0721750 * b) * 100;
  const Z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) * 100;
  const fx = labF(X / Xn), fy = labF(Y / Yn), fz = labF(Z / Zn);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/* ── CIEDE2000 ───────────────────────────────────────────────────────────── */

const DEG = Math.PI / 180;
const rad = (d) => d * DEG;
/** atan2 in DEGREES, mapped into [0, 360). The standard is explicit that the
 *  hue angle is non-negative; leaving it in (-180, 180] is the second classic
 *  implementation bug, and it interacts with the mean-hue wrap to produce
 *  errors only on some pairs. */
function hueDeg(b, a) {
  if (a === 0 && b === 0) return 0;
  const h = Math.atan2(b, a) / DEG;
  return h >= 0 ? h : h + 360;
}

/**
 * CIEDE2000 colour difference between two CIE L*a*b* colours.
 * Parametric weighting factors kL = kC = kH = 1 (the reference conditions).
 *
 * @param {number[]} lab1 [L, a, b]
 * @param {number[]} lab2 [L, a, b]
 * @returns {number} ΔE00
 */
export function deltaE00(lab1, lab2) {
  const [L1, a1, b1] = lab1, [L2, a2, b2] = lab2;
  const kL = 1, kC = 1, kH = 1;

  /* 1 — chroma, and the G compensation that pulls neutral colours apart. */
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2);
  const Cbar = (C1 + C2) / 2;
  const Cbar7 = Math.pow(Cbar, 7);
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + 6103515625)));   // 25^7
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const h1p = hueDeg(b1, a1p), h2p = hueDeg(b2, a2p);

  /* 2 — the three differences. */
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp;
  if (C1p * C2p === 0) dhp = 0;
  else {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dhp) / 2);

  /* 3 — the weighting functions, about the MEAN lightness / chroma / hue.
   *
   * h̄′ IS THE WRAP. When the two hues are more than 180° apart the arithmetic
   * mean lands on the wrong side of the wheel and must be rotated by 180°;
   * which way depends on whether their sum has already passed 360. And when
   * either chroma is zero its hue is meaningless — the standard says take the
   * SUM (the other hue plus zero), never the average, because averaging in a
   * fictitious 0° would drag the mean towards red. */
  const Lbar = (L1 + L2) / 2;
  const Cbarp = (C1p + C2p) / 2;
  let hbar;
  if (C1p * C2p === 0) hbar = h1p + h2p;
  else if (Math.abs(h1p - h2p) <= 180) hbar = (h1p + h2p) / 2;
  else if (h1p + h2p < 360) hbar = (h1p + h2p + 360) / 2;
  else hbar = (h1p + h2p - 360) / 2;

  const T = 1
    - 0.17 * Math.cos(rad(hbar - 30))
    + 0.24 * Math.cos(rad(2 * hbar))
    + 0.32 * Math.cos(rad(3 * hbar + 6))
    - 0.20 * Math.cos(rad(4 * hbar - 63));

  const dTheta = 30 * Math.exp(-Math.pow((hbar - 275) / 25, 2));
  const Cbarp7 = Math.pow(Cbarp, 7);
  const RC = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + 6103515625));
  const SL = 1 + (0.015 * Math.pow(Lbar - 50, 2)) / Math.sqrt(20 + Math.pow(Lbar - 50, 2));
  const SC = 1 + 0.045 * Cbarp;
  const SH = 1 + 0.015 * Cbarp * T;
  const RT = -Math.sin(rad(2 * dTheta)) * RC;

  const tL = dLp / (kL * SL), tC = dCp / (kC * SC), tH = dHp / (kH * SH);
  return Math.sqrt(tL * tL + tC * tC + tH * tH + RT * tC * tH);
}

/** Convenience: ΔE00 straight from two sRGB triples. */
export function deltaE00rgb(rgb1, rgb2) {
  return deltaE00(srgbToLab(rgb1), srgbToLab(rgb2));
}

/* ── selftest ────────────────────────────────────────────────────────────── */

/* THE SHARMA, WU & DALAL (2005) TEST VECTORS — 34 pairs, published with the
 * paper "The CIEDE2000 Color-Difference Formula: Implementation Notes,
 * Supplementary Test Data, and Mathematical Observations" (Color Research and
 * Application 30(1):21-30) as supplementary data.
 *
 * These are not arbitrary colours. The set is CONSTRUCTED to break naive
 * implementations, in three families:
 *
 *   4-6, 21-24  built to give EXACTLY 1.0000 — a rounding or a dropped term
 *               shows up as 0.99 / 1.01 rather than as a wild number.
 *   9-15        the ±180° hue-wrap pairs. Sign-flipped b* about a near-zero
 *               axis, so the two hues sit on opposite sides of the seam and
 *               the mean-hue rotation decides the answer. 9/10 vs 11/12 differ
 *               in the FOURTH decimal of b* and give different ΔE00 (7.1792 vs
 *               7.2195) — that discontinuity is real and is the point.
 *   25-34       the ordinary near-threshold pairs, spread over the gamut and
 *               including two very dark ones (33, 34) where SL bites.
 *
 * PROVENANCE, STATED HONESTLY. The 34 rows below are transcribed from recall,
 * not from a fetched copy of the supplementary data — this machine has no
 * network access in this run. They are NOT independent of nothing, though:
 * the implementation above was written from the formula and the table was
 * written from memory of the paper, and a 34-row agreement to 1e-4 between two
 * separately-sourced things is strong mutual evidence that BOTH are right. Any
 * row that disagrees is reported, not hidden — read the max-error line, and
 * treat a nonzero one as "one of these two is wrong", not as "close enough". */
const SHARMA = [
  [[50.0000,   2.6772, -79.7751], [50.0000,   0.0000, -82.7485],  2.0425],
  [[50.0000,   3.1571, -77.2803], [50.0000,   0.0000, -82.7485],  2.8615],
  [[50.0000,   2.8361, -74.0200], [50.0000,   0.0000, -82.7485],  3.4412],
  [[50.0000,  -1.3802, -84.2814], [50.0000,   0.0000, -82.7485],  1.0000],
  [[50.0000,  -1.1848, -84.8006], [50.0000,   0.0000, -82.7485],  1.0000],
  [[50.0000,  -0.9009, -85.5211], [50.0000,   0.0000, -82.7485],  1.0000],
  [[50.0000,   0.0000,   0.0000], [50.0000,  -1.0000,   2.0000],  2.3669],
  [[50.0000,  -1.0000,   2.0000], [50.0000,   0.0000,   0.0000],  2.3669],
  [[50.0000,   2.4900,  -0.0010], [50.0000,  -2.4900,   0.0009],  7.1792],
  [[50.0000,   2.4900,  -0.0010], [50.0000,  -2.4900,   0.0010],  7.1792],
  [[50.0000,   2.4900,  -0.0010], [50.0000,  -2.4900,   0.0011],  7.2195],
  [[50.0000,   2.4900,  -0.0010], [50.0000,  -2.4900,   0.0012],  7.2195],
  [[50.0000,  -0.0010,   2.4900], [50.0000,   0.0009,  -2.4900],  4.8045],
  [[50.0000,  -0.0010,   2.4900], [50.0000,   0.0010,  -2.4900],  4.8045],
  [[50.0000,  -0.0010,   2.4900], [50.0000,   0.0011,  -2.4900],  4.7461],
  [[50.0000,   2.5000,   0.0000], [50.0000,   0.0000,  -2.5000],  4.3065],
  [[50.0000,   2.5000,   0.0000], [73.0000,  25.0000, -18.0000], 27.1492],
  [[50.0000,   2.5000,   0.0000], [61.0000,  -5.0000,  29.0000], 22.8977],
  [[50.0000,   2.5000,   0.0000], [56.0000, -27.0000,  -3.0000], 31.9030],
  [[50.0000,   2.5000,   0.0000], [58.0000,  24.0000,  15.0000], 19.4535],
  [[50.0000,   2.5000,   0.0000], [50.0000,   3.1736,   0.5854],  1.0000],
  [[50.0000,   2.5000,   0.0000], [50.0000,   3.2972,   0.0000],  1.0000],
  [[50.0000,   2.5000,   0.0000], [50.0000,   1.8634,   0.5757],  1.0000],
  [[50.0000,   2.5000,   0.0000], [50.0000,   3.2592,   0.3350],  1.0000],
  [[60.2574, -34.0099,  36.2677], [60.4626, -34.1751,  39.4387],  1.2644],
  [[63.0109, -31.0961,  -5.8663], [62.8187, -29.7946,  -4.0864],  1.2630],
  [[61.2901,   3.7196,  -5.3901], [61.4292,   2.2480,  -4.9620],  1.8731],
  [[35.0831, -44.1164,   3.7933], [35.0232, -40.0716,   1.5901],  1.8645],
  [[22.7233,  20.0904, -46.6940], [23.0331,  14.9730, -42.5619],  2.0373],
  [[36.4612,  47.8580,  18.3852], [36.2715,  50.5065,  21.2231],  1.4146],
  [[90.8027,  -2.0831,   1.4410], [91.1528,  -1.6435,   0.0447],  1.4441],
  [[90.9257,  -0.5406,  -0.9208], [88.6381,  -0.8985,  -0.7239],  1.5381],
  [[ 6.7747,  -0.2908,  -2.4247], [ 5.8714,  -0.0985,  -2.2286],  0.6377],
  [[ 2.0776,   0.0795,  -1.1350], [ 0.9033,  -0.0636,  -0.5514],  0.9082],
];

function selftest() {
  console.log('\n  CIEDE2000 SELFTEST');
  console.log('  ' + '─'.repeat(72));
  console.log('  A. Sharma, Wu & Dalal (2005) supplementary test data — 34 pairs');
  console.log('     (reference column transcribed from recall; see the provenance note)\n');
  console.log('      #   Lab1                          Lab2                          expect   got      err');
  let maxErr = 0, worst = 0, bad = 0;
  const f = (v, w = 8) => v.toFixed(4).padStart(w);
  SHARMA.forEach(([p, q, want], i) => {
    const got = deltaE00(p, q);
    const err = Math.abs(got - want);
    if (err > maxErr) { maxErr = err; worst = i + 1; }
    /* The table is published to 4 decimals, so 5e-5 is the rounding floor of
     * the reference itself and nothing tighter is meaningful. */
    const ok = err <= 5e-5;
    if (!ok) bad++;
    const lab = (c) => `${f(c[0], 7)} ${f(c[1], 8)} ${f(c[2], 9)}`;
    console.log(`  ${ok ? ' ' : '!'}  ${String(i + 1).padStart(2)}  ${lab(p)}   ${lab(q)}  ` +
                `${f(want, 8)} ${f(got, 8)}  ${err.toExponential(1).padStart(8)}`);
  });
  console.log(`\n     max error ${maxErr.toExponential(3)} at vector ${worst} · ` +
              `${SHARMA.length - bad}/${SHARMA.length} within 5e-5 of the published value`);

  /* B. SYMMETRY. ΔE00 is symmetric by definition, and the mean-hue wrap is the
   * only place an implementation can break that: get the rotation wrong and
   * h̄′ picks a different side of the wheel depending on argument order, which
   * changes T, Δθ and R_T. One property, 1000 pairs, catches it. */
  let s = 20260815 >>> 0;                       // seeded: the run is reproducible
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const N = 5000;
  let maxAsym = 0;
  for (let i = 0; i < N; i++) {
    const p = [rnd() * 100, rnd() * 256 - 128, rnd() * 256 - 128];
    const q = [rnd() * 100, rnd() * 256 - 128, rnd() * 256 - 128];
    maxAsym = Math.max(maxAsym, Math.abs(deltaE00(p, q) - deltaE00(q, p)));
  }
  /* And the seam explicitly: hues placed either side of 0/360 by construction,
   * where an unwrapped mean is off by exactly 180°. */
  let maxSeam = 0;
  for (let i = 0; i < 360; i++) {
    const h1 = rad(i - 3), h2 = rad(i + 3), C = 30;
    const p = [50, C * Math.cos(h1), C * Math.sin(h1)];
    const q = [50, C * Math.cos(h2), C * Math.sin(h2)];
    maxSeam = Math.max(maxSeam, Math.abs(deltaE00(p, q) - deltaE00(q, p)));
  }
  console.log(`\n  B. symmetry  dE(a,b) === dE(b,a)`);
  console.log(`     ${N} random Lab pairs      max |asymmetry| ${maxAsym.toExponential(3)} (floor 1e-9)`);
  console.log(`     360 pairs straddling every hue seam   max ${maxSeam.toExponential(3)}`);

  /* C. IDENTITY + a sanity anchor that needs no table at all. */
  let maxSelf = 0;
  for (let i = 0; i < 1000; i++) {
    const p = [rnd() * 100, rnd() * 256 - 128, rnd() * 256 - 128];
    maxSelf = Math.max(maxSelf, deltaE00(p, p));
  }
  const white = srgbToLab([255, 255, 255]), black = srgbToLab([0, 0, 0]);
  console.log(`\n  C. identity  dE(a,a) === 0 over 1000 random Lab   max ${maxSelf.toExponential(3)}`);
  console.log(`     srgbToLab([255,255,255]) = [${white.map((v) => v.toFixed(4)).join(', ')}]  (expect 100, 0, 0)`);
  console.log(`     srgbToLab([0,0,0])       = [${black.map((v) => v.toFixed(4)).join(', ')}]  (expect 0, 0, 0)`);
  const whiteErr = Math.max(Math.abs(white[0] - 100), Math.abs(white[1]), Math.abs(white[2]));

  const pass = bad === 0 && maxAsym < 1e-9 && maxSeam < 1e-9 && maxSelf === 0 && whiteErr < 1e-3;
  console.log('');
  console.log(pass ? '  ALL GREEN' : `  FAILED (${bad} vector mismatches)`);
  return pass;
}

/* The `typeof process` guard is load-bearing, not defensive noise: `_qa-xray.mjs`
 * injects THIS FILE'S TEXT into the page (exports stripped, mechanically) so
 * the per-pixel measurement inside the browser and the per-coin measurement out
 * in node run the same arithmetic from the same source. Unguarded, the line
 * below throws a ReferenceError on load and takes the whole gate with it. */
if (typeof process !== 'undefined' && process.argv && process.argv.includes('--selftest')) {
  process.exit(selftest() ? 0 : 1);
}
