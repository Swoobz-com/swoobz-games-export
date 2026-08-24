import { readFileSync } from 'node:fs';
const ORIG = readFileSync('js/xlmath.js.orig','utf8');
const cases = [
 ['T1  cutTarget clamp 0 -> 1 (a tik never returns you to the stake rung)',
  [['    return rung <= CUT_RUNGS ? 0 : rung - CUT_RUNGS;','    return rung <= CUT_RUNGS ? 1 : rung - CUT_RUNGS;']]],
 ['T2  CUT_RUNGS 30 -> 1000000 (every tik wipes you back to 1.00x)',
  [['var CUT_RUNGS = 30;','var CUT_RUNGS = 1000000;']]],
 ['T3  RUNUP_CUT_RUNGS 4 -> 40 (a run-up monster wipes the whole meter)',
  [['var RUNUP_CUT_RUNGS = 4;','var RUNUP_CUT_RUNGS = 40;']]],
 ['T4  ROPE_DROP_DOT 10 -> 400 (the rope never falls in a run-up)',
  [['var ROPE_DROP_DOT = 10;','var ROPE_DROP_DOT = 400;']]],
 ['T5  MAX_WIN_BPS 5000x -> 12.00x (the cap collapses)',
  [['var MAX_WIN_BPS = 50000000n;','var MAX_WIN_BPS = 120000n;']]],
 ['T6  STEP_NUM 10035 -> 11000 (+10.00% a dot instead of +0.35%)',
  [['var STEP_NUM = 10035n','var STEP_NUM = 11000n']]],
];
for (const [label, edits] of cases) {
  let s = ORIG; for (const [a,b] of edits) { if (s.indexOf(a)<0) throw new Error('anchor '+a); s = s.replace(a,b); }
  let verdict;
  try { new Function(s).call({}); verdict = 'selfCheck STAYED GREEN  <-- not detected'; }
  catch (e) { verdict = 'selfCheck THREW: ' + e.message; }
  console.log(label.padEnd(70) + verdict);
}
