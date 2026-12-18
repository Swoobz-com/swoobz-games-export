/* (1) zone1 failed + ztest valid vs an index that lists ztest only: zone-1 ROI must be 0 px (zone 1 drawn as "no zone").
 * (2) outside every zone, env path vs HEAD path (env off): v6 vs v7 show the same difference (pre-existing, not M1). */
const L = require('./vlib.cjs'); const Z = require('./v-mz-lib.cjs');
const PINS = [1500, 7000];
const held = async (b, q, arm, v) => { let rel; const g = new Promise(r => rel = r); const base = Z.router(v); const o = await L.open(b, 'desktop', q, arm, { router: async (u, r) => { if (u === 'assets/env-world/zones.json') await g; return base(u, r); }, noEnvWait: true }); await L.settle(o.page, 'desktop'); rel(); await L.sleep(6000); return o; };
(async () => { let b; const out = {}; try { await L.startServer(); b = await L.launch(); const C = await L.comparator(b);
  const grab = async (page) => { const f = []; for (const T of PINS) f.push(await L.pinShot(page, T)); return f; };
  const rect = (page, q) => page.evaluate((q) => { const v = window.SwoobahBoardXL.view; return { x: Math.round(v.x + q[0] * v.scale), y: Math.round(v.y + q[1] * v.scale), w: Math.round(q[2] * v.scale), h: Math.round(q[3] * v.scale) }; }, q);
  const IDX_T = JSON.stringify({ version: 1, zones: [{ id: 'ztest', manifest: 'ztest/manifest.json' }] });
  const F = {};
  for (const [n, q, arm, v] of [['ztestOnly', '?env=new', 'v7', { index: IDX_T, man: Z.shifted() }], ['z1fail_ztest', '?env=new', 'v7', { index: Z.INDEX2, man: Z.shifted(), z1man: null }], ['v7z1', '?env=new', 'v7', {}], ['v6z1', '?env=new', 'v6', {}], ['off', '', 'v7', {}]]) {
    const { page } = await held(b, q, arm, v); F[n] = await grab(page); if (!out.r) out.r = { z1: await rect(page, [1790, 56, 650, 894]), out: await rect(page, [390, 456, 650, 494]) }; await page.close(); }
  const c = async (a, d, r) => { const o = []; for (let i = 0; i < PINS.length; i++) { const x = await C.cmp(F[a][i], F[d][i], r); o.push({ diffPx: x.diffPx, max: x.max }); } return o; };
  out.z1fail_vs_ztestOnly_zone1Roi = await c('ztestOnly', 'z1fail_ztest', out.r.z1);
  out.ztestOnly_vs_off_zone1Roi = await c('ztestOnly', 'off', out.r.z1);
  out.v7_vs_off_outsideRoi = await c('v7z1', 'off', out.r.out);
  out.v6_vs_off_outsideRoi = await c('v6z1', 'off', out.r.out);
  out.v6_vs_v7_outsideRoi = await c('v6z1', 'v7z1', out.r.out);
  L.writeJson('v-mz-z1fail.json', out); console.log(JSON.stringify(out));
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
