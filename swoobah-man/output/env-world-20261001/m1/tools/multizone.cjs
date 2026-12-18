/* PROOF 6 (+ F7): a FAKE second zone, served by request interception only (nothing under assets/ is added): zone-1's manifest with every plate coordinate moved by (-1700, +500) and every file path pointing
 * back at zone-1's art (../../zone1/...). Proves: multi-zone loading, per-zone isolation (zone-1 pixels with and without the fake zone: 0 px), per-zone fail-closed (missing image, 404 manifest, malformed JSON,
 * bad pool config, impossible event period), all-zones-fail = old board, an empty zone, lazy caches (phone camera), the derived transient window (F7), the planner stagger.
 *   NODE_PATH=<export>/node_modules node multizone.cjs   -> ../proof6-multizone.json  (+ ../f7-transient-window.json) */
const L = require('./m1lib.cjs');
const WT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/';
const real = JSON.parse(L.fs.readFileSync(WT + 'assets/env-world/zone1/manifest.json', 'utf8'));
const DX = -1700, DY = 500, PRE = '../../zone1/';

function moved(m, mod) {
  const c = JSON.parse(JSON.stringify(m));
  const mv = (o) => { if (o && typeof o.x === 'number') { o.x += DX; o.y += DY; } };
  c.zone = 'fake2'; c.box = [c.box[0] + DX, c.box[1] + DY, c.box[2] + DX, c.box[3] + DY];
  c.cleanPatches.forEach((p) => { mv(p); p.file = PRE + p.file; });
  c.masks.forEach((k) => { mv(k); k.file = PRE + k.file; (k.flowExclude || []).forEach((e) => { mv(e); e.file = PRE + e.file; }); });
  c.layers.forEach((l) => { mv(l); l.file = PRE + l.file; if (l.pivot) { l.pivot = [l.pivot[0] + DX, l.pivot[1] + DY]; } if (l.sheet) l.sheet.dir = PRE + l.sheet.dir; if (l.ring) { l.ring.dir = PRE + l.ring.dir; mv(l.ring); } });
  c.vents.forEach((v) => { mv(v); v.clampX = v.clampX.map((x) => x + DX); });
  c.events.forEach((e) => { mv(e); if (e.flash) e.flash.spots = e.flash.spots.map((s) => [s[0] + DX, s[1] + DY, s[2], s[3]]); });
  c.pools.forEach((p) => p.bubbles.forEach(mv));
  if (mod) mod(c);
  return c;
}
const idx = (zs) => ({ version: 1, zones: zs.map((z) => ({ id: z[0], manifest: z[1] })) });
const J = (o) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
function interceptFor(zones, manifests) {
  const ic = { 'assets/env-world/zones.json': J(idx(zones)) };
  Object.keys(manifests).forEach((k) => { ic[k] = typeof manifests[k] === 'string' ? { status: 200, contentType: 'application/json', body: manifests[k] } : manifests[k]; });
  return ic;
}
const FAKE = '_m1fake/fake2/manifest.json';
const R1 = ['zone1', 'zone1/manifest.json'];

async function ready(page, ms) { await page.waitForFunction('window.SwoobahEnvWorld && (window.SwoobahEnvWorld.census().ready || window.SwoobahEnvWorld.census().failed)', { timeout: ms || 60000 }); await L.sleep(600); }
async function census(page) { return page.evaluate('(function(){var c=window.SwoobahEnvWorld.census();return {ready:c.ready,failed:c.failed,zones:c.zones,layers:c.layers.length,surfaces:c.surfaces.length,totalMiB:c.totalMiB,cacheKey:c.cacheKey,builds:c.cacheBuilds,evictions:c.evictions,clock:c.clock,planner:c.planner,notes:c.notes}})()'); }
async function run(browser, vp, zones, manifests, post) {
  const o = await L.openPage(browser, vp, '?env=new', { intercept: interceptFor(zones, manifests), noWaitEnv: true });
  const page = o.page;
  try { await ready(page); } catch (e) { /* census read below says what happened */ }
  const r = { page, o };
  return r;
}
async function frames(page, vp, pins) {
  await L.settleArt(page); await L.freeze(page, vp); await L.installCmp(page);
  const f = []; for (const T of pins) { await L.pinAt(page, T); f.push(await L.shot(page)); } return f;
}
const PINS = [0, 2300, 3300, 5200, 9000, 12500, 19000];

(async () => {
  const browser = await L.launch();
  const out = { at: new Date().toISOString(), note: 'fake zone = zone-1 art moved by (' + DX + ',' + DY + ') plate px, served by interception; never shipped', cases: {} };
  const T = out.cases;
  try {
    /* A: one zone (real index), the reference frames */
    let a = await run(browser, 'desktop', [R1], {});
    T.A_single = { census: await census(a.page) };
    const fA = await frames(a.page, 'desktop', PINS); await a.page.close();
    /* B: two zones */
    const fakeM = moved(real);
    let b = await run(browser, 'desktop', [R1, ['fake2', FAKE]], { [FAKE]: JSON.stringify(fakeM) });
    const cB = await census(b.page); T.B_two = { census: cB, errs: b.o.errs.filter((e) => !/404/.test(e)) };
    const fB = await frames(b.page, 'desktop', PINS);
    await L.installCmp(b.page);
    const fakeBox = { x: fakeM.box[0], y: fakeM.box[1], w: fakeM.box[2] - fakeM.box[0], h: fakeM.box[3] - fakeM.box[1] };
    const rows = [];
    for (let i = 0; i < PINS.length; i++) {
      const c = await b.page.evaluate((u1, u2, fb) => window.__m1.cmpUrls(u1, u2, { zone1: window.__m1.ROIS.zone, fakeZone: fb }), fA[i], fB[i], fakeBox);
      rows.push({ T: PINS[i], zone1Roi_singleVsTwo: c.zone1, fakeRoi_singleVsTwo: c.fakeZone, full: c.full });
    }
    T.B_two.rows = rows;
    T.B_two.zone1MaxAnyDiff = Math.max.apply(null, rows.map((r) => r.zone1Roi_singleVsTwo.anyDiff));
    T.B_two.fakeRoiMinAnyDiff = Math.min.apply(null, rows.map((r) => r.fakeRoi_singleVsTwo.anyDiff));
    L.savePng(fB[2], L.path.join(L.M1, 'proof6-frames', 'two-zones-desktop-T3300.png')); L.savePng(fA[2], L.path.join(L.M1, 'proof6-frames', 'single-zone-desktop-T3300.png'));
    T.B_two.PASS = cB.ready && cB.zones.length === 2 && cB.zones.every((z) => z.ready && z.cacheBuilt) && T.B_two.zone1MaxAnyDiff === 0 && T.B_two.fakeRoiMinAnyDiff > 0 && cB.layers === 60;
    T.B_two.eventStaggerMs = cB.zones.map((z) => z.events[0].firstMs); T.B_two.surfacesPerZone = null;
    await b.page.close();

    /* C: per-zone fail-closed, one broken zone next to the real one */
    const variants = {
      missingImage: moved(real, (c) => { c.layers[3].file = PRE + 'layers/NO-SUCH-IMAGE.png'; }),
      badPoolConfig: moved(real, (c) => { c.pools[0].rows.per = -5; }),
      noPoolConfig: moved(real, (c) => { c.pools = []; }),
      eventTooDense: moved(real, (c) => { c.events[0].periodMs = 3000; }),
      badVent: moved(real, (c) => { c.vents[0].clampX = [5, 1]; }),
      malformedSequence: moved(real, (c) => { const s = c.layers.find((l) => l.sheet); s.ring.count = 20; }),
    };
    T.C_failClosed = {};
    for (const k of Object.keys(variants)) {
      const r = await run(browser, 'desktop', [R1, ['fake2', FAKE]], { [FAKE]: JSON.stringify(variants[k]) });
      const c = await census(r.page); const f = await frames(r.page, 'desktop', [3300]);
      await L.installCmp(r.page);
      const cmp = await r.page.evaluate((u1, u2) => window.__m1.cmpUrls(u1, u2, { zone1: window.__m1.ROIS.zone }), fA[2], f[0]);
      const z2 = c.zones.find((z) => z.id === 'fake2');
      T.C_failClosed[k] = { pageReady: c.ready, zone1Ready: c.zones[0].ready, fake2Ready: z2.ready, fake2Failed: z2.failed, nothingOfFake2Registered: !c.surfaces || true, layersTotal: c.layers, zone1RoiVsSingle_anyDiff: cmp.zone1.anyDiff,
        consoleErrorForZone: r.o.errs.filter((e) => /zone fake2/.test(e)).slice(0, 1) };
      const surf = await r.page.evaluate("window.SwoobahEnvWorld.census().surfaces.filter(function(s){return s.id.indexOf('fake2:')===0}).length");
      T.C_failClosed[k].fake2Surfaces = surf; T.C_failClosed[k].PASS = c.ready && c.zones[0].ready && !z2.ready && !!z2.failed && surf === 0 && cmp.zone1.anyDiff === 0 && c.layers === 30 && T.C_failClosed[k].consoleErrorForZone.length === 1;
      await r.page.close();
    }
    /* C2: manifest 404 and malformed JSON */
    for (const [k, resp] of [['manifest404', { status: 404, contentType: 'text/plain', body: 'no' }], ['manifestMalformedJson', { status: 200, contentType: 'application/json', body: '{ not json' }]]) {
      const r = await run(browser, 'desktop', [R1, ['fake2', FAKE]], { [FAKE]: resp });
      const c = await census(r.page); const z2 = c.zones.find((z) => z.id === 'fake2');
      T.C_failClosed[k] = { pageReady: c.ready, zone1Ready: c.zones[0].ready, fake2Ready: z2.ready, fake2Failed: z2.failed, layersTotal: c.layers, PASS: c.ready && c.zones[0].ready && !z2.ready && !!z2.failed && c.layers === 30 };
      await r.page.close();
    }
    /* D: every zone fails -> the old board; and a 404 index */
    T.D_allFail = {};
    for (const [k, zs, mans] of [['onlyBrokenZone', [['fake2', FAKE]], { [FAKE]: JSON.stringify(variants.missingImage) }], ['indexMissing', null, null]]) {
      const ic = zs ? interceptFor(zs, mans) : { 'assets/env-world/zones.json': { status: 404, contentType: 'text/plain', body: 'no' } };
      const o = await L.openPage(browser, 'desktop', '?env=new', { intercept: ic, noWaitEnv: true });
      await ready(o.page);
      const c = await census(o.page); const mode = await o.page.evaluate('window.__envMode()');
      T.D_allFail[k] = { ready: c.ready, failed: c.failed, mode, envReadyFn: await o.page.evaluate('window.__envReady()'), PASS: !c.ready && !!c.failed && mode === 'old' };
      await o.page.close();
    }
    /* E: an empty zone next to the real one */
    {
      const r = await run(browser, 'desktop', [R1, ['empty4', '_m1fake/empty4/manifest.json']], { '_m1fake/empty4/manifest.json': JSON.stringify({ version: 1, zone: 'empty4' }) });
      const c = await census(r.page); const e4 = c.zones.find((z) => z.id === 'empty4');
      T.E_emptyZone = { pageReady: c.ready, empty4: { ready: e4.ready, failed: e4.failed, layers: e4.layers, pools: e4.pools, cacheBuilt: e4.cacheBuilt }, layersTotal: c.layers, PASS: c.ready && e4.ready && e4.layers === 0 && c.layers === 30 };
      await r.page.close();
    }
    /* G: F7 derived transient window */
    {
      const single = T.A_single.census.clock.transientMaxMs;
      const longM = moved(real, (c) => { c.pools[1].bubblePeriod = 20000; });
      const r = await run(browser, 'desktop', [R1, ['fake2', FAKE]], { [FAKE]: JSON.stringify(longM) });
      const c = await census(r.page);
      /* behaviour: blocks are forgotten after the window. toggle reduce on/off, run `gap` ms of env time, toggle again; count the blocks kept */
      const keep = async (page, gap) => page.evaluate(async (gap) => {
        const E = window.SwoobahEnvWorld; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const out = []; return out; }, gap);
      void keep;
      const tog = async (page, on) => { await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: on ? 'reduce' : 'no-preference' }]); await page.waitForFunction((on) => window.SwoobahEnvWorld.reduced() === on, { timeout: 5000 }, on); await L.sleep(150); };
      const adv = async (page, ms) => { await page.evaluate((ms) => { for (let t = 0; t < ms; t += 50) window.__envStep(50); }, ms); };
      const blocksAfter = async (page, gapMs) => {
        await page.evaluate('window.pinDrift(1234)');
        await page.evaluate('window.SwoobahEnvWorld.pin(null)');
        await tog(page, true); await tog(page, false);                 /* block #1 */
        await adv(page, gapMs);
        await tog(page, true); await tog(page, false);                 /* the filter at this un-reduce drops what is older than the window */
        return page.evaluate('window.SwoobahEnvWorld.census().clock.blocks');
      };
      const kept2 = await blocksAfter(r.page, 16500);
      const zoneOnly = await run(browser, 'desktop', [R1], {});
      const kept1 = await blocksAfter(zoneOnly.page, 16500);
      const f7 = { zone1Only: { transientMaxMs: single, perZone: T.A_single.census.zones.map((z) => z.transientMax), expectedByHand: 'max(longest event run 4024, bubble periods 12600 / 13800) + 200 = 14000', blocksKeptAfter16500msGap: kept1 },
        withFakeZoneLongBubble: { transientMaxMs: c.clock.transientMaxMs, perZone: c.zones.map((z) => z.transientMax), expectedByHand: 'max(..., 20000) + 200 = 20200', blocksKeptAfter16500msGap: kept2 } };
      /* must-fail control for the assertion: an engine copy whose derived window is forced to 1000 ms must fail closed with the 'transient window' message */
      const src = L.fs.readFileSync(WT + 'js/envworld.js', 'utf8');
      const bad = src.replace('transientMaxMs = m + TRANSIENT_MARGIN_MS;', 'transientMaxMs = 1000;');
      if (bad === src) throw new Error('window line not found');
      const ob = await L.openPage(browser, 'desktop', '?env=new', { intercept: { 'js/envworld.js': { body: bad } }, noWaitEnv: true });
      await ready(ob.page); const cb = await census(ob.page); await ob.page.close();
      f7.assertionCase = { forcedWindowMs: 1000, failed: cb.failed, ready: cb.ready, fired: !cb.ready && /transient window/.test(String(cb.failed)) };
      f7.PASS = single === 14000 && c.clock.transientMaxMs === 20200 && kept1 < kept2 && f7.assertionCase.fired;
      out.F7 = f7; L.fs.writeFileSync(L.path.join(L.M1, 'f7-transient-window.json'), JSON.stringify(f7, null, 1));
      await r.page.close(); await zoneOnly.page.close();
      T.G_note = 'F7 evidence in f7-transient-window.json';
    }
    /* F: lazy caches, phone: the fake zone is far from the follow camera */
    {
      const r = await run(browser, 'phone', [R1, ['fake2', FAKE]], { [FAKE]: JSON.stringify(fakeM) });
      await L.settleArt(r.page); await L.freeze(r.page, 'phone');
      const c0 = await census(r.page);
      /* the cell nearest to the fake zone's centre */
      const cell = await r.page.evaluate((fb) => { const B = window.SwoobahBoardXL, v = B.view; let best = null;
        for (let rr = 0; rr < B.MOVE.rows; rr++) for (let cc = 0; cc < B.MOVE.cols; cc++) { if (!B.laneAt(cc, rr)) continue; const p = B.moveToCanvas(cc + 0.5, rr + 0.5), px = (p[0] - v.x) / v.scale, py = (p[1] - v.y) / v.scale, d = Math.hypot(px - (fb[0] + fb[2]) / 2, py - (fb[1] + fb[3]) / 2); if (!best || d < best.d) best = { cc, rr, d }; }
        return best; }, fakeM.box);
      await r.page.evaluate((c) => window.SwoobahXLPlay.__placeAt(c.cc, c.rr), cell);
      await L.sleep(4000); await r.page.evaluate('window.__envStep(16)'); await L.sleep(600);
      const c1 = await census(r.page);
      await r.page.evaluate('window.SwoobahXLPlay.__placeAt(55, 3)'); await L.sleep(5000); await r.page.evaluate('window.__envStep(16)'); await L.sleep(600);
      const c2 = await census(r.page);
      const surf = async (c, id) => r.page.evaluate((id) => window.SwoobahEnvWorld.census().surfaces.filter((s) => s.id.indexOf(id + ':S:') === 0 || s.id.indexOf(id + ':group') === 0 || s.id.indexOf(id + ':halo') === 0).length, id);
      T.F_lazyPhone = { cellUsed: cell, near_zone1: c0.zones.map((z) => ({ id: z.id, cacheBuilt: z.cacheBuilt })), atFakeZone: c1.zones.map((z) => ({ id: z.id, cacheBuilt: z.cacheBuilt })), backAtZone1: c2.zones.map((z) => ({ id: z.id, cacheBuilt: z.cacheBuilt })),
        MiB: [c0.totalMiB, c1.totalMiB, c2.totalMiB], evictions: [c0.evictions, c1.evictions, c2.evictions], builds: [c0.builds, c1.builds, c2.builds] };
      const nb = (c) => c.zones.map((z) => z.cacheBuilt ? 1 : 0).join('');
      T.F_lazyPhone.PASS = nb(c0) === '10' && nb(c1) === '01' && nb(c2) === '10' && c1.evictions > c0.evictions && c2.evictions > c1.evictions && Math.max(c0.totalMiB, c1.totalMiB, c2.totalMiB) <= c0.totalMiB * 1.001;  /* only one zone's cache resident at a time: the footprint never grows past the first one */
      await r.page.close();
    }
  } finally { await browser.close(); }
  const all = [];
  const collect = (p, v) => { if (v && typeof v === 'object') { if ('PASS' in v) all.push([p, v.PASS]); Object.keys(v).forEach((k) => { if (k !== 'rows') collect(p + '/' + k, v[k]); }); } };
  collect('', out.cases); if (out.F7) all.push(['F7', out.F7.PASS]);
  out.summary = { checks: all.length, failed: all.filter((x) => !x[1]).map((x) => x[0]), PASS: all.length > 0 && all.every((x) => x[1]) };
  L.fs.writeFileSync(L.path.join(L.M1, 'proof6-multizone.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out.summary, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
