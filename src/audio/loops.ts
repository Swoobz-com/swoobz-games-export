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
  'menu': { url: 'assets/audio/music/menu.opus', samples: 1920000, sampleRate: 48000, bpm: 96, beatsPerBar: 4, loopStartS: 0, loopEndS: 40, lufsI: -24, tpDb: -6.3, bytes: 268005 },
  'select': { url: 'assets/audio/music/select.opus', samples: 1960851, sampleRate: 48000, bpm: 94, beatsPerBar: 4, loopStartS: 0, loopEndS: 40.8510625, lufsI: -24, tpDb: -5.6, bytes: 279270 },
  'arena:bamboo': { url: 'assets/audio/music/arena-bamboo.opus', samples: 1880816, sampleRate: 48000, bpm: 98, beatsPerBar: 4, loopStartS: 0, loopEndS: 39.18366666666667, lufsI: -24, tpDb: -9.7, bytes: 271341 },
  'arena:docks': { url: 'assets/audio/music/arena-docks.opus', samples: 2304000, sampleRate: 48000, bpm: 100, beatsPerBar: 4, loopStartS: 0, loopEndS: 48, lufsI: -24, tpDb: -8.6, bytes: 327914 },
  'arena:gorge': { url: 'assets/audio/music/arena-gorge.opus', samples: 2214758, sampleRate: 48000, bpm: 104, beatsPerBar: 4, loopStartS: 0, loopEndS: 46.140791666666665, lufsI: -24, tpDb: -7.1, bytes: 256731 },
  'arena:kawa': { url: 'assets/audio/music/arena-kawa.opus', samples: 2258824, sampleRate: 48000, bpm: 102, beatsPerBar: 4, loopStartS: 0, loopEndS: 47.05883333333333, lufsI: -24, tpDb: -5.8, bytes: 312863 },
  'arena:pagoda': { url: 'assets/audio/music/arena-pagoda.opus', samples: 2133333, sampleRate: 48000, bpm: 108, beatsPerBar: 4, loopStartS: 0, loopEndS: 44.4444375, lufsI: -24, tpDb: -10.5, bytes: 304264 },
  'arena:sanctum': { url: 'assets/audio/music/arena-sanctum.opus', samples: 2304000, sampleRate: 48000, bpm: 100, beatsPerBar: 4, loopStartS: 0, loopEndS: 48, lufsI: -24, tpDb: -9.7, bytes: 261910 },
  'arena:shrine': { url: 'assets/audio/music/arena-shrine.opus', samples: 1960851, sampleRate: 48000, bpm: 94, beatsPerBar: 4, loopStartS: 0, loopEndS: 40.8510625, lufsI: -24, tpDb: -5.5, bytes: 267379 },
  'arena:snowfang': { url: 'assets/audio/music/arena-snowfang.opus', samples: 2003478, sampleRate: 48000, bpm: 92, beatsPerBar: 4, loopStartS: 0, loopEndS: 41.739125, lufsI: -24, tpDb: -9.6, bytes: 275974 },
  'arena:torii': { url: 'assets/audio/music/arena-torii.opus', samples: 2173585, sampleRate: 48000, bpm: 106, beatsPerBar: 4, loopStartS: 0, loopEndS: 45.28302083333333, lufsI: -24, tpDb: -10.5, bytes: 307457 },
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
