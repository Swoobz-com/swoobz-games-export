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
    function shadowAt(cx, cy, s) {
      M.paint('full');
      const rx0 = cx - 1.7 * s, ry0 = cy - 1.2 * s, Wd = Math.round(3.4 * s), Hd = Math.round(3.4 * s);
      M.paint('nobody'); const A = M.grab(rx0, ry0, Wd, Hd);
      M.paint('nobody_noshadow'); const Bm = M.grab(rx0, ry0, Wd, Hd);
      let sw = 0, n = 0, minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
      for (let j = 0; j < A.h; j++) for (let i = 0; i < A.w; i++) {
        const k = (j * A.w + i) * 4, la = A.d[k] + A.d[k + 1] + A.d[k + 2], lb = Bm.d[k] + Bm.d[k + 1] + Bm.d[k + 2];
        if (lb < 24) continue;
        const w = (lb - la) / lb;
        if (w > 0.21) { const X = A.x0 + i + 0.5, Y = A.y0 + j + 0.5; sw += w; n++; if (X < minx) minx = X; if (X > maxx) maxx = X; if (Y < miny) miny = Y; if (Y > maxy) maxy = Y; }
      }
      if (!n) return { err: 'no shadow px', sk: V.shadowSkipped };
      const hx = (maxx - minx + 1) / 2, hy = (maxy - miny + 1) / 2, mx = (minx + maxx) / 2, my = (miny + maxy) / 2;
      let best = -1, bcx = mx, bcy = my;
      for (let dy = -0.15 * s; dy <= 0.15 * s; dy += 0.25) for (let dx = -0.15 * s; dx <= 0.15 * s; dx += 0.25) {
        const cx0 = mx + dx, cy0 = my + dy; let sc = 0;
        const j0 = Math.max(0, Math.floor(miny - A.y0 - 6)), j1 = Math.min(A.h, Math.ceil(maxy - A.y0 + 6)), i0 = Math.max(0, Math.floor(minx - A.x0 - 6)), i1 = Math.min(A.w, Math.ceil(maxx - A.x0 + 6));
        for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
          const k = (j * A.w + i) * 4, la = A.d[k] + A.d[k + 1] + A.d[k + 2], lb = Bm.d[k] + Bm.d[k + 1] + Bm.d[k + 2];
          if (lb < 24) continue;
          const X = A.x0 + i + 0.5 - cx0, Y = A.y0 + j + 0.5 - cy0;
          if (Math.abs(X) > hx + 2 || Math.abs(Y) > hy + 2) continue;
          const inside = (X * X) / (hx * hx) + (Y * Y) / (hy * hy) <= 1, m = (lb - la) / lb > 0.21;
          if (inside === m) sc++; else sc--;
        }
        if (sc > best) { best = sc; bcx = cx0; bcy = cy0; }
      }
      return { fx: (bcx - cx) / s, fy: (bcy - cy) / s, rx: hx / s, ry: hy / s, n };
    }
    function bodyAt(cx, cy, s) {
      M.paint('full');
      const x0 = cx - 2.8 * s, y0 = cy - 4.6 * s, Wd = Math.round(5.6 * s), Hd = Math.round(5.8 * s);
      const F = M.grab(x0, y0, Wd, Hd);
      M.paint('nobody'); const N = M.grab(x0, y0, Wd, Hd);
      let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9, n = 0;
      for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) {
        const k = (j * F.w + i) * 4, d = Math.abs(F.d[k] - N.d[k]) + Math.abs(F.d[k + 1] - N.d[k + 1]) + Math.abs(F.d[k + 2] - N.d[k + 2]);
        if (d > 90) { const X = F.x0 + i, Y = F.y0 + j; n++; if (X < minx) minx = X; if (X > maxx) maxx = X; if (Y < miny) miny = Y; if (Y > maxy) maxy = Y; }
      }
      if (!n) return { err: 'no body px' };
      return { top: (miny - cy) / s, bottom: (maxy + 1 - cy) / s, left: (minx - cx) / s, right: (maxx + 1 - cx) / s, topPx: miny, clipsTop: miny <= 0, clipsL: minx <= 0, clipsR: maxx + 1 >= cv.width, n };
    }
    const out = [];
    const rec = (o) => out.push(o);
    P.__ghostsVisible(false);
    for (const [name, cell] of CELLS) for (const f of ['U', 'D', 'L', 'R']) {
      P.__placeAt(cell[0], cell[1]); P.update(8); if (window.SwoobahXLMobile) { SwoobahXLMobile.snap(); P.repaint(); } pl.dir = null; pl.prog = 0; pl.facing = f; pl.moveEdgeMs = pl.clockMs; pl.hitAtMs = -1e9; pl.celebrateAtMs = -1e9;
      P.repaint();
      const L = B.cellToScreen(pl.col, pl.row), s = P.__cellPx(pl.col, pl.row);
      const pp = P.__pos();
      rec({ who: 'thief', cellName: name, cell: [pl.col, pl.row], f, s: +s.toFixed(2), posDiff: +(Math.hypot(pp[0] - L[0], pp[1] - L[1]) / s).toFixed(4), sh: shadowAt(L[0], L[1], s), body: bodyAt(L[0], L[1], s) });
    }
    P.__ghostsVisible(true);
    for (let gi = 0; gi < 4; gi++) for (const [name, cell] of CELLS) for (const f of ['U', 'D', 'L', 'R']) {
      if ((gi > 0) && !['top-mid', 'mid', 'bottom-mid', 'house'].includes(name)) continue;
      const CAND = [[3, 3], [3, 25], [53, 3], [53, 25], [28, 1], [28, 27], [13, 13], [42, 13], [21, 10], [34, 18], [28, 14]].map((q) => near(q[0], q[1])).filter((q) => cheb(q, cell) >= 7);
      if (CAND.length < 4) { rec({ who: 'ghost' + gi, cellName: name, f, skip: 'no free park cells' }); continue; }
      pl.tik = null; P.__placeAt(CAND[0][0], CAND[0][1]); P.update(8); if (window.SwoobahXLMobile) { SwoobahXLMobile.snap(); P.repaint(); }
      const gl = pl.ghosts, PK = CAND.slice(1, 4);
      for (let k = 0; k < 4; k++) { const q = PK[k % 3]; gl[k].col = q[0]; gl[k].row = q[1]; gl[k].dir = null; gl[k].pdir = null; gl[k].prog = 0; }
      const gh = gl[gi]; gh.col = cell[0]; gh.row = cell[1]; gh.dir = FACE[f].slice(); gh.pdir = null; gh.prog = 0;
      P.repaint();
      const L = B.cellToScreen(cell[0], cell[1]), s = P.__cellPx(cell[0], cell[1]);
      const gs = P.__ghostScreen(gi);
      rec({ who: 'ghost' + gi, cellName: name, cell, f, s: +s.toFixed(2), gsDir: gs.dir, ground: gs.ground, lift: gs.lift, sh: shadowAt(L[0], L[1], s), body: bodyAt(L[0], L[1], s) });
    }
    P.__ghostsVisible(false);
    for (const [c, r] of [[28, 23], [13, 13], [40, 12], [13, 3], [28, 26]]) {
      for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
      pl.hunter = null; pl.tik = null; pl.banner = ''; P.__placeAt(c, r); P.update(8); if (window.SwoobahXLMobile) { SwoobahXLMobile.snap(); P.repaint(); }
      try { P.__forceBuster(false, 137, 'B'); } catch (e) { rec({ who: 'warden', err: String(e).slice(0, 80) }); continue; }
      let seen = {};
      for (let i = 0; i < 2500; i++) {
        P.update(8); const h = P.__hunter(); if (!h) break;
        const stage = h.stage;
        const tdist = Math.hypot(h.x - P.__pos()[0], h.y - P.__pos()[1]) / P.__cellPx(pl.col, pl.row);
        if (stage.indexOf('approach') === 0 && i % 25 === 0 && tdist > 5) {
          const f = P.__hunterFacing(), key = 'walk' + f;
          if (!seen[key] || seen[key] < 2) {
            seen[key] = (seen[key] || 0) + 1;
            const s = P.__cellPx(h.col, h.row); const L = [h.x, h.y]; P.repaint();
            rec({ who: 'warden', how: 'approach', stage, f, cell: [h.col, h.row], tdist: +tdist.toFixed(1), s: +s.toFixed(2), sh: shadowAt(L[0], L[1], s), body: bodyAt(L[0], L[1], s) });
          }
        }
        if (stage === 'search' && !seen.search) {
          seen.search = 1;
          for (const f of ['U', 'D', 'L', 'R']) {
            pl.hunterFacing = f; P.repaint();
            const hh = P.__hunter(), s = P.__cellPx(hh.col, hh.row), L = [hh.x, hh.y];
            const tdist2 = Math.hypot(hh.x - P.__pos()[0], hh.y - P.__pos()[1]) / s;
            rec({ who: 'warden', how: 'search', stage, f, facingSeen: P.__hunterFacing(), cell: [hh.col, hh.row], tdist: +tdist2.toFixed(1), s: +s.toFixed(2), sh: shadowAt(L[0], L[1], s), body: bodyAt(L[0], L[1], s) });
          }
        }
        if (seen.search && stage !== 'search') break;
      }
      pl.hunter = null;
    }
    return { out, cells: CELLS.map((x) => [x[0], x[1]]), minR, maxR, minC, maxC, canvas: [cv.width, cv.height], vp: [innerWidth, innerHeight] };
  });
  fs.writeFileSync(HERE + 'sh3-' + vk + '-' + uk + '-' + which + '.json', JSON.stringify(res));
  const o = res.out;
  const stat = (arr) => {
    const v = arr.filter((x) => x.sh && x.sh.fx !== undefined);
    if (!v.length) return 'none';
    const d = v.map((x) => Math.hypot(x.sh.fx, x.sh.fy)), fy = v.map((x) => x.sh.fy), fx = v.map((x) => x.sh.fx);
    const r3 = (a, f) => Math[f](...a).toFixed(3);
    return 'n=' + v.length + ' maxDist=' + r3(d, 'max') + ' fx[' + r3(fx, 'min') + ',' + r3(fx, 'max') + '] fy[' + r3(fy, 'min') + ',' + r3(fy, 'max') + ']';
  };
  console.log(vk, uk, which, 'canvas', res.canvas, 'vp', res.vp, 'rows', res.minR, res.maxR);
  console.log(' thief   ', stat(o.filter((x) => x.who === 'thief')));
  for (const f of ['U', 'D', 'L', 'R']) console.log('   thief  f=' + f, stat(o.filter((x) => x.who === 'thief' && x.f === f)));
  for (let gi = 0; gi < 4; gi++) {
    console.log(' ghost' + gi, stat(o.filter((x) => x.who === 'ghost' + gi)));
    if (gi === 0) for (const f of ['U', 'D', 'L', 'R']) console.log('   ghost0 f=' + f, stat(o.filter((x) => x.who === 'ghost0' && x.f === f)));
  }
  console.log(' warden  ', stat(o.filter((x) => x.who === 'warden')));
  for (const f of ['U', 'D', 'L', 'R']) console.log('   warden f=' + f, stat(o.filter((x) => x.who === 'warden' && x.f === f)));
  console.log(' sample errors', o.filter((x) => (x.sh && x.sh.err) || x.err).length, 'skipped', o.filter((x) => x.skip).length, 'pageerrors', JSON.stringify(p.__errs));
  await p.close();
} finally { await b.close(); }
