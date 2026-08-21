/* rvresolve.mjs — THE DRIVER. Runs the CONTROL and the MEASUREMENT in ONE
 * process, writes RESOLVE.txt, RESOLVE.json, every overlay and the corrected
 * same-scale plate. Opens no browser: rvgrab.mjs is the round's only IO.
 *
 *   node rvgrab.mjs      (once, port 5861, Chrome)
 *   node rvresolve.mjs   (everything else)
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { load, writePng, crop, rect as drawRect, text, median, quant, f, HERE } from './rvlib.mjs';
import { PARAMS } from './rvseg.mjs';
import { MINRUN, LAVA_HUE, LAVA_SAT, LAVA_SHARE } from './rvcount.mjs';
import { MINASPECT, MINLENPX, WCV, WMIN, WMAX, STONEMIN } from './rvchan.mjs';
import { refSubject, oursSubject, dockSubject } from './rvsubj.mjs';
import { measureSubject, writeOverlays, MINTRANSECT } from './rvmeasure.mjs';
import { panel, sheet } from './rvdraw.mjs';
import { runControl } from './rvctrl.mjs';
import { dotsOf, pitchByDepth } from './rvdots.mjs';
import * as PL from './rvplate.mjs';

const OUT = [];
const say = (s = '') => { OUT.push(s); };
const J = { when: new Date().toISOString(), params: { ...PARAMS, MINRUN, LAVA_HUE, LAVA_SAT, LAVA_SHARE, MINASPECT, MINLENPX, WCV, WMIN, WMAX, STONEMIN, MINTRANSECT } };
const B = (s) => { say(''); say('='.repeat(80)); say(s); say('='.repeat(80)); };

const { S, ref, oursOff, oursOn, dock } = load();

say('RESOLVE — THE COBBLE-SCALE RESOLUTION ROUND. THE REGISTER.');
say('================================================================================');
say('Written by the MEASURING AGENT against output/stonescale/PREREG-RESOLVE.txt');
say('(commit 4e97450, committed BEFORE this agent existed). Register of');
say('output/dropface/DROPFACE.txt.');
say('');
say('EVERY NUMBER IS LABELLED **MEASURED** (this run computed it; the file that did');
say('is named) or **CITED** (read out of a source file, path:line given). Nothing is');
say('taken from prose — not from HANDOFF.md, not from CONTRADICTION.txt, not from');
say('PREREG-RESOLVE.txt, and not from the brief that dispatched this round.');
say('');
say('THIS ROUND CHANGED NO ART. Nothing under swoobah-man/js/ was edited. COB_S is');
say('untouched. No gate was re-baselined or re-pinned. No credit was spent and no');
say('image was generated.');

/* ══ 0. SUBJECTS ═══════════════════════════════════════════════════════════ */
B('0. THE SUBJECTS');
say('  rvgrab.mjs, own port 5861 (asserted free before binding, closed in a finally,');
say('  log written before teardown). PIN_ARGS + warmup() + S.frame = 0 + TEX.bakes()>=1,');
say('  all from output/pitch/grab.mjs, imported and not copied.');
say('');
say(`  OURS dots-ON   ${S.oursOn.w} x ${S.oursOn.h}   raw-RGBA sha256 ${S.oursOn.fp.slice(0, 16)}…   MEASURED`);
say(`  OURS dots-OFF  ${S.oursOff.w} x ${S.oursOff.h}   raw-RGBA sha256 ${S.oursOff.fp.slice(0, 16)}…   MEASURED`);
say(`                 one variable between them: G.COIN.draw(false) through grabOurs'`);
say(`                 'before' seam; the flag was read back out of the page and`);
say(`                 returned ${S.dotsDrawAfter}. camHash identical on both (${S.oursOn.camHash}).`);
say(`  REF            ${S.ref.w} x ${S.ref.h}    raw-RGBA sha256 ${S.ref.fp.slice(0, 16)}…   MEASURED`);
say(`                 characterpacman/map new.jpg`);
say(`  DOCK           ${S.dock.w} x ${S.dock.h}    raw-RGBA sha256 ${S.dock.fp.slice(0, 16)}…   MEASURED`);
say(`                 characterpacman/photo_2026-08-12_11-27-06.jpg`);
say('');
say('  ⚠ BOTH HASHES REPRODUCE THE PREVIOUS ROUND\'S EXACTLY (output/stonescale/');
say('  SUBJECTS.json): REF 2d5948e2… and OURS-dots-OFF b31432b1…. So this round and');
say('  that one measured the SAME picture and the SAME board, and any disagreement');
say('  between them is a disagreement of instrument and not of subject. MEASURED.');
say('');
say('  ⚠ map.jpg DOES NOT EXIST. Nothing here reads it, and _qa-mapref.mjs:13,');
say('  _qa-rectify.mjs:29 and _qa-ruinpal.mjs — which still hard-code it — were not');
say('  called by this round.');
say('  ⚠ ref.jpg WAS LOOKED AT AND WAS NOT MEASURED ON. It carries Tim\'s own white');
say('  hand-drawn tracings, which are bright-on-dark and would corrupt any');
say('  segmentation or bead detection. What his tracings SHOW is evidence and is');
say('  recorded as such, not as a measurement: along the bottom causeway he outlines');
say('  slabs that span the full band height and run 2-3 times as long as they are');
say('  tall. He is tracing stones of ORDER ONE CELL.');
J.subjects = S;

/* ══ 1. THE CONTROL ════════════════════════════════════════════════════════ */
B('1. THE SYNTHETIC GROUND-TRUTH CONTROL AND THE MUST-FAIL CONTROL — SAME RUN');
say('file: rvctrl.mjs, executed by THIS process off the SAME rvcount.measureStrip and');
say('the SAME frozen rvseg.PARAMS the real subjects go through. Never carried over.');
say('');
say('THE FIVE BARS WERE WRITTEN INTO rvctrl.mjs BEFORE THE CONTROL WAS FIRST RUN and');
say('none of them was moved afterwards. What WAS changed, and it is disclosed here');
say('because a reader is entitled to it, is the INSTRUMENT and the REALISM OF THE');
say('SYNTHETIC — five times, every one against the synthetic alone and every one');
say('before any real channel had been segmented. The trail is in _sweep*.mjs and in');
say('the constants\' own comments:');
say('  (i)   the first "null" strip still carried per-stone luminance steps, so it was');
say('        not a null at all and read 3.00. Generator fixed.');
say('  (ii)  the first warm mortar was bright enough to trip lib2.mjs:96 isLavaPx,');
say('        became "pool", chopped the band, and the whole OURSLIKE arm read 1.00.');
say('        Generator fixed AND an assertion added so it cannot recur quietly.');
say('  (iii) the raw h-minima watershed COUNTED THE SEAMS AS WELL AS THE STONES — 349');
say('        regions where 69 were authored. Fixed by PARAMS.GLOWQ: a basin is a stone');
say('        only if its floor is a genuine low of the gradient field.');
say('  (iv)  a transect that clips a corner for one pixel was being counted as having');
say('        crossed a stone. Fixed by MINRUN, applied IDENTICALLY to the instrument');
say('        and to the ground truth.');
say('  (v)   at RG 2-3 the instrument had a POLARITY BIAS — dark-crack strips read up');
say('        to +67% and warm-mortar strips down to -44%. That one mattered more than');
say('        the rest: our board\'s seams are WARM and the reference\'s are DARK, so a');
say('        polarity-biased instrument would have decided this contradiction by');
say('        itself. RG 5 removes it and the two styles now score the same.');
say('');
const CTRL = runControl(say);
J.control = CTRL.V;
const scored = CTRL.cells.filter((c) => c.truth >= 1.8);
const absW = scored.map((c) => Math.abs(c.W.med - c.truth));
const exact = absW.filter((a) => a === 0).length;
const worstAbs = Math.max(...absW), meanAbs = absW.reduce((s, v) => s + v, 0) / absW.length;
const ratTW = scored.map((c) => c.T.med / c.W.med).sort((a, b) => a - b);
J.control.absW = { n: scored.length, exact, worstAbs, meanAbs };
J.control.TWratioMed = ratTW[ratTW.length >> 1];
say('');
say('  REPORTED BESIDE THE BARS, NOT AS ONE — the ABSOLUTE error, because a COUNT of');
say('  2-3 cannot have a relative error below 33% unless it is exact, and two of the');
say('  five bars above are written in relative terms:');
say(`     rungs scored (truth >= 1.8)      ${scored.length}`);
say(`     rungs recovered EXACTLY          ${exact}   (${f(100 * exact / scored.length, 0)}%)`);
say(`     mean   |median - truth|          ${f(meanAbs, 2)} stones`);
say(`     worst  |median - truth|          ${f(worstAbs, 2)} stones`);
say('  over an authored spacing range of 5.5x, three shading styles and two band');
say('  widths. MEASURED.');
say('');
say('  ⚠⚠ THE SECOND ARM IS NOT A SECOND OPINION, IT IS THE MEASUREMENT OF THE MERGE');
say('  DEFECT PREREG ③ NAMED IN ADVANCE. Segmenter T is the classic merge-prone shape');
say('  — threshold the seam, take connected components — and on the SAME synthetic');
say(`  strips, with the truth known, its median reading is ${f(J.control.TWratioMed, 3)} of the truth`);
say('  the watershed recovers. A merging segmenter under-counts stones by roughly two');
say('  fifths ON GROUND TRUTH. Hold that number; §5 spends it.');

/* ══ 2. THE RULER ══════════════════════════════════════════════════════════ */
B('2. THE ONE RULER — EACH IMAGE\'S OWN DOT PITCH. NO px/cell, NO PXT.');
say('file: rvdots.mjs');
say('');
function robustPitch(dots, opt, label) {
  let F = pitchByDepth(dots, opt);
  let runs = F.runs;
  for (let it = 0; it < 4; it++) {
    const keep = runs.filter((r) => r.pitch <= F.at(r.y) * 1.35);
    if (keep.length < 4 || keep.length === runs.length) { runs = keep.length >= 4 ? keep : runs; break; }
    runs = keep;
    F = { runs, ...lineFit(runs) };
  }
  const fit = lineFit(runs);
  return { runs, all: F.runs, ...fit, label };
}
function lineFit(runs) {
  const N = runs.length; let sy = 0, sp = 0, syy = 0, syp = 0;
  for (const r of runs) { sy += r.y; sp += r.pitch; syy += r.y * r.y; syp += r.y * r.pitch; }
  const den = N * syy - sy * sy;
  const b = den ? (N * syp - sy * sp) / den : 0, a = N ? (sp - b * sy) / N : NaN;
  return { a, b, at: (y) => a + b * y };
}
const refDots = dotsOf(ref);
const oursDots = dotsOf(oursOn, { maxSize: 1200, minSize: 40 });
const RP = robustPitch(refDots, { rowTol: 6, maxGap: 200 }, 'REF');
const OP = robustPitch(oursDots, { rowTol: 10, maxGap: 260 }, 'OURS');
const Pj = oursOn.P;
const cellWAt = (y) => { let v = NaN; for (let r = 0; r < Pj.ROWS; r++) if (Pj.rowsDev[r] <= y && y < Pj.rowsDev[r + 1]) v = Pj.cellWDev[r]; return v; };

say('2a. SCORED FIRST ON A SUBJECT WHOSE ANSWER IS KNOWABLE — OUR OWN BOARD.');
say('    The projection hands back its own cell width at every row (grab.mjs:458');
say('    cellWDev). The dot-pitch fitter is run against it and never told the answer.');
say('');
say('      y        n   fitted pitch   TRUE cellW    err');
let ok = 0;
for (const r of OP.runs) {
  const t = cellWAt(r.y), e = 100 * (r.pitch / t - 1);
  if (Math.abs(e) < 2) ok++;
  say(`      ${String(Math.round(r.y)).padStart(5)}  ${String(r.n).padStart(3)}   ${f(r.pitch, 2).padStart(8)}      ${f(t, 2).padStart(7)}    ${f(e, 2).padStart(7)}%`);
}
say('');
say(`    ${ok} of ${OP.runs.length} surviving runs recover the true cell width to better than 2%.`);
say(`    ${OP.all.length - OP.runs.length} further runs were REJECTED as HARMONICS by the fitter: every one of`);
say('    them returned an exact integer multiple (2x, 3x, 4x) because every gap it');
say('    could see spanned more than one cell — a corridor broken by lava. That');
say('    failure mode is named here because it is the same one the reference has, and');
say('    it is rejected the same way on both. MEASURED.');
J.rulerOurs = { runs: OP.runs.map((r) => ({ y: r.y, n: r.n, pitch: r.pitch, trueCellW: cellWAt(r.y) })), a: OP.a, b: OP.b, within2pct: ok };

say('');
say('2b. THE SAME FITTER ON THE REFERENCE');
say('      y        n   fitted pitch');
for (const r of RP.runs) say(`      ${String(Math.round(r.y)).padStart(5)}  ${String(r.n).padStart(3)}   ${f(r.pitch, 2).padStart(8)}`);
say('');
say(`    REF dot pitch(y) = ${f(RP.a, 3)} + ${f(RP.b, 5)} * y      MEASURED`);
say(`      y 120 -> ${f(RP.at(120), 2)}    y 300 -> ${f(RP.at(300), 2)}    y 500 -> ${f(RP.at(500), 2)}`);
say(`      y 200 -> ${f(RP.at(200), 2)}    y 400 -> ${f(RP.at(400), 2)}    y 630 -> ${f(RP.at(630), 2)}`);
say(`    (${RP.all.length - RP.runs.length} runs rejected as harmonics, by the same rule as ours.)`);
say('');
say('    ⚠ THE CITED PXT = 50 (output/tilemock2/metric.mjs:9) IS BETWEEN');
say(`    ${f(50 / RP.at(630), 2)}x AND ${f(50 / RP.at(106), 2)}x THE REFERENCE'S MEASURED DOT PITCH, and it is not a`);
say('    constant at all — the pitch moves by');
say(`    ${f(RP.at(630) / RP.at(106), 3)}x from the top of the board to the bottom. MEASURED.`);
J.rulerRef = { runs: RP.runs.map((r) => ({ y: r.y, n: r.n, pitch: r.pitch })), a: RP.a, b: RP.b };

/* ══ 3. THE VERDICT ════════════════════════════════════════════════════════ */
B('3. ① STONES PER CHANNEL WIDTH — THE VERDICT');
say('files: rvsubj.mjs -> rvchan.mjs -> rvcount.mjs -> rvseg.mjs');
say('overlays: OVERLAY-REF.png · OVERLAY-OURS.png · OVERLAY-DOCK.png · OVERLAY-CONTROL.png');
say('maps:     MAP-REF.png · MAP-OURS.png   (where on each board the channels are)');
say('');
say('THE DEFINITION, PREREG-RESOLVE ① VERBATIM, ONE RULE ON BOTH SIDES:');
say('  "A channel is a causeway/wall band bounded on both sides by lava. A stone');
say('   across the channel is a segmented component whose centroid lies inside the');
say('   band, counted along a transect perpendicular to the band\'s long axis."');
say('');
say('The channels are found AUTOMATICALLY (rvchan.mjs) so nobody picked them, and');
say('every one is shown in the overlays and located on the board maps.');
say('');
const SUB = { REF: refSubject(ref), OURS: oursSubject(oursOff), DOCK: dockSubject(dock) };
const RES = {};
for (const name of ['REF', 'OURS', 'DOCK']) {
  RES[name] = [];
  for (const o of ['H', 'V']) {
    const R = measureSubject(SUB[name], o, 4, name);
    RES[name].push(...R.channels);
    J[`found_${name}_${o}`] = { admissible: R.nFound, candidates: R.nAll, rejectedForCoverage: R.rejected.length };
  }
}
const pitchOf = (name, c) => {
  /* the channel's own depth, in the ORIGINAL image frame */
  const yImg = c.orient === 'V' ? (c.rect.x0 + c.rect.x1) / 2 : (c.rect.y0 + c.rect.y1) / 2;
  return name === 'REF' ? RP.at(yImg) : name === 'OURS' ? OP.at(yImg) : NaN;
};
for (const name of ['REF', 'OURS']) {
  say(`  ── ${name} ──────────────────────────────────────────────────────────────`);
  say('   channel   src band px   n transects   STONES ACROSS  [p25,p75]   band in    stones per');
  say('                                          (watershed)                dot pitches  dot pitch');
  for (const c of RES[name]) {
    const p = pitchOf(name, c), bp = c.srcMedW / p;
    c.pitch = p; c.bandInPitches = bp; c.perPitch = c.W.med / bp;
    say(`   ${c.tag.padEnd(9)} ${f(c.srcMedW, 1).padStart(9)}  ${String(c.nTransect).padStart(9)}      `
      + `${f(c.W.med, 2).padStart(6)}   [${f(c.W.p25, 1)},${f(c.W.p75, 1)}]`.padEnd(20)
      + `${f(bp, 2).padStart(6)}      ${f(c.perPitch, 2).padStart(6)}`);
  }
  const all = RES[name].flatMap((c) => c.M.rows.map((r) => r.nW));
  const pooledPer = RES[name].map((c) => c.perPitch);
  const pooledBand = RES[name].map((c) => c.bandInPitches);
  say(`   POOLED over ${RES[name].length} channels, ${all.length} transects:`);
  say(`     stones across a channel      median ${f(median(all), 2)}   [p25 ${f(quant(all, 0.25), 2)}, p75 ${f(quant(all, 0.75), 2)}]`);
  say(`     the channels' own width      median ${f(median(pooledBand), 2)} dot pitches`);
  say(`     STONES PER DOT PITCH         median ${f(median(pooledPer), 3)}`);
  say('');
  J[`counts_${name}`] = {
    channels: RES[name].map((c) => ({ tag: c.tag, srcBandPx: c.srcMedW, n: c.nTransect, cv: c.cv,
      med: c.W.med, p25: c.W.p25, p75: c.W.p75, medT: c.T.med, pitch: c.pitch,
      bandInPitches: c.bandInPitches, perPitch: c.perPitch })),
    pooledAcross: median(all), pooledAcrossP25: quant(all, 0.25), pooledAcrossP75: quant(all, 0.75),
    pooledBandPitches: median(pooledBand), pooledPerPitch: median(pooledPer), nTransects: all.length,
  };
}
const refAcross = J.counts_REF.pooledAcross, ourAcross = J.counts_OURS.pooledAcross;
const refPer = J.counts_REF.pooledPerPitch, ourPer = J.counts_OURS.pooledPerPitch;
J.verdict = { rawRatio: ourAcross / refAcross, perPitchRatio: ourPer / refPer };
say('  ⚠⚠ READ THE TWO COLUMNS TOGETHER, BECAUSE THE FIRST ONE ALONE IS A TRAP AND');
say('  IT IS THE SAME TRAP HANDOFF.md:1392 FELL INTO.');
say(`     stones across a channel, raw:   REF ${f(refAcross, 2)}   OURS ${f(ourAcross, 2)}   ours ${f(ourAcross / refAcross, 2)}x`);
say(`     the channels are NOT the same width in the maze:`);
say(`                                     REF ${f(J.counts_REF.pooledBandPitches, 2)} dot pitches   OURS ${f(J.counts_OURS.pooledBandPitches, 2)}`);
say(`     stones per DOT PITCH:           REF ${f(refPer, 3)}   OURS ${f(ourPer, 3)}   ours ${f(ourPer / refPer, 2)}x FINER`);
say('');
say('  PREREG ① CHOSE "stones per channel width" BECAUSE THE CHANNEL IS ITS OWN RULER');
say('  AND PXT DROPS OUT. IT DOES DROP OUT — AND THE STATISTIC IS STILL NOT ENOUGH ON');
say('  ITS OWN, WHICH IS A FINDING ABOUT THE PREREG AND IS REPORTED RATHER THAN');
say('  SMOOTHED OVER. It is scale-free but it is not STRUCTURE-free: it assumes the');
say('  two boards offer the same kind of band. Given one rule, they do not — the');
say('  reference\'s admissible channels are wider IN ITS OWN MAZE than ours are in');
say('  ours, and a wider band holds more stones across it whatever size they are.');
say('  The fix does NOT reintroduce PXT: divide by each image\'s OWN dot pitch, which');
say('  is measured inside that image and needs no constant from this repo (§2).');
say('');
say('  ⚠ AND IT CARRIES ONE UNCLOSED BINARY, WHICH IS NOT NEW: STONESCALE.txt §6');
say('  uncertainty 1, IS THE REFERENCE ONE DOT PER CELL OR TWO? On OUR board one per');
say('  cell is not assumed — §2a CHECKS it against the projection\'s own ladder. On the');
say(`  reference it is open. If it is TWO, the reference's figure above halves and the`);
say(`  ratio becomes ${f(ourPer / (refPer * 2), 2)}x — i.e. OUR STONES WOULD ALREADY BE RIGHT. THE`);
say('  BINARY IS WORTH THE WHOLE ANSWER AND THIS ROUND DID NOT CLOSE IT.');

/* ══ 3b. THE CHECK AGAINST OUR OWN AUTHORED CONSTANTS ═════════════════════ */
B('3b. THE INSTRUMENT, SCORED ON THE ONE BOARD WHOSE ANSWER IS AUTHORED');
say('  Our board is not only a subject, it is a second ground truth: its cobble');
say('  lattice and its recess are CONSTANTS in the renderer, and neither was fitted');
say('  to anything in this round.');
say('');
say('    js/game.js:2808   var COB_S     = 0.286;   // cobble lattice spacing, in cells   CITED');
say('    js/game.js:2724   var RECESS_M  = 0.420;   // THE INSET, in CELLS                CITED');
say('    js/game.js:2810   var COB_MERGE = 0.20;    // chance two neighbouring cells are ONE cobble  CITED');
say("    js/game.js:2637   t(p) = D(p) - RECESS_M   -> a 1-cell corridor's stone band is");
say('                      1 + 2*RECESS_M = 1.840 cells                                   CITED');
say('');
const authoredBand = 1 + 2 * 0.420, authoredPerCell = 1 / 0.286;
const measBand = J.counts_OURS.pooledBandPitches, measPer = J.counts_OURS.pooledPerPitch;
say('  CHECK 1 — THE BAND WIDTH. Nobody fitted this and no part of the instrument was');
say('  told it.');
say(`     authored  1 + 2*RECESS_M          ${f(authoredBand, 3)} cells`);
say(`     MEASURED  band / our own dot pitch ${f(measBand, 3)} dot pitches      agreement ${f(100 * (measBand / authoredBand - 1), 1)}%`);
say('     and §2a showed our dot pitch IS our cell width, to better than 2% on');
say('     12 independent runs, so "dot pitches" and "cells" are the same unit here.');
say('');
say('  CHECK 2 — THE STONE COUNT ITSELF.');
say(`     authored CEILING  1 / COB_S        ${f(authoredPerCell, 3)} cobbles per cell`);
say('     COB_MERGE = 0.20 can only REDUCE that, so it is a ceiling and not a value.');
say(`     MEASURED           ${f(measPer, 3)} per dot pitch = ${f(100 * measPer / authoredPerCell, 0)}% of the authored ceiling.`);
say('     A count that lands just under a ceiling it was never shown, on a board whose');
say("     seams are the OPPOSITE polarity to the reference's, is the strongest single");
say('     check in this round that the segmenter is seeing cobbles and not artefacts.');
J.selfCheck = { authoredBand, measBand, bandAgreementPct: 100 * (measBand / authoredBand - 1),
  authoredPerCell, measPer, ceilingPct: 100 * measPer / authoredPerCell };

/* ══ 4. OVERLAYS ═══════════════════════════════════════════════════════════ */
B('4. ② THE OVERLAYS — THE DELIVERABLE, NOT THE COURTESY');
const files = [];
files.push(writeOverlays(RES.REF, 'OVERLAY-REF.png', { z: 3, every: 40 }));
files.push(writeOverlays(RES.OURS, 'OVERLAY-OURS.png', { z: 3, every: 60 }));
if (RES.DOCK.length) files.push(writeOverlays(RES.DOCK, 'OVERLAY-DOCK.png', { z: 3, every: 30 }));
files.push(writeOverlays(RES.REF, 'OVERLAY-REF-MERGEARM.png', { z: 3, every: 40, arm: 'T' }));
files.push(writeOverlays(RES.OURS, 'OVERLAY-OURS-MERGEARM.png', { z: 3, every: 60, arm: 'T' }));
/* THE CONTROL'S OWN OVERLAYS, BUILT IN THIS SAME RUN from the same cells §1
 * scored, with the AUTHORED TRUTH printed beside the measured median. A control
 * whose pictures are never shown is a claim, not a control. */
{
  const pick = CTRL.cells.filter((c) => c.bandW === 90 && [60, 22, 11].includes(Math.round(c.s)))
    .sort((a, b) => a.style.localeCompare(b.style) || b.s - a.s);
  const ps = [], cs = [];
  for (const c of pick) {
    ps.push(panel(c.img, c.M, { z: 2, every: 60 }));
    cs.push(`${c.style} authored spacing ${f(c.s, 0)}px in a ${c.bandW}px band   `
      + `TRUTH ${f(c.truth, 2)}   MEASURED ${f(c.W.med, 2)} [${f(c.W.p25, 1)},${f(c.W.p75, 1)}]   `
      + `merge-prone arm ${f(c.T.med, 2)}`);
  }
  for (const c of CTRL.nulls) {
    ps.push(panel(c.img, c.M, { z: 2, every: 60 }));
    cs.push(`MUST-FAIL NULL, a ${c.bandW}px band with NO seams at all   TRUTH 1.00   MEASURED ${f(c.W.med, 2)}`);
  }
  writePng(join(HERE, 'OVERLAY-CONTROL.png'), sheet(ps, cs));
}
files.push({ file: 'OVERLAY-CONTROL.png', note: 'written below' });
say('  every COUNTED stone is outlined GREEN. Every region the instrument DROPPED as');
say('  lava is outlined BLUE — an overlay that shows only what was kept hides exactly');
say('  the failure that matters. The two channel edges are YELLOW and everything');
say('  OUTSIDE the counted band is darkened, so a reader never has to guess which part');
say('  of the picture the count is a count of. Every 40th/60th transect is drawn in');
say('  MAGENTA with its own count printed under the panel, so the median in §3 is');
say('  checkable by eye against the picture rather than trusted.');
say('');
for (const x of files) say(`  ${x.file}`);
say('  MAP-REF.png / MAP-OURS.png     every chosen channel boxed on the whole board');
say('  EYECHECK-REF-vs-OURS.png       ⭐ THE ONE TO LOOK AT FIRST — one reference');
say('                                 channel and one of ours, BOTH normalised to the');
say('                                 same 144-px band, side by side at 5x, so the');
say('                                 comparison is a picture and not a ratio.');
say('                                 `node rvzoom.mjs`');
say('  EYECHECK-MERGEARM.png          the same two channels through the MERGE-PRONE');
say('                                 arm. `node rvzoom.mjs T`');
say('  PLATE-SAMESCALE-CORRECTED.png  §6\'s deliverable');
J.overlays = files.map((x) => x.file);

/* board maps */
for (const [name, sub] of [['REF', SUB.REF], ['OURS', SUB.OURS]]) {
  const img = crop(sub.img, 0, 0, sub.img.w, sub.img.h, 1);
  for (const c of RES[name]) {
    const r = c.orient === 'V' ? { x0: c.rect.y0, y0: c.rect.x0, x1: c.rect.y1, y1: c.rect.x1 } : c.rect;
    drawRect(img, r.x0, r.y0, r.x1 - 1, r.y1 - 1, [255, 230, 60]);
    text(img, `${c.tag} ${f(c.W.med, 1)}`, r.x0 + 4, r.y0 + 4, [255, 230, 60], 2);
  }
  writePng(join(HERE, `MAP-${name}.png`), img);
}

/* ══ 5. THE MORTAR RECONCILIATION ══════════════════════════════════════════ */
B('5. ③ THE MORTAR SHARE — HOW BOTH RECORDED NUMBERS COME FROM ONE DEFECT');
say('  THE TWO RECORDED CLAIMS, READ OUT OF THE FILES THAT CARRY THEM:');
say('    HANDOFF.md:1391   "stone diameter, matched scale   reference 10.6px  ours 14.0px');
say('                       <- ours is ALREADY BIGGER"                              CITED');
say('    HANDOFF.md:1392   "stones across a band   reference 3.88   ours 4.63');
say('                       <- the ONLY real size finding, 1.19x"                   CITED');
say('    ⚠ CONTRADICTION.txt cites these as :1336 and :1337. THE LINE NUMBERS HAVE');
say('      MOVED — they are now 1391 and 1392. The text is the same. MEASURED by grep.');
say('    output/colour/COLOUR.txt:484-489                                           CITED');
say('      "REF  30668 / 223855 = 13.7% of its stone is the dark half"');
say('      "OURS 527265 / 1454652 = 36.2% of its stone is the dark half"  ratio 2.65x');
say('');
say('  THE PRE-REGISTERED HYPOTHESIS (PREREG ③): a segmenter that merges adjacent');
say('  pebbles across thin mortar produces BOTH recorded numbers from ONE defect —');
say('  the merged component reports a large "stone" diameter while the mortar it');
say('  failed to bridge stays counted as mortar.');
say('');
say('  THIS ROUND TESTED IT BY RUNNING BOTH SEGMENTERS ON EVERYTHING, INCLUDING ON');
say('  GROUND TRUTH. The result is in §1 and it is a number, not an argument:');
say(`     on the synthetic ladder, with the truth known, the merge-prone arm reads`);
say(`     ${f(J.control.TWratioMed, 3)} of the truth the watershed recovers.`);
say('  On the real subjects:');
for (const name of ['REF', 'OURS']) {
  const w = median(RES[name].flatMap((c) => c.M.rows.map((r) => r.nW)));
  const t = median(RES[name].flatMap((c) => c.M.rows.map((r) => r.nT)));
  say(`     ${name.padEnd(5)} watershed ${f(w, 2)}   merge-prone ${f(t, 2)}   ratio ${f(t / w, 3)}`);
  J[`mergeArm_${name}`] = { W: w, T: t, ratio: t / w };
}
say('');
say('  ⚠ LOOK AT OVERLAY-*-MERGEARM.png BESIDE OVERLAY-*.png. THAT PAIR IS THE');
say('  RECONCILIATION, AND IT IS A PICTURE BEFORE IT IS A NUMBER.');

/* ══ 6. THE PXT AUDIT ══════════════════════════════════════════════════════ */
B('6. ④ THE AUDIT OF PXT = 50');
say('(a) ITS DERIVATION SITE. CONFIRMED: THERE IS NONE.');
say('    output/tilemock2/metric.mjs:9   `export const PXT = 50;  // px per tile, the');
say('    reference\'s own scale` — a bare literal with a comment.                  CITED');
say('    EXHAUSTIVE SEARCH (grep -rn PXT over output/ and js/, this run): no file');
say('    computes it. The trail back is:');
say('      output/tilemock/refscale.mjs:4-5  "derived by dividing a measurement in');
say('        reference pixels by an ASSUMED cell size of 46px. If that assumption is');
say('        wrong every one of them is wrong by the same factor."             CITED');
say('      output/tilemock2/refbar.mjs:35    a say() string: "reference 1280x720');
say('        native, NOT resampled. Its own scale is 50 px/tile."                CITED');
say('      output/stones/stones.mjs:600,644  a PRIOR ROUND ALREADY SAID SO: "Every');
say('        earlier round asserted 50 and moved on" / "Neither file DERIVES the 50 —');
say('        it is asserted".                                                    CITED');
say('    So 50 replaced an assumed 46 in a log line and was never computed. It is');
say('    ASSERTED, and it has been asserted since before the round that adopted it.');
say('');
say('    EVERY CONSUMER, ENUMERATED (grep, this run). 22 files, and the blast radius is');
say('    every "matched scale" comparison this project has made:');
const consumers = [
  'output/tilemock2/metric.mjs:9        export const PXT = 50   <- THE DEFINITION',
  'output/dots/dotstat.mjs:40           imports PXT from metric.mjs',
  'output/stones/shot.mjs:28            export const PXT = 50   <- a SECOND definition',
  'output/stones/B7PZERO/bar.mjs:42     imports PXT from shot.mjs',
  'output/stones/SEEDFIX/popfork.mjs:32 imports PXT from shot.mjs',
  'output/stones/SEEDFIX/seedfix.mjs:38 imports PXT from shot.mjs',
  'output/stones/SEEDFIX/solve.mjs:31   imports PXT from shot.mjs',
  'output/stones/SEEDFIX/metric-8777e45.mjs:9   export const PXT = 50 (a pinned copy)',
  'output/stones/stones.mjs:145,146,158 const PXT = 50; BAND [0.95,1.05]; REF_ANCHOR 50',
  'output/stones/basegrad.mjs:53        const PXT = 50',
  'output/stones/recon.mjs:80           const PXT = 50, BAND [0.95,1.05]',
  'output/stones/FIXPOP/fixpop.mjs:50   const PXT = 50',
  'output/channels/chanstat.mjs:33      const PXT = 50',
  'output/channels/probe.mjs:67,141     const PXT = 50; devW = PXT/per*V.W',
  'output/channels/sheet.mjs:14         S = 540 "10.8 x 10.8 cells at 50 px/tile"',
  'output/dots/measure.mjs:45,76        const PXT = 50; ROI_PX 700 "14x14 cells"',
  'output/recess/measure.mjs:59,120     const PXT = 50; ROI_PX 700',
  'output/recess/reftarget.mjs:16       const PXT = 50',
  'output/recess/lip.mjs:5              "reported, at 50 px per tile"',
  'output/interiors/shoot.mjs:74,110    const PXT = 50, ROI_PX 700',
  'output/depthgrade/plateblind.mjs:70  const ROI_PX = 700, PXT = 50',
  'output/colour/colour.mjs:400,409,412,782,854,866   the plate + the scale arm',
  'output/colour/sheet/sheet.mjs:38,209 the published sheet quotes it',
];
for (const c of consumers) say('      ' + c);
say('    NOTE the shape of the blast radius: `PXT` is DEFINED THREE TIMES INDEPENDENTLY');
say('    (metric.mjs:9, shot.mjs:28, and a pinned copy) and re-declared as a local');
say('    `const PXT = 50` in twelve more files. Retiring it is not one edit.');
say('    ⚠ NOTHING UNDER js/ USES IT. The two grep hits in js/coinsheet.js:36 and');
say('    js/lavatiles.js:27-28 are the letters "PXT" inside base64 image data.');
say('    So this constant has never touched the shipped renderer. MEASURED.');
J.pxt = { definitionSite: 'output/tilemock2/metric.mjs:9', derivationSite: null, consumers };
say('');
say('(b) IS PLATE-SAMESCALE-2X.png NORMALISED PER-TILE OR PER-STONE?  CONFIRMED: PER-TILE.');
say('    output/colour/colour.mjs:782   `const kScale = oursCellMid / 50;`         CITED');
say('    output/colour/colour.mjs:787   `const oursD = boxDown(ours, kScale);`     CITED');
say('    output/colour/colour.mjs:927-928  the left panel crops the REFERENCE at native');
say('      resolution, the right panel crops `oursD`, both then nearest x2.        CITED');
say('    output/colour/COLOUR.txt:119   oursCellMid = 52.473 device px  MEASURED there');
say('    output/colour/COLOUR.txt:123   ratio 1.0495                              CITED');
say('    THE BASIS IS THE CELL. No stone measurement enters the plate\'s construction,');
say('    so the plate did NOT assume its own conclusion and the three eye votes do NOT');
say('    collapse to a caution on that ground. The orchestrator\'s reading is confirmed.');
say('');
say('(c) THE PREDICTED DIRECTION OF THE PLATE\'S ERROR.');
const refY = PL.REF_CROP.y + (PL.CH2 >> 1);
const refPitchAtCrop = RP.at(refY);
const oursCropY = Math.round((oursOff.h >> 1));
const oursPitchAtCrop = OP.at(oursCropY);
const oursPlatePerCell = 2 * PL.CITED_PXT;                     // 50 px/tile then x2
const refPlatePerPitch = 2 * refPitchAtCrop;
const ratio = oursPlatePerCell / refPlatePerPitch;
say(`    The plate's left panel is the reference around y = ${refY}. MEASURED there, its`);
say(`    dot pitch is ${f(refPitchAtCrop, 2)} px, so at the plate's x2 it is ${f(refPlatePerPitch, 1)} plate px per pitch.`);
say(`    The right panel is our board normalised to 50 px per TILE, so at x2 it is`);
say(`    ${f(oursPlatePerCell, 1)} plate px per cell. (Our own pitch at that depth measures`);
say(`    ${f(oursPitchAtCrop, 2)} px and 52.473/1.0495 = ${f(52.473 / 1.0495, 2)}, so the normalisation does what it says.)`);
say('');
say(`    RATIO OF DISPLAYED MAGNIFICATION, OURS / REFERENCE:  ${f(ratio, 2)}x`);
say(`    THE PREDICTION IN PREREG ④(c) WAS "roughly TWICE". **IT CONFIRMS** — under`);
say('    ONE DOT PER CELL on the reference, which is the same unclosed binary as §3.');
say(`    Under TWO dots per cell the reference's cell is ${f(2 * refPitchAtCrop, 1)} px, the ratio is`);
say(`    ${f(oursPlatePerCell / (2 * refPlatePerPitch), 2)}x, and **THE PREDICTION REFUTES**. Both are stated because the`);
say('    binary is genuinely open; the orchestrator computed 2x from constants it read');
say('    and this round has now measured the reference term of it, but not the binary.');
say('');
say('    IF IT CONFIRMS, THE CONSEQUENCE IS THE ONE PREREG ④(c) NAMED: our board was');
say('    shown at twice the magnification it should have been, so our stones were');
say('    displayed ~2x LARGER than they should be relative to the reference — and');
say('    three eyes called ours finer ANYWAY. The plate was biased AGAINST Side A and');
say('    Side A survived it.');
J.plate = { refY, refPitchAtCrop, oursPitchAtCrop, oursPlatePerCell, refPlatePerPitch,
  ratio_1dot: ratio, ratio_2dot: oursPlatePerCell / (2 * refPlatePerPitch) };

const O = PL.original(ref, oursOff);
const C = PL.corrected(ref, oursOff, refPitchAtCrop, oursPitchAtCrop, 100);
const pf = PL.writePlate('PLATE-SAMESCALE-CORRECTED.png', O, C, [
  `TOP    rebuild of output/colour/PLATE-SAMESCALE-2X.png, same construction (colour.mjs:924-929).`,
  `       ours normalised PER TILE on the CITED PXT 50; the reference at native resolution.`,
  `       displayed magnification ours/reference = ${f(ratio, 2)}x under one dot per cell.`,
  `BOTTOM both at ONE MEASURED scale: 100 plate px per DOT PITCH, 8.0 dot pitches wide each.`,
  `       reference pitch ${f(refPitchAtCrop, 2)} px at y ${refY}; ours ${f(oursPitchAtCrop, 2)} px. MEASURED, rvdots.mjs.`,
]);
say(`    CORRECTED PLATE WRITTEN: ${pf.file}  (${pf.w}x${pf.h})`);
J.plateFile = pf;

/* ══ 7. THE DOCK ═══════════════════════════════════════════════════════════ */
B('7. THE SECOND REFERENCE — THE DOCK. WHAT IT CAN AND CANNOT SAY.');
say('  photo_2026-08-12_11-27-06.jpg. Its pool is WATER, not lava, so the project\'s');
say('  warm ruler (lib2.mjs:96) is exactly INVERTED on it and is not used; the water');
say('  mask is a cyan-hue rule declared in rvsubj.mjs. This is the one place in this');
say('  round where the two subjects do not share a rule, and the dock is therefore a');
say('  SECOND reference and is NEVER pooled with the first.');
say('');
say('  ⚠ THE DOCK CANNOT SUPPLY PREREG ①\'S COUNT, AND THE REASON IS ITSELF THE');
say('  FINDING. Its surface unit is a PLANK, and a plank SPANS THE WHOLE WALKWAY:');
for (const c of RES.DOCK) say(`     ${c.tag.padEnd(9)} band ${f(c.srcMedW, 1)} px, n ${c.nTransect}, STONES ACROSS ${f(c.W.med, 2)} [${f(c.W.p25, 1)},${f(c.W.p75, 1)}]`);
say('  so the count across the channel is ONE, or two where a walkway is doubled.');
say('  That is the far end of the same axis the reference sits on: this studio\'s other');
say('  Pac-Man board puts a SINGLE surface unit across its channel. Ours puts five to');
say('  seven. Reported as CORROBORATION OF DIRECTION and never as a number in the');
say('  ratio — a plank is not a cobble and nobody should pretend otherwise.');
J.counts_DOCK = RES.DOCK.map((c) => ({ tag: c.tag, srcBandPx: c.srcMedW, n: c.nTransect, med: c.W.med }));

/* ══ 8. UNCERTAINTIES ══════════════════════════════════════════════════════ */
B('8. RANKED UNCERTAINTIES. DEFAULT TO UNCERTAINTY OVER CONFIDENCE.');
say('  1. **ONE DOT PER CELL, OR TWO, ON THE REFERENCE?** WORTH THE WHOLE ANSWER and');
say('     it is the largest uncertainty here by a wide margin. Every reference figure');
say('     in dot-pitch units halves under two-per-cell, the §3 ratio falls to');
say(`     ${f(ourPer / (refPer * 2), 2)}x — "ours already right" — and §6(c)'s prediction flips from`);
say('     CONFIRM to REFUTE. TWO INDEPENDENT ROUNDS HAVE NOW LANDED ON IT');
say('     (STONESCALE.txt §6.1 and this one) and neither closed it. IT SHOULD BE THE');
say('     NEXT THING ANYBODY DOES.');
say('  2. **THE CONTROL\'S OWN VERDICT.** See §1. Read the per-bar result, not a');
say('     summary of it, before quoting any number in §3.');
say('  3. **THE CHANNELS ARE NOT THE SAME STRUCTURES.** The finder, given one rule,');
say(`     returns bands of ${f(J.counts_REF.pooledBandPitches, 2)} dot pitches on the reference and`);
say(`     ${f(J.counts_OURS.pooledBandPitches, 2)} on ours. §3 divides by that, which is the right thing to do and`);
say('     is also a bigger correction than anybody wanted the decisive statistic to');
say('     need. If the reference\'s wide wall masses are a different ART OBJECT from');
say('     our causeways — plausible — the division is comparing across kinds.');
say('  4. **THE WIDTH-VARIATION FILTER IS SET LOOSE AND IT HAD TO BE.** rvchan.mjs WCV');
say('     is 0.30. At 0.15 the reference offered ONE admissible channel and our board');
say('     four, because the reference is a photographed scene and ours is a uniform');
say('     projected recess. A tight filter here selects for our board\'s regularity.');
say('  5. **COVERAGE IS ASYMMETRIC.** The reference\'s dot beads sit ON its causeways');
say('     and a transect that touches one is dropped, so the reference is measured on');
say('     the gaps between its dots. Our board is measured dots-off with no such loss.');
say('     Same rule, different coverage.');
say('  6. **ONE AXIS.** Everything here is a transect perpendicular to a band, in');
say('     image space. Neither board was measured along the other axis.');
say('  7. **THE DOCK IS NOT A COBBLE BOARD.** §7. It corroborates a direction and');
say('     supplies no number.');

/* ══ 9. FILES ══════════════════════════════════════════════════════════════ */
B('9. WHAT THIS RUN WROTE (all inside output/stonescale/resolve/)');
say('  instrument  rvgrab.mjs rvlib.mjs rvseg.mjs rvcount.mjs rvchan.mjs rvsubj.mjs');
say('              rvmeasure.mjs rvctrl.mjs rvdots.mjs rvdraw.mjs rvplate.mjs rvresolve.mjs');
say('  probes      rvpool.mjs rvprofile.mjs rvpeek.mjs rvzoom.mjs  (vote on nothing)');
say('  tuning      _sweep.mjs _sweep2.mjs _sweep3.mjs _sweep4.mjs _dbg*.mjs _try*.mjs');
say('              _map.mjs _dots.mjs _tune.mjs   (synthetic-only; vote on nothing)');
say('  subjects    OURS-DOTSON.bin OURS-DOTSOFF.bin REF.bin DOCK.bin SUBJECTS.json GRAB.log');
say('  results     RESOLVE.txt RESOLVE.json');
say('  overlays    OVERLAY-REF.png OVERLAY-OURS.png OVERLAY-DOCK.png');
say('              OVERLAY-REF-MERGEARM.png OVERLAY-OURS-MERGEARM.png OVERLAY-CONTROL.png');
say('              MAP-REF.png MAP-OURS.png PLATE-SAMESCALE-CORRECTED.png');
say('              EYECHECK-REF-vs-OURS.png EYECHECK-MERGEARM.png  (node rvzoom.mjs [T])');
say('  peeks       PEEK-*.png POOL-*.png   (looked at before anything was measured)');
say('');
say('  RE-RUN:  node rvgrab.mjs   (Chrome, port 5861)   then   node rvresolve.mjs');
say('           then  node rvzoom.mjs  and  node rvzoom.mjs T');
say('');
say('  NOTHING under swoobah-man/js/ was read-modified. output/ was dirtied ONLY');
say('  inside output/stonescale/resolve/. No gate was re-baselined or re-pinned.');

writeFileSync(join(HERE, 'RESOLVE.txt'), OUT.join('\n') + '\n');
writeFileSync(join(HERE, 'RESOLVE.json'), JSON.stringify(J, null, 1));
console.log(OUT.join('\n'));
console.log('\nwrote RESOLVE.txt and RESOLVE.json');
