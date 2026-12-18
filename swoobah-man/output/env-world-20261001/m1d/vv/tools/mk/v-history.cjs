/* Is the pinned frame a pure function of the pin time? v6 and v7, each: fast (pin right after env-ready) vs slow (6 s of live env before the pin). Zone-1 ROI diff fast vs slow per engine, plus v6-slow vs v7-slow. */
const L = require('./vlib.cjs');
const PINS = [1500, 4300, 7000, 12500];
(async () => { let b; const out = {}; try { await L.startServer(); b = await L.launch(); const C = await L.comparator(b); const F = {}; let rr = null;
  for (const arm of ['v6', 'v7']) for (const slow of [false, true]) {
    const { page } = await L.open(b, 'desktop', '?env=new', arm, { noEnvWait: slow }); if (slow) await L.sleep(6000); await L.settle(page, 'desktop');
    const f = []; for (const T of PINS) f.push(await L.pinShot(page, T)); F[arm + (slow ? 'slow' : 'fast')] = f;
    if (!rr) rr = await page.evaluate(() => { const v = window.SwoobahBoardXL.view; return { x: Math.round(v.x + 1790 * v.scale), y: Math.round(v.y + 56 * v.scale), w: Math.round(650 * v.scale), h: Math.round(894 * v.scale) }; });
    await page.close(); }
  const c = async (a, d) => { const o = []; for (let i = 0; i < PINS.length; i++) { const x = await C.cmp(F[a][i], F[d][i], rr); o.push({ diffPx: x.diffPx, max: x.max, bbox: x.bbox }); } return o; };
  out.v6_fast_vs_slow = await c('v6fast', 'v6slow'); out.v7_fast_vs_slow = await c('v7fast', 'v7slow'); out.v6slow_vs_v7slow = await c('v6slow', 'v7slow'); out.v6fast_vs_v7fast = await c('v6fast', 'v7fast');
  L.writeJson('v-history.json', out); console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.map(x => x.diffPx + '/' + x.max)]))));
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
