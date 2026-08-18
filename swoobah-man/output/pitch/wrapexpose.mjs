/* wrapexpose.mjs — DO THE WRAP-TUNNEL MOUTHS EVER SIT IN THE EXPOSED REGION?
 *
 * THE QUESTION (Tim, 18 Aug): at POV_KX 1.7224 the board is narrower than the
 * camera window at depth, so the slab's own edge comes into frame and a wedge of
 * background opens beside it. That is accepted and is being filled with dark cave
 * rock. But the board WRAPS horizontally on the tunnel rows: walk off col 0 and
 * you emerge at col COLS-1. If a wrap corridor's MOUTH is inside the exposed
 * region, the player sees the board END where the corridor is supposed to
 * CONTINUE, and the wrap reads as broken. Rows with no wrap corridor may end at a
 * wall and look fine.
 *
 * WHAT IS MEASURED, AND WHY IT IS NOT A MODEL OF THE CAMERA.
 * Every number below comes out of `SwoobahGame.VIEW` — the SHIPPED povX/povY with
 * the SHIPPED camX/camY, read live off `VIEW.CAM.at()` after the real `tick()`
 * has run the real `camFollow`/`camCut`/`camClamp`. This file never re-derives the
 * projection or the clamp. A probe that re-derived either would be measuring its
 * own model of the camera (see `_qa-pacaudit.mjs`'s header).
 *
 * THE BOARD'S SILHOUETTE IS `boardOutline()`'s OWN TRAPEZOID — js/game.js:4352
 * traces exactly povX(0,0) / povX(COLS,0) / povX(COLS,ROWS) / povX(0,ROWS), with
 * no PAD expansion, so the tile edge IS the painted edge and the same two calls
 * that draw it are the ones read here.
 *
 * HOW EVERY REACHABLE CAMERA POSITION IS COVERED — two passes, because one of
 * them alone would leave a hole:
 *
 *   PASS A · THE TELEPORT SWEEP. The player is put on EVERY open tile (and, where
 *     a neighbour is open, 3 board px either side of centre along that axis), and
 *     `tick()` is run. A jump that big trips `CAM_CUT_TILES`, so `camCut` puts the
 *     camera exactly on its clamped target — the extremes of camX and camY are
 *     clamp-pinned, and this pass proves the clamp is ATTAINED rather than assumed.
 *
 *   PASS B · THE REAL WALK. Pass A only ever samples the camera AT its target;
 *     in play the deadzone + first-order lag leave it up to CAM_DEAD_TILES behind.
 *     So each wrap row is also WALKED, west and east, one real logic frame at a
 *     time with no cut, and the exposure is recorded per frame. That is the number
 *     a player actually sees walking into the mouth.
 *
 * UNITS. Logical px are the canvas's own coordinate space (VIEW.W x VIEW.H). CSS
 * px are quoted AT A 377 CSS px BOARD PANEL — the iPhone 14 Pro figure the whole
 * followcam ladder was measured at — as logical * (377 / VIEW.W). The measured
 * bounding-box width is printed beside it so the normalisation can be checked.
 *
 * READ-ONLY: serves the repo on its own port, writes only its own outputs here.
 *
 *   node output/pitch/wrapexpose.mjs [port]      (default 5482)
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveRepo, launch, savePng } from './grab.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 5482);
const ATSIZE = 377;                       // the board panel size every figure is quoted at

const { server } = serveRepo(PORT);
const browser = await launch();
const out = {};
const L = [];
const say = (s) => { L.push(s); console.log(s); };

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.SwoobahGame;
    return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM);
  }, { timeout: 40000 });

  const R = await page.evaluate((AT) => {
    const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
    const cv = document.querySelector('canvas');
    const S = G.state();
    S.paused = true;
    const grid = S.grid;
    const Z = V.CAM.zoom();                       // READ, never set — the shipped value
    const cssW = cv.getBoundingClientRect().width;
    const devPerLogical = cv.width / V.W;
    const cssPerLogical = AT / V.W;

    /* ── THE WRAP ROWS, COUNTED FROM THE LAYOUT ──────────────────────────────
     * NOT taken from M.TUNNEL_ROWS. A row wraps when its two edge cells are open
     * AND stepping off either edge is legal AND wrapCol carries the step to the
     * far side. Both readings are returned so a disagreement is visible rather
     * than silently trusted. */
    const wrapRows = [], declared = M.TUNNEL_ROWS.slice();
    for (let r = 0; r < V.ROWS; r++) {
      const edgesOpen = !M.isWall(grid, 0, r) && !M.isWall(grid, V.COLS - 1, r);
      const stepOff = !M.isWall(grid, -1, r) && !M.isWall(grid, V.COLS, r);
      const carries = M.wrapCol(-1, r) === V.COLS - 1 && M.wrapCol(V.COLS, r) === 0;
      if (edgesOpen && stepOff && carries) wrapRows.push(r);
    }
    const layoutRows = wrapRows.map((r) => ({ row: r, line: M.LAYOUT[r] }));

    /* Every open tile, and the probe positions on it. Offsets only along an axis
     * whose neighbour is open, so every probe is a place the player can stand. */
    const openTiles = [];
    for (let r = 0; r < V.ROWS; r++) {
      for (let c = 0; c < V.COLS; c++) if (!M.isWall(grid, c, r)) openTiles.push([c, r]);
    }
    const probes = [];
    for (const [c, r] of openTiles) {
      const cx = c * V.TILE + V.TILE / 2, cy = r * V.TILE + V.TILE / 2;
      probes.push([cx, cy, c, r]);
      if (!M.isWall(grid, M.wrapCol(c - 1, r), r)) probes.push([cx - 3, cy, c, r]);
      if (!M.isWall(grid, M.wrapCol(c + 1, r), r)) probes.push([cx + 3, cy, c, r]);
      if (r > 0 && !M.isWall(grid, c, r - 1)) probes.push([cx, cy - 3, c, r]);
      if (r < V.ROWS - 1 && !M.isWall(grid, c, r + 1)) probes.push([cx, cy + 3, c, r]);
    }

    S.hunters.forEach((h) => { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
    const put = (px, py) => {
      S.round.phase = { kind: 'active' };
      S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
      S.warden = null; S.idleFrames = 0; S.phase = 'play'; S.paused = false;
      S.player.x = px; S.player.y = py;
      S.player.col = Math.floor(px / V.TILE); S.player.row = Math.floor(py / V.TILE);
      S.player.dir = 'up'; S.player.wantDir = null; S.player.acc = 0; S.player.cornerPx = 0;
      S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0;
      G.tick(S);
    };

    /* PUT AND *CUT*. `camFollow` only cuts when the TARGET's own step clears
     * CAM_CUT (4 tiles), so two probes on neighbouring tiles leave the camera
     * lagging out of the PREVIOUS probe — every sample would then be attributed
     * to a position it was not actually at. Found by the left/right asymmetry it
     * produced on a mirrored board (825 vs 275 exposed samples), which symmetry
     * says is impossible. So each probe is preceded by a teleport to whichever
     * end of the board is >= 20 rows away, which forces the cut, and the camera
     * then sits EXACTLY on its own clamped target. Pass B is where the lag lives. */
    const FAR_A = [12 * V.TILE + V.TILE / 2, 1 * V.TILE + V.TILE / 2];
    const FAR_B = [12 * V.TILE + V.TILE / 2, 48 * V.TILE + V.TILE / 2];
    const putCut = (px, py) => {
      put(...(py / V.TILE > V.ROWS / 2 ? FAR_A : FAR_B));
      put(px, py);
    };

    /* Is row rr's band on the canvas at all, vertically? */
    const rowOnCanvas = (rr) => V.povY(rr + 1) > 0 && V.povY(rr) < V.H;

    /* ── PASS A · THE TELEPORT SWEEP ────────────────────────────────────────── */
    const blankSide = () => ({ gap: -1, edge: null, boardRow: -1, px: 0, py: 0, camX: 0, camY: 0, tileCol: -1, tileRow: -1 });
    const env = { left: blankSide(), right: blankSide(), total: blankSide() };
    const perRow = {};              // envelope per BOARD row, for the row table
    const wrapAcc = {};
    for (const r of wrapRows) {
      wrapAcc[r] = {
        row: r, seen: 0, visible: 0,
        left: { best: -1e9, at: null, exposedSamples: 0 },
        right: { best: -1e9, at: null, exposedSamples: 0 },
      };
    }

    let camXmin = Infinity, camXmax = -Infinity, camYmin = Infinity, camYmax = -Infinity;
    let anyMouthExposed = 0;
    for (const [px, py, tc, tr] of probes) {
      putCut(px, py);
      const cam = V.CAM.at();
      if (cam.x < camXmin) camXmin = cam.x;
      if (cam.x > camXmax) camXmax = cam.x;
      if (cam.y < camYmin) camYmin = cam.y;
      if (cam.y > camYmax) camYmax = cam.y;
      const P = { px: S.player.x, py: S.player.y, col: S.player.col, playerRow: S.player.row,
                  tileCol: tc, tileRow: tr, camX: cam.x, camY: cam.y };
      for (let rr = 0; rr < V.ROWS; rr++) {
        if (!rowOnCanvas(rr)) continue;
        const xl = V.povX(0, rr + 0.5), xr = V.povX(V.COLS, rr + 0.5);
        const gl = Math.max(0, Math.min(xl, V.W));            // background px left of the slab
        const gr = Math.max(0, V.W - Math.max(xr, 0));        // background px right of the slab
        if (!perRow[rr]) perRow[rr] = { row: rr, left: -1, right: -1 };
        if (gl > perRow[rr].left) perRow[rr].left = gl;
        if (gr > perRow[rr].right) perRow[rr].right = gr;
        if (gl > env.left.gap) env.left = { ...P, gap: gl, edge: xl, boardRow: rr };
        if (gr > env.right.gap) env.right = { ...P, gap: gr, edge: xr, boardRow: rr };
        if (gl + gr > env.total.gap) env.total = { ...P, gap: gl + gr, boardRow: rr };
      }
      let anyMouth = false;
      for (const r of wrapRows) {
        const A = wrapAcc[r];
        A.seen++;
        if (!rowOnCanvas(r)) continue;
        if (V.povX(0, r + 0.5) > 0 || V.povX(V.COLS, r + 0.5) < V.W) anyMouth = true;
        A.visible++;
        const xl = V.povX(0, r + 0.5), xr = V.povX(V.COLS, r + 0.5);
        /* THE MOUTH'S OWN SIGNED POSITION, not a clamped gap: a NEGATIVE xl means
         * the mouth is off the canvas to the left and there is no wedge beside it
         * — which is the clearance number a "none do" verdict has to show. */
        if (xl > A.left.best) { A.left.best = xl; A.left.at = { ...P, y: V.povY(r + 0.5) }; }
        if (V.W - xr > A.right.best) { A.right.best = V.W - xr; A.right.at = { ...P, y: V.povY(r + 0.5) }; }
        if (xl > 0) A.left.exposedSamples++;
        if (xr < V.W) A.right.exposedSamples++;
      }
      if (anyMouth) anyMouthExposed++;
    }

    /* ── PASS B · THE REAL WALK, one logic frame at a time, no cut ──────────── */
    const walks = [];
    for (const r of wrapRows) {
      for (const dir of ['left', 'right']) {
        const startCol = Math.floor(V.COLS / 2);
        put(startCol * V.TILE + V.TILE / 2, r * V.TILE + V.TILE / 2);
        let best = null; const trace = [];
        for (let f = 0; f < 260; f++) {
          S.player.dir = dir; S.player.wantDir = dir;
          S.round.survived = 1e9; S.warden = null; S.idleFrames = 0;
          G.tick(S);
          const cam = V.CAM.at();
          const on = rowOnCanvas(r);
          const xl = V.povX(0, r + 0.5), xr = V.povX(V.COLS, r + 0.5);
          const gl = Math.max(0, Math.min(xl, V.W)), gr = Math.max(0, V.W - Math.max(xr, 0));
          const rec = { f, px: S.player.x, camX: cam.x, camY: cam.y, xl, xr, gl, gr, on };
          trace.push(rec);
          const m = dir === 'left' ? xl : V.W - xr;
          if (on && (!best || m > best.m)) best = { ...rec, m };
        }
        walks.push({ row: r, dir, best, frames: trace.length,
                     sample: trace.filter((_, i) => i % 20 === 0) });
      }
    }

    /* ── THE ROUTE-RESTRICTED FIGURE, for reconciliation ─────────────────────
     * `cave.mjs` sweeps the shortest spawn -> GATE route and reports the worst
     * TOTAL gap on it. That is a different question from this file's (which
     * sweeps every tile), and the two answers differ by a lot — so the route
     * number is recomputed HERE, by the same code, rather than left as two
     * unreconciled figures in two reports. */
    const D4 = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const kk = (c, r) => r * V.COLS + c;
    const prev = new Map([[kk(M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row), null]]);
    const q = [[M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row]];
    while (q.length) {
      const [c, r] = q.shift();
      if (c === M.GATE.col && r === M.GATE.row) break;
      for (const d of Object.keys(D4)) {
        const nc = M.wrapCol(c + D4[d][0], r), nr = r + D4[d][1];
        if (nr < 0 || nr >= V.ROWS || M.isWall(grid, nc, nr) || prev.has(kk(nc, nr))) continue;
        prev.set(kk(nc, nr), [c, r]); q.push([nc, nr]);
      }
    }
    const route = []; let cur = [M.GATE.col, M.GATE.row];
    while (cur) { route.push(cur); cur = prev.get(kk(cur[0], cur[1])) || null; }
    route.reverse();
    let routeWorst = { gap: -1, boardRow: -1, col: -1, row: -1, camX: 0 };
    for (const [c, r] of route) {
      putCut(c * V.TILE + V.TILE / 2, r * V.TILE + V.TILE / 2);
      const cam = V.CAM.at();
      for (let rr = 0; rr < V.ROWS; rr++) {
        if (!rowOnCanvas(rr)) continue;
        const gl = Math.max(0, Math.min(V.povX(0, rr + 0.5), V.W));
        const gr = Math.max(0, V.W - Math.max(V.povX(V.COLS, rr + 0.5), 0));
        if (gl + gr > routeWorst.gap) routeWorst = { gap: gl + gr, boardRow: rr, col: c, row: r, camX: cam.x };
      }
    }
    routeWorst.len = route.length;

    /* ── THE MUST-FAIL CONTROL ───────────────────────────────────────────────
     * A detector that cannot report ZERO is decoration. Same code path, same
     * frame: the NEAR rows are wider than the window, so at a centred camera
     * their edges are OFF the canvas and the gap must read exactly 0. If this
     * block reports anything but 0 the whole sheet above is void. */
    putCut(12 * V.TILE + V.TILE / 2, 49 * V.TILE - 1);
    const ctrl = { camX: V.CAM.at().x, camY: V.CAM.at().y, rows: [] };
    for (const rr of [49, 48, 47, 40, 0]) {
      const on = rowOnCanvas(rr);
      const xl = V.povX(0, rr + 0.5), xr = V.povX(V.COLS, rr + 0.5);
      ctrl.rows.push({ row: rr, on, xl, xr,
                       gl: on ? Math.max(0, Math.min(xl, V.W)) : null,
                       gr: on ? Math.max(0, V.W - Math.max(xr, 0)) : null });
    }

    /* ── THE PICTURES. Re-put the worst case per wrap row PER SIDE. */
    const shots = [];
    for (const r of wrapRows) for (const side of ['left', 'right']) {
      const A = wrapAcc[r];
      const at = A[side].at;
      if (!at) continue;
      putCut(at.px, at.py); G.render(S); G.render(S);
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      const im = ctx.getImageData(0, 0, cv.width, cv.height);
      let s = ''; const CH = 32768;
      for (let i = 0; i < im.data.length; i += CH) s += String.fromCharCode.apply(null, im.data.subarray(i, i + CH));
      const edges = [];
      for (let py = 0; py < cv.height; py++) {
        let lo = null, hi = null;
        for (let rr = 0; rr < V.ROWS; rr++) {
          const y0 = V.povY(rr) * devPerLogical, y1 = V.povY(rr + 1) * devPerLogical;
          if (py >= y0 && py < y1) { lo = V.povX(0, rr + 0.5) * devPerLogical; hi = V.povX(V.COLS, rr + 0.5) * devPerLogical; break; }
        }
        edges.push([lo, hi]);
      }
      shots.push({ row: r, side, at, w: cv.width, h: cv.height, b64: btoa(s), edges,
                   mouth: { yTop: V.povY(r) * devPerLogical, yBot: V.povY(r + 1) * devPerLogical,
                            xl: V.povX(0, r + 0.5) * devPerLogical,
                            xr: V.povX(V.COLS, r + 0.5) * devPerLogical } });
    }

    return {
      Z, cssW, devPerLogical, cssPerLogical,
      VIEW: { W: V.W, H: V.H, TILE: V.TILE, COLS: V.COLS, ROWS: V.ROWS, BOARD_W: V.BOARD_W, BOARD_H: V.BOARD_H, X: V.X, Y: V.Y, PAD: V.PAD },
      CAM: { HALF: V.CAM.HALF, DEAD: V.CAM.DEAD, DEAD_TILES: V.CAM.DEAD_TILES, CUT: V.CAM.CUT },
      wrapRows, declared, layoutRows,
      counts: { openTiles: openTiles.length, probes: probes.length },
      camRange: { xMin: camXmin, xMax: camXmax, yMin: camYmin, yMax: camYmax },
      ctrl,
      env, perRow: Object.values(perRow), wrap: Object.values(wrapAcc), walks, shots,
      anyMouthExposed, routeWorst,
      /* THE MOUTH'S OWN DRAWN SIZE, camera-position independent: povX/povY only
       * TRANSLATE with camX/camY, so a tile's width and a row's depth at a given
       * row are fixed once CAM_Z is. This is the size a tunnel-mouth asset has to
       * be authored at. */
      geom: wrapRows.map((r) => ({
        row: r, s: V.povS(r + 0.5),
        tileW: V.povX(1, r + 0.5) - V.povX(0, r + 0.5),
        rowH: V.povY(r + 1) - V.povY(r),
        mouthCells: (() => { let n = 0; for (let c = 0; c < V.COLS; c++) if (M.isTunnel(c, r)) n++; return n; })(),
      })),
    };
  }, ATSIZE);

  const CSS = R.cssPerLogical;
  const px = (v) => (v * CSS).toFixed(1);

  say('');
  say('  WRAPEXPOSE — do the wrap-tunnel mouths ever enter the exposed region?');
  say('  ' + '='.repeat(72));
  say(`  CAM_Z ${R.Z}   VIEW ${R.VIEW.W} x ${R.VIEW.H} logical   BOARD_W ${R.VIEW.BOARD_W}  PAD ${R.VIEW.PAD}`);
  say(`  canvas ${R.cssW.toFixed(1)} CSS px wide, ${R.devPerLogical.toFixed(3)} device px per logical px`);
  say(`  figures quoted at a ${ATSIZE} CSS px board: ${CSS.toFixed(4)} CSS px per logical px`);
  say(`  camera clamp half-extent  x ${R.CAM.HALF.x.toFixed(2)}  y ${R.CAM.HALF.y.toFixed(2)} base px`);
  say(`  deadzone ${R.CAM.DEAD_TILES} tiles = ${R.CAM.DEAD.x.toFixed(2)} x ${R.CAM.DEAD.y.toFixed(2)} base px`);
  say(`  swept ${R.counts.probes} camera positions over ${R.counts.openTiles} open tiles`);
  say(`  camX attained [${R.camRange.xMin.toFixed(2)}, ${R.camRange.xMax.toFixed(2)}] against the clamp` +
      ` [${R.CAM.HALF.x.toFixed(2)}, ${(R.VIEW.W - R.CAM.HALF.x).toFixed(2)}]  ` +
      `-> ${Math.abs(R.camRange.xMin - R.CAM.HALF.x) < 1e-6 && Math.abs(R.camRange.xMax - (R.VIEW.W - R.CAM.HALF.x)) < 1e-6 ? 'BOTH ENDS ATTAINED' : 'clamp NOT reached'}`);
  say(`  camY attained [${R.camRange.yMin.toFixed(2)}, ${R.camRange.yMax.toFixed(2)}] against the clamp` +
      ` [${R.CAM.HALF.y.toFixed(2)}, ${(R.VIEW.H - R.CAM.HALF.y).toFixed(2)}]`);
  say('');
  say('  CONTROL — the same gap code, on rows whose edges are OFF the canvas.');
  say(`    camera at (${R.ctrl.camX.toFixed(2)}, ${R.ctrl.camY.toFixed(2)}), player on the near row`);
  for (const c of R.ctrl.rows) {
    if (!c.on) { say(`    row ${String(c.row).padStart(2)}  off canvas vertically — not measured`); continue; }
    say(`    row ${String(c.row).padStart(2)}  edges ${c.xl.toFixed(2)} .. ${c.xr.toFixed(2)} logical  ->  gap L ${c.gl.toFixed(2)}  R ${c.gr.toFixed(2)}`);
  }
  const ctrlZero = R.ctrl.rows.filter((c) => c.on && c.xl < 0).every((c) => c.gl === 0);
  say(`    a row whose left edge is off canvas reads gap 0: ${ctrlZero ? 'YES — the detector can output zero' : 'NO — INSTRUMENT BROKEN'}`);
  say('');
  say(`  WRAP ROWS counted from the layout: [${R.wrapRows.join(', ')}]`);
  say(`  M.TUNNEL_ROWS declares:            [${R.declared.join(', ')}]`);
  say(`  agree: ${JSON.stringify(R.wrapRows) === JSON.stringify(R.declared) ? 'YES' : 'NO — INVESTIGATE'}`);
  for (const l of R.layoutRows) say(`    row ${String(l.row).padStart(2)}  "${l.line}"`);
  say('');
  say('  ── THE ANSWER, PER WRAP CORRIDOR ─────────────────────────────────────');
  say(`  At ${R.anyMouthExposed} of the ${R.counts.probes} swept camera positions ` +
      `(${(100 * R.anyMouthExposed / R.counts.probes).toFixed(1)}%) at least ONE wrap mouth is on canvas with background beside it.`);
  const verdicts = [];
  for (const A of R.wrap) {
    const g = R.geom.find((x) => x.row === A.row);
    say('');
    say(`  ROW ${A.row}   (row scale s = ${g.s.toFixed(4)}; visible at ${A.visible} of ${A.seen} camera positions)`);
    say(`    the mouth draws ${px(g.tileW)} x ${px(g.rowH)} CSS px per cell` +
        `   (${g.mouthCells} cells run at tunnel speed on this row)`);
    for (const side of ['left', 'right']) {
      const S2 = A[side];
      const exposed = S2.best > 0;
      const at = S2.at;
      verdicts.push({ row: A.row, side, exposed, worstLogical: S2.best, worstCss: S2.best * CSS,
                      samples: S2.exposedSamples, of: A.visible, at });
      if (exposed) {
        say(`    ${side.toUpperCase().padEnd(5)} MOUTH  EXPOSED.  worst ${S2.best.toFixed(2)} logical px = ${px(S2.best)} CSS px of background beside it`);
        say(`            at player tile (${at.tileCol},${at.tileRow}) board px (${at.px.toFixed(1)},${at.py.toFixed(1)})  cam (${at.camX.toFixed(2)},${at.camY.toFixed(2)})`);
        say(`            exposed at ${S2.exposedSamples} of the ${A.visible} positions where the row is on canvas (${(100 * S2.exposedSamples / A.visible).toFixed(1)}%)`);
      } else {
        say(`    ${side.toUpperCase().padEnd(5)} MOUTH  never exposed.  closest approach ${Math.abs(S2.best).toFixed(2)} logical px = ${px(Math.abs(S2.best))} CSS px OUTSIDE the canvas edge`);
        say(`            at player tile (${at.tileCol},${at.tileRow})  cam (${at.camX.toFixed(2)},${at.camY.toFixed(2)})`);
      }
    }
  }

  say('');
  say('  ── PASS B · THE REAL WALK (no teleport, deadzone + lag live) ─────────');
  for (const w of R.walks) {
    const b = w.best;
    if (!b) { say(`    row ${w.row} ${w.dir}: the row was never on canvas during the walk`); continue; }
    const m = w.dir === 'left' ? b.gl : b.gr;
    say(`    row ${String(w.row).padStart(2)} walking ${w.dir.padEnd(5)}  worst mouth exposure ${m.toFixed(2)} logical = ${px(m)} CSS px` +
        `   (frame ${b.f}, player x ${b.px.toFixed(1)}, cam ${b.camX.toFixed(2)})`);
  }

  say('');
  say('  ── THE ENVELOPE OVER EVERY SWEPT CAMERA POSITION ─────────────────────');
  say(`    LEFT   max ${R.env.left.gap.toFixed(2)} logical = ${px(R.env.left.gap)} CSS px` +
      `  at board row ${R.env.left.boardRow}, player tile (${R.env.left.tileCol},${R.env.left.tileRow}), cam (${R.env.left.camX.toFixed(2)},${R.env.left.camY.toFixed(2)})`);
  say(`    RIGHT  max ${R.env.right.gap.toFixed(2)} logical = ${px(R.env.right.gap)} CSS px` +
      `  at board row ${R.env.right.boardRow}, player tile (${R.env.right.tileCol},${R.env.right.tileRow}), cam (${R.env.right.camX.toFixed(2)},${R.env.right.camY.toFixed(2)})`);
  say(`    BOTH   max ${R.env.total.gap.toFixed(2)} logical = ${px(R.env.total.gap)} CSS px total` +
      `  at board row ${R.env.total.boardRow}, player tile (${R.env.total.tileCol},${R.env.total.tileRow})`);
  say('');
  say(`    RECONCILIATION with cave.mjs, which sweeps only the ${R.routeWorst.len}-tile spawn->GATE route:`);
  say(`      worst TOTAL gap ON THAT ROUTE ${R.routeWorst.gap.toFixed(2)} logical = ${px(R.routeWorst.gap)} CSS px` +
      `  at board row ${R.routeWorst.boardRow}, player tile (${R.routeWorst.col},${R.routeWorst.row}), camX ${R.routeWorst.camX.toFixed(2)}`);
  say(`      the route hugs the centre column, so camX never reaches its clamp — that is the whole difference.`);

  say('');
  say('  ── PER-ROW ENVELOPE (worst left / right over every camera position) ──');
  say('     row |  left CSS | right CSS |            row |  left CSS | right CSS');
  const rows = R.perRow.slice().sort((a, b) => a.row - b.row);
  const half = Math.ceil(rows.length / 2);
  for (let i = 0; i < half; i++) {
    const a = rows[i], b = rows[i + half];
    const f = (x) => x ? `${String(x.row).padStart(6)} | ${px(x.left).padStart(9)} | ${px(x.right).padStart(9)}` : '';
    const mark = (x) => (x && R.wrapRows.includes(x.row)) ? ' <- WRAP' : '        ';
    say(`  ${f(a)}${mark(a)} | ${f(b)}${mark(b)}`);
  }

  /* ── the pictures ──────────────────────────────────────────────────────── */
  const shotFiles = [];
  for (const sh of R.shots) {
    const d = new Uint8ClampedArray(Buffer.from(sh.b64, 'base64'));
    for (let y = 0; y < sh.h; y++) {
      const [lo, hi] = sh.edges[y];
      if (lo === null) continue;
      for (let x = 0; x < sh.w; x++) {
        const p = (y * sh.w + x) * 4;
        if (x < lo - 2 || x > hi + 2) { d[p] = Math.min(255, d[p] + 70); d[p + 3] = 255; }
      }
      /* the mouth, marked: a magenta post at the wrapping edge, over its own row band */
      if (y >= sh.mouth.yTop && y < sh.mouth.yBot) {
        const mx = Math.round(sh.side === 'left' ? sh.mouth.xl : sh.mouth.xr);
        for (let x = mx - 2; x <= mx + 2; x++) {
          if (x < 0 || x >= sh.w) continue;
          const p = (y * sh.w + x) * 4;
          d[p] = 255; d[p + 1] = 0; d[p + 2] = 255; d[p + 3] = 255;
        }
      }
    }
    const f = join(HERE, `WRAPEXPOSE-row${sh.row}-${sh.side}.png`);
    await savePng(page, f, { w: sh.w, h: sh.h, d });
    shotFiles.push(f);
    say(`\n  wrote ${f}`);
    say(`    red tint = the exposed region · magenta post = the ${sh.side} wrap mouth of row ${sh.row}`);
  }

  out.at = ATSIZE;
  out.camZ = R.Z;
  out.cssPerLogical = CSS;
  out.view = R.VIEW;
  out.cam = R.CAM;
  out.counts = R.counts;
  out.wrapRows = R.wrapRows;
  out.declaredTunnelRows = R.declared;
  out.verdicts = verdicts;
  out.envelope = R.env;
  out.perRow = R.perRow;
  out.walks = R.walks;
  out.shots = shotFiles;
} finally {
  await browser.close();
  server.close();
}
writeFileSync(join(HERE, 'WRAPEXPOSE.json'), JSON.stringify(out, null, 2));
writeFileSync(join(HERE, 'WRAPEXPOSE.txt'), L.join('\n') + '\n');
