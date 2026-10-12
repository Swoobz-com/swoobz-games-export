// KO FALL (Tim's ruling 2026-10-12, "wire everything"): the knocked-out body hitting the ground, the shared `koFall` sample, which no game
// hook played before. It rides the round-ending exchange's KO call beat (the conductor's `koCall`): the glue (src/ui/useExchangeAudio.ts)
// schedules it a fixed, MEASURED time after that beat, so it is placed, moved and cancelled together with the KO call and is never
// heard ahead of its picture's beat.
//
// WHEN the body lands: the defender's `ko` clip starts at the exchange's first contact (FightExperience: the defender's reaction is
// "applied at the first contact"), every video holds through each contact's hitstop, and a clip plays at CLIP_RATE. So the landing is
//   contact 0 + (contacts x hitstop) + landing clip time / CLIP_RATE.
// The landing clip time of each fighter's ko.webm was measured once (2026-10-12, alpha centroid of the keyed frames: the first frame at
// which the body has made 90% of its total drop), table below; a fighter missing from it takes the median of the twelve.
//
// RG-C5: a fixed slot, a fixed kind (`contact`, no duck), module-const timings; nothing here reads or can read an amount.
import type { ExchangePlan } from '../fight/exchangePlan';
import { CLIP_RATE, KO_CALL_DELAY_MS } from '../fight/choreoConsts';
import type { CueKind } from './cues';
import { SHARED_SAMPLES } from './manifest';
import { rotating, voicesOf } from './sampleBank';
import type { CueVoice } from './scheduler';

/** Clip ms (in the ko clip, before CLIP_RATE) at which the body is down, per fighter. Measured 2026-10-12 from public/assets/characters/<id>/ko.webm. */
export const KO_FALL_LAND_CLIP_MS: Readonly<Record<string, number>> = Object.freeze({
  'eclipse-ofuda': 2750,
  'gargoyle-spear': 2375,
  'hollow-pale': 2250,
  'ir37-pink-tessen': 2375,
  'ir48-hex-paper-lord': 2333,
  'ir56-lion-serpent': 2875,
  'lady-kurotachi': 2833,
  'lich-scythe': 1542,
  'oni-tetsubo': 958,
  'satoshi-odachi': 3208,
  'sora-yari': 2083,
  'thorn-warden': 2083,
});
/** The median of the table: a fighter it does not list. */
export const KO_FALL_LAND_CLIP_MS_DEFAULT = 2354;
/** The fall never starts before this long after the KO call beat (the call's consonant stays clear). */
export const KO_FALL_MIN_AFTER_CALL_MS = 120;
/** The cue kind of the fall: a contact layer (sfx bus, no duck). */
export const KO_FALL_KIND: CueKind = 'contact';
/** The cue id / slot name the fall is scheduled under. */
export const KO_FALL_SLOT = 'koFall';

/** The landing clip time of one fighter's ko clip. */
export function koFallLandClipMs(fighterId: string): number {
  return Object.prototype.hasOwnProperty.call(KO_FALL_LAND_CLIP_MS, fighterId) ? KO_FALL_LAND_CLIP_MS[fighterId] : KO_FALL_LAND_CLIP_MS_DEFAULT;
}

/** True when this exchange shows a ko clip falling: a clip hit that ends the round with the defender in its `ko` state. */
export function planHasKoFall(plan: ExchangePlan): boolean {
  return plan.path === 'clipHit' && plan.defender !== null && plan.defenderState === 'ko';
}

/**
 * How long after the KO call beat the body lands (ms), or null when this exchange has no ko fall. `contact0Perf` is the first contact's
 * bound (or predicted) time; without it the final contact is taken as the clip's start (koCall = final + hitstop + KO_CALL_DELAY_MS).
 */
export function koFallAfterCallMs(plan: ExchangePlan, defenderId: string, koCallPerf: number, contact0Perf: number | null): number | null {
  if (!planHasKoFall(plan)) return null;
  const H = plan.hitstopMs;
  const contacts = plan.beats.filter((b) => b.kind === 'contact').length;
  const land = koFallLandClipMs(defenderId) / CLIP_RATE;
  const clipStart = contact0Perf ?? koCallPerf - KO_CALL_DELAY_MS - H;
  const holds = contact0Perf === null ? 1 : Math.max(1, contacts);
  const at = clipStart + holds * H + land;
  return Math.max(KO_FALL_MIN_AFTER_CALL_MS, at - koCallPerf);
}

const fallSelector: (() => CueVoice) | null = SHARED_SAMPLES.koFall?.length ? rotating(voicesOf(SHARED_SAMPLES.koFall, 'shared', 'koFall', null)) : null;
/** The fall's voice (the shared koFall variants, rotating), or null when no sample is chosen (then nothing is scheduled). */
export function koFallVoice(): CueVoice | null {
  return fallSelector ? fallSelector() : null;
}
