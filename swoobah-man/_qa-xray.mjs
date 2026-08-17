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
 * ── THREE THINGS THIS FILE GOT WRONG, FIXED 17 AUG. Read these before trusting
 * any number below; each one made it report a confident answer to a question it
 * was not actually asking.
 *
 *  1. THE PIXEL SET USED TO MOVE WITH THE THING UNDER TEST. Every per-coin
 *     statistic was taken over "the pixels that differ between the coins-on and
 *     coins-off renders", and the spin yardstick over "the pixels THIS FRAME
 *     differs in" — a mask that shrinks when the subject paints less. A coin
 *     drawn at half size produces a half-size mask, and its mean, its
 *     percentiles and its coverage all come out exactly as if it were whole:
 *     the instrument cannot see what it did not include. Measured, not feared —
 *     the HALF-BLIND control below synthesises that coin and the old mask scores
 *     it identical to the intact one.
 *
 *     THE SET IS NOW GEOMETRIC AND FIXED: the dot's own projected ellipse,
 *     `COIN_R * povS(row+0.5)` by that times `rowSquash(row)`, taken from the
 *     exported camera. It is the same pixels in every render, in every frame of
 *     the spin, and in every configuration — so two configurations are compared
 *     on the same exam. That also retires the OWN/FIXED spin distinction this
 *     file used to carry: there is one mask now.
 *
 *  2. IT RAN UNDER THE FOLLOW CAMERA AND MEASURED THE CROP. At CAM_Z 1.62 the
 *     view holds 15.6 x 31.0 of a 25 x 50 board, so most of the population is
 *     simply not on the canvas — and "0 px moved" for an off-screen coin is
 *     indistinguishable here from "the renderer failed to draw it". It read 7
 *     FAILURES that way, every one of them an artefact. NEVER-OCCLUDE IS A
 *     PROPERTY OF THE PROJECTION, NOT OF THE ZOOM (the wall's bite and the
 *     coin's radius scale together), so the sweep runs at CAM_Z 1 — the
 *     documented OFF switch — where the whole board is on canvas and the
 *     population is all 509 coins. The zoom is restored before returning.
 *     What the SHIPPED camera does to a dot's legibility is a different
 *     question and it has its own instrument: output/extrude/xrayworst.mjs.
 *
 *  3. THE ENTITIES WERE LEFT ON THE BOARD. Coins standing under a hunter are
 *     identical in the coins-on and coins-off renders — the sprite covers them
 *     in both — so they read 0 px moved and looked unpainted. HANDOFF flagged 3
 *     of them. The cast is now removed from BOTH renders of the coin pair, the
 *     same way section 2 removes it: `row = -1` is never painted by any row
 *     iteration. The cast section still puts a sprite on the board, because that
 *     is what it is measuring.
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
import { readFile } from 'node:fs/promises';
/* CIEDE2000, implemented in this repo and self-tested against the Sharma, Wu &
 * Dalal (2005) vectors (`node output/hfcoin/de2000.mjs --selftest`).
 *
 * IT IS LOADED TWICE, FROM ONE FILE. Node imports it for the per-coin numbers;
 * the page gets the same text injected (see DE2000_SRC below) for the per-pixel
 * ones, which cannot come back over the bridge — 182 coins x ~200 device px of
 * ink is a quarter of a million colours a run. Two copies of a colour metric
 * that could drift apart would be worse than either measurement. */
import { deltaE00, srgbToLab } from './output/hfcoin/de2000.mjs';

/* Exports stripped mechanically, globals re-exposed. A classic <script>'s
 * top-level declarations land on the global object's scope, so naming them at
 * the end is all it takes. `export ` only ever appears at the start of a line
 * in that file, and the selftest's `process` reference is guarded there. */
const DE2000_SRC = (await readFile(new URL('./output/hfcoin/de2000.mjs', import.meta.url), 'utf8'))
  .replace(/^export /gm, '') + '\n;window.__de2000 = { deltaE00: deltaE00, srgbToLab: srgbToLab };';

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
await page.addScriptTag({ content: DE2000_SRC });

const res = await page.evaluate((K) => {
  const G = window.SwoobahGame, M = window.SwoobahMaze, V = G.VIEW;
  const W = Math.round(V.W * K), H = Math.round(V.H * K);

  /* CAM_Z 1 — the OFF switch, so the whole board is on canvas. See note 2. */
  const zShip = V.CAM.zoom();
  V.CAM.zoom(1);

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
  /* Take the cast OFF the board, in BOTH renders of a pair. See note 3. Both
   * draw functions early-return unless `row === the row being painted`, so a
   * row of -1 is never painted and the sprite is simply absent — the same
   * mechanism section 2 uses, and the reason it does not collide with any real
   * tile the way a "park it somewhere" would. */
  const noCast = (s) => {
    s.player.row = -1; s.player.col = -1; s.player.x = -999; s.player.y = -999;
    for (const h of s.hunters) { h.row = -1; h.col = -1; h.x = -999; h.y = -999; }
    return s;
  };

  /* ── THE PINNED PIXEL SET ────────────────────────────────────────────────
   * A dot's own projected footprint, as DEVICE PIXEL INDICES, computed once
   * from the exported camera and reused by every statistic in this file. It is
   * a function of (col,row) alone — not of any render — which is the whole
   * point: see note 1. `rowSquash` is re-derived here from povY/povS rather
   * than asked of the renderer, in the same spirit as `occluded` below. */
  const rowSquash = (r) => (V.povY(r + 1) - V.povY(r)) / (V.TILE * V.povS(r + 0.5));
  const footCache = new Map();
  const foot = (c, r) => {
    const key = c + ',' + r;
    let f = footCache.get(key);
    if (f) return f;
    const cell = V.cell(c, r), sc = V.povS(r + 0.5), sq = rowSquash(r);
    const cx = cell.cx * K, cy = cell.cy * K;
    const rx = Math.max(1, V.COIN_R * sc * K), ry = Math.max(1, V.COIN_R * sc * sq * K);
    const idx = [];
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      if (y < 0 || y >= H) continue;
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (x < 0 || x >= W) continue;
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) idx.push((y * W + x) * 4);
      }
    }
    f = { idx, cx, cy, rx, ry };
    footCache.set(key, f);
    return f;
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
  /* Averaged over the COIN'S OWN FOOTPRINT — the pinned, geometric set, not the
   * set of pixels that happened to change. The old form ("pixels where the
   * coins-on and coins-off renders differ") is the moving mask of note 1: it is
   * a function of the very thing under test, so a coin that painted less shrank
   * its own exam. A square BOX around the coin is not the answer either — it is
   * mostly the surface the coin sits on, and averaging that in pulled a measured
   * 3.2:1 separation down to 1.8:1. The ellipse is the coin and nothing else. */
  const meanInk = (d, f) => {
    let R = 0, G2 = 0, B = 0;
    for (let j = 0; j < f.idx.length; j++) { const i = f.idx[j]; R += d[i]; G2 += d[i + 1]; B += d[i + 2]; }
    return f.idx.length ? [R / f.idx.length, G2 / f.idx.length, B / f.idx.length] : null;
  };
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const contrast = (a, b) => {
    const la = lum(a), lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  /* The same WCAG ratio, but between two LUMINANCES already in hand rather
   * than two colours — so a percentile of an ink distribution can be compared
   * against a surface without being round-tripped back through a fake rgb. */
  const ratio = (la, lb) =>
    (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  /* The distribution of LUMINANCE over the same pinned footprint — the spread
   * rather than the mean, which is the whole point: a coin that reads on both a
   * dark and a light surface is one whose ink SPANS, and a mean cannot express
   * a span. */
  const inkLum = (d, f) => {
    const v = [];
    for (let j = 0; j < f.idx.length; j++) { const i = f.idx[j]; v.push(lum([d[i], d[i + 1], d[i + 2]])); }
    if (!v.length) return null;
    v.sort((p, q) => p - q);
    const at = (q) => v[Math.min(v.length - 1, Math.floor(v.length * q))];
    return { n: v.length, p05: at(0.05), p50: at(0.50), p95: at(0.95) };
  };
  /* The retired form, kept ONLY so a number that moves can be attributed to the
   * subject or to the instrument. Never gated on. */
  const inkLumMoving = (d, onA, onB, f) => {
    const v = [];
    for (let j = 0; j < f.idx.length; j++) {
      const i = f.idx[j];
      if (onA[i] === onB[i] && onA[i + 1] === onB[i + 1] && onA[i + 2] === onB[i + 2]) continue;
      v.push(lum([d[i], d[i + 1], d[i + 2]]));
    }
    if (!v.length) return null;
    v.sort((p, q) => p - q);
    const at = (q) => v[Math.min(v.length - 1, Math.floor(v.length * q))];
    return { n: v.length, p05: at(0.05), p50: at(0.50), p95: at(0.95) };
  };
  /* How many pixels OF THE PINNED FOOTPRINT differ between two renders. */
  const movedIn = (da, db, f) => {
    let n = 0;
    for (let j = 0; j < f.idx.length; j++) {
      const i = f.idx[j];
      if (da[i] !== db[i] || da[i + 1] !== db[i + 1] || da[i + 2] !== db[i + 2] || da[i + 3] !== db[i + 3]) n++;
    }
    return n;
  };
  /* The BOX form survives for the CAST section only, where the subject is a
   * sprite rather than a coin and there is no projected ellipse to pin to. */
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
  /* A dot is behind stone when the nearest stone SOUTH of it reaches below the
   * dot's own BOTTOM edge, not its centre — `+ ry`, re-derived here from the
   * exported camera rather than asked of the renderer. It was written without
   * the `ry` term, which agreed with the renderer at POV_WALL_TILES 0.50 and
   * disagrees by 8 coins at 1.15: a population that is 8 coins wrong is a
   * population, not a rounding. */
  const occluded = (col, row) => {
    const ry = V.COIN_R * V.povS(row + 0.5) * rowSquash(row);
    for (let q = row + 1; q < M.H; q++) {
      if (!isW(col, q)) continue;
      return (V.povY(q) - V.WALL) < V.cell(col, row).cy + ry;   // nearest stone only
    }
    return false;
  };

  const orbs = [], hidden = [], openAir = [], bare = [];
  /* The x-rayed tiles that carry a PLAIN COIN, with the four power orbs left
   * out. The spin anchor below re-renders the board at ten different frame
   * counters, and a power orb's radius is a function of that same counter
   * (`POWER_R + sin(frame/6) * POWER_BREATH`) — it would contribute a real
   * change of ink that has nothing to do with the coin's spin. */
  const hiddenOrb = [];
  for (let r = 0; r < M.H; r++) {
    for (let c = 0; c < M.W; c++) {
      const k = M.key(c, r);
      const has = grid0.orbs[k] || grid0.power[k];
      if (has) {
        orbs.push([c, r]);
        const occ = occluded(c, r);
        (occ ? hidden : openAir).push([c, r]);
        if (occ && grid0.orbs[k]) hiddenOrb.push([c, r]);
      } else if (!isW(c, r)) bare.push([c, r]);                // open floor, no coin
    }
  }

  // ── 1. THE COINS ─────────────────────────────────────────────────────────
  const sA = noCast(G.newGame());
  const da = shot(A, sA);
  const sB = noCast(G.newGame());
  for (let i = 0; i < sB.grid.orbs.length; i++) { sB.grid.orbs[i] = false; sB.grid.power[i] = false; }
  const db = shot(B, sB);

  const coinMoved = (list) => list.map(([c, r]) => ({ c, r, n: movedIn(da, db, foot(c, r)) }));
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
  const lockA = noCast(G.newGame());
  const lockB = noCast(G.newGame());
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
  /* `a` and `b` — the two mean-ink COLOURS themselves — travel out alongside
   * `k`. They are what the CHROMA check in node measures; `k` is unchanged and
   * the WCAG check above still reads exactly the number it always did. Carrying
   * the colours rather than a second scalar is deliberate: the metric then
   * lives in one place, out in node, where it is unit-testable. */
  const lockSep = (list) => list.map(([c, r]) => {
    const f = foot(c, r);
    const a = meanInk(dl1, f);
    const b = meanInk(dl2, f);
    /* LEGIBILITY IS NOT A CONTEST BETWEEN TWO MEANS. Measured that way it is
     * biased toward 1:1 and says so loudly: both means are taken over the same
     * mask, which includes the coin's antialiased RIM — pixels that are mostly
     * floor — so the coin's average is dragged toward the floor's average and
     * the floor's toward the coin's. Written that way this read 1.64:1 where
     * the repo's own established figure for the same pair is 3.29:1.
     *
     * The convention already on this project's record (make-final.mjs prints
     * `LIVE vs floor (bright ink)`) is a PERCENTILE of the object's ink against
     * the surface. That is also what legibility physically means: a shape reads
     * if some substantial part of it separates, not if its average does.
     *
     * BOTH ENDS, and take the better. On a dark floor a coin reads by its
     * BRIGHT ink; on a light one by its DARK ink. Testing only the bright end
     * would pass the sandstone crown for the wrong reason and fail the sand
     * floor for the wrong one. Taking the best separation either end achieves
     * is exactly the "a dead coin must carry two values" finding, expressed as
     * a measurement instead of a comment. */
    const dl = inkLum(dl2, f);
    const fl = inkLum(db, f);
    const sep = (dl && fl)
      ? Math.max(ratio(dl.p95, fl.p50), ratio(dl.p05, fl.p50)) : 0;
    /* THE SAME NUMBER THROUGH THE OLD MOVING MASK, carried alongside for one
     * reason: when a long-standing check moves, the first question is whether
     * the SUBJECT moved or the INSTRUMENT did, and a report that cannot answer
     * it is worthless. Both are printed. */
    const dlM = inkLumMoving(dl2, da, db, f), flM = inkLumMoving(db, da, db, f);
    const sepM = (dlM && flM) ? Math.max(ratio(dlM.p95, flM.p50), ratio(dlM.p05, flM.p50)) : 0;
    return { c, r,
             n: movedIn(dl1, dl2, f),
             k: (a && b) ? contrast(a, b) : 0,
             d: sep, dm: sepM,
             a, b };
  });
  const lockHid = lockSep(hidden), lockOpen = lockSep(openAir);

  /* ── 1b-ii. HOW MUCH OF THE COIN CHANGES, not how far the average moves ───
   *
   * A MEAN CANNOT SEE A PARTIALLY BLIND COIN, and a partially blind coin is
   * exactly the defect this whole check exists for. The shipped bug was a ring
   * painted `PAL.pit` in BOTH states over a fill that changed underneath: the
   * mean of (unchanged ring + changed fill) still moves a long way, so the
   * mean-ink distance rates that coin at 17.79 dE00 against the fixed coin's
   * 19.74 — a 10% difference for a defect that leaves nearly half the coin
   * state-blind. Measured, not reasoned about; that is what the calibration
   * runs returned.
   *
   * So the second term is COVERAGE: of the pixels the coin layer is
   * responsible for, what FRACTION of them individually move by more than a
   * just-noticeable difference. A ring that is the same ink in both states
   * contributes zero to it however dark it is, and no amount of movement
   * elsewhere on the coin can buy it back. That is the shape of the claim.
   *
   * The per-pixel threshold is 2.3 dE00 — the classic working figure for one
   * JND, and the smallest defensible answer to "did this pixel change at all".
   * It is a floor on the PIXEL, not on the coin; the coin's bar is the
   * fraction, set out in node. */
  const DE = window.__de2000;
  const PX_JND = 2.3;
  const inkChanged = (d1, d2, f) => {
    let moved = 0;
    for (let j = 0; j < f.idx.length; j++) {
      const i = f.idx[j];
      const e = DE.deltaE00(DE.srgbToLab([d1[i], d1[i + 1], d1[i + 2]]),
                            DE.srgbToLab([d2[i], d2[i + 1], d2[i + 2]]));
      if (e >= PX_JND) moved++;
    }
    return f.idx.length ? 100 * moved / f.idx.length : null;
  };
  const lockCov = (list) => list.map(([c, r]) => inkChanged(dl1, dl2, foot(c, r)));
  const covHid = lockCov(hidden), covOpen = lockCov(openAir);

  /* ── 1b-iii. THE MUST-FAIL CONTROL FOR THE PINNED SET ─────────────────────
   *
   * A fixed pixel set is only worth having if it CATCHES what a moving one
   * misses, and that has to be demonstrated rather than argued. So the defect
   * is synthesised here, in pixels, from renders already in hand — no game
   * mutation, nothing to restore, deterministic:
   *
   *   HALF-BLIND — take the locked render and, inside every coin's footprint,
   *                put the LIVE pixels back over the right-hand half. That is a
   *                coin whose right half does not respond to the lock at all.
   *
   * Then the same coverage statistic is computed twice over that one synthetic
   * render: once over the PINNED footprint, and once over the OLD moving mask
   * (the pixels where coins-on and coins-off differ, intersected with what the
   * half-blind render still changes). The pinned set must see the damage; the
   * moving set must not. If ever both see it, or neither does, this file's
   * central claim is broken and the numbers above mean nothing. */
  const halfBlind = new Uint8ClampedArray(dl2);
  for (const [c, r] of hidden.concat(openAir)) {
    const f = foot(c, r);
    for (let j = 0; j < f.idx.length; j++) {
      const i = f.idx[j];
      const px = (i / 4) % W;
      if (px + 0.5 < f.cx) continue;                       // left half: leave locked
      halfBlind[i] = dl1[i]; halfBlind[i + 1] = dl1[i + 1];
      halfBlind[i + 2] = dl1[i + 2]; halfBlind[i + 3] = dl1[i + 3];
    }
  }
  /* The OLD mask, restored here for exactly one purpose: to be shown blind. */
  const inkChangedMoving = (d1, d2, onA, onB, f) => {
    let n = 0, moved = 0;
    for (let j = 0; j < f.idx.length; j++) {
      const i = f.idx[j];
      if (onA[i] === onB[i] && onA[i + 1] === onB[i + 1] && onA[i + 2] === onB[i + 2]) continue;
      if (d1[i] === d2[i] && d1[i + 1] === d2[i + 1] && d1[i + 2] === d2[i + 2]) continue;
      n++;
      const e = DE.deltaE00(DE.srgbToLab([d1[i], d1[i + 1], d1[i + 2]]),
                            DE.srgbToLab([d2[i], d2[i + 1], d2[i + 2]]));
      if (e >= PX_JND) moved++;
    }
    return n ? 100 * moved / n : null;
  };
  const med = (a) => { const s = a.filter((v) => v != null).sort((p, q) => p - q); return s.length ? s[s.length >> 1] : 0; };
  const pinnedControl = {
    intactPinned: med(hidden.map(([c, r]) => inkChanged(dl1, dl2, foot(c, r)))),
    blindPinned: med(hidden.map(([c, r]) => inkChanged(dl1, halfBlind, foot(c, r)))),
    intactMoving: med(hidden.map(([c, r]) => inkChangedMoving(dl1, dl2, da, db, foot(c, r)))),
    blindMoving: med(hidden.map(([c, r]) => inkChangedMoving(dl1, halfBlind, da, db, foot(c, r)))),
  };

  /* ── 1c. THE CONNECTOR WIRE ──────────────────────────────────────────────
   * `ctx.ellipse()` extends the current subpath, so a batch of ellipses with no
   * `moveTo` between them is ONE path with straight connectors. Filling hides
   * that (a degenerate connector encloses no area); STROKING paints it. The
   * x-ray branch strokes, and shipped a dark wire through the centre of every
   * x-rayed coin after the first.
   *
   * Detected without naming a colour: mask every coin's own footprint, then
   * count the pixels that the coin layer changed OUTSIDE every mask. Coins draw
   * inside their own footprints; a wire between them does not.
   *
   * ── THE CLAIM HAD TO CHANGE, BECAUSE THE LAYER DID ────────────────────────
   *
   * "Inside the coins and NOWHERE ELSE" was the whole truth while a dot was a
   * disc. A live dot is a COAL now and carries a glow (drawDotHalos, radius
   * DOT_HALO_R = 3.1 coin radii), so the coin layer legitimately paints far
   * outside any coin's footprint and this check read 92.5% against a 4% ceiling
   * — a red for a feature. Widening the mask to swallow the glow is not the fix
   * either: the glow's disc is 4.5 logical px of radius and coins are 8 apart,
   * so a mask that covers the glow covers the WIRE as well and the check goes
   * blind to the exact defect it was written for.
   *
   * SO IT IS SPLIT ON DIRECTION, WHICH IS THE ONE THING THE TWO DIFFER IN, and
   * still names no colour:
   *
   *   OUT-BRIGHT  ink outside the coin mask that got LIGHTER. That is the
   *               glow — `lighter` composite, monotonically non-decreasing —
   *               and it is REPORTED, bounded by the glow's own exported radius
   *               so a runaway would still show.
   *   OUT-DARK    ink outside the coin+seat mask that got DARKER. A stroked
   *               connector between two ellipses is a dark line; nothing the
   *               coin layer draws on purpose darkens anything beyond the
   *               x-ray seat. THIS is the gated term, and it keeps the original
   *               4% ceiling.
   *
   * The seat's own outer radius (XRAY_SEAT_R) is read from the export, not
   * re-derived, so the day someone widens the socket this check does not start
   * scoring it as a wire. */
  const DOT = V.DOT || { HALO_R: 3.1, SEAT_R: 1.85 };
  const paint = (radiiInCoinR, into) => {
    for (const [c, r] of orbs) {
      const cell = V.cell(c, r), sc = V.povS(r + 0.5), sq = rowSquash(r);
      const rx = Math.max(1.35 * K, V.COIN_R * sc * radiiInCoinR * K);
      const ry = Math.max(1.35 * K, V.COIN_R * sc * sq * radiiInCoinR * K);
      const cx = cell.cx * K, cy = cell.cy * K;
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        if (y < 0 || y >= H) continue;
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          if (x < 0 || x >= W) continue;
          into[y * W + x] = 1;
        }
      }
    }
  };
  const mask = new Uint8Array(W * H);       // the coin itself, as before
  paint(1.0, mask);
  const maskSeat = new Uint8Array(W * H);   // the coin plus its dark socket
  paint(DOT.SEAT_R, maskSeat);
  let inkIn = 0, inkOutBright = 0, inkOutDark = 0;
  for (let i = 0; i < W * H; i++) {
    const j = i * 4;
    if (da[j] === db[j] && da[j + 1] === db[j + 1] && da[j + 2] === db[j + 2] && da[j + 3] === db[j + 3]) continue;
    if (mask[i]) { inkIn++; continue; }
    const before = db[j] + db[j + 1] + db[j + 2], after = da[j] + da[j + 1] + da[j + 2];
    if (after >= before) inkOutBright++;
    else if (!maskSeat[i]) inkOutDark++;
  }
  /* THE WIRE'S OWN MUST-FAIL CONTROL. A synthetic dark stroke between the
   * centres of consecutive x-rayed coins — the exact shape `ctx.ellipse`
   * without a `moveTo` produces — laid into a copy of the render. The dark term
   * must count it; if it does not, the term is decoration. */
  const wired = new Uint8ClampedArray(da);
  let wirePx = 0;
  for (let q = 1; q < hidden.length; q++) {
    const a0 = V.cell(hidden[q - 1][0], hidden[q - 1][1]), a1 = V.cell(hidden[q][0], hidden[q][1]);
    if (hidden[q - 1][1] !== hidden[q][1]) continue;             // same row = same batch
    const steps = Math.ceil(Math.hypot(a1.cx - a0.cx, a1.cy - a0.cy) * K);
    for (let t = 0; t <= steps; t++) {
      const x = Math.round((a0.cx + (a1.cx - a0.cx) * t / steps) * K);
      const y = Math.round((a0.cy + (a1.cy - a0.cy) * t / steps) * K);
      if (x < 0 || x >= W || y < 0 || y >= H) continue;
      const j = (y * W + x) * 4;
      wired[j] = wired[j] >> 2; wired[j + 1] = wired[j + 1] >> 2; wired[j + 2] = wired[j + 2] >> 2;
    }
  }
  for (let i = 0; i < W * H; i++) {
    const j = i * 4;
    if (wired[j] === db[j] && wired[j + 1] === db[j + 1] && wired[j + 2] === db[j + 2] && wired[j + 3] === db[j + 3]) continue;
    if (mask[i] || maskSeat[i]) continue;
    if (wired[j] + wired[j + 1] + wired[j + 2] < db[j] + db[j + 1] + db[j + 2]) wirePx++;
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

  /* ── 3. THE SPIN, AS THE MEASURING STICK FOR THE LOCK ────────────────────
   *
   * An absolute colour-distance floor is a taste number unless something on
   * the board supplies the unit. This board does: the coin TURNS. `coinCell`
   * is `floor(frame / COIN_SPIN_F) % COIN_CELLS`, ten cells of one revolution,
   * and every one of them is the SAME coin in the SAME state — a player who
   * cannot tell frame 3 from frame 7 has lost nothing, because there was
   * nothing to tell.
   *
   * So the lock signal has to be BIGGER than that. If live→dead moves a coin's
   * colour no further than its own spin already moves it, then "the field went
   * grey" is inside the noise the board generates by itself every second, and
   * the state change reads as a spin frame. That comparison needs no reference
   * to human thresholds, no palette, and no opinion: it is the board measured
   * against itself.
   *
   * Ten renders, one per cell, at the SAME live state — only `frame` differs.
   *
   * ── THE YARDSTICK WAS THE WORST OFFENDER, AND IT WAS THE ONE BEING GATED ──
   *
   * This file used to compute the spin two ways. FIXED masked every frame to the
   * cell-0 footprint; OWN masked each frame to ITS OWN ink — and OWN is what the
   * CH_VS_SPIN bound was taken against. That is the moving mask of note 1 in its
   * purest form: an edge-on cell paints fewer pixels, so it is scored over fewer,
   * more central pixels, its mean stays close to the wide face's, the spin looks
   * SMALLER than it is, and the lock/spin ratio it is divided into comes out
   * BIGGER. A yardstick that shrinks makes everything measured against it look
   * longer, which is the precise shape of going green vacuously.
   *
   * There is ONE mask now — the pinned footprint — used for the spin exactly as
   * it is used for the lock, so the ratio is finally between two numbers
   * measured the same way. The consequence is honest and it is a HARDER bound to
   * clear, not an easier one: the spin now includes the coverage the silhouette
   * loses when the coin turns edge-on, which is real ink the eye really receives
   * at that spot. */
  const SPINS = 10, SPIN_F = 6;               // COIN_CELLS, COIN_SPIN_F
  const spinShots = [];
  for (let i = 0; i < SPINS; i++) {
    const sp = noCast(G.newGame());
    sp.frame = i * SPIN_F;
    spinShots.push(shot(A, sp));
  }
  const spinInk = hiddenOrb.map(([c, r]) => {
    const f = foot(c, r);
    return spinShots.map((d) => meanInk(d, f));
  });

  V.CAM.zoom(zShip);                          // leave the page as it was found
  return {
    size: [W, H], scale: K, zoomMeasured: 1, zoomShipped: zShip,
    counts: { orbs: orbs.length, hidden: hidden.length, openAir: openAir.length, eastWest: eastWest.length },
    hid, open, ctrl, players, hunters, lockHid, lockOpen,
    inkIn, inkOutBright, inkOutDark, wirePx, haloR: DOT.HALO_R, seatR: DOT.SEAT_R,
    hiddenOrb, spinInk, spins: SPINS, covHid, covOpen, pxJnd: PX_JND, pinnedControl,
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
console.log(`  CAM_Z ${res.zoomMeasured} — the whole board on canvas (shipped is ${res.zoomShipped}; ` +
            `never-occlude is a property of the projection, not of the crop). Cast removed from both renders.`);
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

/* ── THIS CHECK WAS RETARGETED, AND THAT IS NOT THE SAME AS RETUNING IT ──────
 *
 * It used to assert `the LOCK SIGNAL reaches the x-rayed half of the board`,
 * measured as a WCAG contrast ratio between the live coin and the dead one. It
 * was red for a whole session and it could not have been anything else:
 *
 *   A WCAG RATIO IS A FUNCTION OF RELATIVE LUMINANCE AND NOTHING ELSE, and the
 *   live->dead change is CHROMA at near-constant luminance (saturation 0.34 ->
 *   0.57, hue olive -> teal). The instrument could not represent the quantity
 *   that changed. Measured on the same board, the same coins, the same frame:
 *   1.32:1 by luminance, 19.74 dE00 by CIEDE2000, against a just-noticeable
 *   difference of ~1. The money was dying about twenty times louder than the
 *   eye's threshold while this check called it invisible.
 *
 * Worse, its bound was unsatisfiable IN PRINCIPLE. A pure `globalAlpha` dim
 * retains exactly `alpha` of any luminance signal, so the 0.62 x-ray dim fails
 * a 0.70 relative-luminance floor for ANY artwork whatsoever. No coin that has
 * ever been drawn, or ever could be, would have turned this green.
 *
 * So the live-vs-dead claim moved to the CIEDE2000 check below, which can see
 * the axis it dies on, and this check was pointed at the claim a luminance
 * ratio CAN legitimately make and which NOTHING in this repo was measuring:
 *
 *   IS THE DEAD COIN STILL VISIBLE AGAINST THE FLOOR IT SITS ON?
 *
 * That is a different question from "did it change", and it is the one that
 * breaks next. `orbDead #4d5a66` measures 3.29:1 on today's `PAL.floor
 * #081a23` and 1.71:1 on Tim's incoming sand floor. The arithmetic behind that
 * is worth stating because it constrains the fix: to clear 3:1 on the sand
 * floor a coin's ink must sit at L >= 0.292, and to clear 3:1 on the sandstone
 * crown it must sit at L <= 0.131. 0.292 > 0.131 — NO SINGLE VALUE SATISFIES
 * BOTH. The dead coin has to carry two values on its own face, exactly as the
 * live coin had to become a 3D render for the same reason. Today's ramp
 * compresses the live coin's 89x luminance span into 4.4x: it is FLAT, not
 * dark, and that is what will trip here when the stone lands.
 *
 * Which is the point of retargeting rather than deleting. This check now fires
 * on exactly the migration that is coming, instead of sitting red forever and
 * teaching every session to ignore it. A gate nobody reads is a gate that is
 * off — see the favicon note in index.html for the same lesson, learned the
 * same day. Tim took this call on 2026-08-15 with the numbers in front of him.
 *
 * THE BOUND, AND THE MUTATIONS IT WAS SET FROM. 3.0:1 is the WCAG floor for
 * non-text graphical objects. It was not adopted on that authority alone — the
 * floor colour was mutated and the check re-run against a rendered board:
 *
 *     PAL.floor           median dead-vs-floor      verdict
 *     #081a23  today            3.02 : 1            PASS  (by 0.02)
 *     #2a2a2a  mid-dark         2.44 : 1            FAIL
 *     #484848  sand-equivalent  1.58 : 1            FAIL
 *
 * TODAY CLEARS IT BY 0.02, AND THAT TIGHTNESS IS THE FINDING, not an accident
 * of the bound. The shipped dead coin sits essentially exactly on the WCAG line
 * for the floor it was designed for — which is the same verdict the ramp-lab
 * bake-off reached independently, where the shipped ramp came LAST of six on
 * both forward-looking numbers. The gate is tight because the artwork is. It
 * cannot flake: this file's renders are deterministic (proven byte-identical
 * across runs), so the margin only moves when something real moves.
 *
 * NO PERCENTAGE-UNDER-BOUND TERM, and that is deliberate. One was written and
 * removed: it read 38% today against 98% on the sand floor, so it did separate
 * — but its population is DEPTH-CONFOUNDED. The coins under the bound are rows
 * 1 and 3, the far end, where a coin is a few device pixels and its bright ink
 * is diluted by its own antialiasing. That measures perspective, not the dead
 * ramp, and a ceiling loose enough to admit 38% asserts almost nothing. The
 * median is the honest statistic here; the spread is printed for a human.
 *
 * OPEN AIR IS GATED; X-RAYED IS REPORTED. A coin behind stone is dimmed to 0.62
 * ON PURPOSE — "behind that block" is a real tell and making it as loud as an
 * open-air coin would delete it. Gating the dimmed ones at the same bar would
 * be gating a feature as a defect. They are printed so a regression stays
 * visible, as a finding for a human rather than an assertion made here. */
const DEADFLOOR = 3.0;
const medBy = (a, key) => { const s = a.map((x) => x[key]).sort((p, q) => p - q); return s[s.length >> 1] || 0; };
const pctBy = (a, key, f) => { const s = a.map((x) => x[key]).sort((p, q) => p - q); return s[Math.min(s.length - 1, Math.floor(s.length * f))] || 0; };
const dfOpen = medBy(res.lockOpen, 'd'), dfHid = medBy(res.lockHid, 'd');
const dfP10 = pctBy(res.lockOpen, 'd', 0.10);
check('the DEAD coin is still legible against the floor it sits on',
  res.lockOpen.length > 0 && dfOpen >= DEADFLOOR,
  `open-air dead-vs-floor ${dfOpen.toFixed(2)}:1 (floor ${DEADFLOOR}:1, margin ` +
  `${(dfOpen - DEADFLOOR >= 0 ? '+' : '') + (dfOpen - DEADFLOOR).toFixed(2)}) · ` +
  `far-field p10 ${dfP10.toFixed(2)}:1 · ` +
  `x-rayed ${dfHid.toFixed(2)}:1 REPORTED not gated (dimmed to 0.62 by design) · ` +
  `THE SAME COINS THROUGH THE OLD MOVING MASK: ${medBy(res.lockOpen, 'dm').toFixed(2)}:1 open-air, ` +
  `${medBy(res.lockHid, 'dm').toFixed(2)}:1 x-rayed — so this red is the FLOOR, not the mask change`);

/* ── THE SAME CLAIM, MEASURED IN A COLOUR SPACE THAT CAN SEE IT ─────────────
 *
 * The check above is correct in its own terms and it is measuring the wrong
 * quantity. Both, at once. It is left exactly as it is — its disposition is not
 * this check's to decide — and this one is added beside it.
 *
 * WHY A LUMINANCE RATIO CANNOT ANSWER THIS QUESTION.
 *
 *  1. THE ALPHA IS AN ARITHMETIC CEILING ON A WCAG RATIO. The x-ray branch
 *     paints at COIN_XRAY_A = 0.62 over a background identical in both states,
 *     and a source-over composite is linear in alpha: the difference between
 *     two foregrounds survives at `alpha` of its undimmed size. A WCAG ratio is
 *     near-linear in that difference over this range, so the x-rayed separation
 *     is pinned at roughly 0.62 of the open-air one for ANY artwork. Measured
 *     by sweeping the constant on the shipped sheet: 0.62 -> 1.55:1,
 *     0.72 -> 1.67, 0.82 -> 1.81, 0.92 -> 1.96, 1.00 -> 2.08. Only NO dimming
 *     clears a 2.0 floor — and no dimming is not a fix, it is the deletion of
 *     the "behind that block" tell this whole file exists to protect. A
 *     relative floor of 0.70 against a ~0.62 ceiling is unsatisfiable by
 *     construction, whatever anyone draws.
 *
 *     CIEDE2000 IS NOT SUBJECT TO THAT CEILING, and that is not an assumption
 *     — it is measured below. The formula's SC and SH denominators shrink with
 *     chroma, so dimming a pair towards the background can cost less than
 *     proportionally: the procedural coin measures 0.82 relative at the same
 *     0.62 alpha, and the shipped sheet 0.65. Both are AT or ABOVE the number
 *     a WCAG ratio cannot exceed.
 *
 *  2. THE CHANGE IS CHROMA AT NEAR-CONSTANT LUMINANCE. Measured on the shipped
 *     sheet: saturation 0.34 -> 0.57, hue olive -> teal-blue. A WCAG ratio is a
 *     function of relative luminance ALONE; two colours no player could confuse
 *     can sit at 1.00:1 under it. It is not that the ratio is set too high, it
 *     is that the quantity it computes does not contain the answer.
 *
 * CIEDE2000 is the metric the claim was always about: perceived colour
 * distance, chroma and hue as first-class terms, no background, no ratio. The
 * implementation and its Sharma/Wu/Dalal self-test live in
 * output/hfcoin/de2000.mjs.
 *
 * ── THE CALIBRATION ────────────────────────────────────────────────────────
 *
 * Four configurations, each RENDERED THROUGH THIS EXACT GATE and read off, in
 * the manner of the LOCK_FLOOR comment above. Not reasoned about; run.
 *
 *   config          dE00   rel   blind   cover(x-ray/open)  spin   verdict
 *   NULL            0.00   0.00    99%        0% /   0%     0.0x   FAIL
 *   STATE-BLIND    17.79   0.41     8%       68% / 100%     inf    FAIL
 *   SHIPPED        19.74   0.65     8%       89% /  91%     4.3x   PASS
 *   PROCEDURAL     35.52   0.82     8%      100% / 100%     inf    PASS
 *
 *   NULL         `SwoobahCoinSheet.dead = SwoobahCoinSheet.live` — the dead
 *                sheet made byte-identical to the live one, so no lock signal
 *                exists anywhere on the board.
 *   STATE-BLIND  the shipped-and-fixed defect restored: sprite sheet disabled
 *                so the `coinPaths` fallback runs (as it did pre-sheet), with
 *                `PAL.pit` back as the x-ray ring in BOTH states.
 *   PROCEDURAL   the same fallback with the fix in place (`cHi` ring). It is
 *                the headless path validate.mjs and every bare-node probe
 *                actually render, so it is a shipping configuration, not a
 *                hypothetical.
 *   SHIPPED      the sprite sheet as it stands today, in a real browser.
 *
 * WHAT THE TABLE SHOWS, INCLUDING THE PART THAT IS INCONVENIENT. The ABSOLUTE
 * distance does NOT separate the known defect: 17.79 against the shipped
 * 19.74 is an 11% difference for a bug that leaves nearly half of every
 * x-rayed coin state-blind. A mean cannot see a partially blind coin — the
 * unchanged ring averages in with a fill that changes a long way, and the mean
 * comes out almost right. Any floor tight enough to catch 17.79 would be above
 * the thing that ships. So the absolute floor is NOT asked to do that job.
 *
 *   CH_FLOOR = 8.0 dE00. Its job is "there is a signal at all": it sits in the
 *   gap 0.00 (NULL) -> 17.79 (the worst non-null configuration), with 8.0 of
 *   room below the defect-with-a-signal and 9.8 above nothing-at-all. In human
 *   terms dE00 ~= 1 is a just-noticeable difference between two large patches
 *   under ideal viewing and ~2.3 is the usual working JND; this is a ~15px
 *   sprite at 0.62 alpha glimpsed in peripheral vision while the player is
 *   driving, so a state change has to be worth several JNDs. 8.0 is ~3.5x the
 *   JND figure and still less than half of what ships.
 *
 *   CH_COVER_PCT = 80%. THIS is the term that catches the known defect, and it
 *   is the one the old check most needed. Of the pixels the coin layer is
 *   responsible for, what FRACTION individually move a JND or more? A ring
 *   that is the same ink in both states contributes zero however dark it is,
 *   and no amount of movement elsewhere can buy it back. Gap 68% (defect) ->
 *   89% (shipped): 12 points of room below the floor, 9 above. It is also the
 *   term least disturbed by the x-ray dim — shipped loses only 2 points going
 *   from open air (91%) to x-rayed (89%), where the mean distance loses 35%.
 *
 *   CH_VS_CONTROL = 0.52. The open-air coins are the lock signal that has
 *   always worked, measured in the same run by the same method, so the ratio
 *   to them survives a change of palette, sample box or render scale. Gap 0.41
 *   (defect) -> 0.65 (shipped), floor at the midpoint: 0.11 of room below,
 *   0.13 above. It is the term that moves with COIN_XRAY_A, and it is the
 *   second independent way the defect fails — two terms catching one bug is
 *   the point, not redundancy.
 *
 *   CH_BLIND_PCT = 25%. Unchanged in shape from the WCAG check's own ceiling:
 *   8% in every configuration that renders a signal, 99% when there is none.
 *
 *   CH_VS_SPIN = 2.0x. THE SELF-REFERENTIAL ANCHOR, and the only bound here
 *   that needs no human threshold at all. The coin TURNS — ten cells of one
 *   revolution — and every cell is the same coin in the same state, so the
 *   largest colour distance the spin produces is this board's own unit of "a
 *   change that means nothing". A lock at or under it reads as a spin frame
 *   rather than as a state. Shipped: the spin moves a coin's own ink 4.59
 *   dE00 at worst, against a lock of 19.74 — 4.3x. HONESTLY LABELLED: unlike
 *   the three above, this bound is not calibrated between two measured
 *   configurations. The only measured points are 0.0x (NULL) and 4.3x
 *   (SHIPPED); the procedural coin does not spin at all, so it reports inf.
 *   1.0x is where the ratio stops meaning anything and 2.0 is that doubled,
 *   which leaves 2.3x of room under what ships. It is a floor with room, not a
 *   separator.
 *
 * The coverage-inclusive spin number is printed too and deliberately NOT
 * gated: masked to a fixed cell-0 footprint the spin spans 14.45 dE00, but
 * that is the floor showing through where an edge-on frame has no coin — a
 * silhouette change, where the lock is a pure colour change over
 * pixel-identical geometry. Gating one against the other would compare two
 * different things. It is printed because it is a real number about what the
 * eye receives at that spot, and because the next person will ask. */
const CH_FLOOR = 8.0;              // absolute dE00, x-rayed median
const CH_VS_CONTROL = 0.52;        // x-rayed median / open-air median
const CH_VS_SPIN = 2.0;            // lock signal / the coin's own spin spread
const CH_BLIND_PCT = 25;           // % of x-rayed coins allowed under the floor
const CH_COVER_PCT = 80;           // % of the median x-rayed coin's ink that must move a JND

const dE = (x) => (x.a && x.b) ? deltaE00(srgbToLab(x.a), srgbToLab(x.b)) : 0;
const medOf = (a) => { const s = a.slice().sort((p, q) => p - q); return s.length ? s[s.length >> 1] : 0; };

const chHidAll = res.lockHid.map(dE), chOpenAll = res.lockOpen.map(dE);
const chHid = medOf(chHidAll), chOpen = medOf(chOpenAll);
const chRel = chOpen ? chHid / chOpen : 0;
const chBlind = chHidAll.filter((v) => v < CH_FLOOR).length;
const chBlindPct = 100 * chBlind / (chHidAll.length || 1);

/* THE SPIN SPREAD, per coin: the largest CIEDE2000 distance between any two of
 * the ten cells of its own revolution. 45 pairs a coin — cheap, and taking the
 * MAX rather than a mean is the conservative direction: it makes the yardstick
 * as long as it can honestly be. */
const spreadOf = (sets) => sets.map((frames) => {
  let m = 0;
  const labs = frames.map((c) => (c ? srgbToLab(c) : null));
  for (let i = 0; i < labs.length; i++) {
    for (let j = i + 1; j < labs.length; j++) {
      if (labs[i] && labs[j]) m = Math.max(m, deltaE00(labs[i], labs[j]));
    }
  }
  return m;
});
const spinMed = medOf(spreadOf(res.spinInk));
const spinRatio = spinMed ? chHid / spinMed : Infinity;

/* COVERAGE: the median x-rayed coin's percentage of ink that individually moves
 * a JND or more. This is the term that sees a partially blind coin. */
const covHid = medOf(res.covHid.filter((v) => v != null));
const covOpen = medOf(res.covOpen.filter((v) => v != null));

check('the LOCK SIGNAL is a COLOUR CHANGE the x-rayed coins actually make (CIEDE2000)',
  chHidAll.length > 0 && chHid >= CH_FLOOR && chRel >= CH_VS_CONTROL &&
    chBlindPct <= CH_BLIND_PCT && spinRatio >= CH_VS_SPIN && covHid >= CH_COVER_PCT,
  `x-rayed live-vs-locked dE00 ${chHid.toFixed(2)} (floor ${CH_FLOOR.toFixed(1)}) · ` +
  `open-air control ${chOpen.toFixed(2)} · relative ${chRel.toFixed(2)} (floor ${CH_VS_CONTROL}) · ` +
  `${chBlind} of ${chHidAll.length} (${chBlindPct.toFixed(0)}%, ceiling ${CH_BLIND_PCT}%) under the floor · ` +
  `${covHid.toFixed(0)}% of the median x-rayed coin's ink moves >=${res.pxJnd} dE00 ` +
  `(floor ${CH_COVER_PCT}%, open-air ${covOpen.toFixed(0)}%) · ` +
  `its own spin moves that ink ${spinMed.toFixed(2)} dE00 over ${res.spins} cells ` +
  `— the lock is ${spinRatio === Infinity ? 'inf (this coin does not spin)' : spinRatio.toFixed(1) + 'x'} ` +
  `that (floor ${CH_VS_SPIN}x, PINNED footprint — the old self-masked yardstick is retired)`);

/* ── THE PINNED SET, PROVEN AGAINST THE SET IT REPLACED ─────────────────────
 * The half-blind coin is synthesised in the page (see 1b-iii). Both statistics
 * are computed over the same synthetic render; the only difference is the mask.
 * The pinned one must lose coverage, the moving one must not — that gap IS the
 * reason the change was made, and it is asserted rather than asserted-about. */
const PC = res.pinnedControl;
const pinnedDrop = PC.intactPinned - PC.blindPinned;
const movingDrop = PC.intactMoving - PC.blindMoving;
check('CONTROL: the PINNED pixel set sees a half-blind coin, and the old moving mask does not',
  pinnedDrop >= 20 && movingDrop <= 5,
  `synthetic coin whose right half does not respond to the lock · ` +
  `PINNED ${PC.intactPinned.toFixed(0)}% -> ${PC.blindPinned.toFixed(0)}% (drop ${pinnedDrop.toFixed(0)} pts, floor 20) · ` +
  `old MOVING mask ${PC.intactMoving.toFixed(0)}% -> ${PC.blindMoving.toFixed(0)}% ` +
  `(drop ${movingDrop.toFixed(0)} pts, ceiling 5 — it is blind by construction)`);

/* THE CONNECTOR WIRE. Coins draw inside their own footprints; a stroked batch
 * with no moveTo draws a line between them. The shipped defect measured 19.7% of
 * all coin ink; 4% is a floor that tolerates antialiasing and nothing else. The
 * term is now the DARKENING one only — see 1c for why, and for the synthetic
 * wire that proves it still fires. */
const total = res.inkIn + res.inkOutBright + res.inkOutDark || 1;
const darkPct = 100 * res.inkOutDark / total;
const brightPct = 100 * res.inkOutBright / total;
check('the coin layer DARKENS nothing outside a coin and its own socket (the connector wire)',
  darkPct < 4 && res.wirePx > 0,
  `${res.inkOutDark} of ${total} device px of coin ink darken something outside the coin+seat mask ` +
  `— ${darkPct.toFixed(2)}% (ceiling 4.0%) · the coal glow adds ${res.inkOutBright} px of LIGHT ` +
  `(${brightPct.toFixed(1)}%, radius ${res.haloR} coin radii, reported not gated) · ` +
  `MUST-FAIL CONTROL: a synthetic stroke between consecutive same-row x-rayed coins ` +
  `scores ${res.wirePx} px on this term${res.wirePx > 0 ? '' : ' — THE TERM IS DECORATION'}`);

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
