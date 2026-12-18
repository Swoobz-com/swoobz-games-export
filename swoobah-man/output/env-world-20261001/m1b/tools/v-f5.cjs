/* F5 + the S15 question. Raster step at the first sub-pixel move after load (amp 0 -> 1/64) vs the next step (1/64 -> 2/64), same motion phase, ROIs FN1 / FB / S15 (plate px).
 * Arms: v6, v6 with AFFINE_EPS 0, v7, v7 with AFFINE_EPS 0. Raster: argv[2] = gpu | cpu (--disable-gpu). Desktop. Output v-f5-<raster>.json */
const L = require('./vlib.cjs'); const fs = require('fs');
const raster = process.argv[2] || 'gpu';
const v7 = fs.readFileSync(L.WT + '/js/envworld.js', 'utf8');
const e0 = (s) => { const r = s.replace('var AFFINE_EPS = 1e-6;', 'var AFFINE_EPS = 0;'); if (r === s) throw new Error('eps line'); return r; };
const RO = { FN1: [2350, 575, 140, 130], FB: [2280, 140, 140, 140], S15: [1990, 740, 90, 85], zone: [1790, 56, 650, 894] };
(async () => { let b; const out = { raster, note: 'n = px with any change, n2 = px over 2 levels, max = largest channel step; step01 = amp 0 -> 1/64, step12 = 1/64 -> 2/64, same mt' }; try {
  await L.startServer(); b = await L.launch(raster === 'cpu' ? ['--disable-gpu', '--disable-gpu-compositing'] : []); const C = await L.comparator(b);
  out.gpu = await (async () => { const p = await b.newPage(); const r = await p.evaluate(() => { const c = document.createElement('canvas'); const g = c.getContext('webgl'); if (!g) return 'no webgl'; const d = g.getExtension('WEBGL_debug_renderer_info'); return d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'masked'; }); await p.close(); return r; })();
  const arms = [['v6', 'v6'], ['v6eps0', { engine: e0(L.V6SRC), manifest: L.V6MAN }], ['v7', 'v7'], ['v7eps0', { engine: e0(v7) }]];
  for (const [name, arm] of arms) {
    const { page } = await L.open(b, 'desktop', '?env=new', arm); await L.settle(page, 'desktop');
    const res = {};
    for (const mt of [200, 4321]) {
      /* find ampMs giving amp 1/64 and 2/64 */
      const amps = await page.evaluate((mt) => { const E = window.SwoobahEnvWorld; const f = (ms) => { E.restartMotion(0, mt, 0, ms); return E.census().clock.amp; };
        let a1 = null, a2 = null; for (let ms = 1; ms < 3500 && (a1 === null || a2 === null); ms += 1) { const a = f(ms); if (a1 === null && a > 0) a1 = [ms, a]; if (a2 === null && a > 1.5 / 64) a2 = [ms, a]; } return { a1, a2 }; }, mt);
      const shot = async (ms) => { await page.evaluate((mt, ms) => { window.SwoobahEnvWorld.restartMotion(0, mt, 0, ms); window.__envStep(0); window.pinDrift(1234); }, mt, ms); await L.quiet(page); await page.evaluate(() => window.pinDrift(1234)); await L.sleep(150);
        return { u: await page.evaluate("document.getElementById('screen').toDataURL('image/png')"), amp: await page.evaluate(() => window.SwoobahEnvWorld.census().clock.amp) }; };
      const s0 = await shot(0), s0b = await shot(0), s1 = await shot(amps.a1[0]), s2 = await shot(amps.a2[0]);
      const rr = {}; for (const k of Object.keys(RO)) { const r = await page.evaluate((q) => { const v = window.SwoobahBoardXL.view; return { x: Math.round(v.x + q[0] * v.scale), y: Math.round(v.y + q[1] * v.scale), w: Math.round(q[2] * v.scale), h: Math.round(q[3] * v.scale) }; }, RO[k]);
        const f = (c) => ({ n: c.diffPx, n2: c.over2, max: c.max }); rr[k] = { noise00: f(await C.cmp(s0.u, s0b.u, r)), step01: f(await C.cmp(s0.u, s1.u, r)), step12: f(await C.cmp(s1.u, s2.u, r)) }; }
      res['mt' + mt] = { amps: [s0.amp, s1.amp, s2.amp], ampMs: amps, rois: rr };
    }
    out[name] = res; console.log(name, JSON.stringify(res).slice(0, 900));
    await page.close();
  }
  L.writeJson('v-f5-' + raster + '.json', out);
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
