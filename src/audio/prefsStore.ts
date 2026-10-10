// The audio prefs store (spec §B `prefs.ts` consumer, WI-7): the ONE place the mute flag and the three levels live in memory.
//
// - `getAudioPrefs()` is the current snapshot (loaded once from localStorage, key `standoff.audio.v1`, corrupt-safe via prefs.ts).
// - `updateAudioPrefs(patch)` clamps, saves, and applies the result to the Web Audio graph (`applyPrefs`: a 10 ms ramp on the master /
//   music / ambience params), then notifies subscribers. It never throws: private mode, blocked storage, or no audio engine at all
//   only mean the setting is not remembered / not heard, never that a click handler fails.
// - `subscribeAudioPrefs` / `getAudioPrefs` are the two halves of React's useSyncExternalStore.
//
// RG-C5 / money: prefs are levels and a flag the PLAYER sets. Nothing here reads, derives or branches on a game value, a phase, a
// result or an amount; there is no function from game state to a level. The mute path is one param write in the backend and never
// touches the scheduler.

import { getAudioEngine } from './engine';
import { loadAudioPrefs, saveAudioPrefs, type AudioPrefs } from './prefs';

/** What a caller may change. Levels are clamped to [0, 1] on the way in. */
export type AudioPrefsPatch = Partial<Pick<AudioPrefs, 'muted' | 'master' | 'music' | 'ambience'>>;

function browserStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

const clamp01 = (x: number, fallback: number): number => (typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : fallback);

/** The three sliders of the control: store key and label, in display order. */
export const AUDIO_LEVEL_ROWS = Object.freeze([
  { key: 'master', label: 'MASTER' },
  { key: 'music', label: 'MUSIC' },
  { key: 'ambience', label: 'AMBIENCE' },
] as const);

/** A slider position (0-100, whole percent) as the store's patch. */
export function levelPatch(key: (typeof AUDIO_LEVEL_ROWS)[number]['key'], percent: number): AudioPrefsPatch {
  const v = Math.min(100, Math.max(0, Number.isFinite(percent) ? percent : 0)) / 100;
  if (key === 'master') return { master: v };
  if (key === 'music') return { music: v };
  return { ambience: v };
}

let current: AudioPrefs | null = null;
const listeners = new Set<() => void>();

export function getAudioPrefs(): AudioPrefs {
  if (!current) current = loadAudioPrefs(browserStorage());
  return current;
}

export function subscribeAudioPrefs(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function updateAudioPrefs(patch: AudioPrefsPatch): AudioPrefs {
  const prev = getAudioPrefs();
  const next: AudioPrefs = Object.freeze({
    v: 1,
    muted: typeof patch.muted === 'boolean' ? patch.muted : prev.muted,
    master: patch.master === undefined ? prev.master : clamp01(patch.master, prev.master),
    music: patch.music === undefined ? prev.music : clamp01(patch.music, prev.music),
    ambience: patch.ambience === undefined ? prev.ambience : clamp01(patch.ambience, prev.ambience),
  });
  current = next;
  // storage first: the backend, if it builds its graph after this, reads the same value back
  saveAudioPrefs(browserStorage(), next);
  try {
    getAudioEngine().web?.applyPrefs(next);
  } catch {
    // no engine / a broken backend: the setting still holds for the UI
  }
  for (const fn of [...listeners]) {
    try {
      fn();
    } catch {
      // a broken subscriber never reaches the click handler
    }
  }
  return next;
}

/** Tests only: forget the in-memory snapshot (the next read loads from storage again). */
export function resetAudioPrefsForTests(): void {
  current = null;
  listeners.clear();
}
