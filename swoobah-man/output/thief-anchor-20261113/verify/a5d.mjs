import { launch, openPage, URLS } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const b = await launch();
try {
  for (const uk of ['def', 'env']) for (const old of [true, false]) {
    const p = await openPage(b, { url: URLS[uk], dpr: 2, old });
    await p.evaluate(INSTALL);
    const r = await p.evaluate(() => {
      const P = SwoobahXLPlay, pl = P.__play(), M = __M;
      for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
      P.__placeAt(2, 22); P.update(8);
      const t0 = pl.clockMs; pl.hitAtMs = -1e9; pl.celebrateAtMs = -1e9; pl.moveEdgeMs = t0;
      function fr(off) { P.__lavaBounceOff(off); M.paint('full'); const pos = P.__pos(), s = P.__cellPx(pl.col, pl.row); return { g: M.grab(pos[0] - 2.4 * s, pos[1] - 4.4 * s, Math.round(4.8 * s), Math.round(5.6 * s)), pos, s }; }
      const A = fr(false), B = fr(true); P.__lavaBounceOff(false);
      const hist = {}; const histX = {};
      for (let j = 0; j < A.g.h; j++) for (let i = 0; i < A.g.w; i++) { const k = (j * A.g.w + i) * 4; const d = Math.abs(A.g.d[k] - B.g.d[k]) + Math.abs(A.g.d[k + 1] - B.g.d[k + 1]) + Math.abs(A.g.d[k + 2] - B.g.d[k + 2]); if (d > 20) { const cy = ((A.g.y0 + j) - A.pos[1]) / A.s; const key = (Math.floor(cy * 4) / 4).toFixed(2); hist[key] = (hist[key] || 0) + 1; const cx = ((A.g.x0 + i) - A.pos[0]) / A.s; const kx = (Math.floor(cx * 4) / 4).toFixed(2); histX[kx] = (histX[kx] || 0) + 1; } }
      return { hist, histX, s: A.s };
    });
    console.log(uk, old ? 'OLD' : 'NEW', 's=' + r.s.toFixed(1), 'rows', JSON.stringify(r.hist), 'cols', JSON.stringify(r.histX));
    await p.close();
  }
} finally { await b.close(); }
