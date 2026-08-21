/* face3c.mjs — THE RUN. PREREG output/joint/PREREG-3c.txt (2aa4097, amended c2d37de).
 *
 * THREE STATES, EACH MEASURED, IN THIS ORDER — the prereg's own method constraint:
 *   S0  shipped                     the control, measured FIRST (house law 1)
 *   S1  S0 + the face               the NUMERATOR of the inversion only
 *   S2  S1 + the far-trough sign    the denominator too
 *
 * Every arm is ONE PAGE, ONE FIELD, ONE BROWSER PROCESS, served off the SAME
 * js/game.js with the state set through VIEW.RECESS's seams immediately before
 * the render (grab.mjs's `before`). smoke.mjs is the control that makes that
 * legal: S0 through the seams is BYTE-IDENTICAL to js/game.js at git HEAD.
 *
 * P1 and P2 are measured with output/dropface/facedet.mjs UNCHANGED — the same
 * classifier, the same walks, the same paired estimator that produced the
 * numbers the prereg registered. Not a lookalike.
 *
 *   node output/face3c/face3c.mjs
 */
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, warmup, grabOurs, grabRef, fp256, savePng } from '../pitch/grab.mjs';
import { oursRoi, crop, nnUp, blank, blit } from '../dropface/dflib.mjs';
import { prepare } from '../dropface/facedet.mjs';
import { classify, REF_ROI } from '../joint/jlib.mjs';
import { serveF, build, troughs, HERE, ROOT, f, pad } from './f3lib.mjs';

const PORT = 5477;
const MSHIP = 0.469, MLADDER = [0.396, 0.430, 0.469];
const K = 0.458;
const QMAX = 160;
/* the mock's own walk window — DROPMOCK.txt:8 (band rows 1220..1262) inside the
 * walk window its table was taken over, "boundary rows 1180..1382" */
const WIN = [1180, 1382];

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const git = (c) => { try { return execSync(c, { cwd: join(ROOT, '..') }).toString().trim(); } catch { return '?'; } };

/* THE MOCK'S FACE, ported to the device frame — routeB2.mjs:28-40 VERBATIM.
 * It is the instrument B1 compares the RENDERED face against, so it has to be
 * the same arithmetic the mock's coupling used: q = the distance UP the column
 * to the nearest stone, hb = crackdet's band half-width AT THAT boundary pixel,
 * eaten iff q <= K * 2 * hb. */
function faceMask(P, w, h, k) {
  const F = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!P.WC.pool[i]) continue;
    let q = 0;
    for (let t = 1; t <= QMAX; t++) { if (y - t < 0) break; if (P.stone[(y - t) * w + x]) { q = t; break; } }
    if (!q) continue;
    const hb = P.BC.hb[(y - q) * w + x];
    if (!(hb > 0)) continue;
    if (q <= k * 2 * hb) F[i] = 1;
  }
  return F;
}

const STATE = {
  S0: 'V.RECESS.face(false); V.RECESS.farTrough(false);',
  S1: 'V.RECESS.face(true);  V.RECESS.farTrough(false);',
  S2: 'V.RECESS.face(true);  V.RECESS.farTrough(true);',
  S1n: 'V.RECESS.face(true);  V.RECESS.farTrough(false); V.RECESS.faceComp(false);',
  /* THE SIGN WITHOUT THE FACE. Not pre-registered — added because B2 stopped the
   * face and the two halves are independent, so the denominator half needs its
   * own P1/P2 if anyone is to decide about it separately. */
  S0f: 'V.RECESS.face(false); V.RECESS.farTrough(true);',
};

const browser = await launch();
let server = null;
try {
  server = serveF(PORT, {});
  await warmup(browser, PORT);

  async function shoot(state, m) {
    if (server) { await new Promise((r) => server.close(r)); server = null; }
    server = serveF(PORT, { m: m === MSHIP ? null : m });
    const page = await browser.newPage();
    const img = await grabOurs(page, PORT, STATE[state]);
    const seen = await page.evaluate(() => {
      const R = window.SwoobahGame.VIEW.RECESS;
      return { M: R.M, face: R.face(), far: R.farTrough(), comp: R.faceComp(), K: R.faceK(),
               counts: R.counts(), lava: R.lava() };
    });
    await page.close();
    if (Math.abs(seen.M - m) > 1e-9) throw new Error(`page reports M ${seen.M}, asked ${m}`);
    const R = oursRoi(img);
    const C = classify(img);
    let roiPx = 0, nW = 0, nP = 0;
    for (let i = 0; i < img.w * img.h; i++) { if (!R.roi[i]) continue; roiPx++; nW += C.warm[i]; nP += C.pool[i]; }
    return { state, m, img, seen, fp: fp256(img), R, C, roiPx, warm: nW / roiPx, pool: nP / roiPx, nW, nP };
  }

  say('STEP 3c — THE DROP FACE LANDS IN THE RENDERER');
  say('='.repeat(112));
  say(`repo HEAD ${git('git rev-parse --short HEAD')}   js/game.js blob (working tree) ${git('git hash-object swoobah-man/js/game.js')}`);
  say(`  the face at K = ${K} of the local stone band width; RECESS_M stays at ${MSHIP} on disk (PREREG-3c AMENDMENT 1)`);
  say('');
  say('B0  THE SCALING LINE, QUOTED FROM THE CALL GRAPH');
  for (const g of ['var faceHK = FACE_K \\* (FACE_COMP', 'var faceH = faceHK \\* FC_bw']) {
    const hit = git(`git grep -n "${g}" -- swoobah-man/js/game.js`) ||
                execSync(`grep -n "${g.replace(/\\/g, '')}" js/game.js`, { cwd: ROOT }).toString().trim();
    say('    ' + hit.replace(/^swoobah-man\//, ''));
  }
  say('    -> H_row = FACE_K * bandWidth(row) * lipComp.  `lipW` appears nowhere in the face path.');
  say('');

  /* ── PART 1 — THE THREE STATES AT THE SHIPPED INSET ─────────────────────── */
  say('='.repeat(112));
  say('PART 1 — S0 / S1 / S2 AT m = 0.469.  THE CONTROL IS MEASURED FIRST.');
  say('='.repeat(112));
  const A = {};
  for (const s of ['S0', 'S1', 'S2']) A[s] = await shoot(s, MSHIP);

  /* the reference, decoded by the same Chrome */
  const rp = await browser.newPage();
  const refImg = await grabRef(rp);
  await rp.close();
  const refC = classify(refImg);
  let refTot = 0, refW = 0;
  for (let y = REF_ROI.y0; y < REF_ROI.y1; y++) for (let x = REF_ROI.x0; x < REF_ROI.x1; x++) {
    const i = y * refImg.w + x; refTot++; refW += refC.warm[i];
  }

  say('  state   face   farTrough   comp    fp256              geometric lava   board-space face px   ROI warm%   ROI pool%');
  for (const s of ['S0', 'S1', 'S2']) {
    const a = A[s], c = a.seen.counts;
    say(`  ${s}      ${pad(a.seen.face, 5)}   ${pad(a.seen.far, 9)}   ${pad(a.seen.comp, 5)}   ${a.fp.slice(0, 16)}   ` +
        `${pad(f(100 * a.seen.lava, 2), 13)}%   ${pad(c.face, 19)}   ${pad(f(100 * a.warm, 2), 9)}%   ${pad(f(100 * a.pool, 2), 9)}%`);
  }
  say(`  ROI px ${A.S0.roiPx}   ·   REFERENCE ROI warm ${f(100 * refW / refTot, 2)}%  (the published 22.0%)`);
  say('');

  /* ── |F_rendered| — B1's footprint question ─────────────────────────────── */
  say('THE FACE\'S FOOTPRINT ON THE REAL FRAME — the pixels the face took OFF the pool.');
  const PS0 = prepare(A.S0.img, A.S0.R.roi);
  const FSYN = faceMask(PS0, A.S0.img.w, A.S0.img.h, K);
  /* ⚠ ROI-GATED, AND THE GATE IS THE WHOLE COMPARISON. The published 160860 is
   * routeB2.mjs:96's `nFf`, which is counted INSIDE `if (!R.roi[i]) continue`.
   * The same mask counted over the whole canvas is 166098 here — 3.3% larger,
   * because the ROI knocks out the avatar box and the board's outer margin. A
   * whole-image number set beside an ROI number is the like-for-like failure
   * this project's F3 was written about, and it is worth 6% of B1's answer. */
  const foot = (a, b) => {
    let n = 0, nAll = 0, nSyn = 0, nSynAll = 0, nBoth = 0;
    for (let i = 0; i < a.img.w * a.img.h; i++) {
      const lost = a.C.pool[i] && !b.C.warm[i];
      if (lost) nAll++;
      if (FSYN[i]) nSynAll++;
      if (!a.R.roi[i]) continue;
      if (lost) n++;
      if (FSYN[i]) { nSyn++; if (lost) nBoth++; }
    }
    return { n, nAll, nSyn, nSynAll, nBoth };
  };
  const F1 = foot(A.S0, A.S1), F2 = foot(A.S0, A.S2);
  say(`  the MOCK's own arithmetic re-run on THIS S0 frame (routeB2.mjs:28-40 faceMask, K ${K}):`);
  say(`     |F_synthetic| in ROI ${F1.nSyn} px   (whole canvas ${F1.nSynAll})`);
  say('     DROPMOCK.txt:85 and output/joint/ROUTEB2.txt both say 160860 — the instrument sees its subject.');
  say(`  |F_rendered| S0 -> S1   in ROI ${F1.n} px  (whole canvas ${F1.nAll})   overlap with the synthetic mask ${F1.nBoth} = ${f(100 * F1.nBoth / F1.nSyn, 1)}% of it`);
  say(`  |F_rendered| S0 -> S2   in ROI ${F2.n} px  (whole canvas ${F2.nAll})`);
  say(`  |F_rendered| / |F_mock| = ${f(F1.n / F1.nSyn, 4)} against this frame's own synthetic, ` +
      `${f(F1.n / 160860, 4)} against the published 160860   (B1 PASS band is 0.95..1.05)`);
  say('');

  /* ── P1 and P2 ──────────────────────────────────────────────────────────── */
  say('='.repeat(112));
  say('P1 and P2 — the SAME instrument that registered them (output/dropface/facedet.mjs, unchanged)');
  say('='.repeat(112));
  A.S0f = await shoot('S0f', MSHIP);
  const B = {};
  for (const s of ['S0', 'S1', 'S2', 'S0f']) B[s] = build(s, A[s].img, A[s].R.roi);
  const TW = {}, TN = {};
  for (const s of ['S0', 'S1', 'S2', 'S0f']) { TW[s] = troughs(B[s]); TN[s] = troughs(B[s], WIN); }

  say('  WHOLE ROI — this is the population DROPFACE.txt 1 took P2\'s 0.61x over.');
  say('  state     walks S / N / EW      trough CAMERA-FACING   trough FAR   trough E/W   P2 = S/N');
  for (const s of ['S0', 'S1', 'S2', 'S0f']) {
    const t = TW[s];
    say(`  ${pad(s, 4)}      ${pad(t.nS, 5)} /${pad(t.nN, 5)} /${pad(t.nE, 5)}      ${pad(f(t.dS, 3), 18)}   ${pad(f(t.dN, 3), 10)}   ${pad(f(t.dE, 3), 10)}   ${pad(f(t.ratio, 2), 8)}x`);
  }
  say(`  PRE-REGISTERED starting values (DROPFACE.txt 1):  ours 0.136 / 0.224 / ratio 0.61x`);
  say(`  THE TARGET                                        reference 0.199 / 0.048 / ratio 4.13x`);
  say('');
  say(`  THE MOCK'S OWN WINDOW — boundary rows ${WIN[0]}..${WIN[1]}, the window DROPMOCK.txt:148-153 measured in.`);
  say('  state     walks S / N          trough CAMERA-FACING   trough FAR    S/N');
  for (const s of ['S0', 'S1', 'S2', 'S0f']) {
    const t = TN[s];
    say(`  ${pad(s, 4)}      ${pad(t.nS, 5)} /${pad(t.nN, 5)}             ${pad(f(t.dS, 3), 18)}   ${pad(f(t.dN, 3), 10)}   ${pad(f(t.ratio, 2), 6)}x`);
  }
  say('  PRE-REGISTERED in that window: shipped camera-facing 0.279 · far 0.919 · the MOCK at K=0.458 reached 0.544');
  say('');
  say('  WHICH HALF DID THE WORK — the decomposition the three states exist for.');
  say('  A ratio can be moved from either end, so it is reported as two factors and not as one verdict.');
  {
    const r0 = TW.S0.ratio, r1 = TW.S1.ratio, r2 = TW.S2.ratio;
    say(`    the FACE   (S0 -> S1)   numerator ${f(TW.S0.dS, 3)} -> ${f(TW.S1.dS, 3)} = x${f(TW.S1.dS / TW.S0.dS, 2)}   ` +
        `denominator ${f(TW.S0.dN, 3)} -> ${f(TW.S1.dN, 3)} = x${f(TW.S1.dN / TW.S0.dN, 2)}   ratio x${f(r1 / r0, 2)}`);
    say(`    the SIGN   (S1 -> S2)   numerator ${f(TW.S1.dS, 3)} -> ${f(TW.S2.dS, 3)} = x${f(TW.S2.dS / TW.S1.dS, 2)}   ` +
        `denominator ${f(TW.S1.dN, 3)} -> ${f(TW.S2.dN, 3)} = x${f(TW.S2.dN / TW.S1.dN, 2)}   ratio x${f(r2 / r1, 2)}`);
    say(`    the SIGN ALONE (S0 -> S0f)  numerator ${f(TW.S0.dS, 3)} -> ${f(TW.S0f.dS, 3)}   denominator ${f(TW.S0.dN, 3)} -> ${f(TW.S0f.dN, 3)}   ratio ${f(TW.S0.ratio, 2)}x -> ${f(TW.S0f.ratio, 2)}x`);
    say(`    together                0.61x -> ${f(r2, 2)}x against the reference's 4.13x; the ratio crosses 1.0 ` +
        `${r1 > 1 ? 'ON THE FACE ALONE' : 'only with both'}.`);
  }
  say('');

  /* ── PART 2 — B1's m LADDER ─────────────────────────────────────────────── */
  say('='.repeat(112));
  say('PART 2 — B1 AS AMENDED. V ON THE REAL RENDER, PROBED THROUGH THE INSET SEAM, FACE ON.');
  say('='.repeat(112));
  const LAD = [];
  for (const m of MLADDER) {
    for (const s of ['S0', 'S1', 'S2']) {
      LAD.push(m === MSHIP ? A[s] : await shoot(s, m));
    }
  }
  const at = (s, m) => LAD.find((r) => r.state === s && r.m === m) || A[s];
  say('  m        state   ROI warm% = V   ROI pool%   geometric lava%   board-space face px   |F_rendered| vs S0');
  for (const m of MLADDER) {
    for (const s of ['S0', 'S1', 'S2']) {
      const a = at(s, m), z = at('S0', m);
      let lost = 0;
      if (s !== 'S0') for (let i = 0; i < a.img.w * a.img.h; i++) if (z.C.pool[i] && !a.C.warm[i]) lost++;
      say(`  ${f(m, 3)}    ${s}      ${pad(f(100 * a.warm, 3), 12)}%   ${pad(f(100 * a.pool, 3), 8)}%   ${pad(f(100 * a.seen.lava, 3), 14)}%   ${pad(a.seen.counts.face, 19)}   ${s === 'S0' ? '' : pad(lost, 17)}`);
    }
  }
  say('');
  say('  B1 asks TWO things (PREREG-3c AMENDMENT 1):');
  say(`    (a) V(0.396) within 0.01 of 0.220        S1 ${f(at('S1', 0.396).warm, 5)}   S2 ${f(at('S2', 0.396).warm, 5)}`);
  say(`    (b) |F_rendered| within 5% of 160860     ${F1.n} px in ROI = ${f(100 * F1.n / 160860, 1)}% of it`);
  say('  ROUTE B\'s own table for comparison (output/joint/ROUTEB2.txt / ROUTEB3.txt), same quantity,');
  say('  computed by SUBTRACTING a synthetic face from a FACELESS render:');
  say('    m 0.390 V_warm 0.22799 · 0.400 0.22180 · 0.430 0.20291 · root m* = 0.3969');
  say('');

  /* ── THE DEPTH-POLICY ARM ───────────────────────────────────────────────── */
  const NC = await shoot('S1n', MSHIP);
  const FN = foot(A.S0, NC);
  say('  THE DECLARED DEPTH-POLICY ARM — the same face with the row factor OFF (faceComp(false)).');
  say('  See the FACE block in js/game.js: in BOARD cells the band width is a constant of the layout,');
  say('  and the mock took its H from a band half-width measured in the RENDER, where that quantity');
  say('  already carries the row\'s pitch. The two readings differ by lipComp and by nothing else.');
  say(`    comp ON   board-space face ${A.S1.seen.counts.face} px   |F_rendered| (ROI) ${F1.n}   V ${f(A.S1.warm, 5)}`);
  say(`    comp OFF  board-space face ${NC.seen.counts.face} px   |F_rendered| (ROI) ${FN.n}   V ${f(NC.warm, 5)}`);
  say(`    |F| ratio OFF/ON ${f(FN.n / F1.n, 4)}   ·   OFF vs the mock's 160860: ${f(100 * FN.n / 160860, 1)}%`);
  say('');

  /* ── PICTURES ───────────────────────────────────────────────────────────── */
  const pg = await browser.newPage();
  for (const s of ['S0', 'S1', 'S2', 'S0f']) await savePng(pg, join(HERE, `FRAME-${s}.png`), A[s].img);
  await savePng(pg, join(HERE, 'FRAME-S1-nocomp.png'), NC.img);
  /* the judged crop: the mock's own band, at 4x, S0 | S1 | S2 */
  const CX = 300, CY = 1150, CW = 380, CH = 260;
  const strip = blank(CW * 4, CH * 4 * 3 + 24);
  ['S0', 'S1', 'S2'].forEach((s, k) => blit(strip, nnUp(crop(A[s].img, CX, CY, CW, CH), 4), 0, k * (CH * 4 + 12)));
  await savePng(pg, join(HERE, 'CROP-4X-S0-S1-S2.png'), strip);
  /* a NEAR-row crop and a FAR-row crop, so the depth policy can be seen and not only measured */
  for (const [nm, y0] of [['FAR', 300], ['NEAR', 1600]]) {
    const st = blank(CW * 4, CH * 4 * 2 + 12);
    blit(st, nnUp(crop(A.S0.img, CX, y0, CW, CH), 4), 0, 0);
    blit(st, nnUp(crop(A.S1.img, CX, y0, CW, CH), 4), 0, CH * 4 + 12);
    await savePng(pg, join(HERE, `CROP-4X-${nm}.png`), st);
  }
  await pg.close();
  say(`wrote FRAME-S0/S1/S2.png · FRAME-S1-nocomp.png · CROP-4X-S0-S1-S2.png (x ${CX} y ${CY} ${CW}x${CH}) · CROP-4X-FAR/NEAR.png`);
} finally {
  if (server) await new Promise((r) => server.close(r));
  await browser.close();
}
writeFileSync(join(HERE, 'FACE3C.txt'), L.join('\n') + '\n');
