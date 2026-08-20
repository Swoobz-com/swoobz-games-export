/* racex.mjs — JOB 3 FIX ROUND, MAJOR 4's EXPERIMENT.
 *
 * WHY A NEW FILE AND NOT crackbar.mjs's `race` MODE. crackbar's race mode writes
 * ONE fixed path, output/cracks/CRACKS-RACE.txt, so a second experiment would
 * destroy the first one's artefact — and this item needs FOUR named experiments
 * (term OFF / term ON) x (instrument BEFORE the fix / AFTER it) kept side by
 * side. It is NOT a second IO path: every frame here comes from
 * output/pitch/grab.mjs's grabOurs, the same PIN_ARGS, the same warmup(), the
 * same S.frame = 0 pin, the same `before` seam. grab.mjs stays the one way this
 * round obtains a board.
 *
 *   node racex.mjs <N> <TAG> [beforeJS]
 *
 * Records per fresh page: the raw-RGBA SHA-256, the camera's own pan, and
 * V.TEX.bakes() READ AFTER THE SHOT. bakes is the diagnostic that matters:
 * grabOurs' own G.render(S) re-bakes (CAM_Z 1.62 changes the bake's k), so
 *   bakes 2  the page's rAF loop had already baked once — it had painted
 *   bakes 1  ours was the FIRST bake this document ever ran — it had NOT
 * A page that has never painted rasterises every lazily-built sprite INSIDE the
 * measured frame, which is the mechanism this experiment is testing.
 *
 * Serves the repo READ-ONLY and writes only output/cracks/RACEX-<TAG>.txt.
 */
import { serveRepo, launch, warmup, grabOurs, fp256 } from '../pitch/grab.mjs';
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const N = Number(process.argv[2] || 30);
const TAG = process.argv[3] || 'X';
const BASE = process.argv[4] || null;
const PORT = Number(process.env.RACEX_PORT || 5851);

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  const HEAD = execSync('git rev-parse HEAD', { cwd: join(HERE, '..', '..', '..') }).toString().trim();
  const GBLOB = execSync('git hash-object swoobah-man/js/game.js', { cwd: join(HERE, '..', '..', '..') }).toString().trim();
  const IOBLOB = execSync('git hash-object swoobah-man/output/pitch/grab.mjs', { cwd: join(HERE, '..', '..', '..') }).toString().trim();
  say(`RACEX ${TAG} — repo HEAD ${HEAD}`);
  say(`      js/game.js blob      ${GBLOB}`);
  say(`      output/pitch/grab.mjs blob ${IOBLOB}   <- THE INSTRUMENT UNDER TEST`);
  say(`      before = ${BASE === null ? '(none — the shipped board)' : BASE}`);
  say(`      N = ${N} fresh pages, one browser process, PIN_ARGS + warmup() + S.frame = 0`);
  say('');

  const seen = new Map();
  const bakeHist = new Map();
  for (let t = 0; t < N; t++) {
    const p = await browser.newPage();
    const g = await grabOurs(p, PORT, BASE);
    const hh = fp256(g);
    const cam = await p.evaluate(() => {
      const V = window.SwoobahGame.VIEW;
      return { ...V.CAM.at(), bakes: V.TEX && V.TEX.bakes ? V.TEX.bakes() : null };
    });
    await p.close();
    seen.set(hh, (seen.get(hh) || 0) + 1);
    bakeHist.set(cam.bakes, (bakeHist.get(cam.bakes) || 0) + 1);
    say(`  render ${String(t).padStart(3)}  ${hh.slice(0, 16)}  camY ${cam.y.toFixed(6)}  bakes ${cam.bakes}`);
  }
  say('');
  say(`  distinct boards over ${N} fresh pages: ${seen.size}`);
  for (const [h, n] of [...seen.entries()].sort((a, b) => b[1] - a[1]))
    say(`    ${h}  x${n}`);
  say(`  bakes histogram: ${[...bakeHist.entries()].sort().map(([k, v]) => `${k}->${v}`).join('  ')}`);
  writeFileSync(join(HERE, `RACEX-${TAG}.txt`), out.join('\n') + '\n');
} finally {
  if (browser) await browser.close();
  server.close();
}
