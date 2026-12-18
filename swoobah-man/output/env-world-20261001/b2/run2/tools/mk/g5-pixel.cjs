/* B2 run 2, gate 5 pixel proofs: lane cuts of P04 / P02 / P05 and the B07 polygon cut, on the REAL engine. ENGINE env = engine override.
 * (a) innerAlpha (the flow's own mask, engine API) at EVERY plate px whose centre lies in a lane quad of the move grid inside each zone-2 pool mask rect: max must be 0;
 *     the lane cells counted per pool. Same for every plate px inside the B07 polygon (P02).
 * (b) rendered: flow on vs off at 6 pins; canvas px whose centre lies in a lane quad shrunk by 1 canvas px (anti-alias of the quad edge excluded), inside zone 2's box:
 *     count of px that differ (must be 0); same for the B07 polygon shrunk by 1 canvas px; control = a ring 12..30 plate px outside the B07 polygon inside P02's mask
 *     (must differ, i.e. the flow runs around the slab). Desktop, and phone with the camera at (24,2) and (41,1). Output ../../g5-pixel.json */
const L = require('./vlib.cjs'); const fs = require('fs');
const ENG = process.env.ENGINE ? { engine: fs.readFileSync(process.env.ENGINE, 'utf8') } : 'v7';
const PINS = [1000, 4000, 9000, 15000, 22000, 29000];
(async () => { let b; const out = { a: null, b: {} };
  try { await L.startServer(); b = await L.launch(process.env.CPU === '1' ? ['--disable-gpu', '--disable-gpu-compositing', '--disable-accelerated-2d-canvas'] : []);
    for (const [vp, cam] of [['desktop', null], ['phone', [24, 2]], ['phone', [41, 1]]]) {
      const { page, errs } = await L.open(b, vp, '?env=new', ENG, {}); await L.settle(page, vp);
      if (cam) { await page.evaluate((c) => { window.SwoobahXLPlay.__placeAt(c[0], c[1]); window.pinDrift(1234); }, cam); await L.sleep(3000); await page.evaluate(() => window.pinDrift(1234)); await L.sleep(300); await L.pinShot(page, 500); }
      if (!out.a) out.a = await page.evaluate(() => {
        const B = window.SwoobahBoardXL, E = window.SwoobahEnvWorld, v = B.view, M = B.MOVE; const tp = (i, j) => { const p = B.moveToCanvas(i, j); return [(p[0] - v.x) / v.scale, (p[1] - v.y) / v.scale]; };
        const inQ = (q, x, y) => { let s = 0; for (let k = 0; k < 4; k++) { const a = q[k], c = q[(k + 1) % 4]; const cr = (c[0] - a[0]) * (y - a[1]) - (c[1] - a[1]) * (x - a[0]); if (cr !== 0) { if (s === 0) s = Math.sign(cr); else if (Math.sign(cr) !== s) return false; } } return true; };
        const pools = { P04: [989, 241, 295, 122], P02: [1331, 234, 109, 118], P05: [1512, 239, 281, 123] }; const res = {};
        for (const id in pools) { const [ox, oy, w, h] = pools[id]; let cells = 0, px = 0, nz = 0, mx = 0;
          for (let r = 0; r < M.rows; r++) for (let c = 0; c < M.cols; c++) { if (!B.laneAt(c, r)) continue; const q = [tp(c, r), tp(c + 1, r), tp(c + 1, r + 1), tp(c, r + 1)];
            const x0 = Math.floor(Math.min(...q.map(p => p[0]))), x1 = Math.ceil(Math.max(...q.map(p => p[0]))), y0 = Math.floor(Math.min(...q.map(p => p[1]))), y1 = Math.ceil(Math.max(...q.map(p => p[1])));
            if (x1 < ox || y1 < oy || x0 >= ox + w || y0 >= oy + h) continue; let hit = 0;
            for (let y = Math.max(y0, oy); y <= Math.min(y1, oy + h - 1); y++) for (let x = Math.max(x0, ox); x <= Math.min(x1, ox + w - 1); x++) { if (!inQ(q, x + 0.5, y + 0.5)) continue; const a = E.innerAlpha(id, x, y, 'zone2'); if (a < 0) continue; px++; hit++; if (a > 0) nz++; if (a > mx) mx = a; }
            if (hit) cells++; }
          res[id] = { laneCellsInRect: cells, lanePx: px, innerNonZeroPx: nz, innerMax: mx }; }
        let bpx = 0, bnz = 0, bmx = 0; for (let y = 294; y < 348; y++) for (let x = 1346; x < 1433; x++) { const a = E.innerAlpha('P02', x, y, 'zone2'); if (a < 0) continue; bpx++; if (a > 0) bnz++; if (a > bmx) bmx = a; }
        res.B07poly = { px: bpx, innerNonZeroPx: bnz, innerMax: bmx }; res.notes = E.census().notes.filter(s => /lane cut|exclude|flowExclude|B07|poly/.test(s)); return res; });
      /* rendered masks in canvas px */
      await page.evaluate(() => { const B = window.SwoobahBoardXL, v = B.view, M = B.MOVE, cv = document.getElementById('screen'), W = cv.width, H = cv.height; const z = window.SwoobahEnvWorld.census().zones.find(q => q.id === 'zone2').box;
        const bx = [v.x + z[0] * v.scale, v.y + z[1] * v.scale, v.x + z[2] * v.scale, v.y + z[3] * v.scale]; const lane = new Uint8Array(W * H), poly = new Uint8Array(W * H), ring = new Uint8Array(W * H);
        const g = document.createElement('canvas'); g.width = W; g.height = H; const x = g.getContext('2d', { willReadFrequently: true });
        const draw = (fn) => { x.clearRect(0, 0, W, H); x.fillStyle = '#fff'; x.beginPath(); fn(); x.fill(); return x.getImageData(0, 0, W, H).data; };
        const lanes = draw(() => { for (let r = 0; r < M.rows; r++) for (let c = 0; c < M.cols; c++) { if (!B.laneAt(c, r)) continue; const a = B.moveToCanvas(c, r), b2 = B.moveToCanvas(c + 1, r), d = B.moveToCanvas(c + 1, r + 1), e = B.moveToCanvas(c, r + 1); x.moveTo(a[0], a[1]); x.lineTo(b2[0], b2[1]); x.lineTo(d[0], d[1]); x.lineTo(e[0], e[1]); x.closePath(); } });
        const P = (px, py) => [v.x + px * v.scale, v.y + py * v.scale];
        const pd = draw(() => { const q = [[1346, 294], [1433, 294], [1433, 348], [1346, 348]].map(p => P(p[0], p[1])); x.moveTo(q[0][0], q[0][1]); q.slice(1).forEach(p => x.lineTo(p[0], p[1])); x.closePath(); });
        const rOut = draw(() => { const q = [[1346 - 30, 294 - 30], [1433 + 30, 294 - 30], [1433 + 30, 348 + 30], [1346 - 30, 348 + 30]].map(p => P(p[0], p[1])); x.moveTo(q[0][0], q[0][1]); q.slice(1).forEach(p => x.lineTo(p[0], p[1])); x.closePath(); });
        const rIn = draw(() => { const q = [[1346 - 12, 294 - 12], [1433 + 12, 294 - 12], [1433 + 12, 348 + 12], [1346 - 12, 348 + 12]].map(p => P(p[0], p[1])); x.moveTo(q[0][0], q[0][1]); q.slice(1).forEach(p => x.lineTo(p[0], p[1])); x.closePath(); });
        const full = (d, i) => d[i * 4 + 3] === 255; let nl = 0, np = 0, nr = 0;
        for (let yy = 1; yy < H - 1; yy++) for (let xx = 1; xx < W - 1; xx++) { const i = yy * W + xx; if (xx < bx[0] || xx >= bx[2] || yy < bx[1] || yy >= bx[3]) continue;
          const all = (d) => full(d, i) && full(d, i - 1) && full(d, i + 1) && full(d, i - W) && full(d, i + W);
          if (all(lanes)) { lane[i] = 1; nl++; } if (all(pd)) { poly[i] = 1; np++; } if (full(rOut, i) && !full(rIn, i) && !lanes[i * 4 + 3]) { ring[i] = 1; nr++; } }
        window.__pm = { lane, poly, ring, W, H, n: [nl, np, nr] }; });
      const rows = [];
      for (const T of PINS) {
        await page.evaluate(() => window.SwoobahEnvWorld.setOpt('flow', true)); const on = await L.pinShot(page, T);
        await page.evaluate(() => window.SwoobahEnvWorld.setOpt('flow', false)); const off = await L.pinShot(page, T); await page.evaluate(() => window.SwoobahEnvWorld.setOpt('flow', true));
        rows.push(await page.evaluate(async (u1, u2) => { const dec = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
          const a = await dec(u1), bb = await dec(u2), m = window.__pm; const r = { laneDiff: 0, laneMax: 0, polyDiff: 0, polyMax: 0, ringDiff: 0, ringMax: 0 };
          for (let i = 0; i < m.W * m.H; i++) { if (!m.lane[i] && !m.poly[i] && !m.ring[i]) continue; const d = Math.max(Math.abs(a[i * 4] - bb[i * 4]), Math.abs(a[i * 4 + 1] - bb[i * 4 + 1]), Math.abs(a[i * 4 + 2] - bb[i * 4 + 2]));
            if (m.lane[i] && d) { r.laneDiff++; r.laneMax = Math.max(r.laneMax, d); } if (m.poly[i] && d) { r.polyDiff++; r.polyMax = Math.max(r.polyMax, d); } if (m.ring[i] && d) { r.ringDiff++; r.ringMax = Math.max(r.ringMax, d); } }
          return r; }, on, off));
      }
      const key = vp + (cam ? '@' + cam.join(',') : ''); out.b[key] = { maskPx: await page.evaluate(() => window.__pm.n), rows, errs: errs.filter(e => !/favicon/.test(e)) };
      console.log('pixel', key, 'maskPx lane/poly/ring', JSON.stringify(out.b[key].maskPx), JSON.stringify(rows));
      await page.close();
    }
    console.log('innerAlpha', JSON.stringify(out.a)); L.writeJson('g5-pixel' + (process.env.OUTTAG || '') + '.json', out);
  } finally { if (b) await b.close(); L.stopServer(); } })().catch((e) => { console.error(e); process.exit(1); });
