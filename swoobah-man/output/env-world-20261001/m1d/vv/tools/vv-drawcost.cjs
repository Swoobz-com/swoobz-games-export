/* verotty M1c (h) + (4): env draw cost per frame, measured by calling the env's own drawBack/drawMid/drawFront on a scratch canvas of the board canvas size at pinned times
 * 1.5 .. 14 s (every 100 ms, covers the first eruptions + flashes of both zones). Control = the shifted zone 1; then long uncapped lists and the at-cap lists. */
const H = require('./vv-page.cjs'); const fs = require('fs'); const crypto = require('crypto');
const MD5 = crypto.createHash('md5').update(fs.readFileSync(H.WT + '/js/envworld.js')).digest('hex'); if (MD5 !== (process.env.M1D_MD5 || '2779e7d626fb8c09b074161b9c5362b2')) throw new Error('md5 ' + MD5);
const stoneId = H.BASEMAN.layers.find((l) => (l.kind || 'stone') === 'stone' && !l.sheet).id;
const cl = (o) => JSON.parse(JSON.stringify(o));
const L = [
  ['control (shifted zone 1)', () => {}],
  ['flash spots x 20000', (m) => { const s = m.events[0].flash.spots; const s0 = s[0]; while (s.length < 20000) s.push(s0.slice()); }],
  ['flash spots x 2000', (m) => { const s = m.events[0].flash.spots; const s0 = s[0]; while (s.length < 2000) s.push(s0.slice()); }],
  ['reactsWith x 300000', (m) => { const a = []; const ids = (m.events[0].reactsWith && m.events[0].reactsWith.length) ? m.events[0].reactsWith : [stoneId]; for (let i = 0; i < 300000; i++) a.push(ids[i % ids.length]); m.events[0].reactsWith = a; }],
  ['CAP bubbles 64 x 8 pools', (m) => { const k0 = m.masks.find((k) => k.kind === 'lava'), p0 = m.pools.find((p) => p.id === k0.id); for (let i = 0; m.pools.length < 8; i++) { const k = cl(k0), p = cl(p0); k.id = p.id = k0.id + '_vv' + i; if (k.flowExclude) k.flowExclude.forEach((e) => { e.id += '_vv' + i; }); m.masks.push(k); m.pools.push(p); } m.pools.forEach((p) => { const b0 = p.bubbles[0]; for (let i = 0; p.bubbles.length < 64; i++) p.bubbles.push({ x: b0.x + (i % 5) - 2, y: b0.y + ((i / 5) | 0) % 5 - 2, off: (i * 397) % 9000 }); }); }],
  ['CAP events 12', (m) => { const e0 = m.events[0]; for (let i = 1; i < 12; i++) { const e = cl(e0); e.id = e0.id + '_vv' + i; e.offsetMs = 977 * i; m.events.push(e); } }]];
const out = { md5: MD5, rows: [] };
(async () => {
  await H.startServer(); let br;
  try {
    br = await H.launch();
    for (const [name, fn] of L) {
      const row = { name };
      try {
        const o = await H.open(br, 'desktop', '?env=new', { index: H.INDEX2, man: JSON.stringify(H.shifted(fn)) });
        const zs = await H.zonesOf(o.page); row.zones = zs.zones.map((z) => z.id + ':' + z.ready); row.MiB = zs.MiB;
        await H.settle(o.page, 'desktop');
        const r = await o.page.evaluate(async () => {
          const E = window.SwoobahEnvWorld, cv = document.querySelector('canvas'), sc = document.createElement('canvas'); sc.width = cv.width; sc.height = cv.height; const x = sc.getContext('2d');
          const ms = [], calls = []; const sn = window.__sn;
          for (let T = 1500; T <= 14000; T += 100) { window.__envPin(T); const c0 = sn.calls, t0 = performance.now(); E.drawBack(x, sc.width, sc.height, T); E.drawMid(x); E.drawFront(x); ms.push([T, +(performance.now() - t0).toFixed(2)]); calls.push(sn.calls - c0); }
          const v = ms.map((a) => a[1]).sort((a, b) => a - b);
          return { n: v.length, p50: v[v.length >> 1], p95: v[Math.floor(v.length * 0.95)], max: v[v.length - 1], worst: ms.slice().sort((a, b) => b[1] - a[1]).slice(0, 3), maxCalls: Math.max.apply(null, calls), nonFinite: sn.nonFinite };
        });
        Object.assign(row, r); row.errs = o.errs.filter((e) => !/404/.test(e)).slice(0, 2); await o.page.close();
      } catch (e) { row.crash = e.message.slice(0, 200); }
      out.rows.push(row); console.log('COST', JSON.stringify(row).slice(0, 420));
    }
  } finally { if (br) await br.close(); H.stopServer(); fs.writeFileSync(__dirname + '/../vv-drawcost.json', JSON.stringify(out, null, 1)); }
})().catch((e) => { console.error('FATAL', e); H.stopServer(); process.exit(1); });
