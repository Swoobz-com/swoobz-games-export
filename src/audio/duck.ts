// Ducking (spec §D `duck.ts`). Pure: no DOM, no Web Audio, no React, no provider.
//
// Music and ambience sit UNDER the cues that matter: a clash, the KO, a banner, an announcer line, a victory or defeat sting. A duck is
// a fixed trapezoid on the linear gain of the music (and ambience) duck stage: an ATTACK of 15 ms down to the profile's depth, a HOLD,
// then a RELEASE of 500 ms back to unity (350 ms until round b, Tim 2026-10-12 "de geluiden blenden niet goed in": with the shorter hold of a hype
// file, duckHold.ts, the bed now comes back between calls, and 500 ms brings it back smoothly under the call's hall tail). The attack is placed so the duck is FULL at the cue's onset (the ramp starts 15 ms before the
// cue is heard), so the bed never masks the first transient.
//
//   profile   music   ambience  hold
//   clash     -6 dB   -4 dB     200 ms
//   ko        -9 dB    -        800 ms (the KO zoom hold)
//   banner    -3 dB    -        the banner's own length
//   line      -8 dB    -        the line's own length (round b: -8, was -6; a hype call: its dry speech, duckHold.ts)
//   sting     -12 dB   -        the sting's own length
//
// RG-C5: the profile of a cue is a function of its KIND (EVENT_PROFILE) and, for the two banner voices, of its synth id: both fixed,
// module-const tables. Depth, hold and ramps are module consts; nothing here takes, reads or derives anything from a game value. A
// "banner / line / sting" hold is the cue's own length, which is the length of a fixed voice, never of an outcome.
//
// Overlapping ducks combine by the DEEPEST (the pointwise minimum of the trapezoids), so a clash inside a sting never lifts the bed.

import { EVENT_PROFILE, type CueKind, type DuckProfile } from './cues';

/** Spec §D: the music / ambience come down in 15 ms ... */
export const DUCK_ATTACK_S = 0.015;
/** ... and return over 500 ms (round b; 350 ms before). */
export const DUCK_RELEASE_S = 0.5;

export interface DuckSpec {
  /** dB applied to the music duck stage (0 = untouched). */
  readonly musicDb: number;
  /** dB applied to the ambience duck stage (0 = untouched). */
  readonly ambienceDb: number;
  /** Hold in ms at full depth, or null = the cue's own length (the banner, the line, the sting). */
  readonly holdMs: number | null;
}

const spec = (musicDb: number, ambienceDb: number, holdMs: number | null): DuckSpec => Object.freeze({ musicDb, ambienceDb, holdMs });

export const DUCK_PROFILES: Readonly<Record<DuckProfile, DuckSpec>> = Object.freeze({
  clash: spec(-6, -4, 200),
  ko: spec(-9, 0, 800),
  banner: spec(-3, 0, null),
  line: spec(-8, 0, null),
  sting: spec(-12, 0, null),
});

/** The two banner voices carry the `banner` profile (their cue kind is the generic `ui`, which ducks nothing; ONLY a `ui` cue can be a banner). A fixed table. */
export const BANNER_SYNTHS: readonly string[] = Object.freeze(['roundBanner', 'fightBanner']);

/** Which duck (if any) a cue sounds under. Kind decides; a banner voice adds `banner` to the otherwise duck-free `ui` kind. */
export function duckProfileFor(kind: CueKind | undefined, synthId?: string): DuckProfile | null {
  if (kind === undefined) return null;
  const byKind = EVENT_PROFILE[kind].duck;
  if (byKind !== null) return byKind;
  return kind === 'ui' && typeof synthId === 'string' && BANNER_SYNTHS.includes(synthId) ? 'banner' : null;
}

export interface DuckPoint {
  /** Context time (s). */
  readonly t: number;
  /** Linear gain of the duck stage at `t`. */
  readonly gain: number;
}

const dbToGain = (db: number): number => Math.pow(10, db / 20);

/** The automation points of ONE duck on one bus: unity -> depth (attack) -> hold -> unity (release). Empty when the depth is 0 dB. */
function trapezoid(db: number, atCtx: number, holdS: number): DuckPoint[] {
  if (db === 0) return [];
  const g = dbToGain(db);
  return [
    { t: atCtx - DUCK_ATTACK_S, gain: 1 },
    { t: atCtx, gain: g },
    { t: atCtx + holdS, gain: g },
    { t: atCtx + holdS + DUCK_RELEASE_S, gain: 1 },
  ];
}

export interface DuckEnvelope {
  readonly music: readonly DuckPoint[];
  readonly ambience: readonly DuckPoint[];
  /** The context time after which both stages are back at unity. */
  readonly endCtx: number;
}

/**
 * `duckEnvelope(profile, atCtx, lenS, notBeforeCtx)`: the automation points of one duck whose cue is HEARD at `atCtx`, for the cue's own
 * length `lenS` seconds (used only by profiles whose hold is the cue's length). The duck is full at `atCtx`.
 *
 * LATE PLAY (WI-7 fix round, verifier minor duck.ts:72): the attack starts DUCK_ATTACK_S before the onset, which is in the past when a cue
 * is placed less than DUCK_ATTACK_S ahead of `notBeforeCtx` (the context's now). A ramp cannot start in the past, so the stage would jump
 * (a step: an audible click on the beds). The whole attack is then laid from `notBeforeCtx` on instead: unity at `notBeforeCtx`, full
 * DUCK_ATTACK_S later (up to 15 ms after the onset, never a step); the hold still ends where it would have, so the duck is no longer.
 */
export function duckEnvelope(profile: DuckProfile, atCtx: number, lenS = 0, notBeforeCtx = Number.NEGATIVE_INFINITY): DuckEnvelope {
  const s = DUCK_PROFILES[profile];
  const holdS = s.holdMs === null ? Math.max(0, Number.isFinite(lenS) ? lenS : 0) : s.holdMs / 1000;
  const fullAt = Number.isFinite(notBeforeCtx) ? Math.max(atCtx, notBeforeCtx + DUCK_ATTACK_S) : atCtx;
  const hold = Math.max(0, atCtx + holdS - fullAt);
  return Object.freeze({
    music: Object.freeze(trapezoid(s.musicDb, fullAt, hold)),
    ambience: Object.freeze(trapezoid(s.ambienceDb, fullAt, hold)),
    endCtx: fullAt + hold + DUCK_RELEASE_S,
  });
}

/** The value of one envelope at `t` (unity outside its span). */
export function envelopeAt(points: readonly DuckPoint[], t: number): number {
  if (points.length === 0 || t <= points[0].t || t >= points[points.length - 1].t) return 1;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    if (t <= b.t) return b.t === a.t ? b.gain : a.gain + ((b.gain - a.gain) * (t - a.t)) / (b.t - a.t);
  }
  return 1;
}

/**
 * The pointwise MINIMUM of several envelopes (the deepest wins) from `fromCtx` on, as exact piecewise-linear breakpoints: every vertex
 * of every envelope, plus the crossing of two envelopes where one passes under the other. The first point is the value AT `fromCtx`
 * (so a ramp can resume mid-duck), the last is back at unity; collinear points are dropped. Empty when nothing is ducked from `fromCtx` on.
 */
export function combineDuck(envelopes: ReadonlyArray<readonly DuckPoint[]>, fromCtx: number): DuckPoint[] {
  const live = envelopes.filter((e) => e.length > 0 && e[e.length - 1].t > fromCtx);
  if (live.length === 0) return [];
  const times = new Set<number>([fromCtx]);
  for (const e of live) for (const p of e) if (p.t > fromCtx) times.add(p.t);
  const base = [...times].sort((a, b) => a - b);
  // crossings: between two consecutive breakpoints every envelope is linear, so two of them cross at most once
  for (let k = 1; k < base.length; k += 1) {
    const a = base[k - 1];
    const b = base[k];
    for (let i = 0; i < live.length; i += 1) {
      for (let j = i + 1; j < live.length; j += 1) {
        const da = envelopeAt(live[i], a) - envelopeAt(live[j], a);
        const db = envelopeAt(live[i], b) - envelopeAt(live[j], b);
        if (da * db < 0) times.add(a + ((b - a) * da) / (da - db));
      }
    }
  }
  const at = (t: number): number => live.reduce((m, e) => Math.min(m, envelopeAt(e, t)), 1);
  const pts: DuckPoint[] = [...times].sort((a, b) => a - b).map((t) => ({ t, gain: at(t) }));
  // drop collinear interior points
  const out: DuckPoint[] = [];
  for (let k = 0; k < pts.length; k += 1) {
    const prev = out[out.length - 1];
    const next = pts[k + 1];
    if (prev && next) {
      const expected = prev.gain + ((next.gain - prev.gain) * (pts[k].t - prev.t)) / (next.t - prev.t);
      if (Math.abs(expected - pts[k].gain) < 1e-9) continue;
    }
    out.push(pts[k]);
  }
  return out;
}
