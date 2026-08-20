/* hookproof.mjs — C-S1's other half: DOES THE HOOK INVALIDATE UNCONDITIONALLY?
 *
 * §4.0a carry-item 1, in Tim's words: "an instrument hook that races at exactly
 * the shipped value is a stale-number generator, law (9)'s natural predator."
 * `VIEW.GRADE.wf()` and `VIEW.RECESS.baseAO()` drop the bakes only when the new
 * value DIFFERS from the current one, so probing the value already on disk
 * invalidates nothing and races the page's own rAF bake. PREREG-COBS C-S1
 * requires the COB_S hook to drop `recRaster` AND `texBake` UNCONDITIONALLY.
 *
 * "It returned the same fingerprint" does NOT prove that. A hook that did
 * nothing at all would also return the same fingerprint. So the proof is taken
 * off the renderer's own bake counter, `VIEW.TEX.bakes()`, which
 * `texBakeBoard()` increments the first time it builds a raster:
 *
 *   set the hook to the value it already holds  ->  render  ->  did bakes() move?
 *
 * AND IT CARRIES ITS OWN MUST-FAIL CONTROL. The identical experiment is run on
 * `VIEW.RECESS.baseAO`, which is CONDITIONAL by construction. If the control
 * also re-baked, the counter would not be measuring what this file claims.
 *
 * IO is output/pitch/grab.mjs — one path, pinned. The evidence is stashed on
 * `window` from inside grabOurs' own `before` seam and read back after, so the
 * measurement happens in the same frame the rest of the round photographs.
 */
import { serveRepo, launch, warmup, grabOurs, fp256 } from '../pitch/grab.mjs';
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 5917;
const out = [];
const say = (s = '') => { out.push(s); console.log(s); };

/* THE FIRST VERSION OF THIS PROBE FAILED ITS OWN CONTROL, AND THAT IS WHY THE
 * CONTROL IS HERE. It read `bakes()` immediately, called the hook, rendered,
 * and asked whether the counter moved — and the CONDITIONAL hook re-baked too.
 * The cause is not the hook: grabOurs sets `V.CAM.zoom(1.62)` BEFORE the
 * `before` string runs, which changes the bake's `k`, so the NEXT render owes a
 * re-bake whatever any hook does. The debt has to be paid before the counter
 * can mean anything. One leading `G.render(S)` absorbs it; everything after
 * that is attributable. (HANDOFF learning (2): run the control before the
 * treatment. It was run, it went red, and it was the instrument.) */
const probe = (call) => `
  window.__HP = {};
  G.render(S);                       /* absorb the zoom's own re-bake debt */
  __HP.before = V.TEX.bakes();
  ${call}
  __HP.afterHook = V.TEX.bakes();
  G.render(S);
  __HP.afterRender = V.TEX.bakes();
`;

const CASES = [
  ['cobS  — VALUE NO-OP', 'V.RECESS.cobS(V.RECESS.cobS());', true],
  ['bev   — VALUE NO-OP', 'V.RECESS.bev(V.RECESS.bev());', true],
  ['crackA— VALUE NO-OP (already unconditional, the pattern this follows)',
   'V.RECESS.crackA(V.RECESS.crackA());', true],
  ['baseAO— VALUE NO-OP (THE MUST-FAIL CONTROL: conditional by construction)',
   'V.RECESS.baseAO(V.RECESS.baseAO());', false],
];

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  const R3 = join(HERE, '..', '..', '..');
  say(`HOOKPROOF — repo HEAD ${execSync('git rev-parse HEAD', { cwd: R3 }).toString().trim()}`);
  say(`            js/game.js blob ${execSync('git hash-object swoobah-man/js/game.js', { cwd: R3 }).toString().trim()}`);
  say('');
  say('  hook                                                            bakes  hook  render  rebaked?  expected');
  let allOK = true;
  for (const [nm, call, wantRebake] of CASES) {
    const p = await browser.newPage();
    const g = await grabOurs(p, PORT, probe(call));
    const HP = await p.evaluate(() => window.__HP);
    await p.close();
    const rebaked = HP.afterRender > HP.afterHook;
    const ok = rebaked === wantRebake;
    if (!ok) allOK = false;
    say(`  ${nm.padEnd(62)} ${String(HP.before).padStart(4)}  ${String(HP.afterHook).padStart(4)}  ${String(HP.afterRender).padStart(6)}` +
        `   ${rebaked ? 'YES' : 'no '}       ${wantRebake ? 'YES' : 'no '}   ${ok ? 'OK' : '<-- WRONG'}`);
    say(`      raw-RGBA SHA-256 ${fp256(g)}`);
  }
  say('');
  say(`  ==> ${allOK ? 'THE TWO NEW HOOKS INVALIDATE UNCONDITIONALLY, AND THE CONTROL PROVES THE COUNTER CAN SAY "no".'
                     : 'FAIL — read the rows above before trusting any probe in this round.'}`);
  writeFileSync(join(HERE, 'HOOKPROOF.txt'), out.join('\n') + '\n');
} finally {
  if (browser) await browser.close();
  server.close();
}
