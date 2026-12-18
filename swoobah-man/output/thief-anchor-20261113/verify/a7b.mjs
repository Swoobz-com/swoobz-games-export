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
      const P = SwoobahXLPlay, pl = P.__play(), M = __M, V = __V;
      const out = [];
      for (const [c, r] of [[28, 23], [13, 13], [40, 12]]) for (const script of ['A', 'B']) {
        for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
        pl.hunter = null; pl.tik = null; pl.hitAtMs = -1e9; pl.banner = '';
        P.__placeAt(c, r); P.update(8);
        P.__forceBuster(false, 137, script);
        const caps = []; let stg = '', since = 0;
        const want = { lunge: [16, 32, 56], caught: [0, 96, 400] };
        const done = {};
        for (let i = 0; i < 1200; i++) {
          P.update(8);
          const h = P.__hunter(); if (!h) break;
          if (h.stage !== stg) { stg = h.stage; since = 0; } else since += 8;
          const w = want[stg]; if (!w) continue;
          for (const t of w) {
            const key = stg + t; if (done[key] || since < t) continue; done[key] = 1;
            const pos = P.__pos(), s = P.__cellPx(pl.col, pl.row);
            const lift = P.PLAYER_ART_LIFT_CELLS;
            V.log = []; V.n = 0; M.paint('full'); const L = V.log.slice(); V.log = null;
            const tset = []; L.forEach((e, ii) => { const cx = e[0] + e[2] / 2, cy = e[1] + e[3] / 2; if (Math.abs(cx - pos[0]) < 0.3 * s && Math.abs(cy - (pos[1] - lift * s)) < 0.35 * s && Math.abs(e[2] - 3.3 * s) < 0.4 * s) tset.push(ii); });
            const hset = []; L.forEach((e, ii) => { if (!tset.includes(ii)) hset.push(ii); });
            if (!tset.length || !hset.length) { caps.push({ stage: stg, t, err: 'ids', n: L.length, tset, hset }); continue; }
            const x0 = pos[0] - 3.8 * s, y0 = pos[1] - 5.6 * s, W = Math.round(7.6 * s), H = Math.round(7.6 * s);
            const gw = (set) => { V.skipSet = set ? new Set(set) : null; V.n = 0; M.paint('full'); V.skipSet = null; return M.grab(x0, y0, W, H); };
            const Fa = gw(null), Fnoh = gw(hset), Fnone = gw(tset.concat(hset)), Fhonly = gw(tset);
            const mask = (A, B, thr) => { const m = new Uint8Array(A.w * A.h); for (let q = 0; q < A.w * A.h; q++) { const k = q * 4; const d = Math.abs(A.d[k] - B.d[k]) + Math.abs(A.d[k + 1] - B.d[k + 1]) + Math.abs(A.d[k + 2] - B.d[k + 2]); if (d > thr) m[q] = 1; } return m; };
            const stats = (m, A) => { let n = 0, sx = 0, sy = 0, mn = 1e9, mx = -1e9; for (let q = 0; q < m.length; q++) if (m[q]) { const X = A.x0 + (q % A.w), Y = A.y0 + Math.floor(q / A.w); n++; sx += X; sy += Y; if (Y < mn) mn = Y; if (Y > mx) mx = Y; } return n ? { n, cx: +((sx / n - pos[0]) / s).toFixed(3), cy: +((sy / n - pos[1]) / s).toFixed(3), top: +((mn - pos[1]) / s).toFixed(3), bottom: +((mx + 1 - pos[1]) / s).toFixed(3) } : { n: 0 }; };
            const Tm = mask(Fnoh, Fnone, 60), Hm = mask(Fhonly, Fnone, 60);
            let inter = 0, tn = 0, hn = 0; for (let q = 0; q < Tm.length; q++) { if (Tm[q]) tn++; if (Hm[q]) hn++; if (Tm[q] && Hm[q]) inter++; }
            const hb = L[hset[hset.length - 1]]; const hp = P.__hunter();
            caps.push({ stage: stg, t, hunterXoff: +((hp.x - pos[0]) / s).toFixed(3), hunterYoff: +((hp.y - pos[1]) / s).toFixed(3), thief: stats(Tm, Fa), hunter: stats(Hm, Fa), thiefCovered: tn ? +(inter / tn).toFixed(3) : null, hunterOnThief: hn ? +(inter / hn).toFixed(3) : null, hunterBlitCy: +(((hb[1] + hb[3] / 2) - pos[1]) / s).toFixed(3), thiefBlitCy: +(((L[tset[0]][1] + L[tset[0]][3] / 2) - pos[1]) / s).toFixed(3) });
          }
        }
        out.push({ c, r, script, caps });
        pl.hunter = null;
      }
      return out;
    });
    all.push({ url: uk, file: old ? 'OLD' : 'NEW', res });
    console.log(uk, old ? 'OLD' : 'NEW', 'runs', res.length, 'caps', res.reduce((a, x) => a + x.caps.length, 0), 'errs', res.reduce((a, x) => a + x.caps.filter((q) => q.err).length, 0));
    await p.close();
  }
} finally { await b.close(); fs.writeFileSync(HERE + 'a7b.json', JSON.stringify(all, null, 1)); }
