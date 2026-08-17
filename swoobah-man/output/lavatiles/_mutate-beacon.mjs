/* MUTATION HARNESS for the two REFORMULATED checks in _qa-followcam.mjs.
 *
 * Both checks were retargeted after the lava tiles turned them red: each one was
 * a THRESHOLD PROXY calibrated against a flat pool, and re-tinting the board
 * moved the proxy without moving the thing it was protecting. A retarget is only
 * honest if the NEW assertion would still catch a real defect — so each one is
 * fed a deliberate break and has to go red ON ITS OWN MESSAGE.
 *
 * The breaks are chosen to be the exact defects the old forms existed for:
 *
 *   M1  the beacon does NOT stop on the lock frame        (check 1's defect)
 *   M2  the beacon never paints at all                    (check 1's blindness)
 *   M3  the PRE-FIX beacon, restored verbatim             (check 2's defect,
 *       js/game.js:3029 — "0.42/0.12 with the source only 6 px outside the rim
 *       ... costing ONE coin 56.7% of its separation and pushing it under 3:1")
 *   M4  a beacon loud enough to eat the money outright    (check 2, unambiguous)
 *   M5  drawGateGlow moved AFTER the coin pass            (the draw-order the
 *       comment at js/game.js:2072 exists to protect — INFORMATIONAL: see the
 *       note at the bottom, neither the old form nor the new one catches it)
 *
 * Every mutation is applied to js/game.js, gated, and REVERTED in a finally.
 *
 *   node output/lavatiles/_mutate-beacon.mjs [port]
 */
import { readFileSync, writeFileSync, copyFileSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const GAME = join(ROOT, 'js', 'game.js');
const BAK = join(HERE, '_game.bak');
const PORT = String(process.argv[2] || 5656);

const LOCK = 'THE LIGHT GOES OUT WHEN THE GATE IS BARRED';
const COIN = 'THE BEACON DOES NOT COST THE MONEY';

const MUTATIONS = [
  {
    id: 'M1  the beacon does NOT stop on the lock frame — the defect check 1 exists for',
    want: LOCK,
    edits: [['    if (runLocked(s)) return;', '    if (false && runLocked(s)) return;']],
  },
  {
    id: 'M2  the beacon never paints AT ALL — the blindness a silence-check must not certify',
    want: LOCK,
    edits: [['    if (!b) return;', '    if (!b || true) return;']],
  },
  {
    id: 'M3  the PRE-FIX beacon restored: alpha 0.42/0.12, source a flat 6 px outside the rim',
    want: COIN,
    edits: [['  var BEACON_A_NEAR = 0.30, BEACON_A_FAR = 0.13;',
             '  var BEACON_A_NEAR = 0.42, BEACON_A_FAR = 0.12;'],
            ['    var push = rr * BEACON_PUSH_F;', '    var push = 6;']],
  },
  {
    id: 'M4  a beacon loud enough to eat the money — alpha 0.95/0.60, core ON the canvas',
    want: COIN,
    edits: [['  var BEACON_A_NEAR = 0.30, BEACON_A_FAR = 0.13;',
             '  var BEACON_A_NEAR = 0.95, BEACON_A_FAR = 0.60;'],
            ['  var BEACON_PUSH_F = 0.25;', '  var BEACON_PUSH_F = 0;']],
  },
  {
    id: 'M5  drawGateGlow moved AFTER the coin pass (INFORMATIONAL — see the note below)',
    want: COIN,
    informational: true,
    edits: [['    drawGateGlow(s);\n    for (row = 0; row < ROWS; row++) drawCoinRow(s, row);',
             '    for (row = 0; row < ROWS; row++) drawCoinRow(s, row);\n    drawGateGlow(s);']],
  },
];

const run = () => {
  try {
    return execFileSync(process.execPath,
      [join(ROOT, '_qa-followcam.mjs'), join(HERE, '_mut-shots'), PORT],
      { encoding: 'utf8', cwd: ROOT, maxBuffer: 1 << 26 });
  } catch (e) { return (e.stdout || '') + (e.stderr || ''); }
};
const lines = (out, tag) => out.split('\n').filter((l) => l.startsWith('  ' + tag)).map((l) => l.trim());

copyFileSync(GAME, BAK);
const cleanRaw = readFileSync(GAME, 'utf8');
const crlf = cleanRaw.includes('\r\n');
const clean = cleanRaw.replace(/\r\n/g, '\n');
let bad = 0;
console.log();
console.log('  MUTATION TEST — each break must turn the REFORMULATED check red, and red with the');
console.log('  RIGHT MESSAGE (a check that fails for a different reason is luck, not teeth).');
console.log('  ' + '-'.repeat(80));
try {
  for (const m of MUTATIONS) {
    let src = clean, ok = true;
    for (const [from, to] of m.edits) {
      if (src.split(from).length - 1 !== 1) { ok = false; break; }
      src = src.replace(from, to);
    }
    if (!ok) { console.log(`  SKIP   ${m.id}\n         anchor not found or not unique — the mutation did not apply`); bad++; continue; }
    writeFileSync(GAME, crlf ? src.replace(/\n/g, '\r\n') : src, 'utf8');
    const out = run();
    const fails = lines(out, 'FAIL');
    const blind = lines(out, 'BLIND');
    /* A PROBE THAT DIED IS NOT A PROBE THAT PASSED. The first run of this file
     * read a TypeError as "0 FAIL lines" and printed GREEN for a mutation that
     * had actually taken the whole gate down — which is the same class of error
     * the checks below are being retargeted for. If no check reported at all,
     * the run is a CRASH and it counts against the proof. */
    const ran = (out.match(/^ {2}PASS/gm) || []).length;
    const hit = ran > 0 && fails.find((l) => l.includes(m.want));
    const verdict = ran === 0 ? 'CRASH' : (hit ? 'RED  ' : (m.informational ? 'green' : 'GREEN'));
    console.log(`  ${verdict}  ${m.id}`);
    console.log(`         ${ran} check(s) reported · ${fails.length} FAIL line(s); wanted "${m.want}"`);
    for (const fl of fails) console.log(`           ${fl.slice(0, 170)}`);
    for (const bl of blind) console.log(`           [control went green] ${bl.slice(0, 150)}`);
    if (ran === 0) console.log(`           the gate did not run to completion — see its stderr above`);
    if ((!hit || ran === 0) && !m.informational) bad++;
  }
} finally {
  copyFileSync(BAK, GAME);
  unlinkSync(BAK);
}
const back = run();
const nPass = (back.match(/^ {2}PASS/gm) || []).length;
const nFail = (back.match(/^ {2}FAIL/gm) || []).length;
const nRed = (back.match(/^ {2}RED/gm) || []).length;
console.log('  ' + '-'.repeat(80));
console.log(`  restored: _qa-followcam.mjs is back at ${nPass} PASS / ${nFail} FAIL / ${nRed} controls RED`);
console.log(bad ? `  ${bad} MUTATION(S) DID NOT GO RED — the retarget is not proven`
                : '  EVERY GATING MUTATION WENT RED ON ITS OWN MESSAGE');
console.log();
console.log('  M5 IS INFORMATIONAL AND IS EXPECTED TO STAY GREEN, WHICH IS A LIMITATION WORTH');
console.log('  STATING RATHER THAN HIDING. Additive light over a coin raises the coin\'s FACE and');
console.log('  its GROUND by the same amount, and a separation is a RATIO — so moving the beacon');
console.log('  after the coin pass makes the measured loss SMALLER, not larger. Neither the old 5%');
console.log('  bound nor the retargeted 3:1 property can see that regression; the draw order is');
console.log('  protected by the comment at js/game.js:2072 and by nothing executable.');
console.log();
process.exit(bad ? 1 : 0);
