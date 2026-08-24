/* Tim asked whether the export carries his LAVA edits too, or only the route
 * and dots. It carries everything -- but "it should" is not an answer, so this
 * diffs the new paste against the previous one layer by layer and prints what
 * actually moved. Then it re-derives every check from the rows rather than
 * trusting the numbers the editor wrote next to them.
 *
 *   node _qa-xl-boarddiff.mjs <new.json> [old.json]
 */
import { readFileSync } from 'node:fs';

const NEW = process.argv[2];
const OLD = process.argv[3] || 'characterpacman/route-xl-tim-57x29.json';
const a = JSON.parse(readFileSync(OLD, 'utf8'));
const b = JSON.parse(readFileSync(NEW, 'utf8'));

function diffRows(name, ra, rb) {
  if (!ra || !rb) { console.log(`  ${name}: one side missing`); return 0; }
  if (ra.length !== rb.length) { console.log(`  ${name}: row count ${ra.length} -> ${rb.length}`); return -1; }
  let n = 0;
  const where = [];
  for (let j = 0; j < ra.length; j++)
    for (let i = 0; i < Math.max(ra[j].length, rb[j].length); i++)
      if ((ra[j][i] || ' ') !== (rb[j][i] || ' ')) { n++; if (where.length < 12) where.push(`(${i},${j}) ${ra[j][i]}->${rb[j][i]}`); }
  console.log(`  ${name.padEnd(11)} ${n === 0 ? 'IDENTICAL' : n + ' squares changed'}` +
              (where.length ? '   ' + where.join('  ') + (n > 12 ? '  ...' : '') : ''));
  return n;
}

console.log(`DIFF  ${OLD}  ->  ${NEW}\n`);
console.log('LAYER BY LAYER');
diffRows('lava', a.grid_rows, b.grid_rows);
diffRows('route', a.route_rows, b.route_rows);
diffRows('dots', a.dot_rows, b.dot_rows);
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
console.log(`  ghost house ${same(a.ghost_house, b.ghost_house) ? 'IDENTICAL' : 'CHANGED'}` +
            `   tunnels ${same(a.tunnel_cells, b.tunnel_cells) ? 'IDENTICAL' : 'CHANGED'}` +
            `   gate ${(b.gate || []).length ? (b.gate.length + ' cells') : 'STILL EMPTY'}` +
            `   spawn ${b.spawn ? b.spawn : 'STILL EMPTY'}`);

/* ---------------- re-derive every check from the rows ---------------- */
const C = b.movement_grid.cols, R = b.movement_grid.rows;
const LC = b.cols, LR = b.rows;
const lane = (i, j) => i >= 0 && j >= 0 && i < C && j < R && b.route_rows[j][i] === '1';
const dotc = (i, j) => (b.dot_rows[j] || '')[i] || ' ';
const lavaOf = (i, j) => [Math.min(LC - 1, Math.floor((i + 0.5) / C * LC)),
                          Math.min(LR - 1, Math.floor((j + 0.5) / R * LR))];
const house = new Set(b.ghost_house_cells.map((p) => p.join(',')));

let lanes = 0, dots = 0, pow = 0, onLava = 0, inHouse = 0, offRoute = 0, bare = 0, dbl = 0, deadEnds = 0;
let start = -1;
for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
  const L = lane(i, j), d = dotc(i, j);
  if (L) { lanes++; if (start < 0) start = j * C + i; }
  if (d === 'o') dots++; else if (d === 'O') pow++;
  if (d !== ' ') {
    if (!L) offRoute++;
    const w = lavaOf(i, j);
    if (b.grid_rows[w[1]][w[0]] === '0') onLava++;
    if (house.has(w.join(','))) inHouse++;
  }
  if (L && d === ' ') bare++;
  if (L) {
    const deg = (lane(i - 1, j) ? 1 : 0) + (lane(i + 1, j) ? 1 : 0) + (lane(i, j - 1) ? 1 : 0) + (lane(i, j + 1) ? 1 : 0);
    if (deg <= 1) deadEnds++;
    const w2 = lavaOf(i, j);
    if (b.grid_rows[w2[1]][w2[0]] === '0') { /* counted below */ }
  }
  if (lane(i, j) && lane(i + 1, j) && lane(i, j + 1) && lane(i + 1, j + 1)) dbl++;
}
let lanesOnLava = 0;
for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
  if (!lane(i, j)) continue;
  const w = lavaOf(i, j);
  if (b.grid_rows[w[1]][w[0]] === '0') lanesOnLava++;
}
/* connectivity of the route */
const seen = new Uint8Array(C * R);
let reach = 0;
if (start >= 0) {
  const st = [start]; seen[start] = 1; reach = 1;
  while (st.length) {
    const k = st.pop(), i = k % C, j = (k - i) / C;
    [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].forEach(([x, y]) => {
      if (!lane(x, y)) return;
      const m = y * C + x;
      if (!seen[m]) { seen[m] = 1; reach++; st.push(m); }
    });
  }
}
let stranded = 0;
for (let j = 0; j < R; j++) for (let i = 0; i < C; i++)
  if (dotc(i, j) !== ' ' && !seen[j * C + i]) stranded++;

const rep = (name, mine, theirs) => {
  const agree = mine === theirs;
  console.log(`  ${agree ? ' ' : '!'} ${name.padEnd(26)} ${String(mine).padStart(5)}` +
              (agree ? '' : `   (the file says ${theirs})`));
};
console.log('\nRE-DERIVED FROM THE ROWS  (! = disagrees with the file)');
rep('lane squares', lanes, b.checks.lane_squares);
rep('dots', dots, b.counts.dots);
rep('power pellets', pow, b.counts.power);
rep('dots off the route', offRoute, b.checks.dots_off_the_route);
rep('pellets on lava', onLava, b.checks.pellets_on_wall);
rep('pellets in the house', inHouse, b.checks.pellets_in_house);
rep('lane squares with no dot', bare, b.checks.lane_squares_with_no_dot);
rep('two lanes side by side', dbl, b.checks.two_lanes_side_by_side);
rep('lane dead ends', deadEnds, b.checks.lane_dead_ends);
rep('lanes on lava', lanesOnLava, b.checks.lanes_on_lava);
rep('pellets cut off', stranded, b.checks.stranded_pellets);
console.log(`    route connected            ${reach === lanes ? 'yes' : 'NO, ' + (lanes - reach) + ' cut off'}`);

/* the undotted lanes, and the dead ends, located */
const bareAt = [], deadAt = [];
for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
  if (lane(i, j) && dotc(i, j) === ' ') bareAt.push(`(${i},${j})`);
  if (lane(i, j)) {
    const deg = (lane(i - 1, j) ? 1 : 0) + (lane(i + 1, j) ? 1 : 0) + (lane(i, j - 1) ? 1 : 0) + (lane(i, j + 1) ? 1 : 0);
    if (deg <= 1) deadAt.push(`(${i},${j})`);
  }
}
console.log('\n  lane squares with no dot:  ' + (bareAt.join(' ') || 'none'));
console.log('  lane dead ends:            ' + (deadAt.join(' ') || 'none'));

/* the metric that is now measuring the wrong thing */
const perLava = {};
let shared = 0;
for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
  if (dotc(i, j) === ' ') continue;
  const k = lavaOf(i, j).join(',');
  if (perLava[k]) shared++; else perLava[k] = 1;
}
console.log(`\n  "pellets sharing a square" = ${shared}. This counts pellets landing in the same`);
console.log(`  LAVA cell, and the movement grid is ${(C / LC).toFixed(2)}x finer than the lava grid, so it is`);
console.log('  arithmetic, not a defect. Two pellets can never share a MOVEMENT square.');

const gap = b.dot_pattern ? (1740 / C) : 0;
console.log(`\n  ${dots + pow} pellets over ${lanes} lane squares; one square is ${(1740 / C).toFixed(0)} x ${(1140 / R).toFixed(0)} px,`);
console.log(`  so dots sit about ${gap.toFixed(0)} px apart along a corridor that is 96 px wide.`);
console.log('  The original Pac-Man board carries 240 dots + 4 power pellets.');
