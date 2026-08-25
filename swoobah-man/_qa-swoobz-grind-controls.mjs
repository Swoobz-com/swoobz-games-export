/* MUST-FAIL CONTROLS FOR _qa-swoobz-grind.mjs
 *
 *   node _qa-swoobz-grind-controls.mjs
 *
 * A gate whose greens have never been shown to be reachable reds is a gate
 * measuring the weather. Each control writes a MUTANT COPY of js/xlround.js
 * into output/swoobzqa/ (the real module is never touched, it is only read),
 * points the gate at it with QA_XLROUND, and REQUIRES the named assertion to
 * turn red. A control that comes back green is itself a failure.
 *
 * The neutralised twin of each injection must come back GREEN — otherwise the
 * control proves only that "any edit turns it red", which is not a measurement
 * of the defect.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const SRC = readFileSync('js/xlround.js', 'utf8');
const N = process.argv[2] || '6000';

const CONTROLS = [
  {
    id: 'C1',
    name: 'THE RELIGHT EATS THE MULTIPLIER — refillIfCleared resets s.rung to 0',
    must: ['G2a', 'G2c2'],
    from: '    s.boardsCleared += 1;\n    s.dotsLeftOnBoard = BOARD_DOTS;',
    to:   '    s.boardsCleared += 1;\n    s.rung = 0;\n    s.dotsLeftOnBoard = BOARD_DOTS;',
  },
  {
    id: 'C2',
    name: 'THE COUNTER STOPS COUNTING — boardsCleared = 1 instead of += 1 (HANDOFF s4 mutant)',
    must: ['G2c'],
    from: '    s.boardsCleared += 1;',
    to:   '    s.boardsCleared = 1;',
  },
  {
    id: 'C3',
    name: 'THE RUN-UP METER GOES FLAT — liveMultiplierBps reports the LADDER value during the run-up',
    must: ['G1b'],
    from: "    if (s.phase.kind === 'runup') return XL.runupValueBps(s.runupRung);",
    to:   "    if (s.phase.kind === 'runup') return XL.multiplierBps(s.rung);",
  },
  {
    id: 'C4',
    name: 'THE PELLET PAYS — eatPowerPellet jumps the ladder 50 rungs (HANDOFF 7.3 says this is REAL MONEY)',
    must: ['G3a', 'G4d2'],
    from: '    s.pelletsEaten += 1;',
    to:   "    s.pelletsEaten += 1;\n    if (s.phase.kind === 'game') s.rung = Math.min(s.rung + 50, XL.capRung());",
  },
  {
    id: 'C5',
    name: 'THE RELIGHT GOES SILENT — the board refills but no event is emitted, so no UI could draw it',
    must: ['G2c0', 'G2b', 'G2c2', 'G2c3'],
    /* SESSION 22b: the relight payload gained multiplierBps + phase when the 'dot'
     * event stopped switching scale on the whole-beat. Re-anchored on the current
     * four-line form; a stale anchor makes a control inject nothing and go green. */
    from: "      type: 'relight', boardsCleared: s.boardsCleared, rung: s.rung,",
    to:   '    /* emit removed */',
  },
];

function run(path) {
  const r = spawnSync(process.execPath, ['_qa-swoobz-grind.mjs', N],
    { env: { ...process.env, QA_XLROUND: path }, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const out = (r.stdout || '') + (r.stderr || '');
  const reds = [...out.matchAll(/^FAIL\s+(\S+)/gm)].map((m) => m[1]);
  const threw = r.status !== 0 && reds.length === 0;
  return { status: r.status, reds, threw, out };
}

console.log('MUST-FAIL CONTROLS for _qa-swoobz-grind.mjs   (N=' + N + ' per run)');
console.log('js/xlround.js is READ ONLY — every mutant is a separate file in output/swoobzqa/\n');

const base = run('js/xlround.js');
console.log('BASELINE (unmutated tree) exit=' + base.status + ' reds=[' + base.reds.join(',') + ']');
if (base.status !== 0) {
  console.log('!! THE BASELINE IS NOT GREEN AT N=' + N + '. A mutation sweep against a red baseline scores nothing.');
  process.exit(1);
}
console.log('   -> a mutation is only CAUGHT because the baseline is green at the SAME N.\n');

let bad = 0;
for (const c of CONTROLS) {
  if (!SRC.includes(c.from)) {
    console.log(c.id + '  !! injection site not found — the control cannot run: ' + c.from.slice(0, 60));
    bad++; continue;
  }
  const mutPath = 'output/swoobzqa/mutant-' + c.id + '.js';
  writeFileSync(mutPath, SRC.replace(c.from, c.to));
  const r = run(mutPath);
  const caught = c.must.filter((m) => r.reds.includes(m));
  const missed = c.must.filter((m) => !r.reds.includes(m));
  const pass = r.status !== 0 && missed.length === 0;
  if (!pass) bad++;
  console.log((pass ? 'CONTROL OK  ' : 'CONTROL BAD ') + c.id + '  ' + c.name);
  console.log('              exit=' + r.status + (r.threw ? ' (module threw — a throw is NOT a caught mutation here)' : ''));
  console.log('              required red: ' + c.must.join(', ') + '   actually red: [' + r.reds.join(', ') + ']');
  if (missed.length) console.log('              !! MISSED: ' + missed.join(', ') + ' stayed green while the defect was live');

  /* THE NEUTRALISED TWIN: put the file back byte-for-byte and require GREEN,
   * so the red above is the DEFECT and not the act of rewriting the file. */
  const twinPath = 'output/swoobzqa/twin-' + c.id + '.js';
  writeFileSync(twinPath, SRC);
  const t = run(twinPath);
  const twinOk = t.status === 0;
  if (!twinOk) bad++;
  console.log('              neutralised twin (identical bytes, rewritten file): ' +
              (twinOk ? 'GREEN — the red above measured the defect' : 'RED — the control proves nothing'));
}
console.log('\n' + (bad === 0 ? 'ALL ' + CONTROLS.length + ' CONTROLS BEHAVED' : bad + ' CONTROL PROBLEMS'));
process.exit(bad ? 1 : 0);
