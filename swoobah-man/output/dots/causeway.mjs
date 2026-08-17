/* HOW LOUD IS THE LIGHT ON THE CAUSEWAY — the dominance statistic that needs
 * no dot detector, no aperture and no attribution.
 *
 * WHY THIS AND NOT THE INK SHARE. "What fraction of the frame's ink do the dots
 * own" has to decide which pixels are the dots', and at the reference's 2.6
 * dots per tile any footprint big enough to hold one bead overlaps its
 * neighbours: the reference's union covers 22.9% of the ROI and ours covers
 * 8.9%, so the two numbers are integrating different amounts of causeway and
 * the comparison flatters whichever board is sparser. That bias is not fixable
 * by choosing a cleverer radius.
 *
 * THE DOTS ARE THE ONLY LIGHT ON THE STONE. So measure THE STONE — every
 * non-warm pixel in the ROI, as a distribution. A delicate trail leaves most of
 * the causeway dark and lifts a little of it a long way; a pegboard lifts a
 * large share of it. No pixel has to be assigned to anything.
 *
 * SAME MASK ON BOTH: `masks()` from the pre-registered instrument, imported.
 *
 *   node causeway.mjs ROI-A.png ROI-B.png ...
 */
import { masks } from '../tilemock2/metric.mjs';
import { openPage, loadPixels, median, quant } from '../tilemock2/lib2.mjs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const files = process.argv.slice(2);
if (!files.length) { console.log('usage: node causeway.mjs <roi.png> ...'); process.exit(1); }

const { browser, page } = await openPage();
const rows = [];
for (const f of files) {
  const img = await loadPixels(page, f.includes('/') || f.includes('\\') ? f : join(HERE, f));
  const M = masks(img);
  const n = img.w * img.h;
  const s = [];
  for (let i = 0; i < n; i++) if (!M.warm[i]) s.push(M.Y[i]);
  s.sort((a, b) => a - b);
  const d1 = quant(s, 0.1), med = median(s), d9 = quant(s, 0.9);
  const p99 = quant(s, 0.99), p999 = quant(s, 0.999);
  /* THE LIT FRACTION, keyed off each image's OWN dark baseline so a darker
   * board is not scored as a quieter one for being darker. */
  const base = quant(s, 0.25);
  const lit = (k) => s.filter((v) => v > base * k).length / s.length;
  rows.push({ f: basename(f), n: s.length, stone: s.length / n, d1, med, d9, p99, p999,
              base, l4: lit(4), l8: lit(8), l16: lit(16) });
}
await browser.close();

const f = (v, d = 4) => (Number.isFinite(v) ? v.toFixed(d) : ' n/a');
console.log('\n  THE CAUSEWAY — every non-warm pixel in the ROI, as a distribution');
console.log('  ' + '-'.repeat(94));
console.log('  ' + 'ROI'.padEnd(26) + 'stone%'.padStart(8) + 'd1'.padStart(9) + 'med'.padStart(9) +
            'd9'.padStart(9) + 'p99'.padStart(9) + 'p99.9'.padStart(9) +
            '  >4x'.padStart(9) + '  >8x'.padStart(9) + ' >16x'.padStart(9));
for (const r of rows) {
  console.log('  ' + r.f.replace('.png', '').padEnd(26) +
    (100 * r.stone).toFixed(1).padStart(8) +
    f(r.d1, 4).padStart(9) + f(r.med, 4).padStart(9) + f(r.d9, 4).padStart(9) +
    f(r.p99, 4).padStart(9) + f(r.p999, 4).padStart(9) +
    (100 * r.l4).toFixed(2).padStart(8) + '%' +
    (100 * r.l8).toFixed(2).padStart(8) + '%' +
    (100 * r.l16).toFixed(2).padStart(8) + '%');
}
console.log('\n  d1/med/d9/p99 are linear luminance of STONE only · >Nx is the share of stone');
console.log('  above N times that image\'s own 25th-percentile stone value.');
