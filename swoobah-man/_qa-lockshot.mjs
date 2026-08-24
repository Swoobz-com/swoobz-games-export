/**
 * _qa-lockshot.mjs — FULL-PAGE captures either side of the lock frame.
 * Not part of the build (gitignored via `**\/_qa-*.mjs`).
 *
 * `_qa-pursuer.mjs` measures the lock; this one photographs it. Same driving
 * method (real commit, real autopilot, hand-stepped logic frames) but the shot
 * is the WHOLE PAGE, because three of the four lock signals live in the DOM
 * chassis and a canvas-only capture cannot show them.
 *
 * Usage: node _qa-lockshot.mjs [port] [outdir] [viewport w] [viewport h]
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const PORT = process.argv[2] || '5188';
const OUT = process.argv[3] || 'shots-lock';
const VW = +(process.argv[4] || 1440), VH = +(process.argv[5] || 950);
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: VW, height: VH, deviceScaleFactor: 2 });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await sleep(600);

await page.evaluate(async () => {
  const M = window.SwoobahMaze, G = window.SwoobahGame;
  const R = window.SwoobahRound, E = window.SwoobahEntities;
  window.__step = null;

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
        if (nc === M.GATE.col && nr === M.GATE.row) continue;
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

  const S = G.state();
  let rerolls = 0;
  do {
    if (S.round.phase.kind === 'active') R.cashOut(S.round, false);
    if (S.round.phase.kind === 'settled') R.newRound(S.round);
    await R.commit(S.round);
    if (S.round.survived >= 20 && S.round.survived <= 60) break;
    rerolls++;
  } while (rerolls < 400);
  S.grid = M.build(); S.player = E.makePlayer(); S.hunters = [];
  S.warden = null; S.idleFrames = 0; S.score = 0;
  S.paused = true; S.phase = 'play'; S.phaseFrames = 0;
  window.SwoobahUI.render();

  let guard = 0;
  while (S.phase === 'play' && guard < 300000) {
    const d = stepToNearestOrb(S);
    if (d) S.player.wantDir = d;
    G.tick(S);
    guard++;
  }
  /* ELAPSED IS 0 RIGHT HERE — the fatal eat has happened and no dying tick has
   * run yet, so a tick must come BEFORE the render or every shot is labelled
   * one frame early. The first cut of this had `at = -1` and rendered before
   * ticking, which put e=6 (locked) into a file called f005 and made the lock
   * look like it landed a frame too soon. Off-by-one in an instrument is
   * indistinguishable from the defect it would be reporting. */
  let at = 0;
  window.__step = (target) => {                 // advance to a given elapsed frame
    while (at < target) { G.tick(S); at++; }
    G.render(S);
    return { at, elapsed: G.DEATH.TOTAL_F - S.deathFrames, phase: S.phase, dot: S.round.survived + 1 };
  };
});

for (const f of [0, 5, 6, 9, 24, 40, 43, 60, 140, 186]) {
  const info = await page.evaluate((t) => window.__step(t), f);
  await page.screenshot({ path: join(OUT, `page-f${String(f).padStart(3, '0')}.png`) });
  const okE = info.elapsed === f ? 'ok' : `MISLABELLED (engine says ${info.elapsed})`;
  console.log(`f${String(f).padStart(3)} ${okE} · phase ${info.phase} (dot ${info.dot}) → ${OUT}/page-f${String(f).padStart(3, '0')}.png`);
}
await browser.close();
