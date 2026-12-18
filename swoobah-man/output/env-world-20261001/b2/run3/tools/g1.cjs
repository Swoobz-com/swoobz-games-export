/* B2 run 3 copy (adds N_vs_A2 and H_vs_N); verify-r1 A2/A3: zone 1 vs committed v6 (strict with zone 2 = 404; with zone 2 present outside its reach), desktop + phone cams. usage: node g1.cjs <desktop|phone|phone2> [cpu]
 * arms: B (B2 as shipped) A (v6) A2 (v6 again) N (B2, zone2 manifest 404) H (HEAD 08f733dc engine + HEAD zones.json) M (v6 + HALO_ALPHA .26: must differ) MB (B2 + HALO_ALPHA .26: must differ outside reach)
 * Output: ../g1-<vp><cpu>.json  (every number in VERDICT.md A2/A3 comes from there) */
const fs = require('fs'), path = require('path');
const L = require('./vlib.cjs'), { cmpPage } = require('./cmplib.cjs');
const vp0 = process.argv[2] || 'desktop', cpu = process.argv[3] === 'cpu', vpName = vp0 === 'phone2' ? 'phone' : vp0;
const B2SRC = fs.readFileSync(path.join(L.WT, 'js/envworld.js'), 'utf8');
const HZ = fs.readFileSync(path.join(L.BASEDIR, 'zones.m1.json'), 'utf8');
const mut = (s) => { const t = s.replace('HALO_ALPHA = 0.25,', 'HALO_ALPHA = 0.26,'); if (t === s) throw new Error('mutant not applied'); return t; };
const Z2_404 = { 'assets/env-world/zone2/manifest.json': { status: 404, body: '', type: 'application/json' } };
const CAM1 = () => { window.__camfix = () => window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 2140.9202954040074, fy: 397.31898388886714 }); window.__camfix(); window.pinDrift(1234); };
const CAM2 = async (page) => { await page.evaluate(() => { window.SwoobahXLPlay.__placeAt(24, 2); window.pinDrift(1234); }); await L.sleep(2500); if (!global.__camFixed) global.__camFixed = await page.evaluate(() => window.SwoobahBoardXL.camera()); await page.evaluate((c) => { window.__camfix = () => window.SwoobahBoardXL.camera(c); window.__camfix(); window.pinDrift(1234); }, global.__camFixed); };
const BASEPINS = [0, 333, 1111, 2600, 4200, 5555, 7000, 8888, 10000, 12000, 13800, 16000, 19999, 25000, 30000, 41000, 59000, 777, 1999, 3141, 6283, 9001, 11777, 15555, 17771, 21212, 27183, 33333, 47777, 52360, 66666, 87654, 99999];
(async () => {
  let browser; const out = { vp: vp0, cpu, arms: {}, results: {} };
  try {
    await L.startServer(); browser = await L.launch(cpu ? ['--disable-gpu'] : []);
    const cmp = await cmpPage(browser);
    const arms = [['B', 'v7', {}], ['A', 'v6', {}], ['A2', 'v6', {}], ['N', 'v7', { routes: Z2_404 }], ['H', { engine: L.M1SRC }, { routes: { 'assets/env-world/zones.json': { body: HZ, type: 'application/json' } } }],
      ['M', { engine: mut(L.V6SRC), manifest: L.V6MAN }, {}], ['MB', { engine: mut(B2SRC) }, {}]];
    let pins = null, rects = null; const F = {};
    const add = (key, ref, rows, T, r) => { (rows[key] = rows[key] || []).push(Object.assign({ T }, r)); };
    const R = {};
    for (const [name, arm, extra] of arms) {
      const { page, errs, reqs } = await L.open(browser, vpName, '?env=new', arm, extra);
      await L.settle(page, vpName); if (vpName === 'phone') { if (vp0 === 'phone2') await CAM2(page); else await page.evaluate(CAM1); } await L.sleep(300);
      const info = await page.evaluate(() => { const E = window.SwoobahEnvWorld; const c = E.census(); const v = window.SwoobahBoardXL.view; const cv = document.getElementById('screen');
        return { ready: c.ready, notes: c.notes, zones: c.zones ? c.zones.map(z => ({ id: z.id, ready: z.ready, failed: z.failed, box: z.box, reachPx: z.reachPx, cacheBuilt: z.cacheBuilt })) : null, starts: E.eventStarts(6), view: { x: v.x, y: v.y, s: v.scale }, canvas: [cv.width, cv.height], totalMiB: c.totalMiB }; });
      if (!pins) {
        const evs = (info.starts || []).map((s) => s.start).filter((x) => typeof x === 'number'); pins = BASEPINS.slice(0, vpName === 'phone' ? 20 : 33);
        for (const st of evs.slice(0, 3)) for (const o of [0, 150, 700, 1050, 1600, 2400, 3600]) pins.push(st + o); pins = Array.from(new Set(pins)).sort((a, b) => a - b); out.pins = pins; out.eventStarts = info.starts;
        const z2 = info.zones && info.zones.find(z => z.id === 'zone2'); if (!z2 || !z2.ready) throw new Error('zone2 not ready in arm B: ' + JSON.stringify(info.zones));
        const v = info.view, r = z2.reachPx, P = 2, b = z2.box; const rr = (m) => [Math.floor(v.x + (b[0] - m) * v.s - P), Math.floor(v.y + (b[1] - m) * v.s - P), Math.ceil(v.x + (b[2] + m) * v.s + P) + 1, Math.ceil(v.y + (b[3] + m) * v.s + P) + 1];
        rects = { box: rr(0), reach: rr(r), reachPx: r, zbox: b, view: v, canvas: info.canvas }; out.rects = rects;
      }
      const frames = [];
      for (let i = 0; i < pins.length; i++) {
        if (vpName === 'phone') await page.evaluate(() => window.__camfix());
        const u = await L.pinShot(page, pins[i]); frames.push(u);
        if (name !== 'B' && name !== 'A') {
          const ref = F.A[i];
          const r = await cmp(ref, u, rects.box, rects.reach); add(name + '_vs_A', 'A', R, pins[i], r);
          if (name === 'N') { const r2 = await cmp(F.B[i], u, rects.box, rects.reach); add('B_vs_N', 'N', R, pins[i], r2); }
          if (name === 'N') { add('N_vs_A2', 'A2', R, pins[i], await cmp(F.A2[i], u, rects.box, rects.reach)); }      /* run 3: against the second v6 load too */
          if (name === 'H') { add('H_vs_N', 'N', R, pins[i], await cmp(F.N[i], u, rects.box, rects.reach)); }      /* run 3: HEAD's engine against the new engine with zone 2 at 404, same run */
          if (name === 'MB') { const r3 = await cmp(F.B[i], u, rects.box, rects.reach); add('MB_vs_B', 'B', R, pins[i], r3); }
        }
        if (name === 'A') { const r = await cmp(u, F.B[i], rects.box, rects.reach); add('B_vs_A', 'A', R, pins[i], r); }
      }
      if (name === 'B' || name === 'A' || name === 'A2' || name === 'N') F[name] = frames; else frames.length = 0;
      if (name === 'N' || name === 'A' || name === 'B') L.save(frames[Math.min(frames.length - 1, 6)], L.VV + `/frames/g1-${vp0}${cpu ? '-cpu' : ''}-${name}.png`);
      out.arms[name] = { info: { ready: info.ready, notes: info.notes, zones: info.zones && info.zones.map(z => z.id + ':' + z.ready + (z.failed ? ':' + z.failed : '')), totalMiB: info.totalMiB }, errs: errs.slice(0, 6), envReqs: reqs.filter(r => /env-world|envworld/.test(r)).length };
      console.log(vp0, name, 'ready', info.ready, JSON.stringify(out.arms[name].info.zones), 'errs', errs.length, 'pins', pins.length);
      await page.close();
    }
    const sum = (rs) => ({ pins: rs.length, zeroPins: rs.filter(r => r.total === 0).length, box_n: rs.reduce((s, r) => s + r.box.n, 0), ring_n: rs.reduce((s, r) => s + r.reachRing.n, 0), out_n: rs.reduce((s, r) => s + r.outside.n, 0), out_over1: rs.reduce((s, r) => s + r.outside.n2, 0),
      out_max: Math.max(0, ...rs.map(r => r.outside.max)), ring_over1: rs.reduce((s, r) => s + r.reachRing.n2, 0), box_max: Math.max(0, ...rs.map(r => r.box.max)), ring_max: Math.max(0, ...rs.map(r => r.reachRing.max)), outPinsNonZero: rs.filter(r => r.outside.n > 0).length });
    for (const k of Object.keys(R)) { out.results[k] = { summary: sum(R[k]), rows: R[k].filter(r => r.total) }; console.log(vp0, k, JSON.stringify(out.results[k].summary)); }
    L.writeJson(`g1-${vp0}${cpu ? '-cpu' : ''}.json`, out);
  } finally { if (browser) await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
