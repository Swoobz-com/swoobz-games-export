    P.__ghostsVisible(false);
    for (const [name, cell] of CELLS) for (const f of ['U', 'D', 'L', 'R']) {
      P.__placeAt(cell[0], cell[1]); P.update(8); pl.dir = null; pl.prog = 0; pl.facing = f; pl.moveEdgeMs = pl.clockMs; pl.hitAtMs = -1e9; pl.celebrateAtMs = -1e9;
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
      pl.tik = null; P.__placeAt(CAND[0][0], CAND[0][1]); P.update(8);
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
      pl.hunter = null; pl.tik = null; pl.banner = ''; P.__placeAt(c, r); P.update(8);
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
