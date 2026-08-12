/* RUIN LAYOUT D — 28 x 34. The direction Tim approved, built out.
 *
 * WHAT THE BAKE-OFF PROVED, none of it visible in the numbers, all of it
 * visible the moment the boards were rendered in the real palette:
 *   B ("rooms and doors")  — best structure of the three, reads as a DENSE
 *     dungeon. Wall-dot-wall-dot everywhere, almost no sand.
 *   C ("the journey")      — has the open sand, and its walls are long
 *     full-width runs, so it reads as a BARCODE.
 *   A ("trace the photo")  — closest in intent, strangled by my targets.
 *
 * MY OWN SPEC WAS THE PROBLEM. ">=60% of open tiles in 2-3 wide passages" was
 * an eyeball, not a measurement — I dropped the failed wall segmentation as
 * "not on the critical path" and then guessed the number it would have given.
 * That target rewards density and punishes courts, so it pushed all three
 * designers away from the photo, and the one that came closest to the look
 * (C, 30% of its board in 4-7 wide courts) scored WORST against it.
 *
 * ── THE TWO IDEAS THIS BOARD IS BUILT ON ────────────────────────────────────
 *
 * 1. STAGGERED BARRIERS. Draft D1 was open and beautiful and the walk to the
 *    GATE cost FOUR dots — you strolled up a clear column and banked at 1.04x,
 *    which is the "instant cash at 1.01x" the GATE exists to make impossible.
 *    The fix is not more stone everywhere (that is B). It is six LATITUDES of
 *    stone, each leaving two narrow gaps offset from the band before it, so
 *    every crossing is a toll — with big open courts between them.
 *    The part that matters: within a latitude the runs sit on DIFFERENT ROWS.
 *    A horizontal run blocks vertical movement at its own columns no matter
 *    what is above it, so staggering costs nothing structurally and breaks the
 *    single-line read that made C a barcode.
 *
 * 2. FREE-STANDING STONES. Everything else is short L and T groups standing in
 *    open sand, 2-9 tiles, mixed orientation, irregular offsets, none reaching
 *    the perimeter. That is the reference's whole grammar.
 *
 * ── WHY THE OPENNESS IS AFFORDABLE ──────────────────────────────────────────
 * Dots fill passages of 3 tiles or less, so an open board is a cheaper walk.
 * That is not a loss: survival is P = 0.96/M EXACTLY, verified on the engine at
 * 16 of 16 sample points, so the rung count only decides WHICH PROFILE reaches
 * a given payout. A ~16-dot route pays 1.82x at 52.8% survival on STEEP —
 * within a whisker of the shipped board's 1.90x / 50.4%. The openness is paid
 * for with the volatility dial, not with stone. Difficulty is not RTP, and that
 * is already settled doctrine here.
 */

const W = 28, H = 34;
const TUNNEL_ROWS = [11, 23];
const GATE = { col: 13, row: 1 };
const SPAWN = { col: 13, row: 32, dir: 'left' };

/* ── THE LATITUDES, declared rather than hand-placed ────────────────────────
 * Each is a line of stone across the compound with two GAPS, and the gaps are
 * offset from the latitude above so no straight vertical run exists.
 *
 * `jog` staggers each segment onto a different row. A horizontal run blocks
 * vertical movement at its OWN columns whatever sits above it, so the jog costs
 * nothing structurally and buys the thing C lost: the eye stops reading one
 * long wall and starts reading separate stones.
 *
 * `JAMB` is why the numbers work. A bare gap in a 1-tile line is a doorway you
 * cross in a single tile, so it costs exactly ONE dot — six latitudes, seven
 * dots, which is what the first build of this board measured. Standing a short
 * jamb either side turns the doorway into a PASSAGE several tiles long, every
 * tile of it narrow and therefore golden. It also happens to be what the
 * openings in the reference actually look like. */
const JAMB = 2;
const LATITUDES = [
  { row: 4,  jog: [0, -1, 1], gaps: [[10, 12], [22, 24]] },
  { row: 9,  jog: [0, -1, 1], gaps: [[5, 7], [17, 19]] },
  { row: 15, jog: [0, -1, 1], gaps: [[8, 10], [20, 22]] },
  { row: 20, jog: [1, 0, -1], gaps: [[9, 11], [17, 19]] },
  { row: 27, jog: [0, -1, 1], gaps: [[7, 9], [19, 21]] },
  { row: 30, jog: [0, 1, -1], gaps: [[10, 12], [21, 23]] },
];

const WALLS = [
  [0, 0, 28, 1], [0, 33, 28, 1], [0, 1, 1, 32], [27, 1, 1, 32],   // perimeter

  // free-standing stones in the courts — the ruin's own character, load-bearing
  // for nothing except that a compound of pure barriers is not a ruin
  [4, 7, 3, 1], [17, 6, 1, 2], [15, 9, 1, 2], [24, 13, 1, 3],
  [3, 18, 4, 1], [2, 24, 3, 1], [20, 33 - 8, 1, 2],
  [12, 17, 5, 3],                                   // THE MASS — the dens ring it
];

/* expand the latitudes into stone */
for (const { row, jog, gaps } of LATITUDES) {
  const cuts = [];
  let c = 1;
  for (const [g0, g1] of gaps) { cuts.push([c, g0 - 1]); c = g1 + 1; }
  cuts.push([c, 26]);
  cuts.forEach(([a, b], i) => {
    if (b < a) return;
    const r = row + (jog[i % jog.length] || 0);
    WALLS.push([a, r, b - a + 1, 1]);
  });
  for (const [g0, g1] of gaps) {
    /* Jambs are staggered up/down so a gateway reads as two separate stones
     * rather than a symmetrical doorframe. Near the board edges the downward
     * jamb is flipped upward instead: a jamb standing within two rows of the
     * perimeter seals the corner behind it into a pocket, which the region
     * check catches (7 tiles behind (23,32) on the first build of this). */
    const room = H - 3 - row;
    if (g0 - 1 >= 1) WALLS.push([g0 - 1, Math.max(1, row - 1), 1, JAMB]);
    if (g1 + 1 <= 26) {
      const down = room >= JAMB;
      WALLS.push([g1 + 1, down ? row : row - JAMB + 1, 1, JAMB]);
    }
  }
}

/* the oasis, sitting open in its court exactly as the pool does in the photo */
const WATER = [[22, 18, 5, 3]];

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
for (const r of TUNNEL_ROWS) for (let c = 0; c < W; c++) g[r][c] = ' ';

const solid = (c, r) => !(r >= 0 && r < H && c >= 0 && c < W) || g[r][c] === '#' || g[r][c] === '~';
const thickness = (c, r) => {
  let hw = 1, vw = 1;
  for (let x = c - 1; !solid(x, r); x--) hw++;
  for (let x = c + 1; !solid(x, r); x++) hw++;
  for (let y = r - 1; !solid(c, y); y--) vw++;
  for (let y = r + 1; !solid(c, y); y++) vw++;
  return Math.min(hw, vw);
};
/* dots fill any passage 3 wide or less, so a narrow way through always costs;
 * courts of 4+ stay bare sand, which is where the dodging happens and which is
 * the reference's read — gold in the gaps between the stones, sand between. */
for (let r = 0; r < H; r++) {
  if (TUNNEL_ROWS.includes(r)) continue;
  for (let c = 0; c < W; c++) if (g[r][c] === ' ' && thickness(c, r) <= 3) g[r][c] = '.';
}
/* the tunnel rows carry dots through the MIDDLE and stay bare in the MOUTHS —
 * matching the shipped board's '     ..................     '. My bake-off brief
 * got this wrong and handed all three designers a free full-width highway. */
for (const r of TUNNEL_ROWS) for (let c = 5; c < W - 5; c++) if (g[r][c] === ' ') g[r][c] = '.';

for (const [c, r] of [[1, 2], [26, 2], [1, 32], [26, 32]]) if (g[r][c] !== '#') g[r][c] = 'o';

const LAYOUT = g.map((row) => row.join(''));

export default { W, H, LAYOUT, TUNNEL_ROWS, GATE, SPAWN, WALLS, WATER };
