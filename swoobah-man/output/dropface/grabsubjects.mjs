/* grabsubjects.mjs — THE DROP FACE round's ONE IO call.
 *
 * Runs the PINNED instrument (output/pitch/grab.mjs: PIN_ARGS + warmup() +
 * S.frame = 0 + TEX.bakes() >= 1) exactly once, writes the raw RGBA of BOTH
 * subjects to disk beside a JSON carrying the projection ladders and the
 * raw-RGBA SHA-256 of each, and exits. Every other file in this directory reads
 * those .bin files and never opens a browser, so:
 *   - the board is grabbed ONCE and reused (the brief's requirement), and
 *   - no analysis rerun can silently measure a different frame.
 *
 * Own port 7731. Server closed in a finally. Writes only inside output/dropface.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveRepo, launch, warmup, grabOurs, grabRef, fp256, blackCount, camHash, PIN_ARGS }
  from '../pitch/grab.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 7731;
mkdirSync(HERE, { recursive: true });

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch(PIN_ARGS);
  await warmup(browser, PORT);
  const page = await browser.newPage();

  const ours = await grabOurs(page, PORT);
  const ref = await grabRef(page);

  const oursFp = fp256(ours), refFp = fp256(ref);
  writeFileSync(join(HERE, 'OURS.bin'), Buffer.from(ours.d.buffer, ours.d.byteOffset, ours.d.length));
  writeFileSync(join(HERE, 'REF.bin'), Buffer.from(ref.d.buffer, ref.d.byteOffset, ref.d.length));
  writeFileSync(join(HERE, 'SUBJECTS.json'), JSON.stringify({
    ours: { w: ours.w, h: ours.h, fp: oursFp, black: blackCount(ours), camHash: camHash(ours.P), P: ours.P },
    ref: { w: ref.w, h: ref.h, fp: refFp },
    port: PORT, pinArgs: PIN_ARGS,
  }, null, 1));
  console.log('OURS', ours.w, 'x', ours.h, oursFp);
  console.log('REF ', ref.w, 'x', ref.h, refFp);
  console.log('black', blackCount(ours), 'camHash', camHash(ours.P));
} finally {
  if (browser) await browser.close();
  server.close();
}
