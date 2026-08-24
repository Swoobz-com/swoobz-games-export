/* Tim's hand-drawn route at 57x29. Locate the two things the panel only counts:
 * where the 4 double-ups are, and where the 6 dead ends are. A count tells you
 * to go looking; a coordinate tells you where.
 *
 * Also answers the dot question. The lattice pattern ("every nth column AND
 * every nth row") CANNOT work on a route made of lines: a horizontal lane at
 * row r only gets pellets when r happens to satisfy the row rule, so most rows
 * get none at all -- which is why his 4/6 pattern produced zero dots. Spacing
 * has to be measured ALONG the path, so that is computed here too.
 */
import { readFileSync } from 'node:fs';

const M = JSON.parse(readFileSync('characterpacman/route-xl-tim-57x29.json', 'utf8'));
const C = M.movement_grid.cols, R = M.movement_grid.rows;
const RR = M.route_rows;
const lane = (i, j) => i >= 0 && j >= 0 && i < C && j < R && RR[j][i] === '1';

let lanes = 0;
for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) if (lane(i, j)) lanes++;
console.log(`route ${C}x${R}   ${lanes} lane squares`);
console.log(`one square on the 1740x1140 flat board = ${(1740 / C).toFixed(1)} x ${(1140 / R).toFixed(1)} px` +
            `   (the painted corridor is 96 px, so a lane is ${(96 / (1740 / C)).toFixed(1)} squares of it)`);

/* ---- the 4 double-ups ---- */
const dbl = [];
for (let j = 0; j < R - 1; j++) for (let i = 0; i < C - 1; i++)
  if (lane(i, j) && lane(i + 1, j) && lane(i, j + 1) && lane(i + 1, j + 1)) dbl.push([i, j]);
console.log(`\nTWO LANES SIDE BY SIDE: ${dbl.length}`);
dbl.forEach((p) => console.log(`  a 2x2 block with its top-left at (${p[0]},${p[1]})`));

/* ---- the 6 dead ends ---- */
const deg = (i, j) => (lane(i - 1, j) ? 1 : 0) + (lane(i + 1, j) ? 1 : 0) +
                      (lane(i, j - 1) ? 1 : 0) + (lane(i, j + 1) ? 1 : 0);
const dead = [];
for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) if (lane(i, j) && deg(i, j) <= 1) dead.push([i, j, deg(i, j)]);
console.log(`\nLANE DEAD ENDS: ${dead.length}`);
dead.forEach((p) => console.log(`  (${p[0]},${p[1]})  ${p[2]} neighbour${p[2] === 1 ? '' : 's'}`));

/* ---- junctions, for a sense of the maze's shape ---- */
let junc = 0, straight = 0, corner = 0;
for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
  if (!lane(i, j)) continue;
  const d = deg(i, j);
  if (d >= 3) junc++;
  else if (d === 2) {
    if ((lane(i - 1, j) && lane(i + 1, j)) || (lane(i, j - 1) && lane(i, j + 1))) straight++;
    else corner++;
  }
}
console.log(`\nshape: ${junc} junctions, ${corner} corners, ${straight} straight runs, ${dead.length} dead ends`);

/* ---- dot spacing measured ALONG the path ---- */
let start = null;
for (let j = 0; j < R && !start; j++) for (let i = 0; i < C; i++) if (lane(i, j)) { start = [i, j]; break; }
const dist = new Int32Array(C * R).fill(-1);
dist[start[1] * C + start[0]] = 0;
const q = [start];
for (let h = 0; h < q.length; h++) {
  const [i, j] = q[h], d = dist[j * C + i];
  [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].forEach(([x, y]) => {
    if (!lane(x, y) || dist[y * C + x] >= 0) return;
    dist[y * C + x] = d + 1;
    q.push([x, y]);
  });
}
const reached = q.length;
console.log(`\nreachable from (${start}): ${reached} of ${lanes}` + (reached === lanes ? '  (one piece)' : '  *** SPLIT ***'));

console.log('\nDOTS SPACED ALONG THE PATH  (every Nth square, BFS distance -- not a lattice)');
console.log('  N   dots   gap in px   how it reads');
for (const N of [1, 2, 3, 4, 5]) {
  let n = 0;
  for (let k = 0; k < C * R; k++) if (dist[k] >= 0 && dist[k] % N === 0) n++;
  const gap = N * (1740 / C);
  const note = Math.abs(gap - 96) < 20 ? '  <- one corridor apart, the classic look'
             : gap < 45 ? '  dense, reads as a dotted line' : '';
  console.log(`  ${N}   ${String(n).padStart(4)}   ${gap.toFixed(0).padStart(6)}${note}`);
}
console.log('\n  for comparison, the original Pac-Man board carries 240 dots + 4 power pellets.');
