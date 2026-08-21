/* refprov.mjs — WHERE 0.220 COMES FROM, re-derived from the code that produced
 * it rather than from prose. PREREG B3 requires the output to STATE which
 * quantity 0.220 is; this file finds out.
 *
 * Two candidate ancestors are in the tree:
 *   output/tilemock/refprofile.mjs:24     const ROI = [110, 80, 1060, 560];
 *                                :119     "lava coverage inside ROI: 22.0%"
 *                                         -> the WARM mask, isLavaPx, NO pool
 *                                            filter, and ROI read as (x,y,W,H)
 *   output/recess/reftarget.mjs:15        ROI = {x:110,y:80,w:1060-110,h:560-80}
 *                                         -> the same numbers read as
 *                                            (x0,y0,x1,y1), plus a >400 px
 *                                            component filter ("pool lava")
 * They are not the same box and not the same mask. Printed side by side.
 *
 *   node refprov.mjs
 */
import { openPage, loadPixels, isLavaPx, REF } from '../tilemock2/lib2.mjs';
import { cc } from '../tilemock2/metric.mjs';

const { browser, page } = await openPage();
const img = await loadPixels(page, REF);
await browser.close();

const W = img.w, H = img.h, N = W * H;
const warm = new Uint8Array(N);
for (let i = 0; i < N; i++) {
  const o = i * 4;
  warm[i] = isLavaPx(img.d[o], img.d[o + 1], img.d[o + 2]) ? 1 : 0;
}
const { lab, sizes } = cc(warm, W, H);
const pool = new Uint8Array(N);
for (let i = 0; i < N; i++) if (warm[i] && sizes[lab[i]] > 400) pool[i] = 1;

function box(x0, y0, x1, y1, tag) {
  let tot = 0, nw = 0, np = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * W + x; tot++; nw += warm[i]; np += pool[i];
  }
  console.log(`${tag.padEnd(46)} px ${String(tot).padStart(7)}   warm ${(100 * nw / tot).toFixed(2)}%   pool ${(100 * np / tot).toFixed(2)}%`);
}

console.log(`REFERENCE ${W}x${H}  (${REF})`);
console.log('');
box(110, 80, 110 + 1060, 80 + 560, 'refprofile.mjs ROI as (x,y,W,H) 110,80,1060,560');
box(110, 80, 1060, 560, 'reftarget.mjs  ROI as (x0,y0,x1,y1)');
console.log('');
console.log('THE PUBLISHED NUMBERS THIS IS BEING MATCHED AGAINST');
console.log('  output/tilemock/REF-PROFILE.txt:1    "lava coverage inside ROI: 22.0%"');
console.log('  output/tilemock2/MEASUREMENT.txt:6   "[reference pool 22.8%, warm 25.6%]"');
console.log('  HANDOFF.md:1135                      "reference lava area | 22.0% of the board"');
