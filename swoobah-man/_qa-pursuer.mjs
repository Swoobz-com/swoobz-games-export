/**
 * _qa-pursuer.mjs — BEAT 2 AND BEAT 3, MEASURED.
 * Not part of the build (gitignored via `**\/_qa-*.mjs`).
 *
 * Four questions, each answered with a number rather than a screenshot:
 *
 *  1. DOES THE LOCK LAND AT SPAWN? Per frame, read the multiplier's computed
 *     colour, the CTA's text, the `run-locked` class, the GATE's arch pixel and
 *     a live coin's pixel — and report the exact frame index each one changes
 *     on. They must all be DEATH.LOCK_AT and nothing else.
 *  2. IS CAPTURE GUARANTEED? Drive the player AWAY from the pursuer at full
 *     speed on every single frame of the chase, from several start tiles, and
 *     report the gap per frame. It must fall by exactly PURSUER_PX_PER_F and
 *     reach 0 on DEATH.SEIZE_AT every time.
 *  3. IS THE DURATION CONSTANT? Same run, different tiles: the spawn point
 *     moves, the frame count must not.
 *  4. DOES IT COME TO REST? Whole-canvas frame-to-frame pixel diff across the
 *     tail of the window, at 1:1 backbuffer resolution.
 *
 * rAF is real (headless Chrome, visible tab), but the death itself is stepped
 * BY HAND (`S.paused = true` then `G.tick`/`G.render`) so every frame index in
 * the report is a logic frame and not a wall-clock sample.
 *
 * Usage: node _qa-pursuer.mjs [port] [outdir]
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PORT = process.argv[2] || '5188';
const OUT = process.argv[3] || 'shots-pursuer';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = `http://127.0.0.1:${PORT}/`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-lcd-text', '--force-color-profile=srgb', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 1200, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto(URL, { waitUntil: 'load' });
await sleep(600);

const res = await page.evaluate(async () => {
  const M = window.SwoobahMaze, G = window.SwoobahGame;
  const R = window.SwoobahRound, E = window.SwoobahEntities;
  const D = G.DEATH, V = G.VIEW, TILE = V.TILE;

  const css = (id, prop) => {
    const n = document.getElementById(id);
    return n ? getComputedStyle(n)[prop] : '(missing)';
  };

  /* BFS to the nearest remaining collectible, through the REAL movement code. */
  function stepToNearestOrb(s) {
    const W = M.W, H = M.H, N = W * H;
    const start = s.player.row * W + s.player.col;
    const prev = new Int32Array(N).fill(-1), seen = new Uint8Array(N);
    const q = [start]; seen[start] = 1;
    const DIR = [[0, -1], [-1, 0], [0, 1], [1, 0]];
    let goal = -1;
    for (let qi = 0; qi < q.length; qi++) {
      const cur = q[qi], cc = cur % W, cr = (cur - cc) / W;
      if (cur !== start && (s.grid.orbs[cur] || s.grid.power[cur])) { goal = cur; break; }
      for (const [dx, dy] of DIR) {
        const nc = M.wrapCol(cc + dx, cr), nr = cr + dy;
        if (nr < 0 || nr >= H || M.isWall(s.grid, nc, nr)) continue;
        if (nc === M.GATE.col && nr === M.GATE.row) continue;      // never bank
        const k = nr * W + nc;
        if (seen[k]) continue;
        seen[k] = 1; prev[k] = cur; q.push(k);
      }
    }
    if (goal === -1) return null;
    let cur = goal;
    while (prev[cur] !== start && prev[cur] !== -1) cur = prev[cur];
    const cc = cur % W, cr = (cur - cc) / W;
    if (cr < s.player.row) return 'up';
    if (cr > s.player.row) return 'down';
    if (cc === s.player.col) return null;
    if (Math.abs(cc - s.player.col) > 1) return cc > s.player.col ? 'left' : 'right';
    return cc > s.player.col ? 'right' : 'left';
  }

  /** Commit a REAL round whose sealed Warden dot lands in [lo, hi]. */
  async function realRoundInBand(S, lo, hi) {
    if (S.round.phase.kind === 'active') R.cashOut(S.round, false);
    if (S.round.phase.kind === 'settled') R.newRound(S.round);
    let rerolls = 0;
    do {
      if (S.round.phase.kind === 'settled') R.newRound(S.round);
      await R.commit(S.round);
      if (S.round.survived >= lo && S.round.survived <= hi) break;
      R.cashOut(S.round, false);
      rerolls++;
    } while (rerolls < 400);
    S.grid = M.build();
    S.player = E.makePlayer();
    S.hunters = [];                   // no stuns: they only lengthen the walk
    S.warden = null; S.idleFrames = 0; S.score = 0;
    S.paused = true;                  // the rAF loop stops TICKING; we step by hand
    S.phase = 'play'; S.phaseFrames = 0;
    /* Paint the chassis into its LIVE state, exactly as boot()'s CTA handler
     * does after a successful commit. Without this the probe's own arming path
     * leaves the DOM showing "START RUN" and a dot-ONE death then reports its
     * lock signals against a pre-bet baseline — an instrument artefact that
     * looks precisely like the build failing to lock. */
    window.SwoobahUI.render();
    return rerolls;
  }

  /* The probe surface: the whole board at 1:1 logical resolution, so a pixel
   * read is a pixel and not a resample. */
  const probe = document.createElement('canvas');
  probe.width = V.W; probe.height = V.H;
  const pc = probe.getContext('2d', { willReadFrequently: true });
  pc.imageSmoothingEnabled = false;
  const screen = document.getElementById('screen');
  const hex = (d, i) => '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');

  const runs = [];
  /* Four bands => four different death tiles => four different spawn rays.
   * Band 1 is dot ONE (the seed rung, ~5% of all deaths) — the case the brief
   * specifically asks not to look absurd. */
  const BANDS = [[0, 0], [4, 9], [30, 45], [90, 130]];

  for (const [lo, hi] of BANDS) {
    const S = G.state();
    const rerolls = await realRoundInBand(S, lo, hi);
    let guard = 0;
    while (S.phase === 'play' && guard < 300000) {
      const d = stepToNearestOrb(S);
      if (d) S.player.wantDir = d;
      G.tick(S);
      guard++;
    }
    if (S.phase !== 'dying') { runs.push({ error: 'never died: ' + S.phase }); continue; }

    const w = S.warden, cap = { x: w.run.x1, y: w.run.y1 };
    /* THE ESCAPE ATTEMPT. The direction that points directly AWAY from the
     * pursuer, resolved to the cardinal the engine actually accepts, pushed in
     * on every frame of the chase at full speed. */
    const away = Math.abs(cap.x - w.run.x0) > Math.abs(cap.y - w.run.y0)
      ? (cap.x > w.run.x0 ? 'right' : 'left')
      : (cap.y > w.run.y0 ? 'down' : 'up');

    /* THE GATE, THROUGH THE CAMERA. `V.X + col * TILE` is the dead flat
     * mapping. Wrongly located, the two lock signals sampled below (`arch` and
     * `lintel`) simply never change colour, so `firstChange()` returns null and
     * the report prints "(never)" — which reads as "the gate is not locking"
     * when what is actually broken is where the probe was looking. */
    const gc = V.cell(M.GATE.col, M.GATE.row);
    const gcx = gc.cx, gy = gc.y0;
    const archApex = { x: gcx, y: gy + TILE * 0.42 - TILE * 0.40 };
    const lintel = { x: gcx, y: gy + TILE * 0.42 };

    const frames = [];
    let prevFull = null;
    const shots = {};
    const WANT_SHOT = [0, 3, 5, 6, 7, 10, 16, 24, 32, 40, 43, 45, 60, 90, 120, 140, 186];

    for (let f = 0; f <= D.TOTAL_F; f++) {
      G.render(S);                                   // the real render, this frame
      pc.clearRect(0, 0, V.W, V.H);
      pc.drawImage(screen, 0, 0, V.W, V.H);
      const img = pc.getImageData(0, 0, V.W, V.H);
      const px = (p) => hex(img.data, ((Math.round(p.y) * V.W) + Math.round(p.x)) * 4);

      /* WHOLE-BOARD COLOUR CENSUS, not one hand-picked coin pixel: count the
       * exact coin-face gold and the exact dead slate over the entire canvas.
       * "The dots stop counting" is a claim about the whole field, so measure
       * the whole field — and it cannot be fooled by a probe point that happens
       * to land on a coin's rim. Blood is counted the same way, which is also
       * the bolt's own footprint per frame. */
      let changed = 0, gold = 0, deadGold = 0, blood = 0;
      for (let i = 0; i < img.data.length; i += 4) {
        const R8 = img.data[i], G8 = img.data[i + 1], B8 = img.data[i + 2];
        if (prevFull && (R8 !== prevFull[i] || G8 !== prevFull[i + 1] || B8 !== prevFull[i + 2])) changed++;
        if (R8 === 0xf0 && G8 === 0xb5 && B8 === 0x42) gold++;
        else if (R8 === 0x4d && G8 === 0x5a && B8 === 0x66) deadGold++;
        else if (R8 === 0xff && G8 === 0x5d && B8 === 0x5d) blood++;
      }
      prevFull = img.data.slice();

      const p = G.pursuerAt(w, f);
      const nowTag = document.querySelector('.rung.now .t');
      frames.push({
        f,
        phase: S.phase,
        // ENGINE — beat 3
        bolt: p ? { x: +p.x.toFixed(2), y: +p.y.toFixed(2) } : null,
        gap: p ? +Math.hypot(cap.x - p.x, cap.y - p.y).toFixed(3) : null,
        playerAt: `${S.player.x},${S.player.y}`,
        // CHASSIS — beat 2
        cta: document.getElementById('cta').textContent,
        ctaCls: document.getElementById('cta').className,
        ctaDisabled: document.getElementById('cta').disabled,
        eyebrow: document.getElementById('console-eyebrow').textContent,
        locked: document.body.classList.contains('run-locked'),
        multCol: css('mult', 'color'),
        multTxt: document.getElementById('mult').textContent,
        stakeCol: css('stake', 'color'),
        scoreCol: css('score', 'color'),
        tag: nowTag ? nowTag.textContent : '',
        betShown: getComputedStyle(document.getElementById('bet-controls')).display,
        // BOARD
        arch: px(archApex),
        lintel: px(lintel),
        gold, deadGold, blood,
        changed,
      });

      if (WANT_SHOT.indexOf(f) >= 0) shots[f] = screen.toDataURL('image/png');

      S.player.wantDir = away;                       // full-speed escape attempt
      G.tick(S);
    }

    runs.push({
      band: [lo, hi], rerolls,
      sealedDot: S.round.survived + 1,
      rung: S.round.rung,
      wardenTile: [w.col, w.row],
      capture: cap,
      spawn: { x: +w.run.x0.toFixed(2), y: +w.run.y0.toFixed(2) },
      /* BOARD_PX_H (248), not BOARD_H (124). The spawn point is computed in
       * BOARD px by `pursuerSpawn()`; BOARD_H is the camera's PROJECTED depth.
       * Testing a board-space y against a screen-space depth reported NO for
       * every spawn below the halfway line — roughly half of them — which is
       * the exact conflation game.js names as the bug that "put the Warden's
       * spawn point off the board the day the camera landed". It got copied
       * into the instrument that was supposed to be watching for it. */
      spawnOnBoard: w.run.x0 >= 0 && w.run.x0 <= V.BOARD_W && w.run.y0 >= 0 && w.run.y0 <= V.BOARD_PX_H,
      escapeDir: away,
      playerMoved: `${S.player.x},${S.player.y}` !== `${cap.x},${cap.y}`,
      finalPhase: S.phase,
      frames, shots,
    });
  }

  return { D, board: [V.BOARD_W, V.BOARD_H], runs };
});

await browser.close();

if (res.error) { console.log('ERROR', res.error); process.exit(1); }
const D = res.D;

// ── write the shots ────────────────────────────────────────────────────────
res.runs.forEach((r, i) => {
  if (r.error) return;
  for (const [f, data] of Object.entries(r.shots)) {
    writeFileSync(join(OUT, `run${i}-dot${r.sealedDot}-f${String(f).padStart(3, '0')}.png`),
                  Buffer.from(data.split(',')[1], 'base64'));
  }
});

const P = (s) => console.log(s);
P('\nTIMELINE (module constants, from the engine)');
P(`  window ${D.TOTAL_F}f   reveal 0..${D.LOCK_AT - 1} · LOCK+RUN ${D.LOCK_AT}..${D.SEIZE_AT - 1} ` +
  `· seize ${D.SEIZE_AT}..${D.WIND_AT - 1} · winding ${D.WIND_AT}..${D.REST_AT - 1} · rest ${D.REST_AT}..${D.TOTAL_F}`);
P(`  run ${D.RUN_F}f @ ${D.PURSUER_PX_PER_F}px/frame = ${D.PURSUER_REACH}px reach ` +
  `(${(D.RUN_F / 60.60606).toFixed(3)}s, ${(D.PURSUER_PX_PER_F * 60.60606 / 8).toFixed(1)} tiles/s)`);
P(`  board ${res.board[0]}x${res.board[1]}`);

for (const [i, r] of res.runs.entries()) {
  if (r.error) { P(`\nRUN ${i}: ${r.error}`); continue; }
  P(`\n── RUN ${i} · sealed Warden on dot ${r.sealedDot} · died on tile ${r.wardenTile} ` +
    `· ${r.rerolls} re-rolls to land the band`);
  P(`   spawn ${r.spawn.x},${r.spawn.y}  →  capture ${r.capture.x},${r.capture.y}` +
    `   on-board: ${r.spawnOnBoard ? 'YES' : 'NO'}`);
  P(`   escape attempt: '${r.escapeDir}' held at full speed on all ${D.TOTAL_F} frames ` +
    `→ player moved: ${r.playerMoved ? 'YES (FAIL)' : 'NO'}   final phase ${r.finalPhase}`);

  const fr = r.frames;
  // where does each lock signal change?
  const firstChange = (key) => {
    for (let f = 1; f < fr.length; f++) if (fr[f][key] !== fr[0][key]) return f;
    return null;
  };
  P('   LOCK SIGNALS — the frame each one changes on (all must be ' + D.LOCK_AT + ')');
  for (const [label, key] of [
    ['multiplier colour', 'multCol'], ['multiplier text', 'multTxt'], ['now-row tag', 'tag'],
    ['CTA text', 'cta'], ['CTA class', 'ctaCls'], ['eyebrow', 'eyebrow'],
    ['body.run-locked', 'locked'], ['stake colour', 'stakeCol'], ['arcade score colour', 'scoreCol'],
    ['GATE arch pixel', 'arch'], ['GATE lintel pixel', 'lintel'],
  ]) {
    const f = firstChange(key);
    const mark = f === D.LOCK_AT ? 'OK ' : 'XX ';
    P(`     ${mark}${label.padEnd(22)} f${String(f).padStart(3)}   ` +
      `${JSON.stringify(fr[0][key])} → ${JSON.stringify(f === null ? '(never)' : fr[f][key])}`);
  }
  /* The coin field is measured as a CENSUS rather than as "the first frame it
   * changed", because the first frame it changes is f1 — that is beat 1, the
   * Warden's own dot going gold→blood, and it is supposed to. The lock claim is
   * that ALL the gold leaves at once, so the numbers to read are the frame the
   * gold count hits zero and the frame the dead count leaves it. */
  const firstAt = (pred) => { for (let f = 0; f < fr.length; f++) if (pred(fr[f])) return f; return null; };
  const goldZero = firstAt((x) => x.gold === 0), deadUp = firstAt((x) => x.deadGold > 0);
  P(`     ${goldZero === D.LOCK_AT ? 'OK ' : 'XX '}board gold hits 0     f${String(goldZero).padStart(3)}   ` +
    `${fr[0].gold} px gold at f0, ${fr[D.LOCK_AT - 1].gold} at f${D.LOCK_AT - 1}, 0 from f${goldZero}`);
  P(`     ${deadUp === D.LOCK_AT ? 'OK ' : 'XX '}dead-coin px appear   f${String(deadUp).padStart(3)}   ` +
    `0 px before, ${fr[D.LOCK_AT].deadGold} from f${deadUp} — the same field, no longer money`);

  // the chase, per frame
  const chase = fr.filter((x) => x.gap !== null);
  const steps = chase.slice(1).map((x, k) => +(chase[k].gap - x.gap).toFixed(6));
  const uniq = [...new Set(steps)];
  P(`   THE CHASE — ${chase.length} frames (f${chase[0].f}..f${chase[chase.length - 1].f}), ` +
    `gap ${chase[0].gap} → ${chase[chase.length - 1].gap}px`);
  P(`     closing speed per frame: ${JSON.stringify(uniq)} (must be exactly [${D.PURSUER_PX_PER_F}])`);
  P(`     monotone: ${steps.every((v) => v > 0) ? 'YES' : 'NO'} · lands on f${D.SEIZE_AT}: ` +
    `${chase[chase.length - 1].f === D.SEIZE_AT && chase[chase.length - 1].gap === 0 ? 'YES' : 'NO'}`);
  P(`     gap samples: ` + chase.filter((x, k) => k % 6 === 0 || k === chase.length - 1)
      .map((x) => `f${x.f}=${x.gap}`).join('  '));

  /* REST is the 52 frames BEFORE the round resolves. The very last frame of the
   * window is the RECEIPT: the phase flips to `settled` and the banner changes
   * from THE WARDEN to BUST / DOT n. That is a state change, not an idle loop —
   * it is reported separately rather than swept into the rest window, and
   * `_qa-rgc5.mjs`'s stillness probe covers what happens after it (0 px across
   * 8 frame counters, in both `dying` and `settled`). */
  const restFrames = fr.filter((x) => x.f > D.REST_AT + 2 && x.f < D.TOTAL_F);
  const moved = restFrames.filter((x) => x.changed > 0);
  P(`   REST — frames f${D.REST_AT + 3}..f${D.TOTAL_F - 1}: ${moved.length} of ${restFrames.length} ` +
    `changed a pixel (must be 0)` + (moved.length ? '  ' + JSON.stringify(moved.map((x) => [x.f, x.changed])) : ''));
  const receipt = fr[D.TOTAL_F];
  P(`   RECEIPT — f${D.TOTAL_F}: phase '${receipt.phase}', ${receipt.changed} px changed ` +
    `(the banner becomes BUST / DOT n and the CTA becomes '${receipt.cta}')`);
  const active = fr.filter((x) => x.changed > 0).map((x) => x.f);
  P(`   frames that changed ANY pixel: ${active.length} — ${JSON.stringify(active)}`);
  P(`   BOLT footprint (blood px/frame): ` + fr.filter((x) => x.f >= D.LOCK_AT - 1 && x.f <= D.SEIZE_AT + 1)
      .filter((x, k) => k % 5 === 0 || x.f === D.SEIZE_AT).map((x) => `f${x.f}=${x.blood}`).join('  '));
}

writeFileSync(join(OUT, 'pursuer.json'), JSON.stringify(res, (k, v) => (k === 'shots' ? undefined : v), 1));
P(`\nwrote ${OUT}/  (PNGs + pursuer.json)`);
if (errors.length) P('PAGE ERRORS: ' + JSON.stringify(errors));
