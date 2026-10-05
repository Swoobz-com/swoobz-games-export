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
export const FIXED = Object.freeze({ median: 15, p95: 30, max: 50, i1P95: 30, swingMedian: 25, swingP95: 40, swingMin: 15, shortC0rMs: 150 });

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
    } else if (beat.clamped) {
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
export function attributeOnsets(cues, onsets, { earlyMs = ATTRIBUTION.earlyMs, lateMs = ATTRIBUTION.lateMs } = {}) {
  const cand = cues
    .filter((c) => IMPACT_KINDS.has(c.kind) && c.ctxStart !== null && c.via !== 'none' && (c.disposition === 'schedule' || c.disposition === 'late-play'))
    .map((c) => ({ cue: c, at: expectedSyncCtx(c) }))
    .sort((a, b) => a.at - b.at);
  const used = new Set();
  const matched = [];
  const unmatchedCues = [];
  for (const { cue, at } of cand) {
    let best = null;
    for (let k = 0; k < onsets.length; k += 1) {
      if (used.has(k)) continue;
      const dMs = (onsets[k].ctxS - at) * 1000;
      if (dMs < -earlyMs || dMs > lateMs) continue;
      if (best === null || Math.abs(dMs) < Math.abs(best.dMs)) best = { k, dMs };
    }
    if (best) {
      used.add(best.k);
      matched.push({ cue, onset: onsets[best.k], detectLagMs: best.dMs, k: best.k });
    } else unmatchedCues.push(cue);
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
  return { matched, unmatchedCues, strayOnsets: strayList.length, strayList, reattackOnly, tagged: onsetsTagged(onsets) };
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
export function audioRows(exchanges, cues, onsets) {
  const att = attributeOnsets(cues, onsets);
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
    const isBlockCounter = rec.path === 'clipHit' && rec.move === 'block';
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
      else if (onset) rows.push({ ...rec2, err: onset.perf - d.b.truthPerf, onsetPerf: onset.perf, truthPerf: d.b.truthPerf });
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

/** Swing error vs CONTACT truth (N1): swingTruth = max(anchorTruth, truth(contact_0) - 60); clash swings use clash truth - 60. */
export function swingRows(exchanges, cues, swings) {
  const rows = [];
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
      const truth = rec.path === 'clipClash' ? c0.truthPerf - WHOOSH_LEAD_MS : Math.max(Number.isFinite(anchorTruth) ? anchorTruth : -Infinity, c0.truthPerf - WHOOSH_LEAD_MS);
      rows.push({ exchangeId: rec.id, cueId: cue.cueId, via: cue.via, source: c0.source, c0rMs: Number.isFinite(c0rMs) ? c0rMs : null, err: swings[k].peakPerf - truth });
    }
  }
  return rows;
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
    if (rec.outcomeKind === 'hit' && rec.move === 'block') parries += 1;
  }
  return { contacts, contactsI1, clashes, koFinals, parries, reduced };
}

export const LIVENESS_MIN = Object.freeze({ contacts: 30, contactsI1: 5, clashes: 2, koFinals: 1, parries: 1, reduced: 1 });
export const MEASURED_MIN = Object.freeze({ ...LIVENESS_MIN, measuredPairs: MIN_MEASURED_PAIRS });

export function livenessFailures(l, min = LIVENESS_MIN) {
  return Object.keys(min).filter((k) => !(l[k] >= min[k])).map((k) => `${k}=${l[k]} (< ${min[k]})`);
}

/** Liveness counted on MEASURED pairs only: rows with rVFC truth AND an attributed onset (reduced rows: nominal truth). */
export function livenessMeasured(rows) {
  const r = rows.filter((x) => isRvfc(x.source));
  return {
    contacts: r.filter((x) => x.slot === 'contact').length,
    contactsI1: r.filter((x) => x.slot === 'contact' && x.i >= 1).length,
    clashes: r.filter((x) => x.slot === 'clash').length,
    koFinals: r.filter((x) => x.slot === 'ko').length,
    parries: r.filter((x) => x.slot === 'parry').length,
    reduced: rows.filter((x) => x.path === 'reduced').length,
    measuredPairs: r.length,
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
 * stray: { total, inExchanges: [{ exchangeId, n }], outside, reattackOnly, tagged } summed over the run-A sessions.
 */
export function judgeFixed({ rows, missingCue, missingOnset, share, swingRows: sw = [], swingVia = 'any', stray = null }) {
  const checks = [];
  const add = (name, ok, detail) => checks.push({ name, ok, detail });
  add('rVFC truth share of clipHit contacts >= 80%', share.share >= RVFC_SHARE_MIN, `${(share.share * 100).toFixed(1)}% (${share.clipHit.rvfc} rVFC, ${share.clipHit.missing} missing-truth, ${share.clipHit.clamped} clamped)`);
  const cl = share.clash ?? { rvfc: 0, missing: 0, clamped: 0 };
  const clashShare = share.clashShare ?? (cl.rvfc + cl.missing ? cl.rvfc / (cl.rvfc + cl.missing) : 0);
  add(`rVFC truth share of clash beats >= ${CLASH_SHARE_MIN * 100}% (BOTH clips must show the contact frame)`, cl.rvfc + cl.missing > 0 && clashShare >= CLASH_SHARE_MIN,
    `${(clashShare * 100).toFixed(1)}% (${cl.rvfc} rVFC, ${cl.missing} missing-truth, ${cl.clamped} clamped)`);
  const clAll = cl.rvfc + cl.missing + cl.clamped;
  add(`clamped share of ALL clash beats <= ${CLASH_CLAMPED_MAX * 100}% (the rVFC share above excludes clamped beats from its denominator)`, clAll > 0 && cl.clamped / clAll <= CLASH_CLAMPED_MAX,
    `${cl.clamped}/${clAll} = ${clAll ? ((cl.clamped / clAll) * 100).toFixed(1) : 'n/a'}%`);
  const judged = rows.filter((r) => (isRvfc(r.source) || r.path === 'reduced') && stratumOf(r) !== 'other');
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
  const sl = swingLiveness(sw, swingVia);
  add(`swing liveness (N6, required from WI-5): >= ${FIXED.swingMin} measured swings, >= 1 with c0r < ${FIXED.shortC0rMs} ms`, sl.measured >= FIXED.swingMin && sl.short >= 1, `${sl.measured} measured, ${sl.short} short`);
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
  const cleanStray = () => ({ total: 0, inExchanges: [], outside: 0, reattackOnly: 0, tagged: true });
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
    const swing = Array.from({ length: 16 }, (_, k) => ({ source: 'rvfc', via: 'synth', c0rMs: k < 2 ? 120 : 600, err: k % 2 ? 5 : -5 }));
    return {
      rows: rs, missingCue: [], missingOnset: [],
      share: { share: 0.95, clipHit: { rvfc: 95, missing: 5, clamped: 0 }, clash: { rvfc: 12, missing: 1, clamped: 0 }, clashShare: 12 / 13 },
      swingRows: swing, stray: cleanStray(),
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
