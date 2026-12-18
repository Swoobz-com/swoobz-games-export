import fs from 'fs';
import { launch, openPage, URLS, HERE } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const b = await launch();
const out = [];
try {
  for (const uk of ['def', 'env']) for (const old of [true, false]) {
    const p = await openPage(b, { url: URLS[uk], dpr: 2, old });
    await p.evaluate(INSTALL);
    const r = await p.evaluate(() => {
      const P = SwoobahXLPlay, pl = P.__play(), M = __M;
      for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
      const cands = [];
      for (let c = 0; c < 57; c++) for (let rr = 0; rr < 29; rr++) { let s = 0; try { s = P.__lavaBounce(c, rr).s; } catch (e) {} if (s > 0.7) cands.push([c, rr, s]); }
      const res = [];
      const pick = []; const step = Math.max(1, Math.floor(cands.length / 8));
      for (let i = 0; i < cands.length && pick.length < 8; i += step) pick.push(cands[i]);
      for (const [c, rr, s0] of pick) {
        P.__placeAt(c, rr); P.update(8);
        const pos0 = P.__pos();
        if (Math.abs(pl.col - c) > 0.01 || Math.abs(pl.row - rr) > 0.01) continue;
        const t0 = pl.clockMs; pl.hitAtMs = -1e9; pl.celebrateAtMs = -1e9; pl.moveEdgeMs = t0;
        function fr(off) { P.__lavaBounceOff(off); M.paint('full'); const pos = P.__pos(), s = P.__cellPx(pl.col, pl.row); return { g: M.grab(pos[0] - 2.4 * s, pos[1] - 4.4 * s, Math.round(4.8 * s), Math.round(5.6 * s)), pos, s }; }
        pl.clockMs = 1234567; const A = fr(false); pl.clockMs = 1234567; const Bm = fr(true); P.__lavaBounceOff(false);
        let n = 0, sw = 0, sy = 0, miny = 1e9, maxy = -1e9;
        for (let j = 0; j < A.g.h; j++) for (let i = 0; i < A.g.w; i++) {
          const k = (j * A.g.w + i) * 4, d = Math.abs(A.g.d[k] - Bm.g.d[k]) + Math.abs(A.g.d[k + 1] - Bm.g.d[k + 1]) + Math.abs(A.g.d[k + 2] - Bm.g.d[k + 2]);
          if (d > 20) { const Y = A.g.y0 + j; n++; sw += d; sy += d * Y; if (Y < miny) miny = Y; if (Y > maxy) maxy = Y; }
        }
        const bd = M.body();
        res.push({ c, rr, lbs: +s0.toFixed(2), px: n, mass: sw, cy: n ? +((sy / sw - A.pos[1]) / A.s).toFixed(3) : null, top: n ? +((miny - A.pos[1]) / A.s).toFixed(3) : null, bottom: n ? +((maxy + 1 - A.pos[1]) / A.s).toFixed(3) : null, bodyTop: +bd.top.toFixed(3), bodyBottom: +bd.bottom.toFixed(3) });
      }
      return { ncand: cands.length, res };
    });
    const o = { url: uk, file: old ? 'OLD' : 'NEW', ...r };
    out.push(o); console.log(JSON.stringify(o));
    await p.close();
  }
} finally { await b.close(); fs.writeFileSync(HERE + 'a5e.json', JSON.stringify(out, null, 1)); }
