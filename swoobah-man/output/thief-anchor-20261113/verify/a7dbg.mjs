import { launch, openPage, URLS } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const b = await launch();
try {
  const p = await openPage(b, { url: URLS.def, dpr: 2, old: false });
  await p.evaluate(INSTALL);
  const r = await p.evaluate(() => {
    const P = SwoobahXLPlay, pl = P.__play(), M = __M, V = __V;
    for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
    P.__ghostsVisible(true); P.__placeAt(28, 23); P.update(8); for (let i = 0; i < 20; i++) P.update(8);
    pl.tik = { ghost: 1, atMs: pl.clockMs, strikeAtMs: null };
    let st = 0; while (pl.tik && pl.tik.strikeAtMs === null && st < 2500) { P.update(8); st++; }
    for (let i = 0; i < 11; i++) P.update(8);
    const pos = P.__pos(), s = P.__cellPx(pl.col, pl.row);
    V.log = []; V.n = 0; M.paint('full'); const L = V.log.slice(); V.log = null; const n1 = V.n;
    const x0 = pos[0] - 3.4 * s, y0 = pos[1] - 5.6 * s, W = Math.round(6.8 * s), H = Math.round(7.6 * s);
    const G = (range, body) => { V.skipRange = range; V.skipBody = !!body; V.n = 0; M.paint('full'); const n = V.n; V.skipRange = null; return { g: M.grab(x0, y0, W, H), n }; };
    const cnt = (A, B) => { let c = 0; for (let k = 0; k < A.g.d.length; k += 4) if (Math.abs(A.g.d[k] - B.g.d[k]) + Math.abs(A.g.d[k + 1] - B.g.d[k + 1]) + Math.abs(A.g.d[k + 2] - B.g.d[k + 2]) > 60) c++; return c; };
    const Fa = G(null), F4 = G([4, 5]), F5 = G([5, 6]), Fall = G([0, 99]);
    return { L: L.map((e) => e.map((v) => +v.toFixed(1))), nPass: n1, nAfter: [Fa.n, F4.n, F5.n, Fall.n], a_vs_4: cnt(Fa, F4), a_vs_5: cnt(Fa, F5), a_vs_all: cnt(Fa, Fall), f4_vs_all: cnt(F4, Fall), f5_vs_all: cnt(F5, Fall), pos, s };
  });
  console.log(JSON.stringify(r));
} finally { await b.close(); }
