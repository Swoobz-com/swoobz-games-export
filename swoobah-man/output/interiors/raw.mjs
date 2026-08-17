/* RAW — a bare crop, no labels, no gutters, so an instrument that walks to the
 * image border cannot pick up the contact sheet's own furniture as "stone".
 *   node raw.mjs <out.png> <src|REF> <x> <y> <w> <h>
 */
import { openPage, loadPixels, savePixels, crop, REF } from '../tilemock2/lib2.mjs';
const [OUT, SRC, X, Y, W, H] = process.argv.slice(2);
const { browser, page } = await openPage();
const img = await loadPixels(page, SRC === 'REF' ? REF : SRC);
await savePixels(page, OUT, crop(img, +X, +Y, +W, +H));
await browser.close();
console.log(`wrote ${OUT}  ${W}x${H}`);
