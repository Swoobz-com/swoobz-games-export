/* B2 run 2, gate 4.2 ownership: (a) census pools per zone, no pool in two zones; (b) where does the OLD lava breath still pulse? Desktop, env pinned at 7000; drift 0 vs 2600
 * (the lanterns' 2600 / 1300 ms phases are equal, the 4200 ms breath is not): a lava cell whose centre pixel changes = breath on. Arms: N (zone2 404), B (zones 1+2), E (ENGINE override, optional).
 * own.py compares the measured set with the mask files. Output ../../g4-own.json */
const L = require('./vlib.cjs'); const fs = require('fs');
const Z2_404 = { 'assets/env-world/zone2/manifest.json': { status: 404, body: '', type: 'application/json' } };
(async () => { let b; const out = { arms: {} };
  try { await L.startServer(); b = await L.launch();
    const arms = [['N', 'v7', { routes: Z2_404 }], ['B', 'v7', {}]]; if (process.env.ENGINE) arms.push(['E', { engine: fs.readFileSync(process.env.ENGINE, 'utf8') }, {}]);
    for (const [name, arm, extra] of arms) {
      const { page, errs } = await L.open(b, 'desktop', '?env=new', arm, extra); await L.settle(page, 'desktop'); if (process.env.OPTS) await page.evaluate((o) => o.split(',').forEach((kv) => { const [k, v] = kv.split('='); window.SwoobahEnvWorld.setOpt(k, v !== '0'); }), process.env.OPTS);
      const shot = async (d) => { await page.evaluate((d) => { window.__envPin(7000); window.pinDrift(d); }, d); await L.sleep(150); await L.quiet(page); return page.evaluate("document.getElementById('screen').toDataURL('image/png')"); };
      const u0 = await shot(0), u1 = await shot(2600), u0b = await shot(0);
      const r = await page.evaluate(async (u0, u1, u0b) => {
        const dec = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return { w: c.width, d: g.getImageData(0, 0, c.width, c.height).data }; };
        const a = await dec(u0), bb = await dec(u1), a2 = await dec(u0b); const B = window.SwoobahBoardXL, v = B.view, LAVA = B.LAVA, MAP = B.MAP, cells = []; let noise = 0;
        for (let r = 0; r < LAVA.rows; r++) for (let c = 0; c < LAVA.cols; c++) {
          if (MAP.grid_rows[r].charAt(c) !== '0') continue; const p = B.unitToCanvas((c + 0.5) / LAVA.cols, (r + 0.5) / LAVA.rows); const x = Math.round(p[0]), y = Math.round(p[1]);
          const i = (y * a.w + x) * 4; const d = Math.max(Math.abs(a.d[i] - bb.d[i]), Math.abs(a.d[i + 1] - bb.d[i + 1]), Math.abs(a.d[i + 2] - bb.d[i + 2]));
          const n = Math.max(Math.abs(a.d[i] - a2.d[i]), Math.abs(a.d[i + 1] - a2.d[i + 1]), Math.abs(a.d[i + 2] - a2.d[i + 2])); if (n) noise++;
          cells.push([c, r, +((p[0] - v.x) / v.scale).toFixed(2), +((p[1] - v.y) / v.scale).toFixed(2), d]);
        }
        const c = window.SwoobahEnvWorld.census(); return { cells, noise, lava: [LAVA.cols, LAVA.rows], zones: c.zones.map(z => ({ id: z.id, ready: z.ready, pools: z.pools })), pools: c.pools };
      }, u0, u1, u0b);
      out.arms[name] = Object.assign(r, { errs }); const on = r.cells.filter(q => q[4] > 0).length; const dupPools = r.pools.filter((p, i) => r.pools.indexOf(p) !== i);
      console.log(name, 'lava cells', r.cells.length, 'breath on', on, 'off', r.cells.length - on, 'noise', r.noise, 'pools', JSON.stringify(r.zones.map(z => z.id + ':' + z.ready + ':' + z.pools.join('/'))), 'dupPools', JSON.stringify(dupPools));
      await page.close();
    }
    L.writeJson('g4-own' + (process.env.OUTTAG || '') + '.json', out);
  } finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
