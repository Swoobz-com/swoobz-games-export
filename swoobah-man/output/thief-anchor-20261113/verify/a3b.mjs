import { launch, openPage, URLS } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const b = await launch();
try {
  for (const uk of ['def', 'env']) for (const old of [false, true]) {
    const p = await openPage(b, { url: URLS[uk], dpr: 2, old });
    await p.evaluate(INSTALL);
    const rows = await p.evaluate(() => {
      const P = SwoobahXLPlay, pl = P.__play(), M = __M, out = [];
      for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
      for (const [c, r] of [[13, 13], [28, 23], [42, 3], [13, 26]]) for (const f of ['U', 'D', 'L', 'R']) {
        P.__placeAt(c, r); pl.facing = f; pl.hitAtMs = -1e9; pl.celebrateAtMs = -1e9; pl.moveEdgeMs = pl.clockMs; P.update(0);
        pl.facing = f;
        const lg = M.logical(), sh = M.shadow();
        out.push({ c, r, f, parked: !pl.dir && pl.prog === 0, facingNow: P.__playerPose ? undefined : undefined, fit: [+sh.fx.toFixed(3), +sh.fy.toFixed(3)], diff: +lg.diffFromPos.toFixed(4) });
      }
      return out;
    });
    const mx = Math.max(...rows.map((x) => Math.hypot(x.fit[0], x.fit[1])));
    const mn = Math.min(...rows.map((x) => x.fit[1])), mxy = Math.max(...rows.map((x) => x.fit[1]));
    console.log(uk, old ? 'OLD' : 'NEW', 'n', rows.length, 'allParked', rows.every((x) => x.parked), 'max |fit| cells', mx.toFixed(3), 'fit y range', mn, mxy, 'facings', [...new Set(rows.map((x) => x.f))].join(''));
    await p.close();
  }
} finally { await b.close(); }
