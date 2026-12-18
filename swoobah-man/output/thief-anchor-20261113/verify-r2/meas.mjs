/* in-page measuring kit, installed once per page. Everything returned is in units of s = the thief's cellPx, relative to the thief's logical point. */
export const INSTALL = () => {
  const V = window.__V, P = SwoobahXLPlay, B = SwoobahBoardXL;
  const c = document.getElementById('screen'), g = c.getContext('2d');
  const realDraw = P.draw;
  const M = window.__M = {};
  M.paint = function (mode) {
    V.skipBody = (mode === 'nobody' || mode === 'nobody_noshadow');
    V.skipShadow = (mode === 'nobody_noshadow' || mode === 'noshadow');
    if (mode === 'bg') P.draw = function () {};
    try { P.repaint(); } finally { P.draw = realDraw; V.skipBody = false; V.skipShadow = false; }
  };
  M.grab = function (x0, y0, w, h) {
    x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0));
    w = Math.min(w, c.width - x0); h = Math.min(h, c.height - y0);
    return { x0, y0, w, h, d: g.getImageData(x0, y0, w, h).data };
  };
  /* shadow: ellipse centre from (body hidden) vs (body + shadow hidden). weights = darkening ratio. */
  M.shadow = function () {
    M.paint('full');
    const pl = P.__play(), pos = P.__pos(), s = P.__cellPx(pl.col, pl.row);
    const rx0 = pos[0] - 1.1 * s, ry0 = pos[1] - 1.0 * s, W = Math.round(2.2 * s), H = Math.round(3.6 * s);
    M.paint('nobody'); const A = M.grab(rx0, ry0, W, H);
    M.paint('nobody_noshadow'); const Bm = M.grab(rx0, ry0, W, H);
    let sw = 0, sx = 0, sy = 0, n = 0, minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9, wmax = 0;
    for (let j = 0; j < A.h; j++) for (let i = 0; i < A.w; i++) {
      const k = (j * A.w + i) * 4;
      const la = A.d[k] + A.d[k + 1] + A.d[k + 2], lb = Bm.d[k] + Bm.d[k + 1] + Bm.d[k + 2];
      if (lb < 24) continue;
      const w = (lb - la) / lb;
      if (w > wmax) wmax = w;
      if (w > 0.21) { const X = A.x0 + i + 0.5, Y = A.y0 + j + 0.5; sw += w; sx += w * X; sy += w * Y; n++; if (X < minx) minx = X; if (X > maxx) maxx = X; if (Y < miny) miny = Y; if (Y > maxy) maxy = Y; }
    }
    if (!sw) return { err: 'no shadow pixels', n, wmax, bodySk: V.bodySkipped, shSk: V.shadowSkipped };
    /* model fit: ellipse of the measured half-extents, centre searched over +-0.15 s in 0.25 px steps, scored by agreement with the mask on VALID pixels only (dark stone cannot bias it) */
    const hx = (maxx - minx + 1) / 2, hy = (maxy - miny + 1) / 2, mx = (minx + maxx) / 2, my = (miny + maxy) / 2;
    let best = -1, bcx = mx, bcy = my;
    for (let dy = -0.15 * s; dy <= 0.15 * s; dy += 0.25) for (let dx = -0.15 * s; dx <= 0.15 * s; dx += 0.25) {
      const cx0 = mx + dx, cy0 = my + dy; let sc = 0;
      const j0 = Math.max(0, Math.floor(miny - A.y0 - 6)), j1 = Math.min(A.h, Math.ceil(maxy - A.y0 + 6)), i0 = Math.max(0, Math.floor(minx - A.x0 - 6)), i1 = Math.min(A.w, Math.ceil(maxx - A.x0 + 6));
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
        const k = (j * A.w + i) * 4;
        const la = A.d[k] + A.d[k + 1] + A.d[k + 2], lb = Bm.d[k] + Bm.d[k + 1] + Bm.d[k + 2];
        if (lb < 24) continue;
        const X = A.x0 + i + 0.5 - cx0, Y = A.y0 + j + 0.5 - cy0;
        if (Math.abs(X) > hx + 2 || Math.abs(Y) > hy + 2) continue;
        const inside = (X * X) / (hx * hx) + (Y * Y) / (hy * hy) <= 1, m = (lb - la) / lb > 0.21;
        if (inside === m) sc++; else sc--;
      }
      if (sc > best) { best = sc; bcx = cx0; bcy = cy0; }
    }
    return { s, fx: (bcx - pos[0]) / s, fy: (bcy - pos[1]) / s, cx: (sx / sw - pos[0]) / s, cy: (sy / sw - pos[1]) / s, bx: ((minx + maxx) / 2 - pos[0]) / s, by: ((miny + maxy) / 2 - pos[1]) / s,
      rx: (maxx - minx) / 2 / s, ry: (maxy - miny) / 2 / s, n, wmax: +wmax.toFixed(3) };
  };

  /* body footprint: pixels that differ between (full) and (body hidden): bbox in s-units rel. to the logical point, + whether it touches the canvas edge */
  M.body = function (thr) {
    thr = thr || 90;
    M.paint('full');
    const pl = P.__play(), pos = P.__pos(), s = P.__cellPx(pl.col, pl.row);
    const x0 = pos[0] - 2.4 * s, y0 = pos[1] - 4.4 * s, W = Math.round(4.8 * s), H = Math.round(5.6 * s);
    const F = M.grab(x0, y0, W, H);
    M.paint('nobody'); const N = M.grab(x0, y0, W, H);
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9, n = 0;
    for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) {
      const k = (j * F.w + i) * 4;
      const d = Math.abs(F.d[k] - N.d[k]) + Math.abs(F.d[k + 1] - N.d[k + 1]) + Math.abs(F.d[k + 2] - N.d[k + 2]);
      if (d > thr) { const X = F.x0 + i, Y = F.y0 + j; n++; if (X < minx) minx = X; if (X > maxx) maxx = X; if (Y < miny) miny = Y; if (Y > maxy) maxy = Y; }
    }
    if (!n) return { err: 'no body pixels' };
    return { s, n, top: (miny - pos[1]) / s, bottom: (maxy + 1 - pos[1]) / s, left: (minx - pos[0]) / s, right: (maxx + 1 - pos[0]) / s,
      topPx: miny, leftPx: minx, rightPx: maxx + 1, canvas: [c.width, c.height], clipsTop: miny <= 0, clipsLeft: minx <= 0, clipsRight: maxx + 1 >= c.width, clipsBottom: maxy + 1 >= c.height, posPx: pos };
  };
  /* logical point derived independently of P.__pos(): board's own cellToScreen, interpolated by prog toward the next cell */
  M.logical = function () {
    M.paint('full');
    const pl = P.__play(), here = B.cellToScreen(pl.col, pl.row), s = P.__cellPx(pl.col, pl.row);
    let x = here[0], y = here[1];
    if (pl.dir && pl.prog > 0) { const t = B.cellToScreen(pl.col + pl.dir[0], pl.row + pl.dir[1]); x += (t[0] - here[0]) * pl.prog; y += (t[1] - here[1]) * pl.prog; }
    const pp = P.__pos();
    return { x, y, s, diffFromPos: Math.hypot(pp[0] - x, pp[1] - y) / s, col: pl.col, row: pl.row, prog: pl.prog, dir: pl.dir };
  };
  /* the dot of cell index idx: centroid of (dot drawn) - (dot not drawn), board only (no cast), page's own paint */
  M.dot = function (idx) {
    M.paint('full');
    const pl = P.__play(), pos = P.__pos(), s = P.__cellPx(pl.col, pl.row), cols = B.MOVE.cols;
    const dc = idx % cols, dr = Math.floor(idx / cols), dxy = B.cellToScreen(dc, dr), ds = B.cellSize(dc, dr), sd = Math.min(ds[0], ds[1]);
    const e = pl.eaten, prev = e[idx];
    const rx0 = dxy[0] - 0.9 * sd, ry0 = dxy[1] - 1.1 * sd, W = Math.round(1.8 * sd), H = Math.round(2.0 * sd);
    e[idx] = 0; M.paint('bg'); const A = M.grab(rx0, ry0, W, H);
    e[idx] = 1; M.paint('bg'); const Bm = M.grab(rx0, ry0, W, H);
    e[idx] = prev;
    let sw = 0, sx = 0, sy = 0, n = 0;
    for (let j = 0; j < A.h; j++) for (let i = 0; i < A.w; i++) {
      const k = (j * A.w + i) * 4;
      const d = Math.abs(A.d[k] - Bm.d[k]) + Math.abs(A.d[k + 1] - Bm.d[k + 1]) + Math.abs(A.d[k + 2] - Bm.d[k + 2]);
      if (d > 30) { sw += d; sx += d * (A.x0 + i + 0.5); sy += d * (A.y0 + j + 0.5); n++; }
    }
    if (!sw) return { err: 'no dot diff', n };
    return { sqX: (dxy[0] - pos[0]) / s, sqY: (dxy[1] - pos[1]) / s, dx: (sx / sw - pos[0]) / s, dy: (sy / sw - pos[1]) / s, hoverAboveSq: (dxy[1] - sy / sw) / s, n };
  };
};
