/* M1b fault matrix (desktop). Base = verotty's v-multizone-held.cjs (its 12 cases kept as they were) + one case per new manifest range check (major 2, minor 3, minor 5) + the minor-6 cases
 * (a throw in a global step, injected into a copy of the engine served by interception; the m = 0 window, with v7 as the control). Test zone "ztest" = zone-1 art shifted (-1400,+400), never shipped.
 * Per case: zone states vs expected, zone1 ROI vs the zone1-only page (0 px), ztest ROI vs the zone1-only page (0 px when ztest must be dropped = no half state), no pageerror, and for the
 * validation cases: no ztest image was requested (the zone is dropped before its images load). argv[2] = 'a' | 'b' | 'all' (case halves, to keep a run under 10 min). Output b-faults-<part>.json */
const L = require('./vlib.cjs'); const Z = require('./v-mz-lib.cjs'); const fs = require('fs'), path = require('path'), crypto = require('crypto');
const part = process.argv[2] || 'all';
const PINS = [1500, 4300, 7000, 12500];
const ROI = { zone1: [1790, 56, 650, 894], ztest: [1790 + Z.DX, 56 + Z.DY, 650, 894 - Z.DY + 0] };
const CUR = fs.readFileSync(L.WT + '/js/envworld.js', 'utf8'), V7 = fs.readFileSync(path.join(L.ENV, 'm1/source-snapshot/envworld.v7-1de0a4b9.js'), 'utf8');
const inject = (anchor, code) => { if (CUR.split(anchor).length !== 2) throw new Error('anchor not unique: ' + anchor); return CUR.replace(anchor, anchor + ' ' + code); };
const INJ_T = inject('function zoneTransientCheck(Z) {', 'if (Z.id === "ztest") bad("injected fault (M1b minor 6 test)");');
const INJ_P = inject('function planZone(Z, prior) {', 'if (Z.id === "ztest") bad("injected fault (M1b minor 6 test)");');
const INJ_P1 = inject('function planZone(Z, prior) {', 'if (Z.id === "zone1") bad("injected fault (M1b minor 6 test)");');
const AUD = 'if (!viol && (g < PLANNER_MIN_GAP_MS || gp < PLANNER_MIN_GAP_MS))'; if (CUR.split(AUD).length !== 2) throw new Error('audit anchor');
const INJ_A = CUR.replace(AUD, 'if (!viol && (g < 60000 || gp < 60000))');      /* the audit sees every pair as a violation: its drop path must remove the LATER zone only */
const good = Z.shifted();
const capOf = (m) => m.layers.find(l => l.kind === 'cap'), stemOf = (m) => m.layers.find(l => l.kind === 'stem' && !l.ampScale);
const INDEX_ZT = JSON.stringify({ version: 1, zones: [{ id: 'ztest', manifest: 'ztest/manifest.json' }] });
const T = true, F = false;
/* [name, variant, expect {z1, zt, mode, tmax}, kind] kind: 'm1' (verotty's case), 'range' (validation: no ztest image may be requested), 'inject', 'm0' */
const cases = [
  ['twoZonesValid', { index: Z.INDEX2, man: good }, { z1: T, zt: T }, 'm1'],
  ['ztestManifest404', { index: Z.INDEX2, man: null }, { z1: T, zt: F }, 'm1'],
  ['ztestMalformedJson', { index: Z.INDEX2, man: '{"version":1,"layers":[' }, { z1: T, zt: F }, 'm1'],
  ['ztestLayerPng404', { index: Z.INDEX2, man: good, missingFile: 'layers/FN1-cap3.png' }, { z1: T, zt: F }, 'm1'],
  ['ztestMask404', { index: Z.INDEX2, man: good, missingFile: 'masks/P10.png' }, { z1: T, zt: F }, 'm1'],
  ['ztestBadEventField', { index: Z.INDEX2, man: Z.shifted(m => { m.events[0].riseMin = -5; }) }, { z1: T, zt: F }, 'm1'],
  ['ztestBadVentClamp', { index: Z.INDEX2, man: Z.shifted(m => { m.vents[0].clampX = [900, 100]; }) }, { z1: T, zt: F }, 'm1'],
  ['ztestSheetFrame404', { index: Z.INDEX2, man: good, missingFile: 'layers/SN1-frames/frame_07.png' }, { z1: T, zt: F }, 'm1'],
  ['zone1Manifest404_ztestValid', { index: Z.INDEX2, man: good, z1man: null }, { z1: F, zt: T }, 'm1'],
  ['bothFail', { index: Z.INDEX2, man: null, z1man: null }, { z1: F, zt: F, mode: 'old' }, 'm1'],
  ['index404', { index: null }, { mode: 'old' }, 'm1'],
  ['ztestBubble20s_F7', { index: Z.INDEX2, man: Z.shifted(m => { m.pools[0].bubblePeriod = 20000; }) }, { z1: T, zt: T, tmax: 20200 }, 'm1'],
];
const R = (name, fn) => cases.push([name, { index: Z.INDEX2, man: Z.shifted(fn) }, { z1: T, zt: F }, 'range']);
R('t2Mul_0', m => { m.groups['F-N1'].t2Mul = 0; });
R('t2Mul_0.5', m => { m.groups['F-N1'].t2Mul = 0.5; });
R('t2Mul_9', m => { m.groups['F-N1'].t2Mul = 9; });
R('t2Mul_string', m => { m.groups['F-N1'].t2Mul = '1.35'; });
R('periodMul_0', m => { m.groups['F-N1'].periodMul = 0; });
R('periodMul_9', m => { m.groups['F-N1'].periodMul = 9; });
R('capGlowScale_5', m => { m.groups['F-N1'].capGlowScale = 5; });
R('capGlowScale_neg', m => { m.groups['F-N1'].capGlowScale = -1; });
R('capGlowRadius_0', m => { m.groups['F-N1'].capGlowRadius = 0; });
R('capGlowRadius_5', m => { m.groups['F-N1'].capGlowRadius = 5; });
R('groups_unknownKey', m => { m.groups['F-N1'].capGlowScal = 0.3; });
R('groups_unknownGroup', m => { m.groups['F-X'] = { t2Mul: 1.2 }; });
R('ampScale_neg', m => { m.layers.find(l => l.id === 'FN1-stem1').ampScale = -0.5; });
R('ampScale_5', m => { m.layers.find(l => l.id === 'FN1-stem1').ampScale = 5; });
R('ampScale_onCap', m => { capOf(m).ampScale = 0.5; });
R('vent_glowAlpha_2', m => { m.vents[0].glowAlpha = 2; });
R('vent_glowAlpha_neg', m => { m.vents[0].glowAlpha = -0.1; });
R('vent_phaseMs_neg', m => { m.vents[0].phaseMs = -5; });
R('vent_phaseMs_1e9', m => { m.vents[0].phaseMs = 1e9; });
R('vent_phaseMs_string', m => { m.vents[0].phaseMs = '0'; });
R('vent_laneAlpha_2', m => { m.vents[0].laneAlpha = 2; });
R('vent_laneAlpha_neg', m => { m.vents[0].laneAlpha = -1; });
R('vent_pass_unknown', m => { m.vents[0].pass = 'top'; });
R('layer_pass_unknown', m => { stemOf(m).pass = 'top'; });
R('layer_kind_unknown', m => { m.layers.find(l => l.id === 'S15').kind = 'glow'; });
R('cap_parent_missing', m => { delete capOf(m).parent; });
R('cap_parent_nonexistent', m => { capOf(m).parent = 'nope'; });
R('cap_parent_isCap', m => { const c = m.layers.filter(l => l.kind === 'cap'); c[0].parent = c[1].id; });
R('stem_parent_set', m => { stemOf(m).parent = 'S15'; });
R('jitter_negative', m => { m.events[0].jitterMs = -900; });
R('jitter_oversize', m => { m.events[0].jitterMs = 4000; });
R('pool_amp_oversize', m => { m.pools[0].rows.ay = 9; });
R('pool_dir_0', m => { m.pools[0].cols.dir = 0; });
R('flash_weight_2', m => { m.events[0].flash.spots[0][3] = 2; });
R('reactsWith_unknown', m => { m.events[0].reactsWith = ['S99']; });
R('stone_hz_2', m => { m.layers.find(l => l.id === 'S15').motion.hz = 2; });
R('coord_typo', m => { m.layers.find(l => l.id === 'S15').x = 23300; });
cases.push(['inj_transient_ztest', { index: Z.INDEX2, man: good, engine: INJ_T }, { z1: T, zt: F }, 'inject']);
cases.push(['inj_planner_ztest', { index: Z.INDEX2, man: good, engine: INJ_P }, { z1: T, zt: F }, 'inject']);
cases.push(['inj_planner_zone1', { index: Z.INDEX2, man: good, engine: INJ_P1 }, { z1: F, zt: T }, 'inject']);
cases.push(['inj_audit_violation', { index: Z.INDEX2, man: good, engine: INJ_A }, { z1: T, zt: F }, 'inject']);
const noTrans = Z.shifted(m => { m.events = []; m.masks = []; m.pools = []; });
cases.push(['m0window_v7b', { index: INDEX_ZT, man: noTrans }, { zt: T, mode: 'new', tmax: null }, 'm0']);
cases.push(['m0window_v7_control', { index: INDEX_ZT, man: noTrans, engine: V7 }, { mode: 'old' }, 'm0']);
const half = Math.ceil(cases.length / 2), run = part === 'a' ? cases.slice(0, half) : part === 'b' ? cases.slice(half) : cases;

const held = async (b, q, v) => {
  let rel; const g = new Promise(r => rel = r); const base = Z.router(v);
  const o = await L.open(b, 'desktop', q, v.engine ? { engine: v.engine } : 'v7', { router: async (u, r) => { if (u === 'assets/env-world/zones.json') await g; return base(u, r); }, noEnvWait: true });
  await L.settle(o.page, 'desktop'); rel(); await L.sleep(6000); return o;
};
(async () => { let b; const out = { engineMd5: crypto.createHash('md5').update(CUR).digest('hex'), part, pins: PINS, rois: ROI, cases: {} }; try { await L.startServer(); b = await L.launch(); const C = await L.comparator(b);
  const rect = async (page, q) => page.evaluate((q) => { const v = window.SwoobahBoardXL.view, c = document.getElementById('screen'); const x = Math.max(0, Math.round(v.x + q[0] * v.scale)), y = Math.max(0, Math.round(v.y + q[1] * v.scale)); return { x, y, w: Math.min(c.width - x, Math.round(q[2] * v.scale)), h: Math.min(c.height - y, Math.round(q[3] * v.scale)) }; }, q);
  const grab = async (page) => { const f = []; for (const T of PINS) f.push(await L.pinShot(page, T)); return f; };
  const census = (page) => page.evaluate(() => { const E = window.SwoobahEnvWorld; if (!E) return null; const c = E.census(); return { ready: c.ready, failed: c.failed, mode: window.__envMode(), transientMaxMs: c.clock.transientMaxMs, planner: c.planner || null, MiB: c.totalMiB, zones: (c.zones || []).map(z => ({ id: z.id, ready: z.ready, failed: z.failed, cacheBuilt: z.cacheBuilt, layers: z.layers, reachPx: z.reachPx, buildMarginPx: z.buildMarginPx })) }; });
  let p = await held(b, '?env=new', {}); const ref1 = await grab(p.page); const r1 = await rect(p.page, ROI.zone1), rT = await rect(p.page, ROI.ztest); out.ref = await census(p.page); await p.page.close();
  p = await held(b, '?env=new', { index: JSON.stringify({ version: 1, zones: [{ id: 'ztest', manifest: 'ztest/manifest.json' }] }), man: good }); const refZT = await grab(p.page); out.refZtestOnly = await census(p.page); await p.page.close();
  out.roiCanvas = { zone1: r1, ztest: rT };
  let pass = 0;
  for (const [name, v, ex, kind] of run) {
    const { page, errs, reqs } = await held(b, '?env=new', v);
    const cz = await census(page); const f = await grab(page);
    const zs = {}; ((cz && cz.zones) || []).forEach(z => { zs[z.id] = z; });
    const row = { kind, expect: ex, census: cz, consoleErrors: errs.slice(0, 4), pageErrors: errs.filter(e => e.startsWith('pageerror')).length, ztestImagesRequested: reqs.filter(r => r.startsWith('assets/env-world/ztest/') && !r.startsWith('assets/env-world/ztest/manifest.json')).length, zone1VsZone1Only: [], ztestRoiVsZone1Only: [], zone1VsZtestOnly: [] };
    for (let i = 0; i < PINS.length; i++) { const q = async (a, c, r) => { const x = await C.cmp(a, c, r); return { diffPx: x.diffPx, max: x.max }; };
      row.zone1VsZone1Only.push(await q(ref1[i], f[i], r1)); row.ztestRoiVsZone1Only.push(await q(ref1[i], f[i], rT)); row.zone1VsZtestOnly.push(await q(refZT[i], f[i], r1)); }
    const sum = (a) => a.reduce((s, x) => s + x.diffPx, 0);
    const ok = { zone1State: ex.z1 === undefined || !!(zs.zone1 && zs.zone1.ready) === ex.z1, ztestState: ex.zt === undefined || !!(zs.ztest && zs.ztest.ready) === ex.zt,
      mode: ex.mode === undefined || (cz && cz.mode) === ex.mode, tmax: ex.tmax === undefined || (cz && cz.transientMaxMs) === ex.tmax, noPageError: row.pageErrors === 0 };
    if (ex.z1 === T && ex.zt === F) { ok.zone1Roi0px = sum(row.zone1VsZone1Only) === 0; ok.ztestNoHalfState0px = sum(row.ztestRoiVsZone1Only) === 0; }
    if (ex.z1 === F && ex.zt === T) ok.zone1RoiEqualsZtestOnly0px = sum(row.zone1VsZtestOnly) === 0;
    if (ex.z1 === T && ex.zt === T) { ok.zone1Roi0px = sum(row.zone1VsZone1Only) === 0; ok.ztestDrawn = sum(row.ztestRoiVsZone1Only) > 0; }
    if (kind === 'range') { ok.noZtestImageRequested = row.ztestImagesRequested === 0; ok.droppedForTheField = !!(zs.ztest && /ztest\/manifest\.json \(/.test(String(zs.ztest.failed))); }
    row.ok = ok; row.PASS = Object.values(ok).every(Boolean); if (row.PASS) pass++;
    out.cases[name] = row;
    console.log(name, row.PASS ? 'PASS' : 'FAIL', JSON.stringify({ mode: cz && cz.mode, zones: cz && cz.zones.map(z => z.id + ':' + z.ready + (z.failed ? '(' + String(z.failed).slice(-90) + ')' : '')), tmax: cz && cz.transientMaxMs, z1: row.zone1VsZone1Only.map(x => x.diffPx), zT: row.ztestRoiVsZone1Only.map(x => x.diffPx), img: row.ztestImagesRequested, failedChecks: Object.keys(ok).filter(k => !ok[k]) }));
    await page.close();
  }
  out.summary = { cases: run.length, pass, fail: run.length - pass };
  L.writeJson('b-faults-' + part + '.json', out); console.log('SUMMARY', JSON.stringify(out.summary));
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
