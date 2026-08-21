/* routeB.mjs — ROUTE B, DEVICE SPACE. PREREG B1's second route.
 *
 * The real rendered frame at 393x852 dpr 3 through output/pitch/grab.mjs — the
 * board the player actually gets — with the mock compositor's face mask applied
 * in the SAME space it was measured in (output/dropface/DROPMOCK.txt).
 *
 * ── WHAT IS MEASURED, STATED BEFORE ANY NUMBER ─────────────────────────────
 *   L(m)  = VISIBLE warm pixels inside the board ROI, classifier = isLavaPx
 *           (output/tilemock2/lib2.mjs:96), which is the classifier that
 *           produced the 22.0% target. NO component filter, so the ember dots
 *           are IN — because they are in on the reference side too.
 *   F     = the face footprint at K = 0.458, built by DROPMOCK's own coupling
 *           arithmetic (output/dropface/dropmock.mjs:167-178):
 *              a pool pixel is EATEN iff q <= K * 2 * hb
 *           q = px UP to the nearest stone, hb = crackdet.bandCoord's stone
 *           band half-width at the boundary pixel above it.
 *   V(m)  = |L(m) \ F| / |ROI|
 *
 * ── F IS COMPUTED TWO WAYS AND BOTH ARE PRINTED, BECAUSE THE PREREG'S OWN
 *    DEFINITION IS SELF-CONTRADICTORY ON THIS POINT ──────────────────────────
 * PREREG says F "is a function of the board GEOMETRY and the camera, NOT of m"
 * and that F is "fixed in area". But the board geometry IS a function of m: a
 * smaller inset makes the stone bands NARROWER, and the face height is K times
 * the local band width, so the wall gets SHORTER and its crown MOVES. So:
 *   F_fix   the footprint frozen on the SHIPPED board (m = 0.469) — the
 *           PREREG's literal reading, a fixed set of device pixels.
 *   F_coup  the footprint recomputed on the board at m — the physical object.
 * If the two m* agree the distinction is moot; if they do not, it is a finding
 * and not a choice for the solver to make quietly.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, warmup, grabOurs, fp256, savePng } from '../pitch/grab.mjs';
import { oursRoi } from '../dropface/dflib.mjs';
import { prepare } from '../dropface/facedet.mjs';
import { serveAt, classify, shippedM, HERE, f } from './jlib.mjs';

const PORT = 5449;
const K = 0.458;                 // LOCKED by Tim + the two-reference measurement. Not a free parameter.
const QMAX = 160;                // the same cap dropmock.mjs:174 uses
const MS = [0.240, 0.280, 0.320, 0.360, 0.400, 0.440, 0.469];

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const MSHIP = shippedM();

/** DROPMOCK's coupling morphology, verbatim in form: for every pool pixel find
 *  q = px up to the nearest stone and compare against K * 2 * hb at the
 *  boundary pixel above it. Returns the FACE MASK, not just a count. */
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

const browser = await launch();
let server = null;
const rows = [];
try {
  server = serveAt(PORT, null);
  await warmup(browser, PORT);

  /* ── THE FROZEN FACE, built ONCE on the shipped board ───────────────────── */
  let SHIP = null;
  async function shoot(m) {
    if (server) { await new Promise((r) => server.close(r)); server = null; }
    server = serveAt(PORT, m);
    const page = await browser.newPage();
    const img = await grabOurs(page, PORT);
    const seen = await page.evaluate(() => window.SwoobahGame.VIEW.RECESS.M);
    await page.close();
    if (Math.abs(seen - m) > 1e-9) throw new Error(`page reports RECESS_M ${seen}, asked for ${m} — the substitution did not run`);
    return { img, seen, fp: fp256(img) };
  }

  say('ROUTE B — DEVICE SPACE. The real rendered frame, 393x852 dpr 3, CAM_Z 1.62.');
  say('='.repeat(96));
  say(`K = ${K} (LOCKED)   js/game.js:2682 ships RECESS_M = ${MSHIP}`);
  say('classifier: isLavaPx (output/tilemock2/lib2.mjs:96) — the one that produced the 22.0% target');
  say('face:       dropmock.mjs:167-178 coupling morphology, q <= K * 2 * hb');
  say('');

  {
    const s = await shoot(MSHIP);
    const R = oursRoi(s.img);
    const P = prepare(s.img, R.roi);
    SHIP = { P, roi: R.roi, w: s.img.w, h: s.img.h, F: faceMask(P, s.img.w, s.img.h, K), fp: s.fp };
    let nF = 0;
    for (let i = 0; i < s.img.w * s.img.h; i++) if (SHIP.F[i] && R.roi[i]) nF++;
    say(`THE FROZEN FACE F_fix, built on the shipped board (m = ${MSHIP}, fp ${s.fp.slice(0, 12)}):`);
    say(`  |F_fix| inside the ROI = ${nF} px`);
    say(`  DROPMOCK.txt:85 says the face eats 160860 px = 38.0% of the board's lava area, over its OWN`);
    say(`  full-board ROI (dropface's roi, not dflib.oursRoi). Printed here for provenance, not as a bar.`);
    say('');
  }

  for (const m of MS) {
    const s = await shoot(m);
    const R = oursRoi(s.img);
    const C = classify(s.img);
    const P = prepare(s.img, R.roi);
    const Fc = faceMask(P, s.img.w, s.img.h, K);
    let roiPx = 0, nL = 0, nFf = 0, nFc = 0, nLFf = 0, nLFc = 0, nPool = 0;
    for (let i = 0; i < s.img.w * s.img.h; i++) {
      if (!R.roi[i]) continue;
      roiPx++;
      if (C.warm[i]) nL++;
      if (C.pool[i]) nPool++;
      if (SHIP.F[i]) nFf++;
      if (Fc[i]) nFc++;
      if (C.warm[i] && SHIP.F[i]) nLFf++;
      if (C.warm[i] && Fc[i]) nLFc++;
    }
    rows.push({ m, fp: s.fp, roiPx, L: nL, pool: nPool, Ffix: nFf, Fcoup: nFc, LFfix: nLFf, LFcoup: nLFc,
                Vfix: (nL - nLFf) / roiPx, Vcoup: (nL - nLFc) / roiPx, lava: nL / roiPx });
    say(`  m ${f(m, 3)}  fp ${s.fp.slice(0, 10)}  |L| ${String(nL).padStart(7)}  |F_fix| ${String(nFf).padStart(6)}  |L∩F_fix| ${String(nLFf).padStart(6)}  V_fix ${f((nL - nLFf) / roiPx, 5)}   |F_c| ${String(nFc).padStart(6)}  |L∩F_c| ${String(nLFc).padStart(6)}  V_coup ${f((nL - nLFc) / roiPx, 5)}`);
    if (m === MS[0] || m === MS[MS.length - 1]) {
      const p2 = await browser.newPage();
      await savePng(p2, join(HERE, `ROUTEB-m${f(m, 3)}.png`), s.img);
      await p2.close();
    }
  }
} finally {
  if (server) await new Promise((r) => server.close(r));
  await browser.close();
}

writeFileSync(join(HERE, 'ROUTEB.json'), JSON.stringify({ K, MSHIP, rows }, null, 1));
say('');
say('wrote ROUTEB.json');
writeFileSync(join(HERE, 'ROUTEB.txt'), L.join('\n') + '\n');
