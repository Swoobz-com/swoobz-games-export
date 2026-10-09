// AUDIO WI-3 AUDIO SYNC DRIVER — real HEADFUL Chrome on the real audio device against a running dev server.
//
// Instruments (all `?audiodebug=1` only; see src/audio/debug/):
//   - AudioWorklet onset taps on sfxImpactTap (impact-family cues) and sfxSwingTap (swing cues), mapped from
//     context frames to performance time through getOutputTimestamp (so reported output latency is included),
//   - the engine's cue log {cueId, kind, intendedPerf, ctxStart, syncMs, disposition ...},
//   - the rVFC exchange log (contact truth), and calibration cues with an EXACT known truth.
// Impact error:  err = audiblePerf(onset) - truthPerf(contact_i).   err < 0: the sound is EARLY.
// Swing error:   peakPerf - max(anchorTruth, truthPerf(contact_0) - 60)   (N1: against CONTACT truth).
// Truth (G2): the rVFC contact frame for an unclamped clip beat. ONLY a clamped beat, or a clip-less path, uses the beat
// itself. An unclamped clip beat whose contact frame was never presented is `missing-truth`: counted and reported, never
// a zero-error dispatch row. Reduced motion: effect run + the CSS-family offset (nominal; reported as its own stratum).
//
// POSITIVE CONTROL: a second run with `&syncbias=100` adds +100 ms to every audio commit. The taps carry the control:
// calibration cues (exact truth) must read 100 +- 15 ms on the impact tap AND the swing tap, and the bias-run minus no-bias-run
// difference must read 100 +- 15 on both. Scheduled-ahead game cues (the +90 ms block smack) landing at intended + bias is
// reported alongside, informational. Otherwise exit 2. WHAT THE CONTROL PROVES: that a +100 ms shift in the audio commit is
// preserved through the getOutputTimestamp model and the worklet taps. It does NOT prove audibility at the ear.
//
// BASELINE mode (default) records the CURRENT behaviour and checks it SHOWS the known defect:
//   (b) the provider fires the impact sound at t=0 of resolve, so the rVFC-truth contact-audio median error is <= -250 ms.
// FIXED mode (--mode fixed) judges the WI-5 criteria on rVFC-truth rows ONLY, per stratum (clipHit contact, KO final, clash,
//   parry, reduced): |median| <= 15, p95 <= 30, max <= 50 ms; i >= 1 p95 <= 30; no contact / clash / KO beat with rVFC truth
//   may lack a cue or an onset (i = 0 included); liveness counted on measured pairs (rVFC truth AND an attributed onset, >= 60
//   pairs); swing liveness (>= 15 measured swings, >= 1 with c0r < 150 ms; required from WI-5 on, ruled by the coordinator;
//   baseline reports it informationally) and swing error |median| <= 25, p95 <= 40. Dispatch rows cannot rescue a stratum
//   (self-tested).
//
// WHAT THIS IS NOT: sound at the ear. It is graph render time + the context's REPORTED output latency. The
// impact error is measured PRE-limiter (sfxImpactTap, as §B places it); the limiter adds the separately measured
// onset delay (calibration cues: impact onset vs the post-limiter worklet), printed below. 24 fps clips at
// CLIP_RATE 2 quantise a contact to ~21 ms steps (+-10 ms).
//
// Liveness (else exit 2): >= 30 contacts, >= 5 with i >= 1, >= 2 clashes, >= 1 KO final, >= 1 parry, >= 1
// reduced-motion exchange (baseline: on fired beats; fixed: on measured pairs); the taps hear >= 80% of the calibration
// cues; rVFC truth covers >= 80% of the clipHit contacts (fixed mode: and of the clash beats); >= 60 measured pairs. Exit 2 also on a
// missing build marker.
// WI-5a: FIXED mode also judges (all in scripts/lib/syncAnalysis.mjs, each with a self-test and a killed mutant): presence for EVERY demanded
// beat whatever its truth source (missing-truth and clamped beats are matched on their dispatch time, presence only; the parry/tink slot is
// gated like the others); a clash rVFC-share floor (0.8); >= 10 measured pairs per stratum; no stray onset and no attribution that rests
// only on a re-attack (the worklet tags re-attack onsets); and sessions are topped up until every stratum has FIXED_TOPUP_TARGET fired beats.
// LOAD RULE: a session that starts above CPU_BEFORE_MAX_PCT (85 %) is discarded and re-run (up to 3 times), then exit 2; a recorded dump holding one aborts.
// The parry stratum is reported per session, as a spread across the runs, never as one median.
// Declared tolerances and their derivation: the header of scripts/lib/syncAnalysis.mjs (WI-5 must re-validate them on samples).
//
// Usage: node scripts/qa-audio-sync.mjs [--port 5344] [--json out.json] [--raw raw.json] [--mode baseline|fixed] [--quick]
//   --raw writes every session's exchanges, cue log and tap readout so a verifier can recompute any number;
//   --from-raw <file> re-runs this analysis on such a dump without a browser.
import fs from 'node:fs';
import { launchBrowser, boostPriority, runPlan, DEFAULT_PLAN, TOP_UP_FIGHTERS, setWhenQuiet } from './lib/syncDriver.mjs';
import {
  FIXED, countChordsOnce, selfTest, audioRows, calibrationErrors, limiterDelays, attributeOnsets, swingRows, swingAnalysis, vetoRows, VETO_DRIFT_MAX_MS, refineRows, holdRows, judgeHolds, liveness, livenessFailures, livenessMeasured, swingLiveness, judgeFixed,
  clipTruthShare, stratumOf, STRATA, isRvfc, MIN_MEASURED_PAIRS, RVFC_SHARE_MIN, CLASH_SHARE_MIN, CLASH_CLAMPED_MAX, STRATUM_MIN_N, FIXED_TOPUP_TARGET, CPU_BEFORE_MAX_PCT, LOAD_RETRIES, loadDecision,
  stats, absStats, median, r1,
} from './lib/syncAnalysis.mjs';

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
const MAX_TOPUPS = Number(opt('topups', MODE === 'fixed' ? '14' : '6'));
// WI-5b-R8 (verifier MINOR 4): 16 sampling sessions left n = 2 of 3 by chance in ~10% of runs (the only short take plays on 1 of 3 ir37 KO
// wins); the sampler already loops until n >= 3, and now may run up to 48 sessions. The floor (3) and the game's RNG are untouched.
const MAX_SHORT_TOPUPS = Number(opt('short-topups', '48'));
const LIVENESS_MIN_BASE = { contacts: 30, contactsI1: 5, clashes: 2, koFinals: 1, parries: 1, reduced: 1 };
const BIAS = 100;

const abort = (msg) => { console.log(`[ ABORT ] ${msg}`); process.exit(2); };
const st = selfTest();
if (st.length) abort(`the analysis failed its own self-test: ${st.join(' | ')}`);
console.log('[ INFO ] analysis self-test passed (known error, +100 ms sign, liveness, truth model, pairing, fixed-mode judge incl. dispatch-cannot-rescue and missing i=0 onset)');

const browser = FROM_RAW ? null : await launchBrowser();
if (browser) console.log(`[ INFO ] ${boostPriority(browser)}`);
let runA = [];
let runB = [];
const loadLog = [];
console.log(`[ INFO ] load rule: a session starting above ${CPU_BEFORE_MAX_PCT}% total CPU is discarded and re-run (up to ${LOAD_RETRIES} times, then exit 2)`);
if (FROM_RAW) {
  ({ runA, runB } = JSON.parse(fs.readFileSync(FROM_RAW, 'utf8')));
  console.log(`[ INFO ] analysing recorded sessions from ${FROM_RAW} (${runA.length} + ${runB.length} sessions); nothing is played`);
  const loaded = [...runA, ...runB].filter((s) => !loadDecision(s.cpuBefore, s.cpuAfter).ok);
  if (loaded.length) abort(`${loaded.length} recorded session(s) started or ended above ${CPU_BEFORE_MAX_PCT}% CPU or without a readable load (${loaded.map((s) => `${s.label}: ${s.cpuBefore}/${s.cpuAfter}`).join(', ')}): a recording cannot be re-run, so no verdict can be given (this is NOT a pass)`);
} else try {
  console.log('[ INFO ] RUN A: current behaviour, no bias');
  const plan = QUICK ? DEFAULT_PLAN.slice(0, 2).concat(DEFAULT_PLAN.slice(-1)) : DEFAULT_PLAN;
  runA = await runPlan(browser, plan, { port: PORT, bias: 0, calibrate: true, loadLog });
  // fixed mode judges n >= STRATUM_MIN_N MEASURED pairs per stratum, so it needs FIXED_TOPUP_TARGET fired beats in each (baseline: the liveness minima only)
  const topupMin = MODE === 'fixed' ? { ...LIVENESS_MIN_BASE, clashes: FIXED_TOPUP_TARGET, koFinals: FIXED_TOPUP_TARGET, parries: FIXED_TOPUP_TARGET, reduced: FIXED_TOPUP_TARGET } : undefined;
  let live = liveness(runA.flatMap((s) => s.exchanges));
  for (let k = 0; k < MAX_TOPUPS && livenessFailures(live, topupMin).length; k += 1) {
    const needReduced = live.reduced < (topupMin ? topupMin.reduced : 1);
    console.log(`[ INFO ] liveness short (${livenessFailures(live, topupMin).join(', ')}): top-up session ${k + 1}`);
    const more = await runPlan(browser, [needReduced
      ? { fighterName: 'GARGOYLE SPEAR', maxExchanges: 6, reduced: true, label: 'reduced-motion (top-up)' }
      : { fighterName: TOP_UP_FIGHTERS[k % TOP_UP_FIGHTERS.length], maxExchanges: 14, label: `top-up ${TOP_UP_FIGHTERS[k % TOP_UP_FIGHTERS.length]}` }], { port: PORT, bias: 0, calibrate: true, loadLog });
    runA.push(...more);
    live = liveness(runA.flatMap((s) => s.exchanges));
  }
  // SHORT-SWING SAMPLING (WI-5b fix round, verifier MAJOR; relabelled honestly in fix round 3, verifier MINOR): the only take with
  // c0r < 150 ms is ir37 `special` #0, which plays only on a round-ending ir37 win that DRAWS take 0 (1 of 3, the game's own RNG; the
  // driver cannot force the take and does not try: it only picks the fighter). Fixed mode keeps adding ir37 sessions until
  // >= FIXED.swingShortMin MEASURED short swings exist, or MAX_SHORT_TOPUPS sessions ran (the judge then fails the liveness by name).
  if (MODE === 'fixed') {
    const shortNow = () => swingLiveness(runA.flatMap((s) => swingRows(s.exchanges, s.cueLog, s.taps.swings))).short;
    for (let k = 0; k < MAX_SHORT_TOPUPS && shortNow() < FIXED.swingShortMin; k += 1) {
      console.log(`[ INFO ] short swings ${shortNow()} (< ${FIXED.swingShortMin}): ir37 sampling session ${k + 1} of at most ${MAX_SHORT_TOPUPS} (IR-37 PINK TESSEN as p1; special take 0 is drawn by the game's RNG on a KO win, 1 in 3)`);
      runA.push(...(await runPlan(browser, [{ fighterName: 'IR-37 PINK TESSEN', maxExchanges: 20, label: `short-swing sampling (ir37, take 0 by chance) ${k + 1}` }], { port: PORT, bias: 0, calibrate: true, loadLog })));
    }
    console.log(`[ INFO ] short swings after sampling: ${shortNow()} measured (need >= ${FIXED.swingShortMin})`);
  }
  console.log(`[ INFO ] RUN B: POSITIVE CONTROL, &syncbias=${BIAS}`);
  runB = await runPlan(browser, [
    { fighterName: 'THORN WARDEN', maxExchanges: 8, label: 'control THORN WARDEN' },
    { fighterName: 'GARGOYLE SPEAR', maxExchanges: 6, label: 'control GARGOYLE SPEAR' },
  ], { port: PORT, bias: BIAS, calibrate: true, loadLog });
} catch (e) {
  await browser.close();
  abort(`${e.code ?? 'ERR'}: ${e.message}`);
}
if (browser) await browser.close();

// ---- helpers --------------------------------------------------------------------------------------------------
const calOf = (sessions) => {
  const out = { impact: [], swing: [], impactCued: 0, swingCued: 0, limiter: [], blockParry: [], blockCounter: [], blockCued: 0 };
  for (const s of sessions) {
    const c = calibrationErrors(s.calCues, s.cueLog, s.taps.onsets, s.taps.swings);
    out.impact.push(...c.impact.map((x) => x.err));
    out.swing.push(...c.swing.map((x) => x.err));
    out.impactCued += c.impactCued;
    out.swingCued += c.swingCued;
    out.blockParry.push(...c.blockParry.map((x) => x.err));
    out.blockCounter.push(...c.blockCounter.map((x) => x.err));
    out.blockCued += c.blockCued;
    out.limiter.push(...limiterDelays(s.calCues, s.cueLog, s.taps.onsets, s.taps.masterOnsets));
  }
  return out;
};
/** Game (non-calibration) impact cues: onset - the intended perf of the cue, split into fire-now cues and scheduled-ahead cues (lead >= 50 ms). */
const commitErrors = (sessions) => {
  const now = [];
  const ahead = [];
  for (const s of sessions) {
    const cues = s.cueLog.filter((c) => !c.cueId.startsWith('cal-'));
    for (const m of attributeOnsets(cues, s.taps.onsets).matched) {
      if (m.onset.perf === null) continue;
      (m.cue.intendedPerf - m.cue.loggedPerf >= 50 ? ahead : now).push(m.onset.perf - m.cue.intendedPerf);
    }
  }
  return { now, ahead, all: now.concat(ahead) };
};

const calA = calOf(runA);
const calB = calOf(runB);
const commitRunA = commitErrors(runA);
const commitRunB = commitErrors(runB);
const commitA = commitRunA.all;
const commitB = commitRunB.all;
const pageErrors = [...runA, ...runB].flatMap((s) => s.pageErrors);
if (pageErrors.length) console.log(`[ WARN ] ${pageErrors.length} page error(s): ${JSON.stringify(pageErrors.slice(0, 3))}`);

// ---- gates that make a verdict possible (exit 2 when they fail) -----------------------------------------------
const rateOf = (got, cued) => (cued ? got / cued : 0);
const detect = {
  impactA: rateOf(calA.impact.length, calA.impactCued), swingA: rateOf(calA.swing.length, calA.swingCued),
  impactB: rateOf(calB.impact.length, calB.impactCued), swingB: rateOf(calB.swing.length, calB.swingCued),
  blockCounterA: rateOf(calA.blockCounter.length, calA.blockCued), blockCounterB: rateOf(calB.blockCounter.length, calB.blockCued),
};
const liveA = liveness(runA.flatMap((s) => s.exchanges));
const control = {
  impactA: median(calA.impact), swingA: median(calA.swing),
  impactB: median(calB.impact), swingB: median(calB.swing),
  commitA: median(commitA), commitB: median(commitB), commitBn: commitB.length,
  aheadA: median(commitRunA.ahead), aheadB: median(commitRunB.ahead), aheadBn: commitRunB.ahead.length,
  nowA: median(commitRunA.now), nowB: median(commitRunB.now),
};
const inBand = (v, c, tol) => v !== null && Math.abs(v - c) <= tol;
const ctl = [];
const gate = (name, ok, detail) => { ctl.push({ name, ok, detail }); console.log(`${ok ? '[ PASS ]' : '[ FAIL ]'} ${name} :: ${detail}`); return ok; };
let alive = true;
alive = gate('LIVENESS terms (>=30 contacts, >=5 at i>=1, >=2 clashes, >=1 KO final, >=1 parry, >=1 reduced-motion)', livenessFailures(liveA).length === 0, JSON.stringify(liveA)) && alive;
alive = gate('taps hear >= 80% of the known calibration cues (run A impact, swing; run B impact, swing)', Object.values(detect).every((x) => x >= 0.8),
  `impact A ${calA.impact.length}/${calA.impactCued}, swing A ${calA.swing.length}/${calA.swingCued}, impact B ${calB.impact.length}/${calB.impactCued}, swing B ${calB.swing.length}/${calB.swingCued}`) && alive;
alive = gate('tap hears the smack of a block pair 90 ms after its tink (the WI-5 parry -> counter pattern; cannot be heard by the quiet rule alone) >= 80%', detect.blockCounterA >= 0.8 && detect.blockCounterB >= 0.8,
  `no bias ${calA.blockCounter.length}/${calA.blockCued} (smack error median ${r1(median(calA.blockCounter))} ms, tink ${r1(median(calA.blockParry))} ms), bias ${calB.blockCounter.length}/${calB.blockCued} (smack ${r1(median(calB.blockCounter))} ms)`) && alive;
alive = gate('instrument offset, no bias: |median(calibration error)| <= 15 ms on both taps', Math.abs(control.impactA ?? 999) <= 15 && Math.abs(control.swingA ?? 999) <= 15,
  `impact ${r1(control.impactA)} ms, swing ${r1(control.swingA)} ms (exact truth; the offset is the attack ramp + the reported-latency model)`) && alive;
alive = gate('POSITIVE CONTROL impact tap: &syncbias=100 reads 100 +- 15 ms', inBand(control.impactB, BIAS, 15), `median ${r1(control.impactB)} ms over ${calB.impact.length} calibration cues`) && alive;
alive = gate('POSITIVE CONTROL swing tap: &syncbias=100 reads 100 +- 15 ms', inBand(control.swingB, BIAS, 15), `median ${r1(control.swingB)} ms over ${calB.swing.length} calibration cues`) && alive;
// informational leg (not gating): scheduled-ahead cues land at intended + bias; fire-now cues sit on the output-latency floor
console.log(`[ INFO ] scheduled-ahead game cues land at intended + bias: no-bias median ${r1(control.aheadA)} ms (n=${commitRunA.ahead.length}), bias median ${r1(control.aheadB)} ms (n=${control.aheadBn}), difference ${r1(control.aheadB - control.aheadA)} ms; fire-now cues: ${r1(control.nowA)} ms (no bias, n=${commitRunA.now.length}) vs ${r1(control.nowB)} ms (bias)`);
alive = gate('POSITIVE CONTROL differential: bias run minus no-bias run reads 100 +- 15 ms on both taps',
  control.impactA !== null && control.impactB !== null && control.swingA !== null && control.swingB !== null && inBand(control.impactB - control.impactA, BIAS, 15) && inBand(control.swingB - control.swingA, BIAS, 15),
  `impact ${r1(control.impactB - control.impactA)} ms, swing ${r1(control.swingB - control.swingA)} ms`) && alive;
if (!alive) {
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ tool: 'qa-audio-sync', aborted: true, ctl, control, liveA }, null, 1));
  abort('an instrument or liveness term failed: no verdict can be given (this is NOT a pass)');
}

// ---- the measurement (run A) ----------------------------------------------------------------------------------
const rows = [];
const missingCue = [];
const missingOnset = [];
const missingTruth = [];
const unassigned = [];
const unattributedByKind = {};
let stray = 0;
const strayAgg = { total: 0, inExchanges: [], outside: 0, reattackOnly: 0, reattackStray: 0, tagged: false, sessionsTagged: 0, swingTotal: 0, swingList: [] };
const presenceAll = [];
const parryBySession = [];
const swingRowsAll = [];
let gameSwingCues = 0;
const allExchanges = runA.flatMap((s) => s.exchanges);
for (const s of runA) {
  const a = audioRows(s.exchanges, s.cueLog, s.taps.onsets, s.starts ?? undefined);
  rows.push(...a.rows.map((r) => ({ ...r, session: s.label })));
  missingCue.push(...a.missingCue);
  missingOnset.push(...a.missingOnset);
  missingTruth.push(...a.missingTruth);
  unassigned.push(...a.unassignedCues);
  for (const [k, v] of Object.entries(a.unattributedByKind)) unattributedByKind[k] = (unattributedByKind[k] ?? 0) + v;
  stray += a.strayOnsets;
  strayAgg.total += a.strayOnsets;
  strayAgg.inExchanges.push(...a.strayByExchange);
  strayAgg.outside += a.strayOutside;
  strayAgg.reattackOnly += a.reattackOnly;
  strayAgg.reattackStray += a.strayReattacks;
  if (a.tagged) strayAgg.sessionsTagged += 1;
  presenceAll.push(...a.presence);
  parryBySession.push({ label: s.label, errs: a.rows.filter((r) => isRvfc(r.source) && r.slot === 'parry').map((r) => r.err) });
  const swa = swingAnalysis(s.exchanges, s.cueLog, s.taps.swings);
  swingRowsAll.push(...swa.rows);
  strayAgg.swingTotal += swa.stray.length;
  strayAgg.swingList.push(...swa.stray.map((x) => ({ ...x, session: s.label })));
  gameSwingCues += s.cueLog.filter((c) => c.kind === 'swing' && !c.cueId.startsWith('cal-')).length;
}
strayAgg.tagged = runA.length > 0 && strayAgg.sessionsTagged === runA.length; // each session's `tagged` is the library's every()-based onsetsTagged
const vetoes = vetoRows(allExchanges); // WI-5b fix round 3: the FE's veto marks, joined to each beat's truth
const refines = refineRows(allExchanges); // WI-5b-R4: the refinement's direction, live
const holds = holdRows(allExchanges); // WI-5b-R6: exchanges whose clip presented no frame by its deadline (held; expired = silent)
// WI-5b-R5: chord splits summed over the run's sessions (null when no session reported the scheduler counter)
const chordSplits = runA.some((x) => x.stats && typeof x.stats.chordSplits === 'number') ? runA.reduce((a, x) => a + (x.stats && typeof x.stats.chordSplits === 'number' ? x.stats.chordSplits : 0), 0) : null;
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
const truthShare = clipTruthShare(allExchanges);
const measured = livenessMeasured(rows);
const swingLive = swingLiveness(swingRowsAll);

// measurement gates (exit 2): the instrument must have produced enough rVFC-truth pairs for any verdict to mean something
let measuredOk = true;
measuredOk = gate(`rVFC truth covers >= ${RVFC_SHARE_MIN * 100}% of the clipHit contacts (an unclamped beat with no presented contact frame is missing-truth, not a dispatch row)`, truthShare.share >= RVFC_SHARE_MIN,
  `${(truthShare.share * 100).toFixed(1)}%: ${truthShare.clipHit.rvfc} rVFC, ${truthShare.clipHit.missing} missing-truth, ${truthShare.clipHit.clamped} clamped; clash beats ${truthShare.clash.rvfc} rVFC, ${truthShare.clash.missing} missing-truth, ${truthShare.clash.clamped} clamped`) && measuredOk;
if (MODE === 'fixed') {
  measuredOk = gate(`rVFC truth covers >= ${CLASH_SHARE_MIN * 100}% of the clash beats (fixed mode; BOTH clips must show the contact frame)`, truthShare.clash.rvfc + truthShare.clash.missing > 0 && truthShare.clashShare >= CLASH_SHARE_MIN,
    `${(truthShare.clashShare * 100).toFixed(1)}%: ${truthShare.clash.rvfc} rVFC, ${truthShare.clash.missing} missing-truth, ${truthShare.clash.clamped} clamped; clamped/all ${truthShare.clash.clamped}/${truthShare.clash.rvfc + truthShare.clash.missing + truthShare.clash.clamped} (ceiling ${CLASH_CLAMPED_MAX * 100}%, judged)`) && measuredOk;
}
measuredOk = gate(`>= ${MIN_MEASURED_PAIRS} measured pairs (rVFC truth AND an attributed onset)`, measured.measuredPairs >= MIN_MEASURED_PAIRS, JSON.stringify(measured)) && measuredOk;
if (!measuredOk) {
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ tool: 'qa-audio-sync', aborted: true, ctl, control, liveA, measured, truthShare }, null, 1));
  abort('too little rVFC-truth data for a verdict (this is NOT a pass)');
}

const CONTACT_CUES = new Set(['contact', 'counter', 'koSweet', 'clash', 'shieldAbsorb']);
const rvfcRows = rows.filter((r) => isRvfc(r.source));
const contactRows = countChordsOnce(rvfcRows.filter((r) => CONTACT_CUES.has(r.cueKind) && r.path !== 'reduced')); // a chord counts once
const nonRvfcRows = rows.filter((r) => !isRvfc(r.source) && r.path !== 'reduced');
const reducedRows = rows.filter((r) => r.path === 'reduced');
const errs = (rs) => rs.map((r) => r.err);
const gone = [...missingCue, ...missingOnset].filter((m) => isRvfc(m.source));
const goneBy = (f) => gone.filter(f).length;
const i1Missing = goneBy((m) => m.slot === 'contact' && m.i >= 1);
const i1Total = contactRows.filter((r) => r.slot === 'contact' && r.i >= 1).length + i1Missing;

const strata = {};
for (const name of STRATA) {
  const sel = (name === 'reduced' ? reducedRows : rvfcRows.filter((r) => stratumOf(r) === name));
  strata[name] = { ...stats(errs(sel)), abs: absStats(errs(sel)), truth: name === 'reduced' ? 'nominal' : 'rVFC' };
}
const byKind = {};
for (const r of rvfcRows) (byKind[`${r.path} / ${r.cueKind} / slot ${r.slot}`] ??= []).push(r.err);
const nonRvfcBySource = {};
for (const r of nonRvfcRows) (nonRvfcBySource[`${r.path} / ${r.cueKind} / truth ${r.source}`] ??= []).push(r.err);
const perTake = new Map();
for (const r of contactRows) {
  const k = `${r.fighterId} | ${r.state} #${r.take} | ${r.path}`;
  if (!perTake.has(k)) perTake.set(k, []);
  perTake.get(k).push(r.err);
}
const limiter = stats(calA.limiter.concat(calB.limiter));
const missingBySlot = {};
for (const m of gone) (missingBySlot[`${m.slot} ${m.slot === 'contact' ? (m.i === 0 ? 'i=0' : m.i >= 1 ? 'i>=1' : 'i=-1') : ''}`.trim()] ??= { cue: 0, onset: 0 });
for (const m of missingCue.filter((x) => isRvfc(x.source))) missingBySlot[`${m.slot} ${m.slot === 'contact' ? (m.i === 0 ? 'i=0' : m.i >= 1 ? 'i>=1' : 'i=-1') : ''}`.trim()].cue += 1;
for (const m of missingOnset.filter((x) => isRvfc(x.source))) missingBySlot[`${m.slot} ${m.slot === 'contact' ? (m.i === 0 ? 'i=0' : m.i >= 1 ? 'i>=1' : 'i=-1') : ''}`.trim()].onset += 1;

// The parry stratum is a SPREAD across the runs, not one median: per session medians, then the range of them.
const spreadOf = (perSession) => {
  const meds = perSession.filter((x) => x.errs.length).map((x) => ({ label: x.label, n: x.errs.length, median: median(x.errs) }));
  const m = meds.map((x) => x.median);
  return { sessions: meds.length, perSession: meds, min: m.length ? Math.min(...m) : null, max: m.length ? Math.max(...m) : null, range: m.length ? Math.max(...m) - Math.min(...m) : null, pooled: stats(perSession.flatMap((x) => x.errs)) };
};
const parrySpread = spreadOf(parryBySession);
const blockCalSpread = {
  noBias: { tink: spreadOf(runA.map((x) => ({ label: x.label, errs: calibrationErrors(x.calCues, x.cueLog, x.taps.onsets, x.taps.swings).blockParry.map((e) => e.err) }))), smack: spreadOf(runA.map((x) => ({ label: x.label, errs: calibrationErrors(x.calCues, x.cueLog, x.taps.onsets, x.taps.swings).blockCounter.map((e) => e.err) }))) },
};

const out = {
  tool: 'qa-audio-sync',
  mode: MODE,
  port: PORT,
  sessionsA: runA.map((s) => ({ label: s.label, fighter: s.fighterName, reduced: s.reduced, exchanges: s.exchanges.length, cues: s.cueLog.length, onsets: s.taps.onsets.length, wallMs: s.wallMs, cpuBefore: s.cpuBefore, cpuAfter: s.cpuAfter ?? null })),
  sessionsB: runB.map((s) => ({ label: s.label, fighter: s.fighterName, exchanges: s.exchanges.length, cues: s.cueLog.length, onsets: s.taps.onsets.length, wallMs: s.wallMs, cpuBefore: s.cpuBefore })),
  liveness: liveA,
  measuredLiveness: measured,
  control: { ...control, detect, calImpactA: stats(calA.impact), calSwingA: stats(calA.swing), calImpactB: stats(calB.impact), calSwingB: stats(calB.swing), commitA: stats(commitA), commitB: stats(commitB), aheadA: stats(commitRunA.ahead), aheadB: stats(commitRunB.ahead), nowA: stats(commitRunA.now), nowB: stats(commitRunB.now) },
  limiterDelayMs: limiter,
  blockCal: { A: { counter: stats(calA.blockCounter), parry: stats(calA.blockParry), cued: calA.blockCued }, B: { counter: stats(calB.blockCounter), parry: stats(calB.blockParry), cued: calB.blockCued } },
  truthShare,
  contact: { all: stats(errs(contactRows)), abs: absStats(errs(contactRows)), n: contactRows.length, truth: 'rVFC only' },
  contactI0: stats(errs(contactRows.filter((r) => r.slot === 'contact' && r.i === 0))),
  contactI1: stats(errs(contactRows.filter((r) => r.slot === 'contact' && r.i >= 1))),
  strata,
  byKindRvfc: Object.fromEntries(Object.entries(byKind).sort().map(([k, v]) => [k, stats(v)])),
  nonRvfcRows: { n: nonRvfcRows.length, bySource: Object.fromEntries(Object.entries(nonRvfcBySource).sort().map(([k, v]) => [k, stats(v)])), note: 'reported only; never judged' },
  missingTruth: { n: missingTruth.length, byPathKind: missingTruth.reduce((o, m) => ((o[`${m.path} / ${m.beatKind}`] = (o[`${m.path} / ${m.beatKind}`] ?? 0) + 1), o), {}) },
  i1BeatsWithoutAnyAudio: { missing: i1Missing, ofTotal: i1Total },
  missingBeats: { n: gone.length, bySlot: missingBySlot, cue: missingCue.filter((m) => isRvfc(m.source)).length, onset: missingOnset.filter((m) => isRvfc(m.source)).length },
  unattributedCuesByKind: unattributedByKind,
  unassignedCues: unassigned.length,
  strayOnsets: stray,
  stray: { ...strayAgg, inExchangesN: strayAgg.inExchanges.length, note: 'total = onsets no cue claimed + re-attack attributions dropped for want of an attributed primary; swingTotal = swing-tap events inside exchange windows that no swing cue claimed (fixed mode fails on any of either)' },
  vetoes: { ...vetoes, maxOffMs: VETO_DRIFT_MAX_MS, note: 're-commits a consumer refused or could not execute (the beat kept its bound time for every consumer); offMs = the beat\'s own truth - kept time' },
  refines,
  presence: { served: presenceAll.length, bySource: presenceAll.reduce((o, r) => ((o[`${r.source} / ${r.slot}`] = (o[`${r.source} / ${r.slot}`] ?? 0) + 1), o), {}), note: 'beats without rVFC truth whose cue was found by dispatch time: presence only, never an error' },
  parrySpread,
  blockCalSpread,
  perTake: [...perTake.entries()].sort().map(([k, v]) => ({ take: k, ...stats(v) })),
  swing: { gameSwingCues, rows: swingRowsAll.length, error: stats(swingRowsAll.map((r) => r.err)), liveness: swingLive, requiredFrom: 'WI-5 (coordinator ruling); informational in baseline' },
  ctl,
  loadRule: { maxPct: CPU_BEFORE_MAX_PCT, retries: LOAD_RETRIES, discarded: loadLog },
  pageErrors: pageErrors.length,
};
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ ...out, rows, missingCueRows: missingCue, missingOnsetRows: missingOnset, missingTruthRows: missingTruth }, null, 1));
if (RAW_OUT) fs.writeFileSync(RAW_OUT, JSON.stringify({ runA, runB }, null, 0));

const c = out.contact;
console.log(`\n=== AUDIO SYNC (${MODE}) : ${c.n} rVFC-truth contact-audio pairs from ${allExchanges.length} exchanges (${nonRvfcRows.length} dispatch/css rows and ${missingTruth.length} missing-truth beats reported separately, never judged) ===`);
console.log(`contact-audio error  : median ${r1(c.all.median)}  p95 ${r1(c.all.p95)}  max ${r1(c.all.max)}  min ${r1(c.all.min)} ms   (err < 0: the sound is EARLY)`);
for (const name of STRATA) {
  const v = strata[name];
  console.log(`  ${name.padEnd(16)} (${v.truth.padEnd(7)}): median ${r1(v.median)}  p95 ${r1(v.p95)}  min ${r1(v.min)}  max ${r1(v.max)}  n=${v.n}`);
}
console.log(`  contact i=0 median ${r1(out.contactI0.median)} (n=${out.contactI0.n}); i>=1: ${out.contactI1.n} sounded, ${i1Missing} of ${i1Total} had NO cue or onset (the provider plays one sound per exchange)`);
console.log(`  beats with rVFC truth lacking a cue or an onset: ${gone.length} (${JSON.stringify(missingBySlot)})`);
console.log(`  unattributed cues (scheduled, no onset detected) by kind: ${JSON.stringify(unattributedByKind)}; unassigned cues ${unassigned.length}; stray onsets ${stray}`);
console.log(`  measured-pair liveness: ${JSON.stringify(measured)}`);
console.log(`  stray onsets: ${strayAgg.total} (${strayAgg.inExchanges.length} exchanges carry one, ${strayAgg.outside} outside every exchange; ${strayAgg.reattackOnly} re-attack-only attributions dropped; onset tags ${strayAgg.tagged ? 'present' : 'ABSENT'}); presence-only matches (no truth time): ${presenceAll.length}`);
console.log(`  stray SWINGS (swing-tap events inside exchange windows that no swing cue claimed): ${strayAgg.swingTotal}${strayAgg.swingTotal ? ` (${strayAgg.swingList.slice(0, 6).map((x) => `${x.session.slice(0, 18)} ex ${x.exchangeId} peak ${r1(x.peakPerf)}`).join('; ')})` : ''}`);
console.log(vetoTable(vetoes));
console.log(refineTable(refines));
console.log(`  holds (WI-5b-R6): ${judgeHolds(holds).detail}`);
console.log(`  parry spread across runs (rVFC-90 rows): ${parrySpread.sessions} sessions with parry rows, per-session medians min ${r1(parrySpread.min)} max ${r1(parrySpread.max)} range ${r1(parrySpread.range)} ms; pooled median ${r1(parrySpread.pooled.median)} (n=${parrySpread.pooled.n}); ${parrySpread.perSession.map((x) => `${x.median === null ? 'n/a' : r1(x.median)}(n=${x.n})`).join(' ')}`);
console.log(`  block calibration spread (no bias, per session): tink ${r1(blockCalSpread.noBias.tink.min)}..${r1(blockCalSpread.noBias.tink.max)} ms, smack ${r1(blockCalSpread.noBias.smack.min)}..${r1(blockCalSpread.noBias.smack.max)} ms`);
console.log(`  load rule (${CPU_BEFORE_MAX_PCT}% max, ${LOAD_RETRIES} re-runs): ${loadLog.length} session(s) discarded${loadLog.length ? ` (${loadLog.map((l) => `${l.label} ${l.cpuBefore}%`).join(', ')})` : ''}; cpuBefore/cpuAfter of the kept sessions: ${[...runA, ...runB].map((x) => `${x.cpuBefore}/${x.cpuAfter ?? 'n/a'}`).join(' ')}`);
console.log(`swing: ${gameSwingCues} swing cues scheduled by the game; measured ${swingLive.measured}, short (c0r < 150) ${swingLive.short} (required from WI-5; informational here); calibration swings are measured above`);
{
  const judgedSw = swingRowsAll.filter((r) => isRvfc(r.source));
  const longSw = judgedSw.filter((r) => !(r.c0rMs !== null && r.c0rMs < FIXED.shortC0rMs)).map((r) => r.err);
  const shortSw = judgedSw.filter((r) => r.c0rMs !== null && r.c0rMs < FIXED.shortC0rMs).map((r) => r.err);
  const fmt = (xs) => { const s = stats(xs); const a = absStats(xs); return `signed median ${r1(s.median)} (min ${r1(s.min)}, max ${r1(s.max)}), |median| ${r1(a.median)}, p95 ${r1(a.p95)}, n=${s.n}`; };
  console.log(`  swing rows (rVFC truth): ALL ${fmt(judgedSw.map((r) => r.err))}`);
  console.log(`                           long (c0r >= 150)  ${fmt(longSw)}`);
  console.log(`                           SHORT (c0r < 150)  ${fmt(shortSw)}  values: ${shortSw.map((e) => r1(e)).join(' ')}`);
}
console.log(`limiter onset delay (impact tap -> post-limiter worklet, calibration cues): median ${r1(limiter.median)}  max ${r1(limiter.max)} ms  (n=${limiter.n}); add it to the pre-limiter errors for the post-limiter view`);

let verdict = true;
const check = (name, ok, detail) => { console.log(`${ok ? '[ PASS ]' : '[ FAIL ]'} ${name} :: ${detail}`); if (!ok) verdict = false; };
if (MODE === 'fixed') {
  const j = judgeFixed({ rows, missingCue, missingOnset, share: truthShare, swingRows: swingRowsAll, stray: strayAgg, vetoes, refines, chordSplits, holds });
  out.fixedJudge = j;
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ ...out, rows, missingCueRows: missingCue, missingOnsetRows: missingOnset, missingTruthRows: missingTruth }, null, 1));
  for (const k of j.checks) {
    if (k.info) console.log(`[ INFO ] WI-5 ${k.name} (NOT judged by this run) :: ${k.detail}`);
    else check(`WI-5 ${k.name}`, k.ok, k.detail);
  }
} else {
  check('BASELINE (b) the t=0 defect is shown on rVFC-truth rows: contact-audio median error <= -250 ms', c.all.median !== null && c.all.median <= -250, `median ${r1(c.all.median)} ms over ${c.n} rVFC pairs`);
}
process.exit(verdict ? 0 : 1);
