/* S45 close — lever (b) DIAGNOSTIC at 4x CPU: does the budgeted one-shot slice (or anything in the
 * display cache) explain the 60-180 ms cast-draw spikes ROUND3.md 3b attributed to it?
 *
 *   node tools/s45/_shot-slice-4x.mjs [query]      # own server on 5189; e.g. "" or "levers=ac"
 *
 * Same method as histogram.mjs (CDP setCPUThrottlingRate 4 before navigation, verified; rAF wrap;
 * P.update / B.draw / P.draw wrapped for the split; the seeded steering policy; 1 s warm-up + 10 s),
 * PLUS: every rAF callback records the display cache's `built` / `shotSliceMsMax` / `syncBuilds`
 * counters (cheap reads through __castS41 are NOT cheap - the census walks every record - so the
 * census is read only on frames whose cast draw exceeded 20 ms, and once at the end). A cast spike
 * that coincides with no build is not the cache's. Prints frames > 25 ms with [t, dt, cast, board,
 * builtDelta, sliceMaxSoFar]. Diagnostic only; not a gate. */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 5189;
const Q = process.argv[2] || '';
const OUT = 'output/perf-s45/levers/';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r2 = (v) => Math.round(v * 100) / 100;

let server = null;
const busy = execSync('netstat -ano', { encoding: 'utf8' }).split(/\r?\n/).some((l) => /LISTENING/.test(l) && new RegExp(':' + PORT + '\\s').test(l));
if (!busy) { server = spawn(process.execPath, ['serve.mjs', String(PORT)], { stdio: 'ignore' }); await sleep(700); }

function busyLoopMs(N) { const a = performance.now(); let x = 0; for (let i = 0; i < N; i++) x += Math.sqrt(i * 0.5) * 1e-9; return { ms: performance.now() - a, x }; }
function installCollector(cap) {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
  const S = window.__s45 = { cap, n: 0, armed: false, now: new Float64Array(cap), ts: new Float64Array(cap), our: new Float64Array(cap),
    upd: new Float64Array(cap), bdraw: new Float64Array(cap), pdraw: new Float64Array(cap), built: new Float64Array(cap), slice: new Float64Array(cap), sync: new Float64Array(cap), dropped: 0 };
  let cUpd = 0, cB = 0, cP = 0;
  const oU = P.update, oD = P.draw, oB = B.draw;
  P.update = function () { const a = performance.now(); const r = oU.apply(this, arguments); cUpd += performance.now() - a; return r; };
  P.draw = function () { const a = performance.now(); const r = oD.apply(this, arguments); cP += performance.now() - a; return r; };
  B.draw = function () { const a = performance.now(); const r = oB.apply(this, arguments); cB += performance.now() - a; return r; };
  const oRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function (cb) {
    return oRAF(function (ts) {
      const a = performance.now(); cUpd = cB = cP = 0;
      cb(ts);
      const b = performance.now();
      if (S.armed) {
        if (S.n < S.cap) { const i = S.n++; S.now[i] = a; S.ts[i] = ts; S.our[i] = b - a; S.upd[i] = cUpd; S.bdraw[i] = cB; S.pdraw[i] = cP;
          if (cP > 20) { const c = P.__castS41().dispCache; S.built[i] = c.built; S.slice[i] = c.shotSliceMsMax || 0; S.sync[i] = c.syncBuilds || 0; } else { S.built[i] = -1; }
        } else S.dropped++;
      }
    });
  };
  S.arm = function () { S.n = 0; S.armed = true; S.t0 = performance.now(); };
  S.disarm = function () { S.armed = false; };
  S.dump = function () { const n = S.n, o = {}; for (const k of ['now', 'ts', 'our', 'upd', 'bdraw', 'pdraw', 'built', 'slice', 'sync']) o[k] = Array.from(S[k].subarray(0, n)); o.n = n; o.dropped = S.dropped; return o; };
  return true;
}
function installPolicy(seed, intervalMs) {
  const P = window.SwoobahXLPlay;
  const NAMES = ['right', 'down', 'left', 'up'], VECS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  let s = seed >>> 0; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const st = window.__s45policy = { restarts: 0, wants: 0, starting: false };
  let lastCell = '';
  st.timer = setInterval(function () {
    const p = P.__play();
    if (!P.roundRunning()) { if (!st.starting) { st.starting = true; st.restarts++; Promise.resolve(P.startRound()).then(() => { st.starting = false; }, () => { st.starting = false; }); } return; }
    const here = p.col + ',' + p.row, onSquare = p.prog === 0 || p.prog < 0.12;
    if (!p.dir || p.stalled || (onSquare && here !== lastCell)) {
      lastCell = here;
      const cur = p.dir ? VECS.findIndex((v) => v[0] === p.dir[0] && v[1] === p.dir[1]) : -1;
      let pick = NAMES[Math.floor(rnd() * 4)];
      for (let k = 0; k < 3 && cur >= 0 && !p.stalled && pick === NAMES[(cur + 2) % 4]; k++) pick = NAMES[Math.floor(rnd() * 4)];
      P.setWant(pick); st.wants++;
    }
  }, intervalMs);
  return true;
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: false, args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text'],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
const out = { query: Q, when: new Date().toISOString() };
try {
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const cdp = await page.createCDPSession();
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const t1 = await page.evaluate(busyLoopMs, 2.4e7);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await sleep(100);
  const tr = await page.evaluate(busyLoopMs, 2.4e7);
  out.throttle = { ratio: r2(tr.ms / t1.ms) };
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41${Q ? '&' + Q : ''}`, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(600);
  await page.evaluate(installCollector, 4096);
  out.cacheBefore = await page.evaluate('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return {built:c.built,mb:c.totalMb,levers:c.levers,queued:c.oneShotQueued};})()');
  await page.evaluate('window.__s45.arm()');
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
  const roundT0 = await page.evaluate('performance.now()');
  await page.evaluate(installPolicy, 20260910, 150);
  await sleep(1000 + 10000 + 300);
  await page.evaluate('window.__s45.disarm(); clearInterval(window.__s45policy.timer);');
  const raw = await page.evaluate('window.__s45.dump()');
  out.cacheAfter = await page.evaluate('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return {built:c.built,mb:c.totalMb,syncBuilds:c.syncBuilds,oneShotSync:c.oneShotSync,oneShotAsync:c.oneShotAsync,queued:c.oneShotQueued,shotBuildMsMax:c.shotBuildMsMax,shotSliceMsMax:c.shotSliceMsMax};})()');
  out.errs = errs;
  /* window = [roundT0 + 1000, roundT0 + 11000] by rAF ts */
  const d = [], rows = []; let castMax = 0, castMaxAt = 0;
  for (let i = 1; i < raw.n; i++) {
    const t = raw.now[i] - roundT0; if (t < 1000 || t > 11000) continue;
    const dt = raw.ts[i] - raw.ts[i - 1]; d.push(dt);
    if (raw.pdraw[i - 1] > castMax) { castMax = raw.pdraw[i - 1]; castMaxAt = Math.round(raw.now[i - 1] - roundT0); }
    if (dt > 25) rows.push([Math.round(raw.now[i - 1] - roundT0), r2(dt), r2(raw.pdraw[i - 1]), r2(raw.bdraw[i - 1]), raw.built[i - 1] >= 0 ? raw.built[i - 1] : '', raw.built[i - 1] >= 0 ? r2(raw.slice[i - 1]) : '']);
  }
  const s = d.slice().sort((a, b) => a - b);
  out.frames = { n: d.length, mean: r2(d.reduce((a, b) => a + b, 0) / d.length), p95: r2(s[Math.floor(s.length * 0.95)]), max: r2(s[s.length - 1]), over25: rows.length, over16_7: d.filter((x) => x > 16.7).length };
  out.castMax = { ms: r2(castMax), at: castMaxAt };
  out.over25 = rows;
  console.log(`query "${Q}" throttle x${out.throttle.ratio} · frames ${out.frames.n} mean ${out.frames.mean} P95 ${out.frames.p95} max ${out.frames.max} >16.7 ${out.frames.over16_7} >25 ${out.frames.over25} · cast max ${out.castMax.ms} ms @ ${out.castMax.at} · cache built ${out.cacheBefore.built} -> ${out.cacheAfter.built} · ${JSON.stringify(out.cacheAfter)}`);
  console.log('frames > 25 ms [t, dt, cast, board, built(if cast>20), sliceMaxSoFar]:', JSON.stringify(rows));
} finally { await browser.close().catch(() => {}); if (server) server.kill(); }
writeFileSync(OUT + 'shot-slice-4x' + (Q ? '-' + Q.replace(/[^a-z0-9]/gi, '_') : '') + '.json', JSON.stringify(out, null, 1));
