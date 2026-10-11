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
  'counterImpact': [[5.42,1205],[5.13,1205],[5.19,1205]],
  'hurtMaterial': [[5.13,805],[5.19,805],[5.08,805]],
  'koFall': [[5.1,1485],[5.23,1485],[5.23,1005]],
  'parry': [[5.17,885],[5.54,651],[5.04,885]],
  'select': [[5.1,605],[5.19,605],[94.06,491]],
  'special/charge': [[5.33,1205],[7.79,854],[18.48,1098]],
  'special/contact': [[5.23,1285],[5.15,1285],[5.17,1285]],
  'special/release': [[415.69,805],[169.46,805],[101.88,805]],
  'strikeImpact': [[5.15,1205],[5.21,1205],[5.04,1205]],
  'strikeWhoosh': [[403.25,805],[43.38,805],[328.77,805]],
  'throwGrab': [[180.92,805],[103.17,805],[79.31,805]],
  'throwSlam': [[5.08,1005],[5.02,1485],[5.02,1485]],
  'victory': [[6.75,1765],[5.08,1765],[5.17,1765]],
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
  'clashSweet': [[5.08,1205],[5.06,1205],[5.08,1205]],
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

/** Announcer line -> variants. */
export const VOICE_SAMPLES: Readonly<Record<string, SampleSpec>> = {
  'fight': [[50.33,736]],
  'flawless': [[33.21,1147]],
  'ko': [[11.79,1129]],
  'round': [[21.23,846]],
  'victory': [[14.27,961]],
};
