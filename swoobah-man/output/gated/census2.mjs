/* census2.mjs — B2 ON THE SECOND INSTRUMENT: _qa-recess's OWN ROUTE-vs-LAVA.
 *
 * PREREG B2: "Report on BOTH instruments, control first." SWEEP.txt reports
 * census3c's. This file reports _qa-recess's, which is a DIFFERENT number about
 * the same board — it reads 11 of 1150 on the shipped board where census3c
 * reads 9 — because the two differ in how the frame is posed (`noDots` vs
 * `noCoins` + `hideCast`) even though the statistic is the same Bayes error.
 * Two instruments that agree to two cells on the control and are then asked the
 * same question about the treatment is worth more than either alone.
 *
 * _qa-recess.mjs CANNOT BE RUN FOR THIS. It has no face arm, it takes ~4 minutes,
 * and it REWRITES output/recess/recess-qa.json, which is not this round's file.
 * So its two KITs — `__K` and `__ROUTE` — are extracted from it at run time with
 * the delimiters asserted, exactly as glib.censusKit() extracts census3c's, and
 * evaluated here against the face arms. Not one line of the statistic is
 * retyped; if either KIT moves, the extraction throws instead of measuring with
 * a copy that has drifted.
 *
 *   node output/gated/census2.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { CHROME, PIN_ARGS } from '../pitch/grab.mjs';
import { serveF } from '../face3c/f3lib.mjs';
import { sourceConsts, HERE, ROOT, f, pad } from './glib.mjs';

const PORT = 5537;
const SRC = sourceConsts();

/* the two KITs, extracted and asserted */
function kitOf(src, name) {
  const re = new RegExp(`\\nconst ${name} = \`\\n[\\s\\S]*?\\n\`;\\n`, 'g');
  const hits = src.match(re);
  if (!hits || hits.length !== 1) throw new Error(`_qa-recess.mjs ${name} matched ${hits ? hits.length : 0} times, need 1`);
  return hits[0].replace(new RegExp(`^\\nconst ${name} = \`\\n`), '').replace(/\n`;\n$/, '');
}
/* LINE ENDINGS ARE NORMALISED BEFORE THE MATCH, and that is not tidying: this
 * file is CRLF on disk where output/face3c/census3c.mjs is LF, so a `\n`
 * delimiter matched 0 times and the extraction threw. It threw LOUDLY, which is
 * the assertion doing its job — a regex that silently returned a partial KIT
 * would have measured with a broken instrument. */
const QA = readFileSync(join(ROOT, '_qa-recess.mjs'), 'utf8').replace(/\r\n/g, '\n');
const K_KIT = kitOf(QA, 'KIT'), R_KIT = kitOf(QA, 'ROUTE');
for (const [n, s] of [['__K', K_KIT], ['__ROUTE', R_KIT]])
  if (s.indexOf(`window.${n}`) < 0) throw new Error(`extracted ${n} does not define itself`);
/* the pose constants, quoted from _qa-recess.mjs:204 rather than chosen here */
const pm = QA.match(/const CSS_W = (\d+), DPR = ([0-9.]+)/);
const CSS_W = +pm[1], DEV_W = Math.round(CSS_W * +pm[2]);

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

const ARMS = [
  ['S0 SHIPPED (control)  ', 'face(false);'],
  ['C  gate CLOSED        ', 'faceGate(0, 0); R.face(true);'],
  ['U  face, UNGATED      ', 'faceGate(9, 9); R.face(true);'],
  ['G  face, GATED (disk) ', 'faceGate(null); R.face(true);'],
  ['U458 ungated, K 0.458 ', 'faceGate(9, 9); R.faceK(0.458); R.face(true);'],
];

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...PIN_ARGS], protocolTimeout: 900000 });
let server = null;
const out = [];
try {
  server = serveF(PORT, {});
  say('B2, SECOND INSTRUMENT — _qa-recess.mjs\'s OWN ROUTE-vs-LAVA, its KITs extracted at run time.');
  say('='.repeat(114));
  say(`js/game.js: FACE_K ${SRC.FACE_K} (anchor ${SRC.FACE_K_ANCH}) · gate [${SRC.FACE_CK0}, ${SRC.FACE_CK1}] · RECESS_M ${SRC.RECESS_M}`);
  say(`pose: ${DEV_W} device px shown at ${CSS_W} CSS px, noDots — _qa-recess.mjs:204 and its own __ROUTE.`);
  say('');
  for (const [tag, set] of ARMS) {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
    await page.waitForFunction(() => {
      const g = window.SwoobahGame;
      return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.TEX && g.VIEW.TEX.bakes() >= 1);
    }, { timeout: 30000 });
    await page.evaluate(K_KIT);
    await page.evaluate(R_KIT);
    await page.evaluate(`(function(){var R=window.SwoobahGame.VIEW.RECESS; R.${set}}())`);
    const r = await page.evaluate((DEV_W2, CSS_W2) => {
      const R = window.SwoobahGame.VIEW.RECESS;
      const route = window.__ROUTE(DEV_W2, CSS_W2);
      return { route, gate: R.faceGate(), K: R.faceK(), face: R.face(), counts: R.counts() };
    }, DEV_W, CSS_W);
    await page.close();
    out.push({ tag, ...r });
    say(`  ${tag} K ${f(r.K, 3)}  gate [${f(r.gate[0], 3)}, ${f(r.gate[1], 3)}]  face px ${pad(r.counts.face, 8)}`
      + `   ROUTE-vs-LAVA ${pad(r.route.wrong, 4)} of ${r.route.cells}`
      + `   ${r.route.wrong > 40 ? '*** OVER THE BOUND OF 40 ***' : 'under the bound'}`);
  }
} finally {
  if (server) await new Promise((r) => server.close(r));
  await browser.close();
}
say('');
say('the S0 row must reproduce the number _qa-recess itself prints on the shipped board (11 of 1150),');
say('and the CLOSED row must reproduce S0 — a face-less face is the shipped board, or the arm never fired.');
writeFileSync(join(HERE, 'CENSUS2.json'), JSON.stringify({ SRC, DEV_W, CSS_W, out }, null, 1));
writeFileSync(join(HERE, 'CENSUS2.txt'), L.join('\n') + '\n');
say('');
say('wrote CENSUS2.json / CENSUS2.txt');
