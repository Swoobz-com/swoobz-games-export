/* crop.mjs — LOOK at the reference before writing any detector.
 * House law (1): open the reference yourself; do not trust prose about it.
 * Pure IO. Reads map new.jpg, writes upscaled crops so a human/model can SEE
 * the dot lattice the detector is going to be pointed at.
 *
 * usage: node crop.mjs
 */
import { openPage, loadPixels, savePixels, REF } from '../tilemock2/lib2.mjs';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });

/** nearest-neighbour crop+zoom so individual pixels stay honest */
function cropZoom(img, x0, y0, w, h, z) {
  const W = w * z, H = h * z;
  const d = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) {
    const sy = y0 + Math.floor(y / z);
    for (let x = 0; x < W; x++) {
      const sx = x0 + Math.floor(x / z);
      const si = (sy * img.w + sx) * 4, di = (y * W + x) * 4;
      d[di] = img.d[si]; d[di + 1] = img.d[si + 1]; d[di + 2] = img.d[si + 2]; d[di + 3] = 255;
    }
  }
  return { w: W, h: H, d };
}

const { browser, page } = await openPage();
try {
  const ref = await loadPixels(page, REF);
  console.log(`REF ${ref.w} x ${ref.h}`);

  const jobs = [
    // name,            x0,   y0,   w,   h,  zoom
    ['A-topleft',       200,   60, 320, 200, 3],   // far edge, top-left corner of the ring
    ['B-botleft',        60,  470, 320, 220, 3],   // near edge, bottom-left corner of the ring
    ['C-leftcol',        50,   60, 260, 620, 2],   // the WHOLE left border column, far -> near
    ['D-rightcol',      980,   60, 280, 620, 2],   // the whole right border column
    ['E-botrow',        100,  560, 560, 120, 2],   // the near horizontal dot row
    ['F-toprow',        260,   70, 560, 100, 2],   // the far horizontal dot row
    ['G-fullboard',      40,   40,1200, 640, 1],   // the board with its surroundings cut away
  ];
  for (const [name, x0, y0, w, h, z] of jobs) {
    const c = cropZoom(ref, x0, y0, Math.min(w, ref.w - x0), Math.min(h, ref.h - y0), z);
    await savePixels(page, join(HERE, `CROP-${name}.png`), c);
    console.log(`  wrote CROP-${name}.png  src(${x0},${y0}) ${w}x${h} @${z}x`);
  }
} finally {
  await browser.close();
}
