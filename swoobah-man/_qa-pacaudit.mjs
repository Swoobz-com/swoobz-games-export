/* PACAUDIT — re-derive every claim about a generated board from its LAYOUT
 * alone, never from the generator's own counters.
 *
 * A generator that reports its own invariants is marking its own homework: the
 * first version of `gen-pac.mjs` reported 0 dead ends, 238 junctions and
 * connected — all true — while producing a uniform field of horizontal bars and
 * 85 uncounted 2x2 courts. Every number was green and the picture was wrong.
 * So this reads the finished strings and counts from scratch.
 *
 * Usage: node _qa-pacaudit.mjs [W] [H]
 */
import { makePac } from './output/ruin/gen-pac.mjs';

const W = Number(process.argv[2] || 25), H = Number(process.argv[3] || 50);
const B = makePac(W, H);
const L = B.LAYOUT;
const TUN = B.TUNNEL_ROWS;

const open = (c, r) => r >= 0 && r < H && c >= 0 && c < W && L[r][c] !== '#';
/* tunnel rows WRAP — a mouth's missing neighbour is the far side of the board */
const nbrs = (c, r) => {
  const o = [];
  if (open(c, r - 1)) o.push([c, r - 1]);
  if (open(c, r + 1)) o.push([c, r + 1]);
  const wrap = TUN.includes(r);
  const l = c - 1 < 0 ? (wrap ? W - 1 : -1) : c - 1;
  const rr = c + 1 >= W ? (wrap ? 0 : -1) : c + 1;
  if (l >= 0 && open(l, r)) o.push([l, r]);
  if (rr >= 0 && open(rr, r)) o.push([rr, r]);
  return o;
};

let dots = 0, openN = 0, dead = [], junc = 0, courts = 0, asym = 0;
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
  const ch = L[r][c];
  if (L[r][c] !== L[r][W - 1 - c]) asym++;
  if (ch === '#') continue;
  openN++;
  if (ch === '.' || ch === 'o') dots++;
  const d = nbrs(c, r).length;
  if (d < 2) dead.push(`${c},${r}(deg ${d})`);
  if (d >= 3) junc++;
  if (open(c + 1, r) && open(c, r + 1) && open(c + 1, r + 1)) courts++;
}

/* connectivity, from a flood fill of the real strings */
let start = null;
for (let r = 0; r < H && !start; r++) for (let c = 0; c < W; c++) if (open(c, r)) { start = [c, r]; break; }
const seen = new Set([start[1] * W + start[0]]);
const st = [start];
while (st.length) {
  const [c, r] = st.pop();
  for (const [nc, nr] of nbrs(c, r)) {
    const k = nr * W + nc;
    if (!seen.has(k)) { seen.add(k); st.push([nc, nr]); }
  }
}

/* island census by flood fill over WALL, excluding the perimeter ring */
const wseen = new Set(), areas = [];
for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) {
  if (L[r][c] !== '#' || wseen.has(r * W + c)) continue;
  let n = 0; const s2 = [[c, r]]; wseen.add(r * W + c);
  while (s2.length) {
    const [x, y] = s2.pop(); n++;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 1 || nx >= W - 1 || ny < 1 || ny >= H - 1) continue;
      if (L[ny][nx] !== '#' || wseen.has(ny * W + nx)) continue;
      wseen.add(ny * W + nx); s2.push([nx, ny]);
    }
  }
  areas.push(n);
}
const hist = new Map();
for (const a of areas) hist.set(a, (hist.get(a) || 0) + 1);
const top = Math.max(...hist.values());

/* determinism: build it again and compare */
const again = makePac(W, H);
const identical = again.LAYOUT.join('|') === L.join('|');

const P = [];
const chk = (ok, name, ev) => { console.log(`  ${ok ? 'PASS ' : 'FAIL '}  ${name}`); console.log(`           ${ev}`); if (!ok) P.push(name); };

console.log();
console.log(`  PACAUDIT — ${W} x ${H}, re-derived from LAYOUT`);
console.log('  ' + '-'.repeat(70));
console.log();
chk(dead.length === 0, 'ZERO DEAD ENDS (every open tile has >= 2 ways out)',
  dead.length ? dead.slice(0, 6).join(' ') : `${openN} open tiles, all degree >= 2, ${junc} junctions`);
chk(seen.size === openN, 'the whole board is ONE connected piece',
  `${seen.size} reachable of ${openN} open`);
chk(asym === 0, 'left-right symmetric', `${asym} asymmetric cells`);
chk(courts === 0, 'no 2x2 block of open floor (corridors stay 1 wide)', `${courts} courts`);
/* TIM ASKED FOR "~505 dots", AND THIS PINNED 505 EXACTLY — stricter than the
 * requirement, which is its own kind of wrong: it turns any legitimate
 * variation into a red gate and invites someone to delete the check rather
 * than think. Narrowing the tunnel mouth from 5 tiles to 4 restores one dot at
 * each end of each of the two tunnel rows — 4 dots, 0.8% — and that is a
 * deliberate decision about tunnel speed, not a defect in the board.
 *
 * RE-MEASURED, NOT DELETED, and not silently widened either: +/-2% is 495-515,
 * which tolerates the mouth (509) and a mouth of 3 (513), and still fails the
 * thing this check is actually for — a generator that quietly produces a board
 * of a different size. The exact figure stays in the message. */
const DOT_LO = Math.round(505 * 0.98), DOT_HI = Math.round(505 * 1.02);
chk(dots >= DOT_LO && dots <= DOT_HI, 'dot count is within 2% of the 505 asked for',
  `${dots} dots (${(100 * dots / (W * H)).toFixed(1)}% of the board) — want ${DOT_LO}..${DOT_HI}`);
chk(top / areas.length <= 0.45, 'island sizes are VARIED, not a lattice',
  `${areas.length} islands, ${hist.size} distinct areas, commonest ${top} = ${(100 * top / areas.length).toFixed(1)}% (ceiling 45%)`);
chk(identical, 'DETERMINISTIC — same (W,H,seed) rebuilds byte-identical', identical ? 'two builds match' : 'DIVERGED');
console.log();
console.log(`  island areas: ${[...hist.entries()].sort((a, b) => a[0] - b[0]).map(([a, n]) => `${a}x${n}`).join(' · ')}`);
console.log();
console.log(P.length ? `  ${P.length} FAILED: ${P.join(' · ')}` : '  ALL GREEN');
console.log();
process.exit(P.length ? 1 : 0);
