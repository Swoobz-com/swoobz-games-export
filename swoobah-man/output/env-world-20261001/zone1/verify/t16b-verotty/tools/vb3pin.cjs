/* t16 verotty: B3 still-band map without camera drift: env pinned 0..4 s in 100 ms steps (drift + play pinned), per-pixel max change in the bank ROI. */
const L = require('./vlib.cjs'); const path = require('path');
(async () => {
  const b = await L.launch(); const res = {};
  try {
    for (const vp of ['desktop', 'phone']) {
      const o = await L.openPage(b, vp, '?env=new'); const page = o.page; await L.install(page); await L.freezePlay(page, vp);
      await page.evaluate(() => window.SwoobahEnvWorld.setOpt('events', false));
      const r = await page.evaluate(async () => {
        const V = window.__vt, c = document.getElementById('screen'), W = c.width, R = V.rect({ x: 1860, y: 575, w: 370, h: 185 });
        const raf = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        const mx = new Float32Array(R.w * R.h); let first = null, last = null;
        for (let t = 20000; t <= 24000; t += 100) { window.__envPin(t); await raf(); const d = V.full(); const cur = new Uint8ClampedArray(R.w * R.h * 4);
          for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) { const i = ((R.y + y) * W + R.x + x) * 4, j = (y * R.w + x) * 4; cur[j] = d[i]; cur[j + 1] = d[i + 1]; cur[j + 2] = d[i + 2]; cur[j + 3] = 255; }
          if (!first) first = cur; else for (let p = 0; p < R.w * R.h; p++) { const j = p * 4; const dd = Math.max(Math.abs(cur[j] - first[j]), Math.abs(cur[j + 1] - first[j + 1]), Math.abs(cur[j + 2] - first[j + 2])); if (dd > mx[p]) mx[p] = dd; } last = cur; }
        const o1 = document.createElement('canvas'); o1.width = R.w; o1.height = R.h; o1.getContext('2d').putImageData(new ImageData(first, R.w, R.h), 0, 0);
        const heat = new Uint8ClampedArray(R.w * R.h * 4); let moving = 0;
        for (let p = 0; p < R.w * R.h; p++) { const g = (first[p * 4] + first[p * 4 + 1] + first[p * 4 + 2]) / 3 * 0.45, h = Math.min(255, mx[p] * 10); if (mx[p] > 3) moving++; heat[p * 4] = Math.max(g, h); heat[p * 4 + 1] = Math.max(g * 0.9, h * 0.55); heat[p * 4 + 2] = g * 0.9; heat[p * 4 + 3] = 255; }
        const o2 = document.createElement('canvas'); o2.width = R.w; o2.height = R.h; o2.getContext('2d').putImageData(new ImageData(heat, R.w, R.h), 0, 0);
        window.__envPin(null);
        return { R, still: o1.toDataURL('image/png'), heat: o2.toDataURL('image/png'), movingShare: +(moving / (R.w * R.h)).toFixed(3) };
      });
      L.fs.writeFileSync(path.join(__dirname, '..', 'look', 'b3-pinned-' + vp + '-frame.png'), Buffer.from(r.still.split(',')[1], 'base64'));
      L.fs.writeFileSync(path.join(__dirname, '..', 'look', 'b3-pinned-' + vp + '-maxchange-4s.png'), Buffer.from(r.heat.split(',')[1], 'base64'));
      res[vp] = { R: r.R, movingShare: r.movingShare }; console.log(vp, JSON.stringify(res[vp])); await page.close();
    }
  } finally { await b.close(); }
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
