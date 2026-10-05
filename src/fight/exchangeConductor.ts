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
// The visual timer is armed at the committed time and is re-armed by a re-commit in the same call, so
// sound and sight cannot disagree about when a beat happens.
//
// Timeline of one exchange:
//   1. start(): dispatchPerf = resolveStartPerf = now. Per anchor clock a DEADLINE timer is armed.
//   2. The anchor of a clock RESOLVES at the earlier of its first sample (a video frame via videoSample, or
//      the first stage frame via stageFrame) and its deadline (anchor = dispatchPerf, mode 'nominal').
//   3. When every clock the plan needs is resolved, beat times are computed with the planner's own
//      resolveBeatTimes (A2 clamp included). NOTHING commits before this point (A3.5).
//   4. Commit: contact 0 commits at resolution; every other beat at max(resolution, T - COMMIT_LEAD_MS).
//      A beat whose time is already past at commit fires immediately (late) and says so.
//   5. Re-anchor (clipHit): after each hitstop ends, the FIRST attacker video sample predicts every
//      not-yet-fired contact. A correction outside [-40, +250] ms is rejected. The next contact commits
//      at its accepted re-anchor; a committed beat moves only if |dT| >= 8 ms AND
//      now <= min(T, T') - 25 ms (the re-commit rule), and then it moves for ALL consumers at once.
//   6. `waiting` (after the anchor) marks that video stalled: no re-anchor or stall check chases it until it
//      presents a frame again (a start-up `waiting` before the anchor is the restart's own seek: not counted).
//   7. dispose() cancels every timer; nothing fires afterwards.
//
// Derived visual timers (A4) are registered with `after(beatId, offsetMs, fn)` and armed when their beat
// FIRES, at firedPerf + offset. A re-commit therefore moves them with their beat, and a timer callback that
// runs a few ms late does not shorten the hitstop or the holds that follow it.
import { CLAMP_TAIL_MS, CLIP_RATE, EXERT_LEAD_MS, KO_CALL_DELAY_MS, WHOOSH_LEAD_MS, CHO } from './choreoConsts';
import { resolveBeatTimes } from './exchangePlan';
import type { Beat, ExchangePlan, Side } from './exchangePlan';

// ---- module consts (A3), real ms ------------------------------------------------------------------
/** Upper bound of the anchor deadline. */
export const ANCHOR_DEADLINE_MAX_MS = 150;
/** The least lead an audio cue needs; the deadline leaves this much before the first contact. */
export const AUDIO_MIN_LEAD_MS = 25;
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
 * HITSTOP GATE (WI-4, measured). The contact's fx fire at the committed time T, but the video freeze starts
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
 * STALL CHECK (WI-4, measured: ~3% of hitstop resumes on the shared box showed no frame for 120-240 ms).
 * If, this long before the last moment the re-commit rule still allows a move (T - RECOMMIT_GUARD_MS), the
 * attacker has shown NO frame since the hitstop ended, the video cannot show the next contact before
 * now + (contact - last presented media)/CLIP_RATE. That lower bound is applied as a re-anchor (same
 * acceptance window, same re-commit rule, both consumers move as a unit). Skipped once `waiting` fired.
 */
export const STALL_CHECK_MARGIN_MS = 5;
/**
 * ANCHOR REFINEMENT (WI-4 fix round, measured). One presented frame carries the display's vsync phase (a
 * 48 fps clip on a 60 Hz output: 0-12.5 ms) and any start-up jitter, so the first playing frame alone left
 * contact 0 a median 16.7 ms early on the loaded box (fix-round run 5). COMMIT_LEAD_MS before contact 0,
 * the MEDIAN implied anchor of every playing frame received so far (before contact 0's frame) re-anchors
 * contact 0 through the ordinary re-anchor: same acceptance window, same 8 ms / 25 ms re-commit rule, both
 * consumers move as a unit. Offline on the recorded frames: i=0 |drift| p95 47.1 -> 34.4 (run 5) and
 * 36.5 -> 23.3 (run 4), with no move blocked by the guard at this lead. Skipped while the video is stalled.
 */
export const ANCHOR_REFINE_LEAD_MS = COMMIT_LEAD_MS;

export type AnchorClock = Side | 'stage';
/** How the anchor was resolved: a video frame, a stage frame, or the deadline / effect run (nominal). */
export type AnchorMode = 'pending' | 'video' | 'stage' | 'nominal';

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
  /** The beat's time was already past when it committed (it fires immediately). */
  readonly late: boolean;
  readonly nowPerf: number;
}

export interface FireInfo {
  readonly firedPerf: number;
  readonly late: boolean;
}

export interface BeatConsumer {
  onBeatTimeKnown?(beat: ConductedBeat, info: CommitInfo): void;
  onBeatMoved?(beat: ConductedBeat, prevPerf: number): void;
  onBeat?(beat: ConductedBeat, info: FireInfo): void;
  /** clipHit contacts and the clipClash clash freeze both videos for plan.hitstopMs: the freeze starts
   *  once the contact frame is on screen (HITSTOP_GATE_MAX_MS fallback)... */
  onHitstopBegin?(beat: ConductedBeat): void;
  /** ...and ends plan.hitstopMs later. */
  onHitstopEnd?(beat: ConductedBeat): void;
}

/** One record per resolution / re-anchor decision, for tests and the debug log. */
export interface ReanchorRecord {
  readonly atPerf: number;
  readonly kind: 'hitstop' | 'late-first-sample' | 'stall' | 'refine';
  readonly correctionMs: number;
  readonly accepted: boolean;
}

interface Derived {
  readonly offsetMs: number;
  readonly fn: () => void;
}

interface Slot {
  readonly beat: Beat;
  /** Unclamped predicted absolute time (contacts and the clash), else equal to `pred`. */
  raw: number;
  /** Predicted (clamped) absolute time. */
  pred: number;
  clamped: boolean;
  committed: number | null;
  fired: boolean;
  /** clip paths: this beat's video hitstop has ended (the video is moving again after it). */
  hitstopEnded: boolean;
  commitTimer: unknown;
  fireTimer: unknown;
}

const MAX_ERRORS = 20;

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
  /** A clock that resolved by deadline may still get its first real frame: used as a re-anchor once. */
  private readonly lateFirstSample = new Set<AnchorClock>();
  /** The latest presented media time per side (s), from any sample. */
  private readonly lastMediaS = new Map<Side, number>();
  /** clipHit: implied anchors of the playing frames before contact 0's frame (the refinement's input). */
  private readonly impliedAnchors: number[] = [];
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

  constructor(plan: ExchangePlan, deps: ConductorDeps) {
    this.plan = plan;
    this.deps = deps;
    this.slots = plan.beats.map((beat) => ({
      beat,
      raw: 0,
      pred: 0,
      clamped: false,
      committed: null,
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

  /** A derived timer: `offsetMs` after beat `beatId` actually fires (A4). Offsets are >= 0. */
  after(beatId: string, offsetMs: number, fn: () => void): void {
    this.requireBeat(beatId);
    if (!(offsetMs >= 0)) throw new RangeError(`derived offset must be >= 0 (got ${offsetMs})`);
    const list = this.derived.get(beatId) ?? [];
    list.push({ offsetMs, fn });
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
        if (this.modes.get(c) === 'pending') {
          this.resolveClock(c, this.dispatchPerf, 'nominal');
          if (c !== 'stage') this.lateFirstSample.add(c);
        }
      }, ms);
    }
  }

  /** A presented frame of `sample.side`'s active video (rVFC, or the `playing` fallback). */
  videoSample(sample: VideoSample): void {
    if (!this.started || this.disposed) return;
    const side = sample.side;
    if (!this.clocks.includes(side)) return;
    const implied = sample.presentedPerf - (sample.mediaTimeS * 1000) / CLIP_RATE;
    if (implied >= this.dispatchPerf - STALE_ANCHOR_TOLERANCE_MS) {
      this.lastMediaS.set(side, sample.mediaTimeS);
      this.checkGate();
      this.noteImpliedAnchor(sample, implied);
    }
    if (this.modes.get(side) === 'pending') {
      if (implied < this.dispatchPerf - STALE_ANCHOR_TOLERANCE_MS) return; // stale frame, not this playback
      if (sample.source !== 'playing' && sample.mediaTimeS <= 0) return; // the seek frame: not the playing clock
      this.resolveClock(side, implied, 'video');
      return;
    }
    // A media-0 rVFC frame is the restart's seek frame on THIS path too: it neither counts as the late first
    // sample nor consumes that one-shot (the next, playing frame does).
    if (sample.source !== 'playing' && sample.mediaTimeS <= 0) return;
    // Only the very first frame of a deadline-resolved clock counts as a late first sample.
    const lateFirst = this.lateFirstSample.delete(side);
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
      this.reanchor(sample, after, 'hitstop');
      return;
    }
    if (lateFirst && implied >= this.dispatchPerf - STALE_ANCHOR_TOLERANCE_MS) {
      // Resolved by deadline; this is the first real frame. It may correct beats that are still far
      // enough ahead (same acceptance window and re-commit rule as a hitstop re-anchor).
      this.reanchor(sample, -1, 'late-first-sample');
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
  /** The binding time of a committed beat, else null. */
  committedTime(beatId: string): number | null {
    return this.slotOf(beatId)?.committed ?? null;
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
    return { ...s.beat, perf: s.committed ?? s.pred, clamped: s.clamped };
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
    }
    this.armAnchorRefine();
    // Commit order = time order, so beats that are already due fire in the order they happen.
    const order = [...this.slots].sort((a, b) => a.pred - b.pred);
    for (const s of order) {
      const isContact0 = s.beat.kind === 'contact' && s.beat.index === 0;
      const commitAt = isContact0 ? now : Math.max(now, s.pred - COMMIT_LEAD_MS);
      if (commitAt <= now) this.commit(s);
      else s.commitTimer = this.arm(() => this.commit(s), commitAt - now);
    }
  }

  private commit(s: Slot): void {
    if (s.committed !== null || s.fired || this.disposed) return;
    this.disarm(s.commitTimer);
    s.commitTimer = null;
    const now = this.deps.now();
    s.committed = s.pred;
    const late = s.committed < now;
    this.emit('onBeatTimeKnown', this.view(s), { late, nowPerf: now });
    if (s.committed <= now) this.fire(s, late);
    else s.fireTimer = this.arm(() => this.fire(s, false), s.committed - now);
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
      if (d.offsetMs <= 0) this.runDerived(d);
      else this.arm(() => this.runDerived(d), d.offsetMs);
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
   * clipClash resolveStart + W - H - RETURN_MS - CLAMP_TAIL_MS (the settle-home also fits, FE:1851 guard)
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
        this.armStallCheck(s.beat.index);
      }
    }, this.plan.hitstopMs);
  }

  /** Collect a playing frame's implied anchor while contact 0 has neither fired nor been reached. */
  private noteImpliedAnchor(sample: VideoSample, implied: number): void {
    if (this.plan.path !== 'clipHit' || sample.side !== this.plan.attacker) return;
    if (sample.source !== 'playing' && sample.mediaTimeS <= 0) return; // the seek frame
    const c0 = this.slots.find((x) => x.beat.kind === 'contact' && x.beat.index === 0);
    if (!c0 || c0.fired || sample.mediaTimeS * 1000 >= (c0.beat.clipMs ?? Infinity)) return;
    if (this.impliedAnchors.length < 64) this.impliedAnchors.push(implied);
  }

  /** ANCHOR_REFINE_LEAD_MS before contact 0: re-anchor it on the median implied anchor of its playing frames. */
  private armAnchorRefine(): void {
    const side = this.plan.attacker;
    const c0 = this.slots.find((x) => x.beat.kind === 'contact' && x.beat.index === 0);
    if (this.plan.path !== 'clipHit' || side == null || !c0) return;
    const at = (c0.committed ?? c0.pred) - ANCHOR_REFINE_LEAD_MS;
    const now = this.deps.now();
    if (at <= now) return;
    this.arm(() => {
      if (c0.fired || this.stalledSides.size > 0 || this.impliedAnchors.length === 0) return;
      const sorted = [...this.impliedAnchors].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      // Only a refinement that could move a beat is applied (the re-commit minimum); the rest is noise.
      const delta = median + (c0.beat.clipMs ?? 0) / CLIP_RATE - c0.raw;
      if (Math.abs(delta) < RECOMMIT_MIN_DELTA_MS) return;
      this.reanchor({ side, presentedPerf: median, mediaTimeS: 0 }, -1, 'refine');
    }, at - now);
  }

  /** After contact k's hitstop: check, just before the re-commit guard closes, that the video moved again. */
  private armStallCheck(k: number): void {
    const next = this.slots.find((x) => x.beat.kind === 'contact' && x.beat.index === k + 1);
    const side = this.plan.attacker;
    if (!next || next.fired || side == null) return;
    const at = (next.committed ?? next.pred) - RECOMMIT_GUARD_MS - STALL_CHECK_MARGIN_MS;
    this.arm(() => {
      if (this.awaitingAfter !== k || this.stalledSides.size > 0 || next.fired) return; // a frame came (or we stopped chasing)
      const last = this.lastMediaS.get(side);
      if (last === undefined) return;
      this.reanchor({ side, presentedPerf: this.deps.now(), mediaTimeS: last }, k, 'stall');
    }, at - this.deps.now());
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
  private reanchor(sample: VideoSample, afterIndex: number, kind: ReanchorRecord['kind']): void {
    const now = this.deps.now();
    const H = this.plan.hitstopMs;
    const contacts = this.slots.filter((s) => s.beat.kind === 'contact');
    const unfired = contacts.filter((s) => !s.fired && s.beat.index > afterIndex);
    if (unfired.length === 0) return;
    // A hitstop is still AHEAD of the sampled frame when its contact has not fired, or has fired but its
    // pause has not ended yet (a frame presented before the pause took hold).
    const predict = (s: Slot): number => {
      const clipMs = s.beat.clipMs ?? 0;
      const ahead = contacts.filter((c) => c.beat.index < s.beat.index && (!c.fired || !c.hitstopEnded)).length;
      return sample.presentedPerf + (clipMs - sample.mediaTimeS * 1000) / CLIP_RATE + ahead * H;
    };
    const first = unfired[0];
    const correction = predict(first) - first.raw;
    const accepted = correction >= REANCHOR_ACCEPT_MIN_MS && correction <= REANCHOR_ACCEPT_MAX_MS;
    this.reanchors.push({ atPerf: now, kind, correctionMs: correction, accepted });
    if (!accepted) return;

    const latest = this.hitLatest();
    const moved: Slot[] = [];
    for (const s of unfired) {
      s.raw = predict(s);
      s.pred = Math.min(s.raw, latest);
      s.clamped = s.raw > latest;
      moved.push(s);
    }
    // Beats derived from the contacts move with them: koCall from the final contact; and, while contact 0
    // has not fired (a late first sample), start / exert / swing / parry from the re-anchored contact 0.
    // A contact that kept its committed time (the re-commit guard refused the move) still binds what
    // derives from it, so the dependants read the BINDING time where there is one.
    const final = contacts[contacts.length - 1];
    const c0 = contacts[0];
    const binding = (c: Slot): number => (c.committed !== null && c.committed !== c.pred && !this.wouldMove(c, now) ? c.committed : c.pred);
    const implied = sample.presentedPerf - (sample.mediaTimeS * 1000) / CLIP_RATE;
    for (const s of this.slots) {
      if (s.fired || s.beat.kind === 'contact') continue;
      let next: number | null = null;
      if (s.beat.kind === 'koCall' && !final.fired) next = binding(final) + H + KO_CALL_DELAY_MS;
      else if (!c0.fired && afterIndex < 0) {
        const t0 = binding(c0);
        if (s.beat.kind === 'start') next = implied;
        else if (s.beat.kind === 'exert') next = Math.max(implied, t0 - EXERT_LEAD_MS);
        else if (s.beat.kind === 'swing') next = Math.max(implied, t0 - WHOOSH_LEAD_MS);
        else if (s.beat.kind === 'parry') next = Math.max(implied, t0 - CHO.BLOCK_TINK_MS);
      }
      if (next === null) continue;
      s.raw = next;
      s.pred = next;
      moved.push(s);
    }

    // A3.5 (a): a contact commits at ITS accepted re-anchor, the one after the hitstop right before it.
    const ownReanchor = first.beat.index === afterIndex + 1 ? first : null;
    for (const s of moved) {
      if (s.committed === null) {
        if (s === ownReanchor) {
          this.commit(s); // A3.5 (a): the next contact commits at its accepted re-anchor
        } else {
          this.disarm(s.commitTimer);
          const commitAt = Math.max(now, s.pred - COMMIT_LEAD_MS);
          if (commitAt <= now) this.commit(s);
          else s.commitTimer = this.arm(() => this.commit(s), commitAt - now);
        }
      } else {
        this.maybeRecommit(s, now);
      }
    }
  }

  /** The A3.5 re-commit rule: |dT| >= 8 ms and now <= min(T, T') - 25 ms. */
  private wouldMove(s: Slot, now: number): boolean {
    if (s.committed === null || s.fired) return false;
    const T = s.committed;
    const Tn = s.pred;
    return Math.abs(Tn - T) >= RECOMMIT_MIN_DELTA_MS && now <= Math.min(T, Tn) - RECOMMIT_GUARD_MS;
  }

  /** A3.5 re-commit: move a committed, unfired beat only if the rule allows; otherwise it keeps T. */
  private maybeRecommit(s: Slot, now: number): void {
    if (!this.wouldMove(s, now) || s.committed === null) return;
    const T = s.committed;
    const Tn = s.pred;
    this.disarm(s.fireTimer);
    s.committed = Tn;
    this.emit('onBeatMoved', this.view(s), T);
    s.fireTimer = this.arm(() => this.fire(s, false), Tn - now);
  }
}
