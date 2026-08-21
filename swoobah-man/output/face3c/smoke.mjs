/* smoke.mjs — THE SEAM'S OWN CONTROLS, RUN BEFORE ANY MEASUREMENT.
 *
 * House law (2): a number that does not move at all may be a change that never
 * ran; house law (1): the control before the treatment. Five arms, in order:
 *
 *   0. GIT        js/game.js at HEAD, i.e. the file BEFORE this round. The
 *                 shipped board, served from the blob and not from disk.
 *   1. S0         the NEW file with face(false) + farTrough(false).
 *                 MUST be byte-identical to arm 0 or the ladder is measuring
 *                 two different boards and nothing after it means anything.
 *   2. S1         + the face.
 *   3. S2         + the far-trough sign.
 *   4. ABSURD     the face at K = 2.0. If this frame is not obviously different
 *                 the substitution never ran.
 *
 * node output/face3c/smoke.mjs
 */
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, warmup, grabOurs, fp256, savePng } from '../pitch/grab.mjs';
import { serveF, HERE, ROOT, f } from './f3lib.mjs';

const PORT = 5473;
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

const GIT_SRC = execSync('git show HEAD:swoobah-man/js/game.js',
  { cwd: join(ROOT, '..'), maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
const HEAD = execSync('git rev-parse --short HEAD', { cwd: join(ROOT, '..') }).toString().trim();

say('SMOKE — the drop face seams, and their own controls');
say('='.repeat(96));
say(`git HEAD ${HEAD} — arm 0 is js/game.js AT THAT COMMIT (${GIT_SRC.length} bytes)`);
say('');

const ARMS = [
  ['0 GIT     ', GIT_SRC, ''],
  ['1 S0      ', null, 'V.RECESS.face(false); V.RECESS.farTrough(false);'],
  ['2 S1      ', null, 'V.RECESS.face(true);  V.RECESS.farTrough(false);'],
  ['3 S2      ', null, 'V.RECESS.face(true);  V.RECESS.farTrough(true);'],
  ['4 ABSURD  ', null, 'V.RECESS.face(true);  V.RECESS.farTrough(true); V.RECESS.faceK(2.0);'],
];

const browser = await launch();
let server = null;
try {
  server = serveF(PORT, {});
  await warmup(browser, PORT);
  const out = [];
  for (const [tag, src, before] of ARMS) {
    if (server) { await new Promise((r) => server.close(r)); server = null; }
    server = serveF(PORT, { src });
    const page = await browser.newPage();
    const img = await grabOurs(page, PORT, before || null);
    const seen = await page.evaluate(() => {
      const V = window.SwoobahGame.VIEW, R = V.RECESS;
      return {
        face: R.face ? R.face() : null, K: R.faceK ? R.faceK() : null,
        comp: R.faceComp ? R.faceComp() : null, far: R.farTrough ? R.farTrough() : null,
        counts: R.counts ? R.counts() : null, M: R.M,
      };
    });
    await page.close();
    out.push({ tag, img, seen, fp: fp256(img) });
  }

  say('  arm          face   K       farTrough   M       board-space face px   face/(face+lava)   fp256');
  for (const a of out) {
    const c = a.seen.counts;
    const fr = c ? c.face / (c.face + c.lava) : NaN;
    say(`  ${a.tag}  ${String(a.seen.face).padStart(5)}   ${f(a.seen.K, 3)}   ${String(a.seen.far).padStart(9)}   ${f(a.seen.M, 3)}   ` +
        `${String(c ? c.face : 'n/a').padStart(19)}   ${f(100 * fr, 2).padStart(15)}%   ${a.fp.slice(0, 16)}`);
  }
  say('');
  say('THE CONTROLS');
  const same = out[0].fp === out[1].fp;
  say(`  C1  S0 (both switches off) vs the GIT file:  ${same ? 'BYTE-IDENTICAL — the seams are inert when off' : '*** DIFFER — STOP, the OFF state is not the shipped board ***'}`);
  say(`      ${out[0].fp}`);
  say(`      ${out[1].fp}`);
  say(`  C2  S1 vs S0:      ${out[2].fp !== out[1].fp ? 'MOVED — the face ran' : '*** IDENTICAL — the face never ran ***'}`);
  say(`  C3  S2 vs S1:      ${out[3].fp !== out[2].fp ? 'MOVED — the sign ran' : '*** IDENTICAL — the sign never ran ***'}`);
  say(`  C4  ABSURD vs S2:  ${out[4].fp !== out[3].fp ? 'MOVED — faceK is live' : '*** IDENTICAL — faceK is dead ***'}`);
  if (out[3].seen.counts && out[4].seen.counts)
    say(`      face px ${out[3].seen.counts.face} -> ${out[4].seen.counts.face} at K 2.0`);
  say('');
  const p2 = await browser.newPage();
  for (const a of out) await savePng(p2, join(HERE, `SMOKE-${a.tag.trim().replace(/ /g, '')}.png`), a.img);
  await p2.close();
  say('wrote SMOKE-*.png');
} finally {
  if (server) await new Promise((r) => server.close(r));
  await browser.close();
}
writeFileSync(join(HERE, 'SMOKE.txt'), L.join('\n') + '\n');
