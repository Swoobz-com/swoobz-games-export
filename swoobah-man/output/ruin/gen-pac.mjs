/* GEN-PAC — a Pac-Man maze: VARIED wall islands in a loop network, not a lattice.
 *
 * Tim: "add more walls in there like in pac man so you won't run into a dead wall."
 *
 * That is a diagnosis of `gen-ruin.mjs`, and a correct one. The ruin generator
 * builds from LATITUDES — full-width lines of stone with two gaps — so play is
 * "run along a wall hunting for the gap, then backtrack". Pac-Man is the
 * opposite shape: lots of small wall islands with corridor all the way around
 * every one of them, so you are never stopped, only turned.
 *
 * THE PROPERTY THAT MATTERS IS NOT "more walls", IT IS DEGREE.
 *   • a DEAD END is an open tile with fewer than two open neighbours. Pac-Man
 *     has none, and the shipped Swoobah board has none by explicit design.
 *   • a wall you "run into" is really a tile whose only way on is back the way
 *     you came. So the generator's job is: maximise wall, subject to EVERY open
 *     tile keeping at least two ways out, and the whole board staying one piece.
 *
 * WHY THE FIRST VERSION LOOKED WRONG, AND WHY ITS NUMBERS DID NOT SAY SO. It
 * carved a period-3 lattice and then filled single corridor cells back in at
 * random, keeping a fill only if the invariant survived. The invariant DID
 * survive — 22x44 measured 0 dead ends, 238 junctions, connected — but nearly
 * every trial fill was rejected, so what shipped was the bare lattice. Flood-fill
 * that board and it is 80 islands of which 66 are the IDENTICAL 2x2: an 82.5%
 * share over just three distinct box shapes. Under Tim's camera the ground
 * squashes by 0.50, so a 2-wide-by-2-tall block DRAWS 2 wide by 1 tall — a
 * horizontal bar. A near-uniform field of horizontal bars is exactly the "run
 * along it hunting for the gap" shape he asked us to remove. It also carried 85
 * two-by-two blocks of OPEN floor, because an even width mirrors a centre
 * corridor back 2 wide and nothing was counting them. Every number in the report
 * was green and the picture was the old failure — hence the size histogram, the
 * court count and the repair count below, which are the three measurements that
 * would have caught it.
 *
 * METHOD — BAND PACKING, then MERGE. Place islands; do not carve corridors.
 *   1. Ring the interior with a 1-tile corridor (row 1, row H-2, col 1, col W-2).
 *      That is Pac-Man's outer loop and it makes every corridor row and column
 *      reachable from every other before a single island exists.
 *   2. Partition rows 2..H-3 into BANDS of varied height separated by exactly one
 *      full-width corridor row, and partition each band's columns into ISLANDS of
 *      varied width separated by exactly one corridor column. Both partitions fill
 *      EXACTLY, so a corridor is never 2 wide and an island never touches another.
 *      Every open tile now has two exits by construction: corridor rows run the
 *      full width, corridor columns run the full band, and both ends of both meet
 *      the outer ring. Zero dead ends, connected, and zero 2x2 open blocks —
 *      proved by construction, not by inspection.
 *   3. MERGE across bands. Step 2 alone leaves every corridor row unbroken from
 *      wall to wall, which is its own kind of uniform. So adjacent islands that
 *      overlap in column are joined THROUGH the corridor row between them: equal
 *      spans give a tall rectangle, offset spans give an L, S or T. This is the
 *      only step that can break the invariant (it cuts a corridor row), so every
 *      merge is trialled and rolled back unless dead-ends stay at 0 and the board
 *      stays connected. Measured at 25x50: 21 trialled, 20 kept, and it is what
 *      turns 46 rectangles into 27 L, T and S shapes.
 *   4. Mirror left-right. Pac-Man reads as designed rather than generated.
 *      An ODD width is preferred: the centre column mirrors onto itself, so it can
 *      be a proper 1-wide corridor. On an EVEN width a mirrored centre corridor
 *      comes back 2 wide — that is where the old board's 85 courts came from — so
 *      every band on an even board must carry a CENTRED island instead. Both
 *      parities therefore measure 0 courts; the even ones just never get a
 *      vertical route straight down the middle.
 *
 * TALL BEATS WIDE, because of the camera. Screen-square is footprint-tall: one
 * row draws half a tile, so an island must be about twice as tall as it is wide
 * to read square. Hence the height menu starts at 2 and reaches 4, the width menu
 * centres on 2, and merged islands (height h1+1+h2) are the ones that read as
 * proper Pac-Man blocks rather than bars.
 *
 * Deterministic: the LCG below with a fixed seed, no Math.random and no clock, so
 * a given (W,H,seed) is always the same board and a gate can replay it. The mask
 * runs the product through ToInt32, which is spec-exact on a double, so the
 * sequence is identical on every engine.
 *
 * SWEPT, not spot-checked: every board from 12x24 to 44x88 on six seeds — 198 in
 * all — re-audited from LAYOUT alone by an outside script rather than from these
 * counters. 0 dead ends, 0 disconnections, 0 asymmetric cells, 0 courts, 0
 * repairs, on both parities.
 *
 * NOTE ON DOT DENSITY. Corridors here are one tile wide, so the `thickness <= 3`
 * rule dots EVERY open tile — 42.1% of the board at 25x50 against the ruin's
 * ~33%. A Pac-Man board therefore reaches a given dot count on far less ground,
 * which is why it can be smaller AND have a bigger tile.
 */

/* Island widths (left half, pre-mirror) and band heights. Menus rather than
 * ranges, because the shape mix is a deliberate DISTRIBUTION and not a spread:
 * width centres on 2 with real 3s and 4s, height on 2-3 reaching 4, and the
 * merge pass then stacks pairs into 6-to-9-tall blocks. Measured at 25x50 that
 * produces 46 islands over 15 distinct areas, the commonest holding 13.0% —
 * against the 45% ceiling that separates "varied" from "lattice", and against
 * the old generator's 66 identical 2x2s at 82.5%.
 *
 * These two menus also set the DENSITY, and density is what fixes the board size:
 * a dot lands on every open tile, so "505 dots" is "505 open tiles", and at 57.9%
 * wall that is 25x50 exactly. Trimming them to [1,1,2,2,3] / [2,2,3,3] thins the
 * wall to 54.7% and moves the nearest-505 board to 24x48 (501 dots, a 0.69px
 * bigger tile) — measured, and rejected: at 54.7% the islands stop reading as
 * blocks and the board becomes a mesh of 1-wide fences. Density is the look. */
const W_MENU = [1, 1, 2, 2, 3, 3, 4];
const H_MENU = [2, 2, 2, 3, 3, 4];
const MERGE_P = 0.90;   // trialled, not applied — see step 3; 20 of 21 survived at 25x50

/* Exact-fill partition: lay pieces from `menu` separated by EXACTLY ONE corridor
 * and land on the far edge with no remainder. The `left - w === 1` clause is the
 * whole safety of it — a leftover of 1 would be a corridor with nothing behind
 * it, i.e. a 2-wide corridor after mirroring or a stranded lane, so the piece
 * absorbs it instead. */
function runs(space, menu, rnd) {
  const out = [];
  let left = space;
  while (left > 0) {
    let w = menu[Math.floor(rnd() * menu.length)];
    if (w > left) w = left;
    if (left - w === 1) w = left;
    out.push(w);
    left -= w + 1;
  }
  return out;
}

export function makePac(W, H, opts = {}) {
  let seed = opts.seed || 0x5eed1;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const wMenu = opts.wMenu || W_MENU;
  const hMenu = opts.hMenu || H_MENU;
  const mergeP = opts.mergeP == null ? MERGE_P : opts.mergeP;

  const mir = (c) => W - 1 - c;
  const M = Math.ceil(W / 2) - 1;      // last column of the left half
  const EVEN = W % 2 === 0;

  /* ── 1. the outer ring. Everything starts open; the perimeter is stone and
   * row 1 / row H-2 / col 1 / col W-2 are left as corridor forever, so the loop
   * around the inside of the wall exists before any island is placed. */
  const g = Array.from({ length: H }, () => Array(W).fill(' '));
  for (let c = 0; c < W; c++) { g[0][c] = '#'; g[H - 1][c] = '#'; }
  for (let r = 0; r < H; r++) { g[r][0] = '#'; g[r][W - 1] = '#'; }

  /* ── 2. bands of varied height, each packed with islands of varied width ── */
  const bands = [];
  if (H >= 10 && W >= 11) {
    let r = 2;
    for (const h of runs(H - 4, hMenu, rnd)) {
      /* Whether the band's last island sits ON the mirror axis (a centred island)
       * or stops one column short of it (a 1-wide centre corridor) is a coin
       * flip. On an EVEN board only the centred form is legal: a corridor at the
       * axis mirrors back 2 wide, and a 2-wide corridor is a court. */
      const centred = EVEN || rnd() < 0.5;
      const target = centred ? M : M - 1;
      /* WIDTH IS CAPPED BY THE BAND'S HEIGHT, because the camera squashes rows by
       * 0.50: an island w wide and h tall DRAWS w by h/2, so its screen aspect is
       * 2w/h. Left uncapped, a 5-wide island in a 2-tall band draws 5 by 1 — the
       * exact horizontal bar this rewrite exists to kill. Capping at w <= h+1
       * holds every island under a 3:1 screen aspect and most near square. */
      const menu = wMenu.filter((w) => w <= h + 1);
      const isl = [];
      let c = 2;
      for (const w of runs(target - 1, menu.length ? menu : [1], rnd)) { isl.push({ c0: c, w, r0: r, h }); c += w + 1; }
      for (const s of isl) {
        for (let rr = s.r0; rr < s.r0 + s.h; rr++) {
          for (let cc = s.c0; cc < s.c0 + s.w; cc++) { g[rr][cc] = '#'; g[rr][mir(cc)] = '#'; }
        }
      }
      bands.push({ r0: r, h, corr: r + h, isl });
      r += h + 1;
    }
  }

  const inB = (c, r) => r >= 0 && r < H && c >= 0 && c < W;
  const open = (c, r) => inB(c, r) && g[r][c] !== '#';

  /* TUNNEL ROWS WRAP, so degree must wrap with them. Counting a tunnel mouth as
   * a dead end is what made the first run of this report 10 dead ends on a board
   * that has none: the mouth's missing neighbour is the far side of the board,
   * and `maze.js:isTunnel` already carries players through it. Set by the
   * fixtures below, so this closure reads the live array rather than a copy. */
  let TUNNELS = [];
  const nbrs = (c, r) => {
    const out = [];
    if (open(c, r - 1)) out.push([c, r - 1]);
    if (open(c, r + 1)) out.push([c, r + 1]);
    const wrap = TUNNELS.includes(r);
    const L = c - 1 < 0 ? (wrap ? W - 1 : -1) : c - 1;
    const R = c + 1 >= W ? (wrap ? 0 : -1) : c + 1;
    if (L >= 0 && open(L, r)) out.push([L, r]);
    if (R >= 0 && open(R, r)) out.push([R, r]);
    return out;
  };
  const degree = (c, r) => nbrs(c, r).length;

  const connected = () => {
    let s = null;
    for (let r = 0; r < H && !s; r++) for (let c = 0; c < W; c++) if (open(c, r)) { s = [c, r]; break; }
    if (!s) return false;
    const seen = new Set([s[1] * W + s[0]]);
    const st = [s];
    while (st.length) {
      const [c, r] = st.pop();
      for (const [nc, nr] of nbrs(c, r)) {
        const k = nr * W + nc;
        if (seen.has(k)) continue;
        seen.add(k); st.push([nc, nr]);
      }
    }
    let tot = 0;
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (open(c, r)) tot++;
    return seen.size === tot;
  };

  const noDeadEnds = () => {
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      if (open(c, r) && degree(c, r) < 2) return false;
    }
    return true;
  };

  /* ── the tunnels, chosen BEFORE the merge pass so a merge can never be cut in
   * half by one later. They land on real between-band corridor rows, which are
   * already open wall-to-wall, so carving them costs exactly the two border
   * cells and cannot strand anything. */
  const corrRows = bands.map((b) => b.corr).filter((x) => x > 1 && x < H - 2);
  const nearestCorr = (want, taken) => {
    let best = null;
    for (const x of corrRows) {
      if (taken.includes(x)) continue;
      if (best == null || Math.abs(x - want) < Math.abs(best - want)) best = x;
    }
    return best;
  };
  const t1 = nearestCorr(Math.round(H * 0.32), []);
  const t2 = nearestCorr(Math.round(H * 0.68), [t1]);
  const TUNNEL_ROWS = [t1, t2].filter((x) => x != null).sort((a, b) => a - b);
  for (const r of TUNNEL_ROWS) { g[r][0] = ' '; g[r][W - 1] = ' '; }
  TUNNELS = TUNNEL_ROWS;

  /* ── 3. MERGE across bands: join two vertically overlapping islands through the
   * corridor row between them. Equal spans give a tall rectangle, offset spans an
   * L or an S, a wider-over-narrower a T. This is the one step that removes a
   * route, so each merge is applied, VERIFIED on the whole board, and rolled back
   * on failure. Each island takes part at most once, so shapes stay readable
   * instead of growing into a blob. */
  let merges = 0, mergeTries = 0, mergeRejects = 0;
  for (let k = 0; k + 1 < bands.length; k++) {
    const cr = bands[k].corr;
    if (TUNNEL_ROWS.includes(cr)) continue;
    for (const A of bands[k].isl) {
      if (A.tied) continue;
      for (const B of bands[k + 1].isl) {
        if (B.tied) continue;
        const lo = Math.max(A.c0, B.c0), hi = Math.min(A.c0 + A.w - 1, B.c0 + B.w - 1);
        if (hi < lo) continue;
        if (rnd() >= mergeP) continue;
        mergeTries++;
        for (let cc = lo; cc <= hi; cc++) { g[cr][cc] = '#'; g[cr][mir(cc)] = '#'; }
        if (!noDeadEnds() || !connected()) {
          for (let cc = lo; cc <= hi; cc++) { g[cr][cc] = ' '; g[cr][mir(cc)] = ' '; }
          mergeRejects++;
          continue;
        }
        A.tied = true; B.tied = true; merges++;
        break;
      }
    }
  }

  /* ── 4. REPAIR — kept as a safety net, not as a strategy. Steps 1-3 hold the
   * no-dead-end invariant by construction and by rollback, so this pass is
   * expected to fix NOTHING; `repairs` is reported precisely so that a run which
   * starts leaning on it is visible immediately. Every degree-1 tile would get a
   * second exit opened beside it, mirrored, repeating because opening a cell can
   * itself create a new degree-1 tile. Bounded, and it reports non-convergence. */
  let repairs = 0, pass = 0;
  for (; pass < 12; pass++) {
    let fixed = 0;
    for (let r = 1; r < H - 1; r++) {
      for (let c = 1; c < W - 1; c++) {
        if (!open(c, r) || degree(c, r) >= 2) continue;
        /* open the walled neighbour with the most open tiles beyond it, so the
         * repair joins the network instead of growing a longer spur */
        let best = null, bs = -1;
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nc = c + dc, nr = r + dr;
          if (nc < 1 || nc >= W - 1 || nr < 1 || nr >= H - 1) continue;
          if (open(nc, nr)) continue;
          const s2 = degree(nc, nr);
          if (s2 > bs) { bs = s2; best = [nc, nr]; }
        }
        if (!best) continue;
        g[best[1]][best[0]] = ' ';
        g[best[1]][mir(best[0])] = ' ';
        fixed++; repairs++;
      }
    }
    if (!fixed) break;
  }

  /* ── the ISLAND HISTOGRAM, measured off the FINISHED grid by flood-filling wall
   * components rather than off the placement list, so it reports the shapes a
   * player sees — merged pairs counted once, as one island. The perimeter is a
   * single component (rows 0/H-1 join the two side strips) and is dropped; no
   * island touches it, because of the outer ring in step 1. A component whose
   * area is smaller than its bounding box is an L or a T. */
  const seenW = new Set();
  const areaHist = new Map();
  const boxHist = new Map();
  let islands = 0, shaped = 0, biggest = 0;
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      if (g[r][c] !== '#' || seenW.has(r * W + c)) continue;
      const cells = [], st = [[c, r]];
      seenW.add(r * W + c);
      let onEdge = false;
      while (st.length) {
        const [cc, rr] = st.pop();
        cells.push([cc, rr]);
        if (cc === 0 || rr === 0 || cc === W - 1 || rr === H - 1) onEdge = true;
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nc = cc + dc, nr = rr + dr;
          if (!inB(nc, nr) || g[nr][nc] !== '#' || seenW.has(nr * W + nc)) continue;
          seenW.add(nr * W + nc); st.push([nc, nr]);
        }
      }
      if (onEdge) continue;
      let c0 = W, c1 = 0, r0 = H, r1 = 0;
      for (const [cc, rr] of cells) {
        if (cc < c0) c0 = cc; if (cc > c1) c1 = cc;
        if (rr < r0) r0 = rr; if (rr > r1) r1 = rr;
      }
      const bw = c1 - c0 + 1, bh = r1 - r0 + 1;
      islands++;
      if (cells.length < bw * bh) shaped++;
      const key = cells.length;
      areaHist.set(key, (areaHist.get(key) || 0) + 1);
      const bk = `${bw}x${bh}` + (cells.length < bw * bh ? '·L' : '');
      boxHist.set(bk, (boxHist.get(bk) || 0) + 1);
      if ((areaHist.get(key) || 0) > biggest) biggest = areaHist.get(key);
    }
  }

  /* COURTS — 2x2 blocks of open floor. Pac-Man corridors are 1 wide; a court is
   * the ruin generator's look, not this one, so the count is reported rather than
   * assumed. Steps 1-2 cannot make one (both partitions fill exactly) and step 3
   * only removes floor, so an odd-width board measures 0. */
  let courts = 0;
  for (let r = 0; r < H - 1; r++) for (let c = 0; c < W - 1; c++) {
    if (open(c, r) && open(c + 1, r) && open(c, r + 1) && open(c + 1, r + 1)) courts++;
  }

  /* GATE on the top wall, SPAWN low and central, both snapped to real corridor */
  const midCol = Math.floor(W / 2);
  const nearestOpen = (c0, r0) => {
    let best = null, bd = 1e9;
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      if (!open(c, r)) continue;
      const d = (c - c0) ** 2 + (r - r0) ** 2;
      if (d < bd) { bd = d; best = { col: c, row: r }; }
    }
    return best;
  };
  const GATE = nearestOpen(midCol, 1);
  const sp = nearestOpen(midCol, H - 3);
  const SPAWN = { col: sp.col, row: sp.row, dir: 'left' };

  /* dots on every open tile — corridors are 1 wide, so the thickness<=3 cut
   * from the ruin build catches all of them; the tunnel MOUTHS stay bare, as
   * the shipped board does.
   *
   * MOUTH IS EXPORTED AND MUST MATCH `isTunnel()` IN js/maze.js, WHICH IS THE
   * OTHER HALF OF THE SAME CONSTANT. This decides which tiles carry no dot;
   * `isTunnel()` decides which tiles run at tunnel SPEED. They were both a bare
   * literal 5 written twice in two files, which agreed by luck rather than by
   * construction. Move one without the other and you get either ground where a
   * hunter is slow but there is nothing to collect, or dots that are eaten at
   * tunnel speed. Measured on the 25x50 board: a one-sided change to 4 leaves 4
   * such tiles, to 3 leaves 8, and widening to 6 puts 4 dots inside the mouth.
   *
   * 4 rather than 5 because 5 is 10 of 25 columns — 40% of the width of this
   * narrower board, against 35.7% on the 28-wide one it inherited the number
   * from. NOTE, because the two available measures disagree and the reader
   * deserves both: as a share of WALKABLE tiles the mouth is 6.10% of the old
   * board and only 3.80% of this taller one at mouth 5, so by that measure the
   * tunnel was already less generous here before this change and 4 makes it
   * less again (3.0%). The width fraction is what was chosen. */
  const MOUTH = 4;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (g[r][c] === ' ') g[r][c] = '.';
  for (const r of TUNNEL_ROWS) {
    for (let c = 0; c < MOUTH; c++) if (g[r][c] === '.') g[r][c] = ' ';
    for (let c = W - MOUTH; c < W; c++) if (g[r][c] === '.') g[r][c] = ' ';
  }
  g[GATE.row][GATE.col] = ' ';
  for (const [c, r] of [[1, 2], [W - 2, 2], [1, H - 3], [W - 2, H - 3]]) {
    if (open(c, r)) g[r][c] = 'o';
  }

  const LAYOUT = g.map((row) => row.join(''));
  let dots = 0, openN = 0, wall = 0, dead = 0, deg3 = 0;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = g[r][c];
    if (ch === '#') { wall++; continue; }
    openN++;
    if (ch === '.' || ch === 'o') dots++;
    const d = degree(c, r);
    if (d < 2) dead++;
    if (d >= 3) deg3++;
  }
  return {
    W, H, LAYOUT, TUNNEL_ROWS, GATE, SPAWN,
    dots, open: openN, wall, deadEnds: dead, junctions: deg3,
    connected: connected(), wallPct: 100 * wall / (W * H),
    repairs, repairPasses: pass, converged: pass < 12,
    courts, islands, shaped, merges, mergeTries, mergeRejects,
    areaHist: [...areaHist.entries()].sort((a, b) => a[0] - b[0]),
    boxHist: [...boxHist.entries()].sort((a, b) => b[1] - a[1]),
    topShare: islands ? 100 * biggest / islands : 0,
    distinctSizes: areaHist.size,
  };
}

/** (W,H) nearest `target` dots that also draws SQUARE under the camera squash.
 *  Screen-square is H = W/squash: one row draws half a tile, so a board that is
 *  square on screen is twice as tall as it is wide in TILES. The tile is 412/W,
 *  so ties break toward the SMALLER W — a bigger tile is most of the reason to
 *  prefer a Pac-Man board over the ruin's in the first place. Boards that fail
 *  the invariant are not candidates at all.
 *
 *  At the menus above this returns 25x50: 505 dots on the nose, 57.9% wall, tile
 *  16.48px, drawing 412 x 412. THE TILE IS THE THING THAT GAVE. 505 dots is 505
 *  open tiles, so the board area and the wall fraction are locked together —
 *  1 - 505/(2W^2) is 47.8% wall at W=22 and 59.6% at W=25 — and a maze under
 *  ~55% wall is no longer made of blocks. 16.48px still beats the shipped
 *  14.71px by 12%; the 18.73px of the old 22x44 lattice was only ever available
 *  at 44% wall, which is what made it a lattice. */
export function searchPacSquare(target, squash = 0.5, lo = 12, hi = 44, opts = {}) {
  let best = null;
  for (let w = lo; w <= hi; w++) {
    const h = Math.round(w / squash);
    const b = makePac(w, h, opts);
    if (b.deadEnds || !b.connected) continue;
    const d = Math.abs(b.dots - target);
    if (!best || d < best.d || (d === best.d && w < best.W)) {
      best = {
        d, W: w, H: h, dots: b.dots, wallPct: b.wallPct, tile: 412 / w,
        courts: b.courts, islands: b.islands, repairs: b.repairs, topShare: b.topShare,
      };
    }
  }
  return best;
}

export default makePac;
