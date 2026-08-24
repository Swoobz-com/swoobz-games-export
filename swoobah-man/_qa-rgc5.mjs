/**
 * _qa-rgc5.mjs — PROVE the death renders identically regardless of what was at
 * stake. Not part of the build (gitignored via `**\/_qa-*.mjs`).
 *
 * RG-C5 says no animation timing or intensity may take a win size, streak, rung
 * or session value as a parameter. Asserting that is worthless; this measures it.
 *
 * Method: two game states that are IDENTICAL in every respect except
 * `round.rung` — one about to lose a 1.01× run on dot 2, one about to lose a
 * 400×-class run on dot 401. Same maze, same tile, same heading, same score.
 * Both are driven through the fatal eat and all 149 dying frames, rendering
 * into private surfaces via the engine's own __setContextsForTest seam. Every
 * frame is compared byte for byte.
 *
 * GEOMETRY IS READ FROM THE ENGINE (`SwoobahGame.VIEW`), not hardcoded. This
 * file used to assert 224×288 and compute the banner rect from `MAZE_Y = 24`
 * by hand; the board is 232×256 with a 4px margin now, and a probe that
 * silently measures the wrong rectangle while printing PASS is worse than no
 * probe at all.
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const PORT = process.argv[2] || '5188';
const OUT = process.argv[3] || 'shots-death';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 1000, deviceScaleFactor: 1 });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 500));

const res = await page.evaluate(() => {
  const G = window.SwoobahGame, M = window.SwoobahMaze, E = window.SwoobahEntities;
  const T = window.SwoobahTables;

  const V = G.VIEW;
  /* 2x the logical board, so sub-pixel differences that a 1x surface would
   * round away still show up. Both states render into identical surfaces. */
  const SW = V.W * 2, SH = V.H * 2;

  function makeSurface() {
    const cv = document.createElement('canvas');
    cv.width = SW; cv.height = SH;
    return { cv, ctx: cv.getContext('2d', { willReadFrequently: true }) };
  }

  /** A run parked one dot short of the Warden, at a chosen rung. */
  function arm(rung) {
    const s = G.newGame();
    s.round.phase = { kind: 'active' };
    s.round.rung = rung;
    s.round.survived = rung;          // the NEXT dot is the Warden's
    s.round.wagerLamports = 10000000n;
    s.warden = null;
    s.phase = 'play';
    s.idleFrames = 0;
    s.score = 0;
    // park him on a known dot, heading left, exactly as arriving on the tile
    const col = 6, row = 5;
    s.player.x = col * 8 + 7; s.player.y = row * 8 + 4;
    s.player.col = col; s.player.row = row;
    s.player.dir = 'left'; s.player.wantDir = null;
    s.grid.orbs[M.key(col, row)] = true;
    s.hunters = E.makeHunters();
    return s;
  }

  const LOW = 1;      // busting out of a 1.01x run
  const HIGH = 400;   // busting out of a 400x-class run
  const a = arm(LOW), b = arm(HIGH);
  const sa = makeSurface(), sb = makeSurface();

  const mulLow = String(window.SwoobahMath.multiplierBps(LOW, a.round.profile));
  const mulHigh = String(window.SwoobahMath.multiplierBps(HIGH, b.round.profile));

  // drive both to the fatal eat
  let guard = 0;
  while (a.phase === 'play' && guard < 200) { G.tick(a); guard++; }
  let guard2 = 0;
  while (b.phase === 'play' && guard2 < 200) { G.tick(b); guard2++; }
  if (a.phase !== 'dying' || b.phase !== 'dying') {
    return { error: `never died: a=${a.phase} b=${b.phase}` };
  }

  /* Read the window off the ENGINE, not off two timing constants that stopped
   * summing to it the moment beat 3 was inserted. This probe used to recompute
   * `PRE_DEATH_PAUSE + DEATH_ANIM_FRAMES` and would now have stopped 37 frames
   * early — i.e. it would have skipped the entire pursuer and reported PASS. */
  const total = G.DEATH.TOTAL_F;
  /* The banner plate is the only place a value is ALLOWED to reach the canvas:
   * the settled receipt prints which dot the Warden was under. That is a
   * statement of fact, not animation timing or intensity. Measure inside and
   * outside it separately so the distinction is a number, not a claim.
   * Rect comes from the engine (VIEW.banner) and is scaled to the surface. */
  const K = SW / V.W;
  const bn = V.banner(2);
  const BANNER = { x0: bn.x0 * K, x1: bn.x1 * K, y0: bn.y0 * K, y1: bn.y1 * K };
  const diffs = [];
  let compared = 0, litFrames = 0;
  for (let f = 0; f <= total; f++) {
    G.__setContextsForTest(sa.ctx, sa.cv);
    G.render(a);
    G.__setContextsForTest(sb.ctx, sb.cv);
    G.render(b);
    const da = sa.ctx.getImageData(0, 0, SW, SH).data;
    const db = sb.ctx.getImageData(0, 0, SW, SH).data;
    let n = 0, nOutsideBanner = 0, lit = 0;
    for (let i = 0; i < da.length; i += 4) {
      const px = (i / 4) % SW, py = Math.floor((i / 4) / SW);
      if (da[i] !== db[i] || da[i + 1] !== db[i + 1] || da[i + 2] !== db[i + 2]) {
        n++;
        if (px < BANNER.x0 || px >= BANNER.x1 || py < BANNER.y0 || py >= BANNER.y1) nOutsideBanner++;
      }
      if (da[i] + da[i + 1] + da[i + 2] > 24) lit++;
    }
    if (n > 0) diffs.push({ f, phase: a.phase, n, nOutsideBanner });
    if (lit > 0) litFrames++;
    compared++;
    G.tick(a); G.tick(b);
  }

  /* ── SECOND PROBE, new: the LIVE board, not just the death ────────────────
   * The loop above only ever compares frames in which the round is already
   * resolved, so the gate is idle in both and the one rung-keyed pixel in the
   * build never gets measured. Render a LIVE rung-1 board against a LIVE
   * rung-400 board, plus a rung-400-vs-rung-400 control, and report both. */
  function live(rung) {
    const s = arm(rung);
    s.round.survived = 1e9;         // no Warden — we want a living board
    s.frame = 40;
    return s;
  }
  function diffOf(sx, sy) {
    G.__setContextsForTest(sa.ctx, sa.cv); G.render(sx);
    G.__setContextsForTest(sb.ctx, sb.cv); G.render(sy);
    const da = sa.ctx.getImageData(0, 0, SW, SH).data;
    const db = sb.ctx.getImageData(0, 0, SW, SH).data;
    let n = 0; const box = { x0: 1e9, y0: 1e9, x1: -1, y1: -1 };
    for (let i = 0; i < da.length; i += 4) {
      if (da[i] === db[i] && da[i + 1] === db[i + 1] && da[i + 2] === db[i + 2]) continue;
      n++;
      const px = (i / 4) % SW, py = Math.floor((i / 4) / SW);
      if (px < box.x0) box.x0 = px; if (px > box.x1) box.x1 = px;
      if (py < box.y0) box.y0 = py; if (py > box.y1) box.y1 = py;
    }
    return { n, box: n ? { col0: +(box.x0 / K / V.TILE).toFixed(1), row0: +(box.y0 / K / V.TILE).toFixed(1),
                           col1: +(box.x1 / K / V.TILE).toFixed(1), row1: +(box.y1 / K / V.TILE).toFixed(1) } : null };
  }
  const liveLow = live(LOW), liveHigh = live(HIGH), liveCtl = live(HIGH);
  const liveDiff = diffOf(liveLow, liveHigh);
  const liveControl = diffOf(liveHigh, liveCtl);

  /* ── THIRD PROBE, new: is the SETTLED frame still? ────────────────────────
   * Same resolved state rendered at two different `frame` counters. Anything
   * non-zero here is something breathing at rest. */
  function stillness(phase) {
    const s = arm(9);
    s.phase = phase;
    if (phase === 'idle') { s.round.phase = { kind: 'bet-entry' }; }
    G.__setContextsForTest(sa.ctx, sa.cv); s.frame = 0; G.render(s);
    const d0 = sa.ctx.getImageData(0, 0, SW, SH).data;
    let worst = 0;
    for (const fr of [3, 6, 9, 13, 19, 26, 40, 53]) {
      G.__setContextsForTest(sb.ctx, sb.cv); s.frame = fr; G.render(s);
      const d1 = sb.ctx.getImageData(0, 0, SW, SH).data;
      let n = 0;
      for (let i = 0; i < d0.length; i += 4) {
        if (d0[i] !== d1[i] || d0[i + 1] !== d1[i + 1] || d0[i + 2] !== d1[i + 2]) n++;
      }
      if (n > worst) worst = n;
    }
    return worst;
  }
  const stillSettled = stillness('settled');
  const stillDying = stillness('dying');
  const stillPlaying = stillness('play');
  const stillIdle = stillness('idle');

  return {
    lowRung: LOW, highRung: HIGH, mulLow, mulHigh,
    surface: [SW, SH], totalPx: SW * SH,
    aPhase: a.phase, bPhase: b.phase,
    aFrames: a.deathFrames, bFrames: b.deathFrames,
    compared, litFrames, diffs,
    liveDiff, liveControl,
    stillSettled, stillDying, stillPlaying, stillIdle,
    outcomeA: { won: a.round.outcome.won, rung: a.round.outcome.rung },
    outcomeB: { won: b.round.outcome.won, rung: b.round.outcome.rung },
  };
});

await browser.close();
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'rgc5.json'), JSON.stringify(res, null, 2));

if (res.error) { console.error('PROBE FAILED:', res.error); process.exit(1); }
console.log(`\nRG-C5 death-render equivalence`);
console.log(`  A: bust out of rung ${res.lowRung}  (multiplier ${Number(res.mulLow) / 10000}x) → outcome won=${res.outcomeA.won} rung=${res.outcomeA.rung}`);
console.log(`  B: bust out of rung ${res.highRung} (multiplier ${Number(res.mulHigh) / 10000}x) → outcome won=${res.outcomeB.won} rung=${res.outcomeB.rung}`);
console.log(`  frames compared: ${res.compared} (surface ${res.surface.join('x')} = 2x logical, byte for byte)`);
const dying = res.diffs.filter((d) => d.phase === 'dying');
const outside = res.diffs.filter((d) => d.nOutsideBanner > 0);
console.log(`  frames with ANY differing pixel:            ${res.diffs.length}  ${JSON.stringify(res.diffs)}`);
console.log(`  ...of those, during the dying animation:    ${dying.length}`);
console.log(`  ...of those, differing OUTSIDE the banner:  ${outside.length}`);

console.log(`\nLIVE board, rung ${res.lowRung} vs rung ${res.highRung} (the probe the death test cannot do)`);
console.log(`  differing pixels: ${res.liveDiff.n} of ${res.totalPx}` +
            (res.liveDiff.box ? `  · confined to tiles col ${res.liveDiff.box.col0}-${res.liveDiff.box.col1}, row ${res.liveDiff.box.row0}-${res.liveDiff.box.row1}` : ''));
console.log(`  same-rung control: ${res.liveControl.n} differing pixels (must be 0)`);

console.log('\nSTILLNESS at rest — same state rendered at 8 different frame counters');
console.log(`  phase 'settled': ${res.stillSettled} px move   (must be 0)`);
console.log(`  phase 'dying'  : ${res.stillDying} px move   (must be 0)`);
console.log(`  phase 'play'   : ${res.stillPlaying} px move   (the power-orb breath — expected non-zero)`);
console.log(`  phase 'idle'   : ${res.stillIdle} px move   (the ATTRACT screen — pre-existing, see note)`);

const pass = dying.length === 0 && outside.length === 0 &&
             res.liveControl.n === 0 && res.stillSettled === 0 && res.stillDying === 0;
console.log(pass
  ? '\n  VERDICT: PASS — every animated pixel is identical, the control is clean,\n' +
    '           and the resolved board does not move a pixel across 8 frame\n' +
    '           counters. Remaining rung-keyed pixels, if any, are listed above\n' +
    '           with the tiles they occupy — read them before you believe this.\n'
  : '\n  VERDICT: FAIL — see the non-zero line above.\n');
