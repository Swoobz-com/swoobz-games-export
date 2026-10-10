// EMITTED by scripts/audio/gen-placeholder-loops.mjs (WI-8). Do not edit by hand: re-run the generator.
// The bed-loop manifest STUB: locally generated PLACEHOLDER loops (ffmpeg sine pad + beat click / filtered noise; no credits).
// WI-9 (manifest.ts, the loader) and WI-12 (the chosen assets) replace this table. Status is `placeholder` on every row.
// `samples` is the exact DECODED length of each file at 48 kHz (the generator decoded every file back and asserted it). The loop is the
// region [loopStartS, loopEndS): the file carries 100 ms of the loop's own tail before it and of its head after it, because Opus does
// not decode continuously across its own file edges (measured: a 0.078 FS jump at the bare wrap). The runtime loops exactly that region.

/** The placeholder music marks every beat with a 3000 Hz click 40 ms after the beat line (accented on beat one); the live gate times it. */
export const PLACEHOLDER_CLICK = Object.freeze({ hz: 3000, offsetS: 0.04 });

export type LoopStatus = 'placeholder' | 'pilot' | 'final';
export const LOOP_STATUS: LoopStatus = 'placeholder';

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

/** Music loops by scene id (menu, map, select, arena:<arenaId>). A missing `map` falls back to `menu` (director.ts). */
export const MUSIC_LOOPS: Readonly<Record<string, LoopRef>> = Object.freeze({
  'menu': { url: 'assets/audio/music/menu.opus', samples: 931200, sampleRate: 48000, bpm: 100, beatsPerBar: 4, loopStartS: 0.1, loopEndS: 19.3, lufsI: -23.9, tpDb: -7.2, bytes: 248513 },
  'map': { url: 'assets/audio/music/map.opus', samples: 969600, sampleRate: 48000, bpm: 96, beatsPerBar: 4, loopStartS: 0.1, loopEndS: 20.1, lufsI: -24, tpDb: -6.4, bytes: 214562 },
  'select': { url: 'assets/audio/music/select.opus', samples: 931200, sampleRate: 48000, bpm: 100, beatsPerBar: 4, loopStartS: 0.1, loopEndS: 19.3, lufsI: -24, tpDb: -6.5, bytes: 193234 },
  'arena:docks': { url: 'assets/audio/music/arena-docks.opus', samples: 969600, sampleRate: 48000, bpm: 96, beatsPerBar: 4, loopStartS: 0.1, loopEndS: 20.1, lufsI: -24, tpDb: -7, bytes: 214079 },
  'arena:torii': { url: 'assets/audio/music/arena-torii.opus', samples: 931200, sampleRate: 48000, bpm: 100, beatsPerBar: 4, loopStartS: 0.1, loopEndS: 19.3, lufsI: -24.1, tpDb: -6.5, bytes: 177465 },
  'arena:bamboo': { url: 'assets/audio/music/arena-bamboo.opus', samples: 1033600, sampleRate: 48000, bpm: 90, beatsPerBar: 4, loopStartS: 0.1, loopEndS: 21.433333333333334, lufsI: -24.1, tpDb: -6.4, bytes: 215689 },
  'arena:snowfang': { url: 'assets/audio/music/arena-snowfang.opus', samples: 969600, sampleRate: 48000, bpm: 96, beatsPerBar: 4, loopStartS: 0.1, loopEndS: 20.1, lufsI: -24, tpDb: -6.1, bytes: 179109 },
  'arena:kawa': { url: 'assets/audio/music/arena-kawa.opus', samples: 931200, sampleRate: 48000, bpm: 100, beatsPerBar: 4, loopStartS: 0.1, loopEndS: 19.3, lufsI: -24, tpDb: -7.1, bytes: 269181 },
  'arena:shrine': { url: 'assets/audio/music/arena-shrine.opus', samples: 1033600, sampleRate: 48000, bpm: 90, beatsPerBar: 4, loopStartS: 0.1, loopEndS: 21.433333333333334, lufsI: -24, tpDb: -5.8, bytes: 229291 },
  'arena:pagoda': { url: 'assets/audio/music/arena-pagoda.opus', samples: 969600, sampleRate: 48000, bpm: 96, beatsPerBar: 4, loopStartS: 0.1, loopEndS: 20.1, lufsI: -24, tpDb: -6.6, bytes: 235318 },
  'arena:gorge': { url: 'assets/audio/music/arena-gorge.opus', samples: 931200, sampleRate: 48000, bpm: 100, beatsPerBar: 4, loopStartS: 0.1, loopEndS: 19.3, lufsI: -24, tpDb: -6.4, bytes: 240513 },
  'arena:moat': { url: 'assets/audio/music/arena-moat.opus', samples: 1033600, sampleRate: 48000, bpm: 90, beatsPerBar: 4, loopStartS: 0.1, loopEndS: 21.433333333333334, lufsI: -24, tpDb: -6.2, bytes: 238498 },
  'arena:sanctum': { url: 'assets/audio/music/arena-sanctum.opus', samples: 1033600, sampleRate: 48000, bpm: 90, beatsPerBar: 4, loopStartS: 0.1, loopEndS: 21.433333333333334, lufsI: -23.9, tpDb: -3.8, bytes: 239871 },
});

/** Ambience loops by bed id (map, arena:<arenaId>). */
export const AMBIENCE_LOOPS: Readonly<Record<string, LoopRef>> = Object.freeze({
  'map': { url: 'assets/audio/ambience/map.opus', samples: 777600, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0.1, loopEndS: 16.1, lufsI: -32.5, tpDb: -17, bytes: 65409 },
  'arena:docks': { url: 'assets/audio/ambience/arena-docks.opus', samples: 777600, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0.1, loopEndS: 16.1, lufsI: -32.5, tpDb: -14.1, bytes: 70169 },
  'arena:torii': { url: 'assets/audio/ambience/arena-torii.opus', samples: 777600, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0.1, loopEndS: 16.1, lufsI: -32.6, tpDb: -18.2, bytes: 69642 },
  'arena:bamboo': { url: 'assets/audio/ambience/arena-bamboo.opus', samples: 777600, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0.1, loopEndS: 16.1, lufsI: -32.5, tpDb: -16.2, bytes: 68494 },
  'arena:snowfang': { url: 'assets/audio/ambience/arena-snowfang.opus', samples: 777600, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0.1, loopEndS: 16.1, lufsI: -32.5, tpDb: -17.7, bytes: 67920 },
  'arena:kawa': { url: 'assets/audio/ambience/arena-kawa.opus', samples: 777600, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0.1, loopEndS: 16.1, lufsI: -32.5, tpDb: -16.5, bytes: 66487 },
  'arena:shrine': { url: 'assets/audio/ambience/arena-shrine.opus', samples: 777600, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0.1, loopEndS: 16.1, lufsI: -32.4, tpDb: -17.6, bytes: 66240 },
  'arena:pagoda': { url: 'assets/audio/ambience/arena-pagoda.opus', samples: 777600, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0.1, loopEndS: 16.1, lufsI: -32.5, tpDb: -14.4, bytes: 65416 },
  'arena:gorge': { url: 'assets/audio/ambience/arena-gorge.opus', samples: 777600, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0.1, loopEndS: 16.1, lufsI: -32.5, tpDb: -17.6, bytes: 65034 },
  'arena:moat': { url: 'assets/audio/ambience/arena-moat.opus', samples: 777600, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0.1, loopEndS: 16.1, lufsI: -32.6, tpDb: -16.2, bytes: 65547 },
  'arena:sanctum': { url: 'assets/audio/ambience/arena-sanctum.opus', samples: 777600, sampleRate: 48000, bpm: null, beatsPerBar: null, loopStartS: 0.1, loopEndS: 16.1, lufsI: -32.5, tpDb: -17.3, bytes: 64689 },
});
