// The Web Audio backend (spec §B `webAudioBackend.ts`, §E). DOM glue; the browser environment is
// INJECTED (`BackendEnv`) so the lifecycle is node-tested against a fake window, document and
// AudioContext (webAudioBackend.test.ts).
//
// - The AudioContext is created INSIDE the first TRUSTED gesture (capture-phase pointerdown /
//   keydown / touchend; `!ev.isTrusted` is ignored), never at boot: 0 audio bytes before a gesture.
//   The gesture resumes the context and starts a 1-sample silent buffer (iOS unlock), and sets
//   `navigator.audioSession.type = 'ambient'` where that exists. The listeners stay armed until the
//   context is actually running, then remove themselves; if the OS later moves the context out of
//   'running' (onstatechange: 'suspended' / 'interrupted' …) they are re-armed.
// - A trusted but NON-activating input (Esc, Shift) makes Chrome leave resume() pending until a real
//   activation. A pending resume therefore counts as "running" ONLY when it was asked for by a
//   gesture, `navigator.userActivation?.isActive === true` right now, and it is younger than
//   RESUME_GRACE_MS. Without the userActivation API (Safari < 16.4, Firefox < 120) and for the
//   visible-resume path it NEVER counts: cues stay `drop-suspended` until the context is genuinely
//   running (onstatechange / the resolved promise flips it). Otherwise cues would be scheduled on a
//   frozen clock and burst out together on the first real click (the §E backlog).
// - Bus graph: music .55 / ambience .40 / sfx 1.0 / ui .7 / voice .9 → master .9 (WI-7 final mix) →
//   DynamicsCompressor limiter (−3 dB, ratio 20, knee 0, attack 2 ms, release 100 ms) → destination.
//   Music and ambience pass through a DUCK stage (a gain node of their own, automation owned by duck.ts) on the way to master, so a
//   duck and a user level never fight over one AudioParam. Mute = master gain 0, which sits BEFORE the limiter; it is ONE param
//   write (a 10 ms ramp, no click) and touches nothing else: sources keep being scheduled and started while muted, so muting never
//   moves the scheduler's bookkeeping or the sync. `masterTap` (an AnalyserNode) hangs off the limiter output in debug only
//   (`?audiodebug=1`).
// - visibilitychange hidden → cancel every non-music scope FIRST, then ctx.suspend(); visible →
//   resume only if a gesture unlocked the context before. No other resume exists (the old
//   resume-on-every-play is gone), so a hidden tab builds no backlog and replays nothing.
// - Debug only (`?audiodebug=1`), none of it built otherwise (WI-3): the masterTap meter, the AudioWorklet
//   onset taps (`sfxImpactTap` / `sfxSwingTap`, pre-bus, fed by cue KIND; a third worklet after the
//   limiter measures the limiter's onset delay), and `syncBiasMs`, which adds a constant to EVERY audio
//   commit (the +100 ms positive control of the sync drivers).
// - Every entry point is synchronous and never throws.

import { ctxAt, type ClockSnapshot } from './clock';
import type { Bus, CueKind } from './cues';
import { combineDuck, duckEnvelope, duckProfileFor, type DuckEnvelope, type DuckPoint } from './duck';
import { DEFAULT_AUDIO_PREFS, loadAudioPrefs, type AudioPrefs } from './prefs';
import type { AudioBackend, SourceHandle } from './scheduler';
import { renderSynth, type SynthId } from './synthVoices';
import { createOnsetTaps, tapFamilyOf, type OnsetTaps } from './debug/onsetTaps';

export const BUS_GAIN: Readonly<Record<Bus, number>> = Object.freeze({
  music: 0.55,
  ambience: 0.4,
  sfx: 1.0,
  ui: 0.7,
  voice: 0.9,
});
// WI-7 FINAL MIX (scripts/qa-audio-mix.mjs, offline, the engine's own consts). Master was .8 (the spec's first table); measured against the
// pre-WI-2 facade (every synth straight to the destination) the effects sat 1.3 dB (RMS) under what the player was used to, the fanfares
// 0.4 dB, the UI blips 4.5 dB. Master .9 (+1.0 dB) puts the effects within -0.5 / +0.3 dB of HEAD and the fanfares at +0.5 / +0.6 dB, keeps
// the UI under them by the spec's own bus hierarchy (ui .7: -3.7 dB of HEAD, UI ticks are the quietest class), and leaves the worst stack
// of one KO instant (nine layers at once) at -6.2 dBFS at the limiter input, 3.2 dB under its threshold. The beds (music .55, ambience
// .40) and the voice bus (.9) are not re-levelled here: no sample feeds them until WI-8 / WI-12, which calibrate them against their LUFS
// targets. The limiter's automatic makeup is +1.71 dB below its threshold (measured), which is why post-chain reads higher than pre-chain.
export const MASTER_GAIN = 0.9;

// Measured by the WI-2 verifier against HEAD's direct-to-destination synth at master .8: UI −4.8 dB, commitChime −3.3 dB, impacts −1.7 dB,
// fanfares −0.3 dB (peak, post-chain; WI-7 re-measured it, same numbers, table in AUDIO-SPEC). The limiter below adds a +6-7 ms onset delay
// (lookahead), which WI-3's sync measurement must account for.

export const LIMITER = Object.freeze({
  thresholdDb: -3,
  ratio: 20,
  kneeDb: 0,
  attackS: 0.002,
  releaseS: 0.1,
});

/** A pending GESTURE resume with live user activation counts as running for at most this long. */
export const RESUME_GRACE_MS = 250;

export const UNLOCK_EVENTS = Object.freeze(['pointerdown', 'keydown', 'touchend'] as const);
/** A live user level change (mute included) ramps over this long: fast enough to read as instant, slow enough to be click-free. */
export const PREFS_RAMP_S = 0.01;
const MASTER_TAP_POLL_MS = 20;
const PEAK_LOG_LIMIT = 400;

export type AudioState = 'none' | AudioContextState | 'interrupted';

export interface BackendStats {
  state: AudioState;
  unlocked: boolean;
  decodedBytes: number;
  sampleRate: number | null;
  outputLatencyS: number;
  muted: boolean;
  /** The duck stages' CURRENT level in dB (0 = not ducked). Read-only: the beds are ducked by cue kind (duck.ts). */
  musicDuckDb: number;
  ambienceDuckDb: number;
}

/** The graph's gain params right now, linear (debug readout: the UI driver proves a slider / the mute reached the param). */
export interface GraphGains {
  master: number;
  music: number;
  ambience: number;
  sfx: number;
  ui: number;
  voice: number;
  duckMusic: number;
  duckAmbience: number;
}

export interface MasterPeak {
  /** Max |sample| seen on the masterTap since the last reset (no noise floor: a silent tap reads 0 / -Infinity). */
  peak: number;
  peakDb: number;
  atPerf: number | null;
  /** The deepest gain reduction the limiter showed since the last reset, in dB as a POSITIVE number (0 = never limited). */
  limiterReductionDb: number;
  /** How many times the meter has read the tap since the last reset: a meter that never ran proves nothing. */
  polls: number;
  /** The gain params as they are at the moment of the read (null before the first gesture builds the graph). */
  gains: GraphGains | null;
}

type Listener = (ev: { readonly isTrusted?: boolean }) => void;

/** The slice of the browser the backend touches. `browserEnv()` is the real one. */
export interface BackendEnv {
  readonly win: {
    addEventListener(type: string, fn: Listener, opts?: AddEventListenerOptions | boolean): void;
    removeEventListener(type: string, fn: Listener, opts?: EventListenerOptions | boolean): void;
  } | null;
  readonly doc: {
    readonly visibilityState: string;
    addEventListener(type: string, fn: () => void): void;
  } | null;
  readonly AudioContextCtor: (new (opts?: AudioContextOptions) => AudioContext) | null;
  readonly nav: { readonly userActivation?: { readonly isActive: boolean }; audioSession?: { type: string } } | null;
  now(): number;
  readonly storage: Pick<Storage, 'getItem'> | null;
  setInterval(fn: () => void, ms: number): unknown;
  /** Debug only. Builds the onset taps on a fresh graph; absent = the real AudioWorklet taps. Tests inject a fake. */
  readonly tapsFactory?: (ctx: AudioContext, masterSource: AudioNode) => OnsetTaps | null;
}

export function browserEnv(): BackendEnv {
  const hasWin = typeof window !== 'undefined';
  const w = hasWin ? (window as unknown as { AudioContext?: BackendEnv['AudioContextCtor']; webkitAudioContext?: BackendEnv['AudioContextCtor'] }) : null;
  let storage: Pick<Storage, 'getItem'> | null = null;
  try {
    storage = typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    storage = null;
  }
  return {
    win: hasWin ? (window as unknown as BackendEnv['win']) : null,
    doc: typeof document !== 'undefined' ? document : null,
    AudioContextCtor: w ? (w.AudioContext ?? w.webkitAudioContext ?? null) : null,
    nav: typeof navigator !== 'undefined' ? (navigator as unknown as BackendEnv['nav']) : null,
    now: () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
    storage,
    setInterval: (fn, ms) => setInterval(fn, ms),
  };
}

export interface WebAudioBackend extends AudioBackend {
  /** Debug only (null otherwise, and before the first gesture): the AudioWorklet onset taps. */
  debugTaps(): OnsetTaps | null;
  /** Arm the gesture-unlock and visibility listeners. Idempotent. */
  install(): void;
  setOnHidden(fn: () => void): void;
  applyPrefs(prefs: AudioPrefs): void;
  backendStats(): BackendStats;
  /** Debug only (null otherwise). */
  masterPeak(): MasterPeak | null;
  resetMasterPeak(): void;
  masterPeakLog(): Array<{ atPerf: number; peak: number }>;
  /** Debug only (WI-5b fix round): every source this backend STARTED, recorded where its node is started, with the cue id it was
   *  started for (fix round 3: the sync judge matches each chord member to its OWN start by it). Empty otherwise. */
  startLog(): Array<{ kind: string; startCtx: number; cueId?: string }>;
}

function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

/** A linear gain as dB, rounded to 0.01 dB; a missing / non-positive gain reads as unducked. */
function gainDb(g: number): number {
  return typeof g === 'number' && Number.isFinite(g) && g > 0 ? Math.round(20 * Math.log10(g) * 100) / 100 : 0;
}

interface Graph {
  ctx: AudioContext;
  buses: Record<Bus, GainNode>;
  /** Duck stages between the music / ambience buses and master (automation owned by duck.ts; unity otherwise). */
  ducks: { music: GainNode; ambience: GainNode };
  master: GainNode;
  limiter: DynamicsCompressorNode;
  tap: AnalyserNode | null;
  taps: OnsetTaps | null;
}

const SILENT_HANDLE: SourceHandle = Object.freeze({ startCtx: 0, endCtx: 0, stop: () => undefined });

export function createWebAudioBackend(opts: { debug: boolean; env?: BackendEnv; syncBiasMs?: number }): WebAudioBackend {
  const env = opts.env ?? browserEnv();
  // The positive-control bias exists only in debug builds; a stray option can never move a sound otherwise.
  const syncBiasMs = opts.debug && Number.isFinite(opts.syncBiasMs) ? (opts.syncBiasMs as number) : 0;
  // Debug only: the start log the sync judge uses to prove each member of a co-timed chord really started (WI-5b fix round).
  const starts: Array<{ kind: string; startCtx: number; cueId?: string }> = [];
  const noteStart = (kind: CueKind | undefined, at: number, cueId?: string): void => {
    if (!opts.debug || !kind) return;
    starts.push(typeof cueId === 'string' ? { kind, startCtx: at, cueId } : { kind, startCtx: at });
    if (starts.length > 4000) starts.shift();
  };
  let graph: Graph | null = null;
  let unlocked = false;
  /** A resume() in flight: when it was asked for, and whether a gesture (vs. becoming visible) asked. */
  let pending: { at: number; byGesture: boolean } | null = null;
  let installed = false;
  let listenersArmed = false;
  let prefs: AudioPrefs = DEFAULT_AUDIO_PREFS;
  /** True once applyPrefs() has been called: the in-memory prefs are then newer than storage (which may be blocked), so the graph keeps them. */
  let prefsApplied = false;
  /** The ducks that may still be sounding, as envelopes in context time (pruned as they end). */
  let activeDucks: DuckEnvelope[] = [];
  let onHidden: () => void = () => undefined;
  const buffers = new Map<string, AudioBuffer>();
  // Grows when the WI-9 loader adds buffers; no loader exists yet (synth only), so it stays 0.
  const decodedBytes = 0;

  // debug masterTap meter
  let tapBuf: Float32Array<ArrayBuffer> | null = null;
  const freshPeak = (): MasterPeak => ({ peak: 0, peakDb: -Infinity, atPerf: null, limiterReductionDb: 0, polls: 0, gains: null });
  let peak: MasterPeak = freshPeak();
  const peakLog: Array<{ atPerf: number; peak: number }> = [];

  const nowPerf = (): number => env.now();
  const visible = (): boolean => !env.doc || env.doc.visibilityState !== 'hidden';

  function masterLevel(): number {
    return prefs.muted ? 0 : MASTER_GAIN * prefs.master;
  }

  /**
   * Put the user's levels on the graph. `ramp` false = the build-time write; true = a live change, as a short ramp from wherever each
   * param is now (cancelScheduledValues first, so repeated slider moves never stack events). Mute is one of these writes.
   */
  function applyGains(g: Graph, ramp: boolean): void {
    const t = g.ctx.currentTime;
    const set = (p: AudioParam, v: number): void => {
      if (!ramp) {
        p.setValueAtTime(v, t);
        return;
      }
      p.cancelScheduledValues(t);
      p.setValueAtTime(p.value, t);
      p.linearRampToValueAtTime(v, t + PREFS_RAMP_S);
    };
    set(g.master.gain, masterLevel());
    set(g.buses.music.gain, BUS_GAIN.music * prefs.music);
    set(g.buses.ambience.gain, BUS_GAIN.ambience * prefs.ambience);
    if (!ramp) {
      g.buses.sfx.gain.setValueAtTime(BUS_GAIN.sfx, t);
      g.buses.ui.gain.setValueAtTime(BUS_GAIN.ui, t);
      g.buses.voice.gain.setValueAtTime(BUS_GAIN.voice, t);
      g.ducks.music.gain.setValueAtTime(1, t);
      g.ducks.ambience.gain.setValueAtTime(1, t);
    }
  }

  /** Lay a combined duck envelope onto one duck stage, resuming from wherever the stage is at `now`. */
  function applyDuck(p: AudioParam, points: readonly DuckPoint[], now: number): void {
    if (points.length === 0) return;
    p.cancelScheduledValues(now);
    p.setValueAtTime(points[0].gain, now);
    for (let i = 1; i < points.length; i += 1) p.linearRampToValueAtTime(points[i].gain, points[i].t);
  }

  /**
   * A cue that ducks the beds just started (or was placed) at `startCtx`, `lenS` long. Bookkeeping plus two param writes; the caller
   * guards it. Overlapping ducks merge by the deepest, so a second one never lifts the first.
   */
  function duckFor(g: Graph, kind: CueKind | undefined, synthId: string | undefined, startCtx: number, lenS: number): void {
    const profile = duckProfileFor(kind, synthId);
    if (profile === null) return;
    const now = g.ctx.currentTime;
    activeDucks = activeDucks.filter((d) => d.endCtx > now);
    activeDucks.push(duckEnvelope(profile, startCtx, lenS, now)); // late play: the attack is laid from now, never a step
    applyDuck(g.ducks.music.gain, combineDuck(activeDucks.map((d) => d.music), now), now);
    applyDuck(g.ducks.ambience.gain, combineDuck(activeDucks.map((d) => d.ambience), now), now);
  }

  /** A duck failure is never a sound failure: the cue has already started. */
  function guardedDuck(g: Graph, kind: CueKind | undefined, synthId: string | undefined, startCtx: number, lenS: number): void {
    try {
      duckFor(g, kind, synthId, startCtx, lenS);
    } catch {
      // never throw out of a cue start
    }
  }

  function startTapMeter(tap: AnalyserNode, limiter: DynamicsCompressorNode): void {
    tapBuf = new Float32Array(tap.fftSize);
    env.setInterval(() => {
      try {
        if (!tapBuf) return;
        tap.getFloatTimeDomainData(tapBuf);
        let m = 0;
        for (let i = 0; i < tapBuf.length; i += 1) {
          const a = Math.abs(tapBuf[i]);
          if (a > m) m = a;
        }
        peak.polls += 1;
        // the limiter's gain reduction (dB, <= 0) as the browser reports it right now; a missing / non-numeric value reads as none
        const red = typeof limiter.reduction === 'number' && Number.isFinite(limiter.reduction) ? -limiter.reduction : 0;
        if (red > peak.limiterReductionDb) peak.limiterReductionDb = red;
        // No noise floor on the PEAK: a muted mix must read as exactly silent, and a "below -90 dBFS" claim needs the meter to see that low.
        if (m > peak.peak) peak = { ...peak, peak: m, peakDb: 20 * Math.log10(m), atPerf: nowPerf() };
        if (m > 0.0001) {
          peakLog.push({ atPerf: nowPerf(), peak: m });
          if (peakLog.length > PEAK_LOG_LIMIT) peakLog.shift();
        }
      } catch {
        // debug meter only
      }
    }, MASTER_TAP_POLL_MS);
  }

  function buildGraph(ctx: AudioContext): Graph {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = LIMITER.thresholdDb;
    limiter.ratio.value = LIMITER.ratio;
    limiter.knee.value = LIMITER.kneeDb;
    limiter.attack.value = LIMITER.attackS;
    limiter.release.value = LIMITER.releaseS;
    limiter.connect(ctx.destination);

    // Mute lives here, BEFORE the limiter.
    const master = ctx.createGain();
    master.connect(limiter);

    const bus = (): GainNode => {
      const g = ctx.createGain();
      g.connect(master);
      return g;
    };
    const buses: Record<Bus, GainNode> = { music: bus(), ambience: bus(), sfx: bus(), ui: bus(), voice: bus() };
    // The two beds are re-routed through their duck stage: bus -> duck -> master (never bus -> master directly).
    const duckStage = (b: GainNode): GainNode => {
      b.disconnect();
      const d = ctx.createGain();
      b.connect(d);
      d.connect(master);
      return d;
    };
    const ducks = { music: duckStage(buses.music), ambience: duckStage(buses.ambience) };

    let tap: AnalyserNode | null = null;
    let taps: OnsetTaps | null = null;
    if (opts.debug) {
      // masterTap: after master → limiter, so it sees exactly what reaches the destination.
      tap = ctx.createAnalyser();
      tap.fftSize = 2048;
      limiter.connect(tap);
      startTapMeter(tap, limiter);
      try {
        // `import.meta.env.DEV` is a build-time constant: in a production bundle this whole branch, and with it the
        // worklet source, is dead code and is dropped.
        const make = env.tapsFactory ?? (import.meta.env.DEV && typeof ctx.audioWorklet !== 'undefined' ? (c: AudioContext, m: AudioNode) => createOnsetTaps(c, m) : null);
        taps = make ? make(ctx, limiter) : null;
      } catch {
        taps = null; // debug instrument only
      }
    }
    const g: Graph = { ctx, buses, ducks, master, limiter, tap, taps };
    applyGains(g, false);
    // OS interruption (phone call, iOS audio session, device change): once unlocked, any move out of
    // 'running' re-arms the unlock listeners so the next gesture brings audio back.
    ctx.onstatechange = (): void => {
      try {
        if (ctx.state === 'running') {
          pending = null;
          markRunningIfSo();
        } else {
          // Any state other than 'running' ends whatever resume ask was in flight: a stale ask must not
          // keep counting as "running" for the rest of its grace window (WI-2 residual, closed in WI-3).
          pending = null;
          if (unlocked) armUnlockListeners();
        }
      } catch {
        // never throw out of an event handler
      }
    };
    return g;
  }

  function ensureGraph(): Graph | null {
    if (graph) return graph;
    const Ctor = env.AudioContextCtor;
    if (!Ctor) return null;
    const ctx = new Ctor({ latencyHint: 'interactive' });
    if (!prefsApplied) prefs = loadAudioPrefs(env.storage);
    graph = buildGraph(ctx);
    return graph;
  }

  function armUnlockListeners(): void {
    if (!env.win || listenersArmed) return;
    listenersArmed = true;
    for (const ev of UNLOCK_EVENTS) env.win.addEventListener(ev, onGesture, { capture: true, passive: true });
  }

  function removeUnlockListeners(): void {
    if (!env.win || !listenersArmed) return;
    listenersArmed = false;
    for (const ev of UNLOCK_EVENTS) env.win.removeEventListener(ev, onGesture, true);
  }

  function markRunningIfSo(): void {
    if (graph && graph.ctx.state === 'running' && visible()) {
      unlocked = true;
      removeUnlockListeners();
    }
  }

  function requestResume(byGesture: boolean): void {
    if (!graph) return;
    const ask = { at: nowPerf(), byGesture };
    pending = ask;
    graph.ctx
      .resume()
      .then(() => {
        if (pending === ask) pending = null;
        markRunningIfSo();
      })
      .catch(() => {
        if (pending === ask) pending = null;
      });
  }

  function onGesture(ev: { readonly isTrusted?: boolean }): void {
    try {
      // A script-dispatched event is not a gesture: it can neither create nor resume the context.
      if (!ev || ev.isTrusted !== true) return;
      if (!visible()) return;
      const g = ensureGraph();
      if (!g) return;
      const { ctx } = g;
      try {
        const session = env.nav?.audioSession;
        if (session) session.type = 'ambient';
      } catch {
        // optional API
      }
      if (ctx.state !== 'running') requestResume(true);
      // iOS: a source must START inside the gesture. One silent sample.
      const silent = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start(0);
      markRunningIfSo();
    } catch {
      // never throw out of an input handler
    }
  }

  function onVisibility(): void {
    try {
      if (!visible()) {
        // Order matters: cancel every non-music scope BEFORE the clock freezes.
        try {
          onHidden();
        } catch {
          // a broken hook must not stop the suspend
        }
        pending = null;
        if (graph) graph.ctx.suspend().catch(() => undefined);
      } else if (graph && unlocked) {
        requestResume(false);
      }
    } catch {
      // never throw out of an event handler
    }
  }

  /**
   * A pending resume counts as running only if a GESTURE asked for it, the page has live user
   * activation (`userActivation.isActive === true`; an absent API never counts) and it is younger
   * than RESUME_GRACE_MS. A visible-resume (byGesture: false) never counts.
   */
  function pendingCountsAsRunning(): boolean {
    if (!pending || !pending.byGesture) return false;
    if (env.nav?.userActivation?.isActive !== true) return false;
    return nowPerf() - pending.at <= RESUME_GRACE_MS;
  }

  function snapshot(ctx: AudioContext): ClockSnapshot {
    let ts: AudioTimestamp | null = null;
    try {
      ts = typeof ctx.getOutputTimestamp === 'function' ? ctx.getOutputTimestamp() : null;
    } catch {
      ts = null;
    }
    return {
      nowPerf: nowPerf(),
      currentTime: ctx.currentTime,
      outputTimestamp: ts,
      outputLatency: typeof ctx.outputLatency === 'number' ? ctx.outputLatency : undefined,
      baseLatency: typeof ctx.baseLatency === 'number' ? ctx.baseLatency : undefined,
    };
  }

  function routeTo(g: Graph, bus: Bus, gainDb: number, pan: number, kind?: CueKind): AudioNode {
    const gain = g.ctx.createGain();
    gain.gain.value = dbToGain(gainDb);
    if (g.taps) {
      // Debug taps hear the cue BEFORE pan and bus, by KIND (never by level): a parallel branch only.
      const family = tapFamilyOf(kind);
      if (family === 'impact') gain.connect(g.taps.impactIn);
      else if (family === 'swing') gain.connect(g.taps.swingIn);
    }
    if (pan !== 0 && typeof g.ctx.createStereoPanner === 'function') {
      const p = g.ctx.createStereoPanner();
      p.pan.value = pan;
      gain.connect(p);
      p.connect(g.buses[bus]);
    } else {
      gain.connect(g.buses[bus]);
    }
    return gain;
  }

  const backend: WebAudioBackend = {
    install(): void {
      if (installed || !env.win) return;
      installed = true;
      armUnlockListeners();
      if (env.doc) env.doc.addEventListener('visibilitychange', onVisibility);
    },
    setOnHidden(fn: () => void): void {
      onHidden = fn;
    },
    applyPrefs(next: AudioPrefs): void {
      prefs = next;
      prefsApplied = true;
      try {
        if (graph) applyGains(graph, true);
      } catch {
        // a level change must never throw into a click handler
      }
    },
    nowPerf,
    isVisible: visible,
    isRunning(): boolean {
      if (!graph) return false;
      if (graph.ctx.state === 'running') return true;
      return pendingCountsAsRunning();
    },
    currentCtxTime(): number {
      return graph ? graph.ctx.currentTime : 0;
    },
    ctxAt(perf: number): number {
      if (!graph) return 0;
      return ctxAt(perf + syncBiasMs, snapshot(graph.ctx));
    },
    outputLatencyS(): number {
      if (!graph) return 0;
      const c = graph.ctx;
      return typeof c.outputLatency === 'number' ? c.outputLatency : typeof c.baseLatency === 'number' ? c.baseLatency : 0;
    },
    hasSample(url: string): boolean {
      return buffers.has(url);
    },
    startSample(url: string, startCtx: number, rate: number, bus: Bus, gainDb: number, pan: number, kind?: CueKind, cueId?: string): SourceHandle {
      const g = graph;
      const buf = buffers.get(url);
      if (!g || !buf) return SILENT_HANDLE;
      const at = Math.max(startCtx, g.ctx.currentTime); // late-play: from sample start, never skip the transient
      const src = g.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      src.connect(routeTo(g, bus, gainDb, pan, kind));
      src.start(at);
      noteStart(kind, at, cueId);
      guardedDuck(g, kind, undefined, at, buf.duration / rate);
      return {
        startCtx: at,
        endCtx: at + buf.duration / rate,
        stop(): void {
          try {
            src.stop(0);
          } catch {
            // already stopped
          }
        },
      };
    },
    startSynth(id: SynthId, startCtx: number, bus: Bus, gainDb: number, pan: number, kind?: CueKind, cueId?: string): SourceHandle {
      const g = graph;
      if (!g) return SILENT_HANDLE;
      const at = Math.max(startCtx, g.ctx.currentTime);
      const handle = renderSynth(g.ctx, id, at, routeTo(g, bus, gainDb, pan, kind));
      noteStart(kind, at, cueId);
      guardedDuck(g, kind, id, handle.startCtx, handle.endCtx - handle.startCtx);
      return handle;
    },
    backendStats(): BackendStats {
      const c = graph?.ctx ?? null;
      return {
        state: c ? (c.state as AudioState) : 'none',
        unlocked,
        decodedBytes,
        sampleRate: c ? c.sampleRate : null,
        outputLatencyS: backend.outputLatencyS(),
        muted: prefs.muted,
        musicDuckDb: graph ? gainDb(graph.ducks.music.gain.value) : 0,
        ambienceDuckDb: graph ? gainDb(graph.ducks.ambience.gain.value) : 0,
      };
    },
    debugTaps(): OnsetTaps | null {
      return opts.debug && graph ? graph.taps : null;
    },
    masterPeak(): MasterPeak | null {
      if (!opts.debug) return null;
      const g = graph;
      const gains: GraphGains | null = g
        ? {
            master: g.master.gain.value,
            music: g.buses.music.gain.value,
            ambience: g.buses.ambience.gain.value,
            sfx: g.buses.sfx.gain.value,
            ui: g.buses.ui.gain.value,
            voice: g.buses.voice.gain.value,
            duckMusic: g.ducks.music.gain.value,
            duckAmbience: g.ducks.ambience.gain.value,
          }
        : null;
      return { ...peak, gains };
    },
    resetMasterPeak(): void {
      peak = freshPeak();
      peakLog.length = 0;
    },
    startLog(): Array<{ kind: string; startCtx: number; cueId?: string }> {
      return opts.debug ? starts.slice() : [];
    },
    masterPeakLog(): Array<{ atPerf: number; peak: number }> {
      return opts.debug ? peakLog.slice() : [];
    },
  };
  return backend;
}
