/* Acceptance 6 + F7: multi-zone loading and per-zone fail-closed, desktop. Reference = zone1-only v7 page; and an env-off page (old board) for the ztest ROI. */
const L = require('./vlib.cjs'); const Z = require('./v-mz-lib.cjs');
const PINS = [1500, 4300, 7000, 12500];
const ROI = { zone1: [1790, 56, 650, 894], ztest: [1790 + Z.DX, 56 + Z.DY, 650, 894 - Z.DY + 0] };
const good = Z.shifted();
const cases = [
  ['twoZonesValid', { index: Z.INDEX2, man: good }],
  ['ztestManifest404', { index: Z.INDEX2, man: null }],
  ['ztestMalformedJson', { index: Z.INDEX2, man: '{"version":1,"layers":[' }],
  ['ztestLayerPng404', { index: Z.INDEX2, man: good, missingFile: 'layers/FN1-cap3.png' }],
  ['ztestMask404', { index: Z.INDEX2, man: good, missingFile: 'masks/P10.png' }],
  ['ztestBadEventField', { index: Z.INDEX2, man: Z.shifted(m => { m.events[0].riseMin = -5; }) }],
  ['ztestBadVentClamp', { index: Z.INDEX2, man: Z.shifted(m => { m.vents[0].clampX = [900, 100]; }) }],
  ['ztestSheetFrame404', { index: Z.INDEX2, man: good, missingFile: 'layers/SN1-frames/frame_07.png' }],
  ['zone1Manifest404_ztestValid', { index: Z.INDEX2, man: good, z1man: null }],
  ['bothFail', { index: Z.INDEX2, man: null, z1man: null }],
  ['index404', { index: null }],
  ['ztestBubble20s_F7', { index: Z.INDEX2, man: Z.shifted(m => { m.pools[0].bubblePeriod = 20000; }) }],
];
const held = async (b, q, v) => { let rel; const g = new Promise(r => rel = r); const base = Z.router(v); const o = await L.open(b, 'desktop', q, 'v7', { router: async (u, r) => { if (u === 'assets/env-world/zones.json') await g; return base(u, r); }, noEnvWait: true }); await L.settle(o.page, 'desktop'); rel(); await L.sleep(6000); return o; };
(async () => { let b; const out = { pins: PINS, rois: ROI, cases: {} }; try { await L.startServer(); b = await L.launch(); const C = await L.comparator(b);
  const rect = async (page, q) => page.evaluate((q) => { const v = window.SwoobahBoardXL.view, c = document.getElementById('screen'); const x = Math.max(0, Math.round(v.x + q[0] * v.scale)), y = Math.max(0, Math.round(v.y + q[1] * v.scale)); return { x, y, w: Math.min(c.width - x, Math.round(q[2] * v.scale)), h: Math.min(c.height - y, Math.round(q[3] * v.scale)) }; }, q);
  const grab = async (page) => { const f = []; for (const T of PINS) f.push(await L.pinShot(page, T)); return f; };
  const census = (page) => page.evaluate(() => { const E = window.SwoobahEnvWorld; if (!E) return null; const c = E.census(); return { ready: c.ready, failed: c.failed, mode: window.__envMode(), transientMaxMs: c.clock.transientMaxMs, planner: c.planner || null, MiB: c.totalMiB, zones: (c.zones || []).map(z => ({ id: z.id, ready: z.ready, failed: z.failed, cacheBuilt: z.cacheBuilt, layers: z.layers, events: z.events })) }; });
  /* references */
  let p = await held(b, '?env=new', {}); const ref1 = await grab(p.page); const r1 = await rect(p.page, ROI.zone1), rT = await rect(p.page, ROI.ztest); out.ref = await census(p.page); await p.page.close();
  p = await L.open(b, 'desktop', '', 'v7'); await L.settle(p.page, 'desktop'); const refOff = await grab(p.page); await p.page.close();
  out.roiCanvas = { zone1: r1, ztest: rT };
  for (const [name, v] of cases) {
    const { page, errs } = await held(b, '?env=new', v);
    const cz = await census(page); const f = await grab(page);
    const row = { census: cz, consoleErrors: errs.slice(0, 4), zone1VsZone1Only: [], ztestRoiVsEnvOff: [], ztestRoiVsZone1Only: [] };
    for (let i = 0; i < PINS.length; i++) { const q = async (a, c, r) => { const x = await C.cmp(a, c, r); return { diffPx: x.diffPx, max: x.max }; };
      row.zone1VsZone1Only.push(await q(ref1[i], f[i], r1)); row.ztestRoiVsEnvOff.push(await q(refOff[i], f[i], rT)); row.ztestRoiVsZone1Only.push(await q(ref1[i], f[i], rT)); }
    out.cases[name] = row;
    console.log(name, JSON.stringify({ mode: cz && cz.mode, zones: cz && cz.zones.map(z => z.id + ':' + z.ready + (z.failed ? '(' + String(z.failed).slice(0, 50) + ')' : '')), tmax: cz && cz.transientMaxMs, z1: row.zone1VsZone1Only.map(x => x.diffPx), zTvsOff: row.ztestRoiVsEnvOff.map(x => x.diffPx), zTvsZ1only: row.ztestRoiVsZone1Only.map(x => x.diffPx) }));
    await page.close();
  }
  L.writeJson('v-multizone-held.json', out);
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
