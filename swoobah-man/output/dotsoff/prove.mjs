/* prove.mjs — the DOTS-OFF flag is RENDER-ONLY. Four arms, and the third is the
 * one that matters.
 *
 * Tim's standing rule makes dots-off the PRIMARY state for every art judgment
 * from here on, so this flag is about to decide what the art looks like to the
 * only eye that matters. A preview switch that quietly touched the money would
 * be the worst defect this project could ship, so it is proved rather than
 * asserted.
 *
 *   A  DEFAULT UNCHANGED — the shipped board with the flag untouched is
 *      byte-identical to the board before the flag existed.
 *   B  THE FLAG FIRES — dots-off differs from dots-on, and by the money layer.
 *      (house law 1: a number that does not move may be a change that never ran)
 *   C  THE RUN IS UNTOUCHED — with the money layer HIDDEN, the game still eats
 *      dots, still scores, still ends. Measured by PLAYING it, not by reading
 *      the flag's declaration.
 *   D  RESTORE — draw(null) returns the shipped raster exactly.
 *
 * Usage: node output/dotsoff/prove.mjs
 */
import { serveRepo, launch, warmup, grabOurs, fp256, savePng, PIN_ARGS } from '../pitch/grab.mjs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 5462;
const L = [];
const say = (s) => { L.push(s); console.log(s); };

const { server } = serveRepo(PORT);
let browser;
const out = {};
try {
  browser = await launch(PIN_ARGS);
  await warmup(browser, PORT);

  const shoot = async (before) => {
    const p = await browser.newPage();
    try { return await grabOurs(p, PORT, before); } finally { await p.close(); }
  };

  /* ── A · DEFAULT UNCHANGED ─────────────────────────────────────────────── */
  const dflt = await shoot(null);
  const fpDefault = fp256(dflt);
  say('A — DEFAULT UNCHANGED');
  say(`    flag untouched: ${fpDefault}`);
  say(`    the sign-landed board (c075818) is ef6b078c9064b762c465a602d2cfef77a04a3496f1f9bc52a4f5c259aace2e2f`);
  const aPass = fpDefault === 'ef6b078c9064b762c465a602d2cfef77a04a3496f1f9bc52a4f5c259aace2e2f';
  say(`    ${aPass ? 'PASS — adding the flag changed no pixel of the shipped board' : 'FAIL — THE DEFAULT MOVED. STOP.'}`);
  say('');

  /* ── B · THE FLAG FIRES ────────────────────────────────────────────────── */
  const off = await shoot('G.COIN.draw(false);');
  const fpOff = fp256(off);
  let n = 0, warmGone = 0;
  for (let i = 0; i < dflt.d.length; i += 4) {
    if (dflt.d[i] !== off.d[i] || dflt.d[i + 1] !== off.d[i + 1] || dflt.d[i + 2] !== off.d[i + 2]) {
      n++;
      /* a pixel the money layer owned is one that got DARKER when it went away */
      if (dflt.d[i] > off.d[i]) warmGone++;
    }
  }
  say('B — THE FLAG FIRES, AND IT REMOVES THE MONEY LAYER');
  say(`    dots-off: ${fpOff}`);
  say(`    differing px: ${n} of ${dflt.w * dflt.h} (${(100 * n / (dflt.w * dflt.h)).toFixed(3)}%)`);
  say(`    of those, DARKER without the layer: ${warmGone} (${(100 * warmGone / Math.max(1, n)).toFixed(1)}%)`);
  say(`    ${n > 0 ? 'PASS — the flag is not a no-op' : 'FAIL — nothing moved; the code never ran'}`);
  say('');

  /* ── C · THE RUN IS UNTOUCHED. THE ARM THAT MATTERS. ───────────────────── */
  const play = await browser.newPage();
  let runs;
  try {
    await play.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
    await play.waitForFunction(() => {
      const g = window.SwoobahGame;
      return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM
                && g.VIEW.TEX && g.VIEW.TEX.bakes() >= 1 && g.CAST.ready());
    }, { timeout: 30000 });
    runs = await play.evaluate(() => {
      const G = window.SwoobahGame, M = window.SwoobahMaze, V = G.VIEW;
      /* ONE seeded run, replayed under both flag states, and the player WALKS A
       * REAL ROUTE rather than following a fixed direction script.
       *
       * WHY THE SCRIPT WAS REPLACED: the first version cycled left/up/right/down
       * on a timer, and `remaining` went 509 -> 508 and then sat there for 600
       * ticks — the directions were mostly illegal where the player stood, so the
       * arm compared two runs that had barely played. It would have PASSED, and
       * it would have proved nothing. A check's verdict does not count until the
       * check has been shown to see its subject, and this arm's subject is A RUN
       * THAT EATS MONEY.
       *
       * The route is the same BFS spawn->GATE walk output/pitch/grab.mjs uses to
       * pose its shot, so the player crosses the board through real corridors. */
      const D4 = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
      const key = (c, r) => r * V.COLS + c;
      function route(s) {
        const prev = new Map([[key(M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row), null]]);
        const q = [[M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row]];
        while (q.length) {
          const [c, r] = q.shift();
          if (c === M.GATE.col && r === M.GATE.row) break;
          for (const k of Object.keys(D4)) {
            const nc = M.wrapCol(c + D4[k][0], r), nr = r + D4[k][1];
            if (nr < 0 || nr >= V.ROWS || M.isWall(s.grid, nc, nr) || prev.has(key(nc, nr))) continue;
            prev.set(key(nc, nr), [c, r]); q.push([nc, nr]);
          }
        }
        const path = []; let cur = [M.GATE.col, M.GATE.row];
        while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])) || null; }
        return path.reverse();
      }
      function run(drawMoney) {
        G.COIN.draw(drawMoney);
        const s = G.newGame(12345);
        s.round.phase = { kind: 'active' };
        s.round.survived = 1e9; s.round.rung = 0; s.round.outcome = null;
        s.warden = null; s.idleFrames = 0; s.phase = 'play'; s.paused = false;
        s.hunters.forEach((h) => { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
        const path = route(s);
        const seen = [];
        /* THE PLAYER IS PLACED ON EACH ROUTE CELL IN TURN, which is exactly how
         * output/pitch/grab.mjs poses its own shot — and that pose demonstrably
         * eats the dot it lands on (grabOurs comes back with remaining 508).
         * Driving `wantDir` instead was tried first and the player never left
         * spawn, so that arm compared two runs that had not played. Placement is
         * the one drive in this repo already proved to reach collect(). */
        for (let i = 1; i < path.length; i++) {
          const [c, r] = path[i];
          s.player.x = c * V.TILE + V.TILE / 2; s.player.y = r * V.TILE + V.TILE / 2;
          s.player.col = c; s.player.row = r;
          s.player.acc = 0; s.player.cornerPx = 0;
          s.idleFrames = 0;
          G.tick(s);
          G.render(s);
          if (i % 8 === 0) seen.push(s.grid.remaining);
          if (s.phase !== 'play') break;          // the GATE banks the run; stop there
        }
        return { remaining: s.grid.remaining, score: s.score, phase: s.phase,
                 col: s.player.col, row: s.player.row, rung: s.round.rung,
                 pathLen: path.length, seen: seen.join(',') };
      }
      const withMoney = run(true);
      const without = run(false);
      G.COIN.draw(null);
      return { withMoney, without };
    });
  } finally { await play.close(); }
  const same = JSON.stringify(runs.withMoney) === JSON.stringify(runs.without);
  say('C — THE RUN IS UNTOUCHED (the player placed on every cell of the BFS route, seed 12345)');
  say(`    money DRAWN  : ${JSON.stringify(runs.withMoney)}`);
  say(`    money HIDDEN : ${JSON.stringify(runs.without)}`);
  say(`    ${same ? 'PASS — identical in every field. The run cannot see the flag.'
                  : 'FAIL — THE FLAG REACHED THE GAME. REVERT IT.'}`);
  say(`    remaining, sampled every 8 cells (509 at start): ${runs.withMoney.seen}`);
  say('');

  /* ── D · RESTORE ───────────────────────────────────────────────────────── */
  const back = await shoot('G.COIN.draw(false); G.COIN.draw(null);');
  const fpBack = fp256(back);
  say('D — RESTORE');
  say(`    draw(false) then draw(null): ${fpBack}`);
  const dPass = fpBack === fpDefault;
  say(`    ${dPass ? 'PASS — byte-identical to the default' : 'FAIL — restore does not restore'}`);
  say('');

  const all = aPass && n > 0 && same && dPass;
  say(all ? '★ ALL FOUR ARMS PASS — the flag is render-only.'
          : '✗ AT LEAST ONE ARM FAILED — do not ship this flag.');

  out.a = { fp: fpDefault, pass: aPass };
  out.b = { fp: fpOff, differing: n, darker: warmGone, pass: n > 0 };
  out.c = { ...runs, pass: same };
  out.d = { fp: fpBack, pass: dPass };
  out.allPass = all;

  const p = await browser.newPage();
  try {
    await savePng(p, join(HERE, 'FRAME-dotson.png'), dflt);
    await savePng(p, join(HERE, 'FRAME-dotsoff.png'), off);
  } finally { await p.close(); }
} finally {
  if (browser) await browser.close();
  server.close();
  writeFileSync(join(HERE, 'PROVE.txt'), L.join('\n'));
  writeFileSync(join(HERE, 'PROVE.json'), JSON.stringify(out, null, 1));
}
