/* sweep.mjs — B1, B2 AND THE THRESHOLD SWEEP, ALL IN ONE RUN.
 *
 * PREREG output/gated/PREREG.txt B1/B2 and "THE MAKER CHOOSES THE THRESHOLD AND
 * MUST DEFEND IT AS A MEASUREMENT". House law (1): the control is measured in
 * the SAME run, never carried over — so arm S0 is the shipped board (face off)
 * and every number below is read against it and not against the record.
 *
 * THE STATISTIC IS NOT THIS FILE'S. `window.__J` is lifted verbatim out of
 * output/face3c/census3c.mjs at run time by glib.censusKit(), delimiters
 * asserted; the frame, the pose, the Bayes-error threshold search, the shuffled
 * must-fail control and isLavaPx are byte-for-byte that file's. What this file
 * owns is the ARM LIST, which is the round's variable.
 *
 * THE ARMS, and why each is here rather than for completeness:
 *   S0   the shipped board. B1's and B2's baseline. Face off.
 *   U    THE FACE, UNGATED, at K = 0.367. This is the arm that separates the two
 *        candidate explanations. PREREG did the arithmetic that says lowering K
 *        cannot save the veins; this arm is that arithmetic MEASURED, and if the
 *        veins come back alive here then the gate is not what saved them and the
 *        whole round's claim is wrong. It is served through the gate's own
 *        variable (faceGate(9, 9) — no board produces ck > 1, so the ramp never
 *        starts) so that U and every G arm differ in ONE number.
 *   G*   the gated face at each candidate threshold. FACE_CK1, the value where
 *        the face reaches zero, is the swept one; the ramp keeps its width.
 *
 *   node output/gated/sweep.mjs
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { CHROME, PIN_ARGS } from '../pitch/grab.mjs';
import { serveF } from '../face3c/f3lib.mjs';
import { censusKit, censusPose, sourceConsts, HERE, f, pad } from './glib.mjs';

const PORT = 5531;
const { CSS_W, DPR, DEV_W, SPOT } = censusPose();
const KIT = censusKit();
const SRC = sourceConsts();

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

/* the ramp width, held constant across the sweep so ONE number moves. 0.20 is
 * the width on disk (FACE_CK1 - FACE_CK0) and it is not itself swept: see the
 * report — the taper's length is a look question and the kill point is the
 * playability one. */
const WIDTH = +(SRC.FACE_CK1 - SRC.FACE_CK0).toFixed(6);
const T1S = [0.30, 0.40, 0.50, 0.60, 0.70];

const ARMS = [
  ['S0 SHIPPED (control)  ', 'face(false);', null],
  ['U  face, UNGATED      ', 'faceGate(9, 9); R.face(true);', null],
  ...T1S.map((t1) => [
    `G  gate ck1 ${t1.toFixed(2)}       `,
    `faceGate(${(t1 - WIDTH).toFixed(4)}, ${t1.toFixed(4)}); R.face(true);`, t1]),
];

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...PIN_ARGS], protocolTimeout: 900000 });
let server = null;
const out = [];
try {
  server = serveF(PORT, {});
  say('THE GATED FACE — B1 (THE VEINS), B2 (THE CENSUS) AND THE THRESHOLD SWEEP, ONE RUN.');
  say('='.repeat(122));
  say(`js/game.js as it stands: FACE_ON ${SRC.FACE_ON} · FACE_K ${SRC.FACE_K} (anchor ${SRC.FACE_K_ANCH})`
    + ` · FACE_CK0 ${SRC.FACE_CK0} · FACE_CK1 ${SRC.FACE_CK1} · RECESS_M ${SRC.RECESS_M}`);
  say(`board rendered at ${DEV_W} device px, shown at ${CSS_W} CSS px, coins off, cast hidden; ramp width held at ${WIDTH}.`);
  say('statistic: output/face3c/census3c.mjs\'s own KIT, extracted at run time, delimiters asserted.');
  say('');
  for (const [tag, set] of ARMS) {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
    await page.waitForFunction(() => {
      const g = window.SwoobahGame;
      return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.TEX && g.VIEW.TEX.bakes() >= 1);
    }, { timeout: 30000 });
    await page.evaluate(`(function(){var R=window.SwoobahGame.VIEW.RECESS; R.${set}}())`);
    const r = await page.evaluate((DEV_W2, CSS_W2, SPOT2, KIT2) => {
      // eslint-disable-next-line no-eval
      (0, eval)(KIT2);
      const R = window.SwoobahGame.VIEW.RECESS;
      return {
        M: R.M, face: R.face(), gate: R.faceGate(), K: R.faceK(), comp: R.faceComp(),
        live: window.__J.legibility(true, false, DEV_W2, CSS_W2, SPOT2),
        ctl: window.__J.legibility(true, true, DEV_W2, CSS_W2, SPOT2),
        veins: window.__J.veins(DEV_W2),
        counts: R.counts(),
      };
    }, DEV_W, CSS_W, SPOT, KIT);
    await page.close();
    out.push({ tag, ...r });
    say(`  ${tag} gate [${f(r.gate[0], 3)}, ${f(r.gate[1], 3)}]  face px ${pad(r.counts.face, 8)}`
      + `  edge ${pad(r.counts.edge, 6)} on ${pad(r.counts.edgeOn, 6)}  sum ${f(r.counts.edgeGate, 1)}`
      + `  WRONG ${pad(r.live.wrong, 4)} of ${r.live.cells}  (shuffled ${pad(r.ctl.wrong, 4)})`
      + `  deadH ${pad(r.veins.deadH, 3)}/${r.veins.nH}  deadV ${pad(r.veins.deadV, 3)}/${r.veins.nV}`);
  }
} finally {
  if (server) await new Promise((r) => server.close(r));
  await browser.close();
}

const S0 = out[0], U = out[1];
const faceU = U.counts.face;
say('');
say('B1 — THE VEIN DOWN EVERY 1-CELL WALL. The bound: 0 dead BEYOND the shipped board\'s own baseline.');
say('  arm                     HORIZONTAL n / dead / med / p10        VERTICAL n / dead / med / p10     B1');
for (const o of out) {
  const ok = o.veins.deadH <= S0.veins.deadH && o.veins.deadV <= S0.veins.deadV;
  say(`  ${o.tag} ${pad(o.veins.nH, 7)} /${pad(o.veins.deadH, 4)} / ${f(o.veins.medH, 4)} / ${f(o.veins.p10H, 4)}`
    + `      ${pad(o.veins.nV, 7)} /${pad(o.veins.deadV, 4)} / ${f(o.veins.medV, 4)} / ${f(o.veins.p10V, 4)}`
    + `   ${o === S0 ? 'baseline' : ok ? 'PASS' : 'FAIL'}`);
}
say('  the S0 row is the control: it must show the veins ALIVE, or the clause has no instrument.');
say('  the U row is the SECOND control: the face WITHOUT the gate must still kill them, or the gate is not the cause.');
say('');
say('B2 — ROUTE-vs-LAVA. PREREG B2 STOPS THE ROUND above 40 of 1150.');
for (const o of out)
  say(`  ${o.tag} ${pad(o.live.wrong, 4)} of ${o.live.cells}   err ${f(o.live.errPct, 2)}%   gap ${f(o.live.gapRatio, 3)}`
    + `   shuffled ${pad(o.ctl.wrong, 4)}   ${o.live.wrong > 40 ? '*** OVER THE BOUND ***' : 'under the bound'}`);
say('');
say('THE SWEEP — what each threshold buys and what it costs. Face fraction is against the UNGATED face.');
say('  FACE_CK1   face px    frac of ungated   edges with a face   mean gate   deadH   deadV   ROUTE-vs-LAVA');
for (const o of out.slice(2)) {
  const c = o.counts;
  say(`  ${f(o.gate[1], 3)}      ${pad(c.face, 8)}   ${f(c.face / faceU, 4)}            `
    + `${f(c.edgeOn / c.edge, 4)} (${c.edgeOn}/${c.edge})   ${f(c.edgeGate / c.edge, 4)}      `
    + `${pad(o.veins.deadH, 4)}   ${pad(o.veins.deadV, 4)}    ${pad(o.live.wrong, 4)} of ${o.live.cells}`);
}
say('');
const ok = out.slice(2).filter((o) => o.veins.deadH <= S0.veins.deadH && o.veins.deadV <= S0.veins.deadV && o.live.wrong <= 40);
if (ok.length) {
  const best = ok.reduce((a, b) => (b.counts.face > a.counts.face ? b : a));
  say(`THE THRESHOLD THAT SHIPS: FACE_CK1 = ${f(best.gate[1], 3)} — the widest gate that clears BOTH bars,`);
  say(`  keeping ${f(100 * best.counts.face / faceU, 1)}% of the ungated face at a census of ${best.live.wrong} of ${best.live.cells}.`);
} else {
  say('NO THRESHOLD CLEARS BOTH BARS. The switch stays false and this is TIM\'S CALL, not the maker\'s.');
}
writeFileSync(join(HERE, 'SWEEP.json'), JSON.stringify({ SRC, WIDTH, DEV_W, CSS_W, SPOT, out }, null, 1));
writeFileSync(join(HERE, 'SWEEP.txt'), L.join('\n') + '\n');
say('');
say('wrote SWEEP.json / SWEEP.txt');
