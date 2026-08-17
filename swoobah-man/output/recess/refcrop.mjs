/* Crop + magnify the REFERENCE so its dots, its pool outlines and its lip can be
 * LOOKED AT rather than remembered. Zero credits, Chrome as a codec only. */
import { openPage, loadPixels, savePixels, crop, nnUp } from '../tilemock2/lib2.mjs';
import { REF } from '../tilemock2/lib2.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = dirname(fileURLToPath(import.meta.url));
const { browser, page } = await openPage();
const ref = await loadPixels(page, REF);
console.log('reference', ref.w, 'x', ref.h);

/* the board occupies roughly x 110..1170, y 80..640 in the 1280x720 render */
const cuts = [
  ['DOTS-topbar', 250, 95, 260, 60, 6],      // the dot ring along the top causeway
  ['DOTS-corridor', 380, 330, 260, 70, 6],   // an inner corridor run
  ['POOL-centre', 520, 250, 300, 180, 4],    // the big central pool + its lip
  ['POOL-left', 150, 380, 300, 200, 4],
  ['BORDER-bottom', 300, 560, 380, 90, 5],
];
for (const [nm, x, y, w, h, k] of cuts) {
  await savePixels(page, join(OUT, `REF-${nm}.png`), nnUp(crop(ref, x, y, w, h), k));
  console.log('wrote REF-' + nm);
}
await browser.close();
