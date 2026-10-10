// WI-3 debug switches, read from the page URL. Everything under src/audio/debug is inert unless
// `?audiodebug=1` is present: no listener, no timer, no AudioWorklet, no extra graph node.
//
//   ?audiodebug=1               the instruments: cue log, onset taps, calibration cues, rVFC exchange log
//   ?audiodebug=1&syncbias=100  POSITIVE CONTROL: every audio commit is shifted by +100 ms
//   ?audiodebug=1&audiofault=throw  FAULT DRILL (WI-5): every audio backend call throws, so a driver can prove the
//                               fight (CPU and VS FRIEND) reaches its match-end screen with a broken audio layer
//
// `syncbias` is honoured ONLY together with `audiodebug=1`, and is clamped to +-500 ms, so a stray
// query string on a normal build can never move a sound.
//
// PRODUCTION GATE: every entry point below also requires `import.meta.env.DEV`. Vite replaces that with the
// literal `false` in a production build, so in `dist` the flags are constant-false, the instruments are
// unreachable, and the bundler drops them (proven by grep of dist and by a `vite preview` run, see
// qa-boss/AUDIO-SYNC-BASELINE.md). The QA drivers run against the DEV server, where it is `true`.

export const SYNC_BIAS_LIMIT_MS = 500;

export function audioDebugFromSearch(search: string): boolean {
  try {
    return new URLSearchParams(search).get('audiodebug') === '1';
  } catch {
    return false;
  }
}

export function syncBiasFromSearch(search: string): number {
  try {
    const p = new URLSearchParams(search);
    if (p.get('audiodebug') !== '1') return 0;
    const raw = p.get('syncbias');
    if (raw === null || raw.trim() === '') return 0;
    const n = Number(raw);
    if (!Number.isFinite(n)) return 0;
    return Math.max(-SYNC_BIAS_LIMIT_MS, Math.min(SYNC_BIAS_LIMIT_MS, n));
  } catch {
    return 0;
  }
}

function currentSearch(): string {
  return typeof location !== 'undefined' ? location.search : '';
}

/** Compile-time constant: true on the dev server (and in vitest), the literal false in `vite build`. */
export const DEBUG_BUILD: boolean = import.meta.env.DEV === true;

export function audioDebugEnabled(): boolean {
  return DEBUG_BUILD && audioDebugFromSearch(currentSearch());
}

/** The fault drill: only 'throw' is known, and only together with audiodebug=1. */
export function audioFaultFromSearch(search: string): 'throw' | null {
  try {
    const p = new URLSearchParams(search);
    return p.get('audiodebug') === '1' && p.get('audiofault') === 'throw' ? 'throw' : null;
  } catch {
    return null;
  }
}

export function audioFault(): 'throw' | null {
  return DEBUG_BUILD ? audioFaultFromSearch(currentSearch()) : null;
}

/** WI-8 positive control: `&bedbias=N` (with audiodebug=1) moves every MUSIC scene change N ms off its computed time, so the director
 *  gate must measure it. Clamped like syncbias; 0 when absent or non-numeric. */
export function bedBiasFromSearch(search: string): number {
  try {
    const p = new URLSearchParams(search);
    if (p.get('audiodebug') !== '1') return 0;
    const raw = p.get('bedbias');
    if (raw === null || raw.trim() === '') return 0;
    const n = Number(raw);
    if (!Number.isFinite(n)) return 0;
    return Math.max(-SYNC_BIAS_LIMIT_MS, Math.min(SYNC_BIAS_LIMIT_MS, n));
  } catch {
    return 0;
  }
}

/** WI-8-R2 positive control: `&bedevict=0` (with audiodebug=1) turns the bed eviction off, so the director gate's memory walk must FAIL.
 *  True (eviction on) whenever the flag is absent or anything else. */
export function bedEvictionFromSearch(search: string): boolean {
  try {
    const p = new URLSearchParams(search);
    return !(p.get('audiodebug') === '1' && p.get('bedevict') === '0');
  } catch {
    return true;
  }
}

export function bedEviction(): boolean {
  return DEBUG_BUILD ? bedEvictionFromSearch(currentSearch()) : true;
}

export function bedBiasMs(): number {
  return DEBUG_BUILD ? bedBiasFromSearch(currentSearch()) : 0;
}

export function syncBiasMs(): number {
  return DEBUG_BUILD ? syncBiasFromSearch(currentSearch()) : 0;
}
