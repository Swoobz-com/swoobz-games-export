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
import { duckHoldS } from './duckHold';
import { HYPE_MIX } from './hypeEnabled';
import { DEFAULT_AUDIO_PREFS, loadAudioPrefs, type AudioPrefs } from './prefs';
import type { AudioBackend, SourceHandle } from './scheduler';
import { renderSynth, type SynthId } from './synthVoices';
import { createOnsetTaps, tapFamilyOf, type OnsetTaps } from './debug/onsetTaps';
import { createBedTap, type BedTap } from './debug/bedTap';
import { MAX_DECODED_LOOPS_PER_BUS, type BedBackend, type BedBus, type BedHandle, type BedRetain } from './bedDirector';
import type { LoopRef } from './loops';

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

// TONE STAGE (Tim 2026-10-12: "ik hoor nog steeds hoge scherpe geluiden"). The sfx and ui buses share one fixed filter on their way to master: a
// high shelf that takes TONE_SHELF_DB off everything above TONE_SHELF_HZ, then a gentle low-pass at TONE_LOWPASS_HZ that rounds off the air above
// it. Module constants: the same for every sound, every fighter, every play, never a function of how much was won or of the session (RG-C5).
// 4 kHz is where the sharp part of the shared set and the synth stand-ins lives (whooshes, parries, chimes measured 0 to -3 dB of their energy above
// 4 kHz); -8 dB there is clearly audible as "rounder" while the body below 3 kHz (the universal hit, the whoosh bodies) stays nearly untouched, and a
// 2nd-order low-pass at 10 kHz (flat Butterworth corner, -3 dB there) takes the last fizz without dulling the transient. Not on the voice bus (the announcer
// must stay intelligible), the music bus or the ambience bus. Pure attenuation: it can only lower what reaches the limiter, so no headroom row moves up.
export const TONE_SHELF_HZ = 4000;
export const TONE_SHELF_DB = -8;
export const TONE_LOWPASS_HZ = 10000;
/** A low-pass Q is in dB in Web Audio: 20 log10(1/sqrt 2) = -3.01 dB is the flat (Butterworth) corner, no resonance bump. */
export const TONE_LOWPASS_Q_DB = 20 * Math.log10(Math.SQRT1_2);

// THE SHARED ROOM (round b, Tim 2026-10-12 "de geluiden blenden niet goed in"). Measured live before: the sfx + ui stem fell to digital silence
// (-120 dB) within ~0.3 s of every hit, while the announcer carries a baked 2.0 s hall at -9 dB wet; nothing else in the mix had a room, so the calls
// sat in a space the hits were not in. A light send from the sfx and ui buses into one short, dark room puts them in the same arena: a synthetic
// impulse (deterministic noise, fixed seed) under an ROOM_RT60_S decay, ROOM_PREDELAY_MS late, darkened by a one-pole low-pass at ROOM_LP_HZ, unit
// energy, at ROOM_WET_DB into master. Module constants: the same room for every sound, every play (RG-C5). Off: HYPE_MIX.sfxRoom (hypeEnabled.ts).
export const ROOM_RT60_S = 0.8;
export const ROOM_LENGTH_S = 1.0;
export const ROOM_PREDELAY_MS = 12;
export const ROOM_LP_HZ = 2500;
export const ROOM_WET_DB = -18;

/** The room impulse (2 channels, decorrelated by seed), unit energy per channel. Pure: the same numbers on every call. */
export function roomImpulse(sampleRate: number): Float32Array[] {
  const n = Math.round(ROOM_LENGTH_S * sampleRate);
  const pre = Math.round((ROOM_PREDELAY_MS / 1000) * sampleRate);
  const k = Math.log(1000) / ROOM_RT60_S;
  const a = Math.exp((-2 * Math.PI * ROOM_LP_HZ) / sampleRate);
  return [0x2468ace, 0x13579bd].map((s0) => {
    let seed = s0;
    const rnd = (): number => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296) * 2 - 1;
    const h = new Float32Array(n);
    let y = 0;
    for (let i = pre; i < n; i += 1) {
      y = (1 - a) * rnd() + a * y;
      h[i] = y * Math.exp((-k * (i - pre)) / sampleRate);
    }
    let e = 0;
    for (let i = 0; i < n; i += 1) e += h[i] * h[i];
    const g = e > 0 ? 1 / Math.sqrt(e) : 0;
    for (let i = 0; i < n; i += 1) h[i] *= g;
    return h;
  });
}

/** The room send: returns its input node (a convolver); its wet output goes to `destination` at ROOM_WET_DB. Null where the context cannot build one. */
export function createRoomSend(ctx: BaseAudioContext, destination: AudioNode): AudioNode | null {
  if (typeof ctx.createConvolver !== 'function' || typeof ctx.createBuffer !== 'function') return null;
  const ir = roomImpulse(ctx.sampleRate || 48000);
  const buf = ctx.createBuffer(2, ir[0].length, ctx.sampleRate || 48000);
  ir.forEach((h, c) => buf.getChannelData(c).set(h));
  const conv = ctx.createConvolver();
  conv.normalize = false;
  conv.buffer = buf;
  const wet = ctx.createGain();
  wet.gain.value = Math.pow(10, ROOM_WET_DB / 20);
  conv.connect(wet);
  wet.connect(destination);
  return conv;
}

/** The tone stage: returns its input node; its output is connected to `destination`. Nodes and AudioParams only (no element property is touched). */
export function createToneStage(ctx: BaseAudioContext, destination: AudioNode): AudioNode {
  const shelf = ctx.createBiquadFilter();
  shelf.type = 'highshelf';
  shelf.frequency.value = TONE_SHELF_HZ;
  shelf.gain.value = TONE_SHELF_DB;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = TONE_LOWPASS_HZ;
  lowpass.Q.value = TONE_LOWPASS_Q_DB;
  shelf.connect(lowpass);
  lowpass.connect(destination);
  return shelf;
}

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
  /** WI-8: fetch a bed loop's bytes (absent = window.fetch of the URL under the app's base path). Tests inject a fake. */
  readonly fetchBytes?: (url: string) => Promise<ArrayBuffer>;
}

/** WI-8-R2: a failed bed fetch or decode is tried again this many times (a fresh fetch, then a decode); after that the bed is absent. */
export const BED_RETRIES = 1;

/** WI-8-R2 (debug): one decoded bed buffer as held right now: its decoded bytes and how many of its sources are still playing or fading. */
export interface BedDecoded {
  readonly url: string;
  readonly bytes: number;
  readonly playing: number;
}

/** WI-8: one bed loop's load, as decoded (debug log; the director gate checks decoded length == the table's samples). */
export interface BedLoad {
  readonly url: string;
  readonly bytes: number;
  readonly decodedLength: number;
  readonly sampleRate: number;
  /** The table's exact decoded length at its own rate (48 kHz), and that length at the context's rate. */
  readonly samples: number;
  readonly expectedAtRate: number;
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

export interface WebAudioBackend extends AudioBackend, BedBackend {
  /** Debug only (null otherwise): the WI-8 bed tap after master -> limiter. */
  bedTap(): BedTap | null;
  /** Debug only (empty otherwise): every bed loop decoded so far. */
  bedLoads(): BedLoad[];
  /** Debug only (empty otherwise): the bed buffers decoded RIGHT NOW (WI-8-R2: evicted ones are gone from it). */
  bedDecoded(): BedDecoded[];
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
  bedTap: BedTap | null;
}

const SILENT_HANDLE: SourceHandle = Object.freeze({ startCtx: 0, endCtx: 0, stop: () => undefined });

export function createWebAudioBackend(opts: { debug: boolean; env?: BackendEnv; syncBiasMs?: number; bedEviction?: boolean }): WebAudioBackend {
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
  // Grows as bed loops and one-shot samples decode (WI-8, preview bake-in) and shrinks as bed loops are evicted (WI-8-R2).
  let decodedBytes = 0;
  // One-shot samples (preview bake-in): fetched on request (by phase, sampleBank.ts), decoded once a context exists. The url is the .opus;
  // when it does not fetch or decode (iOS Safari before 17.4, an SPA page answering a missing file) the .m4a beside it is tried once.
  const sampleBytes = new Map<string, ArrayBuffer>();
  const sampleBusy = new Set<string>();
  const sampleAlt = new Set<string>();
  const sampleFailed = new Set<string>();
  // WI-8 bed loops: fetched by PHASE (the director's preload set), decoded once a context exists. WI-8-R2: the fetched bytes are kept for the
  // session (compressed, small); the DECODED buffers are bounded by the director's retain set (spec C: at most 2 music buffers decoded).
  const loopBytes = new Map<string, ArrayBuffer>();
  const loopRefs = new Map<string, LoopRef>();
  const loopFetching = new Set<string>();
  const loopDecoding = new Set<string>();
  const loopFailed = new Set<string>();
  const loopBuffers = new Map<string, AudioBuffer>();
  /** WI-8-R2: each decoded buffer's bytes (what eviction subtracts), its sources still playing or fading (never evicted while > 0), the bus
   *  it last played on, and the failed attempts of a loop (BED_RETRIES). */
  const loopSize = new Map<string, number>();
  const loopPlaying = new Map<string, number>();
  const loopBus = new Map<string, BedBus>();
  const loopTries = new Map<string, number>();
  /** The director's last retain request (null before the first: everything fetched may decode). */
  let retainReq: BedRetain | null = null;
  // The gate's positive control only (`&bedevict=0`, debug builds): no retain set is applied, every fetched loop decodes and stays.
  const evictionOn = !(opts.debug && opts.bedEviction === false);
  const loads: BedLoad[] = [];
  let onBedsReady: () => void = () => undefined;
  const bedsReady = (): void => {
    try {
      onBedsReady();
    } catch {
      // a broken hook never breaks the backend
    }
  };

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
    // The sfx and ui buses are re-routed through the tone stage: bus -> tone -> master (never bus -> master directly).
    const tone = createToneStage(ctx, master);
    for (const b of [buses.sfx, buses.ui]) {
      b.disconnect();
      b.connect(tone);
    }
    // the shared room: a light send from the sfx and ui buses (the dry path above is untouched); a room that cannot be built is no room, never an error
    if (HYPE_MIX.sfxRoom) {
      try {
        const room = createRoomSend(ctx, master);
        if (room) for (const b of [buses.sfx, buses.ui]) b.connect(room);
      } catch {
        // mix colour only
      }
    }
    // The two beds are re-routed through their duck stage: bus -> duck -> master (never bus -> master directly).
    const duckStage = (b: GainNode): GainNode => {
      b.disconnect();
      const d = ctx.createGain();
      b.connect(d);
      d.connect(master);
      return d;
    };
    const ducks = { music: duckStage(buses.music), ambience: duckStage(buses.ambience) };
    // WI-8: keep both bed buses (and their duck stages) RENDERING between beds: a zero-offset constant source on each. Chrome stops
    // processing a gain node whose inputs have all ended, and its AudioParam `.value` then keeps the stale number from the last rendered
    // quantum (measured: after the arena ambience faded out at matchEnd, setting AMBIENCE to 0 left the ambience bus reading 0.104). The
    // param's timeline is absolute, so nothing was audibly wrong, but the debug gains / duck readouts and the gates that read them were.
    // Adds exactly 0 to the signal.
    if (typeof ctx.createConstantSource === 'function') {
      for (const b of [buses.music, buses.ambience]) {
        const keep = ctx.createConstantSource();
        keep.offset.value = 0;
        keep.connect(b);
        keep.start();
      }
    }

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
    let bedTap: BedTap | null = null;
    if (opts.debug && import.meta.env.DEV && typeof ctx.audioWorklet !== 'undefined' && !env.tapsFactory) {
      try {
        bedTap = createBedTap(ctx, limiter);
      } catch {
        bedTap = null; // debug instrument only
      }
    }
    const g: Graph = { ctx, buses, ducks, master, limiter, tap, taps, bedTap };
    applyGains(g, false);
    // OS interruption (phone call, iOS audio session, device change): once unlocked, any move out of
    // 'running' re-arms the unlock listeners so the next gesture brings audio back.
    ctx.onstatechange = (): void => {
      try {
        if (ctx.state === 'running') {
          pending = null;
          markRunningIfSo();
          bedsReady(); // WI-8: the director retries a scene it could not start while the context was not running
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
    for (const url of loopBytes.keys()) decodeLoop(url); // bytes fetched before the first gesture decode now
    for (const url of sampleBytes.keys()) decodeSample(url);
    return graph;
  }

  // ---- one-shot samples (preview bake-in) ---------------------------------------------------------------------------------------------
  function sampleFailedOnce(url: string): void {
    sampleBusy.delete(url);
    sampleBytes.delete(url);
    if (!sampleAlt.has(url)) {
      sampleAlt.add(url);
      fetchSample(url);
    } else {
      sampleFailed.add(url);
    }
  }

  function fetchSample(url: string): void {
    if (buffers.has(url) || sampleFailed.has(url) || sampleBytes.has(url)) return;
    sampleBusy.add(url);
    const from = sampleAlt.has(url) ? url.replace(/\.opus$/, '.m4a') : url;
    Promise.resolve()
      .then(() => fetchLoopBytes(from))
      .then((b) => {
        sampleBytes.set(url, b);
        sampleBusy.delete(url);
        decodeSample(url);
      })
      .catch(() => sampleFailedOnce(url));
  }

  function decodeSample(url: string): void {
    const g = graph;
    const bytes = sampleBytes.get(url);
    if (!g || !bytes || buffers.has(url) || sampleBusy.has(url)) return;
    sampleBusy.add(url);
    // decodeAudioData detaches its argument, so it gets a copy
    Promise.resolve()
      .then(() => g.ctx.decodeAudioData(bytes.slice(0)))
      .then((buf) => {
        sampleBusy.delete(url);
        sampleBytes.delete(url);
        buffers.set(url, buf);
        decodedBytes += buf.length * buf.numberOfChannels * 4;
      })
      .catch(() => sampleFailedOnce(url));
  }

  // ---- WI-8 bed loops -----------------------------------------------------------------------------------------------------------------
  function fetchLoopBytes(url: string): Promise<ArrayBuffer> {
    if (env.fetchBytes) return env.fetchBytes(url);
    const base = typeof import.meta.env?.BASE_URL === 'string' ? import.meta.env.BASE_URL : '/';
    return fetch(`${base}${url}`).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.arrayBuffer();
    });
  }

  function fetchLoop(url: string): void {
    if (loopBytes.has(url) || loopFetching.has(url) || loopFailed.has(url)) return;
    loopFetching.add(url);
    Promise.resolve()
      .then(() => fetchLoopBytes(url))
      .then((b) => {
        loopFetching.delete(url);
        loopBytes.set(url, b);
        decodeLoop(url);
      })
      .catch(() => {
        loopFetching.delete(url);
        bedFailed(url);
      });
  }

  /** A failed fetch or decode: drop the bytes and try a fresh fetch (then a decode) BED_RETRIES time(s); after that the bed is absent. */
  function bedFailed(url: string): void {
    loopBytes.delete(url);
    const tries = (loopTries.get(url) ?? 0) + 1;
    loopTries.set(url, tries);
    if (tries > BED_RETRIES) {
      loopFailed.add(url);
      return;
    }
    fetchLoop(url);
  }

  /** The loops that may be decoded now (null: no retain request yet, or the eviction control: all of them). Per bus: the loops still
   *  playing or fading, the `need` ones, then the preload set in order while the bus holds fewer than MAX_DECODED_LOOPS_PER_BUS. */
  function allowedLoops(): Set<string> | null {
    const req = retainReq;
    if (!evictionOn || !req) return null;
    const out = new Set<string>();
    for (const bus of ['music', 'ambience'] as const) {
      const mine = new Set<string>();
      for (const [url, n] of loopPlaying) if (n > 0 && loopBus.get(url) === bus) mine.add(url);
      for (const url of req[bus]?.need ?? []) mine.add(url);
      for (const url of req[bus]?.preload ?? []) {
        if (mine.size >= MAX_DECODED_LOOPS_PER_BUS) break;
        mine.add(url);
      }
      for (const url of mine) out.add(url);
    }
    return out;
  }

  /** Evict every decoded bed buffer outside the allowed set that no source plays any more; decode the allowed ones already fetched. */
  function applyRetain(): void {
    const allowed = allowedLoops();
    if (!allowed) return;
    for (const url of [...loopBuffers.keys()]) {
      if (allowed.has(url) || (loopPlaying.get(url) ?? 0) > 0) continue;
      loopBuffers.delete(url);
      decodedBytes -= loopSize.get(url) ?? 0;
      loopSize.delete(url);
    }
    for (const url of allowed) decodeLoop(url);
  }

  function decodeLoop(url: string): void {
    const g = graph;
    const bytes = loopBytes.get(url);
    const ref = loopRefs.get(url);
    if (!g || !bytes || !ref || loopBuffers.has(url) || loopDecoding.has(url) || loopFailed.has(url)) return;
    const allowed = allowedLoops();
    if (allowed && !allowed.has(url)) return; // fetched, not needed now: decoded when the retain set names it
    loopDecoding.add(url);
    // decodeAudioData detaches its argument, so it gets a copy
    Promise.resolve()
      .then(() => g.ctx.decodeAudioData(bytes.slice(0)))
      .then((buf) => {
        loopDecoding.delete(url);
        const still = allowedLoops();
        if (still && !still.has(url)) return; // un-needed while it decoded: never held
        const size = buf.length * buf.numberOfChannels * 4;
        loopBuffers.set(url, buf);
        loopSize.set(url, size);
        decodedBytes += size;
        if (opts.debug) {
          loads.push({ url, bytes: bytes.byteLength, decodedLength: buf.length, sampleRate: buf.sampleRate, samples: ref.samples, expectedAtRate: Math.round((ref.samples * buf.sampleRate) / ref.sampleRate) });
        }
        bedsReady();
      })
      .catch(() => {
        // the static server answers a missing file with the SPA page: it decodes as a failure; after the retry the bed is absent (spec C)
        loopDecoding.delete(url);
        bedFailed(url);
      });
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
    loadSamples(urls: readonly string[]): void {
      try {
        for (const url of urls) {
          if (buffers.has(url) || sampleBusy.has(url) || sampleFailed.has(url)) continue;
          if (sampleBytes.has(url)) decodeSample(url);
          else fetchSample(url);
        }
      } catch {
        // never throw out of a load request
      }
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
      guardedDuck(g, kind, undefined, at, duckHoldS(url, buf.duration / rate)); // a hype file holds the duck for its own dry part (duckHold.ts)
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
    // ---- WI-8 bed loops (BedBackend) -------------------------------------------------------------------------------------------------
    bedsRunning(): boolean {
      return !!graph && graph.ctx.state === 'running';
    },
    bedCtxNow(): number {
      return graph ? graph.ctx.currentTime : 0;
    },
    hasLoop(url: string): boolean {
      return loopBuffers.has(url);
    },
    loadLoop(url: string, ref: LoopRef): void {
      try {
        loopRefs.set(url, ref);
        if (loopBytes.has(url)) {
          decodeLoop(url);
          return;
        }
        fetchLoop(url);
      } catch {
        // never throw out of a load request
      }
    },
    retainLoops(keep: BedRetain): void {
      try {
        if (!keep || typeof keep !== 'object') return;
        retainReq = keep;
        applyRetain();
      } catch {
        // never throw out of a retain request
      }
    },
    startLoop(bus: BedBus, url: string, ref: LoopRef, atCtx: number, fadeInS: number): BedHandle | null {
      const g = graph;
      const buf = loopBuffers.get(url);
      if (!g || !buf) return null;
      const at = Math.max(atCtx, g.ctx.currentTime);
      const fadeIn = Math.max(fadeInS, 0.001);
      const src = g.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = ref.loopStartS;
      src.loopEnd = ref.loopEndS;
      const env1 = g.ctx.createGain();
      env1.gain.value = 0; // silent before its first event (WI-7-R4: a gain node's intrinsic 1.0 must never leak)
      env1.gain.setValueAtTime(0, at);
      env1.gain.linearRampToValueAtTime(1, at + fadeIn);
      src.connect(env1);
      env1.connect(g.buses[bus]);
      src.start(at, ref.loopStartS); // bar 0 of the loop region
      // WI-8-R2: the buffer is protected from eviction until this source has ended (a fade's scheduled stop, or stop())
      loopPlaying.set(url, (loopPlaying.get(url) ?? 0) + 1);
      loopBus.set(url, bus);
      let ended = false;
      const release = (): void => {
        if (ended) return;
        ended = true;
        loopPlaying.set(url, Math.max(0, (loopPlaying.get(url) ?? 1) - 1));
        applyRetain();
      };
      src.onended = (): void => {
        try {
          release();
        } catch {
          // never throw out of an event handler
        }
      };
      let stopped = false;
      return {
        startCtx: at,
        fadeOut(t: number, s: number): void {
          try {
            if (stopped) return;
            const from = Math.max(t, g.ctx.currentTime);
            const len = Math.max(s, 0.001);
            const p = env1.gain as AudioParam & { cancelAndHoldAtTime?: (t: number) => AudioParam };
            if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(from);
            else {
              p.cancelScheduledValues(from);
              p.setValueAtTime(from >= at + fadeIn ? 1 : 0, from);
            }
            p.linearRampToValueAtTime(0, from + len);
            src.stop(from + len + 0.02);
          } catch {
            // never throw out of a fade
          }
        },
        stop(): void {
          stopped = true;
          try {
            src.stop(0);
          } catch {
            // already stopped
          }
          try {
            release();
          } catch {
            // never throw out of a stop
          }
        },
      };
    },
    setOnBedsReady(fn: () => void): void {
      onBedsReady = fn;
    },
    bedTap(): BedTap | null {
      return opts.debug && graph ? graph.bedTap : null;
    },
    bedLoads(): BedLoad[] {
      return opts.debug ? loads.slice() : [];
    },
    bedDecoded(): BedDecoded[] {
      return opts.debug ? [...loopBuffers.keys()].map((url) => ({ url, bytes: loopSize.get(url) ?? 0, playing: loopPlaying.get(url) ?? 0 })) : [];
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
