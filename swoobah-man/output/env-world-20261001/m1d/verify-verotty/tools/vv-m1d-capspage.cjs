/* verotty M1d line 2 in a real page: each new cap exactly at and one over (and 20x over) on the shifted test zone 'ztest' next to the real zone 1.
 * At cap: ztest accepted AND drawn (its ROI differs from the zone-1-only page), zone 1 at 0 px vs the healthy 2-zone page, 0 non-finite canvas args.
 * Over cap: ztest dropped whole, zone 1 at 0 px, ztest ROI at 0 px vs the zone-1-only page. ENV hooks: none (shipped engine served from disk). */
const H = require('./vv-page.cjs'); const fs = require('fs');
const ROI = { zone1: [1790, 56, 650, 894], ztest: [1790 + H.DX, 56 + H.DY, 650, 894] }; const out = { rows: [] };
const stoneId = H.BASEMAN.layers.find((l) => (l.kind || 'stone') === 'stone' && !l.sheet).id;
const ext = (list, k, mk) => { const i0 = list.length; for (let i = i0; i < k; i++) list.push(mk(list[0], i)); while (list.length > k) list.pop(); };
const CAPS = [
  ['cleanPatches (16)', 16, (m, k) => ext(m.cleanPatches, k, (p0, i) => Object.assign(JSON.parse(JSON.stringify(p0)), { id: p0.id + '_c' + i }))],
  ['flowExclude one mask (24)', 24, (m, k) => { const mk = m.masks.find((x) => (x.flowExclude || []).length); ext(mk.flowExclude, k, (x0) => JSON.parse(JSON.stringify(x0))); }],
  ['flash spots (16)', 16, (m, k) => ext(m.events[0].flash.spots, k, (s0) => s0.slice())],
  ['sigs (32)', 32, (m, k) => ext(m.events[0].sigs, k, (g0) => Object.assign({}, g0))],
  ['reactsWith (16)', 16, (m, k) => { m.events[0].reactsWith = []; for (let i = 0; i < k; i++) m.events[0].reactsWith.push(stoneId); }]];
async function shot(br, opts, label) {
  const o = await H.open(br, 'desktop', '?env=new', opts); const zs = await H.zonesOf(o.page); let pics = [], sn = null, maxFrame = null;
  if (zs.ready) { await H.settle(o.page, 'desktop'); await H.sniffReset(o.page); for (const T of [1500, 7000, 12500]) { await H.pinAt(o.page, T); pics.push(await H.grab(o.page, ROI)); } sn = await H.sniff(o.page);
    const per = []; for (let T = 1500; T <= 9500; T += 500) { await o.page.evaluate('window.__envPin(' + T + ')'); const d = await o.page.evaluate(() => new Promise((res) => { const a = []; let last = performance.now(), n = 0; function f(t) { a.push(t - last); last = t; if (++n < 5) requestAnimationFrame(f); else res(a.slice(1)); } requestAnimationFrame(f); })); per.push(Math.max.apply(null, d)); } maxFrame = Math.round(Math.max.apply(null, per)); }
  await o.page.close(); return { label, zs, pics, sn, maxFrame, errs: o.errs.filter((e) => /^pageerror/.test(e)) };
}
const dz = (a, b, k) => a.pics.map((p, i) => H.diff(p[k], b.pics[i][k]).px);
(async () => {
  await H.startServer(); let br;
  try {
    br = await H.launch(); const only = await shot(br, { index: H.INDEX1 }, 'zone1 only'); const base2 = await shot(br, { index: H.INDEX2, man: JSON.stringify(H.shifted()) }, 'healthy 2 zones');
    console.log('BASE only', only.zs.zones.map((z) => z.id + ':' + z.ready).join(','), 'base2', base2.zs.zones.map((z) => z.id + ':' + z.ready).join(','), 'zone1 only vs base2 zone1 px', dz(only, base2, 'zone1'));
    for (const [name, cap, mut] of CAPS) for (const k of [cap, cap + 1, cap * 20]) {
      const man = JSON.stringify(H.shifted((m) => mut(m, k))); const r = await shot(br, { index: H.INDEX2, man }, name + ' k=' + k);
      const zt = (r.zs.zones || []).find((z) => z.id === 'ztest'), z1 = (r.zs.zones || []).find((z) => z.id === 'zone1'); const accepted = !!(zt && zt.ready);
      const z1px = dz(r, base2, 'zone1'), ztOnly = dz(r, only, 'ztest'), ztBase = dz(r, base2, 'ztest');
      const want = k <= cap; const pass = accepted === want && z1 && z1.ready && z1px.every((x) => x === 0) && (want ? ztOnly.some((x) => x > 0) : ztOnly.every((x) => x === 0)) && !(r.sn && r.sn.nonFinite) && !r.errs.length;
      const row = { name, k, accepted, expected: want, zone1Px: z1px, ztestVsZone1Only: ztOnly, ztestVsHealthy: ztBase, nonFinite: r.sn && r.sn.nonFinite, maxFrameMs: r.maxFrame, reason: zt && !zt.ready ? String(zt.failed).slice(0, 90) : '', PASS: !!pass };
      out.rows.push(row); console.log((pass ? 'PASS ' : 'FAIL ') + JSON.stringify(row));
    }
  } finally { if (br) await br.close(); H.stopServer(); fs.writeFileSync(__dirname + '/../vv-capspage.json', JSON.stringify(out, null, 1)); }
})().catch((e) => { console.error('FATAL', e); H.stopServer(); process.exit(1); });
