/* r2 copy of r1/measure/trace-r1.mjs: three builds — pre-r1 (r1/xlplay.pre.js), r1 (r2/xlplay.pre-r2.js, md5 43f25df5) and new (served).
 * r1 · logical-state trace (after verify-r2/trace.mjs): 4200 steps, same scripted input, pre (r1/xlplay.pre.js, served
 * by request interception) vs new (served), each step P.update(dt) THEN a full repaint P.draw(ctx) when PAINT=1, so any
 * paint code that leaked into logic would show. Hash per step of thief, ghosts, tik, hunter, eat count, eaten mask. */
import fs from 'fs';
import crypto from 'crypto';
import { createRequire } from 'module';
const require = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json');
const puppeteer = require('puppeteer-core');
const HERE = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/r1/';
const PRE = fs.readFileSync(HERE + 'xlplay.pre.js', 'utf8');
const R1 = fs.readFileSync(HERE + '../r2/xlplay.pre-r2.js', 'utf8');
const PORT = process.env.VPORT || '5474', PAINT = process.env.PAINT !== '0';
const URLS = { def: `http://127.0.0.1:${PORT}/boardxl.html`, env: `http://127.0.0.1:${PORT}/boardxl.html?env=new` };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-gl=angle', '--use-angle=gl'] });
async function run(uk, which, dt) {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await p.evaluateOnNewDocument(() => { let st = 123456789; crypto.getRandomValues = function (a) { for (let i = 0; i < a.length; i++) { st = (Math.imul(st, 1664525) + 1013904223) >>> 0; a[i] = st >>> 24; } return a; }; });
  if (which === 'pre' || which === 'r1') {
    const BODY = which === 'pre' ? PRE : R1;
    await p.setRequestInterception(true);
    p.on('request', (q) => { if (q.url().includes('/js/xlplay.js')) q.respond({ status: 200, contentType: 'application/javascript', body: BODY }); else q.continue(); });
  }
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URLS[uk], { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all, { timeout: 120000 });
  if (uk === 'env') await p.waitForFunction(() => window.__envReady && __envReady(), { timeout: 120000 });
  await sleep(1500);
  await p.evaluate(() => { SwoobahXLPlay.__setManual(true); window.pinDrift(0); });
  await sleep(1500);
  const r = await p.evaluate(async (dt, paint) => {
    const P = SwoobahXLPlay, pl = P.__play(), ctx = document.getElementById('screen').getContext('2d');
    await P.startRound(); window.pinDrift(0); P.__setManual(true); P.__ghostsVisible(true); P.__pinClock(0);
    const snap = []; let strikes = [], catches = 0;
    const hashS = (s) => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };
    let hunterAt = 600, tikAt = 150, dirList = ['right', 'down', 'left', 'up'], di = 0, since = 0, lastSk = null;
    for (let step = 0; step < 4200; step++) {
      if (step === tikAt && !pl.tik) pl.tik = { ghost: 1, atMs: pl.clockMs, strikeAtMs: null };
      if (step === hunterAt && !pl.hunter && !pl.tik) { try { P.__forceBuster(false, 137, 'A'); } catch (e) {} }
      if (step === 2500 && !pl.hunter && !pl.tik) { pl.tik = { ghost: 2, atMs: pl.clockMs, strikeAtMs: null }; }
      if (step === 3000 && !pl.hunter && !pl.tik) { try { P.__forceBuster(false, 11, 'B'); } catch (e) {} }
      if (!pl.tik && !pl.hunter) { if (!pl.dir || since++ > 40) { P.setWant(dirList[di++ % 4]); since = 0; } }
      P.update(dt);
      if (paint) P.draw(ctx);
      if (pl.tik && pl.tik.strikeAtMs !== null && pl.tik.strikeAtMs !== lastSk) { lastSk = pl.tik.strikeAtMs; strikes.push([step, +lastSk.toFixed(3)]); }
      const h = P.__hunter();
      const s = JSON.stringify([pl.col, pl.row, +pl.prog.toFixed(6), pl.dir, +pl.clockMs.toFixed(3), pl.eatCalls, pl.banner || '',
        (pl.ghosts || []).map((g) => [g.col, g.row, g.dir, +g.prog.toFixed(6), g.step, g.pdir, g.strikeAtMs, g.spookAtMs, g.tauntAtMs]),
        pl.tik ? [pl.tik.ghost, pl.tik.atMs, pl.tik.strikeAtMs] : null, h ? [h.stage, +h.t.toFixed(3), +h.x.toFixed(4), +h.y.toFixed(4), h.col, h.row] : null,
        Array.prototype.reduce.call(P.eatenMask(), (a, x) => a + (x ? 1 : 0), 0)]);
      snap.push(hashS(s));
    }
    return { snap, strikes, eat: pl.eatCalls, tail: JSON.stringify([pl.col, pl.row, pl.eatCalls]) };
  }, dt, PAINT);
  await p.close();
  return { ...r, errs };
}
const rep = [];
try {
  for (const uk of ['def', 'env']) for (const dt of [8, 16.7]) {
    const a = await run(uk, 'pre', dt), r1 = await run(uk, 'r1', dt), n = await run(uk, 'new', dt), n2 = await run(uk, 'new', dt);
    let first = -1; for (let i = 0; i < a.snap.length; i++) if (a.snap[i] !== n.snap[i]) { first = i; break; }
    let firstR1 = -1; for (let i = 0; i < r1.snap.length; i++) if (r1.snap[i] !== n.snap[i]) { firstR1 = i; break; }
    let first2 = -1; for (let i = 0; i < n.snap.length; i++) if (n.snap[i] !== n2.snap[i]) { first2 = i; break; }
    const md = (s) => crypto.createHash('md5').update(s.join(',')).digest('hex').slice(0, 8);
    const line = { uk, dt, paint: PAINT, steps: a.snap.length, preVsNewFirstDiff: first, r1VsNewFirstDiff: firstR1, newVsNewFirstDiff: first2, md5_pre_r1_new: md(a.snap) + '/' + md(r1.snap) + '/' + md(n.snap),
      strikesPre: JSON.stringify(a.strikes), strikesR1: JSON.stringify(r1.strikes), strikesNew: JSON.stringify(n.strikes), eat: a.eat + '/' + r1.eat + '/' + n.eat, errs: a.errs.length + '/' + r1.errs.length + '/' + n.errs.length + (n.errs[0] ? ' ' + n.errs[0] : '') };
    rep.push(line); console.log(JSON.stringify(line));
  }
} finally { await b.close(); fs.writeFileSync(HERE + '../r2/data/trace-r2' + (PAINT ? '-paint' : '') + '.json', JSON.stringify(rep, null, 1)); }
