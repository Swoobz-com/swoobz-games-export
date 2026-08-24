/* XL BOARD — the flat plate the map EDITOR is drawn on.
 *
 * _qa-xl-rectify.mjs makes a comparison sheet with grid lines, pips and labels
 * burned in. The editor needs the opposite: the board un-projected and nothing
 * else, so the tool can lay its own live grid over it and the user's clicks
 * land on plain paint.
 *
 * The corners are TIM'S TRACED ONES, for the same reason rectify uses them --
 * the free-corner optimiser wanders when there is nothing real to lock onto.
 * Sampling is bilinear; nearest-neighbour makes the pool lips look like stairs
 * and the user would be clicking on an artefact of my resampler.
 */
import { readFileSync } from 'node:fs';
import { loadRaw, writePNG, homography, applyH, COLS, ROWS } from './_xl-lib.mjs';

const OUT = 'output/boardxl/';
const plate = loadRaw('plate');
const seeds = JSON.parse(readFileSync(OUT + 'corner-seeds.json', 'utf8'));

/* Map the GRID rectangle onto the traced quad, so flat pixel (c*CELL, r*CELL)
 * is exactly the corner of grid cell (c,r) -- the editor depends on that. */
const CELL = 60;
const W = COLS * CELL, H = ROWS * CELL;
const Hm = homography([[0, 0], [COLS, 0], [COLS, ROWS], [0, ROWS]],
                      [seeds.tl, seeds.tr, seeds.br, seeds.bl]);

function bilinear(img, x, y, out) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  for (let k = 0; k < 3; k++) out[k] = 0;
  for (let dy = 0; dy < 2; dy++) {
    for (let dx = 0; dx < 2; dx++) {
      const sx = Math.min(img.w - 1, Math.max(0, x0 + dx));
      const sy = Math.min(img.h - 1, Math.max(0, y0 + dy));
      const w = (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy);
      const o = (sy * img.w + sx) * 4;
      out[0] += img.data[o] * w; out[1] += img.data[o + 1] * w; out[2] += img.data[o + 2] * w;
    }
  }
}

const rgba = Buffer.alloc(W * H * 4);
const s = [0, 0, 0];
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const [px_, py_] = applyH(Hm, (x + 0.5) / CELL, (y + 0.5) / CELL);
    bilinear(plate, px_, py_, s);
    const o = (y * W + x) * 4;
    rgba[o] = s[0]; rgba[o + 1] = s[1]; rgba[o + 2] = s[2]; rgba[o + 3] = 255;
  }
}
writePNG(OUT + 'FLAT-plate.png', W, H, rgba);
console.log(`  wrote ${OUT}FLAT-plate.png  ${W}x${H}  (${CELL}px per cell at ${COLS}x${ROWS})`);
console.log(`  corners used: tl ${seeds.tl}  tr ${seeds.tr}  br ${seeds.br}  bl ${seeds.bl}`);
