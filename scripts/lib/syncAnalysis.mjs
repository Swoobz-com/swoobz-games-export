// Pure analysis for the WI-3 sync drivers (qa-visual-sync.mjs, qa-audio-sync.mjs). No browser, no I/O:
// every function takes plain data harvested from a session and returns plain numbers, so selfTest()
// can feed it synthetic sessions with KNOWN answers and the drivers refuse to run (exit 2) if the
// analysis itself is wrong.
//
// Conventions
//   - All times are performance.now() ms of the page they came from. A session is one page.
//   - drift   = framePerf - fxPerf          (> 0: the visible fx fired EARLIER than its own frame)
//   - err     = audibleOnsetPerf - truthPerf (< 0: the sound is EARLY; the t=0 defect is hundreds negative)
//   - "audible" = a worklet onset rendered by the graph + the context's reported output latency
//     (getOutputTimestamp). It is NOT sound at the ear.
//
// TRUTH (AUDIO-SPEC G2): an unclamped clip beat's truth is the rVFC frame that shows its contact. ONLY a CLAMPED
// beat may use the beat itself (the dispatch) as truth. An unclamped clip beat whose contact frame was never
// presented inside the exchange's window is `missing-truth`: it is counted and reported, never turned into a
// zero-error dispatch row. Fixed-mode verdicts are judged on rVFC-truth rows only, per stratum.
//
// DECLARED TOLERANCES, each with its derivation (WI-5 must re-validate all of them on sample assets: they were
// measured on the synth voices of WI-2):
//   ATTRIBUTION early 6 ms / late 45 ms. An onset is attributed to a cue when it falls in [start+sync-6, start+sync+45] ms
//     of the cue's context time. Late 45 = the synth attack ramp up to the -30 dBFS crossing (calibration: 6.3 ms median,
//     < 15 ms max over 198 cues) + one render quantum (128 frames = 2.7 ms) + a 3x margin. Early 6 = two quanta.
//     A sample asset with a slower attack needs a larger late window or a lower onset level.
//   riseMaxMs 30 (src/audio/debug/onsetTaps.ts). The -30 dBFS crossing must come within 30 ms of the rise out of the
//     quiet run. Measured off->on rise of the swing synth: 8-13 ms (offline, 20 cues); 30 = 2x the slowest plus a quantum.
//   LATE_START_MS 50. Splits exchanges whose contact-0 frame was already late: on-time L0 is 9.3 ms median, p95 23.2,
//     max 27.4 (n=101); a start-up stall costs about H (about 100 ms). 50 sits between the two populations.
//   STALL_MS 60 with PAUSE_BAND [H-25, H+60] (ONE stall definition, used by isStallFree): a gap beyond the 2x media step
//     is a legitimate hitstop pause when its excess is within the band, otherwise a stall when it exceeds 60 ms
//     (about 3 source frames at CLIP_RATE 2).
//   TOLERANCES of the visual model and control: +-20 ms (WI-3 ruling (a)).
//   CLASH_SHARE_MIN 0.8 (WI-5a): a fixed-mode verdict on the clash stratum needs the same rVFC coverage as the clipHit one.
//     Derivation: three recorded WI-4 runs read 100.0 / 99.0 / 98.8 % (91 / 95 / 79 clash beats) and the pre-WI-4 baseline 4.7-37 %,
//     so 0.8 separates the two populations with a margin each side. A clash beat carries rVFC truth only when BOTH clips presented
//     their contact frame inside the window: one side alone is not a measurement of the exchange (self-tested, mutant T1e).
//   STRATUM_MIN_N 10 (WI-5a): a stratum judged on fewer than ten measured pairs is not a pass (a median of three is an anecdote).
//   PRESENCE_MATCH_MS 150 (WI-5a): a beat WITHOUT rVFC truth (missing-truth, clamped, css, nominal) still needs a cue, and the cue
//     is matched on the beat's own dispatch time (firedPerf), presence only, never an error. 150 ms = three 24 fps source frames at
//     CLIP_RATE 2 plus one conductor tick of slack; WI-5 must re-validate it on the real conductor.
//   CPU_BEFORE_MAX_PCT 85 (WI-5a, WI-4 addition 6): a session that starts with the box above 85 % total CPU is DISCARDED and re-run,
//     up to LOAD_RETRIES times, then the driver exits 2. Derivation: WI-4 run A (3 targets failed) ran at 94-98 % from another
//     project's headless Chrome, the clean runs at 15-45 %; 85 sits between them and is the figure the WI-4 ruling named.
//     cpuBefore is read once, at session start (a spike during the session is not covered; cpuAfter is reported beside it).

export const CLIP_RATE = 2.0;
export const BLOCK_TINK_MS = 90;
export const WHOOSH_LEAD_MS = 60;
/** The first presented frame of a take has mediaTime near 0; anything above this is a stale frame from a previous use. */
export const ANCHOR_MAX_MEDIA_S = 0.15;
export const ATTRIBUTION = Object.freeze({ earlyMs: 6, lateMs: 45 });
export const LATE_START_MS = 50;
export const STALL_MS = 60;
export const PAUSE_BAND = Object.freeze({ below: 25, above: 60 });
export const MODEL_TOL_MS = 20;
export const RVFC_SHARE_MIN = 0.8;
export const MIN_MEASURED_PAIRS = 60;
export const CLASH_SHARE_MIN = 0.8;
export const STRATUM_MIN_N = 10;
export const PRESENCE_MATCH_MS = 150;
export const CPU_BEFORE_MAX_PCT = 85;
/** The clamped share of clash beats may not exceed this: a run that mostly clamps would judge the clash stratum on a hand-picked remainder. Observed 8-17 % (WI-4 runs 8.0 / 10.2 / 8.2 %, baseline 16.7 %); 25 % leaves headroom without letting clamped beats dominate. */
export const CLASH_CLAMPED_MAX = 0.25;
/** The highest contact count the registered takes are KNOWN to have (gargoyle strike-b, thorn throws, ir37 special, eclipse block: 2). A manifest scan that finds less is broken, not the roster. */
export const KNOWN_MAX_CONTACTS = 2;
export const LOAD_RETRIES = 3;
/** The fixed-mode driver tops sessions up until every stratum has this many FIRED beats, so STRATUM_MIN_N measured pairs survive the loss to missing truth. */
export const FIXED_TOPUP_TARGET = 14;
// swingShortMin (WI-5b fix round, verifier MAJOR): >= 3 measured SHORT swings (c0r < 150 ms, only ir37 `special` #0), and the short
// swings are ALSO judged as their own row against the swing targets: one short swing hiding in 147 long ones proved nothing.
export const FIXED = Object.freeze({ median: 15, p95: 30, max: 50, i1P95: 30, swingMedian: 25, swingP95: 40, swingMin: 15, shortC0rMs: 150, swingShortMin: 3 });
/**
 * CHORDS (WI-5b): impact-family cues whose sync points lie within this many ms of each other START TOGETHER, so the tap hears
 * ONE onset for all of them (a KO final's impact + its koSweet layer; with samples, an impact + the defender's material). Such a
 * group is attributed as a unit: one onset, shared by every member, which then counts once (never as a stray). Derivation: the
 * scheduler maps every cue of one beat through the same ctxAt(beat.perf), so the members of a chord share their context start to
 * the sample (synth syncMs 0, rate 1); 1 ms is far below the 80 ms onset refractory that makes two separate onsets impossible.
 * Cues further apart than this keep the one-to-one rule (self-tested: 30 ms apart is not a chord, mutant CH1). Limit: a chord
 * member that the backend failed to start is not detectable by the tap (its sibling's onset serves it); the cue log still shows
 * its ctxStart. WI-12 must re-validate CHORD_MS for samples played at a +-3 % cosmetic rate.
 */
export const CHORD_MS = 1;
/**
 * VETOED RE-COMMITS (WI-5b fix round 3, second opinion MED). The audio consumer may VETO a re-commit (its source already started on
 * the device clock, or the new time cannot be placed exactly): the beat then keeps its bound time for EVERY consumer. A veto is
 * invisible to the error rows (the beat still fires on time with its sound), so the FE reports every veto to the sync probe as a
 * mark `veto:<beatId>:<delta ms>` plus one `vetoes:<n>` summary mark per exchange (n = 0 included: the summary proves the instrument
 * is present). A vetoed beat whose kept time ends more than this far from its video truth is a FAILURE of fixed mode: the veto
 * protected the unison at the price of the sync. 40 ms = the WI-4 visual p95 target (45) less one 2x-24 fps frame quantum
 * (~5 ms margin), and well inside the [-40, +250] re-anchor acceptance window it refuses inside.
 */
export const VETO_DRIFT_MAX_MS = 40;
/**
 * WI-5b-R4 (verifier + second opinion, round 3): EVERY `veto:` mark must parse. Round 3's regex `([a-zA-Z]+)(?:-(\d+))?` silently
 * dropped `veto:swing-p1:...` / `veto:swing-p2:...` (a clash swing): an unread mark is an unjudged veto. The ids are exchangePlan's
 * beat ids (start, exert, swing, swing-p1, swing-p2, parry, clash, contact-<k>, koCall); the optional third field is the reason
 * (refused in the veto round, failed in execution), present from round 4 on, where the mark's perf is the KEPT (bound) time.
 */
export const VETO_MARK_RE = /^veto:(start|exert|swing(?:-p[12])?|parry|clash|contact-\d+|koCall):(-?\d+)(?::(refused|failed|guard|sounding))?$/;
/**
 * WI-5b-R5 ruling 4 (the round-4 post-hoc stratum reverted in effect): a vetoed SWING (swing, swing-p1/p2) is judged with the spec's swing
 * target (|median| <= 25, p95 <= 40) AND a max cap of 50 ms (the impact max, FIXED.max); every other vetoed beat (contact, clash, parry,
 * start, exert, koCall) keeps the frame-beat rule: max 40 ms (VETO_DRIFT_MAX_MS).
 */
export const VETO_SWING_MAX_MS = 50;
/** A move that HAPPENED (round 4): `moved:<beatId>:<cause>:<delta ms, 1 decimal>`, perf = the new bound time. */
export const MOVED_MARK_RE = /^moved:(start|exert|swing(?:-p[12])?|parry|clash|contact-\d+|koCall):(hitstop|stall|refine):(-?\d+(?:\.\d+)?)$/;
/** Mirrors of src/fight/choreoConsts.ts (A5): the exert lead and the koCall delay, for the truth of a vetoed exert / koCall beat. */
export const EXERT_LEAD_MS = 250;
export const KO_CALL_DELAY_MS = 150;
/**
 * A vetoed beat whose truth cannot be derived (its frames were never shown) is NOT a silent pass: it is counted in its own row, and
 * more than this share of all veto rows (rounded DOWN, so with fewer than ten vetoes not even one) fails the veto gate.
 * PROVENANCE (WI-5b-R7, LOW6): a MAKER'S CHOICE of round 4, not derived from a measurement or the spec. It is set stricter than the
 * spec's own truth-coverage floor (RVFC_SHARE_MIN = 0.8: up to 20% of clipHit contacts may lack rVFC truth) because a veto is already an
 * exception; and it is floored, so below ten vetoes a single no-truth veto fails. Measured since: 0-1 no-truth vetoes per run (rounds 5-6).
 */
export const VETO_NO_TRUTH_MAX_SHARE = 0.1;
/**
 * THE REFINEMENT'S DIRECTION (ruling WI-5b-R4: "toward truth, or remove it"), judged live on every move the conductor made with cause
 * `refine`: each moved beat's BOUND time before and after the move (what the audio plays and the visual timer is armed at; the visual
 * dispatch adds a ~10 ms timer lateness that is not the estimator's) against its rVFC truth. Fixed mode needs at least REFINE_MIN_N such
 * moves (a direction is not proven by three), strictly more moves toward the truth than away from it, and a median |error| after the
 * moves no larger than before them.
 * PROVENANCE (WI-5b-R7, LOW6): a MAKER'S CHOICE of round 4, set from the measured spread of moves per run (6..237 on the same code), not a
 * power calculation. Its weakness is stated, not hidden: at n = 10 an estimator no better than chance still shows toward > away with
 * p = P(X >= 6 | Binomial(10, 0.5)) = 0.377, so the toward/away count alone is weak at the floor; the median-|error|-not-worse term and
 * the per-stratum gates (WI-5b-R7: i >= 1 on its own at n >= 10) carry the rest. Live runs have had 11..229 moves.
 */
export const REFINE_MIN_N = 10;

const IMPACT_KINDS = new Set(['contact', 'counter', 'clash', 'parry', 'shieldAbsorb', 'koSweet']);
const SLOT_OF_CUE = Object.freeze({ contact: 'contact', counter: 'contact', shieldAbsorb: 'contact', koSweet: 'ko', clash: 'clash', parry: 'parry' });
export const isRvfc = (s) => s === 'rvfc' || s === 'rvfc-90';

export const pct = (xs, q) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
};
export const median = (xs) => pct(xs, 0.5);
export const stats = (xs) => ({
  n: xs.length,
  median: median(xs),
  p95: pct(xs, 0.95),
  max: xs.length ? Math.max(...xs) : null,
  min: xs.length ? Math.min(...xs) : null,
});
export const absStats = (xs) => stats(xs.map(Math.abs));
/**
 * The CPU-load rule (WI-4 addition 6), judged on the WORSE of the load at session start and at session end (WI-5a fix round): a box that
 * was quiet at the start and saturated by the end did not give a quiet session. `cpuAfter` omitted (an old dump) judges on cpuBefore alone;
 * an unreadable load (null) at either end cannot show the box was quiet and is discarded.
 */
export const loadDecision = (cpuBefore, cpuAfter = cpuBefore, max = CPU_BEFORE_MAX_PCT) => {
  const readable = (v) => typeof v === 'number' && Number.isFinite(v);
  if (!readable(cpuBefore) || !readable(cpuAfter)) return { ok: false, reason: 'cpu load unreadable' };
  const peak = Math.max(cpuBefore, cpuAfter);
  return peak <= max ? { ok: true, peak } : { ok: false, peak, reason: `cpu ${peak}% (before ${cpuBefore}, after ${cpuAfter}) > ${max}%` };
};

/**
 * The i = 2 coverage decision (WI-4 addition 8). `maxContacts` is the scan of the registered manifests. A scan that finds fewer than the
 * KNOWN maximum is a broken scan (abort), a take with 3 contacts and no i = 2 row is a coverage hole (abort), otherwise the gap is documented.
 */
export function i2Decision(maxContacts, i2Rows) {
  if (!(maxContacts >= KNOWN_MAX_CONTACTS)) return { abort: `the manifest scan found at most ${maxContacts} contacts per take but the roster is known to have ${KNOWN_MAX_CONTACTS}: the scan is broken, so the i = 2 gap cannot be judged`, gap: false };
  if (maxContacts >= 3 && i2Rows === 0) return { abort: 'a registered take has 3 contacts but no i = 2 row was measured: steer that take', gap: false };
  return { abort: null, gap: maxContacts < 3 };
}

export const r1 = (x) => (x === null || x === undefined || Number.isNaN(x) ? 'n/a' : (Math.round(x * 10) / 10).toFixed(1));

// ---------------------------------------------------------------------------------------------------
// VISUAL: per exchange, the attacker's anchor, and per beat the first frame at/after the contact.

/** First presented frame of a clip (the anchor) and the first frame at/after clip time `clipS`, in presented-perf ms. */
export function frameTruth(frames, clipS, limitPerf = Infinity) {
  // frames: [mediaTimeS, presentedPerf, callbackNow], in callback order.
  // limitPerf: a contact frame presented after the exchange's own window is not a measurement of THIS exchange's
  // fx timing (the video stalled past the beat and the choreography had long moved on), so it is no truth.
  const a = frames.findIndex((f) => f[0] <= ANCHOR_MAX_MEDIA_S);
  if (a < 0) return { anchorPerf: null, framePerf: null };
  const anchorPerf = frames[a][1];
  for (let k = a; k < frames.length; k += 1) {
    if (frames[k][0] >= clipS) return { anchorPerf, framePerf: frames[k][1] <= limitPerf ? frames[k][1] : null };
  }
  return { anchorPerf, framePerf: null };
}

/** The latest a contact frame may be presented for the exchange to still own it: window end + the beats' hitstops + slack. */
export const truthLimit = (rec) => rec.beginPerf + rec.windowMs + rec.hitstopMs * Math.max(1, rec.beats.length) + 200;

/**
 * Truth per beat of one exchange record (the shape src/audio/debug/syncProbe.ts emits).
 * source:
 *   'rvfc'          the video's own contact frame (unclamped clip beat)
 *   'clamped-beat'  a CLAMPED clip beat: the beat itself is the truth (G2)
 *   'missing-truth' an UNCLAMPED clip beat whose contact frame was never presented inside the window: no truth, no row
 *   'css-beat'      a clip-less path: the beat itself (no video exists)
 *   'nominal'       reduced motion: effect run + the CSS-family offset
 *   'unfired'       the beat never fired
 *
 * WI-5c-R2 ruling 2 (exchange 4010): whether a beat is judged by the CLAMP rule is the conductor's LOGGED clamp decision (`beat.clamped`,
 * recorded when the beat fired) and NOTHING else. The judge never recomputes it from the firing time against the window's latest freeze
 * start, from the contact frame, or from the nominal time: a contact that sits exactly at that edge flips on ~1 ms of anchor noise, and a
 * judge that decided for itself would flip the same beat between 'clamped-beat' and 'rvfc' with it. Pinned by the boundary -1 / 0 / +1 ms
 * fixture in selfTest() and the mutants JC1 / JC2.
 */
export function exchangeTruth(rec) {
  const out = { id: rec.id, path: rec.path, anchors: {}, beats: [] };
  const limit = truthLimit(rec);
  for (const clip of rec.clips) {
    const t = frameTruth(clip.frames, 0, limit);
    out.anchors[clip.side] = t.anchorPerf;
  }
  const clipPath = rec.path === 'clipHit' || rec.path === 'clipClash';
  for (const beat of rec.beats) {
    let truthPerf = null;
    let source = 'unfired';
    if (rec.path === 'reduced') {
      truthPerf = rec.beginPerf + beat.nominalMs;
      source = 'nominal';
    } else if (beat.firedPerf === null) {
      source = 'unfired';
    } else if (!clipPath || !rec.clips.length) {
      truthPerf = beat.firedPerf;
      source = 'css-beat';
    } else if (beat.clamped) { // the LOGGED decision, nothing recomputed (ruling WI-5c-R2 2)
      truthPerf = beat.firedPerf;
      source = 'clamped-beat';
    } else {
      source = 'missing-truth';
      if (beat.kind === 'clash') {
        const per = rec.clips.map((c) => frameTruth(c.frames, (c.contactsClipMs[0] ?? 0) / 1000, limit).framePerf);
        if (per.every((x) => x !== null)) {
          truthPerf = Math.max(...per);
          source = 'rvfc';
        }
      } else {
        const c = rec.clips[0];
        const raw = c.contactsClipMs[beat.index];
        const f = raw === undefined ? null : frameTruth(c.frames, raw / 1000, limit).framePerf;
        if (f !== null) {
          truthPerf = f;
          source = 'rvfc';
        }
      }
    }
    out.beats.push({ ...beat, truthPerf, source });
  }
  return out;
}

/** How much of the clip-path contacts carry rVFC truth. clipHit contacts gate the run; clashes are reported alongside. */
export function clipTruthShare(exchanges) {
  const c = { clipHit: { rvfc: 0, missing: 0, clamped: 0 }, clash: { rvfc: 0, missing: 0, clamped: 0 } };
  for (const rec of exchanges) {
    if (rec.path !== 'clipHit' && rec.path !== 'clipClash') continue;
    const bucket = rec.path === 'clipHit' ? c.clipHit : c.clash;
    for (const b of exchangeTruth(rec).beats) {
      if (b.source === 'rvfc') bucket.rvfc += 1;
      else if (b.source === 'missing-truth') bucket.missing += 1;
      else if (b.source === 'clamped-beat') bucket.clamped += 1;
    }
  }
  const share = (b) => (b.rvfc + b.missing ? b.rvfc / (b.rvfc + b.missing) : 0);
  return { ...c, share: share(c.clipHit), clashShare: share(c.clash) };
}

/**
 * Visual drift rows. One row per beat that has a REAL frame truth (rvfc) and a dispatch time.
 * row: { exchangeId, fighterId, state, take, path, i, kind, final, ko, hitstopMs, drift, anchorLatency }
 */
export function visualRows(exchanges) {
  const rows = [];
  for (const rec of exchanges) {
    const t = exchangeTruth(rec);
    for (const b of t.beats) {
      if (b.source !== 'rvfc' || b.firedPerf === null) continue;
      const clip = rec.clips[0];
      const anchor = rec.path === 'clipClash' ? Math.max(...rec.clips.map((c) => t.anchors[c.side])) : t.anchors[clip.side];
      rows.push({
        exchangeId: rec.id,
        fighterId: rec.path === 'clipClash' ? rec.clips.map((c) => c.fighterId).join('+') : clip.fighterId,
        state: rec.path === 'clipClash' ? rec.clips[0].state : clip.state,
        take: rec.path === 'clipClash' ? rec.clips.map((c) => c.take).join('/') : clip.take,
        path: rec.path,
        i: b.index,
        kind: b.kind,
        final: b.final,
        ko: rec.roundEnding,
        hitstopMs: rec.hitstopMs,
        drift: b.truthPerf - b.firedPerf,
        anchorLatency: anchor !== null && anchor !== undefined ? anchor - rec.beginPerf : null,
        rafLag: b.rafPerf !== null ? b.rafPerf - b.firedPerf : null,
      });
    }
  }
  return rows;
}

/**
 * Differenced visual drift. Within ONE exchange the anchor latency L0 is the same for every contact, so
 * (drift_i - drift_0) cancels it exactly.
 */
export function differencedDrift(rows) {
  const byEx = new Map();
  for (const r of rows) {
    if (r.path !== 'clipHit') continue;
    if (!byEx.has(r.exchangeId)) byEx.set(r.exchangeId, []);
    byEx.get(r.exchangeId).push(r);
  }
  const pairs = [];
  for (const list of byEx.values()) {
    const d0 = list.find((r) => r.i === 0);
    if (!d0) continue;
    for (const r of list) {
      if (r.i >= 1) pairs.push({ i: r.i, ko: r.ko, hitstopMs: r.hitstopMs, d0: d0.drift, di: r.drift, diff: r.drift - d0.drift, exchangeId: r.exchangeId, fighterId: r.fighterId, state: r.state, take: r.take });
    }
  }
  return pairs;
}

/**
 * The differenced drift split by how the exchange STARTED (WI-3 ruling (a)). Where drift_0 is small (the video was on
 * time at contact 0), contact i's early timer starts its hitstop before the video shows contact i's frame, so the frame
 * pays one more pause: drift_i - drift_0 = (i+1)*H. Where drift_0 is already about H (the first play of a take stalled),
 * that stall overlaps contact 0's own pause and the difference is i*H. The literal i*H model is informational.
 */
export function modelStrata(pairs) {
  const out = [];
  for (const i of [1, 2]) {
    for (const ko of [false, true]) {
      for (const late of [false, true]) {
        const sel = pairs.filter((p) => p.i === i && p.ko === ko && (p.d0 >= LATE_START_MS) === late);
        if (!sel.length) continue;
        const H = ko ? 120 : 100;
        out.push({ i, ko, late, H, model: late ? i * H : (i + 1) * H, ...stats(sel.map((p) => p.diff)) });
      }
    }
  }
  return out;
}

/** True when no video stall (a gap beyond the 2x media step that is not a hitstop pause, longer than STALL_MS) sits between the anchor and the last contact frame. */
export function isStallFree(rec) {
  const c = rec.clips[0];
  if (!c) return false;
  const a = c.frames.findIndex((f) => f[0] <= ANCHOR_MAX_MEDIA_S);
  if (a < 0) return false;
  const lastClip = Math.max(...c.contactsClipMs) / 1000;
  const fr = c.frames.slice(a);
  const end = fr.findIndex((f) => f[0] >= lastClip);
  const seg = end < 0 ? fr : fr.slice(0, end + 1);
  let maxStall = 0;
  for (let k = 1; k < seg.length; k += 1) {
    const excess = seg[k][1] - seg[k - 1][1] - ((seg[k][0] - seg[k - 1][0]) * 1000) / CLIP_RATE;
    if (excess >= rec.hitstopMs - PAUSE_BAND.below && excess <= rec.hitstopMs + PAUSE_BAND.above) continue;
    maxStall = Math.max(maxStall, excess);
  }
  return maxStall <= STALL_MS;
}

/**
 * THE VISUAL POSITIVE CONTROL. The game pauses the video for a known H at each hitstop (100 ms, 120 on a KO). For every
 * FIRED clipHit contact, take the frame gap that straddles the fx dispatch (its first frame was presented within
 * [fired-25, fired+80] ms; the largest excess over the 2x media step among those gaps) and compare its excess with H.
 * No band filter: a 2H pause and a missing pause must both fail. One gap per fired contact is required (coverage >= 0.9).
 */
export function hitstopControl(exchanges) {
  const perContact = [];
  let fired = 0;
  for (const rec of exchanges) {
    if (rec.path !== 'clipHit' || !rec.clips[0]) continue;
    const fr = rec.clips[0].frames;
    for (const b of rec.beats) {
      if (b.firedPerf === null) continue;
      fired += 1;
      let best = null;
      for (let k = 1; k < fr.length; k += 1) {
        const start = fr[k - 1][1];
        if (start < b.firedPerf - 25 || start > b.firedPerf + 80) continue;
        const excess = fr[k][1] - start - ((fr[k][0] - fr[k - 1][0]) * 1000) / CLIP_RATE;
        if (best === null || excess > best) best = excess;
      }
      if (best !== null) perContact.push({ excess: best, over: best - rec.hitstopMs, ko: rec.roundEnding, H: rec.hitstopMs });
    }
  }
  const over = stats(perContact.map((p) => p.over));
  const coverage = fired ? perContact.length / fired : 0;
  const reasons = [];
  if (perContact.length < 10) reasons.push('too-few');
  if (coverage < 0.9) reasons.push('coverage');
  if (over.median !== null && over.median > MODEL_TOL_MS) reasons.push('pause-too-long');
  if (over.median !== null && over.median < -MODEL_TOL_MS) reasons.push('pause-too-short');
  return {
    ok: reasons.length === 0,
    reasons,
    fired,
    n: perContact.length,
    coverage,
    overH: over,
    nonKo: stats(perContact.filter((p) => !p.ko).map((p) => p.excess)),
    ko: stats(perContact.filter((p) => p.ko).map((p) => p.excess)),
  };
}

// ---------------------------------------------------------------------------------------------------
// AUDIO: cue-log entry <-> tap onset attribution, then beat <-> cue pairing.

/**
 * RE-COMMITTED CUES (WI-5b). The scheduler moves a not-yet-started source by STOPPING it and starting a new one (A3.5 re-commit),
 * and logs the new one with `recommitted: true`; the old entry stays in the log but its source never sounded. Such an entry is
 * SUPERSEDED: it is dropped before attribution and pairing, or the tap's one onset would be attributed to a source that was stopped
 * (measured in the first WI-5 session: a refined contact 0 moved +9 ms, the stale entry took the onset and the live one read as a
 * missing onset). A re-commit supersedes the most recent earlier entry of the SAME cue id that started a source, logged at most
 * SUPERSEDE_WINDOW_MS before it (cue ids repeat across exchanges; one exchange window is under 2.5 s). A re-commit the scheduler
 * refused (a drop disposition, no ctxStart) supersedes nothing: the old source then still plays. Self-tested (RC*), mutant RC1.
 *
 * APPLY IT EXACTLY ONCE (WI-5b fix round 3, verifier MAJOR). liveCues is NOT idempotent: once exchange N's stale entry is gone, a
 * SECOND pass lets exchange N+1's re-commit (logged < 3 s later) supersede exchange N's LIVE entry, because that is now the most recent
 * earlier entry of the same cue id. Round 2 filtered in audioRows and again inside attributeOnsets, which cost 4-7 live contacts their
 * onset (reported as missing onsets AND strays). attributeOnsets now returns the live set it used (`live`) and audioRows / swingRows
 * read that, so every path filters once. Self-tested (RC6, consecutive exchanges), mutant RC6.
 */
export const SUPERSEDE_WINDOW_MS = 3000;
export function liveCues(cues) {
  const sorted = [...cues].sort((a, b) => (a.loggedPerf ?? 0) - (b.loggedPerf ?? 0));
  const superseded = new Set();
  for (let j = 0; j < sorted.length; j += 1) {
    const r = sorted[j];
    if (r.recommitted !== true || r.ctxStart === null || !(r.disposition === 'schedule' || r.disposition === 'late-play')) continue;
    for (let k = j - 1; k >= 0; k -= 1) {
      const e = sorted[k];
      if ((r.loggedPerf ?? 0) - (e.loggedPerf ?? 0) > SUPERSEDE_WINDOW_MS) break;
      if (e.cueId !== r.cueId || superseded.has(e) || e.ctxStart === null) continue;
      superseded.add(e);
      break;
    }
  }
  return cues.filter((c) => !superseded.has(c));
}

/** Context time (s) at which a cue-log entry's SYNC point sounds: start + syncMs / rate. */
export const expectedSyncCtx = (c) => c.ctxStart + c.syncMs / 1000 / (c.rate || 1);

/** Every onset carries a boolean `reattack` tag (and there is at least one): ONE untagged onset means the instrument predates the tags. */
export const onsetsTagged = (onsets) => onsets.length > 0 && onsets.every((o) => typeof o.reattack === 'boolean');

/**
 * Attribute tap onsets to cue-log entries one-to-one by context time. Impact family only (window: see ATTRIBUTION).
 *
 * RE-ATTACK SUPPORT (WI-5a, binding 2). An onset tagged `reattack` (the worklet's tail rule, never a rise out of silence) names
 * the onset it follows (`prevCtxS`). Its attribution counts only when THAT onset is itself attributed to a cue: a block smack
 * inside its tink's tail is supported by the tink; a re-attack that follows nothing attributed (a voice re-swelling on its own,
 * a stray) is an attribution resting only on a re-attack, and it is DROPPED: the cue goes unmatched (missing onset) and the onset
 * counts as stray. Iterated, so a chain is supported only back to a primary. Old dumps carry no tag (`reattack` undefined: treated as primary).
 */
/**
 * CHORD MEMBERS ARE PROVEN BY THE BACKEND (WI-5b fix round, second opinion MED; round 3 verifier MED). One onset cannot show that EVERY
 * member of a chord sounded, so when the backend's own start log is present (`starts`, debug, recorded where the source node is started)
 * EVERY member of a chord (a group of two or more co-timed cues, member 0 included) needs its OWN start record at the chord's context
 * time, and a record serves one member: matched by cue id when the record carries one (the backend logs it since round 3), else by
 * kind, consumed once (so one `contact` start cannot credit both an impact and a same-kind sibling). A lone cue (a group of one) keeps
 * the one-to-one rule: its onset is its evidence. `starts` omitted (an older dump): only one member of a chord is attributed, so a KO
 * layer can never be credited on the strength of its sibling's onset. Self-tested (CH-*), mutants CH5, CH7, CH8.
 */
export function creditChord(group, starts) {
  if (!Array.isArray(starts)) return group.map((_, m) => m === 0);
  if (group.length < 2) return group.map(() => true);
  // the pool spans the chord window: two members re-committed in one turn start a few MICROSECONDS apart (two ctxAt() reads;
  // measured 14 us), so a record is matched to the member whose own start it is nearest, never to the group's first member only
  const at = group[0].ctxStart;
  const pool = starts.filter((s) => Math.abs(s.startCtx - at) * 1000 <= CHORD_MS + 1e-9).map((s) => ({ ...s, used: false }));
  const nearest = (cands, cue) => cands.sort((a, b) => Math.abs(a.startCtx - cue.ctxStart) - Math.abs(b.startCtx - cue.ctxStart))[0];
  return group.map((cue) => {
    const byId = nearest(pool.filter((s) => !s.used && typeof s.cueId === 'string' && s.cueId === cue.cueId), cue);
    const byKind = byId ?? nearest(pool.filter((s) => !s.used && typeof s.cueId !== 'string' && s.kind === cue.kind), cue);
    if (!byKind) return false;
    byKind.used = true;
    return true;
  });
}
export function attributeOnsets(cues, onsets, { earlyMs = ATTRIBUTION.earlyMs, lateMs = ATTRIBUTION.lateMs, starts } = {}) {
  const live = liveCues(cues);
  const cand = live
    .filter((c) => IMPACT_KINDS.has(c.kind) && c.ctxStart !== null && c.via !== 'none' && (c.disposition === 'schedule' || c.disposition === 'late-play'))
    .map((c) => ({ cue: c, at: expectedSyncCtx(c) }))
    .sort((a, b) => a.at - b.at);
  const used = new Set();
  const matched = [];
  const unmatchedCues = [];
  // one group per chord (CHORD_MS): a lone cue is a group of one, so the one-to-one rule is the special case
  for (let g = 0; g < cand.length; ) {
    let h = g + 1;
    while (h < cand.length && (cand[h].at - cand[g].at) * 1000 <= CHORD_MS) h += 1;
    const group = cand.slice(g, h);
    g = h;
    const at = group[0].at;
    let best = null;
    for (let k = 0; k < onsets.length; k += 1) {
      if (used.has(k)) continue;
      const dMs = (onsets[k].ctxS - at) * 1000;
      if (dMs < -earlyMs || dMs > lateMs) continue;
      if (best === null || Math.abs(dMs) < Math.abs(best.dMs)) best = { k, dMs };
    }
    if (best) {
      used.add(best.k);
      const credited = creditChord(group.map((x) => x.cue), starts);
      group.forEach(({ cue }, m) => {
        if (credited[m]) matched.push({ cue, onset: onsets[best.k], detectLagMs: best.dMs, k: best.k });
        else unmatchedCues.push(cue);
      });
    } else for (const { cue } of group) unmatchedCues.push(cue);
  }
  const reattackOnly = [];
  for (let changed = true; changed; ) {
    changed = false;
    for (const m of [...matched]) {
      if (m.onset.reattack !== true) continue;
      const prev = m.onset.prevCtxS;
      const supported = typeof prev === 'number' && matched.some((x) => x !== m && Math.abs(x.onset.ctxS - prev) < 1e-6);
      if (supported) continue;
      matched.splice(matched.indexOf(m), 1);
      used.delete(m.k);
      unmatchedCues.push(m.cue);
      reattackOnly.push(m);
      changed = true;
    }
  }
  const strayList = onsets.filter((_, k) => !used.has(k));
  return { matched, unmatchedCues, strayOnsets: strayList.length, strayList, reattackOnly, tagged: onsetsTagged(onsets), live };
}

/** Calibration cues: error = onset perf - the intended sync perf (an exact truth). */
export function calibrationErrors(calCues, cueLog, onsets, swings) {
  const impact = [];
  const swing = [];
  const logById = new Map(cueLog.map((c) => [c.cueId, c]));
  const impactCues = calCues.filter((c) => c.family === 'impact').map((c) => logById.get(c.cueId)).filter(Boolean);
  const m = attributeOnsets(impactCues, onsets);
  for (const { cue, onset } of m.matched) {
    if (onset.perf === null) continue;
    impact.push({ cueId: cue.cueId, err: onset.perf - cue.intendedPerf, ctxS: onset.ctxS });
  }
  const swingCues = calCues.filter((c) => c.family === 'swing').map((c) => logById.get(c.cueId)).filter(Boolean);
  const usedS = new Set();
  for (const cue of swingCues) {
    if (cue.ctxStart === null || cue.via === 'none') continue;
    const onsetCtx = cue.ctxStart; // the swing's own onset is its start; its peak sits syncMs later
    let best = -1;
    for (let k = 0; k < swings.length; k += 1) {
      if (usedS.has(k)) continue;
      const d = (swings[k].onsetCtxS - onsetCtx) * 1000;
      if (d < -6 || d > 60) continue;
      if (best < 0 || Math.abs(d) < Math.abs((swings[best].onsetCtxS - onsetCtx) * 1000)) best = k;
    }
    if (best >= 0) {
      usedS.add(best);
      if (swings[best].peakPerf !== null) swing.push({ cueId: cue.cueId, err: swings[best].peakPerf - cue.intendedPerf, ctxS: swings[best].peakCtxS });
    }
  }
  // block pairs (tink at T, smack at T + 90, both scheduled ahead): can the impact tap hear the smack inside the tink's tail?
  const blockParry = [];
  const blockCounter = [];
  const blocks = calCues.filter((c) => c.family === 'block');
  const bParry = blocks.map((c) => logById.get(c.cueId)).filter(Boolean);
  const bCounter = blocks.map((c) => logById.get(c.counterCueId)).filter(Boolean);
  const mb = attributeOnsets([...bParry, ...bCounter], onsets);
  for (const { cue, onset } of mb.matched) {
    if (onset.perf === null) continue;
    (cue.kind === 'parry' ? blockParry : blockCounter).push({ cueId: cue.cueId, err: onset.perf - cue.intendedPerf });
  }
  return { impact, swing, impactCued: impactCues.length, swingCued: swingCues.length, blockParry, blockCounter, blockCued: blocks.length };
}

/** Limiter onset delay: the master-worklet onset minus the impact-tap onset of the SAME cue, both in context frames (exact). */
export function limiterDelays(calCues, cueLog, onsets, masterOnsets) {
  const logById = new Map(cueLog.map((c) => [c.cueId, c]));
  const cues = calCues.filter((c) => c.family === 'impact').map((c) => logById.get(c.cueId)).filter(Boolean);
  const a = attributeOnsets(cues, onsets);
  const delays = [];
  const used = new Set();
  for (const { onset } of a.matched) {
    let best = -1;
    for (let k = 0; k < masterOnsets.length; k += 1) {
      if (used.has(k)) continue;
      const d = (masterOnsets[k].ctxS - onset.ctxS) * 1000;
      if (d < -1 || d > 40) continue;
      if (best < 0 || d < (masterOnsets[best].ctxS - onset.ctxS) * 1000) best = k;
    }
    if (best >= 0) {
      used.add(best);
      delays.push((masterOnsets[best].ctxS - onset.ctxS) * 1000);
    }
  }
  return delays;
}

/**
 * The beat <-> cue pairing for the exchanges of one session.
 *
 * Demands: every beat with a truth time asks for ONE cue per slot: a contact beat asks for a `contact` cue (contact,
 * counter, shieldAbsorb) and, when it is the final blow of a round-ending exchange, also a `ko` cue (koSweet); a clash
 * beat asks for a `clash` cue; a parry beat for a `parry` cue (a clip block-counter has no parry beat in the FE: it is
 * synthesised at contact_0 - 90, as A5 defines it). Each demand takes the NEAREST compatible cue by expected time
 * (|cue.intendedPerf - beat truth|), globally smallest distance first, one cue per (beat, slot); a cue serves at most one
 * demand. There is no positional pairing: a missing contact-0 cue leaves contact 0 unserved, it never shifts the next cue
 * onto it. Leftover cues are `unassignedCues`; unserved demands are `missingCue`; a served demand whose cue produced no
 * detected onset is `missingOnset`; a clip beat with no contact frame is `missingTruth`.
 *
 * PRESENCE (WI-5a, binding 3). A beat without rVFC truth still demands a cue: a missing-truth beat is matched on its own dispatch
 * time (firedPerf), a clamped / css / nominal beat on its truth (which is that time), within PRESENCE_MATCH_MS, presence only. A
 * missing-truth beat NEVER yields an error row (no truth, nothing to subtract): it yields a `presence` entry when served and a
 * missingCue / missingOnset entry (carrying its source) when not. The parry/tink slot is gated like the others. judgeFixed fails
 * on any of those that lacks a cue or an onset, whatever the source.
 *
 * rows: { exchangeId, fighterId, state, take, path, ko, move, slot, cueId, cueKind, beatKind, i, final, source, err, onsetPerf, truthPerf }
 */
export function audioRows(exchanges, allCues, onsets, starts) {
  // liveCues is applied ONCE, inside attributeOnsets (see liveCues: a second pass drops live entries of consecutive exchanges)
  const att = attributeOnsets(allCues, onsets, { starts });
  const cues = att.live;
  const onsetOf = new Map(att.matched.filter((m) => m.onset.perf !== null).map((m) => [m.cue, m.onset]));
  const isCal = (c) => String(c.cueId).startsWith('cal-');
  const demandCues = cues.filter((c) => IMPACT_KINDS.has(c.kind) && !isCal(c) && c.via !== 'none' && (c.disposition === 'schedule' || c.disposition === 'late-play'));
  const claimed = new Set();
  const rows = [];
  const missingCue = [];
  const missingOnset = [];
  const missingTruth = [];
  const unassignedCues = [];
  const presence = [];
  const strayByExchange = new Map();
  for (const rec of exchanges) {
    const t = exchangeTruth(rec);
    const clip = rec.clips[0];
    const base = {
      exchangeId: rec.id,
      fighterId: rec.path === 'clipClash' ? rec.clips.map((c) => c.fighterId).join('+') : (clip ? clip.fighterId : null),
      state: clip ? clip.state : null,
      take: clip ? clip.take : null,
      path: rec.path,
      ko: rec.roundEnding,
      move: rec.move,
      outcomeKind: rec.outcomeKind,
    };
    const mine = demandCues.filter((c) => !claimed.has(c) && c.intendedPerf >= rec.beginPerf - 300 && c.intendedPerf <= rec.beginPerf + rec.windowMs + 400);
    mine.forEach((c) => claimed.add(c));
    const beats = t.beats.map((b) => ({ ...b }));
    // A round-ending block win by a fighter with a special plays the SPECIAL (start, exert, release), not the block-counter, so it
    // has no parry beat (WI-1 ruling, 2026-10-02): no tink is demanded there (WI-5b; self-tested BC*, mutant BC1).
    const isBlockCounter = rec.path === 'clipHit' && rec.move === 'block' && rec.clips[0]?.state !== 'special';
    if (isBlockCounter && beats[0] && beats[0].truthPerf !== null) {
      beats.unshift({ kind: 'parry', index: -1, final: false, truthPerf: beats[0].truthPerf - BLOCK_TINK_MS, source: isRvfc(beats[0].source) ? 'rvfc-90' : beats[0].source, synthesised: true });
    } else if (isBlockCounter && beats[0] && beats[0].source === 'missing-truth' && beats[0].firedPerf !== null) {
      beats.unshift({ kind: 'parry', index: -1, final: false, truthPerf: null, firedPerf: beats[0].firedPerf - BLOCK_TINK_MS, source: 'missing-truth', synthesised: true });
    }
    const demands = [];
    for (const b0 of beats) {
      let b = b0;
      let presenceOnly = !isRvfc(b0.source);
      if (b0.truthPerf === null) {
        if (b0.source !== 'missing-truth') continue; // an unfired beat: nothing was shown, nothing is asked of the audio
        if (!b0.synthesised) missingTruth.push({ ...base, beatKind: b0.kind, i: b0.index });
        if (b0.firedPerf === null || b0.firedPerf === undefined) continue;
        b = { ...b0, truthPerf: b0.firedPerf }; // matched on the beat's own dispatch time; never an error (see `noTruth`)
        presenceOnly = true;
      }
      const noTruth = b0.truthPerf === null;
      if (b.kind === 'clash') demands.push({ b, slot: 'clash', presenceOnly, noTruth });
      else if (b.kind === 'parry') demands.push({ b, slot: 'parry', presenceOnly, noTruth });
      else {
        demands.push({ b, slot: 'contact', presenceOnly, noTruth });
        if (b.final && rec.roundEnding) demands.push({ b, slot: 'ko', presenceOnly, noTruth });
      }
    }
    const triples = [];
    for (const d of demands) for (const c of mine) if (SLOT_OF_CUE[c.kind] === d.slot) triples.push({ d, c, dist: Math.abs(c.intendedPerf - d.b.truthPerf) });
    for (let k = triples.length - 1; k >= 0; k -= 1) if (triples[k].d.presenceOnly && triples[k].dist > PRESENCE_MATCH_MS) triples.splice(k, 1);
    triples.sort((x, y) => x.dist - y.dist);
    const servedDemand = new Set();
    const servedCue = new Set();
    for (const { d, c } of triples) {
      if (servedDemand.has(d) || servedCue.has(c)) continue;
      servedDemand.add(d);
      servedCue.add(c);
      const onset = onsetOf.get(c);
      const rec2 = { ...base, slot: d.slot, cueId: c.cueId, cueKind: c.kind, beatKind: d.b.kind, i: d.b.index, final: d.b.final, source: d.b.source };
      if (onset && d.noTruth) presence.push({ ...rec2, onsetPerf: onset.perf });
      else if (onset) rows.push({ ...rec2, err: onset.perf - d.b.truthPerf, onsetPerf: onset.perf, truthPerf: d.b.truthPerf, onsetCtxS: onset.ctxS });
      else missingOnset.push(rec2);
    }
    for (const d of demands) if (!servedDemand.has(d)) missingCue.push({ ...base, slot: d.slot, cueKind: null, beatKind: d.b.kind, i: d.b.index, final: d.b.final, source: d.b.source });
    for (const c of mine) if (!servedCue.has(c)) unassignedCues.push({ cueId: c.cueId, kind: c.kind, exchangeId: rec.id });
  }
  const unattributedByKind = {};
  for (const c of att.unmatchedCues) if (!isCal(c)) unattributedByKind[c.kind] = (unattributedByKind[c.kind] ?? 0) + 1;
  // every stray onset belongs to an exchange window (begin - 300 .. begin + window + 400, as for cues) or to none
  let strayOutside = 0;
  for (const o of att.strayList) {
    const rec = o.perf === null || o.perf === undefined ? null : exchanges.find((r) => o.perf >= r.beginPerf - 300 && o.perf <= r.beginPerf + r.windowMs + 400);
    if (rec) strayByExchange.set(rec.id, (strayByExchange.get(rec.id) ?? 0) + 1);
    else strayOutside += 1;
  }
  return {
    rows, missingCue, missingOnset, missingTruth, unassignedCues, presence, unattributedByKind,
    strayOnsets: att.strayOnsets, strayReattacks: att.strayList.filter((o) => o.reattack === true).length, reattackOnly: att.reattackOnly.length,
    strayByExchange: [...strayByExchange.entries()].map(([exchangeId, n]) => ({ exchangeId, n })), strayOutside, tagged: att.tagged,
    heardCount: att.matched.length,
  };
}

/**
 * Swing error vs CONTACT truth (N1): swingTruth = max(anchorTruth, truth(contact_0) - 60).
 * CLASH swings (WI-5b, A5): side k's whoosh belongs to side k's OWN blow, swing_k = max(anchor_k, min(anchor_k + c0r_k, clashAbs) - 60),
 * so its truth is max(anchorTruth_k, min(ownContactFrame_k, clashTruth) - 60), the side read from the cue id (`swing-p1` / `swing-p2`).
 * G2's "clash truth - 60, per side" is the special case of equal first contacts; for a pair whose first contacts differ it put the
 * faster side's truth at the SLOWER side's contact (measured: one such whoosh read -708 ms against a correctly placed beat). A cue id
 * with no side (an older dump) keeps the G2 rule. Self-tested, mutant SW1.
 *
 * STRAY SWINGS (WI-5b fix round 3, verifier MAJOR). The swell split (onsetTaps.ts) can post TWO swings for one cue: an on-time quiet
 * lobe and a louder copy 70-100 ms later (H1 / H4 in onsetTaps.test.ts). The first takes the cue (and reads on time); the second, the
 * sound a player actually hears, was never judged. Every swing-tap event that no cue claims and whose peak lies inside an exchange
 * window [begin - 300, begin + window + 400] is a STRAY SWING, reported in `stray` and failed by fixed mode exactly like a stray impact
 * onset (judgeFixed). Measured before the rule: 418/418 and 310/310 swing events attributed on the two round-2 runs (0 orphans), so
 * the shipped synth whooshes, grabs and quick flicks do not split. Self-tested (SS3), mutants SW5, SW6.
 */
export function swingAnalysis(exchanges, allCues, swings) {
  const rows = [];
  const cues = liveCues(allCues);
  const swingCues = cues.filter((c) => c.kind === 'swing' && !String(c.cueId).startsWith('cal-') && c.ctxStart !== null && c.via !== 'none' && (c.disposition === 'schedule' || c.disposition === 'late-play'));
  const used = new Set();
  for (const rec of exchanges) {
    const t = exchangeTruth(rec);
    const c0 = t.beats.find((b) => b.kind === 'contact' && b.index === 0) ?? t.beats.find((b) => b.kind === 'clash');
    if (!c0 || c0.truthPerf === null) continue;
    const c0rMs = Math.min(...rec.clips.map((c) => (c.contactsClipMs[0] ?? Infinity) / CLIP_RATE));
    for (const cue of swingCues.filter((c) => c.intendedPerf >= rec.beginPerf - 300 && c.intendedPerf <= rec.beginPerf + rec.windowMs + 400)) {
      let k = -1;
      for (let j = 0; j < swings.length; j += 1) {
        if (used.has(j)) continue;
        const d = (swings[j].onsetCtxS - cue.ctxStart) * 1000;
        if (d < -6 || d > 60) continue;
        k = j;
        break;
      }
      if (k < 0 || swings[k].peakPerf === null) continue;
      used.add(k);
      const anchorTruth = Math.min(...Object.values(t.anchors).filter((x) => x !== null && x !== undefined), Infinity);
      let truth;
      if (rec.path === 'clipClash') {
        const side = /^swing-(p[12])\b/.exec(String(cue.cueId))?.[1] ?? null;
        const clip = side ? rec.clips.find((c) => c.side === side) : null;
        const own = clip ? frameTruth(clip.frames, (clip.contactsClipMs[0] ?? 0) / 1000, truthLimit(rec)) : null;
        truth = own && own.framePerf !== null ? Math.max(own.anchorPerf ?? -Infinity, Math.min(own.framePerf, c0.truthPerf) - WHOOSH_LEAD_MS) : c0.truthPerf - WHOOSH_LEAD_MS;
      } else truth = Math.max(Number.isFinite(anchorTruth) ? anchorTruth : -Infinity, c0.truthPerf - WHOOSH_LEAD_MS);
      rows.push({ exchangeId: rec.id, cueId: cue.cueId, via: cue.via, source: c0.source, c0rMs: Number.isFinite(c0rMs) ? c0rMs : null, err: swings[k].peakPerf - truth });
    }
  }
  const stray = [];
  swings.forEach((sw, j) => {
    if (used.has(j)) return;
    const p = sw.peakPerf ?? sw.onsetPerf;
    if (p === null || p === undefined) return;
    const rec = exchanges.find((r) => p >= r.beginPerf - 300 && p <= r.beginPerf + r.windowMs + 400);
    if (rec) stray.push({ exchangeId: rec.id, peakPerf: p, peak: sw.peak ?? null });
  });
  return { rows, stray };
}
export const swingRows = (exchanges, allCues, swings) => swingAnalysis(exchanges, allCues, swings).rows;

/**
 * The TRUTH of the beat a veto (or a move) names, from the exchange's rVFC frames (WI-5b-R4: every beat id, not only the probe beats):
 *   contact-<k>, clash   the probe beat's own truth (exchangeTruth; rVFC, or the beat itself when clamped)
 *   parry                a CSS parry probe beat's own truth; on a clip block-counter, contact 0's truth - BLOCK_TINK_MS (rvfc-90)
 *   swing                max(anchor, contact-0 truth - WHOOSH_LEAD_MS)                   (G2 / N1, as swingAnalysis)
 *   swing-p1 / swing-p2  max(anchor_k, min(own contact frame_k, clash truth) - WHOOSH_LEAD_MS)   (A5, as swingAnalysis)
 *   exert                max(anchor, contact-0 truth - EXERT_LEAD_MS)                    (A5)
 *   start                the anchor (first presented frame)
 *   koCall               the final contact's truth + hitstop + KO_CALL_DELAY_MS        (A5)
 * Returns { truthPerf: null } when the frames needed were never shown (the caller counts that, never passes it silently).
 */
export function beatTruth(rec, t, beatId) {
  const find = (kind, index = 0) => t.beats.find((b) => b.kind === kind && (kind !== 'contact' || b.index === index)) ?? null;
  const truthOf = (b) => (b && b.truthPerf !== null && (isRvfc(b.source) || b.source === 'clamped-beat') ? b.truthPerf : null);
  const anchors = Object.values(t.anchors).filter((x) => x !== null && x !== undefined);
  const anchor = anchors.length ? Math.min(...anchors) : null;
  const c0 = find('contact', 0) ?? find('clash');
  const c0t = truthOf(c0);
  const m = /^contact-(\d+)$/.exec(beatId);
  if (m) {
    const b = find('contact', Number(m[1]));
    return { beat: b, truthPerf: truthOf(b), source: b ? b.source : 'no-beat' };
  }
  if (beatId === 'clash') {
    const b = find('clash');
    return { beat: b, truthPerf: truthOf(b), source: b ? b.source : 'no-beat' };
  }
  if (beatId === 'parry') {
    const b = find('parry');
    if (b) return { beat: b, truthPerf: b.truthPerf, source: b.source };
    return { beat: null, truthPerf: c0t === null ? null : c0t - BLOCK_TINK_MS, source: 'rvfc-90' };
  }
  if (beatId === 'start') return { beat: null, truthPerf: anchor, source: 'anchor' };
  if (beatId === 'exert') return { beat: null, truthPerf: c0t === null ? null : Math.max(anchor ?? -Infinity, c0t - EXERT_LEAD_MS), source: 'derived' };
  if (beatId === 'swing') return { beat: null, truthPerf: c0t === null ? null : Math.max(anchor ?? -Infinity, c0t - WHOOSH_LEAD_MS), source: 'derived' };
  const sw = /^swing-(p[12])$/.exec(beatId);
  if (sw) {
    const clip = rec.clips.find((c) => c.side === sw[1]);
    const own = clip ? frameTruth(clip.frames, (clip.contactsClipMs[0] ?? 0) / 1000, truthLimit(rec)) : null;
    if (!own || own.framePerf === null || c0t === null) return { beat: null, truthPerf: null, source: 'derived' };
    return { beat: null, truthPerf: Math.max(own.anchorPerf ?? -Infinity, Math.min(own.framePerf, c0t) - WHOOSH_LEAD_MS), source: 'derived' };
  }
  if (beatId === 'koCall') {
    const contacts = t.beats.filter((b) => b.kind === 'contact');
    const fin = contacts.find((b) => b.final) ?? contacts[contacts.length - 1] ?? null;
    const ft = truthOf(fin);
    return { beat: null, truthPerf: ft === null ? null : ft + rec.hitstopMs + KO_CALL_DELAY_MS, source: 'derived' };
  }
  return { beat: null, truthPerf: null, source: 'unknown' };
}

/**
 * VETOED RE-COMMITS per exchange (see VETO_DRIFT_MAX_MS): one row per `veto:` mark, joined to the beat it names and to that beat's
 * truth (beatTruth). The KEPT time is the mark's perf (round 4 marks, which carry a reason) or, for an older mark, the probe beat's
 * dispatch. `offMs` = truth - kept time; null when the truth (or the kept time) cannot be derived: such rows are counted as `noTruth`
 * and bounded by the gate (VETO_NO_TRUTH_MAX_SHARE), never passed silently. A `veto:` mark that does not parse is listed in
 * `unparsed` and fails the gate. `reported` = whether the exchange carries the `vetoes:<n>` summary mark at all.
 */
export function vetoRows(exchanges) {
  const rows = [];
  const unparsed = [];
  let reported = 0;
  let unreported = 0;
  for (const rec of exchanges) {
    const marks = Array.isArray(rec.marks) ? rec.marks : [];
    if (marks.some((m) => /^vetoes:\d+$/.test(String(m[0])))) reported += 1;
    else unreported += 1;
    const t = exchangeTruth(rec);
    for (const m of marks) {
      const label = String(m[0]);
      if (!label.startsWith('veto:')) continue;
      const hit = VETO_MARK_RE.exec(label);
      if (!hit) {
        unparsed.push({ exchangeId: rec.id, label });
        continue;
      }
      const beatId = hit[1];
      const reason = hit[3] ?? null;
      const truth = beatTruth(rec, t, beatId);
      const kept = reason !== null && typeof m[2] === 'number' ? m[2] : truth.beat ? truth.beat.firedPerf : null;
      const offMs = truth.truthPerf !== null && kept !== null && kept !== undefined ? truth.truthPerf - kept : null;
      const cls = /^swing(-p[12])?$/.test(beatId) ? 'swing' : 'frame';
      rows.push({ exchangeId: rec.id, path: rec.path, beatId, cls, deltaMs: Number(hit[2]), reason, keptPerf: kept ?? null, firedPerf: truth.beat ? truth.beat.firedPerf : null, truthPerf: truth.truthPerf, truthSource: truth.source, offMs });
    }
  }
  // WI-5b-R5: a reverse move a consumer could not follow (`revertfail:<n>` per exchange, n > 0 only) is counted like a chord split
  const revertFailures = exchanges.reduce((sum, rec) => sum + (Array.isArray(rec.marks) ? rec.marks : []).reduce((a, m) => {
    const hit = /^revertfail:(\d+)$/.exec(String(m[0]));
    return a + (hit ? Number(hit[1]) : 0);
  }, 0), 0);
  return { rows, unparsed, reported, unreported, noTruth: rows.filter((r) => r.offMs === null).length, revertFailures };
}

/**
 * The veto gate (fixed mode): the instrument reported on every exchange, every `veto:` mark parsed, the vetoes whose truth could not
 * be derived stay within VETO_NO_TRUTH_MAX_SHARE, and:
 *   FRAME beats (contact-<k>, clash, parry: the beat IS a video frame): no vetoed beat ended more than VETO_DRIFT_MAX_MS from its truth
 *     (round 3's rule, unchanged);
 *   DERIVED beats (start, exert, swing, swing-p1/p2, koCall: a lead or lag from a contact; never judged before round 4, round 3 dropped
 *     their marks): judged as their own stratum against the A5 truth with the spec's swing target (G2 / WI-5: |median| <= 25, p95 <= 40,
 *     FIXED.swingMedian / swingP95). Their truth inherits the contact frame's presentation, including a dropped frame right at the
 *     contact (measured: two dropped frames before a contact put its truth 41 ms after the clock's own time), which a whoosh that
 *     started ~100 ms before cannot follow; that is the same tolerance the swing rows of the audio run are held to.
 */
export function judgeVetoes(v) {
  if (!v) return { ok: false, detail: 'veto report not supplied' };
  if (!Array.isArray(v.unparsed)) return { ok: false, detail: 'the veto report has no `unparsed` list (an analysis that does not check every mark is not a pass)' };
  const off = v.rows.filter((r) => r.cls !== 'swing' && r.offMs !== null && Math.abs(r.offMs) > VETO_DRIFT_MAX_MS);
  const derived = absStats(v.rows.filter((r) => r.cls === 'swing' && r.offMs !== null).map((r) => r.offMs));
  const derivedOk = derived.n === 0 || (derived.median <= FIXED.swingMedian && derived.p95 <= FIXED.swingP95 && derived.max <= VETO_SWING_MAX_MS);
  const reverseOk = (v.revertFailures ?? 0) === 0;
  const noTruth = v.rows.filter((r) => r.offMs === null);
  const noTruthMax = Math.floor(VETO_NO_TRUTH_MAX_SHARE * v.rows.length);
  const ok = v.unreported === 0 && v.reported > 0 && v.unparsed.length === 0 && off.length === 0 && derivedOk && reverseOk && noTruth.length <= noTruthMax;
  const deltas = v.rows.map((r) => `${r.beatId} ${r.deltaMs > 0 ? '+' : ''}${r.deltaMs}${r.reason ? ` ${r.reason}` : ''} (off ${r.offMs === null ? 'n/a' : r1(r.offMs)})`);
  return {
    ok,
    detail: `${v.rows.length} veto(es)${deltas.length ? `: ${deltas.slice(0, 8).join(', ')}${deltas.length > 8 ? ', ...' : ''}` : ''}; frame-rule beats (contact, clash, parry, start, exert, koCall): ${off.length} ended > ${VETO_DRIFT_MAX_MS} ms from their truth; swings (|median| <= ${FIXED.swingMedian}, p95 <= ${FIXED.swingP95}, max <= ${VETO_SWING_MAX_MS}): ${derived.n ? `|median| ${r1(derived.median)}, p95 ${r1(derived.p95)}, max ${r1(derived.max)}, n=${derived.n}` : 'none'}${derivedOk ? '' : ' FAILS'}; failed reverse moves ${v.revertFailures ?? 0}${reverseOk ? '' : ' FAILS'}; ${noTruth.length} with no derivable truth (bound ${noTruthMax} = floor(${VETO_NO_TRUTH_MAX_SHARE} x ${v.rows.length}))${noTruth.length ? `: ${noTruth.slice(0, 4).map((r) => `${r.beatId} ex ${r.exchangeId}`).join(', ')}` : ''}; ${v.unparsed.length} unparseable veto mark(s)${v.unparsed.length ? `: ${v.unparsed.slice(0, 4).map((u) => u.label).join(', ')}` : ''}; veto report on ${v.reported} exchanges${v.unreported ? `, ABSENT on ${v.unreported} (an instrument that does not report vetoes is not a pass)` : ''}`,
  };
}

/**
 * WI-5b-R6 (ruling 2): HELD exchanges. A clip that presented no frame by its anchor deadline HOLDS the exchange's beats (the conductor
 * no longer runs them on the nominal timeline); the FE marks every held beat `held:<beatId>:<ms>` and every exchange
 * `heldExpired:<n>` (n = beats that ran SILENT because the hold expired; 0 included, so "none" differs from "not reported").
 * A held beat is measured against its OWN truth like any beat (its sound is in the strata of the audio run; here its FIRE time against
 * its frame: the frame rule, VETO_DRIFT_MAX_MS). An EXPIRED hold is never on time: any n > 0 fails the gate.
 */
export const HELD_MARK_RE = /^held:([A-Za-z0-9-]+):(-?\d+)$/;
export const HELD_EXPIRED_RE = /^heldExpired:(\d+)$/;
/**
 * WI-5c ruling 1 (sound never leads the picture; ruling 2: no stall allowance): the FE marks every beat the conductor silenced because its
 * picture is later than its sound could follow `lead:<beatId>:silenced`, or whose source was already sounding when that became known
 * `lead:<beatId>:started` (not cut: it was heard ahead of its picture), and every exchange `leads:<n>` (0 included). The hold gate fails
 * ANY lead (a silenced beat is never on time either, like an expired hold), an exchange without the count, a mark that does not parse,
 * and a count that disagrees with the marks.
 */
export const LEAD_MARK_RE = /^lead:([A-Za-z0-9-]+):(silenced|started)$/;
export const LEADS_COUNT_RE = /^leads:(\d+)$/;
export function holdRows(exchanges) {
  const rows = [];
  const unparsed = [];
  let reported = 0;
  let unreported = 0;
  let expired = 0;
  const expiredIn = [];
  const leads = [];
  let leadReported = 0;
  let leadUnreported = 0;
  for (const rec of exchanges) {
    const marks = Array.isArray(rec.marks) ? rec.marks : [];
    const ex = marks.map((m) => HELD_EXPIRED_RE.exec(String(m[0]))).filter(Boolean);
    if (ex.length) {
      reported += 1;
      const n = ex.reduce((a, h) => a + Number(h[1]), 0);
      expired += n;
      if (n > 0) expiredIn.push(rec.id);
    } else unreported += 1;
    const lc = marks.map((m) => LEADS_COUNT_RE.exec(String(m[0]))).filter(Boolean);
    let leadMarks = 0;
    for (const m of marks) {
      const label = String(m[0]);
      if (!label.startsWith('lead:')) continue;
      leadMarks += 1;
      const hit = LEAD_MARK_RE.exec(label);
      if (!hit) {
        unparsed.push({ exchangeId: rec.id, label });
        continue;
      }
      leads.push({ exchangeId: rec.id, beatId: hit[1], started: hit[2] === 'started', atPerf: typeof m[2] === 'number' ? m[2] : null });
    }
    if (lc.length) {
      leadReported += 1;
      const n = lc.reduce((a, h) => a + Number(h[1]), 0);
      if (n !== leadMarks) unparsed.push({ exchangeId: rec.id, label: `leads:${n} with ${leadMarks} lead mark(s)` });
    } else leadUnreported += 1;
    const t = exchangeTruth(rec);
    for (const m of marks) {
      const label = String(m[0]);
      if (!label.startsWith('held:')) continue;
      const hit = HELD_MARK_RE.exec(label);
      if (!hit) {
        unparsed.push({ exchangeId: rec.id, label });
        continue;
      }
      const beatId = hit[1];
      if (!/^contact-\d+$/.test(beatId) && beatId !== 'clash') continue; // the frame beats; the derived ones follow them
      const truth = beatTruth(rec, t, beatId);
      const fired = truth.beat && typeof truth.beat.firedPerf === 'number' ? truth.beat.firedPerf : null;
      const offMs = truth.truthPerf !== null && fired !== null ? fired - truth.truthPerf : null;
      rows.push({ exchangeId: rec.id, path: rec.path, beatId, heldMs: Number(hit[2]), firedPerf: fired, truthPerf: truth.truthPerf, truthSource: truth.source, offMs });
    }
  }
  return { rows, unparsed, reported, unreported, expired, expiredIn, leads, leadReported, leadUnreported };
}

/** The hold gate (fixed mode): reported on every exchange, every mark parsed, NO expired hold, every held frame beat with a truth fired
 *  within VETO_DRIFT_MAX_MS of its frame, and held beats without a derivable truth bounded like the vetoes (VETO_NO_TRUTH_MAX_SHARE). */
export function judgeHolds(h) {
  if (!h || !Array.isArray(h.rows) || !Array.isArray(h.unparsed)) return { ok: false, detail: 'hold report not supplied (a run without the heldExpired marks is not a pass)' };
  const off = h.rows.filter((r) => r.offMs !== null && Math.abs(r.offMs) > VETO_DRIFT_MAX_MS);
  const noTruth = h.rows.filter((r) => r.offMs === null);
  const noTruthMax = Math.floor(VETO_NO_TRUTH_MAX_SHARE * h.rows.length);
  const a = absStats(h.rows.filter((r) => r.offMs !== null).map((r) => r.offMs));
  const truthBounded = noTruth.length <= noTruthMax;
  // WI-5c: a hold report without the lead fields (an old instrument) is not a pass: absent counts as unreported on every exchange
  const leads = Array.isArray(h.leads) ? h.leads : [];
  const leadUnreported = Array.isArray(h.leads) ? (h.leadUnreported ?? 0) : Math.max(1, h.reported + h.unreported);
  const leadOk = leads.length === 0 && leadUnreported === 0;
  const started = leads.filter((l) => l.started);
  const ok = h.reported > 0 && h.unreported === 0 && h.unparsed.length === 0 && h.expired === 0 && off.length === 0 && truthBounded && leadOk;
  const leadDetail = `; sound never leads the picture (WI-5c): ${leads.length} lead beat(s)${leads.length ? ` (${started.length} heard ahead of their picture, ${leads.length - started.length} silenced) on exchange(s) ${[...new Set(leads.map((l) => l.exchangeId))].slice(0, 6).join(', ')}: ${leads.slice(0, 6).map((l) => `${l.beatId} ${l.started ? 'started' : 'silenced'}`).join(', ')} FAILS` : ''}, lead report on ${h.leadReported ?? 0} exchanges${leadUnreported ? `, ABSENT on ${leadUnreported} (not a pass)` : ''}`;
  return {
    ok,
    detail: `${h.rows.length} held frame beat(s) on ${new Set(h.rows.map((r) => r.exchangeId)).size} exchange(s)${a.n ? ` (|fired - frame| median ${r1(a.median)}, max ${r1(a.max)}; held ms max ${Math.max(...h.rows.map((r) => r.heldMs))})` : ''}; ${off.length} fired > ${VETO_DRIFT_MAX_MS} ms from their frame; EXPIRED (silent) beats ${h.expired}${h.expired ? ` on exchange(s) ${h.expiredIn.slice(0, 6).join(', ')} FAILS (an expired hold is never on time)` : ''}; ${noTruth.length} with no derivable truth (bound ${noTruthMax}); ${h.unparsed.length} unparseable held mark(s); hold report on ${h.reported} exchanges${h.unreported ? `, ABSENT on ${h.unreported} (not a pass)` : ''}${leadDetail}`,
  };
}

/**
 * The refinement's moves (cause `refine`), each judged at its bound time against its beat's truth: errBefore = (new time - delta) -
 * truth, errAfter = new time - truth. Only beats with rVFC truth are judged (contact-<k>, clash); every `moved:` mark must parse.
 */
export function refineRows(exchanges) {
  const rows = [];
  const unparsed = [];
  let reported = 0;
  for (const rec of exchanges) {
    const marks = Array.isArray(rec.marks) ? rec.marks : [];
    if (marks.some((m) => /^vetoes:\d+$/.test(String(m[0])))) reported += 1;
    const t = exchangeTruth(rec);
    for (const m of marks) {
      const label = String(m[0]);
      if (!label.startsWith('moved:')) continue;
      const hit = MOVED_MARK_RE.exec(label);
      if (!hit) {
        unparsed.push({ exchangeId: rec.id, label });
        continue;
      }
      if (hit[2] !== 'refine') continue;
      const beatId = hit[1];
      if (!/^contact-\d+$/.test(beatId) && beatId !== 'clash') continue; // the pre-contact beats follow contact 0 (not the estimate itself)
      const truth = beatTruth(rec, t, beatId);
      if (truth.truthPerf === null || !isRvfc(truth.source) || typeof m[2] !== 'number') continue;
      const delta = Number(hit[3]);
      const errAfter = m[2] - truth.truthPerf;
      const errBefore = errAfter - delta;
      rows.push({ exchangeId: rec.id, path: rec.path, beatId, deltaMs: delta, errBefore, errAfter });
    }
  }
  return { rows, unparsed, reported };
}

/** The refinement-direction gate (ruling WI-5b-R4). See REFINE_MIN_N. */
export function judgeRefines(r) {
  if (!r || !Array.isArray(r.rows) || !Array.isArray(r.unparsed)) return { ok: false, detail: 'refinement report not supplied' };
  const toward = r.rows.filter((x) => Math.abs(x.errAfter) < Math.abs(x.errBefore) - 0.5).length;
  const away = r.rows.filter((x) => Math.abs(x.errAfter) > Math.abs(x.errBefore) + 0.5).length;
  const before = median(r.rows.map((x) => Math.abs(x.errBefore)));
  const after = median(r.rows.map((x) => Math.abs(x.errAfter)));
  // A run whose first anchors needed little correction makes few moves (measured: 117 in one visual run, 6 in the next, on the same
  // code). The DIRECTION is judged (PASS or FAIL) only on >= REFINE_MIN_N moves. Fewer moves are NOT a pass of the direction: they are
  // reported as not judged (`judged: false`, an INFO line), unless they already lean the wrong way (more away than toward, or a larger
  // median |error| after), which FAILS at any n. An unparseable move mark FAILS at any n.
  const enough = r.rows.length >= REFINE_MIN_N;
  const leansWrong = away > toward || (r.rows.length > 0 && !(after !== null && before !== null && after <= before));
  const by = (k) => r.rows.filter((x) => (k === 'clash' ? x.beatId === 'clash' : k === 'i0' ? x.beatId === 'contact-0' : /^contact-[1-9]/.test(x.beatId)));
  // WI-5b-R7 (second opinion MED4): the i >= 1 refinement (its own estimator: the post-resume frames) is gated ON ITS OWN once it has
  // >= REFINE_MIN_N moves, so a pooled majority from contact 0 cannot hide an i >= 1 estimator that moves beats away from their frames
  const i1 = by('i>=1');
  const i1Toward = i1.filter((x) => Math.abs(x.errAfter) < Math.abs(x.errBefore) - 0.5).length;
  const i1Away = i1.filter((x) => Math.abs(x.errAfter) > Math.abs(x.errBefore) + 0.5).length;
  const i1Before = median(i1.map((x) => Math.abs(x.errBefore)));
  const i1After = median(i1.map((x) => Math.abs(x.errAfter)));
  const i1Judged = i1.length >= REFINE_MIN_N;
  const i1Ok = !i1Judged || (i1Toward > i1Away && i1After !== null && i1Before !== null && i1After <= i1Before);
  const ok = r.unparsed.length === 0 && i1Ok && (enough ? toward > away && after !== null && before !== null && after <= before : !leansWrong);
  const judged = enough || !ok;
  const part = (k) => { const xs = by(k); return `${k} n=${xs.length} toward ${xs.filter((x) => Math.abs(x.errAfter) < Math.abs(x.errBefore) - 0.5).length} away ${xs.filter((x) => Math.abs(x.errAfter) > Math.abs(x.errBefore) + 0.5).length}`; };
  return {
    ok,
    judged,
    toward,
    away,
    detail: `${judged ? '' : `NOT JUDGED (${r.rows.length} < ${REFINE_MIN_N} moves, none leaning the wrong way; the direction is not proven by this run): `}${r.rows.length} refinement moves judged at their bound time (need >= ${REFINE_MIN_N}): toward the truth ${toward}, away ${away}; median |error| before ${r1(before)} -> after ${r1(after)} ms; ${part('i0')}, ${part('i>=1')}, ${part('clash')}; i>=1 on its own: ${i1Judged ? `JUDGED (n=${i1.length} >= ${REFINE_MIN_N}): toward ${i1Toward} away ${i1Away}, median |error| ${r1(i1Before)} -> ${r1(i1After)}${i1Ok ? '' : ' FAILS'}` : `not judged alone (n=${i1.length} < ${REFINE_MIN_N})`}; ${r.unparsed.length} unparseable move mark(s)`,
  };
}

// ---------------------------------------------------------------------------------------------------
// LIVENESS

/** Exchange-level liveness (visible beats that fired). Baseline mode: the current code is silent at i >= 1 by design. */
export function liveness(exchanges) {
  let contacts = 0;
  let contactsI1 = 0;
  let clashes = 0;
  let koFinals = 0;
  let parries = 0;
  let reduced = 0;
  for (const rec of exchanges) {
    if (rec.path === 'reduced') {
      reduced += 1;
      continue; // reduced beats never fire: they are not "visible contacts"
    }
    for (const b of rec.beats) {
      if (b.firedPerf === null) continue;
      if (b.kind === 'clash') clashes += 1;
      if (b.kind === 'contact') {
        contacts += 1;
        if (b.index >= 1) contactsI1 += 1;
        if (b.final && rec.roundEnding) koFinals += 1;
      }
    }
    if (rec.outcomeKind === 'hit' && rec.move === 'block' && !(rec.path === 'clipHit' && rec.clips[0]?.state === 'special')) parries += 1;
  }
  return { contacts, contactsI1, clashes, koFinals, parries, reduced };
}

export const LIVENESS_MIN = Object.freeze({ contacts: 30, contactsI1: 5, clashes: 2, koFinals: 1, parries: 1, reduced: 1 });
export const MEASURED_MIN = Object.freeze({ ...LIVENESS_MIN, measuredPairs: MIN_MEASURED_PAIRS });

export function livenessFailures(l, min = LIVENESS_MIN) {
  return Object.keys(min).filter((k) => !(l[k] >= min[k])).map((k) => `${k}=${l[k]} (< ${min[k]})`);
}

/** Liveness counted on MEASURED pairs only: rows with rVFC truth AND an attributed onset (reduced rows: nominal truth). */
/**
 * A CHORD COUNTS ONCE (WI-5b fix round): a KO final's impact row and KO row rest on ONE onset. The KO stratum keeps it; the contact row
 * resting on the same onset leaves the statistics (it is not dropped as a beat: presence was judged per slot). measuredPairs counts
 * distinct onsets. Rows without an onset tag (older dumps) are kept as they were.
 */
export function countChordsOnce(rows) {
  const koOnsets = new Set(rows.filter((r) => r.slot === 'ko' && typeof r.onsetCtxS === 'number').map((r) => `${r.exchangeId}|${r.onsetCtxS}`));
  return rows.filter((r) => !(r.slot === 'contact' && typeof r.onsetCtxS === 'number' && koOnsets.has(`${r.exchangeId}|${r.onsetCtxS}`)));
}
const distinctOnsets = (rs) => new Set(rs.map((x, k) => (typeof x.onsetCtxS === 'number' ? `${x.exchangeId}|${x.onsetCtxS}` : `row${k}`))).size;

export function livenessMeasured(rows) {
  const r = rows.filter((x) => isRvfc(x.source));
  return {
    contacts: r.filter((x) => x.slot === 'contact').length,
    contactsI1: r.filter((x) => x.slot === 'contact' && x.i >= 1).length,
    clashes: r.filter((x) => x.slot === 'clash').length,
    koFinals: r.filter((x) => x.slot === 'ko').length,
    parries: r.filter((x) => x.slot === 'parry').length,
    reduced: rows.filter((x) => x.path === 'reduced').length,
    measuredPairs: distinctOnsets(r),
  };
}

/** Swing liveness (N6), required from WI-5 on: >= 15 measured swings, >= 1 with c0r < 150 ms. */
export function swingLiveness(swingRowList, viaFilter = 'any') {
  const rows = swingRowList.filter((r) => isRvfc(r.source) && (viaFilter === 'any' || r.via === viaFilter));
  return { measured: rows.length, short: rows.filter((r) => r.c0rMs !== null && r.c0rMs < FIXED.shortC0rMs).length };
}

// ---------------------------------------------------------------------------------------------------
// FIXED-MODE JUDGEMENT (WI-5 criteria), on rVFC-truth rows only, per stratum.

export function stratumOf(r) {
  if (r.path === 'reduced') return 'reduced';
  if (r.slot === 'clash') return 'clash';
  if (r.slot === 'parry') return 'parry';
  if (r.slot === 'ko') return 'KO final';
  if (r.path === 'clipHit' && r.slot === 'contact') return 'clipHit contact';
  return 'other';
}
export const STRATA = Object.freeze(['clipHit contact', 'KO final', 'clash', 'parry', 'reduced']);

/**
 * input: { rows, missingCue, missingOnset, share (clipTruthShare), swingRows, swingVia, stray }.
 * Dispatch / css / clamped rows are counted and reported, never judged for ERROR: they cannot rescue a failing stratum.
 * They are, however, judged for PRESENCE: every demanded beat (any truth source) needs a cue and an onset.
 * stray: { total, inExchanges: [{ exchangeId, n }], outside, reattackOnly, tagged, swingTotal? } summed over the run-A sessions
 * (swingTotal = stray SWING-tap events inside exchange windows, WI-5b fix round 3; a summary without it is an older driver: not a pass).
 * vetoes: the vetoRows() summary of the run (WI-5b fix round 3); omitted = not a pass (the instrument must report).
 * refines: the refineRows() summary of the run (WI-5b-R4); omitted = not a pass (the direction of the refinement must be shown live).
 */
export function judgeFixed({ rows, missingCue, missingOnset, share, swingRows: sw = [], swingVia = 'any', stray = null, vetoes = null, refines = null, chordSplits = null, holds = null }) {
  const checks = [];
  const add = (name, ok, detail, info = false) => checks.push({ name, ok, detail, info });
  add('rVFC truth share of clipHit contacts >= 80%', share.share >= RVFC_SHARE_MIN, `${(share.share * 100).toFixed(1)}% (${share.clipHit.rvfc} rVFC, ${share.clipHit.missing} missing-truth, ${share.clipHit.clamped} clamped)`);
  const cl = share.clash ?? { rvfc: 0, missing: 0, clamped: 0 };
  const clashShare = share.clashShare ?? (cl.rvfc + cl.missing ? cl.rvfc / (cl.rvfc + cl.missing) : 0);
  add(`rVFC truth share of clash beats >= ${CLASH_SHARE_MIN * 100}% (BOTH clips must show the contact frame)`, cl.rvfc + cl.missing > 0 && clashShare >= CLASH_SHARE_MIN,
    `${(clashShare * 100).toFixed(1)}% (${cl.rvfc} rVFC, ${cl.missing} missing-truth, ${cl.clamped} clamped)`);
  const clAll = cl.rvfc + cl.missing + cl.clamped;
  add(`clamped share of ALL clash beats <= ${CLASH_CLAMPED_MAX * 100}% (the rVFC share above excludes clamped beats from its denominator)`, clAll > 0 && cl.clamped / clAll <= CLASH_CLAMPED_MAX,
    `${cl.clamped}/${clAll} = ${clAll ? ((cl.clamped / clAll) * 100).toFixed(1) : 'n/a'}%`);
  const judged = countChordsOnce(rows.filter((r) => (isRvfc(r.source) || r.path === 'reduced') && stratumOf(r) !== 'other'));
  const notJudged = rows.length - judged.length;
  for (const name of STRATA) {
    const errs = judged.filter((r) => stratumOf(r) === name).map((r) => r.err);
    const a = absStats(errs);
    add(`stratum ${name}: n >= ${STRATUM_MIN_N} measured pairs`, errs.length >= STRATUM_MIN_N, `n=${errs.length}${errs.length ? '' : ' (a stratum with no rVFC-truth pairs is not a pass)'}`);
    if (!errs.length) continue;
    const ok = a.median <= FIXED.median && a.p95 <= FIXED.p95 && a.max <= FIXED.max;
    add(`stratum ${name}: |median| <= ${FIXED.median}, p95 <= ${FIXED.p95}, max <= ${FIXED.max} ms`, ok, `|median| ${r1(a.median)}, p95 ${r1(a.p95)}, max ${r1(a.max)}, n=${a.n}`);
  }
  const i1 = absStats(judged.filter((r) => r.slot === 'contact' && r.i >= 1).map((r) => r.err));
  add(`contacts at i >= 1: p95 <= ${FIXED.i1P95} ms`, i1.n > 0 && i1.p95 <= FIXED.i1P95, `p95 ${r1(i1.p95)}, n=${i1.n}`);
  const gone = [...missingCue, ...missingOnset].filter((m) => m.slot === 'contact' || m.slot === 'clash' || m.slot === 'ko' || m.slot === 'parry');
  const by = (f) => gone.filter(f).length;
  const bySource = {};
  for (const m of gone) bySource[m.source] = (bySource[m.source] ?? 0) + 1;
  add('no contact / clash / KO / parry beat lacks a cue or an onset, whatever its truth source (rVFC, missing-truth, clamped, css, nominal; i = 0, i >= 1, clash, tink alike)', gone.length === 0,
    `${gone.length} missing: i=0 ${by((m) => m.slot === 'contact' && m.i === 0)}, i>=1 ${by((m) => m.slot === 'contact' && m.i >= 1)}, clash ${by((m) => m.slot === 'clash')}, KO ${by((m) => m.slot === 'ko')}, parry ${by((m) => m.slot === 'parry')}; by source ${JSON.stringify(bySource)}`);
  const live = livenessMeasured(rows);
  const fails = livenessFailures(live, MEASURED_MIN);
  add('liveness counted on measured pairs (rVFC truth AND an attributed onset), incl. >= 60 pairs', fails.length === 0, fails.length ? fails.join(', ') : JSON.stringify(live));
  const strayN = stray ? stray.total : null;
  add('no stray onset and no attribution resting only on a re-attack, in any exchange (onset tags must be present)', !!stray && stray.tagged === true && stray.total === 0 && stray.reattackOnly === 0,
    stray ? `${stray.total} stray (${stray.inExchanges.length} exchanges carry one, ${stray.outside} outside every exchange), ${stray.reattackOnly} re-attack-only attributions dropped, onset tags ${stray.tagged ? 'present' : 'ABSENT (the dump predates WI-5a: not a pass)'}` : `not supplied (${strayN})`);
  const swingStray = stray && typeof stray.swingTotal === 'number' ? stray.swingTotal : null;
  add('no stray SWING: every swing-tap event inside an exchange window is claimed by a swing cue (a split whoosh\'s second lobe is a stray)', swingStray === 0,
    swingStray === null ? 'stray swings not counted (the driver predates fix round 3: not a pass)' : `${swingStray} stray swing(s)${swingStray && Array.isArray(stray.swingList) ? `: ${stray.swingList.slice(0, 6).map((s) => `exchange ${s.exchangeId} peak ${r1(s.peakPerf)}`).join(', ')}` : ''}`);
  const vj = judgeVetoes(vetoes);
  // WI-5b-R5: a chord the scheduler moved partly and could not put back (stats.chordSplits, summed over the run): must be 0, and reported
  add('no chord split (scheduler.recommitChord could always put a failed chord back)', chordSplits === 0, chordSplits === null ? 'chordSplits not reported (a run without the counter is not a pass)' : `${chordSplits} chord split(s)`);
  add(`vetoed re-commits reported and parsed: no vetoed FRAME beat ended > ${VETO_DRIFT_MAX_MS} ms from its video truth, vetoed DERIVED beats (swing, exert, ...) within the swing target`, vj.ok, vj.detail);
  const rj = judgeRefines(refines);
  add(`the refinement moves beats TOWARD their rVFC truth (>= ${REFINE_MIN_N} moves, toward > away, median |error| not worse)`, rj.ok, rj.detail, !rj.judged);
  const hj = judgeHolds(holds);
  add(`held exchanges (WI-5b-R6): no hold EXPIRED (silent is never on time), every held frame beat within ${VETO_DRIFT_MAX_MS} ms of its frame, reported on every exchange; and no LEAD (WI-5c ruling 1: no beat silenced or heard ahead of its picture, reported on every exchange)`, hj.ok, hj.detail);
  const sl = swingLiveness(sw, swingVia);
  add(`swing liveness (N6, required from WI-5): >= ${FIXED.swingMin} measured swings, >= ${FIXED.swingShortMin} with c0r < ${FIXED.shortC0rMs} ms`, sl.measured >= FIXED.swingMin && sl.short >= FIXED.swingShortMin, `${sl.measured} measured, ${sl.short} short`);
  const ss = absStats(sw.filter((r) => isRvfc(r.source) && (swingVia === 'any' || r.via === swingVia) && r.c0rMs !== null && r.c0rMs < FIXED.shortC0rMs).map((r) => r.err));
  add(`SHORT swings (c0r < ${FIXED.shortC0rMs} ms) as their own row: |median| <= ${FIXED.swingMedian}, p95 <= ${FIXED.swingP95} ms`, ss.n >= FIXED.swingShortMin && ss.median <= FIXED.swingMedian && ss.p95 <= FIXED.swingP95, `|median| ${r1(ss.median)}, p95 ${r1(ss.p95)}, max ${r1(ss.max)}, n=${ss.n}`);
  const se = absStats(sw.filter((r) => isRvfc(r.source) && (swingVia === 'any' || r.via === swingVia)).map((r) => r.err));
  add(`swing error vs contact truth: |median| <= ${FIXED.swingMedian}, p95 <= ${FIXED.swingP95} ms`, se.n > 0 && se.median <= FIXED.swingMedian && se.p95 <= FIXED.swingP95, `|median| ${r1(se.median)}, p95 ${r1(se.p95)}, n=${se.n}`);
  return { pass: checks.every((c) => c.ok), checks, notJudged };
}

// ---------------------------------------------------------------------------------------------------
// SELF TEST: known answers, so a wrong analysis cannot produce a plausible baseline or a flattering fixed-mode verdict.

export function selfTest() {
  const fails = [];
  const eq = (name, got, want, tol = 1e-9) => {
    if (!(Math.abs(got - want) <= tol)) fails.push(`${name}: got ${got}, want ${want}`);
  };
  const is = (name, cond, detail = '') => {
    if (!cond) fails.push(`${name}${detail ? `: ${detail}` : ''}`);
  };
  // a clip at 24 fps played at 2x: frame k is presented at anchor + media/2; the 100 ms hitstop after contact 0
  // (clip 0.5 s) delays every later frame by 100 ms.
  const anchor = 1000;
  const frames = [];
  for (let k = 0; k < 120; k += 1) {
    const media = k / 24;
    frames.push([media, anchor + (media * 1000) / CLIP_RATE + (media > 0.5 + 1e-9 ? 100 : 0), anchor + media * 500]);
  }
  const rec = {
    id: 1, path: 'clipHit', outcomeKind: 'hit', move: 'throw', roundEnding: false, hitstopMs: 100, windowMs: 2000, beginPerf: 900, shield: false,
    clips: [{ side: 'p1', fighterId: 'x', state: 'attack_throw', take: 0, url: 'u', contactsClipMs: [500, 2000], frames }],
    beats: [
      { index: 0, kind: 'contact', nominalMs: 250, final: false, clamped: false, firedPerf: 900 + 250, rafPerf: 900 + 262 },
      { index: 1, kind: 'contact', nominalMs: 1000, final: true, clamped: false, firedPerf: 900 + 1000, rafPerf: 900 + 1012 },
    ],
  };
  const rows = visualRows([rec]);
  eq('visual rows', rows.length, 2);
  const diff = differencedDrift(rows);
  eq('differenced drift is the hitstop', diff.length === 1 ? diff[0].diff : NaN, 100, 1e-6);
  eq('L0 is read as anchor - begin', rows[0].anchorLatency, 100, 1e-6);
  eq('drift_0 is L0 (the timer has no hitstop yet)', rows[0].drift, 100, 1e-6);

  // ---- truth model: dispatch is allowed ONLY for clamped beats ----
  const noFrames = { ...rec, id: 3, clips: [{ ...rec.clips[0], frames: [] }] };
  const tNo = exchangeTruth(noFrames);
  is('unclamped beat with no contact frame is missing-truth', tNo.beats.every((b) => b.source === 'missing-truth' && b.truthPerf === null), JSON.stringify(tNo.beats.map((b) => b.source)));
  const clampedRec = { ...noFrames, beats: noFrames.beats.map((b) => ({ ...b, clamped: true })) };
  is('a clamped beat uses the beat itself', exchangeTruth(clampedRec).beats.every((b) => b.source === 'clamped-beat' && b.truthPerf === b.firedPerf));
  // ---- WI-5c-R2 ruling 2 (exchange 4010): the clamp decision is the conductor's LOGGED flag, at the window edge ----
  // A clipHit whose contact (clip 3720 ms = 1860 ms at the 2x clip rate) sits exactly at the window's latest freeze start, window 2000, hitstop
  // 100, tail 40 -> edge = beginPerf + 1860. The clip runs slow there: the contact frame is presented 10 ms AFTER the edge. The beat fires at
  // edge - 1 / edge / edge + 1 ms (the ~1 ms anchor noise), with the logged flag held fixed: the verdict must follow the FLAG at all three.
  const EDGE0 = 900;
  const edgePerf = EDGE0 + 2000 - 100 - 40;
  const edgeRec = (clampedFlag, dMs) => ({
    id: 4010, path: 'clipHit', outcomeKind: 'block', move: 'block', roundEnding: false, hitstopMs: 100, windowMs: 2000, beginPerf: EDGE0, shield: false,
    clips: [{ side: 'p1', fighterId: 'x', state: 'attack_throw', take: 0, url: 'u', contactsClipMs: [3720], frames: [[0, EDGE0 + 100, EDGE0 + 100], [3.7, edgePerf, edgePerf], [3.72, edgePerf + 10, edgePerf + 10]] }],
    beats: [{ index: 0, kind: 'contact', nominalMs: 1860, final: true, clamped: clampedFlag, firedPerf: edgePerf + dMs, rafPerf: edgePerf + dMs + 8 }],
  });
  for (const d of [-1, 0, 1]) {
    const asClamped = exchangeTruth(edgeRec(true, d)).beats[0];
    is(`edge ${d >= 0 ? '+' : ''}${d} ms: a beat LOGGED clamped is judged by the clamp rule (the beat itself is the truth)`, asClamped.source === 'clamped-beat' && asClamped.truthPerf === edgePerf + d, JSON.stringify([asClamped.source, asClamped.truthPerf]));
    const asFrame = exchangeTruth(edgeRec(false, d)).beats[0];
    is(`edge ${d >= 0 ? '+' : ''}${d} ms: a beat LOGGED unclamped is judged against its contact FRAME, whatever its time against the edge`, asFrame.source === 'rvfc' && asFrame.truthPerf === edgePerf + 10, JSON.stringify([asFrame.source, asFrame.truthPerf]));
  }
  const cssRec = { ...rec, id: 4, path: 'cssStrike', clips: [] };
  is('a clip-less path uses the beat itself', exchangeTruth(cssRec).beats.every((b) => b.source === 'css-beat'));
  const audioNo = audioRows([noFrames], [{ cueId: 'k#1', kind: 'contact', intendedPerf: 900, ctxStart: 10, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule' }], [{ ctxS: 10.002, perf: 900.5 }]);
  is('a missing-truth beat produces NO audio row (no dispatch rescue)', audioNo.rows.length === 0 && audioNo.missingTruth.length === 2);
  is('clipTruthShare counts missing-truth against the share', clipTruthShare([rec, noFrames]).share === 0.5, String(clipTruthShare([rec, noFrames]).share));

  // ---- pairing: nearest cue by expected time, never positional ----
  const cue1 = (id, at, ctx) => ({ cueId: id, kind: 'contact', intendedPerf: at, ctxStart: ctx, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule', loggedPerf: at });
  const on = (ctx, perf) => ({ ctxS: ctx, perf, peak: 0.1 });
  // t=0 defect: one sound at 900, contact 0 truth 1250 -> error -349.5; contact 1 has no sound
  const a = audioRows([rec], [cue1('strike#1', 900, 10)], [on(10.002, 900.5)]);
  eq('audio rows', a.rows.length, 1);
  eq('t=0 defect error (truth = the frame at 1250)', a.rows[0].err, 900.5 - 1250, 1e-6);
  is('the lone cue serves contact 0', a.rows[0].i === 0);
  is('contact 1 is reported missing, at i=1', a.missingCue.filter((m) => m.slot === 'contact' && m.i === 1).length === 1);
  // a missing contact-0 cue: the only cue sits at contact 1 (truth 2100). It must NOT be shifted onto i=0.
  const b = audioRows([rec], [cue1('c1#1', 2100, 11)], [on(11.002, 2100.5)]);
  is('a cue at contact 1 serves contact 1', b.rows.length === 1 && b.rows[0].i === 1, JSON.stringify(b.rows.map((r) => r.i)));
  is('a missing contact-0 cue is reported missing at i=0, not shifted to i=1', b.missingCue.filter((m) => m.slot === 'contact' && m.i === 0).length === 1);
  // two cues: each beat takes its nearest; leftovers are unassigned
  const c2 = audioRows([rec], [cue1('c0', 1250, 12), cue1('c1', 2100, 13), cue1('extra', 1300, 14)], [on(12.002, 1250.5), on(13.002, 2100.5), on(14.002, 1300.5)]);
  is('two beats take their nearest cues', c2.rows.length === 2 && c2.rows.every((r) => Math.abs(r.err) < 1));
  is('a leftover cue is unassigned, not paired', c2.unassignedCues.length === 1 && c2.unassignedCues[0].cueId === 'extra');
  // a cue whose onset was not detected is a missing ONSET, with the beat it served
  const d = audioRows([rec], [cue1('c0', 1250, 12)], []);
  is('a served cue without an onset is a missing onset at i=0', d.missingOnset.length === 1 && d.missingOnset[0].i === 0 && d.rows.length === 0);

  // sign convention of the positive control: a +100 ms biased commit reads +100 on a known-truth cue
  const calB = calibrationErrors(
    [{ cueId: 'cal-block#1', family: 'block', counterCueId: 'cal-block-counter#1' }],
    [
      { cueId: 'cal-block#1', kind: 'parry', intendedPerf: 7000, ctxStart: 30, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule' },
      { cueId: 'cal-block-counter#1', kind: 'counter', intendedPerf: 7090, ctxStart: 30.09, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule' },
    ],
    [{ ctxS: 30.006, perf: 7006 }, { ctxS: 30.096, perf: 7096 }],
    [],
  );
  eq('block calibration: tink error', calB.blockParry[0] ? calB.blockParry[0].err : NaN, 6, 1e-9);
  eq('block calibration: smack error', calB.blockCounter[0] ? calB.blockCounter[0].err : NaN, 6, 1e-9);
  const calBmiss = calibrationErrors(
    [{ cueId: 'cal-block#1', family: 'block', counterCueId: 'cal-block-counter#1' }],
    [
      { cueId: 'cal-block#1', kind: 'parry', intendedPerf: 7000, ctxStart: 30, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule' },
      { cueId: 'cal-block-counter#1', kind: 'counter', intendedPerf: 7090, ctxStart: 30.09, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule' },
    ],
    [{ ctxS: 30.006, perf: 7006 }],
    [],
  );
  is('a smack the tap did not hear is not counted as heard', calBmiss.blockParry.length === 1 && calBmiss.blockCounter.length === 0 && calBmiss.blockCued === 1);
  const cal = calibrationErrors(
    [{ cueId: 'cal-impact#1', family: 'impact', intendedPerf: 5000 }],
    [{ cueId: 'cal-impact#1', kind: 'contact', intendedPerf: 5000, ctxStart: 20.1, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule', loggedPerf: 4750 }],
    [{ ctxS: 20.1015, perf: 5101.5, peak: 0.1 }],
    [],
  );
  eq('calibration error', cal.impact.length ? cal.impact[0].err : NaN, 101.5, 1e-9);
  const l = liveness([rec]);
  eq('liveness contacts', l.contacts, 2);
  eq('liveness i>=1', l.contactsI1, 1);
  const reducedRec = { ...rec, id: 2, path: 'reduced', clips: [], beats: [{ index: 0, kind: 'contact', nominalMs: 120, final: false, clamped: false, firedPerf: null, rafPerf: null }] };
  eq('reduced is counted and not a contact', liveness([reducedRec]).reduced, 1);
  eq('reduced truth is nominal', exchangeTruth(reducedRec).beats[0].truthPerf, 1020);

  // ---- the visual positive control: H passes, 2H fails, 0 fails, each by name ----
  const synthCtl = (P, ko = false) => {
    const H = ko ? 120 : 100;
    return Array.from({ length: 12 }, (_, n) => {
      const begin = 990 + n * 5000;
      const fr = [];
      for (let k = 0; k < 80; k += 1) {
        const media = k / 24;
        fr.push([media, begin + 10 + (media * 1000) / CLIP_RATE + (media > 0.5 + 1e-9 ? P : 0), begin + media * 500]);
      }
      return {
        id: n + 1, path: 'clipHit', roundEnding: ko, hitstopMs: H, windowMs: 2000, beginPerf: begin,
        clips: [{ side: 'p1', fighterId: 'x', state: 's', take: 0, contactsClipMs: [500], frames: fr }],
        beats: [{ index: 0, kind: 'contact', nominalMs: 250, final: true, clamped: false, firedPerf: begin + 250, rafPerf: begin + 262 }],
      };
    });
  };
  const okCtl = hitstopControl(synthCtl(100));
  is('control passes on a true H pause', okCtl.ok, JSON.stringify(okCtl.reasons));
  is('control passes on a true KO pause (H=120)', hitstopControl(synthCtl(120, true)).ok);
  const longCtl = hitstopControl(synthCtl(200));
  is('control FAILS on a 2H pause, by name pause-too-long', !longCtl.ok && longCtl.reasons.includes('pause-too-long'), JSON.stringify(longCtl.reasons));
  const zeroCtl = hitstopControl(synthCtl(0));
  is('control FAILS on no pause, by name pause-too-short', !zeroCtl.ok && zeroCtl.reasons.includes('pause-too-short'), JSON.stringify(zeroCtl.reasons));
  is('control FAILS with too few contacts', !hitstopControl(synthCtl(100).slice(0, 3)).ok);

  // ---- fixed-mode judgement: dispatch rows cannot rescue, a missing i=0 onset fails ----
  const cleanStray = () => ({ total: 0, inExchanges: [], outside: 0, reattackOnly: 0, tagged: true, swingTotal: 0, swingList: [] });
  const cleanVetoes = () => ({ rows: [], unparsed: [], reported: 12, unreported: 0 });
  const cleanHolds = () => ({ rows: [], unparsed: [], reported: 12, unreported: 0, expired: 0, expiredIn: [], leads: [], leadReported: 12, leadUnreported: 0 });
  const cleanRefines = () => ({ rows: Array.from({ length: 12 }, (_, k) => ({ exchangeId: 700 + k, beatId: k % 3 === 2 ? 'clash' : `contact-${k % 2}`, deltaMs: 10, errBefore: -14, errAfter: -4 })), unparsed: [], reported: 12 });
  const healthy = () => {
    const rs = [];
    let id = 0;
    const add = (n, o) => {
      for (let k = 0; k < n; k += 1) rs.push({ exchangeId: ++id, path: 'clipHit', slot: 'contact', i: 0, source: 'rvfc', err: k % 2 ? 4 : -4, ...o });
    };
    add(40, {});
    add(8, { i: 1 });
    add(12, { path: 'clipClash', slot: 'clash' });
    add(12, { slot: 'parry', source: 'rvfc-90' });
    add(12, { slot: 'ko' });
    add(12, { path: 'reduced', source: 'nominal' });
    const swing = Array.from({ length: 16 }, (_, k) => ({ source: 'rvfc', via: 'synth', c0rMs: k < 3 ? 120 : 600, err: k % 2 ? 5 : -5 }));
    return {
      rows: rs, missingCue: [], missingOnset: [],
      share: { share: 0.95, clipHit: { rvfc: 95, missing: 5, clamped: 0 }, clash: { rvfc: 12, missing: 1, clamped: 0 }, clashShare: 12 / 13 },
      swingRows: swing, stray: cleanStray(), vetoes: cleanVetoes(), refines: cleanRefines(), chordSplits: 0, holds: cleanHolds(),
    };
  };
  const failed = (j, prefix) => j.checks.some((c) => !c.ok && c.name.startsWith(prefix));
  const jOk = judgeFixed(healthy());
  is('fixed mode passes a healthy synthetic set', jOk.pass, JSON.stringify(jOk.checks.filter((c) => !c.ok)));
  const hs = healthy();
  hs.rows = hs.rows.map((r) => (r.slot === 'clash' ? { ...r, err: 20 } : r)); // fails |median| <= 15 on its own; counted together with 60 zero rows it would pass
  for (let k = 0; k < 60; k += 1) hs.rows.push({ exchangeId: 900 + k, path: 'clipClash', slot: 'clash', i: 0, source: 'clamped-beat', err: 0 });
  const jRescue = judgeFixed(hs);
  is('zero-error dispatch/clamped rows do NOT rescue a failing clash stratum', !jRescue.pass && failed(jRescue, 'stratum clash'), JSON.stringify(jRescue.checks.filter((c) => !c.ok).map((c) => c.name)));
  const hm = healthy();
  hm.missingOnset.push({ slot: 'contact', i: 0, source: 'rvfc', path: 'clipHit' });
  const jMiss = judgeFixed(hm);
  is('a missing i=0 onset fails fixed mode', !jMiss.pass && failed(jMiss, 'no contact / clash / KO / parry beat'));
  const hc = healthy();
  hc.missingCue.push({ slot: 'clash', i: 0, source: 'rvfc', path: 'clipClash' });
  is('a missing clash cue fails fixed mode', !judgeFixed(hc).pass);
  const hsh = healthy();
  hsh.share = { ...hsh.share, share: 0.5, clipHit: { rvfc: 50, missing: 50, clamped: 0 } };
  is('an rVFC share under 80% fails', !judgeFixed(hsh).pass);
  const hp = healthy();
  hp.rows = hp.rows.filter((r) => r.slot !== 'parry');
  is('a stratum with no measured pairs fails (no parry rows)', !judgeFixed(hp).pass);
  const hl = healthy();
  hl.rows = hl.rows.filter((r) => !(r.slot === 'contact' && r.i === 0)).concat(hl.rows.filter((r) => r.slot === 'contact' && r.i === 0).slice(0, 5));
  is('liveness is counted on measured pairs: too few pairs fails', !judgeFixed(hl).pass);
  const hw = healthy();
  hw.swingRows = hw.swingRows.slice(0, 14);
  is('fewer than 15 measured swings fails', !judgeFixed(hw).pass);
  const hw2 = healthy();
  hw2.swingRows = hw2.swingRows.map((r) => ({ ...r, c0rMs: 600 }));
  is('no swing with c0r < 150 fails', !judgeFixed(hw2).pass);
  const hwTwo = healthy();
  hwTwo.swingRows = hwTwo.swingRows.map((r, k) => ({ ...r, c0rMs: k < 2 ? 120 : 600 }));
  is('two short swings fail the liveness (>= 3 required); three pass it', failed(judgeFixed(hwTwo), 'swing liveness') && !failed(judgeFixed(healthy()), 'swing liveness'));
  const hwLate = healthy();
  hwLate.swingRows = hwLate.swingRows.map((r, k) => (k < 3 ? { ...r, err: 47 } : r)).concat(Array.from({ length: 60 }, (_, k) => ({ source: 'rvfc', via: 'synth', c0rMs: 600, err: k % 2 ? 5 : -5 })));
  is('three short swings at +47 ms FAIL their own row although the pooled swing row passes (one row cannot hide the other)', failed(judgeFixed(hwLate), 'SHORT swings') && !failed(judgeFixed(hwLate), 'swing error vs contact truth'));
  const hw3 = healthy();
  hw3.swingRows = hw3.swingRows.map((r) => ({ ...r, source: 'clamped-beat' }));
  is('swings judged on clamped/dispatch truth do not count', !judgeFixed(hw3).pass);

  // ---- CLASH TRUTH (WI-3 binding 1; kills T1c, T1d, T1e) ----
  // A clash has truth ONLY when BOTH clips presented their contact frame inside the exchange's window. Neither, or one side alone, is
  // missing-truth: no truth time, no audio ROW, and it counts against clashShare. (Dispatch is allowed only for a CLAMPED beat.)
  const mkFrames = (start, extra = 0) => Array.from({ length: 120 }, (_, k) => {
    const media = k / 24;
    return [media, start + (media * 1000) / CLIP_RATE + (media > 0.5 + 1e-9 ? extra : 0), start + media * 500];
  });
  const clashRec = (id, framesA, framesB, over = {}) => ({
    id, path: 'clipClash', outcomeKind: 'clash', move: 'strike', roundEnding: false, hitstopMs: 100, windowMs: 2000, beginPerf: 900, shield: false,
    clips: [
      { side: 'p1', fighterId: 'a', state: 'attack_strike', take: 0, url: 'ua', contactsClipMs: [500], frames: framesA },
      { side: 'p2', fighterId: 'b', state: 'attack_strike', take: 0, url: 'ub', contactsClipMs: [500], frames: framesB },
    ],
    beats: [{ index: 0, kind: 'clash', nominalMs: 300, final: false, clamped: false, firedPerf: 1200, rafPerf: 1210 }],
    ...over,
  });
  const clashBoth = clashRec(11, mkFrames(1000), mkFrames(1040)); // contact frames at 1250 and 1290
  const clashNone = clashRec(12, [], []);
  const clashOnlyA = clashRec(13, mkFrames(1000), []);
  const clashOnlyB = clashRec(14, [], mkFrames(1000));
  const tBoth = exchangeTruth(clashBoth).beats[0];
  is('a clash with both contact frames is rVFC truth, at the LATER of the two frames', tBoth.source === 'rvfc' && Math.abs(tBoth.truthPerf - 1290) < 1e-6, JSON.stringify(tBoth));
  for (const [name, rc] of [['no frames on either clip', clashNone], ['frames on only the first clip', clashOnlyA], ['frames on only the second clip', clashOnlyB]]) {
    const tb = exchangeTruth(rc).beats[0];
    is(`a clash with ${name} is missing-truth with NO truth time`, tb.source === 'missing-truth' && tb.truthPerf === null, JSON.stringify(tb));
    const cueNear = { cueId: 'clash#1', kind: 'clash', intendedPerf: 1210, ctxStart: 40, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule', loggedPerf: 1200 };
    const ar = audioRows([rc], [cueNear], [{ ctxS: 40.002, perf: 1212 }]);
    is(`a clash with ${name} produces NO audio row (no error can be computed without truth)`, ar.rows.length === 0 && ar.missingTruth.length === 1, `rows ${ar.rows.length}, missingTruth ${ar.missingTruth.length}`);
    is(`a clash with ${name} still demands a cue, matched on its dispatch time: served -> a presence entry`, ar.presence.length === 1 && ar.missingCue.length === 0 && ar.missingOnset.length === 0, JSON.stringify({ p: ar.presence.length, mc: ar.missingCue.length }));
  }
  const share4 = clipTruthShare([clashBoth, clashNone, clashOnlyA, clashOnlyB]);
  is('clashShare counts none / one-sided clashes against the share (1 of 4 = 0.25)', share4.clash.rvfc === 1 && share4.clash.missing === 3 && Math.abs(share4.clashShare - 0.25) < 1e-9, JSON.stringify(share4.clash));
  const clamped = clashRec(15, [], [], { beats: [{ index: 0, kind: 'clash', nominalMs: 300, final: false, clamped: true, firedPerf: 1200, rafPerf: 1210 }] });
  is('a CLAMPED clash may use the beat itself (and is counted as clamped, not rVFC)', exchangeTruth(clamped).beats[0].source === 'clamped-beat' && clipTruthShare([clamped]).clash.clamped === 1);

  // ---- PRESENCE (binding 3): a beat without rVFC truth still needs a cue, matched on firedPerf, presence only ----
  const mtRec = { ...noFrames, id: 21, beats: [noFrames.beats[0]] }; // one missing-truth contact beat fired at 1150
  const farCue = { cueId: 'c#1', kind: 'contact', intendedPerf: 1150 + PRESENCE_MATCH_MS + 40, ctxStart: 50, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule', loggedPerf: 1100 };
  const nearCue = { ...farCue, intendedPerf: 1150 + PRESENCE_MATCH_MS - 40 };
  const arFar = audioRows([mtRec], [farCue], [{ ctxS: 50.002, perf: 1500 }]);
  is('a missing-truth beat whose only cue is further than PRESENCE_MATCH_MS from its dispatch time lacks a cue', arFar.missingCue.length === 1 && arFar.missingCue[0].source === 'missing-truth' && arFar.presence.length === 0, JSON.stringify({ mc: arFar.missingCue.length, p: arFar.presence.length }));
  const arNear = audioRows([mtRec], [nearCue], [{ ctxS: 50.002, perf: 1500 }]);
  is('a missing-truth beat with a cue inside PRESENCE_MATCH_MS is present, with no error row', arNear.presence.length === 1 && arNear.rows.length === 0 && arNear.missingCue.length === 0);
  const arNoOnset = audioRows([mtRec], [nearCue], []);
  is('a missing-truth beat whose cue produced no onset is a missing onset carrying its source', arNoOnset.missingOnset.length === 1 && arNoOnset.missingOnset[0].source === 'missing-truth');
  const gateMissing = (m) => judgeFixed({ ...healthy(), missingCue: [m] });
  is('judgeFixed fails on a missing-truth beat without a cue', !gateMissing({ slot: 'contact', i: 0, source: 'missing-truth', path: 'clipHit' }).pass);
  is('judgeFixed fails on a CLAMPED beat without a cue', !gateMissing({ slot: 'clash', i: 0, source: 'clamped-beat', path: 'clipClash' }).pass);
  is('judgeFixed fails on a missing parry / tink cue (the parry slot is gated)', failed(gateMissing({ slot: 'parry', i: -1, source: 'rvfc-90', path: 'clipHit' }), 'no contact / clash / KO / parry beat'));
  is('judgeFixed fails on a missing KO cue of a missing-truth beat', !gateMissing({ slot: 'ko', i: 0, source: 'missing-truth', path: 'clipHit' }).pass);
  const blockMt = { ...mtRec, id: 22, move: 'block', beats: [{ ...noFrames.beats[0], index: 0 }] };
  const arBlock = audioRows([blockMt], [nearCue], [{ ctxS: 50.002, perf: 1500 }]);
  is('a block counter whose frame is missing still demands its tink, 90 ms before the beat (parry presence slot)', arBlock.missingCue.some((m) => m.slot === 'parry' && m.source === 'missing-truth'), JSON.stringify(arBlock.missingCue.map((m) => m.slot)));
  const hfl = healthy();
  hfl.share = { ...hfl.share, clash: { rvfc: 79, missing: 21, clamped: 0 }, clashShare: 0.79 };
  is('a clash rVFC share of 0.79 fails the floor', failed(judgeFixed(hfl), 'rVFC truth share of clash beats'));
  const hfl2 = healthy();
  hfl2.share = { ...hfl2.share, clash: { rvfc: 80, missing: 20, clamped: 0 }, clashShare: 0.8 };
  is('a clash rVFC share of 0.80 meets the floor', !failed(judgeFixed(hfl2), 'rVFC truth share of clash beats'));
  const hfl3 = healthy();
  hfl3.share = { ...hfl3.share, clash: { rvfc: 0, missing: 0, clamped: 5 }, clashShare: 0 };
  is('a run with no clash beat carrying any truth does not meet the floor', failed(judgeFixed(hfl3), 'rVFC truth share of clash beats'));

  // ---- per-stratum n >= 10 (binding 3) ----
  const dropTo = (slot, keep) => {
    const h = healthy();
    let seen = 0;
    h.rows = h.rows.filter((r) => (r.slot !== slot ? true : ++seen <= keep));
    return h;
  };
  is('a stratum with 9 measured pairs fails the n floor (KO final)', failed(judgeFixed(dropTo('ko', 9)), 'stratum KO final: n >='));
  is('a stratum with 10 measured pairs meets the n floor (KO final)', !failed(judgeFixed(dropTo('ko', 10)), 'stratum KO final: n >='));
  is('a clash stratum of 9 fails the n floor, 10 meets it', failed(judgeFixed(dropTo('clash', 9)), 'stratum clash: n >=') && !failed(judgeFixed(dropTo('clash', 10)), 'stratum clash: n >='));
  is('a parry stratum of 9 fails the n floor, 10 meets it', failed(judgeFixed(dropTo('parry', 9)), 'stratum parry: n >=') && !failed(judgeFixed(dropTo('parry', 10)), 'stratum parry: n >='));
  const hr9 = healthy();
  let nRed = 0;
  hr9.rows = hr9.rows.filter((r) => (r.path !== 'reduced' ? true : ++nRed <= 9));
  is('a reduced stratum of 9 fails the n floor', failed(judgeFixed(hr9), 'stratum reduced: n >='));

  // ---- MEASURED-PAIR LIVENESS (binding 5; kills T4a, T4b, T4c, T4d) ----
  // 55 rVFC pairs satisfy every per-term minimum (>= 30 contacts, >= 5 at i >= 1, clash, KO, parry, reduced) and sit under the 60-pair floor.
  const measuredSet = (nPairs) => {
    const h = healthy();
    const keep = (pred, n) => h.rows.filter((r) => isRvfc(r.source) && pred(r)).slice(0, n);
    const rest = nPairs - 30;
    const nClash = Math.ceil(rest / 3);
    const nParry = Math.ceil((rest - nClash) / 2);
    const nKo = rest - nClash - nParry;
    h.rows = [
      ...keep((r) => r.slot === 'contact' && r.i === 0, 22),
      ...keep((r) => r.slot === 'contact' && r.i >= 1, 8),
      ...keep((r) => r.slot === 'clash', nClash),
      ...keep((r) => r.slot === 'parry', nParry),
      ...keep((r) => r.slot === 'ko', nKo),
    ].concat(h.rows.filter((r) => r.path === 'reduced'));
    return h;
  };
  const m55 = measuredSet(55);
  const live55 = livenessMeasured(m55.rows);
  is('the 55-pair fixture really has 55 measured pairs and every per-term minimum met', live55.measuredPairs === 55 && livenessFailures(live55, LIVENESS_MIN).length === 0, JSON.stringify(live55));
  const liveFails = (h) => failed(judgeFixed(h), 'liveness counted on measured pairs');
  is('55 measured pairs fail the >= 60-pair floor (judge)', liveFails(m55));
  const m59 = measuredSet(59);
  const m60 = measuredSet(60);
  is('the 60-pair floor is exact: 59 pairs fail, 60 pairs pass', livenessMeasured(m59.rows).measuredPairs === 59 && liveFails(m59) && livenessMeasured(m60.rows).measuredPairs === 60 && !liveFails(m60), JSON.stringify([livenessMeasured(m59.rows).measuredPairs, livenessMeasured(m60.rows).measuredPairs]));
  const m55c = measuredSet(55);
  for (let k = 0; k < 70; k += 1) m55c.rows.push({ exchangeId: 5000 + k, path: 'clipHit', slot: 'contact', i: k % 2, source: 'clamped-beat', err: 0 });
  is('70 clamped / dispatch contact rows do NOT lift 55 measured pairs over the floor', liveFails(m55c) && livenessMeasured(m55c.rows).measuredPairs === 55);
  const m55u = measuredSet(55);
  for (let k = 0; k < 10; k += 1) m55u.missingOnset.push({ slot: 'contact', i: 0, source: 'rvfc', path: 'clipHit' });
  is('10 fired-but-unmeasured beats (missing onset) do NOT lift 55 measured pairs over the floor', liveFails(m55u));
  is('livenessMeasured counts only rVFC pairs (rVFC and rVFC-90), not clamped / nominal rows', livenessMeasured([{ slot: 'contact', i: 1, source: 'clamped-beat', path: 'clipHit' }, { slot: 'contact', i: 0, source: 'rvfc', path: 'clipHit' }, { slot: 'parry', i: -1, source: 'rvfc-90', path: 'clipHit' }]).measuredPairs === 2);
  is('MEASURED_MIN carries the 60-pair floor, LIVENESS_MIN does not', MEASURED_MIN.measuredPairs === 60 && LIVENESS_MIN.measuredPairs === undefined && MIN_MEASURED_PAIRS === 60);

  // ---- VISUAL CONTROL COVERAGE >= 0.9 (binding 5; kills T6b) ----
  const covCtl = (covered, total) => {
    const ex = synthCtl(100).concat(synthCtl(100).map((e) => ({ ...e, id: e.id + 100, beginPerf: e.beginPerf + 100000 })), synthCtl(100).slice(0, 6).map((e) => ({ ...e, id: e.id + 200, beginPerf: e.beginPerf + 200000 }))).slice(0, total);
    // an exchange with no frame near its dispatch has no straddling gap: it is fired and NOT covered
    return ex.map((e, k) => (k < covered ? e : { ...e, clips: [{ ...e.clips[0], frames: [] }] }));
  };
  const c28 = hitstopControl(covCtl(28, 30));
  is('control: 28 of 30 fired contacts covered (0.93) passes coverage', !c28.reasons.includes('coverage') && c28.ok, JSON.stringify(c28.reasons));
  const c25 = hitstopControl(covCtl(25, 30));
  is('control: 25 of 30 fired contacts covered (0.83) FAILS by name coverage (and is not just too-few)', !c25.ok && c25.reasons.includes('coverage') && !c25.reasons.includes('too-few') && c25.n === 25 && c25.fired === 30, JSON.stringify([c25.reasons, c25.n, c25.fired]));
  const c27 = hitstopControl(covCtl(27, 30));
  is('control: the coverage floor is exact at 0.9 (27 of 30 passes)', c27.ok && !c27.reasons.includes('coverage'), JSON.stringify(c27.reasons));
  const c26 = hitstopControl(covCtl(26, 30));
  is('control: 26 of 30 (0.867) fails', !c26.ok && c26.reasons.includes('coverage'));

  // ---- STRAY ONSETS and RE-ATTACK SUPPORT (binding 2) ----
  const cueAt = (id, kind, ctx, perf) => ({ cueId: id, kind, intendedPerf: perf, ctxStart: ctx, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule', loggedPerf: perf - 300 });
  const tink = cueAt('t#1', 'parry', 30, 7000);
  const smack = cueAt('s#1', 'counter', 30.09, 7090);
  const oPrimary = { ctxS: 30.006, perf: 7006, reattack: false, prevCtxS: null };
  const oSmack = { ctxS: 30.096, perf: 7096, reattack: true, prevCtxS: 30.006 };
  const pair = attributeOnsets([tink, smack], [oPrimary, oSmack]);
  is('a re-attack that follows an attributed primary is a supported counter attribution (tink -> smack)', pair.matched.length === 2 && pair.strayOnsets === 0 && pair.reattackOnly.length === 0 && pair.tagged);
  const lone = attributeOnsets([smack], [{ ...oSmack, prevCtxS: 29.5 }]);
  is('a re-attack whose predecessor is not an attributed onset is NOT an attribution (counter unmatched, stray, re-attack-only)', lone.matched.length === 0 && lone.unmatchedCues.length === 1 && lone.reattackOnly.length === 1 && lone.strayOnsets === 1);
  const orphanPrev = attributeOnsets([smack], [oPrimary, oSmack]); // the tink onset exists but no cue claims it: the smack rests only on a re-attack
  is('a re-attack following an UNATTRIBUTED onset is dropped (the primary is a stray, the re-attack is re-attack-only)', orphanPrev.matched.length === 0 && orphanPrev.reattackOnly.length === 1 && orphanPrev.strayOnsets === 2, JSON.stringify([orphanPrev.matched.length, orphanPrev.reattackOnly.length, orphanPrev.strayOnsets]));
  const chain = attributeOnsets([tink, smack, cueAt('s#2', 'counter', 30.19, 7190)], [oPrimary, oSmack, { ctxS: 30.196, perf: 7196, reattack: true, prevCtxS: 30.096 }]);
  is('a chain of re-attacks is supported back to its primary', chain.matched.length === 3 && chain.reattackOnly.length === 0);
  const brokenChain = attributeOnsets([smack, cueAt('s#2', 'counter', 30.19, 7190)], [{ ...oSmack, prevCtxS: 29.5 }, { ctxS: 30.196, perf: 7196, reattack: true, prevCtxS: 30.096 }]);
  is('removing an unsupported link removes everything that rested on it', brokenChain.matched.length === 0 && brokenChain.reattackOnly.length === 2);
  const elsewhere = attributeOnsets([smack, cueAt('o#1', 'contact', 31, 8000)], [oPrimary, oSmack, { ctxS: 31.006, perf: 8006, reattack: false, prevCtxS: null }]);
  is('a re-attack is supported only by the onset it FOLLOWS: another attributed onset elsewhere does not rescue it', elsewhere.matched.length === 1 && elsewhere.matched[0].cue.cueId === 'o#1' && elsewhere.reattackOnly.length === 1, JSON.stringify([elsewhere.matched.length, elsewhere.reattackOnly.length]));
  // ---- CHORDS (WI-5b): co-timed cues share ONE onset ----
  const koImpact = cueAt('ko-impact', 'contact', 40, 9000);
  const koSweet = cueAt('ko-sweet', 'koSweet', 40, 9000);
  const oKo = { ctxS: 40.006, perf: 9006, reattack: false, prevCtxS: null };
  const koStarts = [{ kind: 'contact', startCtx: 40 }, { kind: 'koSweet', startCtx: 40 }]; // the backend's own start log
  const chord = attributeOnsets([koImpact, koSweet], [oKo], { starts: koStarts });
  is('a chord (impact + koSweet at one instant) is attributed as a unit: both cues share the one onset, nothing stray', chord.matched.length === 2 && chord.unmatchedCues.length === 0 && chord.strayOnsets === 0 && chord.matched.every((m) => m.onset === oKo));
  // (both members in the backend start log, so ONLY the chord window can refuse the second one: mutant CH1)
  const apart = attributeOnsets([koImpact, cueAt('ko-late', 'koSweet', 40.03, 9030)], [oKo], { starts: [{ kind: 'contact', startCtx: 40 }, { kind: 'koSweet', startCtx: 40.03 }] });
  is('two cues 30 ms apart are NOT a chord: the one onset serves one cue, the other is unmatched', apart.matched.length === 1 && apart.unmatchedCues.length === 1, JSON.stringify([apart.matched.length, apart.unmatchedCues.length]));
  const chordTwo = attributeOnsets([koImpact, koSweet], [oKo, { ctxS: 40.0065, perf: 9006.5, reattack: false, prevCtxS: null }], { starts: koStarts });
  is('a chord takes ONE onset: a second onset at the same instant stays a stray (two sounds where one was scheduled)', chordTwo.matched.length === 2 && chordTwo.strayOnsets === 1);
  const koRec = { id: 77, path: 'clipHit', outcomeKind: 'hit', move: 'strike', roundEnding: true, hitstopMs: 120, windowMs: 2400, beginPerf: 8000, shield: false,
    clips: [{ side: 'p1', fighterId: 'x', state: 'attack_strike', take: 0, url: 'u', contactsClipMs: [2000], frames: [[0.02, 8010, 8005], [2.0, 9000, 8995]] }],
    beats: [{ index: 0, kind: 'contact', nominalMs: 1000, final: true, clamped: false, firedPerf: 9000, rafPerf: 9010 }] };
  const koRows = audioRows([koRec], [koImpact, koSweet], [oKo], koStarts);
  is('a KO final served by an impact + koSweet chord and ONE onset: a contact row AND a KO row, nothing missing, nothing stray', koRows.rows.length === 2 && koRows.rows.some((r) => r.slot === 'contact') && koRows.rows.some((r) => r.slot === 'ko') && koRows.missingOnset.length === 0 && koRows.missingCue.length === 0 && koRows.strayOnsets === 0, JSON.stringify([koRows.rows.map((r) => r.slot), koRows.missingOnset.length, koRows.missingCue.length, koRows.strayOnsets]));
  const koMasked = audioRows([koRec], [koImpact, koSweet], [oKo], [{ kind: 'contact', startCtx: 40 }]);
  is('CH-MASK the KO layer logged but NOT in the backend start log: its sibling\'s onset does not credit it (KO slot missing onset)', koMasked.missingOnset.length === 1 && koMasked.missingOnset[0].slot === 'ko' && koMasked.rows.length === 1, JSON.stringify([koMasked.missingOnset.map((m) => m.slot), koMasked.rows.length]));
  const koNoLog = audioRows([koRec], [koImpact, koSweet], [oKo]);
  is('CH-OLD a dump with no start log credits ONE chord member only (never both on one onset)', koNoLog.rows.length === 1 && koNoLog.missingOnset.length === 1);
  is('CH-ONCE a chord counts once: the strata keep the KO row only, and measuredPairs counts one onset', countChordsOnce(koRows.rows).map((r) => r.slot).join() === 'ko' && livenessMeasured(koRows.rows).measuredPairs === 1, JSON.stringify([countChordsOnce(koRows.rows).map((r) => r.slot), livenessMeasured(koRows.rows).measuredPairs]));
  const koMuted = audioRows([koRec], [koImpact, koSweet], [], koStarts);
  is('the same KO with NO onset: both slots are missing onsets (a chord is never heard without an onset)', koMuted.missingOnset.length === 2 && koMuted.rows.length === 0);
  // ---- CHORD CREDIT, fix round 3 (verifier MED): EVERY member needs its own start record, matched by cue id or consumed by kind ----
  const koImpactOnly = audioRows([koRec], [koImpact, koSweet], [oKo], [{ kind: 'koSweet', startCtx: 40 }]);
  is('CH-M0 the IMPACT (member 0) never started, the KO layer did: the impact is the missing onset, the KO row stands', koImpactOnly.missingOnset.length === 1 && koImpactOnly.missingOnset[0].slot === 'contact' && koImpactOnly.rows.length === 1 && koImpactOnly.rows[0].slot === 'ko', JSON.stringify([koImpactOnly.missingOnset.map((m) => m.slot), koImpactOnly.rows.map((r) => r.slot)]));
  const koReversed = audioRows([koRec], [koSweet, koImpact], [oKo], [{ kind: 'koSweet', startCtx: 40 }]);
  is('CH-M0b the same with the log order reversed (koSweet logged first): still the impact that is missing', koReversed.missingOnset.length === 1 && koReversed.missingOnset[0].slot === 'contact');
  const sib = { ...koImpact, cueId: 'contact-0/p2/hurtMaterial' }; // a same-KIND sibling (with samples: the defender's material)
  const twoContacts = attributeOnsets([koImpact, sib], [oKo], { starts: [{ kind: 'contact', startCtx: 40 }] });
  is('CH-COUNT one `contact` start record credits ONE of two same-kind chord members, never both', twoContacts.matched.length === 1 && twoContacts.unmatchedCues.length === 1, JSON.stringify([twoContacts.matched.length, twoContacts.unmatchedCues.length]));
  const twoContactsBoth = attributeOnsets([koImpact, sib], [oKo], { starts: [{ kind: 'contact', startCtx: 40 }, { kind: 'contact', startCtx: 40 }] });
  is('CH-COUNT2 two `contact` start records credit both', twoContactsBoth.matched.length === 2);
  const byId = attributeOnsets([koImpact, sib], [oKo], { starts: [{ kind: 'contact', startCtx: 40, cueId: 'contact-0/p2/hurtMaterial' }] });
  is('CH-ID a start record that names a cue id credits THAT member only (the impact, unnamed, stays unmatched)', byId.matched.length === 1 && byId.matched[0].cue === sib && byId.unmatchedCues[0] === koImpact, JSON.stringify(byId.matched.map((m) => m.cue.cueId)));
  const byIdWrong = attributeOnsets([koImpact, koSweet], [oKo], { starts: [{ kind: 'contact', startCtx: 40, cueId: 'contact-0/p1/strikeImpact' }, { kind: 'koSweet', startCtx: 40, cueId: 'contact-0/global/koSweet' }] });
  is('CH-ID2 start records with cue ids that are NOT these cues credit nobody (kind alone no longer suffices once an id is present)', byIdWrong.matched.length === 0 && byIdWrong.unmatchedCues.length === 2, JSON.stringify([byIdWrong.matched.length]));
  const loneCue = attributeOnsets([koImpact], [oKo], { starts: [] });
  is('CH-LONE a lone cue (a group of one) needs no start record: its onset is its evidence', loneCue.matched.length === 1);
  // the measured shape (sync3 run, gargoyle special KO): the two re-committed members started 14 us apart, each with its own record
  const usA = { ...koImpact, ctxStart: 29.646577, intendedPerf: 32716 };
  const usB = { ...koSweet, ctxStart: 29.646563, intendedPerf: 32716 };
  const usOn = { ctxS: 29.6527, perf: 32722.1, reattack: false, prevCtxS: null };
  const us = attributeOnsets([usA, usB], [usOn], { starts: [{ kind: 'contact', startCtx: 29.646577 }, { kind: 'koSweet', startCtx: 29.646563 }] });
  is('CH-US chord members started 14 us apart (two ctxAt reads in one re-commit) are both credited by their own start records', us.matched.length === 2 && us.unmatchedCues.length === 0, JSON.stringify([us.matched.length, us.unmatchedCues.map((c) => c.cueId)]));
  // ---- RE-COMMITTED CUES (WI-5b): a stopped source's entry never takes the onset ----
  const rcOld = { ...cueAt('contact-0/p1/strikeImpact', 'contact', 24.8938, 28473), loggedPerf: 28300, recommitted: false };
  const rcNew = { ...cueAt('contact-0/p1/strikeImpact', 'contact', 24.9025, 28482), loggedPerf: 28413, recommitted: true };
  const rcOnset = { ctxS: 24.9088, perf: 28488.3, reattack: false, prevCtxS: null };
  const rc = attributeOnsets([rcOld, rcNew], [rcOnset]);
  is('RC1 a re-committed cue supersedes its stopped predecessor: the onset goes to the LIVE entry, nothing unmatched', rc.matched.length === 1 && rc.matched[0].cue === rcNew && rc.unmatchedCues.length === 0, JSON.stringify([rc.matched.map((m) => m.cue.intendedPerf), rc.unmatchedCues.length]));
  const rcRec = { id: 88, path: 'clipHit', outcomeKind: 'hit', move: 'strike', roundEnding: false, hitstopMs: 100, windowMs: 2000, beginPerf: 27500, shield: false,
    clips: [{ side: 'p1', fighterId: 'x', state: 'attack_strike', take: 0, url: 'u', contactsClipMs: [1900], frames: [[0.02, 27530, 27525], [1.9, 28490, 28485]] }],
    beats: [{ index: 0, kind: 'contact', nominalMs: 950, final: true, clamped: false, firedPerf: 28482, rafPerf: 28490 }] };
  const rcRows = audioRows([rcRec], [rcOld, rcNew], [rcOnset]);
  is('RC2 through audioRows: the moved contact is a measured row (not a missing onset) and the stale entry is not an extra cue', rcRows.rows.length === 1 && rcRows.missingOnset.length === 0 && rcRows.unassignedCues.length === 0, JSON.stringify([rcRows.rows.length, rcRows.missingOnset.length, rcRows.unassignedCues.length]));
  const rcFar = { ...rcOld, loggedPerf: 28413 - SUPERSEDE_WINDOW_MS - 1 };
  is('RC3 the same cue id in ANOTHER exchange (logged > the window earlier) is not superseded', liveCues([rcFar, rcNew]).length === 2);
  const rcRefused = { ...rcNew, disposition: 'drop-stale', ctxStart: null };
  is('RC4 a REFUSED re-commit (drop, no source) supersedes nothing: the old source still plays', liveCues([rcOld, rcRefused]).includes(rcOld));
  const rc2 = { ...rcNew, cueId: rcNew.cueId, loggedPerf: 28450, ctxStart: 24.91, intendedPerf: 28490 };
  is('RC5 a chain of re-commits keeps only the last', JSON.stringify(liveCues([rcOld, rcNew, rc2]).map((c) => c.loggedPerf)) === JSON.stringify([28450]));
  // ---- RC6 (fix round 3, verifier MAJOR): CONSECUTIVE exchanges, each re-committing the SAME cue id, logged < 3 s apart, through audioRows ----
  {
    const mkEx = (id, A) => ({ id, path: 'clipHit', outcomeKind: 'hit', move: 'strike', roundEnding: false, hitstopMs: 100, windowMs: 2000, beginPerf: A, shield: false,
      clips: [{ side: 'p1', fighterId: 'x', state: 'attack_strike', take: 0, url: 'u', contactsClipMs: [1900], frames: [[0.02, A + 30, A + 25], [1.9, A + 990, A + 985]] }],
      beats: [{ index: 0, kind: 'contact', nominalMs: 950, final: true, clamped: false, firedPerf: A + 982, rafPerf: A + 990 }] });
    const id = 'contact-0/p1/strikeImpact';
    const pair = (A, ctx) => [
      { ...cueAt(id, 'contact', ctx, A + 973), loggedPerf: A + 800, recommitted: false },
      { ...cueAt(id, 'contact', ctx + 0.009, A + 982), loggedPerf: A + 913, recommitted: true },
    ];
    const N = 27500;
    const exA = mkEx(201, N);
    const exB = mkEx(202, N + 1500); // the next exchange begins 1.5 s later: its re-commit is logged 1.5 s after exchange A's live entry
    const log = [...pair(N, 24.8), ...pair(N + 1500, 26.3)];
    const onsetsAB = [{ ctxS: 24.815, perf: N + 988, reattack: false, prevCtxS: null }, { ctxS: 26.315, perf: N + 1500 + 988, reattack: false, prevCtxS: null }];
    const once = liveCues(log);
    const twice = liveCues(once);
    is('RC6a the premise: liveCues is NOT idempotent on consecutive re-commits (a second pass drops exchange A\'s live entry)', once.length === 2 && twice.length === 1, JSON.stringify([once.length, twice.length]));
    const ab = audioRows([exA, exB], log, onsetsAB);
    is('RC6 two consecutive exchanges, each with a re-committed contact 0: TWO measured rows, no missing onset, no stray (liveCues applied once)', ab.rows.length === 2 && ab.missingOnset.length === 0 && ab.strayOnsets === 0 && ab.unassignedCues.length === 0, JSON.stringify([ab.rows.length, ab.missingOnset.length, ab.strayOnsets, ab.unassignedCues.length]));
    is('RC6b attributeOnsets returns the live set it attributed against (2 of the 4 entries)', attributeOnsets(log, onsetsAB).live.length === 2);
  }
  // ---- CLASH SWINGS (WI-5b, A5): each side's whoosh against its OWN first contact ----
  {
    const A = 20000;
    const fr = (c0ms) => [[0.02, A + 10, A + 5], [c0ms / 1000, A + c0ms / CLIP_RATE, A + c0ms / CLIP_RATE - 5]];
    const clashRec = { id: 99, path: 'clipClash', outcomeKind: 'clash', move: 'strike', roundEnding: false, hitstopMs: 260, windowMs: 1800, beginPerf: A, shield: false,
      clips: [{ side: 'p1', fighterId: 'fast', state: 'attack_strike', take: 0, url: 'a', contactsClipMs: [600], frames: fr(600) }, { side: 'p2', fighterId: 'slow', state: 'attack_strike', take: 0, url: 'b', contactsClipMs: [2000], frames: fr(2000) }],
      beats: [{ index: 0, kind: 'clash', nominalMs: 1000, final: true, clamped: false, firedPerf: A + 1000, rafPerf: A + 1008 }] };
    const sCue = (side, peak) => ({ cueId: `swing-${side}/${side}/strikeWhoosh`, kind: 'swing', intendedPerf: peak, ctxStart: peak / 1000 - 0.04, syncMs: 40, rate: 1, via: 'synth', disposition: 'schedule', loggedPerf: A });
    const sw = (peak) => ({ onsetCtxS: peak / 1000 - 0.04, peakCtxS: peak / 1000, peak: 0.1, onsetPerf: peak - 40, peakPerf: peak });
    // A5: p1 (contact frame at A+300) peaks at A+240; p2 (contact = clash at A+1000) peaks at A+940
    const cr = swingRows([clashRec], [sCue('p1', A + 240), sCue('p2', A + 940)], [sw(A + 240), sw(A + 940)]);
    is('SW1 a clash swing is judged against its OWN side\'s first contact (A5): both whooshes on their beats read ~0', cr.length === 2 && cr.every((r) => Math.abs(r.err) < 1e-6), JSON.stringify(cr.map((r) => r.err)));
    const crBad = swingRows([clashRec], [sCue('p1', A + 940)], [sw(A + 940)]);
    is('SW2 control: the fast side whooshing at the CLASH instead of its own blow reads +700 (late), not 0', crBad.length === 1 && Math.abs(crBad[0].err - 700) < 1e-6, JSON.stringify(crBad.map((r) => r.err)));
    const crOld = swingRows([clashRec], [{ ...sCue('p1', A + 940), cueId: 'swing#1' }], [sw(A + 940)]);
    is('SW3 a cue id with no side keeps the G2 rule (clash truth - 60)', crOld.length === 1 && Math.abs(crOld[0].err) < 1e-6);
    // A5's min(): a CLAMPED clash (the beat itself is the truth, earlier than the slow side's frame) pulls that side's whoosh to clash - 60
    const clampedClash = { ...clashRec, id: 100, beats: [{ ...clashRec.beats[0], clamped: true, firedPerf: A + 640 }] };
    const cc = swingRows([clampedClash], [sCue('p2', A + 580)], [sw(A + 580)]);
    is('SW4 a clamped clash bounds the slow side at clash - 60 (A5 min), even though its own frame comes later', cc.length === 1 && Math.abs(cc[0].err) < 1e-6 && cc[0].source === 'clamped-beat', JSON.stringify(cc.map((r) => [r.err, r.source])));
    // ---- STRAY SWINGS (fix round 3, verifier MAJOR): a split whoosh's second lobe, unclaimed inside the window, is a stray ----
    const split = swingAnalysis([clashRec], [sCue('p1', A + 240)], [sw(A + 240), sw(A + 340)]);
    is('SS3 one swing cue, TWO swing-tap events in the window: one row (on time) and ONE stray swing in that exchange', split.rows.length === 1 && split.stray.length === 1 && split.stray[0].exchangeId === 99, JSON.stringify([split.rows.length, split.stray.length]));
    const outside = swingAnalysis([clashRec], [sCue('p1', A + 240)], [sw(A + 240), sw(A + 9000)]);
    is('SS3b an unclaimed swing OUTSIDE every exchange window (a calibration whoosh) is not a stray swing', outside.stray.length === 0);
    is('SS3c swingRows is the rows of swingAnalysis', swingRows([clashRec], [sCue('p1', A + 240)], [sw(A + 240)]).length === 1);
    is('SS3d fixed mode fails on one stray swing, and when stray swings were not counted at all', failed(judgeFixed({ ...healthy(), stray: { ...cleanStray(), swingTotal: 1, swingList: split.stray } }), 'no stray SWING') && failed(judgeFixed({ ...healthy(), stray: { ...cleanStray(), swingTotal: undefined } }), 'no stray SWING') && !failed(judgeFixed(healthy()), 'no stray SWING'));
  }
  // ---- VETOES (fix round 3, second opinion MED): reported through the probe marks; a kept beat far from its truth fails ----
  {
    const V = 60000;
    const vRec = (id, marks, truthShiftMs = 0) => ({ id, path: 'clipHit', outcomeKind: 'hit', move: 'throw', roundEnding: false, hitstopMs: 100, windowMs: 2000, beginPerf: V, shield: false,
      clips: [{ side: 'p1', fighterId: 'x', state: 'attack_throw', take: 0, url: 'u', contactsClipMs: [1917, 2208], frames: [[0.02, V + 10, V + 5], [1.917, V + 958, V + 950], [2.208, V + 1204 + truthShiftMs, V + 1200 + truthShiftMs]] }],
      beats: [{ index: 0, kind: 'contact', nominalMs: 958, final: false, clamped: false, firedPerf: V + 958, rafPerf: V + 965 }, { index: 1, kind: 'contact', nominalMs: 1204, final: true, clamped: false, firedPerf: V + 1204, rafPerf: V + 1210 }],
      marks });
    const okV = vetoRows([vRec(301, [['veto:contact-1:40', 1, V + 1150], ['vetoes:1', 0, V + 1300]], 12)]);
    is('VT0 a veto mark joins its beat: delta +40, kept time 12 ms from the truth, reported', okV.rows.length === 1 && okV.rows[0].beatId === 'contact-1' && okV.rows[0].deltaMs === 40 && Math.abs(okV.rows[0].offMs - 12) < 1e-9 && okV.reported === 1 && okV.unreported === 0, JSON.stringify(okV));
    is('VT1 a vetoed beat 12 ms from its truth passes the veto gate', judgeVetoes(okV).ok);
    const farV = vetoRows([vRec(302, [['veto:contact-1:60', 1, V + 1150], ['vetoes:1', 0, V + 1300]], 41)]);
    is('VT2 a vetoed beat 41 ms from its truth FAILS the veto gate (40 is the limit)', !judgeVetoes(farV).ok && judgeVetoes(vetoRows([vRec(303, [['veto:contact-1:60', 1, V + 1150], ['vetoes:1', 0, V + 1300]], 40)])).ok);
    const noReport = vetoRows([vRec(304, [])]);
    is('VT3 an exchange WITHOUT the vetoes summary mark (an instrument that does not report) fails the gate', noReport.unreported === 1 && !judgeVetoes(noReport).ok);
    is('VT4 judgeFixed carries the veto gate: a healthy set passes it, a 41 ms veto fails it, an omitted report fails it', !failed(judgeFixed(healthy()), 'vetoed re-commits') && failed(judgeFixed({ ...healthy(), vetoes: farV }), 'vetoed re-commits') && failed(judgeFixed({ ...healthy(), vetoes: null }), 'vetoed re-commits'));
    const clashV = vetoRows([clashRec(305, mkFrames(1000), mkFrames(1040), { marks: [['veto:clash:-12', 0, 1100], ['vetoes:1', 0, 1300]] })]);
    is('VT5 a clash veto joins the clash beat (its truth is the later of the two frames)', clashV.rows.length === 1 && clashV.rows[0].beatId === 'clash' && clashV.rows[0].truthPerf !== null, JSON.stringify(clashV.rows));
    is('VETO_DRIFT_MAX_MS is declared at 40', VETO_DRIFT_MAX_MS === 40);
    // ---- WI-5b-R4 (D): every mark parses; a pre-contact beat is judged against its OWN truth; no-truth vetoes are bounded ----
    const swingV = vetoRows([clashRec(306, mkFrames(1000), mkFrames(1040), { marks: [['veto:swing-p1:12:refused', 0, 1185], ['vetoes:1', 0, 1300]] })]);
    const sp1 = swingV.rows[0];
    is('VT6 a CLASH SWING veto (swing-p1, the round-3 regex dropped it) parses and is judged against its own side\'s swing truth (A5), kept time = the mark\'s perf', swingV.rows.length === 1 && swingV.unparsed.length === 0 && sp1.beatId === 'swing-p1' && sp1.reason === 'refused' && sp1.keptPerf === 1185 && sp1.truthPerf !== null && Math.abs(sp1.offMs - (sp1.truthPerf - 1185)) < 1e-9, JSON.stringify(swingV.rows));
    const bad = vetoRows([vRec(307, [['veto:contact-1:40', 1, V + 1150], ['veto:swing-p9:4:refused', 0, V + 1], ['veto:contact-1:abc', 1, V + 2], ['vetoes:3', 0, V + 1300]], 12)]);
    is('VT7 an UNPARSEABLE veto mark (unknown beat id, no number) is listed and FAILS the gate; the twin without it passes', bad.unparsed.length === 2 && !judgeVetoes(bad).ok && judgeVetoes(vetoRows([vRec(308, [['veto:contact-1:40', 1, V + 1150], ['vetoes:1', 0, V + 1300]], 12)])).ok, JSON.stringify(bad.unparsed));
    // a clipHit SWING veto: truth = contact-0 truth (V+958) - 60 = V+898; kept 50 ms early fails, kept 10 ms early passes
    const swFar = vetoRows([vRec(309, [['veto:swing:15:refused', 0, V + 848], ['vetoes:1', 0, V + 1300]])]);
    const swNear = vetoRows([vRec(310, [['veto:swing:15:refused', 0, V + 888], ['vetoes:1', 0, V + 1300]])]);
    is('VT8 a pre-contact (swing) veto is judged against contact-0 truth - 60: kept 50 ms early FAILS, 10 ms early passes', Math.abs(swFar.rows[0].offMs - 50) < 1e-9 && !judgeVetoes(swFar).ok && Math.abs(swNear.rows[0].offMs - 10) < 1e-9 && judgeVetoes(swNear).ok, JSON.stringify([swFar.rows[0], swNear.rows[0]]));
    // a veto on a beat whose frames were never shown: no truth -> its own row, bounded (floor(0.1 x n))
    const blind = { ...vRec(311, [['veto:contact-1:40:refused', 1, V + 1204], ['vetoes:1', 0, V + 1300]]), clips: [{ side: 'p1', fighterId: 'x', state: 'attack_throw', take: 0, url: 'u', contactsClipMs: [1917, 2208], frames: [[0.02, V + 10, V + 5]] }] };
    const one = vetoRows([blind]);
    is('VT9 a veto with no derivable truth is counted (noTruth 1), never passed silently: 1 of 1 FAILS (bound floor(0.1) = 0)', one.noTruth === 1 && one.rows[0].offMs === null && !judgeVetoes(one).ok, JSON.stringify(one));
    const many = vetoRows([blind, ...Array.from({ length: 9 }, (_, k) => vRec(320 + k, [['veto:contact-1:40:refused', 1, V + 1204], ['vetoes:1', 0, V + 1300]]))]);
    is('VT10 1 no-truth veto among 10 stays within the bound and passes; a report without the `unparsed` list FAILS', many.noTruth === 1 && judgeVetoes(many).ok && !judgeVetoes({ rows: [], reported: 3, unreported: 0 }).ok, judgeVetoes(many).detail);
    // DERIVED beats (a swing) are judged as a stratum with the swing target; FRAME beats keep the 40 ms max (VT2 above)
    const sw = (id, keptEarlyMs) => vRec(id, [['veto:swing:12:refused', 0, V + 898 - keptEarlyMs], ['vetoes:1', 0, V + 1300]]);
    const mostlyNear = vetoRows([...Array.from({ length: 20 }, (_, k) => sw(500 + k, 16)), sw(530, 49)]); // the live shape: one dropped-frame outlier
    is('VT11 vetoed DERIVED beats form their own stratum: twenty kept 16 ms early and one 49 ms (a dropped contact frame) pass |median| <= 25, p95 <= 40', judgeVetoes(mostlyNear).ok && mostlyNear.rows.every((r) => r.cls === 'swing'), judgeVetoes(mostlyNear).detail);
    const tail = vetoRows([...Array.from({ length: 20 }, (_, k) => sw(540 + k, 10)), sw(561, 45), sw(562, 45)]); // under the 50 ms cap: only the p95 can catch it
    is('VT11b ...but a tail of two at 45 ms among 22 (under the 50 ms max) FAILS the stratum p95 although its median (10) passes; a frame beat is still held to the 40 ms max', !judgeVetoes(tail).ok && okV.rows[0].cls === 'frame' && !judgeVetoes(farV).ok, judgeVetoes(tail).detail);
    // ---- WI-5b-R5 ruling 4: swings also get the 50 ms max; every non-swing beat (start, exert, koCall too) keeps the 40 ms frame rule ----
    const tailOne = vetoRows([...Array.from({ length: 20 }, (_, k) => sw(600 + k, 16)), sw(630, 51)]);
    is('VT15 one vetoed swing 51 ms from its truth FAILS (max cap 50, the impact max) although median and p95 (16) pass; 50 passes', !judgeVetoes(tailOne).ok && judgeVetoes(vetoRows([...Array.from({ length: 20 }, (_, k) => sw(640 + k, 16)), sw(670, 50)])).ok, judgeVetoes(tailOne).detail);
    // an exert veto: truth = max(anchor, contact-0 truth - 250) = V+708; kept 41 ms early fails the 40 ms frame rule, 40 passes
    const ex = (id, early) => vRec(id, [['veto:exert:12:refused', 0, V + 708 - early], ['vetoes:1', 0, V + 1300]]);
    is('VT16 a vetoed EXERT (or start, koCall) keeps the frame-beat rule: 41 ms FAILS, 40 passes (not the swing stratum)', vetoRows([ex(680, 41)]).rows[0].cls === 'frame' && !judgeVetoes(vetoRows([ex(681, 41)])).ok && judgeVetoes(vetoRows([ex(682, 40)])).ok);
    const rf = (id, n) => vRec(id, [['vetoes:0', 0, V + 1300], [`revertfail:${n}`, 0, V + 1300]]);
    is('VT17 a reverse move a consumer could not follow (revertfail:1) FAILS the veto gate; revertfail:0 passes', vetoRows([rf(690, 1)]).revertFailures === 1 && !judgeVetoes(vetoRows([rf(691, 1)])).ok && judgeVetoes(vetoRows([rf(692, 0)])).ok);
    {
      // WI-5b-R6: the HOLD gate. A held contact fired ON its frame passes; an EXPIRED hold fails at any n; a held contact fired 1.4 s
      // ahead of its frame (round-5 exchange 1005, had it been marked) fails; an exchange without the report fails.
      const hRec = (id, marks, firedShift = 0) => { const r = vRec(id, marks); return { ...r, beats: r.beats.map((b) => ({ ...b, firedPerf: b.firedPerf + firedShift })) }; };
      const onFrame = holdRows([hRec(801, [['held:contact-0:1310', 0, V], ['held:contact-1:1310', 1, V], ['heldExpired:0', 0, V], ['leads:0', 0, V]])]);
      is('HD1 a held exchange whose contacts fire on their frames passes the hold gate (rows judged against their truth)', onFrame.rows.length === 2 && onFrame.rows.every((r) => r.heldMs === 1310 && r.offMs !== null && Math.abs(r.offMs) <= 2) && judgeHolds(onFrame).ok, judgeHolds(onFrame).detail);
      const expiredSet = holdRows([hRec(802, [['heldExpired:7', 0, V], ['leads:0', 0, V]])]);
      is('HD2 an EXPIRED hold fails (silent is never on time), whatever else holds', expiredSet.expired === 7 && expiredSet.reported === 1 && !judgeHolds(expiredSet).ok);
      const early = holdRows([hRec(803, [['held:contact-0:1310', 0, V], ['heldExpired:0', 0, V], ['leads:0', 0, V]], -1400)]);
      is('HD3 a held contact fired 1.4 s ahead of its frame fails the frame rule', early.rows.length === 1 && early.rows[0].offMs !== null && early.rows[0].offMs < -1000 && !judgeHolds(early).ok, judgeHolds(early).detail);
      const absent = holdRows([hRec(804, [['vetoes:0', 0, V], ['leads:0', 0, V]])]);
      const badMark = holdRows([hRec(805, [['held:contact-0:x', 0, V], ['heldExpired:0', 0, V], ['leads:0', 0, V]])]);
      is('HD4 an exchange without the heldExpired report fails the hold gate; an unparseable held mark fails', absent.unreported === 1 && !judgeHolds(absent).ok && badMark.unparsed.length === 1 && !judgeHolds(badMark).ok);
      const noTruthSet = holdRows([{ ...hRec(806, [['held:contact-0:1310', 0, V], ['heldExpired:0', 0, V], ['leads:0', 0, V]]), clips: [] }]);
      is('HD6 a held contact with no derivable truth is bounded like the vetoes (1 of 1 > floor(0.1 x 1) = 0 fails)', noTruthSet.rows.length === 1 && noTruthSet.rows[0].offMs === null && !judgeHolds(noTruthSet).ok);
      is('HD5 judgeFixed carries the hold gate: healthy passes, an expired run fails, an omitted report fails', !failed(judgeFixed(healthy()), 'held exchanges') && failed(judgeFixed({ ...healthy(), holds: expiredSet }), 'held exchanges') && failed(judgeFixed({ ...healthy(), holds: null }), 'held exchanges'));
      // WI-5c ruling 1: the LEAD report. A clean exchange (leads:0) passes; a beat heard ahead of its picture (started) FAILS; a beat
      // silenced for a lead FAILS (never on time); no count, a count that disagrees, an unparseable lead mark, and a hold report from an
      // instrument without the lead fields all FAIL
      const leadClean = holdRows([hRec(811, [['heldExpired:0', 0, V], ['leads:0', 0, V]])]);
      is('LD1 a clean lead report (leads:0) passes the hold gate (twin of LD2-LD6)', judgeHolds(leadClean).ok && leadClean.leadReported === 1 && leadClean.leads.length === 0, judgeHolds(leadClean).detail);
      const leadStarted = holdRows([hRec(812, [['heldExpired:0', 0, V], ['lead:contact-1:started', 0, V + 1196], ['leads:1', 0, V]])]);
      is('LD2 a beat heard ahead of its picture (lead:contact-1:started) FAILS the gate', leadStarted.leads.length === 1 && leadStarted.leads[0].started && !judgeHolds(leadStarted).ok, judgeHolds(leadStarted).detail);
      const leadSilenced = holdRows([hRec(813, [['heldExpired:0', 0, V], ['lead:contact-1:silenced', 0, V + 1150], ['lead:koCall:silenced', 1, V + 1150], ['leads:2', 0, V]])]);
      is('LD3 beats SILENCED for a lead (contact 1 and its KO call) FAIL the gate (a silent beat is never on time)', leadSilenced.leads.length === 2 && !judgeHolds(leadSilenced).ok);
      const leadAbsent = holdRows([hRec(814, [['heldExpired:0', 0, V]])]);
      const leadMismatch = holdRows([hRec(815, [['heldExpired:0', 0, V], ['leads:1', 0, V]])]);
      const leadBad = holdRows([hRec(816, [['heldExpired:0', 0, V], ['lead:contact-1:early', 0, V], ['leads:1', 0, V]])]);
      is('LD4 no lead count, a count that disagrees with the marks, and an unparseable lead mark each FAIL', leadAbsent.leadUnreported === 1 && !judgeHolds(leadAbsent).ok && leadMismatch.unparsed.length === 1 && !judgeHolds(leadMismatch).ok && leadBad.unparsed.length >= 1 && !judgeHolds(leadBad).ok);
      const oldInstrument = { rows: [], unparsed: [], reported: 3, unreported: 0, expired: 0, expiredIn: [] };
      is('LD5 a hold report WITHOUT the lead fields (an instrument from before WI-5c) FAILS', !judgeHolds(oldInstrument).ok && judgeHolds({ ...oldInstrument, leads: [], leadReported: 3, leadUnreported: 0 }).ok);
      is('LD6 judgeFixed carries the lead gate: a run with one started lead fails, the healthy twin passes', failed(judgeFixed({ ...healthy(), holds: leadStarted }), 'held exchanges') && !failed(judgeFixed({ ...healthy(), holds: leadClean }), 'held exchanges'));
    }
    is('CS1 judgeFixed fails a run with a chord split, and a run that does not report the counter; 0 passes', failed(judgeFixed({ ...healthy(), chordSplits: 1 }), 'no chord split') && failed(judgeFixed({ ...healthy(), chordSplits: null }), 'no chord split') && !failed(judgeFixed(healthy()), 'no chord split'));
    is('VT18 the veto mark accepts the GUARD and SOUNDING reasons and judges them like any veto', vetoRows([vRec(693, [['veto:contact-1:40:guard', 1, V + 1204], ['vetoes:1', 0, V + 1300]])]).rows[0]?.reason === 'guard' && vetoRows([vRec(694, [['veto:swing:12:sounding', 0, V + 888], ['vetoes:1', 0, V + 1300]])]).rows[0]?.reason === 'sounding');
    // ---- the refinement's direction, judged live (ruling WI-5b-R4) ----
    const mv = (id, beatId, deltaMs, newTime, truthShift) => vRec(id, [[`moved:${beatId}:refine:${deltaMs.toFixed(1)}`, 0, V + newTime], ['vetoes:0', 0, V + 1300]], truthShift);
    const towardSet = refineRows(Array.from({ length: 12 }, (_, k) => mv(400 + k, 'contact-1', 10, 1204 + 10, 12))); // truth V+1216: -12 -> -2
    is('RF0 refinement moves toward the truth (bound time -12 -> -2 ms, n=12) pass the direction gate', towardSet.rows.length === 12 && towardSet.rows.every((x) => Math.abs(x.errBefore + 12) < 1e-9 && Math.abs(x.errAfter + 2) < 1e-9) && judgeRefines(towardSet).ok, judgeRefines(towardSet).detail);
    const awaySet = refineRows(Array.from({ length: 12 }, (_, k) => mv(420 + k, 'contact-1', 10, 1204 + 10, 0))); // truth V+1204: 0 -> +10
    is('RF1 refinement moves AWAY from the truth (0 -> +10 ms) FAIL the direction gate', !judgeRefines(awaySet).ok);
    // WI-5b-R7: the same on CONTACT-0 moves (no i >= 1 rows, so only the pooled direction gate can fail it)
    const awayC0 = refineRows(Array.from({ length: 12 }, (_, k) => mv(480 + k, 'contact-0', 10, 958 + 10, 0)));
    is('RF1b contact-0 refinement moves AWAY (0 -> +10 ms, no i >= 1 rows) FAIL the pooled direction gate', awayC0.rows.length === 12 && awayC0.rows.every((x) => x.beatId === 'contact-0') && !judgeRefines(awayC0).ok, judgeRefines(awayC0).detail);
    // fewer than REFINE_MIN_N moves: the direction is NOT judged (an INFO, never a pass of the direction), unless the handful already leans
    // the wrong way, which FAILS at any n; no move at all is not judged either
    const nine = judgeRefines(refineRows(Array.from({ length: 9 }, (_, k) => mv(440 + k, 'contact-1', 10, 1214, 12))));
    const nineWrong = judgeRefines(refineRows([...Array.from({ length: 4 }, (_, k) => mv(450 + k, 'contact-1', 10, 1214, 12)), ...Array.from({ length: 5 }, (_, k) => mv(455 + k, 'contact-1', 10, 1214, 0))]));
    const none = judgeRefines(refineRows([vRec(463, [['vetoes:0', 0, V + 1300]])]));
    {
      // WI-5b-R7 (MED4): i >= 1 gated on its own at n >= 10. 30 contact-0 moves toward + 10 contact-1 moves AWAY pass the pooled count
      // (30 vs 10) but FAIL the i >= 1 stratum; the twin (10 contact-1 moves toward) passes; 9 contact-1 away among 30 toward are not
      // judged alone (pooled verdict only)
      const c0Toward = Array.from({ length: 30 }, (_, k) => mv(1500 + k, 'contact-0', 10, 958 - 2, -12));
      const i1Away = Array.from({ length: 10 }, (_, k) => mv(1600 + k, 'contact-1', 10, 1204 + 10, 0));
      const i1Toward = Array.from({ length: 10 }, (_, k) => mv(1700 + k, 'contact-1', 10, 1214, 12));
      const mixed = judgeRefines(refineRows([...c0Toward, ...i1Away]));
      const twin = judgeRefines(refineRows([...c0Toward, ...i1Toward]));
      const nineAway = judgeRefines(refineRows([...c0Toward, ...i1Away.slice(0, 9)]));
      is('RF9 the i >= 1 refinement is gated ON ITS OWN at n >= 10: 10 away among 30 contact-0 toward FAILS; 10 toward passes; 9 away is not judged alone', !mixed.ok && /i>=1 on its own: JUDGED.*FAILS/.test(mixed.detail) && twin.ok && nineAway.ok && /not judged alone/.test(nineAway.detail), `${mixed.detail} || ${twin.detail}`);
    }
    is('RF2 nine moves all toward: NOT judged (judged false, an INFO line); nine leaning AWAY (5 vs 4) FAIL and count as judged; zero moves: not judged; >= 10 toward: judged PASS', nine.ok && nine.judged === false && !nineWrong.ok && nineWrong.judged === true && none.ok && none.judged === false && judgeRefines(towardSet).judged === true && REFINE_MIN_N === 10, JSON.stringify([nine.judged, nineWrong.judged, none.judged]));
    is('RF2b judgeFixed marks a not-judged direction as INFO (it never counts as a check passed on evidence) and a leaning-wrong handful as a failure', judgeFixed({ ...healthy(), refines: refineRows(Array.from({ length: 9 }, (_, k) => mv(470 + k, 'contact-1', 10, 1214, 12))) }).checks.some((c) => c.name.startsWith('the refinement moves') && c.info === true && c.ok) && failed(judgeFixed({ ...healthy(), refines: refineRows([...Array.from({ length: 4 }, (_, k) => mv(480 + k, 'contact-1', 10, 1214, 12)), ...Array.from({ length: 5 }, (_, k) => mv(485 + k, 'contact-1', 10, 1214, 0))]) }), 'the refinement moves'));
    const odd = refineRows([mv(460, 'contact-1', 10, 1214, 12), vRec(461, [['moved:contact-1:guess:10.0', 0, V + 1214], ['vetoes:0', 0, V + 1300]])]);
    is('RF3 an unparseable move mark is listed and FAILS the gate', odd.unparsed.length === 1 && !judgeRefines({ ...towardSet, unparsed: odd.unparsed }).ok);
    const other = refineRows([vRec(462, [['moved:contact-1:hitstop:10.0', 0, V + 1214], ['vetoes:0', 0, V + 1300]], 12)]);
    is('RF4 only cause `refine` is judged (a hitstop re-anchor move is not the refinement)', other.rows.length === 0 && other.unparsed.length === 0);
    is('RF5 judgeFixed carries the direction gate: healthy passes, an away set fails, an omitted report fails', !failed(judgeFixed(healthy()), 'the refinement moves') && failed(judgeFixed({ ...healthy(), refines: awaySet }), 'the refinement moves') && failed(judgeFixed({ ...healthy(), refines: null }), 'the refinement moves'));
  }
  // ---- BLOCK WON BY A SPECIAL (WI-5b): no parry is demanded, and it is not counted as a parry exchange ----
  {
    const B = 50000;
    const mk = (state) => ({ id: 120, path: 'clipHit', outcomeKind: 'hit', move: 'block', roundEnding: true, hitstopMs: 120, windowMs: 2400, beginPerf: B, shield: false,
      clips: [{ side: 'p2', fighterId: 'g', state, take: 1, url: 'u', contactsClipMs: [1300], frames: [[0.02, B + 10, B + 5], [1.3, B + 650, B + 645]] }],
      beats: [{ index: 0, kind: 'contact', nominalMs: 650, final: true, clamped: false, firedPerf: B + 650, rafPerf: B + 660 }] });
    const imp = { cueId: 'contact-0/p2/specialContact', kind: 'contact', intendedPerf: B + 650, ctxStart: 60, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule', loggedPerf: B };
    const ko = { ...imp, cueId: 'contact-0/global/koSweet', kind: 'koSweet' };
    const onset = { ctxS: 60.006, perf: B + 656, reattack: false, prevCtxS: null };
    const sp = audioRows([mk('special')], [imp, ko], [onset], [{ kind: 'contact', startCtx: 60 }, { kind: 'koSweet', startCtx: 60 }]);
    is('BC1 a block won by the SPECIAL demands no parry: nothing missing', sp.missingCue.length === 0 && sp.missingOnset.length === 0 && sp.rows.length === 2, JSON.stringify([sp.missingCue.map((m) => m.slot), sp.rows.length]));
    const plain = audioRows([mk('attack_block')], [imp, ko], [onset]);
    is('BC2 control: the same exchange as a plain block-counter DOES demand the tink (missing here)', plain.missingCue.some((m) => m.slot === 'parry'));
    is('BC3 liveness counts a block-counter as a parry exchange, a special block win not', liveness([mk('special')]).parries === 0 && liveness([mk('attack_block')]).parries === 1);
  }
  const oldDump = attributeOnsets([tink, smack], [{ ctxS: 30.006, perf: 7006 }, { ctxS: 30.096, perf: 7096 }]);
  is('an untagged (pre-WI-5a) dump attributes as before but reports tagged=false', oldDump.matched.length === 2 && oldDump.tagged === false);
  const tinkOnly = calibrationErrors([{ cueId: 't#1', family: 'block', counterCueId: 's#1' }], [tink, smack], [oPrimary], []);
  is('NEGATIVE CONTROL: the tink logged, the counter cue logged but muted (no second onset) gives 0 counter attributions', tinkOnly.blockParry.length === 1 && tinkOnly.blockCounter.length === 0 && tinkOnly.blockCued === 1, JSON.stringify([tinkOnly.blockParry.length, tinkOnly.blockCounter.length]));
  const strayRec = { ...rec, id: 31 };
  const arStray = audioRows([strayRec], [cue1('c0', 1250, 12)], [on(12.002, 1250.5), { ctxS: 12.8, perf: 1900, peak: 0.1, reattack: false, prevCtxS: null }, { ctxS: 99, perf: 99000, peak: 0.1, reattack: false, prevCtxS: null }]);
  is('a stray onset is assigned to the exchange window that holds it, or to none', arStray.strayOnsets === 2 && arStray.strayByExchange.length === 1 && arStray.strayByExchange[0].exchangeId === 31 && arStray.strayOutside === 1, JSON.stringify([arStray.strayByExchange, arStray.strayOutside]));
  const withStray = (o) => judgeFixed({ ...healthy(), stray: { ...cleanStray(), ...o } });
  is('fixed mode fails on one stray onset', failed(withStray({ total: 1, inExchanges: [{ exchangeId: 1, n: 1 }] }), 'no stray onset'));
  is('fixed mode fails on a stray onset outside every exchange', failed(withStray({ total: 1, outside: 1 }), 'no stray onset'));
  is('fixed mode fails on a re-attack-only attribution even when no stray remains', failed(withStray({ reattackOnly: 1 }), 'no stray onset'));
  is('fixed mode fails when the onsets carry no tags (an instrument older than WI-5a)', failed(withStray({ tagged: false }), 'no stray onset'));
  is('fixed mode fails when no stray summary was supplied at all', failed(judgeFixed({ ...healthy(), stray: null }), 'no stray onset'));

  // ---- the CPU-load rule (WI-4 addition 6): the pure decision; the drivers' retry loop is tested in qa-sync-selftest ----
  is('load rule: exactly the declared threshold is acceptable, above it is discarded, unreadable is discarded', loadDecision(CPU_BEFORE_MAX_PCT).ok && !loadDecision(CPU_BEFORE_MAX_PCT + 0.1).ok && !loadDecision(null).ok && !loadDecision(Number.NaN).ok && loadDecision(0).ok && CPU_BEFORE_MAX_PCT === 85);
  // ---- FIX ROUND: the presence window is a FIXED number, not the constant +- 40 (V1, V1b, V7) ----
  is('PRESENCE_MATCH_MS is pinned at 150', PRESENCE_MATCH_MS === 150, String(PRESENCE_MATCH_MS));
  const presenceAt = (rc, offsetMs) => {
    const cue = { cueId: 'p#1', kind: 'contact', intendedPerf: 1150 + offsetMs, ctxStart: 60, syncMs: 0, rate: 1, via: 'synth', disposition: 'schedule', loggedPerf: 1100 };
    return audioRows([rc], [cue], [{ ctxS: 60.002, perf: 1150 + offsetMs + 2 }]);
  };
  const clampedMt = { ...noFrames, id: 41, beats: [{ ...noFrames.beats[0], clamped: true }] }; // a clamped beat fired at 1150: its truth IS that time
  const cssMt = { ...noFrames, id: 42, path: 'cssStrike', clips: [], beats: [{ ...noFrames.beats[0] }] };
  for (const [label, rc, src] of [['missing-truth', mtRec, 'missing-truth'], ['CLAMPED', clampedMt, 'clamped-beat'], ['css', cssMt, 'css-beat']]) {
    for (const off of [0, 100, 150, -100, -150]) {
      const r = presenceAt(rc, off);
      is(`${label} beat: a cue ${off} ms from its dispatch time is within the window (present)`, r.missingCue.length === 0 && r.missingOnset.length === 0, JSON.stringify({ mc: r.missingCue.length, mo: r.missingOnset.length }));
    }
    for (const off of [151, 190, -190, 900]) {
      const r = presenceAt(rc, off);
      is(`${label} beat: a cue ${off} ms from its dispatch time is OUTSIDE the window: the beat counts as missing a cue`, r.missingCue.length === 1 && r.missingCue[0].source === src, JSON.stringify({ mc: r.missingCue.map((m) => m.source) }));
    }
  }
  const gate190 = judgeFixed({ ...healthy(), missingCue: presenceAt(clampedMt, 190).missingCue });
  is('judgeFixed fails on a CLAMPED beat whose only cue is 190 ms away', failed(gate190, 'no contact / clash / KO / parry beat'));

  // ---- FIX ROUND: tagged means EVERY onset, in the library and (through audioRows) in the driver ----
  const tg = (reattack) => ({ ctxS: 1, perf: 1, reattack, prevCtxS: null });
  is('onsetsTagged: all tagged -> true; one untagged among tagged -> false; none -> false', onsetsTagged([tg(false), tg(true)]) && !onsetsTagged([tg(false), { ctxS: 2, perf: 2 }]) && !onsetsTagged([]));
  is('attributeOnsets reports tagged=false when ONE onset is untagged', attributeOnsets([tink], [oPrimary, { ctxS: 40, perf: 9000 }]).tagged === false);
  is('audioRows carries the library `tagged` (one untagged stray onset -> false)', audioRows([strayRec], [cue1('c0', 1250, 12)], [{ ...on(12.002, 1250.5), reattack: false, prevCtxS: null }, { ctxS: 12.8, perf: 1900 }]).tagged === false);

  // ---- FIX ROUND: the clamped ceiling on clash beats ----
  const clampShare = (rvfc, clampedN) => {
    const h = healthy();
    h.share = { ...h.share, clash: { rvfc, missing: 0, clamped: clampedN }, clashShare: 1 };
    return judgeFixed(h);
  };
  is('clamped clash beats at 25 % of all pass the ceiling, at 26 % they fail', !failed(clampShare(75, 25), 'clamped share of ALL clash beats') && failed(clampShare(74, 26), 'clamped share of ALL clash beats'));
  is('a run whose clash beats are all clamped fails the ceiling (and the share floor)', failed(clampShare(0, 10), 'clamped share of ALL clash beats'));
  is('CLASH_CLAMPED_MAX is declared at 0.25', CLASH_CLAMPED_MAX === 0.25);

  // ---- FIX ROUND: the i = 2 manifest-scan control ----
  is('i2Decision: a scan that finds only 1 contact per take is a BROKEN scan (abort); 0 as well', i2Decision(1, 0).abort !== null && i2Decision(0, 0).abort !== null && i2Decision(undefined, 0).abort !== null);
  is('i2Decision: the known maximum (2) is a documented gap, not an abort', i2Decision(2, 0).abort === null && i2Decision(2, 0).gap === true);
  is('i2Decision: a 3-contact take with no i = 2 row aborts; with rows it passes', i2Decision(3, 0).abort !== null && i2Decision(3, 4).abort === null && i2Decision(3, 4).gap === false);
  is('KNOWN_MAX_CONTACTS is declared at 2', KNOWN_MAX_CONTACTS === 2);

  // ---- FIX ROUND: the load rule is judged on max(cpuBefore, cpuAfter) ----
  is('load rule: a session quiet at the start and saturated at the end is discarded', !loadDecision(40, 90).ok && !loadDecision(90, 40).ok && loadDecision(40, 85).ok && loadDecision(85, 85).ok && !loadDecision(40, 85.1).ok);
  is('load rule: an unreadable end load is discarded, an omitted cpuAfter (old dump) judges on cpuBefore', !loadDecision(40, null).ok && !loadDecision(null, 40).ok && loadDecision(40).ok && !loadDecision(90).ok);
  return fails;
}
