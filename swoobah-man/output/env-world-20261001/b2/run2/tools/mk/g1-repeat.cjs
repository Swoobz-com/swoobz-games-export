/* B2 run 2, gate 1 follow-up: is a 1-level diff outside zone 2's reach real or load noise? Arms N1..Nk (zone2 404) and B1..Bk (zone 2 present), desktop,
 * pins from argv (default the outlier pins). Every pin x arm: full-frame md5 + diff vs N1 outside the zone-2 reach rect. Output ../../g1-repeat-<vp>.json */
const L = require('./vlib.cjs');
const vp = process.env.VP || 'desktop'; const K = +(process.env.K || 3);
const PINS = (process.argv[2] || '2872,4200,24382,7000,12000').split(',').map(Number);
const Z2_404 = { 'assets/env-world/zone2/manifest.json': { status: 404, body: '', type: 'application/json' } };
const CAM = () => { window.__camfix = () => window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 2140.9202954040074, fy: 397.31898388886714 }); window.__camfix(); window.pinDrift(1234); };
(async () => {
  let b; const out = { vp, pins: PINS, arms: {} };
  try {
    await L.startServer(); b = await L.launch(process.env.CPU === '1' ? ['--disable-gpu', '--disable-gpu-compositing', '--disable-accelerated-2d-canvas'] : []); const C = await L.comparator(b); const F = {}; let ex = null; out.cpu = process.env.CPU === '1';
    const arms = []; for (let i = 1; i <= K; i++) { arms.push(['N' + i, { routes: Z2_404 }]); arms.push(['B' + i, {}]); }
    for (const [name, extra] of arms) {
      const { page } = await L.open(b, vp, '?env=new', process.env.ENGINE ? { engine: require('fs').readFileSync(process.env.ENGINE, 'utf8') } : 'v7', extra); await L.settle(page, vp); if (vp === 'phone') await page.evaluate(CAM); await L.sleep(300);
      if (process.env.OPTS) await page.evaluate((o) => o.split(',').forEach((kv) => { const [k, v] = kv.split('='); window.SwoobahEnvWorld.setOpt(k, v !== '0'); }), process.env.OPTS);
      if (!ex && name[0] === 'B') ex = await page.evaluate(() => { const v = window.SwoobahBoardXL.view, z = window.SwoobahEnvWorld.census().zones.find(q => q.id === 'zone2'); const r = z.reachPx, b = z.box;
        return [Math.floor(v.x + (b[0] - r) * v.scale - 2), Math.floor(v.y + (b[1] - r) * v.scale - 2), Math.ceil(v.x + (b[2] + r) * v.scale + 2) + 1, Math.ceil(v.y + (b[3] + r) * v.scale + 2) + 1]; });
      F[name] = [];
      for (const pass of [1, 2]) for (const T of PINS) { if (vp === 'phone') await page.evaluate(() => window.__camfix()); const u = await L.pinShot(page, T); if (pass === 2) F[name].push(u); }
      await page.close(); console.log('arm', name, 'done');
    }
    const W = await b.newPage(); const cnt = async (u1, u2) => {
      if (L.md5(u1) === L.md5(u2)) return [0, 0, null];
      return W.evaluate(async (u1, u2, ex) => { const dec = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
        const a = await dec(u1), bb = await dec(u2); let n = 0, mx = 0, bx = null;
        for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { if (x >= ex[0] && x < ex[2] && y >= ex[1] && y < ex[3]) continue; const i = (y * a.w + x) * 4; const d = Math.max(Math.abs(a.d[i] - bb.d[i]), Math.abs(a.d[i + 1] - bb.d[i + 1]), Math.abs(a.d[i + 2] - bb.d[i + 2]));
          if (d) { n++; if (d > mx) mx = d; bx = bx ? [Math.min(bx[0], x), Math.min(bx[1], y), Math.max(bx[2], x), Math.max(bx[3], y)] : [x, y, x, y]; } }
        return [n, mx, bx]; }, u1, u2, ex);
    };
    out.exRect = ex; out.table = {};
    for (let p = 0; p < PINS.length; p++) { const row = {}; for (const [name] of arms) row[name] = await cnt(F.N1[p], F[name][p]); out.table[PINS[p]] = row; console.log('T', PINS[p], JSON.stringify(row)); }
    out.opts = process.env.OPTS || null; L.writeJson('g1-repeat-' + vp + (process.env.OUTTAG || '') + '.json', out);
  } finally { if (b) await b.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
