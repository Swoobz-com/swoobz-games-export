/* RUIN LAYOUT — draft 2, 28 x 34.
 *
 * Built from RECTANGLES, not from 34 hand-typed strings: a mistyped row is a
 * silent one-tile wall that a 234-cell eyeball pass will not catch. The shipped
 * maze gets authored as strings exactly once, generated from this, after the
 * shape is settled.
 *
 * WHAT DRAFT 1 GOT WRONG, and it is worth writing down because it is not
 * obvious: the wall FRACTION was already right (30%, the same as the reference)
 * and the board still read as an open field with some walls dropped in it. The
 * error was DISTRIBUTION — scattered runs standing in open plains, so 21% of
 * tiles sat in passages 9+ tiles wide. The reference's walls are not scattered;
 * they run PARALLEL, three tiles apart, with staggered gaps, and short cross
 * walls divide the space between them into rooms. Same budget of stone, an
 * entirely different building.
 *
 * So the structure here is:
 *   • BANDS — long horizontal runs every 3 rows, each broken by 1-2 gaps that
 *     are offset from the band above, so no straight vertical run exists.
 *   • CROSS WALLS — 2-tall stubs standing in the 2-row corridor between bands,
 *     turning each corridor into a row of rooms whose doorways are the gaps.
 *   • the MASS at the heart, which the five dens ring (the monolith's successor)
 *   • the OASIS, impassable and therefore its own obstacle — no wall around it,
 *     exactly as in the reference where the pool sits open in its court.
 *
 * WIDTH IS PINNED AT 28. Width binds the render scale, so 28 columns keeps the
 * on-screen tile at 14.6px on a 412px phone — identical to the shipped board,
 * which is the size the cast was measured at. Height is the free axis.
 */

const W = 28, H = 34;
const TUNNEL_ROWS = [11, 22];
const GATE = { col: 13, row: 1 };
const SPAWN = { col: 13, row: 32, dir: 'left' };

/* [col, row, w, h]. Gaps in each band are deliberately offset from the band
 * above it — that offset is the whole reason the walk to the GATE is a journey
 * and not a straight line. Draft 1 had an open column from spawn to gate and
 * the rush cost 11 dots; the number to beat is the shipped board's 33. */
const WALLS = [
  // perimeter
  [0, 0, 28, 1], [0, 33, 28, 1], [0, 1, 1, 32], [27, 1, 1, 32],

  // ── upper compound ──
  [2, 3, 10, 1], [16, 3, 10, 1],                        // band r3   gaps 12-15
  [1, 6, 6, 1], [10, 6, 8, 1], [21, 6, 6, 1],           // band r6   gaps 7-9, 18-20
  [3, 9, 11, 1], [17, 9, 8, 1],                         // band r9   gaps 1-2, 14-16, 25-26
  [8, 4, 1, 2], [19, 4, 1, 2],                          // cross r4-5
  [4, 7, 1, 2], [14, 7, 1, 2], [23, 7, 1, 2],           // cross r7-8
  [7, 10, 1, 1], [20, 10, 1, 1],                        // cross r10

  // ── the heart ──
  [2, 14, 8, 1], [13, 14, 8, 1], [24, 14, 3, 1],        // band r14  gaps 10-12, 21-23
  [1, 17, 7, 1], [20, 17, 7, 1],                        // band r17  gap 8-19 (the mass fills 12-16)
  [1, 20, 8, 1], [12, 20, 8, 1], [23, 20, 4, 1],        // band r20  gaps 9-11, 20-22
  [5, 12, 1, 2], [11, 12, 1, 2], [22, 12, 1, 2],        // cross r12-13
  [12, 16, 5, 3],                                       // THE MASS — the dens ring it
  [9, 18, 1, 2], [18, 18, 1, 2], [25, 18, 1, 2],        // cross r18-19
  [6, 21, 1, 1], [16, 21, 1, 1],                        // cross r21

  // ── lower compound ──
  [2, 25, 10, 1], [15, 25, 11, 1],                      // band r25  gaps 12-14, 26
  [1, 28, 6, 1], [10, 28, 8, 1], [21, 28, 6, 1],        // band r28  gaps 7-9, 18-20
  [4, 23, 1, 2], [13, 23, 1, 2], [20, 23, 1, 2],        // cross r23-24
  [7, 26, 1, 2], [14, 26, 1, 2], [22, 26, 1, 2],        // cross r26-27
  [5, 29, 1, 2], [11, 29, 1, 2], [17, 29, 1, 2], [23, 29, 1, 2], // spawn-court dividers
];

/* The oasis: impassable water, its own obstacle, sitting open in its court. */
const WATER = [[21, 15, 4, 2]];

// ── build ────────────────────────────────────────────────────────────────────
const g = Array.from({ length: H }, () => Array(W).fill(' '));
const paint = (rects, ch) => {
  for (const [c0, r0, w, h] of rects) {
    for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) {
      if (r >= 0 && r < H && c >= 0 && c < W) g[r][c] = ch;
    }
  }
};
paint(WALLS, '#');
paint(WATER, '~');

// tunnels punch straight through the perimeter and carry no collectibles
for (const r of TUNNEL_ROWS) for (let c = 0; c < W; c++) g[r][c] = ' ';

/* THE DOT POLICY — and this is the one that had to be derived rather than
 * chosen, because the obvious version is broken.
 *
 * The obvious version is "gold at the foot of the stones": a dot where there is
 * a wall above or to the left, one lane per corridor, sparse like the reference.
 * It measured 5 dots on the shortest spawn->GATE route. The reason is simple
 * once seen: in a 2-wide corridor a single dotted lane leaves an undotted lane
 * beside it, so a player crosses the whole board WITHOUT EATING and banks at
 * 1.05x. That is "instant cash at 1.01x", which is the exact property the GATE
 * exists to make impossible — cash-out is supposed to be a JOURNEY. A dot
 * pattern that can be walked around is decoration, not structure.
 *
 * So the rule is a CUT, not a lane: every tile in a passage 3 wide or narrower
 * carries a dot, so crossing a narrow passage always costs. Courts 4+ wide stay
 * bare sand — which is where the dodging happens, and which gives the reference's
 * read of open sand with the gold running in the gaps between the stones.
 * Tunnel rows stay bare: a wrap must never be a free rung. */
const solid = (c, r) => !(r >= 0 && r < H && c >= 0 && c < W) || g[r][c] === '#' || g[r][c] === '~';
const thickness = (c, r) => {
  let hw = 1, vw = 1;
  for (let x = c - 1; !solid(x, r); x--) hw++;
  for (let x = c + 1; !solid(x, r); x++) hw++;
  for (let y = r - 1; !solid(c, y); y--) vw++;
  for (let y = r + 1; !solid(c, y); y++) vw++;
  return Math.min(hw, vw);
};
for (let r = 0; r < H; r++) {
  if (TUNNEL_ROWS.includes(r)) continue;
  for (let c = 0; c < W; c++) {
    if (g[r][c] !== ' ') continue;
    if (thickness(c, r) <= 3) g[r][c] = '.';
  }
}

// four power orbs, at the far corners of the playable space
for (const [c, r] of [[1, 2], [26, 2], [1, 32], [26, 32]]) if (g[r][c] === '.' || g[r][c] === ' ') g[r][c] = 'o';

const LAYOUT = g.map((row) => row.join(''));

export default { W, H, LAYOUT, TUNNEL_ROWS, GATE, SPAWN, WALLS, WATER };
