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
      for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
      P.__ghostsVisible(true);
      const out = [];
      const runs = [[13, 13], [28, 23], [40, 12]];
      function rect(cx, cy, w, h, pos, s) { return { cx: +((cx - pos[0]) / s).toFixed(3), cy: +((cy - pos[1]) / s).toFixed(3), w: +(w / s).toFixed(2), h: +(h / s).toFixed(2) }; }
      for (const [c, r] of runs) {
        for (let gi = 0; gi < 4; gi++) {
          // fresh scene
          pl.tik = null; pl.hunter = null; pl.hitAtMs = -1e9; P.__placeAt(c, r); P.update(8);
          for (let i = 0; i < 20; i++) P.update(8);
          if (!pl.ghosts) { out.push({ c, r, gi, err: 'no ghosts' }); continue; }
          pl.tik = { ghost: gi, atMs: pl.clockMs, strikeAtMs: null };
          let st = 0; while (pl.tik && pl.tik.strikeAtMs === null && st < 2500) { P.update(8); st++; }
          if (!pl.tik || pl.tik.strikeAtMs === null) { out.push({ c, r, gi, err: 'no strike in ' + st + ' steps' }); continue; }
          const frames = [];
          let el = 0; const want = [0, 48, 88, 136];
          for (const w of want) {
            while (el < w) { P.update(8); el += 8; }
            if (!pl.tik) break;
            const pos = P.__pos(), s = P.__cellPx(pl.col, pl.row);
            V.log = []; V.n = 0; M.paint('full'); const L = V.log.slice(); V.log = null;
            const lift = P.PLAYER_ART_LIFT_CELLS;
            const tset = []; L.forEach((e, i) => { const cx = e[0] + e[2] / 2, cy = e[1] + e[3] / 2; if (Math.abs(cx - pos[0]) < 0.3 * s && Math.abs(cy - (pos[1] - lift * s)) < 0.35 * s && Math.abs(e[2] - 3.3 * s) < 0.4 * s) tset.push(i); });
            const gm = L.length - 1; const ti = tset.length ? tset[0] : -1;
            if (ti < 0 || tset.includes(gm)) { frames.push({ at: w, err: 'ids', n: L.length, ti }); continue; }
            const x0 = pos[0] - 3.4 * s, y0 = pos[1] - 5.6 * s, W = Math.round(6.8 * s), H = Math.round(7.6 * s);
            const grabWith = (set) => { V.skipSet = set ? new Set(set) : null; V.n = 0; M.paint('full'); V.skipSet = null; return M.grab(x0, y0, W, H); };
            const Fa = grabWith(null);                       // as drawn
            const Fnog = grabWith([gm]);                     // ghost sprite hidden, thief drawn
            const Fnone = grabWith(tset.concat([gm]));       // thief + ghost sprite hidden (other ghosts stay)
            const Fgonly = grabWith(tset);                   // thief hidden, ghost drawn
            function mask(A, B, thr) { const m = new Uint8Array(A.w * A.h); for (let q = 0; q < A.w * A.h; q++) { const k = q * 4; const d = Math.abs(A.d[k] - B.d[k]) + Math.abs(A.d[k + 1] - B.d[k + 1]) + Math.abs(A.d[k + 2] - B.d[k + 2]); if (d > thr) m[q] = 1; } return m; }
            function stats(m, A) { let n = 0, sx = 0, sy = 0, mn = 1e9, mx = -1e9; for (let q = 0; q < m.length; q++) if (m[q]) { const X = A.x0 + (q % A.w), Y = A.y0 + Math.floor(q / A.w); n++; sx += X; sy += Y; if (Y < mn) mn = Y; if (Y > mx) mx = Y; } return n ? { n, cx: +((sx / n - pos[0]) / s).toFixed(3), cy: +((sy / n - pos[1]) / s).toFixed(3), top: +((mn - pos[1]) / s).toFixed(3), bottom: +((mx + 1 - pos[1]) / s).toFixed(3) } : { n: 0 }; }
            const Tm = mask(Fnog, Fnone, 60);                // the thief sprite
            const Gm = mask(Fgonly, Fnone, 60);              // the ghost sprite, thief absent = its whole footprint
            let inter = 0, tn = 0, gn = 0; for (let q = 0; q < Gm.length; q++) { if (Tm[q]) tn++; if (Gm[q]) gn++; if (Tm[q] && Gm[q]) inter++; }
            frames.push({ at: w, thiefBlit: rect(L[ti][0] + L[ti][2] / 2, L[ti][1] + L[ti][3] / 2, L[ti][2], L[ti][3], pos, s), ghostBlit: rect(L[gm][0] + L[gm][2] / 2, L[gm][1] + L[gm][3] / 2, L[gm][2], L[gm][3], pos, s), thief: stats(Tm, Fa), ghost: stats(Gm, Fa), thiefCoveredByGhost: tn ? +(inter / tn).toFixed(3) : null, ghostOnThief: gn ? +(inter / gn).toFixed(3) : null, ghostIdx: gm, thiefIdx: tset.join('/'), nBlits: L.length });
          }
          out.push({ c, r, gi, strikeSteps: st, frames });
          while (pl.tik && el < 300) { P.update(8); el += 8; }
        }
      }
      return out;
    });
    const o = { url: uk, file: old ? 'OLD' : 'NEW', res };
    all.push(o);
    const ok = res.filter((x) => x.frames && x.frames.length);
    console.log(uk, old ? 'OLD' : 'NEW', 'runs', res.length, 'with frames', ok.length, 'errors', JSON.stringify(res.filter((x) => x.err).map((x) => x.c + ',' + x.r + ' g' + x.gi + ' ' + x.err)).slice(0, 300));
    await p.close();
  }
} finally { await b.close(); fs.writeFileSync(HERE + 'a7a.json', JSON.stringify(all, null, 1)); }
