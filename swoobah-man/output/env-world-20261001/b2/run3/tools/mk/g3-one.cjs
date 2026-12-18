/* run 3 diagnostic copy of g3-z2faults.cjs: G3ONLY=<regex> picks cases, G3REP=<n> repeats each, pixel cells give diffPx + max level; output ../../g3-one.json */
/* B2 run 3 copy (waits for census().settled; output run3/g3-z2faults.json). */
/* B2 run 2, gates 3 + 4.3: per-zone fail-closed for zone 2, real pages, desktop.
 * Reference arm REF = zone2/manifest.json 404 (zone 1 alone). Each case blocks ONE zone-2 file (404, then a network abort) or serves a malformed / invalid manifest or an index
 * listing zone 2 twice. Pass per case: zone1 ready, zone2 not ready (or absent), env ready, and the WHOLE frame equals REF at every pin (0 px: zone 1 untouched AND no half
 * zone-2 state anywhere). Control: the unfaulted worktree must DIFFER from REF (zone 2 draws). Output ../../g3-z2faults.json */
const L = require('./vlib.cjs'); const fs = require('fs');
const PINS = [1500, 7000, 12500, 30000];
const MAN = fs.readFileSync(L.WT + '/assets/env-world/zone2/manifest.json', 'utf8'); const M = JSON.parse(MAN);
const IDX = JSON.parse(fs.readFileSync(L.WT + '/assets/env-world/zones.json', 'utf8'));
const Z2 = 'assets/env-world/zone2/';
const files = [...new Set([].concat((M.masks || []).map(m => m.file), (M.layers || []).map(l => l.file), (M.cleanPatches || []).map(p => p.file),
  ...(M.masks || []).map(m => (m.flowExclude || []).filter(f => f.file).map(f => f.file))))];
const r404 = { status: 404, body: 'nf', type: 'text/plain' };
const cases = [];
for (const f of files) { cases.push({ n: '404 ' + f, routes: { [Z2 + f]: r404 } }); cases.push({ n: 'abort ' + f, abort: Z2 + f }); }
cases.push({ n: 'manifest truncated JSON', routes: { [Z2 + 'manifest.json']: { body: MAN.slice(0, 700), type: 'application/json' } } });
cases.push({ n: 'manifest not an object (array)', routes: { [Z2 + 'manifest.json']: { body: '[]', type: 'application/json' } } });
{ const m = JSON.parse(MAN); delete m.box; cases.push({ n: 'manifest without box', routes: { [Z2 + 'manifest.json']: { body: JSON.stringify(m), type: 'application/json' } } }); }
{ const m = JSON.parse(MAN); m.zone = 'zone1'; cases.push({ n: 'manifest zone id = zone1 (mismatch)', routes: { [Z2 + 'manifest.json']: { body: JSON.stringify(m), type: 'application/json' } } }); }
{ const m = JSON.parse(MAN); m.vents[0].laneAlpha = 1.5; cases.push({ n: 'vent laneAlpha 1.5', routes: { [Z2 + 'manifest.json']: { body: JSON.stringify(m), type: 'application/json' } } }); }
{ const m = JSON.parse(MAN); m.masks[1].flowExclude[0].poly = [[1346, 294], [1433, 294]]; cases.push({ n: 'B07 poly with 2 points', routes: { [Z2 + 'manifest.json']: { body: JSON.stringify(m), type: 'application/json' } } }); }
{ const m = JSON.parse(MAN); m.masks[1].flowExclude[0].poly[1][0] = 1e300; cases.push({ n: 'B07 poly x 1e300', routes: { [Z2 + 'manifest.json']: { body: JSON.stringify(m), type: 'application/json' } } }); }
{ const m = JSON.parse(MAN); m.layers[0].ringBox = [3, 5, 300, 20]; cases.push({ n: 'S01 ringBox outside sprite', routes: { [Z2 + 'manifest.json']: { body: JSON.stringify(m), type: 'application/json' } } }); }
{ const m = JSON.parse(MAN); m.pools.push(JSON.parse(JSON.stringify(m.pools[0]))); cases.push({ n: 'pool P04 twice in zone 2', routes: { [Z2 + 'manifest.json']: { body: JSON.stringify(m), type: 'application/json' } } }); }
{ const m = JSON.parse(MAN); m.masks.push({ id: 'P03', file: 'masks/P04.png', x: 989, y: 241, w: 295, h: 122, kind: 'lava' }); m.pools.push(Object.assign(JSON.parse(JSON.stringify(m.pools[0])), { id: 'P03', bubbles: [] }));
  cases.push({ n: 'zone 2 claims pool P03 (owned by zone 1)', routes: { [Z2 + 'manifest.json']: { body: JSON.stringify(m), type: 'application/json' } } }); }
{ const ix = JSON.parse(JSON.stringify(IDX)); ix.zones.push({ id: 'zone2', manifest: 'zone2/manifest.json' }); cases.push({ n: 'zones.json lists zone2 twice', routes: { 'assets/env-world/zones.json': { body: JSON.stringify(ix), type: 'application/json' } }, idxDup: true }); }
(async () => {
  let b; const out = { md5: L.md5(fs.readFileSync(L.WT + '/js/envworld.js')), files, pins: PINS, cases: [] };
  try {
    await L.startServer(); b = await L.launch(); const C = await L.comparator(b);
    const run = async (c) => {
      const extra = { routes: c.routes || {}, noEnvWait: true };
      if (c.abort) extra.router = (u) => (u === c.abort ? 'abort' : null);
      const { page, errs, reqs } = await L.open(b, 'desktop', '?env=new', process.env.ENGINE ? { engine: fs.readFileSync(process.env.ENGINE, 'utf8') } : 'v7', extra);
      await page.waitForFunction('window.__envReady && ((window.__envReady() && window.SwoobahEnvWorld.census().settled !== false) || (window.SwoobahEnvWorld && window.SwoobahEnvWorld.census().failed))', { timeout: 120000 }).catch(() => {});      /* run 3: wait until every zone has finished */
      await L.sleep(500);
      const st = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { mode: window.__envMode(), ready: c.ready, failed: c.failed, notes: c.notes.slice(-4), zones: c.zones.map(z => ({ id: z.id, ready: z.ready, failed: z.failed, cacheBuilt: z.cacheBuilt })), pools: c.pools, layers: c.layers.map(l => l.zone + ':' + l.id) }; });
      const pics = [];
      if (st.ready) { await L.settle(page, 'desktop'); for (const T of PINS) pics.push(await L.pinShot(page, T)); }
      await page.close(); return { st, pics, errs: errs.filter(e => !/favicon/.test(e)).slice(0, 6), pageErrors: errs.filter(e => /^pageerror/.test(e)) };
    };
    const ref = await run({ n: 'REF zone2 404', routes: { [Z2 + 'manifest.json']: r404 } });
    const ref2 = await run({ n: 'REF2 zone2 404', routes: { [Z2 + 'manifest.json']: r404 } });
    const ctl = await run({ n: 'CONTROL unfaulted' });
    const cmpAll = async (x) => { const o = []; for (let i = 0; i < PINS.length; i++) o.push(L.md5(x.pics[i] || '') === L.md5(ref.pics[i]) ? 0 : (x.pics[i] ? ((q) => q.diffPx ? q.diffPx + " max " + q.max : 0)(await C.cmp(ref.pics[i], x.pics[i])) : 'nopic')); return o; };
    out.ref = { st: ref.st, errs: ref.errs }; out.noiseRef2 = await cmpAll(ref2); out.control = { st: ctl.st, vsRef: await cmpAll(ctl), mustDiffer: true };
    console.log('REF', JSON.stringify(ref.st.zones), 'noise', out.noiseRef2.join('/'), 'CONTROL', out.control.vsRef.join('/'));
    for (const c of [].concat(...cases.filter((c) => !process.env.G3ONLY || new RegExp(process.env.G3ONLY).test(c.n)).map((c) => Array(+(process.env.G3REP || 1)).fill(c)))) {
      const r = await run(c); const px = r.st.ready ? await cmpAll(r) : null;
      if (c.idxDup) { const vsCtl = []; if (r.st.ready) for (let i = 0; i < PINS.length; i++) vsCtl.push(L.md5(r.pics[i]) === L.md5(ctl.pics[i]) ? 0 : (await C.cmp(ctl.pics[i], r.pics[i])).diffPx);
        const failedClosed = r.st.ready === false && r.st.mode === 'old'; const z2n = r.st.zones.filter(z => z.id === 'zone2').length;
        const row = { n: c.n, st: r.st, pxVsRef: px, pxVsControl: vsCtl, errs: r.errs, pageErrors: r.pageErrors, outcome: failedClosed ? 'whole env failed closed (old board)' : (px && px.every(v => v === 0) ? 'duplicate zone dropped' : (vsCtl.length && vsCtl.every(v => v === 0) && z2n === 1 ? 'duplicate ignored, zone 2 once' : 'HALF STATE')) };
        row.pass = row.outcome !== 'HALF STATE' && r.pageErrors.length === 0; out.cases.push(row); console.log(row.pass ? 'PASS' : 'FAIL', c.n, row.outcome, 'vsRef', px && px.join('/'), 'vsCtl', vsCtl.join('/'), 'note', (r.st.notes.slice(-1)[0] || '').slice(0, 160)); continue; } const z1 = r.st.zones.find(z => z.id === 'zone1'), z2 = r.st.zones.filter(z => z.id === 'zone2');
      const row = { n: c.n, st: r.st, px, errs: r.errs, pageErrors: r.pageErrors,
        pass: r.st.ready === true && !!(z1 && z1.ready) && z2.every(z => !z.ready) && !r.st.pools.some(p => /^P0[425]$/.test(p)) && !r.st.layers.some(l => /^zone2:/.test(l)) && px && px.every(v => v === 0) && r.pageErrors.length === 0 };
      out.cases.push(row); console.log(row.pass ? 'PASS' : 'FAIL', c.n, 'z1', z1 && z1.ready, 'z2', JSON.stringify(z2.map(z => z.ready)), 'px', px && px.join('/'), 'note', (r.st.notes.slice(-1)[0] || '').slice(0, 140));
    }
    out.summary = { cases: out.cases.length, pass: out.cases.filter(r => r.pass).length, controlDiffers: out.control.vsRef.some(v => v !== 0), noiseZero: out.noiseRef2.every(v => v === 0) };
    console.log('SUMMARY', JSON.stringify(out.summary));
    L.writeJson(process.env.G3OUT || 'g3-one.json', out);
  } finally { if (b) await b.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
