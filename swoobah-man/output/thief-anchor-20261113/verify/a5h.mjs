import fs from 'fs';
import { launch, openPage, URLS, HERE } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const b = await launch();
const all = [];
try {
  for (const uk of ['def', 'env']) for (const old of [true, false]) {
    const p = await openPage(b, { url: URLS[uk], dpr: 2, old });
    await p.evaluate(INSTALL);
    const res = await p.evaluate(() => {
      const P = SwoobahXLPlay, B = SwoobahBoardXL, pl = P.__play(), M = __M, e = P.eatenMask();
      for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
      const out = [];
      const cells = [[13, 13], [20, 20], [7, 24], [30, 5], [40, 12], [48, 17], [25, 27], [10, 2]];
      for (const [c, r] of cells) {
        if (!B.isWalkable(c, r)) { out.push({ c, r, skip: 'not walkable' }); continue; }
        for (const pose of ['idle', 'celebrate']) {
          P.__placeAt(c, r); P.update(8); pl.hitAtMs = -1e9; pl.moveEdgeMs = pl.clockMs; pl.celebrateAtMs = pose === 'celebrate' ? pl.clockMs - 500 : -1e9;
          pl.clockMs = 1234567; if (pose === 'celebrate') pl.celebrateAtMs = pl.clockMs - 500;
          const pos = P.__pos(), s = P.__cellPx(pl.col, pl.row);
          const x0 = pos[0] - 2.4 * s, y0 = pos[1] - 4.4 * s, W = Math.round(4.8 * s), H = Math.round(5.6 * s);
          // save + restore eaten flags in the window; dots ON as the round left them, then OFF (all eaten) in a wide neighbourhood
          const saved = e.slice();
          const setWin = (v) => { for (let j = Math.max(0, r - 6); j < Math.min(29, r + 6); j++) for (let i = Math.max(0, c - 5); i < Math.min(57, c + 6); i++) e[j * 57 + i] = v; };
          setWin(0); M.paint('full'); const F1 = M.grab(x0, y0, W, H);
          M.paint('nobody'); const N1 = M.grab(x0, y0, W, H);
          setWin(1); M.paint('full'); const F0 = M.grab(x0, y0, W, H);
          M.paint('nobody'); const N0 = M.grab(x0, y0, W, H);
          for (let k = 0; k < e.length; k++) e[k] = saved[k];
          let nDotPx = 0, nUnder = 0, nOpaqueUnder = 0, maxR = 0, sumR = 0, over = 0;
          for (let k = 0; k < F1.d.length; k += 4) {
            const dbg = Math.abs(N1.d[k] - N0.d[k]) + Math.abs(N1.d[k + 1] - N0.d[k + 1]) + Math.abs(N1.d[k + 2] - N0.d[k + 2]);
            if (dbg <= 30) continue; nDotPx++;
            const body = Math.abs(F0.d[k] - N0.d[k]) + Math.abs(F0.d[k + 1] - N0.d[k + 1]) + Math.abs(F0.d[k + 2] - N0.d[k + 2]);
            if (body <= 90) continue; nUnder++;
            const dfull = Math.abs(F1.d[k] - F0.d[k]) + Math.abs(F1.d[k + 1] - F0.d[k + 1]) + Math.abs(F1.d[k + 2] - F0.d[k + 2]);
            const ratio = dfull / dbg; nOpaqueUnder++; sumR += ratio; if (ratio > maxR) maxR = ratio; if (ratio > 0.5) over++;
          }
          out.push({ c, r, pose, dotPxInWindow: nDotPx, dotPxUnderBody: nUnder, meanRatio: nUnder ? +(sumR / nUnder).toFixed(3) : null, maxRatio: +maxR.toFixed(3), pxRatioOver50pct: over });
        }
      }
      return out;
    });
    const o = { url: uk, file: old ? 'OLD' : 'NEW', res };
    all.push(o);
    const tot = res.filter((x) => x.dotPxUnderBody !== undefined);
    console.log(uk, old ? 'OLD' : 'NEW', 'cases', tot.length, 'dotPxUnderBody total', tot.reduce((a, x) => a + x.dotPxUnderBody, 0), 'worst maxRatio', Math.max(...tot.map((x) => x.maxRatio)), 'px ratio>0.5 total', tot.reduce((a, x) => a + x.pxRatioOver50pct, 0));
    await p.close();
  }
} finally { await b.close(); fs.writeFileSync(HERE + 'a5h.json', JSON.stringify(all, null, 1)); }
