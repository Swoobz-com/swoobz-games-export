import { launch, openPage, URLS } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const b = await launch();
try {
  for (const old of [true, false]) {
    const p = await openPage(b, { url: URLS.def, dpr: 2, old });
    await p.evaluate(INSTALL);
    const r = await p.evaluate(() => {
      const P = SwoobahXLPlay, pl = P.__play(), M = __M;
      for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
      P.__placeAt(2, 22); P.update(8);
      const t0 = pl.clockMs; pl.hitAtMs = -1e9; pl.celebrateAtMs = -1e9; pl.moveEdgeMs = t0;
      function fr(off) { P.__lavaBounceOff(off); M.paint('full'); const pos = P.__pos(), s = P.__cellPx(pl.col, pl.row); return { g: M.grab(pos[0] - 2.4 * s, pos[1] - 4.4 * s, Math.round(4.8 * s), Math.round(5.6 * s)), pos, s }; }
      function cnt(A, B) { let n = 0; for (let k = 0; k < A.g.d.length; k += 4) { const d = Math.abs(A.g.d[k] - B.g.d[k]) + Math.abs(A.g.d[k + 1] - B.g.d[k + 1]) + Math.abs(A.g.d[k + 2] - B.g.d[k + 2]); if (d > 20) n++; } return n; }
      const A1 = fr(false), A2 = fr(false), B1 = fr(true), B2 = fr(true); P.__lavaBounceOff(false);
      return { noiseOn: cnt(A1, A2), noiseOff: cnt(B1, B2), onOff: cnt(A1, B1), onOff2: cnt(A2, B2) };
    });
    console.log(old ? 'OLD' : 'NEW', JSON.stringify(r));
    await p.close();
  }
} finally { await b.close(); }
