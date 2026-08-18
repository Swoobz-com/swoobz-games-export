/* RUIN LAYOUT — DESIGNER C, "the journey is the point". v3.
 *
 * v1 and v2 both proved the same lesson the wrong way: a full-width band
 * with ONE gap only forces a toll if the ROOM behind it is narrow too. Make
 * every inter-band room the same 2-3-row pitch (v1) and the toll count adds
 * up so fast the board reads as a stack of tolls, wall fraction blows past
 * 40%, and total dots blow past 320. Widen every room instead (v2's "big
 * open runs") and the toll basically disappears — a 6-row room is free
 * (thickness caps at height, not width), so rush collapsed to 6.
 *
 * v3 alternates on purpose: NARROW rooms (pitch 3-4, thickness capped low,
 * genuinely dotted — these are what pay for the walk) between WIDE rooms
 * (pitch 6, thickness capped high, genuinely free — these are the open sand
 * courts, and the heart lives in one of them since a court is exactly where
 * an obstacle reads as terrain, not as a toll). Every wall row still has
 * exactly ONE gap — no second door — offset from its neighbours, which is
 * what turns "walk down" into "walk down AND sideways AND back".
 *
 * What closes which shortcut:
 *   • every gap is a single opening, never two — closes "duck through the
 *     other door instead of paying this one".
 *   • guard1a/guard1b flank tunnel 1, guard2a/guard2b flank tunnel 2, each
 *     pair offset from the other — closes "ride the tunnel across for free
 *     and skip the whole zigzag on one side of the board".
 *   • the mass + oasis sit INSIDE a wide room, not blocking a forced route —
 *     they don't need flanking stone to prevent a bypass, because the wide
 *     room was never a single-file toll to begin with; they just give the
 *     court a landmark instead of being empty sand.
 */

const W = 28, H = 34;
const TUNNEL_ROWS = [7, 27];
const GATE = { col: 13, row: 1 };
const SPAWN = { col: 13, row: 32, dir: 'up' };

/* [col, row, w, h] */
const WALLS = [
  // perimeter
  [0, 0, 28, 1], [0, 33, 28, 1], [0, 1, 1, 32], [27, 1, 1, 32],

  [1, 3, 9, 1], [14, 3, 13, 1],                          // gapA   10-13
  [1, 6, 14, 1], [19, 6, 8, 1],                          // gapB   15-18 (guard1a, before tunnel 1)
  [1, 8, 7, 1], [12, 8, 15, 1],                          // gapC   8-11  (guard1b, after tunnel 1)

  // ── the HEART lives inside the wide room rows 9-14: a court obstacle, not a toll ──
  [10, 10, 7, 4],                                        // THE MASS — the dens ring it
  // cols 18-21, rows 10-12 = the oasis (WATER, below)

  [1, 15, 17, 1], [22, 15, 5, 1],                        // gapD   18-21
  [1, 19, 9, 1], [14, 19, 13, 1],                        // gapE   10-13
  [1, 26, 16, 1], [21, 26, 6, 1],                        // gapF   17-20 (guard2a, before tunnel 2)
  [1, 28, 8, 1], [13, 28, 14, 1],                        // gapG   9-12  (guard2b, after tunnel 2)
  [1, 31, 14, 1], [19, 31, 8, 1],                        // gapH   15-18
];

/* The oasis: impassable water, inside the wide court, its own obstacle. */
const WATER = [[18, 10, 4, 3]];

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

/* DOT POLICY — identical rule to draft 2: every tile in a passage 3 wide or
 * narrower carries a dot; courts 4+ wide stay bare sand. */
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
