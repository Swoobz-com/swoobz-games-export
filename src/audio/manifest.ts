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
 *  split-at-4-kHz measure of the sound this slot played before (the sharpest of its variants), null when unknown. lufs = the loudness metric of its class. */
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
  {"slot":"pickTick","k":1,"variant":0,"pass":false,"syncMs":14.29,"durMs":485,"hfDb":-19.2,"hf2kDb":-9.6,"lufs":-24,"hfBeforeDb":-21},
  {"slot":"pickTick","k":2,"variant":0,"pass":true,"syncMs":5.27,"durMs":485,"hfDb":-23,"hf2kDb":-12.3,"lufs":-23.9,"hfBeforeDb":-21},
  {"slot":"pickTick","k":3,"variant":1,"pass":true,"syncMs":5.08,"durMs":485,"hfDb":-32,"hf2kDb":-24.3,"lufs":-23.9,"hfBeforeDb":-21},
  {"slot":"lockIn","k":1,"variant":0,"pass":true,"syncMs":7.44,"durMs":356,"hfDb":-7.5,"hf2kDb":-3.9,"lufs":-22.5,"hfBeforeDb":-5.3},
  {"slot":"lockIn","k":2,"variant":0,"pass":true,"syncMs":5.19,"durMs":605,"hfDb":-8.8,"hf2kDb":-5.6,"lufs":-24,"hfBeforeDb":-5.3},
  {"slot":"lockIn","k":3,"variant":1,"pass":true,"syncMs":5.15,"durMs":605,"hfDb":-10.5,"hf2kDb":-6.4,"lufs":-22.7,"hfBeforeDb":-5.3},
  {"slot":"clockTick","k":1,"variant":0,"pass":true,"syncMs":5.08,"durMs":485,"hfDb":-0.7,"hf2kDb":-0.2,"lufs":-24,"hfBeforeDb":-8.2},
  {"slot":"clockTick","k":2,"variant":1,"pass":true,"syncMs":16.38,"durMs":389,"hfDb":-7.2,"hf2kDb":-4.9,"lufs":-24,"hfBeforeDb":-8.2},
  {"slot":"clockTick","k":3,"variant":0,"pass":false,"syncMs":11.9,"durMs":485,"hfDb":-15.5,"hf2kDb":-5.7,"lufs":-24.4,"hfBeforeDb":-8.2},
  {"slot":"roundBanner","k":1,"variant":1,"pass":true,"syncMs":5.1,"durMs":1005,"hfDb":-29,"hf2kDb":-17.6,"lufs":-17.4,"hfBeforeDb":-38.8},
  {"slot":"roundBanner","k":2,"variant":0,"pass":false,"syncMs":5.23,"durMs":1005,"hfDb":-30.9,"hf2kDb":-19.5,"lufs":-16,"hfBeforeDb":-38.8},
  {"slot":"roundBanner","k":3,"variant":0,"pass":false,"syncMs":5.06,"durMs":1005,"hfDb":-28.8,"hf2kDb":-17.8,"lufs":-16,"hfBeforeDb":-38.8},
  {"slot":"fightBanner","k":1,"variant":1,"pass":true,"syncMs":5.17,"durMs":1005,"hfDb":-38.6,"hf2kDb":-26.8,"lufs":-16.8,"hfBeforeDb":-5.4},
  {"slot":"fightBanner","k":2,"variant":0,"pass":true,"syncMs":5.1,"durMs":706,"hfDb":-29.4,"hf2kDb":-18.3,"lufs":-18,"hfBeforeDb":-5.4},
  {"slot":"fightBanner","k":3,"variant":0,"pass":true,"syncMs":5.04,"durMs":1005,"hfDb":-37.2,"hf2kDb":-25.9,"lufs":-19.1,"hfBeforeDb":-5.4},
  {"slot":"flawless","k":1,"variant":0,"pass":true,"syncMs":5.1,"durMs":2205,"hfDb":-49.1,"hf2kDb":-40.2,"lufs":-16,"hfBeforeDb":-3.4},
  {"slot":"flawless","k":2,"variant":0,"pass":true,"syncMs":5.02,"durMs":2205,"hfDb":-40.1,"hf2kDb":-29.7,"lufs":-16,"hfBeforeDb":-3.4},
  {"slot":"flawless","k":3,"variant":1,"pass":true,"syncMs":5.04,"durMs":2205,"hfDb":-52.6,"hf2kDb":-41.7,"lufs":-16,"hfBeforeDb":-3.4},
  {"slot":"victory","k":1,"variant":0,"pass":true,"syncMs":5.06,"durMs":2205,"hfDb":-32.4,"hf2kDb":-21.8,"lufs":-15.9,"hfBeforeDb":-22.8},
  {"slot":"victory","k":2,"variant":1,"pass":true,"syncMs":5.04,"durMs":2205,"hfDb":-43.7,"hf2kDb":-32.4,"lufs":-16,"hfBeforeDb":-22.8},
  {"slot":"victory","k":3,"variant":0,"pass":true,"syncMs":5.15,"durMs":2205,"hfDb":-34.4,"hf2kDb":-23.5,"lufs":-16.2,"hfBeforeDb":-22.8},
  {"slot":"defeat","k":1,"variant":0,"pass":true,"syncMs":5.06,"durMs":1085,"hfDb":-58.7,"hf2kDb":-49.6,"lufs":-16.2,"hfBeforeDb":-55.8},
  {"slot":"defeat","k":2,"variant":0,"pass":true,"syncMs":5.08,"durMs":1085,"hfDb":-57.3,"hf2kDb":-47.7,"lufs":-16.7,"hfBeforeDb":-55.8},
  {"slot":"defeat","k":3,"variant":1,"pass":true,"syncMs":5.25,"durMs":1085,"hfDb":-59.8,"hf2kDb":-49.8,"lufs":-16.4,"hfBeforeDb":-55.8},
  {"slot":"commitChime","k":1,"variant":0,"pass":false,"syncMs":11.08,"durMs":406,"hfDb":-28.6,"hf2kDb":-18.6,"lufs":-24.3,"hfBeforeDb":-2.6},
  {"slot":"commitChime","k":2,"variant":0,"pass":false,"syncMs":5.46,"durMs":475,"hfDb":-27.2,"hf2kDb":-18,"lufs":-26.9,"hfBeforeDb":-2.6},
  {"slot":"commitChime","k":3,"variant":1,"pass":true,"syncMs":5.04,"durMs":605,"hfDb":-20.9,"hf2kDb":-10.4,"lufs":-23.2,"hfBeforeDb":-2.6},
  {"slot":"bankNote","k":1,"variant":0,"pass":true,"syncMs":5.04,"durMs":2205,"hfDb":-25.2,"hf2kDb":-14.9,"lufs":-16.7,"hfBeforeDb":-9.6},
  {"slot":"bankNote","k":2,"variant":0,"pass":true,"syncMs":5.58,"durMs":2205,"hfDb":-35.3,"hf2kDb":-24.7,"lufs":-15.9,"hfBeforeDb":-9.6},
  {"slot":"bankNote","k":3,"variant":1,"pass":true,"syncMs":5.19,"durMs":2205,"hfDb":-43.4,"hf2kDb":-32.3,"lufs":-16,"hfBeforeDb":-9.6},
  {"slot":"uiConfirm","k":1,"variant":1,"pass":true,"syncMs":5.06,"durMs":605,"hfDb":-22.7,"hf2kDb":-10.8,"lufs":-18,"hfBeforeDb":-18.1},
  {"slot":"uiConfirm","k":2,"variant":0,"pass":false,"syncMs":52.21,"durMs":605,"hfDb":-16.9,"hf2kDb":-6.5,"lufs":-20.3,"hfBeforeDb":-18.1},
  {"slot":"uiConfirm","k":3,"variant":0,"pass":true,"syncMs":5.13,"durMs":605,"hfDb":-16,"hf2kDb":-7.6,"lufs":-20.8,"hfBeforeDb":-18.1},
  {"slot":"uiBack","k":1,"variant":0,"pass":true,"syncMs":5.17,"durMs":605,"hfDb":-18.4,"hf2kDb":-7.8,"lufs":-22.3,"hfBeforeDb":-16.5},
  {"slot":"uiBack","k":2,"variant":1,"pass":true,"syncMs":5.08,"durMs":605,"hfDb":-39.6,"hf2kDb":-28,"lufs":-21.2,"hfBeforeDb":-16.5},
  {"slot":"uiBack","k":3,"variant":0,"pass":true,"syncMs":5.04,"durMs":605,"hfDb":-22.1,"hf2kDb":-10.8,"lufs":-18.2,"hfBeforeDb":-16.5},
  {"slot":"koSweet","k":1,"variant":1,"pass":true,"syncMs":5.06,"durMs":1485,"hfDb":-60.4,"hf2kDb":-53.4,"lufs":-11.9,"hfBeforeDb":-59.2},
  {"slot":"koSweet","k":2,"variant":2,"pass":true,"syncMs":5.06,"durMs":1485,"hfDb":-59.5,"hf2kDb":-53,"lufs":-13.9,"hfBeforeDb":-59.2},
  {"slot":"koSweet","k":3,"variant":3,"pass":true,"syncMs":5.06,"durMs":1485,"hfDb":-58.4,"hf2kDb":-53.3,"lufs":-12,"hfBeforeDb":-59.2},
  {"slot":"clashSweet","k":1,"variant":0,"pass":false,"syncMs":5.19,"durMs":1205,"hfDb":-31.9,"hf2kDb":-22.9,"lufs":-18.6,"hfBeforeDb":-2.3},
  {"slot":"clashSweet","k":2,"variant":1,"pass":true,"syncMs":5.06,"durMs":1205,"hfDb":-44.2,"hf2kDb":-34.2,"lufs":-16.4,"hfBeforeDb":-2.3},
  {"slot":"clashSweet","k":3,"variant":2,"pass":true,"syncMs":5.04,"durMs":1205,"hfDb":-38.9,"hf2kDb":-29.2,"lufs":-16,"hfBeforeDb":-2.3},
  {"slot":"shieldAbsorb","k":1,"variant":0,"pass":false,"syncMs":5.15,"durMs":885,"hfDb":-24.8,"hf2kDb":-17.8,"lufs":-21.4,"hfBeforeDb":-27.9},
  {"slot":"shieldAbsorb","k":2,"variant":2,"pass":true,"syncMs":5.02,"durMs":885,"hfDb":-42.4,"hf2kDb":-31.6,"lufs":-15.3,"hfBeforeDb":-27.9},
  {"slot":"shieldAbsorb","k":3,"variant":1,"pass":true,"syncMs":5.02,"durMs":885,"hfDb":-51.2,"hf2kDb":-42.1,"lufs":-17.8,"hfBeforeDb":-27.9},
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
 *  (the best take by the objective rank, scripts/audio/select-finish.mjs), `rank` is that objective rank (1 = best). Read by the list page. */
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
  {"line":"finish","k":1,"variant":0,"pass":true,"rank":3,"syncMs":66.08,"durMs":906,"lufs":-16.6,"tpDb":-3.1},
  {"line":"finish","k":2,"variant":0,"pass":true,"rank":2,"syncMs":21.65,"durMs":904,"lufs":-16.2,"tpDb":-3.1},
  {"line":"finish","k":3,"variant":1,"pass":true,"rank":1,"syncMs":26.9,"durMs":841,"lufs":-16.1,"tpDb":-3.1},
];
