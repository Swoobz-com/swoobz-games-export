/* decomp.mjs — THE ADDENDUM VEINS.txt CANNOT ANSWER FROM ITS OWN ROWS.
 *
 * VEINS.txt measures the four rungs WITH THE GATED FACE ON, which is the
 * question that was asked. Its census column rises 23 -> 36 -> 44 -> 57 across
 * the ladder and crosses the bound of 40 between 0.469 and 0.481 — but that
 * table has only ONE face-off row (the shipped board, 9 of 1150 at m 0.469), so
 * it cannot say whether the rise is THE FACE or THE LADDER. Those are different
 * findings and they point at different decisions:
 *
 *   if it is the LADDER   a higher m makes the board harder to read whatever
 *                         the face does, and the face is not the thing to argue
 *                         about at 0.481.
 *   if it is the FACE     the face costs more the higher m goes, and the gate
 *                         that was tuned at m 0.469 does not carry up the ladder.
 *
 * So the three missing face-OFF rungs are measured here, with the SAME extracted
 * KIT, the SAME pose, the SAME serve-time substitution and the SAME shipped
 * control run FIRST in this run — never carried over from the other file, which
 * is the whole point of running the control at all.
 *
 *   node output/veins/decomp.mjs
 */
import { writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../pitch/grab.mjs';
import { serveF } from '../face3c/f3lib.mjs';
import { censusKit, censusPose, sourceConsts } from '../gated/glib.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : ' n/a ');
const pad = (s, n) => String(s).padStart(n);
const SRC = sourceConsts();
const POSE = censusPose();
const KIT = censusKit();
const OUT = [];
const flush = () => {
  try { writeFileSync(join(HERE, 'DECOMP.txt'), L.join('\n') + '\n'); } catch (e) { console.log('LOG WRITE FAILED', e.message); }
  try { writeFileSync(join(HERE, 'DECOMP.json'), JSON.stringify(OUT, null, 1)); } catch (e) { console.log('JSON WRITE FAILED', e.message); }
};

/* the FACE-ON row of every rung, read back out of this round's own VEINS.json
 * rather than retyped, so the two columns below cannot disagree by a typo */
const FACEON = {};
for (const r of JSON.parse(readFileSync(join(HERE, 'VEINS.json'), 'utf8')).rungs)
  if (r.census) FACEON[r.tag.trim()] = r;

const ARMS = [
  { tag: 'CONTROL shipped board', port: 5600, m: null, expM: SRC.RECESS_M, face: false },
  { tag: 'm 0.420 face OFF     ', port: 5601, m: 0.420, expM: 0.420, face: false },
  { tag: 'm 0.481 face OFF     ', port: 5603, m: 0.481, expM: 0.481, face: false },
  { tag: 'm 0.495 face OFF     ', port: 5604, m: 0.495, expM: 0.495, face: false },
];

say('THE DECOMPOSITION — IS THE CENSUS RISE THE FACE, OR THE LADDER?');
say('='.repeat(122));
say(`same KIT (extracted from census3c.mjs), same pose (${POSE.DEV_W} device px at ${POSE.CSS_W} CSS px), same serve-time substitution.`);
say(`js/game.js: RECESS_M ${SRC.RECESS_M} · CHAN_WIDEN ${SRC.CHAN_WIDEN} · gate [${SRC.FACE_CK0}, ${SRC.FACE_CK1}] · FACE_K ${SRC.FACE_K}`);
say('the face-ON column is read out of output/veins/VEINS.json, not retyped.');
say('');

const browser = await launch();
const servers = [];
try {
  for (const a of ARMS) servers.push(serveF(a.port, a.m === null ? {} : { m: a.m }));
  say('  arm                     read-back M   face   ROUTE-vs-LAVA   err%    shuffled   deadH/46   deadV/201');
  for (const a of ARMS) {
    const page = await browser.newPage();
    let r;
    try {
      page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
      await page.goto(`http://127.0.0.1:${a.port}/`, { waitUntil: 'load' });
      await page.waitForFunction(() => {
        const g = window.SwoobahGame;
        return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.TEX && g.VIEW.TEX.bakes() >= 1);
      }, { timeout: 30000 });
      await page.evaluate(`(function(){var R=window.SwoobahGame.VIEW.RECESS; R.face(${a.face});}())`);
      await page.evaluate(KIT);
      r = await page.evaluate((DEV_W, CSS_W, SPOT) => ({
        M: window.SwoobahGame.VIEW.RECESS.M,
        face: window.SwoobahGame.VIEW.RECESS.face(),
        live: window.__J.legibility(true, false, DEV_W, CSS_W, SPOT),
        ctl: window.__J.legibility(true, true, DEV_W, CSS_W, SPOT),
        veins: window.__J.veins(DEV_W),
        counts: window.SwoobahGame.VIEW.RECESS.counts(),
      }), POSE.DEV_W, POSE.CSS_W, POSE.SPOT);
    } finally { await page.close(); }
    if (Math.abs(r.M - a.expM) > 1e-9) throw new Error(`${a.tag}: page reports M ${r.M}, served ${a.expM}`);
    if (r.face !== false) throw new Error(`${a.tag}: page reports face ${r.face}, asked false`);
    if (r.counts && r.counts.face !== 0) throw new Error(`${a.tag}: face px ${r.counts.face} on a face-OFF board`);
    OUT.push({ tag: a.tag.trim(), servedM: a.m, seenM: r.M, wrong: r.live.wrong, cells: r.live.cells,
               errPct: r.live.errPct, shuffled: r.ctl.wrong, deadH: r.veins.deadH, deadV: r.veins.deadV,
               medH: r.veins.medH, medV: r.veins.medV });
    say(`  ${a.tag}    ${f(r.M, 3).padStart(9)}   ${String(r.face).padEnd(5)}   ${pad(r.live.wrong, 5)} of ${r.live.cells}   ${f(r.live.errPct, 2).padStart(5)}   ${pad(r.ctl.wrong, 8)}   ${pad(r.veins.deadH, 8)}   ${pad(r.veins.deadV, 9)}`);
    flush();
  }
} finally {
  flush();
  for (const s of servers) { try { await new Promise((r) => s.close(r)); } catch { /* down */ } }
  try { await browser.close(); } catch { /* down */ }
}

const ship = OUT[0];
say('');
say(`  the CONTROL reproduces the shipped board a third time: ${ship.wrong} of ${ship.cells}, deadH ${ship.deadH}, deadV ${ship.deadV}, shuffled ${ship.shuffled}`);
say(`  ${ship.wrong === 9 && ship.deadH === 2 && ship.deadV === 1 && ship.shuffled === 478 ? '  -> AGREES with output/gated/SWEEP2.txt and with this round\'s own VEINS.txt.' : '  *** DISAGREES — this run is not measuring the published board ***'}`);
say('');
say('THE DECOMPOSITION.');
say('-'.repeat(122));
say('  rung      board alone (face OFF)   with the GATED FACE   what the FACE costs at this rung');
const key = { 0.420: 'm 0.420 + gated face', 0.469: 'm 0.469 + gated face', 0.481: 'm 0.481 + gated face', 0.495: 'm 0.495 + gated face' };
const rows = [];
for (const m of [0.420, 0.469, 0.481, 0.495]) {
  const off = m === 0.469 ? ship : OUT.find((o) => o.servedM === m);
  const on = FACEON[key[m]];
  const row = { m, off: off.wrong, on: on.census.wrong, cost: on.census.wrong - off.wrong };
  rows.push(row);
  say(`  ${f(m, 3)}       ${pad(off.wrong, 6)} of 1150          ${pad(on.census.wrong, 6)} of 1150        +${row.cost}`);
}
say('');
const dOff = rows[rows.length - 1].off - rows[0].off, dOn = rows[rows.length - 1].on - rows[0].on;
say(`  ACROSS THE WHOLE LADDER 0.420 -> 0.495 the census moves +${dOff} face OFF and +${dOn} face ON.`);
say(`  the face's own cost moves ${rows.map((r) => '+' + r.cost).join(' -> ')} as m climbs.`);
say('  READ IT THIS WAY: whatever share of the rise is already there with no face on the board is the');
say('  LADDER\'s; the rest is the FACE getting more expensive the less lava there is left to hide in.');
say('');
say('  the veins, face OFF, for completeness (they are the B1 baseline the gated round protects):');
for (const o of OUT) say(`    ${o.tag.padEnd(24)} deadH ${o.deadH}/46   deadV ${o.deadV}/201   medH ${f(o.medH, 4)}   medV ${f(o.medV, 4)}`);
flush();
say('');
say('wrote output/veins/DECOMP.txt · DECOMP.json');
