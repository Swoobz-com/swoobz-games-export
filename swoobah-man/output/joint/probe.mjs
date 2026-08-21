/* probe.mjs — PREREG B2 FOR THE DEVICE ROUTE, AND THE SEAM'S OWN CONTROLS.
 *
 * Run BEFORE any sweep (house law 2: the control before the treatment). Four
 * arms, in this order:
 *
 *   1. UNPATCHED     js/game.js served byte-for-byte. The shipped board.
 *   2. PATCHED 0.469 the same value re-substituted through jlib.serveAt. If the
 *                    seam is inert at the identity value this frame is
 *                    BYTE-IDENTICAL to arm 1 — that is what makes arm 3 and the
 *                    sweep mean anything.
 *   3. PATCHED 1.000 THE ABSURD ARM. Whole-cell erosion: the field table at
 *                    js/game.js:2658-2661 and output/recess/inset.mjs both put
 *                    this near 6.5% geometric, i.e. almost no lava. If this
 *                    frame is not obviously different the substitution never
 *                    ran and every number after it is a lie (house law 3).
 *   4. PATCHED 0.300 the other end of the published table.
 *
 * Each arm reports RECESS_M as the PAGE sees it (V.RECESS.M), the geometric
 * lava fraction through the shipping code path (V.RECESS.lava(), which includes
 * the channel widening), the raw-RGBA fingerprint, and the VISIBLE warm
 * fraction under the target's own classifier.
 *
 *   node probe.mjs
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, warmup, grabOurs, grabRef, fp256, savePng } from '../pitch/grab.mjs';
import { oursRoi } from '../dropface/dflib.mjs';
import { serveAt, classify, shippedM, REF_ROI, HERE, f } from './jlib.mjs';

const PORT = 5447;
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

const MSHIP = shippedM();
say('PROBE — B2 for the device route, plus the substitution seam\'s own controls');
say('='.repeat(84));
say(`js/game.js:2682 declares RECESS_M = ${MSHIP}  (read from the file, not from prose)`);
say('');

const browser = await launch();
let server = null;
try {
  await (async () => { server = serveAt(PORT, null); })();
  await warmup(browser, PORT);

  /* the reference, decoded by the same Chrome (grab.mjs's own path) */
  const rp = await browser.newPage();
  const ref = await grabRef(rp);
  await rp.close();
  const RC = classify(ref);
  {
    let tot = 0, nw = 0, np = 0;
    for (let y = REF_ROI.y0; y < REF_ROI.y1; y++) for (let x = REF_ROI.x0; x < REF_ROI.x1; x++) {
      const i = y * ref.w + x; tot++; nw += RC.warm[i]; np += RC.pool[i];
    }
    say(`REFERENCE  ${ref.w}x${ref.h}  ROI ${REF_ROI.x0},${REF_ROI.y0} ${REF_ROI.x1 - REF_ROI.x0}x${REF_ROI.y1 - REF_ROI.y0} = ${tot} px`);
    say(`  WARM (isLavaPx, no component filter)  ${f(100 * nw / tot, 2)}%    <- output/tilemock/REF-PROFILE.txt says 22.0%`);
    say(`  POOL (components > 400 px)            ${f(100 * np / tot, 2)}%`);
    say('');
  }

  async function arm(tag, m) {
    if (server) { await new Promise((r) => server.close(r)); server = null; }
    server = serveAt(PORT, m);
    const page = await browser.newPage();
    const img = await grabOurs(page, PORT);
    const seen = await page.evaluate(() => {
      const V = window.SwoobahGame.VIEW;
      return { M: V.RECESS.M, on: V.RECESS.on, lavaShipped: V.RECESS.lava(), lavaAtM: V.RECESS.lava(V.RECESS.M) };
    });
    await page.close();
    const R = oursRoi(img);
    const C = classify(img);
    let tot = 0, nw = 0, np = 0;
    for (let i = 0; i < img.w * img.h; i++) { if (!R.roi[i]) continue; tot++; nw += C.warm[i]; np += C.pool[i]; }
    return { tag, m, img, seen, fp: fp256(img), roiPx: tot, warm: nw / tot, pool: np / tot };
  }

  const arms = [];
  arms.push(await arm('UNPATCHED   ', null));
  arms.push(await arm('PATCH 0.469 ', 0.469));
  arms.push(await arm('PATCH 1.000 ', 1.0));
  arms.push(await arm('PATCH 0.300 ', 0.3));

  say('OURS — the real rendered frame, 393x852 dpr 3, grab.mjs pose, CAM_Z 1.62');
  say('  arm            page V.RECESS.M   V.RECESS.lava()   V.RECESS.lava(M)   ROI warm%   ROI pool%   fp256');
  for (const a of arms) {
    say(`  ${a.tag}   ${f(a.seen.M, 3).padStart(13)}   ${f(100 * a.seen.lavaShipped, 2).padStart(14)}%  ${f(100 * a.seen.lavaAtM, 2).padStart(16)}%   ${f(100 * a.warm, 2).padStart(9)}%   ${f(100 * a.pool, 2).padStart(9)}%   ${a.fp.slice(0, 12)}`);
  }
  say('');
  say(`  ROI px (dflib.oursRoi, avatar box knocked out): ${arms[0].roiPx}`);
  say('');
  say('THE SEAM\'S OWN CONTROLS');
  say(`  inert at the identity value?  arm1 fp ${arms[0].fp.slice(0, 16)}  arm2 fp ${arms[1].fp.slice(0, 16)}  ${arms[0].fp === arms[1].fp ? 'IDENTICAL — the substitution is byte-neutral at 0.469' : '*** DIFFER — the seam is not inert, STOP ***'}`);
  say(`  absurd arm moved?             m 1.000 reads V.RECESS.M ${f(arms[2].seen.M, 3)} and geometric lava ${f(100 * arms[2].seen.lavaShipped, 2)}% against the shipped ${f(100 * arms[0].seen.lavaShipped, 2)}%  ${Math.abs(arms[2].warm - arms[0].warm) > 0.02 ? 'THE CHANGE RAN' : '*** DID NOT MOVE — STOP ***'}`);
  say('');
  say('B2 — DOES THE CLASSIFIER SEE ITS SUBJECT ON THE SHIPPED BOARD?');
  say(`  shipped board VISIBLE warm fraction   ${f(100 * arms[0].warm, 2)}%`);
  say(`  shipped board VISIBLE pool fraction   ${f(100 * arms[0].pool, 2)}%`);
  say(`  shipped board GEOMETRIC field (V.RECESS.lava(), channel widening in)   ${f(100 * arms[0].seen.lavaShipped, 2)}%`);
  say('  the record: HANDOFF.md:902 "lava area 24.38%" · js/game.js:2661 true-EDT 27.41% at m=0.469');
  say('  output/recess/inset.mjs re-run today: 27.41% at m=0.469 (constant m, no warp, no channel)');

  const p2 = await browser.newPage();
  for (const a of arms) await savePng(p2, join(HERE, `PROBE-${a.tag.trim().replace(/[ .]/g, '')}.png`), a.img);
  await p2.close();
  say('');
  say('wrote PROBE-*.png — one per arm, the raw device frames');
} finally {
  if (server) await new Promise((r) => server.close(r));
  await browser.close();
}
writeFileSync(join(HERE, 'PROBE.txt'), L.join('\n') + '\n');
