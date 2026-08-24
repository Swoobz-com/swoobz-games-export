import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const ORIG = readFileSync('js/xlmath.js.orig', 'utf8');

const MUT = {
  M1: { desc: 'nudge ladder rung 500 by +7 bps',
        edits: [['  function capRung()', '  LADDER[500] = LADDER[500] + 7n;\n  function capRung()']] },
  M2: { desc: 'run-up coin 4/100 -> 5/100 (95% survive)',
        edits: [['var DEATH_NUM = 4n', 'var DEATH_NUM = 5n']] },
  M3: { desc: 'death-dot weight uniform instead of linear w(k)=k',
        edits: [['var DEATH_WEIGHT_TOTAL = BigInt(RUNUP_RUNGS * (RUNUP_RUNGS + 1) / 2);',
                 'var DEATH_WEIGHT_TOTAL = BigInt(RUNUP_RUNGS);'],
                ['      cum += BigInt(k);\n      if (x < cum * U_DEN) return k;',
                 '      cum += 1n;\n      if (x < cum * U_DEN) return k;']] },
  M4: { desc: 'CUT_RUNGS 30 -> 20 (a ghost tik costs 6.8% not 10%)',
        edits: [['var CUT_RUNGS = 30;', 'var CUT_RUNGS = 20;']] },
  M5: { desc: 'floor clamp: a tik never returns you below rung 1, not rung 0',
        edits: [['    return rung <= CUT_RUNGS ? 0 : rung - CUT_RUNGS;',
                 '    return rung <= CUT_RUNGS ? 1 : rung - CUT_RUNGS;']] },
  M6: { desc: 'game step +0.35%/dot -> +0.50%/dot (STEP_NUM 10035 -> 10050)',
        edits: [['var STEP_NUM = 10035n', 'var STEP_NUM = 10050n']] },
  M7: { desc: 'settleLamports rounds half-up instead of flooring',
        edits: [['    return (wagerLamports * mulBps) / ONE_X_BPS;      // floor toward zero',
                 '    return (wagerLamports * mulBps + ONE_X_BPS / 2n) / ONE_X_BPS;']] },
  M8: { desc: 'bottom-rung Buster softened by 0.10pp, taken out of the bust weight',
        edits: [['    if (bust <= 0n) {',
                 '    if (rung === 0) { var eg = total / 1000n; climb += eg; bust -= eg; }\n    if (bust <= 0n) {']] },
  M9: { desc: 'ghost tik 2% -> 3% of dots',
        edits: [['var GHOST_NUM = 2n, GHOST_DEN = 100n;', 'var GHOST_NUM = 3n, GHOST_DEN = 100n;']] },
  M10:{ desc: 'run-up step 0.025x -> 0.0245x (run-up tops out at 0.98x)',
        edits: [['var RUNUP_STEP_BPS = 250n;', 'var RUNUP_STEP_BPS = 245n;']] },
  M11:{ desc: 'rope falls on dot 25 instead of dot 10',
        edits: [['var ROPE_DROP_DOT = 10;', 'var ROPE_DROP_DOT = 25;']] },
  M12:{ desc: 'max win cap 5000x -> 4000x',
        edits: [['var MAX_WIN_BPS = 50000000n;', 'var MAX_WIN_BPS = 40000000n;']] },
  M13:{ desc: 'run-up monster costs 4 rungs -> 2 rungs',
        edits: [['var RUNUP_CUT_RUNGS = 4;', 'var RUNUP_CUT_RUNGS = 2;']] },
};

function apply(name) {
  let s = ORIG;
  for (const [a, b] of MUT[name].edits) {
    if (s.indexOf(a) < 0) throw new Error(name + ': anchor not found -> ' + a.slice(0, 50));
    if (s.split(a).length > 2) throw new Error(name + ': anchor is ambiguous -> ' + a.slice(0, 50));
    s = s.replace(a, b);
  }
  if (s === ORIG) throw new Error(name + ': no change');
  writeFileSync('js/xlmath.js', s);
}
function run(cmd, env) {
  try { return { code: 0, out: execSync(cmd, { encoding: 'utf8', env: { ...process.env, ...env }, stdio: ['ignore','pipe','pipe'] }) }; }
  catch (e) { return { code: e.status === undefined ? 99 : e.status, out: (e.stdout || '') + (e.stderr || '') }; }
}
const failLines = (out) => out.split(/\r?\n/).filter(l => /^\s*FAIL\s/.test(l)).map(l => l.trim().replace(/\s+/g, ' ').slice(0, 90));
const threw = (out) => /swoobah-xl:/.test(out) && /Error/.test(out);

const which = process.argv.slice(2);
const rows = [];
for (const name of which) {
  apply(name);
  const g = run('node _qa-xl-money.mjs 120000');
  const p = run('node _vero-xlmath-probe.mjs 20000', { VERO_FAST: '1' });
  rows.push({ name, desc: MUT[name].desc, gateCode: g.code, gateThrew: threw(g.out),
              gateFails: failLines(g.out), probeCode: p.code, probeThrew: threw(p.out), probeFails: failLines(p.out) });
  console.log(JSON.stringify(rows[rows.length - 1]));
}
writeFileSync('rows-' + which.join('_') + '.json', JSON.stringify(rows, null, 2));
writeFileSync('js/xlmath.js', ORIG);
console.log('restored');
