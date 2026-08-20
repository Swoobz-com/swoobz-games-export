/* peek2.mjs — the second LOOK, at 8x, at three places where the geometry says a
 * camera-facing face must be if the reference has one at all. */
import { join } from 'node:path';
import { loadSubjects, HERE, crop, nnUp, blank, blit, writePng } from './dflib.mjs';
const { ref } = loadSubjects();
const W = [
  [545, 240, 215, 115],   // central pool, its FAR (upper) shore = a south face if any
  [600, 425, 215, 115],   // the long bottom causeway's north side
  [880, 150, 215, 115],   // far right, small blocks
];
const sheet = blank(8 * 215, 8 * 115 * 3 + 20);
W.forEach((w, i) => blit(sheet, nnUp(crop(ref, w[0], w[1], w[2], w[3]), 8), 0, i * (8 * 115 + 10)));
writePng(join(HERE, 'PEEK-REF-8X.png'), sheet);
console.log('wrote PEEK-REF-8X.png');
