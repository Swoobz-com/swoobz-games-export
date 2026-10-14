// EMITTED by scripts/audio/emit-manifest.mjs from audio-src/shared-selection.json + selection.json. Do not edit by hand: re-run the generator.
// The chosen one-shot samples (preview bake-in): the shared set, the male and female voice sets, the globals and the announcer lines.
// Per slot, per variant (best first): [syncMs, durMs]. The url is derived (sampleBank.ts sampleUrl).
// Slots absent here have no chosen asset and keep their synth stand-in (or stay silent, for the voice lines).

/** One slot: its variants, best first, each [syncMs, durMs]. */
export type SampleSpec = readonly (readonly [number, number])[];

/** The shared set, for every fighter: slot key (a FighterSlot name, koFall, or special/charge|release|contact) -> variants. */
export const SHARED_SAMPLES: Readonly<Record<string, SampleSpec>> = {
  'confirm': [[0.42,397],[5.1,605],[0,507]],
  'koFall': [[0.15,963],[0.17,823],[0.38,888]],
  'parry': [[0.21,559]],
  'select': [[0.23,240],[0.23,240]],
  'special/charge': [[0.29,1356],[0.27,1000],[23.13,1395]],
  'special/release': [[180.34,623]],
  'strikeWhoosh': [[66.29,575],[131.37,603]],
  'throwGrab': [[110.25,413],[30.08,603]],
  'victory': [[5.17,1765]],
};

/** The two voice sets (the vocal slots exert, hurtVocal, koVocal). Which fighter speaks with which set: voiceMap.ts. */
export const VOICE_SET_SAMPLES: Readonly<Record<string, Readonly<Record<string, SampleSpec>>>> = {
  'male': {
  },
  'female': {
    'hurtVocal': [[0.85,454]],
  },
};

/** Global (fighter-less) slot -> variants. */
export const GLOBAL_SAMPLES: Readonly<Record<string, SampleSpec>> = {
  'bankNote': [[5.19,2205]],
  'clashSweet': [[5.06,1205],[5.04,1205]],
  'clockTick': [[16.38,389]],
  'commitChime': [[5.04,605]],
  'defeat': [[5.25,1085]],
  'fightBanner': [[5.17,1005]],
  'flawless': [[5.04,2205]],
  'koSweet': [[5.06,1485],[5.06,1485],[5.06,1485]],
  'lockIn': [[5.15,605]],
  'pickTick': [[5.08,485]],
  'roundBanner': [[5.1,1005]],
  'shieldAbsorb': [[5.02,885],[5.02,885]],
  'uiBack': [[5.08,605]],
  'uiConfirm': [[5.06,605]],
  'victory': [[5.04,2205]],
};

/** The universal hit candidates (Tim's ruling 2026-10-11): n = the number Tim picks by (1-6); src/audio/universalHit.ts names the active one.
 *  syncMs = onset (ms); peakMs = transient peak; hfPct = energy above 4 kHz; lowMidPct = 60-400 Hz; tone = the whistle screen tripped;
 *  lufsM = LUFS-M max; rank = the objective rank (scripts/audio/universal-hit.mjs); eligible = onset <= 0.5 ms, peak <= 5 ms, no tone, no clipping. */
export interface UniversalHitCandidate {
  readonly n: number;
  readonly syncMs: number;
  /** The fixed playback gain of this file in dB (hit-gain.mjs): the same on every play, never a function of how much was won. */
  readonly gainDb: number;
  readonly durMs: number;
  readonly peakMs: number;
  readonly hfPct: number;
  readonly lowMidPct: number;
  readonly tone: boolean;
  readonly decayMs: number;
  readonly lufsM: number;
  readonly rank: number;
  readonly eligible: boolean;
  readonly hint: string;
}
export const UNIVERSAL_HIT_CANDIDATES: readonly UniversalHitCandidate[] = [
  {"n":1,"syncMs":0.06,"gainDb":3.2,"durMs":480,"peakMs":0.38,"hfPct":0.02,"lowMidPct":77.92,"tone":false,"decayMs":178,"lufsM":-23.2,"rank":3,"eligible":true,"hint":"fist on padded armour"},
  {"n":2,"syncMs":0.1,"gainDb":0.3,"durMs":480,"peakMs":1.1,"hfPct":0.05,"lowMidPct":89.97,"tone":false,"decayMs":213,"lufsM":-19.4,"rank":1,"eligible":true,"hint":"dull round body blow"},
  {"n":3,"syncMs":0.17,"gainDb":1.2,"durMs":479,"peakMs":4,"hfPct":0.08,"lowMidPct":67.11,"tone":false,"decayMs":194,"lufsM":-20.9,"rank":2,"eligible":true,"hint":"heavy kick to torso"},
  {"n":4,"syncMs":0.04,"gainDb":2.7,"durMs":475,"peakMs":8.6,"hfPct":0.02,"lowMidPct":46.34,"tone":false,"decayMs":299,"lufsM":-22,"rank":6,"eligible":false,"hint":"stylised arcade thump"},
  {"n":5,"syncMs":0.08,"gainDb":1,"durMs":480,"peakMs":14.48,"hfPct":0,"lowMidPct":60.25,"tone":false,"decayMs":264,"lufsM":-18.2,"rank":4,"eligible":false,"hint":"deep soft padded hit"},
  {"n":6,"syncMs":0,"gainDb":0.2,"durMs":480,"peakMs":1.13,"hfPct":0.23,"lowMidPct":76.08,"tone":false,"decayMs":276,"lufsM":-18.5,"rank":5,"eligible":false,"hint":"shoulder slam, chest"},
];
export const UNIVERSAL_HIT_RECOMMENDED: number | null = 2;

/** Every candidate of the warm, low global set (Tim 2026-10-12): file assets/audio/globalcand/<slot>-<k>.opus. variant = the variant number it became in
 *  GLOBAL_SAMPLES (0 = not shipped). hfDb / hf2kDb = energy above 4 / 2 kHz relative to its total in dB (0 = all of it is high, -20 = dull); hfBeforeDb = the same
 *  split-at-4-kHz measure of the sound this slot played before (the sharpest of its variants), null when unknown. lufs = the loudness metric of its class.
 *  EMPTY unless emit-manifest.mjs ran with PUBLISH_CANDIDATES: a row exists only for a file the generator wrote (the unchosen candidates are not shipped). */
export interface GlobalCandidate {
  readonly slot: string;
  readonly k: number;
  readonly variant: number;
  readonly pass: boolean;
  readonly syncMs: number;
  readonly durMs: number;
  readonly hfDb: number;
  readonly hf2kDb: number;
  readonly lufs: number | null;
  readonly hfBeforeDb: number | null;
}
export const GLOBAL_CANDIDATES: readonly GlobalCandidate[] = [
];

/** Announcer line -> variants. */
export const VOICE_SAMPLES: Readonly<Record<string, SampleSpec>> = {
  'fight': [[50.33,736]],
  'finish': [[26.9,841]],
  'flawless': [[33.21,1147]],
  'ko': [[11.79,1129]],
  'round': [[21.23,846]],
  'victory': [[14.27,961]],
};

/** Every take of the later announcer lines (Tim 2026-10-12: "Finish it."), numbered k = 1..n as generated; `variant` > 0 marks the take the game plays
 *  (the best take by the objective rank, scripts/audio/select-finish.mjs), `rank` is that objective rank (1 = best). Read by the list page.
 *  EMPTY unless emit-manifest.mjs ran with PUBLISH_CANDIDATES: a row exists only for a file the generator wrote. */
export interface VoiceCandidate {
  readonly line: string;
  readonly k: number;
  readonly variant: number;
  readonly pass: boolean;
  readonly rank: number | null;
  readonly syncMs: number;
  readonly durMs: number;
  readonly lufs: number | null;
  readonly tpDb: number | null;
}
export const VOICE_CANDIDATES: readonly VoiceCandidate[] = [
];
