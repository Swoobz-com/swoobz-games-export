import { launch, openPage, URLS } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const b = await launch();
try {
  const p = await openPage(b, { url: URLS.def, dpr: 2, old: false });
  await p.evaluate(INSTALL);
  const r = await p.evaluate(() => {
    const P = SwoobahXLPlay, B = SwoobahBoardXL, cols = B.MOVE.cols; P.__placeAt(28, 23);
    const out = {};
    for (const [c, rr] of [[13, 4], [13, 5], [13, 6], [13, 7], [13, 12], [13, 13], [42, 5], [42, 8], [1, 10], [1, 11]]) {
      const idx = rr * cols + c; let mn = 9, mx = -9;
      for (let ms = 0; ms < 2600; ms += 100) { window.pinDrift(ms); const d = __M.dot(idx); if (d.err) continue; mn = Math.min(mn, d.hoverAboveSq); mx = Math.max(mx, d.hoverAboveSq); }
      out[c + ',' + rr] = [+mn.toFixed(3), +mx.toFixed(3)];
    }
    return out;
  });
  console.log(JSON.stringify(r));
} finally { await b.close(); }
