/* RUIN LAYOUT — designer A, "TRACE THE REFERENCE". 28 x 35.
 *
 * DERIVATION. output/ruin/RECT-GRID-18.jpg was read cell-by-cell across all
 * six quadrants (cols 0-17, rows 0-12) building a 78-cell wall/open map from
 * the actual photo, not guessed. That trace found the reference is NOT bands
 * at a regular pitch (draft 2's failure) — it is a handful of specific,
 * irregular features:
 *
 *   • a WEST SPINE — a single vertical wall at ref-col 4, running ref-rows
 *     2-10 (nine tiles), with a short east jut at ref-row 2-3 and a west arm
 *     at ref-row 4 (cols 1-4) making it a lopsided T, not a straight line.
 *   • a GATE DOORWAY cut into the top wall at ref-col 15 — off-centre, well
 *     right of the board's middle, flanked by two DISCONNECTED rectangular
 *     wall masses (ref-cols 10-14 and 16-17) that box in a straight descending
 *     corridor below the doorway.
 *   • a long, gap-broken horizontal band at ref-row 6 (cols 6-16), the only
 *     band in the whole plate — everything else is compact blocks, not bands.
 *   • an OPEN PLAZA, ref-cols 6-11 / rows 6-9, almost entirely bare sand
 *     (this is where the photo's loot props cluster) — no wall grammar here
 *     at all, which is itself a feature to preserve, not fill in.
 *   • two L-shaped clusters low on the plate: ref-cols 7-8/rows 9-12 (west)
 *     and ref-cols 12-17/rows 9-12 (east, the wall that borders the oasis).
 *   • the OASIS pool, ref-cols 14-17 / rows 7-9, palm-fringed.
 *
 * SCALE. Width is pinned at 28 (cx = 28/18 = 1.556). Height is free; 35 was
 * chosen (cy = 35/13 = 2.692) to give enough vertical room that the traced
 * features can be reproduced as DISTINCT L/U shapes rather than one long
 * straight run — naively multiplying a 9-tile wall by 2.69 would print a
 * 24-tile monotone spine, which is the horizontal-stripe mistake rotated 90
 * degrees. So positions are scaled (each zone lands at its proportional
 * place) but each traced run is broken into 2-3 segments with a jog partway,
 * and the freed-up interior room is filled with cross-wall stubs in the SAME
 * grammar (short, irregular, offset) — never a repeated pitch.
 *
 * The gate keeps its off-centre position (scaled col 23 of 27) because that
 * asymmetry is one of the plate's most identifiable features.
 */

const W = 28, H = 36;
const TUNNEL_ROWS = [12, 24];
const GATE = { col: 23, row: 2 };
const SPAWN = { col: 6, row: 34, dir: 'left' };

/* [col, row, w, h] rectangles. Grouped by the traced zone they reproduce.
 *
 * ITERATION 2. The first pass reproduced the traced ANCHOR features
 * correctly but under-filled the space between them: rows 6-11 and 13-15
 * printed as fully bare 20+-tile-wide plains (0% wall), which both reads as
 * an empty field, not a ruin, AND let the shortest spawn->GATE route dodge
 * almost every dot (rush measured 7, target 28-38 — a route that never has
 * to cross a narrow passage is a free ride). It also had a real bug: the
 * west L-cluster's foot [5,27,5,1] sealed cols 5-9 at row 27 solid, leaving
 * the entire spawn room hanging off a single choke tile (10,26) — a 34-tile
 * dead-end pocket. Both are fixed here by adding infill teeth in the SAME
 * grammar as the anchors (short 1-tile-thick L-stubs, irregular spacing,
 * never a repeated pitch) throughout the previously-bare bands, and by
 * shortening that foot so the spawn room keeps two independent ways out. */
const WALLS = [
  // perimeter
  [0, 0, 28, 1], [0, 35, 28, 1], [0, 1, 1, 34], [27, 1, 1, 34],

  // moat breaks: col 1 and col 26 (the ring just inside the perimeter) had
  // NOTHING touching them anywhere in the first pass, so they ran open for
  // nearly the full 33-row height — the single biggest thickness violation
  // measured (28, i.e. almost the whole board). A single-tile bump every
  // 6-8 rows costs one dot's worth of detour, not a wall a player notices,
  // and caps that run to something a ruin's rubble would plausibly do.
  [1, 9, 1, 1], [1, 14, 1, 1], [1, 19, 1, 1], [1, 27, 1, 1],
  [26, 9, 1, 1], [26, 19, 1, 1], [26, 27, 1, 1],
  // (row 6 was tried first but col 1 is the ARM barrier's only crossing at
  // row 5 — bumping the very next row left that corner hanging off nothing.
  // row 9 is past it, where cols 2-5 already offer alternates. Col 26's
  // row-14 bump had the same failure mode against col 25 next to it — left
  // out; col 25 already breaks that run up, both found by the bench)

  // ── ZONE 1 (rows 1-11): west spine + gate doorway + its flanking masses ──
  // west spine: broken into two segments with a jog, not one straight run
  [6, 2, 1, 4], [6, 6, 1, 3],                        // spine, jogged at row6
  [6, 2, 3, 1],                                      // north cap -> lopsided T
  [2, 5, 5, 1], [2, 5, 1, 3],                        // west arm + return stub (L)
  [9, 3, 1, 3], [9, 3, 2, 1],                        // secondary jut off the arm (cap
                                                       // shortened to c9-10 — at width4 it
                                                       // combined with the band below to
                                                       // seal cols9-11/rows4-6 with a single
                                                       // choke point, found by the bench)

  // interior band between spine and the gate masses (adds detail the extra
  // width affords; broken into three short runs, not one)
  [12, 4, 2, 1], [16, 4, 2, 1],                       // shortened to c12-13, same reason —
                                                       // c11 now stays open top-to-bottom
  [12, 5, 1, 1], [17, 5, 1, 2],

  // gate-flank masses: two disconnected L-blocks boxing the descending
  // corridor under the doorway (col 23), matching the plate's two floating
  // rectangles either side of its doorway
  [18, 2, 2, 4], [18, 5, 4, 1],                      // west mass (L)
  [25, 1, 2, 5], [21, 1, 4, 1],                       // east mass (L, roof jut)


  // infill teeth, rows 6-11 (previously a bare 26-wide plain): irregular
  // column spacing and irregular tooth height (2-4), each with at most a
  // short 1-tile foot that never reaches the NEXT tooth over — a foot that
  // reaches its neighbour seals a room with no south exit, which is exactly
  // the bug iteration 2 shipped at cols 14-21/rows 4-8 (found + fixed here:
  // that cluster's east foot [16,8,3,1] is gone, opening a two-tile gap at
  // (17,8)-(18,8) down into the tunnel-adjacent tiles below it)
  [3, 9, 1, 3],                                       // west, continues the spine's T
                                                       // (no foot here — a foot spanning
                                                       // to col6 sealed the arm-stub room's
                                                       // only south exit, found by the bench)
  [9, 7, 1, 3],
  [13, 6, 1, 4],
  [19, 7, 1, 3], [19, 9, 3, 1],
  [11, 10, 1, 2], [21, 10, 1, 2], [25, 9, 1, 3],
  [11, 11, 1, 1], [10, 14, 2, 2],                     // pinches the col-10/11 tunnel entry
                                                       // — measured as the route's biggest
                                                       // free ride: it stepped onto the
                                                       // tunnel almost for free and rode it
                                                       // 12+ columns at zero cost. Bracketing
                                                       // only col 11 just shifted the free
                                                       // entry one column over to col 10 —
                                                       // both need the bracket, bench-found
  [24, 6, 1, 1], [22, 8, 1, 1], [20, 3, 1, 2], [24, 4, 1, 1], [24, 3, 1, 1],
                                                       // pinches the gate corridor around
                                                       // col 23 — same reason, the exit side
                                                       // of the same free ride (a matching
                                                       // west-side pinch at (22,6) sealed
                                                       // cols18-21/rows6-8 to a single choke,
                                                       // left out, bench-found)
  [7, 18, 1, 1],

  // ── ZONE 2 (rows 12-23): shrunk plaza + the row-6-band echo + mass ──────
  // flank teeth close the plaza down to its traced footprint (cols 9-19,
  // rows 13-16) instead of leaving all 26 columns bare at this height
  [2, 13, 1, 3], [24, 13, 1, 3],
  [5, 13, 1, 3], [5, 13, 2, 1],                       // cap shortened to c5-6: at c5-7 it
                                                       // left c8 as the cols6-8 room's sole
                                                       // choke up into the tunnel, bench-found
  [21, 13, 1, 3], [19, 14, 3, 1],
  [22, 14, 1, 2],

  // the plaza itself measured too large once the flanks were in (thickness
  // up to 15 at cols 8-18): these teeth are pure verticals with no foot, so
  // they cap span without boxing anything in
  [9, 14, 1, 2], [12, 13, 1, 3], [15, 13, 1, 3], [18, 13, 1, 2],
                                                       // (9,13) shortened to rows14-15: at
                                                       // rows13-15 it sealed the cols6-8
                                                       // room to a single choke up into the
                                                       // tunnel, found by the bench
                                                       // (18,13) shortened to rows13-14:
                                                       // at 3 tall it left (17,15)-(17,16)
                                                       // as the sole link down into the
                                                       // row16 band gap, found by the bench

  // row-band echo (the plate's one long gap-broken band), pushed down into
  // the seam between the gate masses and the plaza
  [4, 16, 6, 1], [13, 16, 3, 1], [20, 16, 5, 1],      // gaps at 10-12, 16-19, 25-26 (both
                                                       // widened by one: c16 and c25 were
                                                       // each open above and below this band
                                                       // but not AT it, leaving c17 and c26
                                                       // as sole chokes, found by the bench)

  [3, 17, 1, 3], [3, 18, 3, 1],
  [7, 17, 1, 2], [17, 17, 1, 2], [23, 17, 1, 2],      // cross stubs, row17-18
  [9, 18, 2, 2], [20, 18, 1, 2], [24, 18, 1, 2],

  // THE MASS — required by the den ring; not in the plate (the plate is
  // open here), so it is sited in the seam left by the trace, built in the
  // same blocky-with-a-notch grammar as the gate-flank masses above
  [12, 19, 6, 4],

  [3, 20, 1, 3], [6, 20, 1, 3], [24, 20, 1, 3],
  [7, 21, 7, 1], [17, 21, 5, 1],                      // widened one col west (7-13): closes
                                                       // the col-7 gap between this band and
                                                       // the row-18 stub above it

  // this waist (rows 19-27, either side of the mass/oasis) measured just as
  // oversized as the plaza — infill teeth, same no-foot rule
  [2, 22, 1, 3], [9, 22, 1, 2], [19, 23, 1, 2],
  // (a col-19/rows19-20 tooth was tried too, but it sealed the small east
  // pocket at cols20-22/rows17-20 to a single choke at (19,17) — left out;
  // found by the bench)

  // second waist, rows 23-27 either side of the tunnel: this measured the
  // single largest remaining bare span (thickness up to 14 across a dozen
  // columns) — teeth every 3-4 columns, pure verticals, no foot
  [4, 23, 1, 3], [7, 22, 2, 1], [7, 25, 2, 2], [15, 25, 1, 2], [20, 23, 1, 2],
                                                       // 7-8/22 + widened 7-8/25-26 pinch the
                                                       // col-8 tunnel-2 entry the same way
                                                       // (20,23) shortened to rows23-24: at
                                                       // 3 tall it reached row25 and sealed
                                                       // cols18-20/rows26-29 to a single
                                                       // choke at (18,25), bench-found

  // ── ZONE 3 (rows 24-34): bottom L-clusters + oasis + spawn court ────────
  // west L-cluster (ref-cols 7-8, rows 9-12)
  [11, 25, 1, 6], [11, 25, 4, 1],
  [5, 27, 3, 1], [5, 27, 1, 3],                      // shortened: opens cols 8-9 at
                                                      // row 27, the connectivity fix
  // east L-cluster bordering the oasis (ref-cols 12-17, rows 9-12)
  [17, 25, 1, 6], [17, 30, 6, 1],
  [21, 26, 1, 4],
  [19, 26, 1, 3],                                    // infill, was bare cols18-20
  [10, 28, 1, 2],                                     // pinches the cols8-10/rows28-29
                                                       // approach that fed the spawn room

  [3, 30, 5, 1], [10, 30, 5, 1], [18, 30, 4, 1],      // c2 stays open: second bridge for
                                                       // the SW corner room (c1 alone was
                                                       // a single point of failure)
  [4, 31, 1, 3], [14, 31, 1, 3], [22, 31, 1, 3],

  [2, 32, 4, 1], [10, 32, 5, 1], [19, 32, 6, 1],      // spawn-court dividers; c9 stays
                                                       // open here on purpose — it is the
                                                       // spawn room's SECOND bridge up to
                                                       // row 30 (col 8 alone was a single
                                                       // point of failure found by the bench)

  // H was widened to 36 (the top of the allowed range) to buy wall-fraction
  // headroom for the rush/thickness fixes above (the extra row, 34, is left
  // as open spawn forecourt rather than a second divider ring — the ring
  // was tried and cost 12 tiles of budget for no rush or thickness gain,
  // since the route doesn't cross it; removed once wall fraction got tight)
];

/* the oasis: impassable water, sited where the plate has its pool, scaled
 * cols ~22-26 / rows ~19-24 -> trimmed to an irregular pool shape (not a
 * solid rectangle) sitting in zone 2's east side. */
const WATER = [[22, 20, 4, 3], [23, 23, 3, 2]];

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

/* dot policy identical to draft 2's derived rule: every tile in a passage 3
 * wide or narrower carries a dot; courts 4+ wide stay bare sand. */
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
for (const [c, r] of [[1, 2], [26, 2], [1, 34], [26, 34]]) if (g[r][c] === '.' || g[r][c] === ' ') g[r][c] = 'o';

const LAYOUT = g.map((row) => row.join(''));

export default { W, H, LAYOUT, TUNNEL_ROWS, GATE, SPAWN, WALLS, WATER };
