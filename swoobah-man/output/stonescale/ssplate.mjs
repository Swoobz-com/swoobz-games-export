/* ssplate.mjs — THE PLATE THE ROUND IS JUDGED ON.
 *
 * Both subjects at the SAME NUMBER OF CELLS PER PLATE PIXEL, using each one's
 * OWN MEASURED px/cell (ssfit.mjs) — never `PXT = 50`. Every earlier same-scale
 * plate in this project was built on the cited 50, and the cited 50 is wrong by
 * 1.77x to 2.36x depending on depth, so those plates put the two boards at
 * different zooms while calling them matched.
 *
 * ONE CELL IS `CELLPX` PLATE PIXELS ON BOTH SIDES. A ruler of exactly one cell
 * is drawn on each panel so the claim is checkable off the picture itself.
 */
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { load, HERE, writePng, f, QUAD } from './sslib.mjs';

const { oursOff, ref } = load();
const FIT = JSON.parse(readFileSync(join(HERE, 'RULER-FIT.json'), 'utf8'));
const P = oursOff.P;
const quadW = (y) => (QUAD.xTopR - QUAD.xTopL) +
  ((QUAD.xBotR - QUAD.xBotL) - (QUAD.xTopR - QUAD.xTopL)) * (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);

const CELLPX = 150;            // plate pixels per ONE CELL, both panels
const WCELLS = 4.2, HCELLS = 3.0;

/** bilinear resample of a region given as centre + extent IN CELLS */
function panel(img, cx, cy, pxc) {
  const w = Math.round(WCELLS * CELLPX), h = Math.round(HCELLS * CELLPX);
  const out = { w, h, d: new Uint8ClampedArray(w * h * 4) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x - w / 2) / CELLPX * pxc + cx;      // source px
    const v = (y - h / 2) / CELLPX * pxc + cy;
    const xi = Math.min(img.w - 2, Math.max(0, Math.floor(u))), fx = u - xi;
    const yi = Math.min(img.h - 2, Math.max(0, Math.floor(v))), fy = v - yi;
    const o = (y * w + x) * 4;
    for (let c = 0; c < 3; c++) {
      const a = img.d[(yi * img.w + xi) * 4 + c], b = img.d[(yi * img.w + xi + 1) * 4 + c];
      const cc2 = img.d[((yi + 1) * img.w + xi) * 4 + c], dd = img.d[((yi + 1) * img.w + xi + 1) * 4 + c];
      out.d[o + c] = a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + cc2 * (1 - fx) * fy + dd * fx * fy;
    }
    out.d[o + 3] = 255;
  }
  /* the one-cell ruler, bottom-left, 8 px thick */
  for (let y = h - 26; y < h - 18; y++) for (let x = 20; x < 20 + CELLPX; x++) {
    const o = (y * w + x) * 4; out.d[o] = 60; out.d[o + 1] = 255; out.d[o + 2] = 90; out.d[o + 3] = 255;
  }
  return out;
}

/* REFERENCE — a causeway in the NEAR band. y 505 is the horizontal dot
 * causeway PEEK-REF-A was cut from; x 640 is the board's own centre column. */
const refY = 505, refPxc = quadW(refY) / FIT.refN;
const A = panel(ref, 640, refY, refPxc);
/* OURS — mid rows, dots OFF (Tim's standing rule: art judgments are dots-off) */
const oursY = 1000, oursRow = (() => { for (let r = 0; r < P.ROWS; r++) if (oursY >= P.rowsDev[r] && oursY < P.rowsDev[r + 1]) return r; return 25; })();
const oursPxc = P.cellWDev[oursRow];
const B = panel(oursOff, 560, oursY, oursPxc);

const GAP = 14;
const W = A.w + GAP + B.w, H = A.h;
const out = { w: W, h: H, d: new Uint8ClampedArray(W * H * 4) };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const o = (y * W + x) * 4;
  let src = null, sx = 0;
  if (x < A.w) { src = A; sx = x; } else if (x >= A.w + GAP) { src = B; sx = x - A.w - GAP; }
  if (src) { const so = (y * src.w + sx) * 4; out.d[o] = src.d[so]; out.d[o + 1] = src.d[so + 1]; out.d[o + 2] = src.d[so + 2]; }
  out.d[o + 3] = 255;
}
writePng(join(HERE, 'PLATE-TRUESCALE.png'), out);
console.log(`LEFT  REFERENCE  y ${refY}  MEASURED px/cell ${f(refPxc, 2)}   (cited PXT=50 would be ${f(50 / refPxc, 2)}x too big)`);
console.log(`RIGHT OURS       y ${oursY}  row ${oursRow}  EXACT px/cell ${f(oursPxc, 2)} from P.cellWDev`);
console.log(`both panels: ${WCELLS} x ${HCELLS} CELLS at ${CELLPX} plate px per cell; green bar = ONE CELL`);
