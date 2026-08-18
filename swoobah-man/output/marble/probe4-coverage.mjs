/* PROBE 4 — THE COVERAGE. Does an 18-piece kit actually draw THIS board?
 *
 * Read-only. Loads the REAL LAYOUT out of js/maze.js (it self-reports; nothing
 * here is hardcoded but the file path) and classifies every WALL tile by its
 * neighbourhood, using the SAME out-of-bounds convention the renderer's
 * `wallAt()` uses: off-board is OPEN AIR (game.js:1156-1159), which is what
 * makes the outer ring's outer corners round.
 *
 * Reports: the 4-neighbour signature frequency table, the 8-neighbour refinement
 * (which is what a rounded-corner kit actually needs), and which kit piece — if
 * any — draws each class.
 *
 * Usage: node output/marble/probe4-coverage.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';

/* load js/maze.js the way validate.mjs does: it assigns to globalThis */
const src = readFileSync('js/maze.js', 'utf8');
new Function('window', src)(globalThis);
const M = globalThis.SwoobahMaze;
const { W, H, LAYOUT } = M;
console.log(`LAYOUT self-reports ${W} x ${H}, ${LAYOUT.length} rows`);

const isWallChar = (ch) => ch === '#';
/* renderer convention: off-board is OPEN (wallAt returns false) */
const wall = (c, r) => (c < 0 || c >= W || r < 0 || r >= H) ? false : isWallChar(LAYOUT[r][c]);

let wallTiles = 0, openTiles = 0, dots = 0;
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
  const ch = LAYOUT[r][c];
  if (ch === '#') wallTiles++; else { openTiles++; if (ch === '.' || ch === 'o') dots++; }
}
console.log(`${wallTiles} wall tiles · ${openTiles} open tiles · ${dots} collectibles\n`);

/* ── 4-NEIGHBOUR SIGNATURE ─────────────────────────────────────────────────
 * bit 0 = N, 1 = E, 2 = S, 3 = W    (wall = 1) */
const NAME4 = {};
const dirs = ['N', 'E', 'S', 'W'];
for (let m = 0; m < 16; m++) {
  const on = dirs.filter((_, i) => m & (1 << i));
  const n = on.length;
  let kind;
  if (n === 0) kind = 'ISOLATED (single block)';
  else if (n === 1) kind = 'END-CAP toward ' + on[0];
  else if (n === 2) kind = (m === 0b0101 || m === 0b1010) ? ('STRAIGHT ' + on.join('')) : ('ELBOW ' + on.join(''));
  else if (n === 3) kind = 'TEE (open ' + dirs.filter((_, i) => !(m & (1 << i)))[0] + ')';
  else kind = 'CROSS / interior';
  NAME4[m] = kind;
}

const tally4 = new Map();
const cells = [];
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
  if (!wall(c, r)) continue;
  const m = (wall(c, r - 1) ? 1 : 0) | (wall(c + 1, r) ? 2 : 0) | (wall(c, r + 1) ? 4 : 0) | (wall(c - 1, r) ? 8 : 0);
  const d = (wall(c - 1, r - 1) ? 1 : 0) | (wall(c + 1, r - 1) ? 2 : 0) | (wall(c + 1, r + 1) ? 4 : 0) | (wall(c - 1, r + 1) ? 8 : 0);
  cells.push({ c, r, m, d });
  tally4.set(m, (tally4.get(m) || 0) + 1);
}

console.log('── 4-NEIGHBOUR SIGNATURE TABLE (16 classes) ──');
console.log('mask  NESW  count   %      class');
let seen4 = 0;
for (const [m, n] of [...tally4.entries()].sort((a, b) => b[1] - a[1])) {
  seen4++;
  const bits = dirs.map((d2, i) => (m & (1 << i)) ? d2 : '.').join('');
  console.log(String(m).padStart(4), bits.padStart(6), String(n).padStart(6),
    (100 * n / wallTiles).toFixed(1).padStart(6), '  ', NAME4[m]);
}
console.log(`${seen4} of 16 signatures present on this board`);
const missing4 = [];
for (let m = 0; m < 16; m++) if (!tally4.has(m)) missing4.push(`${m}(${NAME4[m]})`);
console.log('absent: ' + (missing4.join(', ') || 'none'));

/* ── 8-NEIGHBOUR: how many DISTINCT (m,d) pairs, i.e. how many sprites a
 * per-tile kit would actually need once concave fillets matter ──
 * A diagonal only MATTERS when both of its two adjoining orthogonals are wall
 * (otherwise the corner is already an outer corner and the diagonal is hidden).
 * So reduce d to only the "relevant" diagonals. */
const tally8 = new Map();
for (const t of cells) {
  const { m, d } = t;
  const N = m & 1, E = (m >> 1) & 1, S = (m >> 2) & 1, Wl = (m >> 3) & 1;
  let dr = 0;
  if (N && Wl && !(d & 1)) dr |= 1;   // NW concave
  if (N && E && !(d & 2)) dr |= 2;    // NE concave
  if (S && E && !(d & 4)) dr |= 4;    // SE concave
  if (S && Wl && !(d & 8)) dr |= 8;   // SW concave
  t.dr = dr;
  const k = m * 16 + dr;
  tally8.set(k, (tally8.get(k) || 0) + 1);
}
console.log('\n── 8-NEIGHBOUR REFINEMENT (4-mask + which diagonals are CONCAVE) ──');
console.log('m   NESW   concave   count   class');
for (const [k, n] of [...tally8.entries()].sort((a, b) => b[1] - a[1])) {
  const m = Math.floor(k / 16), dr = k % 16;
  const bits = dirs.map((d2, i) => (m & (1 << i)) ? d2 : '.').join('');
  const cv = ['NW', 'NE', 'SE', 'SW'].filter((_, i) => dr & (1 << i)).join('+') || '-';
  console.log(String(m).padStart(3), bits.padStart(6), cv.padStart(9), String(n).padStart(7), '  ', NAME4[m]);
}
console.log(`${tally8.size} distinct 8-neighbour classes -> that is the sprite count a PER-TILE kit needs.`);

/* ── ISLANDS: shapes, so we can say whether MULTI-TILE RUNS are even possible ── */
const seen = new Set();
const islands = [];
for (const t of cells) {
  const k0 = t.r * W + t.c;
  if (seen.has(k0)) continue;
  const st = [[t.c, t.r]]; seen.add(k0);
  const mem = [];
  while (st.length) {
    const [c, r] = st.pop(); mem.push([c, r]);
    for (const [dc, dr2] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nc = c + dc, nr = r + dr2;
      if (!wall(nc, nr)) continue;
      const k = nr * W + nc;
      if (seen.has(k)) continue;
      seen.add(k); st.push([nc, nr]);
    }
  }
  const xs = mem.map(v => v[0]), ys = mem.map(v => v[1]);
  const bw = Math.max(...xs) - Math.min(...xs) + 1, bh = Math.max(...ys) - Math.min(...ys) + 1;
  islands.push({ n: mem.length, bw, bh, solid: mem.length === bw * bh, x0: Math.min(...xs), y0: Math.min(...ys) });
}
islands.sort((a, b) => b.n - a.n);
console.log(`\n── ISLANDS: ${islands.length} connected wall bodies ──`);
console.log('biggest first (area, bbox, is it a SOLID rectangle?):');
for (const i of islands.slice(0, 12)) console.log(`   ${String(i.n).padStart(4)} tiles   bbox ${i.bw}x${i.bh}   ${i.solid ? 'SOLID RECT' : 'irregular'}   at (${i.x0},${i.y0})`);
const solidRects = islands.filter(i => i.solid).length;
const thin = islands.filter(i => i.bw === 1 || i.bh === 1).length;
console.log(`   ... ${islands.length} total · ${solidRects} are solid rectangles · ${thin} are 1-tile-thin runs (bars)`);
console.log(`   1-tile-thin runs are the ONLY islands a bar/rib kit can draw as-is.`);
console.log(`   tiles living in a 1-thin island: ${islands.filter(i => i.bw === 1 || i.bh === 1).reduce((s, i) => s + i.n, 0)} of ${wallTiles}`);

/* ── how many wall tiles have at least one CROSS/interior signature (m=15)? ── */
const interior = tally4.get(15) || 0;
console.log(`\ninterior tiles (all 4 neighbours wall, m=15): ${interior} = ${(100 * interior / wallTiles).toFixed(1)}% of wall tiles`);

writeFileSync('output/marble/probe4-coverage.json', JSON.stringify({
  W, H, wallTiles, openTiles, dots,
  tally4: [...tally4.entries()], tally8: [...tally8.entries()],
  islands, cells,
}, null, 1));
