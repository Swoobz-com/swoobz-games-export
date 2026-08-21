/* routeB2.mjs — ROUTE B, refinement. Same instrument as routeB.mjs, denser in m
 * around the root, and it also carries the POOL-ONLY quantity so that route A —
 * which has no pixels and therefore no ember dots — can be compared against a
 * device number of the SAME kind rather than against a warmer one.
 *
 * It also dumps the projection's own ladders so the two routes' SUBSETS OF THE
 * BOARD can be compared: route A weights all 50 rows equally, route B sees only
 * the rows that are on screen at CAM_Z 1.62. That is a candidate cause for any
 * B1 disagreement and it should be a number, not a suspicion.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, warmup, grabOurs, fp256 } from '../pitch/grab.mjs';
import { oursRoi } from '../dropface/dflib.mjs';
import { prepare } from '../dropface/facedet.mjs';
import { serveAt, classify, shippedM, HERE, f } from './jlib.mjs';

const PORT = 5451;
const K = 0.458;
const QMAX = 160;
const MS = [0.340, 0.360, 0.380, 0.390, 0.400, 0.410, 0.420];

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const MSHIP = shippedM();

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
let proj = null;
try {
  server = serveAt(PORT, null);
  await warmup(browser, PORT);

  async function shoot(m) {
    if (server) { await new Promise((r) => server.close(r)); server = null; }
    server = serveAt(PORT, m);
    const page = await browser.newPage();
    const img = await grabOurs(page, PORT);
    const seen = await page.evaluate(() => window.SwoobahGame.VIEW.RECESS.M);
    await page.close();
    if (Math.abs(seen - m) > 1e-9) throw new Error(`page reports ${seen}, asked ${m}`);
    return { img, fp: fp256(img) };
  }

  say('ROUTE B — refinement, and the POOL-ONLY quantity beside the WARM one.');
  say('='.repeat(104));

  let SHIPF = null;
  {
    const s = await shoot(MSHIP);
    const R = oursRoi(s.img);
    const P = prepare(s.img, R.roi);
    SHIPF = faceMask(P, s.img.w, s.img.h, K);
    /* WHICH ROWS DOES THE DEVICE ROUTE ACTUALLY SEE? */
    const Pj = s.img.P;
    let r0 = -1, r1 = -1;
    for (let r = 0; r < Pj.ROWS; r++) {
      const a = Pj.rowsDev[r], b = Pj.rowsDev[r + 1];
      if (b > 0 && a < s.img.h) { if (r0 < 0) r0 = r; r1 = r; }
    }
    proj = { rows: Pj.ROWS, cols: Pj.COLS, visRow0: r0, visRow1: r1, canvas: [s.img.w, s.img.h],
             rowH: Pj.rowsDev.slice(1).map((v, i) => v - Pj.rowsDev[i]), cellW: Pj.cellWDev,
             midCol: Pj.midCol, midRow: Pj.midRow };
    say(`THE SUBSET: the board is ${Pj.ROWS} rows; the device frame shows rows ${r0}..${r1} = ${r1 - r0 + 1} of ${Pj.ROWS}.`);
    say(`  row pitch runs ${f(Math.min(...proj.rowH.filter((v, i) => i >= r0 && i <= r1)), 1)}..${f(Math.max(...proj.rowH.filter((v, i) => i >= r0 && i <= r1)), 1)} device px · cell width ${f(Math.min(...Pj.cellWDev.slice(r0, r1 + 1)), 1)}..${f(Math.max(...Pj.cellWDev.slice(r0, r1 + 1)), 1)}`);
    say('  ROUTE A WEIGHTS ALL 50 ROWS EQUALLY. THIS IS NOT THE SAME POPULATION OF BOARD.');
    say('');
  }

  say('  m       |L_warm|   |L_pool|   |F_fix|  |Lw∩Ff|  |Lp∩Ff|   V_warm    V_pool     |F_c|   V_warm_c  V_pool_c');
  for (const m of MS) {
    const s = await shoot(m);
    const R = oursRoi(s.img);
    const C = classify(s.img);
    const P = prepare(s.img, R.roi);
    const Fc = faceMask(P, s.img.w, s.img.h, K);
    let roiPx = 0, nW = 0, nP = 0, nFf = 0, nWFf = 0, nPFf = 0, nFc = 0, nWFc = 0, nPFc = 0;
    for (let i = 0; i < s.img.w * s.img.h; i++) {
      if (!R.roi[i]) continue;
      roiPx++;
      if (C.warm[i]) nW++;
      if (C.pool[i]) nP++;
      if (SHIPF[i]) { nFf++; if (C.warm[i]) nWFf++; if (C.pool[i]) nPFf++; }
      if (Fc[i]) { nFc++; if (C.warm[i]) nWFc++; if (C.pool[i]) nPFc++; }
    }
    const row = { m, fp: s.fp, roiPx, warm: nW, pool: nP, Ffix: nFf, wFfix: nWFf, pFfix: nPFf,
      Fcoup: nFc, wFcoup: nWFc, pFcoup: nPFc,
      Vwarm: (nW - nWFf) / roiPx, Vpool: (nP - nPFf) / roiPx,
      VwarmC: (nW - nWFc) / roiPx, VpoolC: (nP - nPFc) / roiPx };
    rows.push(row);
    say(`  ${f(m, 3)}  ${String(nW).padStart(9)}  ${String(nP).padStart(9)}  ${String(nFf).padStart(7)}  ${String(nWFf).padStart(7)}  ${String(nPFf).padStart(7)}  ${f(row.Vwarm, 5)}   ${f(row.Vpool, 5)}   ${String(nFc).padStart(7)}   ${f(row.VwarmC, 5)}   ${f(row.VpoolC, 5)}`);
  }
} finally {
  if (server) await new Promise((r) => server.close(r));
  await browser.close();
}

const interp = (key, target) => {
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i];
    if ((a[key] - target) * (b[key] - target) <= 0)
      return a.m + (b.m - a.m) * (a[key] - target) / (a[key] - b[key]);
  }
  return NaN;
};
const T_WARM = 0.2199, T_POOL = 0.1875;
say('');
say('THE ROOTS');
say(`  WARM quantity vs the reference's WARM 0.2199 (the published 22.0%)`);
say(`    F frozen at the shipped board   m* = ${f(interp('Vwarm', T_WARM), 4)}`);
say(`    F recomputed at each m          m* = ${f(interp('VwarmC', T_WARM), 4)}`);
say(`  POOL quantity vs the reference's POOL 0.1875 (dots removed from BOTH sides)`);
say(`    F frozen at the shipped board   m* = ${f(interp('Vpool', T_POOL), 4)}`);
say(`    F recomputed at each m          m* = ${f(interp('VpoolC', T_POOL), 4)}`);

writeFileSync(join(HERE, 'ROUTEB2.json'), JSON.stringify({ K, MSHIP, T_WARM, T_POOL, proj, rows,
  root_warm_fix: interp('Vwarm', T_WARM), root_warm_coup: interp('VwarmC', T_WARM),
  root_pool_fix: interp('Vpool', T_POOL), root_pool_coup: interp('VpoolC', T_POOL) }, null, 1));
writeFileSync(join(HERE, 'ROUTEB2.txt'), L.join('\n') + '\n');
say('');
say('wrote ROUTEB2.json / ROUTEB2.txt');
