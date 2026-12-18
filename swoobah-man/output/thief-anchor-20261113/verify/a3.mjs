import fs from 'fs';
import { launch, openPage, URLS, HERE } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const b = await launch();
const out = [];
/* legs: [dirName, from, to] -- several lanes/rows so different stone is under the shadow */
const LEGS = [
  ['down', [13, 2], [13, 4]], ['down', [42, 3], [42, 6]], ['down', [55, 4], [55, 7]],
  ['up', [13, 12], [13, 10]], ['up', [25, 26], [25, 22]], ['up', [13, 26], [13, 22]],
  ['right', [14, 23], [16, 23]], ['right', [30, 23], [33, 23]],
  ['left', [20, 23], [18, 23]], ['left', [40, 23], [37, 23]],
];
try {
  for (const [uk, url] of Object.entries(URLS)) for (const old of [false, true]) {
    const p = await openPage(b, { url, dpr: 2, old });
    await p.evaluate(INSTALL);
    const consts = await p.evaluate(() => ({ lift: SwoobahXLPlay.PLAYER_ART_LIFT_CELLS, drop: SwoobahXLPlay.PLAYER_SHADOW_DROP_CELLS }));
    for (const [dir, from, to] of LEGS) for (const [pk, minProg] of [['on', 0.0], ['half', 0.45]]) {
      const r = await p.evaluate(async (from, dir, to, minProg, pk) => {
        const P = SwoobahXLPlay, pl = P.__play(), M = __M;
        for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
        P.__placeAt(from[0], from[1]); P.setWant(dir);
        let n = 0;
        if (pk === 'half') { while (n++ < 600 && !(pl.col === to[0] && pl.row === to[1] && pl.prog >= minProg && pl.prog < minProg + 0.12)) P.update(8); }
        else {   // arrive on the square and STOP there (want cleared so he parks facing `dir`)
          while (n++ < 600 && !(pl.col === to[0] && pl.row === to[1])) P.update(8);
          P.setWant(null); pl.want = null;
          for (let k = 0; k < 200 && pl.dir; k++) P.update(8);
        }
        const lg = M.logical(), sh = M.shadow(), bd = M.body();
        return { lg, sh, bd, parked: !pl.dir, hunter: !!pl.hunter };
      }, from, dir, to, minProg, pk);
      const o = { url: uk, file: old ? 'OLD' : 'NEW', dir, pk, cell: [r.lg.col, r.lg.row], prog: +r.lg.prog.toFixed(3), parked: r.parked, s: +r.sh.s.toFixed(2),
        posVsBoard: +r.lg.diffFromPos.toFixed(4), shFit: [+r.sh.fx.toFixed(3), +r.sh.fy.toFixed(3)], shCentroid: [+r.sh.cx.toFixed(3), +r.sh.cy.toFixed(3)], shBBox: [+r.sh.bx.toFixed(3), +r.sh.by.toFixed(3)],
        shRad: [+r.sh.rx.toFixed(3), +r.sh.ry.toFixed(3)], body: [+r.bd.top.toFixed(3), +r.bd.bottom.toFixed(3)], bodyLR: [+r.bd.left.toFixed(3), +r.bd.right.toFixed(3)] };
      out.push(o); console.log(JSON.stringify(o));
    }
    console.log(uk, old ? 'OLD' : 'NEW', JSON.stringify(consts), 'pageerrors', JSON.stringify(p.__errs));
    await p.close();
  }
} finally { await b.close(); }
fs.writeFileSync(HERE + 'a3.json', JSON.stringify(out, null, 1));
