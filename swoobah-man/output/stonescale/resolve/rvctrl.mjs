/* rvctrl.mjs — THE SYNTHETIC GROUND-TRUTH CONTROL, AND THE MUST-FAIL CONTROL.
 *
 * PREREG-RESOLVE ② requires a must-fail control IN THE SAME RUN, never carried
 * over. This module is imported and executed by rvresolve.mjs in the same
 * process that measures the real subjects, off the same rvcount.measureStrip and
 * the same frozen rvseg.PARAMS. If the control does not separate, the round
 * publishes NO size number — the previous round's control failed at 107.8% and
 * correctly published none.
 *
 * THE GROUND TRUTH IS NOT THE NOMINAL SPACING. It is the count the generator's
 * OWN cell-id map yields along the SAME transects, through the SAME band logic.
 * Quoting a nominal "4 stones across" and then scoring the instrument against it
 * would score the instrument against an arithmetic idea of the picture rather
 * than the picture; the previous round's poles ("0.12 cells") are that shape.
 *
 * ── THE BARS, WRITTEN HERE BEFORE THE CONTROL WAS RUN ───────────────────────
 *   C-1 MONOTONE. The measured median must be non-decreasing across the ladder,
 *       on BOTH band widths, on the W arm. A statistic that is not monotone in
 *       the thing it claims to measure cannot rank two subjects.
 *   C-2 ACCURACY. Worst |median - truth| / truth over rungs with truth >= 1.8
 *       must be <= 25%. Rungs below 1.8 are excluded because a count of one-
 *       or-two is quantised and its relative error is not informative.
 *   C-3 SCALE-FREE. The same authored strip rendered at the reference's band
 *       width and at ours must give medians within 20% of each other. This is
 *       the property PREREG ① rests on and it is not assumed here.
 *   C-4 MUST-FAIL / NULL. A strip with NO seams at all must read <= 1.30.
 *   C-5 MUST-FAIL / SEPARATION. The coarsest and finest rungs' interquartile
 *       ranges must be DISJOINT at both band widths.
 * ALL FIVE MUST PASS. Any failure => no size number from this round.
 */
import { measureStrip, stat, resample, MINRUN } from './rvcount.mjs';
import { PARAMS } from './rvseg.mjs';
import { median, quant, isLavaPx } from './rvlib.mjs';

/* deterministic PRNG so the control is re-runnable to the byte */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/**
 * Build a synthetic channel strip: lava - shore - stone band - shore - lava,
 * the band tessellated by a jittered-lattice Voronoi with spacing `s` px.
 * style: 'REFLIKE' dark cracks · 'OURSLIKE' bright warm mortar · 'MIXED' both
 */
export function synth({ len = 600, bandW = 90, s = 30, style = 'REFLIKE', seed = 7, seams = true, bandpx = null }) {
  const pad = Math.round(bandW * 0.55);           // lava depth on each side
  const h = bandW + 2 * pad, w = len;
  const R = rng(seed);
  const y0 = pad, y1 = pad + bandW - 1;

  /* jittered lattice of stone centres, over a margin so edges are not special */
  const cx = [], cy = [];
  const nx = Math.ceil(len / s) + 4, ny = Math.ceil(bandW / s) + 4;
  for (let j = -2; j < ny; j++) for (let i = -2; i < nx; i++) {
    cx.push((i + 0.5 + (R() - 0.5) * 0.55) * s);
    cy.push(y0 + (j + 0.5 + (R() - 0.5) * 0.55) * s);
  }
  const K = cx.length;
  const lum = new Float64Array(K);
  /* PER-STONE VALUE SPREAD, SET FROM THE REAL BOARDS AND NOT INVENTED. Along
   * rvprofile.mjs's two real transects the stone-interior luminance runs
   * 0.012-0.023 on ours and 0.025-0.046 on the reference — a spread of ~1.8-1.9x
   * either way. 0.75..1.30 is 1.73x. A control whose stones are all one value
   * would let any instrument through. */
  for (let k = 0; k < K; k++) lum[k] = seams ? 0.75 + R() * 0.55 : 1.0;

  const cell = new Int32Array(w * h).fill(-1);
  const d2 = new Float64Array(w * h).fill(1e18);
  for (let y = y0; y <= y1; y++) for (let x = 0; x < w; x++) {
    let best = -1, bd = 1e18;
    for (let k = 0; k < K; k++) {
      const dx = x - cx[k], dy = y - cy[k], d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = k; }
    }
    cell[y * w + x] = best; d2[y * w + x] = bd;
  }

  /* seam = a pixel whose 4-neighbourhood contains a different cell */
  const seam = new Uint8Array(w * h);
  if (seams) {
    for (let y = y0; y <= y1; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x, c = cell[p];
      for (const t of [p - 1, p + 1, p - w, p + w]) {
        if (t < 0 || t >= w * h) continue;
        if (cell[t] >= 0 && cell[t] !== c) { seam[p] = 1; break; }
      }
    }
  }
  /* one dilation so the seam is ~1.5-2 px, as both real boards' are */
  const seam2 = new Uint8Array(w * h);
  for (let y = y0; y <= y1; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    seam2[p] = seam[p] || (x > 0 && seam[p - 1]) || (y > y0 && seam[p - w]) ? 1 : 0;
  }

  const img = { w, h, d: new Uint8ClampedArray(w * h * 4) };
  const put = (p, r, g, b) => { img.d[p * 4] = r; img.d[p * 4 + 1] = g; img.d[p * 4 + 2] = b; img.d[p * 4 + 3] = 255; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (y < y0 || y > y1) {
      /* lava, with a DARK SHORE RIM two px deep on the stone side — the
       * reference has exactly this and lib2.mjs:96 does not classify it as
       * pool, so the control must contain it or it tests an easier picture */
      const dEdge = y < y0 ? y0 - y : y - y1;
      if (dEdge <= 2) put(p, 105, 40, 30);
      else {
        const rip = 0.85 + 0.25 * Math.sin(x * 0.07 + y * 0.11) * Math.cos(x * 0.03);
        put(p, 235 * rip, 95 * rip, 32 * rip);
      }
      continue;
    }
    const k = cell[p];
    /* stone body: a per-stone value plus a smooth crown ramp, so a stone is NOT
     * flat — a flat stone would make the morphological gradient's job trivial */
    const ramp = seams ? 1 - 0.35 * Math.min(1, Math.sqrt(d2[p]) / (s * 0.75)) : 1;
    /* the NULL strip still has a SMOOTH large-scale gradient across the band, so
     * "no seams" does not mean "no signal" — it means no EDGES */
    const glob = seams ? 1 : (0.80 + 0.40 * (y - y0) / Math.max(1, y1 - y0));
    let v = lum[k] * (0.80 + 0.28 * ramp) * glob;
    /* THE STONE'S ABSOLUTE LEVEL IS THE REAL BOARDS' LEVEL, not a pretty one.
     * rvprofile.mjs: our cobble is (41,23,33) and the reference's slab (79,48,66).
     * (46,27,38) sits between them, and it matters because lib2.mjs:95's
     * LAVA_Y = 0.09 is an ABSOLUTE bar: a synthetic whose stones are twice as
     * bright as the real ones has mortar that trips isLavaPx, becomes "pool",
     * and chops the band. That happened on this control's first pass — the
     * OURSLIKE arm read 1.00 across the whole ladder — so the assertion below
     * now makes it impossible to happen quietly again. */
    let r = 46 * v, g = 27 * v, b = 38 * v;                       // purple-grey stone
    if (seam2[p]) {
      const warm = style === 'OURSLIKE' ? true : style === 'MIXED' ? (k % 2 === 0) : false;
      /* SEAM CONTRAST IS MULTIPLICATIVE ON THE STONE BESIDE IT, not an absolute
       * colour, because that is what both real boards do. MEASURED in
       * rvprofile.mjs: our mortar lifts luminance 0.012 -> 0.033 (2.75x) off the
       * cobble it borders, and the reference's crack drops 0.036 -> 0.012
       * (0.33x) off the slab it borders. An absolute seam colour would be a
       * fixed contrast against a bright stone and none at all against a dark
       * one, which is a property of the control and not of any real board. */
      if (warm) { r *= 2.00; g *= 1.65; b *= 1.03; }   // ours:      (41,23,33)->(83,38,34)
      else { r *= 0.50; g *= 0.46; b *= 0.58; }        // reference: (79,48,66)->(40,22,38)
    }
    put(p, r, g, b);
  }

  /* ⚠ THE ASSERTION THAT KEEPS THIS CONTROL A CONTROL. On both real boards NO
   * pixel of the stone band classifies as lava under lib2.mjs:96 — MEASURED on
   * ours in rvpool.mjs, where the whole 1131x1989 render yields only 78 warm
   * components and every one of them is a pool. If a synthetic's mortar trips
   * that ruler, its band is chopped into fragments and the control scores an
   * instrument nobody is running. It must fail LOUDLY, not quietly. */
  {
    let bad = 0, tot = 0;
    for (let y = y0; y <= y1; y++) for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4; tot++;
      if (isLavaPx(img.d[p], img.d[p + 1], img.d[p + 2])) bad++;
    }
    if (bad / tot > 0.001) throw new Error(
      `synth(${style}, s=${s}): ${(100 * bad / tot).toFixed(2)}% of the stone band `
      + `classifies as LAVA under lib2.mjs:96. Neither real board does. The control is unrealistic.`);
  }

  /* GROUND TRUTH: the same transect logic on the generator's own cell map. With
   * no seams there is ONE stone however many Voronoi cells the layout has, so
   * the null's truth is 1 by construction and not by assertion. */
  const truth = [];
  const minRunSrc = Math.max(1, MINRUN * bandW / (bandpx || PARAMS.BANDPX));  // MINRUN is quoted at BANDPX
  for (let x = 0; x < w; x++) {
    if (!seams) { truth.push(1); continue; }
    const seen = new Set();
    let prev = -2, len = 0;
    const flush = () => { if (prev >= 0 && len >= minRunSrc) seen.add(prev); };
    for (let y = y0; y <= y1; y++) {
      const c = cell[y * w + x];
      if (c === prev) { len++; continue; }
      flush(); prev = c; len = 1;
    }
    flush();
    truth.push(seen.size);
  }
  return { img, bandW, truthMed: median(truth), truth, y0, y1 };
}

/** one control cell: authored spacing s at band width bandW, through the SAME
 *  normalisation and the SAME measureStrip the real subjects go through */
function cellRun(bandW, s, style, seed, seams = true, over = null) {
  const A = synth({ len: 620, bandW, s, style, seed, seams, bandpx: (over && over.BANDPX) || PARAMS.BANDPX });
  const k = ((over && over.BANDPX) || PARAMS.BANDPX) / bandW;
  const img = resample(A.img, k);
  const M = measureStrip(img, { minPool: 400, centre: img.h / 2, over });
  const nW = M.rows.map((r) => r.nW), nT = M.rows.map((r) => r.nT);
  return {
    bandW, s, style, seed,
    truth: A.truthMed,
    W: stat(nW), T: stat(nT),
    widthMed: median(M.rows.map((r) => r.width)),
    img, M,
  };
}

export function runControl(say, OVER = null) {
  const LADDER = [/* s px at bandW 90 */ 60, 42, 30, 22, 15, 11];
  const STYLES = ['REFLIKE', 'OURSLIKE', 'MIXED'];
  const BANDS = [58, 90];        // the reference's own band px and ours, MEASURED
  const cells = [];
  say('  ladder: authored Voronoi spacing s, quoted at band width 90; the same');
  say('  authored strip is also rendered at band width 58 (the reference\'s own).');
  say('  TRUTH is the generator\'s own cell map counted through the same transects.');
  say('');
  say('  style      band   s     TRUTH    W median [p25,p75]     T median      W err     T err');
  for (const style of STYLES) {
    for (const bandW of BANDS) {
      for (const s90 of LADDER) {
        const s = s90 * (bandW / 90);
        const c = cellRun(bandW, s, style, 1234 + s90, true, OVER);
        cells.push(c);
        const eW = (c.W.med - c.truth) / c.truth, eT = (c.T.med - c.truth) / c.truth;
        say(`  ${style.padEnd(9)} ${String(bandW).padStart(4)} ${s.toFixed(1).padStart(6)}`
          + `  ${c.truth.toFixed(2).padStart(6)}   ${c.W.med.toFixed(2).padStart(6)}`
          + ` [${c.W.p25.toFixed(1)},${c.W.p75.toFixed(1)}]`.padEnd(12)
          + `  ${c.T.med.toFixed(2).padStart(6)}`
          + `   ${(eW * 100).toFixed(1).padStart(7)}%  ${(eT * 100).toFixed(1).padStart(7)}%`);
      }
    }
  }

  /* C-1 monotone */
  let monoW = true;
  for (const style of STYLES) for (const bandW of BANDS) {
    const seq = cells.filter((c) => c.style === style && c.bandW === bandW)
      .sort((a, b) => b.s - a.s).map((c) => c.W.med);
    for (let i = 1; i < seq.length; i++) if (seq[i] < seq[i - 1] - 1e-9) monoW = false;
  }
  /* C-2 accuracy on rungs with truth >= 1.8 */
  const scored = cells.filter((c) => c.truth >= 1.8);
  const worstW = Math.max(...scored.map((c) => Math.abs(c.W.med - c.truth) / c.truth));
  const worstT = Math.max(...scored.map((c) => Math.abs(c.T.med - c.truth) / c.truth));
  /* C-3 scale-free */
  let worstScale = 0;
  for (const style of STYLES) for (const s90 of LADDER) {
    const a = cells.find((c) => c.style === style && c.bandW === 58 && Math.abs(c.s - s90 * 58 / 90) < 1e-6);
    const b = cells.find((c) => c.style === style && c.bandW === 90 && Math.abs(c.s - s90) < 1e-6);
    if (a && b) worstScale = Math.max(worstScale, Math.abs(a.W.med - b.W.med) / Math.max(1e-9, b.W.med));
  }
  /* C-4 must-fail NULL */
  const nulls = BANDS.map((bandW) => cellRun(bandW, 30, "REFLIKE", 99, false, OVER));
  const nullMax = Math.max(...nulls.map((c) => c.W.med));
  /* C-5 must-fail separation */
  let sepOK = true;
  for (const bandW of BANDS) {
    const coarse = cells.find((c) => c.style === 'MIXED' && c.bandW === bandW && Math.abs(c.s - 60 * bandW / 90) < 1e-6);
    const fine = cells.find((c) => c.style === 'MIXED' && c.bandW === bandW && Math.abs(c.s - 11 * bandW / 90) < 1e-6);
    if (!(coarse && fine && coarse.W.p75 < fine.W.p25)) sepOK = false;
  }

  const V = {
    C1_monotone: monoW,
    C2_worstErrW: worstW, C2_worstErrT: worstT, C2_pass: worstW <= 0.25,
    C3_worstScaleGap: worstScale, C3_pass: worstScale <= 0.20,
    C4_nullMax: nullMax, C4_pass: nullMax <= 1.30,
    C5_pass: sepOK,
  };
  V.PASS = V.C1_monotone && V.C2_pass && V.C3_pass && V.C4_pass && V.C5_pass;
  say('');
  say(`  C-1 MONOTONE (W arm, all styles x both bands)     ${V.C1_monotone ? 'PASS' : '**FAIL**'}`);
  say(`  C-2 ACCURACY worst |err| on truth>=1.8   W ${(worstW * 100).toFixed(1)}%  (bar 25%)   ${V.C2_pass ? 'PASS' : '**FAIL**'}`);
  say(`      the same number for the merge-prone arm  T ${(worstT * 100).toFixed(1)}%   (not a bar; reported as the MERGE MEASUREMENT)`);
  say(`  C-3 SCALE-FREE worst gap 58px vs 90px band       ${(worstScale * 100).toFixed(1)}%  (bar 20%)   ${V.C3_pass ? 'PASS' : '**FAIL**'}`);
  say(`  C-4 MUST-FAIL / NULL (a strip with NO seams)     reads ${nullMax.toFixed(2)}  (bar <= 1.30)   ${V.C4_pass ? 'PASS' : '**FAIL**'}`);
  say(`  C-5 MUST-FAIL / SEPARATION coarse vs fine IQR    ${V.C5_pass ? 'DISJOINT — PASS' : '**OVERLAP — FAIL**'}`);
  say(`  ==> CONTROL ${V.PASS ? 'PASSES. The round may publish a number.' : 'FAILS. PER PREREG ⑤ THIS ROUND PUBLISHES NO SIZE NUMBER.'}`);
  return { cells, nulls, V };
}
