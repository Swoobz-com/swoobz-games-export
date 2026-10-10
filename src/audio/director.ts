// WI-8: the MUSIC AND AMBIENCE DIRECTOR's decisions (AUDIO-SPEC §B row `director.ts`, §C preload, §D music and ambience). PURE: no DOM,
// no clock, no state. The runtime that acts on these answers is bedDirector.ts; the React glue is src/ui/useAudioDirector.ts.
//
// RG-C5 (spec D). The music is a function of (phase, arenaId) ONLY. `musicSceneFor` and `ambienceFor` take exactly those two arguments:
// no mode, node, multiplier, win run, progress or amount can reach them, so SCARLET SANCTUM sounds identical in a quick duel and on the
// final node, and the map music never changes with progress (there is no per-node layering). rgc5Audio (h) pins the arity, the parameter
// list (AST) and the purity of both; the diff guard pins the same parameter lists (rule 9, director source pin).
//
// THE WAGER SCREEN. Its phase NAME is in the rgc5 (c) vocabulary, so this file never spells it: it is the one phase the scene table does
// not list, and it falls to the select scene with charSelect (spec D table: charSelect and the wager screen -> select). director.test.ts walks the
// full phase union, wager screen included, against the spec table.

import type { AudioPhase } from './gameAudio';
import { AMBIENCE_LOOPS, MUSIC_LOOPS, type LoopRef } from './loops';

/** An arena id (src/arenas/arenas.ts `ArenaDef.id`). */
export type ArenaId = string;
/** A music scene: the three calm arrangements and one per arena (sanctum = the final-boss arrangement). */
export type MusicScene = 'menu' | 'map' | 'select' | `arena:${string}`;
/** An ambience bed: the map's and one per arena. */
export type AmbienceBed = 'map' | `arena:${string}`;

// ---- module consts (spec D "Transitions", §D table, §E unmount) ------------------------------------------------------------------------
/** The minimum lead before any scheduled scene change (s). */
export const MIN_LEAD_S = 0.05;
/** The longest a scene change may wait for a bar line (s); the cap is min(bar, this). Beyond it the change takes the next beat. */
export const MAX_WAIT_S = 2;
/** The outgoing loop crossfades over min(1 bar, this) (s). */
export const XFADE_MAX_S = 1.5;
/** The incoming loop starts on its own bar 0 with this fade-in (s). */
export const FADE_IN_S = 0.05;
/** Ambience fades in over this at vsIntro (and wherever a bed starts) (s). */
export const AMBIENCE_FADE_IN_S = 1.5;
/** Ambience fades out over this at matchEnd (and wherever a bed stops) (s). */
export const AMBIENCE_FADE_OUT_S = 2;
/** On unmount, music and ambience fade over this (s). */
export const UNMOUNT_FADE_S = 0.3;

/** The phases that play the menu cue (spec D: title, mode; and matchEnd, after the sting duck). */
export const MENU_PHASES: readonly AudioPhase[] = Object.freeze(['title', 'mode', 'matchEnd'] as const);
/** The phases that play the arena (vsIntro through roundEnd): one scene for the whole match, so there is no restart between rounds. */
export const MATCH_PHASES: readonly AudioPhase[] = Object.freeze(['vsIntro', 'roundIntro', 'fightBanner', 'picking', 'reveal', 'resolve', 'roundEnd'] as const);

/** spec D table, music column. charSelect and the wager screen play `select` (the fall-through). */
export function musicSceneFor(phase: AudioPhase, arenaId: ArenaId): MusicScene {
  if (phase === 'campaignMap') return 'map';
  if (MENU_PHASES.includes(phase)) return 'menu';
  if (MATCH_PHASES.includes(phase)) return `arena:${arenaId}`;
  return 'select';
}

/** spec D table, ambience column: the map bed on the map, the arena bed from vsIntro through roundEnd, none elsewhere. */
export function ambienceFor(phase: AudioPhase, arenaId: ArenaId): AmbienceBed | null {
  if (phase === 'campaignMap') return 'map';
  if (MATCH_PHASES.includes(phase)) return `arena:${arenaId}`;
  return null;
}

/** The loop a music scene plays. The map cue falls back to the menu cue while no map asset exists; an unknown scene has none. */
export function musicLoopFor(scene: MusicScene, loops: Readonly<Record<string, LoopRef>> = MUSIC_LOOPS): LoopRef | null {
  if (scene === 'map') return loops.map ?? loops.menu ?? null;
  return loops[scene] ?? null;
}

/** The loop an ambience bed plays (none for an unknown bed). */
export function ambienceLoopFor(bed: AmbienceBed, loops: Readonly<Record<string, LoopRef>> = AMBIENCE_LOOPS): LoopRef | null {
  return loops[bed] ?? null;
}

/** True when a request for `target` must change what plays. Requesting the current scene again is a no-op (StrictMode-safe). */
export function sceneChanges<T extends string>(current: T | null, target: T | null): boolean {
  return current !== target;
}

// ---- bar maths ------------------------------------------------------------------------------------------------------------------------
const EPS = 1e-9;

/** The first grid line `anchorCtx + k * periodS` (k >= 0) at or after `nowCtx + leadS`. A grid that starts later than that is its own first line. */
export function nextBarTime(nowCtx: number, anchorCtx: number, periodS: number, leadS: number = MIN_LEAD_S): number {
  const earliest = nowCtx + leadS;
  if (!(periodS > 0) || anchorCtx >= earliest - EPS) return Math.max(anchorCtx, earliest);
  const k = Math.ceil((earliest - anchorCtx) / periodS - EPS);
  return anchorCtx + k * periodS;
}

/** What plays now on the music bus, as far as a transition needs it: where its bar 0 fell and its grid. */
export interface PlayingGrid {
  readonly anchorCtx: number;
  readonly bpm: number | null;
  readonly beatsPerBar: number | null;
}

export interface SceneTransition {
  /** Context time the incoming loop starts (its bar 0) and the outgoing starts to fade. */
  readonly atCtx: number;
  /** `bar`: on the outgoing loop's next bar line; `beat`: the bar was further than the cap, so the next beat; `start`: nothing on a grid played. */
  readonly on: 'bar' | 'beat' | 'start';
  readonly waitS: number;
  /** The outgoing loop's crossfade, min(1 bar, XFADE_MAX_S); 0 when nothing plays. */
  readonly fadeOutS: number;
  readonly fadeInS: number;
}

/**
 * spec D "Transitions": wait for the outgoing loop's next bar line (at least MIN_LEAD_S ahead), but never longer than min(bar, MAX_WAIT_S);
 * beyond that take its next beat. With nothing on a grid playing, start MIN_LEAD_S from now.
 * The wait is counted from the REQUEST (`requestCtx`, default now): a scene whose loop was still decoding when it was asked for keeps its
 * deadline, so the decode time eats into the bar wait instead of adding to it. The landing is never earlier than now + MIN_LEAD_S.
 */
export function sceneTransition(nowCtx: number, playing: PlayingGrid | null, requestCtx: number = nowCtx): SceneTransition {
  const req = Math.min(requestCtx, nowCtx);
  if (!playing || !(playing.bpm && playing.bpm > 0) || !(playing.beatsPerBar && playing.beatsPerBar > 0)) {
    const atCtx = nowCtx + MIN_LEAD_S;
    return { atCtx, on: 'start', waitS: atCtx - req, fadeOutS: playing ? XFADE_MAX_S : 0, fadeInS: FADE_IN_S };
  }
  const beatS = 60 / playing.bpm;
  const barS = beatS * playing.beatsPerBar;
  const fadeOutS = Math.min(barS, XFADE_MAX_S);
  const bar = nextBarTime(nowCtx, playing.anchorCtx, barS);
  if (bar - req <= Math.min(barS, MAX_WAIT_S) + EPS) return { atCtx: bar, on: 'bar', waitS: bar - req, fadeOutS, fadeInS: FADE_IN_S };
  const beat = nextBarTime(nowCtx, playing.anchorCtx, beatS);
  return { atCtx: beat, on: 'beat', waitS: beat - req, fadeOutS, fadeInS: FADE_IN_S };
}

// ---- preload policy (spec C) ----------------------------------------------------------------------------------------------------------
/** Where the URLs come from. Only manifests at status pilot / final contribute; the WI-9 manifests are not in yet, so the live tables give
 *  the fighter, UI and voice sets NO urls (status synth) and only the bed loops contribute. Tests pass fixture tables. */
export interface PreloadTables {
  readonly uiUrls: readonly string[];
  readonly voiceUrls: readonly string[];
  /** Every sample of one fighter's soundset. */
  readonly fighterUrls: (id: string) => readonly string[];
  /** One fighter's select + confirm samples. */
  readonly fighterSelectUrls: (id: string) => readonly string[];
  readonly music: Readonly<Record<string, LoopRef>>;
  readonly ambience: Readonly<Record<string, LoopRef>>;
}

const NO_URLS: readonly string[] = Object.freeze([]);
export const LIVE_PRELOAD_TABLES: PreloadTables = Object.freeze({
  uiUrls: NO_URLS,
  voiceUrls: NO_URLS,
  fighterUrls: () => NO_URLS,
  fighterSelectUrls: () => NO_URLS,
  music: MUSIC_LOOPS,
  ambience: AMBIENCE_LOOPS,
});

/** The pure preload set over explicit tables. Keyed by PHASE, never by gesture (spec C). Every phase also includes the loops it plays itself. */
export function preloadSetFrom(t: PreloadTables, phase: AudioPhase, p1Id: string, p2Id: string | null, arenaId: ArenaId, selectableIds: readonly string[]): readonly string[] {
  if (phase === 'title') return NO_URLS; // boot / title: 0 audio bytes
  const out = new Set<string>();
  const add = (urls: readonly string[]): void => urls.forEach((u) => out.add(u));
  const music = (scene: MusicScene): void => {
    const l = musicLoopFor(scene, t.music);
    if (l) out.add(l.url);
  };
  const amb = (bed: AmbienceBed | null): void => {
    const l = bed ? ambienceLoopFor(bed, t.ambience) : null;
    if (l) out.add(l.url);
  };
  // phase leaves title: the UI set, the voice lines, the menu cue
  add(t.uiUrls);
  add(t.voiceUrls);
  music('menu');
  if (phase === 'campaignMap') {
    music('map');
    amb('map');
  }
  if (phase === 'charSelect') {
    for (const id of selectableIds) add(t.fighterSelectUrls(id));
    music('select');
  }
  if (!MENU_PHASES.includes(phase) && phase !== 'campaignMap' && phase !== 'charSelect') {
    // the wager screen and every match phase: both fighters (the opponent only once its id is known), the arena music and ambience
    add(t.fighterUrls(p1Id));
    if (p2Id !== null) add(t.fighterUrls(p2Id));
    music(`arena:${arenaId}`);
    amb(`arena:${arenaId}`);
  }
  // whatever the phase itself plays is always in its set
  music(musicSceneFor(phase, arenaId));
  amb(ambienceFor(phase, arenaId));
  return [...out];
}

/** spec C `preloadSetFor`: the live tables. */
export function preloadSetFor(phase: AudioPhase, p1Id: string, p2Id: string | null, arenaId: ArenaId, selectableIds: readonly string[]): readonly string[] {
  return preloadSetFrom(LIVE_PRELOAD_TABLES, phase, p1Id, p2Id, arenaId, selectableIds);
}
