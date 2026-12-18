import fs from 'fs';
import { launch, openPage, URLS, HERE } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const b = await launch();
const R = { clips: [], effects: [] };
const r3 = (x) => (typeof x === 'number' ? +x.toFixed(3) : x);
try {
  for (const uk of ['def', 'env']) for (const old of [true, false]) {
    const p = await openPage(b, { url: URLS[uk], dpr: 2, old });
    await p.evaluate(INSTALL);
    for (const clip of ['none', 'hit', 'celebrate', 'idle_break']) {
      const r = await p.evaluate((clip) => {
        const P = SwoobahXLPlay, pl = P.__play(), M = __M;
        for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
        P.__placeAt(13, 13); P.update(8); pl.clockMs = 1234567;
        const t = pl.clockMs; pl.hitAtMs = -1e9; pl.celebrateAtMs = -1e9; pl.moveEdgeMs = t;
        if (clip === 'hit') pl.hitAtMs = t - 400;
        if (clip === 'celebrate') pl.celebrateAtMs = t - 500;
        if (clip === 'idle_break') pl.moveEdgeMs = t - 2600 - 500;
        const name = P.__playerClip();
        const bd = M.body(), sh = M.shadow();
        return { clipName: name && name.clip, bd, sh };
      }, clip);
      const o = { url: uk, file: old ? 'OLD' : 'NEW', clip, clipName: r.clipName, shadowFit: [r3(r.sh.fx), r3(r.sh.fy)], bodyTop: r3(r.bd.top), bodyBottom: r3(r.bd.bottom), bodyL: r3(r.bd.left), bodyR: r3(r.bd.right), bodyPx: r.bd.n };
      R.clips.push(o); console.log(JSON.stringify(o));
    }
    for (const what of []) {
      const r = await p.evaluate((what) => {
        const P = SwoobahXLPlay, pl = P.__play(), M = __M;
        for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
        const cell = what === 'hitflash' ? [13, 13] : [28, 23];
        P.__placeAt(cell[0], cell[1]); P.update(8);
        let st = 0; while (P.__playerClip() && st++ < 400) P.update(16);
        const t0 = pl.clockMs; pl.hitAtMs = -1e9; pl.celebrateAtMs = -1e9; pl.moveEdgeMs = t0;
        function fr(setup) { setup(); M.paint('full'); const pos = P.__pos(), s = P.__cellPx(pl.col, pl.row); return { g: M.grab(pos[0] - 2.4 * s, pos[1] - 4.4 * s, Math.round(4.8 * s), Math.round(5.6 * s)), pos, s }; }
        let A, Bm;
        if (what === 'hitflash') { A = fr(() => { pl.hitAtMs = t0 - 30; }); Bm = fr(() => { pl.hitAtMs = -1e9; }); }
        else { A = fr(() => { P.__lavaBounceOff(false); }); Bm = fr(() => { P.__lavaBounceOff(true); }); P.__lavaBounceOff(false); }
        let n = 0, sx = 0, sy = 0, sw = 0, minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
        for (let j = 0; j < A.g.h; j++) for (let i = 0; i < A.g.w; i++) {
          const k = (j * A.g.w + i) * 4, d = Math.abs(A.g.d[k] - Bm.g.d[k]) + Math.abs(A.g.d[k + 1] - Bm.g.d[k + 1]) + Math.abs(A.g.d[k + 2] - Bm.g.d[k + 2]);
          if (d > 40) { const X = A.g.x0 + i, Y = A.g.y0 + j; n++; sw += d; sx += d * X; sy += d * Y; if (X < minx) minx = X; if (X > maxx) maxx = X; if (Y < miny) miny = Y; if (Y > maxy) maxy = Y; }
        }
        pl.hitAtMs = -1e9;
        const bd = M.body(), pos = A.pos, s = A.s;
        return { n, cx: (sx / sw - pos[0]) / s, cy: (sy / sw - pos[1]) / s, top: (miny - pos[1]) / s, bottom: (maxy + 1 - pos[1]) / s, left: (minx - pos[0]) / s, right: (maxx + 1 - pos[0]) / s, body: [bd.top, bd.bottom, bd.left, bd.right] };
      }, what);
      const inside = r.n > 0 && r.top >= r.body[0] - 0.25 && r.bottom <= r.body[1] + 0.25 && r.left >= r.body[2] - 0.25 && r.right <= r.body[3] + 0.25;
      const o = { url: uk, file: old ? 'OLD' : 'NEW', effect: what, px: r.n, centroid: [r3(r.cx), r3(r.cy)], bbox: { top: r3(r.top), bottom: r3(r.bottom), left: r3(r.left), right: r3(r.right) }, body: r.body.map(r3), insideBody: inside };
      R.effects.push(o); console.log(JSON.stringify(o));
    }
    await p.close();
  }
} finally { await b.close(); fs.writeFileSync(HERE + 'a5f.json', JSON.stringify(R, null, 1)); }
