/* THE REFERENCE AND THE BOARD, AT THE SAME SCALE — the only comparison worth
 * looking at. The reference is 50 px per tile and is NOT resampled; the board is
 * rendered at the device width that puts a mid-board cell at exactly 50 px.
 * Neither picture is scaled to flatter the other.
 *
 *   node sidebyside.mjs            (reads MEASURE-ROI-*.png written by measure.mjs)
 */
import { openPage, loadPixels, savePixels, crop, blank, blit, label, nnUp, REF } from '../tilemock2/lib2.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const { browser, page } = await openPage();

const ref = await loadPixels(page, REF);
const ours = await loadPixels(page, join(HERE, 'MEASURE-ROI-nodots.png'));
const oursD = await loadPixels(page, join(HERE, 'MEASURE-ROI-treatment.png'));

const S = 700;
const refCrop = crop(ref, 330, 120, S, S >= ref.h - 120 ? ref.h - 120 : S);
const sheet = blank(S * 2 + 30, S + 34, [14, 10, 14]);
blit(sheet, refCrop, 10, 24);
blit(sheet, oursD, S + 20, 24);
label(sheet, 'REFERENCE  MAP NEW.JPG  50 PX/TILE', 12, 6);
label(sheet, 'SWOOBAH MAN  THE RECESS  SAME 50 PX/TILE', S + 22, 6);
await savePixels(page, join(HERE, 'SIDE-BY-SIDE.png'), sheet);

/* and a 3x detail of each, so the cobbles and the lip can be seen */
const dz = 230;
const d1 = nnUp(crop(refCrop, 60, 60, dz, dz), 3);
const d2 = nnUp(crop(ours, 60, 60, dz, dz), 3);
const det = blank(dz * 6 + 30, dz * 3 + 34, [14, 10, 14]);
blit(det, d1, 10, 24);
blit(det, d2, dz * 3 + 20, 24);
label(det, 'REFERENCE  3X', 12, 6);
label(det, 'THE RECESS  3X  DOTS OFF', dz * 3 + 22, 6);
await savePixels(page, join(HERE, 'SIDE-BY-SIDE-3X.png'), det);
await browser.close();
console.log('wrote SIDE-BY-SIDE.png and SIDE-BY-SIDE-3X.png');
