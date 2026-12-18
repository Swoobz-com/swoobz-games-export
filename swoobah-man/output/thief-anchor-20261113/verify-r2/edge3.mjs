/* verifier r2 : actor bodies at the board edges during lunge / caught / strike (union of all blits), clip flags against the canvas edge.
   node edge2.mjs <desk|phone> <def|env> <pre2|new> */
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
    const cols = B.MOVE.cols, rows = B.MOVE.rows;
    const W = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (B.isWalkable(c, r)) W.push([c, r]);
    const minR = Math.min(...W.map((x) => x[1])), maxR = Math.max(...W.map((x) => x[1])), minC = Math.min(...W.map((x) => x[0])), maxC = Math.max(...W.map((x) => x[0]));
    const near = (tc, tr) => W.reduce((m, q) => (Math.abs(q[0] - tc) + Math.abs(q[1] - tr) < Math.abs(m[0] - tc) + Math.abs(m[1] - tr) ? q : m), W[0]);
    const tunRows = []; for (let r = 0; r < rows; r++) if (B.isWalkable(-1, r) || B.isWalkable(cols, r)) tunRows.push(r);
    const CELLS = [['top-left', near(13, minR)], ['top-mid', near(28, minR)], ['top-right', near(42, minR)], ['top-corner-L', near(minC, minR)], ['top-corner-R', near(maxC, minR)],
                   ['left-edge', near(minC, 14)], ['right-edge', near(maxC, 14)], ['bottom-mid', near(28, maxR)], ['tunnel-L', near(minC, tunRows[0] || 13)], ['tunnel-R', near(maxC, tunRows[0] || 13)]];
    function body(cx, cy, s) {
      M.paint('full');
      const x0 = cx - 3.2 * s, y0 = cy - 5.0 * s, Wd = Math.round(6.4 * s), Hd = Math.round(6.4 * s);
      const F = M.grab(x0, y0, Wd, Hd); M.paint('nobody'); const N = M.grab(x0, y0, Wd, Hd);
      let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9, n = 0;
      for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) {
        const k = (j * F.w + i) * 4, d = Math.abs(F.d[k] - N.d[k]) + Math.abs(F.d[k + 1] - N.d[k + 1]) + Math.abs(F.d[k + 2] - N.d[k + 2]);
        if (d > 60) { const X = F.x0 + i, Y = F.y0 + j; n++; if (X < minx) minx = X; if (X > maxx) maxx = X; if (Y < miny) miny = Y; if (Y > maxy) maxy = Y; }
      }
      if (!n) return { err: 'none' };
      return { topPx: miny, leftPx: minx, rightMargin: cv.width - (maxx + 1), bottomMargin: cv.height - (maxy + 1), clip: miny <= 0 || minx <= 0 || maxx + 1 >= cv.width || maxy + 1 >= cv.height, topCells: +((miny - cy) / s).toFixed(2) };
    }
    const out = [];
    P.__ghostsVisible(false);
    for (const [name, cell] of CELLS) {
      for (const [dot, script] of [[137, 'A'], [11, 'A'], [233, 'B'], [51, 'B']]) {
        for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
        pl.hunter = null; pl.tik = null; pl.banner = ''; P.__placeAt(cell[0], cell[1]); P.update(8); if (window.SwoobahXLMobile) { SwoobahXLMobile.snap(); P.repaint(); }
        try { P.__forceBuster(false, dot, script); } catch (e) { out.push({ who: 'warden', name, err: String(e).slice(0, 60) }); continue; }
        const done = {}; let stg = '', since = 0;
        for (let i = 0; i < 1500; i++) {
          P.update(8); const h = P.__hunter(); if (!h) break;
          if (h.stage !== stg) { stg = h.stage; since = 0; } else since += 8;
          const ws = stg === 'lunge' ? [16, 48] : stg === 'caught' ? [0, 96, 400] : [];
          for (const t of ws) { const key = stg + t; if (done[key] || since < t) continue; done[key] = 1;
            const s = P.__cellPx(pl.col, pl.row), L = B.cellToScreen(pl.col, pl.row);
            out.push({ who: 'warden', name, cell, dot, script, stage: stg, t, f: P.__hunterFacing(), s: +s.toFixed(1), ...body(L[0], L[1], s) }); }
        }
        pl.hunter = null;
      }
    }
    P.__ghostsVisible(true);
    for (const [name, cell] of CELLS) for (let gi = 0; gi < 4; gi++) {
      pl.tik = null; pl.hunter = null; P.__placeAt(cell[0], cell[1]); P.update(8); if (window.SwoobahXLMobile) { SwoobahXLMobile.snap(); P.repaint(); } for (let i = 0; i < 20; i++) P.update(8);
      pl.tik = { ghost: gi, atMs: pl.clockMs, strikeAtMs: null };
      let st = 0; while (pl.tik && pl.tik.strikeAtMs === null && st < 2500) { P.update(8); st++; }
      if (!pl.tik || pl.tik.strikeAtMs === null) { out.push({ who: 'strike', name, gi, err: 'no strike' }); continue; }
      let el = 0;
      for (const w of [0, 48, 136]) { while (el < w) { P.update(8); el += 8; } if (!pl.tik) break;
        const s = P.__cellPx(pl.col, pl.row), L = B.cellToScreen(pl.col, pl.row);
        out.push({ who: 'strike', name, cell, gi, at: w, s: +s.toFixed(1), ...body(L[0], L[1], s) }); }
      while (pl.tik && el < 300) { P.update(8); el += 8; }
    }
    return { out, canvas: [cv.width, cv.height], vp: [innerWidth, innerHeight], minR, maxR, minC, maxC };
  });
  fs.writeFileSync(HERE + 'edge3-' + vk + '-' + uk + '-' + which + '.json', JSON.stringify(res));
  const o = res.out.filter((x) => !x.err);
  const clip = o.filter((x) => x.clip);
  console.log(vk, uk, which, 'canvas', res.canvas, 'samples', o.length, 'errs', res.out.length - o.length, 'CLIPPED', clip.length);
  for (const who of ['warden', 'strike']) {
    const a = o.filter((x) => x.who === who); if (!a.length) continue;
    const mt = a.reduce((m, x) => (x.topPx < m.topPx ? x : m), a[0]);
    console.log('  ' + who, 'n', a.length, 'min topPx', mt.topPx, '@', mt.name, JSON.stringify(mt.cell), 'minLeftPx', Math.min(...a.map((x) => x.leftPx)), 'minRightMargin', Math.min(...a.map((x) => x.rightMargin)), 'minBottomMargin', Math.min(...a.map((x) => x.bottomMargin)), 'clipped', a.filter((x) => x.clip).length);
  }
  if (clip.length) console.log('  clipped:', JSON.stringify(clip.slice(0, 6)));
  console.log('  pageerrors', JSON.stringify(p.__errs));
  await p.close();
} finally { await b.close(); }
