import { launch, openPage, URLS } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const b = await launch();
try {
  const p = await openPage(b, { url: URLS.def, dpr: 2, old: false });
  await p.evaluate(INSTALL);
  const r = await p.evaluate(() => {
    const P = SwoobahXLPlay, pl = P.__play(), V = __V;
    for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
    P.__placeAt(28, 23); P.update(8);
    P.__forceBuster(false, 137, 'A');
    const stages = []; let last = '';
    const snaps = {};
    for (let i = 0; i < 400; i++) {
      P.update(8);
      const h = P.__hunter(); const st = h ? h.stage : 'none';
      if (st !== last) { stages.push([i, st, +(h ? h.t : 0).toFixed(0)]); last = st; }
      if (h && (h.stage === 'caught') && !snaps.caught) { V.log = []; V.n = 0; P.repaint(); snaps.caught = V.log.slice(); V.log = null; }
      if (h && h.stage === 'lunge' && !snaps.lunge) { V.log = []; V.n = 0; P.repaint(); snaps.lunge = V.log.slice(); V.log = null; }
    }
    return { stages, snaps, pos: P.__pos(), s: P.__cellPx(pl.col, pl.row) };
  });
  console.log(JSON.stringify(r).slice(0, 2500));
} finally { await b.close(); }
