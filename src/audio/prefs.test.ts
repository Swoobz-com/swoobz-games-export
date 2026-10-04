import { describe, expect, it } from 'vitest';
import {
  AUDIO_PREFS_KEY,
  DEFAULT_AUDIO_PREFS,
  loadAudioPrefs,
  parseAudioPrefs,
  saveAudioPrefs,
  serializeAudioPrefs,
  type AudioPrefs,
} from './prefs';

function memStorage(init: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(init));
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    key: (i: number) => [...m.keys()][i] ?? null,
    removeItem: (k: string) => void m.delete(k),
    setItem: (k: string, val: string) => void m.set(k, val),
  };
}

describe('audio prefs', () => {
  it('key and default shape', () => {
    expect(AUDIO_PREFS_KEY).toBe('standoff.audio.v1');
    expect(DEFAULT_AUDIO_PREFS).toEqual({ v: 1, muted: false, master: 1, music: 1, ambience: 1 });
    expect(Object.isFrozen(DEFAULT_AUDIO_PREFS)).toBe(true);
  });

  it('round-trips a valid v1 payload', () => {
    const p: AudioPrefs = { v: 1, muted: true, master: 0.5, music: 0.25, ambience: 0 };
    expect(parseAudioPrefs(serializeAudioPrefs(p))).toEqual(p);
  });

  it('positive control: a valid non-default payload is NOT the default (the parser reads it)', () => {
    expect(parseAudioPrefs('{"v":1,"muted":true,"master":0.3,"music":0.2,"ambience":0.1}')).not.toEqual(DEFAULT_AUDIO_PREFS);
  });

  it('corrupt-safe: every non-v1 / non-object / non-JSON input yields the defaults', () => {
    const bad: unknown[] = [
      null,
      undefined,
      42,
      '',
      'not json',
      '{',
      'null',
      '[]',
      '[1,2]',
      '"str"',
      '42',
      'true',
      '{}',
      '{"v":2,"muted":true}',
      '{"v":"1","muted":true}',
      '{"muted":true}',
    ];
    for (const raw of bad) expect(parseAudioPrefs(raw)).toEqual(DEFAULT_AUDIO_PREFS);
  });

  it('inside a v1 object each field is salvaged on its own and levels are clamped to [0, 1]', () => {
    expect(parseAudioPrefs('{"v":1,"muted":"yes","master":2,"music":-1,"ambience":"x"}')).toEqual({
      v: 1,
      muted: false,
      master: 1,
      music: 0,
      ambience: 1,
    });
    expect(parseAudioPrefs('{"v":1,"muted":true,"master":null}')).toEqual({ v: 1, muted: true, master: 1, music: 1, ambience: 1 });
    // NaN/Infinity cannot be expressed in JSON; 1e999 parses to Infinity → default.
    expect(parseAudioPrefs('{"v":1,"master":1e999}').master).toBe(1);
  });

  it('load/save go through the key and never throw', () => {
    const s = memStorage();
    expect(loadAudioPrefs(s)).toEqual(DEFAULT_AUDIO_PREFS);
    const p: AudioPrefs = { v: 1, muted: true, master: 0.7, music: 0.4, ambience: 0.2 };
    expect(saveAudioPrefs(s, p)).toBe(true);
    expect(s.getItem(AUDIO_PREFS_KEY)).toBe(serializeAudioPrefs(p));
    expect(loadAudioPrefs(s)).toEqual(p);

    const throwing = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
    };
    expect(loadAudioPrefs(throwing)).toEqual(DEFAULT_AUDIO_PREFS);
    expect(saveAudioPrefs(throwing, p)).toBe(false);
    expect(loadAudioPrefs(null)).toEqual(DEFAULT_AUDIO_PREFS);
    expect(saveAudioPrefs(null, p)).toBe(false);
  });
});
