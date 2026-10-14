// EMITTED by scripts/audio/emit-manifest.mjs from audio-src/selection.json. Do not edit by hand: re-run the generator.
// The bed-loop tables: the CHOSEN music and ambience (preview bake-in). bpm / bars / loop region come from the generation metadata (post-loop.mjs
// cut every music body to whole bars and crossfaded its seam, so the loop region is the whole file: [0, bars * beatsPerBar * 60 / bpm)).
// `samples` is the exact decoded length at the file's own rate. Scenes with no chosen asset have no row: `map` plays the menu cue
// (director.ts musicLoopFor) and `arena:moat` plays no music (ambience only).

/** The OLD placeholder music marked every beat with a 3000 Hz click (scripts/qa-audio-director.mjs, debug/bedTap.ts); kept so those tools still import. */
export const PLACEHOLDER_CLICK = Object.freeze({ hz: 3000, offsetS: 0.04 });

export type LoopStatus = 'placeholder' | 'pilot' | 'final';
export const LOOP_STATUS: LoopStatus = 'pilot';

/** One bed loop. Music rows carry their tempo grid; ambience rows run on their own loop clock (bpm / beatsPerBar null). */
export interface LoopRef {
  readonly url: string;
  readonly samples: number;
  readonly sampleRate: number;
  readonly bpm: number | null;
  readonly beatsPerBar: number | null;
  readonly loopStartS: number;
  readonly loopEndS: number;
  readonly lufsI: number;
  readonly tpDb: number;
  readonly bytes: number;
}

/** Music loops by scene id (menu, select, arena:<arenaId>). A missing `map` falls back to `menu` (director.ts); a missing arena has no music. */
export const MUSIC_LOOPS: Readonly<Record<string, LoopRef>> = Object.freeze({
  'menu': { url: 'assets/audio/music/menu.opus', samples: 1920000, sampleRate: 48000, bpm: 96, beatsPerBar: 4, loopStartS: 0, loopEndS: 40, lufsI: -24.01, tpDb: -6.9, bytes: 265526 },
  'select': { url: 'assets/audio/music/select.opus', samples: 1960851, sampleRate: 48000, bpm: 94, beatsPerBar: 4, loopStartS: 0, loopEndS: 40.8510625, lufsI: -24.01, tpDb: -6.4, bytes: 278538 },
  'arena:bamboo': { url: 'assets/audio/music/arena-bamboo.opus', samples: 4608000, sampleRate: 48000, bpm: 160, beatsPerBar: 4, loopStartS: 0, loopEndS: 96, lufsI: -24, tpDb: -11.8, bytes: 577022 },
  'arena:docks': { url: 'assets/audio/music/arena-docks.opus', samples: 4608000, sampleRate: 48000, bpm: 160, beatsPerBar: 4, loopStartS: 0, loopEndS: 96, lufsI: -24, tpDb: -11.8, bytes: 577022 },
  'arena:gorge': { url: 'assets/audio/music/arena-gorge.opus', samples: 4608000, sampleRate: 48000, bpm: 160, beatsPerBar: 4, loopStartS: 0, loopEndS: 96, lufsI: -24, tpDb: -12.2, bytes: 596712 },
  'arena:kawa': { url: 'assets/audio/music/arena-kawa.opus', samples: 4608000, sampleRate: 48000, bpm: 160, beatsPerBar: 4, loopStartS: 0, loopEndS: 96, lufsI: -24, tpDb: -11.8, bytes: 577022 },
  'arena:pagoda': { url: 'assets/audio/music/arena-pagoda.opus', samples: 4608000, sampleRate: 48000, bpm: 160, beatsPerBar: 4, loopStartS: 0, loopEndS: 96, lufsI: -24, tpDb: -12, bytes: 587659 },
  'arena:sanctum': { url: 'assets/audio/music/arena-sanctum.opus', samples: 4608000, sampleRate: 48000, bpm: 160, beatsPerBar: 4, loopStartS: 0, loopEndS: 96, lufsI: -24, tpDb: -12.2, bytes: 596712 },
  'arena:shrine': { url: 'assets/audio/music/arena-shrine.opus', samples: 4608000, sampleRate: 48000, bpm: 160, beatsPerBar: 4, loopStartS: 0, loopEndS: 96, lufsI: -24, tpDb: -12.2, bytes: 596712 },
  'arena:snowfang': { url: 'assets/audio/music/arena-snowfang.opus', samples: 4608000, sampleRate: 48000, bpm: 160, beatsPerBar: 4, loopStartS: 0, loopEndS: 96, lufsI: -24, tpDb: -12, bytes: 587659 },
  'arena:torii': { url: 'assets/audio/music/arena-torii.opus', samples: 4608000, sampleRate: 48000, bpm: 160, beatsPerBar: 4, loopStartS: 0, loopEndS: 96, lufsI: -24, tpDb: -12, bytes: 587659 },
});

/** Ambience loops by bed id (map, arena:<arenaId>). */
export const AMBIENCE_LOOPS: Readonly<Record<string, LoopRef>> = Object.freeze({
  'map': { url: 'assets/audio/ambience/map.opus', samples: 840147, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0, loopEndS: 17.5030625, lufsI: -32, tpDb: -10.2, bytes: 65329 },
  'arena:bamboo': { url: 'assets/audio/ambience/arena-bamboo.opus', samples: 840161, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0, loopEndS: 17.503354166666668, lufsI: -32, tpDb: -12.6, bytes: 64631 },
  'arena:docks': { url: 'assets/audio/ambience/arena-docks.opus', samples: 864727, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0, loopEndS: 18.01514583333333, lufsI: -32, tpDb: -9.4, bytes: 64153 },
  'arena:gorge': { url: 'assets/audio/ambience/arena-gorge.opus', samples: 840194, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0, loopEndS: 17.504041666666666, lufsI: -32, tpDb: -10, bytes: 63238 },
  'arena:kawa': { url: 'assets/audio/ambience/arena-kawa.opus', samples: 840171, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0, loopEndS: 17.5035625, lufsI: -32, tpDb: -14.8, bytes: 62656 },
  'arena:moat': { url: 'assets/audio/ambience/arena-moat.opus', samples: 840172, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0, loopEndS: 17.503583333333335, lufsI: -32, tpDb: -14.5, bytes: 64762 },
  'arena:pagoda': { url: 'assets/audio/ambience/arena-pagoda.opus', samples: 840150, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0, loopEndS: 17.503125, lufsI: -32, tpDb: -8.8, bytes: 63302 },
  'arena:sanctum': { url: 'assets/audio/ambience/arena-sanctum.opus', samples: 864702, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0, loopEndS: 18.014625, lufsI: -32, tpDb: -14, bytes: 66062 },
  'arena:shrine': { url: 'assets/audio/ambience/arena-shrine.opus', samples: 840144, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0, loopEndS: 17.503, lufsI: -32, tpDb: -9.7, bytes: 63742 },
  'arena:snowfang': { url: 'assets/audio/ambience/arena-snowfang.opus', samples: 840211, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0, loopEndS: 17.504395833333334, lufsI: -32, tpDb: -10.6, bytes: 63934 },
  'arena:torii': { url: 'assets/audio/ambience/arena-torii.opus', samples: 864677, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0, loopEndS: 18.014104166666666, lufsI: -32, tpDb: -10.3, bytes: 64364 },
});
