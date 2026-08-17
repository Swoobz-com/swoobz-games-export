/* CROP — magnify an arbitrary window of any image with nearest-neighbour, so a
 * pool interior can be JUDGED rather than summarised. No resampling invented:
 * nnUp is an integer replicate.
 *
 *   node crop.mjs <out.png> <k> <src|REF> <x> <y> <w> <h> [<src2> <x2> <y2> <w2> <h2> ...]
 *
 * Multiple windows are laid out left-to-right with a 6 px gutter.
 */
import { openPage, loadPixels, savePixels, nnUp, crop, blank, blit, REF, label } from '../tilemock2/lib2.mjs';

const OUT = process.argv[2];
const K = Number(process.argv[3]);
const rest = process.argv.slice(4);

const { browser, page } = await openPage();
const panels = [];
for (let i = 0; i < rest.length; i += 5) {
  const src = rest[i] === 'REF' ? REF : rest[i];
  const img = await loadPixels(page, src);
  const x = +rest[i + 1], y = +rest[i + 2], w = +rest[i + 3], h = +rest[i + 4];
  panels.push({ img: nnUp(crop(img, x, y, w, h), K), tag: `${rest[i].split(/[\\/]/).pop()} ${x} ${y}` });
}
const GUT = 6, TOP = 14;
const W = panels.reduce((s, p) => s + p.img.w, 0) + GUT * (panels.length + 1);
const H = Math.max(...panels.map((p) => p.img.h)) + GUT * 2 + TOP;
const out = blank(W, H, [10, 8, 12]);
let cx = GUT;
for (const p of panels) {
  label(out, p.tag.slice(0, 46), cx, 3, [200, 190, 200]);
  blit(out, p.img, cx, GUT + TOP);
  cx += p.img.w + GUT;
}
await savePixels(page, OUT, out);
await browser.close();
console.log(`wrote ${OUT}  ${W}x${H}`);
