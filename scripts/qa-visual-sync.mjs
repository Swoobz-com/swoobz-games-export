// AUDIO WI-3 VISUAL SYNC DRIVER — real HEADFUL Chrome against a running dev server.
//
// Measures, per visible contact, how far the choreography's fx dispatch sits from the clip's own contact
// frame: drift = framePerf - fxDispatchPerf, where framePerf is the presented time (requestVideoFrameCallback)
// of the first frame of the attacker's <video> with mediaTime >= contacts[i]/1000, and fxDispatchPerf is the
// perf time of the timer that dispatches the visible fx (src/audio/debug/syncProbe.ts, ?audiodebug=1 only).
// drift > 0 means the fx fired EARLIER than its own frame.
//
// BASELINE mode (default) records the CURRENT behaviour and checks the RULED criterion (WI-3 ruling (a)):
//   hitstop pauses the videos but not the timers, and the early timer of contact i starts ITS hitstop before the video
//   has shown contact i's frame, so that frame pays one more pause than the spec's i*H model has:
//   drift_i - drift_0 (differenced WITHIN each exchange, so the anchor latency L0 cancels exactly) = (i+1)*H where the
//   video was on time at contact 0 (drift_0 < 50 ms), and i*H where contact 0's own frame was already about H late
//   (a start-up stall that overlaps contact 0's pause), +-20 ms, every stratum with >= 3 pairs.
//   The spec's literal "i = 1 difference = H +- 20" is printed as an informational row only (it holds in the late-start class).
//   POSITIVE CONTROL of the instrument: the game itself pauses the video for a KNOWN 100 ms (120 on a KO). For EVERY fired
//   clipHit contact the frame gap that straddles its dispatch must show a pause of H +- 20 (median of excess - H), with a gap
//   found for >= 90% of the fired contacts and no band filter on the excess. A 2H pause and a missing pause both fail
//   (self-tested, by name). Otherwise exit 2.
// FIXED mode (--mode fixed) asserts the WI-4 numbers instead: |drift| median <= 25, p95 <= 45, and the i >= 1
//   p95 no worse than i = 0 + 10.
//
// Input is TRUSTED (page.mouse.click). Liveness (else exit 2): >= 30 contacts, >= 5 with i >= 1, >= 2 clashes,
// >= 1 KO final, >= 1 parry, >= 1 reduced-motion exchange (emulateMediaFeatures). Exit 2 as well when the served
// build lacks the debug marker, or the analysis fails its own self-test.
// WI-5a: exit 2 when the rVFC truth share of the clipHit contacts is below RVFC_SHARE_MIN (0.8): a run whose contact frames were mostly
// not presented measures nothing, and says so instead of printing a flattering median of the survivors. Exit 2 as well when a session
// started above CPU_BEFORE_MAX_PCT (85 %, a declared constant): such sessions are DISCARDED and re-run (up to LOAD_RETRIES = 3), and a recorded
// dump (--from-raw) holding one cannot be re-run, so it aborts. Coverage of i = 2: no registered take has 3 contacts (max 2), so the
// i = 2 stratum cannot have rows; the report says so, and the driver exits 2 if a 3-contact take is ever registered and no i = 2 row exists.
//
// Limits, stated in every report: rVFC `expectedDisplayTime` is when the frame is expected on screen, not a
// photodiode reading; 24 fps clips at CLIP_RATE 2 quantise a contact to ~21 ms steps (+-10 ms); the box is shared
// with other projects (CPU load is printed per session) and a starved 2x VP9 decode stalls the very video it
// measures; the dispatch time is the timer callback, one React render before the pixels change.
//
// Usage: node scripts/qa-visual-sync.mjs [--port 5344] [--json out.json] [--raw raw.json] [--mode baseline|fixed] [--quick]
//   --raw writes every exchange record (all presented frames) so a verifier can recompute any number;
//   --from-raw <file> re-runs this analysis on such a dump without a browser.
import fs from 'node:fs';
import { launchBrowser, boostPriority, runPlan, DEFAULT_PLAN, TOP_UP_FIGHTERS, registeredContactStats, setWhenQuiet } from './lib/syncDriver.mjs';
import { selfTest, visualRows, differencedDrift, modelStrata, hitstopControl, isStallFree, clipTruthShare, MODEL_TOL_MS, i2Decision, liveness, livenessFailures, stats, absStats, median, pct, r1, RVFC_SHARE_MIN, CPU_BEFORE_MAX_PCT, LOAD_RETRIES, loadDecision, vetoRows, judgeVetoes, VETO_DRIFT_MAX_MS, refineRows, judgeRefines, REFINE_MIN_N, holdRows, judgeHolds } from './lib/syncAnalysis.mjs';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i === -1 ? d : argv[i + 1]; };
// WI-5b-R8: --when-quiet [--quiet-below 50] [--quiet-samples 3]: every session starts only after that many CPU samples in a row below that %
if (argv.includes('--when-quiet')) setWhenQuiet({ belowPct: Number(opt('quiet-below', '50')), consecutive: Number(opt('quiet-samples', '3')) });
const PORT = Number(opt('port', '5344'));
const MODE = opt('mode', 'baseline');
const JSON_OUT = opt('json', null);
const RAW_OUT = opt('raw', null);
const FROM_RAW = opt('from-raw', null); // re-analyse a --raw dump of live sessions (no browser)
const QUICK = argv.includes('--quick');
const MAX_TOPUPS = Number(opt('topups', '6'));
// WI-4 fix round: --min-i1 N keeps adding STEERED multi-contact sessions (thorn throws are always strings,
// gargoyle strike-b is [583, 2500]) until N clipHit contacts with i >= 1 carry rVFC frame truth. It only adds
// samples; no threshold or analysis changes. Capped by --max-i1-sessions (default 16), else exit 2.
const MIN_I1 = Number(opt('min-i1', '0'));
const MAX_I1_SESSIONS = Number(opt('max-i1-sessions', '16'));
const I1_STEERED = [
  { fighterName: 'THORN WARDEN', maxExchanges: 16, moveBias: 'THROW', label: 'THORN WARDEN (steered: throw, i>=1 top-up)' },
  { fighterName: 'GARGOYLE SPEAR', maxExchanges: 16, moveBias: 'STRIKE', label: 'GARGOYLE SPEAR (steered: strike, i>=1 top-up)' },
];

const abort = (msg) => { console.log(`[ ABORT ] ${msg}`); process.exit(2); };
const st = selfTest();
if (st.length) abort(`the analysis failed its own self-test: ${st.join(' | ')}`);
console.log('[ INFO ] analysis self-test passed (known drift, known hitstop, known liveness)');

const browser = FROM_RAW ? null : await launchBrowser();
if (browser) console.log(`[ INFO ] ${boostPriority(browser)}`);
let sessions = [];
const loadLog = [];
console.log(`[ INFO ] load rule: a session starting above ${CPU_BEFORE_MAX_PCT}% total CPU is discarded and re-run (up to ${LOAD_RETRIES} times, then exit 2)`);
if (FROM_RAW) {
  sessions = JSON.parse(fs.readFileSync(FROM_RAW, 'utf8')).map((s) => ({ pageErrors: [], cueLog: [], ...s }));
  console.log(`[ INFO ] analysing recorded sessions from ${FROM_RAW} (${sessions.length} sessions); nothing is played`);
  const loaded = sessions.filter((s) => !loadDecision(s.cpuBefore, s.cpuAfter).ok);
  if (loaded.length) abort(`${loaded.length} recorded session(s) started or ended above ${CPU_BEFORE_MAX_PCT}% CPU or without a readable load (${loaded.map((s) => `${s.label}: ${s.cpuBefore}/${s.cpuAfter}`).join(', ')}): a recording cannot be re-run, so no verdict can be given (this is NOT a pass)`);
} else try {
  const plan = QUICK ? DEFAULT_PLAN.slice(0, 2).concat(DEFAULT_PLAN.slice(-1)) : DEFAULT_PLAN;
  sessions = await runPlan(browser, plan, { port: PORT, calibrate: false, loadLog });
  let live = liveness(sessions.flatMap((s) => s.exchanges));
  for (let k = 0; k < MAX_TOPUPS && livenessFailures(live).length; k += 1) {
    const needReduced = live.reduced < 1;
    console.log(`[ INFO ] liveness short (${livenessFailures(live).join(', ')}): top-up session ${k + 1}`);
    const more = await runPlan(browser, [needReduced
      ? { fighterName: 'GARGOYLE SPEAR', maxExchanges: 6, reduced: true, label: 'reduced-motion (top-up)' }
      : { fighterName: TOP_UP_FIGHTERS[k % TOP_UP_FIGHTERS.length], maxExchanges: 14, label: `top-up ${TOP_UP_FIGHTERS[k % TOP_UP_FIGHTERS.length]}` }], { port: PORT, calibrate: false, loadLog });
    sessions.push(...more);
    live = liveness(sessions.flatMap((s) => s.exchanges));
  }
  const i1Rows = () => visualRows(sessions.flatMap((s) => s.exchanges)).filter((r) => r.path === 'clipHit' && r.i >= 1).length;
  for (let k = 0; MIN_I1 > 0 && i1Rows() < MIN_I1; k += 1) {
    if (k >= MAX_I1_SESSIONS) throw Object.assign(new Error(`only ${i1Rows()} i>=1 rows after ${k} top-up sessions (need ${MIN_I1})`), { code: 'I1_SHORT' });
    console.log(`[ INFO ] i>=1 rows ${i1Rows()} < ${MIN_I1}: steered top-up ${k + 1}`);
    sessions.push(...(await runPlan(browser, [I1_STEERED[k % I1_STEERED.length]], { port: PORT, calibrate: false, loadLog })));
  }
  if (MIN_I1 > 0) console.log(`[ INFO ] i>=1 rows with rVFC truth: ${i1Rows()} (needed ${MIN_I1})`);
} catch (e) {
  await browser.close();
  abort(`${e.code ?? 'ERR'}: ${e.message}`);
}
if (browser) await browser.close();

// ---- analysis -------------------------------------------------------------------------------------------------
const all = sessions.flatMap((s) => s.exchanges.map((e) => ({ ...e, session: s.label })));
const live = liveness(all);
const failures = livenessFailures(live);
console.log(`[ INFO ] liveness ${JSON.stringify(live)}`);
if (failures.length) abort(`liveness not met after top-ups: ${failures.join(', ')} -- this is NOT a pass`);
if (loadLog.length) console.log(`[ INFO ] ${loadLog.length} session(s) discarded for load and re-run: ${loadLog.map((l) => `${l.label} (${l.cpuBefore}%)`).join(', ')}`);
// WI-5a binding 4: the rVFC share gates the whole run, before any statistic is printed as a result
const shareNow = clipTruthShare(all);
if (!(shareNow.clipHit.rvfc + shareNow.clipHit.missing > 0 && shareNow.share >= RVFC_SHARE_MIN)) abort(`rVFC truth share of the clipHit contacts is ${(shareNow.share * 100).toFixed(1)}% (${shareNow.clipHit.rvfc} rVFC, ${shareNow.clipHit.missing} missing-truth), below the ${RVFC_SHARE_MIN * 100}% floor: the contact frames were mostly never presented, so there is nothing to measure (this is NOT a pass)`);
const pageErrors = sessions.flatMap((s) => s.pageErrors);
if (pageErrors.length) console.log(`[ WARN ] ${pageErrors.length} page error(s): ${JSON.stringify(pageErrors.slice(0, 3))}`);

// WI-4 addition 8: i = 2 coverage. i * H beyond one hitstop can only be shown by a take with three contacts.
const contactStats = registeredContactStats();
const i2Rows = visualRows(all).filter((r) => r.path === 'clipHit' && r.i === 2).length;
const i2 = i2Decision(contactStats.max, i2Rows);
if (i2.abort) abort(`${i2.abort} (${contactStats.threeContact.join('; ') || 'no 3-contact take'}) (this is NOT a pass)`);
console.log(contactStats.max >= 3 ? `[ INFO ] i = 2 rows measured: ${i2Rows} (3-contact take registered)` : `[ INFO ] i = 2 COVERAGE GAP: no registered take has 3 contacts (the maximum over src/characters is ${contactStats.max}), so the i = 2 stratum has ${i2Rows} rows by construction; i*H beyond one hitstop is not proven live (documented gap, WI-4 addition 8)`);

const stallFree = isStallFree; // one stall definition, in the analysis library (STALL_MS and PAUSE_BAND)

const rows = visualRows(all);
const rowsFree = visualRows(all.filter((e) => stallFree(e)));
const pairs = differencedDrift(rows);
const pairsFree = differencedDrift(rowsFree);
const clipRows = rows.filter((r) => r.path === 'clipHit');
const byI = (rs, i) => rs.filter((r) => r.i === i).map((r) => r.drift);
const sumPairs = (ps, ko) => {
  const sel = ps.filter((p) => p.ko === ko && p.i === 1);
  return { ...stats(sel.map((p) => p.diff)), expectedH: ko ? 120 : 100 };
};
const all1 = clipRows.filter((r) => r.i >= 1).map((r) => r.drift);
const all0 = clipRows.filter((r) => r.i === 0).map((r) => r.drift);
const unpaired = median(all1) !== null && median(all0) !== null ? median(all1) - median(all0) : null;

const absAll = rows.map((r) => r.drift);
const l0 = stats(rows.filter((r) => r.i === 0 && r.anchorLatency !== null).map((r) => r.anchorLatency));
const raf = stats(rows.filter((r) => r.rafLag !== null).map((r) => r.rafLag));
const control = hitstopControl(all);
const pauseStats = { nonKo: control.nonKo, ko: control.ko };
const truthShare = clipTruthShare(all);
const modelRows = modelStrata(pairs);
const vetoes = vetoRows(all); // WI-5b fix round 3: re-commits the audio refused, joined to the kept beat's frame truth
const refines = refineRows(all); // WI-5b-R4: every refinement move, judged at its bound time against the rVFC truth
const holds = holdRows(all); // WI-5b-R6: held exchanges (no frame by the deadline); an expired hold played silent
const vetoTable = (v) => {
  // the full veto stratum: per beat kind and reason, the kept time's distance from the beat's OWN truth (pre-contact beats included)
  const groups = {};
  for (const r of v.rows) (groups[`${r.beatId.replace(/-\d+$/, '-k')} / ${r.reason ?? 'old-mark'}`] ??= []).push(r);
  const lines = Object.entries(groups).sort().map(([k, rs]) => {
    const offs = rs.filter((r) => r.offMs !== null).map((r) => Math.abs(r.offMs));
    return `    ${k.padEnd(24)} n=${rs.length}  |kept - truth| median ${r1(median(offs))}  max ${offs.length ? r1(Math.max(...offs)) : 'n/a'}  no-truth ${rs.length - offs.length}`;
  });
  return [`  vetoes: ${v.rows.length} (refused ${v.rows.filter((r) => r.reason === 'refused').length}, failed ${v.rows.filter((r) => r.reason === 'failed').length}); no-truth ${v.noTruth}; unparseable marks ${v.unparsed.length}; report present on ${v.reported} exchanges, absent on ${v.unreported}; limit ${VETO_DRIFT_MAX_MS} ms`, ...lines].join('\n');
};
const refineTable = (rf) => {
  const groups = { 'contact-0': [], 'contact i>=1': [], clash: [] };
  for (const r of rf.rows) groups[r.beatId === 'clash' ? 'clash' : r.beatId === 'contact-0' ? 'contact-0' : 'contact i>=1'].push(r);
  const lines = Object.entries(groups).map(([k, rs]) => {
    const t = rs.filter((x) => Math.abs(x.errAfter) < Math.abs(x.errBefore) - 0.5).length;
    const a = rs.filter((x) => Math.abs(x.errAfter) > Math.abs(x.errBefore) + 0.5).length;
    return `    ${k.padEnd(14)} n=${String(rs.length).padStart(3)}  toward ${t}  away ${a}  |bound - truth| median before ${r1(median(rs.map((x) => Math.abs(x.errBefore))))} -> after ${r1(median(rs.map((x) => Math.abs(x.errAfter))))}  signed median before ${r1(median(rs.map((x) => x.errBefore)))} -> after ${r1(median(rs.map((x) => x.errAfter)))}`;
  });
  return [`  refinement moves (cause refine, judged at the BOUND time against rVFC truth): ${rf.rows.length}; unparseable move marks ${rf.unparsed.length}`, ...lines].join('\n');
};

// per fighter / take
const key = (r) => `${r.fighterId} | ${r.state} #${r.take}`;
const tab = new Map();
for (const r of rows) {
  const k = key(r);
  if (!tab.has(k)) tab.set(k, []);
  tab.get(k).push(r);
}
const perTake = [...tab.entries()].sort().map(([k, rs]) => ({
  take: k,
  n: rs.length,
  i0: stats(rs.filter((r) => r.i === 0).map((r) => r.drift)),
  i1: stats(rs.filter((r) => r.i >= 1).map((r) => r.drift)),
  L0: median(rs.filter((r) => r.i === 0 && r.anchorLatency !== null).map((r) => r.anchorLatency)),
}));

const report = {
  tool: 'qa-visual-sync',
  mode: MODE,
  port: PORT,
  sessions: sessions.map((s) => ({ label: s.label, fighter: s.fighterName, reduced: s.reduced, exchanges: s.exchanges.length, wallMs: s.wallMs, cpuBefore: s.cpuBefore, cpuAfter: s.cpuAfter ?? null })),
  liveness: live,
  rowsTotal: rows.length,
  clamped: all.flatMap((e) => e.beats).filter((b) => b.clamped).length,
  clipBeatsWithoutFrameTruth: all.filter((e) => e.path === 'clipHit' || e.path === 'clipClash').flatMap((e) => e.beats).filter((b) => !b.clamped && b.firedPerf !== null).length - rows.length,
  abs: absStats(absAll),
  signedByI: { i0: stats(byI(clipRows, 0)), i1: stats(byI(clipRows, 1)), i2: stats(byI(clipRows, 2)) },
  differenced: {
    pairedNonKoI1: sumPairs(pairs, false),
    pairedKoI1: sumPairs(pairs, true),
    pairedI2: stats(pairs.filter((p) => p.i === 2).map((p) => p.diff)),
    modelRows,
    pauseExcess: pauseStats,
    hitstopControl: { ok: control.ok, reasons: control.reasons, fired: control.fired, n: control.n, coverage: control.coverage, overH: control.overH },
    unpairedMedianDiff: unpaired,
    stallFreeNonKoI1: sumPairs(pairsFree, false),
    stallFreeKoI1: sumPairs(pairsFree, true),
    stallFreeExchanges: all.filter(stallFree).length,
    exchangesTotal: all.length,
  },
  anchorLatencyL0: l0,
  dispatchToRaf: raf,
  perTake,
  clipClashRows: rows.filter((r) => r.path === 'clipClash').map((r) => ({ fighters: r.fighterId, take: r.take, drift: r.drift })),
  truthShare,
  loadRule: { maxPct: CPU_BEFORE_MAX_PCT, retries: LOAD_RETRIES, discarded: loadLog, sessionsCpuBefore: sessions.map((x) => x.cpuBefore), sessionsCpuAfter: sessions.map((x) => x.cpuAfter ?? null) },
  i2Coverage: { registeredMaxContacts: contactStats.max, i2Rows, gap: contactStats.max < 3 },
  vetoes: { ...vetoes, maxOffMs: VETO_DRIFT_MAX_MS },
  refines: { ...refines, judge: judgeRefines(refines) },
  holds: { ...holds, judge: judgeHolds(holds) },
  pageErrors: pageErrors.length,
};
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ ...report, rows }, null, 1));
if (RAW_OUT) fs.writeFileSync(RAW_OUT, JSON.stringify(sessions.map((s) => ({ label: s.label, fighterName: s.fighterName, reduced: s.reduced, wallMs: s.wallMs, cpuBefore: s.cpuBefore, cpuAfter: s.cpuAfter ?? null, exchanges: s.exchanges })), null, 0));

console.log(`\n=== VISUAL SYNC (${MODE}) : ${rows.length} contacts with real frame truth from ${all.length} exchanges (${live.contacts} contacts fired, ${live.clashes} clashes, ${live.reduced} reduced) ===`);
console.log(`|drift| all contacts : median ${r1(report.abs.median)}  p95 ${r1(report.abs.p95)}  max ${r1(report.abs.max)} ms  (n=${report.abs.n})`);
console.log(`signed drift i=0     : median ${r1(report.signedByI.i0.median)}  p95 ${r1(report.signedByI.i0.p95)}  (n=${report.signedByI.i0.n})   <- this is L0 plus stalls`);
console.log(`signed drift i>=1    : median ${r1(report.signedByI.i1.median)}  p95 ${r1(report.signedByI.i1.p95)}  (n=${report.signedByI.i1.n})`);
console.log(`anchor latency L0    : median ${r1(l0.median)}  p95 ${r1(l0.p95)}  max ${r1(l0.max)}  (n=${l0.n})`);
const d = report.differenced;
console.log(`(a) drift_1 - drift_0 within an exchange, non-KO : median ${r1(d.pairedNonKoI1.median)}  p95 ${r1(d.pairedNonKoI1.p95)}  n=${d.pairedNonKoI1.n}   expected H = 100 +- 20`);
console.log(`    KO                                          : median ${r1(d.pairedKoI1.median)}  n=${d.pairedKoI1.n}   expected H = 120 +- 20`);
console.log(`    i=2 (expected 2H)                            : median ${r1(d.pairedI2.median)}  n=${d.pairedI2.n}`);
console.log(`    unpaired median(i>=1) - median(i=0)          : ${r1(d.unpairedMedianDiff)}`);
console.log(`(a-pause) frame gap straddling each fired contact, excess over the 2x media step: non-KO median ${r1(pauseStats.nonKo.median)} (n=${pauseStats.nonKo.n}, H=100), KO median ${r1(pauseStats.ko.median)} (n=${pauseStats.ko.n}, H=120); excess minus H: median ${r1(control.overH.median)} over ${control.n} of ${control.fired} fired contacts (coverage ${(control.coverage * 100).toFixed(1)}%)`);
console.log(`clip truth share: clipHit contacts ${truthShare.clipHit.rvfc} rVFC / ${truthShare.clipHit.missing} missing-truth / ${truthShare.clipHit.clamped} clamped (${(truthShare.share * 100).toFixed(1)}% rVFC); clash ${truthShare.clash.rvfc} / ${truthShare.clash.missing} / ${truthShare.clash.clamped}`);
for (const m of modelRows) console.log(`(a-model) i=${m.i} ${m.ko ? 'KO    ' : 'non-KO'} ${m.late ? 'late start (drift_0 >= 50)' : 'on-time start           '}: drift_i - drift_0 median ${r1(m.median)} p95 ${r1(m.p95)} n=${m.n}   model ${m.model}`);
console.log(`    stall-free exchanges only (${d.stallFreeExchanges}/${d.exchangesTotal}) non-KO : median ${r1(d.stallFreeNonKoI1.median)}  n=${d.stallFreeNonKoI1.n}`);
console.log(vetoTable(vetoes));
console.log(refineTable(refines));
console.log(`  holds (WI-5b-R6): ${judgeHolds(holds).detail}`);

// POSITIVE CONTROL: the hitstop is a KNOWN 100 ms (120 on a KO) pause of the video. For EVERY fired clipHit contact the frame gap that
// straddles its dispatch must show a pause of H +- 20 (median), with a gap found for >= 90% of the fired contacts. No band filter.
console.log(`${control.ok ? '[ PASS ]' : '[ FAIL ]'} POSITIVE CONTROL the rVFC log resolves the known hitstop pause at every fired contact :: median(excess - H) ${r1(control.overH.median)} ms (must be within +-${MODEL_TOL_MS}), ${control.n}/${control.fired} fired contacts covered${control.reasons.length ? `, reasons: ${control.reasons.join(', ')}` : ''}`);
if (!control.ok) abort(`the instrument cannot resolve the game's own known hitstop pause (${control.reasons.join(', ')}): no verdict can be given (this is NOT a pass)`);
let verdict = true;
const check = (name, ok, detail) => { console.log(`${ok ? '[ PASS ]' : '[ FAIL ]'} ${name} :: ${detail}`); if (!ok) verdict = false; };
if (MODE === 'fixed') {
  check('WI-4 |fx dispatch - contact frame| median <= 25 ms', report.abs.median <= 25, `median ${r1(report.abs.median)}`);
  check('WI-4 p95 <= 45 ms', report.abs.p95 <= 45, `p95 ${r1(report.abs.p95)}`);
  const p0 = pct(byI(clipRows, 0).map(Math.abs), 0.95);
  const p1 = pct(clipRows.filter((r) => r.i >= 1).map((r) => Math.abs(r.drift)), 0.95);
  check('WI-4 i >= 1 p95 no worse than i = 0 + 10 ms', p1 !== null && p0 !== null && p1 <= p0 + 10, `i>=1 p95 ${r1(p1)} vs i=0 p95 ${r1(p0)}`);
  const vj = judgeVetoes(vetoes);
  check(`WI-5b vetoed re-commits reported on every exchange and every veto mark parsed: no vetoed FRAME beat ended > ${VETO_DRIFT_MAX_MS} ms from its frame, vetoed DERIVED beats (swing, exert, ...) within the swing target`, vj.ok, vj.detail);
  const hj = judgeHolds(holds);
  check(`WI-5b-R6 held exchanges: no hold EXPIRED (silent is never on time), every held frame beat within ${VETO_DRIFT_MAX_MS} ms of its frame, reported on every exchange`, hj.ok, hj.detail);
  const rj = judgeRefines(refines);
  if (rj.judged) check(`WI-5b-R4 the refinement moves beats TOWARD their rVFC truth (>= ${REFINE_MIN_N} moves, toward > away, median |error| not worse)`, rj.ok, rj.detail);
  else console.log(`[ INFO ] WI-5b-R4 the refinement's direction is NOT judged by this run :: ${rj.detail}`);
} else {
  // WI-3 ruling (a): the ruled criterion is the two-class model, +-20 ms. The literal i*H row is informational.
  const m = d.pairedNonKoI1.median;
  console.log(`[ INFO ] literal spec row (informational, not the ruled criterion): median(drift_1 - drift_0), non-KO = ${r1(m)} ms over ${d.pairedNonKoI1.n} pairs vs H = 100 +- 20 -> ${m !== null && Math.abs(m - 100) <= 20 ? 'inside' : 'outside'}`);
  const judged = modelRows.filter((r) => r.n >= 3);
  const bad = judged.filter((r) => Math.abs(r.median - r.model) > MODEL_TOL_MS);
  check(`BASELINE (a) ruled criterion: drift_i - drift_0 = (i+1)*H (on-time start) or i*H (late start), +-${MODEL_TOL_MS} ms, every stratum with >= 3 pairs`, judged.length > 0 && bad.length === 0,
    modelRows.map((r) => `i=${r.i} ${r.ko ? 'KO' : 'non-KO'} ${r.late ? 'late' : 'on-time'} median ${r1(r.median)} (n=${r.n}, model ${r.model}${r.n < 3 ? ', too few to judge' : ''})`).join('; '));
}
process.exit(verdict ? 0 : 1);
