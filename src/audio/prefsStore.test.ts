// The prefs store and the sound control (WI-7): persisted levels + a mute flag the PLAYER sets, applied to the audio graph, rendered by a
// prop-less component. Node-tested: localStorage is a stub, the engine a spy, the component is server-rendered to markup.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioPrefsControl } from './AudioPrefsControl';
import { type Engine, setEngineForTests } from './engine';
import { AUDIO_PREFS_KEY, DEFAULT_AUDIO_PREFS, parseAudioPrefs, type AudioPrefs } from './prefs';
import { AUDIO_LEVEL_ROWS, getAudioPrefs, levelPatch, resetAudioPrefsForTests, subscribeAudioPrefs, updateAudioPrefs } from './prefsStore';

const AUDIO_DIR = fileURLToPath(new URL('.', import.meta.url));

function memoryStorage(initial: Record<string, string> = {}): Storage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    get length() {
      return Object.keys(data).length;
    },
    clear: () => Object.keys(data).forEach((k) => delete data[k]),
    getItem: (k: string) => (k in data ? data[k] : null),
    key: (i: number) => Object.keys(data)[i] ?? null,
    removeItem: (k: string) => void delete data[k],
    setItem: (k: string, v: string) => void (data[k] = v),
  };
}

let applied: AudioPrefs[] = [];
function installEngine(): void {
  applied = [];
  setEngineForTests({ web: { applyPrefs: (p: AudioPrefs) => applied.push(p) } } as unknown as Engine);
}

beforeEach(() => {
  resetAudioPrefsForTests();
  installEngine();
});
afterEach(() => {
  vi.unstubAllGlobals();
  setEngineForTests(null);
  resetAudioPrefsForTests();
});

describe('prefsStore', () => {
  it('defaults when nothing is stored, and the snapshot is a STABLE reference (useSyncExternalStore requires it)', () => {
    vi.stubGlobal('localStorage', memoryStorage());
    expect(getAudioPrefs()).toEqual(DEFAULT_AUDIO_PREFS);
    expect(getAudioPrefs()).toBe(getAudioPrefs());
  });

  it('an update saves under standoff.audio.v1, applies to the graph, notifies subscribers once, and survives a "reload" (a fresh load from storage)', () => {
    const st = memoryStorage();
    vi.stubGlobal('localStorage', st);
    const seen: boolean[] = [];
    const off = subscribeAudioPrefs(() => seen.push(getAudioPrefs().muted));
    const next = updateAudioPrefs({ muted: true });
    expect(next).toMatchObject({ v: 1, muted: true, master: 1, music: 1, ambience: 1 });
    expect(JSON.parse(st.data[AUDIO_PREFS_KEY])).toEqual({ v: 1, muted: true, master: 1, music: 1, ambience: 1 });
    expect(AUDIO_PREFS_KEY).toBe('standoff.audio.v1');
    expect(applied).toEqual([next]);
    expect(seen).toEqual([true]);
    off();
    updateAudioPrefs({ muted: false });
    expect(seen).toEqual([true]); // unsubscribed
    // reload
    updateAudioPrefs({ muted: true, music: 0.4 });
    resetAudioPrefsForTests();
    expect(getAudioPrefs()).toMatchObject({ muted: true, music: 0.4, master: 1 });
  });

  it('levels are clamped to [0, 1]; NaN and non-numbers leave the old level; a patch changes only what it names', () => {
    vi.stubGlobal('localStorage', memoryStorage());
    expect(updateAudioPrefs({ master: 5 }).master).toBe(1);
    expect(updateAudioPrefs({ master: -2 }).master).toBe(0);
    expect(updateAudioPrefs({ music: 0.25 })).toMatchObject({ master: 0, music: 0.25, ambience: 1, muted: false });
    expect(updateAudioPrefs({ ambience: Number.NaN }).ambience).toBe(1);
    expect(updateAudioPrefs({ ambience: 'x' as unknown as number }).ambience).toBe(1);
    expect(updateAudioPrefs({ muted: 'yes' as unknown as boolean }).muted).toBe(false);
  });

  it('corrupt or foreign storage yields the defaults, field by field salvage inside a v1 object', () => {
    vi.stubGlobal('localStorage', memoryStorage({ [AUDIO_PREFS_KEY]: '{not json' }));
    expect(getAudioPrefs()).toEqual(DEFAULT_AUDIO_PREFS);
    resetAudioPrefsForTests();
    vi.stubGlobal('localStorage', memoryStorage({ [AUDIO_PREFS_KEY]: JSON.stringify({ v: 1, muted: true, master: 'loud', music: 7 }) }));
    expect(getAudioPrefs()).toEqual({ v: 1, muted: true, master: 1, music: 1, ambience: 1 });
    expect(parseAudioPrefs(JSON.stringify({ v: 2, muted: true }))).toEqual(DEFAULT_AUDIO_PREFS);
  });

  it('blocked storage (private mode: getItem / setItem throw, or no localStorage at all) never throws; the setting still holds in memory and still reaches the graph', () => {
    const boom = (): never => {
      throw new Error('SecurityError');
    };
    vi.stubGlobal('localStorage', { getItem: boom, setItem: boom });
    expect(() => getAudioPrefs()).not.toThrow();
    expect(() => updateAudioPrefs({ muted: true })).not.toThrow();
    expect(getAudioPrefs().muted).toBe(true);
    expect(applied[applied.length - 1]?.muted).toBe(true);
    resetAudioPrefsForTests();
    vi.unstubAllGlobals();
    expect(() => updateAudioPrefs({ music: 0.3 })).not.toThrow();
  });

  it('a missing or broken engine / a throwing subscriber never reaches the click handler', () => {
    vi.stubGlobal('localStorage', memoryStorage());
    setEngineForTests({ web: null } as unknown as Engine);
    expect(() => updateAudioPrefs({ muted: true })).not.toThrow();
    setEngineForTests({ web: { applyPrefs: () => { throw new Error('boom'); } } } as unknown as Engine);
    const calls: number[] = [];
    subscribeAudioPrefs(() => { throw new Error('subscriber'); });
    subscribeAudioPrefs(() => calls.push(1));
    expect(() => updateAudioPrefs({ muted: false })).not.toThrow();
    expect(calls).toEqual([1]); // the second subscriber still ran
  });

  it('the store reads nothing from the game: its imports are the engine and prefs only', () => {
    const src = readFileSync(join(AUDIO_DIR, 'prefsStore.ts'), 'utf8');
    const specs = [...src.matchAll(/from '([^']+)'/g)].map((m) => m[1]).sort();
    expect(specs).toEqual(['./engine', './prefs']);
  });
});

describe('AudioPrefsControl (server-rendered)', () => {
  const html = (): string => renderToStaticMarkup(createElement(AudioPrefsControl));

  it('is prop-less (the only way a game value could enter is closed) and a single exported function', async () => {
    expect(AudioPrefsControl.length).toBe(0);
    expect(Object.keys(await import('./AudioPrefsControl')).sort()).toEqual(['AudioPrefsControl']); // only the component: React Fast Refresh can hot-update it
    const src = readFileSync(join(AUDIO_DIR, 'AudioPrefsControl.tsx'), 'utf8');
    const specs = [...src.matchAll(/from '([^']+)'/g)].map((m) => m[1]).sort();
    expect(specs).toEqual(['./prefsStore', 'react']);
  });

  it('renders the mute toggle UNPRESSED and the levels closed by default (the sound is on)', () => {
    vi.stubGlobal('localStorage', memoryStorage());
    const out = html();
    expect(out).toContain('role="group"');
    expect(out).toContain('aria-label="Sound"');
    expect(out).toMatch(/<button[^>]*class="fr-audio-btn fr-audio-mute"[^>]*aria-pressed="false"/);
    expect(out).toContain('aria-label="Mute sound"');
    expect(out).toMatch(/aria-expanded="false"/);
    expect(out).not.toContain('class="fr-audio-panel"');
    expect(out).not.toContain('aria-controls');
  });

  it('renders the mute toggle PRESSED when the stored setting is muted (persistence reaches the first paint)', () => {
    vi.stubGlobal('localStorage', memoryStorage({ [AUDIO_PREFS_KEY]: JSON.stringify({ v: 1, muted: true, master: 1, music: 1, ambience: 1 }) }));
    expect(html()).toMatch(/class="fr-audio-btn fr-audio-mute"[^>]*aria-pressed="true"/);
  });

  it('the three level rows are master, music, ambience, in that order, each a 0-100 slider; a slider position maps to the store patch', () => {
    expect(AUDIO_LEVEL_ROWS.map((r) => r.key)).toEqual(['master', 'music', 'ambience']);
    expect(levelPatch('master', 50)).toEqual({ master: 0.5 });
    expect(levelPatch('music', 100)).toEqual({ music: 1 });
    expect(levelPatch('ambience', 0)).toEqual({ ambience: 0 });
    expect(levelPatch('master', 250)).toEqual({ master: 1 });
    expect(levelPatch('music', -5)).toEqual({ music: 0 });
    expect(levelPatch('ambience', Number.NaN)).toEqual({ ambience: 0 });
    expect(Object.isFrozen(AUDIO_LEVEL_ROWS)).toBe(true);
  });

  it('the wiring: the mute button toggles the store\'s CURRENT value, the sliders write through updateAudioPrefs, nothing else is called', () => {
    const src = readFileSync(join(AUDIO_DIR, 'AudioPrefsControl.tsx'), 'utf8').replace(/\/\/.*$/gm, '');
    expect(src).toMatch(/onClick=\{\(\) => updateAudioPrefs\(\{ muted: !getAudioPrefs\(\)\.muted \}\)\}/);
    expect(src).toMatch(/onChange=\{\(e\) => updateAudioPrefs\(levelPatch\(row\.key, Number\(e\.currentTarget\.value\)\)\)\}/);
    expect(src).not.toMatch(/\b(play[A-Z]\w*|scheduleCue|getAudioEngine|fireProviderCue)\b/); // it makes no sound of its own
  });
});

describe('the control cannot be hidden, dimmed or varied from the stylesheet either (the CSS half of "mute never depends on the game")', () => {
  const css = readFileSync(join(AUDIO_DIR, '..', 'ui', 'fight.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selectors: m[1].split(',').map((x) => x.trim()), body: m[2] }));
  const audioRules = rules.filter((r) => r.selectors.some((x) => x.includes('fr-audio')));
  // every selector that names the control is the control OWN class (optionally with its own state: hover, focus, aria-pressed / aria-expanded, a descendant of its own)
  const OWN = /^\.fr-audio(?:-[a-z]+)*(?:\[aria-(?:pressed|expanded)='true'\])?(?::hover|:focus-visible)?(?: \.fr-audio(?:-[a-z]+)*)?$/;
  // and nothing in those rules can remove it from sight or from the pointer
  const HIDING = /display\s*:\s*none|visibility\s*:|opacity\s*:|pointer-events\s*:|clip(?:-path)?\s*:|(?:^|;)\s*(?:width|height|max-width|max-height)\s*:\s*0|scale\(\s*0|translate/;

  it('liveness: the stylesheet has the control rules (a scan of nothing proves nothing)', () => {
    expect(audioRules.length).toBeGreaterThanOrEqual(8);
    expect(audioRules.some((r) => r.selectors.includes('.fr-audio'))).toBe(true);
  });

  it('every selector naming the control is its own class (no ancestor, sibling, state-of-the-game or :has() context), and no such rule hides, fades or disables it', () => {
    const bad = audioRules.flatMap((r) => r.selectors.filter((x) => x.includes('fr-audio') && !OWN.test(x)));
    expect(bad).toEqual([]);
    const hiding = audioRules.filter((r) => HIDING.test(r.body)).map((r) => r.selectors.join(', '));
    expect(hiding).toEqual([]);
    // the only transform on the control is the chevron's turn-over while the levels are open (a rotate, never a hide or a move)
    const transforms = audioRules.flatMap((r) => [...r.body.matchAll(/transform\s*:\s*([^;]+);/g)].map((m) => `${r.selectors.join(', ')} => ${m[1].trim()}`));
    expect(transforms).toEqual([".fr-audio-more[aria-expanded='true'] .fr-audio-icon => rotate(180deg)"]);
  });

  it('positive controls: the same scan flags a money-state selector, a sibling selector and a hiding declaration', () => {
    expect(OWN.test('.fr-stage.fr-ko-zoom ~ .fr-audio')).toBe(false);
    expect(OWN.test('.fr-viewport[data-phase="matchEnd"] .fr-audio')).toBe(false);
    expect(OWN.test('.fr-audio:has(.x)')).toBe(false);
    expect(OWN.test('.fr-audio')).toBe(true);
    expect(OWN.test(".fr-audio-mute[aria-pressed='true']")).toBe(true);
    expect(HIDING.test('display: none;')).toBe(true);
    expect(HIDING.test('opacity: 0.2;')).toBe(true);
    expect(HIDING.test('pointer-events: none;')).toBe(true);
    expect(HIDING.test('transform: scale(0);')).toBe(true);
    expect(HIDING.test('min-width: 44px; border: 1px solid red;')).toBe(false);
  });

  it('no rule anywhere keys a hide / fade on a game phase for the control subtree (a `[data-phase=...]` or sibling rule mentioning it would have shown up above)', () => {
    expect(rules.filter((r) => r.selectors.some((x) => /data-phase/.test(x) && x.includes('fr-audio'))).length).toBe(0);
  });
});
