// Audio preferences storage (spec §B `prefs.ts`). Pure parsing; storage is injected.
//
// Key `standoff.audio.v1`, shape `{v:1, muted, master, music, ambience}`. Corrupt-safe: anything
// that is not a JSON object with `v === 1` yields the defaults; inside a v1 object each field is
// salvaged on its own (a bad field falls back to its default, levels are clamped to [0, 1]).
// Audio prefs are levels and a mute flag only; they never gate anything.

export const AUDIO_PREFS_KEY = 'standoff.audio.v1';

export interface AudioPrefs {
  readonly v: 1;
  readonly muted: boolean;
  /** User level multipliers in [0, 1], applied on top of the fixed bus gains. */
  readonly master: number;
  readonly music: number;
  readonly ambience: number;
}

export const DEFAULT_AUDIO_PREFS: AudioPrefs = Object.freeze({ v: 1, muted: false, master: 1, music: 1, ambience: 1 });

function level(x: unknown, fallback: number): number {
  if (typeof x !== 'number' || !Number.isFinite(x)) return fallback;
  return Math.min(1, Math.max(0, x));
}

export function parseAudioPrefs(raw: unknown): AudioPrefs {
  if (typeof raw !== 'string') return DEFAULT_AUDIO_PREFS;
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    return DEFAULT_AUDIO_PREFS;
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return DEFAULT_AUDIO_PREFS;
  const o = obj as Record<string, unknown>;
  if (o.v !== 1) return DEFAULT_AUDIO_PREFS;
  return Object.freeze({
    v: 1,
    muted: typeof o.muted === 'boolean' ? o.muted : DEFAULT_AUDIO_PREFS.muted,
    master: level(o.master, DEFAULT_AUDIO_PREFS.master),
    music: level(o.music, DEFAULT_AUDIO_PREFS.music),
    ambience: level(o.ambience, DEFAULT_AUDIO_PREFS.ambience),
  });
}

export function serializeAudioPrefs(p: AudioPrefs): string {
  return JSON.stringify({ v: 1, muted: p.muted, master: p.master, music: p.music, ambience: p.ambience });
}

/** Read prefs from a Storage-like object. Never throws (private mode, blocked storage). */
export function loadAudioPrefs(storage: Pick<Storage, 'getItem'> | null | undefined): AudioPrefs {
  try {
    return parseAudioPrefs(storage ? storage.getItem(AUDIO_PREFS_KEY) : null);
  } catch {
    return DEFAULT_AUDIO_PREFS;
  }
}

/** Write prefs. Returns false instead of throwing when storage is unavailable or full. */
export function saveAudioPrefs(storage: Pick<Storage, 'setItem'> | null | undefined, prefs: AudioPrefs): boolean {
  try {
    if (!storage) return false;
    storage.setItem(AUDIO_PREFS_KEY, serializeAudioPrefs(prefs));
    return true;
  } catch {
    return false;
  }
}
