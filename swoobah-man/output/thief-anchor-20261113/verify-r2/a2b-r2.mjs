import fs from 'fs';
import { launch, openPage, URLS, HERE, SRC, sleep } from './lib3.mjs'; const PRE_SRC = SRC.pre2;
const SEED_HOOK = () => {
  let st = 123456789;
  crypto.getRandomValues = function (a) { for (let i = 0; i < a.length; i++) { st = (Math.imul(st, 1664525) + 1013904223) >>> 0; a[i] = st >>> 24; } return a; };
};
async function run(b, uk, old, dt, variant) {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await p.evaluateOnNewDocument(SEED_HOOK);
  if (old) { await p.setRequestInterception(true); p.on('request', (q) => { if (q.url().includes('/js/xlplay.js')) q.respond({ status: 200, contentType: 'application/javascript', body: PRE_SRC }); else q.continue(); }); }
  await p.goto(URLS[uk], { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all, { timeout: 120000 });
  await sleep(1500);
  const r = await p.evaluate(async (dt, variant) => {
    const P = SwoobahXLPlay, B = SwoobahBoardXL, pl = P.__play();
    await P.startRound(); window.pinDrift(0); P.__setManual(true); P.__ghostsVisible(false);
    const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const order = variant === 0 ? ['down', 'right', 'up', 'left'] : ['up', 'left', 'down', 'right'];
    // path: 20 cells from the current square, greedy, prefer to keep going straight, no revisits
    const path = [[pl.col, pl.row]], seen = new Set([pl.col + ',' + pl.row]);
    let last = null;
    while (path.length < 21) {
      const [c, r] = path[path.length - 1]; let moved = false;
      const tryOrder = last ? [last].concat(order.filter((d) => d !== last)) : order;
      for (const d of tryOrder) { const nc = c + DIRS[d][0], nr = r + DIRS[d][1]; if (nc < 0 || nr < 0 || nc >= B.MOVE.cols || nr >= B.MOVE.rows) continue; if (!B.isWalkable(nc, nr) || seen.has(nc + ',' + nr)) continue; path.push([nc, nr]); seen.add(nc + ',' + nr); last = d; moved = true; break; }
      if (!moved) break;
    }
    const ev = []; const clock0 = pl.clockMs;
    let steps = 0, lastIdx = 0;
    while (steps++ < 6000) {
      let idx = path.findIndex((q) => q[0] === pl.col && q[1] === pl.row);
      if (idx < 0) break;
      if (idx >= path.length - 1) break;
      const nx = path[idx + 1], d = nx[0] - path[idx][0] === 1 ? 'right' : nx[0] - path[idx][0] === -1 ? 'left' : nx[1] - path[idx][1] === 1 ? 'down' : 'up';
      P.setWant(d);
      const before = P.eatenMask().slice();
      P.update(dt);
      const em = P.eatenMask();
      for (let k = 0; k < em.length; k++) if (!before[k] && em[k]) ev.push({ step: steps, idx: k, col: pl.col, row: pl.row, prog: +pl.prog.toFixed(6), clock: +(pl.clockMs - clock0).toFixed(3) });
      if (pl.hunter || pl.tik) { ev.push({ step: steps, note: 'hunter/tik', hunter: !!pl.hunter, tik: !!pl.tik }); break; }
    }
    return { pathLen: path.length, path: path.map((q) => q.join(',')).join(' '), ev, endState: { col: pl.col, row: pl.row, prog: +pl.prog.toFixed(6), eatCalls: pl.eatCalls, clock: +(pl.clockMs - clock0).toFixed(3), eatenCount: Array.prototype.reduce.call(P.eatenMask(), (a, x) => a + (x ? 1 : 0), 0) }, steps };
  }, dt, variant);
  await p.close();
  return r;
}
const b = await launch();
const report = [];
try {
  for (const uk of ['def', 'env']) for (const dt of [8, 16.7]) for (const variant of [0, 1]) {
    const oldR = await run(b, uk, true, dt, variant), newR = await run(b, uk, false, dt, variant), new2 = await run(b, uk, false, dt, variant);
    const same = JSON.stringify(oldR.ev) === JSON.stringify(newR.ev) && JSON.stringify(oldR.endState) === JSON.stringify(newR.endState) && oldR.path === newR.path;
    const noise = JSON.stringify(newR.ev) === JSON.stringify(new2.ev) && newR.path === new2.path;
    const line = { uk, dt, variant, pathLen: oldR.pathLen, eatEvents: oldR.ev.length, newEvents: newR.ev.length, oldNewIdentical: same, newNewIdentical: noise, endOld: oldR.endState, endNew: newR.endState, hunterNote: oldR.ev.filter((e) => e.note).length };
    report.push(line); console.log(JSON.stringify(line));
    if (!same) { console.log('OLD', JSON.stringify(oldR.ev.slice(0, 6)), 'NEW', JSON.stringify(newR.ev.slice(0, 6))); }
    if (uk === 'def' && dt === 8 && variant === 0) fs.writeFileSync(HERE + 'r2-a2b-sample-events.json', JSON.stringify({ path: oldR.path, old: oldR.ev, new: newR.ev }, null, 1));
  }
} finally { await b.close(); }
fs.writeFileSync(HERE + 'r2-a2b.json', JSON.stringify(report, null, 1));
