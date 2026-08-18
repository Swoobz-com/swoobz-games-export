/* GEN-RUIN — layout-D's design language, parameterised by height.
 *
 * D is hand-declared for 28x34. Sizing the board against the dot budget means
 * building it at several heights, so its rules are lifted here as a generator.
 * Nothing new is invented: the latitudes, the JAMB, the free-standing stones,
 * the two tunnel rows, the thickness<=3 dot cut and the four corner orbs are all
 * D's, and at H=34 this reproduces boards of the same character.
 *
 * WIDTH IS PINNED AT 28 and is not a parameter. Width binds the render scale —
 * 28 columns is what keeps the on-screen tile at 14.6px on a 412px phone — and
 * Tim's "je mag veel grotere map geven" was answered in session 5 by taking the
 * height and leaving the width alone. Height is free; width is not.
 *
 * DETERMINISTIC BY CONSTRUCTION. No Math.random anywhere: the scatter is an LCG
 * seeded by the row index, so the same H always yields the same board and a
 * gate can replay it.
 *
 *   import { makeRuin, searchHeight } from './gen-ruin.mjs'
 *   makeRuin(48)              -> { W, H, LAYOUT, TUNNEL_ROWS, GATE, SPAWN, dots }
 *   searchHeight(500)         -> the height whose dot count is nearest 500
 */
const W_REF = 28;             // the width every column literal below was authored at
const JAMB = 2;
const LAT_EVERY = 5;          // D's six latitudes over 34 rows average 5.2 apart

/* the two gap pairs, alternated latitude to latitude so no straight vertical run
 * survives — D offsets every gap from the one above it and this is that rule */
const GAP_SETS = [
  [[10, 12], [22, 24]],
  [[5, 7], [17, 19]],
  [[8, 10], [20, 22]],
  [[9, 11], [17, 19]],
  [[7, 9], [19, 21]],
  [[10, 12], [21, 23]],
];
const JOGS = [[0, -1, 1], [0, -1, 1], [0, -1, 1], [1, 0, -1], [0, -1, 1], [0, 1, -1]];

export function makeRuin(H, W = W_REF) {
  /* The gap and jog literals were authored against a 28-wide board. Widening
   * the compound must move them with it or the latitudes' gaps drift toward one
   * side and the "no straight vertical run" property they exist for is lost. */
  const sx = (c) => Math.round(c * W / W_REF);
  const GAP_SETS_W = GAP_SETS.map((set) => set.map(([a, b]) => [sx(a), sx(b)]));

  const TUNNEL_ROWS = [Math.round(H * 0.32), Math.round(H * 0.68)];
  const mid = Math.floor(W / 2) - 1;
  const GATE = { col: mid, row: 1 };
  const SPAWN = { col: mid, row: H - 2, dir: 'left' };

  const WALLS = [
    [0, 0, W, 1], [0, H - 1, W, 1], [0, 1, 1, H - 2], [W - 1, 1, 1, H - 2],
  ];

  /* THE MASS — the monolith the dens ring, kept at the board's own centre */
  const massR = Math.round(H / 2) - 1;
  WALLS.push([mid - 1, massR, 5, 3]);

  /* free-standing stones in the courts. An LCG on the row index, so this is a
   * scatter and not a pattern, and it is the same scatter every run. */
  let seed = 0x2f6e2b1;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let r = 3; r < H - 3; r += 3) {
    if (Math.abs(r - massR) < 4) continue;
    const n = 1 + Math.floor(rnd() * 2);
    for (let i = 0; i < n; i++) {
      const c = 2 + Math.floor(rnd() * (W - 6));
      const w = 1 + Math.floor(rnd() * 4), h = 1 + Math.floor(rnd() * 2);
      if (c + w > W - 2) continue;
      WALLS.push([c, r, w, h]);
    }
  }

  /* the latitudes */
  const lats = [];
  for (let row = 4, i = 0; row < H - 3; row += LAT_EVERY, i++) {
    lats.push({ row, jog: JOGS[i % JOGS.length], gaps: GAP_SETS_W[i % GAP_SETS_W.length] });
  }
  for (const { row, jog, gaps } of lats) {
    const cuts = [];
    let c = 1;
    for (const [g0, g1] of gaps) { cuts.push([c, g0 - 1]); c = g1 + 1; }
    cuts.push([c, W - 2]);
    cuts.forEach(([a, b], i) => {
      if (b < a) return;
      const r = row + (jog[i % jog.length] || 0);
      if (r < 1 || r > H - 2) return;
      WALLS.push([a, r, b - a + 1, 1]);
    });
    for (const [g0, g1] of gaps) {
      const room = H - 3 - row;
      if (g0 - 1 >= 1) WALLS.push([g0 - 1, Math.max(1, row - 1), 1, JAMB]);
      if (g1 + 1 <= W - 2) {
        const down = room >= JAMB;
        WALLS.push([g1 + 1, down ? row : Math.max(1, row - JAMB + 1), 1, JAMB]);
      }
    }
  }

  /* the oasis, in a court off-centre as it is in the photo */
  const WATER = [[W - 6, Math.round(H * 0.53), 5, 3]];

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
  for (let r = 0; r < H; r++) {
    if (TUNNEL_ROWS.includes(r)) continue;
    for (let c = 0; c < W; c++) if (g[r][c] === ' ' && thickness(c, r) <= 3) g[r][c] = '.';
  }
  for (const r of TUNNEL_ROWS) for (let c = 5; c < W - 5; c++) if (g[r][c] === ' ') g[r][c] = '.';
  for (const [c, r] of [[1, 2], [W - 2, 2], [1, H - 2], [W - 2, H - 2]]) if (g[r][c] !== '#') g[r][c] = 'o';

  const LAYOUT = g.map((row) => row.join(''));
  let dots = 0, open = 0, wall = 0;
  for (const row of LAYOUT) for (const ch of row) {
    if (ch === '.' || ch === 'o') dots++;
    if (ch === '#') wall++; else open++;
  }
  return { W, H, LAYOUT, TUNNEL_ROWS, GATE, SPAWN, WALLS, WATER, dots, open, wall };
}

/** Smallest height whose dot count is nearest `target`, at a given width. */
export function searchHeight(target, lo = 20, hi = 140, W = W_REF) {
  let best = null;
  for (let h = lo; h <= hi; h++) {
    const b = makeRuin(h, W);
    const d = Math.abs(b.dots - target);
    if (!best || d < best.d) best = { d, h, dots: b.dots, W };
  }
  return best;
}

/** The (W,H) nearest `target` dots that also renders SQUARE on screen.
 *
 *  The camera squashes the ground plane by `squash`, so a board that is square
 *  in TILES draws 1:squash on screen — 2:1 landscape at squash 0.50. Screen
 *  square therefore wants H = W / squash, i.e. twice as many rows as columns.
 *  Both readings are returned so the ambiguity is answered rather than guessed. */
export function searchSquare(target, squash = 0.5, lo = 20, hi = 60) {
  let onScreen = null, inTiles = null;
  for (let w = lo; w <= hi; w++) {
    const hScreen = Math.round(w / squash);
    const a = makeRuin(hScreen, w);
    const da = Math.abs(a.dots - target);
    if (!onScreen || da < onScreen.d) onScreen = { d: da, W: w, H: hScreen, dots: a.dots };
    const b = makeRuin(w, w);
    const db = Math.abs(b.dots - target);
    if (!inTiles || db < inTiles.d) inTiles = { d: db, W: w, H: w, dots: b.dots };
  }
  return { onScreen, inTiles };
}

export default makeRuin;
