// The cue scheduler (spec §B `scheduler.ts`, §E). Talks to an INJECTED AudioBackend, so every
// rule here is node-tested against a fake backend (scheduler.test.ts).
//
// Rules:
// - Scopes are keyed by OBJECT IDENTITY (`openScope(lastOutcome)`); reopening the same key returns
//   the same scope.
// - Dispatch-once: at most one cue per (scope, cueId). A second `scheduleCue` with the same id is a
//   no-op ('duplicate'); `recommitCue` REPLACES a not-yet-started source, it never adds one.
// - `scope.cancel()` stops every started or scheduled source of the scope (a source scheduled in
//   the future is stopped before its start, so it never sounds) and forgets their cue ids, so a
//   StrictMode re-run (open → schedule → cancel → reopen → schedule) leaves exactly one live source.
// - A sample whose buffer is missing plays its synth fallback with the SAME sync instant; a voice
//   line (fallback null) is silent and logged `no-asset`.
// - start = ctxAt(T) − syncMs/1000/rate.
// - Stale / hidden / suspended cues are dropped and counted (clock.ts `cueDisposition`).
// - Voice stealing through `admitVoice` (voices.ts).
// - NOTHING throws out of this module: every entry point catches, counts `errors`, and returns.
//
// RG-C5: `scheduleCue(scope, cueId, atPerf, voice, kind, timing?)` has no gain or intensity
// argument. Gain, bus and priority come only from the frozen EVENT_PROFILE[kind].

import { cueDisposition, sourceStartCtx, type Disposition } from './clock';
import { EVENT_PROFILE, type Bus, type CueKind } from './cues';
import { pickPlaybackRate } from './variants';
import { admitVoice, type ActiveVoice } from './voices';
import { SYNTH_SYNC_MS, type SynthId } from './synthVoices';

/** A decoded-sample voice, with the synth that stands in for it (null = silent `no-asset`). */
export interface SampleVoice {
  readonly url: string;
  readonly syncMs: number;
  readonly fallback: SynthId | null;
  /** A fixed gain of THIS FILE in dB, added to its cue profile's (the universal hit: sampleBank.ts, measured by scripts/audio/hit-gain.mjs). A constant
   *  of the asset, the same on every play: never an argument of a cue and never a function of how much was won (RG-C5). Absent = 0. */
  readonly gainDb?: number;
}

export type CueVoice = SynthId | SampleVoice;

export interface SourceHandle {
  /** The context time the source actually starts (the backend clamps a past time to now). */
  readonly startCtx: number;
  readonly endCtx: number;
  stop(): void;
}

/** Everything the scheduler needs from the outside world. The web implementation is webAudioBackend.ts. */
export interface AudioBackend {
  nowPerf(): number;
  isVisible(): boolean;
  /** True when a source scheduled now would be rendered (context running or resuming in a gesture). */
  isRunning(): boolean;
  currentCtxTime(): number;
  /** performance.now() target → context time at which a source is HEARD at that target (A6). */
  ctxAt(perf: number): number;
  outputLatencyS(): number;
  hasSample(url: string): boolean;
  /** Preview bake-in: fetch (once) and decode (once the context exists) these one-shot samples. Optional; never throws; a failed one stays absent (synth). */
  loadSamples?(urls: readonly string[]): void;
  /**
   * `kind` is a ROUTING TAG only (the WI-3 debug taps pick the impact / swing family by it). It carries no
   * level: gain, bus and pan are the arguments before it. `cueId` (WI-5b fix round 3) is a DEBUG tag for the
   * backend's start log (the sync judge matches each chord member to its own start by it); it carries nothing else.
   */
  startSample(url: string, startCtx: number, rate: number, bus: Bus, gainDb: number, pan: number, kind?: CueKind, cueId?: string): SourceHandle;
  startSynth(id: SynthId, startCtx: number, bus: Bus, gainDb: number, pan: number, kind?: CueKind, cueId?: string): SourceHandle;
}

/**
 * RE-COMMIT MARGIN (WI-5b fix round 3, verifier MED). `canRecommit` is asked for EVERY cue of a beat before any of them moves, and
 * the moves follow in the same JS turn; the context clock advances in render quanta (128 frames) between any two reads, so a
 * source whose start is less than one quantum ahead can pass the check and then be found started by the move (measured once in
 * 27 KO re-commits: the impact moved +12.4 ms, its koSweet chord-mate stayed, two sounds 12 ms apart). The check therefore
 * demands at least one quantum between the context's current time and BOTH the old source's start and the new one's. One
 * quantum is 2.90 ms at 44.1 kHz and 2.67 ms at 48 kHz (the two standard rates): 128 / 44100 covers both.
 */
export const RECOMMIT_MARGIN_S = 128 / 44100;

/** Optional timing / routing facts of a cue. None of them is a level. */
export interface CueOptions {
  /** The exchange's first contact (perf ms), for the swing / exert / release rules (E-L1). */
  readonly contact0Perf?: number | null;
  /** Voice-limit slot key (e.g. `p1:strikeImpact`). Defaults to the synth id or sample url. */
  readonly slot?: string;
  /** Owner side → fixed pan (p1 −0.3, p2 +0.3, none centred). */
  readonly owner?: 'p1' | 'p2' | null;
}

export type ScheduleResult = Disposition | 'duplicate' | 'cancelled' | 'no-asset' | 'voice-refused' | 'error';
/** WI-5c ruling 1: what cancelCue did. 'cut' = a live source was stopped (it had not started, or started less than one render quantum
 *  ago); 'leadStarted' = its source started earlier than that: it is NOT cut (it keeps playing; the caller records and judges it);
 *  'none' = nothing live (never scheduled, already ended, an unknown id or scope), or a backend error. */
export type CancelResult = 'cut' | 'leadStarted' | 'none';

export interface CueLogEntry {
  readonly cueId: string;
  readonly kind: CueKind;
  readonly intendedPerf: number;
  readonly ctxStart: number | null;
  readonly syncMs: number;
  readonly rate: number;
  readonly outputLatency: number;
  readonly disposition: ScheduleResult;
  readonly recommitted: boolean;
  readonly via: 'sample' | 'synth' | 'none';
  /** What was asked for: the sample url, or the synth id (debug log only: lets a gate see WHICH file a cue meant). */
  readonly voice: string;
  readonly loggedPerf: number;
}

export interface SchedulerStats {
  scheduled: number;
  latePlayed: number;
  dropStale: number;
  dropHidden: number;
  dropSuspended: number;
  duplicates: number;
  cancelledRefusals: number;
  synthFallbacks: number;
  noAsset: number;
  recommits: number;
  /** A chord re-commit that moved some members and could not put them back (recommitChord): must stay 0. */
  chordSplits: number;
  steals: number;
  voiceRefused: number;
  stopped: number;
  errors: number;
  live: number;
}

export interface ScopeOptions {
  /** Music scopes survive `cancelAll()` (visibility hidden cancels non-music only). */
  readonly music?: boolean;
  /** Fire-and-forget scopes (the provider facade): ended / dropped cue ids are forgotten. */
  readonly transient?: boolean;
}

export interface ScopeHandle {
  readonly key: object;
  cancel(): void;
}

interface LiveEntry {
  readonly cueId: string;
  readonly kind: CueKind;
  readonly voice: CueVoice;
  readonly via: 'sample' | 'synth';
  readonly syncMs: number;
  readonly rate: number;
  readonly slot: string;
  readonly pan: number;
  opts: CueOptions;
  handle: SourceHandle;
  seq: number;
  /** The sync time (perf ms) the live source is placed at: where a failed chord move puts it back. */
  atPerf: number;
}

interface ScopeState {
  readonly key: object;
  readonly music: boolean;
  readonly transient: boolean;
  readonly fired: Set<string>;
  readonly live: Map<string, LiveEntry>;
  cancelled: boolean;
  handle: ScopeHandle;
}

const PAN_BY_OWNER = Object.freeze({ p1: -0.3, p2: 0.3 });

/**
 * WI-5b-R5: the E-L1 reference of a pre-contact cue (its peak must land before contact 0) for a MOVE. A group move shifts contact 0 and
 * its pre-contact beats together, so the check must use contact 0's time AFTER the move (`contact0Perf`, given by the conductor's move
 * context), not the time it had when the cue was scheduled: round 5's first audio run refused every large refinement because a whoosh
 * moved +50 ms was compared with contact 0's OLD time. A cue scheduled without a reference (a contact) keeps none.
 */
function contact0Ref(entry: { opts: CueOptions }, contact0Perf: number | null | undefined): number | null {
  if (entry.opts.contact0Perf == null) return null;
  return contact0Perf === undefined || contact0Perf === null ? entry.opts.contact0Perf : contact0Perf;
}

export class AudioScheduler {
  private readonly scopes = new WeakMap<object, ScopeState>();
  private readonly open = new Set<ScopeState>();
  private seq = 0;
  private readonly counters: Omit<SchedulerStats, 'live'> = {
    scheduled: 0,
    latePlayed: 0,
    dropStale: 0,
    dropHidden: 0,
    dropSuspended: 0,
    duplicates: 0,
    cancelledRefusals: 0,
    synthFallbacks: 0,
    noAsset: 0,
    recommits: 0,
    chordSplits: 0,
    steals: 0,
    voiceRefused: 0,
    stopped: 0,
    errors: 0,
  };

  constructor(
    private readonly backend: AudioBackend,
    private readonly log: ((e: CueLogEntry) => void) | null = null,
  ) {}

  openScope(key: object, opts: ScopeOptions = {}): ScopeHandle {
    const existing = this.scopes.get(key);
    if (existing) {
      existing.cancelled = false;
      this.open.add(existing);
      return existing.handle;
    }
    const state: ScopeState = {
      key,
      music: opts.music === true,
      transient: opts.transient === true,
      fired: new Set(),
      live: new Map(),
      cancelled: false,
      handle: { key, cancel: () => undefined },
    };
    state.handle = { key, cancel: () => this.cancelState(state) };
    this.scopes.set(key, state);
    this.open.add(state);
    return state.handle;
  }

  scheduleCue(scope: ScopeHandle, cueId: string, atPerf: number, voice: CueVoice, kind: CueKind, options: CueOptions = {}): ScheduleResult {
    try {
      // Whitelist: only the three known option fields ever reach the scheduling path, whatever the
      // caller's object carries (a smuggled `gainDb` has nowhere to go).
      const timing: CueOptions = { contact0Perf: options.contact0Perf, slot: options.slot, owner: options.owner };
      const state = this.scopes.get(scope.key);
      if (!state || state.cancelled) {
        this.counters.cancelledRefusals += 1;
        return 'cancelled';
      }
      this.prune();
      // Exchange scopes: once per (scope, cueId) for the scope's life. Transient (provider) scopes:
      // once per LIVE cue id; the facade gives every call a fresh id, so provider cues are not deduped.
      if (state.fired.has(cueId) || state.live.has(cueId)) {
        this.counters.duplicates += 1;
        return 'duplicate';
      }
      const b = this.backend;
      const now = b.nowPerf();

      // Resolve what will actually sound.
      let via: 'sample' | 'synth' | 'none';
      let syncMs: number;
      let rate = 1;
      if (typeof voice === 'string') {
        via = 'synth';
        syncMs = SYNTH_SYNC_MS[voice];
      } else if (b.hasSample(voice.url)) {
        via = 'sample';
        syncMs = voice.syncMs;
        rate = pickPlaybackRate(kind);
      } else if (voice.fallback !== null) {
        via = 'synth';
        syncMs = SYNTH_SYNC_MS[voice.fallback];
        this.counters.synthFallbacks += 1;
      } else {
        via = 'none';
        syncMs = 0;
      }

      const disposition = cueDisposition(now, atPerf, kind, b.isVisible(), b.isRunning(), {
        syncMs,
        rate,
        contact0Perf: timing.contact0Perf ?? null,
      });
      if (!state.transient) state.fired.add(cueId);

      if (disposition === 'drop-hidden' || disposition === 'drop-stale' || disposition === 'drop-suspended') {
        if (disposition === 'drop-hidden') this.counters.dropHidden += 1;
        else if (disposition === 'drop-stale') this.counters.dropStale += 1;
        else this.counters.dropSuspended += 1;
        this.emit(cueId, kind, atPerf, null, syncMs, rate, disposition, false, via, voice);
        return disposition;
      }
      if (via === 'none') {
        this.counters.noAsset += 1;
        this.emit(cueId, kind, atPerf, null, 0, 1, 'no-asset', false, 'none', voice);
        return 'no-asset';
      }

      const profile = EVENT_PROFILE[kind];
      const slot = timing.slot ?? (typeof voice === 'string' ? voice : voice.url);
      const admission = admitVoice(this.activeVoices(), { priority: profile.priority, slot, bus: profile.bus });
      if (!admission.admit) {
        this.counters.voiceRefused += 1;
        this.emit(cueId, kind, atPerf, null, syncMs, rate, 'voice-refused', false, via, voice);
        return 'voice-refused';
      }
      for (const victim of admission.steal) this.stealById(victim);

      const pan = timing.owner ? PAN_BY_OWNER[timing.owner] : 0;
      const handle = this.start(voice, via, kind, atPerf, syncMs, rate, pan, cueId);
      state.live.set(cueId, { cueId, kind, voice, via, syncMs, rate, slot, pan, opts: timing, handle, seq: (this.seq += 1), atPerf });
      if (disposition === 'late-play') this.counters.latePlayed += 1;
      else this.counters.scheduled += 1;
      this.emit(cueId, kind, atPerf, handle.startCtx, syncMs, rate, disposition, false, via, voice);
      return disposition;
    } catch {
      this.counters.errors += 1;
      return 'error';
    }
  }

  /**
   * May the cue `cueId` move to `atPerf` WITHOUT splitting from its beat? (WI-5b fix round; asked by the conductor's audio
   * consumer before a re-commit.) True when there is nothing sounding to keep (no live source: never scheduled, dropped,
   * `no-asset`, ended, or the scope is gone). Otherwise only when the old source has NOT started on the device clock (output
   * latency puts that start well before the beat) with RECOMMIT_MARGIN_S to spare, AND the new source can be placed EXACTLY:
   * its disposition is `schedule` (a `late-play` placement would land late, splitting from the beat) and its start lies at
   * least RECOMMIT_MARGIN_S after the context's current time.
   * FAIL-CLOSED (fix round 3, verifier LOW): a backend error with a live source answers FALSE (veto): a move the audio cannot
   * verify must not split the beat. With nothing live the error answers true: a broken audio layer never pins the visuals.
   */
  canRecommit(scope: ScopeHandle, cueId: string, atPerf: number, contact0Perf?: number | null): boolean {
    let hadLive = false;
    try {
      const state = this.scopes.get(scope.key);
      if (!state || state.cancelled) return true;
      hadLive = state.live.has(cueId); // read BEFORE any backend call, so a throw below knows whether a source was live
      this.prune();
      const entry = state.live.get(cueId);
      if (!entry) return true;
      const b = this.backend;
      const nowCtx = b.currentCtxTime();
      if (entry.handle.startCtx - nowCtx < RECOMMIT_MARGIN_S) return false;
      const disposition = cueDisposition(b.nowPerf(), atPerf, entry.kind, b.isVisible(), b.isRunning(), {
        syncMs: entry.syncMs,
        rate: entry.rate,
        contact0Perf: contact0Ref(entry, contact0Perf),
      });
      if (disposition !== 'schedule') return false;
      return sourceStartCtx(b.ctxAt(atPerf), entry.syncMs, entry.rate) - nowCtx >= RECOMMIT_MARGIN_S;
    } catch {
      this.counters.errors += 1;
      return !hadLive;
    }
  }

  /**
   * WI-5b-R5: has the cue's live source already STARTED on the device clock (or will it within one render quantum)? Then nothing can
   * move it any more (the conductor records such a pre-contact beat as 'sounding'). False when nothing is live, or on a backend error.
   */
  cueStarted(scope: ScopeHandle, cueId: string): boolean {
    try {
      const state = this.scopes.get(scope.key);
      if (!state || state.cancelled) return false;
      this.prune();
      const entry = state.live.get(cueId);
      if (!entry) return false;
      return entry.handle.startCtx - this.backend.currentCtxTime() < RECOMMIT_MARGIN_S;
    } catch {
      this.counters.errors += 1;
      return false;
    }
  }

  /**
   * Move a scheduled, NOT-yet-started cue to a new sync time: stop the old source (silently, before
   * its start) and start one at the new time. Replaces, never adds. Returns false when there is
   * nothing to move (unknown id, already started, cancelled scope) or on any backend error.
   */
  recommitCue(scope: ScopeHandle, cueId: string, atPerf: number, contact0Perf?: number | null): boolean {
    let state: ScopeState | undefined;
    try {
      state = this.scopes.get(scope.key);
      if (!state || state.cancelled) return false;
      const entry = state.live.get(cueId);
      if (!entry) return false;
      const b = this.backend;
      if (b.currentCtxTime() >= entry.handle.startCtx) return false;
      // The new time must pass the same disposition as a first schedule (hidden, suspended, stale,
      // peak/onset-before-contact). If it does not, the beat keeps its bound time (A3.5).
      const ref = contact0Ref(entry, contact0Perf);
      const disposition = cueDisposition(b.nowPerf(), atPerf, entry.kind, b.isVisible(), b.isRunning(), {
        syncMs: entry.syncMs,
        rate: entry.rate,
        contact0Perf: ref,
      });
      if (disposition !== 'schedule' && disposition !== 'late-play') {
        this.emit(cueId, entry.kind, atPerf, null, entry.syncMs, entry.rate, disposition, true, entry.via, entry.voice);
        return false;
      }
      // Take the entry out of `live` FIRST: whatever stop() or start() do (throw included), no dead
      // or half-replaced handle can stay behind.
      state.live.delete(cueId);
      this.stopEntry(entry);
      const handle = this.start(entry.voice, entry.via, entry.kind, atPerf, entry.syncMs, entry.rate, entry.pan, cueId);
      entry.handle = handle;
      entry.atPerf = atPerf;
      if (entry.opts.contact0Perf != null) entry.opts = { ...entry.opts, contact0Perf: ref }; // the reference moved with its group
      state.live.set(cueId, entry);
      this.counters.recommits += 1;
      this.emit(cueId, entry.kind, atPerf, handle.startCtx, entry.syncMs, entry.rate, disposition, true, entry.via, entry.voice);
      return true;
    } catch {
      this.counters.errors += 1;
      return false;
    }
  }

  /**
   * Move every cue of ONE beat (a chord) to `atPerf`, ALL OR NONE (WI-5b-R4; the conductor's execution step after its veto round).
   * 1. Every member must pass canRecommit (the same check the veto round asked, re-read now): one refusal and nothing is touched.
   * 2. The members with a live source move in order of their start (earliest first: the one the context clock reaches first is the
   *    one that can fail, and it fails before any sibling moved). A member with nothing live (dropped, `no-asset`, ended) has nothing
   *    to move. If a move fails anyway (the clock crossed a start between two statements of this turn), every member already moved
   *    is put back at its previous time; if one cannot be put back, `chordSplits` counts it (observable in stats(), must stay 0).
   * Returns true only when every live member now sits at `atPerf`; false = the beat keeps its time (the conductor reverts the visual).
   */
  recommitChord(scope: ScopeHandle, cueIds: readonly string[], atPerf: number, contact0Perf?: number | null): boolean {
    try {
      if (!cueIds.every((id) => this.canRecommit(scope, id, atPerf, contact0Perf))) return false;
      const state = this.scopes.get(scope.key);
      if (!state || state.cancelled) return true; // nothing live in a cancelled scope: nothing to keep in step
      const members = cueIds
        .map((id) => state.live.get(id))
        .filter((e): e is LiveEntry => e !== undefined)
        .sort((a, b) => a.handle.startCtx - b.handle.startCtx);
      const moved: Array<{ id: string; prev: number; prevRef: number | null }> = [];
      for (const e of members) {
        const prev = e.atPerf;
        const prevRef = e.opts.contact0Perf ?? null;
        if (this.recommitCue(scope, e.cueId, atPerf, contact0Perf)) {
          moved.push({ id: e.cueId, prev, prevRef });
          continue;
        }
        for (const m of moved) if (!this.recommitCue(scope, m.id, m.prev, m.prevRef)) this.counters.chordSplits += 1;
        return false;
      }
      return true;
    } catch {
      this.counters.errors += 1;
      return false;
    }
  }

  /** Cancel every open non-music scope (visibility hidden, unmount). Music scopes too if asked. */
  cancelAll(includeMusic = false): void {
    for (const s of [...this.open]) {
      if (s.music && !includeMusic) continue;
      this.cancelState(s);
    }
  }

  stats(): SchedulerStats {
    try {
      this.prune(); // ended sources are not live
    } catch {
      this.counters.errors += 1;
    }
    let live = 0;
    for (const s of this.open) live += s.live.size;
    return { ...this.counters, live };
  }

  /**
   * WI-5b-R8 / WI-5c ruling 1: cancel ONE cue of a scope by id (the conductor silenced its beat). Its live source is stopped when it has
   * not started yet or started less than one render quantum (RECOMMIT_MARGIN_S) ago: 'cut'. A source that started EARLIER is not cut
   * (cutting a sounding hit mid-way is not "silent" either): it keeps playing and the answer is 'leadStarted', which the conductor
   * records and the sync judge fails. 'none' when nothing is live. Never throws.
   * The id is marked dispatched even when nothing is live (defence in depth, pinned by scheduler.test): a silenced beat's cue can never
   * be scheduled later. The conductor already guarantees that (useExchangeAudio skips a silenced beat at bind), so this mark only matters
   * for a cancel that reaches the scheduler BEFORE the cue's bind; it is a no-op for a cue that was scheduled (scheduleCue marked it).
   */
  cancelCue(scope: ScopeHandle, cueId: string): CancelResult {
    try {
      const state = this.scopes.get(scope.key);
      if (!state) return 'none';
      state.fired.add(cueId);
      const entry = state.live.get(cueId);
      if (!entry) return 'none';
      if (this.backend.currentCtxTime() - entry.handle.startCtx >= RECOMMIT_MARGIN_S) return 'leadStarted';
      state.live.delete(cueId);
      this.stopEntry(entry);
      return 'cut';
    } catch {
      this.counters.errors += 1;
      return 'none';
    }
  }

  /** Live (not cancelled, not stolen, not yet ended) cue ids of a scope. For tests and debugging. */
  liveCueIds(scope: ScopeHandle): string[] {
    const state = this.scopes.get(scope.key);
    if (!state) return [];
    this.prune();
    return [...state.live.keys()];
  }

  // ---- internals -----------------------------------------------------------------------------

  private start(voice: CueVoice, via: 'sample' | 'synth', kind: CueKind, atPerf: number, syncMs: number, rate: number, pan: number, cueId: string): SourceHandle {
    const b = this.backend;
    const profile = EVENT_PROFILE[kind];
    const startCtx = sourceStartCtx(b.ctxAt(atPerf), syncMs, rate);
    if (via === 'sample' && typeof voice !== 'string') {
      return b.startSample(voice.url, startCtx, rate, profile.bus, profile.gainDb + (voice.gainDb ?? 0), pan, kind, cueId);
    }
    const synthId: SynthId = typeof voice === 'string' ? voice : (voice.fallback as SynthId);
    return b.startSynth(synthId, startCtx, profile.bus, profile.gainDb, pan, kind, cueId);
  }

  private cancelState(state: ScopeState): void {
    try {
      // Sources that already ended are history, not "started or scheduled": keep their ids fired.
      this.prune();
      for (const entry of state.live.values()) {
        this.stopEntry(entry);
        state.fired.delete(entry.cueId);
      }
    } catch {
      this.counters.errors += 1;
    }
    state.live.clear();
    state.cancelled = true;
    this.open.delete(state);
  }

  private stopEntry(entry: LiveEntry): void {
    try {
      entry.handle.stop();
      this.counters.stopped += 1;
    } catch {
      this.counters.errors += 1;
    }
  }

  private activeVoices(): ActiveVoice[] {
    const out: ActiveVoice[] = [];
    for (const s of this.open) {
      for (const e of s.live.values()) {
        const p = EVENT_PROFILE[e.kind];
        out.push({ id: `${e.seq}`, priority: p.priority, slot: e.slot, bus: p.bus, seq: e.seq });
      }
    }
    return out;
  }

  private stealById(victimId: string): void {
    for (const s of this.open) {
      for (const e of s.live.values()) {
        if (`${e.seq}` !== victimId) continue;
        this.stopEntry(e);
        s.live.delete(e.cueId);
        if (s.transient) s.fired.delete(e.cueId);
        this.counters.steals += 1;
        return;
      }
    }
  }

  /** Forget live entries whose source has ended. */
  private prune(): void {
    const now = this.backend.currentCtxTime();
    for (const s of this.open) {
      for (const [id, e] of s.live) {
        if (e.handle.endCtx <= now) {
          s.live.delete(id);
          if (s.transient) s.fired.delete(id);
        }
      }
    }
  }

  private emit(
    cueId: string,
    kind: CueKind,
    intendedPerf: number,
    ctxStart: number | null,
    syncMs: number,
    rate: number,
    disposition: ScheduleResult,
    recommitted: boolean,
    via: 'sample' | 'synth' | 'none',
    voice: CueVoice,
  ): void {
    if (!this.log) return;
    try {
      this.log({
        cueId,
        kind,
        intendedPerf,
        ctxStart,
        syncMs,
        rate,
        outputLatency: this.backend.outputLatencyS(),
        disposition,
        recommitted,
        via,
        voice: typeof voice === 'string' ? voice : voice.url,
        loggedPerf: this.backend.nowPerf(),
      });
    } catch {
      // a broken logger must never break audio
    }
  }
}
