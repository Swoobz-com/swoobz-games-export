/* firstbake.mjs — MAJOR 4, THE DETERMINISTIC HALF.
 *
 * WHY THIS FILE EXISTS. The frame race is a RACE, and a race is measured badly
 * by counting it: its rate is a property of how busy the machine was, not of the
 * code. On this machine, idle, it did not fire once in 120 fresh pages (see
 * RACEX-BEFORE-OFF.txt) while the verifier saw it at 1 in 30 — so a null "after"
 * arm proves nothing on its own, because the "before" arm is null too.
 *
 * SO THE MECHANISM IS FORCED INSTEAD OF WAITED FOR. The claim under test is
 * exactly this: grab.mjs's ready-condition waits for COIN.ready(), SwoobahCast
 * and VIEW.CAM but NOT for the page to have PAINTED, so a page whose own rAF
 * loop has not yet run its first frame is measured with every lazily-built
 * sprite (dotBead() at js/game.js:5981, guarded by `beadTried`) rasterising
 * INSIDE the measured frame.
 *
 * THE ONE VARIABLE IS THE PAGE'S FIRST rAF, DELAYED BY A FIXED 3000 ms.
 * `window.requestAnimationFrame` is wrapped so its FIRST call is deferred; every
 * later call is the real one. The game loop schedules itself recursively, so
 * that defers the page's whole paint loop past any plausible ready-condition
 * without changing a single line of the renderer, the shot, the pose, the clock
 * pin or the hash. It is a PERTURBATION OF THE PAGE, applied by the experiment,
 * and it is not part of the pinned instrument: no measured row in this round is
 * taken through it.
 *
 * EVERY FRAME STILL COMES FROM output/pitch/grab.mjs's grabOurs. The delay is
 * installed with page.evaluateOnNewDocument BEFORE grabOurs navigates, so
 * grabOurs itself is untouched and unforked.
 *
 *   node firstbake.mjs <TAG> [N]
 *
 * READ IT LIKE THIS:
 *   DELAYED cell, bakes 1  the page had never painted -> the defect's condition
 *   DELAYED cell, bakes 2  the ready-condition waited for a paint -> FIXED
 */
import { serveRepo, launch, warmup, grabOurs, fp256 } from '../pitch/grab.mjs';
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const TAG = process.argv[2] || 'X';
const N = Number(process.argv[3] || 4);
const PORT = Number(process.env.FIRSTBAKE_PORT || 5853);
const DELAY_MS = 3000;

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };

/* the delay, as a string so it can be printed verbatim next to its result */
const DELAY_SRC = `(() => {
  const raf = window.requestAnimationFrame.bind(window);
  let first = true;
  window.requestAnimationFrame = (cb) => {
    if (first) { first = false; return setTimeout(() => raf(cb), ${DELAY_MS}); }
    return raf(cb);
  };
})()`;

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  const R3 = join(HERE, '..', '..', '..');
  say(`FIRSTBAKE ${TAG} — repo HEAD ${execSync('git rev-parse HEAD', { cwd: R3 }).toString().trim()}`);
  say(`          js/game.js blob            ${execSync('git hash-object swoobah-man/js/game.js', { cwd: R3 }).toString().trim()}`);
  say(`          output/pitch/grab.mjs blob ${execSync('git hash-object swoobah-man/output/pitch/grab.mjs', { cwd: R3 }).toString().trim()}   <- THE INSTRUMENT UNDER TEST`);
  say(`          the perturbation: the page's FIRST requestAnimationFrame deferred ${DELAY_MS} ms`);
  say(`          ${DELAY_SRC.replace(/\s+/g, ' ')}`);
  say('');

  for (const [cellName, delayed, before] of [
    ['NORMAL  · term ON  (shipped board)', false, null],
    ['DELAYED · term ON  (shipped board)', true, null],
    ['NORMAL  · term OFF (crackA 0)', false, 'V.RECESS.crackA(0);'],
    ['DELAYED · term OFF (crackA 0)', true, 'V.RECESS.crackA(0);'],
  ]) {
    say(`  ${cellName}`);
    const seen = new Map();
    for (let t = 0; t < N; t++) {
      const p = await browser.newPage();
      if (delayed) await p.evaluateOnNewDocument(DELAY_SRC);
      let g = null, err = null;
      try { g = await grabOurs(p, PORT, before); } catch (e) { err = e.message; }
      const cam = g ? await p.evaluate(() => {
        const V = window.SwoobahGame.VIEW;
        return { bakes: V.TEX && V.TEX.bakes ? V.TEX.bakes() : null };
      }) : { bakes: null };
      await p.close();
      if (err) { say(`    run ${t}  THREW: ${err}`); continue; }
      const hh = fp256(g);
      seen.set(hh, (seen.get(hh) || 0) + 1);
      say(`    run ${t}  ${hh.slice(0, 16)}  bakes ${cam.bakes}`);
    }
    say(`    distinct over ${N}: ${seen.size}   ${[...seen.entries()].map(([h, n]) => `${h.slice(0, 16)} x${n}`).join('  ')}`);
    say('');
  }
  writeFileSync(join(HERE, `FIRSTBAKE-${TAG}.txt`), out.join('\n') + '\n');
} finally {
  if (browser) await browser.close();
  server.close();
}
