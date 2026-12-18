import { launch, openPage, URLS } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const b = await launch();
try {
  for (const vk of ['desk', 'phone']) for (const uk of ['def', 'env']) {
    const mobile = vk === 'phone';
    const p = await openPage(b, { url: URLS[uk], vw: mobile ? 390 : 1600, vh: mobile ? 844 : 900, dpr: mobile ? 2 : 1, mobile });
    await p.evaluate(INSTALL);
    const r = await p.evaluate(() => {
      const P = SwoobahXLPlay, B = SwoobahBoardXL, pl = P.__play(), M = __M;
      for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
      const cells = [[1, 1], [5, 1], [13, 1], [27, 1], [40, 1], [55, 1], [0, 13], [56, 14], [1, 27], [55, 27]].filter(([c, r]) => B.isWalkable(c, r));
      const out = [];
      for (const [c, r] of cells) {
        P.__placeAt(c, r); P.update(8); pl.hitAtMs = -1e9; pl.moveEdgeMs = pl.clockMs; pl.celebrateAtMs = pl.clockMs - 500;
        for (let i = 0; i < 50; i++) P.update(8);
        pl.celebrateAtMs = pl.clockMs - 500;
        if (document.body.classList.contains('is-portrait')) { M.paint('full'); const pp = P.__pos(), v = B.view; SwoobahXLMobile.__pinCamera((pp[0] - v.x) / v.scale, (pp[1] - v.y) / v.scale); }
        const bd = M.body(); if (bd.err) { out.push({ c, r, err: bd.err }); continue; }
        const cv = document.getElementById('screen'), rc = cv.getBoundingClientRect(), k = rc.width / cv.width;
        const xs = [bd.leftPx, (bd.leftPx + bd.rightPx) / 2, bd.rightPx - 1], tops = [bd.topPx + 2];
        const hits = [];
        for (const x of xs) for (const y of tops) { const el = document.elementsFromPoint(rc.left + x * k, rc.top + y * k)[0]; hits.push(el ? (el.id || el.tagName) : null); }
        out.push({ c, r, topCss: +(rc.top + bd.topPx * k).toFixed(1), topmostAtBodyTop: hits });
      }
      return out;
    });
    const bad = r.filter((x) => x.err || x.topmostAtBodyTop.some((h) => h !== 'screen'));
    console.log(vk, uk, 'cells', r.length, 'with a non-canvas element on top of the body top or errors:', bad.length, JSON.stringify(bad).slice(0, 300), 'sample', JSON.stringify(r[0]));
    await p.close();
  }
} finally { await b.close(); }
