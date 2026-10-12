// Fighter sound identity (AUDIO-SPEC r3 §B `soundsets.ts`, D7). Pure: no DOM, no React, no provider.
//
// `bindSoundset(fighterId)` returns one frozen record of ZERO-PARAMETER selectors, one per fighter slot of the
// A5 cue table. The presentation glue (src/ui/useExchangeAudio.ts) is the only caller: it binds p1 and p2 once per
// exchange, and the plan's cues name a side and a slot, never a fighter (cues.ts). So identity enters the audio
// path in exactly one place, and nothing about it can take a value: a selector has no argument to take one with.
//
// PREVIEW BAKE-IN, SHARED SET (Tim's ruling 2026-10-11): every fighter binds the SAME sample selectors for the slots the manifest covers (blows, whooshes,
// foley, specials, select, confirm, victory: sampleBank.ts, the chosen files, variants rotating, the synth below as the stand-in while a file is not
// decoded), except the three vocal slots (exert, hurtVocal, koVocal), which bind the fighter's own voice set (male or female, voiceMap.ts). Identity
// is kept: the record is still bound per fighter id; only what it points at is shared. A slot with no chosen sample, and quickWhoosh (no sample slot),
// keep the placeholder described next.
//
// WI-5 status: SYNTH PLACEHOLDERS. No fighter has a sample manifest yet (src/audio/fighters arrives with WI-9, the
// samples with WI-12), so every fighter binds the same placeholder set:
//   - quickWhoosh (WI-5b fix round) plays the short `swingQuick` flick (8 ms pre-peak), see cues.ts QUICK_WHOOSH_BELOW_MS;
//   - slots that today's synth tables cover play that synth voice (§C "Synth fallback"): whoosh / grab / special
//     release -> `swing`, strike impact / special contact -> `strike`, throw slam -> `throw`, parry -> `parry`,
//     counter impact -> `counter`; the global layers koSweet -> `ko`, clashSweet -> `clash`, shieldAbsorb ->
//     `shieldAbsorb`;
//   - slots with no synth voice in §C (exert, the defender's material and vocal layers, the per-side clash layer,
//     the special charge) and the KO voice line are SILENT placeholders: the scheduler logs them `no-asset`
//     (spec §C: "Voice lines have no synth fallback; they are silent and log `no-asset`"). Their beats and times
//     are still scheduled and logged, so the samples of WI-12 drop into a timeline that is already proven.
// Why the per-side clash and the defender layers are silent rather than doubled: playing the same synth twice at
// one instant would sum to +6 dB on every hit and clash. One synth voice per impact keeps the level of the
// provider's single sound, which is what WI-7 mixes against.
//
// UNIVERSAL HIT (Tim's ruling 2026-10-11): strikeImpact, counterImpact, throwSlam and specialContact all bind the ONE universal hit (universalHit.ts,
// sampleBank.ts); hurtMaterial is REMOVED: it binds a deliberate `removed:` voice with no sample and no synth, so the defender never doubles a hit.
// Its cue stays in the plan (the timeline is proven) and logs `no-asset`, never a sound.
//
// RG-C5: the selectors are module constants, frozen; which sound plays depends on the fighter and the slot only.

import type { CueVoice, SampleVoice } from './scheduler';
import { fighterSlotSelector, globalSelector, hypeVoice, voiceSelector } from './sampleBank';
import type { SynthId } from './synthVoices';
import { actionMuted } from './mutedActions';
import { voiceOf } from './voiceMap';

/** The per-fighter slots of the A5 table. */
export type FighterSlot =
  | 'exert'
  | 'strikeWhoosh'
  | 'throwGrab'
  | 'quickWhoosh'
  | 'strikeImpact'
  | 'throwSlam'
  | 'hurtMaterial'
  | 'hurtVocal'
  | 'koVocal'
  | 'parry'
  | 'counterImpact'
  | 'clash'
  | 'specialCharge'
  | 'specialRelease'
  | 'specialContact'
  | 'select'
  | 'confirm'
  | 'victory';

/** Layers that belong to no fighter (A5: global koSweet, clashSweet, shieldAbsorb; the KO voice line). */
export type GlobalSlot = 'koSweet' | 'clashSweet' | 'shieldAbsorb' | 'voiceKo';

export const FIGHTER_SLOTS: readonly FighterSlot[] = Object.freeze([
  'exert',
  'strikeWhoosh',
  'throwGrab',
  'quickWhoosh',
  'strikeImpact',
  'throwSlam',
  'hurtMaterial',
  'hurtVocal',
  'koVocal',
  'parry',
  'counterImpact',
  'clash',
  'specialCharge',
  'specialRelease',
  'specialContact',
  'select',
  'confirm',
  'victory',
] as const);

export const GLOBAL_SLOTS: readonly GlobalSlot[] = Object.freeze(['koSweet', 'clashSweet', 'shieldAbsorb', 'voiceKo'] as const);

export type Soundset = Readonly<Record<FighterSlot, () => CueVoice>>;

/** A slot with no sound yet: never decoded, no synth stand-in, so the scheduler logs it `no-asset` and it stays silent. */
function silent(slot: string): SampleVoice {
  return Object.freeze({ url: `pending:${slot}`, syncMs: 0, fallback: null });
}

/** A slot REMOVED by a ruling (universalHit.ts REMOVED_SLOTS): no sample, no synth, ever. Distinct from `pending:` so a log reader can tell
 *  "deliberately empty" from "not delivered yet". */
function removed(slot: string): SampleVoice {
  return Object.freeze({ url: `removed:${slot}`, syncMs: 0, fallback: null });
}

const synth = (id: SynthId): (() => CueVoice) => {
  const voice: CueVoice = id;
  return () => voice;
};
const none = (slot: string): (() => CueVoice) => {
  const voice = silent(slot);
  return () => voice;
};

/** The WI-5 placeholder set (identical for every fighter; the shared and voice samples replace its entries slot by slot). */
const PLACEHOLDER_SET: Soundset = Object.freeze({
  exert: none('exert'),
  strikeWhoosh: synth('swing'),
  throwGrab: synth('swing'),
  quickWhoosh: synth('swingQuick'),
  strikeImpact: synth('strike'),
  throwSlam: synth('throw'),
  hurtMaterial: (() => {
    const voice = removed('hurtMaterial');
    return () => voice;
  })(),
  hurtVocal: none('hurtVocal'),
  koVocal: none('koVocal'),
  parry: synth('parry'),
  counterImpact: synth('counter'),
  clash: none('clash'),
  specialCharge: none('specialCharge'),
  specialRelease: synth('swing'),
  specialContact: synth('strike'),
  // WI-6b: the identity hooks the UI-side cues play (fighterCues.ts): a tile taking the highlight, the selection locking in, the local
  // fighter winning the match. Synth placeholders until WI-12 delivers each fighter's sample.
  select: synth('fighterSelect'),
  confirm: synth('fighterConfirm'),
  victory: synth('fighterVictory'),
});

/** The synth that sounds for a slot while its sample is not decoded (null: silent, as the placeholder is). */
const SLOT_FALLBACK: Readonly<Record<FighterSlot, SynthId | null>> = Object.freeze({
  exert: null,
  strikeWhoosh: 'swing',
  throwGrab: 'swing',
  quickWhoosh: 'swingQuick',
  strikeImpact: 'strike',
  throwSlam: 'throw',
  hurtMaterial: null,
  hurtVocal: null,
  koVocal: null,
  parry: 'parry',
  counterImpact: 'counter',
  clash: null,
  specialCharge: null,
  specialRelease: 'swing',
  specialContact: 'strike',
  select: 'fighterSelect',
  confirm: 'fighterConfirm',
  victory: 'fighterVictory',
});

export const GLOBAL_SOUNDS: Readonly<Record<GlobalSlot, () => CueVoice>> = Object.freeze({
  // round d (the SFX bake-off): the boomKo slot replaces the K.O. layer when it shipped and its switch is on
  koSweet: ((old: () => CueVoice) => (): CueVoice => hypeVoice('boomKo', 'ko') ?? old())(globalSelector('koSweet', 'ko') ?? synth('ko')),
  clashSweet: globalSelector('clashSweet', 'clash') ?? synth('clash'),
  shieldAbsorb: globalSelector('shieldAbsorb', 'shieldAbsorb') ?? synth('shieldAbsorb'),
  // the hype pass (Tim 2026-10-12): the shouted, hall-reverbed K.O. while that switch is on, else the old call
  voiceKo: ((old: () => CueVoice) => (): CueVoice => hypeVoice('ko') ?? old())(voiceSelector('ko') ?? none('voiceKo')),
});

/** The three slots a fighter's voice set plays (voiceMap.ts); every other slot is the shared set. */
const VOCAL_SET_SLOTS: readonly FighterSlot[] = Object.freeze(['exert', 'hurtVocal', 'koVocal'] as const);
/** One frozen `muted:` voice per slot (no sample, no synth), so a log reader can tell a mute switch from "not delivered" and from a ruling. */
const MUTED_VOICE: Readonly<Record<FighterSlot, () => CueVoice>> = Object.freeze(
  Object.fromEntries(
    FIGHTER_SLOTS.map((slot) => {
      const voice: SampleVoice = Object.freeze({ url: `muted:${slot}`, syncMs: 0, fallback: null });
      return [slot, () => voice];
    }),
  ) as Record<FighterSlot, () => CueVoice>,
);

const bound = new Map<string, Soundset>();
/** set -> the fighter it was bound for (WI-6b: each fighter binds its OWN record, so a hook can be traced to its fighter). */
const owners = new WeakMap<Soundset, string>();
/** Ids beyond this many are bound but not remembered (ids can come from the page; the cache must stay bounded). */
const BOUND_CACHE_MAX = 64;

/**
 * The frozen zero-parameter selectors of one fighter. Never throws (audio must never break the fight): an id with
 * no voice binds the shared set with silent vocal slots. WI-6b: the record is the fighter's OWN (a fresh frozen copy per id, bound once), so
 * `select` / `confirm` / `victory` and every other slot are looked up through the fighter they belong to; with the shared set the non-vocal
 * entries point at the same samples for every fighter, and the vocal ones at that fighter's voice set.
 */
export function bindSoundset(fighterId: string): Soundset {
  const hit = bound.get(fighterId);
  if (hit) return hit;
  const slots: Record<FighterSlot, () => CueVoice> = { ...PLACEHOLDER_SET };
  for (const slot of FIGHTER_SLOTS) {
    const chosen = fighterSlotSelector(fighterId, slot, SLOT_FALLBACK[slot]);
    if (chosen) slots[slot] = chosen;
    // pv13: an action muted by mutedActions.ts plays nothing at all (no sample, no synth stand-in): its set is the fighter's voice for the
    // three vocal slots, the shared set for every other slot
    const set = VOCAL_SET_SLOTS.includes(slot) ? voiceOf(fighterId) : 'shared';
    if (set && actionMuted(set, slot)) slots[slot] = MUTED_VOICE[slot];
  }
  const set: Soundset = Object.freeze(slots);
  owners.set(set, fighterId);
  if (bound.size < BOUND_CACHE_MAX) bound.set(fighterId, set);
  return set;
}

/** The fighter a bound soundset belongs to (null for a record this module did not bind). */
export function soundsetOwner(set: Soundset): string | null {
  return owners.get(set) ?? null;
}
