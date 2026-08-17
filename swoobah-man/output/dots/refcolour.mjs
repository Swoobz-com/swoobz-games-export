/* WHAT COLOUR IS A COAL — sampled off the reference, at radius, instead of
 * picked out of the air. The gradient stops for `dotBead` are authored from
 * this table, so the bead cools outward the way the reference's own does.
 *
 *   node refcolour.mjs [roi.png ...]
 */
import { masks, cc, edt } from '../tilemock2/metric.mjs';
import { openPage, loadPixels, median, hsv, lumB } from '../tilemock2/lib2.mjs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const files = process.argv.slice(2);
if (!files.length) files.push('ROI-REFERENCE.png');

const { browser, page } = await openPage();
for (const fn of files) {
  const img = await loadPixels(page, join(HERE, fn));
  const w = img.w, h = img.h, n = w * h;
  const M = masks(img);
  const { lab, sizes } = cc(M.dot, w, h);
  const dPool = edt(M.pool, w, h);
  const acc = new Map();
  for (let i = 0; i < n; i++) {
    if (!M.dot[i] || sizes[lab[i]] < 6) continue;
    let a = acc.get(lab[i]);
    if (!a) { a = { sx: 0, sy: 0, n: 0 }; acc.set(lab[i], a); }
    a.sx += i % w; a.sy += (i / w) | 0; a.n++;
  }
  const dots = [];
  for (const a of acc.values()) {
    const cx = a.sx / a.n, cy = a.sy / a.n;
    if (cx < 30 || cy < 30 || cx > w - 30 || cy > h - 30) continue;
    if (dPool[(cy | 0) * w + (cx | 0)] < 5) continue;
    dots.push([cx, cy]);
  }
  /* THE PEAK IS PER DOT, so the radial bands are read in units of the dot's own
   * brightness rather than of the field's — a faint coal and a bright one have
   * the same SHAPE and that is the thing being sampled. */
  const bands = [[0, 1.5], [1.5, 3], [3, 4.5], [4.5, 6], [6, 8], [8, 11], [11, 15]];
  console.log(`\n  ${basename(fn)}  —  ${dots.length} dots`);
  console.log('  ' + 'band px'.padEnd(10) + 'hex'.padEnd(10) + 'Ylin'.padStart(8) +
              'sat'.padStart(8) + 'hue'.padStart(7) + '   Y / peak');
  const peakY = [];
  for (const [cx, cy] of dots) {
    let s = 0, k = 0;
    for (let y = Math.floor(cy - 1.5); y <= Math.ceil(cy + 1.5); y++)
      for (let x = Math.floor(cx - 1.5); x <= Math.ceil(cx + 1.5); x++) {
        if (Math.hypot(x - cx, y - cy) > 1.5 || x < 0 || y < 0 || x >= w || y >= h) continue;
        s += M.Y[y * w + x]; k++;
      }
    peakY.push(k ? s / k : 0);
  }
  const pk = median(peakY);
  for (const [r0, r1] of bands) {
    const R = [], G = [], B = [], Ys = [];
    for (const [cx, cy] of dots) {
      for (let y = Math.floor(cy - r1); y <= Math.ceil(cy + r1); y++)
        for (let x = Math.floor(cx - r1); x <= Math.ceil(cx + r1); x++) {
          const d = Math.hypot(x - cx, y - cy);
          if (d < r0 || d >= r1 || x < 0 || y < 0 || x >= w || y >= h) continue;
          const o = (y * w + x) * 4;
          R.push(img.d[o]); G.push(img.d[o + 1]); B.push(img.d[o + 2]); Ys.push(M.Y[y * w + x]);
        }
    }
    if (!R.length) continue;
    const r = Math.round(median(R)), g = Math.round(median(G)), b = Math.round(median(B));
    const t = hsv(r, g, b), Y = median(Ys);
    console.log('  ' + `${r0}-${r1}`.padEnd(10) +
      ('#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')).padEnd(10) +
      Y.toFixed(4).padStart(8) + t.s.toFixed(3).padStart(8) + t.h.toFixed(0).padStart(7) +
      '   ' + (Y / pk).toFixed(3));
  }
  console.log(`  median peak Ylin ${pk.toFixed(4)}   ·   hue of the core ${hsv(255, 219, 141).h.toFixed(0)} for scale`);
}
await browser.close();
