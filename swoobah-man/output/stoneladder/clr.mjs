/* clr.mjs — THE COLOUR CLASSIFIER, COPIED VERBATIM FROM output/colour/colour.mjs.
 *
 * WHY COPIED AND NOT IMPORTED, and it is the same reason facemat/build/seamarm.mjs
 * gives for facemat.mjs:83-155: `colour.mjs` is a top-level SCRIPT. Importing it
 * serves the repo, launches Chrome, re-grabs both subjects and REWRITES
 * output/colour/COLOUR.{txt,json} — a published record of a different round that
 * this round has no business overwriting. There is no importable seam.
 *
 * WHAT IS COPIED, line for line, from output/colour/colour.mjs:
 *    :65-68    Lstar / Yof / signedHue / rchroma
 *    :70-84    channels()
 *    :435-474  classifyImg() / finish() / tops()   (the three-stage class rule)
 * NOTHING IS ADDED AND NOTHING IS PARAMETERISED DIFFERENTLY. The four thresholds
 * are arguments here instead of module-level consts for exactly one reason, and
 * it is a discipline reason rather than a convenience one: colour.mjs computes
 * them by JOINT Otsu over its two subjects, so re-deriving them per ARM would
 * give five arms five different measuring sticks — the same defect class as the
 * seam instrument re-picking its depth bin. This round PINS them to the published
 * values (output/colour/COLOUR.json thresholds, CITED) and proves the pin by
 * reproducing COLOUR.txt's own dark-mortar share on COLOUR.txt's own subject.
 */
import { lumB, hsv, isLavaPx } from '../tilemock2/lib2.mjs';
import { cc } from '../tilemock2/metric.mjs';

/* colour.mjs:47-50, the two constants classifyImg reads */
export const DOT_MAXSIZE = 400;                 // jlib.mjs:97
export const CAUSTIC_Q = 0.25;                  // PREREG:88
export const HUE_LO = 0, HUE_HI = 60;           // lib2.mjs:98

/* ── colour.mjs:65-68 ──────────────────────────────────────────────────── */
export const Lstar = (Y) => (Y <= 216 / 24389 ? Y * 24389 / 27 : 116 * Math.cbrt(Y) - 16);
export const Yof = (L) => Math.pow((L + 16) / 116, 3);
const signedHue = (h) => (h > 180 ? h - 360 : h);
const s2l = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const rchroma = (r, g, b) => { const lr = s2l(r), lg = s2l(g), lb = s2l(b); const t = lr + lg + lb; return t > 1e-9 ? lr / t : 0; };

/* ── colour.mjs:70-84 ──────────────────────────────────────────────────── */
export function channels(img) {
  const n = img.w * img.h;
  const Y = new Float64Array(n), L = new Float64Array(n), S = new Float64Array(n),
        H = new Float64Array(n), RC = new Float64Array(n);
  const warm = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4, r = img.d[o], g = img.d[o + 1], b = img.d[o + 2];
    const t = hsv(r, g, b);
    Y[i] = lumB(r, g, b); L[i] = Lstar(Y[i]); S[i] = t.s; H[i] = signedHue(t.h);
    RC[i] = rchroma(r, g, b);
    warm[i] = isLavaPx(r, g, b) ? 1 : 0;
  }
  return { Y, L, S, H, RC, warm, n };
}

/* ── colour.mjs:441-457 ────────────────────────────────────────────────── */
export function classifyImg(CH, w, h, base, T_L, T_S) {
  const lava = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++)
    lava[i] = (base[i] && CH.L[i] >= T_L && CH.S[i] >= T_S && CH.H[i] >= HUE_LO && CH.H[i] <= HUE_HI) ? 1 : 0;
  const { lab, sizes } = cc(lava, w, h);
  const molten = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (lava[i] && sizes[lab[i]] > DOT_MAXSIZE) molten[i] = 1;
  const ys = [];
  for (let i = 0; i < w * h; i++) if (molten[i]) ys.push(CH.Y[i]);
  ys.sort((a, b) => a - b);
  const cut = ys.length ? ys[Math.round((1 - CAUSTIC_Q) * (ys.length - 1))] : Infinity;
  const caust = new Uint8Array(w * h), body = new Uint8Array(w * h), cand = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (molten[i]) { if (CH.Y[i] >= cut) caust[i] = 1; else body[i] = 1; }
    else if (base[i] && CH.S[i] >= T_S && CH.H[i] >= HUE_LO && CH.H[i] <= HUE_HI) cand[i] = 1;
  }
  return { lava, molten, caust, body, cand, causticCut: cut };
}

/* ── colour.mjs:462-474 ────────────────────────────────────────────────── */
export function finish(CH, w, h, base, A, T_Lcrack) {
  const crack = new Uint8Array(w * h), stone = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!base[i] || A.molten[i]) continue;
    if (A.cand[i] && CH.L[i] >= T_Lcrack) crack[i] = 1; else stone[i] = 1;
  }
  return { crack, stone };
}
export function tops(CH, w, h, F, T_Ltop) {
  const top = new Uint8Array(w * h), face = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (F.stone[i]) { if (CH.L[i] >= T_Ltop) top[i] = 1; else face[i] = 1; }
  return { top, face };
}

/* ── colour.mjs:117-127 summarise, reduced to the two order statistics this
 *    round reports. Same percentile convention (nearest-rank on the sorted
 *    array) as dflib.mjs:143 quant, which is what COLOUR.txt's p05 used. */
export function pctl(vals, mask, qs) {
  const a = [];
  for (let i = 0; i < vals.length; i++) if (mask[i]) a.push(vals[i]);
  a.sort((x, y) => x - y);
  const out = {};
  for (const q of qs) out[q] = a.length ? a[Math.min(a.length - 1, Math.max(0, Math.round(q * (a.length - 1))))] : NaN;
  out.n = a.length;
  return out;
}
