/* RUIN LAYOUT — designer B, "ROOMS AND DOORS". 28 x 34.
 *
 * Draft 2's measured failure was that it reads as HORIZONTAL STRIPES: every
 * wall is a horizontal band at a regular 3-row pitch, with short cross-stubs
 * standing in the corridor between bands. Same wall budget as the reference,
 * completely different building, because a lattice and a floorplan are not
 * the same graph even when they share a wall fraction.
 *
 * This draft is built the opposite way: as ARCHITECTURE, not as a maze.
 * Every named space below is a real four-sided ROOM (bounded by walls on
 * every side that isn't already the compound perimeter), with 2+ DOORS
 * knocked through as short gaps in those walls — never a full-width band.
 * No two rooms share a width x height. Big rooms (the Hypostyle Hall, the
 * Treasury, the Pool Court) get internal stonework (colonnade pillars, a
 * spur wall, a plinth) so they don't read as bare open boxes and don't blow
 * past the passage-thickness ceiling either — a 14-wide hall with no columns
 * in it is a plaza, not a hall.
 *
 * THE ROOMS, spawn to gate (the route that matters is forced through most
 * of these, never a straight shot):
 *   SPAWN COURT -> ANTECHAMBER -> (STOREROOM / SOUTH COURTYARD as siblings)
 *   -> tunnel -> TREASURY / POOL COURT ringing the CENTRAL MASS -> LONG
 *   GALLERY -> tunnel -> SCRIBE CELL / TREASURY NOOK / ARCHIVE / STOREHOUSE
 *   (the east cluster) -> HYPOSTYLE HALL -> GATEHALL -> GATE.
 *
 * WIDTH PINNED AT 28 (render scale parity with the shipped board). Height
 * 34, the free axis, matching draft 2's scale so the two are comparable.
 */

const W = 28, H = 34;
const TUNNEL_ROWS = [11, 23];
const GATE = { col: 13, row: 1 };
const SPAWN = { col: 13, row: 32, dir: 'left' };

/* [col, row, w, h]. Every wall segment below is a piece of a ROOM'S
 * boundary, not a floating band — read the section comments as a floorplan,
 * not a pitch table. Door gaps are the space deliberately left unpainted
 * between adjacent segments. */
const WALLS = [
  // ── perimeter ──
  [0, 0, 28, 1], [0, 33, 28, 1], [0, 1, 1, 32], [27, 1, 1, 32],

  // ══ TOP COMPOUND — GATEHALL, HYPOSTYLE HALL, the east cluster of four cells ══

  // GATEHALL (cols1-15, rows1-3) | HYPOSTYLE HALL (cols1-15, rows5-10)
  // south wall of gatehall, door at 8-9
  [1, 4, 7, 1], [10, 4, 6, 1],

  // gatehall's own colonnade — a bare 15-wide antechamber measured thickness
  // 9 (it fed straight down the open col-9 shaft into the hall); three
  // free-standing stubs break it into lanes without adding a single door.
  // ONE row tall, not two: with row3 as the ONLY connector row between
  // lanes, a 2-tall pillar made the row3/col8 crossing tile the single
  // choke for the entire west half (21 tiles) — one row tall leaves BOTH
  // row2 and row3 as crossing rows, so no single tile is load-bearing.
  [5, 1, 1, 1], [9, 1, 1, 1], [12, 1, 1, 1],

  // hall's own south wall (keeps it a bounded room instead of bleeding into
  // the tunnel) — only TWO doors, at col4 and col12, offset hard from the
  // gatehall's door above (8-9) so the walk from gate to tunnel has to zigzag
  // lane to lane instead of dropping straight down the middle
  [1, 10, 3, 1], [5, 10, 7, 1], [13, 10, 3, 1],

  // the colonnade: three free-standing pillar rows turning the 15-wide hall
  // into four 3-wide lanes; stops at row8 so row9 stays a clear connector
  // reaching down to the col4/col12 doors below. The middle pillar is TWO
  // columns (8-9) — at one column wide, col9 still ran open in a straight
  // shaft from the gate down to row9, an 8-9 thickness reading the whole way.
  [4, 6, 1, 3], [8, 6, 2, 3], [12, 6, 1, 3],

  // the SPINE separating hall/gatehall (west) from the east cluster, doors
  // at row2 (gatehall -> scribe cell) and row7 (hall -> archive)
  [16, 1, 1, 1], [16, 3, 1, 4], [16, 8, 1, 3],

  // east cluster: SCRIBE CELL (17-20,1-4) | TREASURY NOOK (21-26,1-4) over
  // ARCHIVE (17-19,6-10) | STOREHOUSE (20-26,6-10) — four different footprints
  [17, 5, 6, 1], [24, 5, 3, 1],                       // divider row5, ONE door, at 23 — NW no longer connects
                                                       // straight down to SW here. That NW-SW gap was the cheap
                                                       // route: wrap the tunnel, walk into SE, one hop to NW,
                                                       // straight to the gate, all through mostly undotted cells.
                                                       // Severed, entering via SE forces SW -> the hall's own
                                                       // spine door (row7), landing you in the colonnade's dots.
  [21, 1, 1, 2], [21, 4, 1, 1],                       // scribe cell | treasury nook, door row3
  [20, 6, 1, 2], [20, 9, 1, 2],                       // archive | storehouse, door row8
  [23, 1, 1, 2],                                      // treasury nook's own pillar (6x4 was too open) — only
                                                       // rows1-2, so the 24-26 sub-lane has TWO connector rows
                                                       // (3 and 4) back to the 21-22 sub-lane, not one choke tile
  [23, 7, 1, 2],                                      // storehouse's own pillar — rows7-8 ONLY: row6 must stay clear
                                                       // (it's the landing tile under the NE->SE door at row5) and
                                                       // row9 must stay clear (it's the approach tile to the row10 door)
  [18, 2, 1, 2],                                       // free-standing, breaks the col-18 shaft that runs NW's own
                                                       // door straight through SW's own door — an 8-9 thickness read

  // cluster's own south wall (else SW/SE bleed into the tunnel along their
  // whole width, the same bypass bug as the col1/col26 one below) — ONE
  // door now, at 23 only. The col-19 door duplicated a route SW already had
  // (north to NW, east to SE) and merged straight into the long gallery
  // below through the always-open tunnel, both a free bypass and the
  // thickness-9 reading at (19,11-13).
  [17, 10, 3, 1], [20, 10, 3, 1], [24, 10, 3, 1],

  // ══ MIDDLE COMPOUND — LONG GALLERY over TREASURY / CENTRAL MASS / POOL COURT ══

  // gallery's south wall (rows12-13 are the gallery) — doors ONLY at 5-6
  // (into the treasury) and 20-21 (into the pool court); the middle stays
  // sealed on purpose so the mass-ring has NO direct route to the gallery —
  // reaching it costs a full crossing of the treasury or the pool court.
  // Runs the FULL width col1-26: leaving either margin column open turns it
  // into a free bypass corridor past every door below.
  [1, 14, 4, 1], [7, 14, 13, 1], [22, 14, 5, 1],
  [6, 12, 1, 2],                                       // free-standing, IN the gallery — the hall's own col-4 tunnel
                                                       // door sits one column from this treasury door, and with
                                                       // tunnel11 wide open between them the two merged into a
                                                       // thickness-8 shaft; forces the approach onto col5 instead

  // TREASURY (cols1-10, rows15-21): two spur walls and a plinth (a fallen
  // pillar) so the 10x7 footprint doesn't read as one flat slab. The col-8
  // spur is only 2 tall (15-16) — 3 tall sealed the cols9-10 strip off the
  // rest of the room except through the row-16 door, an 11-tile dead end.
  // The col-3 spur runs the full rows15-19 (not just 17-19) — shortened it
  // left cols1-7 as one unbroken 7-wide band at rows15-16, thickness 7.
  // rows20-21 stay BOTH open below it so west-of-3 keeps two crossing rows,
  // not one choke tile.
  [8, 15, 1, 2],
  [3, 15, 1, 5],
  [5, 19, 2, 2],
  [9, 18, 1, 3],                                       // free-standing, closes the cols9-10 shaft between the
                                                       // row-16 and row-20 doors that was reading thickness 7
  [7, 19, 1, 2],
  [5, 17, 1, 2],                                       // free-standing — col5 ran open from the tunnel11 gap all the
                                                       // way down to the plinth at row19, the last thickness-8 tile
  [7, 15, 1, 2],                                       // free-standing — cols7-8 at rows15-17 were the cheapest
                                                       // route the rush-BFS found: undotted (thickness>3) the
                                                       // whole way from the col8 spur's end to the gallery door

  // treasury | mass-ring, doors at row16, row20
  [11, 15, 1, 1], [11, 17, 1, 3], [11, 21, 1, 1],

  // THE CENTRAL MASS — the five dens ring this
  [12, 17, 5, 3],

  // mass-ring | pool court — doors at row16 and row20, MIRRORING the
  // treasury-side col11 doors exactly. The mass fills cols12-16 wall to
  // wall, so the "ring" is really two separate alcoves (north of it,
  // south of it) rather than a loop; each alcove needs its own door on
  // BOTH sides or it is a dead end — row18/21 originally only lined up
  // with the south alcove, leaving the north alcove (11 tiles) with a
  // single door, the pocket the bench caught
  [17, 15, 1, 1], [17, 17, 1, 3], [17, 21, 1, 1],

  // POOL COURT texture: the water breaks up the middle, but the strips
  // flanking it (18-19 and 24-26, above and below the water band) ran
  // thickness 7-9 the whole way. Col24 is the ONLY bridge from the
  // cols24-26 corner back to the rest of the court (no door reaches that
  // corner at row14 or row22) — a 2-tall nub there sealed it into a
  // 17-tile unreachable island, so those two are 1-tall, not 2.
  [19, 15, 1, 2], [24, 16, 1, 1], [19, 20, 1, 2], [24, 20, 1, 1],

  // middle compound's south wall — doors ONLY at 6-7 (treasury) and 19-20
  // (pool court), same seal-the-middle logic as row14: the mass-ring has no
  // direct route to the tunnel either, full width col1-26
  [1, 22, 5, 1], [8, 22, 11, 1], [21, 22, 6, 1],

  // ══ BOTTOM COMPOUND — ANTECHAMBER between STOREROOM and SOUTH COURTYARD, SPAWN COURT ══

  // bottom compound's north wall — doors ONLY at 6-7 (storeroom) and 21-22
  // (south courtyard); antechamber gets NO direct door to the tunnel, full
  // width col1-26. Reaching antechamber/spawn from the tunnel costs a full
  // crossing of one of its two neighbours.
  [1, 24, 5, 1], [8, 24, 13, 1], [23, 24, 4, 1],

  // STOREROOM (1-9,25-29) | ANTECHAMBER (11-17,24-27), door row26
  [10, 24, 1, 2], [10, 27, 1, 3],

  // ANTECHAMBER | SOUTH COURTYARD (19-26,25-30), door row27
  [18, 24, 1, 3], [18, 28, 1, 5],

  // antechamber's south wall, door at 13-14, into the spawn approach
  [11, 28, 2, 1], [15, 28, 3, 1],
  [13, 25, 2, 2],                                       // free-standing, breaks the col13-14 shaft that ran from
                                                       // the antechamber straight through the row-28 door into
                                                       // spawn court — thickness 7-8 for six rows in a straight line
  [11, 30, 1, 2], [15, 30, 1, 2],                       // free-standing, flank the spawn approach — the rush-BFS's
                                                       // first four tiles (13,29)-(13,32) were undotted plaza

  // storeroom's own plinth (fallen pillar) and a second spur for texture
  [4, 26, 2, 2],
  [7, 27, 1, 2],
  [6, 25, 1, 3],                                       // free-standing — col6 threaded straight from the tunnel
                                                       // door through the row-30 door too, a rows23-32 shaft that
                                                       // read thickness 9-12 the whole way down. THREE tall, not
                                                       // four: four sealed the whole west half of the room behind
                                                       // a single tile at row29 (the only surviving crossing row) —
                                                       // three leaves both row28 and row29 as crossing rows.

  // storeroom's south wall, door at 5-6
  [1, 30, 4, 1], [7, 30, 3, 1],

  // south courtyard's broken statue plinth and a spur for texture
  [22, 27, 2, 2],
  [24, 25, 1, 3],
  [21, 26, 1, 2],                                       // free-standing, breaks the col-21 shaft under its own north door

  // south courtyard's south wall — SEALED, no door: its only two ways in are
  // the north door (tunnel) and the west door (antechamber). The col-18 wall
  // above now runs the full rows28-32 so spawn court can't slip in sideways
  // and skip the antechamber choke. Row32 under it is dead stone, not floor
  // — sealing row31 with no door orphaned it, so it joins the mass instead
  // of sitting there as an unreachable pocket.
  [19, 31, 8, 1], [19, 32, 8, 1],
];

/* The oasis: impassable water, its own obstacle, sitting inside the pool
 * court exactly as the reference has it — no wall drawn around it, the pool
 * itself is the obstacle. */
const WATER = [[20, 17, 4, 3]];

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

/* Dot policy: every tile in a passage 3 tiles wide or narrower carries a
 * dot, so crossing a narrow room or corridor always costs — a dot pattern
 * that can be dodged around is decoration, not structure. Courts 4+ wide
 * stay bare sand. Same reasoning as draft 2; it is a property of the dot
 * ECONOMY, not of that draft's geometry, so it travels unchanged. */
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
