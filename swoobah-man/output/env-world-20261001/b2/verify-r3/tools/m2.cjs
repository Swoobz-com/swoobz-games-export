/* VEROTTY r3 M2. node m2.cjs new|newflag|r911   variants A, A2 (all at once), B (zone 2 manifest +6 s), N1, N2 (zone 2 manifest 404, no join). Pins 1500 4200 24382. */
const fs = require('fs'), path = require('path'); const L = require('./vlib.cjs'), { cmpPage } = require('./cmplib.cjs');
const cfg = process.argv[2]; const PINS = [1500, 4200, 24382];
const R911 = fs.readFileSync(path.join(L.ENV, 'b2/run3/source-snapshot/envworld.911f7ebe.js'), 'utf8');
const arm = cfg === 'r911' ? { engine: R911 } : 'v7'; const flags = cfg === 'newflag' ? ['--disable-accelerated-2d-canvas'] : [];
const Z2 = 'assets/env-world/zone2/manifest.json';
const VARS = cfg === 'r911' ? ['A', 'N1', 'N2'] : ['A', 'A2', 'B', 'N1', 'N2'];
const routerFor = (v) => async (u) => { if (u !== Z2) return null; if (v === 'B') await L.sleep(6000); if (v === 'N1' || v === 'N2') return { status: 404, contentType: 'application/json', body: '' }; return null; };
(async () => { let b; const out = { cfg, flags, vars: {}, pairs: {} };
  try { await L.startServer(); b = await L.launch(flags); const cmp = await cmpPage(b); const C = await L.comparator(b); const F = {};
    for (const v of VARS) {
      const { page, errs } = await L.open(b, 'desktop', '?env=new', arm, { router: routerFor(v), noEnvWait: true });
      await page.waitForFunction("window.SwoobahEnvWorld && (function(){var c=window.SwoobahEnvWorld.census();return (c.ready && (c.settled === undefined || c.settled === true)) || !!c.failed;})()", { timeout: 120000, polling: 250 });
      const st = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, settled: c.settled, zones: c.zones.map((z) => z.id + ':' + z.ready + '@' + z.joinMs) }; });
      await L.settle(page, 'desktop'); F[v] = []; for (const T of PINS) F[v].push(await L.pinShot(page, T));
      if (v === 'A') PINS.forEach((T, i) => L.save(F[v][i], path.join(L.VV, 'frames', 'm2-' + cfg + '-A-' + T + '.png')));
      out.vars[v] = { st, errs: errs.filter((e) => !/favicon|Failed to load resource/.test(e)).slice(0, 3) }; await page.close(); console.log(cfg, v, JSON.stringify(st));
    }
    const P = cfg === 'r911' ? [['N1', 'N2'], ['A', 'N1']] : [['N1', 'N2'], ['A', 'A2'], ['A', 'B'], ['A', 'N1'], ['B', 'N1']];
    for (const [x, y] of P) { out.pairs[x + '_vs_' + y] = []; for (let i = 0; i < PINS.length; i++) { const q = await cmp(F[x][i], F[y][i]); out.pairs[x + '_vs_' + y].push({ pin: PINS[i], diffPx: q.total, max: Math.max(q.box.max, q.reachRing.max, q.outside.max), box: q.box.n, bbox: q.box.bbox }); } out.pairs[x + '_vs_' + y + '_strip'] = []; for (let i = 0; i < PINS.length; i++) { const q = await C.cmp(F[x][i], F[y][i], { x: 1250, y: 100, w: 90, h: 240 }); out.pairs[x + '_vs_' + y + '_strip'].push({ pin: PINS[i], diffPx: q.diffPx, max: q.max }); } console.log(cfg, x, 'vs', y, 'STRIP', JSON.stringify(out.pairs[x + '_vs_' + y + '_strip'].map((r) => r.diffPx + '/' + r.max))); console.log(cfg, x, 'vs', y, JSON.stringify(out.pairs[x + '_vs_' + y].map((r) => r.diffPx + '/' + r.max))); }
    L.writeJson('m2-' + cfg + '.json', out);
  } finally { if (b) await b.close(); L.stopServer(); } })().catch((e) => { console.error(e); process.exit(1); });
