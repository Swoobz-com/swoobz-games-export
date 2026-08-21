/* grabface.mjs — THE FACE MATERIAL round's ONE IO call.
 *
 * Grabs OUR BOARD ONCE with the GATED FACE TURNED ON THROUGH THE RUNTIME HOOK
 * `V.RECESS.face(true)` (js/game.js:8783) — the source is NOT edited, FACE_ON
 * stays false on disk (js/game.js:3226, Tim's decision), and the hook drops
 * recRaster and texBake (js/game.js:8784) so the measured shot is re-baked
 * rather than stale.
 *
 * It runs the PINNED instrument (output/pitch/grab.mjs: PIN_ARGS + warmup() +
 * the ready condition + S.frame = 0), the same one output/dropface/OURS.bin was
 * taken through, so the shipped board and the face-on board are the same
 * picture with one variable moved.
 *
 * OWN PORT 5700-5729 (asserted free before binding, per this round's dev-hygiene
 * rule). Server closed in a finally. Writes only inside output/facemat.
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { createServer } from 'node:net';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveRepo, launch, warmup, grabOurs, fp256, blackCount, camHash, PIN_ARGS }
  from '../pitch/grab.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });

/** assert a port is free before binding it — another agent is on a port above
 *  5620 and this round may not collide with it. */
function free(port) {
  return new Promise((res) => {
    const s = createServer();
    s.once('error', () => res(false));
    s.once('listening', () => s.close(() => res(true)));
    s.listen(port, '127.0.0.1');
  });
}
let PORT = 0;
for (let p = 5700; p <= 5729; p++) if (await free(p)) { PORT = p; break; }
if (!PORT) throw new Error('no free port in 5700-5729');
console.log('port', PORT);

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch(PIN_ARGS);
  await warmup(browser, PORT);
  const page = await browser.newPage();

  /* THE ONE VARIABLE. grab.mjs:388 evaluates this source with (G, V, S) AFTER
   * the pose and BEFORE S.frame = 0 and G.render(S), so whatever it invalidates
   * is rebuilt for this shot. */
  const ours = await grabOurs(page, PORT, 'V.RECESS.face(true);');
  const faceOn = await page.evaluate(() => window.SwoobahGame.VIEW.RECESS.face());

  /* THE BUILD THIS SHOT WAS TAKEN OF, RECORDED IN THE SHOT'S OWN SIDECAR.
   * The first run of this file did NOT record it, and a concurrent agent
   * committed 49ae0d1 (RECESS_M 0.420) at 19:15:33 while that grab was in
   * flight, so that .bin could not be attributed to a build afterwards and was
   * thrown away. A capture whose subject cannot be named is not a measurement. */
  const blob = createHash('sha256').update(readFileSync(join(HERE, '..', '..', 'js', 'game.js'))).digest('hex');
  let head = 'n/a';
  try { head = execSync('git rev-parse --short HEAD', { cwd: join(HERE, '..', '..', '..') }).toString().trim(); } catch { /* not a repo */ }
  let dirty = 'n/a';
  try { dirty = execSync('git status --porcelain swoobah-man/js/', { cwd: join(HERE, '..', '..', '..') }).toString().trim() || 'clean'; } catch { /* not a repo */ }

  const fp = fp256(ours);
  writeFileSync(join(HERE, 'OURS-FACE.bin'), Buffer.from(ours.d.buffer, ours.d.byteOffset, ours.d.length));
  writeFileSync(join(HERE, 'OURS-FACE.json'), JSON.stringify({
    w: ours.w, h: ours.h, fp, faceOn, black: blackCount(ours), camHash: camHash(ours.P),
    gameBlob: blob, head, jsWorkingTree: dirty, grabbedAt: new Date().toISOString(),
    P: ours.P, port: PORT, pinArgs: PIN_ARGS, hook: 'V.RECESS.face(true)',
  }, null, 1));
  console.log('game.js sha256[0:12]', blob.slice(0, 12), '  HEAD', head, '  js/ tree', dirty);
  console.log('OURS-FACE', ours.w, 'x', ours.h, fp);
  console.log('FACE_ON reported by the page:', faceOn);
  console.log('black', blackCount(ours), 'camHash', camHash(ours.P));
} finally {
  if (browser) await browser.close();
  server.close();
}
