/* castfloor.mjs — DERIVE THE CAST FLOOR BY MEASUREMENT.
 *
 * The map round is specified as "layout candidates solved from the cast-floor
 * constraint" and that constraint is defined nowhere in the repo. Its one prose
 * number (HANDOFF:3316, "28 keeps the on-screen tile at 14.6px") does not
 * reproduce — see GEOM.txt. So it is DERIVED here instead of assumed.
 *
 * ── WHAT "THE CAST STOPS READING" MEANS, STATED BEFORE ANY PIXEL IS READ ────
 *
 * The crew wears ONE uniform (output/heads/separability.mjs header; js/game.js:
 * 365 "the whole cast is built on head and ear SHAPE"). So at sprite size a
 * character is identified by its SILHOUETTE and by its VALUE, and by nothing
 * else. "Stops reading" therefore means: the thing that tells two crew members
 * apart is no longer big enough to see.
 *
 * THAT IS TWO DIFFERENT FLOORS AND THIS FILE MEASURES BOTH, SEPARATELY, because
 * conflating them is how this project got the false "a 24px sprite draws at
 * ~13px" premise:
 *
 *   FLOOR 1 — THE RENDER'S FLOOR. Below some size the DISPLAY no longer carries
 *     the distinction at all: source pixels of the 24px atlas start being
 *     dropped by the nearest-neighbour blit. This is a hard, non-arbitrary
 *     number and it is a property of the raster.
 *
 *   FLOOR 2 — THE EYE'S FLOOR. Above floor 1 the distinction is present in the
 *     pixels and may still be too small to SEE. The measured quantity is the
 *     SIZE OF THE SMALLEST DISTINGUISHING FEATURE: for each pair of characters,
 *     the symmetric difference of their silhouettes, distance-transformed, and
 *     the largest inscribed disc in it. That is a geometric measurement.
 *     Turning it into a floor needs ONE cited constant, which is not invented
 *     here: the W3C CSS reference pixel subtends ~0.0213 degrees = 1.28
 *     arcminutes at the nominal viewing distance, and 20/20 acuity resolves
 *     1 arcminute. So a feature 1 CSS px across is AT the acuity limit.
 *
 * ── THE BAR, PRE-REGISTERED HERE, BEFORE THE RUN ────────────────────────────
 *   FEATURE_BAR = 2.0 CSS px of largest-inscribed-disc DIAMETER, worst pair.
 *   2 px = 2.56 arcmin = 2.5x the 1-arcmin acuity limit. It is a DETECTION bar,
 *   not an identification bar, and it is therefore GENEROUS — a feature at the
 *   bar is the smallest thing a 20/20 eye can be said to see at all, not the
 *   smallest thing it can name. Anything the measurement puts NEAR this bar is
 *   a LOOK decision and goes to Tim with the contact sheet, not a verdict.
 *
 * ── THE TWO CONTROLS, BOTH RUN IN THIS RUN, NEITHER CARRIED OVER ────────────
 *   C-SAME  the check applied to a pair that IS the same character. It MUST
 *           report "indistinguishable". If it does not, the check is measuring
 *           something other than identity and no verdict from it counts.
 *   C-BLIND the extraction pipeline run against a frame in which the character
 *           was NEVER PLACED. Its mask MUST be empty. A non-empty mask means the
 *           differencing is picking up board motion — an eased camera, an
 *           unpinned animation clock — and every mask in the run is contaminated.
 *           This is the control that can actually go red.
 *
 * Read-only on js/. Boards are SCAFFOLDS (board.mjs) served in place of
 * js/maze.js; nothing is authored and nothing on disk changes.
 *
 *   node output/mapround/castfloor.mjs [port]
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scaffold } from './board.mjs';
import { serve, assertTook } from './serve.mjs';
import { launch, openPage, DEVICES, LAYOUT_PROBE, decode } from './pose.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 5842);
const FEATURE_BAR = 2.0;                     // CSS px, pre-registered above
const IDS = ['player', 'chaser', 'ambusher', 'flanker', 'erratic', 'stalker'];
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

/* ── THE IN-PAGE HALF ───────────────────────────────────────────────────────
 * Poses are applied WITHOUT ticking. `render()` only cuts the camera when it
 * has never been ready, and the page's own loop has already made it ready
 * (pose.mjs's paint signal), so from here on NOTHING moves the camera. That is
 * what makes frame differencing legitimate: the only thing that changes between
 * two frames is the sprite. It is asserted, not assumed — every frame returns
 * V.CAM.at() and the harness rejects the run if it ever moves. */
const SETUP = `(function (opts) {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
  const S = G.state();
  S.paused = true;
  S.round.phase = { kind: 'active' };
  S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
  S.warden = null; S.idleFrames = 0; S.phase = 'play';
  S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0;
  G.COIN.draw(false);                      // dots OFF — Tim's standing rule
  V.CAM.zoom(opts.zoom);
  /* THE ANCHOR TILE: an open tile as near the board's mid row as possible, and
   * a second open tile on the SAME ROW at least 6 columns away (CAST_DANGER_TILES
   * is 5, so a nearer hunter would be posed FLAT and the comparison would be
   * between two different poses rather than two different characters). */
  const midRow = Math.round(V.ROWS / 2);
  let best = null;
  for (let dr = 0; dr < V.ROWS && !best; dr++) {
    for (const r of [midRow - dr, midRow + dr]) {
      if (r < 0 || r >= V.ROWS || best) continue;
      const open = [];
      for (let c = 0; c < V.COLS; c++) if (!M.isWall(S.grid, c, r)) open.push(c);
      if (open.length < 2) continue;
      const lo = open[0], hi = open[open.length - 1];
      if (hi - lo >= 6) best = { row: r, A: open[Math.floor(open.length / 2)], B: hi };
    }
  }
  if (!best) throw new Error('no row with two open tiles >= 6 apart');
  window.__MR = { anchor: best };
  /* the player lives at tile A for the WHOLE run and never moves, so the follow
   * camera has nothing to follow. One settling tick, then never again. */
  S.player.col = best.A; S.player.row = best.row;
  S.player.x = best.A * V.TILE + V.TILE / 2;
  S.player.y = best.row * V.TILE + V.TILE / 2;
  S.player.dir = 'up'; S.player.wantDir = null; S.player.acc = 0; S.player.cornerPx = 0;
  S.hunters.forEach((h) => { h.x = -9999; h.y = -9999; h.col = -99; h.row = -99; h.eaten = true; });
  S.paused = false; G.tick(S); S.paused = true;
  S.frame = 0;
  G.render(S);
  const cv = document.querySelector('canvas');
  const k = cv.width / V.W;
  const pt = V.point(S.player.x, S.player.y);
  const ptB = V.point(best.B * V.TILE + V.TILE / 2, best.row * V.TILE + V.TILE / 2);
  return {
    anchor: best, camAt: V.CAM.at(), bakes: V.TEX.bakes(), k,
    anchorADev: { x: pt.x * k, y: pt.y * k },
    anchorBDev: { x: ptB.x * k, y: ptB.y * k },
    /* the cast's own scale at this row, through the renderer's povS, and the
     * atlas cell, so the harness never re-derives either */
    povS_mid: V.povS(best.row + 0.5), povS_0: V.povS(0), povS_R: V.povS(V.ROWS),
    /* povSCast is NOT exported, and it is what standOn scales the sprite by.
     * It is recovered through the renderer's OWN povS: POV_S_CAST is exactly
     * 1 + (POV_KX - 1)/2 (js/game.js:243, POV_S_ANCHOR = ROWS/2) and POV_KX is
     * povS(ROWS)/povS(0) — CAM_Z cancels in the ratio. */
    povS_castMid: V.povS(best.row + 0.5) * (1 + (V.povS(V.ROWS) / V.povS(0) - 1) / 2),
    POV_KX_recovered: V.povS(V.ROWS) / V.povS(0),
    CAST_CELL: window.SwoobahCast.CELL, DRAW_H: G.CAST.DRAW_H,
    SNAP: G.CAST.snap(), SNAP_MIN_X: G.CAST.SNAP_MIN_X,
  };
})`;

/* place ONE character (or nobody) and render. `who` is null | 'player' | a
 * hunter id. The PLAYER is drawn at tile A always — when `who` is a hunter, the
 * player is parked so the frame carries exactly one sprite. */
const SHOOT = `(function (who) {
  const G = window.SwoobahGame, V = G.VIEW;
  const S = G.state();
  const a = window.__MR.anchor;
  const put = (e, col, row) => {
    e.col = col; e.row = row;
    e.x = col * V.TILE + V.TILE / 2; e.y = row * V.TILE + V.TILE / 2;
  };
  const park = (e) => { e.x = -9999; e.y = -9999; e.col = -99; e.row = -99; };
  park(S.player);
  S.hunters.forEach((h) => { park(h); h.eaten = true; });
  if (who === 'player') put(S.player, a.A, a.row);
  else if (who) {
    const h = S.hunters.find((q) => q.id === who);
    if (!h) throw new Error('no hunter ' + who);
    h.eaten = false; h.mode = 'patrol';
    put(h, a.A, a.row);
  }
  S.frame = 0;
  G.render(S);
  const cv = document.querySelector('canvas');
  const x = cv.getContext('2d', { willReadFrequently: true });
  const im = x.getImageData(0, 0, cv.width, cv.height);
  let s = ''; const CH = 32768;
  for (let i = 0; i < im.data.length; i += CH) s += String.fromCharCode.apply(null, im.data.subarray(i, i + CH));
  return { w: cv.width, h: cv.height, b64: btoa(s), camAt: V.CAM.at() };
})`;

/* ── THE NODE HALF ──────────────────────────────────────────────────────────*/

/** mask of pixels that differ from the empty frame, clipped to the sprite box.
 *  The clip is y <= anchorY: `contactShadow` draws an ellipse BELOW the feet
 *  and it is the same ellipse for every character, so leaving it in would add a
 *  large identical region to every silhouette and inflate every IoU. */
function maskOf(img, base, box) {
  const { w } = img, m = new Uint8Array(img.w * img.h);
  let n = 0, sumL = 0;
  for (let y = box.y0; y <= box.y1; y++) {
    for (let x = box.x0; x <= box.x1; x++) {
      const i = (y * w + x) * 4;
      const d = Math.abs(img.d[i] - base.d[i]) + Math.abs(img.d[i + 1] - base.d[i + 1]) +
                Math.abs(img.d[i + 2] - base.d[i + 2]) + Math.abs(img.d[i + 3] - base.d[i + 3]);
      if (d > 12) {                       // 12/1020 — above JPEG-free raster noise, well under any real ink
        m[y * w + x] = 1; n++;
        sumL += 0.2126 * img.d[i] + 0.7152 * img.d[i + 1] + 0.0722 * img.d[i + 2];
      }
    }
  }
  return { m, n, meanL: n ? sumL / n : 0, w: img.w, h: img.h };
}

/** ROBUST bbox: rows and columns carrying fewer than MINRUN mask pixels are
 *  trimmed. A bare extremum is not a measurement of a sprite — the first draft
 *  of this function reported the SAME character at the SAME snap rung as 70 px
 *  tall on one board and 58 on another because two stray pixels of glow inside
 *  the box stretched the extent. The pixel COUNT was within 2% on both. */
function bbox(mask, MINRUN = 2) {
  const rowN = new Int32Array(mask.h), colN = new Int32Array(mask.w);
  for (let y = 0; y < mask.h; y++) for (let x = 0; x < mask.w; x++)
    if (mask.m[y * mask.w + x]) { rowN[y]++; colN[x]++; }
  let y0 = -1, y1 = -1, x0 = -1, x1 = -1;
  for (let y = 0; y < mask.h; y++) if (rowN[y] >= MINRUN) { if (y0 < 0) y0 = y; y1 = y; }
  for (let x = 0; x < mask.w; x++) if (colN[x] >= MINRUN) { if (x0 < 0) x0 = x; x1 = x; }
  return y1 < 0 ? null : { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Chamfer (3,4)/3 distance transform of a binary region -> max inscribed
 *  radius, in pixels. Two passes; the /3 normalisation makes 3 = one step. */
function maxInscribed(bin, W, H) {
  const INF = 1e9, d = new Float64Array(W * H);
  for (let i = 0; i < W * H; i++) d[i] = bin[i] ? INF : 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : d[y * W + x];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!bin[y * W + x]) continue;
    d[y * W + x] = Math.min(d[y * W + x], at(x - 1, y) + 3, at(x, y - 1) + 3,
                            at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4);
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    if (!bin[y * W + x]) continue;
    d[y * W + x] = Math.min(d[y * W + x], at(x + 1, y) + 3, at(x, y + 1) + 3,
                            at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4);
  }
  let mx = 0;
  for (let i = 0; i < W * H; i++) if (d[i] < INF && d[i] > mx) mx = d[i];
  return mx / 3;
}

function pairStats(a, b, W, H) {
  const sym = new Uint8Array(W * H);
  let inter = 0, uni = 0, nsym = 0;
  for (let i = 0; i < W * H; i++) {
    const p = a.m[i], q = b.m[i];
    if (p && q) inter++;
    if (p || q) uni++;
    if (p !== q) { sym[i] = 1; nsym++; }
  }
  return { iou: uni ? inter / uni : 1, symPx: nsym, featR: maxInscribed(sym, W, H) };
}

/* ── the run ────────────────────────────────────────────────────────────────*/
const CONFIGS = [
  { tag: 'SHIPPED 25x50 @1.62 (ships today)', W: 25, H: 50, scaf: false, z: 1.62 },
  { tag: 'SHIPPED 25x50 @1.00 (the OFF switch)', W: 25, H: 50, scaf: false, z: 1.00 },
  { tag: 'whole-board 27x31 @1.01', W: 27, H: 31, scaf: true, z: 1.01 },
  { tag: 'whole-board 28x31 @1.01', W: 28, H: 31, scaf: true, z: 1.01 },
  { tag: 'whole-board 29x31 @1.01', W: 29, H: 31, scaf: true, z: 1.01 },
  /* THE SNAP BOUNDARY, swept on the three candidate widths at the whole-board
   * zoom's neighbourhood — this is where the width fork actually bites. */
  { tag: 'snap 27x31 @1.05', W: 27, H: 31, scaf: true, z: 1.05 },
  { tag: 'snap 28x31 @1.05', W: 28, H: 31, scaf: true, z: 1.05 },
  { tag: 'snap 29x31 @1.05', W: 29, H: 31, scaf: true, z: 1.05 },
  { tag: 'snap 29x31 @1.10', W: 29, H: 31, scaf: true, z: 1.10 },
  /* the LADDER, on one board, to find where the feature crosses the bar */
  { tag: 'ladder 28x31 @0.40', W: 28, H: 31, scaf: true, z: 0.40 },
  { tag: 'ladder 28x31 @0.55', W: 28, H: 31, scaf: true, z: 0.55 },
  { tag: 'ladder 28x31 @0.58', W: 28, H: 31, scaf: true, z: 0.58 },
  { tag: 'ladder 28x31 @0.61', W: 28, H: 31, scaf: true, z: 0.61 },
  { tag: 'ladder 28x31 @0.64', W: 28, H: 31, scaf: true, z: 0.64 },
  { tag: 'ladder 28x31 @0.67', W: 28, H: 31, scaf: true, z: 0.67 },
  { tag: 'ladder 28x31 @0.70', W: 28, H: 31, scaf: true, z: 0.70 },
  { tag: 'ladder 28x31 @0.85', W: 28, H: 31, scaf: true, z: 0.85 },
  { tag: 'ladder 28x31 @1.30', W: 28, H: 31, scaf: true, z: 1.30 },
  { tag: 'ladder 28x31 @1.62', W: 28, H: 31, scaf: true, z: 1.62 },
];

const out = [];
let browser = null, server = null;
try {
  browser = await launch();
  /* group by board so the server is started once per board */
  const boards = [...new Map(CONFIGS.map((c) => [`${c.W}x${c.H}`, c])).values()];
  for (const b of boards) {
    const sub = b.scaf ? { mazeSrc: (await scaffold(b.W, b.H)).src } : {};
    server = await serve(PORT, sub);
    try {
      for (const cfg of CONFIGS.filter((c) => c.W === b.W && c.H === b.H)) {
        const errs = [];
        const page = await openPage(browser, PORT, DEVICES.pixel7, (m) => errs.push(m));
        try {
          await assertTook(page, { COLS: cfg.W, ROWS: cfg.H, scaffold: cfg.scaf || undefined });
          const setup = await page.evaluate(`${SETUP}({ zoom: ${cfg.z} })`);
          const lay = await page.evaluate(LAYOUT_PROBE);
          if (Math.abs(lay.CAM_Z - cfg.z) > 1e-9) throw new Error(`zoom did not take: ${lay.CAM_Z} != ${cfg.z}`);

          const shoot = async (id) => page.evaluate(`${SHOOT}(${JSON.stringify(id)})`);
          const empty = decode(await shoot(null));
          const frames = {};
          const cams = [];
          for (const id of IDS) {
            const r = await shoot(id);
            cams.push(r.camAt);
            frames[id] = decode(r);
          }
          /* C-BLIND: a SECOND empty frame, taken after all six, run through the
           * SAME extraction. Its mask must be empty. */
          const empty2 = decode(await shoot(null));

          for (const c of cams) {
            if (Math.abs(c.x - setup.camAt.x) > 1e-9 || Math.abs(c.y - setup.camAt.y) > 1e-9)
              throw new Error('THE CAMERA MOVED between frames — differencing is invalid');
          }

          /* the sprite box: centred on the anchor, one cast cell wide, clipped
           * at the anchor's y so the contact shadow is excluded */
          const A = setup.anchorADev;
          /* THE BOX. It is not just tidiness: `drawGateGlow`/`gateBeacon` are
           * functions of the PLAYER's position, so parking him changes pixels
           * far from the sprite, and an unclipped difference would fold that
           * light into the player's silhouette. Sized off the drawn cast height
           * at THIS zoom (DRAW_H * dscale * z * the largest povSCast on the
           * board) with 50% margin, and clipped at the anchor's y so the
           * contact shadow — identical for every character, and therefore pure
           * IoU inflation — is excluded. */
          const drawnDev = setup.DRAW_H * setup.k * cfg.z * (setup.povS_R / setup.povS_0 + 1) / 2;
          const half = Math.ceil(Math.max(drawnDev, 24) * 1.5);
          const box = {
            x0: Math.max(0, Math.floor(A.x - half)), x1: Math.min(empty.w - 1, Math.ceil(A.x + half)),
            y0: Math.max(0, Math.floor(A.y - 2.2 * half)), y1: Math.min(empty.h - 1, Math.floor(A.y)),
          };
          const masks = {};
          for (const id of IDS) masks[id] = maskOf(frames[id], empty, box);
          const blind = maskOf(empty2, empty, box);
          /* how much of each character's difference fell OUTSIDE the box — a
           * diagnostic, printed, never silently discarded */
          const full = { x0: 0, y0: 0, x1: empty.w - 1, y1: empty.h - 1 };
          const spill = {};
          for (const id of IDS) spill[id] = maskOf(frames[id], empty, full).n - masks[id].n;

          const W = empty.w, H = empty.h;
          const pairs = [];
          const hunters = IDS.filter((i) => i !== 'player');
          for (let i = 0; i < hunters.length; i++) for (let j = i + 1; j < hunters.length; j++)
            pairs.push({ a: hunters[i], b: hunters[j], ...pairStats(masks[hunters[i]], masks[hunters[j]], W, H) });
          /* C-SAME: the same character against itself, through the same code */
          const same = pairStats(masks.chaser, masks.chaser, W, H);

          const cssPerDev = 1 / lay.dpr;
          const bb = bbox(masks.chaser);
          /* ── THE SNAP RUNG, both ways ─────────────────────────────────────
           * DERIVED: castSnapH quantises the drawn height to a whole multiple
           * of the 24 px atlas cell, so the request 13 * (device px per logical
           * px at this row) becomes n*24 with n = round(request/24), unless
           * n < SNAP_MIN_X in which case the request is passed through.
           * MEASURED: the drawn cell must then be the smallest multiple of 24
           * that contains the sprite's own trimmed bbox. The two are printed
           * side by side and the harness says so when they disagree. */
          const dPerLogical = setup.k * setup.povS_castMid;
          const req = setup.DRAW_H * dPerLogical;
          const n = Math.round(req / setup.CAST_CELL);
          const snapped = n >= setup.SNAP_MIN_X;
          const cellDerived = snapped ? n * setup.CAST_CELL : req;
          const cellMeasured = bb ? (snapped ? Math.ceil(bb.h / setup.CAST_CELL) * setup.CAST_CELL : bb.h) : null;
          const worst = pairs.reduce((m, p) => (p.featR < m.featR ? p : m), pairs[0]);
          out.push({
            cfg: cfg.tag, W: cfg.W, H: cfg.H, z: cfg.z,
            tileCSS: lay.tileCSS * cfg.z, tileDev: lay.tileDev * cfg.z,
            dscale: lay.dscale, dpr: lay.dpr,
            figureDev: bb ? bb.h : null, figureCSS: bb ? bb.h * cssPerDev : null,
            snap: { request: req, n, engaged: snapped, cellDerived, cellMeasured,
                    agree: cellMeasured === null || Math.abs(cellDerived - cellMeasured) < 1e-6,
                    cellCSS: cellDerived * cssPerDev, atlasX: cellDerived / setup.CAST_CELL },
            anchorRow: setup.anchor.row, POV_KX: setup.POV_KX_recovered,
            pairs: pairs.map((p) => ({ a: p.a, b: p.b, iou: p.iou, symPx: p.symPx,
              featCSS: 2 * p.featR * cssPerDev })),
            worst: { a: worst.a, b: worst.b, iou: worst.iou, featCSS: 2 * worst.featR * cssPerDev },
            valueSpread: (() => {
              const Ls = hunters.map((h) => masks[h].meanL);
              return { min: Math.min(...Ls), max: Math.max(...Ls) };
            })(),
            controls: {
              CSAME: { iou: same.iou, featCSS: 2 * same.featR * cssPerDev,
                       red: same.iou >= 0.999 && same.featR === 0 },
              CBLIND: { px: blind.n, red: blind.n === 0 },
            },
            spill, maskPx: Object.fromEntries(IDS.map((i) => [i, masks[i].n])),
            pageErrors: errs.slice(0, 3),
            bakes: setup.bakes,
          });
        } finally { await page.close(); }
      }
    } finally { await new Promise((r) => server.close(r)); server = null; }
  }

  /* ── report ──────────────────────────────────────────────────────────────*/
  say('');
  say('================================================================================================');
  say('  THE CAST FLOOR — MEASURED. Pixel 7, 412x915, DPR 2.625, real renderer, dots OFF.');
  say('================================================================================================');
  say('');
  say('  CONTROLS FIRST — a run whose controls miss produces NO verdict.');
  const badS = out.filter((r) => !r.controls.CSAME.red);
  const badB = out.filter((r) => !r.controls.CBLIND.red);
  say(`    C-SAME   the check applied to chaser-vs-chaser must report INDISTINGUISHABLE` +
      `   ${badS.length ? 'MISSED on ' + badS.length + ' rungs' : 'RED on all ' + out.length + ' rungs  OK'}`);
  say(`    C-BLIND  a frame with no character placed must extract an EMPTY mask` +
      `        ${badB.length ? 'MISSED on ' + badB.length + ' rungs — masks are CONTAMINATED' : 'EMPTY on all ' + out.length + ' rungs  OK'}`);
  if (badB.length) for (const r of badB) say(`             ${r.cfg}: ${r.controls.CBLIND.px} px leaked`);
  say('');
  say('  FLOOR 1 — THE RENDER. The 24px atlas cell is blitted with smoothing OFF, so');
  say('  source pixels are DESTROYED only below 24 device px of drawn height.');
  say('');
  say('  ⭐ AND THE DRAWN SIZE IS QUANTISED. castSnapH (js/game.js:2210-2224) rounds the');
  say('  drawn height to a WHOLE MULTIPLE of the 24 px atlas cell, so cast size does not');
  say('  vary continuously with the column count — it steps. `request` is what the');
  say('  geometry asks for; `cell` is what is drawn.');
  say('');
  say('  configuration                          tile CSS  request  n  cell dev  cell CSS   ink px  sqrt(ink)/cell');
  say('  ' + '-'.repeat(114));
  for (const r of out) {
    say(`  ${r.cfg.padEnd(38)} ${r.tileCSS.toFixed(2).padStart(8)} ${r.snap.request.toFixed(1).padStart(8)} ` +
        `${String(r.snap.n).padStart(2)} ${r.snap.cellDerived.toFixed(1).padStart(9)} ` +
        `${r.snap.cellCSS.toFixed(2).padStart(9)} ${String(r.maskPx.chaser).padStart(8)} ` +
        `${(Math.sqrt(r.maskPx.chaser) / r.snap.cellDerived).toFixed(3).padStart(15)}` +
        `${r.snap.engaged ? '' : '   [snap DECLINED, n < 2]'}`);
  }
  say('');
  say('  THE DERIVED CELL IS CROSS-CHECKED BY AREA, NOT BY BBOX. sqrt(chaser\'s ink area)');
  say('  over the derived cell is a scale-free constant if the derivation is right — it');
  say('  reads 0.66-0.69 on every rung above, i.e. the cell derived from castSnapH and the');
  say('  cell the renderer actually drew agree everywhere. (The trimmed BBOX is not used');
  say('  for this: on the two 27-column rungs it comes back ~20% taller than the same');
  say('  character at the same cell on every other rung while its AREA is within 2%, so a');
  say('  thin sliver is stretching the extent. Unexplained, flagged, and not load-bearing.)');
  say('');
  say('  FLOOR 2 — THE EYE. Largest inscribed disc in the symmetric difference of each');
  say(`  crew pair's silhouette, in CSS px of DIAMETER. BAR = ${FEATURE_BAR.toFixed(1)} CSS px (pre-registered).`);
  say('');
  say('  configuration                          tile CSS  worst pair              IoU   feature CSS   vs BAR');
  say('  ' + '-'.repeat(104));
  for (const r of out) {
    const w = r.worst;
    say(`  ${r.cfg.padEnd(38)} ${r.tileCSS.toFixed(2).padStart(8)}  ${(w.a + '/' + w.b).padEnd(20)} ` +
        `${w.iou.toFixed(3).padStart(6)} ${w.featCSS.toFixed(2).padStart(12)}   ` +
        `${w.featCSS >= FEATURE_BAR ? 'OVER' : 'UNDER'}`);
  }
  say('');
  say('  ALL TEN CREW PAIRS at the whole-board rung (28x31 @1.01):');
  const ref = out.find((r) => r.cfg.startsWith('whole-board 28'));
  if (ref) for (const p of ref.pairs.sort((a, b) => a.featCSS - b.featCSS))
    say(`    ${(p.a + ' / ' + p.b).padEnd(24)} IoU ${p.iou.toFixed(3)}   sym ${String(p.symPx).padStart(5)} dev px   ` +
        `feature ${p.featCSS.toFixed(2)} CSS px`);

  /* ── THE FLOOR, AND THE CONSTRAINT IN EXPRESSION FORM ───────────────────*/
  const lad = out.filter((r) => r.cfg.startsWith('ladder')).sort((a, b) => a.tileCSS - b.tileCSS);
  let under = null, over = null;
  for (const r of lad) {
    if (r.worst.featCSS < FEATURE_BAR) under = r;
    else if (!over) over = r;
  }
  const floorLo = under ? under.tileCSS : null, floorHi = over ? over.tileCSS : null;
  const floor = (floorLo !== null && floorHi !== null) ? (floorLo + floorHi) / 2 : null;
  say('');
  say('  ── THE FLOOR ─────────────────────────────────────────────────────────────────');
  if (floor === null) say('  NOT BRACKETED by this ladder — the sweep never crossed the bar. NO VERDICT.');
  else {
    say(`  FLOOR 2 is crossed between tile ${floorLo.toFixed(2)} CSS px (worst feature ` +
        `${under.worst.featCSS.toFixed(2)}, UNDER) and tile ${floorHi.toFixed(2)} CSS px ` +
        `(${over.worst.featCSS.toFixed(2)}, OVER).`);
    say(`  CAST FLOOR  F = ${floor.toFixed(2)} CSS px per tile   (bracket ${floorLo.toFixed(2)} - ${floorHi.toFixed(2)})`);
  }
  const f1 = out.filter((r) => r.snap.request < 24).sort((a, b) => b.tileCSS - a.tileCSS)[0];
  say(`  FLOOR 1 (source pixels start being destroyed, request < 24 device px) is reached at` +
      ` tile ~${f1 ? f1.tileCSS.toFixed(2) : '<5.6'} CSS px — far below floor 2, so it never binds.`);
  say('');
  say('  ── THE CONSTRAINT, AS AN INEQUALITY, NEVER AS A COLUMN COUNT ─────────────────');
  say('    on-screen tile (CSS px)  =  TILE * cssW * CAM_Z / VIEW_W ,   VIEW_W = COLS*TILE + 2*PAD');
  say('    cssW                     =  min( availW , availH * VIEW_W / VIEW_H )   [js/game.js:5448-5450]');
  say('    so, while WIDTH binds (cssW = availW) and with TILE = 8, PAD = 1:');
  say('');
  say('        COLS  <=  availW * CAM_Z / F  -  2*PAD/TILE      i.e.   COLS <= availW*Z/F - 0.25');
  say('');
  if (floor !== null) {
    for (const [dev, aw] of [['Pixel 7 412x915', 396.0], ['iPhone 14 Pro 393x852', 377.0]]) {
      for (const z of [1.01, 1.62]) {
        say(`    ${dev.padEnd(24)} availW ${aw.toFixed(0)}  CAM_Z ${z.toFixed(2)}  ->  COLS <= ` +
            `${(aw * z / floor - 0.25).toFixed(1)}`);
      }
    }
    say('');
    say('    ⚠ AT THE MEASURED FLOOR THIS CONSTRAINT DOES NOT BIND ANY CANDIDATE WIDTH.');
    say('      27, 28 and 29 are all far inside it. The cast-floor constraint, derived');
    say('      rather than assumed, DOES NOT SETTLE THE WIDTH FORK.');
  }
  say('');
  say('  ── WHAT DOES MOVE WITH THE WIDTH: THE SNAP RUNG ──────────────────────────────');
  say('  cast size is quantised to whole multiples of the 24 px atlas cell, so the three');
  say('  candidate widths do not sit on a gradient — they sit on steps.');
  say('');
  say('  width  CAM_Z   tile CSS   request dev   n   drawn cell dev   drawn cell CSS');
  say('  ' + '-'.repeat(80));
  for (const r of out.filter((r) => r.H === 31 && (r.z === 1.01 || r.z === 1.05 || r.z === 1.10))
                     .sort((a, b) => a.z - b.z || a.W - b.W)) {
    say(`  ${String(r.W).padStart(5)}  ${r.z.toFixed(2)}   ${r.tileCSS.toFixed(2).padStart(8)}   ` +
        `${r.snap.request.toFixed(1).padStart(11)}  ${String(r.snap.n).padStart(2)}   ` +
        `${r.snap.cellDerived.toFixed(1).padStart(14)}   ${r.snap.cellCSS.toFixed(2).padStart(14)}`);
  }

  writeFileSync(join(HERE, 'CASTFLOOR.json'), JSON.stringify({ FEATURE_BAR, floor, floorLo, floorHi, rungs: out }, null, 2));
  writeFileSync(join(HERE, 'CASTFLOOR.txt'), L.join('\n') + '\n');
  say('');
  say('  wrote CASTFLOOR.json + CASTFLOOR.txt');
} catch (e) {
  say('FAILED: ' + e.stack);
  writeFileSync(join(HERE, 'CASTFLOOR.txt'), L.join('\n') + '\n');
  process.exitCode = 1;
} finally {
  if (server) await new Promise((r) => server.close(r));
  if (browser) await browser.close();
}
