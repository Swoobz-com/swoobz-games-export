/* verifier r2 : where is each actor contact shadow vs its own logical cell, by pixels (ablation of shadow ellipses)
   node shadows2.mjs <desk|phone> <def|env> <pre2|new> */
import fs from 'fs';
import { launch, openPage, URLS, HERE } from './lib3.mjs';
import { INSTALL } from './meas.mjs';
const [vk, uk, which] = process.argv.slice(2);
const mobile = vk === 'phone';
const b = await launch();
try {
  const p = await openPage(b, { url: URLS[uk], vw: mobile ? 390 : 1600, vh: mobile ? 844 : 900, dpr: 2, which, mobile, seed: true });
  await p.evaluate(INSTALL);
  const res = await p.evaluate(() => {
    const P = SwoobahXLPlay, B = SwoobahBoardXL, pl = P.__play(), M = __M, V = __V;
    const cv = document.getElementById('screen');
    for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
    pl.hitAtMs = -1e9; pl.celebrateAtMs = -1e9; pl.moveEdgeMs = pl.clockMs;
    const cols = B.MOVE.cols, rows = B.MOVE.rows;
    const W = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (B.isWalkable(c, r)) W.push([c, r]);
    const minR = Math.min(...W.map((x) => x[1])), maxR = Math.max(...W.map((x) => x[1])), minC = Math.min(...W.map((x) => x[0])), maxC = Math.max(...W.map((x) => x[0]));
    const near = (tc, tr) => W.reduce((m, q) => (Math.abs(q[0] - tc) + Math.abs(q[1] - tr) < Math.abs(m[0] - tc) + Math.abs(m[1] - tr) ? q : m), W[0]);
    const tunRows = []; for (let r = 0; r < rows; r++) if (B.isWalkable(-1, r) || B.isWalkable(cols, r)) tunRows.push(r);
    const CELLS = [
      ['top-left', near(13, minR)], ['top-mid', near(28, minR)], ['top-right', near(42, minR)],
      ['left-edge', near(minC, 14)], ['right-edge', near(maxC, 14)],
      ['bottom-left', near(13, maxR)], ['bottom-mid', near(28, maxR)],
      ['mid', near(28, 23)], ['mid2', near(13, 13)], ['house', near(28, 14)],
      ['tunnel-L', tunRows.length ? near(minC, tunRows[0]) : near(minC, 20)], ['tunnel-R', tunRows.length ? near(maxC, tunRows[0]) : near(maxC, 20)],
    ];
    const FACE = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
    const PARK = [[21, 10], [21, 18], [34, 10], [34, 18]], FARC = [1, 13];
    const cheb = (a, b2) => Math.max(Math.abs(a[0] - b2[0]), Math.abs(a[1] - b2[1]));
