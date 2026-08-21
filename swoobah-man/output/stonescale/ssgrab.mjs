/* ssgrab.mjs — THE STONE SCALE round's ONE IO call.
 *
 * Runs the PINNED instrument (output/pitch/grab.mjs: PIN_ARGS + warmup() +
 * S.frame = 0 + TEX.bakes() >= 1) once and writes THREE raw RGBA subjects:
 *
 *   OURS-DOTSON.bin   the shipped board exactly as grabOurs renders it. Kept
 *                     ONLY so its SHA-256 can be compared against the board the
 *                     DROP FACE round measured (SUBJECTS.json fp) — i.e. so
 *                     this round can prove it is looking at the same working
 *                     tree, rather than asserting it.
 *   OURS-DOTSOFF.bin  the same page, same camera, ONE draw call suppressed via
 *                     grabOurs' `before` seam (G.COIN.draw(false), the switch
 *                     declared at js/game.js:9004). Tim's standing rule: every
 *                     art judgment is made dots-off. The stone measurement runs
 *                     on THIS one, because a dot bead sitting on a causeway is
 *                     a bright blob the seam detector would read as a stone.
 *   REF.bin           characterpacman/map new.jpg, decoded by the SAME Chrome.
 *
 * The DOTS-ON board is ALSO what the reference's ruler needs an analogue of:
 * ruler (a) is dot pitch, and our board's dots are only in the dots-on frame.
 * Two frames off ONE page, one variable between them.
 *
 * Own port 5821 (the brief's 5820-5839 band). Server closed in a finally.
 * Writes only inside output/stonescale.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveRepo, launch, warmup, grabOurs, grabRef, fp256, blackCount, camHash, PIN_ARGS }
  from '../pitch/grab.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 5821;
mkdirSync(HERE, { recursive: true });

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch(PIN_ARGS);
  await warmup(browser, PORT);
  const page = await browser.newPage();

  /* dots ON first, on a fresh page, so its bytes are the ones grabOurs has
   * always produced with no `before` argument at all. */
  const on = await grabOurs(page, PORT);
  /* dots OFF: the SAME page re-driven through grabOurs (which re-navigates and
   * re-poses), with the one line. */
  const off = await grabOurs(page, PORT, 'G.COIN.draw(false);');
  /* assert the switch actually took, read back out of the page */
  const drawFlag = await page.evaluate(() => window.SwoobahGame.COIN.draw());
  const ref = await grabRef(page);

  const j = {
    oursOn: { w: on.w, h: on.h, fp: fp256(on), black: blackCount(on), camHash: camHash(on.P), P: on.P },
    oursOff: { w: off.w, h: off.h, fp: fp256(off), black: blackCount(off), camHash: camHash(off.P) },
    ref: { w: ref.w, h: ref.h, fp: fp256(ref) },
    dotsDrawAfter: drawFlag,
    port: PORT, pinArgs: PIN_ARGS,
  };
  writeFileSync(join(HERE, 'OURS-DOTSON.bin'), Buffer.from(on.d.buffer, on.d.byteOffset, on.d.length));
  writeFileSync(join(HERE, 'OURS-DOTSOFF.bin'), Buffer.from(off.d.buffer, off.d.byteOffset, off.d.length));
  writeFileSync(join(HERE, 'REF.bin'), Buffer.from(ref.d.buffer, ref.d.byteOffset, ref.d.length));
  writeFileSync(join(HERE, 'SUBJECTS.json'), JSON.stringify(j, null, 1));

  console.log('OURS dots-ON ', on.w, 'x', on.h, j.oursOn.fp);
  console.log('OURS dots-OFF', off.w, 'x', off.h, j.oursOff.fp);
  console.log('REF          ', ref.w, 'x', ref.h, j.ref.fp);
  console.log('COIN.draw() read back after the off grab:', drawFlag, '(expect false)');
  console.log('camHash on/off', j.oursOn.camHash, j.oursOff.camHash);
} finally {
  if (browser) await browser.close();
  server.close();
}
