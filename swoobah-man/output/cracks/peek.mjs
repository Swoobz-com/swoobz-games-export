/* peek.mjs — LOOK AT THE REFERENCE BEFORE MEASURING IT.
 *
 * House law: open the reference yourself, do not trust prose about it (a whole
 * pass was once spent extruding lava into standing blocks because nobody
 * looked). This script only crops and magnifies. It measures nothing and it
 * writes nothing outside output/cracks/.
 *
 *   node output/cracks/peek.mjs
 */
import { launch, grabRef, savePng } from '../pitch/grab.mjs';
import { crop, nnUp, blank, blit, label } from '../tilemock2/lib2.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

/* six windows chosen by hand off the whole-picture view: two on thick stone
 * mass far from lava, two on a causeway between two pools, one on the outer
 * apron, one on the cave wall (outside the board, for shape reference). */
const WINDOWS = [
  { name: 'A-apron-bottom-left', x: 120, y: 560, w: 200, h: 130 },
  { name: 'B-thickmass-centre', x: 430, y: 400, w: 200, h: 130 },
  { name: 'C-causeway-mid', x: 560, y: 300, w: 200, h: 130 },
  { name: 'D-topright-block', x: 830, y: 120, w: 200, h: 130 },
  { name: 'E-cavewall-left', x: 10, y: 120, w: 200, h: 130 },
  { name: 'F-nearrow-bottom', x: 520, y: 590, w: 200, h: 130 },
];

let browser = null;
try {
  browser = await launch();
  const page = await browser.newPage();
  await page.goto('about:blank');
  const ref = await grabRef(page);
  console.log('reference', ref.w, 'x', ref.h);

  const K = 3;
  const cols = 2, rows = 3, cw = 200 * K, chh = 130 * K, pad = 8;
  const sheet = blank(cols * cw + (cols + 1) * pad, rows * chh + (rows + 1) * pad, [10, 8, 10]);
  WINDOWS.forEach((wnd, i) => {
    const c = crop(ref, wnd.x, wnd.y, wnd.w, wnd.h);
    const up = nnUp(c, K);
    const cx = (i % cols), cy = (i / cols) | 0;
    blit(sheet, up, pad + cx * (cw + pad), pad + cy * (chh + pad));
    console.log(`${i}: ${wnd.name} at ${wnd.x},${wnd.y}`);
  });
  await savePng(page, join(HERE, 'PEEK-REF-SHEET.png'), sheet);

  /* A COORDINATE GRID OVER THE BOARD QUAD. The eye-control windows have to be
   * picked off the picture at coordinates that are actually inside the ROI, and
   * picking them by memory put one of them 76% outside it and the next one on
   * open lava. So the grid is drawn, and the picks are read off it. */
  {
    const g = { w: ref.w, h: ref.h, d: new Uint8ClampedArray(ref.d) };
    const Q = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };
    const set = (x, y, rgb) => {
      if (x < 0 || y < 0 || x >= g.w || y >= g.h) return;
      const o = (y * g.w + x) * 4; g.d[o] = rgb[0]; g.d[o + 1] = rgb[1]; g.d[o + 2] = rgb[2];
    };
    for (let y = Q.yTop + Q.inset; y <= Q.yBot - Q.inset; y++) {
      const t = (y - Q.yTop) / (Q.yBot - Q.yTop);
      const xl = Math.ceil(Q.xTopL + (Q.xBotL - Q.xTopL) * t + Q.inset);
      const xr = Math.floor(Q.xTopR + (Q.xBotR - Q.xTopR) * t - Q.inset);
      set(xl, y, [0, 255, 255]); set(xr, y, [0, 255, 255]);
      if (y % 50 === 0) for (let x = xl; x <= xr; x++) if (x % 4 < 2) set(x, y, [0, 255, 255]);
    }
    for (let x = 0; x < g.w; x += 50)
      for (let y = Q.yTop; y <= Q.yBot; y++) if (y % 4 < 2) set(x, y, [255, 255, 0]);
    for (let x = 0; x < g.w; x += 100)
      for (let y = Q.yTop + Q.inset; y < Q.yBot; y += 50) label(g, `${x} ${y}`, x + 2, y + 2, [255, 255, 255]);
    await savePng(page, join(HERE, 'PEEK-REF-GRID.png'), g);
    console.log('wrote PEEK-REF-GRID.png');
  }

  /* one very tight window for crack width by eye */
  await savePng(page, join(HERE, 'PEEK-REF-TIGHT.png'), nnUp(crop(ref, 600, 400, 120, 90), 6));
  await savePng(page, join(HERE, 'PEEK-REF-APRON.png'), nnUp(crop(ref, 150, 590, 120, 90), 6));
  console.log('wrote PEEK-REF-SHEET.png PEEK-REF-TIGHT.png PEEK-REF-APRON.png');
} finally {
  if (browser) await browser.close();
}
