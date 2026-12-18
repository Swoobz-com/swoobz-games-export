/* r3 · D diagnosis: at the ghost strike, where is the ghost box against the thief's body, and what
 * scale is it drawn at? node diag-strike.mjs <def|env> <pre1|new|fix>  (server on VPORT, default 5491)
 * Everything is in canvas px off the paint itself (the 128x128 blit log of lib-r3's HOOK). */
import fs from 'fs';
import { launch, openPage, URLS, HERE } from './lib-r3.mjs';
import { INSTALL } from './meas.mjs';
const [uk, which] = process.argv.slice(2);
const b = await launch();
let out = null;
try {
  const p = await openPage(b, { url: URLS[uk], vw: 1600, vh: 900, dpr: 2, which, seed: true });
  await p.evaluate(INSTALL);
  out = await p.evaluate(() => {
    const P = SwoobahXLPlay, pl = P.__play(), M = __M, V = __V;
    const R = [];
    P.__ghostsVisible(true);
    for (const [c, r] of [[13, 13], [28, 23], [40, 12], [13, 2], [28, 3], [13, 26]]) for (let gi = 0; gi < 4; gi++) {
      pl.tik = null; pl.hunter = null; pl.hitAtMs = -1e9; P.__placeAt(c, r); P.update(8);
      for (let i = 0; i < 20; i++) P.update(8);
      pl.tik = { ghost: gi, atMs: pl.clockMs, strikeAtMs: null };
      let st = 0; while (pl.tik && pl.tik.strikeAtMs === null && st < 2500) { P.update(8); st++; }
      if (!pl.tik || pl.tik.strikeAtMs === null) { R.push({ c, r, gi, err: 'no strike' }); continue; }
      let el = 0;
      for (const w of [0, 24, 48, 88, 136]) {
        while (el < w) { P.update(8); el += 8; }
        if (!pl.tik) break;
        const pos = P.__pos(), s = P.__cellPx(pl.col, pl.row);
        V.log = []; V.n = 0; M.paint('full'); const L = V.log.slice(); V.log = null;
        const gs = P.__ghostScreen(gi);
        const gr = P.__ghostRect(gi);
        /* the thief's blit: the 128-box whose centre sits on his lifted point */
        const lift = P.PLAYER_ART_LIFT_CELLS;
        let th = null;
        L.forEach((e) => { const cx = e[0] + e[2] / 2, cy = e[1] + e[3] / 2;
          if (!th && Math.abs(cx - pos[0]) < 0.3 * s && Math.abs(cy - (pos[1] - lift * s)) < 0.35 * s && Math.abs(e[2] - 3.3 * s) < 0.4 * s) th = e; });
        const last = L[L.length - 1];
        R.push({ c, r, gi, at: w, dir: gs.dir, s: +s.toFixed(3), sq: +gs.sq.toFixed(3), sqOverS: +(gs.sq / s).toFixed(4),
                 lift: gs.lift, ground: gs.ground, squash: +gs.squash.toFixed(3),
                 ghostCy: gr ? +((gr[1] + gr[3] / 2 - pos[1]) / s).toFixed(4) : null,
                 ghostH: gr ? +(gr[3] / s).toFixed(4) : null,
                 thiefCy: th ? +((th[1] + th[3] / 2 - pos[1]) / s).toFixed(4) : null,
                 thiefH: th ? +(th[3] / s).toFixed(4) : null,
                 lastBlitIsGhost: !!(gr && last && Math.abs(last[0] - gr[0]) < 0.01 && Math.abs(last[1] - gr[1]) < 0.01),
                 ghostCell: [pl.ghosts[gi].col, pl.ghosts[gi].row], player: [pl.col, pl.row] });
      }
      while (pl.tik && el < 300) { P.update(8); el += 8; }
    }
    return R;
  });
  console.log('pageerrors', JSON.stringify(p.__errs));
} finally { await b.close(); if (out) fs.writeFileSync(HERE + `diag-strike-${uk}-${which}.json`, JSON.stringify(out, null, 0)); }
for (const x of out || []) if ((x.c === 13 && x.r === 13) || (x.c === 28 && x.r === 23)) console.log(JSON.stringify(x));
