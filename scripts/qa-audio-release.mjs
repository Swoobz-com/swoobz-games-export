// THE AUDIO RELEASE GATE (orchestrator ruling WI-5b-R5 4): N consecutive passing fixed-mode audio-sync runs (default 3), with the
// refinement's DIRECTION gate JUDGED (not "NOT JUDGED") in at least one of them. One fixed run is not a release verdict: round 4 passed
// 1 of 3 runs on the same code, and the number of refinement moves per run ranged 6..237 (a run can leave the direction unjudged).
//
//   node scripts/qa-audio-release.mjs [--port 5344] [--runs 3] [--out <dir>] [--driver <script>]
//   node scripts/qa-audio-release.mjs --selftest        the decision rule against known outcomes (no browser)
//
// Each run is `qa-audio-sync.mjs --port P --mode fixed --json <out>/aud-<k>.json --raw <out>/aud-<k>.raw.json`, its stdout kept in
// <out>/aud-<k>.log. The runs are SEQUENTIAL (never in parallel: the load rule). Exit 0 only when every run exits 0 AND the direction gate
// read PASS (judged) in at least one; any run that exits 1 fails the gate (exit 1) and stops it; a run that exits 2 (could not measure)
// makes the gate exit 2 (MISSING, never a pass). --driver substitutes the driver script (used by the self-test of this file's exits).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JUDGED_PASS = /^\[ PASS \] WI-5 the refinement moves beats TOWARD/m;
const JUDGED_FAIL = /^\[ FAIL \] WI-5 the refinement moves beats TOWARD/m;
// WI-5b-R7: case-insensitive (the driver prints "(NOT judged by this run)" and the detail "NOT JUDGED (...)"; either form is the same verdict)
const NOT_JUDGED = /^\[ INFO \] WI-5 the refinement moves beats TOWARD.*NOT judged/im;

/** The release decision over the runs so far: { exit, detail }. `want` = how many consecutive passing runs are required. */
export function releaseDecision(runs, want) {
  const failed = runs.find((r) => r.exit !== 0);
  if (failed) return { exit: failed.exit === 2 ? 2 : 1, detail: `run ${failed.k} exited ${failed.exit}${failed.exit === 2 ? ' (could not measure: MISSING, not a pass)' : ''}` };
  if (runs.length < want) return { exit: 1, detail: `${runs.length} of ${want} runs` };
  const judged = runs.filter((r) => r.direction === 'judged-pass').length;
  if (judged === 0) return { exit: 1, detail: `${want}/${want} runs passed, but the direction gate was NOT JUDGED in any of them (NOT JUDGED never counts as a pass)` };
  return { exit: 0, detail: `${want}/${want} consecutive fixed-mode runs passed; direction judged PASS in ${judged}` };
}

export function directionOf(stdout) {
  if (JUDGED_FAIL.test(stdout)) return 'judged-fail';
  if (JUDGED_PASS.test(stdout)) return 'judged-pass';
  if (NOT_JUDGED.test(stdout)) return 'not-judged';
  return 'absent';
}

function selftest() {
  const r = (k, exit, direction) => ({ k, exit, direction });
  const cases = [
    ['3 passes, direction judged in one', [r(1, 0, 'not-judged'), r(2, 0, 'judged-pass'), r(3, 0, 'not-judged')], 0],
    ['3 passes, direction never judged', [r(1, 0, 'not-judged'), r(2, 0, 'not-judged'), r(3, 0, 'not-judged')], 1],
    ['run 2 fails', [r(1, 0, 'judged-pass'), r(2, 1, 'judged-pass')], 1],
    // WI-5b-R7: a FULL 3-run set with an exit-1 run in it (the only shape that kills "a failed run is ignored": a 2-run set fails anyway)
    ['3 runs, run 2 exited 1, the others pass judged', [r(1, 0, 'judged-pass'), r(2, 1, 'judged-pass'), r(3, 0, 'judged-pass')], 1],
    ['3 runs, run 3 exited 1', [r(1, 0, 'judged-pass'), r(2, 0, 'judged-pass'), r(3, 1, 'not-judged')], 1],
    ['run 3 could not measure', [r(1, 0, 'judged-pass'), r(2, 0, 'judged-pass'), r(3, 2, 'absent')], 2],
    ['only 2 runs', [r(1, 0, 'judged-pass'), r(2, 0, 'judged-pass')], 1],
  ];
  let ok = true;
  for (const [name, runs, want] of cases) {
    const d = releaseDecision(runs, 3);
    const pass = d.exit === want;
    ok &&= pass;
    console.log(`${pass ? '[ PASS ]' : '[ FAIL ]'} ${name}: exit ${d.exit} (want ${want}) :: ${d.detail}`);
  }
  for (const [txt, want] of [['[ PASS ] WI-5 the refinement moves beats TOWARD their rVFC truth', 'judged-pass'], ['[ INFO ] WI-5 the refinement moves beats TOWARD their rVFC truth (NOT judged by this run) :: x', 'not-judged'], ['[ INFO ] WI-5 the refinement moves beats TOWARD their rVFC truth (>= 10 moves) :: NOT JUDGED (4 < 10 moves, none leaning the wrong way)', 'not-judged'], ['[ FAIL ] WI-5 the refinement moves beats TOWARD x', 'judged-fail'], ['nothing', 'absent']]) {
    const got = directionOf(txt);
    ok &&= got === want;
    console.log(`${got === want ? '[ PASS ]' : '[ FAIL ]'} directionOf reads '${txt.slice(0, 40)}...' as ${got} (want ${want})`);
  }
  console.log(ok ? 'RELEASE GATE SELFTEST PASS' : 'RELEASE GATE SELFTEST FAIL');
  process.exit(ok ? 0 : 1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const argv = process.argv.slice(2);
  if (argv.includes('--selftest')) selftest();
  const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
  const port = opt('--port', '5344');
  const want = Number(opt('--runs', '3'));
  const out = path.resolve(opt('--out', path.join(ROOT, 'qa-boss', 'raw', 'audio-release')));
  const driver = path.resolve(ROOT, opt('--driver', 'scripts/qa-audio-sync.mjs'));
  // WI-5b-R8: --when-quiet [--quiet-below N] [--quiet-samples K] is passed to every run's driver (each SESSION waits for a quiet box)
  const quietArgs = argv.includes('--when-quiet') ? ['--when-quiet', '--quiet-below', opt('--quiet-below', '50'), '--quiet-samples', opt('--quiet-samples', '3')] : [];
  fs.mkdirSync(out, { recursive: true });
  const runs = [];
  for (let k = 1; k <= want; k += 1) {
    const t0 = Date.now();
    console.log(`=== release run ${k} of ${want}: ${path.relative(ROOT, driver)} --port ${port} --mode fixed ===`);
    const r = spawnSync(process.execPath, [driver, '--port', port, '--mode', 'fixed', '--json', path.join(out, `aud-${k}.json`), '--raw', path.join(out, `aud-${k}.raw.json`), ...quietArgs], { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 << 20 });
    const stdout = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    fs.writeFileSync(path.join(out, `aud-${k}.log`), stdout);
    const exit = r.status === null ? 2 : r.status;
    const direction = directionOf(stdout);
    runs.push({ k, exit, direction });
    console.log(`    run ${k}: exit ${exit}, direction ${direction}, ${Math.round((Date.now() - t0) / 1000)} s (log ${path.join(out, `aud-${k}.log`)})`);
    if (exit !== 0) break;
  }
  const d = releaseDecision(runs, want);
  fs.writeFileSync(path.join(out, 'release.json'), JSON.stringify({ runs, want, decision: d }, null, 1));
  console.log(`${d.exit === 0 ? '=== AUDIO RELEASE GATE PASS' : d.exit === 2 ? '=== AUDIO RELEASE GATE MISSING' : '=== AUDIO RELEASE GATE FAIL'}: ${d.detail} ===`);
  process.exit(d.exit);
}
