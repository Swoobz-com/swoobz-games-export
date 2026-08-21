/* rvgrab.mjs — THE RESOLUTION ROUND'S ONE IO CALL.
 *
 * Writes FOUR raw-RGBA subjects into output/stonescale/resolve/ so that no
 * analysis file in this round ever opens a browser:
 *
 *   OURS-DOTSOFF.bin  our board, dots suppressed through grabOurs' `before`
 *                     seam (G.COIN.draw(false), js/game.js:9004). Tim's standing
 *                     rule: every art judgment is made dots-off. The stone count
 *                     runs on THIS one — a dot bead on a causeway is a bright
 *                     blob any seam segmenter would outline as a stone.
 *   OURS-DOTSON.bin   the same page, same camera, dots drawn. Kept because the
 *                     RULER (dot pitch) needs them, and because its SHA-256 is
 *                     the only way to prove which working tree was measured.
 *   REF.bin           characterpacman/map new.jpg   — the PRIMARY lava reference
 *   DOCK.bin          characterpacman/photo_2026-08-12_11-27-06.jpg — the DOCK
 *                     reference. Second reference, hard plank-against-water
 *                     edges, green dots that cannot be confused with the floor.
 *
 * ⚠ map.jpg NO LONGER EXISTS. Nothing here reads it, and this round calls none
 *   of _qa-mapref.mjs / _qa-rectify.mjs / _qa-ruinpal.mjs, all three of which
 *   still hard-code it and would fail on the missing file.
 *
 * ⚠ ref.jpg IS NOT GRABBED. It is Tim's annotated crop; his white ink is
 *   bright-on-dark and would corrupt any segmentation or bead detection. It was
 *   LOOKED AT and is not a measurement surface.
 *
 * Own port 5861 (the brief's 5860-5879 band), asserted free before binding and
 * closed in a finally. Writes only inside output/stonescale/resolve.
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveRepo, launch, warmup, grabOurs, fp256, blackCount, camHash, PIN_ARGS }
  from '../../pitch/grab.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 5861;
const REFDIR = 'C:\\Users\\Erstr\\OneDrive\\Bureaublad\\characterpacman\\';
export const PATH_REF = REFDIR + 'map new.jpg';
export const PATH_DOCK = REFDIR + 'photo_2026-08-12_11-27-06.jpg';

mkdirSync(HERE, { recursive: true });

/** assert the port is free BEFORE serveRepo binds it, so a collision is a loud
 *  failure rather than a second server quietly sharing a measurement. */
async function assertFree(port) {
  await new Promise((res, rej) => {
    const s = createServer();
    s.once('error', (e) => rej(new Error(`port ${port} is NOT free: ${e.code}`)));
    s.once('listening', () => s.close(() => res()));
    s.listen(port, '127.0.0.1');
  });
}

/** Decode ANY jpeg through the SAME Chrome that rendered our board, so the two
 *  subjects never differ by their codec or colour handling. Parameterised
 *  because this round has TWO references; grab.mjs's grabRef hard-codes one. */
async function grabJpg(page, path) {
  const b64 = (await readFile(path)).toString('base64');
  const o = await page.evaluate(async (uri) => {
    const img = await new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = uri;
    });
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let s = ''; const CH = 32768;
    for (let i = 0; i < d.length; i += CH) s += String.fromCharCode.apply(null, d.subarray(i, i + CH));
    return { w: c.width, h: c.height, b64: btoa(s) };
  }, `data:image/jpeg;base64,${b64}`);
  return { w: o.w, h: o.h, d: new Uint8ClampedArray(Buffer.from(o.b64, 'base64')) };
}

const wr = (name, img) =>
  writeFileSync(join(HERE, name), Buffer.from(img.d.buffer, img.d.byteOffset, img.d.length));

await assertFree(PORT);
const { server } = serveRepo(PORT);
let browser = null;
const LOG = [];
const say = (s) => { LOG.push(s); console.log(s); };
try {
  browser = await launch(PIN_ARGS);
  await warmup(browser, PORT);
  const page = await browser.newPage();

  const on = await grabOurs(page, PORT);
  const off = await grabOurs(page, PORT, 'G.COIN.draw(false);');
  const drawFlag = await page.evaluate(() => window.SwoobahGame.COIN.draw());
  const ref = await grabJpg(page, PATH_REF);
  const dock = await grabJpg(page, PATH_DOCK);

  const j = {
    oursOn: { w: on.w, h: on.h, fp: fp256(on), black: blackCount(on), camHash: camHash(on.P), P: on.P },
    oursOff: { w: off.w, h: off.h, fp: fp256(off), black: blackCount(off), camHash: camHash(off.P) },
    ref: { w: ref.w, h: ref.h, fp: fp256(ref), path: PATH_REF },
    dock: { w: dock.w, h: dock.h, fp: fp256(dock), path: PATH_DOCK },
    dotsDrawAfter: drawFlag, port: PORT, pinArgs: PIN_ARGS, when: new Date().toISOString(),
  };
  wr('OURS-DOTSON.bin', on); wr('OURS-DOTSOFF.bin', off);
  wr('REF.bin', ref); wr('DOCK.bin', dock);
  writeFileSync(join(HERE, 'SUBJECTS.json'), JSON.stringify(j, null, 1));

  say(`OURS dots-ON  ${on.w}x${on.h}  ${j.oursOn.fp}`);
  say(`OURS dots-OFF ${off.w}x${off.h}  ${j.oursOff.fp}`);
  say(`REF           ${ref.w}x${ref.h}  ${j.ref.fp}`);
  say(`DOCK          ${dock.w}x${dock.h}  ${j.dock.fp}`);
  say(`COIN.draw() read back after the dots-off grab: ${drawFlag}  (expect false)`);
  say(`camHash on/off ${j.oursOn.camHash} ${j.oursOff.camHash}  (expect equal)`);

  /* ── the cross-check that costs nothing: the PREVIOUS round wrote its own
   *    REF.bin from the same file through the same decoder. If my decode does
   *    not reproduce its hash, one of us is looking at a different picture. */
  try {
    const prev = JSON.parse(readFileSync(join(HERE, '..', 'SUBJECTS.json'), 'utf8'));
    say(`prev round REF fp ${prev.ref.fp}   ${prev.ref.fp === j.ref.fp ? 'MATCH' : '*** DIFFERS ***'}`);
    say(`prev round OURS-OFF fp ${prev.oursOff.fp}  ${prev.oursOff.fp === j.oursOff.fp ? 'MATCH' : '*** DIFFERS — the board moved ***'}`);
  } catch (e) { say('prev-round SUBJECTS.json unreadable: ' + e.message); }
  writeFileSync(join(HERE, 'GRAB.log'), LOG.join('\n') + '\n');
} finally {
  writeFileSync(join(HERE, 'GRAB.log'), LOG.join('\n') + '\n');   // log BEFORE teardown
  if (browser) await browser.close();
  server.close();
}
