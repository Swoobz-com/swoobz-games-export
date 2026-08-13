/**
 * _qa-orch-death.mjs — the ORCHESTRATOR'S OWN death verification.
 *
 * Written independently of the maker's `_qa-death.mjs` / `_qa-rgc5.mjs`: checking
 * a maker's claim with the maker's own instrument proves only that the
 * instrument is self-consistent.
 *
 * Two claims to break:
 *   REST   — nothing animates after the death settles. PROTECT #6 in the taste
 *            review says the settled frame is completely still, and that is
 *            named as the thing separating this build from actual slop.
 *   RG-C5  — a bust out of rung 1 (1.01x) and a bust out of rung 400 (2727x)
 *            must render IDENTICALLY. If the death gets bigger when more money
 *            is on the line, the animation is editorialising about the loss.
 *
 * Compares REAL canvas pixels off the visible canvas, not draw-call counts:
 * a stub that counts fillRects cannot tell a red 2x2 from a red 40x40.
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';

const PORT = process.argv[2] || '5188';
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 500));

const out = await page.evaluate(async () => {
  const G = window.SwoobahGame, Maze = window.SwoobahMaze, T = window.SwoobahTables;

  /* Same arming seam validate.mjs uses: set the rung WITHOUT touching the board,
   * so two runs differ in the displayed multiplier and in nothing else. */
  function arm(s, survived) {
    s.round.phase = { kind: 'active' };
    s.round.survived = survived; s.round.rung = 0; s.round.outcome = null;
    s.warden = null; s.idleFrames = 0; s.phase = 'play';
  }
  function stepToNearestOrb(s) {
    const W = Maze.W, N = W * Maze.H;
    const start = s.player.row * W + s.player.col;
    const prev = new Int32Array(N).fill(-1), seen = new Uint8Array(N);
    const q = [start]; seen[start] = 1;
    const D = [[0, -1], [-1, 0], [0, 1], [1, 0]];
    let goal = -1;
    for (let qi = 0; qi < q.length; qi++) {
      const cur = q[qi], cc = cur % W, cr = (cur - cc) / W;
      if (cur !== start && (s.grid.orbs[cur] || s.grid.power[cur])) { goal = cur; break; }
      for (const [dx, dy] of D) {
        const nc = (cc + dx + W) % W, nr = cr + dy;
        if (nr < 0 || nr >= Maze.H) continue;
        const ni = nr * W + nc;
        if (seen[ni] || Maze.isWall(s.grid, nc, nr)) continue;   // isWall(grid, COL, ROW)
        seen[ni] = 1; prev[ni] = cur; q.push(ni);
      }
    }
    if (goal < 0) return null;
    let cur = goal;
    while (prev[cur] !== -1 && prev[cur] !== start) cur = prev[cur];
    const cc = cur % W, cr = (cur - cc) / W;
    if (cr < s.player.row) return 'up';
    if (cr > s.player.row) return 'down';
    const dx = cc - s.player.col;
    return (dx > 1 || (dx < 0 && dx > -Maze.W / 2)) ? 'left' : 'right';
  }

  const canvas = document.getElementById('screen');
  const cctx = canvas.getContext('2d');
  /* Hash the real pixels. Excludes nothing — banner included, so a difference
   * SHOWS UP and then has to be explained rather than filtered away. */
  const shot = () => {
    const d = cctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let h = 2166136261;
    for (let i = 0; i < d.length; i += 4) { h ^= d[i] + d[i + 1] * 3 + d[i + 2] * 7; h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  /* Two regions legitimately DO vary with the rung, and neither is animation:
   *   - the banner plate ("DOT 2" vs "DOT 401") — a statement of fact;
   *   - the GATE, which charges in-canvas as the pixel echo of the DOM gauge —
   *     a readout of the multiplier you are carrying, same job as the "1.33x"
   *     numeral. RG-C5 bans animation whose INTENSITY tracks money, not the
   *     instrument that displays it.
   * So the RG-C5 question is specifically: does the DEATH ANIMATION differ?
   * Hash a tight window centred on the tile the player died on.
   *
   * The BUST banner is drawn at a FIXED spot that overlaps this window
   * (game.js:862 — `y = MAZE_Y + 21*TILE + 4`, an 88px-wide plate at
   * VIEW_W/2), so its rect is masked out by coordinate, not by guesswork.
   * Geometry comes from SwoobahGame.VIEW, never from hardcoded literals. */
  const V = window.SwoobahGame.VIEW;
  const bn = V.banner(2);
  const BANNER = { x0: bn.x0, x1: bn.x1, y0: bn.y0 - 2, y1: bn.y1 + 2 };
  const shotDeathWindow = (col, row, scale) => {
    const PAD = 5 * 8;                                  // +/- 5 tiles
    /* THROUGH THE CAMERA. This was `V.X + col * V.TILE` — the flat mapping,
     * which no longer exists: a tile is a trapezoid whose screen position
     * depends on its depth, and `V.X`/`V.Y` are documented as the projected
     * board's BOUNDING BOX, not an origin you may add tile offsets to.
     *
     * This site is worse than a wrong screenshot. The window it defines feeds
     * `rgc5_deathWindow_framesDiffering` — the INDEPENDENT RG-C5 check whose
     * whole job is to catch the maker's own instrument being wrong. An offset
     * window still lands on real board and still shows frame-to-frame change,
     * so this file's own positive control (`instrumentPositiveControl_
     * windowCanSeeChange`) went green while the window watched the wrong
     * tiles. A compliance claim resting on corrupted evidence is the most
     * expensive failure in the list this fix comes from. */
    const cell = V.cell(col, row);
    const bx0 = Math.max(0, cell.cx - PAD), by0 = Math.max(0, cell.cy - PAD);
    const bw = Math.min(V.W - bx0, PAD * 2 + V.TILE), bh = Math.min(V.H - by0, PAD * 2 + V.TILE);
    const d = cctx.getImageData(bx0 * scale, by0 * scale, bw * scale, bh * scale).data;
    const rowW = bw * scale;
    let h = 2166136261;
    for (let py = 0; py < bh * scale; py++) {
      const byy = by0 + py / scale;
      for (let px = 0; px < rowW; px++) {
        const bxx = bx0 + px / scale;
        if (bxx >= BANNER.x0 && bxx < BANNER.x1 && byy >= BANNER.y0 && byy < BANNER.y1) continue;
        const i = (py * rowW + px) * 4;
        h ^= d[i] + d[i + 1] * 3 + d[i + 2] * 7; h = Math.imul(h, 16777619);
      }
    }
    return h >>> 0;
  };

  /* Reach the death by validate.mjs's known-good route (arm at 3 -> the Warden
   * is under dot 4, which lands before the walk can wander onto the GATE and
   * bank the run), THEN overwrite the rung. Varying only the number at the
   * moment of death is a STRICTER RG-C5 test than two independent walks: board,
   * player position, hunter state and frame parity are bit-for-bit identical,
   * so any difference at all is attributable to the rung and nothing else. */
  function runDeath(rungAtDeath) {
    const s = G.newGame();
    s.hunters = [];                       // no stuns; keeps the walk short + deterministic
    arm(s, 3);
    let guard = 0;
    while (s.phase === 'play' && guard < 20000) {
      const d = stepToNearestOrb(s);
      if (d) s.player.wantDir = d;
      G.tick(s); guard++;
    }
    if (s.phase !== 'dying') return { error: `never reached the Warden (${s.phase})` };
    const dcol = s.player.col, drow = s.player.row;     // the tile he died on
    const scale = canvas.width / window.SwoobahGame.VIEW.W;
    s.round.survived = rungAtDeath;
    if (s.round.outcome) s.round.outcome.rung = rungAtDeath;
    const total = T.TIMING.PRE_DEATH_PAUSE + T.TIMING.DEATH_ANIM_FRAMES;
    const full = [], win = [];
    for (let f = 0; f <= total + 60; f++) {
      G.render(s);
      full.push(shot());
      win.push(shotDeathWindow(dcol, drow, scale));
      G.tick(s);
    }
    return { full, win, total, dot: s.round.survived + 1, phase: s.phase, at: [dcol, drow] };
  }

  const A = runDeath(1);
  const A2 = runDeath(1);   // SAME rung — determinism control
  const B = runDeath(400);
  if (A.error || B.error) return { error: A.error || B.error };

  /* REST: the last frame index at which anything on the canvas changed. */
  let lastChange = -1;
  for (let f = 1; f < A.full.length; f++) if (A.full[f] !== A.full[f - 1]) lastChange = f;
  let lastChangeAfterSettle = -1;
  for (let f = A.total + 2; f < A.full.length; f++) if (A.full[f] !== A.full[f - 1]) lastChangeAfterSettle = f;

  /* RG-C5: where do the two rungs differ? */
  const diffFull = [], diffWin = [];
  for (let f = 0; f < Math.min(A.full.length, B.full.length); f++) {
    if (A.full[f] !== B.full[f]) diffFull.push(f);
    if (A.win[f] !== B.win[f]) diffWin.push(f);
  }
  /* POSITIVE CONTROL. A hash comparison that reports 0 differences is also what
   * a broken instrument reports. Prove the window CAN see a change by hashing
   * two frames that are known to differ (mid-collapse vs at rest). */
  const control = A.win[12] !== A.win[A.total - 5];

  return {
    framesCompared: Math.min(A.full.length, B.full.length),
    total: A.total, diedAt: A.at, dotA: A.dot, dotB: B.dot,
    restLastChangeFrame: lastChange,
    changesAfterSettle: lastChangeAfterSettle,
    rgc5_framesDifferingAnywhere: diffFull.length,
    rgc5_framesDifferingAnywhere_list: diffFull.slice(0, 8),
    rgc5_deathWindow_framesDiffering: diffWin.length,
    rgc5_deathWindow_list: diffWin.slice(0, 8),
    instrumentPositiveControl_windowCanSeeChange: control,
    DETERMINISM_CONTROL_sameRungTwice_framesDiffering: (function(){let n=0;for(let f=0;f<Math.min(A.full.length,A2.full.length);f++) if(A.full[f]!==A2.full[f]) n++; return n;})(),
  };
});

await browser.close();
writeFileSync('shots-death/orch-verdict.json', JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
