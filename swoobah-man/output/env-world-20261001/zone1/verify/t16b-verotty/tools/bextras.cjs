/* t16b verotty: in-page extras (lantern ROIs, pose probe, diff clusters, heat and crop images). */
const L = require('./blib.cjs');
async function extras(page) {
  await page.evaluate(() => {
    const V = window.__vt, B = window.SwoobahBoardXL;
    (B.LANTERNS || []).forEach((l, i) => { const g = Math.max(20, l.g || 40); V.ROIS['lant' + i] = { x: Math.round(l.x - g), y: Math.round(l.y - g), w: Math.round(2 * g), h: Math.round(2 * g) }; });
    V.pose = () => {
      const E = window.SwoobahEnvWorld, p = E.poses(), c = E.census().clock;
      const fn = Object.keys(p.stems).filter((k) => k.startsWith('FN1')).map((k) => Math.abs(p.stems[k]));
      const fb = Object.keys(p.stems).filter((k) => k.startsWith('FB')).map((k) => Math.abs(p.stems[k]));
      const cap = Object.keys(p.caps).map((k) => Math.abs(p.caps[k]));
      return { amp: c.amp, mt: +c.mt.toFixed(2), clock: +c.now.toFixed(2), lt: +(c.lt || 0).toFixed(2), lw: +(c.lw || 0).toFixed(4), tw: c.tw, S15dy: p.stones.S15 ? p.stones.S15.dy : null, S15rot: p.stones.S15 ? p.stones.S15.rotDeg : null,
        fnTipMax: Math.max(0, ...fn), fbTipMax: Math.max(0, ...fb), capMax: Math.max(0, ...cap), blocks: c.blocks, reduced: c.reduced };
    };
    V.boxes = (a, b, thr) => {
      const c = document.getElementById('screen'), W = c.width, v = B.view; const pts = [];
      for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); if (d > thr) { const p = i / 4; pts.push([(p % W - v.x) / v.scale, (Math.floor(p / W) - v.y) / v.scale, d]); } }
      const cl = [];
      for (const p of pts) {
        let k = cl.find((q) => Math.abs(q.cx - p[0]) < 80 && Math.abs(q.cy - p[1]) < 80);
        if (!k) { k = { cx: p[0], cy: p[1], n: 0, max: 0, sum: 0, x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; cl.push(k); }
        k.n++; k.sum += p[2]; k.max = Math.max(k.max, p[2]); k.x0 = Math.min(k.x0, p[0]); k.x1 = Math.max(k.x1, p[0]); k.y0 = Math.min(k.y0, p[1]); k.y1 = Math.max(k.y1, p[1]);
      }
      return cl.map((k) => ({ n: k.n, max: k.max, mean: +(k.sum / k.n).toFixed(1), plateBox: [k.x0, k.y0, k.x1, k.y1].map(Math.round) })).sort((x, y) => y.n - x.n);
    };
    const up = (o, scale) => { const o2 = document.createElement('canvas'); o2.width = o.width * scale; o2.height = o.height * scale; const g2 = o2.getContext('2d'); g2.imageSmoothingEnabled = false; g2.drawImage(o, 0, 0, o2.width, o2.height); return o2.toDataURL('image/png'); };
    V.heat = (a, b, r, scale, gain) => {
      const c = document.getElementById('screen'), W = c.width; const R = V.rect(r); const o = document.createElement('canvas'); o.width = R.w; o.height = R.h; const g = o.getContext('2d'); const im = g.createImageData(R.w, R.h);
      for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
        const i = ((R.y + y) * W + R.x + x) * 4, j = (y * R.w + x) * 4; const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); const v = Math.min(255, d * gain);
        im.data[j] = v; im.data[j + 1] = v; im.data[j + 2] = d > 2 ? 255 : v; im.data[j + 3] = 255;
      }
      g.putImageData(im, 0, 0); return up(o, scale);
    };
    V.cropSnap = (name, r, scale) => {
      const c = document.getElementById('screen'), W = c.width; const R = V.rect(r), a = V.snaps[name]; const o = document.createElement('canvas'); o.width = R.w; o.height = R.h; const g = o.getContext('2d'); const im = g.createImageData(R.w, R.h);
      for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) { const i = ((R.y + y) * W + R.x + x) * 4, j = (y * R.w + x) * 4; im.data[j] = a[i]; im.data[j + 1] = a[i + 1]; im.data[j + 2] = a[i + 2]; im.data[j + 3] = 255; }
      g.putImageData(im, 0, 0); return up(o, scale);
    };
  });
}
const pose = (page) => page.evaluate(() => window.__vt.pose());
const boxes = (page, a, b, thr) => page.evaluate((a, b, t) => window.__vt.boxes(window.__vt.snaps[a], window.__vt.snaps[b], t), a, b, thr);
async function saveCropSnap(page, file, name, roi, scale) { const u = await page.evaluate((n, r, s) => window.__vt.cropSnap(n, r, s), name, roi, scale); L.fs.writeFileSync(file, Buffer.from(u.split(',')[1], 'base64')); }
async function saveHeat(page, file, a, b, roi, scale, gain) { const u = await page.evaluate((a, b, r, s, g) => window.__vt.heat(window.__vt.snaps[a], window.__vt.snaps[b], r, s, g), a, b, roi, scale, gain); L.fs.writeFileSync(file, Buffer.from(u.split(',')[1], 'base64')); }
module.exports = Object.assign({}, L, { extras, pose, boxes, saveCropSnap, saveHeat });
