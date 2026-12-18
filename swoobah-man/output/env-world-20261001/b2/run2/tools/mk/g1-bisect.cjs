/* gate-1 follow-up: which env channel carries zone 2's 1-level effect outside its reach? For each opt X switched off (both arms), N (zone2 404) vs B (zone 2) at the outlier pins,
 * diff outside zone 2's reach rect. VP env, PINS argv. Output ../../g1-bisect-<vp>.json */
const L = require('./vlib.cjs'); const vp = process.env.VP || 'desktop'; const PINS = (process.argv[2] || '4200,24382').split(',').map(Number);
const OPTS = ['', 'halo', 'flow', 'steam', 'stones', 'patches', 'plants', 'capGlow', 'flash', 'bubbles', 'events', 'oldAmbience'];
const Z2_404 = { 'assets/env-world/zone2/manifest.json': { status: 404, body: '', type: 'application/json' } };
const CAM = () => { window.__camfix = () => window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 2140.9202954040074, fy: 397.31898388886714 }); window.__camfix(); window.pinDrift(1234); };
(async () => { let b; const out = { vp, pins: PINS, rows: {} };
  try { await L.startServer(); b = await L.launch(); const W = await b.newPage();
    const shots = async (extra, opt) => { const { page } = await L.open(b, vp, '?env=new', 'v7', extra); await L.settle(page, vp); if (vp === 'phone') await page.evaluate(CAM); await L.sleep(300);
      if (opt) await page.evaluate((o) => window.SwoobahEnvWorld.setOpt(o, false), opt);
      const ex = await page.evaluate(() => { const v = window.SwoobahBoardXL.view, z = window.SwoobahEnvWorld.census().zones.find(q => q.id === 'zone2'); const r = z.reachPx === null ? 57 : z.reachPx, bb = z.box || [860, 0, 1790, 420];
        return [Math.floor(v.x + (bb[0] - r) * v.scale - 2), Math.floor(v.y + (bb[1] - r) * v.scale - 2), Math.ceil(v.x + (bb[2] + r) * v.scale + 2) + 1, Math.ceil(v.y + (bb[3] + r) * v.scale + 2) + 1]; });
      const f = []; for (const pass of [1, 2]) for (const T of PINS) { if (vp === 'phone') await page.evaluate(() => window.__camfix()); const u = await L.pinShot(page, T); if (pass === 2) f.push(u); }
      await page.close(); return { f, ex }; };
    const cnt = (u1, u2, ex) => L.md5(u1) === L.md5(u2) ? Promise.resolve([0, 0, null]) : W.evaluate(async (u1, u2, ex) => { const dec = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
      const a = await dec(u1), bb = await dec(u2); let n = 0, mx = 0, bx = null; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { if (x >= ex[0] && x < ex[2] && y >= ex[1] && y < ex[3]) continue; const i = (y * a.w + x) * 4; const d = Math.max(Math.abs(a.d[i] - bb.d[i]), Math.abs(a.d[i + 1] - bb.d[i + 1]), Math.abs(a.d[i + 2] - bb.d[i + 2]));
        if (d) { n++; if (d > mx) mx = d; bx = bx ? [Math.min(bx[0], x), Math.min(bx[1], y), Math.max(bx[2], x), Math.max(bx[3], y)] : [x, y, x, y]; } } return [n, mx, bx]; }, u1, u2, ex);
    for (const opt of OPTS) { const n = await shots({ routes: Z2_404 }, opt), bb = await shots({}, opt); const row = []; for (let i = 0; i < PINS.length; i++) row.push(await cnt(n.f[i], bb.f[i], bb.ex)); out.rows[opt || 'all-on'] = row; console.log(opt || 'all-on', JSON.stringify(row)); }
    L.writeJson('g1-bisect-' + vp + '.json', out);
  } finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
