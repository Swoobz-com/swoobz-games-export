// Cue kinds and the frozen EVENT_PROFILE (spec §B, `cues.ts`). WI-2 lands the kind set and the
// profile table because the scheduler needs them; `cuesForPlan` (plan -> Cue[]) arrives in WI-5.
//
// RG-C5: a cue's gain, bus, priority and duck profile are a function of its KIND only. There is no
// gain or intensity argument anywhere on the scheduling path (`scheduleCue` has none), so no
// caller can make a sound louder because of any game value: the kind alone decides.
// (Wording note: comments here stay neutral so the WI-5 rgc5 (c) vocabulary scan has no hits.)

/** The mixer buses (spec §B bus graph). */
export type Bus = 'music' | 'ambience' | 'sfx' | 'ui' | 'voice';

/**
 * Every schedulable cue kind.
 * - impact family (synced at onset, 120 ms late-play): contact, counter, clash, parry, shieldAbsorb, koSweet
 * - swing: whoosh / grab, synced at its PEAK
 * - exert, charge, release: the special/exert family
 * - voice: the five announcer lines (voice bus)
 * - ui / fanfare: the provider's phase-anchored sounds (ticks, banners, lock-in, the commit chime,
 *   the rising note, victory, flawless). Both use the E-L1 "UI (provider)" disposition row.
 */
export type CueKind =
  | 'contact'
  | 'counter'
  | 'clash'
  | 'parry'
  | 'shieldAbsorb'
  | 'koSweet'
  | 'swing'
  | 'exert'
  | 'charge'
  | 'release'
  | 'voice'
  | 'ui'
  | 'fanfare';

export const CUE_KINDS: readonly CueKind[] = Object.freeze([
  'contact',
  'counter',
  'clash',
  'parry',
  'shieldAbsorb',
  'koSweet',
  'swing',
  'exert',
  'charge',
  'release',
  'voice',
  'ui',
  'fanfare',
] as const);

/** Duck profile names (applied by `duck.ts` in WI-7; listed here so the profile is complete). */
export type DuckProfile = 'clash' | 'ko' | 'banner' | 'line' | 'sting';

export interface EventProfile {
  /** Higher survives voice stealing. A candidate never steals a higher priority. */
  readonly priority: number;
  readonly bus: Bus;
  /** Fixed per kind. Never derived from any game value. */
  readonly gainDb: number;
  readonly duck: DuckProfile | null;
}

function profile(priority: number, bus: Bus, gainDb: number, duck: DuckProfile | null): EventProfile {
  return Object.freeze({ priority, bus, gainDb, duck });
}

export const EVENT_PROFILE: Readonly<Record<CueKind, EventProfile>> = Object.freeze({
  koSweet: profile(90, 'sfx', 0, 'ko'),
  clash: profile(85, 'sfx', 0, 'clash'),
  contact: profile(80, 'sfx', 0, null),
  counter: profile(80, 'sfx', 0, null),
  voice: profile(75, 'voice', 0, 'line'),
  fanfare: profile(70, 'sfx', 0, 'sting'),
  parry: profile(70, 'sfx', 0, null),
  shieldAbsorb: profile(70, 'sfx', 0, null),
  release: profile(60, 'sfx', 0, null),
  charge: profile(50, 'sfx', 0, null),
  swing: profile(50, 'sfx', 0, null),
  exert: profile(40, 'sfx', 0, null),
  ui: profile(30, 'ui', 0, null),
});
