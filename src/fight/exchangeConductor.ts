// ExchangeConductor: the per-exchange runtime that turns a pure ExchangePlan into ABSOLUTE beat times
// (performance.now() ms) and owns them for the exchange's lifetime (AUDIO-SPEC r3 A1, A3, A4).
//
// The clock is INJECTED (`now`, `setTimer`, `clearTimer`), so every decision here is node-tested with a
// fake clock in exchangeConductor.test.ts. No React, no DOM, no provider, no RNG, no money.
//
// One beat has exactly ONE time at every moment, and every consumer holds it:
//   - `onBeatTimeKnown(beat)` at COMMIT: the audio consumer (WI-5) schedules ahead at `beat.perf`;
//   - `onBeatMoved(beat, prevPerf)` at RE-COMMIT: the beat moved as a unit (audio stops + reschedules);
//   - `onBeat(beat, info)` when the beat's time arrives: the visual consumer fires (today's `at(fn, t)`).
// The visual timer is armed at the bound (binding) time and is re-armed by a re-commit in the same call, so
// sound and sight cannot disagree about when a beat happens.
//
// Timeline of one exchange:
//   1. start(): dispatchPerf = resolveStartPerf = now. Per anchor clock a DEADLINE timer is armed.
//   2. The anchor of a clock RESOLVES at the earlier of its first sample (a video frame via videoSample, or
//      the first stage frame via stageFrame) and its deadline (anchor = dispatchPerf, mode 'nominal').
//      WI-5b-R6: that nominal fallback is for the STAGE clock only. A VIDEO clock that has not presented a frame by its deadline is
//      HELD: nothing of the exchange binds (no cue scheduled, no fx timer armed) until its first presented frame resolves it, up to
//      the hold cap (holdExpiry). Past the cap the clock resolves at the expiry ('expired') and the exchange plays SILENT: the fx
//      still run on that anchor (contact 0 lands exactly at the window's latest beat time) so the round's presentation completes
//      inside the resolve window, but no sound of the exchange is scheduled. The provider's clocks are never involved.
//   3. When every clock the plan needs is resolved, beat times are computed with the planner's own
//      resolveBeatTimes (A2 clamp included). NOTHING commits before this point (A3.5).
//   4. Commit: contact 0 (the clash beat on a clash path) and every beat BEFORE it (start / exert / swing / parry: all
//      derived from the same anchor, so their accepted re-anchor IS the resolution) commit at resolution; every later
//      beat at the earlier of its accepted re-anchor and max(resolution, T - COMMIT_LEAD_MS). (WI-5, measured: see
//      PRE_CONTACT_COMMIT below.)
//      A beat whose time is already past at commit fires immediately (late) and says so.
//   5. Re-anchor (clipHit): after each hitstop ends, the FIRST attacker video sample predicts every
//      not-yet-fired contact. A correction outside [-40, +250] ms is rejected. The next contact commits
//      at its accepted re-anchor; a bound beat moves only if |dT| >= 8 ms AND
//      now <= min(T, T') - 25 ms (the re-commit rule), and then it moves for ALL consumers at once:
//      first EVERY consumer is asked (canMove, the veto round) and nothing moves if one refuses; then every
//      consumer executes (onBeatMoved), and if one cannot (returns false) the beat goes back to T for all of
//      them and the visual timer is never re-armed (WI-5b-R4: no post-move check can split sight from sound).
//      Refinement (ANCHOR_REFINE_LEAD_MS): at T - 100 the median implied anchor of the playing frames re-anchors
//      contact 0 (clipHit), the clash (clipClash, per side), and each contact i >= 1 from the frames shown since
//      the hitstop before it ended, through the same rule.
//   6. `waiting` (after the anchor) marks that video stalled: no re-anchor or stall check chases it until it
//      presents a frame again (a start-up `waiting` before the anchor is the restart's own seek: not counted).
//   7. dispose() cancels every timer; nothing fires afterwards.
//
// Derived visual timers (A4) are registered with `after(beatId, offsetMs, fn)` and armed when their beat
// FIRES, at firedPerf + offset. A re-commit therefore moves them with their beat, and a timer callback that
// runs a few ms late does not shorten the hitstop or the holds that follow it.
import { CLAMP_TAIL_MS, CLIP_RATE, EXERT_LEAD_MS, KO_CALL_DELAY_MS, PLAN_RESOLVE_KO_MS, WHOOSH_LEAD_MS, CHO } from './choreoConsts';
import { resolveBeatTimes } from './exchangePlan';
import type { Beat, ExchangePlan, Side } from './exchangePlan';

// ---- module consts (A3), real ms ------------------------------------------------------------------
/** Upper bound of the anchor deadline. */
export const ANCHOR_DEADLINE_MAX_MS = 150;
/** The least lead an audio cue needs; the deadline leaves this much before the first contact. */
export const AUDIO_MIN_LEAD_MS = 25;
/**
 * WI-5b-R6 (ruling 2), the HOLD CAP. A video clock with no presented frame by its deadline is held, never resolved on the nominal
 * timeline (which put sound and fx 1.4 s ahead of the picture on exchange 1005: gargoyle-spear special #1, KO, first frame at
 * +1440 ms). The hold ends at the first presented frame, or at the EARLIER of:
 *   (a) ANCHOR_HOLD_CAP_MS after the resolve start: the A2 window guard of the LONGEST window, W_KO - H_KO - CLAMP_TAIL_MS
 *       = 2400 - 120 - 40 = 2240 ms (A2: abs_i <= resolveStart + W - H - 40). No beat of any exchange may land later, so no hold may
 *       outlast it. Module const, from module consts only (RG-C5: no value input).
 *   (b) the moment a frame could no longer put the clock's FIRST contact (the clash, on a clash path) inside its own window:
 *       resolveStart + (W - H - RETURN_clash - CLAMP_TAIL_MS) - c0r. A frame later than that would CLAMP contact 0 to the window's
 *       latest time, i.e. sound it AHEAD of its picture: past this point the exchange plays silent rather than early. (A take whose
 *       first contact is beyond the window, c0r >= W - H - RETURN - 40, is clamped whatever the anchor, on the frame path too: its
 *       hold runs to latest - AUDIO_MIN_LEAD_MS, the last moment its clamped contact can still be scheduled.)
 * Both bounds come from the plan's timing (window, hitstop, the take's first contact), never from an amount.
 * Exchange 1005: W 2400, H 120, c0r 625 -> (b) = 2240 - 625 = 1615 ms, so its frame at +1440 is held and binds on the picture.
 */
export const ANCHOR_HOLD_CAP_MS = PLAN_RESOLVE_KO_MS - CHO.KO_HITSTOP_MS - CLAMP_TAIL_MS;

/**
 * WI-5b-R6 bound (b) of a held clock, ms after the resolve start, from the plan's own timing (pure; WI-5b-R7 exports it so a test pins
 * `holdBound <= ANCHOR_HOLD_CAP_MS` for EVERY registered take: the cap is a ceiling that never binds today, by construction).
 * How late a first frame may come and still put this clock's first contact ON its picture. A take whose first contact lies beyond the
 * window (c0r >= latestRel) is clamped to the window's latest time WHATEVER the anchor (A2, the same on the frame path): a late frame
 * cannot move it, so its hold runs until that contact's own audio lead (latest - AUDIO_MIN_LEAD_MS).
 */
export function holdBound(plan: ExchangePlan, c: AnchorClock): number {
  const ret = plan.path === 'clipClash' ? CHO.RETURN_MS : 0;
  const latestRel = Math.max(0, plan.windowMs - plan.hitstopMs - ret - CLAMP_TAIL_MS);
  const c0r = c === 'stage' ? 0 : (plan.firstContactMs[c] ?? 0);
  const free = latestRel - c0r;
  return free > 0 ? free : latestRel - AUDIO_MIN_LEAD_MS;
}
/** A beat commits this long before its time (unless an accepted re-anchor commits it sooner). */
export const COMMIT_LEAD_MS = 60;
/** A re-commit needs a move of at least this much... */
export const RECOMMIT_MIN_DELTA_MS = 8;
/** ...and must happen at least this long before both the old and the new time. */
export const RECOMMIT_GUARD_MS = 25;
/** The accepted re-anchor correction window, [min, max] ms. */
export const REANCHOR_ACCEPT_MIN_MS = -40;
export const REANCHOR_ACCEPT_MAX_MS = 250;
/**
 * A first video sample whose implied anchor lies more than this before dispatch is a STALE frame (an
 * element that showed a frame before the effect restarted it): clip time 0 cannot have been shown before
 * the restart was dispatched. Such a sample is ignored rather than trusted.
 */
export const STALE_ANCHOR_TOLERANCE_MS = 40;
/**
 * HITSTOP GATE (WI-4, measured). The contact's fx fire at the bound (binding) time T, but the video freeze starts
 * when the attacker's CONTACT FRAME has been presented (a sample with mediaTime >= the contact), so the
 * hitstop holds ON the contact frame. Measured in the first WI-4 run: freezing at T froze the frame BEFORE
 * the contact in 89 of 133 contacts (prediction vs presentation spread ~ +-20 ms), so the contact frame only
 * appeared after the whole hitstop (+H). If no such frame is reported within this window the freeze starts
 * anyway (two 2x-24fps frame steps plus margin). A clamped beat freezes at once (its truth is the beat).
 * The wait is also bounded so the freeze ENDS inside the window with its tail (latestFreezeStart): a gate
 * may never push a hitstop-off past W - 40 (clip clash: past W - RETURN - 40).
 */
export const HITSTOP_GATE_MAX_MS = 50;
/**
 * STALL WATCHDOG (WI-5c ruling 1; replaces the WI-4 single stall check at T - 30).
 * Measured: ~3% of hitstop resumes on the shared box show no frame for 120-240 ms (WI-4), and exchange 1007 of the WI-5b release
 * attempt 1 (thorn throw KO) showed none for 150 ms after the resume: contact 1 and its KO call sounded 267 ms ahead of their picture.
 * The single check ran at T - 30, but the audio source starts about one output latency (~50 ms) BEFORE its beat, so by then it was
 * already playing and the move was refused. The watchdog watches the attacker's frame CADENCE instead:
 *  - it arms only once the clip has shown STALL_CADENCE_MIN frame gaps of at most STALL_CADENCE_GAP_MS (a stream it has seen flowing:
 *    the `playing` fallback without rVFC, or a sparse feed, never arms it);
 *  - after contact 0 has fired (a MID-CLIP stall; contact 0 is the anchor refinement's), no attacker frame for STALL_GAP_MS while the
 *    video should be playing (never during a freeze, the freeze pauses it) is a stall: the next contact's picture cannot come before
 *    now + (its clip time - the last presented media)/CLIP_RATE (+ H per freeze still ahead). That lower bound is applied as a 'stall'
 *    re-anchor (same re-commit rule, every consumer moves as a unit) and re-applied every STALL_POLL_MS until a frame comes;
 *  - the frame that ends the stall re-anchors (kind 'stall', or the hitstop re-anchor if it is the first frame after a resume). Its
 *    acceptance window is measured from the PRE-stall prediction (the chase was a lower bound, not a measurement: a gap of dropped frames
 *    with the clock running is undone by the next frame), and the segment refinement restarts from that frame;
 *  - a beat the chase (or any late re-anchor) cannot move although its picture is more than LEAD_SILENCE_MS later than its bound time
 *    is SILENCED (ruling 1): its cue is cancelled, or, if its source started more than one render quantum ago, recorded as `leadStarted`.
 * Under a counted `waiting` nothing chases (A3.6) but a beat whose picture is known to be late is still silenced.
 */
export const STALL_GAP_MS = 50;
export const STALL_POLL_MS = 10;
export const STALL_CADENCE_GAP_MS = 45;
export const STALL_CADENCE_MIN = 3;
/** WI-5c ruling 1: the frame rule. A bound beat whose picture is known to be more than this later than its time is silenced. */
export const LEAD_SILENCE_MS = 40;
/**
 * ANCHOR REFINEMENT (WI-4 fix round, measured). One presented frame carries the display's vsync phase (a
 * 48 fps clip on a 60 Hz output: 0-12.5 ms) and any start-up jitter, so the first playing frame alone left
 * contact 0 a median 16.7 ms early on the loaded box (fix-round run 5). COMMIT_LEAD_MS before contact 0,
 * the MEDIAN implied anchor of every playing frame received so far (before contact 0's frame) re-anchors
 * contact 0 through the ordinary re-anchor: same acceptance window, same 8 ms / 25 ms re-commit rule, both
 * consumers move as a unit. Offline on the recorded frames: i=0 |drift| p95 47.1 -> 34.4 (run 5) and
 * 36.5 -> 23.3 (run 4), with no move blocked by the guard at this lead. Skipped while the video is stalled.
 * CLIP CLASH too (WI-5b fix round 3, verifier MAJOR): the clash beat is predicted from each side's FIRST playing frame, which
 * carries the same vsync phase and start-up jitter, and the clash stratum read |median| 14.1 / 15.7 ms EARLY (p95 33.8 / 35.9)
 * on the two round-2 runs while the refined clipHit contacts sat at 8-9 ms. At clash T - ANCHOR_REFINE_LEAD_MS the median
 * implied anchor of EACH side's playing frames (before that side's own first-contact frame) re-anchors the clash:
 * meet' = max_k(median_k + c0r_k), the same A2 clamp, the same |delta| >= 8 ms / 25 ms guard, both consumers as a unit.
 */
export const ANCHOR_REFINE_LEAD_MS = 180;
/**
 * WI-5b fix round 4 (orchestrator ruling WI-5b-R4, "toward truth or remove it"), measured offline on the round-3 dumps and live:
 *  - THE LEAD is 100 ms, no longer COMMIT_LEAD_MS (60). A refinement that moves a beat needs the audio to follow (both consumers
 *    as a unit), and the audio cue's source STARTS output-latency (46-52 ms measured, WI-3 ruling (d)) before its beat; the refine
 *    timer itself ran a median ~10 ms late. At T - 60 that left the audio < 3 ms, and it refused 22 of 47 accepted clash
 *    refinements and 36 contact-0 refinements in the round-3 audio run (each veto kept the unrefined, early time for sight AND
 *    sound). Offline the estimate is as good at T - 100 as at T - 60 (the frames it needs arrive early): clash |median| 10.3 / 6.2,
 *    p95 21.2 / 25.5 ms (vs 10.8 / 6.3, 22.2 / 26.3 at 60, and 13.4 / 14.7, 36.3 / 35.0 unrefined), on the two round-3 dumps.
 *  - REFINE_MIN_FRAMES: a median of one or two frames is the single-frame estimate the refinement exists to replace.
 *  - CONTACTS i >= 1 are refined too, from the attacker frames presented since the hitstop before them ended (the hitstop re-anchor
 *    rests on ONE post-resume frame, which carries the same vsync phase and restart jitter): offline i >= 1 p95 34.7 -> 24.7 and
 *    35.4 -> 29.7 ms, toward truth 10 / 11 against away 2 / 2 (moves >= 8 ms).
 * Direction, the ruling's test: every move it makes is judged against the rVFC truth at its BOUND time (what the audio plays and
 * the visual timer is armed at; the dispatch adds a ~10 ms timer lateness that is not the estimator's): offline toward / away
 * clash 40 / 11 and 30 / 4, contact 0 96 / 13 and 65 / 14; live (round-3 audio run, unvetoed clash refinements) 18 / 7.
 */
export const REFINE_MIN_FRAMES = 3;
/**
 * WI-5b-R5 (round-5 live evidence): on a CLIP CLASH each side's whoosh sits at its OWN strike, max(a_k, min(a_k + c0r_k, clash) - 60),
 * which can lie well before clash - 60 (a side whose own first contact comes before the meet). A refinement at clash - 180 then finds
 * that whoosh already PLAYING (its source starts ~92 ms before its beat), so it cannot follow its side's refined anchor: 7 of the 8
 * vetoes of the first round-5 visual run on the final code were such clash whooshes, kept 9-44 ms off ('sounding'). The clash
 * refinement therefore runs at the EARLIER of clash - ANCHOR_REFINE_LEAD_MS and, for every unfired whoosh, its time - this lead
 * (ANCHOR_REFINE_LEAD_MS - WHOOSH_LEAD_MS = 120: the same margin a contact-0 whoosh at T - 60 has at T - 180). A time already past
 * is skipped, and a refinement that finds too few frames for every side is re-armed once at clash - ANCHOR_REFINE_LEAD_MS.
 */
export const WHOOSH_REFINE_LEAD_MS = ANCHOR_REFINE_LEAD_MS - WHOOSH_LEAD_MS;
/** WI-5b-R5: the early refinement: on the 3rd playing frame, applied only for a correction of at least 30 ms (see maybeEarlyRefine). */
export const EARLY_REFINE_FRAMES = 3;
export const EARLY_REFINE_MIN_MS = 30;
/**
 * WI-5b-R5 (ruling 1): the LEAD is 180 ms. A contact-0 refinement moves contact 0 AND its pre-contact beats (swing T-60, parry T-90,
 * exert, start) in ONE atomic veto round: all of them move, or none does. Each of those beats' sounds STARTS output-latency (46-52 ms
 * measured) and its own pre-peak before the beat: the synth whoosh at swing - 40 - ~52 = T - 152, the tink at T - 90 - ~52 = T - 142.
 * At T - 100 both were already playing (round 4: the parry kept a stale time inside the 25 ms guard, up to -72.3 ms; 73-100 swings
 * vetoed per run). At T - 180, with the refine timer's own lateness (p95 ~16 ms), the whoosh still has ~10 ms before its start, so the
 * group can follow; when it cannot (a later sample, a slower device) the WHOLE group is vetoed and recorded, contact 0 included.
 * Offline on the four round-4 audio dumps the estimate at 180 is as good as at 100: contact 0 |median| 4.4 / 7.8 / 4.1 ms (100: 4.5 / 7.9
 * / 4.1), toward / away 80/9, 121/17, 46/15; clash and i >= 1 unchanged within 0.5 ms.
 */

/**
 * WI-5 (measured, AUDIO-SPEC A3.5 reading): the beats BEFORE the first contact (start, exert, swing, parry) and the first contact /
 * clash itself bind at anchor RESOLUTION, not at T - COMMIT_LEAD_MS. Their times are fixed by the anchor alone (A5), so the
 * resolution is their accepted re-anchor (A3.5 (a)), exactly as for contact 0. Why it matters: the AUDIO consumer schedules a
 * source at commit, and a whoosh must START syncMs (40 ms synth peak; a sample's peak can sit later still) BEFORE its beat, on a
 * device whose output latency measured ~46-52 ms (WI-3 ruling (d)). Binding a swing at T - 60 left ~20 ms for that: every whoosh
 * peaked a median +33 ms late (WI-5 first live session). Visual beats are unaffected: they fire at their bound time either way.
 * A later correction (late first sample, refinement) still moves these beats through the ordinary re-commit rule.
 */
export const PRE_CONTACT_KINDS: ReadonlySet<string> = new Set(['start', 'exert', 'swing', 'parry']);

export type AnchorClock = Side | 'stage';
/** How the anchor was resolved: a video frame, a stage frame, or the deadline / effect run (nominal). */
export type AnchorMode = 'pending' | 'video' | 'stage' | 'nominal' | 'expired';

export interface VideoSample {
  readonly side: Side;
  /**
   * 'rvfc' (default) = a presented frame from requestVideoFrameCallback; 'playing' = the fallback `playing`
   * event. An rVFC frame at mediaTime 0 is the frame the restart's SEEK presents before the playback clock
   * runs (measured: its implied anchor sits a median 17.7 ms before the playing frames', frame 0 -> 1 gap
   * 29 ms vs 20.8 nominal), so it does not resolve the anchor; the first PLAYING frame does.
   */
  readonly source?: 'rvfc' | 'playing';
  /** The presented frame's media time, seconds (clip time). */
  readonly mediaTimeS: number;
  /** When that frame is (expected to be) on screen, performance.now() ms. */
  readonly presentedPerf: number;
}

export interface ConductorDeps {
  now(): number;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
}

/** A beat as consumers see it: the plan's beat plus its binding absolute time. */
export interface ConductedBeat extends Beat {
  /** The binding time (performance.now() ms). */
  readonly perf: number;
  /** The A2 window clamp moved this beat earlier than its clip frame. */
  readonly clamped: boolean;
}

export interface CommitInfo {
  /** The beat's time was already past when it was bound at commit (it fires immediately). */
  readonly late: boolean;
  readonly nowPerf: number;
}

export interface FireInfo {
  readonly firedPerf: number;
  readonly late: boolean;
}

/** WI-5b-R5: what a consumer needs to judge a move inside a group: the time contact 0 (the clash on a clash path) holds AFTER the
 *  group's move (its current time when it is not in the group; on a reverse move, its time before). */
export interface MoveContext {
  readonly contact0Perf: number | null;
}

export interface BeatConsumer {
  onBeatTimeKnown?(beat: ConductedBeat, info: CommitInfo): void;
  /**
   * The bound beat moved from `prevPerf` to `beat.perf` (every consumer has said yes in canMove first). Return FALSE when this
   * consumer could NOT follow (WI-5b-R4: e.g. the audio clock passed a source's start between the check and the move): the
   * conductor then puts the beat back at `prevPerf` for every consumer already told (a second onBeatMoved with the times swapped),
   * keeps the visual timer at `prevPerf`, and records a 'failed' veto. A consumer that throws does not object.
   */
  onBeatMoved?(beat: ConductedBeat, prevPerf: number, ctx?: MoveContext): boolean | void;
  /**
   * WI-5b fix round: may this BOUND beat move to `newPerf`? Asked right before a re-commit; one `false` keeps the beat at its
   * bound time for EVERY consumer (the move happens as a unit or not at all, A3.5). The audio consumer refuses when its source
   * has already started on the device clock (output latency puts that start ~50 ms before the beat) or could not be placed
   * exactly at the new time. A consumer that throws does not object: a broken audio layer never pins the visuals.
   */
  canMove?(beat: ConductedBeat, newPerf: number, ctx?: MoveContext): boolean | 'sounding';
  onBeat?(beat: ConductedBeat, info: FireInfo): void;
  /** clipHit contacts and the clipClash clash freeze both videos for plan.hitstopMs: the freeze starts
   *  once the contact frame is on screen (HITSTOP_GATE_MAX_MS fallback)... */
  onHitstopBegin?(beat: ConductedBeat): void;
  /** ...and ends plan.hitstopMs later. */
  onHitstopEnd?(beat: ConductedBeat): void;
  /** WI-5b-R8: this beat now plays SILENT (after a hold, the window clamps it ahead of its picture; WI-5c: its picture is known to be
   *  more than LEAD_SILENCE_MS later than its time and it cannot move). A consumer that already scheduled its sound must CANCEL it (the
   *  audio does, by cue id); its visual still fires. Sent once per beat. WI-5c ruling 1: return 'leadStarted' when a source of this beat
   *  STARTED more than one render quantum ago (it is not cut: it is recorded and judged). */
  onBeatSilenced?(beat: ConductedBeat): void | 'leadStarted';
}

/** A bound beat that kept its time because a consumer refused the move ('refused', the veto round), could not execute it ('failed',
 *  reverted for every consumer), or a member of its group was already too close to its time to move ('guard', the 25 ms re-commit rule).
 *  One record per member of a refused group: the judge holds each member's kept time against its own truth. */
export interface VetoRecord {
  readonly beatId: string;
  readonly atPerf: number;
  readonly fromPerf: number;
  readonly toPerf: number;
  readonly reason: 'refused' | 'failed' | 'guard' | 'sounding';
}

/** A bound beat that MOVED (every consumer followed), with what moved it: the live proof of the re-anchor / refinement direction. */
export interface MoveRecord {
  readonly beatId: string;
  readonly atPerf: number;
  readonly fromPerf: number;
  readonly toPerf: number;
  readonly cause: ReanchorRecord['kind'];
}

/** WI-5c ruling 1: a beat silenced because its picture is (or, after a hold, is clamped) later than its sound, or whose source was
 *  already sounding when that became known (`started`: recorded and judged, never cut). */
export interface LeadRecord {
  readonly beatId: string;
  readonly atPerf: number;
  readonly started: boolean;
}

/** One record per resolution / re-anchor decision, for tests and the debug log. */
export interface ReanchorRecord {
  readonly atPerf: number;
  readonly kind: 'hitstop' | 'stall' | 'refine';
  readonly correctionMs: number;
  readonly accepted: boolean;
}

interface Derived {
  readonly offsetMs: number;
  readonly fn: () => void;
  /** Never later than this many ms after the resolve start (WI-4 addition 7); null = no cap. */
  readonly latestFromStartMs: number | null;
}

interface Slot {
  readonly beat: Beat;
  /** Unclamped predicted absolute time (contacts and the clash), else equal to `pred`. */
  raw: number;
  /** Predicted (clamped) absolute time. */
  pred: number;
  clamped: boolean;
  binding: number | null;
  fired: boolean;
  /** clip paths: this beat's video hitstop has ended (the video is moving again after it). */
  hitstopEnded: boolean;
  commitTimer: unknown;
  fireTimer: unknown;
}

const MAX_ERRORS = 20;

/** The true median: the middle value for an odd count, the mean of the two middle values for an even one. */
export function trueMedian(xs: readonly number[]): number {
  if (xs.length === 0) return Number.NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 === 1 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * WI-5b-R8 (verifier MAJOR 3): the i >= 1 segment refinement predicted contact j at the NOMINAL clip rate from the frames shown since the
 * hitstop before it (median implied anchor + clipMs / CLIP_RATE). A clip that plays a few % fast over that stretch (measured: ~2.5% over
 * the last 600 ms) presents contact j's frame EARLIER than predicted, and five 2-contact takes fired 35-45 ms late (WI-4 i >= 1 p95 38.3).
 * The segment now estimates the clip's ACTUAL rate from its own frames: the Theil-Sen slope (median of every pairwise slope, perf ms per
 * media ms, between frames >= RATE_PAIR_MIN_GAP_MS of media apart), used only with >= RATE_MIN_PAIRS pairs over >= RATE_MIN_SPAN_MS of
 * media, and clamped to -RATE_MAX_DEVIATION of nominal (a stall or a seek must never become a wild extrapolation; only the fast side is
 * ever used, so only the fast side is clamped). The prediction is the
 * median intercept (perf - slope * media over the frames) + slope * clipMs. With the nominal slope this is exactly the old estimate.
 * ONE-SIDED (measured offline, scratchpad v5b10 replay over 8 recorded visual runs, 165 i >= 1 contacts): the measured rate is used only
 * when the clip runs at least RATE_FAST_MIN FAST (the verifier's diagnosis: ~2.5% fast). Used both ways (any deviation) it moved 53 of
 * 165 contacts AWAY from their frames and lifted one run's p95 20.5 -> 30.2 (the slow-side estimates, +1.6..2.1%, were noise); one-sided
 * it moves 4 toward / 1 away, no run worse, and the failing run's estimator p95 22.3 -> 15.8. Below the threshold: the nominal estimate.
 */
export const RATE_FAST_MIN = 0.02;
export const RATE_PAIR_MIN_GAP_MS = 80;
export const RATE_MIN_PAIRS = 3;
export const RATE_MIN_SPAN_MS = 200;
export const RATE_MAX_DEVIATION = 0.06;
export interface SegmentPoint {
  readonly p: number; // presented perf ms
  readonly m: number; // media ms
}
export function segmentPrediction(points: readonly SegmentPoint[], clipMs: number): { perf: number; slope: number; nominal: boolean } {
  const nominalSlope = 1 / CLIP_RATE;
  let slope = nominalSlope;
  let nominal = true;
  if (points.length >= REFINE_MIN_FRAMES) {
    const ms = points.map((x) => x.m);
    if (Math.max(...ms) - Math.min(...ms) >= RATE_MIN_SPAN_MS) {
      const slopes: number[] = [];
      for (let i = 0; i < points.length; i += 1) {
        for (let k = i + 1; k < points.length; k += 1) {
          const dm = points[k].m - points[i].m;
          if (Math.abs(dm) >= RATE_PAIR_MIN_GAP_MS) slopes.push((points[k].p - points[i].p) / dm);
        }
      }
      if (slopes.length >= RATE_MIN_PAIRS) {
        // clamped on the FAST side only (WI-5c, verifier MINOR): a slow reading is never used (one-sided), so a high clamp would be dead
        const measured = Math.max(nominalSlope * (1 - RATE_MAX_DEVIATION), trueMedian(slopes));
        if (measured <= nominalSlope * (1 - RATE_FAST_MIN)) {
          slope = measured;
          nominal = false;
        }
      }
    }
  }
  const intercept = trueMedian(points.map((x) => x.p - slope * x.m));
  return { perf: intercept + slope * clipMs, slope, nominal };
}

export class ExchangeConductor {
  readonly plan: ExchangePlan;
  private readonly deps: ConductorDeps;
  private readonly consumers: BeatConsumer[] = [];
  private readonly derived = new Map<string, Derived[]>();
  private readonly slots: Slot[];
  private readonly timers = new Set<unknown>();
  private readonly anchors = new Map<AnchorClock, number>();
  private readonly modes = new Map<AnchorClock, AnchorMode>();
  private readonly clocks: readonly AnchorClock[];
  private started = false;
  private resolved = false;
  private disposed = false;
  private dispatchPerf = 0;
  private resolveStartPerf = 0;
  /** clipHit: the contact index whose hitstop just ended; the next attacker sample re-anchors. */
  private awaitingAfter: number | null = null;
  /** WI-5b-R6: every hold of a video clock (no frame by its deadline): when it began, when it ended, and whether it EXPIRED. */
  readonly holds: Array<{ clock: AnchorClock; startPerf: number; endPerf: number | null; expired: boolean }> = [];
  /** WI-5b-R6: a hold expired: the exchange plays SILENT (the audio consumer schedules nothing; the fx run on the expiry anchor). */
  private silentFlag = false;
  /** WI-5b-R7 ruling 3 (MED C): beats that play SILENT because, after a hold, the window clamps them ahead of their picture (a contact
   *  i >= 1 clamped to the window latest, the clash; the KO call that follows a silenced final contact): reason 'held'. WI-5c ruling 1:
   *  beats silenced because their picture is known to be later than their time and they could not move: reason 'lead'. */
  private readonly silencedBeats = new Map<string, 'held' | 'lead'>();
  /** WI-5c ruling 1: every beat silenced for a lead, and every silenced beat whose source had already started (see LeadRecord). */
  readonly leads: LeadRecord[] = [];
  /** WI-5c stall watchdog (see STALL_GAP_MS): attacker frame gaps <= STALL_CADENCE_GAP_MS seen, the last frame's presented time, the
   *  armed watchdog / poll timer, and the chase in progress (`base`: the next contact's frame prediction before the stall). */
  private cadence = 0;
  private lastFramePerf: number | null = null;
  private stallTimer: unknown = null;
  private stall: { slot: Slot; base: number } | null = null;
  /** The latest presented media time per side (s), from any sample. */
  private readonly lastMediaS = new Map<Side, number>();
  /** clipHit: implied anchors of the attacker's playing frames before contact 0's frame; clipClash: per side, before that side's
   *  first-contact frame (the refinement's input). */
  private readonly impliedBySide = new Map<Side, number[]>();
  /** The pending anchor-refinement timer (re-armed by the early refinement). */
  private refineTimer: unknown = null;
  /** WI-5b-R5: the early (large-correction) refinement runs at most once per exchange. */
  private earlyDone = false;
  /** clipHit, WI-5b-R4: the contact whose post-resume frames are being collected (the hitstop before it has ended), and their
   *  implied anchors (presented - media / CLIP_RATE: the clock the video runs on SINCE the resume). */
  private segment: { index: number; implied: number[]; points: SegmentPoint[] } | null = null;
  private segmentTimer: unknown = null;
  /** The most recently begun freeze that has not ended (overlap guard). */
  private activeFreeze: Slot | null = null;
  /** A fired video-hitstop beat whose freeze waits for its contact frame. */
  private gate: { slot: Slot; targets: Array<[Side, number]>; timer: unknown } | null = null;
  readonly reanchors: ReanchorRecord[] = [];
  /** Every `waiting` seen on this exchange's clocks: whether it counted (after anchor resolution) and when
   *  the next presented frame ended it (null = it never recovered inside the exchange). */
  readonly waitings: Array<{ atPerf: number; counted: boolean; recoveredAtPerf: number | null }> = [];
  /** Sides whose counted `waiting` has not been followed by a presented frame yet. */
  private readonly stalledSides = new Set<Side>();
  readonly errors: unknown[] = [];
  /** Re-commits a consumer refused or could not execute: the beat kept its bound time for every consumer. */
  readonly vetoes: VetoRecord[] = [];
  /** Re-commits that happened (WI-5b-R4), with their cause. */
  readonly moves: MoveRecord[] = [];
  /** WI-5b-R5: reverse moves (after a failed execution) that a consumer could not follow either: must stay 0 (like chordSplits). */
  revertFailures = 0;

  constructor(plan: ExchangePlan, deps: ConductorDeps) {
    this.plan = plan;
    this.deps = deps;
    this.slots = plan.beats.map((beat) => ({
      beat,
      raw: 0,
      pred: 0,
      clamped: false,
      binding: null,
      fired: false,
      hitstopEnded: false,
      commitTimer: null,
      fireTimer: null,
    }));
    this.clocks =
      plan.path === 'clipHit' && plan.attacker != null
        ? [plan.attacker]
        : plan.path === 'clipClash'
          ? ['p1', 'p2']
          : ['stage'];
    for (const c of this.clocks) this.modes.set(c, 'pending');
  }

  // ---- registration (before start) --------------------------------------------------------------

  addConsumer(c: BeatConsumer): () => void {
    this.consumers.push(c);
    return () => {
      const i = this.consumers.indexOf(c);
      if (i >= 0) this.consumers.splice(i, 1);
    };
  }

  /** Visual sugar: run `fn` when beat `beatId` fires. */
  on(beatId: string, fn: (beat: ConductedBeat, info: FireInfo) => void): void {
    this.requireBeat(beatId);
    this.addConsumer({ onBeat: (b, info) => (b.id === beatId ? fn(b, info) : undefined) });
  }

  /**
   * A derived timer: `offsetMs` after beat `beatId` actually fires (A4). Offsets are >= 0.
   * `latestFromStartMs` (optional, WI-4 addition 7) caps it ABSOLUTELY: the timer never runs later than
   * resolveStart + latestFromStartMs (and never before its beat), so a hold that would outlast the resolve
   * window (the KO zoom release) ends inside it instead of being cut by the phase reset.
   */
  after(beatId: string, offsetMs: number, fn: () => void, latestFromStartMs: number | null = null): void {
    this.requireBeat(beatId);
    if (!(offsetMs >= 0)) throw new RangeError(`derived offset must be >= 0 (got ${offsetMs})`);
    if (latestFromStartMs !== null && !(latestFromStartMs >= 0)) throw new RangeError(`derived cap must be >= 0 (got ${latestFromStartMs})`);
    const list = this.derived.get(beatId) ?? [];
    list.push({ offsetMs, fn, latestFromStartMs });
    this.derived.set(beatId, list);
  }

  // ---- inputs -----------------------------------------------------------------------------------

  /** Begin the exchange: records the dispatch (= resolve start) and arms the anchor deadlines. */
  start(): void {
    if (this.started || this.disposed) return;
    this.started = true;
    this.dispatchPerf = this.deps.now();
    this.resolveStartPerf = this.dispatchPerf;
    if (this.plan.path === 'reduced') {
      // A5: the reduced path is anchored at the effect run itself.
      this.resolveClock('stage', this.dispatchPerf, 'nominal');
      return;
    }
    for (const c of this.clocks) {
      const ms = this.deadlineFor(c);
      this.arm(() => {
        if (this.modes.get(c) !== 'pending') return;
        if (c === 'stage') this.resolveClock(c, this.dispatchPerf, 'nominal');
        else this.beginHold(c); // WI-5b-R6: a clip with no presented frame is HELD, never run on the nominal timeline
      }, ms);
    }
  }

  /** WI-5b-R6: hold video clock `c` (no frame by its deadline) until its first presented frame, or expire it at holdExpiry(c). */
  private beginHold(c: AnchorClock): void {
    const now = this.deps.now();
    const hold = { clock: c, startPerf: now, endPerf: null as number | null, expired: false };
    this.holds.push(hold);
    this.arm(() => {
      if (this.modes.get(c) !== 'pending') return;
      const t = this.deps.now();
      hold.endPerf = t;
      hold.expired = true;
      this.silentFlag = true; // set BEFORE the resolution: every beat then binds already knowing the exchange is silent
      this.resolveClock(c, t, 'expired');
    }, this.holdExpiry(c) - now);
  }

  /** WI-5b-R6: when the hold of clock `c` expires (see ANCHOR_HOLD_CAP_MS): the earlier of the cap and the first-contact bound. */
  holdExpiry(c: AnchorClock): number {
    return this.resolveStartPerf + Math.min(ANCHOR_HOLD_CAP_MS, holdBound(this.plan, c));
  }

  /** A presented frame of `sample.side`'s active video (rVFC, or the `playing` fallback). */
  videoSample(sample: VideoSample): void {
    if (!this.started || this.disposed) return;
    const side = sample.side;
    if (!this.clocks.includes(side)) return;
    const implied = sample.presentedPerf - (sample.mediaTimeS * 1000) / CLIP_RATE;
    let ended: { slot: Slot; base: number } | null = null;
    const accepted = implied >= this.dispatchPerf - STALE_ANCHOR_TOLERANCE_MS; // a frame of THIS playback (not a stale one from before the dispatch)
    if (accepted) {
      this.lastMediaS.set(side, sample.mediaTimeS);
      this.checkGate();
      ended = this.noteAttackerFrame(sample); // WI-5c: before the refinement input (a frame that ends a stall restarts the segment)
      this.noteImpliedAnchor(sample, implied);
    }
    if (this.modes.get(side) === 'pending') {
      if (implied < this.dispatchPerf - STALE_ANCHOR_TOLERANCE_MS) return; // stale frame, not this playback
      if (sample.source !== 'playing' && sample.mediaTimeS <= 0) return; // the seek frame: not the playing clock
      const hold = this.holds.find((h) => h.clock === side && h.endPerf === null);
      if (hold) hold.endPerf = this.deps.now(); // WI-5b-R6: a held clock binds on its first presented frame
      this.resolveClock(side, implied, 'video');
      return;
    }
    // A media-0 rVFC frame is the restart's seek frame on THIS path too: it is not a playing frame.
    if (sample.source !== 'playing' && sample.mediaTimeS <= 0) return;
    // A3.6, fix round: `waiting` stops the conductor chasing a video that shows NO frames (the stall check).
    // A presented frame on that side means the video is moving again, so its clock is measurable: the
    // stall is over and this frame is used like any other.
    if (this.stalledSides.delete(side)) {
      const w = this.waitings[this.waitings.length - 1];
      if (w && w.recoveredAtPerf === null) w.recoveredAtPerf = this.deps.now();
    }
    if (this.stalledSides.size > 0) return;
    if (this.plan.path !== 'clipHit') return; // a clash has one beat; nothing to re-anchor
    if (this.awaitingAfter !== null) {
      const after = this.awaitingAfter;
      this.awaitingAfter = null;
      this.reanchor(sample, after, 'hitstop', ended);
      this.armSegmentRefine(after + 1);
    } else if (ended) {
      this.reanchor(sample, this.lastFiredContact(), 'stall', ended); // WI-5c: the frame that ends a mid-clip stall re-anchors
    }
    // WI-5c (verifier finding 4): only an ACCEPTED frame is a sign of life of this playback; a stale sample must not re-arm the watchdog
    if (accepted) this.armStallWatch(sample.presentedPerf);
  }

  /**
   * WI-5c: an attacker frame of a clipHit (not the seek frame): count the cadence (gaps <= STALL_CADENCE_GAP_MS), remember when it was
   * presented, and END a stall chase if one runs: the chase is returned (the caller re-anchors on this frame against its pre-stall
   * prediction) and the segment refinement restarts from this frame (the frames before the stall ran on a different clock offset).
   */
  private noteAttackerFrame(sample: VideoSample): { slot: Slot; base: number } | null {
    if (this.plan.path !== 'clipHit' || sample.side !== this.plan.attacker) return null;
    if (sample.source !== 'playing' && sample.mediaTimeS <= 0) return null; // the seek frame
    if (this.lastFramePerf !== null) {
      const gap = sample.presentedPerf - this.lastFramePerf;
      if (gap > 0 && gap <= STALL_CADENCE_GAP_MS) this.cadence += 1;
    }
    this.lastFramePerf = this.lastFramePerf === null ? sample.presentedPerf : Math.max(this.lastFramePerf, sample.presentedPerf);
    const ended = this.stall;
    this.stall = null;
    if (ended && this.segment) {
      this.segment.implied = [];
      this.segment.points = [];
    }
    return ended;
  }

  /** WI-5c: (re-)arm the stall watchdog STALL_GAP_MS after `fromPerf` (the last frame, or a freeze's end). Only on a clipHit whose
   *  attacker has shown its cadence, never while a freeze holds the video, never on a silent exchange. */
  private armStallWatch(fromPerf: number): void {
    this.disarm(this.stallTimer);
    this.stallTimer = null;
    if (this.plan.path !== 'clipHit' || this.cadence < STALL_CADENCE_MIN || this.activeFreeze !== null || this.silentFlag || this.disposed) return;
    this.stallTimer = this.arm(() => {
      this.stallTimer = null;
      this.stallPoll();
    }, fromPerf + STALL_GAP_MS - this.deps.now());
  }

  /** The index of the latest contact that has fired (-1: none yet). */
  private lastFiredContact(): number {
    let k = -1;
    for (const s of this.slots) if (s.beat.kind === 'contact' && s.fired && s.beat.index > k) k = s.beat.index;
    return k;
  }

  /**
   * WI-5c: the watchdog found no attacker frame for STALL_GAP_MS (or a poll found none since). After contact k (the latest fired), the
   * next contact's picture cannot come before the lower bound `predictFrom({ now, last media })`: chase it with a 'stall' re-anchor
   * when it is >= RECOMMIT_MIN_DELTA_MS later than the current prediction, and poll again in STALL_POLL_MS. Under a counted `waiting`
   * (A3.6) nothing chases, but a bound beat whose picture is now known to be > LEAD_SILENCE_MS late is silenced (ruling 1).
   */
  private stallPoll(): void {
    // (no freeze check here: beginHitstop disarms the watchdog and armStallWatch never arms during a freeze; mutant 5C4 pins that)
    if (this.silentFlag || this.disposed) return;
    const side = this.plan.attacker;
    const last = side == null ? undefined : this.lastMediaS.get(side);
    const k = this.lastFiredContact();
    const next = this.contactSlot(k + 1);
    if (side == null || last === undefined || k < 0 || !next || next.fired) return;
    if (this.stall === null || this.stall.slot !== next) this.stall = { slot: next, base: next.raw };
    const probe: VideoSample = { side, presentedPerf: this.deps.now(), mediaTimeS: last };
    if (this.stalledSides.size > 0) this.silenceLeads(probe, k);
    else if (this.predictFrom(probe, next) - next.raw >= RECOMMIT_MIN_DELTA_MS) this.reanchor(probe, k, 'stall', this.stall);
    this.stallTimer = this.arm(() => {
      this.stallTimer = null;
      this.stallPoll();
    }, STALL_POLL_MS);
  }

  /** WI-5c ruling 1 under A3.6: silence every bound, unfired contact after `afterIndex` whose picture (the lower bound from `probe`)
   *  is more than LEAD_SILENCE_MS later than its bound time. Nothing moves. */
  private silenceLeads(probe: VideoSample, afterIndex: number): void {
    for (const s of this.slots) {
      if (s.beat.kind !== 'contact' || s.fired || s.binding === null || s.beat.index <= afterIndex) continue;
      if (Math.min(this.predictFrom(probe, s), this.hitLatest()) - s.binding > LEAD_SILENCE_MS) this.silence(s, 'lead');
    }
  }

  /**
   * `waiting` fired on a watched video: stop chasing it (A3.6). Counted only once that clock has RESOLVED:
   * the restart itself (currentTime = 0, a seek) raises `waiting` before its first playing frame - measured on
   * every clip exchange of the third WI-4 run - and that start-up latency is what the anchor and its deadline
   * already handle. A `waiting` after the anchor is a real mid-playback stall.
   */
  videoWaiting(side: Side): void {
    if (this.disposed || !this.clocks.includes(side)) return;
    const counted = this.modes.get(side) !== 'pending';
    this.waitings.push({ atPerf: this.deps.now(), counted, recoveredAtPerf: null });
    if (counted) this.stalledSides.add(side);
  }

  /** The first stage frame after dispatch (CSS paths, A5). */
  stageFrame(perf: number): void {
    if (!this.started || this.disposed) return;
    if (this.modes.get('stage') === 'pending') this.resolveClock('stage', perf, 'stage');
  }

  /** The video hitstop ended (also called internally); the next attacker sample re-anchors. */
  hitstopResumed(afterContactIndex: number): void {
    if (this.disposed || this.plan.path !== 'clipHit') return;
    this.awaitingAfter = afterContactIndex;
    this.segment = { index: afterContactIndex + 1, implied: [], points: [] };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const t of this.timers) this.deps.clearTimer(t);
    this.timers.clear();
    this.gate = null;
  }

  // ---- introspection ----------------------------------------------------------------------------

  get isDisposed(): boolean {
    return this.disposed;
  }
  get isResolved(): boolean {
    return this.resolved;
  }
  /** WI-5b-R6: a hold expired, the exchange is SILENT (the audio consumer schedules nothing for it). */
  get silent(): boolean {
    return this.silentFlag;
  }
  /** WI-5b-R7: this beat plays SILENT (the whole exchange expired, or the beat was clamped ahead of its picture after a hold). */
  beatSilent(beatId: string): boolean {
    return this.silentFlag || this.silencedBeats.has(beatId);
  }
  /** WI-5b-R6: how long the exchange's beats were held (resolution - first hold start), when a hold ended on a frame; else null. */
  get heldMs(): number | null {
    if (this.holds.length === 0 || this.silentFlag) return null;
    const ends = this.holds.map((h) => h.endPerf);
    if (ends.some((e) => e === null)) return null;
    return Math.max(...(ends as number[])) - Math.min(...this.holds.map((h) => h.startPerf));
  }
  /** WI-5b-R6/R7: beats of this exchange that ran SILENT because of a hold: all of them when it expired, else the beats clamped ahead
   *  of their picture after it (0 when none). Either way never on time: the sync judge fails any n > 0. */
  get heldExpired(): number {
    return this.silentFlag ? this.slots.length : [...this.silencedBeats.values()].filter((r) => r === 'held').length;
  }
  /** True while a counted `waiting` has not been followed by a frame (A3.6: do not chase the video). */
  get videoUnreliable(): boolean {
    return this.stalledSides.size > 0;
  }
  anchorMode(clock: AnchorClock): AnchorMode | null {
    return this.modes.get(clock) ?? null;
  }
  anchorPerf(clock: AnchorClock): number | null {
    return this.anchors.get(clock) ?? null;
  }
  /** The binding time of a beat once it has been bound at commit, else null. */
  bindingTime(beatId: string): number | null {
    return this.slotOf(beatId)?.binding ?? null;
  }
  /** The current prediction of a beat (after resolution), else null. */
  predictedTime(beatId: string): number | null {
    const s = this.slotOf(beatId);
    return s && this.resolved ? s.pred : null;
  }
  pendingTimerCount(): number {
    return this.timers.size;
  }

  // ---- internals --------------------------------------------------------------------------------

  private requireBeat(id: string): void {
    if (!this.slotOf(id)) throw new Error(`plan has no beat '${id}' (${this.plan.beats.map((b) => b.id).join(', ')})`);
  }

  private slotOf(id: string): Slot | undefined {
    return this.slots.find((s) => s.beat.id === id);
  }

  private deadlineFor(clock: AnchorClock): number {
    // ANCHOR_DEADLINE_MS = min(150, max(0, c0r - 25)), c0r = that clock's first contact (real ms). The
    // stage clock (CSS paths) uses its first contact / parry / clash beat instead of a clip contact.
    let first: number;
    if (clock === 'stage') {
      const firsts = this.plan.beats.filter((b) => b.kind === 'contact' || b.kind === 'parry' || b.kind === 'clash').map((b) => b.nominalMs);
      first = firsts.length ? Math.min(...firsts) : 0;
    } else {
      first = this.plan.firstContactMs[clock] ?? 0;
    }
    return Math.min(ANCHOR_DEADLINE_MAX_MS, Math.max(0, first - AUDIO_MIN_LEAD_MS));
  }

  private arm(fn: () => void, ms: number): unknown {
    const handle: { t: unknown } = { t: null };
    handle.t = this.deps.setTimer(() => {
      this.timers.delete(handle.t);
      if (this.disposed) return;
      fn();
    }, Math.max(0, ms));
    this.timers.add(handle.t);
    return handle.t;
  }

  private disarm(t: unknown): void {
    if (t === null || t === undefined) return;
    if (this.timers.delete(t)) this.deps.clearTimer(t);
  }

  private emit<K extends keyof BeatConsumer>(key: K, ...args: Parameters<NonNullable<BeatConsumer[K]>>): void {
    for (const c of [...this.consumers]) {
      const f = c[key] as ((...a: unknown[]) => void) | undefined;
      if (!f) continue;
      try {
        f.apply(c, args);
      } catch (e) {
        // A failing consumer (e.g. an audio backend) must never stop the others or the timeline.
        if (this.errors.length < MAX_ERRORS) this.errors.push(e);
      }
    }
  }

  private view(s: Slot): ConductedBeat {
    return { ...s.beat, perf: s.binding ?? s.pred, clamped: s.clamped };
  }

  private resolveClock(clock: AnchorClock, anchor: number, mode: AnchorMode): void {
    if (this.modes.get(clock) !== 'pending') return;
    this.anchors.set(clock, anchor);
    this.modes.set(clock, mode);
    if (this.clocks.every((c) => this.modes.get(c) !== 'pending')) this.onResolved();
  }

  /** The latest absolute time a clipHit contact may land (A2, the same guard as resolveBeatTimes). */
  private hitLatest(): number {
    return this.resolveStartPerf + Math.max(0, this.plan.windowMs - this.plan.hitstopMs - CLAMP_TAIL_MS);
  }

  private onResolved(): void {
    if (this.resolved) return;
    this.resolved = true;
    const anchorMs =
      this.plan.path === 'clipClash'
        ? { p1: this.anchors.get('p1') ?? this.dispatchPerf, p2: this.anchors.get('p2') ?? this.dispatchPerf }
        : this.anchors.get(this.clocks[0]) ?? this.dispatchPerf;
    const resolved = resolveBeatTimes(this.plan, { anchorMs, resolveStartMs: this.resolveStartPerf });
    const now = this.deps.now();
    this.slots.forEach((s, i) => {
      const r = resolved[i];
      s.pred = r.absMs;
      s.clamped = r.clamped;
      s.raw = r.absMs;
    });
    if (this.plan.path === 'clipHit') {
      const A = typeof anchorMs === 'number' ? anchorMs : this.dispatchPerf;
      for (const s of this.slots) if (s.beat.kind === 'contact') s.raw = A + s.beat.nominalMs;
    } else if (this.plan.path === 'clipClash' && typeof anchorMs !== 'number') {
      for (const s of this.slots) if (s.beat.kind === 'clash') s.raw = this.clashMeet(anchorMs);
    }
    this.armAnchorRefine();
    // Commit order = time order, so beats that are already due fire in the order they happen.
    const order = [...this.slots].sort((a, b) => a.pred - b.pred);
    for (const s of order) {
      const isContact0 = (s.beat.kind === 'contact' && s.beat.index === 0) || s.beat.kind === 'clash';
      const commitAt = isContact0 || PRE_CONTACT_KINDS.has(s.beat.kind) ? now : Math.max(now, s.pred - COMMIT_LEAD_MS);
      if (commitAt <= now) this.commit(s);
      else s.commitTimer = this.arm(() => this.commit(s), commitAt - now);
    }
  }

  private commit(s: Slot): void {
    if (s.binding !== null || s.fired || this.disposed) return;
    this.disarm(s.commitTimer);
    s.commitTimer = null;
    const now = this.deps.now();
    s.binding = s.pred;
    // WI-5b-R7 ruling 3: after a HOLD (the clip came late), a frame beat the window CLAMPS can no longer land on its picture: its sound
    // would lead the picture (thornThrow, first frame at +880: contact 1 raw 2184 clamped to 1860, 324 ms early). It plays SILENT, like
    // an expired hold; its fx still run so the round completes. The KO call after a silenced final contact is silenced with it.
    // (the KO call after a silenced final contact is silenced by silence() itself, whenever the contact is silenced)
    if (this.holds.length > 0 && !this.silentFlag && (s.beat.kind === 'contact' || s.beat.kind === 'clash') && s.clamped) this.silence(s, 'held');
    const late = s.binding < now;
    this.emit('onBeatTimeKnown', this.view(s), { late, nowPerf: now });
    if (s.binding <= now) this.fire(s, late);
    else s.fireTimer = this.arm(() => this.fire(s, false), s.binding - now);
  }

  /**
   * WI-5b-R7 ruling 3 / R8: make beat `s` SILENT (once): recorded, and every consumer told (the audio cancels its scheduled cues by id;
   * the visual still fires). A silenced FINAL contact silences the KO call with it (the call is timed from it: it would lead too).
   * Callers: commit() (a beat that binds clamped after a hold) and the re-anchor / clash-refine apply steps (a BOUND beat whose new
   * proposal the window clamps after a hold: round 7 fired it at `latest` WITH its sound, 14-84 ms ahead of its picture).
   */
  private silence(s: Slot, reason: 'held' | 'lead'): void {
    if (this.silencedBeats.has(s.beat.id)) return;
    this.silencedBeats.set(s.beat.id, reason);
    // WI-5c ruling 1: a consumer whose source of this beat started more than one render quantum ago answers 'leadStarted' (not cut)
    let started = false;
    const view = this.view(s);
    for (const c of [...this.consumers]) {
      if (!c.onBeatSilenced) continue;
      try {
        if (c.onBeatSilenced(view) === 'leadStarted') started = true;
      } catch (e) {
        if (this.errors.length < MAX_ERRORS) this.errors.push(e);
      }
    }
    if (reason === 'lead' || started) this.leads.push({ beatId: s.beat.id, atPerf: this.deps.now(), started });
    if (s.beat.kind === 'contact' && s.beat.final) {
      const ko = this.slots.find((x) => x.beat.kind === 'koCall' && !x.fired);
      if (ko) this.silence(ko, reason);
    }
  }

  /**
   * WI-5c ruling 1: a beat silenced for a lead keeps no sound to stay with, so its fx FOLLOW the picture if they still can: one move of
   * the beat (and of the KO call that follows a final contact) through the ordinary re-commit rule (the audio consumer no longer objects
   * to a silenced beat). Inside the 25 ms guard it fires on time.
   */
  private followPicture(s: Slot, to: number, now: number, cause: ReanchorRecord['kind']): void {
    if (s.binding === null || s.fired || Math.abs(to - s.binding) < RECOMMIT_MIN_DELTA_MS) return;
    const group: Array<{ s: Slot; to: number }> = [{ s, to }];
    if (s.beat.kind === 'contact' && s.beat.final) {
      const ko = this.slots.find((x) => x.beat.kind === 'koCall' && !x.fired && x.binding !== null);
      if (ko) group.push({ s: ko, to: to + this.plan.hitstopMs + KO_CALL_DELAY_MS });
    }
    this.moveGroup(group, now, cause);
  }

  private fire(s: Slot, late: boolean): void {
    if (s.fired || this.disposed) return;
    s.fired = true;
    s.fireTimer = null;
    const firedPerf = this.deps.now();
    const view = this.view(s);
    this.emit('onBeat', view, { firedPerf, late });
    // The hitstop end is armed BEFORE the derived timers, so at an equal time (a launch at final + H)
    // the videos resume first, as the effect ordered it before WI-4.
    const videoHitstop =
      (this.plan.path === 'clipHit' && s.beat.kind === 'contact') || (this.plan.path === 'clipClash' && s.beat.kind === 'clash');
    if (videoHitstop) this.openGate(s, view);
    for (const d of this.derived.get(s.beat.id) ?? []) {
      const cap = d.latestFromStartMs === null ? Infinity : this.resolveStartPerf + d.latestFromStartMs - firedPerf;
      const ms = Math.max(0, Math.min(d.offsetMs, cap));
      if (ms <= 0) this.runDerived(d);
      else this.arm(() => this.runDerived(d), ms);
    }
  }

  /** The clip time (s) each side must have presented before this beat's freeze may start. */
  private gateTargets(s: Slot): Array<[Side, number]> {
    if (this.plan.path === 'clipHit' && this.plan.attacker != null) {
      return [[this.plan.attacker, (s.beat.clipMs ?? 0) / 1000]];
    }
    const out: Array<[Side, number]> = [];
    for (const side of ['p1', 'p2'] as const) {
      const c0r = this.plan.firstContactMs[side];
      if (c0r != null) out.push([side, (c0r * CLIP_RATE) / 1000]);
    }
    return out;
  }

  private reached(targets: Array<[Side, number]>): boolean {
    return targets.every(([side, clipS]) => (this.lastMediaS.get(side) ?? -1) >= clipS - 1e-6);
  }

  /**
   * The latest moment a freeze may START so that it ENDS inside the window with the tail kept:
   * clipHit  resolveStart + W - H - CLAMP_TAIL_MS            (hitstop-off <= W - 40, the A2 contact guard)
   * clipClash resolveStart + W - H - RETURN_MS - CLAMP_TAIL_MS (the return home also fits, FE:1851 guard)
   */
  private latestFreezeStart(): number {
    const ret = this.plan.path === 'clipClash' ? CHO.RETURN_MS : 0;
    return this.resolveStartPerf + Math.max(0, this.plan.windowMs - this.plan.hitstopMs - ret - CLAMP_TAIL_MS);
  }

  private openGate(s: Slot, view: ConductedBeat): void {
    if (this.gate) this.beginHitstop(this.gate.slot); // a previous freeze still waiting: start it now
    const targets = this.gateTargets(s);
    const now = this.deps.now();
    const wait = Math.min(HITSTOP_GATE_MAX_MS, this.latestFreezeStart() - now);
    // (`s.clamped` is implied by `wait <= 0` today - a clamped beat sits AT the window's latest, where the
    // bound is 0 - and is kept as the stated intent: a clamped beat's truth is the beat, never its frame.)
    if (s.clamped || wait <= 0 || this.reached(targets)) {
      this.beginHitstop(s, view);
      return;
    }
    const timer = this.arm(() => {
      if (this.gate && this.gate.slot === s) this.beginHitstop(s, view);
    }, wait);
    this.gate = { slot: s, targets, timer };
  }

  private checkGate(): void {
    const g = this.gate;
    if (g && this.reached(g.targets)) this.beginHitstop(g.slot);
  }

  private beginHitstop(s: Slot, view: ConductedBeat = this.view(s)): void {
    if (this.gate && this.gate.slot === s) {
      this.disarm(this.gate.timer);
      this.gate = null;
    }
    this.activeFreeze = s;
    this.disarm(this.stallTimer); // WI-5c: the freeze pauses the video; no frame is expected until it ends
    this.stallTimer = null;
    this.emit('onHitstopBegin', view);
    this.arm(() => {
      s.hitstopEnded = true;
      // A NEWER freeze began while this one ran (overlapping contacts): the videos stay frozen until that
      // one ends, so this end is not announced and does not open a re-anchor.
      if (this.activeFreeze !== s) return;
      this.activeFreeze = null;
      this.emit('onHitstopEnd', view);
      if (this.plan.path === 'clipHit') {
        this.hitstopResumed(s.beat.index);
        this.armStallWatch(this.deps.now());
      }
    }, this.plan.hitstopMs);
  }

  /** The unclamped clash meeting time for a pair of anchors: max_k(anchor_k + c0r_k) (the planner's `meet`). */
  private clashMeet(anchorMs: Readonly<Record<Side, number>>): number {
    const fc = this.plan.firstContactMs;
    return Math.max(anchorMs.p1 + (fc.p1 ?? 0), anchorMs.p2 + (fc.p2 ?? 0));
  }

  /** Collect a playing frame's implied anchor while the first contact (contact 0, or the clash) has neither fired nor been reached. */
  private noteImpliedAnchor(sample: VideoSample, implied: number): void {
    if (sample.source !== 'playing' && sample.mediaTimeS <= 0) return; // the seek frame
    if (this.plan.path === 'clipHit') {
      if (sample.side !== this.plan.attacker) return;
      const seg = this.segment;
      if (seg) {
        // a frame shown since the hitstop before contact `seg.index` ended, past the previous contact and before this one's frame
        const cj = this.contactSlot(seg.index);
        const prev = this.contactSlot(seg.index - 1);
        const ms = sample.mediaTimeS * 1000;
        if (cj && !cj.fired && ms < (cj.beat.clipMs ?? Infinity) && ms >= (prev?.beat.clipMs ?? 0) && seg.implied.length < 64) {
          seg.implied.push(implied);
          seg.points.push({ p: sample.presentedPerf, m: ms });
        }
        return;
      }
      const c0 = this.slots.find((x) => x.beat.kind === 'contact' && x.beat.index === 0);
      if (!c0 || c0.fired || sample.mediaTimeS * 1000 >= (c0.beat.clipMs ?? Infinity)) return;
    } else if (this.plan.path === 'clipClash') {
      const clash = this.slots.find((x) => x.beat.kind === 'clash');
      const c0r = this.plan.firstContactMs[sample.side];
      if (!clash || clash.fired || c0r == null || sample.mediaTimeS * 1000 >= c0r * CLIP_RATE) return;
    } else return;
    const list = this.impliedBySide.get(sample.side) ?? [];
    if (list.length < 64) list.push(implied);
    this.impliedBySide.set(sample.side, list);
    if (this.plan.path === 'clipHit') this.maybeEarlyRefine(sample.side, list);
  }

  /**
   * WI-5b-R5: the EARLY refinement. On the EARLY_REFINE_FRAMES-th playing frame (once per exchange), if the median of those frames moves
   * contact 0 by at least EARLY_REFINE_MIN_MS, re-anchor at once, through the same atomic group (contact 0 with its swing / parry / exert),
   * and re-arm the T - ANCHOR_REFINE_LEAD_MS refinement from the new time. It exists for the first-frame start-up hiccup (an anchor 50-90 ms
   * off): caught here, typically 400+ ms before contact 0, while no pre-contact sound has started; at T - 180 a loaded device may already be
   * playing the whoosh, the group is then vetoed and contact 0 would keep the whole hiccup (round-5 visual run, exchange 10016: +59 ms,
   * refused, kept 54.6 ms early). Offline on the round-4 audio dumps (3 frames, >= 30 ms): fires on 0-3 % of exchanges; worst contact-0
   * error 75.4 -> 41.6 ms; nothing else changes.
   */
  private maybeEarlyRefine(side: Side, implied: readonly number[]): void {
    if (this.earlyDone || implied.length !== EARLY_REFINE_FRAMES || !this.resolved || this.stalledSides.size > 0) return;
    this.earlyDone = true;
    const c0 = this.contactSlot(0);
    if (!c0 || c0.fired) return;
    const median = trueMedian(implied);
    const delta = median + (c0.beat.clipMs ?? 0) / CLIP_RATE - c0.raw;
    if (Math.abs(delta) < EARLY_REFINE_MIN_MS) return;
    this.reanchor({ side, presentedPerf: median, mediaTimeS: 0 }, -1, 'refine');
    this.armAnchorRefine();
  }

  /**
   * ANCHOR_REFINE_LEAD_MS before contact 0: re-anchor it on the median implied anchor of its playing frames.
   * WI-4 addition 9: the median is the TRUE median (the mean of the two middle values for an even count), and
   * an early refinement RE-ARMS this timer from contact 0's new time (the timer armed from the
   * deadline's nominal prediction would otherwise fire at the wrong moment, or not at all).
   */
  private armAnchorRefine(): void {
    if (this.plan.path === 'clipClash') {
      this.armClashRefine();
      return;
    }
    const side = this.plan.attacker;
    const c0 = this.slots.find((x) => x.beat.kind === 'contact' && x.beat.index === 0);
    if (this.plan.path !== 'clipHit' || side == null || !c0) return;
    this.disarm(this.refineTimer);
    this.refineTimer = null;
    const at = (c0.binding ?? c0.pred) - ANCHOR_REFINE_LEAD_MS;
    const now = this.deps.now();
    if (at <= now || c0.fired) return;
    this.refineTimer = this.arm(() => {
      this.refineTimer = null;
      const implied = this.impliedBySide.get(side) ?? [];
      if (c0.fired || this.stalledSides.size > 0 || implied.length < REFINE_MIN_FRAMES) return;
      const median = trueMedian(implied);
      // Only a refinement that could move a beat is applied (the re-commit minimum); the rest is noise.
      const delta = median + (c0.beat.clipMs ?? 0) / CLIP_RATE - c0.raw;
      if (Math.abs(delta) < RECOMMIT_MIN_DELTA_MS) return;
      this.reanchor({ side, presentedPerf: median, mediaTimeS: 0 }, -1, 'refine');
    }, at - now);
  }

  /**
   * The clip-clash refinement (see ANCHOR_REFINE_LEAD_MS): at clash T - 60, each side's anchor becomes the TRUE median of its playing
   * frames' implied anchors (a side with no such frame keeps its resolved anchor); the clash moves to the new meet through the A2
   * clamp and the ordinary re-commit rule (|delta| >= 8 ms, 25 ms guard, consumer veto). The swings have fired by then and stay.
   */
  private armClashRefine(clashLeadOnly = false): void {
    const clash = this.slots.find((x) => x.beat.kind === 'clash');
    if (!clash) return;
    this.disarm(this.refineTimer);
    this.refineTimer = null;
    const now = this.deps.now();
    const clashAt = (clash.binding ?? clash.pred) - ANCHOR_REFINE_LEAD_MS;
    // WI-5b-R5: the earliest still-future refine time over the clash and every unfired whoosh (see WHOOSH_REFINE_LEAD_MS)
    const whooshAts = clashLeadOnly
      ? []
      : this.slots.filter((x) => x.beat.kind === 'swing' && !x.fired).map((x) => (x.binding ?? x.pred) - WHOOSH_REFINE_LEAD_MS);
    const ats = [clashAt, ...whooshAts].filter((x) => x > now);
    if (ats.length === 0 || clash.fired) return;
    const at = Math.min(...ats);
    this.refineTimer = this.arm(() => {
      this.refineTimer = null;
      if (clash.fired || this.stalledSides.size > 0) return;
      if (at < clashAt && !(['p1', 'p2'] as const).some((side) => (this.impliedBySide.get(side)?.length ?? 0) >= REFINE_MIN_FRAMES)) {
        this.armClashRefine(true); // too few frames this early on every side: try once more at clash - ANCHOR_REFINE_LEAD_MS
        return;
      }
      let any = false;
      const anchorOf = (side: Side): number => {
        const xs = this.impliedBySide.get(side);
        if (xs && xs.length >= REFINE_MIN_FRAMES) {
          any = true;
          return trueMedian(xs);
        }
        return this.anchors.get(side) ?? this.dispatchPerf;
      };
      const meet = this.clashMeet({ p1: anchorOf('p1'), p2: anchorOf('p2') });
      if (!any) return;
      const delta = meet - clash.raw;
      const t = this.deps.now();
      // WI-5b-R7 (second opinion MED B): a clash that itself moves < 8 ms no longer returns BEFORE the whooshes are looked at. Each side's
      // whoosh follows ITS OWN refined anchor; with the clash staying, a whoosh that moves >= RECOMMIT_MIN_DELTA_MS on its own still goes
      // through moveGroup (moved, or vetoed WITH a record). Round 6 returned here and dropped e.g. a swing-p1 +15 silently.
      const big = Math.abs(delta) >= RECOMMIT_MIN_DELTA_MS;
      if (big) {
        const accepted = delta >= REANCHOR_ACCEPT_MIN_MS && delta <= REANCHOR_ACCEPT_MAX_MS;
        this.reanchors.push({ atPerf: t, kind: 'refine', correctionMs: delta, accepted });
        if (!accepted) return;
      }
      const latest = this.latestFreezeStart(); // the planner's clash clamp: resolveStart + W - H - RETURN - 40
      const to = big ? Math.min(meet, latest) : (clash.binding ?? clash.pred);
      if (clash.binding === null) {
        if (!big) return;
        clash.raw = meet;
        clash.pred = to;
        clash.clamped = meet > latest;
        this.commit(clash);
        return;
      }
      // the clash moves only by >= 8 ms (the clamp may swallow the move); then its whooshes follow it in the same atomic round (WI-5b-R5
      // ruling 1, A5: swing_k at max(anchor_k, min(anchor_k + c0r_k, clash) - WHOOSH_LEAD_MS)); without it, each whoosh is a move of its own
      const clashMoves = big && Math.abs(to - clash.binding) >= RECOMMIT_MIN_DELTA_MS;
      // WI-5b-R8: the same on the clash path: after a hold, a bound clash whose refined meet the window clamps is SILENT
      if (big && meet > latest && this.holds.length > 0 && !this.silentFlag) this.silence(clash, 'held');
      const clashTo = clashMoves ? to : clash.binding;
      const group: Array<{ s: Slot; to: number }> = clashMoves ? [{ s: clash, to }] : [];
      const swingNext = new Map<Slot, number>();
      for (const side of ['p1', 'p2'] as const) {
        const sw = this.slots.find((x) => x.beat.id === `swing-${side}`);
        const c0r = this.plan.firstContactMs[side];
        if (!sw || sw.fired || c0r == null) continue;
        const a = anchorOf(side);
        const next = Math.max(a, Math.min(a + c0r, clashTo) - WHOOSH_LEAD_MS);
        swingNext.set(sw, next);
        if (sw.binding !== null && Math.abs(next - sw.binding) >= (clashMoves ? 0.5 : RECOMMIT_MIN_DELTA_MS)) group.push({ s: sw, to: next });
      }
      if (group.length === 0) return;
      if (!this.moveGroup(group, t, 'refine')) {
        // WI-5c ruling 1: a bound clash the refinement could not move although its picture is > LEAD_SILENCE_MS later: silent, fx follow
        if (clashMoves && !this.silentFlag && to - (clash.binding as number) > LEAD_SILENCE_MS) {
          this.silence(clash, 'lead');
          this.followPicture(clash, to, this.deps.now(), 'refine');
        }
        return;
      }
      if (clashMoves) {
        clash.raw = meet;
        clash.clamped = meet > latest;
      }
      for (const [sw, next] of swingNext) {
        if (sw.binding !== null) continue;
        sw.raw = next;
        sw.pred = next;
      }
    }, at - now);
  }

  /**
   * WI-5b-R4: ANCHOR_REFINE_LEAD_MS before contact j (j >= 1, armed right after its hitstop re-anchor bound it), re-anchor it on the
   * median implied anchor of the attacker frames presented since the hitstop before it ended (the same rule as contact 0: at least
   * REFINE_MIN_FRAMES frames, |delta| >= 8 ms, the acceptance window, the 25 ms guard, both consumers as a unit). Skipped while stalled.
   */
  private armSegmentRefine(j: number): void {
    const cj = this.contactSlot(j);
    const side = this.plan.attacker;
    this.disarm(this.segmentTimer);
    this.segmentTimer = null;
    if (!cj || side == null || cj.fired || this.segment?.index !== j) return;
    const at = (cj.binding ?? cj.pred) - ANCHOR_REFINE_LEAD_MS;
    const now = this.deps.now();
    if (at <= now) return;
    this.segmentTimer = this.arm(() => {
      this.segmentTimer = null;
      const seg = this.segment;
      if (!seg || seg.index !== j || cj.fired || this.stalledSides.size > 0 || seg.implied.length < REFINE_MIN_FRAMES) return;
      // WI-5b-R8: predict contact j at the clip's measured rate (segmentPrediction), not the nominal one
      const clipMs = cj.beat.clipMs ?? 0;
      const est = segmentPrediction(seg.points, clipMs);
      const delta = est.perf - cj.raw;
      if (Math.abs(delta) < RECOMMIT_MIN_DELTA_MS) return;
      // a frame AT contact j's clip time presented at the estimate: reanchor() then predicts contact j exactly there
      this.reanchor({ side, presentedPerf: est.perf, mediaTimeS: clipMs / 1000 }, j - 1, 'refine');
    }, at - now);
  }

  private contactSlot(index: number): Slot | undefined {
    return this.slots.find((x) => x.beat.kind === 'contact' && x.beat.index === index);
  }

  private runDerived(d: Derived): void {
    try {
      d.fn();
    } catch (e) {
      if (this.errors.length < MAX_ERRORS) this.errors.push(e);
    }
  }

  /**
   * A3.5 re-anchor from one sample. `afterIndex` is the contact whose hitstop just ended (-1 for a late
   * first sample). For every not-yet-fired contact j:
   *   raw_j' = presentedPerf + (contacts[j] - mediaTime*1000)/CLIP_RATE + (hitstops still ahead before j)*H
   * then the A2 clamp. The correction (on the first unfired contact) must lie in [-40, +250] ms.
   */
  private reanchor(sample: VideoSample, afterIndex: number, kind: ReanchorRecord['kind'], chase: { slot: Slot; base: number } | null = null): void {
    const now = this.deps.now();
    const H = this.plan.hitstopMs;
    const contacts = this.slots.filter((s) => s.beat.kind === 'contact');
    const unfired = contacts.filter((s) => !s.fired && s.beat.index > afterIndex);
    if (unfired.length === 0) return;
    const predict = (s: Slot): number => this.predictFrom(sample, s);
    const first = unfired[0];
    const correction = predict(first) - first.raw;
    // WI-5c: after a stall chase the first contact's prediction is a LOWER BOUND, not a measurement: the window's lower edge is measured
    // from the prediction before the chase (a frame that shows the clock kept running undoes the whole chase)
    const chasedMs = chase && chase.slot === first ? Math.max(0, first.raw - chase.base) : 0;
    const accepted = correction >= REANCHOR_ACCEPT_MIN_MS - chasedMs && correction <= REANCHOR_ACCEPT_MAX_MS;
    this.reanchors.push({ atPerf: now, kind, correctionMs: correction, accepted });
    if (!accepted) return;

    const latest = this.hitLatest();
    const proposed = new Map<Slot, { raw: number; pred: number; clamped: boolean }>();
    for (const s of unfired) {
      const raw = predict(s);
      proposed.set(s, { raw, pred: Math.min(raw, latest), clamped: raw > latest });
    }
    const final = contacts[contacts.length - 1];
    const c0 = contacts[0];
    const finalFired = final.fired;
    const c0Fired = c0.fired;
    const implied = sample.presentedPerf - (sample.mediaTimeS * 1000) / CLIP_RATE;
    // A bound contact moves only by the re-commit minimum; an unbound one simply takes its new prediction.
    const boundMoves = (c: Slot): boolean => c.binding !== null && proposed.has(c) && Math.abs((proposed.get(c) as { pred: number }).pred - c.binding) >= RECOMMIT_MIN_DELTA_MS;
    const willHold = (c: Slot, moved: boolean): number => {
      const pr = proposed.get(c);
      if (pr && (c.binding === null || (moved && boundMoves(c)))) return pr.pred;
      return c.binding ?? c.pred;
    };
    // Beats derived from the contacts: koCall from the final contact; and, while contact 0 has not fired (a late first sample, the
    // contact-0 refinement), start / exert / swing / parry from contact 0 (A5).
    const dependants = (moved: boolean): Array<{ s: Slot; next: number }> => {
      const out: Array<{ s: Slot; next: number }> = [];
      for (const s of this.slots) {
        if (s.fired || s.beat.kind === 'contact') continue;
        let next: number | null = null;
        if (s.beat.kind === 'koCall' && !finalFired) next = willHold(final, moved) + H + KO_CALL_DELAY_MS;
        else if (!c0Fired && afterIndex < 0) {
          const t0 = willHold(c0, moved);
          if (s.beat.kind === 'start') next = moved ? implied : (s.binding ?? s.pred);
          else if (s.beat.kind === 'exert') next = Math.max(moved ? implied : -Infinity, t0 - EXERT_LEAD_MS);
          else if (s.beat.kind === 'swing') next = Math.max(moved ? implied : -Infinity, t0 - WHOOSH_LEAD_MS);
          else if (s.beat.kind === 'parry') next = Math.max(moved ? implied : -Infinity, t0 - CHO.BLOCK_TINK_MS);
        }
        if (next !== null) out.push({ s, next });
      }
      return out;
    };
    // ONE ATOMIC GROUP (WI-5b-R5 ruling 1): every BOUND beat this re-anchor changes (the contacts that move by >= 8 ms and every
    // dependant that follows them) moves in one veto round, or none does. A pre-contact beat can no longer keep a stale time while its
    // contact moves: if its sound cannot follow (already playing) or it is inside the 25 ms guard, the whole group keeps its times and
    // every member is recorded as a veto.
    const deps = dependants(true);
    const group: Array<{ s: Slot; to: number }> = [];
    for (const c of unfired) if (boundMoves(c)) group.push({ s: c, to: (proposed.get(c) as { pred: number }).pred });
    for (const d of deps) if (d.s.binding !== null && Math.abs(d.next - d.s.binding) >= 0.5) group.push({ s: d.s, to: d.next });
    const moved = this.moveGroup(group, now, kind);
    // apply the outcome: moved contacts and every unbound contact take the new prediction; a contact the group could not move keeps its
    // binding (its prediction is still updated, as before); dependants follow the time their contact now HOLDS
    const follow: Array<{ s: Slot; to: number }> = [];
    for (const c of unfired) {
      const pr = proposed.get(c) as { raw: number; pred: number; clamped: boolean };
      c.raw = pr.raw;
      c.clamped = pr.clamped;
      c.pred = pr.pred;
      // WI-5b-R8 (verifier MAJOR 1): after a hold, a BOUND contact whose new proposal the window clamps can no longer land on its picture
      // (moved to `latest` or kept, its picture is later): SILENT, its already-scheduled sound cancelled (an unbound one: commit() does it)
      if (this.holds.length > 0 && !this.silentFlag && c.binding !== null && pr.clamped) this.silence(c, 'held');
      // WI-5c ruling 1: a BOUND contact this re-anchor could not move (refused, guard, failed) although its picture is now known to be
      // more than LEAD_SILENCE_MS later than its bound time never sounds early: SILENT (cue cancelled, or recorded as leadStarted), and
      // its fx follow the picture below if they still can
      else if (!this.silentFlag && c.binding !== null && pr.pred - c.binding > LEAD_SILENCE_MS) {
        this.silence(c, 'lead');
        follow.push({ s: c, to: pr.pred });
      }
    }
    for (const d of moved ? deps : dependants(false)) {
      if (d.s.binding !== null && !moved) continue; // a refused group keeps every bound dependant where it is
      d.s.raw = d.next;
      d.s.pred = d.next;
    }
    // bind the unbound: A3.5 (a), a contact commits at ITS accepted re-anchor, the one after the hitstop right before it
    const ownReanchor = first.beat.index === afterIndex + 1 ? first : null;
    for (const c of unfired) if (c.binding === null) this.place(c, c === ownReanchor, now);
    for (const d of deps) if (d.s.binding === null && !d.s.fired) this.place(d.s, false, now);
    for (const f of follow) this.followPicture(f.s, f.to, now, kind);
  }

  /** A3.5: when contact `s` is shown, predicted from one presented frame. A hitstop is still AHEAD of the sampled frame when its contact
   *  has not fired, or has fired but its pause has not ended yet (a frame presented before the pause took hold). */
  private predictFrom(sample: VideoSample, s: Slot): number {
    const clipMs = s.beat.clipMs ?? 0;
    const ahead = this.slots.filter((c) => c.beat.kind === 'contact' && c.beat.index < s.beat.index && (!c.fired || !c.hitstopEnded)).length;
    return sample.presentedPerf + (clipMs - sample.mediaTimeS * 1000) / CLIP_RATE + ahead * this.plan.hitstopMs;
  }

  /** Bind an unbound beat: now if `own`, else at T - COMMIT_LEAD_MS. */
  private place(s: Slot, own: boolean, now: number): void {
    if (s.binding !== null) return;
    if (own) {
      this.commit(s);
      return;
    }
    this.disarm(s.commitTimer);
    const commitAt = Math.max(now, s.pred - COMMIT_LEAD_MS);
    if (commitAt <= now) this.commit(s);
    else s.commitTimer = this.arm(() => this.commit(s), commitAt - now);
  }

  /** A consumer's objection to moving bound beat `s` to `Tn` (canMove): 'refused' (it cannot place the move), 'sounding' (its output for
   *  this beat has already STARTED: nothing can move it), or null. 'refused' wins. A throwing consumer does not object. */
  private objection(s: Slot, Tn: number, ctx: MoveContext): 'refused' | 'sounding' | null {
    const view = { ...this.view(s), perf: s.binding ?? s.pred };
    let out: 'refused' | 'sounding' | null = null;
    for (const c of [...this.consumers]) {
      if (!c.canMove) continue;
      try {
        const a = c.canMove(view, Tn, ctx);
        if (a === false) return 'refused';
        if (a === 'sounding') out = 'sounding';
      } catch (e) {
        if (this.errors.length < MAX_ERRORS) this.errors.push(e);
      }
    }
    return out;
  }

  /**
   * A3.5 re-commit of a GROUP of bound beats, ATOMIC for every consumer (WI-5b-R4, extended to groups by WI-5b-R5 ruling 1). Returns true
   * when the group moved (or had nothing to move), false when every member kept its time.
   *   0. the RULE, for every member: now <= min(T, T') - 25 ms. One member too close = the group cannot move as a unit: 'guard' veto.
   *   1. the VETO ROUND, before anything moves: every consumer's canMove for every member (the audio asks every cue, with its one-quantum
   *      margin). One refusal = nothing moves for anyone: 'refused' veto, one record per member.
   *   2. EXECUTION, member by member: binding := T', every consumer told (onBeatMoved). If a consumer cannot follow, every member moved so
   *      far (this one included) goes back to its T and every consumer already told is told the reverse move (a reverse that a consumer
   *      cannot follow either is counted in `revertFailures`, which must stay 0); no visual timer was re-armed: 'failed' veto per member.
   *   3. Only when EVERY member followed are the visual timers re-armed and the moves recorded.
   */
  private moveGroup(members: Array<{ s: Slot; to: number }>, now: number, cause: ReanchorRecord['kind']): boolean {
    let live = members.filter((m) => m.s.binding !== null && !m.s.fired);
    if (live.length === 0) return true;
    const refuse = (reason: VetoRecord['reason']): boolean => {
      for (const m of live) this.vetoes.push({ beatId: m.s.beat.id, atPerf: now, fromPerf: m.s.binding as number, toPerf: m.to, reason });
      return false;
    };
    // 1. the VETO ROUND first. A pre-contact DEPENDANT whose sound has already STARTED (canMove: 'sounding') cannot follow by any mechanism:
    //    like a fired beat it keeps its time (sight with its sound) and is recorded as a 'sounding' veto, judged against its own truth; the
    //    rest of the group still moves as a unit. Anything else a consumer refuses, and a sounding CONTACT / CLASH, holds the whole group.
    // WI-5b-R5 MOVE CONTEXT: contact 0 (the clash on a clash path) after this group's move: what every member's pre-contact check is made against
    const first = this.slots.find((x) => (x.beat.kind === 'contact' && x.beat.index === 0) || x.beat.kind === 'clash');
    const firstMember = first ? live.find((m) => m.s === first) : undefined;
    const ctxFwd: MoveContext = { contact0Perf: firstMember ? firstMember.to : first ? (first.binding ?? first.pred) : null };
    const ctxBack: MoveContext = { contact0Perf: first ? (first.binding ?? first.pred) : null }; // taken BEFORE anything moves
    const objections = live.map((m) => this.objection(m.s, m.to, ctxFwd));
    if (objections.includes('refused')) return refuse('refused');
    const sounding = live.filter((_, k) => objections[k] === 'sounding');
    if (sounding.some((m) => m.s.beat.kind === 'contact' || m.s.beat.kind === 'clash')) return refuse('refused');
    for (const m of sounding) this.vetoes.push({ beatId: m.s.beat.id, atPerf: now, fromPerf: m.s.binding as number, toPerf: m.to, reason: 'sounding' });
    live = live.filter((m) => !sounding.includes(m));
    if (live.length === 0) return false;
    // 2. the RULE, for every member still moving: now <= min(T, T') - 25 ms; one member too close = the group cannot move as a unit
    if (live.some((m) => now > Math.min(m.s.binding as number, m.to) - RECOMMIT_GUARD_MS)) return refuse('guard');
    const done: Array<{ s: Slot; from: number; to: number; told: BeatConsumer[] }> = [];
    for (const m of live) {
      const from = m.s.binding as number;
      m.s.binding = m.to;
      m.s.pred = m.to;
      const view = this.view(m.s);
      const told: BeatConsumer[] = [];
      let followedAll = true;
      for (const c of [...this.consumers]) {
        if (!c.onBeatMoved) continue;
        let followed = true;
        try {
          followed = c.onBeatMoved(view, from, ctxFwd) !== false;
        } catch (e) {
          if (this.errors.length < MAX_ERRORS) this.errors.push(e);
        }
        if (!followed) {
          followedAll = false;
          break;
        }
        told.push(c);
      }
      done.push({ s: m.s, from, to: m.to, told });
      if (followedAll) continue;
      for (const d of [...done].reverse()) {
        d.s.binding = d.from;
        d.s.pred = d.from;
        const back = this.view(d.s);
        for (const t of d.told) {
          try {
            if (t.onBeatMoved?.(back, d.to, ctxBack) === false) this.revertFailures += 1;
          } catch (e) {
            this.revertFailures += 1;
            if (this.errors.length < MAX_ERRORS) this.errors.push(e);
          }
        }
      }
      for (const x of live) this.vetoes.push({ beatId: x.s.beat.id, atPerf: now, fromPerf: done.find((d) => d.s === x.s)?.from ?? (x.s.binding as number), toPerf: x.to, reason: 'failed' });
      return false;
    }
    for (const d of done) {
      this.disarm(d.s.fireTimer);
      d.s.fireTimer = this.arm(() => this.fire(d.s, false), d.to - now);
      this.moves.push({ beatId: d.s.beat.id, atPerf: now, fromPerf: d.from, toPerf: d.to, cause });
    }
    return true;
  }
}
