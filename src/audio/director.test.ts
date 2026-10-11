// WI-8 (AUDIO-SPEC G1 `director.test.ts`, H row 8): the full phase -> scene table, the preload policy (title fetches nothing; charSelect
// fetches the select / confirm sets of EXACTLY the selectable roster; the friend opponent only once its id is known), a repeated scene is a
// no-op, the bar maths, and the runtime (bedDirector.ts) over a recording fake backend: bar-boundary changes, no restart between rounds,
// the ambience fades, the StrictMode double mount, the deferred unmount fade, pending-until-ready, superseded changes, and a throwing backend.
import { describe, expect, it } from 'vitest';
import {
  AMBIENCE_FADE_IN_S,
  AMBIENCE_FADE_OUT_S,
  ambienceFor,
  FADE_IN_S,
  MATCH_PHASES,
  MAX_WAIT_S,
  MIN_LEAD_S,
  musicLoopFor,
  musicSceneFor,
  nextBarTime,
  preloadSetFor,
  preloadSetFrom,
  sceneChanges,
  sceneTransition,
  UNMOUNT_FADE_S,
  XFADE_MAX_S,
  type PreloadTables,
} from './director';
import { BedDirector, type BedBackend, type BedBus, type BedRetain, type DirectorRequest } from './bedDirector';
import { THROWING_BED_BACKEND } from './engine';
import { AMBIENCE_LOOPS, LOOP_STATUS, MUSIC_LOOPS, type LoopRef } from './loops';
import type { AudioPhase } from './gameAudio';
import { ARENAS } from '../arenas/arenas';

const ALL_PHASES: readonly AudioPhase[] = ['title', 'mode', 'campaignMap', 'charSelect', 'stake', 'vsIntro', 'roundIntro', 'fightBanner', 'picking', 'reveal', 'resolve', 'roundEnd', 'matchEnd'];

describe('director: the spec D scene table', () => {
  // spec D: title, mode -> menu / -; campaignMap -> map / map; charSelect, stake -> select / -; vsIntro..roundEnd -> arena / arena; matchEnd -> menu / -
  const WANT: Record<AudioPhase, [string, string | null]> = {
    title: ['menu', null],
    mode: ['menu', null],
    campaignMap: ['map', 'map'],
    charSelect: ['select', null],
    stake: ['select', null],
    vsIntro: ['arena:docks', 'arena:docks'],
    roundIntro: ['arena:docks', 'arena:docks'],
    fightBanner: ['arena:docks', 'arena:docks'],
    picking: ['arena:docks', 'arena:docks'],
    reveal: ['arena:docks', 'arena:docks'],
    resolve: ['arena:docks', 'arena:docks'],
    roundEnd: ['arena:docks', 'arena:docks'],
    matchEnd: ['menu', null],
  };
  it('every phase of the provider union maps exactly as the table says (the wager screen included)', () => {
    expect(Object.keys(WANT).sort()).toEqual([...ALL_PHASES].sort());
    for (const p of ALL_PHASES) expect([musicSceneFor(p, 'docks'), ambienceFor(p, 'docks')], p).toEqual(WANT[p]);
  });
  it('the arena scene is the arena id, for every arena, and one scene spans vsIntro..roundEnd (no restart between rounds)', () => {
    for (const a of ARENAS) {
      const scenes = new Set(MATCH_PHASES.map((p) => musicSceneFor(p, a.id)));
      expect([...scenes]).toEqual([`arena:${a.id}`]);
      expect(ambienceFor('vsIntro', a.id)).toBe(`arena:${a.id}`);
    }
  });
  it('a loop exists for every scene and bed the table can name (11 music, 11 ambience): map plays the menu cue, moat has no music', () => {
    expect(LOOP_STATUS).toBe('pilot');
    for (const p of ALL_PHASES) {
      for (const a of ARENAS) {
        const loop = musicLoopFor(musicSceneFor(p, a.id));
        if (a.id === 'moat' && MATCH_PHASES.includes(p)) expect(loop, `${p}/${a.id}: ambience only`).toBeNull();
        else expect(loop, `${p}/${a.id}`).not.toBeNull();
        const bed = ambienceFor(p, a.id);
        if (bed) expect(AMBIENCE_LOOPS[bed], `${p}/${a.id}`).toBeDefined();
      }
    }
    expect(Object.keys(MUSIC_LOOPS)).toHaveLength(11);
    expect(MUSIC_LOOPS['arena:moat']).toBeUndefined();
    expect(Object.keys(AMBIENCE_LOOPS)).toHaveLength(11);
  });
  it('the map cue falls back to the menu cue while no map asset exists', () => {
    const menu = MUSIC_LOOPS.menu;
    const { map: _drop, ...noMap } = MUSIC_LOOPS;
    void _drop;
    expect(musicLoopFor('map', noMap)).toBe(menu);
    expect(MUSIC_LOOPS.map).toBeUndefined(); // no map track was chosen: the live table plays the menu cue
    expect(musicLoopFor('map')).toBe(MUSIC_LOOPS.menu);
    expect(musicLoopFor('arena:nowhere')).toBeNull();
  });
  it('requesting the scene that plays is a no-op; any other is a change', () => {
    expect(sceneChanges('menu', 'menu')).toBe(false);
    expect(sceneChanges('menu', 'select')).toBe(true);
    expect(sceneChanges(null, 'menu')).toBe(true);
    expect(sceneChanges(null, null)).toBe(false);
  });
});

describe('director: the preload policy (spec C)', () => {
  const ref = (url: string): LoopRef => ({ url, samples: 9600, sampleRate: 48000, bpm: 100, beatsPerBar: 4, loopStartS: 0, loopEndS: 0.2, lufsI: -24, tpDb: -6, bytes: 1 });
  const T: PreloadTables = {
    uiUrls: ['ui/a', 'ui/b'],
    voiceUrls: ['voice/fight'],
    fighterUrls: (id) => [`f/${id}/hit`, `f/${id}/select`, `f/${id}/confirm`],
    fighterSelectUrls: (id) => [`f/${id}/select`, `f/${id}/confirm`],
    music: { menu: ref('m/menu'), map: ref('m/map'), select: ref('m/select'), 'arena:docks': ref('m/docks') },
    ambience: { map: ref('a/map'), 'arena:docks': ref('a/docks') },
  };
  const set = (phase: AudioPhase, p2: string | null = 'sora-yari', sel: readonly string[] = ['gargoyle-spear', 'lich-scythe', 'oni-tetsubo']): string[] =>
    [...preloadSetFrom(T, phase, 'gargoyle-spear', p2, 'docks', sel)].sort();

  it('title fetches NOTHING (boot = 0 audio bytes), with the fixture and with the live tables', () => {
    expect(set('title')).toEqual([]);
    expect(preloadSetFor('title', 'gargoyle-spear', 'sora-yari', 'docks', ['gargoyle-spear'])).toEqual([]);
  });
  it('leaving title: the UI set, the voice lines and the menu cue', () => {
    expect(set('mode')).toEqual(['m/menu', 'ui/a', 'ui/b', 'voice/fight']);
  });
  it('campaignMap adds the map music and the map ambience', () => {
    expect(set('campaignMap')).toEqual(['a/map', 'm/map', 'm/menu', 'ui/a', 'ui/b', 'voice/fight']);
  });
  it('charSelect adds the select / confirm samples of EXACTLY the selectable ids (no locked boss, no other fighter) and the select cue', () => {
    const s = set('charSelect', null, ['lich-scythe', 'oni-tetsubo']);
    const fighters = s.filter((u) => u.startsWith('f/'));
    expect(fighters).toEqual(['f/lich-scythe/confirm', 'f/lich-scythe/select', 'f/oni-tetsubo/confirm', 'f/oni-tetsubo/select']);
    expect(s).toContain('m/select');
    expect(s.some((u) => u.includes('/hit'))).toBe(false);
  });
  it('the wager screen: both fighter sets, the arena music and ambience; the friend opponent ONLY once its id is known', () => {
    const known = set('stake', 'sora-yari');
    expect(known).toEqual(expect.arrayContaining(['f/gargoyle-spear/hit', 'f/sora-yari/hit', 'm/docks', 'a/docks', 'm/select']));
    const unknown = set('stake', null);
    expect(unknown.some((u) => u.startsWith('f/sora-yari'))).toBe(false);
    expect(unknown).toContain('f/gargoyle-spear/hit');
  });
  it('every match phase carries the arena loops; matchEnd still carries the menu cue', () => {
    for (const p of MATCH_PHASES) expect(set(p), p).toEqual(expect.arrayContaining(['m/docks', 'a/docks']));
    expect(set('matchEnd')).toContain('m/menu');
  });
  it('live tables: only the bed loops contribute (the fighter / UI / voice manifests are status synth until WI-9)', () => {
    expect(preloadSetFor('mode', 'gargoyle-spear', null, 'docks', [])).toEqual([MUSIC_LOOPS.menu.url]);
    expect([...preloadSetFor('vsIntro', 'gargoyle-spear', 'sora-yari', 'sanctum', [])].sort()).toEqual([MUSIC_LOOPS.menu.url, MUSIC_LOOPS['arena:sanctum'].url, AMBIENCE_LOOPS['arena:sanctum'].url].sort());
  });
});

describe('director: the spec D / E timings are pinned to their literal values', () => {
  it('lead 50 ms, wait cap 2 s, crossfade cap 1.5 s, fade-in 50 ms, ambience in 1.5 s / out 2 s, unmount 300 ms', () => {
    expect([MIN_LEAD_S, MAX_WAIT_S, XFADE_MAX_S, FADE_IN_S, AMBIENCE_FADE_IN_S, AMBIENCE_FADE_OUT_S, UNMOUNT_FADE_S]).toEqual([0.05, 2, 1.5, 0.05, 1.5, 2, 0.3]);
  });
});

describe('director: bar maths', () => {
  it('nextBarTime is the first grid line at or after now + lead', () => {
    expect(nextBarTime(10, 0, 2.4)).toBeCloseTo(12, 9); // 10.05 -> the 5th line, 12.0
    expect(nextBarTime(11.94, 0, 2.4)).toBeCloseTo(12, 9); // 11.99 <= 12.0
    expect(nextBarTime(11.96, 0, 2.4)).toBeCloseTo(14.4, 9); // 12.01 > 12.0: the line after
    expect(nextBarTime(1, 5, 2.4)).toBe(5); // a grid that starts later is its own first line
  });
  it('sceneTransition takes the next BAR when it is within min(bar, 2 s), else the next BEAT', () => {
    const g = { anchorCtx: 0, bpm: 96, beatsPerBar: 4 }; // bar 2.5 s, beat 0.625 s
    const a = sceneTransition(1.0, g);
    expect(a.on).toBe('bar');
    expect(a.atCtx).toBeCloseTo(2.5, 9);
    expect(a.fadeOutS).toBe(XFADE_MAX_S);
    expect(a.fadeInS).toBe(FADE_IN_S);
    const b = sceneTransition(2.6, g); // next bar 5.0 is 2.4 s away > 2 s: the next beat, 3.125
    expect(b.on).toBe('beat');
    expect(b.atCtx).toBeCloseTo(3.125, 9);
    expect(sceneTransition(1, null)).toMatchObject({ on: 'start', atCtx: 1 + MIN_LEAD_S, fadeOutS: 0 });
    expect(sceneTransition(0, { anchorCtx: 0, bpm: 200, beatsPerBar: 4 }).fadeOutS).toBeCloseTo(1.2, 9); // min(1 bar, 1.5 s)
  });
  it('property: over 4000 requests at every tempo of the band, the wait is >= the lead and <= 2 s, and the change lands on a grid line', () => {
    let seed = 7;
    const rnd = (): number => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 4000; i += 1) {
      const bpm = [90, 96, 100, 110][i % 4];
      const anchor = rnd() * 3;
      const now = anchor + rnd() * 40;
      const t = sceneTransition(now, { anchorCtx: anchor, bpm, beatsPerBar: 4 });
      const period = t.on === 'bar' ? (240 / bpm) : 60 / bpm;
      expect(t.waitS).toBeGreaterThanOrEqual(MIN_LEAD_S - 1e-9);
      expect(t.waitS).toBeLessThanOrEqual(MAX_WAIT_S + 1e-9);
      const k = (t.atCtx - anchor) / period;
      expect(Math.abs(k - Math.round(k))).toBeLessThan(1e-6);
      // it is a bar exactly when the next bar is within the cap
      const bar = nextBarTime(now, anchor, 240 / bpm);
      expect(t.on === 'bar').toBe(bar - now <= Math.min(240 / bpm, MAX_WAIT_S) + 1e-9);
    }
  });
});

// ---- the runtime over a recording fake backend ----------------------------------------------------------------------------------------
interface StartRec {
  bus: BedBus;
  url: string;
  at: number;
  fadeIn: number;
  fade: { at: number; s: number } | null;
  stopped: boolean;
}
function rig(opts: { running?: boolean; loaded?: boolean; bias?: number } = {}) {
  const starts: StartRec[] = [];
  const loads: string[] = [];
  const loaded = new Set<string>(opts.loaded === false ? [] : [...Object.values(MUSIC_LOOPS), ...Object.values(AMBIENCE_LOOPS)].map((r) => r.url));
  const timers: Array<() => void> = [];
  const retains: BedRetain[] = [];
  const st = { running: opts.running ?? true, now: 10, ready: (): void => undefined };
  const be: BedBackend = {
    bedsRunning: () => st.running,
    bedCtxNow: () => st.now,
    hasLoop: (u) => loaded.has(u),
    loadLoop: (u) => void loads.push(u),
    startLoop: (bus, url, _ref, at, fadeIn) => {
      const r: StartRec = { bus, url, at, fadeIn, fade: null, stopped: false };
      starts.push(r);
      return { startCtx: at, fadeOut: (t, s) => void (r.fade = { at: t, s }), stop: () => void (r.stopped = true) };
    },
    setOnBedsReady: (fn) => void (st.ready = fn),
    retainLoops: (k) => void retains.push(k),
  };
  const d = new BedDirector(be, true, opts.bias ?? 0, {
    set: (fn) => {
      timers.push(fn);
      return timers.length as unknown as ReturnType<typeof setTimeout>;
    },
    clear: (h) => {
      timers[(h as unknown as number) - 1] = () => undefined;
    },
  });
  const req = (phase: AudioPhase, arenaId = 'docks'): DirectorRequest => ({ phase, arenaId, p1Id: 'gargoyle-spear', p2Id: phase === 'charSelect' ? null : 'sora-yari', selectableIds: ['gargoyle-spear'] });
  const flush = (): void => {
    const q = timers.splice(0);
    q.forEach((f) => f());
  };
  return { d, be, st, starts, loads, loaded, retains, req, flush, music: () => starts.filter((s) => s.bus === 'music'), amb: () => starts.filter((s) => s.bus === 'ambience') };
}

describe('bedDirector: the runtime', () => {
  it('the first scene starts MIN_LEAD_S from now with the 50 ms fade-in, on the music bus; title plays the menu cue', () => {
    const r = rig();
    r.d.update(r.req('title'));
    expect(r.music()).toHaveLength(1);
    expect(r.music()[0]).toMatchObject({ url: MUSIC_LOOPS.menu.url, fadeIn: FADE_IN_S });
    expect(r.music()[0].at).toBeCloseTo(10 + MIN_LEAD_S, 9);
    expect(r.amb()).toHaveLength(0);
  });
  it('a scene change WAITS for the outgoing loop\'s bar line: the incoming starts there and the outgoing fades there over min(1 bar, 1.5 s)', () => {
    const r = rig();
    r.d.update(r.req('mode'));
    const menu = r.music()[0]; // anchored at 10.05; the bar is the menu loop's own
    const bar = 240 / (MUSIC_LOOPS.menu.bpm as number);
    r.st.now = 11.0;
    r.d.update(r.req('charSelect'));
    const sel = r.music()[1];
    expect(sel.url).toBe(MUSIC_LOOPS.select.url);
    expect(sel.at).toBeCloseTo(10.05 + bar, 9); // the next bar line, within 2 s of the request
    expect(menu.fade?.at).toBeCloseTo(sel.at, 9);
    expect(menu.fade?.s).toBe(XFADE_MAX_S);
    expect(sel.fadeIn).toBe(FADE_IN_S);
  });
  it('past the cap the change takes the next BEAT of the outgoing grid', () => {
    const r = rig();
    r.d.update(r.req('mode')); // menu at anchor 10.05 on its own grid
    const bar = 240 / (MUSIC_LOOPS.menu.bpm as number);
    const beat = bar / 4;
    r.st.now = 10.05 + bar + 0.05; // just past a bar line: the next bar is bar - 0.05 s away, over the 2 s cap, so the next beat is taken
    expect(bar - 0.05).toBeGreaterThan(MAX_WAIT_S);
    r.d.update(r.req('charSelect'));
    expect(r.music()[1].at).toBeCloseTo(10.05 + bar + beat, 9);
  });
  it('NO restart between rounds: vsIntro .. roundEnd .. next round is ONE arena start and ONE ambience start, every repeat a no-op', () => {
    const r = rig();
    r.d.update(r.req('charSelect'));
    for (const p of ['stake', 'vsIntro', 'roundIntro', 'fightBanner', 'picking', 'reveal', 'resolve', 'roundEnd', 'roundIntro', 'fightBanner', 'picking', 'reveal', 'resolve', 'roundEnd'] as AudioPhase[]) {
      r.st.now += 1;
      r.d.update(r.req(p));
      r.d.update(r.req(p)); // the StrictMode double effect / a re-render
    }
    expect(r.music().filter((s) => s.url === MUSIC_LOOPS['arena:docks'].url)).toHaveLength(1);
    expect(r.amb()).toHaveLength(1);
    expect(r.d.debugState()?.starts).toEqual({ 'music:select': 1, 'music:arena:docks': 1, 'ambience:arena:docks': 1 });
  });
  it('ambience fades IN over 1.5 s at vsIntro and OUT over 2 s at matchEnd (while the music goes to the menu cue on the bar)', () => {
    const r = rig();
    r.d.update(r.req('stake'));
    r.st.now = 12;
    r.d.update(r.req('vsIntro'));
    const a = r.amb()[0];
    expect(a).toMatchObject({ url: AMBIENCE_LOOPS['arena:docks'].url, fadeIn: AMBIENCE_FADE_IN_S });
    expect(a.at).toBeCloseTo(12 + MIN_LEAD_S, 9);
    r.st.now = 40;
    r.d.update(r.req('matchEnd'));
    expect(a.fade).toEqual({ at: 40, s: AMBIENCE_FADE_OUT_S });
    expect(r.music()[r.music().length - 1]?.url).toBe(MUSIC_LOOPS.menu.url);
  });
  it('StrictMode double mount (update, acquire, release, update, acquire): one start, no fade, and the deferred release is cancelled', () => {
    const r = rig();
    r.d.update(r.req('mode'));
    r.d.acquire();
    r.d.release(); // StrictMode cleanup
    r.d.update(r.req('mode')); // re-run
    r.d.acquire();
    r.flush();
    expect(r.music()).toHaveLength(1);
    expect(r.music()[0].fade).toBeNull();
    expect(r.music()[0].stopped).toBe(false);
  });
  it('unmount fades music AND ambience over 300 ms, one task later (never synchronously)', () => {
    const r = rig();
    r.d.acquire();
    r.d.update(r.req('vsIntro'));
    r.st.now = 20;
    r.d.release();
    expect(r.music()[0].fade).toBeNull(); // not yet: a StrictMode re-mount may still cancel it
    r.flush();
    expect(r.music()[0].fade).toEqual({ at: 20, s: UNMOUNT_FADE_S });
    expect(r.amb()[0].fade).toEqual({ at: 20, s: UNMOUNT_FADE_S });
  });
  it('not ready (no context / suspended / not decoded): nothing starts, the loop is requested, and it starts when the backend reports ready', () => {
    const r = rig({ running: false, loaded: false });
    r.d.update(r.req('mode'));
    expect(r.music()).toHaveLength(0);
    expect(r.loads).toContain(MUSIC_LOOPS.menu.url);
    r.st.running = true;
    r.st.ready();
    expect(r.music()).toHaveLength(0); // still not decoded
    r.loaded.add(MUSIC_LOOPS.menu.url);
    r.st.ready();
    expect(r.music()).toHaveLength(1);
  });
  it('the wait counts from the REQUEST: a loop that decodes late keeps the 2 s deadline (the bar 2.25 s after the ask is refused for the beat)', () => {
    const r = rig();
    r.d.update(r.req('mode')); // menu at 10.05 on its own grid
    const bar = 240 / (MUSIC_LOOPS.menu.bpm as number);
    const beat = bar / 4;
    const nextBar = 10.05 + 2 * bar;
    r.loaded.delete(MUSIC_LOOPS.select.url); // the select loop is still decoding when it is asked for
    const ask = nextBar - (MAX_WAIT_S + 0.45); // the bar is 2.45 s after the ask: over the cap
    r.st.now = ask;
    r.d.update(r.req('charSelect'));
    expect(r.music()).toHaveLength(1);
    r.st.now = nextBar - 1.85; // ready: from NOW the bar is 1.85 s away, but it is 2.45 s after the ask
    r.loaded.add(MUSIC_LOOPS.select.url);
    r.st.ready();
    const k = Math.ceil((r.st.now + MIN_LEAD_S - 10.05) / beat - 1e-9);
    expect(r.music()[1].at).toBeCloseTo(10.05 + k * beat, 9); // the next beat, not the bar
    const row = r.d.debugState()?.transitions.find((t) => t.bus === 'music' && t.to === 'select');
    expect(row?.on).toBe('beat');
    expect(row?.requestCtx).toBe(ask);
    expect(row?.waitS).toBeCloseTo(10.05 + k * beat - ask, 9);
  });
  it('the map shares the menu loop: no restart, the scene is only relabelled; the moat has no music: the playing loop fades out, nothing starts, the ambience does', () => {
    const r = rig();
    r.d.update(r.req('mode'));
    r.st.now = 11;
    r.d.update(r.req('campaignMap'));
    expect(r.music()).toHaveLength(1);
    expect(r.music()[0].fade).toBeNull();
    expect(r.d.debugState()?.music).toMatchObject({ scene: 'map', url: MUSIC_LOOPS.menu.url });
    expect(r.amb()).toHaveLength(1);
    r.st.now = 20;
    r.d.update(r.req('vsIntro', 'moat'));
    expect(r.music()).toHaveLength(1); // no moat loop started
    expect(r.music()[0].fade).not.toBeNull(); // the map/menu loop leaves
    expect(r.d.debugState()?.music).toBeNull();
    expect(r.amb().map((s) => s.url)).toContain(AMBIENCE_LOOPS['arena:moat'].url);
  });
  it('the title phase fetches nothing: the menu cue it names waits for the preload set of the next phase', () => {
    const r = rig({ running: false, loaded: false });
    r.d.update(r.req('title'));
    expect(r.loads).toEqual([]);
    expect(r.music()).toHaveLength(0);
  });
  it('a change superseded before it sounds is stopped unheard and the newer scene takes its slot', () => {
    const r = rig();
    r.d.update(r.req('mode')); // menu at 10.05
    r.st.now = 11;
    r.d.update(r.req('charSelect')); // select scheduled at 12.45
    const sel = r.music()[1];
    r.st.now = 11.5;
    r.d.update(r.req('vsIntro')); // before 12.45
    expect(sel.stopped).toBe(true);
    expect(r.music()[2].url).toBe(MUSIC_LOOPS['arena:docks'].url);
    expect(r.music()[2].at).toBeCloseTo(sel.at, 9);
  });
  it('a backend that THROWS never throws out of update / acquire / release / pump', () => {
    const boom = (): never => {
      throw new Error('boom');
    };
    const be: BedBackend = { bedsRunning: boom, bedCtxNow: boom, hasLoop: boom, loadLoop: boom, startLoop: boom, setOnBedsReady: boom, retainLoops: boom };
    const d = new BedDirector(be, true);
    expect(() => {
      d.update({ phase: 'mode', arenaId: 'docks', p1Id: 'gargoyle-spear', p2Id: null, selectableIds: [] });
      d.acquire();
      d.release();
      d.pump();
    }).not.toThrow();
    expect(d.debugState()?.errors).toBeGreaterThan(0);
  });
  it('the debug bias (positive control of the live gate) moves a music change by exactly that much; 0 by default', () => {
    const r = rig({ bias: 0.02 });
    r.d.update(r.req('mode'));
    expect(r.music()[0].at).toBeCloseTo(10 + MIN_LEAD_S + 0.02, 9);
  });
});

const last = <T,>(xs: readonly T[]): T | undefined => xs[xs.length - 1];
describe('bedDirector: memory (WI-8-R2) - what the backend is told to keep', () => {
  const M = (k: keyof typeof MUSIC_LOOPS): string => MUSIC_LOOPS[k].url;
  const A = (k: keyof typeof AMBIENCE_LOOPS): string => AMBIENCE_LOOPS[k].url;
  it('every update hands over need = the target and the current loop, preload = the phase set, most specific first, split by bus', () => {
    const r = rig();
    r.d.update(r.req('mode'));
    expect(last(r.retains)).toEqual({ music: { need: [M('menu')], preload: [M('menu')] }, ambience: { need: [], preload: [] } });
    r.st.now = 11;
    r.d.update(r.req('charSelect'));
    // the select loop is scheduled at the menu's bar line: it is current from then on, the menu fades there (the backend protects it)
    expect(last(r.retains)?.music).toEqual({ need: [M('select')], preload: [M('select'), M('menu')] });
    r.d.update(r.req('stake', 'kawa'));
    expect(last(r.retains)).toEqual({ music: { need: [M('select')], preload: [M('select'), M('arena:kawa'), M('menu')] }, ambience: { need: [], preload: [A('arena:kawa')] } });
  });
  it('while a change waits for its loop to decode, BOTH the current and the incoming loop are needed (nothing the director plays is dropped)', () => {
    const r = rig();
    r.d.update(r.req('vsIntro', 'docks'));
    r.loaded.delete(M('arena:torii'));
    r.st.now = 12;
    r.d.update(r.req('vsIntro', 'torii'));
    expect(r.music()).toHaveLength(1); // torii is not decoded yet: docks plays on
    expect(last(r.retains)?.music.need).toEqual([M('arena:torii'), M('arena:docks')]);
    expect(last(r.retains)?.ambience.need).toEqual([A('arena:torii')]); // ambience is not bar-locked: docks already faded, torii started
  });
  it('the unmount fade leaves nothing needed: the fading loops are released by the backend as their sources end', () => {
    const r = rig();
    r.d.acquire();
    r.d.update(r.req('vsIntro', 'docks'));
    r.d.release();
    r.flush();
    expect(last(r.retains)).toEqual({ music: { need: [], preload: [] }, ambience: { need: [], preload: [] } });
  });
  it('the arena walk: no retain request ever names more than 2 loops of a bus as need, and the need always holds what plays', () => {
    const r = rig();
    let t = 10;
    for (const a of ['docks', 'torii', 'bamboo', 'snowfang', 'kawa', 'shrine', 'pagoda', 'gorge', 'moat', 'sanctum'] as const) {
      for (const ph of ['campaignMap', 'charSelect', 'stake', 'vsIntro', 'matchEnd'] as const) {
        t += 4;
        r.st.now = t;
        r.d.update(r.req(ph, a));
        const keep = last(r.retains) as BedRetain;
        expect(keep.music.need.length).toBeLessThanOrEqual(2);
        expect(keep.ambience.need.length).toBeLessThanOrEqual(2);
        const st = r.d.debugState();
        if (st?.music) expect(keep.music.need).toContain(st.music.url);
        if (st?.ambience) expect(keep.ambience.need).toContain(st.ambience.url);
      }
    }
  });
  it('the fault drill (&audiofault=throw) builds the director over THROWING_BED_BACKEND: every phase reaches the beds, none throws', () => {
    const d = new BedDirector(THROWING_BED_BACKEND, true);
    const phases: AudioPhase[] = ['title', 'mode', 'campaignMap', 'charSelect', 'stake', 'vsIntro', 'roundIntro', 'picking', 'matchEnd'];
    expect(() => {
      for (const phase of phases) d.update({ phase, arenaId: 'docks', p1Id: 'gargoyle-spear', p2Id: 'sora-yari', selectableIds: ['gargoyle-spear'] });
      d.acquire();
      d.release();
    }).not.toThrow();
    expect(d.debugState()?.updates).toBe(phases.length);
    expect(d.debugState()?.errors).toBeGreaterThanOrEqual(phases.length);
  });
});
