/* RACE4/walk.mjs — THE PAGE IS STILL PLAYING THE GAME BETWEEN THE SHOTS.
 *
 * load.mjs put the fourth race where nobody had looked. Over 24 pages the
 * grabOurs fingerprint was 04461f84 TWENTY-FOUR TIMES OUT OF TWENTY-FOUR — the
 * off-frames are never in grabOurs' own shot. They are in the shots `shot.mjs`
 * takes AFTERWARDS on the same page. And two CPU4 pages whose posed state hashed
 * IDENTICALLY (2195303615, frameAtPose 63) returned DIFFERENT shoot frames, so
 * the difference is not in the state grabOurs poses either.
 *
 * WHAT IS BETWEEN THEM: grabOurs' page.evaluate ends with `S.paused = false`,
 * `S.phase = 'play'`, the player standing on the route and the round set to
 * `active`. The evaluate then RETURNS — and the page's own rAF loop, which was
 * only ever paused for the duration of that one evaluate, resumes and PLAYS THE
 * GAME. Between grabOurs returning and the next `shoot()` there is a 12-megabyte
 * base64 transfer plus whatever node does, so the loop runs an unpredictable
 * number of frames with the avatar live.
 *
 * `shoot()` re-poses the PLAYER, but the things a running game changes that it
 * does NOT restore stay changed.
 *
 * THIS FILE MEASURES THAT DIRECTLY: after grabOurs returns, read the live state;
 * wait a controlled time; read it again; then shoot. Four arms:
 *
 *   D0      shoot immediately              — the current harness pattern
 *   D250    a quarter second of walking
 *   D1000   a second of walking
 *   PAUSED  `S.paused = true` the instant grabOurs returns, THEN shoot
 *
 * Every arm runs under CPU throttling 4, which load.mjs showed raises the
 * off-frame rate to 4 in 6 — that is the forcing condition, and it is what makes
 * PAUSED's result a proof rather than an absence.
 */
import { serveRepo, launch, warmup, grabOurs, fp256 } from '../../pitch/grab.mjs';
import { shoot } from '../shot.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const PORT = 5735;
const N = Number(process.argv[2] || 8);
const RATE = Number(process.argv[3] || 4);
const ONLY = process.argv[4] || null;

const KNOWN = {
  '04461f84': 'grabOurs CANONICAL', 'df8ec8ba': 'shoot SHIP CANONICAL', '71b1cf80': 'shoot OFF CANONICAL',
  '879d6ae4': '*** RECORDED OFF-FRAME (FIXPOP probe3 / SOLVE 1-of-16) ***',
  '8fcbd302': '*** RECORDED OFF-FRAME (SEEDFIX probe1 / SHELLBISECT 4b-f) ***',
  '8d2e1b65': '*** RECORDED OFF-FRAME (SHELLBISECT / NOOPGATE) ***',
  'ede05f3b': 'recorded off-frame (SHELLBISECT ARM B)', '79fd37e5': 'recorded off-frame (SHELLBISECT ARM B)',
  'f7a5697a': 'recorded off-frame (RACEX, race #3 pre-fix)',
  '18da99df': 'RACE4 load.mjs: SHIP partner of 8fcbd302',
};
const tag = (s) => KNOWN[s.slice(0, 8)] || 'NEW';
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PROBE = () => {
  const G = window.SwoobahGame, V = G.VIEW, S = G.state();
  const c = V.CAM.at();
  return { frame: S.frame, paused: S.paused, phase: S.phase,
           kind: S.round && S.round.phase ? S.round.phase.kind : null,
           col: S.player.col, row: S.player.row, x: S.player.x, y: S.player.y,
           dir: S.player.dir, want: S.player.wantDir, acc: S.player.acc, corner: S.player.cornerPx,
           remaining: S.grid && S.grid.remaining !== undefined ? S.grid.remaining : null,
           camX: c.x, camY: c.y, camReady: c.ready,
           idle: S.idleFrames, stun: S.stunFrames, freeze: S.freezeFrames, justAte: S.justAte,
           warden: !!S.warden, survived: S.round.survived, rung: S.round.rung,
           outcome: S.round.outcome, bakes: V.TEX.bakes() };
};

const ARMS = [['D0', { d: 0 }], ['D250', { d: 250 }], ['D1000', { d: 1000 }], ['PAUSED', { d: 0, pause: true }]];

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  say('RACE4 / WALK — the page keeps PLAYING between grabOurs and the next shot');
  say('='.repeat(80));
  say(`pages per arm ${N}   CPU throttling ${RATE}x on every arm   port ${PORT}`);
  say('');
  const out = [];
  for (const [name, cfg] of ARMS) {
    if (ONLY && !ONLY.split(',').includes(name)) continue;
    say(`ARM ${name}${cfg.pause ? '   (S.paused = true immediately after grabOurs returns)' : `   (wait ${cfg.d} ms before the first shot)`}`);
    say('-'.repeat(80));
    const rows = [];
    for (let t = 1; t <= N; t++) {
      const p = await browser.newPage();
      p.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
      const cdp = await p.target().createCDPSession();
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
      const g = await grabOurs(p, PORT);
      const shaG = fp256(g);
      const a = await p.evaluate(PROBE);
      if (cfg.pause) await p.evaluate(() => { window.SwoobahGame.state().paused = true; });
      if (cfg.d) await sleep(cfg.d);
      const b = await p.evaluate(PROBE);
      const sShip = await shoot(p, g.P, {});
      const sOff = await shoot(p, g.P, { crack: 0 });
      await cdp.detach().catch(() => {});
      await p.close();
      rows.push({ t, shaG, ship: sShip.sha, off: sOff.sha, a, b });
      say(`  run ${String(t).padStart(2)}  GRAB ${shaG.slice(0, 8)}  SHIP ${sShip.sha.slice(0, 8)}  OFF ${sOff.sha.slice(0, 8)}`);
      say(`         after grabOurs: frame ${a.frame} paused ${a.paused} col,row ${a.col},${a.row} x,y ${a.x.toFixed(2)},${a.y.toFixed(2)}` +
          ` dir ${a.dir} acc ${a.acc} rem ${a.remaining} cam ${a.camX.toFixed(3)},${a.camY.toFixed(3)} idle ${a.idle}`);
      say(`         before shot   : frame ${b.frame} paused ${b.paused} col,row ${b.col},${b.row} x,y ${b.x.toFixed(2)},${b.y.toFixed(2)}` +
          ` dir ${b.dir} acc ${b.acc} rem ${b.remaining} cam ${b.camX.toFixed(3)},${b.camY.toFixed(3)} idle ${b.idle}` +
          `   D frames ${b.frame - a.frame}  D rem ${a.remaining - b.remaining}  D cam ${(b.camX - a.camX).toFixed(3)},${(b.camY - a.camY).toFixed(3)}`);
    }
    const cnt = (k) => { const m = new Map(); for (const r of rows) m.set(r[k], (m.get(r[k]) || 0) + 1); return m; };
    for (const [k, nm] of [['shaG', 'GRAB'], ['ship', 'SHIP'], ['off', 'OFF ']])
      for (const [s, c] of cnt(k)) say(`     ${nm} ${s.slice(0, 16)} x${c}/${rows.length}   ${tag(s)}`);
    const offN = rows.filter((r) => r.ship.slice(0, 8) !== 'df8ec8ba' || r.off.slice(0, 8) !== '71b1cf80').length;
    say(`  OFF-FRAME PAGES ${offN} of ${rows.length}   rate ${(offN / rows.length).toFixed(3)}`);
    say('');
    out.push({ name, cfg, rows });
  }
  writeFileSync(join(HERE, 'WALK.json'), JSON.stringify(out, null, 1));
  writeFileSync(join(HERE, `WALK${ONLY ? '-' + ONLY.replace(/,/g, '_') : ''}.txt`), L.join('\n') + '\n');
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
