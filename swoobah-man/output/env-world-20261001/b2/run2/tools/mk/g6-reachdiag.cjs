/* B2 run 2 diagnostic for the reach probe: phone, zone 1 manifest 404, camera (24,2), pin 7000; each zone-2 opt toggled ALONE: changed px outside zone 2's reach rect,
 * their max level and bbox; plus an all-on vs all-on control (same pin twice). Output ../../g6-reachdiag.json */
const L = require('./vlib.cjs');
const Z1_404 = { 'assets/env-world/zone1/manifest.json': { status: 404, body: '', type: 'application/json' } };
(async () => { let b; const out = {};
  try { await L.startServer(); b = await L.launch(process.env.CPU === '1' ? ['--disable-gpu', '--disable-gpu-compositing', '--disable-accelerated-2d-canvas'] : []);
    const { page } = await L.open(b, 'phone', '?env=new', 'v7', { routes: Z1_404 }); await L.settle(page, 'phone');
    const [c, r] = (process.env.CAM || '24,2').split(',').map(Number);
    await page.evaluate((c, r) => { const P = window.SwoobahXLPlay; P.__setManual(true); P.__ghostsVisible(false); P.__placeAt(c, r); window.pinDrift(1234); }, c, r); await L.sleep(3000); await page.evaluate(() => window.pinDrift(1234)); await L.sleep(300);
    const rr = await page.evaluate(() => { const v = window.SwoobahBoardXL.view, z = window.SwoobahEnvWorld.census().zones.find(q => q.id === 'zone2'); const R = z.reachPx, B = z.box; return [v.x + (B[0] - R) * v.scale - 2, v.y + (B[1] - R) * v.scale - 2, v.x + (B[2] + R) * v.scale + 2, v.y + (B[3] + R) * v.scale + 2]; });
    out.reachRect = rr; const T = +(process.env.PIN || 7000);
    const W = await b.newPage(); await page.bringToFront();
    const cmp = (u1, u2) => W.evaluate(async (u1, u2, rr) => { const dec = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
      const a = await dec(u1), bb = await dec(u2); let n = 0, mx = 0, bx = null, hist = {}; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { if (x >= rr[0] && x < rr[2] && y >= rr[1] && y < rr[3]) continue; const i = (y * a.w + x) * 4; const d = Math.max(Math.abs(a.d[i] - bb.d[i]), Math.abs(a.d[i + 1] - bb.d[i + 1]), Math.abs(a.d[i + 2] - bb.d[i + 2]));
        if (d) { n++; mx = Math.max(mx, d); hist[d] = (hist[d] || 0) + 1; bx = bx ? [Math.min(bx[0], x), Math.min(bx[1], y), Math.max(bx[2], x), Math.max(bx[3], y)] : [x, y, x, y]; } } return { outsidePx: n, max: mx, bbox: bx, hist }; }, u1, u2, rr);
    const shot = async () => { await page.bringToFront(); return L.pinShot(page, T); };
    const base = await shot(); out.control = await cmp(base, await shot()); console.log('control', JSON.stringify(out.control));
    for (const k of ['flow', 'halo', 'flash', 'bubbles', 'events', 'stones', 'plants', 'steam', 'patches', 'capGlow', 'oldAmbience']) {
      await page.evaluate((k) => window.SwoobahEnvWorld.setOpt(k, false), k); const u = await shot(); await page.evaluate((k) => window.SwoobahEnvWorld.setOpt(k, true), k);
      out[k] = await cmp(base, u); console.log(k, JSON.stringify(out[k]).slice(0, 300)); }
    L.writeJson('g6-reachdiag' + (process.env.OUTTAG || '') + '.json', out);
  } finally { if (b) await b.close(); L.stopServer(); } })().catch((e) => { console.error(e); process.exit(1); });
