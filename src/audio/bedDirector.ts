// WI-8: the MUSIC AND AMBIENCE DIRECTOR's runtime (AUDIO-SPEC §D "Transitions", §E lifecycle). It acts on director.ts's pure answers over an
// injected BedBackend (the Web Audio backend in a page, a fake in the tests). Every entry point is synchronous, returns void, never throws
// and is never awaited: the provider, the shot clock and the friend transport have no dependency on it (spec E, friend mode).
//
//   update(args)  the glue hook's ONLY call: the target scene and bed from (phase, arenaId), the preload set. Requesting what already plays
//                 is a no-op (StrictMode-safe; and the arena scene spans vsIntro..roundEnd, so there is no restart between rounds).
//   music         a change waits for the outgoing loop's next bar line (>= MIN_LEAD_S ahead, capped at min(bar, MAX_WAIT_S), else the next
//                 beat); the outgoing loop fades over min(1 bar, XFADE_MAX_S); the incoming starts on ITS bar 0 with a FADE_IN_S fade-in.
//                 A change that is superseded before it sounds is stopped unheard and its slot goes to the newer one.
//   ambience      its own loop clock: fades in over AMBIENCE_FADE_IN_S, out over AMBIENCE_FADE_OUT_S. Reduced motion changes nothing here.
//   not ready     (no context yet, suspended, or the loop not decoded) the request is remembered and pump() retries when the backend
//                 reports ready (a loop decoded, the context running again after an unlock or a return to the tab).
//   release()     the hook's unmount: deferred one task, so a StrictMode re-mount (release + update in the same commit) cancels it; a
//                 real unmount fades music and ambience over UNMOUNT_FADE_S.
//   memory        (WI-8-R2) after every update / pump the director hands the backend the loops it still needs, per bus (retainLoops):
//                 `need` = the target and the current loop (always kept and decoded), `preload` = the phase's preload set, most specific
//                 first (decoded only while the bus holds fewer than MAX_DECODED_LOOPS_PER_BUS). The backend drops every other decoded
//                 bed buffer, never one that is still playing or fading (spec C: at most 2 music buffers decoded; G3: <= 96 MB).
// Ducking is the existing duck stage (bus -> duck -> master, duck.ts); the beds start on their bus and the duck stage does the rest.

import {
  AMBIENCE_FADE_IN_S,
  AMBIENCE_FADE_OUT_S,
  ambienceFor,
  ambienceLoopFor,
  MIN_LEAD_S,
  musicLoopFor,
  musicSceneFor,
  preloadSetFor,
  sceneChanges,
  sceneTransition,
  UNMOUNT_FADE_S,
  type AmbienceBed,
  type ArenaId,
  type MusicScene,
  type SceneTransition,
} from './director';
import type { AudioPhase } from './gameAudio';
import { AMBIENCE_LOOPS, MUSIC_LOOPS, type LoopRef } from './loops';
import { samplePreloadFor } from './sampleBank';

export type BedBus = 'music' | 'ambience';

/** spec C eviction: at most this many decoded loops per bed bus (music: 2; ambience follows the same rule). A bus exceeds it only while a
 *  third scene is asked for inside a crossfade (the outgoing loop still fading, the current and the incoming loop needed): the incoming
 *  scene is never blocked, and the fading loop leaves as its source ends. */
export const MAX_DECODED_LOOPS_PER_BUS = 2;

/** One bus's share of a retain request. */
export interface BedKeep {
  /** The target and the current loop: always kept and decoded. */
  readonly need: readonly string[];
  /** The phase's preload set for this bus, most specific first: decoded while the bus is under MAX_DECODED_LOOPS_PER_BUS. */
  readonly preload: readonly string[];
}
export type BedRetain = Readonly<Record<BedBus, BedKeep>>;

export interface BedHandle {
  readonly startCtx: number;
  /** Fade to silence from `atCtx` over `fadeS`, then stop. */
  fadeOut(atCtx: number, fadeS: number): void;
  /** Stop now (a start that has not sounded yet never sounds). */
  stop(): void;
}

export interface BedBackend {
  /** The context exists and is running. */
  bedsRunning(): boolean;
  /** The context's current time (s). */
  bedCtxNow(): number;
  /** The loop is decoded and can start. */
  hasLoop(url: string): boolean;
  /** Fetch (once) and decode (once the context exists) a loop. Never throws; completion is reported through the ready hook. */
  loadLoop(url: string, ref: LoopRef): void;
  /** Start a decoded loop on a bed bus at `atCtx`, looping its region, with a linear fade-in. Null when it cannot start. */
  startLoop(bus: BedBus, url: string, ref: LoopRef, atCtx: number, fadeInS: number): BedHandle | null;
  /** Called when something the director may be waiting for became ready (a decode finished, the context runs again). */
  setOnBedsReady(fn: () => void): void;
  /** WI-8-R2: the loops the director still needs. Every other decoded bed buffer is dropped (and leaves decodedBytes), except one a source
   *  of which is still playing or fading; fetched bytes stay, so a dropped loop decodes again when it is needed. Never throws. */
  retainLoops(keep: BedRetain): void;
  /** Preview bake-in: the one-shot samples a phase needs (sampleBank.ts samplePreloadFor). Optional; never throws. */
  loadSamples?(urls: readonly string[]): void;
}

/** The glue's arguments, minus the identities the director itself never needs for the beds (they only select preload sets). */
export interface DirectorRequest {
  readonly phase: AudioPhase;
  readonly arenaId: ArenaId;
  readonly p1Id: string;
  readonly p2Id: string | null;
  readonly selectableIds: readonly string[];
}

/** Debug log rows (exposed under ?audiodebug=1 as __standoffAudio.beds()). */
export interface BedTransitionLog {
  readonly bus: BedBus;
  readonly from: string | null;
  readonly to: string | null;
  readonly requestCtx: number;
  readonly atCtx: number;
  readonly on: SceneTransition['on'] | 'fade' | 'superseded' | 'unmount';
  readonly waitS: number;
  readonly fadeOutS: number;
  readonly fadeInS: number;
  readonly loopStartS: number | null;
  readonly bpm: number | null;
  readonly beatsPerBar: number | null;
}

export interface BedDebugState {
  readonly music: { readonly scene: MusicScene; readonly url: string; readonly anchorCtx: number; readonly bpm: number | null; readonly beatsPerBar: number | null } | null;
  readonly ambience: { readonly bed: AmbienceBed; readonly url: string; readonly startCtx: number } | null;
  readonly target: { readonly music: MusicScene | null; readonly ambience: AmbienceBed | null } | null;
  readonly transitions: readonly BedTransitionLog[];
  /** Loop starts per `music:<scene>` / `ambience:<bed>` (a restart of an unchanged scene would show as a second start). */
  readonly starts: Readonly<Record<string, number>>;
  readonly updates: number;
  readonly errors: number;
}

interface MusicNow {
  scene: MusicScene;
  url: string;
  ref: LoopRef;
  handle: BedHandle;
  /** ctx time of its bar 0 (its grid anchor). */
  anchorCtx: number;
  /** The transition that started it, kept so a superseding change can take over its slot. */
  tr: SceneTransition;
}
interface BedNow {
  bed: AmbienceBed;
  url: string;
  handle: BedHandle;
}

const LOG_LIMIT = 200;

export class BedDirector {
  private target: { music: MusicScene | null; ambience: AmbienceBed | null } | null = null;
  /** Context time the current music target was asked for (null: asked before the context ran). The bar wait counts from here. */
  private musicAskedCtx: number | null = null;
  private music: MusicNow | null = null;
  private amb: BedNow | null = null;
  private holders = 0;
  private releaseTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly transitions: BedTransitionLog[] = [];
  private readonly starts: Record<string, number> = {};
  private updates = 0;
  private errors = 0;
  /** The last update's preload set (the retain request's `preload`). */
  private preload: readonly string[] = [];

  constructor(
    private readonly be: BedBackend,
    private readonly debug: boolean,
    /** Debug-only positive control (`&bedbias=N`): every MUSIC change lands N ms off the computed time. 0 otherwise. */
    private readonly biasS: number = 0,
    private readonly timers: { set: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>; clear: (h: ReturnType<typeof setTimeout>) => void } = {
      set: (fn, ms) => setTimeout(fn, ms),
      clear: (h) => clearTimeout(h),
    },
  ) {
    try {
      be.setOnBedsReady(() => this.pump());
    } catch {
      this.errors += 1;
    }
  }

  /** The hook's one call. Void, synchronous, never throws. */
  update(req: DirectorRequest): void {
    try {
      this.cancelRelease();
      this.updates += 1;
      const music = musicSceneFor(req.phase, req.arenaId);
      if (music !== this.target?.music) this.musicAskedCtx = this.be.bedsRunning() ? this.be.bedCtxNow() : null;
      this.target = { music, ambience: ambienceFor(req.phase, req.arenaId) };
      this.preload = preloadSetFor(req.phase, req.p1Id, req.p2Id, req.arenaId, req.selectableIds);
      this.retain(); // drop what this phase no longer needs BEFORE its loads decode
      this.be.loadSamples?.(samplePreloadFor(req.phase, req.p1Id, req.p2Id, req.selectableIds)); // the phase's one-shot samples (never blocks a phase)
      for (const url of this.preload) {
        const ref = refOf(url);
        if (ref) this.be.loadLoop(url, ref);
      }
      this.pump();
    } catch {
      this.errors += 1;
    }
  }

  /** The hook mounted. */
  acquire(): void {
    this.holders += 1;
    this.cancelRelease();
  }

  /** The hook unmounted. Deferred one task: a StrictMode re-mount in the same commit cancels it. */
  release(): void {
    try {
      this.holders = Math.max(0, this.holders - 1);
      if (this.holders > 0 || this.releaseTimer !== null) return;
      this.releaseTimer = this.timers.set(() => {
        this.releaseTimer = null;
        if (this.holders === 0) this.fadeAllOut();
      }, 0);
    } catch {
      this.errors += 1;
    }
  }

  /** Retry whatever the target still needs. Called on update and whenever the backend reports ready. */
  pump(): void {
    if (!this.target) return;
    try {
      this.stepMusic();
    } catch {
      this.errors += 1;
    }
    try {
      this.stepAmbience();
    } catch {
      this.errors += 1;
    }
    this.retain();
  }

  debugState(): BedDebugState | null {
    if (!this.debug) return null;
    const m = this.music;
    const a = this.amb;
    return {
      music: m ? { scene: m.scene, url: m.url, anchorCtx: m.anchorCtx, bpm: m.ref.bpm, beatsPerBar: m.ref.beatsPerBar } : null,
      ambience: a ? { bed: a.bed, url: a.url, startCtx: a.handle.startCtx } : null,
      target: this.target ? { ...this.target } : null,
      transitions: this.transitions.slice(),
      starts: { ...this.starts },
      updates: this.updates,
      errors: this.errors,
    };
  }

  // ---- internals ----------------------------------------------------------------------------------------------------------------------
  private cancelRelease(): void {
    if (this.releaseTimer !== null) {
      this.timers.clear(this.releaseTimer);
      this.releaseTimer = null;
    }
  }

  private note(row: BedTransitionLog): void {
    if (!this.debug) return;
    this.transitions.push(row);
    if (this.transitions.length > LOG_LIMIT) this.transitions.shift();
  }

  /** WI-8-R2: hand the backend what is still needed (see the header, `memory`). */
  private retain(): void {
    try {
      const t = this.target;
      const latestFirst = [...this.preload].reverse(); // the set is built general -> specific (menu first, the phase's own beds last)
      this.be.retainLoops({
        music: { need: uniq([t?.music ? musicLoopFor(t.music)?.url : undefined, this.music?.url]), preload: latestFirst.filter((u) => MUSIC_URLS.has(u)) },
        ambience: { need: uniq([t?.ambience ? ambienceLoopFor(t.ambience)?.url : undefined, this.amb?.url]), preload: latestFirst.filter((u) => AMBIENCE_URLS.has(u)) },
      });
    } catch {
      this.errors += 1;
    }
  }

  private ready(url: string): boolean {
    return this.be.bedsRunning() && this.be.hasLoop(url);
  }

  private stepMusic(): void {
    const want = this.target?.music ?? null;
    if (!want || !sceneChanges(this.music?.scene ?? null, want)) return; // the same scene again: nothing at all
    const ref = musicLoopFor(want);
    if (!ref) {
      // no music for this scene (arena:moat: ambience only): whatever plays fades out on its bar, nothing starts
      const prev = this.music;
      if (prev) {
        const gone = sceneTransition(this.be.bedCtxNow(), { anchorCtx: prev.anchorCtx, bpm: prev.ref.bpm, beatsPerBar: prev.ref.beatsPerBar }, this.musicAskedCtx ?? undefined);
        prev.handle.fadeOut(gone.atCtx, gone.fadeOutS);
        this.note({ bus: 'music', from: prev.scene, to: want, requestCtx: this.musicAskedCtx ?? gone.atCtx, atCtx: gone.atCtx, on: gone.on, waitS: gone.waitS, fadeOutS: gone.fadeOutS, fadeInS: 0, loopStartS: null, bpm: null, beatsPerBar: null });
        this.music = null;
      }
      return;
    }
    if (this.music && this.music.url === ref.url) {
      this.music = { ...this.music, scene: want }; // the scene shares the loop already playing (map plays the menu cue): no restart
      return;
    }
    // not ready: remembered, pump() retries on ready. Fetching is the PRELOAD SET's job alone (keyed by phase: title fetches nothing)
    if (!this.ready(ref.url)) return;
    const now = this.be.bedCtxNow();
    const asked = this.musicAskedCtx ?? now;
    const cur = this.music;
    let tr: SceneTransition;
    if (cur && cur.anchorCtx > now) {
      // the current one has not sounded yet: stop it unheard and take over its slot (its predecessor already fades there)
      cur.handle.stop();
      tr = cur.tr;
      this.note({ bus: 'music', from: cur.scene, to: want, requestCtx: asked, atCtx: cur.anchorCtx, on: 'superseded', waitS: cur.anchorCtx - now, fadeOutS: 0, fadeInS: 0, loopStartS: null, bpm: null, beatsPerBar: null });
    } else {
      tr = sceneTransition(now, cur ? { anchorCtx: cur.anchorCtx, bpm: cur.ref.bpm, beatsPerBar: cur.ref.beatsPerBar } : null, asked);
      if (this.biasS !== 0) tr = { ...tr, atCtx: tr.atCtx + this.biasS };
      if (cur) cur.handle.fadeOut(tr.atCtx, tr.fadeOutS);
    }
    const handle = this.be.startLoop('music', ref.url, ref, tr.atCtx, tr.fadeInS);
    if (!handle) return;
    this.starts[`music:${want}`] = (this.starts[`music:${want}`] ?? 0) + 1;
    this.note({ bus: 'music', from: cur?.scene ?? null, to: want, requestCtx: asked, atCtx: tr.atCtx, on: tr.on, waitS: tr.waitS, fadeOutS: tr.fadeOutS, fadeInS: tr.fadeInS, loopStartS: ref.loopStartS, bpm: ref.bpm, beatsPerBar: ref.beatsPerBar });
    this.music = { scene: want, url: ref.url, ref, handle, anchorCtx: tr.atCtx, tr };
  }

  private stepAmbience(): void {
    const want = this.target?.ambience ?? null;
    const cur = this.amb;
    if (!sceneChanges(cur?.bed ?? null, want)) return;
    const ref = want ? ambienceLoopFor(want) : null;
    if (want && ref && !this.ready(ref.url) && !cur) return; // nothing to fade yet; retried on ready (the preload set fetches it)
    const now = this.be.bedCtxNow();
    if (cur) {
      cur.handle.fadeOut(now, AMBIENCE_FADE_OUT_S);
      this.note({ bus: 'ambience', from: cur.bed, to: want, requestCtx: now, atCtx: now, on: 'fade', waitS: 0, fadeOutS: AMBIENCE_FADE_OUT_S, fadeInS: 0, loopStartS: null, bpm: null, beatsPerBar: null });
      this.amb = null;
    }
    if (!want || !ref || !this.ready(ref.url)) return;
    const at = now + MIN_LEAD_S;
    const handle = this.be.startLoop('ambience', ref.url, ref, at, AMBIENCE_FADE_IN_S);
    if (!handle) return;
    this.starts[`ambience:${want}`] = (this.starts[`ambience:${want}`] ?? 0) + 1;
    this.note({ bus: 'ambience', from: cur?.bed ?? null, to: want, requestCtx: now, atCtx: at, on: 'start', waitS: MIN_LEAD_S, fadeOutS: cur ? AMBIENCE_FADE_OUT_S : 0, fadeInS: AMBIENCE_FADE_IN_S, loopStartS: ref.loopStartS, bpm: null, beatsPerBar: null });
    this.amb = { bed: want, url: ref.url, handle };
  }

  private fadeAllOut(): void {
    try {
      const now = this.be.bedCtxNow();
      if (this.music) {
        this.music.handle.fadeOut(now, UNMOUNT_FADE_S);
        this.note({ bus: 'music', from: this.music.scene, to: null, requestCtx: now, atCtx: now, on: 'unmount', waitS: 0, fadeOutS: UNMOUNT_FADE_S, fadeInS: 0, loopStartS: null, bpm: null, beatsPerBar: null });
      }
      if (this.amb) {
        this.amb.handle.fadeOut(now, UNMOUNT_FADE_S);
        this.note({ bus: 'ambience', from: this.amb.bed, to: null, requestCtx: now, atCtx: now, on: 'unmount', waitS: 0, fadeOutS: UNMOUNT_FADE_S, fadeInS: 0, loopStartS: null, bpm: null, beatsPerBar: null });
      }
    } catch {
      this.errors += 1;
    }
    this.music = null;
    this.amb = null;
    this.target = null;
    this.preload = [];
    this.retain(); // nothing is needed any more: the fading loops leave as their sources end
  }
}

function uniq(urls: ReadonlyArray<string | undefined>): string[] {
  return [...new Set(urls.filter((u): u is string => typeof u === 'string'))];
}

/** The bed loop a preload URL names (music or ambience), or null (sample URLs are WI-9's loader's). */
function refOf(url: string): LoopRef | null {
  return LOOP_BY_URL.get(url) ?? null;
}
const LOOP_BY_URL: ReadonlyMap<string, LoopRef> = new Map([...Object.values(MUSIC_LOOPS), ...Object.values(AMBIENCE_LOOPS)].map((r) => [r.url, r]));
const MUSIC_URLS: ReadonlySet<string> = new Set(Object.values(MUSIC_LOOPS).map((r) => r.url));
const AMBIENCE_URLS: ReadonlySet<string> = new Set(Object.values(AMBIENCE_LOOPS).map((r) => r.url));
