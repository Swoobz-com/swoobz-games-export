// The self-test of the sync INSTRUMENT (WI-5a). The WI-3 drivers judge the audio-sync claim of WI-5b, so the judge must not be able to
// pass on its own reflection. This script proves that, without a browser, in four parts:
//   1. selfTest(): the analysis library against synthetic runs with KNOWN answers (clash truth, presence, strays, liveness, control).
//   2. MUTANTS of the analysis (scripts/lib/syncMutants.mjs): each reintroduces one weakness in a TEMPORARY copy and must make
//      selfTest() fail. A mutant whose edit does not apply (text absent or ambiguous) is an error, never a silent survivor.
//   3. The DRIVER rules through the real command line and the real runPlan: the CPU-load rule (discard, re-run, exit 2) and the
//      rVFC-share exit of qa-visual-sync.
//   4. MUTANTS of the onset worklet: each edit of src/audio/debug/onsetTaps.ts must make its vitest file fail; the file is restored
//      byte-for-byte after every one (SHA checked, also on exit).
// Usage: node scripts/qa-sync-selftest.mjs [--no-worklet] [--only T1c,T4a]
// Exit 0 only if everything held; 1 otherwise.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { selfTest, loadDecision, CPU_BEFORE_MAX_PCT, LOAD_RETRIES, RVFC_SHARE_MIN, KNOWN_MAX_CONTACTS } from './lib/syncAnalysis.mjs';
import { runPlan, registeredContactStats, waitUntilQuiet, cpuLoadPercentAsync } from './lib/syncDriver.mjs';
import { ANALYSIS_MUTANTS, WORKLET_MUTANTS, DRIVER_MUTANTS, VISUAL_DRIVER_MUTANTS, PRODPROOF_MUTANTS, FRIEND_MUTANTS } from './lib/syncMutants.mjs';
import { visualSession, audioRaw } from './lib/syncFixtures.mjs';
import { selftest as prodProofSelftest } from './qa-prod-proof.mjs';
import { selftest as friendSelftest } from './qa-friend-audio.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ANALYSIS = path.join(ROOT, 'scripts/lib/syncAnalysis.mjs');
const WORKLET = path.join(ROOT, 'src/audio/debug/onsetTaps.ts');
const argv = process.argv.slice(2);
const NO_WORKLET = argv.includes('--no-worklet');
const ONLY = argv.includes('--only') ? new Set(argv[argv.indexOf('--only') + 1].split(',')) : null;

let failed = 0;
const say = (ok, msg) => {
  console.log(`${ok ? '[ PASS ]' : '[ FAIL ]'} ${msg}`);
  if (!ok) failed += 1;
};
const count = (text, sub) => text.split(sub).length - 1;
const blobSha = (file) => execFileSync('git', ['hash-object', file], { cwd: ROOT, encoding: 'utf8' }).trim();

// ---- signal safety (WI-5a residual, folded into WI-5b) ----
// Every temporary edit this script makes (the worklet mutants, the driver-mutant copies) is undone on a normal exit AND on SIGINT /
// SIGTERM: Node's default signal action ends the process WITHOUT running 'exit' handlers, so the handlers below turn a signal into
// process.exit(130 / 143), which runs them. Proven by the drill in part 5 (`--signal-drill SIGINT|SIGTERM`: a child mutates the
// worklet, receives the signal, and the parent checks exit code, blob SHA and mtime). On Windows the drill raises the signal with
// process.emit (the handler a console Ctrl+C reaches); an external TerminateProcess / SIGKILL cannot be caught by any process.
const CLEANUPS = [];
process.on('exit', () => {
  for (const f of CLEANUPS) {
    try {
      f();
    } catch {
      // best effort on exit
    }
  }
});
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    console.log(`\n[ INFO ] ${sig}: undoing every temporary edit before exiting`);
    process.exit(sig === 'SIGINT' ? 130 : 143);
  });
}
const DRILL = argv.includes('--signal-drill') ? argv[argv.indexOf('--signal-drill') + 1] : null;
if (DRILL) {
  if (DRILL !== 'SIGINT' && DRILL !== 'SIGTERM') {
    console.log(`[ FAIL ] drill: unknown signal ${DRILL}`);
    process.exit(3);
  }
  const original = fs.readFileSync(WORKLET, 'utf8');
  const st0 = fs.statSync(WORKLET);
  CLEANUPS.push(() => {
    if (fs.readFileSync(WORKLET, 'utf8') !== original) fs.writeFileSync(WORKLET, original);
    fs.utimesSync(WORKLET, st0.atime, st0.mtime);
  });
  const [, , from, to] = WORKLET_MUTANTS[0];
  fs.writeFileSync(WORKLET, original.replace(from, () => to));
  console.log(`[ INFO ] drill: worklet mutated (blob ${blobSha(WORKLET)}), raising ${DRILL}`);
  process.emit(DRILL);
  console.log('[ FAIL ] drill: the signal handler did not end the process');
  process.exit(3);
}

// ---- 1. the analysis against its known answers ----
const base = selfTest();
say(base.length === 0, `selfTest() on the unmutated analysis: ${base.length === 0 ? 'no failure' : base.join(' | ')}`);

// ---- 2. analysis mutants ----
console.log('\n=== analysis mutants (each on a temporary copy; killed = selfTest() fails) ===');
const analysisSrc = fs.readFileSync(ANALYSIS, 'utf8');
const analysisSha0 = blobSha(ANALYSIS);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-mutants-'));
const table = [];
for (const [id, desc, from, to] of ANALYSIS_MUTANTS) {
  if (ONLY && !ONLY.has(id)) continue;
  const n = count(analysisSrc, from);
  if (n !== 1) {
    say(false, `${id} ${desc}: the edit does not apply cleanly (${n} occurrences of its text, need exactly 1)`);
    table.push([id, desc, 'DOES NOT APPLY', '']);
    continue;
  }
  const file = path.join(tmp, `${id}.mjs`);
  fs.writeFileSync(file, analysisSrc.replace(from, () => to));
  let killers = [];
  let crashed = null;
  try {
    const mod = await import(pathToFileURL(file).href);
    killers = mod.selfTest();
  } catch (e) {
    crashed = String(e.message || e).slice(0, 80);
  }
  const killed = crashed !== null || killers.length > 0;
  table.push([id, desc, killed ? 'KILLED' : 'SURVIVED', crashed ? `module error: ${crashed}` : killers.slice(0, 2).map((k) => k.slice(0, 90)).join(' || ')]);
  say(killed, `${id} ${desc}: ${killed ? 'killed' : 'SURVIVED'}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
say(blobSha(ANALYSIS) === analysisSha0, `the real syncAnalysis.mjs was never touched (mutants ran on copies; blob ${analysisSha0})`);

// ---- 3. the drivers' rules ----
console.log('\n=== driver rules ===');
// 3a. the load rule, through the real runPlan with the browser session replaced
{
  const mk = (cpus) => {
    let k = 0;
    const calls = [];
    const runSession = async (_b, step) => {
      const cpu = cpus[Math.min(k, cpus.length - 1)];
      k += 1;
      calls.push(cpu);
      return { label: step.label ?? step.fighterName, cpuBefore: cpu, cpuAfter: cpu, exchanges: [{ id: 1 }], cueLog: [], taps: { onsets: [] }, wallMs: 1 };
    };
    return { runSession, calls, sleep: async () => undefined };
  };
  const quiet = () => undefined;
  const step = { fighterName: 'X', maxExchanges: 1 };
  // a session quiet at its start and saturated at its end is discarded too (the rule judges max(cpuBefore, cpuAfter))
  {
    const seq = [[30, 95], [95, 30], [30, 40]];
    let k = 0;
    const calls = [];
    const runSession = async (_b, st) => {
      const [before, after] = seq[Math.min(k, seq.length - 1)];
      k += 1;
      calls.push(`${before}->${after}`);
      return { label: st.fighterName, cpuBefore: before, cpuAfter: after, exchanges: [{ id: 1 }], cueLog: [], taps: { onsets: [] }, wallMs: 1 };
    };
    const ll = [];
    const kept = await runPlan(null, [step], { port: 1, log: quiet, loadLog: ll, deps: { runSession, sleep: async () => undefined } });
    say(kept.length === 1 && kept[0].cpuAfter === 40 && ll.length === 2, `sessions 30%->95% and 95%->30% are DISCARDED (max of start and end), 30%->40% is kept (runs ${JSON.stringify(calls)})`);
  }
  let d = mk([40]);
  let loadLog = [];
  let s = await runPlan(null, [step], { port: 1, log: quiet, loadLog, deps: d });
  say(s.length === 1 && d.calls.length === 1 && loadLog.length === 0, `a quiet session (cpu 40%) is kept at once (${d.calls.length} run)`);
  d = mk([90, 91, 40]);
  loadLog = [];
  s = await runPlan(null, [step], { port: 1, log: quiet, loadLog, deps: d });
  say(s.length === 1 && s[0].cpuBefore === 40 && d.calls.length === 3 && loadLog.length === 2, `two sessions at 90% and 91% are DISCARDED, the third at 40% is kept (runs ${JSON.stringify(d.calls)}, discarded ${loadLog.length})`);
  d = mk([CPU_BEFORE_MAX_PCT]);
  loadLog = [];
  s = await runPlan(null, [step], { port: 1, log: quiet, loadLog, deps: d });
  say(s.length === 1 && loadLog.length === 0, `exactly ${CPU_BEFORE_MAX_PCT}% is kept (the threshold is inclusive)`);
  d = mk([null, 30]);
  loadLog = [];
  s = await runPlan(null, [step], { port: 1, log: quiet, loadLog, deps: d });
  say(s.length === 1 && d.calls.length === 2 && loadLog.length === 1 && loadLog[0].reason === 'cpu load unreadable', 'an unreadable load is discarded too (null), then a readable quiet one is kept');
  d = mk([97]);
  loadLog = [];
  let thrown = null;
  try {
    await runPlan(null, [step], { port: 1, log: quiet, loadLog, deps: d });
  } catch (e) {
    thrown = e;
  }
  say(thrown !== null && thrown.code === 'LOAD' && d.calls.length === LOAD_RETRIES + 1, `a box that stays above the limit exhausts ${LOAD_RETRIES} re-runs (${d.calls.length} runs in all) and throws code LOAD (the drivers map it to exit 2)`);
  let stalls = 0;
  const countingStall = async () => {
    stalls += 1;
    throw Object.assign(new Error('stall'), { code: 'STALL' });
  };
  s = await runPlan(null, [step], { port: 1, log: quiet, loadLog: [], deps: { runSession: countingStall, sleep: async () => undefined } });
  say(s.length === 0 && stalls === 2, 'a recoverable failure (stall) is still retried exactly once and does not become a load error');
  say(loadDecision(CPU_BEFORE_MAX_PCT).ok && !loadDecision(CPU_BEFORE_MAX_PCT + 0.01).ok, `the declared threshold: ${CPU_BEFORE_MAX_PCT}% (${LOAD_RETRIES} re-runs)`);
  // WI-5b-R8 when-quiet: a session starts only after K samples IN A ROW below the threshold; an unreadable or loud sample resets the
  // streak; a box that never quiets starts anyway at maxWait (the load rule still judges the session); it only DELAYS, never passes
  {
    const fake = (vals) => {
      let k = 0;
      let t = 0;
      return { sample: () => vals[Math.min(k++, vals.length - 1)], sleep: async (ms) => { t += ms; }, now: () => t };
    };
    let f = fake([90, 40, 30, 60, 20, null, 10, 5, 4, 3]);
    let q = await waitUntilQuiet({ belowPct: 50, consecutive: 3, intervalMs: 1000, maxWaitMs: 60000 }, f);
    say(q.quiet && q.samples === 9, `when-quiet waits for 3 in a row < 50% across 90/40/30/60/20/null/10/5/4: quiet after ${q.samples} samples (a 60, a null reset the streak)`);
    f = fake([95]);
    q = await waitUntilQuiet({ belowPct: 50, consecutive: 3, intervalMs: 1000, maxWaitMs: 5000 }, f);
    say(!q.quiet && q.waitedMs >= 5000, `when-quiet gives up at maxWait on a box that never quiets (quiet ${q.quiet}, waited ${q.waitedMs} ms) and the session starts anyway`);
    f = fake([49.9, 49.9, 50]);
    q = await waitUntilQuiet({ belowPct: 50, consecutive: 3, intervalMs: 1000, maxWaitMs: 3000 }, f);
    say(!q.quiet, 'exactly 50% is not quiet (strictly below)');
    const waits = [];
    const dq = mk([97, 40]);
    loadLog = [];
    const kept = await runPlan(null, [step], { port: 1, log: quiet, loadLog, deps: { ...dq, whenQuiet: { belowPct: 50, consecutive: 3 }, waitQuiet: async (o) => { waits.push(o.belowPct); return { quiet: true, waitedMs: 0, samples: 3 }; } } });
    say(kept.length === 1 && waits.length === 2 && loadLog.length === 1, `runPlan waits for quiet before EVERY session start (${waits.length} waits for 2 starts) and the load rule still discards the 97% one (${loadLog.length} discard)`);
    const none = [];
    await runPlan(null, [step], { port: 1, log: quiet, loadLog: [], deps: { ...mk([40]), whenQuiet: null, waitQuiet: async () => { none.push(1); return { quiet: true, waitedMs: 0, samples: 0 }; } } });
    say(none.length === 0, 'without --when-quiet nothing waits');
    // a sampler that never answers cannot hang the wait: each sample is raced against sampleTimeoutMs and reads as unreadable
    {
      let t = 0;
      const hung = await waitUntilQuiet({ belowPct: 50, consecutive: 3, intervalMs: 1000, maxWaitMs: 3000 }, { sample: () => new Promise(() => undefined), sleep: async (ms) => { t += ms; }, now: () => t, sampleTimeoutMs: 5 });
      say(!hung.quiet && hung.samples >= 3, `a HUNG sampler never hangs the wait: ${hung.samples} samples timed out as unreadable, gave up at maxWait (quiet ${hung.quiet})`);
    }
    // WI-5c (verifier MINOR): the DEFAULT sampler's OWN kill timeout must read as unreadable (null), never 0 % (a 0 would count as a
    // quiet sample and start a session on a loaded box)
    {
      const t0 = Date.now();
      const v = await cpuLoadPercentAsync(1);
      say(v === null && Date.now() - t0 < 10000, `the default sampler's own timeout reads null, not 0: a 1 ms timeout answered ${v} after ${Date.now() - t0} ms`);
    }
  }
}
// 3b. the drivers' command lines on recorded sessions
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-fixture-'));
  const run = (script, file, extra = []) => {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', script), '--from-raw', file, ...extra], { cwd: ROOT, encoding: 'utf8', timeout: 120000 });
    return { code: r.status, out: `${r.stdout}${r.stderr}` };
  };
  const write = (name, data) => {
    const f = path.join(dir, name);
    fs.writeFileSync(f, JSON.stringify(data));
    return f;
  };
  const good = run('qa-visual-sync.mjs', write('good.json', [visualSession({ share: 1 })]), ['--mode', 'fixed']);
  say(good.code === 0 && !/rVFC truth share of the clipHit/.test(good.out) && !/started above/.test(good.out), `visual driver, fixture with 100% rVFC share and a quiet box: exit ${good.code} (the control: this fixture is not refused)`);
  const low = run('qa-visual-sync.mjs', write('low.json', [visualSession({ share: 0.5 })]), ['--mode', 'fixed']);
  say(low.code === 2 && /rVFC truth share of the clipHit contacts is [\d.]+%/.test(low.out) && /below the 80% floor/.test(low.out), `visual driver, fixture with ~50% rVFC share: exit ${low.code} with the share message (RVFC_SHARE_MIN ${RVFC_SHARE_MIN})`);
  const edge = run('qa-visual-sync.mjs', write('edge.json', [visualSession({ share: 0.84 })]), ['--mode', 'fixed']);
  say(!(edge.code === 2 && /rVFC truth share/.test(edge.out)), `visual driver, fixture above the floor (~84%): the share gate does not fire (exit ${edge.code})`);
  const lowBase = run('qa-visual-sync.mjs', write('low2.json', [visualSession({ share: 0.5 })]));
  say(lowBase.code === 2 && /rVFC truth share/.test(lowBase.out), `the share exit applies in BASELINE mode too (exit ${lowBase.code})`);
  const loaded = run('qa-visual-sync.mjs', write('loaded.json', [visualSession({ share: 1 }), visualSession({ share: 1, cpuBefore: 90, label: 'loaded' })]), ['--mode', 'fixed']);
  say(loaded.code === 2 && /started or ended above 85% CPU/.test(loaded.out), `visual driver, a recorded session that started at 90% CPU: exit ${loaded.code} (cannot be re-run)`);
  const unread = run('qa-visual-sync.mjs', write('unread.json', [visualSession({ share: 1, cpuBefore: null })]), ['--mode', 'fixed']);
  say(unread.code === 2 && /without a readable load/.test(unread.out), `visual driver, a recorded session with no readable load: exit ${unread.code}`);
  const aud = run('qa-audio-sync.mjs', write('aud.json', { runA: [{ label: 'loaded', cpuBefore: 91, exchanges: [], cueLog: [], calCues: [], taps: { onsets: [], swings: [], masterOnsets: [] } }], runB: [] }), ['--mode', 'fixed']);
  say(aud.code === 2 && /started or ended above 85% CPU/.test(aud.out), `audio driver, a recorded session that started at 91% CPU: exit ${aud.code}`);
  fs.rmSync(dir, { recursive: true, force: true });
}

// ---- 3c. fixed mode through the AUDIO driver's command line: one untagged onset, one stray onset, a clean control ----
console.log('\n=== audio driver fixed mode on recorded fixtures (V4b, V4b3, V4c, V4e, V4f) ===');
const STRAY_CHECK = /\[ (PASS|FAIL) \] WI-5 no stray onset/;
const SWING_CHECK = /\[ (PASS|FAIL) \] WI-5 no stray SWING/; // fix round 3: driver mutants are judged on BOTH stray checks
const MUT_FILES = [];
process.on('exit', () => {
  for (const f of MUT_FILES) {
    try {
      fs.rmSync(f, { force: true });
    } catch {
      // best effort
    }
  }
});
const fxDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-audio-fx-'));
// halfTagged (WI-5a residual, mutant V4b3): TWO sessions, the first fully tagged and the second with one untagged onset. The run is
// tagged only if EVERY session is, so the check must FAIL; a driver that counts the run as tagged when ANY session is would pass it.
const twoSessions = () => {
  const a = audioRaw();
  const b = audioRaw({ untagged: true });
  b.runA[0].label = 'audio fixture (untagged session)';
  return { runA: [a.runA[0], b.runA[0]], runB: a.runB };
};
const FIXTURES = { clean: audioRaw(), untagged: audioRaw({ untagged: true }), stray: audioRaw({ stray: true }), halfTagged: twoSessions(), straySwing: audioRaw({ straySwing: true }) };
// [onset check, swing check] per fixture
const EXPECT = { clean: ['PASS', 'PASS'], untagged: ['FAIL', 'PASS'], stray: ['FAIL', 'PASS'], halfTagged: ['FAIL', 'PASS'], straySwing: ['PASS', 'FAIL'] };
const fxPath = {};
for (const [name, data] of Object.entries(FIXTURES)) {
  fxPath[name] = path.join(fxDir, `${name}.json`);
  fs.writeFileSync(fxPath[name], JSON.stringify(data));
}
const strayStatus = (script, name) => {
  const r = spawnSync(process.execPath, [script, '--from-raw', fxPath[name], '--mode', 'fixed'], { cwd: ROOT, encoding: 'utf8', timeout: 120000 });
  const m = STRAY_CHECK.exec(r.stdout);
  const w = SWING_CHECK.exec(r.stdout);
  return { code: r.status, status: m ? m[1] : 'none', swing: w ? w[1] : 'none' };
};
const sameAs = (r, want) => r.status === want[0] && r.swing === want[1];
const REAL_AUDIO = path.join(ROOT, 'scripts/qa-audio-sync.mjs');
for (const name of Object.keys(EXPECT)) {
  const r = strayStatus(REAL_AUDIO, name);
  say(sameAs(r, EXPECT[name]) && r.code !== 2, `audio driver, fixed mode, ${name} fixture: "no stray onset" reads ${r.status} (must be ${EXPECT[name][0]}), "no stray SWING" reads ${r.swing} (must be ${EXPECT[name][1]}), exit ${r.code} (the judge was reached: not 2)`);
}
const driverSrc = fs.readFileSync(REAL_AUDIO, 'utf8');
for (const [id, desc, from, to] of DRIVER_MUTANTS) {
  if (ONLY && !ONLY.has(id)) continue;
  if (count(driverSrc, from) !== 1) {
    say(false, `${id} ${desc}: the edit does not apply cleanly (${count(driverSrc, from)} occurrences)`);
    table.push([id, desc, 'DOES NOT APPLY', '']);
    continue;
  }
  const file = path.join(ROOT, 'scripts', `__mut_${id}.mjs`);
  MUT_FILES.push(file);
  fs.writeFileSync(file, driverSrc.replace(from, () => to));
  const diffs = [];
  try {
    for (const name of Object.keys(EXPECT)) {
      const r = strayStatus(file, name);
      if (!sameAs(r, EXPECT[name])) diffs.push(`${name} fixture reads onset ${r.status} / swing ${r.swing} (must be ${EXPECT[name].join(' / ')})`);
    }
  } finally {
    fs.rmSync(file, { force: true });
  }
  table.push([id, desc, diffs.length ? 'KILLED' : 'SURVIVED', diffs.join(' || ')]);
  say(diffs.length > 0, `${id} ${desc}: ${diffs.length ? `killed (${diffs[0]})` : 'SURVIVED'}`);
}

// ---- 3d. the i = 2 manifest-scan control, through the visual driver and through the scan itself ----
console.log('\n=== i = 2 coverage control ===');
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-i2-'));
  const chars = (name, text) => {
    const d = path.join(dir, name);
    fs.mkdirSync(d);
    if (text !== null) fs.writeFileSync(path.join(d, 'x.ts'), text);
    return d;
  };
  const dirs = { empty: chars('empty', null), one: chars('one', 'export const a = { contacts: [100] };'), two: chars('two', 'export const a = { contacts: [100, 200] };'), three: chars('three', 'export const a = { contacts: [100, 200, 300] };') };
  const stats = Object.fromEntries(Object.entries(dirs).map(([k, d]) => [k, registeredContactStats(pathToFileURL(`${d}/`))]));
  say(stats.empty.max === 0 && stats.one.max === 1 && stats.two.max === 2 && stats.three.max === 3 && stats.three.threeContact.length === 1, `registeredContactStats reads the manifests: empty ${stats.empty.max}, one ${stats.one.max}, two ${stats.two.max}, three ${stats.three.max}`);
  const real = registeredContactStats();
  say(real.max === KNOWN_MAX_CONTACTS, `the real roster scan finds the known maximum (${real.max} === ${KNOWN_MAX_CONTACTS})`);
  const visFile = path.join(fxDir, 'visgood.json');
  fs.writeFileSync(visFile, JSON.stringify([visualSession({ share: 1 })]));
  const runVis = (script, charsDir) => {
    const r = spawnSync(process.execPath, [script, '--from-raw', visFile, '--mode', 'fixed'], { cwd: ROOT, encoding: 'utf8', timeout: 120000, env: { ...process.env, ...(charsDir ? { SYNC_CHARACTERS_DIR: charsDir } : {}) } });
    return { code: r.status, out: `${r.stdout}${r.stderr}` };
  };
  const VIS = path.join(ROOT, 'scripts/qa-visual-sync.mjs');
  const e = runVis(VIS, dirs.empty);
  say(e.code === 2 && /the scan is broken/.test(e.out), `visual driver, a manifest scan that finds nothing: exit ${e.code} with "the scan is broken"`);
  const o = runVis(VIS, dirs.one);
  say(o.code === 2 && /the scan is broken/.test(o.out), `visual driver, a scan that finds only 1 contact per take: exit ${o.code}`);
  const t2 = runVis(VIS, dirs.two);
  say(t2.code !== 2 && /i = 2 COVERAGE GAP/.test(t2.out), `visual driver, the known maximum 2: the gap is documented, no abort (exit ${t2.code})`);
  const t3 = runVis(VIS, dirs.three);
  say(t3.code === 2 && /a registered take has 3 contacts/.test(t3.out), `visual driver, a 3-contact take and no i = 2 row: exit ${t3.code}`);
  const real2 = runVis(VIS, null);
  say(real2.code !== 2 && /i = 2 COVERAGE GAP/.test(real2.out), `visual driver on the real roster: gap documented (exit ${real2.code})`);
  const visSrc = fs.readFileSync(VIS, 'utf8');
  for (const [id, desc, from, to] of VISUAL_DRIVER_MUTANTS) {
    if (ONLY && !ONLY.has(id)) continue;
    if (count(visSrc, from) !== 1) {
      say(false, `${id} ${desc}: the edit does not apply cleanly`);
      table.push([id, desc, 'DOES NOT APPLY', '']);
      continue;
    }
    const file = path.join(ROOT, 'scripts', `__mut_${id}.mjs`);
    MUT_FILES.push(file);
    fs.writeFileSync(file, visSrc.replace(from, () => to));
    let r;
    try {
      r = runVis(file, dirs.empty);
    } finally {
      fs.rmSync(file, { force: true });
    }
    const killed = !(r.code === 2 && /the scan is broken/.test(r.out));
    table.push([id, desc, killed ? 'KILLED' : 'SURVIVED', killed ? `empty-scan fixture exits ${r.code} instead of 2` : '']);
    say(killed, `${id} ${desc}: ${killed ? 'killed' : 'SURVIVED'}`);
  }
  fs.rmSync(dir, { recursive: true, force: true });
}

// ---- 3e. the prod-proof's own self-test, and its mutants ----
console.log('\n=== qa-prod-proof (freshness, stub read regex) ===');
{
  const quiet = () => undefined;
  const base = prodProofSelftest(quiet);
  say(base === 0, `qa-prod-proof selftest on the unmutated script: ${base} failure(s)`);
  const ppPath = path.join(ROOT, 'scripts/qa-prod-proof.mjs');
  const ppSrc = fs.readFileSync(ppPath, 'utf8');
  for (const [id, desc, from, to] of PRODPROOF_MUTANTS) {
    if (ONLY && !ONLY.has(id)) continue;
    if (count(ppSrc, from) !== 1) {
      say(false, `${id} ${desc}: the edit does not apply cleanly (${count(ppSrc, from)} occurrences)`);
      table.push([id, desc, 'DOES NOT APPLY', '']);
      continue;
    }
    const file = path.join(ROOT, 'scripts', `__mut_pp_${id}.mjs`);
    MUT_FILES.push(file);
    fs.writeFileSync(file, ppSrc.replace(from, () => to));
    let bad = 0;
    const failures = [];
    try {
      const mod = await import(`${pathToFileURL(file).href}?m=${id}`);
      bad = mod.selftest((line) => {
        if (line.startsWith('[ FAIL ]')) failures.push(line.slice(9));
      });
    } catch (err) {
      bad = 1;
      failures.push(`module error: ${String(err.message || err).slice(0, 80)}`);
    } finally {
      fs.rmSync(file, { force: true });
    }
    table.push([id, desc, bad > 0 ? 'KILLED' : 'SURVIVED', failures.slice(0, 2).map((f) => f.slice(0, 90)).join(' || ')]);
    say(bad > 0, `${id} ${desc}: ${bad > 0 ? 'killed' : 'SURVIVED'}`);
  }
}

// ---- 3f. the friend driver's PHASE JUDGE: its own self-test, and its mutants (WI-5b fix round 3) ----
console.log('\n=== qa-friend-audio phase judge (known logs, no browser) ===');
{
  const quiet = () => undefined;
  const base = friendSelftest(quiet);
  say(base === 0, `qa-friend-audio phase-judge selftest on the unmutated script: ${base} failure(s)`);
  const frPath = path.join(ROOT, 'scripts/qa-friend-audio.mjs');
  const frSrc = fs.readFileSync(frPath, 'utf8');
  for (const [id, desc, from, to] of FRIEND_MUTANTS) {
    if (ONLY && !ONLY.has(id)) continue;
    if (count(frSrc, from) !== 1) {
      say(false, `${id} ${desc}: the edit does not apply cleanly (${count(frSrc, from)} occurrences)`);
      table.push([id, desc, 'DOES NOT APPLY', '']);
      continue;
    }
    const file = path.join(ROOT, 'scripts', `__mut_fr_${id}.mjs`);
    MUT_FILES.push(file);
    fs.writeFileSync(file, frSrc.replace(from, () => to));
    let bad = 0;
    const failures = [];
    try {
      const mod = await import(`${pathToFileURL(file).href}?m=${id}`);
      bad = mod.selftest((line) => {
        if (line.startsWith('[ FAIL ]')) failures.push(line.slice(9));
      });
    } catch (err) {
      bad = 1;
      failures.push(`module error: ${String(err.message || err).slice(0, 80)}`);
    } finally {
      fs.rmSync(file, { force: true });
    }
    table.push([id, desc, bad > 0 ? 'KILLED' : 'SURVIVED', failures.slice(0, 2).map((f) => f.slice(0, 90)).join(' || ')]);
    say(bad > 0, `${id} ${desc}: ${bad > 0 ? 'killed' : 'SURVIVED'}`);
  }
}

// ---- 4. worklet mutants ----
if (!NO_WORKLET) {
  console.log('\n=== worklet mutants (src/audio/debug/onsetTaps.ts, restored after each; killed = the vitest file fails) ===');
  const original = fs.readFileSync(WORKLET, 'utf8');
  const sha0 = blobSha(WORKLET);
  const st0 = fs.statSync(WORKLET);
  // the mtime is restored too: a harness that bumps src mtimes would make every build look stale to qa-prod-proof's freshness check
  const touchBack = () => fs.utimesSync(WORKLET, st0.atime, st0.mtime);
  const restore = () => {
    try {
      if (fs.readFileSync(WORKLET, 'utf8') !== original) fs.writeFileSync(WORKLET, original);
      touchBack();
    } catch {
      // best effort on exit
    }
  };
  process.on('exit', restore);
  CLEANUPS.push(restore); // also reached through the SIGINT / SIGTERM handlers above
  const vitest = (file) => spawnSync('npx', ['vitest', 'run', '--pool=forks', '--poolOptions.forks.singleFork=true', file], { cwd: ROOT, encoding: 'utf8', shell: true, timeout: 180000 });
  const control = vitest('src/audio/debug/onsetTaps.test.ts');
  say(control.status === 0, 'the onset-tap tests pass on the unmutated worklet');
  for (const [id, desc, from, to, flag] of WORKLET_MUTANTS) {
    if (ONLY && !ONLY.has(id)) continue;
    const n = count(original, from);
    if (n !== 1) {
      say(false, `${id} ${desc}: the edit does not apply cleanly (${n} occurrences)`);
      table.push([id, desc, 'DOES NOT APPLY', '']);
      continue;
    }
    let r;
    try {
      fs.writeFileSync(WORKLET, original.replace(from, () => to));
      r = vitest('src/audio/debug/onsetTaps.test.ts');
    } finally {
      fs.writeFileSync(WORKLET, original);
      touchBack();
    }
    const failedTests = [...`${r.stdout}${r.stderr}`.matchAll(/FAIL .*? > (.*)$/gm)].map((m) => m[1].replace(/\x1b\[[0-9;]*m/g, '').trim());
    const killed = r.status !== 0;
    const equivalent = !killed && flag === 'equivalent';
    table.push([id, desc, killed ? 'KILLED' : equivalent ? 'EQUIVALENT' : 'SURVIVED', equivalent ? 'proved equivalent (see syncMutants.mjs: the latch already blocks it; 400/400 identical on random signals)' : [...new Set(failedTests)].slice(0, 2).map((t) => t.slice(0, 90)).join(' || ')]);
    say(killed || equivalent, `${id} ${desc}: ${killed ? 'killed' : equivalent ? 'survives, EQUIVALENT (not a gap)' : 'SURVIVED'}`);
  }
  say(blobSha(WORKLET) === sha0 && Math.abs(fs.statSync(WORKLET).mtimeMs - st0.mtimeMs) < 2, `onsetTaps.ts restored byte-for-byte and with its original mtime (blob ${sha0})`);
}

// ---- 5. the signal drill: a child mutates the worklet and is interrupted; the file must come back byte- and mtime-exact ----
if (!NO_WORKLET) {
  console.log('\n=== signal drill (SIGINT / SIGTERM restore onsetTaps.ts) ===');
  const sha0 = blobSha(WORKLET);
  const m0 = fs.statSync(WORKLET).mtimeMs;
  for (const [sig, want] of [['SIGINT', 130], ['SIGTERM', 143]]) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--signal-drill', sig], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
    const mutatedSeen = /drill: worklet mutated \(blob ([0-9a-f]{40})\)/.exec(r.stdout);
    const sha = blobSha(WORKLET);
    const ok = r.status === want && mutatedSeen !== null && mutatedSeen[1] !== sha0 && sha === sha0 && Math.abs(fs.statSync(WORKLET).mtimeMs - m0) < 2;
    say(ok, `${sig}: the child exited ${r.status} (want ${want}) after mutating the worklet (blob ${mutatedSeen ? mutatedSeen[1].slice(0, 10) : 'NOT SEEN'}); onsetTaps.ts is back at blob ${sha.slice(0, 10)} (want ${sha0.slice(0, 10)}) with its mtime`);
    if (sha !== sha0) {
      // never leave the tree mutated, even if the drill failed
      execFileSync('git', ['checkout', '--', 'src/audio/debug/onsetTaps.ts'], { cwd: ROOT });
    }
  }
}

console.log('\n=== MUTANT TABLE (mutant -> killing self-test) ===');
for (const [id, desc, verdict, by] of table) console.log(`${id.padEnd(4)} ${verdict.padEnd(14)} ${desc}${by ? `\n       <- ${by}` : ''}`);
const survivors = table.filter((t) => t[2] !== 'KILLED' && t[2] !== 'EQUIVALENT');
console.log(`\n${table.length} mutants: ${table.filter((t) => t[2] === 'KILLED').length} killed, ${table.filter((t) => t[2] === 'EQUIVALENT').length} equivalent (proved), ${survivors.length} survived; ${failed} failing check(s)`);
process.exit(failed === 0 && survivors.length === 0 ? 0 : 1);
