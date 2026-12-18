// S10 M3c · phone performance at 4x CPU (phone 393, CDP throttling), the REAL game against the approved preview (REFERENCE-r15)
//  TAP PARITY (coordinator ruling M3b-4: the preview has the same board-level hit-test cost, so a zero-long-task bound is wrong here;
//  M3d rulings: excess allowance max(10 %, 1 ms/tap), p95 POOLED over all taps, 12 pairs):
//    game and preview alternate A B A B ..., PAIRS pairs (default 6, at least 6), each run 20 pick / unpick taps after the first gesture
//    (AudioContext + sound pack ready), the same pick pattern, 4x (M3d: PAIRS >= 12). Per tap (the window from the tap to the next tap):
//      excess = the sum over long tasks (> 50 ms, 'longtask') of (duration - 50) ms
//      tap-to-next-frame = the longest EventTiming duration (pointerdown / pointerup / click) of that tap (input to the next paint)
//    EXCESS: per run the mean excess per tap; per pair game - preview; over the pairs the mean difference with a 95 % t interval
//      (df = pairs - 1). PASS: the upper bound <= max(10 % of the preview's mean, 1 ms per tap) (10 % of a near-zero baseline is no bound).
//    P95: the p95 tap-to-next-frame POOLED over all taps of each build (pairs x 20); the difference game - preview with a 95 % interval
//      from a pair bootstrap (the run pair is the resampling unit, 4000 resamples, fixed seed). PASS: upper bound <= 10 % of the preview's
//      pooled p95. (A per-run p95 of 20 taps is nearly the max tap: too wide to resolve 10 % at any practical n.)
//  TAP ABSOLUTE: no long task (> 50 ms) in the game runs that is attributed to a script (its long animation frame lists a script; LoAF lists
//    only scripts over 5 ms). The board's own browser work (hit tests, style, render) is what the parity lines measure.
//  Must-fail control: the same game with a 30 ms synchronous block injected in the pick (a capturing pointerdown listener on the board
//    that spins 30 ms before the game's own handler), CTL_PAIRS pairs (default 3) against the preview: MUST FAIL the excess line and the
//    absolute line (its p95 line is reported).
//  IDLE (INFO, accepted residual, coordinator ruling M3b-5): the board at rest with 7 tapped picks (pointer off the board, no recorder),
//    a 2 s devtools trace per run, BeginMainFrame median / p95, game vs preview, alternating, RUNS each. Measured 1.087-1.129 in M3b
//    (+2.5 ms per frame for the game's extra UI); the real phone (V64, ?perf=1) decides.
// Timing counts only with CPU < 60 % before AND after (else RESULT INVALID, exit 2). Run: node _s10-game-perf-check.mjs
//   (env PAIRS >= 12, CTL_PAIRS, RUNS (idle, 3), NOIDLE=1 skips the INFO idle part)
import * as H from './_s10-game-harness.mjs';
import { pathToFileURL } from 'node:url';

const R = H.reporter();
const PAIRS = Math.max(12, +(process.env.PAIRS || 12)), CTL_PAIRS = +(process.env.CTL_PAIRS || 3), RUNS = +(process.env.RUNS || 3), RATE = 4;
const cpu0 = H.cpu();
const server = await H.ensureServer();
const { browser, close } = await H.launch('perfchk');
const REF = pathToFileURL(H.HERE + '/output/REFERENCE-r15/keno-s8-motions.html').href;
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const T95 = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145, 2.131, 2.12, 2.11, 2.101, 2.093, 2.086];
const t95 = df => (df >= 1 && df <= 20 ? T95[df - 1] : 1.96);
const TAPS = [5, 11, 17, 23, 29, 35, 11, 17, 3, 9, 14, 21, 27, 33, 39, 14, 21, 4, 10, 16];
const BLOCK_MS = 30;

async function open(kind, url, block) {
  const page = await browser.newPage(); await page.setViewport(H.VIEWS.phone393);
  await page.evaluateOnNewDocument(() => { window.__lt = []; window.__lf = []; window.__ev = [];
    new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push({ s: e.startTime, d: e.duration }))).observe({ type: 'longtask', buffered: true });
    new PerformanceObserver(l => l.getEntries().forEach(e => window.__lf.push({ s: e.startTime, d: e.duration,
      sc: (e.scripts || []).map(x => `${x.invoker}:${Math.round(x.duration)}`) }))).observe({ type: 'long-animation-frame', buffered: true });
    new PerformanceObserver(l => l.getEntries().forEach(e => { if (/^(pointerdown|pointerup|click)$/.test(e.name)) window.__ev.push({ s: e.startTime, d: e.duration }); })).observe({ type: 'event', durationThreshold: 16, buffered: true }); });
  if (block) await page.evaluateOnNewDocument(ms => { window.__armBlock = false;
    addEventListener('pointerdown', e => { if (!window.__armBlock || !e.target.closest || !e.target.closest('#board .cell')) return; const t = performance.now(); while (performance.now() - t < ms); }, true); }, BLOCK_MS);
  await page.goto(url, { waitUntil: 'load' });
  if (kind === 'game') await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle' && /^(spine|procedural)/.test(document.documentElement.dataset.rig || ''), { timeout: 20000 });
  else await H.sleep(2500);
  return page;
}
const sel = (kind, n) => (kind === 'preview' ? `#board .cell[data-n="${n + 1}"]` : `#board .cell[data-index="${n}"]`);
async function taps(kind, url, block = false) {
  const page = await open(kind, url, block);
  await page.tap(sel(kind, 0));
  await page.waitForFunction(() => !window.KenoAudio || window.KenoAudio.state().data !== 'loading', { timeout: 30000 }).catch(() => {});
  await H.sleep(2000);
  if (block) await page.evaluate(() => { window.__armBlock = true; });
  const cdp = await page.target().createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE }); await H.sleep(500);
  const at = [];
  for (const n of TAPS) { at.push(await page.evaluate(() => performance.now())); await page.tap(sel(kind, n)); await H.sleep(450); }
  await H.sleep(600); const end = await page.evaluate(() => performance.now());
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const r = await page.evaluate(t0 => ({ lt: window.__lt.filter(e => e.s >= t0), lf: window.__lf.filter(e => e.s + e.d >= t0), ev: window.__ev.filter(e => e.s >= t0) }), at[0]); await page.close();
  const win = at.map((t, i) => [t, i + 1 < at.length ? at[i + 1] : end]);
  const excess = win.map(([a, b]) => r.lt.filter(e => e.s >= a && e.s < b).reduce((s, e) => s + Math.max(0, e.d - 50), 0));
  const ttnf = win.map(([a, b]) => { const d = r.ev.filter(e => e.s >= a && e.s < b).map(e => e.d); return d.length ? Math.max(...d) : 16; });   // < 16 ms is not reported: counted as 16
  const scripted = r.lt.map(t => ({ d: t.d, f: r.lf.find(e => t.s >= e.s - 1 && t.s <= e.s + e.d) })).filter(x => x.f && x.f.sc.length).map(x => `${Math.round(x.d)} ms [${x.f.sc.join(' ')}]`);
  return { ex: mean(excess), ttnf, n: r.lt.length, scripted, evN: r.ev.length };
}
function excessParity(G, P) {
  const d = G.map((g, i) => g.ex - P[i].ex), n = d.length, m = mean(d);
  const sd = n > 1 ? Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)) : 0, h = t95(n - 1) * sd / Math.sqrt(n);
  const pm = mean(P.map(x => x.ex)), allow = Math.max(0.10 * pm, 1);
  return { ok: m + h <= allow, text: `game - preview ${r2(m)} +- ${r2(h)} ms/tap (95 % CI ${r2(m - h)} .. ${r2(m + h)}, ${n} pairs) · allowed <= ${r2(allow)} ms/tap (max of 10 % of the preview's ${r2(pm)} and 1) · game ${r2(mean(G.map(x => x.ex)))} ms/tap · per pair game ${JSON.stringify(G.map(x => r1(x.ex)))} preview ${JSON.stringify(P.map(x => r1(x.ex)))}` };
}
function p95Parity(G, P) {
  const pool = (A, idx) => idx.flatMap(i => A[i].ttnf), n = G.length, all = [...Array(n).keys()];
  const stat = idx => q(pool(G, idx), 0.95) - q(pool(P, idx), 0.95);
  let seed = 0x5eed; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  const bs = []; for (let b = 0; b < 4000; b++) { const idx = all.map(() => Math.floor(rnd() * n)); bs.push(stat(idx)); }
  const d = stat(all), lo = q(bs, 0.025), hi = q(bs, 0.975), pp = q(pool(P, all), 0.95), allow = 0.10 * pp;
  return { ok: hi <= allow, text: `game - preview ${r1(d)} ms (95 % CI ${r1(lo)} .. ${r1(hi)}, pair bootstrap, ${n} pairs, ${pool(G, all).length} + ${pool(P, all).length} taps) · allowed <= ${r1(allow)} ms (10 % of the preview's pooled p95 ${r1(pp)}) · game pooled p95 ${r1(q(pool(G, all), 0.95))} ms` };
}
async function pairs(n, block) {
  const G = [], P = [];
  for (let i = 0; i < n; i++) { G.push(await taps('game', H.gameUrl(H.SEEDS.lastHit), block)); P.push(await taps('preview', REF)); }
  return { G, P };
}
async function idle(kind, url) {
  const page = await open(kind, url, false);
  for (const n of [2, 7, 13, 19, 26, 31, 38]) { await page.tap(sel(kind, n)); await H.sleep(80); }
  await page.mouse.move(2, 2); await H.sleep(2500);
  const cdp = await page.target().createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE }); await H.sleep(400);
  const events = []; cdp.on('Tracing.dataCollected', e => events.push(...e.value)); const done = new Promise(r => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'toplevel', 'blink', 'cc'] } });
  await H.sleep(2000); await cdp.send('Tracing.end'); await done; await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await page.close();
  const mains = events.filter(e => e.name === 'thread_name' && e.args && e.args.name === 'CrRendererMain').map(e => e.pid + ':' + e.tid);
  let best = null, bestN = -1; for (const k of mains) { const n = events.filter(e => e.pid + ':' + e.tid === k && e.ph === 'X').length; if (n > bestN) { bestN = n; best = k; } }
  const f = events.filter(e => e.pid + ':' + e.tid === best && e.ph === 'X' && e.name === 'ProxyMain::BeginMainFrame').map(e => e.dur / 1000);
  return { med: q(f, 0.5), p95: q(f, 0.95) };
}
try {
  // ---- TAP PARITY ----
  const { G, P } = await pairs(PAIRS, false);
  const a = excessParity(G, P), b = p95Parity(G, P);
  R.verdict(a.ok, `PERF TAP PARITY phone393 ${RATE}x: long-task excess over 50 ms per tap, game not worse than the preview by more than max(10 %, 1 ms/tap) (CI upper bound)`, a.text);
  R.verdict(b.ok, `PERF TAP PARITY phone393 ${RATE}x: p95 tap-to-next-frame (EventTiming, pooled over all taps), game not worse than the preview by more than 10 % (CI upper bound)`, b.text);
  const sc = G.flatMap(x => x.scripted);
  R.verdict(!sc.length, `PERF TAP ABSOLUTE phone393 ${RATE}x: no script-attributed task over 50 ms in ${PAIRS * TAPS.length} game taps`, sc.length ? `${sc.length}: ${sc.join(' · ')}` : `none (long tasks without a script over 5 ms: game ${G.reduce((s, x) => s + x.n, 0)}, preview ${P.reduce((s, x) => s + x.n, 0)}; EventTiming entries game ${G.reduce((s, x) => s + x.evN, 0)}, preview ${P.reduce((s, x) => s + x.evN, 0)})`);
  // ---- must-fail control: a 30 ms synchronous block in the pick ----
  { const k = await pairs(CTL_PAIRS, true), ka = excessParity(k.G, k.P), kb = p95Parity(k.G, k.P), ks = k.G.flatMap(x => x.scripted);
    R.verdict(ka.ok || !ks.length, `[control] TAP with a ${BLOCK_MS} ms synchronous block injected in the pick (${CTL_PAIRS} pairs): the excess line and the absolute line (must FAIL)`,
      `excess ${ka.ok ? 'PASS' : 'FAIL'}: ${ka.text.split(' · allowed')[0]} · p95 ${kb.ok ? 'PASS' : 'FAIL'}: ${kb.text.split(' · allowed')[0]} · script-attributed ${ks.length}${ks.length ? ' e.g. ' + ks[0] : ''}`, true); }
  // ---- IDLE (INFO, accepted residual) ----
  if (!process.env.NOIDLE) {
    const GI = [], PI = [];
    for (let i = 0; i < RUNS; i++) { GI.push(await idle('game', H.gameUrl(H.SEEDS.lastHit))); PI.push(await idle('preview', REF)); }
    const gp = mean(GI.map(x => x.p95)), pp = mean(PI.map(x => x.p95));
    R.info(`PERF IDLE phone393 ${RATE}x (accepted residual, coordinator ruling M3b-5; the phone V64 decides): game median ${r1(mean(GI.map(x => x.med)))} p95 ${r1(gp)} ms · preview median ${r1(mean(PI.map(x => x.med)))} p95 ${r1(pp)} ms · ratio ${r2(gp / pp)} (M3b: 1.087-1.129) · per run game ${JSON.stringify(GI.map(x => r1(x.p95)))} preview ${JSON.stringify(PI.map(x => r1(x.p95)))}`);
  }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); }
await H.sleep(5000);
const cpu1 = H.cpu(), cpuOk = cpu0 < 60 && cpu1 < 60;
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · CPU before ${cpu0} % after ${cpu1} % -> timing ${cpuOk ? 'COUNTS' : 'DOES NOT COUNT (box busy)'} · headless Chrome, CDP throttling ${RATE}x`);
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : cpuOk ? 'RESULT PASS (every line passes, the must-fail control fails)' : 'RESULT INVALID (CPU): timing not counted');
process.exit(R.fails ? 1 : cpuOk ? 0 : 2);
