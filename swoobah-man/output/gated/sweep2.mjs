/* sweep2.mjs — THE BOTTOM OF THE CURVE. Does ANY gate bring B2 under 40?
 *
 * SWEEP.txt swept FACE_CK1 over 0.30..0.70 at a fixed ramp width of 0.20 and
 * every arm read OVER the bound — the tightest of them, 0.30, at 43 of 1150.
 * A sweep whose whole range fails has not found the answer, it has found that
 * the range was wrong, so this file finishes the job the PREREG asked for
 * rather than reporting a truncated table. Two things are added and both are
 * necessary:
 *
 *   THE CLOSED CONTROL, faceGate(0, 0). Every ck a board produces is >= 0, so
 *   the ramp is degenerate and no crossing gets a face. It MUST reproduce S0's
 *   census exactly. If it does not, the census is responding to something other
 *   than the face and every number in both sweeps is about the wrong variable.
 *   This is the arm that makes the rest of the table interpretable, and it costs
 *   one page.
 *
 *   THE [0, t1] FAMILY. SWEEP.txt held the ramp WIDTH at 0.20, which means its
 *   0.30 arm had FACE_CK0 = 0.10 — a face still at FULL height on every pool
 *   edge under ck 0.10. Pushing that family further down would take FACE_CK0
 *   NEGATIVE, and a negative FACE_CK0 scales the face down EVERYWHERE, on pool
 *   edges included. That is not a gate, it is K by another name, and K IS TIM'S
 *   AND IS NOT A FREE PARAMETER THIS ROUND. So the family swept here pins
 *   FACE_CK0 = 0 — full height only where the mass is unambiguously a pool, and
 *   a taper the whole rest of the way — which is the tightest gate expressible
 *   WITHOUT touching the height law. If this family cannot clear 40 either, then
 *   no admissible gate can, and that is a result and not a failure to tune.
 *
 *   node output/gated/sweep2.mjs
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { CHROME, PIN_ARGS } from '../pitch/grab.mjs';
import { serveF } from '../face3c/f3lib.mjs';
import { censusKit, censusPose, sourceConsts, HERE, f, pad } from './glib.mjs';

const PORT = 5533;
const { CSS_W, DEV_W, SPOT } = censusPose();
const KIT = censusKit();
const SRC = sourceConsts();

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

const T1S = (process.argv.slice(2).map(Number).filter(Number.isFinite).length ? process.argv.slice(2).map(Number).filter(Number.isFinite) : [0.20, 0.30, 0.40, 0.50, 0.60, 0.72]);
const ARMS = [
  ['S0 SHIPPED (control)  ', 'face(false);'],
  ['C  gate CLOSED        ', 'faceGate(0, 0); R.face(true);'],
  ...T1S.map((t1) => [`F  gate [0, ${t1.toFixed(2)}]      `, `faceGate(0, ${t1.toFixed(4)}); R.face(true);`]),
];

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...PIN_ARGS], protocolTimeout: 900000 });
let server = null;
const out = [];
try {
  server = serveF(PORT, {});
  say('THE BOTTOM OF THE CURVE — the [0, t1] gate family, plus the CLOSED control.');
  say('='.repeat(122));
  say(`js/game.js: FACE_K ${SRC.FACE_K} (anchor ${SRC.FACE_K_ANCH}) · RECESS_M ${SRC.RECESS_M}. FACE_CK0 pinned at 0 — see the header.`);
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
      return { gate: R.faceGate(), face: R.face(),
        live: window.__J.legibility(true, false, DEV_W2, CSS_W2, SPOT2),
        veins: window.__J.veins(DEV_W2), counts: R.counts() };
    }, DEV_W, CSS_W, SPOT, KIT);
    await page.close();
    out.push({ tag, ...r });
    say(`  ${tag} gate [${f(r.gate[0], 3)}, ${f(r.gate[1], 3)}]  face px ${pad(r.counts.face, 8)}`
      + `  edges with a face ${pad(r.counts.edgeOn, 6)}/${r.counts.edge}`
      + `  WRONG ${pad(r.live.wrong, 4)} of ${r.live.cells}`
      + `  deadH ${pad(r.veins.deadH, 3)}  deadV ${pad(r.veins.deadV, 3)}`);
  }
} finally {
  if (server) await new Promise((r) => server.close(r));
  await browser.close();
}

const S0 = out[0], CL = out[1];
say('');
say('THE CLOSED CONTROL — it must reproduce the shipped census EXACTLY, or the census is not measuring the face.');
say(`  S0 shipped      ${S0.live.wrong} of ${S0.live.cells}   face px ${S0.counts.face}`);
say(`  gate CLOSED     ${CL.live.wrong} of ${CL.live.cells}   face px ${CL.counts.face}`
  + `   ${CL.live.wrong === S0.live.wrong && CL.counts.face === 0 ? 'AGREES — the table below is about the face' : '*** DISAGREES — STOP ***'}`);
say('');
say('  FACE_CK1   face px   edges with a face   ROUTE-vs-LAVA   deadH   deadV   B2 (bound 40)');
for (const o of out.slice(2))
  say(`  ${f(o.gate[1], 3)}      ${pad(o.counts.face, 8)}  ${f(o.counts.edgeOn / o.counts.edge, 4)}`
    + `              ${pad(o.live.wrong, 4)} of ${o.live.cells}   ${pad(o.veins.deadH, 4)}   ${pad(o.veins.deadV, 4)}`
    + `    ${o.live.wrong > 40 ? 'OVER' : 'under'}`);
say('');
const pass = out.slice(2).filter((o) => o.live.wrong <= 40
  && o.veins.deadH <= S0.veins.deadH && o.veins.deadV <= S0.veins.deadV);
if (pass.length) {
  const best = pass.reduce((a, b) => (b.counts.face > a.counts.face ? b : a));
  say(`AN ADMISSIBLE GATE EXISTS: FACE_CK1 = ${f(best.gate[1], 3)} at ${best.live.wrong} of ${best.live.cells}.`);
} else {
  say('NO ADMISSIBLE GATE CLEARS B2. The tightest gate that does not touch the height law still reads');
  say(`  ${out[2].live.wrong} of ${out[2].live.cells} against a bound of 40, while the face is already down to`);
  say(`  ${out[2].counts.face} px on ${(100 * out[2].counts.edgeOn / out[2].counts.edge).toFixed(1)}% of the camera-facing edge.`);
  say('  B2 FAILS. FACE_ON STAYS false. This is Tim\'s call, exactly as PREREG says.');
}
writeFileSync(join(HERE, process.env.GTAG ? `SWEEP2-${process.env.GTAG}.json` : 'SWEEP2.json'), JSON.stringify({ SRC, out }, null, 1));
writeFileSync(join(HERE, process.env.GTAG ? `SWEEP2-${process.env.GTAG}.txt` : 'SWEEP2.txt'), L.join('\n') + '\n');
say('');
say('wrote SWEEP2.json / SWEEP2.txt');
