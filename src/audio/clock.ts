// Audio clock mapping and the cue disposition rule (spec §A6, replaced in part by r3.1 errata
// E-L1 and freeze item N6). Pure: no DOM, no AudioContext, node-tested in clock.test.ts.

import type { CueKind } from './cues';

/** What the backend reports about the AudioContext clock at the moment of a commit. */
export interface ClockSnapshot {
  /** performance.now() at the moment of the snapshot. */
  readonly nowPerf: number;
  /** ctx.currentTime (seconds). */
  readonly currentTime: number;
  /** ctx.getOutputTimestamp(), or null where it is unavailable. */
  readonly outputTimestamp: { readonly contextTime?: number; readonly performanceTime?: number } | null;
  readonly outputLatency?: number;
  readonly baseLatency?: number;
}

/**
 * Map a performance.now() target to AudioContext time (seconds), so that a source started at the
 * returned time is HEARD at `perf` (output latency included).
 *
 * Primary (A6): `ts.contextTime + (perf − ts.performanceTime)/1000`, used only when
 * `ts.performanceTime > 0`. Fallback: `currentTime + (perf − now)/1000 − (outputLatency ?? baseLatency ?? 0)`.
 */
export function ctxAt(perf: number, snap: ClockSnapshot): number {
  const ts = snap.outputTimestamp;
  if (ts && typeof ts.performanceTime === 'number' && ts.performanceTime > 0 && typeof ts.contextTime === 'number') {
    return ts.contextTime + (perf - ts.performanceTime) / 1000;
  }
  const latency = snap.outputLatency ?? snap.baseLatency ?? 0;
  return snap.currentTime + (perf - snap.nowPerf) / 1000 - latency;
}

/**
 * Where a source must START so that its sync point (onset, or peak for whooshes) lands on
 * `syncCtx`: `T − syncMs/1000/rate` (A6). `rate` is the ±3% cosmetic pitch; 1 for voice lines.
 */
export function sourceStartCtx(syncCtx: number, syncMs: number, rate: number): number {
  return syncCtx - syncMs / 1000 / rate;
}

export type Disposition = 'schedule' | 'late-play' | 'drop-stale' | 'drop-hidden' | 'drop-suspended';

/** The E-L1 table rows. */
export type DispositionClass = 'impact' | 'swing' | 'exert' | 'charge' | 'release' | 'voice' | 'ui';

export const DISPOSITION_CLASS: Readonly<Record<CueKind, DispositionClass>> = Object.freeze({
  contact: 'impact',
  counter: 'impact',
  clash: 'impact',
  parry: 'impact',
  shieldAbsorb: 'impact',
  koSweet: 'impact',
  swing: 'swing',
  exert: 'exert',
  charge: 'charge',
  release: 'release',
  voice: 'voice',
  ui: 'ui',
  fanfare: 'ui',
});

/** `late-play` if 0 < lateness ≤ this, else `drop-stale` (E-L1; voice = 250 ms per N6). */
export const LATE_PLAY_MS: Readonly<Record<DispositionClass, number>> = Object.freeze({
  impact: 120,
  swing: 60,
  exert: 60,
  charge: 60,
  release: 60,
  voice: 250,
  ui: 60,
});

/**
 * Lateness below this counts as on time. A "play now" cue reads the clock once to build its target
 * and the scheduler reads it again a few microseconds later; without this tolerance every such cue
 * would be logged `late-play` (measured in the WI-2 probe). 1 ms is far inside every late-play window.
 */
export const ON_TIME_TOLERANCE_MS = 1;

/** A whoosh/grab (and a special's release) must never peak later than `contact_0 − 10 ms` (E-L1). */
export const PEAK_BEFORE_CONTACT_MS = 10;

export interface CueTiming {
  /** The voice's sync offset inside the source (onset; peak for whooshes). Default 0. */
  readonly syncMs?: number;
  /** Playback rate of the source. Default 1. */
  readonly rate?: number;
  /** The exchange's first contact (perf ms), for the swing / exert / release conditions. */
  readonly contact0Perf?: number | null;
}

/**
 * Lateness measured at the cue's SYNC POINT (E-L1). If the source started right now its sync point
 * would land at `now + syncMs/rate`; lateness is how far that is past the intended sync time.
 * ≤ 0 means the cue can still be placed exactly.
 */
export function cueLatenessMs(nowPerf: number, syncPerf: number, timing: CueTiming = {}): number {
  const syncMs = timing.syncMs ?? 0;
  const rate = timing.rate ?? 1;
  return nowPerf + syncMs / rate - syncPerf;
}

/**
 * Pure disposition of one cue (A6 + E-L1 + N6).
 *
 * Order: hidden → `drop-hidden`; context not running → `drop-suspended` (never queue a backlog
 * onto a suspended context, §E); the per-kind extra condition (swing/release peak ≤ contact_0 −
 * 10 ms, exert onset ≤ contact_0) → `drop-stale`; lateness < 1 ms → `schedule`; lateness ≤ the
 * kind's threshold → `late-play` (the source plays from sample start, never skipping the
 * transient); otherwise `drop-stale`.
 */
export function cueDisposition(
  nowPerf: number,
  syncPerf: number,
  kind: CueKind,
  visible: boolean,
  ctxRunning: boolean,
  timing: CueTiming = {},
): Disposition {
  if (!visible) return 'drop-hidden';
  if (!ctxRunning) return 'drop-suspended';
  const cls = DISPOSITION_CLASS[kind];
  const lateness = cueLatenessMs(nowPerf, syncPerf, timing);
  // The earliest sync point actually achievable.
  const earliestSync = syncPerf + Math.max(0, lateness);
  const c0 = timing.contact0Perf;
  if (typeof c0 === 'number') {
    if ((cls === 'swing' || cls === 'release') && earliestSync > c0 - PEAK_BEFORE_CONTACT_MS) return 'drop-stale';
    if (cls === 'exert' && earliestSync > c0) return 'drop-stale';
  }
  if (lateness < ON_TIME_TOLERANCE_MS) return 'schedule';
  if (lateness <= LATE_PLAY_MS[cls]) return 'late-play';
  return 'drop-stale';
}
