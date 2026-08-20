/* peek.mjs — LOOK BEFORE MEASURING. Cuts raw windows of both subjects at 4x so a
 * human (and the author) can see whether a vertical stone face exists at all,
 * and on WHICH side of a pool. Nothing here is a measurement. */
import { join } from 'node:path';
import { loadSubjects, HERE, crop, nnUp, blank, blit, writePng, px } from './dflib.mjs';

const { ref, ours } = loadSubjects();

/* windows chosen by reading the picture, spread over depth and across */
const REFW = [
  [520, 250, 260, 150],   // the big central pool, far edge + near edge
  [250, 110, 260, 150],   // top-left block field (FAR)
  [820, 380, 260, 150],   // right, mid depth
  [150, 470, 260, 150],   // bottom-left (NEAR)
  [600, 520, 260, 150],   // bottom-centre causeway + pools (NEAR)
  [880, 120, 260, 150],   // top-right (FAR)
];
const sheet = blank(4 * 260 * 3 + 40, 4 * 150 * 2 + 30);
REFW.forEach((wdw, i) => {
  const c = nnUp(crop(ref, wdw[0], wdw[1], wdw[2], wdw[3]), 4);
  blit(sheet, c, (i % 3) * (4 * 260 + 10), ((i / 3) | 0) * (4 * 150 + 10));
});
writePng(join(HERE, 'PEEK-REF.png'), sheet);

/* the SAME physical framing on ours is not available (different px/tile), so
 * ours is cut at 2x over a comparable slab of board */
const OURSW = [[330, 500, 520, 300], [180, 1150, 520, 300], [330, 1550, 520, 300]];
const s2 = blank(2 * 520 * 3 + 20, 2 * 300);
OURSW.forEach((wdw, i) => {
  const c = nnUp(crop(ours, wdw[0], wdw[1], wdw[2], wdw[3]), 2);
  blit(s2, c, i * (2 * 520 + 10), 0);
});
writePng(join(HERE, 'PEEK-OURS.png'), s2);
void px;
console.log('wrote PEEK-REF.png PEEK-OURS.png');
