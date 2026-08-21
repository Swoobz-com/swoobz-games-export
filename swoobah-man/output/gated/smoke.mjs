/* smoke.mjs — THE ONE CHECK THAT MAKES EVERY OTHER NUMBER IN THIS ROUND SAFE.
 *
 * `FACE_ON` is false on disk, so this round's edit to js/game.js MUST be a
 * NO-OP on the board that ships. That is not obvious and it is not free: the
 * edit adds a Float32Array per bake, three counters, two constants and a
 * multiplication inside the hottest loop in the renderer. Any one of them could
 * have perturbed a pixel.
 *
 * So it is PROVED rather than asserted, at the level the property is about: the
 * raw RGBA SHA-256 of a real posed frame, this file's js/game.js against
 * git HEAD's, served from the blob by f3lib.serveF — the same substitution and
 * the same assertion output/face3c/face3c.mjs used to prove S0 byte-identical
 * to the pre-face build. Same page pose, same clock pin, one variable: the FILE.
 *
 *   node output/gated/smoke.mjs
 */
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { launch, warmup, grabOurs, fp256 } from '../pitch/grab.mjs';
import { serveF } from '../face3c/f3lib.mjs';
import { HERE, ROOT, sourceConsts } from './glib.mjs';

const PORT = 5541;
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

const HEADSRC = execFileSync('git', ['show', 'HEAD:swoobah-man/js/game.js'],
  { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
const SRC = sourceConsts();

const browser = await launch();
let server = null;
const out = {};
try {
  async function shoot(src, before) {
    if (server) { await new Promise((r) => server.close(r)); server = null; }
    server = serveF(PORT, { src });
    await warmup(browser, PORT);
    const page = await browser.newPage();
    const img = await grabOurs(page, PORT, before);
    const st = await page.evaluate(() => {
      const R = window.SwoobahGame.VIEW.RECESS;
      return { face: R.face(), K: R.faceK(), gate: R.faceGate ? R.faceGate() : null };
    });
    await page.close();
    return { fp: fp256(img), st };
  }
  say('SMOKE — WITH FACE_ON false, THIS ROUND\'S js/game.js MUST RENDER THE SAME BYTES AS HEAD.');
  say('='.repeat(108));
  say(`FACE_ON on disk: ${SRC.FACE_ON} · FACE_K ${SRC.FACE_K} · gate [${SRC.FACE_CK0}, ${SRC.FACE_CK1}]`);
  say('');
  out.head = await shoot(HEADSRC, null);
  out.mine = await shoot(null, null);
  out.mineFaced = await shoot(null, 'V.RECESS.face(true);');
  say(`  git HEAD js/game.js          fp ${out.head.fp}   face ${out.head.st.face}  K ${out.head.st.K}`);
  say(`  THIS ROUND'S js/game.js      fp ${out.mine.fp}   face ${out.mine.st.face}  K ${out.mine.st.K}  gate [${out.mine.st.gate}]`);
  say(`  ... with face(true)          fp ${out.mineFaced.fp}   face ${out.mineFaced.st.face}  K ${out.mineFaced.st.K}`);
  say('');
  say(out.head.fp === out.mine.fp
    ? '  C1 PASS — BYTE-IDENTICAL. The edit is inert while the switch is false.'
    : '  C1 *** FAIL *** — the edit moved the shipped board with FACE_ON false.');
  say(out.mineFaced.fp !== out.mine.fp
    ? '  C2 PASS (must-fail control) — face(true) DOES move the bytes, so C1 is not a comparison of two dead switches.'
    : '  C2 *** BLIND *** — face(true) changed nothing, so C1 proves nothing.');
} finally {
  if (server) await new Promise((r) => server.close(r));
  await browser.close();
}
writeFileSync(join(HERE, 'SMOKE.json'), JSON.stringify({ SRC, out }, null, 1));
writeFileSync(join(HERE, 'SMOKE.txt'), L.join('\n') + '\n');
say('');
say('wrote SMOKE.json / SMOKE.txt');
