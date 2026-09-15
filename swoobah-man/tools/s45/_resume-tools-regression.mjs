/* Targeted, browser-free regressions for the two S45 r2 resumed tool findings.
 *
 *   node tools/s45/_resume-tools-regression.mjs
 *   node tools/s45/_resume-tools-regression.mjs \
 *     --histogram-source output/verify-s45/r2/resume-tools/histogram.mjs.before \
 *     --cache-source output/verify-s45/r2/resume-tools/cache-breakdown.mjs.before
 *
 * The optional source paths run the checks against captured pre-edit bytes.
 * A temporary copy stays beside the production tool so its imports and GAME-relative paths resolve
 * exactly as they do in normal use. Every temporary path is inspected before removal.
 */
import {
  lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmdirSync,
  unlinkSync, writeFileSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const GAME = resolve(HERE, '..', '..');
const args = process.argv.slice(2);
const sourceArg = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const sourcePath = (value, fallback) => value ? (isAbsolute(value) ? value : resolve(GAME, value)) : resolve(HERE, fallback);
const HISTOGRAM = sourcePath(sourceArg('--histogram-source'), 'histogram.mjs');
const CACHE = sourcePath(sourceArg('--cache-source'), 'cache-breakdown.mjs');
const WORK_PARENT = resolve(GAME, 'output', 'verify-s45', 'r2', 'resume-tools');
mkdirSync(WORK_PARENT, { recursive: true });
const WORK = mkdtempSync(join(WORK_PARENT, '.resume-tools-test-'));
const tempFiles = [];
let failed = 0, total = 0;

function assert(condition, message) { if (!condition) throw new Error(message); }
function check(name, fn) {
  total += 1;
  try { fn(); console.log('ok - ' + name); }
  catch (error) { failed += 1; console.error('not ok - ' + name + '\n  ' + String(error && error.message || error).replace(/\n/g, '\n  ')); }
}
function run(file, runArgs, env = {}) {
  return spawnSync(process.execPath, [file, ...runArgs], { cwd: GAME, encoding: 'utf8', env: { ...process.env, ...env } });
}
function patchedCopy(sourcePath, replacements) {
  let source = readFileSync(sourcePath, 'utf8');
  for (const [pattern, replacement, label] of replacements) {
    assert(pattern.test(source), 'source seam missing: ' + label);
    source = source.replace(pattern, replacement);
  }
  const file = resolve(HERE, `._resume-${process.pid}-${tempFiles.length}.mjs`);
  assert(!readdirSync(HERE).includes(file.split(/[\\/]/).pop()), 'temporary source path already exists');
  writeFileSync(file, source);
  tempFiles.push(file);
  return file;
}
function fixtureDir(name) {
  const dir = resolve(WORK, name);
  mkdirSync(dir, { recursive: false });
  return dir;
}
function validResult(cell, rep, startedAt) {
  const stats = { n: 10, mean: 10, median: 10, p95: 10, p99: 10, max: 10, min: 10, over16_7: 0, over33_4: 0 };
  const warmStats = { ...stats, n: 2 };
  return {
    cell, rep, startedAt, cpuThrottleRate: 1, errors: [],
    displayRefresh: { medianDeltaMs: 16.6667, hz: 60 },
    throttleCheck: { ratio: 1 }, throttleCheckAfter: { ratioVsRate1Before: 1 },
    measurement: {
      collectorDropped: 0, rafDeltaMs: stats, vsyncDeltaMs: stats,
      callbacksPerVsync: { n: 10, mean: 1, first2s: 1, last2s: 1, perSecondFromRoundStart: Array(12).fill(1) },
      ourPerVsyncMs: { ...stats }, updateMs: { ...stats }, boardDrawMs: { ...stats }, castDrawMs: { ...stats }, ourMs: { ...stats },
      warmupBurst: { frames: 2, rafDeltaMs: warmStats }, loopPauses: [],
      gate: { frameP95RawMs: 10 },
    },
    play: { restarts: 0 }, raw: { now: [], ts: [], roundT0: 0 },
  };
}
function failedMarker(cell, rep, startedAt, failedAt = startedAt) {
  return [
    'S45 histogram failed attempt', `cell=${cell}`, `rep=${rep}`,
    `startedAt=${startedAt}`, `failedAt=${failedAt}`, 'error=synthetic regression failure', '',
  ].join('\n');
}
function startedMarker(cell, rep, startedAt) {
  return ['S45 histogram attempt in progress', `cell=${cell}`, `rep=${rep}`, `startedAt=${startedAt}`, ''].join('\n');
}
function histogramCopy(outDir, sourcePath = HISTOGRAM, inject = '') {
  const outLiteral = JSON.stringify(outDir.replace(/\\/g, '/'));
  return patchedCopy(sourcePath, [
    [/const OUT = resolve\(GAME, 'output', 'perf-s45'\);/, `const OUT = ${outLiteral};`, 'histogram OUT'],
    ...(inject ? [[/\(async \(\) => \{/, `(async () => {\n${inject}`, 'histogram main']] : []),
  ]);
}
function summaryRun(dir, sourcePath = HISTOGRAM, reps = 1) {
  const copy = histogramCopy(dir, sourcePath);
  const r = run(copy, ['--summary', '--only', 'desktop-1x-s38', '--reps', String(reps)]);
  return { ...r, text: (r.stdout || '') + (r.stderr || '') };
}

check('newer failed attempt supersedes an older passing JSON', () => {
  const dir = fixtureDir('newer-failure');
  writeFileSync(resolve(dir, 'desktop-1x-s38-r1.json'), JSON.stringify(validResult('desktop-1x-s38', 1, '2026-09-13T10:00:00.000Z')));
  writeFileSync(resolve(dir, 'desktop-1x-s38-r1.FAILED.txt'), failedMarker('desktop-1x-s38', 1, '2026-09-13T11:00:00.000Z'));
  const r = summaryRun(dir);
  assert(r.status === 1, 'failing summary CLI exited ' + r.status + ', want 1\n' + r.text);
  assert(r.text.includes('FAILED ATTEMPT'), 'failed attempt is absent from summary\n' + r.text);
  assert(r.text.includes('Verdict: FAIL'), 'stale passing JSON still wins\n' + r.text);
});

check('aborted attempt marker supersedes an older passing JSON', () => {
  const dir = fixtureDir('aborted');
  writeFileSync(resolve(dir, 'desktop-1x-s38-r1.json'), JSON.stringify(validResult('desktop-1x-s38', 1, '2026-09-13T10:00:00.000Z')));
  writeFileSync(resolve(dir, 'desktop-1x-s38-r1.STARTED.txt'), startedMarker('desktop-1x-s38', 1, '2026-09-13T11:00:00.000Z'));
  const r = summaryRun(dir);
  assert(r.status === 1, 'failing summary CLI exited ' + r.status + ', want 1\n' + r.text);
  assert(r.text.includes('INCOMPLETE ATTEMPT') && r.text.includes('Verdict: FAIL'), 'aborted attempt left stale PASS active\n' + r.text);
});

check('failed-only attempt appears and fails the matrix', () => {
  const dir = fixtureDir('failed-only');
  writeFileSync(resolve(dir, 'desktop-1x-s38-r1.FAILED.txt'), failedMarker('desktop-1x-s38', 1, '2026-09-13T11:00:00.000Z'));
  const r = summaryRun(dir);
  assert(r.status === 1, 'failing summary CLI exited ' + r.status + ', want 1\n' + r.text);
  assert(r.text.includes('FAILED ATTEMPT') && r.text.includes('Verdict: FAIL'), 'failed-only attempt was hidden\n' + r.text);
});

check('newer success wins ordering and retires an older active failure marker', () => {
  const dir = fixtureDir('newer-success');
  const tag = 'desktop-1x-s38-r1';
  const marker = resolve(dir, tag + '.FAILED.txt');
  writeFileSync(marker, failedMarker('desktop-1x-s38', 1, '2026-09-13T10:00:00.000Z'));
  writeFileSync(resolve(dir, tag + '.json'), JSON.stringify(validResult('desktop-1x-s38', 1, '2026-09-13T09:00:00.000Z')));
  writeFileSync(resolve(dir, 'candidate.json'), JSON.stringify(validResult('desktop-1x-s38', 1, '2026-09-13T11:00:00.000Z')));
  const inject = `  if (process.argv.includes('--regression-retire')) {\n    writeResultFile('${tag}', JSON.parse(readFileSync(resolve(OUT, 'candidate.json'), 'utf8')));\n    summary(['desktop-1x-s38'], 1);\n    retireFailedMarker('${tag}', '2026-09-13T11:00:00.000Z');\n    return;\n  }\n  if (process.argv.includes('--regression-keep-newer')) {\n    retireFailedMarker('${tag}', '2026-09-13T11:00:00.000Z');\n    return;\n  }\n`;
  const copy = histogramCopy(dir, HISTOGRAM, inject);
  const rr = run(copy, ['--regression-retire']);
  const text = (rr.stdout || '') + (rr.stderr || '');
  assert(rr.status === 0, 'retire helper exited ' + rr.status + '\n' + text);
  assert(text.includes('Verdict: PASS'), 'newer JSON did not beat the still-active older failure marker\n' + text);
  assert(!readdirSync(dir).includes(tag + '.FAILED.txt'), 'active failed marker survived newer success');
  const attemptFiles = readdirSync(resolve(dir, 'attempts'));
  const archived = attemptFiles.filter((name) => name.includes(tag) && name.endsWith('.FAILED.txt'));
  const archivedJson = attemptFiles.filter((name) => name.includes(tag) && name.endsWith('.json'));
  assert(archived.length === 1, 'failed evidence was not archived exactly once: ' + JSON.stringify(archived));
  assert(archivedJson.length === 1, 'prior passing JSON was overwritten instead of archived: ' + JSON.stringify(archivedJson));
  const r = summaryRun(dir);
  assert(r.text.includes('Verdict: PASS'), 'newer complete success did not pass\n' + r.text);
});

check('tie favors failure and an older success cannot retire a newer failure', () => {
  const tie = fixtureDir('tie-failure');
  const tag = 'desktop-1x-s38-r1', at = '2026-09-13T11:00:00.000Z';
  writeFileSync(resolve(tie, tag + '.json'), JSON.stringify(validResult('desktop-1x-s38', 1, at)));
  writeFileSync(resolve(tie, tag + '.FAILED.txt'), failedMarker('desktop-1x-s38', 1, at));
  let r = summaryRun(tie);
  assert(r.text.includes('FAILED ATTEMPT') && r.text.includes('Verdict: FAIL'), 'equal-start failure did not win\n' + r.text);

  const newer = fixtureDir('newer-marker-guard');
  const marker = resolve(newer, tag + '.FAILED.txt');
  writeFileSync(marker, failedMarker('desktop-1x-s38', 1, '2026-09-13T12:00:00.000Z'));
  const inject = `  if (process.argv.includes('--regression-keep-newer')) {\n    retireFailedMarker('${tag}', '2026-09-13T11:00:00.000Z');\n    return;\n  }\n`;
  const copy = histogramCopy(newer, HISTOGRAM, inject);
  r = run(copy, ['--regression-keep-newer']);
  assert(r.status === 0 && readdirSync(newer).includes(tag + '.FAILED.txt'), 'older success retired a newer failed marker');
});

check('malformed and incomplete result JSON fail closed', () => {
  const malformed = fixtureDir('malformed');
  writeFileSync(resolve(malformed, 'desktop-1x-s38-r1.json'), '{not json');
  let r = summaryRun(malformed);
  assert(r.status === 1 && r.text.includes('INVALID RESULT') && r.text.includes('Verdict: INVALID'), 'malformed JSON did not fail closed\n' + r.text);

  const incomplete = fixtureDir('incomplete');
  writeFileSync(resolve(incomplete, 'desktop-1x-s38-r1.json'), JSON.stringify({ cell: 'desktop-1x-s38', rep: 1, startedAt: '2026-09-13T11:00:00.000Z' }));
  r = summaryRun(incomplete);
  assert(r.status === 1 && r.text.includes('INVALID RESULT') && r.text.includes('Verdict: INVALID'), 'incomplete JSON did not fail closed\n' + r.text);
});

check('zero-count timing stats fail closed', () => {
  const dir = fixtureDir('zero-count-stat');
  const result = validResult('desktop-1x-s38', 1, '2026-09-13T13:00:00.000Z');
  result.measurement.vsyncDeltaMs.n = 0;
  writeFileSync(resolve(dir, 'desktop-1x-s38-r1.json'), JSON.stringify(result));
  let r = summaryRun(dir);
  assert(r.status === 1 && r.text.includes('INVALID RESULT') && r.text.includes('vsyncDeltaMs.n'), 'zero frame count did not fail closed\n' + r.text);

  const fractionalDir = fixtureDir('fractional-count-stat');
  const fractional = validResult('desktop-1x-s38', 1, '2026-09-13T13:00:30.000Z');
  fractional.measurement.rafDeltaMs.n = 1.5;
  writeFileSync(resolve(fractionalDir, 'desktop-1x-s38-r1.json'), JSON.stringify(fractional));
  r = summaryRun(fractionalDir);
  assert(r.status === 1 && r.text.includes('rafDeltaMs.n'), 'noninteger frame count did not fail closed\n' + r.text);
});

check('negative timing stats fail closed', () => {
  const dir = fixtureDir('negative-timing-stat');
  const result = validResult('desktop-1x-s38', 1, '2026-09-13T13:01:00.000Z');
  result.measurement.vsyncDeltaMs.p95 = -10;
  writeFileSync(resolve(dir, 'desktop-1x-s38-r1.json'), JSON.stringify(result));
  const r = summaryRun(dir);
  assert(r.status === 1 && r.text.includes('INVALID RESULT') && r.text.includes('vsyncDeltaMs.p95'), 'negative timing value did not fail closed\n' + r.text);
});

check('impossible percentile order fails while rounded zero durations remain valid', () => {
  const badDir = fixtureDir('bad-percentile-order');
  const bad = validResult('desktop-1x-s38', 1, '2026-09-13T13:02:00.000Z');
  bad.measurement.vsyncDeltaMs.median = 12;
  bad.measurement.vsyncDeltaMs.p95 = 10;
  writeFileSync(resolve(badDir, 'desktop-1x-s38-r1.json'), JSON.stringify(bad));
  let r = summaryRun(badDir);
  assert(r.status === 1 && r.text.includes('INVALID RESULT') && r.text.includes('percentile/order'), 'contradictory percentile order passed\n' + r.text);

  const zeroDir = fixtureDir('rounded-zero-duration');
  const zero = validResult('desktop-1x-s38', 1, '2026-09-13T13:03:00.000Z');
  for (const name of ['ourPerVsyncMs', 'updateMs', 'boardDrawMs', 'castDrawMs', 'ourMs']) {
    Object.assign(zero.measurement[name], { min: 0, mean: 0, median: 0, p95: 0, p99: 0, max: 0, over16_7: 0, over33_4: 0 });
  }
  writeFileSync(resolve(zeroDir, 'desktop-1x-s38-r1.json'), JSON.stringify(zero));
  r = summaryRun(zeroDir);
  assert(r.status === 0 && r.text.includes('Verdict: PASS'), 'legitimate rounded zero durations were rejected\n' + r.text);
});

check('historical result without raw P95 keeps rounded-P95 fallback', () => {
  const source = resolve(GAME, 'output', 'perf-s45', 'desktop-1x-s38-r2.json');
  const before = readFileSync(source);
  const sourceHash = '52a6c5753aef5e3f297c1256f47446f8b906790bf699925cd40d75dba083c82b';
  const gotHash = createHash('sha256').update(before).digest('hex');
  assert(gotHash === sourceHash, 'historical fixture changed before test: ' + gotHash);
  const dir = fixtureDir('historical-no-raw-p95');
  writeFileSync(resolve(dir, 'desktop-1x-s38-r2.json'), before);
  const r = summaryRun(dir, HISTOGRAM, 2);
  assert(r.status === 1 && r.text.includes('| desktop-1x-s38 | r2 | yes |') && r.text.includes('**18.3**') && r.text.includes('PASS* (56.82 Hz'),
    'historical result lost rounded-P95 fallback\n' + r.text);
  assert(createHash('sha256').update(readFileSync(source)).digest('hex') === sourceHash, 'historical fixture was modified by regression');
});

check('present invalid raw P95 values fail closed', () => {
  for (const [name, value] of [['null', null], ['negative', -1], ['nonnumeric', 'NaN']]) {
    const dir = fixtureDir('raw-p95-' + name);
    const result = validResult('desktop-1x-s38', 1, '2026-09-13T13:04:00.000Z');
    result.measurement.gate.frameP95RawMs = value;
    writeFileSync(resolve(dir, 'desktop-1x-s38-r1.json'), JSON.stringify(result));
    const r = summaryRun(dir);
    assert(r.status === 1 && r.text.includes('frameP95RawMs present but non-finite/negative'), name + ' raw P95 did not fail closed\n' + r.text);
  }
  const infiniteDir = fixtureDir('raw-p95-infinite');
  const infinite = validResult('desktop-1x-s38', 1, '2026-09-13T13:04:30.000Z');
  const json = JSON.stringify(infinite).replace('"frameP95RawMs":10', '"frameP95RawMs":1e400');
  assert(json.includes('1e400'), 'nonfinite JSON control injection missed');
  writeFileSync(resolve(infiniteDir, 'desktop-1x-s38-r1.json'), json);
  const r = summaryRun(infiniteDir);
  assert(r.status === 1 && r.text.includes('frameP95RawMs present but non-finite/negative'), 'infinite raw P95 did not fail closed\n' + r.text);
});

check('cache coverage needs 3 distinct cached-path squares and validates sizes', () => {
  const boardSource = readFileSync(resolve(GAME, 'js', 'boardxl.js'), 'utf8');
  assert(boardSource.includes('root.SwoobahBoardXL = {'), 'sampler global is not exported by boardxl.js');
  const injection = `if (SELF_TEST) {\n  const make = (col, row, patch) => Object.assign({ figure: 'cyan', col, row, sq: 10, cellBoard: [20, 10], rect: [0, 0, 20, 10], disp: { key: '20x10', cellW: 20, cellH: 10 } }, patch || {});\n  const base = { boardKeys: { tileBoardPx: 10, view: { drift: 1 } }, built: { census: { levers: { bucketRatio: 1 } } } };\n  const D = (samples, bucketRatio) => displaySizeCheck(Object.assign({ samples }, base, bucketRatio ? { built: { census: { levers: { bucketRatio } } } } : {}));\n  const expect = (ok, message) => { if (!ok) throw new Error(message); };\n  expect(!D([]).coverageOk, '0 distinct cached squares passed');\n  expect(!D([make(1,1)]).coverageOk, '1 distinct cached square passed');\n  expect(!D([make(1,1), make(2,1)]).coverageOk, '2 distinct cached squares passed');\n  expect(D([make(1,1), make(2,1), make(3,1)]).coverageOk && D([make(1,1), make(2,1), make(3,1)]).allMatch, '3 valid distinct cached squares failed');\n  expect(!D([make(1,1), make(1,1), make(1,1)]).coverageOk, 'duplicate squares counted toward coverage');\n  expect(!D([make(1.1,1), make(2.2,1), make(3.3,1)]).coverageOk, 'fractional positions counted as board squares');\n  expect(!D([make(1,1), make(2,1), make(3,1,{disp:null})]).coverageOk, 'uncached sample counted toward coverage');\n  expect(D([make(1,1), make(2,1), make(3,1,{rect:[0,0,19,10]})]).coverageOk && !D([make(1,1), make(2,1), make(3,1,{rect:[0,0,19,10]})]).allMatch, 'wrong drawn size passed');\n  expect(D([make(1,1), make(2,1), make(3,1,{disp:{key:'19x10',cellW:19,cellH:10}})]).coverageOk && !D([make(1,1), make(2,1), make(3,1,{disp:{key:'19x10',cellW:19,cellH:10}})]).allMatch, 'wrong record size passed');\n  expect(!D([make(1,1), make(2,1), make(3,1,{disp:{key:'WRONG',cellW:20,cellH:10}})]).allMatch, 'wrong key passed');\n  const bucket = [1,2,3].map((col) => make(col,1,{cellBoard:[20,20],rect:[0,0,20,20],disp:{key:'21x21',cellW:21,cellH:21}}));\n  expect(D(bucket, 1.07).allMatch, 'documented bucket-reference shrink failed');\n  const bucketNotApplied = [1,2,3].map((col) => make(col,1,{cellBoard:[20,20],rect:[0,0,20,20],disp:{key:'20x20',cellW:20,cellH:20}}));\n  expect(!D(bucketNotApplied, 1.07).allMatch, 'identity record passed when bucket formula requires 21');\n  const upscale = [1,2,3].map((col) => make(col,1,{cellBoard:[20,20],rect:[0,0,20,20],disp:{key:'19x19',cellW:19,cellH:19}}));\n  const overShrink = [1,2,3].map((col) => make(col,1,{cellBoard:[20,20],rect:[0,0,20,20],disp:{key:'23x23',cellW:23,cellH:23}}));\n  expect(!D(upscale, 1.07).allMatch, 'bucket upscale passed');\n  expect(!D(overShrink, 1.07).allMatch, 'bucket over-shrink passed');\n  const drifted = [1,2,3].map((col) => make(col,1,{sq:10.4,drift:0.98,cellBoard:[20,20],rect:[0,0,20,20],disp:{key:'20x20',cellW:20,cellH:20}}));\n  expect(D(drifted).allMatch, 'per-sample drift-compensated requested size failed');\n  expect(displaySizeVerdict({totalBytes:1}, D([make(1,1)])) === 'FAIL', 'coverage failure did not reach Table D verdict');\n  expect(displaySizeVerdict({totalBytes:1}, D([make(1,1),make(2,1),make(3,1)])) === 'PASS', 'valid coverage did not pass Table D verdict');\n  console.log('cache coverage: 0/1/2 fail; 3 distinct integer cached squares pass');\n  console.log('cache controls: duplicate/fractional/uncached/wrong key or sizes/bucket identity/upscale/over-shrink fail; exact bucket and drift pass');\n  process.exit(0);\n}`;
  const copy = patchedCopy(CACHE, [[/if \(SELF_TEST\) \{ selfTest\(\); process\.exit\(0\); \}/, injection, 'cache self-test']]);
  const r = run(copy, ['--self-test']);
  const text = (r.stdout || '') + (r.stderr || '');
  assert(r.status === 0, 'cache helper regression exited ' + r.status + '\n' + text);
  assert(text.includes('0/1/2 fail; 3 distinct integer cached squares pass') && text.includes('wrong key or sizes/bucket identity/upscale/over-shrink fail; exact bucket and drift pass'), 'cache proof lines missing\n' + text);
});

function removeOwnedTree(root) {
  const base = root.split(/[\\/]/).pop();
  assert(base.startsWith('.resume-tools-test-'), 'refusing to remove unowned test directory ' + root);
  function visit(path) {
    const st = lstatSync(path);
    assert(!st.isSymbolicLink(), 'refusing to remove symlink ' + path);
    if (st.isDirectory()) {
      for (const name of readdirSync(path)) visit(resolve(path, name));
      assert(readdirSync(path).length === 0, 'directory changed during cleanup ' + path);
      rmdirSync(path);
    } else {
      readFileSync(path);
      unlinkSync(path);
    }
  }
  visit(root);
}
for (const file of tempFiles) {
  const st = lstatSync(file);
  assert(st.isFile() && !st.isSymbolicLink(), 'refusing to remove unexpected temporary source ' + file);
  readFileSync(file);
  unlinkSync(file);
}
removeOwnedTree(WORK);

if (failed) {
  console.error(`FAIL ${failed}/${total} targeted regressions`);
  process.exit(1);
}
console.log(`PASS ${total}/${total} targeted regressions`);
