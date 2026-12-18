/* verify-r1 in-page frame comparator: classifies each differing px as inBox / inReachNotBox / outside (rects in canvas px), counts d>=1, d>=2 (more than 1 level), max level. */
const L = require('./vlib.cjs');
async function cmpPage(b) {
  const p = await b.newPage();
  await p.evaluate(() => {
    window.dec = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
    const inR = (r, x, y) => r && x >= r[0] && x < r[2] && y >= r[1] && y < r[3];
    window.cmpx = async (u1, u2, boxR, reachR, lvl) => {
      const a = await dec(u1), b = await dec(u2); if (a.w !== b.w || a.h !== b.h) return { sizeMismatch: [a.w, a.h, b.w, b.h] };
      const C = () => ({ n: 0, n2: 0, max: 0, bbox: null }); const o = { box: C(), reachRing: C(), outside: C() };
      const bb = { box: [1e9, 1e9, -1, -1], reachRing: [1e9, 1e9, -1, -1], outside: [1e9, 1e9, -1, -1] };
      for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
        const i = (y * a.w + x) * 4; const d = Math.max(Math.abs(a.d[i] - b.d[i]), Math.abs(a.d[i + 1] - b.d[i + 1]), Math.abs(a.d[i + 2] - b.d[i + 2]), Math.abs(a.d[i + 3] - b.d[i + 3]));
        if (!d) continue;
        const k = inR(boxR, x, y) ? 'box' : (inR(reachR, x, y) ? 'reachRing' : 'outside'); const c = o[k]; c.n++; if (d > 1) c.n2++; if (d > c.max) c.max = d; const q = bb[k]; if (x < q[0]) q[0] = x; if (y < q[1]) q[1] = y; if (x > q[2]) q[2] = x; if (y > q[3]) q[3] = y;
      }
      for (const k of Object.keys(o)) if (o[k].n) o[k].bbox = bb[k];
      o.total = o.box.n + o.reachRing.n + o.outside.n; o.px = a.w * a.h; return o;
    };
  });
  return (a, b, boxR, reachR) => p.evaluate((a, b, boxR, reachR) => window.cmpx(a, b, boxR, reachR), a, b, boxR || null, reachR || null);
}
module.exports = { cmpPage };
