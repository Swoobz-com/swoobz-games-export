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

/**
 * Attribute tap onsets to cue-log entries one-to-one by context time. Impact family only (window: see ATTRIBUTION).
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
      matched.push({ cue, onset: onsets[best.k], detectLagMs: best.dMs });
    } else unmatchedCues.push(cue);
  }
  return { matched, unmatchedCues, strayOnsets: onsets.filter((_, k) => !used.has(k)).length };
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
 * detected onset is `missingOnset`; a clip beat with no contact frame is `missingTruth` (no demand is made of it).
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
    }
    const demands = [];
    for (const b of beats) {
      if (b.truthPerf === null) {
        if (b.source === 'missing-truth') missingTruth.push({ ...base, beatKind: b.kind, i: b.index });
        continue;
      }
      if (b.kind === 'clash') demands.push({ b, slot: 'clash' });
      else if (b.kind === 'parry') demands.push({ b, slot: 'parry' });
      else {
        demands.push({ b, slot: 'contact' });
        if (b.final && rec.roundEnding) demands.push({ b, slot: 'ko' });
      }
    }
    const triples = [];
    for (const d of demands) for (const c of mine) if (SLOT_OF_CUE[c.kind] === d.slot) triples.push({ d, c, dist: Math.abs(c.intendedPerf - d.b.truthPerf) });
    triples.sort((x, y) => x.dist - y.dist);
    const servedDemand = new Set();
    const servedCue = new Set();
    for (const { d, c } of triples) {
      if (servedDemand.has(d) || servedCue.has(c)) continue;
      servedDemand.add(d);
      servedCue.add(c);
      const onset = onsetOf.get(c);
      const rec2 = { ...base, slot: d.slot, cueId: c.cueId, cueKind: c.kind, beatKind: d.b.kind, i: d.b.index, final: d.b.final, source: d.b.source };
      if (onset) rows.push({ ...rec2, err: onset.perf - d.b.truthPerf, onsetPerf: onset.perf, truthPerf: d.b.truthPerf });
      else missingOnset.push(rec2);
    }
    for (const d of demands) if (!servedDemand.has(d)) missingCue.push({ ...base, slot: d.slot, cueKind: null, beatKind: d.b.kind, i: d.b.index, final: d.b.final, source: d.b.source });
    for (const c of mine) if (!servedCue.has(c)) unassignedCues.push({ cueId: c.cueId, kind: c.kind, exchangeId: rec.id });
  }
  const unattributedByKind = {};
  for (const c of att.unmatchedCues) if (!isCal(c)) unattributedByKind[c.kind] = (unattributedByKind[c.kind] ?? 0) + 1;
  return { rows, missingCue, missingOnset, missingTruth, unassignedCues, unattributedByKind, strayOnsets: att.strayOnsets, heardCount: att.matched.length };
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
 * input: { rows, missingCue, missingOnset, share (clipTruthShare), swingRows, swingVia }.
 * Dispatch / css / clamped rows are counted and reported, never judged: they cannot rescue a failing stratum.
 */
export function judgeFixed({ rows, missingCue, missingOnset, share, swingRows: sw = [], swingVia = 'any' }) {
  const checks = [];
  const add = (name, ok, detail) => checks.push({ name, ok, detail });
  add('rVFC truth share of clipHit contacts >= 80%', share.share >= RVFC_SHARE_MIN, `${(share.share * 100).toFixed(1)}% (${share.clipHit.rvfc} rVFC, ${share.clipHit.missing} missing-truth, ${share.clipHit.clamped} clamped)`);
  const judged = rows.filter((r) => (isRvfc(r.source) || r.path === 'reduced') && stratumOf(r) !== 'other');
  const notJudged = rows.length - judged.length;
  for (const name of STRATA) {
    const errs = judged.filter((r) => stratumOf(r) === name).map((r) => r.err);
    const a = absStats(errs);
    if (!errs.length) {
      add(`stratum ${name}: has measured pairs`, false, 'n=0 (a stratum with no rVFC-truth pairs is not a pass)');
      continue;
    }
    const ok = a.median <= FIXED.median && a.p95 <= FIXED.p95 && a.max <= FIXED.max;
    add(`stratum ${name}: |median| <= ${FIXED.median}, p95 <= ${FIXED.p95}, max <= ${FIXED.max} ms`, ok, `|median| ${r1(a.median)}, p95 ${r1(a.p95)}, max ${r1(a.max)}, n=${a.n}`);
  }
  const i1 = absStats(judged.filter((r) => r.slot === 'contact' && r.i >= 1).map((r) => r.err));
  add(`contacts at i >= 1: p95 <= ${FIXED.i1P95} ms`, i1.n > 0 && i1.p95 <= FIXED.i1P95, `p95 ${r1(i1.p95)}, n=${i1.n}`);
  const gone = [...missingCue, ...missingOnset].filter((m) => isRvfc(m.source) && (m.slot === 'contact' || m.slot === 'clash' || m.slot === 'ko'));
  const by = (f) => gone.filter(f).length;
  add('no contact / clash / KO beat with rVFC truth lacks a cue or an onset (i = 0, i >= 1 and clash alike)', gone.length === 0,
    `${gone.length} missing: i=0 ${by((m) => m.slot === 'contact' && m.i === 0)}, i>=1 ${by((m) => m.slot === 'contact' && m.i >= 1)}, clash ${by((m) => m.slot === 'clash')}, KO ${by((m) => m.slot === 'ko')}`);
  const live = livenessMeasured(rows);
  const fails = livenessFailures(live, MEASURED_MIN);
  add('liveness counted on measured pairs (rVFC truth AND an attributed onset), incl. >= 60 pairs', fails.length === 0, fails.length ? fails.join(', ') : JSON.stringify(live));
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
  const healthy = () => {
    const rs = [];
    let id = 0;
    const add = (n, o) => {
      for (let k = 0; k < n; k += 1) rs.push({ exchangeId: ++id, path: 'clipHit', slot: 'contact', i: 0, source: 'rvfc', err: k % 2 ? 4 : -4, ...o });
    };
    add(40, {});
    add(8, { i: 1 });
    add(12, { path: 'clipClash', slot: 'clash' });
    add(6, { slot: 'parry', source: 'rvfc-90' });
    add(6, { slot: 'ko' });
    add(3, { path: 'reduced', source: 'nominal' });
    const swing = Array.from({ length: 16 }, (_, k) => ({ source: 'rvfc', via: 'synth', c0rMs: k < 2 ? 120 : 600, err: k % 2 ? 5 : -5 }));
    return { rows: rs, missingCue: [], missingOnset: [], share: { share: 0.95, clipHit: { rvfc: 95, missing: 5, clamped: 0 } }, swingRows: swing };
  };
  const jOk = judgeFixed(healthy());
  is('fixed mode passes a healthy synthetic set', jOk.pass, JSON.stringify(jOk.checks.filter((c) => !c.ok)));
  const hs = healthy();
  hs.rows = hs.rows.map((r) => (r.slot === 'clash' ? { ...r, err: 20 } : r)); // fails |median| <= 15 on its own; counted together with 60 zero rows it would pass
  for (let k = 0; k < 60; k += 1) hs.rows.push({ exchangeId: 900 + k, path: 'clipClash', slot: 'clash', i: 0, source: 'clamped-beat', err: 0 });
  const jRescue = judgeFixed(hs);
  is('zero-error dispatch/clamped rows do NOT rescue a failing clash stratum', !jRescue.pass && jRescue.checks.some((c) => !c.ok && c.name.startsWith('stratum clash')), JSON.stringify(jRescue.checks.filter((c) => !c.ok).map((c) => c.name)));
  const hm = healthy();
  hm.missingOnset.push({ slot: 'contact', i: 0, source: 'rvfc', path: 'clipHit' });
  const jMiss = judgeFixed(hm);
  is('a missing i=0 onset fails fixed mode', !jMiss.pass && jMiss.checks.some((c) => !c.ok && c.name.startsWith('no contact / clash / KO beat')));
  const hc = healthy();
  hc.missingCue.push({ slot: 'clash', i: 0, source: 'rvfc', path: 'clipClash' });
  is('a missing clash cue fails fixed mode', !judgeFixed(hc).pass);
  const hsh = healthy();
  hsh.share = { share: 0.5, clipHit: { rvfc: 50, missing: 50, clamped: 0 } };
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
  return fails;
}
