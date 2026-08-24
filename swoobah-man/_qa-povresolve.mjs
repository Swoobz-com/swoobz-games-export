/* POVRESOLVE — turn the blast-radius sweep's conditionals into numbers.
 *
 * The sweep was run before the camera had any measured parameters, so it had to
 * leave several verdicts open: "flips from cosmetic to broken depending on the
 * near:far ratio — I cannot say whether it is 1.3:1 or 3:1". `_qa-povtemplate`
 * has since measured it off Tim's own drawing. This closes them.
 *
 * Measured lock:  Kx 1.3125 (horizontal)  ·  Ky 1.500 (vertical)
 *                 wall extrusion CONSTANT in screen px (105 -> 106, x1.010)
 *
 * NORMALISATION — the one choice that decides most of these. The near (south)
 * edge is the widest row, so it is the row that binds the view width. Pin the
 * near edge to the CURRENT board width and everything else shrinks inward:
 * no tile ever grows, the board never overflows, and the cost is unused screen
 * at the far edge. Pinning the far edge instead needs 294px of a 226px view.
 * There is no third option, so this is not a preference.
 *
 * Usage: node _qa-povresolve.mjs
 */
const KX = 1.3125, KY = 1.500;

/* the shipped board and the ruin candidate — the projection has to answer for
 * both, because which one ships is still open */
const BOARDS = [
  { name: 'SHIPPED  js/maze.js', W: 28, H: 31, TILE: 8, PAD: 1 },
  { name: 'RUIN     layout-D',   W: 28, H: 34, TILE: 8, PAD: 1 },
];

const WALL_H = 1.75;              // tiles, from _qa-ruinshot.mjs
const PURSUER_WID = 6.5;          // game.js:732, half-width
const PURSUER_LEN = 10;           // game.js:731
const SQUASH = 0.68;

const deg = (r) => r * 180 / Math.PI;
const line = (s = '') => console.log(s);

line();
line('  POVRESOLVE — the sweep\'s open conditionals, closed against the measured lock');
line('  ' + '─'.repeat(76));
line(`  Kx ${KX}   Ky ${KY}   extrusion constant   near edge pinned to current board width`);

for (const B of BOARDS) {
  const { name, W, H, TILE } = B;
  const boardH = H * TILE * SQUASH;

  /* near edge pinned: s(H) = 1 => near tile = TILE; far tile = TILE / KX */
  const kx = KX - 1, ky = KY - 1;
  const s = (u) => 1 / (1 + kx * (1 - u / H));
  const yDen = H * (1 + ky / 2);
  const gy = (u) => boardH * (u + ky * u * u / (2 * H)) / yDen;
  const gx = (col, u) => (col - W / 2) * TILE * s(u);

  const tileNear = TILE * s(H), tileFar = TILE * s(0);
  const rowNear = gy(H) - gy(H - 1), rowFar = gy(1) - gy(0);

  line();
  line(`  ${name}   ${W} x ${H} @ ${TILE}px`);
  line('  ' + '─'.repeat(76));
  line(`    tile width    near ${tileNear.toFixed(2)}px   far ${tileFar.toFixed(2)}px   (${((tileFar / tileNear - 1) * 100).toFixed(1)}%)`);
  line(`    row height    near ${rowNear.toFixed(2)}px   far ${rowFar.toFixed(2)}px   (${((rowFar / rowNear - 1) * 100).toFixed(1)}%)`);
  line(`    board width   near ${(W * tileNear).toFixed(1)}px  far ${(W * tileFar).toFixed(1)}px  -> ${((W * tileNear) - (W * tileFar)).toFixed(1)}px of view unused at the far edge`);

  /* ── S2. THE SWIPE AXIS. game.js:2306 reads a swipe as an axis test:
   *      |dx| > |dy| ? horizontal : vertical
   * That is correct only while a north-south corridor is screen-VERTICAL. Under
   * convergence only the centre column is. Walk every column and every depth,
   * take the worst local tangent angle off vertical. It inverts at 45deg. */
  let worst = 0, worstCol = 0;
  for (let col = 0; col <= W; col++) {
    for (let u = 0; u < H; u += 0.25) {
      const dx = gx(col, u + 0.25) - gx(col, u);
      const dy = gy(u + 0.25) - gy(u);
      const a = Math.abs(Math.atan2(dx, dy));
      if (a > worst) { worst = a; worstCol = col; }
    }
  }
  /* and the chord a real swipe actually traces — a player swipes a short stroke,
   * not the whole board; 16px is the deadzone at game.js:2305 */
  const chord = (col) => {
    let mx = 0;
    for (let u = 0; u < H; u += 0.25) {
      let v = u; let d = 0;
      while (v < H && d < 16) { d = Math.hypot(gx(col, v) - gx(col, u), gy(v) - gy(u)); v += 0.25; }
      const a = Math.abs(Math.atan2(gx(col, v) - gx(col, u), gy(v) - gy(u)));
      if (a > mx) mx = a;
    }
    return mx;
  };
  line();
  line(`    S2  SWIPE AXIS  (game.js:2306, |dx|>|dy|)`);
  line(`          worst tangent off vertical   ${deg(worst).toFixed(2)}deg  at col ${worstCol}`);
  line(`          worst 16px-swipe chord       ${deg(chord(0)).toFixed(2)}deg  at the extreme column`);
  line(`          inverts at 45deg  ->  ${deg(worst) >= 45 ? 'BROKEN' : 'SAFE, margin ' + (45 - deg(worst)).toFixed(1) + 'deg'}`);

  /* ── S13. THE PURSUER BOLT. game.js:719-720 says the bolt must stay WIDER
   * than a corridor so it never reads as navigating the maze. The sweep feared
   * the near rows grow past it. With the near edge pinned, no tile grows. */
  const boltW = 2 * PURSUER_WID;
  line();
  line(`    S13 PURSUER BOLT  (${boltW}px wide x ${2 * PURSUER_LEN}px long)`);
  line(`          vs near tile ${tileNear.toFixed(2)}px  ->  ${(boltW / tileNear).toFixed(2)} tiles`);
  line(`          vs far  tile ${tileFar.toFixed(2)}px  ->  ${(boltW / tileFar).toFixed(2)} tiles`);
  line(`          must stay > 1.0 tiles everywhere  ->  ${(boltW / tileNear) > 1 ? 'SAFE — and it grows relatively toward the far edge, never shrinks' : 'BROKEN'}`);

  /* ── L6. THE VIEW BOX. Walls are extruded a CONSTANT screen height, so the
   * far wall row stands wallH above the projected far edge into a PAD of 1. */
  const wallPx = WALL_H * tileNear;
  line();
  line(`    L6  VIEW BOX  (game.js:59-63, PAD ${B.PAD})`);
  line(`          constant extrusion ${WALL_H} x near tile = ${wallPx.toFixed(1)}px of wall above the far edge`);
  line(`          available margin ${B.PAD}px  ->  ${wallPx > B.PAD ? `CLIPPED, need PAD >= ${Math.ceil(wallPx)} (VIEW_H ${H * TILE + 2} -> ${H * TILE + Math.ceil(wallPx) + B.PAD})` : 'fits'}`);

  /* ── S7. THE DEATH BEAT. PURSUER_REACH is a constant BOARD distance sold as a
   * constant-duration beat. Screen distance now varies with where you died. */
  const scr = (u) => TILE * s(u);
  line();
  line(`    S7  DEATH BEAT  (PURSUER_REACH 185 board px, constant duration)`);
  line(`          screen px per board px:  near ${(scr(H) / TILE).toFixed(3)}   far ${(scr(0) / TILE).toFixed(3)}`);
  line(`          apparent bolt speed varies x${(scr(H) / scr(0)).toFixed(3)} depending on where you died`);
  line(`          the beat reads as one beat while that ratio stays under ~1.3  ->  ${(scr(H) / scr(0)) < 1.3 ? 'SAFE' : 'MARGINAL — worth a look, not a blocker'}`);
}

line();
line('  ' + '─'.repeat(76));
line('  WHAT THIS DOES NOT CLOSE');
line('    S12 occlusion / the one-image board cache — architectural, needs a decision');
line('    L7-L10 the cast-cell count gates — polarity depends on clip() vs skip');
line('    S8, S21 ERRATIC\'s flip and the tunnel mouth read — feel, needs a play session');
line();
