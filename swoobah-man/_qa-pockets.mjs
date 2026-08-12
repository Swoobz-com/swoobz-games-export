/* POCKETS — the dead-end check that neither of the other two can see.
 *
 * There are three widths of trap and each needs its own instrument:
 *
 *   1-wide mouth   maze.js check (b), the degree-1 walk. Complete on a 1-wide
 *                  lattice, blind to anything wider.
 *   1-TILE choke   maze.js check (b2), the region flood added this session.
 *                  Catches a room of ANY width hanging off one tile.
 *   2-TILE mouth   nothing catches it. A 2-wide doorway is a 2-cut: no single
 *                  tile removal disconnects it, so (b2) sees nothing, and no
 *                  tile in it has degree 1, so (b) sees nothing either. This
 *                  file. It is the SHAPE THE RUIN ACTUALLY BUILDS — a room
 *                  entered through one 2-wide gap is the most natural thing to
 *                  draw and the easiest trap to ship.
 *
 * It lives outside maze.js on purpose. Removing every adjacent PAIR costs a
 * flood per pair, which is fine when a layout is authored once and much too
 * slow to run on every page load.
 *
 * READ THE OUTPUT, DO NOT JUST LOOK FOR A PASS. A 2-cut that splits the board
 * into two big halves is a legitimate doorway between two wings, not a defect —
 * the signal is a cut whose SMALLER side is small. So this reports the smaller
 * side of every cut it finds, sorted, and leaves the judgement where it belongs.
 *
 * Usage:  node _qa-pockets.mjs output/ruin/layout-B.mjs
 */
import { pathToFileURL } from 'node:url';

const src = process.argv[2] || 'output/ruin/layout-draft.mjs';
const L = (await import(pathToFileURL(src).href)).default;
const { W, H, LAYOUT, TUNNEL_ROWS, GATE } = L;

const key = (c, r) => r * W + c;
const solid = [];
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
  const ch = LAYOUT[r][c];
  solid[key(c, r)] = ch === '#' || ch === '~';
}
const isTun = (r) => TUNNEL_ROWS.includes(r);
const wrapCol = (c, r) => (!isTun(r) ? c : c < 0 ? W - 1 : c >= W ? 0 : c);
const isWall = (c, r) => {
  if (r < 0 || r >= H) return true;
  if (c < 0 || c >= W) return !isTun(r);
  return solid[key(c, r)];
};
const D = [[0, -1], [-1, 0], [0, 1], [1, 0]];
const nbrs = (c, r) => {
  const o = [];
  for (const [dc, dr] of D) {
    const nc = wrapCol(c + dc, r), nr = r + dr;
    if (nr < 0 || nr >= H || isWall(nc, nr)) continue;
    o.push([nc, nr]);
  }
  return o;
};

const open = [];
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (!isWall(c, r)) open.push([c, r]);
const N = open.length;

/* flood from the GATE, forbidden to enter any tile in `banned` */
const reach = (banned) => {
  const g = key(GATE.col, GATE.row);
  if (banned.has(g)) return -1;                     // cutting the gate itself is not a pocket
  const vis = new Set([g]);
  const st = [[GATE.col, GATE.row]];
  while (st.length) {
    const [c, r] = st.pop();
    for (const [nc, nr] of nbrs(c, r)) {
      const k = key(nc, nr);
      if (banned.has(k) || vis.has(k)) continue;
      vis.add(k); st.push([nc, nr]);
    }
  }
  return vis.size;
};

// ── every adjacent open PAIR is a candidate 2-tile doorway ───────────────────
const pairs = [];
for (const [c, r] of open) {
  for (const [nc, nr] of nbrs(c, r)) {
    const a = key(c, r), b = key(nc, nr);
    if (a < b) pairs.push([a, b, [c, r], [nc, nr]]);
  }
}

const found = [];
for (const [a, b, pa, pb] of pairs) {
  const banned = new Set([a, b]);
  const got = reach(banned);
  if (got < 0) continue;
  const stranded = N - 2 - got;
  if (stranded > 0) found.push({ stranded, gateSide: got, a: pa, b: pb });
}
found.sort((x, y) => x.stranded - y.stranded);

// ── and the 1-tile chokes, so both live in one report ───────────────────────
const single = [];
for (const [c, r] of open) {
  const k = key(c, r);
  const got = reach(new Set([k]));
  if (got < 0) continue;
  const stranded = N - 1 - got;
  if (stranded > 0) single.push({ stranded, at: [c, r] });
}
single.sort((x, y) => y.stranded - x.stranded);

console.log(`\n  POCKETS — ${src}`);
console.log(`  ${W} x ${H}   ${N} open tiles   ${pairs.length} adjacent pairs tested\n`);

console.log('  1-TILE CHOKES  (maze.js check (b2) catches these; limit 4)');
if (!single.length) console.log('    none — the board is 2-connected\n');
else {
  for (const s of single.slice(0, 6)) {
    console.log(`    ${String(s.stranded).padStart(4)} tiles behind (${s.at[0]},${s.at[1]})` +
      (s.stranded > 4 ? '   <-- OVER THE LIMIT' : ''));
  }
  console.log('');
}

console.log('  2-TILE DOORWAYS  (nothing else in the build can see these)');
if (!found.length) console.log('    none — no pair of adjacent tiles separates the board\n');
else {
  /* smaller side first: those are rooms. The big ones are wings, and a wing
   * behind a 2-wide door is architecture, not a trap. */
  const rooms = found.filter((f) => f.stranded <= f.gateSide);
  const traps = rooms.filter((f) => f.stranded > 4 && f.stranded <= 30);
  const trivial = rooms.filter((f) => f.stranded <= 4).length;
  const wings = rooms.filter((f) => f.stranded > 30).length;
  console.log(`    ${found.length} separating pairs — ${trivial} trivial (<=4 tiles), ` +
    `${traps.length} ROOMS, ${wings} wings (>30, architecture not traps)\n`);
  if (traps.length) {
    /* biggest first: the worst trap is the one worth looking at, and showing the
     * smallest first is how a report hides its own finding */
    console.log('      sealed-in   through the one doorway');
    for (const f of [...traps].sort((x, y) => y.stranded - x.stranded).slice(0, 12)) {
      console.log(`      ${String(f.stranded).padStart(7)} tiles   (${f.a[0]},${f.a[1]})-(${f.b[0]},${f.b[1]})`);
    }
  }
  console.log('');
  console.log(`  ${traps.length} room(s) with a single 2-wide door.`);
  console.log('  That is not automatically a defect — but every one of them is a place a');
  console.log('  player driven in by a hunter has no second way out of, so each one is a');
  console.log('  decision, not an oversight.');
}
console.log('');
