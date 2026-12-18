import { launch, openPage, URLS } from './lib.mjs';
const b = await launch();
try {
  const p = await openPage(b, { url: URLS.def, dpr: 2 });
  const r = await p.evaluate(() => {
    const P = SwoobahXLPlay, B = SwoobahBoardXL, c = document.getElementById('screen'), g = c.getContext('2d');
    const T = g.getTransform();
    let w = null;
    try { const orig = P.draw; P.draw = function () {}; w = (P.draw !== orig); P.draw = orig; } catch (e) { w = 'throws ' + e.message; }
    const pl = P.__play();
    return { cw: c.width, ch: c.height, T: [T.a, T.b, T.c, T.d, T.e, T.f], drawWritable: w, frozen: Object.isFrozen(P), cols: B.MAP && B.MAP.cols, keys: Object.keys(B).slice(0, 40), col: pl.col, row: pl.row, round: pl.manual, phase: window.SwoobahXLRound ? 'r' : 'no' , mv: B.MOVE && [B.MOVE.cols, B.MOVE.rows], period: B.MAP && B.MAP.pellet_render && B.MAP.pellet_render.drift_period_ms };
  });
  console.log(JSON.stringify(r));
  console.log('errs', p.__errs);
} finally { await b.close(); }
