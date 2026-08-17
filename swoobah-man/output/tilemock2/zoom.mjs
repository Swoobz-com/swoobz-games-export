/* zoom.mjs — matched 3x crops of the reference and the tile at 50 px/tile,
 * so the drawing can be judged at the same scale. Visual only.
 *   node output/tilemock2/zoom.mjs [x y w h]
 */
import { openPage, loadPixels, savePixels, crop, nnUp, blank, blit, label, REF } from './lib2.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const [rx, ry, cw, ch] = (process.argv.slice(2).map(Number).length === 4
  ? process.argv.slice(2).map(Number) : [430, 380, 200, 150]);

const { browser, page } = await openPage();
const ref = await loadPixels(page, REF);
const tile = await loadPixels(page, `${HERE}/TILE-REFSCALE.png`);
const a = nnUp(crop(ref, rx, ry, cw, ch), 3);
const b = nnUp(crop(tile, 40, 30, cw, ch), 3);
const sheet = blank(a.w + b.w + 30, a.h + 34, [12, 9, 12]);
blit(sheet, a, 10, 10);
blit(sheet, b, 20 + a.w, 10);
label(sheet, 'REFERENCE 3X', 10, a.h + 16);
label(sheet, 'TILE 3X SAME SCALE', 20 + a.w, a.h + 16);
await savePixels(page, `${HERE}/ZOOM3X.png`, sheet);
await browser.close();
