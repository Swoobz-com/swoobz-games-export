/* look.mjs — the RAW LOOK, and it is a deliverable rather than a scratch file.
 *
 * THE FIRST THING THIS ROUND DID, BEFORE ANY NUMBER, was open the reference and
 * look at it — because this project has already burned a pass on prose about
 * this image that described the inverse of what it shows. This file is that
 * look, reproducible: three unannotated 160x120 windows across the SAME depth
 * bin DROPFACE A5 measured (y 516-611), at 6x nearest-neighbour so no resampler
 * invents an edge.
 *
 * It draws NOTHING on the picture. The annotated companion is MARK-REFERENCE.png,
 * written by facemat.mjs, which paints the pixels the instrument actually
 * classified. Look at this one first and that one second, in that order.
 *
 * Output: LOOK-REF-FACES-6X.png     `node output/facemat/look.mjs`
 */
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSubjects, writePng, crop, nnUp, blank, blit } from '../dropface/dflib.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const { ref } = loadSubjects();

const WINS = [[300, 500], [560, 500], [820, 500]];   // inside the A5 depth bin
const W = 160, H = 120, Z = 6;

const cells = WINS.map(([x, y]) => nnUp(crop(ref, x, y, W, H), Z));
const sheet = blank(cells[0].w, cells.length * (cells[0].h + 8), [10, 8, 12]);
cells.forEach((c, i) => blit(sheet, c, 0, i * (c.h + 8)));
writePng(join(HERE, 'LOOK-REF-FACES-6X.png'), sheet);
console.log('LOOK-REF-FACES-6X.png', sheet.w, 'x', sheet.h, '  windows', JSON.stringify(WINS));
