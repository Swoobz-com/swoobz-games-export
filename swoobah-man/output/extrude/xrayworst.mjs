/**
 * xrayworst.mjs — DOES THE X-RAYED DOT READ AS *BEHIND* THE STONE?
 *
 * Tim's question, in his words: "The dot reads as sitting ON the stone rather
 * than being seen THROUGH it." The existing treatment (dim to COIN_XRAY_A, sit
 * it in a dark ring) is the right mechanism; what changed under it is that
 * POV_WALL_TILES 1.15 put a LIT SIDE FACE behind some dots — a third material,
 * at intermediate luminance, that did not exist at WALL 0.10 where the only
 * thing behind a dot was a dark pool.
 *
 * ── WHY THIS IS NOT _qa-xray.mjs ──────────────────────────────────────────────
 *
 * _qa-xray answers "did the coin reach the screen at all", at 6x logical, over
 * the whole board with the camera OFF. This answers a different question — "at
 * the size the player actually gets, on the material actually behind it, does it
 * separate" — and it has to be measured at the SHIPPED camera and the SHIPPED
 * device scale, because both change which pixels exist.
 *
 * ── THE METHOD ────────────────────────────────────────────────────────────────
 *
 * THE PIXEL SET IS GEOMETRIC AND FIXED. Every per-dot statistic is taken over
 * the dot's own projected footprint — the ellipse `COIN_R * povS(row+0.5)` by
 * `COIN_R * povS * rowSquash(row)` at `V.cell(c,row)` — computed from the
 * exported camera, identical in the A render and the B render and identical
 * across every camera position. It is NOT the set of pixels that happened to
 * change, which is what a naive differential uses: that set is a function of the
 * thing under test, so a treatment that painted fewer pixels would shrink its
 * own measurement window and could improve its score by doing less.
 *
 *   INK       the footprint, read from A (the board as it ships).
 *   SURROUND  an annulus outside the footprint, read from B (the same board with
 *             no coin layer at all) — so it is the raw material, with none of the
 *             dot's own seat ring or glow mixed into it. THAT is the "bright side
 *             face" the dot has to be read against.
 *   REACHED   device px inside the footprint where A and B differ. Zero means
 *             the dot is FULLY INVISIBLE. That count is the acceptance criterion.
 *
 * Legibility is a PERCENTILE of the dot's ink against the MEDIAN of its surround,
 * taken at both ends and the better one kept — the convention already on this
 * project's record (a shape reads if some substantial part of it separates, not
 * if its average does; and on a dark surface a coin reads by its bright ink, on
 * a light one by its dark ink). CIEDE2000 is reported beside it because a WCAG
 * ratio is a function of relative luminance alone and the gold-on-lit-rock case
 * is substantially a chroma separation.
 *
 * ── THE CAMERA SWEEP ──────────────────────────────────────────────────────────
 *
 * At CAM_Z 1.62 the window holds 15.6 x 31.0 of a 25 x 50 board, so no single
 * frame contains the whole population. The player is walked over a grid of
 * positions; at each one every x-rayed dot that is fully on canvas and clear of
 * the cast is measured, and a dot's WORST reading across the positions it was
 * seen from is the one kept. A dot never seen is reported as such rather than
 * silently dropped.
 *
 *   node output/extrude/xrayworst.mjs [port]      (expects serve.mjs running)
 *
 * ── 2026-08-20: WHY THIS FILE THREW, AND WHAT THE THROW WAS TELLING US ────────
 *
 * It died on the BASELINE with `Cannot read properties of undefined (reading
 * 'from')` at `const w0 = R.worst[0]` — i.e. NOTHING WAS MEASURED. Diagnosed,
 * not guessed:
 *
 *     hidden 0 · open 509        V.WALL 0        POV_WALL_TILES 0
 *
 * THE X-RAY POPULATION IS EMPTY AND HAS BEEN SINCE SESSION 12 REBUILT THE BOARD.
 * The board no longer extrudes its walls — blocked cells are RECESSED pools and
 * the lip is paint — so no stone stands in front of any dot. js/game.js says so
 * itself at the `xraySeat` block: "Neither can fire on this board — POV_WALL is
 * zero, so nothing occludes anything". The crash was not a bug in the arithmetic
 * below; it was the only signal that this harness's SUBJECT had ceased to exist.
 *
 * AND THAT MATTERS MORE THAN THE CRASH, because the repair a lazy reading
 * suggests — guard the empty list — turns a throw into a VACUOUS GREEN:
 * "0 fully invisible of 0 measured" is a bar nothing can fail. ZERO-FULLY-
 * INVISIBLE is a pre-registered bar (PREREG-DEPTHGRADE W-5/V2) and a bar that
 * cannot go red is decoration.
 *
 * WHAT CHANGED HERE, AND WHAT DELIBERATELY DID NOT:
 *   - NO ASSERTION IS WEAKENED. `reached` is the same count, the footprint is
 *     the same ellipse, `sep` is the same percentile ratio, the worst-across-
 *     positions rule is unchanged, and the X-RAYED arm is still reported with
 *     its own population size (it will read 0 until a wall stands up again).
 *   - THE MEASURED POPULATION IS NOW EVERY DOT, not only the x-rayed ones. The
 *     question ZERO-FULLY-INVISIBLE asks — "did 0 device px of this dot reach
 *     the screen" — is well posed for an open-air dot too, and on this board it
 *     is the ONLY population it is posed for at all.
 *   - A MUST-FAIL CONTROL IS ADDED, because the arm now has to be shown to be
 *     able to fire: cells that carry NO dot (and no dot within 2 cells, so no
 *     coal bloom leaks in) are pushed through the IDENTICAL footprint code and
 *     must read `reached == 0`. If they do not, the A/B pair differs for some
 *     reason other than the dot layer and the arm has no verdict.
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deltaE00, srgbToLab } from '../hfcoin/de2000.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = process.argv[2] || '5188';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CSS_W = 377;
const PHONES = [
  { id: 'pixel7', dpr: 2.625, label: 'Pixel 7        412x915 DPR 2.625' },
  { id: 'iphone14pro', dpr: 3, label: 'iPhone 14 Pro  393x852 DPR 3' },
];

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
/* WAIT FOR THE SHEET, do not sleep and hope. The coin sheets are data URIs and
 * decode asynchronously; until they do, `coinSheet()` returns null and the
 * renderer paints the PROCEDURAL fallback. Measuring that and calling it "what
 * ships" is the whole family of mistake this repo keeps writing down. */
await page.waitForFunction(() => window.SwoobahGame && window.SwoobahGame.COIN.ready(), { timeout: 15000 });
await new Promise((r) => setTimeout(r, 300));

const out = await page.evaluate(async ({ CSS_W, PHONES }) => {
  const G = window.SwoobahGame, M = window.SwoobahMaze, V = G.VIEW;
  const T = V.TILE;
  const grid0 = M.build();
  const isW = (c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? false : M.isWall(grid0, c, r);

  /* THE X-RAYED SET, re-derived from the LAYOUT and the exported camera — never
   * asked of the renderer, which would be marking its own homework. Same form
   * the renderer uses: a dot is behind stone when the nearest stone south of it
   * reaches below the dot's own BOTTOM edge, not its centre. */
  const rowSquash = (r) => (V.povY(r + 1) - V.povY(r)) / (T * V.povS(r + 0.5));
  const occluded = (col, row) => {
    const ry = V.COIN_R * V.povS(row + 0.5) * rowSquash(row);
    for (let q = row + 1; q < M.H; q++) {
      if (!isW(col, q)) continue;
      return (V.povY(q) - V.WALL) < V.cell(col, row).cy + ry;
    }
    return false;
  };

  const hidden = [], open = [], subjects = [];
  for (let r = 0; r < M.H; r++) {
    for (let c = 0; c < M.W; c++) {
      const k = M.key(c, r);
      if (!(grid0.orbs[k] || grid0.power[k])) continue;
      const xr = occluded(c, r);
      (xr ? hidden : open).push([c, r, !!grid0.power[k]]);
      subjects.push([c, r, !!grid0.power[k], xr]);
    }
  }

  /* ── THE MUST-FAIL CONTROL, AND ITS FIRST FORM WAS WRONG ───────────────────
   *
   * The obvious control — "a cell with no dot near it must read reached == 0" —
   * WAS BUILT AND IT FOUND NO CELLS: on this board every one of the 741 dotless
   * cells has a dot within 2 cells, so the control had a population of 0 and was
   * itself vacuous. That is recorded rather than deleted, because "the control
   * returned nothing" is the same failure this file exists to stop.
   *
   * WHAT REPLACES IT IS A MUTATION, in the house form: a handful of named dots
   * are DELETED from the A render and their own footprints are re-measured. If
   * `reached` cannot read 0 for a dot that is genuinely not drawn, it cannot read
   * 0 for a dot that is drawn and invisible, and ZERO-FULLY-INVISIBLE has no
   * verdict. The same dots read > 0 in the unmutated pair at the same camera
   * position, so the control moves in BOTH directions off ONE variable. */

  const lum = (R, Gg, B) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(R) + 0.7152 * f(Gg) + 0.0722 * f(B);
  };
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const pct = (v, f) => v[Math.min(v.length - 1, Math.floor(v.length * f))];

  const results = {};
  for (const ph of PHONES) {
    const devW = Math.round(CSS_W * ph.dpr);
    const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    const W = cv.width, H = cv.height;
    const k = W / V.W;                                   // device px per logical px

    const shot = (s) => { x.clearRect(0, 0, W, H); G.render(s); return x.getImageData(0, 0, W, H).data; };

    const mkState = (pcol, prow, noOrbs, kill) => {
      const s = G.newGame();
      s.player.x = pcol * T + T / 2; s.player.y = prow * T + T / 2;
      s.player.col = pcol; s.player.row = prow;
      /* The hunters are REMOVED from the frame, not parked on a tile: both
       * draw functions early-return unless `row === the row being painted`, so
       * row -1 is never painted and no sprite can sit on a dot. The player
       * stays because he is what the camera cuts onto; dots within 3 tiles of
       * him are skipped at this position and picked up at another. */
      for (const h of s.hunters) { h.row = -1; h.col = -1; h.x = -999; h.y = -999; }
      /* PHASE `play`, and this is not a detail. `newGame()` returns `idle`, and
       * idle paints the PLACE-A-BET plate — 0.9-alpha black over a fixed screen
       * band, drawn AFTER the coins. Measured in idle, the "worst x-rayed dot"
       * is simply whichever dot the plate is sitting on: ink #130c05 on surround
       * #481d0c, 1.05:1, on a board whose median is 4.1:1. That is the known
       * BANNER PLATE finding (HANDOFF session 9 §51), it is Tim's call, and it
       * is NOT the x-ray treatment. `play` draws no banner, and `play` is the
       * only phase in which a dot is money. */
      s.phase = 'play';
      if (noOrbs) for (let i = 0; i < s.grid.orbs.length; i++) { s.grid.orbs[i] = false; s.grid.power[i] = false; }
      /* THE MUTATION: these named dots alone are removed. ONE variable against
       * the A render — everything else on the frame is the same call. */
      if (kill) for (const [c, r] of kill) { const i = M.key(c, r); s.grid.orbs[i] = false; s.grid.power[i] = false; }
      return s;
    };

    /* Camera positions: enough that every tile of a 25x50 board falls inside a
     * 15.6 x 31.0 window at least once, with margin. A WANTED position that is
     * inside stone is moved to the nearest open tile rather than DROPPED — the
     * first version dropped it, kept 4 of 18 positions and left 33 dots never
     * measured while still printing a "worst case". */
    const nearestOpen = (c0, r0) => {
      for (let d = 0; d < 8; d++) {
        for (let dr = -d; dr <= d; dr++) for (let dc = -d; dc <= d; dc++) {
          if (Math.max(Math.abs(dr), Math.abs(dc)) !== d) continue;
          const c = c0 + dc, r = r0 + dr;
          if (r < 0 || r >= M.H || c < 0 || c >= M.W) continue;
          if (!isW(c, r)) return [c, r];
        }
      }
      return null;
    };
    const SPOTS = [], seenSpot = new Set();
    for (const r of [3, 9, 15, 21, 27, 33, 39, 46]) {
      for (const c of [3, 8, 12, 17, 21]) {
        const p = nearestOpen(c, r);
        if (p && !seenSpot.has(p.join(','))) { seenSpot.add(p.join(',')); SPOTS.push(p); }
      }
    }

    const best = new Map();                              // "c,r" -> worst reading
    /* ONE window, ONE `reached`, ONE `sep` — extracted so the mutation control
     * below cannot take a different code path from the subjects. Returns null
     * when the footprint is not fully on canvas. */
    const measureCell = (A, B, c, r, isPow, isXr, pc, pr) => {
      const cell = V.cell(c, r);
      const sc = V.povS(r + 0.5), sq = rowSquash(r);
      const rx = V.COIN_R * sc * k, ry = V.COIN_R * sc * sq * k;
      const cx = cell.cx * k, cy = cell.cy * k;
      const OUT = 3.4;                                  // annulus outer, in coin radii
      if (cx - rx * OUT < 1 || cx + rx * OUT > W - 1 || cy - ry * OUT < 1 || cy + ry * OUT > H - 1) return null;
      const ink = [], sur = [], inkC = [0, 0, 0], surC = [0, 0, 0];
      let reached = 0, inN = 0, surN = 0;
      const y0 = Math.floor(cy - ry * OUT), y1 = Math.ceil(cy + ry * OUT);
      const x0 = Math.floor(cx - rx * OUT), x1 = Math.ceil(cx + rx * OUT);
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          const dx = (px + 0.5 - cx) / rx, dy = (py + 0.5 - cy) / ry;
          const d2 = dx * dx + dy * dy;
          const i = (py * W + px) * 4;
          if (d2 <= 1) {
            ink.push(lum(A[i], A[i + 1], A[i + 2]));
            inkC[0] += A[i]; inkC[1] += A[i + 1]; inkC[2] += A[i + 2]; inN++;
            if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2]) reached++;
          } else if (d2 >= 2.4 * 2.4 && d2 <= OUT * OUT) {
            /* OUTSIDE the dark seat ring (XRAY_SEAT_R is 1.85 radii) so the
             * surround is the MATERIAL, not the treatment's own shadow. */
            sur.push(lum(B[i], B[i + 1], B[i + 2]));
            surC[0] += B[i]; surC[1] += B[i + 1]; surC[2] += B[i + 2]; surN++;
          }
        }
      }
      if (!inN || !surN) return null;
      ink.sort((p, q) => p - q); sur.sort((p, q) => p - q);
      const surMed = pct(sur, 0.5);
      const sep = Math.max(ratio(pct(ink, 0.95), surMed), ratio(pct(ink, 0.05), surMed));
      return {
        c, r, pow: isPow, xray: !!isXr, from: [pc, pr],
        sep: +sep.toFixed(4),
        inkP05: +pct(ink, 0.05).toFixed(5), inkP50: +pct(ink, 0.5).toFixed(5), inkP95: +pct(ink, 0.95).toFixed(5),
        surMed: +surMed.toFixed(5), surP95: +pct(sur, 0.95).toFixed(5),
        inkRGB: inkC.map((v) => Math.round(v / inN)),
        surRGB: surC.map((v) => Math.round(v / surN)),
        reached, inN, surN,
        cssPx: +(rx * 2 / ph.dpr).toFixed(2),
      };
    };

    let framesUsed = 0;
    const control = { spot: null, live: [], killed: [] };
    for (const [pc, pr] of SPOTS) {
      /* Clear camReady so the camera CUTS onto this position — without it the
       * second and every later position renders the first one's view. */
      V.CAM.zoom(1.62);
      const A = shot(mkState(pc, pr, false));
      V.CAM.zoom(1.62);
      const B = shot(mkState(pc, pr, true));
      framesUsed++;
      const onThisFrame = [];
      for (const [c, r, isPow, isXr] of subjects) {
        if (Math.abs(c - pc) <= 3 && Math.abs(r - pr) <= 3) continue;   // under the cast
        const rec = measureCell(A, B, c, r, isPow, isXr, pc, pr);
        if (!rec) continue;
        onThisFrame.push(rec);
        const prev = best.get(`${c},${r}`);
        /* WORST across the positions it was seen from — a dot that reads on one
         * frame and not on another has a failure, not an average. */
        if (!prev || rec.sep < prev.sep) best.set(`${c},${r}`, rec);
      }

      /* ── THE MUTATION CONTROL, run ONCE, at the first position that offered
       * enough on-canvas dots. Six named dots are DELETED from the A render and
       * nothing else changes; their own footprints are then pushed through the
       * IDENTICAL `measureCell`. Every one must read `reached == 0`, while the
       * unmutated readings of the same six at the same position are kept beside
       * them — so the control is shown to move in both directions. */
      if (!control.spot && onThisFrame.length >= 6) {
        const pick = onThisFrame.slice(0, 6);
        /* THE 8-NEIGHBOURHOOD GOES WITH IT, and the reason is arithmetic, not
         * caution. A coal's halo is drawn at COIN_R * DOT_HALO_R * DOT_LONG =
         * 1.45 * 3.10 * 1.62 = 7.28 LOGICAL px along the corridor, and a
         * neighbour's footprint starts at TILE - COIN_R = 6.55 px away — so a
         * surviving neighbour PAINTS INSIDE the deleted dot's footprint. A first
         * run of this control deleted the centres only and read 87 px reached on
         * the one dot of six that still had a live neighbour, which is the
         * measurement that produced this line. At two tiles the nearest edge is
         * 14.55 px, well outside 7.28, so Chebyshev 1 is exactly enough. */
        const kill = [];
        for (const w of pick) for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) kill.push([w.c + dc, w.r + dr]);
        V.CAM.zoom(1.62);
        const Ck = shot(mkState(pc, pr, false, kill.filter(([c, r]) => c >= 0 && c < M.W && r >= 0 && r < M.H)));
        framesUsed++;
        control.spot = [pc, pr];
        for (const w of pick) {
          const m = measureCell(Ck, B, w.c, w.r, w.pow, w.xray, pc, pr);
          control.live.push({ c: w.c, r: w.r, reached: w.reached });
          control.killed.push({ c: w.c, r: w.r, reached: m ? m.reached : -1 });
        }
      }
    }
    const all = [...best.values()];
    all.sort((a, b) => a.sep - b.sep);
    const xrayAll = all.filter((a) => a.xray);
    results[ph.id] = {
      dpr: ph.dpr, devW, canvas: [W, H], logicalPerDev: +(1 / k).toFixed(4),
      hidden: hidden.length, open: open.length, framesUsed,
      measured: all.length, unseen: (hidden.length + open.length) - all.length,
      /* THE X-RAYED ARM, kept whole and reported with its own population size.
       * It reads 0 of 0 on this board — see the header. A count of 0 out of a
       * population of 0 is printed as VACUOUS, never as a pass. */
      xrayMeasured: xrayAll.length,
      xrayInvisible: xrayAll.filter((a) => a.reached === 0).length,
      /* THE LIVE ZERO-FULLY-INVISIBLE ARM — every dot, whatever is in front of
       * it. Same `reached`, same footprint, same worst-across-positions rule. */
      invisible: all.filter((a) => a.reached === 0).length,
      invisibleList: all.filter((a) => a.reached === 0).map((a) => `(${a.c},${a.r})`),
      /* THE MUST-FAIL MUTATION CONTROL: the same six dots, drawn and deleted. */
      control,
      worst: all.slice(0, 12),
      /* THE BRIGHTEST SURROUND — Tim's actual worst case is not the lowest
       * ratio in general but the dot standing on the brightest side face. */
      brightest: all.slice().sort((a, b) => b.surMed - a.surMed).slice(0, 8),
      medianSep: all.length ? all.slice().sort((a, b) => a.sep - b.sep)[all.length >> 1].sep : 0,
    };
  }
  /* ── THE PICTURES ─────────────────────────────────────────────────────────
   * Numbers only RANK; the verdict is taken by looking. One crop per named
   * tile, at the iPhone's device scale, magnified 8x with smoothing OFF so a
   * device pixel stays a device pixel and nothing is invented between them. */
  const shots = {};
  {
    const ph = PHONES[1];
    const devW = Math.round(CSS_W * ph.dpr);
    const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    const k = cv.width / V.W;
    const R = results[ph.id];
    const want = [];
    for (const w of R.worst.slice(0, 3)) want.push(['WORST', w]);
    for (const w of R.brightest.slice(0, 3)) want.push(['BRIGHT', w]);
    for (const [tag, w] of want) {
      V.CAM.zoom(1.62);
      const s = G.newGame();
      s.player.x = w.from[0] * T + T / 2; s.player.y = w.from[1] * T + T / 2;
      s.player.col = w.from[0]; s.player.row = w.from[1];
      for (const h of s.hunters) { h.row = -1; h.col = -1; h.x = -999; h.y = -999; }
      s.phase = 'play';
      x.clearRect(0, 0, cv.width, cv.height); G.render(s);
      const cell = V.cell(w.c, w.r);
      const HALF = 11 * k;                                   // 11 logical px each way
      const sx = Math.max(0, Math.round(cell.cx * k - HALF)), sy = Math.max(0, Math.round(cell.cy * k - HALF));
      const sw = Math.min(cv.width - sx, Math.round(HALF * 2)), sh = Math.min(cv.height - sy, Math.round(HALF * 2));
      const z = document.createElement('canvas');
      z.width = sw * 8; z.height = sh * 8;
      const zx = z.getContext('2d');
      zx.imageSmoothingEnabled = false;
      zx.drawImage(cv, sx, sy, sw, sh, 0, 0, z.width, z.height);
      shots[`XRAY-${tag}-${w.c}-${w.r}-8x`] = z.toDataURL('image/png');
    }
    /* And the whole frame the worst dot lives in, at 377 CSS px — the size the
     * verdict is actually taken at.
     *
     * GUARDED, and the guard is NOT the fix — it is what stops an empty
     * population from LOOKING like a crash when the real finding is the empty
     * population. If nothing was measured the report says so in words; it does
     * not throw, and it does not print a verdict either. */
    const w0 = R.worst[0];
    if (w0) {
    V.CAM.zoom(1.62);
    const s = G.newGame();
    s.player.x = w0.from[0] * T + T / 2; s.player.y = w0.from[1] * T + T / 2;
    s.player.col = w0.from[0]; s.player.row = w0.from[1];
    s.phase = 'play';
    x.clearRect(0, 0, cv.width, cv.height); G.render(s);
    const small = document.createElement('canvas');
    small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
    const sxx = small.getContext('2d');
    sxx.imageSmoothingEnabled = true; sxx.imageSmoothingQuality = 'high';
    sxx.drawImage(cv, 0, 0, small.width, small.height);
    shots['XRAY-FRAME-ATSIZE377'] = small.toDataURL('image/png');
    }
  }

  return { results, hidden: hidden.length, open: open.length, shots };
}, { CSS_W, PHONES });

await browser.close();
for (const [k, url] of Object.entries(out.shots || {})) {
  writeFileSync(join(HERE, `${k}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
delete out.shots;

/* CIEDE2000 in node, from the one implementation this repo self-tests. */
const de = (a, b) => deltaE00(srgbToLab(a), srgbToLab(b));
for (const ph of PHONES) {
  const R = out.results[ph.id];
  for (const list of [R.worst, R.brightest]) for (const w of list) w.de00 = +de(w.inkRGB, w.surRGB).toFixed(2);
}
writeFileSync(join(HERE, 'xrayworst.json'), JSON.stringify(out, null, 1));

const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
console.log('\n  THE DOT vs THE MATERIAL BEHIND IT — at 377 CSS px, shipped camera\n');
console.log(`  ${out.hidden} of ${out.hidden + out.open} dots have stone in front of them`
  + (out.hidden === 0 ? '   <- THE X-RAY POPULATION IS EMPTY (POV_WALL_TILES 0)' : '') + '\n');
for (const ph of PHONES) {
  const R = out.results[ph.id];
  console.log(`  ${ph.label}   canvas ${R.canvas.join('x')} device px   ${R.framesUsed} camera positions`);
  console.log(`    measured ${R.measured}/${R.hidden + R.open} dots   never on canvas ${R.unseen}   ` +
              `dot ${R.worst.length ? R.worst[0].cssPx : '?'} CSS px wide`);
  console.log(`    X-RAYED ARM  ${R.xrayInvisible} fully invisible of ${R.xrayMeasured} measured  -> ` +
              (R.xrayMeasured === 0 ? 'VACUOUS — no dot on this board has stone in front of it' : (R.xrayInvisible === 0 ? 'PASS' : 'FAIL')));
  console.log(`    ZERO-FULLY-INVISIBLE (0 device px of the dot reached the screen): ${R.invisible}` +
              (R.invisible ? '  ' + R.invisibleList.slice(0, 10).join(' ') : '') +
              `  -> ${R.invisible === 0 ? 'PASS' : 'FAIL'}`);
  {
    const C = R.control;
    const n = C.killed.length;
    const allZero = n > 0 && C.killed.every((w) => w.reached === 0);
    const allLive = n > 0 && C.live.every((w) => w.reached > 0);
    console.log(`    MUST-FAIL CONTROL  ${n} named dots DELETED from the A render at ${C.spot ? `(${C.spot.join(',')})` : '—'}`);
    console.log(`      drawn   ${C.live.map((w) => `(${w.c},${w.r}) ${w.reached}px`).join('  ')}`);
    console.log(`      deleted ${C.killed.map((w) => `(${w.c},${w.r}) ${w.reached}px`).join('  ')}`);
    console.log(`      -> ${n === 0 ? 'NO CONTROL — VERDICT VOID'
      : (allZero && allLive) ? 'CONTROL HOLDS — reached goes >0 -> 0 off one variable, so ZERO-FULLY-INVISIBLE can fire'
      : 'CONTROL BROKEN — VERDICT VOID'}`);
  }
  console.log(`    median separation ${R.medianSep.toFixed(2)}:1`);
  console.log('\n    WORST BY SEPARATION            tile     sep      dE00   ink            surround');
  for (const w of R.worst.slice(0, 5)) {
    console.log(`      seen from (${String(w.from[0]).padStart(2)},${String(w.from[1]).padStart(2)})            ` +
      `(${String(w.c).padStart(2)},${String(w.r).padStart(2)})  ${w.sep.toFixed(3).padStart(6)}:1  ` +
      `${w.de00.toFixed(2).padStart(6)}  ${hex(w.inkRGB)}  ${hex(w.surRGB)}  L ${w.surMed.toFixed(3)}  ${w.reached}px reached`);
  }
  console.log('\n    ON THE BRIGHTEST SIDE FACE     tile     sep      dE00   ink            surround');
  for (const w of R.brightest.slice(0, 5)) {
    console.log(`      seen from (${String(w.from[0]).padStart(2)},${String(w.from[1]).padStart(2)})            ` +
      `(${String(w.c).padStart(2)},${String(w.r).padStart(2)})  ${w.sep.toFixed(3).padStart(6)}:1  ` +
      `${w.de00.toFixed(2).padStart(6)}  ${hex(w.inkRGB)}  ${hex(w.surRGB)}  L ${w.surMed.toFixed(3)}  ${w.reached}px reached`);
  }
  console.log('');
}
console.log('  numbers in output/extrude/xrayworst.json\n');
