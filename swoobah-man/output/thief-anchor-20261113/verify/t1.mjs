import { launch, openPage, URLS } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const b = await launch();
try {
  for (const old of [false, true]) {
    const p = await openPage(b, { url: URLS.def, dpr: 2, old });
    await p.evaluate(INSTALL);
    const consts = await p.evaluate(() => ({ lift: SwoobahXLPlay.PLAYER_ART_LIFT_CELLS, drop: SwoobahXLPlay.PLAYER_SHADOW_DROP_CELLS }));
    console.log(old ? 'OLD' : 'NEW', JSON.stringify(consts));
    const r = await p.evaluate(() => { const P = SwoobahXLPlay; P.__placeAt(13, 13); P.setWant('down'); P.update(8); const t0 = performance.now(); const sh = __M.shadow(); return { sh, ms: performance.now() - t0, pos: P.__pos(), pl: { col: P.__play().col, row: P.__play().row, prog: P.__play().prog } }; });
    console.log(JSON.stringify(r));
    await p.close();
  }
} finally { await b.close(); }
