/* ROUND 20 PART A ADDENDUM (RULING-ITEM2-verotty.txt md5 a1efdfb8): harness-only, add-only edits.
 * R2 demandwarm third apply on the record-cap anchor; R3 + coordinator (6) key-row census before/after;
 * expected readings; selfcheck anchor. Each replace asserts exactly one anchor. Run from the game root. */
import { readFileSync, writeFileSync } from 'node:fs';
const one = (s, a, b, tag) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(tag + ': anchor count ' + n); return s.replace(a, b); };

const P = 'tools/s45/_probe-dispagree.mjs';
let s = readFileSync(P, 'utf8');
s = one(s,
  `      apply("  function s41DispDrainShots() {", "  function s41DispDrainShots() { return; /* demandwarm mutant */", kind + '-drain');\n`,
  `      apply("  function s41DispDrainShots() {", "  function s41DispDrainShots() { return; /* demandwarm mutant */", kind + '-drain');\n` +
  `      /* ROUND 20 PART A ADDENDUM (RULING-ITEM2-verotty R2): after the harness warm both global record slots are\n` +
  `       * taken, so s41DispStart returns null at the cap and nothing can queue; the mutant lifts the cap too, so it\n` +
  `       * breaks BOTH guards the shipped "no demanded build inside a paint" rests on after warm (:2491 and :2737). */\n` +
  `      apply("    if (s41DispRecordsStarted >= S41_DISP_RECORDS_MAX) return null;", "    if (false) return null; /* demandwarm mutant */", kind + '-cap');\n`, 'dw-cap');

/* key row: census before / after (R3 + coordinator item 6) */
s = one(s,
  `          const out = { warmOpenAtKey: cen().warmOpen, warmCompleteAtKey: cen().warmComplete, demandSyncBefore: cen().demandSync, tries: [], painted: false, fresh: false, paints: 0 };`,
  `          const out = { warmOpenAtKey: cen().warmOpen, warmCompleteAtKey: cen().warmComplete, demandSyncBefore: cen().demandSync, tries: [], painted: false, fresh: false, paints: 0 };\n` +
  `          /* PART A ADDENDUM (ruling R3 + coordinator 6): census BEFORE the key, print only */\n` +
  `          { const c0 = cen(); out.censusBefore = { recordsStarted: c0.recordsStarted, oneShotQueued: c0.oneShotQueued, lateBytes: c0.lateBytes, fillQueued: c0.fillQueued, demandSync: c0.demandSync }; }`, 'row-before');
s = one(s,
  `          out.demandSyncAfter = cen().demandSync; out.warmOpenAfter = cen().warmOpen;\n          return out;`,
  `          out.demandSyncAfter = cen().demandSync; out.warmOpenAfter = cen().warmOpen;\n` +
  `          { const c1 = cen(); out.censusAfter = { recordsStarted: c1.recordsStarted, oneShotQueued: c1.oneShotQueued, lateBytes: c1.lateBytes, fillQueued: c1.fillQueued, demandSync: c1.demandSync }; }   /* PART A ADDENDUM */\n` +
  `          return out;`, 'row-after');
/* the FIRED rule on the DELTA and recordsStarted >= 3 (ruling "EXPECTED READINGS"); the old line stays */
s = one(s,
  `        if (oneShot.painted && oneShot.demandSyncAfter !== 0) report.failures.push(`,
  `        /* PART A ADDENDUM (RULING-ITEM2-verotty EXPECTED READINGS): scored on the DELTA. Uncontrolled expectation:\n` +
  `         * warm complete at the key, recordsStarted 2 before and after, demandSync 0 -> 0. demandwarm: recordsStarted >= 3\n` +
  `         * after the key AND a demandSync rise >= 1, else INVALID. The pre-warm census stays evidence only. */\n` +
  `        { const cb = oneShot.censusBefore || {}, ca = oneShot.censusAfter || {}, rise = (oneShot.demandSyncAfter || 0) - (oneShot.demandSyncBefore || 0);\n` +
  `          const exp = CONTROL === 'demandwarm'\n` +
  `            ? { expected: 'painted, fresh, recordsStarted >= 3 after the key, demandSync rise >= 1', match: !!(oneShot.painted && oneShot.fresh && ca.recordsStarted >= 3 && rise >= 1) }\n` +
  `            : { expected: 'warmCompleteAtKey true, recordsStarted 2 before and after, demandSync 0 -> 0', match: !!(oneShot.warmCompleteAtKey === true && cb.recordsStarted === 2 && ca.recordsStarted === 2 && oneShot.demandSyncBefore === 0 && oneShot.demandSyncAfter === 0) };\n` +
  `          report.oneShotKeyExpected = { control: CONTROL || null, ...exp, rise, recordsStartedBefore: cb.recordsStarted, recordsStartedAfter: ca.recordsStarted, oneShotQueuedBefore: cb.oneShotQueued, oneShotQueuedAfter: ca.oneShotQueued,\n` +
  `            lateBytesBefore: cb.lateBytes, lateBytesAfter: ca.lateBytes, fillQueuedBefore: cb.fillQueued, fillQueuedAfter: ca.fillQueued };\n` +
  `          console.log('ITEM 2 expected readings:', JSON.stringify(report.oneShotKeyExpected));\n` +
  `          if (CONTROL === 'demandwarm' && !exp.match) report.failures.push('INVALID: demandwarm did not fire (ruling: recordsStarted after the key ' + ca.recordsStarted + ' must be >= 3 AND demandSync rise ' + rise + ' must be >= 1)');\n` +
  `          else if (CONTROL === 'demandwarm') console.log('demandwarm control FIRED (ruling form): recordsStarted ' + cb.recordsStarted + ' -> ' + ca.recordsStarted + ', demandSync +' + rise); }\n` +
  `        if (oneShot.painted && oneShot.demandSyncAfter !== 0) report.failures.push(`, 'expected');
writeFileSync(P, s);

const S = 'output/perf-s45-20260913/round20/build/selfcheck-r20.mjs';
let t = readFileSync(S, 'utf8');
t = one(t, `    drawEntry_cA1_cA5_cA6: '  function draw(ctx) {',`,
  `    demandwarm_cap: '    if (s41DispRecordsStarted >= S41_DISP_RECORDS_MAX) return null;',   /* PART A ADDENDUM (RULING-ITEM2 R2) */\n    drawEntry_cA1_cA5_cA6: '  function draw(ctx) {',`, 'sc-anchor');
t = one(t, `  check('ITEM 2: demandwarm FIRED line text present', disp.includes("'INVALID: demandwarm did not fire (demandSync '"));`,
  `  check('ITEM 2: demandwarm FIRED line text present', disp.includes("'INVALID: demandwarm did not fire (demandSync '"));\n` +
  `  check('ADDENDUM R2: demandwarm has THREE applies (warm, drain, cap) and the cap apply targets the unique record-cap anchor', /kind \\+ '-warm'\\)/.test(disp) && /kind \\+ '-drain'\\)/.test(disp) && disp.includes('apply("    if (s41DispRecordsStarted >= S41_DISP_RECORDS_MAX) return null;", "    if (false) return null; /* demandwarm mutant */", kind + \\'-cap\\');'));\n` +
  `  check('ADDENDUM R3/(6): key row prints recordsStarted, oneShotQueued, lateBytes, fillQueued before AND after the key', disp.includes('out.censusBefore = { recordsStarted: c0.recordsStarted, oneShotQueued: c0.oneShotQueued, lateBytes: c0.lateBytes, fillQueued: c0.fillQueued') && disp.includes('out.censusAfter = { recordsStarted: c1.recordsStarted, oneShotQueued: c1.oneShotQueued, lateBytes: c1.lateBytes, fillQueued: c1.fillQueued'));\n` +
  `  check('ADDENDUM (4): expected readings coded - demandwarm FIRED needs recordsStarted >= 3 AND demandSync rise >= 1; uncontrolled expects 2/2 and 0 -> 0', disp.includes("ca.recordsStarted >= 3 && rise >= 1") && disp.includes("cb.recordsStarted === 2 && ca.recordsStarted === 2 && oneShot.demandSyncBefore === 0 && oneShot.demandSyncAfter === 0"));\n` +
  `  check('ADDENDUM (5): the pre-warm census gates nothing (no failures.push in its line)', (() => { const l = disp.split('\\n').find((x) => x.includes('report.preWarmCensus = await')); return !!l && !l.includes('failures.push'); })());\n` +
  `  { const prod = readFileSync(join(ROOT, 'js/xlplay.js')); const m = createHash('md5').update(prod).digest('hex'); const src = prod.toString('utf8'); const apply = (x, a, b) => x.includes(a) ? x.replace(a, b) : null;\n` +
  `    let mu = apply(src, '  function s41DispWarmOpen() { return !s41DispWarmComplete(); }', '  function s41DispWarmOpen() { return true; }'); mu = mu && apply(mu, '  function s41DispDrainShots() {', '  function s41DispDrainShots() { return; /* demandwarm mutant */'); mu = mu && apply(mu, '    if (s41DispRecordsStarted >= S41_DISP_RECORDS_MAX) return null;', '    if (false) return null; /* demandwarm mutant */');\n` +
  `    check('ADDENDUM: product file still 546b89d6 and the three demandwarm applies all resolve on it (served source builds)', m === '546b89d6c02bd12c95f62058bf3257a5' && !!mu && mu.includes('if (false) return null; /* demandwarm mutant */'), m); }`, 'sc-checks');
writeFileSync(S, t);
console.log('addendum applied');
