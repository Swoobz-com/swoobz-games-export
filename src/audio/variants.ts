// Cosmetic variation (spec §B `variants.ts`). Pure.
//
// RG-C5 / fairness: cosmetic variation draws from Math.random ONLY — never secureRng, which is the
// outcome RNG. The default `rand` parameter is Math.random, asserted by a spy in the test.

import type { CueKind } from './cues';

/**
 * Pick a sample variant index in [0, n) that is never the same as `last` (no immediate repeat).
 * n ≤ 1 returns 0 WITHOUT drawing. A `last` outside [0, n) (or null) is treated as "no previous".
 * Exactly one draw otherwise.
 */
export function pickSampleVariant(n: number, last: number | null, rand: () => number = Math.random): number {
  if (!Number.isInteger(n) || n <= 1) return 0;
  const hasLast = last !== null && Number.isInteger(last) && last >= 0 && last < n;
  if (!hasLast) {
    return Math.min(n - 1, Math.max(0, Math.floor(rand() * n)));
  }
  // Draw from the n-1 indices that are not `last`, then skip over it.
  const r = Math.min(n - 2, Math.max(0, Math.floor(rand() * (n - 1))));
  return r >= (last as number) ? r + 1 : r;
}

/** ±3% cosmetic pitch on samples (A6). Voice lines are never pitched. */
export const COSMETIC_RATE_SPREAD = 0.03;

/** The playback rate of a sample cue. A module const spread, one Math.random draw; voice → 1, no draw. */
export function pickPlaybackRate(kind: CueKind, rand: () => number = Math.random): number {
  if (kind === 'voice') return 1;
  return 1 + (rand() * 2 - 1) * COSMETIC_RATE_SPREAD;
}
