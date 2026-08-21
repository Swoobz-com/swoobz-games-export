/* ssstone.mjs — PREREG STEP 2. STONES PER CHANNEL WIDTH, ON BOTH SUBJECTS.
 *
 * Runs the SAME detector the synthetic control scored (ssdet.mjs, imported, not
 * copied) over every stone band in both pictures, per depth band, and reports
 * the distribution — not just a median, PREREG:81.
 *
 * THE PRIMARY STATISTIC IS A COUNT ACROSS A STRUCTURAL WIDTH and is therefore
 * a RATIO OF TWO LENGTHS IN THE SAME IMAGE, so it survives even if STEP 1's
 * ruler is wrong (PREREG:78-81). The ruler is used for TWO things only:
 *   (i)  to classify a band as thin-causeway vs 2-cell mass, and
 *   (ii) to express the count PER CELL beside the count PER BAND.
 * Both are printed, so a reader who distrusts the ruler can read the per-band
 * column and ignore the per-cell one.
 *
 * A BAND is a maximal run of NON-POOL pixels along an image row that is bounded
 * by molten pool at BOTH ends. Horizontal transects across vertical causeways
 * are the primary geometry deliberately: the horizontal ruler is the one the
 * dot lattice measures directly, and a horizontal cut needs no vertical
 * foreshortening factor. (Our own board's rows are TALLER than its cells are
 * wide at mid depth — P.cellWDev 52.27 against rowsDev pitch 59.65 — so the two
 * axes are genuinely different rulers and mixing them would be an error.)
 */
import { join } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { load, HERE, writePng, warmMask, lumPlane, cc, crop, f, QUAD } from './sslib.mjs';
import { detectA, K, med, qnt } from './ssdet.mjs';

const { S, oursOff, oursOn, ref } = load();
const FIT = JSON.parse(readFileSync(join(HERE, 'RULER-FIT.json'), 'utf8'));
const P = oursOn.P;

/* ── THE RULER ───────────────────────────────────────────────────────────
 * REF   pxPerCell(y) = quadW(y) / N,  N = 37.53 cells MEASURED in ssfit.mjs
 *       from 11 independent dot runs. quadW is dflib.mjs:38 (= stones.mjs:633).
 * OURS  pxPerCell(y) = P.cellWDev[row(y)], the projection's OWN cell width,
 *       handed back by grabOurs (output/pitch/grab.mjs). EXACT, not fitted.
 */
const quadW = (y) => (QUAD.xTopR - QUAD.xTopL) +
  ((QUAD.xBotR - QUAD.xBotL) - (QUAD.xTopR - QUAD.xTopL)) * (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
const refPxc = (y) => quadW(y) / FIT.refN;
const rowOfY = (y) => { for (let r = 0; r < P.ROWS; r++) if (y >= P.rowsDev[r] && y < P.rowsDev[r + 1]) return r; return -1; };
const oursPxc = (y) => { const r = rowOfY(y); return r < 0 ? NaN : P.cellWDev[r]; };

/* ── MASKS ───────────────────────────────────────────────────────────────── */
function masks(img, pxcOf) {
  const warm = warmMask(img);
  const { lab, comps } = cc(warm, img.w, img.h);
  const pool = new Uint8Array(img.w * img.h);
  const dot = new Uint8Array(img.w * img.h);
  const Y = lumPlane(img);
  for (const c of comps) {
    const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1;
    const pxc = pxcOf(c.cy) || 40;
    /* POOL: a molten field, not a coin. The split is by AREA IN CELLS, not by
     * the absolute 400 px of jlib.mjs:97, because that constant was fixed at an
     * assumed px/cell and this round may not use one. 0.25 cell^2 is a disc of
     * 0.56 cells across — far bigger than any dot, far smaller than any pool. */
    if (c.size > 0.25 * pxc * pxc && Math.max(bw, bh) > 0.8 * pxc) {
      for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++)
        if (lab[y * img.w + x] === c.id) pool[y * img.w + x] = 1;
    } else if (c.size >= 8 && Math.max(bw, bh) / Math.min(bw, bh) <= 2.2 && c.size / (bw * bh) >= 0.5) {
      /* DOT: round, filled, small. Dilated by DOT_PAD cells because the bead's
       * GLOW lands on the stone and is not itself warm (output/colour/METHOD
       * D4 measured exactly this). A transect through it would read the glow
       * as stone structure. */
      const pad = Math.ceil(0.16 * pxc);
      for (let y = Math.max(0, c.y0 - pad); y <= Math.min(img.h - 1, c.y1 + pad); y++)
        for (let x = Math.max(0, c.x0 - pad); x <= Math.min(img.w - 1, c.x1 + pad); x++) dot[y * img.w + x] = 1;
    }
  }
  return { warm, pool, dot, Y };
}

/* ── OUR AVATAR — knocked out exactly as dflib.mjs:66 does ────────────────── */
function avatarBox() {
  const cxDev = P.colsDev[Math.round(P.COLS / 2)];
  const pc = P.cellWDev[P.midRow];
  const px = cxDev + (P.midCol + 0.5 - P.COLS / 2) * pc, py = P.centresDev[P.midRow];
  return { x0: px - 2.2 * pc, x1: px + 2.2 * pc, y0: py - 3.4 * pc, y1: py + 1.6 * pc };
}
const AV = avatarBox();

/* ── BANDS ───────────────────────────────────────────────────────────────── */
function bandsOf(img, M, pxcOf, isOurs, y0, y1) {
  const out = [];
  for (let y = y0; y < y1; y++) {
    const pxc = pxcOf(y);
    if (!(pxc > 0)) continue;
    let x = 0;
    while (x < img.w) {
      if (M.pool[y * img.w + x]) { x++; continue; }
      const s = x; while (x < img.w && !M.pool[y * img.w + x]) x++;
      const e = x - 1;
      if (s === 0 || e === img.w - 1) continue;          // must be bounded by pool at BOTH ends
      let bad = false;
      for (let q = s; q <= e; q++) if (M.dot[y * img.w + q]) { bad = true; break; }
      if (bad) continue;
      if (isOurs && y >= AV.y0 && y <= AV.y1 && e >= AV.x0 && s <= AV.x1) continue;
      out.push({ y, s, e, w: e - s + 1, wc: (e - s + 1) / pxc, pxc });
    }
  }
  return out;
}

/* ── SCORE ONE BAND ──────────────────────────────────────────────────────── */
function scoreBand(img, Y, b) {
  const wTrim = b.wc * (1 - 2 * K.TRIM);
  const N = Math.round(wTrim / K.SAMP);
  if (N < 12) return null;
  const x0 = b.s + K.TRIM * b.w, wpx = b.w * (1 - 2 * K.TRIM);
  const prof = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const x = x0 + (i + 0.5) / N * wpx, xi = Math.min(img.w - 2, Math.max(0, Math.floor(x))), fx = x - xi;
    prof[i] = Y[b.y * img.w + xi] * (1 - fx) + Y[b.y * img.w + xi + 1] * fx;
  }
  const r = detectA(prof, wTrim, b.pxc);
  /* stones across the WHOLE band = the trimmed count scaled back up by the
   * trim, which is the honest way to answer "per channel width" from a
   * measurement that had to drop the lit lip at each end. */
  return { perCell: r.perCell, acrossTrim: r.stones, acrossBand: r.perCell * b.wc, nAlt: r.nAlt };
}

/* ── RUN ─────────────────────────────────────────────────────────────────── */
const lines = []; const say = (s = '') => { lines.push(s); console.log(s); };
const J = { subjects: S, refN: FIT.refN, bands: [] };

const REFB = [['FAR', 92, 271], ['MID', 271, 451], ['NEAR', 451, 630]];
const vt = Math.max(0, P.rowsDev[0]), vb = Math.min(oursOff.h, P.rowsDev[P.ROWS]);
const OURB = [['FAR', Math.round(vt), Math.round(vt + (vb - vt) / 3)],
              ['MID', Math.round(vt + (vb - vt) / 3), Math.round(vt + 2 * (vb - vt) / 3)],
              ['NEAR', Math.round(vt + 2 * (vb - vt) / 3), Math.round(vb)]];

say('STONES PER CHANNEL WIDTH — the measurement');
say('==========================================================================================');
say('');
for (const [name, img, pxcOf, bnds, isOurs] of [
  ['REF', ref, refPxc, REFB, false],
  ['OURS', oursOff, oursPxc, OURB, true]]) {
  const M = masks(img, pxcOf);
  const Y = M.Y;
  say(`### ${name} ###############################################################################`);
  for (const [bn, y0, y1] of bnds) {
    const all = bandsOf(img, M, pxcOf, isOurs, y0, y1);
    const hist = new Array(40).fill(0);
    for (const b of all) if (b.wc < 10) hist[Math.floor(b.wc / 0.25)]++;
    say(`  ${bn}  y ${y0}..${y1}   pxPerCell ${f(pxcOf((y0 + y1) / 2), 2)}   stone runs bounded by pool at both ends: ${all.length}`);
    say('     band-width histogram (cells, 0.25 bins): ' +
        hist.map((v, i) => (v > all.length * 0.02 ? `${(i * 0.25).toFixed(2)}:${v}` : '')).filter(Boolean).join(' '));
    /* THE THIN CAUSEWAY CLASS: the modal band width below 3 cells. Chosen from
     * the histogram rather than declared, because the two boards do not inset
     * their pools by the same amount and a declared window would silently
     * select a different structure on each. */
    let bi = -1;
    for (let i = 2; i < 12; i++) if (bi < 0 || hist[i] > hist[bi]) bi = i;
    const modeW = (bi + 0.5) * 0.25;
    const CLASSES = [
      ['THIN  (modal causeway)', modeW * 0.72, modeW * 1.28],
      ['WIDE  (2-cell mass)', modeW * 1.55, modeW * 2.6],
    ];
    for (const [cn, lo, hi] of CLASSES) {
      const sel = all.filter((b) => b.wc >= lo && b.wc <= hi);
      const res = [];
      for (const b of sel) { const r = scoreBand(img, Y, b); if (r) res.push({ ...r, wc: b.wc }); }
      if (res.length < 10) { say(`     ${cn}: ${res.length} bands — too few to report`); continue; }
      const pc = res.map((r) => r.perCell), ab = res.map((r) => r.acrossBand), ws = res.map((r) => r.wc);
      say(`     ${cn}  window ${f(lo, 2)}..${f(hi, 2)} cells   n=${res.length}   band width p50 ${f(med(ws), 2)} cells`);
      say(`        stones ACROSS THE BAND   p10 ${f(qnt(ab, 0.1), 2)}  p25 ${f(qnt(ab, 0.25), 2)}  p50 ${f(med(ab), 2)}  p75 ${f(qnt(ab, 0.75), 2)}  p90 ${f(qnt(ab, 0.9), 2)}`);
      say(`        stones PER CELL          p10 ${f(qnt(pc, 0.1), 2)}  p25 ${f(qnt(pc, 0.25), 2)}  p50 ${f(med(pc), 2)}  p75 ${f(qnt(pc, 0.75), 2)}  p90 ${f(qnt(pc, 0.9), 2)}`);
      J.bands.push({ subject: name, band: bn, cls: cn.trim(), n: res.length, pxc: pxcOf((y0 + y1) / 2),
        widthP50: med(ws), acrossP50: med(ab), acrossP25: qnt(ab, 0.25), acrossP75: qnt(ab, 0.75),
        perCellP50: med(pc), perCellP25: qnt(pc, 0.25), perCellP75: qnt(pc, 0.75) });
    }
    say('');
  }
}

/* ── THE COMPARISON ──────────────────────────────────────────────────────── */
say('==========================================================================================');
say('THE COMPARISON — same instrument, same statistic, per depth band');
say('');
say('  band   class   REF /cell   OURS /cell   OURS/REF     REF across   OURS across   OURS/REF');
for (const bn of ['FAR', 'MID', 'NEAR']) for (const cl of ['THIN  (modal causeway)', 'WIDE  (2-cell mass)']) {
  const r = J.bands.find((b) => b.subject === 'REF' && b.band === bn && b.cls === cl.trim());
  const o = J.bands.find((b) => b.subject === 'OURS' && b.band === bn && b.cls === cl.trim());
  if (!r || !o) continue;
  say(`  ${bn.padEnd(5)}  ${cl.split('(')[0].trim().padEnd(5)}   ${f(r.perCellP50, 3).padStart(8)}   ${f(o.perCellP50, 3).padStart(9)}   ${f(o.perCellP50 / r.perCellP50, 2).padStart(7)}x    ${f(r.acrossP50, 2).padStart(8)}   ${f(o.acrossP50, 2).padStart(10)}   ${f(o.acrossP50 / r.acrossP50, 2).padStart(7)}x`);
  J.compare = J.compare || [];
  J.compare.push({ band: bn, cls: cl.trim(), refPerCell: r.perCellP50, oursPerCell: o.perCellP50,
    ratioPerCell: o.perCellP50 / r.perCellP50, refAcross: r.acrossP50, oursAcross: o.acrossP50,
    ratioAcross: o.acrossP50 / r.acrossP50 });
}

/* ── OUR OWN AUTHORED ANSWER, WHICH NEEDS NO DETECTOR ────────────────────── */
say('');
say('OUR BOARD\'S AUTHORED ANSWER — CITED, not measured, and it is a check on the detector');
say(`   COB_S      = 0.286 cells   js/game.js:2808   the cobble lattice spacing`);
say(`   RECESS_M   = 0.420 cells   js/game.js:2724   the pool inset from an open cell`);
say(`   a 1-cell corridor's stone band = 1 + 2*RECESS_M = 1.840 cells   (js/game.js:2637 t = D - RECESS_M)`);
say(`   => stones per cell across it  = 1/0.286 = 3.497`);
say(`   => stones across the band     = 1.840/0.286 = 6.434   BEFORE COB_MERGE`);
say(`   COB_MERGE  = 0.20            js/game.js:2810   two neighbouring lattice cells may be ONE cobble`);
say(`      merging can only REDUCE the count, so 6.434 is an UPPER bound and 3.497/cell is an upper bound.`);
J.authored = { COB_S: 0.286, RECESS_M: 0.420, bandCells: 1.84, perCell: 1 / 0.286, across: 1.84 / 0.286 };

writeFileSync(join(HERE, 'STONE.txt'), lines.join('\n') + '\n');
writeFileSync(join(HERE, 'STONE.json'), JSON.stringify(J, null, 1));
