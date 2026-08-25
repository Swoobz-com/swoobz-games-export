/* MUST-FAIL CONTROLS FOR _qa-swoobz-journey.mjs
 *
 *   node _qa-swoobz-journey-controls.mjs [rounds]
 *
 * A gate that has never been red measures nothing. Each control drops ONE real
 * defect into a COPY of js/xlround.js under output/swoobzqa/mutants/ and runs
 * the journey gate against the copy. The named check MUST go red. A control
 * that does not turn its check red is a GATE defect, not a control defect.
 *
 * js/xlround.js is never written to. The copies are new files under output/.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const ROUNDS = process.argv[2] || '1200';
const SRC = readFileSync('js/xlround.js', 'utf8');
const DIR = 'output/swoobzqa/mutants';
mkdirSync(DIR, { recursive: true });

const CONTROLS = [
  {
    id: 'C1',
    what: "ropeIsLive() 'tidied' to `return s.rope.dropped` — the phase term dropped",
    mustRed: ['F3a', 'F5d'],
    edit: (s) => s.replace(
      "function ropeIsLive(s) { return s.rope.dropped && s.phase.kind === 'game'; }",
      'function ropeIsLive(s) { return s.rope.dropped; }'),
  },
  {
    id: 'C2',
    what: "the stall path advances dotsEaten anyway (a dot the player paid for and did not get)",
    mustRed: ['F2e', 'F2f'],
    edit: (s) => s.replace(
      /* SESSION 22b: the tape and seed moved off the state into the private record P. */
      "if (!tapeReady(P.tape.dot)) { topUp(P.tape.dot, P.seed); emit(s, { type: 'stall' }); return 'stall'; }",
      "if (!tapeReady(P.tape.dot)) { s.dotsEaten += 1; topUp(P.tape.dot, P.seed); emit(s, { type: 'stall' }); return 'stall'; }"),
  },
  {
    id: 'C3',
    what: 'settle() credits the balance TWICE on a win (the mutant that left 51 assertions green)',
    mustRed: ['LEDGER', 'F5a'],
    edit: (s) => s.replace(
      '    s.balanceLamports += payout;\n    if (s.audit',
      '    s.balanceLamports += payout;\n    if (won) s.balanceLamports += payout;\n    if (s.audit'),
  },
  {
    id: 'C4',
    what: 'canCommit() drops `wager <= balance` — a $100.00 wager on a $5.00 balance',
    mustRed: ['F4a', 'F4b'],
    edit: (s) => s.replace(
      '           s.wagerLamports >= MIN_WAGER && s.wagerLamports <= s.balanceLamports;',
      '           s.wagerLamports >= MIN_WAGER;'),
  },
  {
    id: 'C5',
    what: 'the cap check becomes `>` so 5000.00x is never terminal — the round cannot end',
    /* NOTE, measured: this one goes red through the F1 SECTION GUARD, not through
     * F1d itself — the round never settles, so the drive loop hits its guard and
     * F1d never gets to print. A section throw is a named red, which is why the
     * gate is built with per-section guards; but the honest expectation is F1. */
    mustRed: ['F1', 'F1e', 'LEDGER'],
    edit: (s) => s.replace(
      'if (s.rung >= XL.capRung()) {',
      'if (s.rung > XL.capRung()) {'),
  },
  {
    id: 'C6',
    what: 'a settled round keeps eating dots (the phase guard removed from eatDot)',
    mustRed: ['F2a', 'F5d'],
    edit: (s) => s.replace(
      "    if (kind !== 'runup' && kind !== 'game') return 'ignored';",
      "    if (kind !== 'runup' && kind !== 'game' && kind !== 'settled') return 'ignored';\n    if (kind === 'settled') { s.dotsEaten += 1; return 'climb'; }"),
  },
  {
    id: 'C7',
    what: 'newRound() forgets to clear the rope, so a restart mounts with a live-looking rope',
    mustRed: ['F2c'],
    edit: (s) => s.replace(
      "    s.rope = { dropped: false, cell: null, live: false };\n    s.lastFakeBustDot = 0;\n    s.audit = null;",
      '    s.lastFakeBustDot = 0;\n    s.audit = null;'),
  },
  {
    id: 'C8',
    what: 'the rope drops on dot 10 but the run-up refusal stops emitting rope-not-live (a SILENT dead cash-out)',
    mustRed: ['F3b'],
    edit: (s) => s.replace(
      "    if (!ropeIsLive(s)) {\n      emit(s, { type: 'rope-not-live', dropped: s.rope.dropped, phase: s.phase.kind });\n      return false;\n    }",
      '    if (!ropeIsLive(s)) {\n      return false;\n    }'),
  },
];

const idsRed = (out) => {
  const red = new Set();
  for (const line of out.split('\n')) {
    const m = /^\s*FAIL\s+(\S+)/.exec(line);
    if (m) red.add(m[1]);
  }
  return red;
};

let ok = 0, bad = 0;
console.log('MUST-FAIL CONTROLS — each must turn its named check(s) RED. rounds=' + ROUNDS + '\n');
for (const c of CONTROLS) {
  const mutated = c.edit(SRC);
  if (mutated === SRC) { console.log(c.id + '  MUTATION DID NOT APPLY — the anchor text moved. ' + c.what); bad++; continue; }
  const path = DIR + '/xlround-' + c.id + '.js';
  writeFileSync(path, mutated);
  const r = spawnSync(process.execPath, ['_qa-swoobz-journey.mjs', ROUNDS],
                      { env: { ...process.env, QA_XLROUND: path }, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const out = (r.stdout || '') + (r.stderr || '');
  const red = idsRed(out);
  const threw = /THREW/.test(out);
  const got = c.mustRed.filter((id) => red.has(id));
  const good = got.length > 0 && r.status !== 0;
  if (good) ok++; else bad++;
  console.log((good ? '  RED   ' : '  GREEN ') + c.id + '  ' + c.what);
  console.log('        expected red: ' + c.mustRed.join(', ') + '   actually red: ' +
              (red.size ? [...red].join(', ') : '(nothing)') + '   exit=' + r.status +
              (threw ? '   [a section threw]' : ''));
  writeFileSync(DIR + '/out-' + c.id + '.log', out);
}
console.log('\n' + ok + ' of ' + CONTROLS.length + ' controls turned the gate red.');
process.exit(bad === 0 ? 0 : 1);
