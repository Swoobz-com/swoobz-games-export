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
  /**
   * `kind` is a ROUTING TAG only (the WI-3 debug taps pick the impact / swing family by it). It carries no
   * level: gain, bus and pan are the arguments before it.
   */
  startSample(url: string, startCtx: number, rate: number, bus: Bus, gainDb: number, pan: number, kind?: CueKind): SourceHandle;
  startSynth(id: SynthId, startCtx: number, bus: Bus, gainDb: number, pan: number, kind?: CueKind): SourceHandle;
}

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
  readonly opts: CueOptions;
  handle: SourceHandle;
  seq: number;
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
        this.emit(cueId, kind, atPerf, null, syncMs, rate, disposition, false, via);
        return disposition;
      }
      if (via === 'none') {
        this.counters.noAsset += 1;
        this.emit(cueId, kind, atPerf, null, 0, 1, 'no-asset', false, 'none');
        return 'no-asset';
      }

      const profile = EVENT_PROFILE[kind];
      const slot = timing.slot ?? (typeof voice === 'string' ? voice : voice.url);
      const admission = admitVoice(this.activeVoices(), { priority: profile.priority, slot, bus: profile.bus });
      if (!admission.admit) {
        this.counters.voiceRefused += 1;
        this.emit(cueId, kind, atPerf, null, syncMs, rate, 'voice-refused', false, via);
        return 'voice-refused';
      }
      for (const victim of admission.steal) this.stealById(victim);

      const pan = timing.owner ? PAN_BY_OWNER[timing.owner] : 0;
      const handle = this.start(voice, via, kind, atPerf, syncMs, rate, pan);
      state.live.set(cueId, { cueId, kind, voice, via, syncMs, rate, slot, pan, opts: timing, handle, seq: (this.seq += 1) });
      if (disposition === 'late-play') this.counters.latePlayed += 1;
      else this.counters.scheduled += 1;
      this.emit(cueId, kind, atPerf, handle.startCtx, syncMs, rate, disposition, false, via);
      return disposition;
    } catch {
      this.counters.errors += 1;
      return 'error';
    }
  }

  /**
   * Move a scheduled, NOT-yet-started cue to a new sync time: stop the old source (silently, before
   * its start) and start one at the new time. Replaces, never adds. Returns false when there is
   * nothing to move (unknown id, already started, cancelled scope) or on any backend error.
   */
  recommitCue(scope: ScopeHandle, cueId: string, atPerf: number): boolean {
    let state: ScopeState | undefined;
    try {
      state = this.scopes.get(scope.key);
      if (!state || state.cancelled) return false;
      const entry = state.live.get(cueId);
      if (!entry) return false;
      const b = this.backend;
      if (b.currentCtxTime() >= entry.handle.startCtx) return false;
      // The new time must pass the same disposition as a first schedule (hidden, suspended, stale,
      // peak/onset-before-contact). If it does not, the beat keeps its committed time (A3.5).
      const disposition = cueDisposition(b.nowPerf(), atPerf, entry.kind, b.isVisible(), b.isRunning(), {
        syncMs: entry.syncMs,
        rate: entry.rate,
        contact0Perf: entry.opts.contact0Perf ?? null,
      });
      if (disposition !== 'schedule' && disposition !== 'late-play') {
        this.emit(cueId, entry.kind, atPerf, null, entry.syncMs, entry.rate, disposition, true, entry.via);
        return false;
      }
      // Take the entry out of `live` FIRST: whatever stop() or start() do (throw included), no dead
      // or half-replaced handle can stay behind.
      state.live.delete(cueId);
      this.stopEntry(entry);
      const handle = this.start(entry.voice, entry.via, entry.kind, atPerf, entry.syncMs, entry.rate, entry.pan);
      entry.handle = handle;
      state.live.set(cueId, entry);
      this.counters.recommits += 1;
      this.emit(cueId, entry.kind, atPerf, handle.startCtx, entry.syncMs, entry.rate, disposition, true, entry.via);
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

  /** Live (not cancelled, not stolen, not yet ended) cue ids of a scope. For tests and debugging. */
  liveCueIds(scope: ScopeHandle): string[] {
    const state = this.scopes.get(scope.key);
    if (!state) return [];
    this.prune();
    return [...state.live.keys()];
  }

  // ---- internals -----------------------------------------------------------------------------

  private start(voice: CueVoice, via: 'sample' | 'synth', kind: CueKind, atPerf: number, syncMs: number, rate: number, pan: number): SourceHandle {
    const b = this.backend;
    const profile = EVENT_PROFILE[kind];
    const startCtx = sourceStartCtx(b.ctxAt(atPerf), syncMs, rate);
    if (via === 'sample' && typeof voice !== 'string') {
      return b.startSample(voice.url, startCtx, rate, profile.bus, profile.gainDb, pan, kind);
    }
    const synthId: SynthId = typeof voice === 'string' ? voice : (voice.fallback as SynthId);
    return b.startSynth(synthId, startCtx, profile.bus, profile.gainDb, pan, kind);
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
        loggedPerf: this.backend.nowPerf(),
      });
    } catch {
      // a broken logger must never break audio
    }
  }
}
