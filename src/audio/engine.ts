// The audio engine singleton: one scheduler over one backend. Glue only.
//
// In a browser the backend is the Web Audio one, installed at module load so the gesture-unlock
// listener is armed before the first input (creating the AudioContext itself waits for that
// gesture). Outside a browser (node tests, SSR) it is a null backend whose context never runs, so
// every cue is dropped as `drop-suspended` and nothing throws.
//
// Debug (`?audiodebug=1`): a cue log and the masterTap meter are exposed on
// `window.__standoffAudio`. `stats()` is always exposed (read-only, no game values).

import { AudioScheduler, type AudioBackend, type CueLogEntry, type SchedulerStats } from './scheduler';
import type { CueKind } from './cues';
import type { SynthId } from './synthVoices';
import { createWebAudioBackend, type BackendStats, type MasterPeak, type WebAudioBackend } from './webAudioBackend';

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

export interface Engine {
  scheduler: AudioScheduler;
  backend: AudioBackend;
  web: WebAudioBackend | null;
  cueLog: CueLogEntry[];
}

let engine: Engine | null = null;

function debugFlag(): boolean {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('audiodebug') === '1';
  } catch {
    return false;
  }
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
        const b = e.web ? e.web.backendStats() : { state: 'none', unlocked: false, decodedBytes: 0, sampleRate: null, outputLatencyS: 0, muted: false };
        return { ...e.scheduler.stats(), ...(b as BackendStats) };
      } catch {
        return null;
      }
    },
    debug,
  };
  if (debug) {
    api.cueLog = (): CueLogEntry[] => e.cueLog.slice();
    api.masterPeak = (): MasterPeak | null => (e.web ? e.web.masterPeak() : null);
    api.resetMasterPeak = (): void => e.web?.resetMasterPeak();
    api.masterPeakLog = (): Array<{ atPerf: number; peak: number }> => (e.web ? e.web.masterPeakLog() : []);
    // Fires one UI tick through the normal provider path, so a driver can observe a cue's disposition
    // in states that have no natural sound (e.g. before the unlock). Debug only; no inputs.
    api.fireTestCue = (): void => fireProviderCue('pickTick', 'ui', 0);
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
  web.setOnHidden(() => e.scheduler.cancelAll());
  web.install();
  return e;
}

export function getAudioEngine(): Engine {
  if (engine) return engine;
  const hasWindow = typeof window !== 'undefined';
  const debug = hasWindow && debugFlag();
  if (hasWindow) {
    const e = createWebEngine(createWebAudioBackend({ debug }), debug);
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
    e.scheduler.scheduleCue(scope, `${synth}#${providerSeq}`, e.backend.nowPerf() + offsetMs, synth, kind, { slot: synth });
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
