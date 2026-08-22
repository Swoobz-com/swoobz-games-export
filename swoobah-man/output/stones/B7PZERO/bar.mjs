/* bar.mjs — B7 RE-DERIVED ON P_ZERO, AND THE BASE-SHADOW TERM DECOMPOSED.
 *
 *   node --max-old-space-size=8192 output/stones/B7PZERO/bar.mjs
 *
 * WHAT IT DOES, in the order AMENDMENT 6 asks for:
 *   1. RE-DERIVES THE BAR (A6-3) BEFORE OUR BOARD IS MEASURED. The reference's
 *      own SHELL p50 is re-measured here from the call graph — never
 *      transcribed — and its standard error is bootstrapped over its band
 *      stones on the pinned + repaired instrument. TOL = k x SE(p50), k = 3,
 *      declared in the prereg and quoted here.
 *   2. VALIDATES THE BOOTSTRAP ITSELF against a subject with a KNOWN answer
 *      (the median's asymptotic SE is 1.2533/sqrt(n)) and against the real
 *      subject's own 1/sqrt(n) scaling. A tolerance from an unvalidated
 *      bootstrap is a number, not a bar — so the check runs in the same
 *      process and its verdict is printed beside the tolerance.
 *   3. MEASURES OUR BOARD OVER P_ZERO at COB_AO_A = 1.4994 and = 0, with the
 *      fingerprint gate on a PRE-DECLARED subject and its rejection rate
 *      printed as a number (HANDOFF 4.0d requires it every run).
 *   4. DECOMPOSES the shell over P_ZERO with COB_AO_A held at 0 and each
 *      candidate term switched off ONE AT A TIME — COB_BEV, COB_CONTACT,
 *      COB_GROUT_D, CRACK_A — which is the evidence A6-2 asks for before the
 *      term may be recorded as SUBSUMED rather than removed.
 *   5. RUNS C-G1 (ii-b): the zero-amplitude render must be byte-identical, by
 *      full-buffer SHA-256, to the same source with the term TEXTUALLY ABSENT.
 *
 * NOTHING IS WRITTEN TO js/game.js. Every off-state is served either through an
 * existing VIEW.RECESS hook (one variable, one process, one field) or, for the
 * two terms that have no hook, by STRING SUBSTITUTION over the source on a
 * second local server — the pattern PREREG-REAUTHOR C1 names and _qa-recess
 * already uses. The two controls that make that second path trustworthy
 * (SUB-IDENTITY and SUB-vs-HOOK) are declared in DECLARED.txt and run here.
 *
 * IO is output/pitch/grab.mjs, unmodified. The segmenter, the region set and
 * the shell statistic are output/tilemock2/metric.mjs + output/stones/seg.mjs,
 * unmodified. The pose, the ROI and the shot are output/stones/shot.mjs,
 * unmodified. This file adds no second copy of any of them.
 */
import { serveRepo, launch, warmup, grabOurs, grabRef } from '../../pitch/grab.mjs';
import { masks, cobbles } from '../../tilemock2/metric.mjs';
import { median } from '../../tilemock2/lib2.mjs';
import { regionsOf, amplitude, downUp, planeRamp } from '../seg.mjs';
import { shoot, roiOf, PXT, BAND } from '../shot.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { extname, dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', '..');
const PORT = 5971, PORT_SUB = 5972;
import { refCellPx } from '../../ruler/ruler.mjs';
const MIN_RAW = 40, MAX_RAW = 12000;
/* ── ✗ STRUCK 2026-08-22 — THE RULER WAS WRONG, AND THIS IS THE ONE THAT BIT ──
 *      const MIN_RAW = 40, MAX_RAW = 12000, REF_ANCHOR = 50;
 *
 * REF_ANCHOR is the REFERENCE PHOTOGRAPH'S px per tile at mid-board, and every
 * reference size quoted in TILES or CELLS below divides by it. 50 was ASSERTED,
 * never derived — output/stones/stones.mjs:669-675 says so in its own words.
 *
 * MEASURED, it is 24.485 px at mid-board (y 361), running 21.17 at y=120 to
 * 28.19 at y=630 — output/stonescale/ssfit.mjs, pxPerCell(y) = quadW(y)/N with
 * N = 37.5327 cells measured over 11 of the reference's own dot runs
 * (output/stonescale/RULER-FIT.json). So the anchor was 2.042x TOO LARGE, which
 * makes every reference LENGTH in tiles 2.042x too SMALL and every reference
 * AREA in tiles^2 4.170x too small. That is the inverted stone-size verdict of
 * output/stonescale/CONTRADICTION.txt, at its source.
 *
 * The SHAPE of refTileAt was already right (it carries the anchor across depth
 * on the quad-width profile); only the anchor was wrong, and quadW(y)/N is
 * exactly what that shape collapses to once the anchor is measured.
 *
 * ⚠ NUMBERS IN output/stones/B7PZERO/bar.mjs MOVE. That is the point — see output/ruler/SWEEP.txt.
 * RULER SWEEP, 2026-08-22. */
const REF_ANCHOR_RETIRED = 50;                 // ✗ what was typed here, for the sensitivity rows
const REF_CELL = refCellPx();                  // MEASURED, per depth
const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };

/* DECLARED.txt D8 — the four pre-declared subjects, quoted from SEEDFIX/POPFORK.txt */
const CANON = {
  OFF:  '71b1cf809a678a8c0c26c5097c48f11cfc89fe62aaf957ed245bc974df9d5b05',
  ZERO: 'fb5e788f0eea9fbb',
  A0:   '2db84fc7ca40940e',
  SHIP: 'df8ec8baf94ea2c3',
};
/* DECLARED.txt D2/D3 */
const B_RESAMPLE = 4000, BOOT_SEED = 20260820, K_DECLARED = 3;

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };
const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : '   -   ');
const F = (v, n = 16) => (Number.isFinite(v) ? v.toPrecision(n) : '   -   ');
const RESULT = { declared: { B: B_RESAMPLE, seed: BOOT_SEED, k: K_DECLARED }, rows: [], decomp: [] };

/* ── the bootstrap's own RNG. Seeded and local: nothing else in this process
 * draws from it, so the run reproduces. ─────────────────────────────────── */
function lcg(seed) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

/** THE ADMITTED SHELL VALUE OF EVERY REGION, one entry per region, null where
 *  amplitude() would not have counted it. This is amplitude()'s OWN admission
 *  path restated over a single region so the bootstrap can resample STONES; it
 *  is checked against amplitude() itself below by requiring the median of the
 *  admitted values to equal `baseMed` EXACTLY. If the two ever diverged, that
 *  identity would break and the run would say so rather than bootstrap a
 *  different statistic from the one the bar is written against. */
function shellPerStone(regs, Y, w, L) {
  const v = new Array(regs.length).fill(null);
  for (let i = 0; i < regs.length; i++) {
    const r = regs[i], px = r.eroded;
    if (px.length < 30) continue;
    if (!planeRamp(px, Y, w, null)) continue;
    if (r.shell.length < 12) continue;
    const bd = downUp(r.shell, Y, w, L, 0.4, 3);
    if (Number.isFinite(bd)) v[i] = bd;
  }
  return v;
}

/** SE of the p50 by bootstrap. `unit` = 'stone' resamples the per-stone array
 *  (nulls included, dropped after the draw — DECLARED.txt D1); `unit` = 'value'
 *  resamples the admitted values only. Returns the SE and the resample count. */
function bootSE(perStone, B, rng, unit = 'stone') {
  const pool = unit === 'stone' ? perStone : perStone.filter((x) => x !== null);
  const n = pool.length;
  const meds = new Float64Array(B);
  const buf = new Float64Array(n);
  for (let b = 0; b < B; b++) {
    let m = 0;
    for (let i = 0; i < n; i++) {
      const x = pool[(rng() * n) | 0];
      if (x !== null) buf[m++] = x;
    }
    const s = buf.subarray(0, m).slice().sort();
    meds[b] = m === 0 ? NaN : (m % 2 ? s[(m - 1) / 2] : (s[m / 2 - 1] + s[m / 2]) / 2);
  }
  let mu = 0;
  for (let b = 0; b < B; b++) mu += meds[b];
  mu /= B;
  let ss = 0;
  for (let b = 0; b < B; b++) ss += (meds[b] - mu) * (meds[b] - mu);
  return { se: Math.sqrt(ss / (B - 1)), mean: mu, n, B };
}

/* ── the substituting server, DECLARED.txt D7. It serves the repo verbatim
 * except for one alternate index + one alternate js/game.js built by string
 * substitution in memory. It never writes. Every substitution asserts it
 * MATCHED, because a substitution that silently misses serves the shipped
 * board as its own control — the vacuously-green trap _qa-recess records. */
const SHIP_SRC = await readFile(join(ROOT, 'js', 'game.js'), 'utf8');
const INDEX_SRC = await readFile(join(ROOT, 'index.html'), 'utf8');
const SUB_INDEX = INDEX_SRC.replace('<script src="js/game.js"></script>',
                                    '<script src="/_sub-game.js"></script>');
if (SUB_INDEX === INDEX_SRC) throw new Error('the index substitution missed — index.html no longer loads js/game.js that way');
let SUB_SRC = SHIP_SRC;
const setConst = (src, nm, v) => {
  const re = new RegExp(`(var ${nm}(\\s*)= )[0-9.]+;`);
  if (!re.test(src)) throw new Error(`substitution missed: js/game.js no longer declares ${nm} as a literal`);
  return src.replace(re, `$1${v};`);
};
/* the AO term, TEXTUALLY ABSENT — C-G1 (ii-b). The four lines are removed
 * whole; nothing else in the shader reads aoN or aoK (grep: 4163/4164/4168/4169
 * are their only occurrences in the file). */
const AO_BLOCK = /\n[ \t]*var aoN = \(v - C\.gy\[k1\]\) \/ \(C\.gr\[k1\] \+ 1e-9\);[\s\S]*?\n[ \t]*Y \*= 1 - aoK;/;
const stripAO = (src) => {
  if (!AO_BLOCK.test(src)) throw new Error('substitution missed: the AO block is not where C-G1 (ii-b) expects it');
  const o = src.replace(AO_BLOCK, '');
  if (/aoK/.test(o.slice(o.indexOf('TONE 0 — THE BASE SHADOW'), o.indexOf('TONE 0 — THE BASE SHADOW') + 4000)))
    throw new Error('the AO strip left an aoK reference behind');
  return o;
};
const subServer = createServer(async (req, res) => {
  const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') { res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }); res.end(SUB_INDEX); return; }
    if (rel === '/_sub-game.js') { res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' }); res.end(SUB_SRC); return; }
    const p = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!p.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const b = await readFile(p);
    res.writeHead(200, { 'content-type': TYPES[extname(p).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT_SUB);

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  say('B7 RE-DERIVED ON P_ZERO — output/stones/B7PZERO/bar.mjs');
  say('='.repeat(80));
  say(`declared before the run: B ${B_RESAMPLE} resamples · seed ${BOOT_SEED} · k ${K_DECLARED} (A6-3, not chosen here)`);
  say('');

  /* ══ 1. THE BAR, RE-DERIVED ON THE REFERENCE ─────────────────────────── */
  say('1. THE BAR (A6-3) — RE-DERIVED ON THE REFERENCE, BEFORE OUR BOARD IS TOUCHED');
  say('-'.repeat(80));
  const pRef = await browser.newPage();
  const ref = await grabRef(pRef);
  const RW = ref.w, RH = ref.h;
  const refRoi = new Uint8Array(RW * RH);
  for (let y = QUAD.yTop + QUAD.inset; y <= QUAD.yBot - QUAD.inset; y++) {
    const t = (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
    const xl = QUAD.xTopL + (QUAD.xBotL - QUAD.xTopL) * t + QUAD.inset;
    const xr = QUAD.xTopR + (QUAD.xBotR - QUAD.xTopR) * t - QUAD.inset;
    for (let x = Math.ceil(xl); x <= Math.floor(xr); x++) refRoi[y * RW + x] = 1;
  }
  const refM = masks(ref);
  const refC = cobbles(ref, refM, refRoi);
  const refAll = regionsOf(refC.lab, refC.keep, refRoi, refM, RW, RH, MIN_RAW, MAX_RAW);
  const L = amplitude(refAll.regs, refM.Y, RW, [0, -1]).lightDir || [0, -1];
  const quadW = (y) => (QUAD.xTopR - QUAD.xTopL) +
    ((QUAD.xBotR - QUAD.xBotL) - (QUAD.xTopR - QUAD.xTopL)) * (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
  const yMid = (QUAD.yTop + QUAD.yBot) / 2;
  const yA = [];
  for (let y = QUAD.yTop; y <= QUAD.yBot; y++) {
    const t = REF_CELL.at(y);                  // ✗ was REF_ANCHOR * quadW(y)/quadW(yMid). RULER SWEEP 2026-08-22.
    if (t >= PXT * BAND[0] && t <= PXT * BAND[1]) yA.push(y);
  }
  const refBand = refAll.regs.filter((r) => r.cy >= yA[0] && r.cy <= yA[yA.length - 1]);
  const refAmp = amplitude(refBand, refM.Y, RW, L);
  const SHELL_ref = refAmp.baseMed;
  await pRef.close();
  say(`frozen axis L, DERIVED here over ${refAll.regs.length} reference regions = (${F(L[0], 12)}, ${F(L[1], 12)})`);
  say(`reference band stones n ${refBand.length}   admitted by amplitude() n ${refAmp.n}`);
  say(`SHELL_ref  RE-MEASURED IN THIS RUN  ${F(SHELL_ref)}`);

  const perStone = shellPerStone(refBand, refM.Y, RW, L);
  const admitted = perStone.filter((x) => x !== null);
  const identity = median(admitted) === SHELL_ref;
  say(`the bootstrap's own per-stone vector: ${admitted.length} admitted of ${refBand.length} band stones`);
  say(`  median of that vector === amplitude().baseMed ?  ${identity ? 'EXACT' : 'NO — ' + F(median(admitted))}`);
  if (!identity) throw new Error('the per-stone vector is not the statistic the bar is written against — abort');

  const rng = lcg(BOOT_SEED);
  const bStone = bootSE(perStone, B_RESAMPLE, rng, 'stone');
  const bValue = bootSE(perStone, B_RESAMPLE, lcg(BOOT_SEED + 1), 'value');
  const SE = bStone.se;
  const TOL = K_DECLARED * SE;
  const BAND_LO = SHELL_ref - TOL, BAND_HI = SHELL_ref + TOL;
  say('');
  say(`  BOOTSTRAP, unit = BAND STONE (DECLARED.txt D1, THE BAR)   n ${bStone.n}  B ${bStone.B}`);
  say(`     SE(p50) ${F(SE, 10)}     bootstrap mean of p50 ${F(bStone.mean, 10)}`);
  say(`  cross-check, unit = ADMITTED VALUE                         n ${bValue.n}  B ${bValue.B}`);
  say(`     SE(p50) ${F(bValue.se, 10)}     ratio to the bar's SE ${f(bValue.se / SE, 4)}`);
  say('');
  say(`  TOL = k x SE(p50) = ${K_DECLARED} x ${F(SE, 10)} = ${F(TOL, 10)}`);
  say(`  B7 BAND, RE-DERIVED   [${F(BAND_LO, 10)}, ${F(BAND_HI, 10)}]   width ${F(2 * TOL, 6)}`);
  say(`  the OLD band                  [0.9304, 0.9596]                   width 0.0292`);
  say(`  THE RE-DERIVED BAND IS ${f((2 * TOL) / 0.0292, 2)}x WIDER than the old one — the old width is ${f(0.0292 / (2 * TOL), 2)}x of the new.`);
  say(`  That is the direct consequence of A6-3 retiring a tolerance that was 20% of a gap OUR OWN`);
  say(`  BOARD defined, and replacing it with one that is a property of the REFERENCE alone. It is`);
  say(`  a much more permissive bar and it must be read as one, not as a tightening.`);
  say('');
  RESULT.bar = { L, SHELL_ref, nBand: refBand.length, nAdmitted: admitted.length, SE, seValue: bValue.se, TOL, BAND: [BAND_LO, BAND_HI] };

  /* ══ 1b. THE BOOTSTRAP'S OWN SANITY CHECK (DECLARED.txt D4) ──────────── */
  say('1b. THE BOOTSTRAP IS CHECKED AGAINST A KNOWN ANSWER BEFORE ITS TOLERANCE IS USED');
  say('-'.repeat(80));
  /* (a) SYNTHETIC. The median of n iid normals has asymptotic SE
   *     1/(2 f(m) sqrt(n)) = sqrt(pi/2)/sqrt(n) = 1.25331.../sqrt(n) — a NUMBER,
   *     so this arm compares the bootstrap against arithmetic, not against
   *     itself. Five independent draws per n, so the sample's own luck is
   *     visible rather than being the whole result. */
  const ASYM = Math.sqrt(Math.PI / 2);
  const gauss = (r) => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const synth = {};
  for (const n of [78, 312, 1248]) {
    const ses = [];
    for (let rep = 0; rep < 5; rep++) {
      const rr = lcg(BOOT_SEED + 100 * n + rep);
      const smp = Array.from({ length: n }, () => gauss(rr));
      ses.push(bootSE(smp, 2000, lcg(BOOT_SEED + 7 * n + rep), 'value').se);
    }
    const mn = ses.reduce((s, x) => s + x, 0) / ses.length;
    synth[n] = { mean: mn, expect: ASYM / Math.sqrt(n), ses };
    say(`  synthetic n ${String(n).padStart(4)}   bootstrap SE ${F(mn, 8)}   asymptotic ${F(ASYM / Math.sqrt(n), 8)}` +
        `   ratio ${f(mn / (ASYM / Math.sqrt(n)), 4)}`);
  }
  const sA1 = synth[78].mean / synth[312].mean, sA2 = synth[312].mean / synth[1248].mean;
  const inPct = (v, t, p) => Math.abs(v - t) <= p * t;
  const synthOK = [78, 312, 1248].every((n) => inPct(synth[n].mean, synth[n].expect, 0.15))
                  && inPct(sA1, 2, 0.15) && inPct(sA2, 2, 0.15);
  say(`  quadrupling n divides the SE by  ${f(sA1, 4)}  and  ${f(sA2, 4)}   (1/sqrt(n) predicts 2.0000)`);
  say(`  ARM (a) SYNTHETIC, known answer:  ${synthOK ? 'PASS' : 'FAIL'}`);
  /* (b) THE REAL SUBJECT'S OWN SCALING. Only n moves; the plug-in distribution
   *     is held fixed by thinning and by tiling. */
  const thin = admitted.filter((_, i) => i % 4 === 0);
  const tile = admitted.concat(admitted, admitted, admitted);
  const bThin = bootSE(thin, B_RESAMPLE, lcg(BOOT_SEED + 11), 'value');
  const bTile = bootSE(tile, B_RESAMPLE, lcg(BOOT_SEED + 12), 'value');
  const rB1 = bThin.se / bValue.se, rB2 = bValue.se / bTile.se;
  say(`  real subject   n ${bThin.n} -> SE ${F(bThin.se, 8)}   n ${bValue.n} -> SE ${F(bValue.se, 8)}   n ${bTile.n} -> SE ${F(bTile.se, 8)}`);
  say(`  quadrupling n divides the SE by  ${f(rB1, 4)}  and  ${f(rB2, 4)}   (1/sqrt(n) predicts 2.0000)`);
  const realOK = inPct(rB1, 2, 0.25) && inPct(rB2, 2, 0.25);
  say(`  ARM (b) REAL SUBJECT, 1/sqrt(n):  ${realOK ? 'PASS' : 'FAIL'}`);
  say(`  ==> THE DECLARED CHECK SAYS THE BOOTSTRAP IS ${synthOK && realOK ? 'VALIDATED — the tolerance above is a bar' : 'NOT VALIDATED — the tolerance above is a NUMBER, not a bar'}`);
  say('');
  RESULT.sanity = { synth, sA1, sA2, synthOK, real: { thin: bThin, full: bValue, tile: bTile, rB1, rB2, realOK } };

  /* ── POST-HOC, AND LABELLED AS SUCH. The two arms above are the DECLARED
   * check and their verdict stands as printed. These three do not move it;
   * they say how much of the failure is the bootstrap and how much is the
   * check's own construction, and they put an INDEPENDENT ruler beside the
   * tolerance so a reader is not left with one unvalidated number. ───────── */
  say('1c. POST-HOC DIAGNOSTICS — these do NOT move the verdict above, they explain it');
  say('-'.repeat(80));
  /* (i) the same synthetic arm with 40 draws instead of 5, so the estimate of
   *     the mean SE is tight and the 15% bound is being tested against the
   *     bootstrap rather than against the luck of five samples. */
  for (const n of [78, 312, 1248]) {
    const ses = [];
    for (let rep = 0; rep < 40; rep++) {
      const rr = lcg(BOOT_SEED + 991 * n + rep);
      const smp = Array.from({ length: n }, () => gauss(rr));
      ses.push(bootSE(smp, 800, lcg(BOOT_SEED + 13 * n + rep), 'value').se);
    }
    const mn = ses.reduce((s, x) => s + x, 0) / ses.length;
    const sd = Math.sqrt(ses.reduce((s, x) => s + (x - mn) * (x - mn), 0) / (ses.length - 1));
    say(`  (i)  synthetic n ${String(n).padStart(4)}  40 draws  mean bootstrap SE ${F(mn, 8)} +/- ${F(sd, 6)} (sd across draws)` +
        `   asymptotic ${F(ASYM / Math.sqrt(n), 8)}   ratio ${f(mn / (ASYM / Math.sqrt(n)), 4)}`);
  }
  say('       the bootstrap SE of a MEDIAN is a known-erratic estimator (its plug-in distribution is');
  say('       atomic, so the resampled median lands on a handful of order statistics). That is a');
  say('       property of the statistic A6-3 chose, not of this implementation.');
  /* (ii) AN INDEPENDENT RULER FOR THE SAME QUANTITY — the distribution-free
   *      order-statistic interval for a population median. Its coverage is
   *      EXACT binomial and it does not resample at all, so it cannot inherit
   *      the bootstrap's defect. Reported as an SE-equivalent: half the width
   *      of the interval whose exact coverage is nearest 68.27%. */
  const sortedAdm = admitted.slice().sort((a, b) => a - b);
  const nAd = sortedAdm.length;
  const lchoose = (n2, k) => { let s = 0; for (let i = 0; i < k; i++) s += Math.log(n2 - i) - Math.log(i + 1); return s; };
  const binPmf = (n2, k) => Math.exp(lchoose(n2, k) - n2 * Math.LN2);
  let bestCov = null;
  for (let d = 1; d < nAd / 2; d++) {
    const lo = Math.floor((nAd - 1) / 2) - d, hi = Math.ceil((nAd - 1) / 2) + d;
    if (lo < 0 || hi >= nAd) break;
    let cov = 0;
    for (let k = lo + 1; k <= hi; k++) cov += binPmf(nAd, k);
    if (!bestCov || Math.abs(cov - 0.6827) < Math.abs(bestCov.cov - 0.6827))
      bestCov = { d, lo, hi, cov, width: sortedAdm[hi] - sortedAdm[lo] };
  }
  const seOrder = bestCov.width / 2;
  say(`  (ii) INDEPENDENT RULER, distribution-free order statistics on the SAME 194 values:`);
  say(`       the interval [x(${bestCov.lo}), x(${bestCov.hi})] = [${F(sortedAdm[bestCov.lo], 8)}, ${F(sortedAdm[bestCov.hi], 8)}]` +
      ` has EXACT coverage ${f(bestCov.cov, 4)}`);
  say(`       SE-equivalent (half-width) ${F(seOrder, 8)}   against the bootstrap's ${F(SE, 8)}   ratio ${f(seOrder / SE, 4)}`);
  say(`       -> the tolerance is ${Math.abs(seOrder / SE - 1) < 0.25 ? 'CORROBORATED to within 25% by a ruler that does not resample' : 'NOT corroborated — the two rulers disagree by ' + f(100 * Math.abs(seOrder / SE - 1), 0) + '%'}`);
  RESULT.sanity.order = { lo: bestCov.lo, hi: bestCov.hi, cov: bestCov.cov, seOrder, ratio: seOrder / SE };
  say('');

  /* ══ 2. OUR BOARD OVER P_ZERO ────────────────────────────────────────── */
  say('2. OUR BOARD, OVER P_ZERO, ON THE PINNED + REPAIRED INSTRUMENT');
  say('-'.repeat(80));
  let drawn = 0, rejected = 0;
  const probes = [];
  for (let k = 0; k < 3; k++) {
    const p = await browser.newPage();
    const g = await grabOurs(p, PORT);
    const s = await shoot(p, g.P, { crack: 0 });
    drawn++; probes.push(s.sha);
    say(`  probe ${k + 1}  ${s.sha.slice(0, 16)}...`);
    await p.close();
  }
  const tally = new Map();
  for (const s of probes) tally.set(s, (tally.get(s) || 0) + 1);
  let modal = probes[0], mn = 0;
  for (const [s, c] of tally) if (c > mn) { mn = c; modal = s; }
  rejected += 3 - mn;
  say(`  modal ${modal.slice(0, 16)}... (${mn}/3)   == the pre-declared subject? ${modal === CANON.OFF ? 'YES' : 'NO'}`);
  if (modal !== CANON.OFF) throw new Error('the modal probe is not the pre-declared subject — abort');

  let p1 = null, g1 = null, sOffShip = null;
  for (let a = 1; a <= 8; a++) {
    const p = await browser.newPage();
    const g = await grabOurs(p, PORT);
    const s = await shoot(p, g.P, { crack: 0 });
    drawn++;
    if (s.sha !== CANON.OFF) { rejected++; say(`  attempt ${a} REJECTED ${s.sha.slice(0, 16)}...`); await p.close(); continue; }
    p1 = p; g1 = g; sOffShip = s; say(`  analysis page accepted on attempt ${a}`); break;
  }
  if (!p1) throw new Error('could not draw the pre-declared board in 8 attempts');
  say('');

  const R = roiOf(sOffShip, g1.P);
  const w = R.w, h = R.h;
  const cellOf = (r) => R.cellPxRow[Math.max(0, Math.min(h - 1, Math.round(r.cy)))] || PXT;
  const p50diam = (regs) => median(regs.map((r) => Math.sqrt(r.area) / cellOf(r)));

  /* P_ZERO — the pre-glow partition of the TREATMENT-OFF board (D5) */
  const sZeroSeed = await shoot(p1, g1.P, { ao: 0 });
  drawn++;
  const zeroOK = sZeroSeed.sha.startsWith(CANON.ZERO);
  if (!zeroOK) rejected++;
  const MzeroSeed = masks(sZeroSeed);
  const Czero = cobbles(sZeroSeed, MzeroSeed, R.roi);
  const Azero = regionsOf(Czero.lab, Czero.keep, R.roi, MzeroSeed, w, h, MIN_RAW, MAX_RAW);
  const P_ZERO = Azero.regs.filter((r) => r.cy >= R.bandY[0] && r.cy <= R.bandY[1]);
  /* G3 IS A PROPERTY OF THE PRE-GLOW PARTITION, so it is read on the pre-glow
   * partitions — the crack-OFF frame at each amplitude — and NOT by segmenting
   * the lit frame, which is the unrepaired path SEEDFIX replaced. Both are
   * printed so the difference is visible instead of chosen. */
  const MoffShip = masks(sOffShip);
  const Cship = cobbles(sOffShip, MoffShip, R.roi);
  const Aship = regionsOf(Cship.lab, Cship.keep, R.roi, MoffShip, w, h, MIN_RAW, MAX_RAW);
  const P_SHIP = Aship.regs.filter((r) => r.cy >= R.bandY[0] && r.cy <= R.bandY[1]);
  const G3pre = new Map([[1.4994, { p50: p50diam(P_SHIP), n: P_SHIP.length, seeds: Cship.nSeed }],
                         [0, { p50: p50diam(P_ZERO), n: P_ZERO.length, seeds: Czero.nSeed }]]);
  say(`  P_ZERO seed frame ${sZeroSeed.sha.slice(0, 16)}...  == POPFORK's fb5e788f...? ${zeroOK ? 'YES' : 'NO'}`);
  say(`  P_ZERO  seeds ${Czero.nSeed}   band stones ${P_ZERO.length}   p50 diameter ${f(p50diam(P_ZERO))} cells   <- THE PARTITION EVERYTHING BELOW IS READ OVER`);
  say(`  P_SHIP  seeds ${Cship.nSeed}   band stones ${P_SHIP.length}   p50 diameter ${f(p50diam(P_SHIP))} cells   (quoted for G3 only; nothing is measured over it)`);
  say(`  G3 (AMENDMENT 1 D): pre-glow p50 diameter moves ${f(p50diam(P_SHIP))} -> ${f(p50diam(P_ZERO))} cells = ` +
      `${((p50diam(P_ZERO) / p50diam(P_SHIP) - 1) * 100).toFixed(2)}%   wire is 10% -> ` +
      `${Math.abs(p50diam(P_ZERO) / p50diam(P_SHIP) - 1) > 0.10 ? 'TRIPPED' : 'inside'}`);
  RESULT.G3 = { shipP50: p50diam(P_SHIP), zeroP50: p50diam(P_ZERO), nShip: P_SHIP.length, nZero: P_ZERO.length };
  say('');

  /** THE SHELL'S TWO HALVES, SEPARATELY — and this is what turns the
   *  decomposition into evidence rather than a table of ratios. SHELL is
   *  DOWN/UP, so a term can move it by DARKENING THE BASE or by BRIGHTENING
   *  THE TOP, and those are different claims about the art: only the first is
   *  "carrying the base shadow". The two medians are taken over exactly the
   *  stones amplitude() admits, with the same frac 0.40 and the same floor 3,
   *  through the same downUp split — so their ratio per stone IS the value
   *  whose median is SHELL. (The MEDIAN of a ratio is not the ratio of the
   *  medians, so these two are reported as levels and as a direction, never
   *  recombined into SHELL.) */
  const halves = (regs, Y) => {
    const dn = [], up = [];
    for (const r of regs) {
      if (r.eroded.length < 30 || !planeRamp(r.eroded, Y, w, null) || r.shell.length < 12) continue;
      const st = r.shell.map((p) => ({ t: (p % w) * L[0] + (((p / w) | 0)) * L[1], y: Y[p] }))
        .sort((a2, b2) => a2.t - b2.t);
      const k = Math.max(3, Math.floor(st.length * 0.4));
      if (k > st.length) continue;
      let d = 0, u = 0;
      for (let i = 0; i < k; i++) d += st[i].y;
      for (let i = st.length - k; i < st.length; i++) u += st[i].y;
      dn.push(d / k); up.push(u / k);
    }
    return { down: median(dn), up: median(up), n: dn.length };
  };

  const measure = (shot, tag) => {
    const M = masks(shot);
    const a = amplitude(P_ZERO, M.Y, w, L);
    const H = halves(P_ZERO, M.Y);
    /* G3 is a SEGMENTATION statistic, so it is read two ways and both are
     * printed: over the FIXED population (which cannot move, by construction —
     * that is the point of a fixed population) and over a RE-SEGMENTATION of
     * this very frame, which is the stability wire AMENDMENT 1 D actually
     * wrote. Quoting only the first would be a wire that cannot trip. */
    const Ci = cobbles(shot, M, R.roi);
    const Ai = regionsOf(Ci.lab, Ci.keep, R.roi, M, w, h, MIN_RAW, MAX_RAW);
    const bandI = Ai.regs.filter((r) => r.cy >= R.bandY[0] && r.cy <= R.bandY[1]);
    const row = { tag, ao: shot.ao, crack: shot.crack, sha: shot.sha, black: shot.black, cam: shot.cam,
                  SHELL: a.baseMed, G1: a.fixedMed, G2: a.contactMed,
                  DOWN: H.down, UP: H.up, nHalf: H.n,
                  nBand: P_ZERO.length, nAmp: a.n, nContact: a.contactN,
                  G3fixed: p50diam(P_ZERO), G3reseg: p50diam(bandI), nReseg: bandI.length, seedReseg: Ci.nSeed };
    return row;
  };
  const verdict = (s) => (Math.abs(s - SHELL_ref) <= TOL ? 'IN BAND' : 'OUT');
  const sayRow = (r) => {
    say(`  ${r.tag}`);
    say(`     COB_AO_A ${f(r.ao)}   CRACK_A ${f(r.crack)}   frame sha256 ${r.sha.slice(0, 16)}...   pure-black ${r.black}   cam ${r.cam}`);
    say(`     SHELL ${F(r.SHELL)}   |SHELL - SHELL_ref| ${F(Math.abs(r.SHELL - SHELL_ref), 6)}   -> ${verdict(r.SHELL)}  (in units of TOL: ${f(Math.abs(r.SHELL - SHELL_ref) / TOL, 2)}x)`);
    say(`     G1 ${F(r.G1, 8)} (ref ${F(refAmp.fixedMed, 8)})   G2 ${F(r.G2, 8)} (ref ${F(refAmp.contactMed, 8)})`);
    say(`     the shell's two halves, separately: DOWN ${F(r.DOWN, 8)}   UP ${F(r.UP, 8)}   (n ${r.nHalf})`);
    const g3 = G3pre.get(r.ao);
    say(`     band n ${r.nBand}   amplitude n ${r.nAmp}   contact n ${r.nContact}`);
    say(`     G3 pre-glow p50 diam ${g3 ? f(g3.p50) + ' cells (n ' + g3.n + ', seeds ' + g3.seeds + ')' : 'n/a'}` +
        `   ·  the UNREPAIRED path, for contrast: ${f(r.G3reseg)} cells (n ${r.nReseg}, seeds ${r.seedReseg})`);
    RESULT.rows.push(r);
  };

  const sA0 = await shoot(p1, g1.P, { crack: 'RESTORE' });   // ao still 0
  drawn++; if (!sA0.sha.startsWith(CANON.A0)) rejected++;
  const rA0 = measure(sA0, 'COB_AO_A = 0        (the PROPOSED board)');
  const sShip = await shoot(p1, g1.P, { ao: 'RESTORE' });
  drawn++; if (!sShip.sha.startsWith(CANON.SHIP)) rejected++;
  const rShip = measure(sShip, 'COB_AO_A = 1.4994   (the SHIPPED board)');
  sayRow(rShip);
  say('');
  sayRow(rA0);
  say('');
  say(`  frame reproduction against POPFORK's published subjects:  A0 ${sA0.sha.startsWith(CANON.A0) ? 'EXACT' : 'DIFFERS ' + sA0.sha.slice(0, 16)}   SHIP ${sShip.sha.startsWith(CANON.SHIP) ? 'EXACT' : 'DIFFERS ' + sShip.sha.slice(0, 16)}`);
  say('');

  /* ══ 3. THE SUBSUMED DECOMPOSITION (A6-2 / DECLARED.txt D6) ──────────── */
  say('3. THE DECOMPOSITION — COB_AO_A HELD AT 0, ONE FURTHER TERM OFF AT A TIME, OVER P_ZERO');
  say('-'.repeat(80));
  /* the two hooks shot.mjs does not carry. Called on the page DIRECTLY rather
   * than through a forked shoot(): both invalidate recRaster and texBake
   * UNCONDITIONALLY (js/game.js:8086, 8114), so the following shoot() with no
   * state of its own re-renders from a dropped bake and cannot return a stale
   * number. shoot({}) calls neither crackA nor baseAO. */
  const hook = (name, a) => p1.evaluate((nm, v) => window.SwoobahGame.VIEW.RECESS[nm](v), name, a);
  const back = await shoot(p1, g1.P, { ao: 0 });
  drawn++; if (!back.sha.startsWith(CANON.A0)) rejected++;
  say(`  returned to the COB_AO_A = 0 state: ${back.sha === sA0.sha ? 'BYTE-IDENTICAL to the row above' : 'DIFFERS — ' + back.sha.slice(0, 16)}`);
  const BASE = rA0.SHELL;
  const decomp = [];
  const addD = (name, how, row) => {
    decomp.push({ name, how, ...row, dSHELL: row.SHELL - BASE, dG1: row.G1 - rA0.G1, dG2: row.G2 - rA0.G2,
                  dDOWN: 100 * (row.DOWN / rA0.DOWN - 1), dUP: 100 * (row.UP / rA0.UP - 1) });
    RESULT.decomp.push(decomp[decomp.length - 1]);
  };
  /* THE HYPOTHESIS A6-1 NAMES, TESTED DIRECTLY AND NOT INFERRED FROM TWO
   * POINTS. Tim's words: "COB_BEV came down 0.30 -> 0.18 as G1's named remedy
   * ... so lowering it may already have delivered the base shadow." That is a
   * claim about the MOVE, not about the term's total contribution, so the term
   * is walked across the move: 0 (gone) · 0.18 (shipped) · 0.30 (pre-remedy) ·
   * 0.45 (beyond, so the shape is bracketed on both sides and a monotonicity is
   * measured rather than assumed). Every value is a PROBE through the hook. The
   * shipped constant does not move. */
  const bevLadder = [];
  for (const bv of [0, 0.18, 0.30, 0.45]) {
    await hook('bev', bv);
    const s = await shoot(p1, g1.P, {}); drawn++;
    const m = measure(s, `bev ${bv}`);
    const rb = await p1.evaluate(() => window.SwoobahGame.VIEW.RECESS.bev());
    bevLadder.push({ bev: bv, readBack: rb, ...m });
  }
  const sBev = { sha: bevLadder[0].sha };
  addD('COB_BEV  0.18 -> 0', 'hook VIEW.RECESS.bev(0)', bevLadder[0]);
  await hook('bev', null);
  const sBevBack = await shoot(p1, g1.P, {}); drawn++;
  const bevRestored = sBevBack.sha === sA0.sha;
  say('');
  say('  THE HYPOTHESIS A6-1 NAMES, WALKED ACROSS THE MOVE IT IS ABOUT (COB_BEV 0.30 -> 0.18):');
  say('     COB_BEV   read-back    SHELL over P_ZERO      DOWN         UP        G1');
  for (const b of bevLadder)
    say(`     ${b.bev.toFixed(2).padEnd(9)} ${f(b.readBack).padEnd(12)} ${F(b.SHELL).padEnd(22)} ${F(b.DOWN, 7).padEnd(12)} ${F(b.UP, 7).padEnd(10)} ${F(b.G1, 7)}`);
  const mono = bevLadder.every((b, i) => i === 0 || b.SHELL <= bevLadder[i - 1].SHELL);
  const dMove = bevLadder[1].SHELL - bevLadder[2].SHELL;   // 0.18 minus 0.30
  say(`     monotone falling in COB_BEV? ${mono ? 'YES' : 'NO'}`);
  say(`     THE MOVE ITSELF, 0.30 -> 0.18:  SHELL ${F(bevLadder[2].SHELL, 10)} -> ${F(bevLadder[1].SHELL, 10)}   d ${(dMove >= 0 ? '+' : '') + dMove.toFixed(6)}`);
  say(`     -> lowering COB_BEV ${dMove > 0 ? 'RAISED the shell, i.e. it REMOVED base shadow. THE HYPOTHESIS IS REFUTED.'
       : 'LOWERED the shell, i.e. it ADDED base shadow. The hypothesis survives this test.'}`);
  RESULT.bevLadder = bevLadder.map((b) => ({ bev: b.bev, readBack: b.readBack, SHELL: b.SHELL, DOWN: b.DOWN, UP: b.UP, G1: b.G1, sha: b.sha }));
  say('');

  await hook('crackA', 0);
  const sCk = await shoot(p1, g1.P, {}); drawn++;
  addD('CRACK_A  1.4523 -> 0', 'hook VIEW.RECESS.crackA(0)', measure(sCk, 'crack off'));
  await hook('crackA', null);
  const sCkBack = await shoot(p1, g1.P, {}); drawn++;
  const ckRestored = sCkBack.sha === sA0.sha;
  say(`  restore controls: bev(null) ${bevRestored ? 'returns the exact A0 frame' : 'DOES NOT — ' + sBevBack.sha.slice(0, 16)}` +
      ` · crackA(null) ${ckRestored ? 'returns the exact A0 frame' : 'DOES NOT — ' + sCkBack.sha.slice(0, 16)}`);

  /* the two terms with no hook, served by substitution (D7) */
  /* ⚠ THE SECOND ORIGIN GETS THE SAME FINGERPRINT GATE AS THE FIRST, and run 1
   * of this file is why. It drew ONE page per substituted build and the
   * SUB-IDENTITY control came back 8d10ba5e... against 2db84fc7..., which reads
   * like "the substitution path is unusable". DIAG.txt measured it instead: the
   * COLD second origin returned the canonical frame EXACTLY, a warmed page
   * returned 8d10ba5e, and the NEXT page on that same warmed origin returned
   * the canonical frame again — i.e. 8d10ba5e is an OFF-FRAME of instrument
   * non-determinism #4 (HANDOFF 4.0d, UNKNOWN AND GATED), differing in 3135 px
   * of 2,249,559 inside ONE 42x95 box. The gate is the sanctioned remedy and
   * run 1 simply failed to apply it here. It is applied to every page below,
   * and every rejected page is counted into the rate. */
  const GATE_TRIES = 6;
  const subShot = async (label2, mutate, want = null) => {
    SUB_SRC = mutate(SHIP_SRC);
    const seen = [];
    for (let a = 1; a <= GATE_TRIES; a++) {
      const p = await browser.newPage();
      let s = null, g = null;
      try {
        g = await grabOurs(p, PORT_SUB);
        s = await shoot(p, g.P, { crack: 'RESTORE', ao: 0 });
      } finally { await p.close(); }
      drawn++; seen.push(s.sha);
      if (want && s.sha !== want) { rejected++; say(`     ${label2} attempt ${a} REJECTED ${s.sha.slice(0, 16)}...`); continue; }
      if (!want) {
        /* no pre-declared subject exists for a build that has never been
         * rendered, so 4.0d's own procedure applies: draw until a hash REPEATS,
         * and that repeated hash is the modal subject. */
        const first = seen.indexOf(s.sha);
        if (first === seen.length - 1) { if (a > 1) rejected++; continue; }
        say(`     ${label2} subject confirmed on attempt ${a} (${s.sha.slice(0, 16)}..., seen ${seen.filter((x) => x === s.sha).length}x)`);
      }
      return { s, g, label: label2, seen };
    }
    throw new Error(`${label2}: the gate could not confirm a subject in ${GATE_TRIES} draws — ${seen.map((x) => x.slice(0, 8)).join(' ')}`);
  };
  const idn = await subShot('SUB-IDENTITY', (s) => s, sA0.sha);
  const subIdOK = idn.s.sha === sA0.sha;
  say(`  CONTROL SUB-IDENTITY  the substituting server with NO substitution: ` +
      `${subIdOK ? 'BYTE-IDENTICAL to the main page (' + idn.s.sha.slice(0, 16) + '...)' : 'DIFFERS — ' + idn.s.sha.slice(0, 16) + '... vs ' + sA0.sha.slice(0, 16) + '...'}` +
      `   cam ${idn.s.cam === sA0.cam ? 'same' : 'DIFFERENT'}`);
  const bevSub = await subShot('COB_BEV sub', (s) => setConst(s, 'COB_BEV', 0), bevLadder[0].sha);
  const rBevSub = measure(bevSub.s, 'bev off, substituted');
  const subHookOK = Math.abs(rBevSub.SHELL - decomp[0].SHELL) < 1e-12;
  say(`  CONTROL SUB-vs-HOOK   COB_BEV = 0 by substitution SHELL ${F(rBevSub.SHELL)} vs by hook ${F(decomp[0].SHELL)}` +
      `   ${subHookOK ? 'IDENTICAL' : 'DIFFER by ' + F(rBevSub.SHELL - decomp[0].SHELL, 4)}` +
      `   frames ${bevSub.s.sha === sBev.sha ? 'byte-identical' : 'differ'}`);
  say('');
  if (subIdOK && subHookOK) {
    const ct = await subShot('COB_CONTACT sub', (s) => setConst(s, 'COB_CONTACT', 0));
    addD('COB_CONTACT 0.22 -> 0', 'substituted build', measure(ct.s, 'contact off'));
    const gd = await subShot('COB_GROUT_D sub', (s) => setConst(s, 'COB_GROUT_D', 0));
    addD('COB_GROUT_D 0.60 -> 0', 'substituted build', measure(gd.s, 'grout depth off'));
  } else {
    say('  !! a substitution control FAILED — COB_CONTACT and COB_GROUT_D are reported UNMEASURED');
  }
  /* and the term itself, on the same scale, so the four are read against
   * something rather than against each other */
  addD('COB_AO_A 0 -> 1.4994 [ON]', 'hook VIEW.RECESS.baseAO', rShip);

  say('  TERM SWITCHED OFF          SHELL over P_ZERO      d SHELL      d G1        d G2      d DOWN    d UP     served by');
  for (const d of decomp)
    say(`  ${d.name.padEnd(26)} ${F(d.SHELL).padEnd(21)} ${(d.dSHELL >= 0 ? '+' : '') + d.dSHELL.toFixed(6)}   ` +
        `${(d.dG1 >= 0 ? '+' : '') + d.dG1.toFixed(4)}   ${(d.dG2 >= 0 ? '+' : '') + d.dG2.toFixed(4)}   ` +
        `${((d.dDOWN >= 0 ? '+' : '') + d.dDOWN.toFixed(1) + '%').padStart(7)}  ${((d.dUP >= 0 ? '+' : '') + d.dUP.toFixed(1) + '%').padStart(7)}   ${d.how}`);
  say('');
  say(`  BASELINE (COB_AO_A = 0, everything else shipped)  SHELL ${F(BASE)}   DOWN ${F(rA0.DOWN, 7)}   UP ${F(rA0.UP, 7)}   SHELL_ref ${F(SHELL_ref)}`);
  say('  a POSITIVE d SHELL means removing the term lifts the shell ratio. WHICH HALF MOVED DECIDES WHAT THAT MEANS:');
  say('    d DOWN >> 0 with d UP ~ 0   the term was DARKENING THE BASE — it really was carrying base shadow');
  say('    d UP   << 0 with d DOWN ~ 0 the term was BRIGHTENING THE TOP — the shell ratio was reading a highlight,');
  say('                                not a base shadow, and calling it a base shadow would be wrong');
  say('');

  /* ══ 4. C-G1 (ii-b) — OWNED BY iib.mjs, AND HERE IS WHY ─────────────────
   * Run 1 of this file decided C-G1 (ii-b) on ONE draw per arm and read PASS.
   * Run 2 decided it on ONE draw per arm and read FAIL — on 8d10ba5e..., the
   * hash DIAG.txt had already identified as an OFF-FRAME. A pass/fail identity
   * settled on a single draw off an instrument with a known low-rate off-frame
   * is a coin toss, and it landed both ways. It is therefore MOVED OUT of this
   * file to output/stones/B7PZERO/iib.mjs, which draws N = 5 fresh pages PER
   * ARM by the SAME rule on both arms, prints every hash either arm produced,
   * and compares modal to modal — a form that can still fail, because two
   * genuinely different boards cannot share a modal. It is not re-run here:
   * one test, one owner. */
  say('4. C-G1 (ii-b) — RUN BY output/stones/B7PZERO/iib.mjs, ON A DISTRIBUTION, NOT ON ONE DRAW');
  say('-'.repeat(80));
  say('  see IIB.txt. Deciding a byte-identity on ONE draw off an instrument with a known');
  say('  low-rate off-frame is a coin toss: this file read PASS on run 1 and FAIL on run 2,');
  say('  the FAIL being 8d10ba5e..., the hash DIAG.txt had already named as an off-frame.');
  say('');

  /* ══ 5. THE FINGERPRINT GATE'S RATE ──────────────────────────────────── */
  say('5. THE FINGERPRINT GATE (HANDOFF 4.0d) — REPORTED AS A NUMBER, AS IT MUST BE EVERY RUN');
  say('-'.repeat(80));
  say(`  pages/frames drawn ${drawn}   rejected / off-subject ${rejected}   rate ${f(rejected / drawn, 4)}`);
  say(`  escalation wire: 1 in 10 -> ${(rejected / drawn) > 0.1 ? 'EXCEEDED — the hunt happens now' : 'not exceeded'}`);
  RESULT.gate = { drawn, rejected, rate: rejected / drawn };
  say('');

  await p1.close();
  say('VERDICT LINES, so they cannot be assembled afterwards');
  say('-'.repeat(80));
  say(`  SHELL_ref ${F(SHELL_ref, 10)}   SE(p50) ${F(SE, 10)}   TOL ${F(TOL, 10)}   band [${F(BAND_LO, 10)}, ${F(BAND_HI, 10)}]`);
  say(`  COB_AO_A 1.4994 -> SHELL ${F(rShip.SHELL, 10)}  ${verdict(rShip.SHELL)}   (${f(Math.abs(rShip.SHELL - SHELL_ref) / TOL, 1)}x TOL from the reference)`);
  say(`  COB_AO_A 0      -> SHELL ${F(rA0.SHELL, 10)}  ${verdict(rA0.SHELL)}   (${f(Math.abs(rA0.SHELL - SHELL_ref) / TOL, 1)}x TOL from the reference)`);
  say('');
  say('  HOW WRONG WOULD THE SE HAVE TO BE TO FLIP EITHER VERDICT — because the declared');
  say('  validation of the bootstrap FAILED, the verdicts are quoted with their robustness:');
  say(`     to put COB_AO_A = 0 OUT of band, the true SE would have to be ${f(SE / (Math.abs(rA0.SHELL - SHELL_ref) / K_DECLARED), 1)}x SMALLER than measured`);
  say(`     to put COB_AO_A = 1.4994 IN band, it would have to be ${f((Math.abs(rShip.SHELL - SHELL_ref) / K_DECLARED) / SE, 1)}x LARGER`);
  say(`     both verdicts therefore survive any SE within a factor of ${f(Math.min(SE / (Math.abs(rA0.SHELL - SHELL_ref) / K_DECLARED), (Math.abs(rShip.SHELL - SHELL_ref) / K_DECLARED) / SE), 1)}x of the one measured.`);
  RESULT.robust = {
    shrinkToFailZero: SE / (Math.abs(rA0.SHELL - SHELL_ref) / K_DECLARED),
    growToPassShip: (Math.abs(rShip.SHELL - SHELL_ref) / K_DECLARED) / SE,
  };
  writeFileSync(join(HERE, 'BAR.txt'), out.join('\n') + '\n');
  writeFileSync(join(HERE, 'BAR.json'), JSON.stringify(RESULT, null, 1));
  console.log('\nwrote BAR.txt / BAR.json');
} catch (e) {
  console.error('FAILED:', (e && e.stack) || e);
  writeFileSync(join(HERE, 'BAR.txt'), out.join('\n') + '\n\nFAILED: ' + ((e && e.stack) || e) + '\n');
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
  subServer.close();
}
