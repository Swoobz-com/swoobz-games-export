import fs from 'fs';
import { launch, openPage, URLS, HERE } from './lib.mjs';
import { INSTALL } from './meas.mjs';
const [uk, which, stepS, driftS, laneN, offS] = process.argv.slice(2);
const off = Number(offS || 0);
const old = which === 'old', step = Number(stepS), drift = Number(driftS || 0), NL = Number(laneN || 2);
const tag = `a4-${uk}-${which}-${stepS}-d${driftS || 0}` + (off ? `-o${offS}` : '');
const b = await launch();
const rows = [];
try {
  const p = await openPage(b, { url: URLS[uk], dpr: 2, old });
  await p.evaluate(INSTALL);
  const lanes = await p.evaluate((NL) => {
    const B = SwoobahBoardXL, cols = B.MOVE.cols, rowsN = B.MOVE.rows, runs = [];
    for (let c = 0; c < cols; c++) {
      let start = -1;
      for (let r = 0; r <= rowsN; r++) {
        const ok = r < rowsN && B.isWalkable(c, r) && (B.pelletAt(c, r) === 'o' || B.pelletAt(c, r) === 'O');
        if (ok && start < 0) start = r;
        if (!ok && start >= 0) { if (r - start >= 9) runs.push({ c, r0: start, r1: r - 1 }); start = -1; }
      }
    }
    runs.sort((a, b) => (b.r1 - b.r0) - (a.r1 - a.r0));
    // spread: take the longest, then the longest far (>=12 columns) from those already taken
    const pick = [];
    for (const r of runs) { if (pick.every((q) => Math.abs(q.c - r.c) >= 12)) pick.push(r); if (pick.length >= NL) break; }
    return pick;
  }, NL);
  console.log(tag, 'lanes', JSON.stringify(lanes));
  for (const ln of lanes) for (const dir of ['up', 'down']) {
    const from = dir === 'down' ? [ln.c, ln.r0] : [ln.c, ln.r1], stopRow = dir === 'down' ? ln.r1 : ln.r0;
    const res = await p.evaluate(async (from, dir, stopRow, step, drift, maxEv, off) => {
      const P = SwoobahXLPlay, pl = P.__play(), M = __M, B = SwoobahBoardXL, ev = [];
      for (let n = 0; n < 4000 && (pl.hunter || pl.tik); n++) P.update(8);
      await P.startRound(); P.__setManual(true); P.__ghostsVisible(false); window.pinDrift(drift);
      P.__placeAt(from[0], from[1]); P.setWant(dir); if (off) P.update(step * off);
      for (let n = 0; n < 3000 && ev.length < maxEv; n++) {
        const before = pl.eaten.slice();
        P.update(step);
        let k = -1; for (let q = 0; q < before.length; q++) if (!before[q] && pl.eaten[q]) { k = q; break; }
        const done = (dir === 'down' ? pl.row >= stopRow : pl.row <= stopRow) || !pl.dir || pl.hunter || pl.tik;
        if (k >= 0) {
          const arrive = [pl.col, pl.row], prog = pl.prog, dirNow = pl.dir ? pl.dir.slice() : null;
          const sh = M.shadow(), dt = M.dot(k);
          ev.push({ idx: k, cell: arrive, prog, sh: [sh.fx, sh.fy, sh.cx, sh.cy], dot: dt.err ? null : [dt.dx, dt.dy, dt.hoverAboveSq, dt.sqY], err: dt.err || sh.err || null, s: sh.s });
        }
        if (done) break;
      }
      return { ev, end: [pl.col, pl.row], hunter: !!pl.hunter, tik: !!pl.tik };
    }, from, dir, stopRow, step, drift, 16, off);
    for (const e of res.ev) {
      if (!e.dot) { rows.push({ lane: ln.c, dir, cell: e.cell, err: e.err }); continue; }
      const dist = Math.hypot(e.sh[0] - e.dot[0], e.sh[1] - e.dot[1]);
      const distC = Math.hypot(e.sh[2] - e.dot[0], e.sh[3] - e.dot[1]);
      rows.push({ lane: ln.c, dir, cell: e.cell, prog: +e.prog.toFixed(4), shY: +e.sh[1].toFixed(3), dotY: +e.dot[1].toFixed(3), hover: +e.dot[2].toFixed(3), dist: +dist.toFixed(3), distCentroid: +distC.toFixed(3), shMinusDotY: +(e.sh[1] - e.dot[1]).toFixed(3) });
    }
    console.log(tag, 'lane', ln.c, dir, 'events', res.ev.length, 'end', JSON.stringify(res.end), 'hunter', res.hunter, 'tik', res.tik);
  }
  console.log('pageerrors', JSON.stringify(p.__errs));
} finally { await b.close(); }
const sum = {};
for (const d of ['down', 'up']) { const r = rows.filter((x) => x.dir === d && x.dist !== undefined); sum[d] = { n: r.length, worst: Math.max(...r.map((x) => x.dist)), worstCentroid: Math.max(...r.map((x) => x.distCentroid)), mean: +(r.reduce((a, x) => a + x.dist, 0) / (r.length || 1)).toFixed(3), maxProg: Math.max(...r.map((x) => x.prog)), errs: rows.filter((x) => x.dir === d && x.err).length }; }
console.log(tag, 'SUMMARY', JSON.stringify(sum));
fs.writeFileSync(HERE + tag + '.json', JSON.stringify({ tag, rows, sum }, null, 1));
