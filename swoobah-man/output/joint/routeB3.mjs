/* routeB3.mjs — ROUTE B, the upper half of the sweep, so the POOL-quantity root
 * is BRACKETED rather than extrapolated. Same instrument as routeB2.mjs; only
 * the m list and the port differ. Merged into ROUTEB-ALL.json.
 */
import { writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, warmup, grabOurs, fp256 } from '../pitch/grab.mjs';
import { oursRoi } from '../dropface/dflib.mjs';
import { prepare } from '../dropface/facedet.mjs';
import { serveAt, classify, shippedM, HERE, f } from './jlib.mjs';

const PORT = 5457;
const K = 0.458, QMAX = 160;
const MS = process.argv.slice(2).map(Number).filter(Number.isFinite);
const SWEEP = MS.length ? MS : [0.430, 0.440, 0.450, 0.460];
const MSHIP = shippedM();
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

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
  let SHIPF = null;
  {
    const s = await shoot(MSHIP);
    const R = oursRoi(s.img);
    SHIPF = faceMask(prepare(s.img, R.roi), s.img.w, s.img.h, K);
  }
  say('ROUTE B — the upper half, so the POOL root is bracketed.');
  say('  m       |L_warm|   |L_pool|   |F_fix|  |Lw∩Ff|  |Lp∩Ff|   V_warm    V_pool     |F_c|   V_warm_c  V_pool_c');
  for (const m of SWEEP) {
    const s = await shoot(m);
    const R = oursRoi(s.img);
    const C = classify(s.img);
    const Fc = faceMask(prepare(s.img, R.roi), s.img.w, s.img.h, K);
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

/* merge with routeB.mjs + routeB2.mjs into one table and re-root */
const b1 = JSON.parse(readFileSync(join(HERE, 'ROUTEB.json'), 'utf8'));
const b2 = JSON.parse(readFileSync(join(HERE, 'ROUTEB2.json'), 'utf8'));
const all = new Map();
for (const r of b2.rows) all.set(r.m, r);
for (const r of rows) all.set(r.m, r);
/* routeB.mjs's rows carry only the warm quantity; keep them for the wide view */
const wide = b1.rows.map((r) => ({ m: r.m, warm: r.L, Vwarm: r.Vfix, VwarmC: r.Vcoup, roiPx: r.roiPx, coarse: true }));
const merged = [...all.values()].sort((a, b) => a.m - b.m);
const T_WARM = 0.2199, T_POOL = 0.1875;
const interp = (key, target, tbl) => {
  for (let i = 1; i < tbl.length; i++) {
    const a = tbl[i - 1], b = tbl[i];
    if (a[key] === undefined || b[key] === undefined) continue;
    if ((a[key] - target) * (b[key] - target) <= 0)
      return a.m + (b.m - a.m) * (a[key] - target) / (a[key] - b[key]);
  }
  return NaN;
};
const roots = {
  warm_fix: interp('Vwarm', T_WARM, merged), warm_coup: interp('VwarmC', T_WARM, merged),
  pool_fix: interp('Vpool', T_POOL, merged), pool_coup: interp('VpoolC', T_POOL, merged),
};
say('');
say('ROUTE B ROOTS over the merged table');
say(`  WARM vs 0.2199 : F_fix ${f(roots.warm_fix, 4)}   F_coup ${f(roots.warm_coup, 4)}`);
say(`  POOL vs 0.1875 : F_fix ${f(roots.pool_fix, 4)}   F_coup ${f(roots.pool_coup, 4)}`);
writeFileSync(join(HERE, 'ROUTEB-ALL.json'), JSON.stringify({ K, MSHIP, T_WARM, T_POOL, proj: b2.proj, rows: merged, wide, roots }, null, 1));
writeFileSync(join(HERE, 'ROUTEB3.txt'), L.join('\n') + '\n');
say('wrote ROUTEB-ALL.json');
