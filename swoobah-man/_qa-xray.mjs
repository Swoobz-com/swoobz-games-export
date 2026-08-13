/**
 * _qa-xray.mjs — THE NEVER-OCCLUDE GATE. Does the money, and the cast, actually
 * reach the SCREEN when there is stone between them and the camera?
 *
 * WHY THIS FILE EXISTS AT ALL, AND WHY validate.mjs COULD NOT BE IT.
 *
 * validate.mjs gained a positional check for the same rule: every coin must
 * have an ellipse traced at its own projected centre. That check is real and it
 * is mutation-proven — blank the x-ray branch and it names 152 specific coins.
 * But it runs against a RECORDING stub, and a recording stub cannot see paint
 * order. Reverting the renderer to its old single pass —
 *
 *     for row: coins(row); entities(row); walls(row)
 *
 * — puts the stone back on top of every coin in front of it and undoes this
 * whole change, and validate.mjs stays ALL GREEN through it. That mutation was
 * run; that is the measured result, not a worry. "The object exists" is not
 * verification. The PIXEL is.
 *
 * THE METHOD IS AN A/B PIXEL DIFFERENTIAL, not a colour threshold. Two renders
 * of the identical state, differing in exactly one thing, and the question is
 * which pixels moved:
 *
 *   coins   A = the real board · B = the same board with every orb removed.
 *           A coin reached the screen iff pixels around its projected centre
 *           DIFFER between the two. No hue is named, so this survives a palette
 *           change, the x-ray's 0.62 alpha, and the run-locked grey coins.
 *   cast    A = the sprite at the target tile · B = the sprite parked far away.
 *           Same logic. The target tile is chosen to have STONE DIRECTLY SOUTH,
 *           asserted from the LAYOUT — which is the case the promise was made
 *           about and the one a self-driving bot never produces (learning 13).
 *
 * The occlusion set is re-derived HERE, from the maze LAYOUT and the exported
 * camera (V.povY, V.WALL), never from the renderer's own occlusion table. A
 * gate that asks the renderer which coins it decided to hide is marking its own
 * homework (learning 29).
 *
 * Usage:  node _qa-xray.mjs [port]     (expects `node serve.mjs <port>` running)
 */
import puppeteer from 'puppeteer-core';

const PORT = process.argv[2] || '5188';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
/* Render at 6x logical. At 1x a coin is ~1.6px across and a differential over
 * it is noise; at 6x it is ~10px and the sample box is unambiguous. dscale is
 * derived by the test seam as canvas.width / VIEW_W, so this is the only knob. */
const K = 6;

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 400));

const res = await page.evaluate((K) => {
  const G = window.SwoobahGame, M = window.SwoobahMaze, V = G.VIEW;
  const W = Math.round(V.W * K), H = Math.round(V.H * K);

  const mk = () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    return { c, x: c.getContext('2d', { willReadFrequently: true }) };
  };
  const A = mk(), B = mk();
  const shot = (target, s) => {
    G.__setContextsForTest(target.x, target.c);
    target.x.clearRect(0, 0, W, H);
    G.render(s);
    return target.x.getImageData(0, 0, W, H).data;
  };
  /* Pixels that differ between the two renders inside a box centred on a
   * LOGICAL point. The box is deliberately small — a coin's own footprint —
   * so a difference somewhere else in the row cannot be credited to it. */
  /* MEAN COLOUR over the same box, and the WCAG contrast between two of them.
   *
   * A pixel COUNT cannot express "these two states look the same" — the first
   * version of the lock check counted moved pixels and passed the very defect
   * it was written for, because a state-blind ring still moves when the fill
   * under it changes. What was actually wrong was a COLOUR distance, so that
   * is what is measured. */
  /* Averaged over the COIN'S OWN INK, not over a square box around it. The box
   * is mostly the surface the coin sits on, and averaging that in pulled a
   * measured 3.2:1 separation down to 1.8:1 — the surface is identical in both
   * states, so every surface pixel included is a pixel of pure dilution.
   * `onOff` is the coins-on/coins-off differential, so it marks exactly the
   * pixels the coin layer is responsible for. */
  const meanInk = (d, onA, onB, lx, ly, half) => {
    const cx = Math.round(lx * K), cy = Math.round(ly * K), r = Math.round(half * K);
    let R = 0, G2 = 0, B = 0, n = 0;
    for (let y = cy - r; y <= cy + r; y++) {
      if (y < 0 || y >= H) continue;
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || x >= W) continue;
        const i = (y * W + x) * 4;
        if (onA[i] === onB[i] && onA[i + 1] === onB[i + 1] && onA[i + 2] === onB[i + 2]) continue;
        R += d[i]; G2 += d[i + 1]; B += d[i + 2]; n++;
      }
    }
    return n ? [R / n, G2 / n, B / n] : null;
  };
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const contrast = (a, b) => {
    const la = lum(a), lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  const movedAt = (da, db, lx, ly, half) => {
    const cx = Math.round(lx * K), cy = Math.round(ly * K), r = Math.round(half * K);
    let n = 0;
    for (let y = cy - r; y <= cy + r; y++) {
      if (y < 0 || y >= H) continue;
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || x >= W) continue;
        const i = (y * W + x) * 4;
        if (da[i] !== db[i] || da[i + 1] !== db[i + 1] || da[i + 2] !== db[i + 2] ||
            da[i + 3] !== db[i + 3]) n++;
      }
    }
    return n;
  };

  /* ── the occlusion set, re-derived from LAYOUT + the exported camera ────── */
  const grid0 = M.build();
  const isW = (c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? false : M.isWall(grid0, c, r);
  const occluded = (col, row) => {
    for (let q = row + 1; q < M.H; q++) {
      if (!isW(col, q)) continue;
      return (V.povY(q) - V.WALL) < V.cell(col, row).cy;      // nearest stone only
    }
    return false;
  };

  const orbs = [], hidden = [], openAir = [], bare = [];
  for (let r = 0; r < M.H; r++) {
    for (let c = 0; c < M.W; c++) {
      const k = M.key(c, r);
      const has = grid0.orbs[k] || grid0.power[k];
      if (has) { orbs.push([c, r]); (occluded(c, r) ? hidden : openAir).push([c, r]); }
      else if (!isW(c, r)) bare.push([c, r]);                 // open floor, no coin
    }
  }

  // ── 1. THE COINS ─────────────────────────────────────────────────────────
  const sA = G.newGame();
  const da = shot(A, sA);
  const sB = G.newGame();
  for (let i = 0; i < sB.grid.orbs.length; i++) { sB.grid.orbs[i] = false; sB.grid.power[i] = false; }
  const db = shot(B, sB);

  const coinMoved = (list) => list.map(([c, r]) => {
    const cell = V.cell(c, r);
    return { c, r, n: movedAt(da, db, cell.cx, cell.cy, 1.2) };
  });
  const hid = coinMoved(hidden), open = coinMoved(openAir);
  /* THE CONTROL. Open floor that never had a coin must show ZERO movement
   * between the two renders. Without it, a renderer that repainted the whole
   * board differently would pass every assertion above by accident. */
  const ctrl = coinMoved(bare.slice(0, 60));

  /* ── 1b. THE LOCK SIGNAL MUST REACH THE X-RAYED HALF OF THE BOARD ────────
   * When a run locks, every coin goes grey. That is the largest and least
   * missable of the four lock signals — and 49% of the board is x-rayed, so if
   * an x-rayed coin barely changes between live and dead, half the signal is
   * missing and nothing was measuring it.
   *
   * It shipped broken for exactly that reason: the ring was `PAL.pit` in both
   * states, and at real phone size the ring is two thirds of the coin, so an
   * x-rayed live coin sat 1.14:1 from the same coin dead against a 3:1 floor
   * while the open-air control managed 2.68:1.
   *
   * Measured here as a differential rather than a contrast ratio, to stay in
   * this file's one method: render the board LIVE and LOCKED, and count the
   * pixels that move at each coin. The x-rayed coins must move a comparable
   * amount to the open-air ones — an absolute floor would be satisfiable by a
   * coin that merely wobbled. */
  const lockA = G.newGame();
  const lockB = G.newGame();
  /* runLocked() is `!!s.warden && deathElapsed(s) >= DEATH_LOCK_AT`, and
   * `deathElapsed` is `DEATH_TOTAL_F - s.deathFrames` — the death clock counts
   * DOWN. So a LARGE deathFrames means the death has barely started and the run
   * is NOT locked; 0 means it is fully elapsed. The first attempt here set
   * 100000 and locked nothing, which the open-air control caught immediately by
   * also reading 0.0 — a check whose control moves with its subject is not
   * measuring the subject.
   *
   * The Warden is parked on a tile that carries NO coin, so the one tile it
   * repaints is never one of the sampled ones. */
  const park = bare.length ? bare[0] : [1, 1];
  lockB.warden = { col: park[0], row: park[1], x: park[0] * V.TILE + V.TILE / 2,
                   y: park[1] * V.TILE + V.TILE / 2 };
  lockB.deathFrames = 0;
  const dl1 = shot(A, lockA), dl2 = shot(B, lockB);
  const lockSep = (list) => list.map(([c, r]) => {
    const cell = V.cell(c, r);
    const a = meanInk(dl1, da, db, cell.cx, cell.cy, 1.2);
    const b = meanInk(dl2, da, db, cell.cx, cell.cy, 1.2);
    return { c, r,
             n: movedAt(dl1, dl2, cell.cx, cell.cy, 1.2),
             k: (a && b) ? contrast(a, b) : 0 };
  });
  const lockHid = lockSep(hidden), lockOpen = lockSep(openAir);

  /* ── 1c. THE CONNECTOR WIRE ──────────────────────────────────────────────
   * `ctx.ellipse()` extends the current subpath, so a batch of ellipses with no
   * `moveTo` between them is ONE path with straight connectors. Filling hides
   * that (a degenerate connector encloses no area); STROKING paints it. The
   * x-ray branch strokes, and shipped a dark wire through the centre of every
   * x-rayed coin after the first.
   *
   * Detected without naming a colour: mask every coin's own footprint, then
   * count the pixels that the coin layer changed OUTSIDE every mask. Coins draw
   * inside their own footprints; a wire between them does not. */
  const mask = new Uint8Array(W * H);
  for (const [c, r] of orbs) {
    const cell = V.cell(c, r);
    const cx = cell.cx * K, cy = cell.cy * K;
    const rx = 1.35 * K, ry = 1.35 * K;              // generous: 1.35 logical px around the centre
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      if (y < 0 || y >= H) continue;
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (x < 0 || x >= W) continue;
        mask[y * W + x] = 1;
      }
    }
  }
  let inkIn = 0, inkOut = 0;
  for (let i = 0; i < W * H; i++) {
    const j = i * 4;
    if (da[j] === db[j] && da[j + 1] === db[j + 1] && da[j + 2] === db[j + 2] && da[j + 3] === db[j + 3]) continue;
    if (mask[i]) inkIn++; else inkOut++;
  }

  // ── 2. THE CAST, in an east-west corridor with stone directly south ──────
  /* The promise being tested: a 1.75-tile sprite clears a 0.50-tile wall and
   * stays visible even where the ground under it does not. Pick real tiles for
   * it rather than trusting the arithmetic — an open tile whose SOUTH neighbour
   * is stone and whose EAST or WEST neighbour is open (so it is a corridor
   * running across the camera, the orientation the wall eats). */
  const eastWest = [];
  for (let r = 0; r < M.H - 1; r++) {
    for (let c = 1; c < M.W - 1; c++) {
      if (isW(c, r) || !isW(c, r + 1)) continue;
      if (isW(c - 1, r) && isW(c + 1, r)) continue;
      eastWest.push([c, r]);
    }
  }
  /* Spread the sample over the whole depth of the board — the wall's bite is a
   * constant screen offset while the row height shrinks with depth, so the FAR
   * rows are the worst case and a sample clustered near the camera would miss
   * it entirely. */
  const pick = [0, 0.25, 0.5, 0.75, 0.99].map((f) => eastWest[Math.min(eastWest.length - 1,
    Math.floor(f * (eastWest.length - 1)))]).filter(Boolean);

  const T = V.TILE;
  const castAt = (kind, col, row) => {
    const s1 = G.newGame(), s2 = G.newGame();
    const put = (s, c, r) => {
      if (kind === 'player') { s.player.x = c * T + T / 2; s.player.y = r * T + T / 2; s.player.col = c; s.player.row = r; }
      else { const h = s.hunters[0]; h.x = c * T + T / 2; h.y = r * T + T / 2; h.col = c; h.row = r; }
    };
    put(s1, col, row);
    /* B REMOVES the sprite from the board entirely, rather than parking it on
     * some other tile. Both `drawPlayer` and `drawHunters` early-return unless
     * `row === the row being painted`, so a row of -1 is never painted by any
     * iteration and the sprite is simply absent.
     *
     * Parking it on a real tile was the first attempt and it was WRONG: the
     * park tile (1,1) turned out to be the same tile the row-1 CONTROL sampler
     * picks, so that control measured a sprite against itself and reported 0 px
     * moved — which surfaced as an `n/a` rather than as a wrong number, which
     * is the only reason it was caught. An absent sprite has no such collision
     * with anything, at any depth. */
    put(s2, -1, -1);
    const d1 = shot(A, s1), d2 = shot(B, s2);
    const cell = V.cell(col, row);
    /* Sample the sprite's BODY, not the tile centre: it stands up the screen
     * from its footprint, so its mass sits above cy. Half-box of 1.6 tiles
     * covers a 1.75-tile sprite without reaching the next row's stone. */
    return { col, row, n: movedAt(d1, d2, cell.cx, cell.cy - T * 0.5, 1.6) };
  };
  /* A RAW PIXEL COUNT IS NOT COMPARABLE ACROSS ROWS, so it is normalised.
   * The camera shrinks a sprite with depth — the same hunter measured 20 px at
   * row 1 and 162 px at row 25 — so "how many pixels moved" says as much about
   * which row was sampled as about whether the sprite is occluded. Each target
   * tile is therefore paired with a CONTROL tile in the SAME ROW that has open
   * floor to its south, and the answer is the ratio: what fraction of the
   * sprite survives standing in front of stone, against the identical sprite
   * at the identical depth standing in front of nothing.
   *
   * That ratio is the thing HANDOFF step 4 said was promised and unmeasured. */
  /* The control tile: same ROW (so same depth, same sprite scale), open floor
   * to its SOUTH (so nothing occludes it), and not the target column itself. */
  const controlIn = (row, notCol) => {
    for (let c = 1; c < M.W - 1; c++) {
      if (c === notCol) continue;
      if (!isW(c, row) && !isW(c, row + 1)) return c;
    }
    return null;
  };
  const clearance = (kind) => pick.map(([c, r]) => {
    const t = castAt(kind, c, r);
    const cc = controlIn(r, c);
    const ref = cc == null ? null : castAt(kind, cc, r);
    return { ...t, ctrlCol: cc, ctrlN: ref ? ref.n : null,
             pct: (ref && ref.n) ? (100 * t.n / ref.n) : null };
  });
  const players = clearance('player');
  const hunters = clearance('hunter');

  return {
    size: [W, H], scale: K,
    counts: { orbs: orbs.length, hidden: hidden.length, openAir: openAir.length, eastWest: eastWest.length },
    hid, open, ctrl, players, hunters, lockHid, lockOpen, inkIn, inkOut,
    wallTiles: V.WALL, tile: T, rows: M.H, cols: M.W,
  };
}, K);
await browser.close();

// ── report ──────────────────────────────────────────────────────────────────
const MIN = 4;                       // a coin at 6x covers ~80px; 4 is a floor, not a target
const worst = (a) => a.reduce((m, x) => Math.min(m, x.n), Infinity);
const dead = (a) => a.filter((x) => x.n < MIN);

const R = [];
const check = (name, pass, detail) => { R.push({ name, pass, detail }); };

console.log(`\n  XRAY — the never-occlude rule, measured in PIXELS`);
console.log('  ' + '─'.repeat(72));
console.log(`  render ${res.size.join(' x ')} device px (${res.scale}x logical) · wall ${res.wallTiles} px ` +
            `(${(res.wallTiles / res.tile).toFixed(2)} tile) · board ${res.cols} x ${res.rows}`);
console.log(`  ${res.counts.orbs} coins — ${res.counts.hidden} with stone in front, ${res.counts.openAir} in open air`);
console.log(`  ${res.counts.eastWest} east-west corridor tiles have stone directly south\n`);

check('EVERY coin behind stone reaches the screen',
  res.counts.hidden > 0 && dead(res.hid).length === 0,
  res.counts.hidden === 0
    ? 'no coin on this board has stone in front of it — nothing was tested'
    : `${res.hid.length} occluded coins, all drawn · weakest ${worst(res.hid)} px moved` +
      (dead(res.hid).length ? ` · MISSING: ${dead(res.hid).slice(0, 6).map((d) => `(${d.c},${d.r})`).join(' ')}` : ''));

check('every coin in OPEN AIR reaches the screen (the sampler works)',
  dead(res.open).length === 0,
  `${res.open.length} open-air coins, all drawn · weakest ${worst(res.open)} px moved`);

/* THE LOCK SIGNAL, AS A CONTRAST RATIO — not a pixel count.
 *
 * The first version of this check counted pixels that MOVED between live and
 * locked and required the x-rayed coins to move at least half as much as the
 * open-air ones. It passed the exact defect it was written for: restoring the
 * state-blind `PAL.pit` ring still scored 0.78 against a 0.50 floor, because
 * the fill underneath changes colour whatever the ring does. Pixels moving is
 * not the claim. The claim is that a player can SEE the difference, and that
 * is a colour distance.
 *
 * 2.0:1 is the floor: the defect measured 1.14:1 (median 1.15), the fix
 * measures ~3.2:1, and the open-air control — the signal that has always
 * worked — measures 2.68:1. Anything at or under the working control's own
 * separation is not a signal. */
const LOCK_FLOOR = 2.0;
const LOCK_VS_CONTROL = 0.70;
const med = (a) => { const s = a.map((x) => x.k).sort((p, q) => p - q); return s[s.length >> 1] || 0; };
const hidSep = med(res.lockHid), openSep = med(res.lockOpen);
const rel = hidSep / (openSep || 1);
const blind = res.lockHid.filter((x) => x.k < LOCK_FLOOR).length;
const blindPct = 100 * blind / (res.lockHid.length || 1);
/* CALIBRATED AGAINST THE REAL DEFECT, not against a guess. Restoring the
 * state-blind `PAL.pit` ring measures 1.44:1 median with 98% of x-rayed coins
 * under the floor; the fix measures 2.36:1 with 13%. Both bounds sit in that
 * gap with room on either side. The RELATIVE bound is the important one — the
 * open-air coins are the lock signal that has always worked, they are measured
 * in the same run with the same method, and comparing to them survives a
 * change of palette, of sample box, or of render scale. */
check('the LOCK SIGNAL reaches the x-rayed half of the board',
  res.lockHid.length > 0 && hidSep >= LOCK_FLOOR && rel >= LOCK_VS_CONTROL && blindPct <= 25,
  `x-rayed live-vs-locked separation ${hidSep.toFixed(2)}:1 (floor ${LOCK_FLOOR}:1) · ` +
  `open-air control ${openSep.toFixed(2)}:1 · relative ${rel.toFixed(2)} (floor ${LOCK_VS_CONTROL}) · ` +
  `${blind} of ${res.lockHid.length} (${blindPct.toFixed(0)}%, ceiling 25%) under the floor`);

/* THE CONNECTOR WIRE. Coins draw inside their own footprints; a stroked batch
 * with no moveTo draws a line between them. Anything the coin layer paints
 * outside every coin's mask is that wire. The shipped defect measured 19.7% of
 * all coin ink; 4% is a floor that tolerates antialiasing and nothing else. */
const outPct = 100 * res.inkOut / (res.inkIn + res.inkOut || 1);
check('the coin layer paints INSIDE the coins, and nowhere else',
  outPct < 4,
  `${res.inkOut} of ${res.inkIn + res.inkOut} device px of coin ink fall outside every coin footprint ` +
  `— ${outPct.toFixed(1)}% (ceiling 4.0%)`);

check('CONTROL: empty floor shows NO coin (the differential is caused by coins)',
  res.ctrl.every((x) => x.n === 0),
  `${res.ctrl.length} coinless open tiles sampled · ${res.ctrl.filter((x) => x.n > 0).length} showed movement`);

/* THE CLEARANCE FLOOR. 60% of the unoccluded silhouette is not a taste number:
 * a 1.75-tile sprite standing behind a 0.50-tile wall should lose at most the
 * bottom 0.50/1.75 = 28.6% of itself even if the stone covered it perfectly,
 * so anything under ~71% means MORE than the wall's own height is being eaten
 * and something other than geometry is wrong. 60 leaves room for the contact
 * shadow and the row's own foreshortening without going slack. */
const FLOOR = 60;
const shortfall = (a) => a.filter((x) => x.pct != null && x.pct < FLOOR);
/* A SAMPLE THAT COULD NOT BE MEASURED MUST NOT PASS QUIETLY. Some rows have no
 * control tile at all — row 29 sits directly on the bottom wall, so every tile
 * in it has stone to the south and there is nothing unoccluded to compare
 * against. That is a legitimate `n/a`, but a check whose samples are ALL n/a
 * would report ALL GREEN having measured nothing, which is the failure mode
 * this whole file exists to close. At least 4 of the 5 depths must resolve. */
const measured = (a) => a.filter((x) => x.pct != null).length;
const MIN_MEASURED = 4;
const fmt = (a) => a.map((p) => `(${p.col},${p.row}) ${p.pct == null ? 'n/a' : p.pct.toFixed(0) + '%'}` +
                                ` [${p.n}/${p.ctrlN}px vs col ${p.ctrlCol}]`).join('  ');

check(`the PLAYER keeps >=${FLOOR}% of itself in an east-west corridor with stone directly south`,
  dead(res.players).length === 0 && shortfall(res.players).length === 0 &&
    measured(res.players) >= MIN_MEASURED,
  `${measured(res.players)}/${res.players.length} depths measurable · ` + fmt(res.players));

check(`every HUNTER keeps >=${FLOOR}% of itself in the same corridor`,
  dead(res.hunters).length === 0 && shortfall(res.hunters).length === 0 &&
    measured(res.hunters) >= MIN_MEASURED,
  `${measured(res.hunters)}/${res.hunters.length} depths measurable · ` + fmt(res.hunters));

let bad = 0;
for (const r of R) {
  console.log(`  ${r.pass ? 'PASS  ' : 'FAIL  '} ${r.name}`);
  console.log(`           ${r.detail}`);
  if (!r.pass) bad++;
}
console.log('');
console.log(bad ? `  ${bad} FAILED` : '  ALL GREEN');
process.exit(bad ? 1 : 0);
