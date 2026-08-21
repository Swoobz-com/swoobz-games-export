/* sscontrol.mjs — PREREG STEP 3. THE SYNTHETIC GROUND TRUTH, WITHOUT WHICH
 * NOTHING IN THIS ROUND COUNTS.
 *
 * §4.0b's charge is that the one surviving size lead runs on "an instrument no
 * bar is written on and WHICH HAS NO SYNTHETIC GROUND-TRUTH CONTROL YET". This
 * file is that control. It renders cobble fields whose stone size is KNOWN
 * because it was authored, at each subject's OWN MEASURED px/cell, and asks the
 * two detectors in ssdet.mjs to recover it.
 *
 *   PASS   recovered stones-per-cell within 15% of truth at EVERY size, and
 *          MONOTONE in truth
 *   FAIL   anything else — and on FAIL this round reports NO SIZE NUMBER.
 *
 * ⚠ THE POLES BRACKET THE ANSWER, WHICH PREREG:94-100 REQUIRES AND WHICH THE
 * ORCHESTRATOR'S PREVIOUS PREREG GOT WRONG. The lattice spacings run
 * 0.12 .. 1.30 cells, a 10.8x range:
 *     0.12  FINER than our board (COB_S = 0.286, js/game.js:2808)
 *     1.30  COARSER than anything the reference can plausibly be — one stone
 *           wider than a whole cell
 * so both subjects sit strictly INSIDE the control's range and neither is being
 * extrapolated to.
 *
 * ⚠ AND IT IS RUN IN TWO SHADING STYLES, because the two subjects do not shade
 * a stone the same way and an instrument validated on one style is not
 * validated on the other:
 *   REFLIKE   flat slab body, seams are BRIGHT lava cracks  (the reference)
 *   OURSLIKE  lit crown + broad dark lower-body shadow + dark grout, 30% of
 *             seams glowing (the board: COB_BEV / COB_AO_* / COB_GROUT /
 *             CRACK_LIT, js/game.js:2808-2895)
 * The gap between the two columns IS the style bias, and it is reported as a
 * number rather than assumed away.
 *
 * Deterministic: one xorshift seeded per panel, no Math.random anywhere.
 */
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { detectA, detectB2, K, med, qnt } from './ssdet.mjs';
import { HERE, writePng, f } from './sslib.mjs';

const SIZES = [0.12, 0.16, 0.22, 0.32, 0.48, 0.72, 1.00, 1.30];   // cells between stone centres
const PPCS = [{ n: 'REFppc24', v: 24.0 }, { n: 'OURSppc52', v: 52.0 }];
const STYLES = ['REFLIKE', 'OURSLIKE'];
const BANDS = [{ n: 'B1.84', w: 1.84 }, { n: 'B2.36', w: 2.36 }, { n: 'B6.00', w: 6.00 }];
const HCELLS = 9;

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

/** Render a jittered-lattice cobble field. Returns {Y,w,h,ppc,truth}. */
function render(L, ppc, style, wCells, seed) {
  const w = Math.round(wCells * ppc), h = Math.round(HCELLS * ppc);
  const R = rng(seed);
  const nx = Math.ceil(wCells / L) + 4, ny = Math.ceil(HCELLS / L) + 4;
  const sx = new Float64Array(nx * ny), sy = new Float64Array(nx * ny), sv = new Float64Array(nx * ny), sg = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    sx[k] = (i - 2 + 0.5 + (R() - 0.5) * 0.8) * L;      // COB_JIT 0.40 -> +/-0.4 cell of L
    sy[k] = (j - 2 + 0.5 + (R() - 0.5) * 0.8) * L;
    sv[k] = 1 + (R() - 0.5) * 0.30;                      // per-stone value jitter
    sg[k] = R() < 0.30 ? 1 : 0;                          // this seam glows (CRACK_LIT analogue)
  }
  /* ── ITER 3: THE SEAM WIDTH SCALES WITH THE STONE, capped.
   * Iter 1/2 used a FIXED 0.035-cell seam at every size. At L = 0.12 that makes
   * the seam 58% of the transect — a bright field with dark specks in it, which
   * is not a cobble field and is not what either subject looks like. Real seams
   * are proportional: our grout is COB_GROUT 0.062 half-width (js/game.js:2812)
   * = 0.124 cells full, on a COB_S 0.286 stone, i.e. 43% of the spacing; the
   * reference's cracks are visibly a smaller fraction of a much bigger slab.
   * 0.30*L capped at 0.09 cells spans both. The cap is what keeps the coarsest
   * panel from being an unrealistically thick mortar. */
  const BODY = 0.0200, HOT = 0.40, SEAMW = Math.min(0.09, 0.30 * L);   // linear luminance, cells
  const Y = new Float64Array(w * h);
  const SS = 2;   /* ITER 6: 2x2 SUPERSAMPLE. Point-sampling made a seam thinner
                   * than one pixel simply VANISH at the finest lattice, so the
                   * control was failing the detector for a defect in the
                   * control's own renderer. */
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      let acc = 0;
      for (let oy = 0; oy < SS; oy++) for (let ox = 0; ox < SS; ox++) {
      const u = (px + (ox + 0.5) / SS) / ppc, v = (py + (oy + 0.5) / SS) / ppc;
      /* nearest and second-nearest site */
      const ci = Math.floor(u / L) + 2, cj = Math.floor(v / L) + 2;
      let d1 = 1e9, d2 = 1e9, k1 = -1, k2 = -1;
      for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
        if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
        const k = j * nx + i, d = Math.hypot(u - sx[k], v - sy[k]);
        if (d < d1) { d2 = d1; k2 = k1; d1 = d; k1 = k; } else if (d < d2) { d2 = d; k2 = k; }
      }
      const gap = d2 - d1;                                // 0 on the Voronoi midline
      let y;
      if (style === 'REFLIKE') {
        y = BODY * sv[k1];
        if (gap < SEAMW) { const t = 1 - gap / SEAMW; y = y * (1 - t) + HOT * t * t; }
      } else {
        /* lit crown + broad lower-body shadow, in units of the stone's own size */
        const dy = (v - sy[k1]) / L;
        const crown = 1 + 0.55 * Math.max(0, 1 - d1 / (0.55 * L));
        const ao = 1 - 0.60 * Math.min(1, Math.max(0, (dy + 0.15) / 0.55));
        y = BODY * sv[k1] * crown * ao;
        if (gap < SEAMW) {
          const t = 1 - gap / SEAMW;
          const kk = k1 < k2 ? k1 : k2;
          y = sg[kk] ? y * (1 - t) + HOT * t * t : y * (1 - 0.75 * t);
        }
      }
      acc += y;
      }
      Y[py * w + px] = Math.max(1e-6, acc / (SS * SS) * (1 + (R() - 0.5) * 0.06));
    }
  }
  return { Y, w, h, ppc, truthPerCell: 1 / L, L, wCells };
}

/* ── score one panel with BOTH detectors ─────────────────────────────────── */
function score(P) {
  const N = Math.round(P.wCells * (1 - 2 * K.TRIM) / K.SAMP);
  const x0 = P.wCells * K.TRIM * P.ppc, wpx = P.wCells * (1 - 2 * K.TRIM) * P.ppc;
  const A = [], B = [];
  for (let py = 2; py < P.h - 2; py += 3) {
    const prof = [];
    for (let i = 0; i < N; i++) {
      const x = x0 + (i + 0.5) / N * wpx;
      const xi = Math.min(P.w - 2, Math.max(0, Math.floor(x))), fx = x - xi;
      prof.push(P.Y[py * P.w + xi] * (1 - fx) + P.Y[py * P.w + xi + 1] * fx);
    }
    A.push(detectA(prof, P.wCells * (1 - 2 * K.TRIM), P.ppc).perCell);
    const b2 = detectB2(prof, P.wCells * (1 - 2 * K.TRIM), P.ppc);
    if (b2) B.push(b2.perCell);
  }
  return { A: med(A), Alo: qnt(A, 0.25), Ahi: qnt(A, 0.75), nA: A.length,
           B: med(B), Blo: qnt(B, 0.25), Bhi: qnt(B, 0.75), nB: B.length, C: NaN, nComp: B.length, nInner: 0 };
}

const lines = []; const say = (s = '') => { lines.push(s); console.log(s); };
const J = { K: { ...K }, sizes: SIZES, panels: [] };

say('SYNTHETIC GROUND TRUTH — PREREG STEP 3');
say('======================================================================================');
say('stones per cell. TRUTH is 1/L and is authored, not inferred.');
say('');
for (const st of STYLES) for (const pp of PPCS) for (const bd of BANDS) {
  say(`--- style ${st}   px/cell ${pp.v}   band ${bd.w} cells --------------------------------`);
  say('     L cells    TRUTH/cell    A: alternation  err      B: acf half-lag  err     nT');
  let prevA = -1, prevB = -1, prevC = -1, monoA = true, monoB = true, monoC = true, worstA = 0, worstB = 0, worstC = 0;
  for (let si = 0; si < SIZES.length; si++) {
    const L = SIZES[si];
    const P = render(L, pp.v, st, bd.w, 1234567 + si * 7919 + pp.v * 31 + (st === 'REFLIKE' ? 0 : 104729) + bd.w * 1000);
    const s = score(P);
    const eA = s.A / P.truthPerCell - 1, eB = s.B / P.truthPerCell - 1, eC = s.C / P.truthPerCell - 1;
    if (s.A <= prevA) monoA = false; if (s.B <= prevB) monoB = false;
    prevA = s.A; prevB = s.B; prevC = s.C;
    worstA = Math.max(worstA, Math.abs(eA)); worstB = Math.max(worstB, Math.abs(eB)); worstC = Math.max(worstC, Math.abs(eC));
    say(`     ${L.toFixed(2)}       ${f(P.truthPerCell, 3).padStart(7)}       ${f(s.A, 3).padStart(7)}  ${((eA >= 0 ? '+' : '') + f(eA * 100, 1) + '%').padStart(7)}      ${f(s.B, 3).padStart(7)}   ${((eB >= 0 ? '+' : '') + f(eB * 100, 1) + '%').padStart(7)}   ${String(s.nA).padStart(4)}`);
    J.panels.push({ style: st, ppc: pp.v, band: bd.w, L, truth: P.truthPerCell, A: s.A, B: s.B, C: s.C, eA, eB, eC, nComp: s.nComp, nInner: s.nInner });
    if (si === 3 && bd.w === 1.84) {
      const im = { w: P.w, h: P.h, d: new Uint8ClampedArray(P.w * P.h * 4) };
      for (let i = 0; i < P.w * P.h; i++) {
        const g = Math.min(255, Math.round(Math.pow(P.Y[i] / 0.06, 1 / 2.2) * 255));
        im.d[i * 4] = g; im.d[i * 4 + 1] = Math.round(g * 0.75); im.d[i * 4 + 2] = Math.round(g * 0.72); im.d[i * 4 + 3] = 255;
      }
      writePng(join(HERE, `CTRL-${st}-${pp.n}-L${String(L).replace('.', '')}.png`), im);
    }
  }
  say(`     ==> A mono ${monoA ? 'Y' : 'N'} worst ${f(worstA * 100, 1)}%  |  B mono ${monoB ? 'Y' : 'N'} worst ${f(worstB * 100, 1)}%`);
  say('');
  J.panels.filter((p) => p.style === st && p.ppc === pp.v && p.band === bd.w)
    .forEach((p) => { p.monoA = monoA; p.monoB = monoB; p.monoC = monoC; p.worstA = worstA; p.worstB = worstB; p.worstC = worstC; });
}

/* ── the verdict, computed not asserted ──────────────────────────────────── */
const worstA = Math.max(...J.panels.map((p) => Math.abs(p.eA)));
const worstB = Math.max(...J.panels.map((p) => Math.abs(p.eB)));
const worstC = Math.max(...J.panels.map((p) => Math.abs(p.eC)));
const monoA = J.panels.every((p) => p.monoA), monoB = J.panels.every((p) => p.monoB), monoC = J.panels.every((p) => p.monoC);
say('======================================================================================');
say(`VERDICT   A (transect)   monotone ${monoA ? 'YES' : 'NO'}   worst |err| over all panels ${f(worstA * 100, 1)}%   ${monoA && worstA <= 0.15 ? 'PASS' : 'FAIL'}`);
say(`          B (acf half-lag) monotone ${monoB ? 'YES' : 'NO'}   worst |err| over all panels ${f(worstB * 100, 1)}%   ${monoB && worstB <= 0.15 ? 'PASS' : 'FAIL'}`);

/* the style bias: same truth, same ppc, same band, REFLIKE vs OURSLIKE */
say('');
say('STYLE BIAS — the same authored size read through the two shading styles:');
say('     L      ppc    band     A ref/ours     B ref/ours');
for (const L of SIZES) for (const pp of PPCS) for (const bd of BANDS) {
  const r = J.panels.find((p) => p.L === L && p.ppc === pp.v && p.band === bd.w && p.style === 'REFLIKE');
  const o = J.panels.find((p) => p.L === L && p.ppc === pp.v && p.band === bd.w && p.style === 'OURSLIKE');
  say(`     ${L.toFixed(2)}   ${pp.v.toFixed(0).padStart(4)}   ${bd.w.toFixed(2)}     ${f(r.A / o.A, 3).padStart(7)}        ${f(r.B / o.B, 3).padStart(7)}`);
}
J.verdict = { monoA, monoB, monoC, worstA, worstB, worstC,
  passA: monoA && worstA <= 0.15, passB: monoB && worstB <= 0.15, passC: monoC && worstC <= 0.15 };
writeFileSync(join(HERE, 'CONTROL.txt'), lines.join('\n') + '\n');
writeFileSync(join(HERE, 'CONTROL.json'), JSON.stringify(J, null, 1));
