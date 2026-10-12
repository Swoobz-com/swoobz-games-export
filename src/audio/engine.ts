// The audio engine singleton: one scheduler over one backend. Glue only.
//
// In a browser the backend is the Web Audio one, installed at module load so the gesture-unlock
// listener is armed before the first input (creating the AudioContext itself waits for that
// gesture). Outside a browser (node tests, SSR) it is a null backend whose context never runs, so
// every cue is dropped as `drop-suspended` and nothing throws.
//
// Debug (`?audiodebug=1`): a cue log, the masterTap meter, the WI-3 onset taps and the calibration
// cues are exposed on `window.__standoffAudio`. `stats()` is always exposed (read-only, no game values).
// `&syncbias=N` (debug only) shifts every audio commit by N ms: the sync drivers' positive control.
// `&audiofault=throw` (debug only) installs a backend whose EVERY call throws (WI-5 fault drill, qa-friend-audio); WI-8-R2: the drill
// also builds the bed director, over a bed backend whose every call throws, so the drill reaches the beds too.
// `&bedevict=0` (debug only) turns the bed eviction off: the director gate's positive control (WI-8-R2).

import { AudioScheduler, type AudioBackend, type CueLogEntry, type SchedulerStats } from './scheduler';
import type { CueKind } from './cues';
import type { SynthId } from './synthVoices';
import { announcerVoice, providerVoice } from './sampleBank';
import { createWebAudioBackend, type BackendStats, type MasterPeak, type WebAudioBackend } from './webAudioBackend';
import { audioDebugEnabled, audioFault, bedBiasMs, bedEviction, syncBiasMs } from './debug/debugFlags';
import { BedDirector, type BedBackend } from './bedDirector';
import type { TapReadout } from './debug/onsetTaps';

const CUE_LOG_LIMIT = 500;

export const NULL_BACKEND: AudioBackend = Object.freeze({
  nowPerf: () => 0,
  isVisible: () => true,
  isRunning: () => false,
  currentCtxTime: () => 0,
  ctxAt: () => 0,
  outputLatencyS: () => 0,
  hasSample: () => false,
  startSample: () => ({ startCtx: 0, endCtx: 0, stop: () => undefined }),
  startSynth: () => ({ startCtx: 0, endCtx: 0, stop: () => undefined }),
});

/** Every call throws: the WI-5 fault drill. The scheduler must absorb all of it (it catches and counts `errors`). */
export const THROWING_BACKEND: AudioBackend = Object.freeze({
  nowPerf: fault,
  isVisible: fault,
  isRunning: fault,
  currentCtxTime: fault,
  ctxAt: fault,
  outputLatencyS: fault,
  hasSample: fault,
  startSample: fault,
  startSynth: fault,
});
function fault(): never {
  throw new Error('audio fault drill');
}

/** WI-8-R2: the fault drill's bed backend. Every call throws; the director must absorb all of it (it catches and counts `errors`). */
export const THROWING_BED_BACKEND: BedBackend = Object.freeze({
  bedsRunning: fault,
  bedCtxNow: fault,
  hasLoop: fault,
  loadLoop: fault,
  startLoop: fault,
  setOnBedsReady: fault,
  retainLoops: fault,
});

export interface Engine {
  scheduler: AudioScheduler;
  backend: AudioBackend;
  web: WebAudioBackend | null;
  cueLog: CueLogEntry[];
  /** WI-8: the music and ambience director over the Web Audio backend (absent without one: node, the fault drill). */
  beds?: BedDirector | null;
}

let engine: Engine | null = null;

function debugFlag(): boolean {
  return audioDebugEnabled();
}

function build(backend: AudioBackend, web: WebAudioBackend | null, debug: boolean): Engine {
  const cueLog: CueLogEntry[] = [];
  const log = debug
    ? (e: CueLogEntry): void => {
        cueLog.push(e);
        if (cueLog.length > CUE_LOG_LIMIT) cueLog.shift();
      }
    : null;
  const scheduler = new AudioScheduler(backend, log);
  return { scheduler, backend, web, cueLog };
}

export interface AudioEngineStats extends SchedulerStats, BackendStats {}

function expose(e: Engine, debug: boolean): void {
  if (typeof window === 'undefined') return;
  const api: Record<string, unknown> = {
    stats: (): AudioEngineStats | null => {
      try {
        const b = e.web ? e.web.backendStats() : { state: 'none', unlocked: false, decodedBytes: 0, sampleRate: null, outputLatencyS: 0, muted: false, musicDuckDb: 0, ambienceDuckDb: 0 };
        return { ...e.scheduler.stats(), ...(b as BackendStats) };
      } catch {
        return null;
      }
    },
    debug,
    fault: e.backend === THROWING_BACKEND ? 'throw' : null,
  };
  if (import.meta.env.DEV && debug) {
    api.cueLog = (): CueLogEntry[] => e.cueLog.slice();
    api.masterPeak = (): MasterPeak | null => (e.web ? e.web.masterPeak() : null);
    api.resetMasterPeak = (): void => e.web?.resetMasterPeak();
    api.masterPeakLog = (): Array<{ atPerf: number; peak: number }> => (e.web ? e.web.masterPeakLog() : []);
    api.startLog = (): Array<{ kind: string; startCtx: number; cueId?: string }> => (e.web ? e.web.startLog() : []);
    // Fires one UI tick through the normal provider path, so a driver can observe a cue's disposition
    // in states that have no natural sound (e.g. before the unlock). Debug only; no inputs.
    api.fireTestCue = (): void => fireProviderCue('pickTick', 'ui', 0);
    // WI-3 instruments. The taps exist once the first trusted gesture has built the graph.
    api.syncBiasMs = syncBiasMs();
    api.tapsReady = (): boolean => !!e.web?.debugTaps()?.ready();
    api.tapReadout = (): TapReadout | null => e.web?.debugTaps()?.read() ?? null;
    api.resetTaps = (): void => e.web?.debugTaps()?.reset();
    api.calCue = (family: CalFamily, leadMs: number): CalCueResult => fireCalCue(e, family, leadMs);
    // WI-8 instruments: the director's state and transition log, the decoded bed loops, the bed tap's clicks (after master -> limiter)
    api.beds = (): unknown => e.beds?.debugState() ?? null;
    api.bedLoads = (): unknown => e.web?.bedLoads() ?? [];
    api.bedDecoded = (): unknown => e.web?.bedDecoded() ?? [];
    api.bedEviction = bedEviction();
    api.bedTapReady = (): boolean => !!e.web?.bedTap()?.ready();
    api.bedTap = (): unknown => e.web?.bedTap()?.read() ?? null;
    api.resetBedTap = (): void => e.web?.bedTap()?.reset();
    api.bedBiasMs = bedBiasMs();
    api.ctxTime = (): number | null => e.web?.bedCtxNow() ?? null;
  }
  try {
    (window as unknown as { __standoffAudio?: unknown }).__standoffAudio = Object.freeze(api);
  } catch {
    // non-fatal
  }
}

/**
 * Wire a scheduler to a Web Audio backend: visibility hidden cancels every non-music scope (the
 * backend calls this BEFORE it suspends), then arm the unlock + visibility listeners.
 */
export function createWebEngine(web: WebAudioBackend, debug: boolean): Engine {
  const e = build(web, web, debug);
  e.beds = new BedDirector(web, debug, debug ? bedBiasMs() / 1000 : 0);
  web.setOnHidden(() => e.scheduler.cancelAll());
  web.install();
  return e;
}

export function getAudioEngine(): Engine {
  if (engine) return engine;
  const hasWindow = typeof window !== 'undefined';
  const debug = hasWindow && debugFlag();
  if (hasWindow && debug && audioFault() === 'throw') {
    const e = build(THROWING_BACKEND, null, debug);
    e.beds = new BedDirector(THROWING_BED_BACKEND, debug);
    expose(e, debug);
    engine = e;
  } else if (hasWindow) {
    const e = createWebEngine(createWebAudioBackend({ debug, syncBiasMs: debug ? syncBiasMs() : 0, bedEviction: debug ? bedEviction() : true }), debug);
    expose(e, debug);
    engine = e;
  } else {
    engine = build(NULL_BACKEND, null, false);
  }
  return engine;
}

/** Tests only: install a fully built engine (e.g. createWebEngine over a fake environment). */
export function setEngineForTests(e: Engine | null): void {
  engine = e;
}

/** Tests only: swap the backend (a fake, or one that throws). `null` restores the default. */
export function setAudioBackendForTests(backend: AudioBackend | null): void {
  engine = backend ? build(backend, null, true) : null;
}

/** Tests only: the cue log of a test engine. */
export function audioCueLogForTests(): readonly CueLogEntry[] {
  return engine ? engine.cueLog.slice() : [];
}

// --- WI-3 calibration cues (debug only) -------------------------------------------------------------
// A cue whose TRUE time is known exactly: scheduled through the same scheduler / clock mapping as any
// game cue, at `now + leadMs`. The sync drivers measure it with the taps, so the instrument is checked
// against a known truth (about 0 ms) and against the +100 ms bias (about 100 ms) in the same page.
export type CalFamily = 'impact' | 'swing' | 'block';

export interface CalCueResult {
  /** For `block`: the tink (parry) cue. */
  cueId: string;
  family: CalFamily;
  /** The perf time the cue's SYNC point (onset for an impact, envelope peak for a swing) was asked for. */
  intendedPerf: number;
  disposition: string;
  /** `block` only: the smack (counter) cue, scheduled BLOCK_PAIR_GAP_MS after the tink: the WI-5 parry -> counter pattern. */
  counterCueId?: string;
  counterIntendedPerf?: number;
  counterDisposition?: string;
}

/** Tink -> smack spacing of the block pair (AUDIO-SPEC A5: parry at contact - 90 ms, counter at contact). */
export const BLOCK_PAIR_GAP_MS = 90;

const CAL_SCOPE_KEY: object = Object.freeze({ scope: 'calibration' });
let calSeq = 0;

export function fireCalCue(e: Engine, family: CalFamily, leadMs: number): CalCueResult {
  const scope = e.scheduler.openScope(CAL_SCOPE_KEY, { transient: true });
  calSeq += 1;
  const cueId = `cal-${family}#${calSeq}`;
  const at = e.backend.nowPerf() + leadMs;
  if (family === 'block') {
    // both cues are scheduled AHEAD, so neither is clamped by the output latency: this is what a conductor-driven block exchange will do
    const counterCueId = `cal-block-counter#${calSeq}`;
    const disposition = e.scheduler.scheduleCue(scope, cueId, at, 'parry', 'parry', { slot: cueId });
    const counterIntendedPerf = at + BLOCK_PAIR_GAP_MS;
    const counterDisposition = e.scheduler.scheduleCue(scope, counterCueId, counterIntendedPerf, 'counter', 'counter', { slot: counterCueId });
    return { cueId, family, intendedPerf: at, disposition, counterCueId, counterIntendedPerf, counterDisposition };
  }
  const disposition =
    family === 'swing'
      ? e.scheduler.scheduleCue(scope, cueId, at, 'swing', 'swing', { slot: cueId, contact0Perf: at + 120 })
      : e.scheduler.scheduleCue(scope, cueId, at, 'strike', 'contact', { slot: cueId });
  return { cueId, family, intendedPerf: at, disposition };
}

// The provider's fire-and-forget cues live in one transient scope (one key object for the module).
const PROVIDER_SCOPE_KEY: object = Object.freeze({ scope: 'provider' });
let providerSeq = 0;

/**
 * Fire one provider-anchored cue "now" (+ a fixed module-const offset). Internal to the facade:
 * the public play*() functions stay zero-parameter. Never throws.
 */
export function fireProviderCue(synth: SynthId, kind: CueKind, offsetMs: number): void {
  try {
    const e = getAudioEngine();
    const scope = e.scheduler.openScope(PROVIDER_SCOPE_KEY, { transient: true });
    providerSeq += 1;
    e.scheduler.scheduleCue(scope, `${synth}#${providerSeq}`, e.backend.nowPerf() + offsetMs, providerVoice(synth), kind, { slot: synth });
  } catch {
    // audio must never throw, block or delay a phase
  }
}

/** The announcer lines of the provider facade (round / fight / flawless / victory; the KO line is the exchange plan's `voiceKo`). Never throws.
 *  `defeat` (the hype pass, Tim 2026-10-12): the WINNER's name when the local player lost; it has no line of its own, so it is silent unless the
 *  hype "<NAME> WINS" line for the opponent ships and is switched on (sampleBank.ts hypeLineFor). */
export type AnnouncerLine = 'round' | 'fight' | 'flawless' | 'victory' | 'defeat';

/** Fire one announcer line "now" (+ a fixed module-const offset). No sample chosen, or not decoded yet: silent (a voice line has no synth). */
export function fireProviderVoice(line: AnnouncerLine, offsetMs: number): void {
  try {
    const voice = announcerVoice(line);
    if (!voice) return;
    const e = getAudioEngine();
    const scope = e.scheduler.openScope(PROVIDER_SCOPE_KEY, { transient: true });
    providerSeq += 1;
    e.scheduler.scheduleCue(scope, `voice-${line}#${providerSeq}`, e.backend.nowPerf() + offsetMs, voice, 'voice', { slot: `voice:${line}` });
  } catch {
    // audio must never throw, block or delay a phase
  }
}

/** Arm the engine (gesture-unlock + visibility listeners) in a browser. No AudioContext yet. */
export function bootAudio(): void {
  if (typeof window === 'undefined') return;
  try {
    getAudioEngine();
  } catch {
    // never throw at import time
  }
}
