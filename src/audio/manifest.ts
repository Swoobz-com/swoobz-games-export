// EMITTED by scripts/audio/emit-manifest.mjs from audio-src/shared-selection.json + selection.json. Do not edit by hand: re-run the generator.
// The chosen one-shot samples (preview bake-in): the shared set, the male and female voice sets, the globals and the announcer lines.
// Per slot, per variant (best first): [syncMs, durMs]. The url is derived (sampleBank.ts sampleUrl).
// Slots absent here have no chosen asset and keep their synth stand-in (or stay silent, for the voice lines).

/** One slot: its variants, best first, each [syncMs, durMs]. */
export type SampleSpec = readonly (readonly [number, number])[];

/** The shared set, for every fighter: slot key (a FighterSlot name, koFall, or special/charge|release|contact) -> variants. */
export const SHARED_SAMPLES: Readonly<Record<string, SampleSpec>> = {
  'clash': [[5.38,1205],[5.13,1205],[5.08,1205]],
  'confirm': [[5.08,605],[5.1,605],[5.08,605]],
  'koFall': [[5.1,1485],[5.23,1485],[5.23,1005]],
  'parry': [[5.17,885]],
  'select': [[5.1,605],[5.19,605]],
  'special/charge': [[5.33,1205],[7.79,854],[18.48,1098]],
  'special/release': [[415.69,805],[169.46,805]],
  'strikeWhoosh': [[403.25,805],[43.38,805]],
  'throwGrab': [[180.92,805],[103.17,805]],
  'victory': [[5.17,1765]],
};

/** The two voice sets (the vocal slots exert, hurtVocal, koVocal). Which fighter speaks with which set: voiceMap.ts. */
export const VOICE_SET_SAMPLES: Readonly<Record<string, Readonly<Record<string, SampleSpec>>>> = {
  'male': {
    'exert': [[5.21,685],[5.27,685],[5.13,685]],
    'hurtVocal': [[5.06,805],[5.08,805],[5.23,805]],
    'koVocal': [[5.17,1485],[5.29,1485],[5.06,1485]],
  },
  'female': {
    'exert': [[5.35,685],[5.06,685],[5.04,685]],
    'hurtVocal': [[5.06,805],[5.38,805],[113.83,804]],
    'koVocal': [[5.13,1485],[5.6,1485],[5.17,1485]],
  },
};

/** Global (fighter-less) slot -> variants. */
export const GLOBAL_SAMPLES: Readonly<Record<string, SampleSpec>> = {
  'bankNote': [[5.08,2205]],
  'clashSweet': [[5.08,1205],[5.08,1205]],
  'clockTick': [[5.46,485]],
  'commitChime': [[5.13,605]],
  'defeat': [[5.04,1005]],
  'fightBanner': [[5.08,1005]],
  'flawless': [[5.15,2205]],
  'koSweet': [[5.04,1485],[5.44,1485],[5.08,1485]],
  'lockIn': [[10.88,389]],
  'pickTick': [[5.13,485]],
  'roundBanner': [[5.04,1005]],
  'shieldAbsorb': [[5.02,885],[5.54,885],[5.04,885]],
  'uiBack': [[5.13,605]],
  'uiConfirm': [[5.04,605]],
  'victory': [[5.08,2205]],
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

/** Announcer line -> variants. */
export const VOICE_SAMPLES: Readonly<Record<string, SampleSpec>> = {
  'fight': [[50.33,736]],
  'flawless': [[33.21,1147]],
  'ko': [[11.79,1129]],
  'round': [[21.23,846]],
  'victory': [[14.27,961]],
};
