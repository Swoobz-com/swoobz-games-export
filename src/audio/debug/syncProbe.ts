// WI-3 debug instrument: the per-exchange VISUAL truth log (rVFC + fx dispatch). Active ONLY under
// `?audiodebug=1` on a DEV build (`import.meta.env.DEV`; in `vite build` it is the literal false and this module's code is
// dropped); otherwise `syncProbe` is null and every FightExperience call site is a no-op
// (`syncProbe?.x(...)`, one nullish check inside an effect or a timer, never in render).
//
// What it records, per exchange (AUDIO-SPEC §G2, §A3):
//   - the beats the choreography armed (contact / parry / clash) with their effect-relative ms,
//   - for each clip involved, every presented video frame of the attacker's active <video>:
//     [mediaTime s, presented perf ms, callback now ms] through requestVideoFrameCallback,
//     so a driver can pick the ANCHOR (first presented frame) and, per contact i, the first frame
//     with mediaTime >= contacts[i]/1000,
//   - the perf time at which each beat's visible fx were DISPATCHED (the timer callback), plus the
//     first rAF after it.
//
// It reads and measures; it changes nothing: no dispatch, no state, no timer of the game's own.
// Clip lookup is by the <video>'s src (the manifest url), so no JSX attribute is needed on any
// <video> element. A frame's `presented` is `expectedDisplayTime` (perf clock), else the callback `now`.

import { CHO, CLIP_RATE, DEFAULT_CONTACT_MS } from '../../fight/choreoConsts';
import { audioDebugEnabled } from './debugFlags';

export type ProbePath = 'clipHit' | 'clipClash' | 'cssStrike' | 'cssThrow' | 'cssBlock' | 'cssClash' | 'reduced';
export type ProbeBeatKind = 'contact' | 'parry' | 'clash';

export interface ProbeClip {
  readonly side: 'p1' | 'p2';
  readonly fighterId: string;
  readonly state: string;
  readonly take: number;
  readonly url: string;
  /** The take's contact times in CLIP ms (before any / CLIP_RATE). */
  readonly contactsClipMs: readonly number[];
}

export interface ProbeBeat {
  readonly kind: ProbeBeatKind;
  /** Effect-relative ms the choreography armed this beat at (what the timers use). */
  readonly nominalMs: number;
  readonly final: boolean;
}

export interface ProbeBeginArgs {
  readonly path: ProbePath;
  readonly outcomeKind: 'hit' | 'clash';
  readonly move: string | null;
  readonly roundEnding: boolean;
  readonly shield: boolean;
  readonly hitstopMs: number;
  readonly windowMs: number;
  readonly clips: readonly ProbeClip[];
  readonly beats: readonly ProbeBeat[];
}

export type FrameSample = readonly [mediaTimeS: number, presentedPerf: number, callbackNow: number];

export interface ProbeClipRecord extends ProbeClip {
  videoFound: boolean;
  rvfc: boolean;
  frames: FrameSample[];
}

export interface ProbeBeatRecord extends ProbeBeat {
  index: number;
  firedPerf: number | null;
  rafPerf: number | null;
  /** The armed time sits earlier than the clip's own contact frame: the window clamp moved it. */
  clamped: boolean;
}

export interface ExchangeRecord {
  id: number;
  path: ProbePath;
  outcomeKind: 'hit' | 'clash';
  move: string | null;
  roundEnding: boolean;
  shield: boolean;
  hitstopMs: number;
  windowMs: number;
  beginPerf: number;
  reducedMotion: boolean;
  visibility: string;
  clips: ProbeClipRecord[];
  beats: ProbeBeatRecord[];
  /** WI-4: what the conductor did (hitstop begin/end, anchor mode, re-anchors, `waiting`), [label, index, perf]. */
  marks: Array<[label: string, index: number, perf: number]>;
}

/** A ProbeClip from a manifest clip: `contacts` supersedes `contactMs`; neither = DEFAULT (same rule as the planner). */
export function probeClip(
  side: 'p1' | 'p2',
  fighterId: string,
  state: string,
  take: number,
  clip: { url: string; contacts?: number[]; contactMs?: number },
): ProbeClip {
  const contactsClipMs = clip.contacts ?? (clip.contactMs != null ? [clip.contactMs] : [DEFAULT_CONTACT_MS]);
  return { side, fighterId, state, take, url: clip.url, contactsClipMs: [...contactsClipMs] };
}

/** The CSS-family (clip-less / reduced) beats of an outcome, from the same CHO consts the FE timers use. */
export function cssBeats(outcomeKind: 'hit' | 'clash', move: string | null, roundEnding: boolean): ProbeBeat[] {
  if (outcomeKind === 'clash') return [{ kind: 'clash', nominalMs: CHO.LUNGE_MS, final: false }];
  if (move === 'throw') return [{ kind: 'contact', nominalMs: CHO.LUNGE_MS + CHO.GRAB_CYCLES * CHO.GRAB_CYCLE_MS, final: roundEnding }];
  if (move === 'block') {
    return [
      { kind: 'parry', nominalMs: CHO.LUNGE_MS, final: false },
      { kind: 'contact', nominalMs: CHO.LUNGE_MS + CHO.BLOCK_TINK_MS, final: roundEnding },
    ];
  }
  return [{ kind: 'contact', nominalMs: CHO.LUNGE_MS, final: roundEnding }];
}

interface VideoLike {
  requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number; expectedDisplayTime?: number }) => void) => number;
}

export interface ProbeEnv {
  now(): number;
  findVideo(url: string): VideoLike | null;
  raf(fn: () => void): void;
  reducedMotion(): boolean;
  visibility(): string;
}

export interface SyncProbe {
  begin(args: ProbeBeginArgs): void;
  /**
   * The beat's fx were dispatched now. `clampedByConductor` (WI-4): the conductor clamped this beat on
   * ABSOLUTE time (A2: anchor + nominal past the window), which begin() cannot know because the anchor is
   * measured after it. It can only ADD the flag (an OR), never clear one begin() derived itself.
   */
  fire(beatIndex: number, clampedByConductor?: boolean): void;
  /** WI-4 diagnostics: record a conductor event on the current exchange (label, index, perf). `atPerf` is
   *  the event's own time (e.g. when a `waiting` fired); default = now. Reads only. */
  mark(label: string, index: number, atPerf?: number): void;
  exchanges(): ExchangeRecord[];
  reset(): void;
}

const KEEP_EXCHANGES = 400;
/** A begin() this soon after the previous one, with no beat fired in between, is a StrictMode re-run of the same effect. */
const SUPERSEDE_MS = 250;
const WATCH_TAIL_MS = 900;

export function browserProbeEnv(): ProbeEnv {
  return {
    now: () => performance.now(),
    findVideo: (url) => {
      const v = [...document.querySelectorAll('video')].find((el) => (el.getAttribute('src') ?? '').endsWith(url));
      return (v as VideoLike | undefined) ?? null;
    },
    raf: (fn) => {
      requestAnimationFrame(() => fn());
    },
    reducedMotion: () => {
      try {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      } catch {
        return false;
      }
    },
    visibility: () => document.visibilityState,
  };
}

export function createSyncProbe(env: ProbeEnv): SyncProbe {
  let seq = 0;
  let records: ExchangeRecord[] = [];
  let current: { rec: ExchangeRecord; alive: { on: boolean } } | null = null;

  const unclampedContactMs = (clips: readonly ProbeClip[], kind: ProbeBeatKind, index: number): number | null => {
    if (clips.length === 0) return null;
    if (kind === 'clash') return Math.max(...clips.map((c) => (c.contactsClipMs[0] ?? Infinity) / CLIP_RATE));
    const c = clips[0];
    const raw = c.contactsClipMs[index];
    return raw === undefined ? null : raw / CLIP_RATE;
  };

  return {
    begin(args: ProbeBeginArgs): void {
      try {
        const now = env.now();
        if (current && now - current.rec.beginPerf < SUPERSEDE_MS && current.rec.beats.every((b) => b.firedPerf === null)) {
          current.alive.on = false;
          records = records.filter((r) => r !== current?.rec);
        }
        seq += 1;
        const rec: ExchangeRecord = {
          id: seq,
          path: args.path,
          outcomeKind: args.outcomeKind,
          move: args.move,
          roundEnding: args.roundEnding,
          shield: args.shield,
          hitstopMs: args.hitstopMs,
          windowMs: args.windowMs,
          beginPerf: now,
          reducedMotion: env.reducedMotion(),
          visibility: env.visibility(),
          clips: args.clips.map((c) => ({ ...c, contactsClipMs: [...c.contactsClipMs], videoFound: false, rvfc: false, frames: [] })),
          marks: [],
          beats: args.beats.map((b, index) => {
            const ref = args.path === 'clipHit' || args.path === 'clipClash' ? unclampedContactMs(args.clips, b.kind, index) : null;
            return { ...b, index, firedPerf: null, rafPerf: null, clamped: ref !== null && b.nominalMs < ref - 0.5 };
          }),
        };
        records.push(rec);
        if (records.length > KEEP_EXCHANGES) records.shift();
        const alive = { on: true };
        current = { rec, alive };
        const stopAt = now + args.windowMs + args.hitstopMs * Math.max(1, args.beats.length) + WATCH_TAIL_MS;
        for (const clip of rec.clips) {
          const v = env.findVideo(clip.url);
          clip.videoFound = v !== null;
          if (!v || typeof v.requestVideoFrameCallback !== 'function') continue;
          clip.rvfc = true;
          const watch = (t: number, meta: { mediaTime: number; expectedDisplayTime?: number }): void => {
            if (!alive.on) return;
            clip.frames.push([meta.mediaTime, meta.expectedDisplayTime ?? t, t]);
            if (env.now() < stopAt) v.requestVideoFrameCallback?.(watch);
          };
          v.requestVideoFrameCallback(watch);
        }
      } catch {
        // debug instrument only: never disturb the game
      }
    },
    fire(beatIndex: number, clampedByConductor?: boolean): void {
      try {
        const cur = current;
        if (!cur) return;
        const beat = cur.rec.beats[beatIndex];
        if (!beat || beat.firedPerf !== null) return;
        beat.firedPerf = env.now();
        if (clampedByConductor === true) beat.clamped = true;
        env.raf(() => {
          if (beat.rafPerf === null) beat.rafPerf = env.now();
        });
      } catch {
        // debug instrument only
      }
    },
    mark(label: string, index: number, atPerf?: number): void {
      try {
        const cur = current;
        if (!cur || cur.rec.marks.length >= 64) return;
        cur.rec.marks.push([String(label), index, typeof atPerf === 'number' ? atPerf : env.now()]);
      } catch {
        // debug instrument only
      }
    },
    exchanges: () => records.map((r) => JSON.parse(JSON.stringify(r)) as ExchangeRecord),
    reset(): void {
      records = [];
    },
  };
}

function install(): SyncProbe | null {
  if (typeof window === 'undefined' || !audioDebugEnabled()) return null;
  try {
    const probe = createSyncProbe(browserProbeEnv());
    (window as unknown as { __standoffSync?: unknown }).__standoffSync = Object.freeze({
      version: 1,
      clipRate: CLIP_RATE,
      exchanges: probe.exchanges,
      reset: probe.reset,
    });
    return probe;
  } catch {
    return null;
  }
}

/** Null unless `?audiodebug=1`. Call sites use `syncProbe?.begin(...)` / `syncProbe?.fire(i)`. */
export const syncProbe: SyncProbe | null = import.meta.env.DEV ? install() : null;
