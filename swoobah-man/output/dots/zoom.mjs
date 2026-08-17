/* LOOK AT THE DOTS. Six-times nearest-neighbour on a run of the reference's
 * dots and a run of ours, at the SAME 50 px/tile, so the bead itself can be
 * seen rather than inferred from a statistic.
 *
 *   node zoom.mjs [tag]        (reads ROI-<tag>-dotson.png + ROI-REFERENCE.png)
 */
import { openPage, loadPixels, savePixels, crop, nnUp, blank, blit, label }
  from '../tilemock2/lib2.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const TAG = process.argv[2] || 'BASE';
const { browser, page } = await openPage();
const ref = await loadPixels(page, join(HERE, 'ROI-REFERENCE.png'));
const brd = await loadPixels(page, join(HERE, `ROI-${TAG}-dotson.png`));

/* 150 x 110 px = 3 x 2.2 tiles, at 6x */
const CW = 150, CH = 110, K = 6;
const cuts = [
  ['REFERENCE  a dot run', ref, 20, 130],
  ['REFERENCE  a corner', ref, 300, 40],
  [`${TAG}  a dot run`, brd, 40, 250],
  [`${TAG}  a corner`, brd, 330, 120],
];
const sheet = blank(CW * K * 2 + 30, CH * K * 2 + 60, [14, 10, 14]);
for (let i = 0; i < cuts.length; i++) {
  const [nm, img, x, y] = cuts[i];
  const px = 10 + (i % 2) * (CW * K + 10);
  const py = 24 + ((i / 2) | 0) * (CH * K + 26);
  blit(sheet, nnUp(crop(img, x, y, CW, CH), K), px, py);
  label(sheet, nm.toUpperCase(), px + 2, py - 16);
}
await savePixels(page, join(HERE, `ZOOM6X-${TAG}.png`), sheet);
await browser.close();
console.log(`wrote ZOOM6X-${TAG}.png`);
