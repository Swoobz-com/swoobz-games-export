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
