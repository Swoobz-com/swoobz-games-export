/* jointB.mjs — B3, ROUTE B: DEVICE SPACE, AND THE FACE IS NOW MEASURED.
 *
 * ══ WHY THIS IS NOT output/joint/routeB3.mjs WITH A GATE BOLTED ON ══════════
 *
 * routeB3.mjs PREDICTS the face: it renders a board with no face on it and then
 * re-derives, from the device image's own morphology, which pool pixels a face
 * WOULD have covered (routeB3.mjs:20-33). It had to. At step 3b the face did not
 * exist in js/game.js at all — there was nothing to render.
 *
 * IT EXISTS NOW, AND IT HAS A SWITCH. `V.RECESS.face(true)` draws it, gate and
 * all, through the shipping path, and grab.mjs's `before` seam runs that switch
 * after the pose and before the render. So the honest device-space quantity is
 * no longer a prediction: it is `classify()` — THE classifier the 22.0% target
 * was measured with — counting warm pixels on a frame that HAS the face on it.
 * Re-implementing the face's morphology in a second space when the renderer can
 * draw it is exactly the "second implementation that could be right while the
 * renderer is wrong" this repo's own field.mjs header warns about.
 *
 * ⚠ AND THAT IS TWO VARIABLES AGAINST output/joint/VERDICT.txt §3, WHICH IS NOT
 * ALLOWED, SO IT IS NOT DONE. The 0.0035 / 0.0172 pair in VERDICT.txt was taken
 * with a PREDICTED, UNGATED face at K 0.458. Comparing a gated-and-rendered
 * number against it would move the gate AND the instrument at once, and this
 * project has a law about that. So this file runs BOTH conditions through the
 * SAME new instrument:
 *
 *   arm U   the UNGATED face at K = 0.458 — the old condition, re-measured
 *   arm G   the GATED face at K = 0.367 with the shipped gate — the new one
 *
 * and the "did the dots-out pairing improve?" question is then answered with
 * ONE variable between the two rows. The old published numbers stay in the
 * report as the third thing, labelled as taken on the old instrument.
 *
 * INDEPENDENCE FROM ROUTE A IS UNCHANGED and is in fact stronger: route A is a
 * geometric field fraction computed in node with no rasteriser at all, route B
 * is a pixel classification of a Chrome raster. They share the LAYOUT and
 * nothing else — no space, no rasteriser, and now not even a face model.
 *
 *   node output/gated/jointB.mjs
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, warmup, grabOurs, fp256 } from '../pitch/grab.mjs';
import { oursRoi } from '../dropface/dflib.mjs';
import { serveAt, classify, shippedM } from '../joint/jlib.mjs';
import { sourceConsts, HERE } from './glib.mjs';

const PORT = 5535;
const SRC = sourceConsts();
const MSHIP = shippedM();
const T_WARM = 0.2200, T_POOL = 0.1875;      // output/gated/PREREG.txt B3

/* two grids, each placed where its own arm's roots are, so linear interpolation
 * never spans more than 0.02 of m — the pairing bound is 0.01 and a coarse grid
 * would put its own interpolation error inside it. */
const GRID_U = [0.360, 0.380, 0.400, 0.420, 0.440, 0.460];
const GRID_G = [0.440, 0.460, 0.480, 0.500, 0.520, 0.540, 0.560];

const SET_U = 'V.RECESS.faceGate(9, 9); V.RECESS.faceK(0.458); V.RECESS.face(true);';
const SET_G = 'V.RECESS.face(true);';

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : 'n/a');

const browser = await launch();
let server = null;
const rowsU = [], rowsG = [];
let scale = null;
try {
  server = serveAt(PORT, null);
  await warmup(browser, PORT);

  /** ONE shot: serve at m, pose, run `before`, render, classify.
   *  The page is asked what RECESS_M it actually has and the answer is
   *  compared with what was requested — jlib's own rule, kept. */
  async function shoot(m, before) {
    if (server) { await new Promise((r) => server.close(r)); server = null; }
    server = serveAt(PORT, m);
    const page = await browser.newPage();
    const img = await grabOurs(page, PORT, before);
    const st = await page.evaluate(() => {
      const R = window.SwoobahGame.VIEW.RECESS;
      return { M: R.M, face: R.face(), K: R.faceK(), gate: R.faceGate(), counts: R.counts() };
    });
    await page.close();
    if (Math.abs(st.M - m) > 1e-9) throw new Error(`page reports M ${st.M}, asked ${m}`);
    const R = oursRoi(img);
    const C = classify(img);
    let roiPx = 0, nW = 0, nP = 0;
    for (let i = 0; i < img.w * img.h; i++) {
      if (!R.roi[i]) continue;
      roiPx++;
      if (C.warm[i]) nW++;
      if (C.pool[i]) nP++;
    }
    return { m, fp: fp256(img), roiPx, warm: nW, pool: nP,
             Vwarm: nW / roiPx, Vpool: nP / roiPx, st };
  }

  say('B3 ROUTE B — DEVICE SPACE, THE FACE RENDERED RATHER THAN PREDICTED.');
  say('='.repeat(118));
  say(`js/game.js: FACE_K ${SRC.FACE_K} (anchor ${SRC.FACE_K_ANCH}) · gate [${SRC.FACE_CK0}, ${SRC.FACE_CK1}] · RECESS_M on disk ${MSHIP}`);
  say('classifier: output/joint/jlib.mjs classify() — the one the 22.0% target was measured with. Dots ON,');
  say('  because the WARM quantity is the one that counts them and the POOL quantity (components > 400 px)');
  say('  is the one that does not. That split IS the dots-in / dots-out distinction and it is not this file\'s.');
  say('');

  /* the FACE-OFF frame at the shipped inset: the "for scale" row, and the arm
   * that makes |F| a measured difference instead of a model */
  const off = await shoot(MSHIP, null);
  const onG = await shoot(MSHIP, SET_G);
  const onU = await shoot(MSHIP, SET_U);
  scale = { off, onG, onU };
  say('AT THE SHIPPED INSET — what the face actually takes, measured as a difference of two renders:');
  say(`  face OFF            warm ${off.warm} of ${off.roiPx} = ${f(off.Vwarm)}   pool ${f(off.Vpool)}   fp ${off.fp.slice(0, 8)}`);
  say(`  face ON, UNGATED    warm ${onU.warm} = ${f(onU.Vwarm)}   pool ${f(onU.Vpool)}   face px (board space) ${onU.st.counts.face}   K ${onU.st.K}   fp ${onU.fp.slice(0, 8)}`);
  say(`  face ON, GATED      warm ${onG.warm} = ${f(onG.Vwarm)}   pool ${f(onG.Vpool)}   face px (board space) ${onG.st.counts.face}   K ${onG.st.K}   fp ${onG.fp.slice(0, 8)}`);
  say(`  the ungated face takes ${off.warm - onU.warm} warm px of the ROI (${f(100 * (off.warm - onU.warm) / off.warm, 1)}%);`
    + ` the gated one takes ${off.warm - onG.warm} (${f(100 * (off.warm - onG.warm) / off.warm, 1)}%).`);
  say(`  three DISTINCT fingerprints: ${new Set([off.fp, onU.fp, onG.fp]).size} of 3 — a switch that did not fire would show two.`);
  say('');

  say('  arm  m       roiPx     warm      pool     V_warm    V_pool    face px   fp');
  for (const [tag, grid, set, sink] of [['U', GRID_U, SET_U, rowsU], ['G', GRID_G, SET_G, rowsG]]) {
    for (const m of grid) {
      const r = await shoot(m, set);
      sink.push(r);
      say(`  ${tag}    ${f(m, 3)}  ${String(r.roiPx).padStart(8)}  ${String(r.warm).padStart(8)}  ${String(r.pool).padStart(8)}  ${f(r.Vwarm, 5)}   ${f(r.Vpool, 5)}   ${String(r.st.counts.face).padStart(7)}   ${r.fp.slice(0, 8)}`);
    }
  }
} finally {
  if (server) await new Promise((r) => server.close(r));
  await browser.close();
}

const interp = (tbl, key, target) => {
  for (let i = 1; i < tbl.length; i++) {
    const a = tbl[i - 1], b = tbl[i];
    if ((a[key] - target) * (b[key] - target) <= 0)
      return a.m + (b.m - a.m) * (a[key] - target) / (a[key] - b[key]);
  }
  return NaN;
};
const roots = {
  U: { warm: interp(rowsU, 'Vwarm', T_WARM), pool: interp(rowsU, 'Vpool', T_POOL) },
  G: { warm: interp(rowsG, 'Vwarm', T_WARM), pool: interp(rowsG, 'Vpool', T_POOL) },
};
say('');
say('ROUTE B ROOTS');
say(`  U  ungated K 0.458   dots IN ${T_WARM}: m* = ${f(roots.U.warm)}   dots OUT ${T_POOL}: m* = ${f(roots.U.pool)}`);
say(`  G  GATED   K 0.367   dots IN ${T_WARM}: m* = ${f(roots.G.warm)}   dots OUT ${T_POOL}: m* = ${f(roots.G.pool)}`);
writeFileSync(join(HERE, 'JOINTB.json'), JSON.stringify({ SRC, MSHIP, T_WARM, T_POOL, scale, rowsU, rowsG, roots }, null, 1));
writeFileSync(join(HERE, 'JOINTB.txt'), L.join('\n') + '\n');
say('');
say('wrote JOINTB.json / JOINTB.txt');
