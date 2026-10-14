// The chosen one-shot samples as voices (preview bake-in; AUDIO-SPEC r3 §C "Loading"). Pure: no DOM, no React, no provider, no engine.
//
// What it does: turns manifest.ts (EMITTED from audio-src/shared-selection.json + selection.json) into `SampleVoice`s the scheduler already knows how to play.
// A sample voice carries the SYNTH that stands in for it (`fallback`): the scheduler plays the sample when the backend has decoded it and the
// synth when it has not, so a slot never goes silent because a fetch is late (a voice line has no synth: silent, logged `no-asset`).
// SHARED SET (Tim's ruling 2026-10-11): every fighter plays the SAME set for blows, whooshes, foley, specials, select, confirm and victory; only the
// three vocal slots (exert, hurtVocal, koVocal) differ, and only by voice: a fighter speaks with the male or the female voice set (voiceMap.ts).
// Sample choice comes from the fighter id and the slot only, never from anything the fight is worth (RG-C5): a selector takes no argument,
// and its one input is the cosmetic variant rotation (Math.random, never the same variant twice running: variants.ts).
//
// Preload (`samplePreloadFor`) is keyed by PHASE, never by gesture: boot / title fetch nothing; leaving title fetches the UI set and the
// five voice lines; character select fetches select + confirm (shared); from the wager screen on, the shared set plus both fighters' voice sets.

import type { AudioPhase } from './gameAudio';
import { MENU_PHASES } from './director';
import { GLOBAL_SAMPLES, SHARED_SAMPLES, UNIVERSAL_HIT_CANDIDATES, VOICE_SAMPLES, VOICE_SET_SAMPLES, type SampleSpec } from './manifest';
import { REMOVED_SLOTS, UNIVERSAL_HIT_ACTIVE, UNIVERSAL_HIT_SLOTS } from './universalHit';
import type { CueVoice, SampleVoice } from './scheduler';
import type { SynthId } from './synthVoices';
import { pickSampleVariant } from './variants';
import { voiceOf, type VoiceKind } from './voiceMap';
import { HYPE_SAMPLES } from './hypeManifest';
import { HYPE_ENABLED } from './hypeEnabled';
import { currentRoundCall, matchFighter } from './announcerState';

export type SampleGroup = 'shared' | VoiceKind | 'global' | 'globalcand' | 'voice' | 'voicecand' | 'universal' | 'hype';

/** The url (relative to the site base) of one variant (1-based) of a slot. `shared` is the set every fighter plays, `male` / `female` the voice
 *  sets, `global` the UI layers, `globalcand` every candidate of the global set (the list page only), `voice` the announcer lines, `universal` the universal-hit candidates (key `hit`, n = the candidate number). */
export function sampleUrl(group: SampleGroup, slotKey: string, n: number): string {
  const stem = slotKey.replace(/\//g, '-');
  if (group === 'male' || group === 'female') return `assets/audio/vox/${group}/${stem}-${n}.opus`;
  return `assets/audio/${group}/${stem}-${n}.opus`;
}

/** The sibling file a browser without Opus decoding falls back to (the backend tries it once). */
export function m4aOf(url: string): string {
  return url.replace(/\.opus$/, '.m4a');
}

/** Every variant of a slot as a voice. `fallback` is the synth that sounds while the sample is not decoded (null: silent). */
export function voicesOf(spec: SampleSpec, group: SampleGroup, slotKey: string, fallback: SynthId | null): readonly SampleVoice[] {
  return Object.freeze(spec.map(([syncMs], i) => Object.freeze({ url: sampleUrl(group, slotKey, i + 1), syncMs, fallback })));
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
 *  whoosh sample's lead), so it keeps its synth. Specials: one shared special set (charge, release, contact), the same for every fighter. */
export const FIGHTER_SAMPLE_KEY: Readonly<Record<string, string | null>> = Object.freeze({
  exert: 'exert',
  strikeWhoosh: 'strikeWhoosh',
  throwGrab: 'throwGrab',
  quickWhoosh: null,
  // Tim's ruling 2026-10-11: the four hit slots play the ONE universal hit (universalHit.ts); hurtMaterial is removed (no sample, no synth).
  strikeImpact: 'hit',
  throwSlam: 'hit',
  hurtMaterial: null,
  hurtVocal: 'hurtVocal',
  koVocal: 'koVocal',
  parry: 'parry',
  counterImpact: 'hit',
  clash: 'clash',
  specialCharge: 'special/charge',
  specialRelease: 'special/release',
  specialContact: 'hit',
  select: 'select',
  confirm: 'confirm',
  victory: 'victory',
});

/** The three vocal slots: the only ones that differ between fighters, and only by voice (male or female set). Every other slot is the shared set. */
export const VOCAL_SLOTS: ReadonlySet<string> = new Set(['exert', 'hurtVocal', 'koVocal']);

/** Where one fighter's slot sounds from: the shared set, or one voice set. */
export interface SlotSource {
  readonly group: 'shared' | VoiceKind | 'universal';
  readonly key: string;
}

/** The set and manifest key one fighter slot plays (null: none). A fighter is known by voiceMap.ts: an id it does not list binds the synth placeholders
 *  whole (no guess about who it is). For a known fighter, a vocal slot plays its voice set; every other slot is the shared set, so a fighter id cannot
 *  change what a blow sounds like. Specials play the shared special set. */
export function fighterSampleSource(fighterId: string, slot: string): SlotSource | null {
  const key = FIGHTER_SAMPLE_KEY[slot];
  const voice = voiceOf(fighterId);
  if (!key || !voice || REMOVED_SLOTS.has(slot)) return null;
  if (UNIVERSAL_HIT_SLOTS.has(slot)) return universalHitSpecs().length > 0 ? { group: 'universal', key: 'hit' } : null;
  if (VOCAL_SLOTS.has(slot)) return VOICE_SET_SAMPLES[voice]?.[key]?.length ? { group: voice, key } : null;
  return SHARED_SAMPLES[key]?.length ? { group: 'shared', key } : null;
}

// ---- the universal hit (Tim's ruling 2026-10-11) ------------------------------------------------------------------------------------------
export interface UniversalHitSpec {
  readonly n: number;
  readonly syncMs: number;
  readonly durMs: number;
  readonly gainDb: number;
}

/** The candidates that rotate as the universal hit (universalHit.ts lists their numbers; a number with no candidate is skipped, so a typo can never
 *  play a wrong file). Empty: the hit slots then keep their placeholders. */
export function universalHitSpecs(): readonly UniversalHitSpec[] {
  return UNIVERSAL_HIT_ACTIVE.flatMap((n) => UNIVERSAL_HIT_CANDIDATES.filter((c) => c.n === n));
}

/** The urls of the rotating universal hits (empty: none). */
export function universalHitUrls(): readonly string[] {
  return universalHitSpecs().map((c) => sampleUrl('universal', 'hit', c.n));
}

function specOf(src: SlotSource): SampleSpec {
  if (src.group === 'universal') return universalHitSpecs().map((c) => [c.syncMs, c.durMs] as const);
  return src.group === 'shared' ? SHARED_SAMPLES[src.key] : VOICE_SET_SAMPLES[src.group][src.key];
}

/** The selector for one fighter slot, or null when the manifest has no chosen sample for it (the caller keeps its placeholder). */
export function fighterSlotSelector(fighterId: string, slot: string, fallback: SynthId | null): (() => CueVoice) | null {
  const src = fighterSampleSource(fighterId, slot);
  if (!src) return null;
  if (src.group === 'universal') {
    // the hype pass (Tim 2026-10-12): the new hits replace the six only when their switch is on AND they passed the quality bar. Round d (the SFX
    // bake-off) first: the hitCrunch set rotates when it shipped and is on, else the round-0 hit, else the six.
    const hype = hypeSelector('hitCrunch', fallback) ?? hypeSelector('hit', fallback);
    if (hype) return hype;
    // the rotating candidates: each url carries the candidate number (not a variant index) and its own fixed gainDb; one candidate = always that one
    const specs = universalHitSpecs();
    if (specs.length === 0) return null;
    return rotating(Object.freeze(specs.map((c) => Object.freeze({ url: sampleUrl('universal', 'hit', c.n), syncMs: c.syncMs, fallback, gainDb: c.gainDb }))));
  }
  return rotating(voicesOf(specOf(src), src.group, src.key, fallback));
}

function setUrls(group: 'shared' | VoiceKind, keys: readonly string[] | null): string[] {
  const table = group === 'shared' ? SHARED_SAMPLES : VOICE_SET_SAMPLES[group] ?? {};
  const out: string[] = [];
  for (const [key, spec] of Object.entries(table)) if (!keys || keys.includes(key)) spec.forEach((_, i) => out.push(sampleUrl(group, key, i + 1)));
  return out;
}

/** Every one-shot url a fighter can play: the shared set (all slots, all variants, koFall and the specials), the rotating universal hits, and its
 *  voice set. */
export function fighterUrls(fighterId: string): readonly string[] {
  const voice = voiceOf(fighterId);
  const hits = voice ? universalHitUrls() : [];
  return [...setUrls('shared', null), ...hits, ...(voice ? setUrls(voice, null) : [])];
}

/** The select + confirm samples (the character-select screen): shared, the same for every fighter. */
export function fighterSelectUrls(_fighterId: string): readonly string[] {
  return setUrls('shared', ['select', 'confirm']);
}

// ---- global + voice slots -----------------------------------------------------------------------------------------------------------------
/** A global slot as a selector (null: no chosen sample, the caller keeps its stand-in). */
export function globalSelector(slot: string, fallback: SynthId | null): (() => CueVoice) | null {
  const spec = GLOBAL_SAMPLES[slot];
  return spec && spec.length > 0 ? rotating(voicesOf(spec, 'global', slot, fallback)) : null;
}

/** An announcer line as a selector (null: no chosen sample). Voice lines have no synth: not decoded yet means silent. */
export function voiceSelector(line: string): (() => CueVoice) | null {
  const spec = VOICE_SAMPLES[line];
  return spec && spec.length > 0 ? rotating(voicesOf(spec, 'voice', line, null)) : null;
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
  // the hype pass: the pick tick becomes the knock on wood (round c) or else the round-0 cursor move while that switch is on (the tick's synth
  // stands in until it is decoded)
  if (synth === 'pickTick') {
    const h = hypeVoice('rimKnock', 'pickTick') ?? hypeVoice('cursor', 'pickTick');
    if (h) return h;
  }
  // round c (Tim 2026-10-12, "het aftellen ... helemaal niks"): the two banners get a real taiko + brass hit instead of their tone, the SAME fixed take
  // under ROUND ONE..FINAL ROUND and FIGHT! (the slot's only shipped take; its runner-up was too single-partial, hype.mjs KEEP_ALL_PASSING), each
  // banner behind its own switch.
  // hud18 2026-10-14 (Tim: "en geluid tijdens de first roundpanels"): a NEW dry accent under ROUND N / FINAL ROUND and FIGHT! (hype slot accentBanner,
  // recorded CC0: punch + leather + a short low-passed grit + sub, energy under 300 Hz), ahead of the taiko. The same fixed take under both banners and
  // every round; the synth tone stands in until it is decoded. Plays only while hypeEnabled.ts bannerHit is on.
  if (synth === 'roundBanner' || synth === 'fightBanner') {
    const h = hypeTake('accentBanner', 0, synth);
    if (h) return h;
  }
  if (synth === 'fightBanner') {
    const h = hypeTake('taikoFight', 0, 'fightBanner');
    if (h) return h;
  }
  if (synth === 'roundBanner' && HYPE_ENABLED.taikoFightOnRound) {
    const h = hypeTake('taikoFight', 0, 'roundBanner');
    if (h) return h;
  }
  // round d (the SFX bake-off, Tim 2026-10-12): the shot-clock tick and the K.O. layer, each only when its slot shipped and its switch is on
  if (synth === 'clockTick') {
    const h = hypeVoice('tickClock', 'clockTick');
    if (h) return h;
  }
  if (synth === 'ko') {
    const h = hypeVoice('boomKo', 'ko');
    if (h) return h;
  }
  let sel = providerSelectors.get(synth);
  if (!sel) {
    const slot = PROVIDER_GLOBAL_SLOT[synth];
    sel = (slot ? globalSelector(slot, synth) : null) ?? (() => synth);
    providerSelectors.set(synth, sel);
  }
  return sel();
}

// ---- the hype pass (Tim 2026-10-12, qa-boss/AUDIO-RUN-LOG.md "hype" + "budget, quality bar") ----------------------------------------------
/** A shipped hype slot (hypeManifest.ts: it passed the quality bar) whose switch is on (hypeEnabled.ts). */
export function hypeActive(slot: string): boolean {
  const on = Object.prototype.hasOwnProperty.call(HYPE_ENABLED, slot) && (HYPE_ENABLED as Readonly<Record<string, boolean>>)[slot] === true;
  return on && (HYPE_SAMPLES[slot]?.length ?? 0) > 0;
}
const hypeSelectors = new Map<string, () => CueVoice>();
/** A rotating selector over a hype slot's shipped files (each with its fixed per-file gainDb), or null when the slot is off or not shipped. */
export function hypeSelector(slot: string, fallback: SynthId | null): (() => CueVoice) | null {
  if (!hypeActive(slot)) return null;
  const key = `${slot}|${fallback ?? ''}`;
  let sel = hypeSelectors.get(key);
  if (!sel) {
    sel = rotating(Object.freeze(HYPE_SAMPLES[slot].map((h) => Object.freeze({ url: sampleUrl('hype', slot, h.n), syncMs: h.syncMs, fallback, ...(h.gainDb ? { gainDb: h.gainDb } : {}) }))));
    hypeSelectors.set(key, sel);
  }
  return sel;
}
/** One FIXED take (0-based) of a shipped, switched-on hype slot, or null. No rotation: the same file every time. */
export function hypeTake(slot: string, index: number, fallback: SynthId | null): CueVoice | null {
  if (!hypeActive(slot)) return null;
  const h = HYPE_SAMPLES[slot][index];
  return h ? Object.freeze({ url: sampleUrl('hype', slot, h.n), syncMs: h.syncMs, fallback }) : null;
}
/** One draw of a hype slot (null when it is off or not shipped). */
export function hypeVoice(slot: string, fallback: SynthId | null = null): CueVoice | null {
  const sel = hypeSelector(slot, fallback);
  return sel ? sel() : null;
}
/** The urls of every shipped, switched-on hype file. */
export function hypeUrls(): readonly string[] {
  const out: string[] = [];
  for (const [slot, list] of Object.entries(HYPE_SAMPLES)) if (hypeActive(slot)) for (const h of list) out.push(sampleUrl('hype', slot, h.n));
  return out;
}
/** Which hype line stands in for an announcer line: the round the banner names, the winner's name, or the same call re-voiced. Null = none. */
export function hypeLineFor(line: string): string | null {
  switch (line) {
    case 'round':
      return currentRoundCall();
    case 'victory': {
      // the provider calls the victory for the LOCAL player's own win, and the local fighter is p1 of the match
      const id = matchFighter('p1');
      return id ? `wins-${id}` : null;
    }
    case 'defeat': {
      const id = matchFighter('p2');
      return id ? `wins-${id}` : null;
    }
    case 'fight':
    case 'flawless':
    case 'finish':
    case 'ko':
      return line;
    default:
      return null;
  }
}

const lineSelectors = new Map<string, () => CueVoice>();
/** The announcer line `line` as a voice (null when no sample is chosen for it): the hype line when it ships and is switched on, else the old one. */
export function announcerVoice(line: string): CueVoice | null {
  const hype = hypeLineFor(line);
  const h = hype === null ? null : hypeVoice(hype);
  if (h) return h;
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
  for (const [slot, spec] of Object.entries(GLOBAL_SAMPLES)) spec.forEach((_, i) => out.push(sampleUrl('global', slot, i + 1)));
  return out;
}

/** The urls of the announcer lines. */
export function voiceUrls(): readonly string[] {
  const out: string[] = [];
  for (const [line, spec] of Object.entries(VOICE_SAMPLES)) spec.forEach((_, i) => out.push(sampleUrl('voice', line, i + 1)));
  return out;
}

/** The one-shot samples a phase needs (pure; the bed director hands them to the backend). Title fetches nothing. */
export function samplePreloadFor(phase: AudioPhase, p1Id: string, p2Id: string | null, selectableIds: readonly string[]): readonly string[] {
  if (phase === 'title') return [];
  const out: string[] = [...globalUrls(), ...voiceUrls(), ...hypeUrls()];
  if (phase === 'charSelect') for (const id of selectableIds) out.push(...fighterSelectUrls(id));
  if (!MENU_PHASES.includes(phase) && phase !== 'campaignMap' && phase !== 'charSelect') {
    out.push(...fighterUrls(p1Id));
    if (p2Id !== null) out.push(...fighterUrls(p2Id));
  }
  return [...new Set(out)]; // both fighters share the one set: each url once
}
