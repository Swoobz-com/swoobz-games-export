/* why does the zone-1 ROI differ (300-900 px) when the index lists a second zone, even when that zone fails? arms: zone1-only (as ref), zone1-only with the case timing, ztest404, twoZonesValid. Clock state + bbox recorded. */
const L = require('./vlib.cjs'); const Z = require('./v-mz-lib.cjs');
const PINS = [1500, 4300, 7000, 12500];
(async () => { let b; const out = {}; try { await L.startServer(); b = await L.launch(); const C = await L.comparator(b);
  const st = (page) => page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { clock: c.clock, zones: (c.zones || []).map(z => z.id + ':' + z.ready), planner: c.planner, starts: window.SwoobahEnvWorld.eventStarts(3) }; });
  const arms = [['z1only_fast', {}, false], ['z1only_slow', {}, true], ['ztest404', { index: Z.INDEX2, man: null }, true], ['twoValid', { index: Z.INDEX2, man: Z.shifted() }, true]];
  let ref = null, rr = null;
  for (const [name, v, slow] of arms) {
    const { page } = await L.open(b, 'desktop', '?env=new', 'v7', { router: Z.router(v), noEnvWait: slow });
    if (slow) await L.sleep(6000); await L.settle(page, 'desktop');
    const f = []; for (const T of PINS) f.push(await L.pinShot(page, T));
    const s = await st(page);
    if (!ref) { ref = f; rr = await page.evaluate(() => { const v = window.SwoobahBoardXL.view; return { x: Math.round(v.x + 1790 * v.scale), y: Math.round(v.y + 56 * v.scale), w: Math.round(650 * v.scale), h: Math.round(894 * v.scale) }; }); }
    const d = []; for (let i = 0; i < PINS.length; i++) d.push(await C.cmp(ref[i], f[i], rr));
    out[name] = { state: s, vsFast: d.map(x => ({ diffPx: x.diffPx, max: x.max, bbox: x.bbox })) };
    console.log(name, JSON.stringify({ amp: s.clock.amp, lw: s.clock.lw, tw: s.clock.tw, zones: s.zones, starts: s.starts.map(q => (q.zone || '') + '@' + q.start), d: out[name].vsFast }).slice(0, 700));
    await page.close();
  }
  L.writeJson('v-mz-z1diff.json', out);
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
