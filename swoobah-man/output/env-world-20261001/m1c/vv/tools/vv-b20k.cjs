/* control for case 140 (bubbles x20000 -> zone-1 ROI 24/21 px): is it the other zone's data or just live-time noise? 3 loads each of: zone1-only, valid 2-zone, 20000-bubble 2-zone */
const H = require('./vv-page.cjs'); const fs = require('fs'); const ROI = { zone1: [1790, 56, 650, 894] }; const PINS = [1500, 7000, 12500];
const mk = (n) => JSON.stringify(H.shifted((m) => { const b = m.pools[0].bubbles; for (let i = 0; i < n; i++) b.push({ x: b[0].x, y: b[0].y, off: (i * 37) % 9000 }); }));
(async () => { await H.startServer(); let br; const out = { md5: require('./vv-vm.cjs').MD5, arms: {} };
  try { br = await H.launch(); const ref = {};
    for (const [name, opts] of [['zone1only_A', {}], ['zone1only_B', {}], ['zone1only_C', {}], ['valid2zone_A', { index: H.INDEX2, man: JSON.stringify(H.shifted()) }], ['valid2zone_B', { index: H.INDEX2, man: JSON.stringify(H.shifted()) }], ['b20000_A', { index: H.INDEX2, man: mk(20000) }], ['b20000_B', { index: H.INDEX2, man: mk(20000) }], ['b2000_A', { index: H.INDEX2, man: mk(2000) }]]) {
      const o = await H.open(br, 'desktop', '?env=new', opts); await H.settle(o.page, 'desktop'); const pics = []; for (const T of PINS) { await H.pinAt(o.page, T); pics.push((await H.grab(o.page, ROI)).zone1); }
      const cost = await o.page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { back: c.drawMs.back.p95, n: c.drawMs.back.n, mean: c.drawMs.back.mean }; });
      if (name === 'zone1only_A') ref.p = pics; out.arms[name] = { vsZone1onlyA: pics.map((p, k) => H.diff(p, ref.p[k]).px), backDrawMs: cost }; console.log(name, JSON.stringify(out.arms[name])); await o.page.close(); }
  } finally { if (br) await br.close(); H.stopServer(); fs.writeFileSync(__dirname + '/../vv-b20k.json', JSON.stringify(out, null, 1)); } })();
