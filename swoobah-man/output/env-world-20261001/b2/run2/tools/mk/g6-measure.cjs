/* B2 run 2, gate 6 measurements + gate 4 memory census. Parts by argv: mem lantern reach throttle. ENGINE env = engine file override (default: WT as served).
 * mem:      env census MiB, desktop + phone, zone 2 404 vs zones 1+2; phone lazy caches with the camera at zone 1 (49,9) -> zone 2 (24,2) -> back.
 * lantern:  arm S = B.lanternAlpha stubbed to the board's mean while the env is unreduced (expect ONE warning after > LANTERN_PENDING_WARN_MS, none after,
 *           and the page keeps painting); control N = normal page; control R = stub + prefers-reduced-motion (expect none).
 * reach:    phone, zone 1 manifest 404 (only zone 2 draws), zone 2's effects on vs off (setOpt, old ambience kept; env new vs old differs full-frame through the lantern clock) in ONE page at cameras (13,2) (24,2) (41,1), pins 0..30000 step 400:
 *           bbox of every new-vs-old diff vs zone 2's reach rect -> slack per side in canvas px and plate px.
 * throttle: phone, CDP CPU 4x + Slow 4G (562.5 ms, 180000 B/s down, 84375 B/s up), engine with an in-memory progress() hook; 3 loads; longest progress gap.
 * Output ../../g6-<part>.json */
const L = require('./vlib.cjs'); const fs = require('fs');
const parts = process.argv.slice(2); const ENG = fs.readFileSync(process.env.ENGINE || (L.WT + '/js/envworld.js'), 'utf8');
const Z2_404 = { 'assets/env-world/zone2/manifest.json': { status: 404, body: '', type: 'application/json' } };
const Z1_404 = { 'assets/env-world/zone1/manifest.json': { status: 404, body: '', type: 'application/json' } };
const cen = (page) => page.evaluate(() => { const c = window.SwoobahEnvWorld.census(), v = window.SwoobahBoardXL.view; return { MiB: c.totalMiB, byKindMiB: c.byKindMiB, nSurf: c.surfaces.length, cacheBuilds: c.cacheBuilds, evictions: c.evictions, view: [+v.x.toFixed(1), +v.y.toFixed(1), +v.scale.toFixed(4)], zones: c.zones.map(z => ({ id: z.id, ready: z.ready })) }; });
const place = async (page, c, r) => { await page.evaluate((c, r) => { const P = window.SwoobahXLPlay; P.__setManual(true); P.__ghostsVisible(false); P.__placeAt(c, r); window.pinDrift(1234); }, c, r); await L.sleep(1200); await page.evaluate(() => window.pinDrift(1234)); await L.sleep(400);
  /* the follow camera may still glide after a long move: wait until view.x / view.y hold still for 600 ms (max 20 s) */
  let prev = ''; for (let i = 0; i < 40; i++) { await page.evaluate(() => window.pinDrift(1234)); const v = await page.evaluate(() => { const v = window.SwoobahBoardXL.view; return v.x.toFixed(3) + ',' + v.y.toFixed(3) + ',' + v.scale.toFixed(5); }); if (v === prev) break; prev = v; await L.sleep(600); } };
(async () => {
  let b; try { await L.startServer(); b = await L.launch(process.env.CPU === '1' ? ['--disable-gpu', '--disable-gpu-compositing', '--disable-accelerated-2d-canvas'] : []);
    if (parts.includes('mem')) { const out = {};
      for (const vp of ['desktop', 'phone']) for (const [n, routes] of [['zone1only', Z2_404], ['zone1+2', {}]]) {
        const { page } = await L.open(b, vp, '?env=new', { engine: ENG }, { routes }); await L.settle(page, vp); await L.sleep(1500);
        const R = out[vp + ':' + n] = { start: await cen(page) };
        if (vp === 'phone') { await place(page, 49, 9); R.atZone1 = await cen(page); await place(page, 24, 2); R.atZone2 = await cen(page); await place(page, 49, 9); R.back = await cen(page); await place(page, 24, 2); R.again = await cen(page); }
        console.log('mem', vp, n, JSON.stringify(Object.fromEntries(Object.entries(R).map(([k, v]) => [k, [v.MiB, v.nSurf, v.cacheBuilds, v.evictions]]))));
        await page.close();
      }
      L.writeJson('g6-mem.json', out);
    }
    if (parts.includes('lantern')) { const out = {};
      const STUB = () => { let B0; Object.defineProperty(window, 'SwoobahBoardXL', { configurable: true, get() { return B0; }, set(v) { B0 = v; const mean = (v.LANTERN_BREATH_MIN + v.LANTERN_BREATH_MAX) / 2; v.lanternAlpha = function () { return mean; }; window.__stubbed = true; } }); };
      for (const [n, extra] of [['S_stub_unreduced', { onNewDoc: STUB }], ['N_normal', {}], ['R_stub_reduced', { onNewDoc: STUB, rm: true }]]) {
        const { page, errs } = await L.open(b, 'desktop', '?env=new', { engine: ENG }, extra); const warns = []; const t0 = Date.now();
        page.on('console', (m) => { if (m.type() === 'warn' || m.type() === 'warning') warns.push([Date.now() - t0, m.text().slice(0, 160)]); });
        const shot = () => page.evaluate("document.getElementById('screen').toDataURL('image/png')");
        const rows = []; let prev = await shot();
        for (let i = 0; i < 9; i++) { await L.sleep(3000); const u = await shot(); const c = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { guard: c.lantern.guard, notes: c.notes.filter(s => /lantern/.test(s)), mode: window.__envMode(), stubbed: !!window.__stubbed }; }); rows.push({ s: (Date.now() - t0) / 1000, changed: L.md5(u) !== L.md5(prev), ...c }); prev = u; }
        out[n] = { rows, warns, errs }; console.log('lantern', n, 'warns', warns.length, JSON.stringify(warns.map(w => w[0])), 'last', JSON.stringify(rows[rows.length - 1]), 'framesChanged', rows.filter(r => r.changed).length + '/' + rows.length);
        await page.close();
      }
      L.writeJson('g6-lantern.json', out);
    }
    if (parts.includes('reach')) { const out = { cams: {} };
      const { page } = await L.open(b, 'phone', '?env=new', { engine: ENG }, { routes: Z1_404 }); await L.settle(page, 'phone');
      out.zones = await page.evaluate(() => window.SwoobahEnvWorld.census().zones.map(z => ({ id: z.id, ready: z.ready, box: z.box, reachPx: z.reachPx })));
      const W = await b.newPage(); await page.bringToFront();   /* W in front would park the env page's rAF (quiet() waits on rAF) */
      const bbox = (u1, u2) => W.evaluate(async (u1, u2, mn) => { const dec = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
        const a = await dec(u1), bb = await dec(u2); let bx = null, n = 0, n1 = 0; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = (y * a.w + x) * 4; const dd = Math.max(Math.abs(a.d[i] - bb.d[i]), Math.abs(a.d[i + 1] - bb.d[i + 1]), Math.abs(a.d[i + 2] - bb.d[i + 2])); if (dd === 1) n1++; if (dd >= mn) { n++; bx = bx ? [Math.min(bx[0], x), Math.min(bx[1], y), Math.max(bx[2], x), Math.max(bx[3], y)] : [x, y, x, y]; } } return { n, n1, bx, w: a.w, h: a.h }; }, u1, u2, +(process.env.REACH_MIN || 1));
      for (const [c, r] of [[13, 2], [24, 2], [41, 1]]) {
        await place(page, c, r); const geo = await page.evaluate(() => { const v = window.SwoobahBoardXL.view, z = window.SwoobahEnvWorld.census().zones.find(q => q.id === 'zone2'); const R = z.reachPx, B = z.box;
          return { view: [v.x, v.y, v.scale], reachRect: [v.x + (B[0] - R) * v.scale - 2, v.y + (B[1] - R) * v.scale - 2, v.x + (B[2] + R) * v.scale + 2, v.y + (B[3] + R) * v.scale + 2] }; });
        let U = null, nDiff = 0;
        const OFF = ['flow', 'halo', 'flash', 'bubbles', 'events', 'stones', 'plants', 'steam', 'patches', 'capGlow'];   /* zone 2's own drawing off, the env's old ambience kept: env mode stays 'new' (one page, one camera) */
        const setAll = (v) => page.evaluate((O, v) => O.forEach((k) => window.SwoobahEnvWorld.setOpt(k, v)), OFF, v);
        for (let T = 0; T <= 30000; T += 400) { await setAll(true); const un = await L.pinShot(page, T); await setAll(false); const uo = await L.pinShot(page, T); await setAll(true);
          const d = await bbox(un, uo); geo.n1max = Math.max(geo.n1max || 0, d.n1); if (d.bx) { nDiff++; U = U ? [Math.min(U[0], d.bx[0]), Math.min(U[1], d.bx[1]), Math.max(U[2], d.bx[2]), Math.max(U[3], d.bx[3])] : d.bx.slice(); } geo.frame = [d.w, d.h]; }
        const rr = geo.reachRect, s = geo.view[2]; const clip = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        /* slack per side, only where the reach rect side lies INSIDE the frame (a side off-screen cannot be measured) */
        const side = (name, inFrame, slackCpx) => ({ side: name, measurable: inFrame, slackCanvasPx: inFrame && U ? +slackCpx.toFixed(2) : null, slackPlatePx: inFrame && U ? +(slackCpx / s).toFixed(2) : null });
        const F = geo.frame; const sides = U ? [side('left', rr[0] > 0, U[0] - rr[0]), side('top', rr[1] > 0, U[1] - rr[1]), side('right', rr[2] < F[0], rr[2] - (U[2] + 1)), side('bottom', rr[3] < F[1], rr[3] - (U[3] + 1))] : [];
        out.cams[c + ',' + r] = { ...geo, diffBbox: U, framesWithDiff: nDiff, outside: U ? (U[0] < clip(rr[0], 0, F[0]) - 0.5 || U[1] < clip(rr[1], 0, F[1]) - 0.5 || U[2] + 1 > clip(rr[2], 0, F[0]) + 0.5 || U[3] + 1 > clip(rr[3], 0, F[1]) + 0.5) : false, sides };
        console.log('reach cam', c, r, 'scale', s.toFixed(3), 'diffBbox', JSON.stringify(U), 'reachRect', JSON.stringify(rr.map(v => +v.toFixed(1))), 'outside', out.cams[c + ',' + r].outside, JSON.stringify(sides.map(q => q.side + ':' + q.slackPlatePx)));
      }
      await page.close(); await W.close(); L.writeJson('g6-reach' + (process.env.OUTTAG || '') + '.json', out);
    }
    if (parts.includes('throttle')) { const out = { cond: { cpu: 4, latencyMs: 562.5, down: 180000, up: 84375 }, loads: [] };
      const hook = ENG.replace("var progress = function () { wdCount++; };", "var progress = function () { wdCount++; (root.__progT = root.__progT || []).push(performance.now()); }; root.__progT0 = performance.now();");
      if (hook === ENG) throw new Error('progress hook anchor not found');
      let hook2 = hook; if (process.env.STALL) { hook2 = hook.replace('var LOAD_STALL_MS = 30000;', 'var LOAD_STALL_MS = ' + (+process.env.STALL) + ';'); if (hook2 === hook) throw new Error('stall anchor'); } out.stallMs = +(process.env.STALL || 30000);
      const K = +(process.env.K || 3);
      for (let k = 0; k < K; k++) {
        const pre = async (page) => { page.setDefaultNavigationTimeout(0); page.setDefaultTimeout(0); const c = await page.target().createCDPSession(); await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, latency: 562.5, downloadThroughput: 180000, uploadThroughput: 84375 }); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 }); };
        const t0 = Date.now(); const { page, errs, reqs } = await L.open(b, 'phone', '?env=new', { engine: hook2 }, { preGoto: pre, early: true });
        const tLoad = Date.now() - t0;
        await page.waitForFunction('window.SwoobahEnvWorld && (window.SwoobahEnvWorld.census().ready || window.SwoobahEnvWorld.census().failed)', { timeout: 600000, polling: 1000 });
        const r = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); const T = window.__progT || [], t0 = window.__progT0; const g = []; let p = t0; T.forEach(t => { g.push(t - p); p = t; }); let mi = 0; g.forEach((v, i) => { if (v > g[mi]) mi = i; });
          return { ready: c.ready, failed: c.failed, loadMs: c.loadMs, zones: c.zones.map(z => z.id + ':' + z.ready), nProgress: T.length, spanMs: T.length ? +(T[T.length - 1] - t0).toFixed(0) : null, maxGapMs: +(g[mi] || 0).toFixed(0), maxGapIndex: mi, top5: g.slice().sort((a, b) => b - a).slice(0, 5).map(v => +v.toFixed(0)), notes: c.notes, prog: T.map(t => +(t - t0).toFixed(0)), t0: +t0.toFixed(0),
          res: performance.getEntriesByType('resource').filter(e => /env-world|board-plate/.test(e.name)).map(e => [e.name.replace(/^.*?(assets\/env-world\/|characterpacman\/)/, ''), +e.startTime.toFixed(0), +e.responseEnd.toFixed(0), e.transferSize || e.encodedBodySize]), nRes: performance.getEntriesByType('resource').length }; });
        out.loads.push({ ...r, pageLoadMs: tLoad, wallToReadyMs: Date.now() - t0, nReq: reqs.length, errs: errs.filter(e => !/favicon/.test(e)) });
        console.log('throttle', k, JSON.stringify(out.loads[k]).slice(0, 600)); await page.close();
      }
      L.writeJson('g6-throttle' + (process.env.OUTTAG || '') + '.json', out);
    }
  } finally { if (b) await b.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
