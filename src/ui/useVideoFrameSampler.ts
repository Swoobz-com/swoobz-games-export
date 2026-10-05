// useVideoFrameSampler: React/DOM GLUE that feeds an ExchangeConductor the presented frames of a fighter's
// active <video> (AUDIO-SPEC r3 A3.2, B). It makes NO decision: every rule (anchor, deadline, stale frame,
// re-anchor, acceptance window, `waiting`) lives in src/fight/exchangeConductor.ts, which is node-tested.
//
//   - requestVideoFrameCallback: each presented frame reports { side, mediaTimeS: meta.mediaTime,
//     presentedPerf: meta.expectedDisplayTime } (the callback `now` when expectedDisplayTime is absent).
//   - Fallback without rVFC: each `playing` event reports { presentedPerf: performance.now(),
//     mediaTimeS: v.currentTime } (playback start, and every resume after a hitstop pause).
//   - `waiting` on the element -> conductor.videoWaiting(side).
//
// `Fighter` fills a VideoRegistry with a lookup of its preloaded elements by (state, take). The lookup is
// by the take the conductor's plan dispatched, so the sampler watches exactly the clip the beats come from.
import { useCallback } from 'react';
import type { MutableRefObject } from 'react';
import type { FighterState } from '../characters/types';
import type { ExchangeConductor } from '../fight/exchangeConductor';
import type { Side } from '../fight/exchangePlan';

/** Per side: find the preloaded <video> of one take of one state (null if that take has no element). */
export type VideoLookup = (state: FighterState, take: number) => HTMLVideoElement | null;
export type VideoRegistry = Record<Side, VideoLookup | null>;

type RvfcMeta = { mediaTime: number; expectedDisplayTime?: number };
type RvfcVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number, meta: RvfcMeta) => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

/** Watch one side's take for one conductor. Returns the stop function (idempotent). */
export function watchVideo(
  registry: VideoRegistry,
  side: Side,
  state: FighterState,
  take: number,
  conductor: ExchangeConductor,
): () => void {
  const v = registry[side]?.(state, take) as RvfcVideo | null | undefined;
  if (!v) return () => {};
  let live = true;
  const onWaiting = (): void => {
    if (live) conductor.videoWaiting(side);
  };
  v.addEventListener('waiting', onWaiting);
  let handle: number | null = null;
  let onPlaying: (() => void) | null = null;
  if (typeof v.requestVideoFrameCallback === 'function') {
    const onFrame = (now: number, meta: RvfcMeta): void => {
      if (!live) return;
      conductor.videoSample({ side, mediaTimeS: meta.mediaTime, presentedPerf: meta.expectedDisplayTime ?? now, source: 'rvfc' });
      handle = v.requestVideoFrameCallback?.(onFrame) ?? null;
    };
    handle = v.requestVideoFrameCallback(onFrame);
  } else {
    onPlaying = (): void => {
      if (live) conductor.videoSample({ side, mediaTimeS: v.currentTime, presentedPerf: performance.now(), source: 'playing' });
    };
    v.addEventListener('playing', onPlaying);
  }
  return () => {
    if (!live) return;
    live = false;
    v.removeEventListener('waiting', onWaiting);
    if (onPlaying) v.removeEventListener('playing', onPlaying);
    if (handle !== null && typeof v.cancelVideoFrameCallback === 'function') v.cancelVideoFrameCallback(handle);
  };
}

/** The first animation frame after dispatch anchors the CSS paths (A5). Returns the cancel function. */
export function watchStageFrame(conductor: ExchangeConductor): () => void {
  if (typeof requestAnimationFrame !== 'function') return () => {};
  const id = requestAnimationFrame(() => conductor.stageFrame(performance.now()));
  return () => cancelAnimationFrame(id);
}

/** The hook form: a stable `watch(side, state, take, conductor)` bound to the Fighter registry. */
export function useVideoFrameSampler(
  registry: MutableRefObject<VideoRegistry>,
): (side: Side, state: FighterState, take: number, conductor: ExchangeConductor) => () => void {
  return useCallback(
    (side: Side, state: FighterState, take: number, conductor: ExchangeConductor) =>
      watchVideo(registry.current, side, state, take, conductor),
    [registry],
  );
}
