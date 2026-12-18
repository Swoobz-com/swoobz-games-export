import fs from 'fs';
import { launch, openPage, URLS, HERE } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const [vk, uk, which] = process.argv.slice(2);   // desk|phone def|env old|new
const old = which === 'old';
const b = await launch();
const rows = [];
try {
  const mobile = vk === 'phone';
  const p = await openPage(b, { url: URLS[uk], vw: mobile ? 390 : 1600, vh: mobile ? 844 : 900, dpr: mobile ? 2 : 1, old, mobile });
  await p.evaluate(INSTALL);
  const res = await p.evaluate(() => {
    const P = SwoobahXLPlay, B = SwoobahBoardXL, pl = P.__play(), M = __M;
    for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
    const cols = 57, rws = 29;
    const W = [];
    for (let r = 0; r < rws; r++) for (let c = 0; c < cols; c++) if (B.isWalkable(c, r)) W.push([c, r]);
    const minR = Math.min(...W.map((x) => x[1])), maxR = Math.max(...W.map((x) => x[1])), minC = Math.min(...W.map((x) => x[0])), maxC = Math.max(...W.map((x) => x[0]));
    const tun = []; for (let r = 0; r < rws; r++) if (B.isWalkable(-1, r) || B.isWalkable(cols, r)) tun.push(r);
    const sel = W.filter(([c, r]) => r <= minR + 1 || r >= maxR - 1 || c <= minC + 1 || c >= maxC - 1 || tun.includes(r) && (c <= minC + 2 || c >= maxC - 2));
    const out = [];
    for (const pose of ['idle', 'celebrate']) for (const [c, r] of sel) {
      P.__placeAt(c, r); P.update(8); pl.hitAtMs = -1e9; pl.moveEdgeMs = pl.clockMs; pl.celebrateAtMs = pose === 'celebrate' ? pl.clockMs - 500 : -1e9;
      for (let i = 0; i < 50; i++) P.update(8);
      pl.celebrateAtMs = pose === 'celebrate' ? pl.clockMs - 500 : -1e9;
      if (document.body.classList.contains('is-portrait')) { M.paint('full'); const pp = P.__pos(), v = B.view; SwoobahXLMobile.__pinCamera((pp[0] - v.x) / v.scale, (pp[1] - v.y) / v.scale); }
      const bd = M.body();
      if (bd.err) { out.push({ pose, c, r, err: bd.err }); continue; }
      const cv = document.getElementById('screen'), rc = cv.getBoundingClientRect(), k = rc.width / cv.width;
      out.push({ pose, c, r, topPx: bd.topPx, leftPx: bd.leftPx, rightMargin: bd.canvas[0] - bd.rightPx, clipsTop: bd.clipsTop, clipsL: bd.clipsLeft, clipsR: bd.clipsRight, clipsB: bd.clipsBottom, topCss: +(rc.top + bd.topPx * k).toFixed(1), leftCss: +(rc.left + bd.leftPx * k).toFixed(1), rightCss: +(rc.left + bd.rightPx * k).toFixed(1), s: +(bd.s * k).toFixed(1), topCells: +bd.top.toFixed(2) });
    }
    const cv = document.getElementById('screen'), rc = cv.getBoundingClientRect();
    return { cols, rws, minR, maxR, minC, maxC, tun, nSel: sel.length, canvas: [cv.width, cv.height], rect: [rc.left, rc.top, rc.width, rc.height], vp: [innerWidth, innerHeight], portrait: document.body.classList.contains('is-portrait'), out };
  });
  const hdr = { vk, uk, file: old ? 'OLD' : 'NEW', ...res, out: undefined };
  console.log(JSON.stringify(hdr));
  const O = res.out;
  const worst = (pose, f, dir) => { const a = O.filter((x) => x.pose === pose && !x.err); if (!a.length) return { topCss: null, leftCss: null, rightCss: null, c: -1, r: -1 }; return a.reduce((m, x) => (dir * x[f] < dir * m[f] ? x : m), a[0]); };
  for (const pose of ['idle', 'celebrate']) {
    const a = O.filter((x) => x.pose === pose && !x.err);
    const clipped = a.filter((x) => x.clipsTop || x.clipsL || x.clipsR || x.clipsB);
    const wt = worst(pose, 'topCss', 1), wl = worst(pose, 'leftCss', 1), wr = worst(pose, 'rightCss', -1);
    console.log(pose, 'n', a.length, 'errs', O.filter((x) => x.pose === pose && x.err).length, 'clipped(canvas)', clipped.length, 'minTopCss', wt.topCss, '@' + wt.c + ',' + wt.r, 'minLeftCss', wl.leftCss, '@' + wl.c + ',' + wl.r, 'maxRightCss', wr.rightCss, '@' + wr.c + ',' + wr.r, 'vpW', res.vp[0]);
  }
  fs.writeFileSync(HERE + `a5i-${vk}-${uk}-${which}.json`, JSON.stringify({ hdr, out: O }, null, 1));
  await p.close();
} finally { await b.close(); }
