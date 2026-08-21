/* portcheck.mjs — IS field.mjs REALLY js/game.js's FIELD?
 *
 * The port is compared against the live renderer's own seam, V.RECESS.lava(),
 * in the SAME browser process the device route uses, at four insets and in both
 * of the function's two modes (shipped geometry with the channel widening, and
 * an explicitly pinned constant m). A port that agrees with the thing it ports
 * at eight points is a measurement. This is B2 for route A.
 *
 *   node portcheck.mjs
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, warmup, grabOurs } from '../pitch/grab.mjs';
import { serveAt, HERE, f } from './jlib.mjs';
import { recessField, lavaMask } from './field.mjs';

const PORT = 5453;
const MS = [0.300, 0.400, 0.469, 1.000];
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

say('PORTCHECK — field.mjs against js/game.js\'s own V.RECESS.lava(), eight points.');
say('='.repeat(96));
const t0 = Date.now();
const F = recessField();
say(`field.mjs built the field in ${Date.now() - t0} ms: ${F.w}x${F.h} samples, pad ${F.pad}, P ${F.P}`);
say('');

const browser = await launch();
let server = null;
try {
  server = serveAt(PORT, null);
  await warmup(browser, PORT);
  say('  m       PAGE lava()   PORT (channel)   PAGE lava(m)   PORT (constant m)');
  for (const m of MS) {
    if (server) { await new Promise((r) => server.close(r)); server = null; }
    server = serveAt(PORT, m);
    const page = await browser.newPage();
    await grabOurs(page, PORT);
    const seen = await page.evaluate(() => {
      const V = window.SwoobahGame.VIEW;
      return { M: V.RECESS.M, ship: V.RECESS.lava(), atM: V.RECESS.lava(V.RECESS.M) };
    });
    await page.close();
    if (Math.abs(seen.M - m) > 1e-9) throw new Error('substitution did not run');
    const a = lavaMask(F, m, false).frac;
    const b = lavaMask(F, m, true).frac;
    say(`  ${f(m, 3)}   ${f(100 * seen.ship, 4).padStart(9)}%   ${f(100 * a, 4).padStart(12)}%   ${f(100 * seen.atM, 4).padStart(10)}%   ${f(100 * b, 4).padStart(15)}%   Δ ${f(100 * (a - seen.ship), 4)} / ${f(100 * (b - seen.atM), 4)} pts`);
  }
} finally {
  if (server) await new Promise((r) => server.close(r));
  await browser.close();
}
writeFileSync(join(HERE, 'PORTCHECK.txt'), L.join('\n') + '\n');
