// The chosen one-shot samples as voices (preview bake-in; AUDIO-SPEC r3 §C "Loading"). Pure: no DOM, no React, no provider, no engine.
//
// What it does: turns manifest.ts (EMITTED from audio-src/selection.json) into `SampleVoice`s the scheduler already knows how to play.
// A sample voice carries the SYNTH that stands in for it (`fallback`): the scheduler plays the sample when the backend has decoded it and the
// synth when it has not, so a slot never goes silent because a fetch is late (a voice line has no synth: silent, logged `no-asset`).
// Sample choice comes from the fighter id and the slot only, never from anything the fight is worth (RG-C5): a selector takes no argument,
// and its one input is the cosmetic variant rotation (Math.random, never the same variant twice running: variants.ts).
//
// Preload (`samplePreloadFor`) is keyed by PHASE, never by gesture: boot / title fetch nothing; leaving title fetches the UI set and the
// five voice lines; character select fetches select + confirm for the selectable fighters; from the wager screen on, both fighters' sets.

import type { AudioPhase } from './gameAudio';
import { MENU_PHASES } from './director';
import { FIGHTER_SAMPLES, GLOBAL_SAMPLES, VOICE_SAMPLES, type SampleSpec } from './manifest';
import type { CueVoice, SampleVoice } from './scheduler';
import type { SynthId } from './synthVoices';
import { pickSampleVariant } from './variants';

export type SampleGroup = 'sfx' | 'global' | 'voice';

/** The url (relative to the site base) of one variant (1-based) of a slot. `owner` is the fighter id for `sfx`, ignored otherwise. */
export function sampleUrl(group: SampleGroup, owner: string | null, slotKey: string, n: number): string {
  const stem = slotKey.replace(/\//g, '-');
  return group === 'sfx' ? `assets/audio/sfx/${owner}/${stem}-${n}.opus` : `assets/audio/${group}/${stem}-${n}.opus`;
}

/** The sibling file a browser without Opus decoding falls back to (the backend tries it once). */
export function m4aOf(url: string): string {
  return url.replace(/\.opus$/, '.m4a');
}

/** Every variant of a slot as a voice. `fallback` is the synth that sounds while the sample is not decoded (null: silent). */
export function voicesOf(spec: SampleSpec, group: SampleGroup, owner: string | null, slotKey: string, fallback: SynthId | null): readonly SampleVoice[] {
  return Object.freeze(spec.map(([syncMs], i) => Object.freeze({ url: sampleUrl(group, owner, slotKey, i + 1), syncMs, fallback })));
}

/** A zero-parameter selector over variants: never the same one twice running. One variant: always that one, no draw. */
export function rotating(voices: readonly SampleVoice[]): () => CueVoice {
  let last: number | null = null;
  return () => {
    const i = pickSampleVariant(voices.length, last);
    last = i;
    return voices[i];
  };
}

// ---- fighter slots ------------------------------------------------------------------------------------------------------------------------
/** FighterSlot name -> its key in the manifest (selection.json). `quickWhoosh` has no sample of its own (its job is a flick shorter than any
 *  whoosh sample's lead), so it keeps its synth. Specials: the first take only in a match (the cues carry no take; b and c are in the preview). */
export const FIGHTER_SAMPLE_KEY: Readonly<Record<string, string | null>> = Object.freeze({
  exert: 'exert',
  strikeWhoosh: 'strikeWhoosh',
  throwGrab: 'throwGrab',
  quickWhoosh: null,
  strikeImpact: 'strikeImpact',
  throwSlam: 'throwSlam',
  hurtMaterial: 'hurtMaterial',
  hurtVocal: 'hurtVocal',
  koVocal: 'koVocal',
  parry: 'parry',
  counterImpact: 'counterImpact',
  clash: 'clash',
  specialCharge: 'special/charge',
  specialRelease: 'special/release',
  specialContact: 'special/contact',
  select: 'select',
  confirm: 'confirm',
  victory: 'victory',
});

/** The special takes in the order a match falls back through them: the cues name no take, so a fighter plays its FIRST take that has samples
 *  (oni-tetsubo has no first special: its takes are b and c, so b plays). */
export const SPECIAL_TAKES: readonly string[] = Object.freeze(['special', 'special-b', 'special-c']);

/** The manifest key one fighter slot plays for one fighter (null: none). Special slots resolve to that fighter's first take that has the phase. */
export function fighterSampleKey(fighterId: string, slot: string): string | null {
  const key = FIGHTER_SAMPLE_KEY[slot];
  if (!key || !key.startsWith('special/')) return key ?? null;
  const phase = key.slice('special/'.length);
  for (const take of SPECIAL_TAKES) if (FIGHTER_SAMPLES[fighterId]?.[`${take}/${phase}`]?.length) return `${take}/${phase}`;
  return null;
}

/** The selector for one fighter slot, or null when the manifest has no chosen sample for it (the caller keeps its placeholder). */
export function fighterSlotSelector(fighterId: string, slot: string, fallback: SynthId | null): (() => CueVoice) | null {
  const key = fighterSampleKey(fighterId, slot);
  if (!key) return null;
  const spec = FIGHTER_SAMPLES[fighterId]?.[key];
  if (!spec || spec.length === 0) return null;
  return rotating(voicesOf(spec, 'sfx', fighterId, key, fallback));
}

/** Every sample url of one fighter (all slots, all variants, all three special takes, koFall). */
export function fighterUrls(fighterId: string): readonly string[] {
  const out: string[] = [];
  for (const [key, spec] of Object.entries(FIGHTER_SAMPLES[fighterId] ?? {})) spec.forEach((_, i) => out.push(sampleUrl('sfx', fighterId, key, i + 1)));
  return out;
}

/** One fighter's select + confirm samples (the character-select screen). */
export function fighterSelectUrls(fighterId: string): readonly string[] {
  const out: string[] = [];
  for (const key of ['select', 'confirm']) FIGHTER_SAMPLES[fighterId]?.[key]?.forEach((_, i) => out.push(sampleUrl('sfx', fighterId, key, i + 1)));
  return out;
}

// ---- global + voice slots -----------------------------------------------------------------------------------------------------------------
/** A global slot as a selector (null: no chosen sample, the caller keeps its stand-in). */
export function globalSelector(slot: string, fallback: SynthId | null): (() => CueVoice) | null {
  const spec = GLOBAL_SAMPLES[slot];
  return spec && spec.length > 0 ? rotating(voicesOf(spec, 'global', null, slot, fallback)) : null;
}

/** An announcer line as a selector (null: no chosen sample). Voice lines have no synth: not decoded yet means silent. */
export function voiceSelector(line: string): (() => CueVoice) | null {
  const spec = VOICE_SAMPLES[line];
  return spec && spec.length > 0 ? rotating(voicesOf(spec, 'voice', null, line, null)) : null;
}

/** The provider facade's synth cues -> the global slot whose sample replaces them. Anything else (strike, throw, parry, counter, swing...)
 *  keeps its synth: those are the old provider hits, the exchange conductor plays the fighter samples. */
export const PROVIDER_GLOBAL_SLOT: Readonly<Partial<Record<SynthId, string>>> = Object.freeze({
  pickTick: 'pickTick',
  lockIn: 'lockIn',
  clockTick: 'clockTick',
  roundBanner: 'roundBanner',
  fightBanner: 'fightBanner',
  flawless: 'flawless',
  victory: 'victory',
  defeat: 'defeat',
  commitChime: 'commitChime',
  bankNote: 'bankNote',
  ko: 'koSweet',
  clash: 'clashSweet',
});

const providerSelectors = new Map<SynthId, () => CueVoice>();
/** What a provider cue sounds: the chosen global sample (the synth while it is not decoded), or the synth itself where no sample is chosen. */
export function providerVoice(synth: SynthId): CueVoice {
  let sel = providerSelectors.get(synth);
  if (!sel) {
    const slot = PROVIDER_GLOBAL_SLOT[synth];
    sel = (slot ? globalSelector(slot, synth) : null) ?? (() => synth);
    providerSelectors.set(synth, sel);
  }
  return sel();
}

const lineSelectors = new Map<string, () => CueVoice>();
/** The announcer line `line` as a voice (null when no sample is chosen for it). */
export function announcerVoice(line: string): CueVoice | null {
  let sel = lineSelectors.get(line);
  if (!sel) {
    sel = voiceSelector(line) ?? (() => null as unknown as CueVoice);
    lineSelectors.set(line, sel);
  }
  return sel() ?? null;
}

/** The urls of the UI set (every global slot, every variant). */
export function globalUrls(): readonly string[] {
  const out: string[] = [];
  for (const [slot, spec] of Object.entries(GLOBAL_SAMPLES)) spec.forEach((_, i) => out.push(sampleUrl('global', null, slot, i + 1)));
  return out;
}

/** The urls of the announcer lines. */
export function voiceUrls(): readonly string[] {
  const out: string[] = [];
  for (const [line, spec] of Object.entries(VOICE_SAMPLES)) spec.forEach((_, i) => out.push(sampleUrl('voice', null, line, i + 1)));
  return out;
}

/** The one-shot samples a phase needs (pure; the bed director hands them to the backend). Title fetches nothing. */
export function samplePreloadFor(phase: AudioPhase, p1Id: string, p2Id: string | null, selectableIds: readonly string[]): readonly string[] {
  if (phase === 'title') return [];
  const out: string[] = [...globalUrls(), ...voiceUrls()];
  if (phase === 'charSelect') for (const id of selectableIds) out.push(...fighterSelectUrls(id));
  if (!MENU_PHASES.includes(phase) && phase !== 'campaignMap' && phase !== 'charSelect') {
    out.push(...fighterUrls(p1Id));
    if (p2Id !== null) out.push(...fighterUrls(p2Id));
  }
  return out;
}
