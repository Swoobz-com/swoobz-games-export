import fs from 'fs';
import { launch, openPage, URLS } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const b = await launch();
try {
  const p = await openPage(b, { url: URLS.def, dpr: 2, old: false });
  await p.evaluate(INSTALL);
  const out = await p.evaluate(() => {
    const P = SwoobahXLPlay, M = __M; P.__placeAt(13, 13); P.setWant('down'); P.update(8);
    const pl = P.__play(), pos = P.__pos(), s = P.__cellPx(pl.col, pl.row);
    const rx0 = pos[0] - 1.1 * s, ry0 = pos[1] - 1.0 * s, W = Math.round(2.2 * s), H = Math.round(3.6 * s);
    M.paint('nobody'); const A = M.grab(rx0, ry0, W, H);
    M.paint('nobody_noshadow'); const Bm = M.grab(rx0, ry0, W, H);
    const cv = document.createElement('canvas'); cv.width = A.w * 2; cv.height = A.h; const g = cv.getContext('2d');
    const im = g.createImageData(A.w * 2, A.h);
    let minLb = 1e9, cnt = 0;
    for (let j = 0; j < A.h; j++) for (let i = 0; i < A.w; i++) {
      const k = (j * A.w + i) * 4, la = A.d[k] + A.d[k + 1] + A.d[k + 2], lb = Bm.d[k] + Bm.d[k + 1] + Bm.d[k + 2];
      const w = lb > 0 ? (lb - la) / lb : 0; const v = Math.max(0, Math.min(255, w / 0.42 * 255));
      const o = (j * A.w * 2 + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255;
      const o2 = (j * A.w * 2 + A.w + i) * 4; im.data[o2] = Bm.d[k]; im.data[o2 + 1] = Bm.d[k + 1]; im.data[o2 + 2] = Bm.d[k + 2]; im.data[o2 + 3] = 255;
      if (lb < 90) cnt++;
    }
    g.putImageData(im, 0, 0);
    return { url: cv.toDataURL('image/png'), darkPix: cnt, posRel: [pos[0] - A.x0, pos[1] - A.y0], w: A.w, h: A.h };
  });
  fs.writeFileSync(HERE_OUT('shadow-diff.png'), Buffer.from(out.url.split(',')[1], 'base64'));
  console.log(out.darkPix, out.posRel, out.w, out.h);
} finally { await b.close(); }
function HERE_OUT(n) { return 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/verify/' + n; }
