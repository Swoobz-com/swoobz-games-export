/* pair.mjs — compose labelled side-by-side PNGs for a human to LOOK at.
 *
 *   node output/depthgrade/pair.mjs OUT.png <scale> "label|file.png" ["label|file.png" ...]
 *
 * No measurement happens here and none may: this file exists so that a number
 * is never the only evidence for a picture. It reads finished PNGs, box-downs
 * them in linear light through the repo's own boxDown, and lays them out.
 * `crop` form:  "label|file.png|x0,y0,w,h"  takes a region BEFORE the scale.
 */
import { openPage, loadPixels, savePixels, boxDown, nnUp, blank, blit, label, crop } from '../tilemock2/lib2.mjs';

const [OUT, SCALE, ...SPECS] = process.argv.slice(2);
if (!OUT || !SPECS.length) { console.log('usage: node pair.mjs OUT.png <scale> "label|file[|x0,y0,w,h]" ...'); process.exit(2); }
const s = Number(SCALE) || 1;

const { browser, page } = await openPage();
try {
  const panels = [];
  for (const spec of SPECS) {
    const [txt, file, box] = spec.split('|');
    let img = await loadPixels(page, file);
    if (box) { const [x0, y0, w, h] = box.split(',').map(Number); img = crop(img, x0, y0, w, h); }
    /* scale > 1 box-downs in linear light; scale < 1 NEAREST-NEIGHBOURS up, so a
     * magnified crop shows the pixels that are there and never invents one. */
    if (s > 1) img = boxDown(img, s);
    else if (s < 1) img = nnUp(img, Math.round(1 / s));
    panels.push({ txt, img });
  }
  const gap = 10, top = 22;
  const W = panels.reduce((a, p) => a + p.img.w, 0) + gap * (panels.length + 1);
  const H = Math.max(...panels.map((p) => p.img.h)) + top + gap;
  const c = blank(W, H, [10, 8, 11]);
  let x = gap;
  for (const p of panels) { blit(c, p.img, x, top); label(c, p.txt, x, 6); x += p.img.w + gap; }
  await savePixels(page, OUT, c);
  console.log(`-> ${OUT}  ${c.w}x${c.h}  (${panels.map((p) => p.txt).join(' | ')})`);
} finally { await browser.close().catch(() => {}); }
