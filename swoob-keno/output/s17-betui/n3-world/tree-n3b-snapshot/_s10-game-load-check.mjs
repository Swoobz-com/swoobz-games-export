// S10 M3g · PAGE-LOAD long tasks at phone 4x (coordinator M3g): from navigation to 3 s after the load event, every long task
// (> 50 ms, PerformanceObserver 'longtask', buffered), attributed through its long animation frame (scripts over 5 ms). RUNS loads per
// build, alternating with the M3f snapshot (the synchronous board build), all at phone 393 with CDP 4x CPU.
//  LOAD STRICT: no task over 50 ms (the coordinator's target) -> reported with every remaining task and its attribution.
//  LOAD SCRIPT: no long task whose frame names a script of the game's own start-up (js/game.js, js/board-fx.js, js/chest-ceremony.js)
//    over 50 ms of script time.
//  LOAD vs M3f: the worst task is at most half of M3f's worst (median over the runs).
// Must-fail control: the M3f build (the board built and laid out in one task) FAILS the LOAD SCRIPT line.
// Timing counts only with CPU < 60 % before AND after (else RESULT INVALID, exit 2). Run: node _s10-game-load-check.mjs (env RUNS, 3)
import * as H from './_s10-game-harness.mjs';
const R = H.reporter(), RUNS = +(process.env.RUNS || 3), cpu0 = H.cpu();
const server = await H.ensureServer(); await H.ensureSnapServer();
const { browser, close } = await H.launch('loadchk');
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
const GAME = /(game|board-fx|chest-ceremony)\.js/;
async function load(url) {
  const page = await browser.newPage(); await page.setViewport(H.VIEWS.phone393);
  await page.evaluateOnNewDocument(() => { window.__lt = []; window.__lf = [];
    new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push({ s: e.startTime, d: e.duration }))).observe({ type: 'longtask', buffered: true });
    new PerformanceObserver(l => l.getEntries().forEach(e => window.__lf.push({ s: e.startTime, d: e.duration, rd: e.renderStart ? Math.round(e.startTime + e.duration - e.renderStart) : 0, sc: (e.scripts || []).map(x => ({ n: `${String(x.sourceFunctionName || x.invoker).replace(/data:[^\"]+/, 'data:…').slice(0, 60)}@${String(x.sourceURL || '').split('/').pop()}`, url: String(x.sourceURL || x.invoker || ''), d: Math.round(x.duration) })) }))).observe({ type: 'long-animation-frame', buffered: true }); });
  const cdp = await page.target().createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(url, { waitUntil: 'load' }); await H.sleep(3000);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const r = await page.evaluate(() => ({ lt: window.__lt, lf: window.__lf })); await page.close();
  return r.lt.filter(t => t.d > 50).map(t => { const f = r.lf.find(e => t.s >= e.s - 1 && t.s <= e.s + e.d); const sc = f ? f.sc.filter(x => x.d > 5) : [];
    return { d: Math.round(t.d), at: Math.round(t.s), game: sc.filter(x => GAME.test(x.url)).reduce((s, x) => s + x.d, 0), why: (sc.length ? sc.map(x => `${x.n}:${x.d}`).join(' ') : 'no script over 5 ms') + (f ? ` · render ${f.rd}` : '') }; });
}
try {
  const G = [], K = [];
  for (let i = 0; i < RUNS; i++) { G.push(await load(H.gameUrl(H.SEEDS.lastHit))); K.push(await load(H.snapUrl('s10-m3f-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`))); }
  const worst = runs => runs.map(r => Math.max(0, ...r.map(t => t.d))), gW = worst(G), kW = worst(K);
  const fmt = r => r.map(t => `+${t.at}: ${t.d} ms [${t.why}]`).join(' · ') || 'none';
  R.verdict(G.every(r => !r.length), `LOAD STRICT phone393 4x: no page-load task over 50 ms (${RUNS} loads)`, `worst per load ${JSON.stringify(gW)} ms · last load: ${fmt(G[G.length - 1])}`);
  const gs = G.flat().filter(t => t.game > 50);
  R.verdict(!gs.length, `LOAD SCRIPT phone393 4x: no page-load long task with over 50 ms of the game's own start-up script (game / board-fx / chest-ceremony)`, gs.length ? fmt(gs) : `none (game script per long task max ${Math.max(0, ...G.flat().map(t => t.game))} ms)`);
  R.verdict(med(gW) <= med(kW) / 2, `LOAD vs M3f phone393 4x: the worst page-load task is at most half of the M3f build's (median of ${RUNS})`, `M3g ${med(gW)} ms vs M3f ${med(kW)} ms (per load: M3g ${JSON.stringify(gW)}, M3f ${JSON.stringify(kW)})`);
  const ks = K.flat().filter(t => t.game > 50);
  R.verdict(!ks.length, '[control] LOAD SCRIPT on the M3f build (the board built and laid out in one task) (must FAIL)', ks.length ? fmt(ks.slice(0, 3)) : 'none', true);
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
await H.sleep(5000);
const cpu1 = H.cpu(), cpuOk = cpu0 < 60 && cpu1 < 60;
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · CPU before ${cpu0} % after ${cpu1} % -> timing ${cpuOk ? 'COUNTS' : 'DOES NOT COUNT (box busy)'} · headless Chrome, CDP 4x`);
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : cpuOk ? 'RESULT PASS (every line passes, the must-fail control fails)' : 'RESULT INVALID (CPU): timing not counted');
process.exit(R.fails ? 1 : cpuOk ? 0 : 2);
