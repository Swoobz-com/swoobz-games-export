/* RACE4/ladder.mjs — ONE VARIABLE, AND EVERY RECORDED MODE ON IT.
 *
 * walk.mjs established the mechanism: grabOurs' evaluate ends with
 * `S.paused = false`, so when it returns the page's own rAF loop resumes with
 * the avatar LIVE on the route. Between grabOurs and the next `shoot()` there is
 * a 12 MB base64 transfer, so the loop runs an unpredictable number of frames —
 * and `shoot()` re-poses the PLAYER but not the things a running game changed:
 * the DOTS IT ATE (`grid.remaining`) and the FOLLOW CAMERA.
 *
 * THIS FILE TURNS THAT INTO A LADDER. One page, paused, then advanced ONE FRAME
 * AT A TIME through the game's own `tick`, shooting at every rung. If the
 * recorded off-frames are rungs of this ladder, then they are not five defects,
 * or four, or two — they are ONE defect read at different moments, and the
 * fingerprint gate has been selecting a modal PLAY STATE while believing it was
 * selecting a modal raster.
 *
 * IT ALSO ANSWERS THE FIX'S PRECONDITION. Rung 0 is shot, then the page is left
 * PAUSED for a full second and shot again. If `paused` is a real freeze, those
 * two frames are byte-identical — which is what makes "pause the page at the end
 * of grabOurs" a fix rather than a narrower race.
 */
import { serveRepo, launch, warmup, grabOurs, fp256 } from '../../pitch/grab.mjs';
import { shoot } from '../shot.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const PORT = 5736;
const PAGES = Number(process.argv[2] || 2);
const STEPS = Number(process.argv[3] || 10);

const KNOWN = {
  '04461f84': 'grabOurs CANONICAL (RACEX 117/120)',
  'df8ec8ba': '<< shoot SHIP "CANONICAL" of every run this session',
  '71b1cf80': '<< shoot OFF  "CANONICAL" of every run this session',
  '879d6ae4': '<< RECORDED OFF-FRAME (FIXPOP probe3 / SOLVE 1-of-16)',
  '8fcbd302': '<< RECORDED OFF-FRAME (SEEDFIX probe1 / SHELLBISECT 4b-f)',
  '8d2e1b65': '<< RECORDED OFF-FRAME (SHELLBISECT ARM B / NOOPGATE)',
  'ede05f3b': '<< RECORDED OFF-FRAME (SHELLBISECT ARM B)',
  '79fd37e5': '<< RECORDED OFF-FRAME (SHELLBISECT ARM B)',
  '18da99df': '(RACE4: the SHIP partner of 8fcbd302)',
  'deccb79e': '(RACE4 walk: 4 dots eaten, SHIP)', '065ffc43': '(RACE4 walk: 4 dots eaten, OFF)',
  'd1c6b035': '(RACE4 walk: 2 dots eaten, SHIP)', 'cdef8841': '(RACE4 walk: 2 dots eaten, OFF)',
};
const tag = (s) => KNOWN[s.slice(0, 8)] || '';
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PAUSE = () => { window.SwoobahGame.state().paused = true; };
const STEP = () => {
  const G = window.SwoobahGame, S = G.state();
  S.paused = false; G.tick(S); S.paused = true;
};
const PROBE = () => {
  const G = window.SwoobahGame, V = G.VIEW, S = G.state(), c = V.CAM.at();
  return { rem: S.grid.remaining, camY: c.y, camX: c.x, col: S.player.col, row: S.player.row,
           y: S.player.y, acc: S.player.acc, paused: S.paused, frame: S.frame };
};

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  say('RACE4 / LADDER — every recorded mode as a rung of ONE variable');
  say('='.repeat(80));
  say(`pages ${PAGES}   rungs ${STEPS}   port ${PORT}`);
  say('rung K = the number of frames the page PLAYED between grabOurs and the shot.');
  say('');
  const out = [];
  for (let pg = 1; pg <= PAGES; pg++) {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
    const g = await grabOurs(p, PORT);
    await p.evaluate(PAUSE);
    say(`PAGE ${pg}   grabOurs frame ${fp256(g).slice(0, 16)}   ${tag(fp256(g))}`);
    say('-'.repeat(80));
    const rungs = [];
    for (let k = 0; k <= STEPS; k++) {
      const st = await p.evaluate(PROBE);
      const sShip = await shoot(p, g.P, {});
      const sOff = await shoot(p, g.P, { crack: 0 });
      rungs.push({ k, st, ship: sShip.sha, off: sOff.sha });
      say(`  K ${String(k).padStart(2)}  remaining ${st.rem}  camY ${st.camY.toFixed(3)}  row ${st.row} y ${st.y.toFixed(2)}`);
      say(`        SHIP ${sShip.sha.slice(0, 16)}  ${tag(sShip.sha)}`);
      say(`        OFF  ${sOff.sha.slice(0, 16)}  ${tag(sOff.sha)}`);
      if (k < STEPS) await p.evaluate(STEP);
    }
    /* IS `paused` A REAL FREEZE? rung 0's state, held for a full second. */
    say('');
    say('  THE FREEZE CONTROL — the page left PAUSED for 1000 ms, then shot again');
    const before = await p.evaluate(PROBE);
    await sleep(1000);
    const after = await p.evaluate(PROBE);
    const sA = await shoot(p, g.P, {});
    await sleep(1000);
    const sB = await shoot(p, g.P, {});
    say(`     remaining ${before.rem} -> ${after.rem}   camY ${before.camY.toFixed(3)} -> ${after.camY.toFixed(3)}` +
        `   frame ${before.frame} -> ${after.frame}   paused ${after.paused}`);
    say(`     two shots 1000 ms apart identical? ${sA.sha === sB.sha ? 'YES, byte for byte' : 'NO — ' + sA.sha.slice(0, 16) + ' vs ' + sB.sha.slice(0, 16)}`);
    say('');
    await p.close();
    out.push({ page: pg, grab: fp256(g), rungs });
  }

  /* the ladder, as a table, with every recorded mode marked */
  say('THE LADDER, BOTH PAGES — is the map from K to the frame the same page to page?');
  say('-'.repeat(80));
  say('  K   remaining   SHIP              OFF               recorded?');
  for (let k = 0; k <= STEPS; k++) {
    for (const o of out) {
      const r = o.rungs[k];
      if (!r) continue;
      const t = [tag(r.ship), tag(r.off)].filter(Boolean).join(' | ');
      say(`  ${String(k).padStart(2)}  p${o.page} ${String(r.st.rem).padStart(5)}     ` +
          `${r.ship.slice(0, 16)}  ${r.off.slice(0, 16)}  ${t}`);
    }
  }
  say('');
  const hit = new Set();
  for (const o of out) for (const r of o.rungs)
    for (const s of [r.ship, r.off]) if (KNOWN[s.slice(0, 8)] && KNOWN[s.slice(0, 8)].startsWith('<<')) hit.add(s.slice(0, 8));
  say(`RECORDED FINGERPRINTS REPRODUCED ON THIS LADDER: ${[...hit].join(' ') || 'none'}`);
  writeFileSync(join(HERE, 'LADDER.json'), JSON.stringify(out, null, 1));
  writeFileSync(join(HERE, 'LADDER.txt'), L.join('\n') + '\n');
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
