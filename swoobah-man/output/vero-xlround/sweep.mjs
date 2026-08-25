/* RUN THE 20-MUTANT SWEEP AND SCORE IT HONESTLY.
 *
 *   node output/vero-xlround/sweep.mjs [N] [ids...]
 *
 * ── THE SCORING RULE, AND WHY IT IS NOT "THE GATE WENT RED" ────────────────
 *
 * HANDOFF section 8: "a mutation is only CAUGHT if the gate is green on the
 * UNMUTATED tree at the same N". At the sweep's working N it is not, and it
 * cannot be: assertions 8c and 9b are pure INTERVAL-WIDTH checks and they are
 * red by design below about 185,000 rounds, which is the whole reason
 * `node _qa-xl-round.mjs 190000` is the published command. A sweep that ran at
 * 190k would take three hours.
 *
 * So the rule is applied in the only form that survives a red baseline: the
 * BASELINE'S red set is measured first, at the same N, in the same run
 * conditions, and a mutant counts as caught only if it turns red something
 * OUTSIDE that set. "The gate exited 1" proves nothing when the baseline exits
 * 1 too; "the gate went red on 5a, which the baseline passes" is a catch.
 *
 * A mutant that is not caught at N is RE-RUN at ten times N before it is
 * recorded as a miss, because the small-N reds are exactly the assertions whose
 * power a bigger sample restores.
 *
 * A module that refuses to LOAD counts as caught and is recorded as such: a
 * defect its own selfCheck rejects never reaches a player.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const N = Number(process.argv[2] || 2000);
const ONLY = process.argv.slice(3);
const MANIFEST = JSON.parse(readFileSync('output/vero-xlround/manifest.json', 'utf8'));

function run(mutantPath, rounds) {
  const env = Object.assign({}, process.env);
  if (mutantPath) env.QA_XLROUND = mutantPath; else delete env.QA_XLROUND;
  const r = spawnSync(process.execPath, ['_qa-xl-round.mjs', String(rounds)],
                      { encoding: 'utf8', env, maxBuffer: 64 * 1024 * 1024 });
  const out = (r.stdout || '') + (r.stderr || '');
  const red = new Set();
  if (/THE MODULE WOULD NOT LOAD/.test(out)) red.add('LOAD');
  for (const m of out.matchAll(/^\s*FAIL\s+!!\s+SECTION\s+(\S+)\s+THREW/gm)) red.add('SECTION-' + m[1]);
  for (const m of out.matchAll(/^\s*FAIL\s+([0-9]+[a-z])\s/gm)) red.add(m[1]);
  const ran = /(\d+) of (\d+) assertions ran/.exec(out);
  return { red, status: r.status, ran: ran ? ran[1] + '/' + ran[2] : '?', out };
}

console.log('');
console.log('  THE BASELINE FIRST — the unmutated tree at N = ' + N.toLocaleString('en-US'));
const base = run(null, N);
const B = base.red;
console.log('  baseline exit ' + base.status + ', ' + base.ran + ' assertions ran, red set: ' +
            (B.size ? [...B].sort().join(', ') : '(none — the tree is green at this N)'));
console.log('  a mutant is CAUGHT only by turning red something OUTSIDE that set.');
console.log('');

/* A RED IN SECTION 10 IS NOT EVIDENCE, AND THIS IS THE SUBTLE ONE.
 *
 * Section 10 of the gate is its own must-fail control battery: it takes the
 * source it was pointed at and injects a SECOND defect on top. Point it at a
 * mutant and two things can happen, and only one of them is a catch:
 *
 *   - the control's anchor string is exactly the line the mutant edited, so the
 *     injection cannot apply and the control reports "could not be injected".
 *     That is a fact about a string, not about the defect. Every mutant that
 *     touches a controlled line therefore turns 10a-10g red FOR FREE.
 *   - or the doubly-mutated module misbehaves, which is a claim about a module
 *     nobody will ever ship.
 *
 * So the 10-series is stripped out of the evidence, and a mutant is CAUGHT only
 * by a real assertion. The stripped reds are still printed, because a mutant
 * whose only red is a control-anchor miss is precisely the one worth knowing
 * about: it is a mutant the gate does not see.
 */
const isControl = (k) => /^10[a-z]$/.test(k);

/* Mutants the gate is EXPECTED not to catch, with the reason, transcribed from
 * HANDOFF section 3. An equivalent mutant is not a gate defect: it is a defect
 * that does not exist. Listing it here is how that claim stays visible instead
 * of being quietly folded into a 20/20. */
const KNOWN_EQUIVALENT = {
  M06: 'a TRUE EQUIVALENT: the dot counter steps by exactly 1, so `dotsEaten >= deathDot` ' +
       'first fires on the same dot as `dotsEaten === deathDot`. There is no observable ' +
       'difference to catch. (HANDOFF section 3 recorded the same finding.)',
};

const rows = [];
let genuine = 0, equivalent = 0, missed = 0;
for (const m of MANIFEST) {
  if (ONLY.length && !ONLY.includes(m.id)) continue;
  let n = N;
  let r = run(m.file, n);
  let extra = [...r.red].filter((k) => !B.has(k)).sort();
  let real = extra.filter((k) => !isControl(k));
  if (!real.length) {                        // escalate once before calling it a miss
    n = N * 10;
    const b2 = run(null, n);
    r = run(m.file, n);
    extra = [...r.red].filter((k) => !b2.red.has(k)).sort();
    real = extra.filter((k) => !isControl(k));
  }
  const controlOnly = extra.filter(isControl);
  const known = KNOWN_EQUIVALENT[m.id] || null;
  let verdict;
  if (real.length) { verdict = 'CAUGHT '; genuine++; }
  else if (known) { verdict = 'EQUIV  '; equivalent++; }
  else { verdict = 'MISSED '; missed++; }
  rows.push({ id: m.id, name: m.name, n, verdict: verdict.trim(), by: real, controlOnly, known });
  console.log('  ' + verdict + m.id + '  N=' + n.toLocaleString('en-US') +
              '  by [' + (real.join(',') || 'NOTHING') + ']' +
              (controlOnly.length ? '  (+ ' + controlOnly.join(',') + ', control-anchor only — not evidence)' : '') +
              '   ' + m.name);
  if (!real.length && known) console.log('           ' + known);
}
/* One result file per invocation, named for the slice it covers, so a sweep
 * that had to be run in parts does not overwrite its own evidence. */
const tag = rows.length ? rows[0].id + '-' + rows[rows.length - 1].id : 'none';
writeFileSync('output/vero-xlround/sweep-result-' + tag + '.json',
              JSON.stringify({ N, baselineRed: [...B].sort(), rows }, null, 1), 'utf8');
console.log('');
console.log('  ' + genuine + ' caught by a real assertion · ' + equivalent +
            ' known-equivalent (nothing to catch) · ' + missed + ' MISSED, of ' + rows.length);
process.exit(missed === 0 ? 0 : 1);
