/* verifier r2 · logical-state trace: ghosts, tik, hunter, thief, eaten, banner at every step, pre2 vs new, same seed */
import fs from 'fs';
import crypto from 'crypto';
import { launch, openPage, URLS, HERE } from './lib3.mjs';
const b = await launch();
async function run(uk, which, dt) {
  const p = await openPage(b, { url: URLS[uk], dpr: 1, which, seed: true, noRound: true });
  const r = await p.evaluate(async (dt) => {
    const P = SwoobahXLPlay, B = SwoobahBoardXL, pl = P.__play();
    await P.startRound(); window.pinDrift(0); P.__setManual(true); P.__ghostsVisible(true); P.__pinClock(0);
    const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const snap = [];
    const hashS = (s) => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };
    let hunterAt = 600, tikAt = 150, dirList = ['right', 'down', 'left', 'up'], di = 0, since = 0;
    for (let step = 0; step < 4200; step++) {
      if (step === tikAt && !pl.tik) pl.tik = { ghost: 1, atMs: pl.clockMs, strikeAtMs: null };
      if (step === hunterAt && !pl.hunter && !pl.tik) { try { P.__forceBuster(false, 137, 'A'); } catch (e) {} }
      if (step === 2500 && !pl.hunter && !pl.tik) { pl.tik = { ghost: 2, atMs: pl.clockMs, strikeAtMs: null }; }
      if (step === 3000 && !pl.hunter && !pl.tik) { try { P.__forceBuster(false, 11, 'B'); } catch (e) {} }
      if (!pl.tik && !pl.hunter) { if (!pl.dir || since++ > 40) { P.setWant(dirList[di++ % 4]); since = 0; } }
      P.update(dt);
      const h = P.__hunter();
      const s = JSON.stringify([pl.col, pl.row, +pl.prog.toFixed(6), pl.dir, +pl.clockMs.toFixed(3), pl.eatCalls, pl.banner || '',
        (pl.ghosts || []).map((g) => [g.col, g.row, g.dir, +g.prog.toFixed(6), g.step, g.pdir, g.strikeAtMs, g.spookAtMs, g.tauntAtMs]),
        pl.tik ? [pl.tik.ghost, pl.tik.strikeAtMs] : null, h ? [h.stage, +h.t.toFixed(3), +h.x.toFixed(4), +h.y.toFixed(4), h.col, h.row] : null,
        Array.prototype.reduce.call(P.eatenMask(), (a, x) => a + (x ? 1 : 0), 0)]);
      snap.push(hashS(s));
    }
    return { snap, tail: JSON.stringify([pl.col, pl.row, pl.eatCalls]), nHunter: snap.length };
  }, dt);
  await p.close();
  return r;
}
const rep = [];
try {
  for (const uk of ['def', 'env']) for (const dt of [8, 16.7]) {
    const a = await run(uk, 'pre2', dt), n = await run(uk, 'new', dt), n2 = await run(uk, 'new', dt);
    let first = -1; for (let i = 0; i < a.snap.length; i++) if (a.snap[i] !== n.snap[i]) { first = i; break; }
    let first2 = -1; for (let i = 0; i < n.snap.length; i++) if (n.snap[i] !== n2.snap[i]) { first2 = i; break; }
    const line = { uk, dt, steps: a.snap.length, pre2VsNewFirstDiff: first, newVsNewFirstDiff: first2, tailPre2: a.tail, tailNew: n.tail, md5: crypto.createHash('md5').update(a.snap.join(',')).digest('hex').slice(0, 8) + '/' + crypto.createHash('md5').update(n.snap.join(',')).digest('hex').slice(0, 8) };
    rep.push(line); console.log(JSON.stringify(line));
  }
} finally { await b.close(); fs.writeFileSync(HERE + 'trace.json', JSON.stringify(rep, null, 1)); }
