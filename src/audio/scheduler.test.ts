import { describe, expect, expectTypeOf, it } from 'vitest';
import { AudioScheduler, type AudioBackend, type CueLogEntry, type CueOptions, type SampleVoice, type SourceHandle } from './scheduler';
import { CUE_KINDS, EVENT_PROFILE, type Bus } from './cues';
import { SYNTH_SYNC_MS, type SynthId } from './synthVoices';

interface FakeSource {
  kind: 'sample' | 'synth';
  id: string;
  requestedStart: number;
  startCtx: number;
  endCtx: number;
  bus: Bus;
  gainDb: number;
  pan: number;
  rate: number;
  stoppedAtCtx: number | null;
}

/**
 * A fake backend with an identity clock: perf ms ↔ context seconds (ctxAt(perf) = perf/1000).
 * Sources last DUR_S. `now` is advanced by hand.
 */
class FakeBackend implements AudioBackend {
  now = 0;
  visible = true;
  running = true;
  samples = new Set<string>();
  sources: FakeSource[] = [];
  static DUR_S = 0.5;

  nowPerf(): number {
    return this.now;
  }
  isVisible(): boolean {
    return this.visible;
  }
  isRunning(): boolean {
    return this.running;
  }
  currentCtxTime(): number {
    return this.now / 1000;
  }
  ctxAt(perf: number): number {
    return perf / 1000;
  }
  outputLatencyS(): number {
    return 0.02;
  }
  hasSample(url: string): boolean {
    return this.samples.has(url);
  }
  private make(kind: 'sample' | 'synth', id: string, startCtx: number, rate: number, bus: Bus, gainDb: number, pan: number): SourceHandle {
    const at = Math.max(startCtx, this.currentCtxTime());
    const src: FakeSource = { kind, id, requestedStart: startCtx, startCtx: at, endCtx: at + FakeBackend.DUR_S, bus, gainDb, pan, rate, stoppedAtCtx: null };
    this.sources.push(src);
    return {
      startCtx: src.startCtx,
      endCtx: src.endCtx,
      stop: () => {
        if (src.stoppedAtCtx === null) src.stoppedAtCtx = this.currentCtxTime();
      },
    };
  }
  startSample(url: string, startCtx: number, rate: number, bus: Bus, gainDb: number, pan: number): SourceHandle {
    return this.make('sample', url, startCtx, rate, bus, gainDb, pan);
  }
  startSynth(id: SynthId, startCtx: number, bus: Bus, gainDb: number, pan: number): SourceHandle {
    return this.make('synth', id, startCtx, 1, bus, gainDb, pan);
  }
  /** Sources that will (or did) actually sound: never stopped before their start. */
  audible(): FakeSource[] {
    return this.sources.filter((s) => s.stoppedAtCtx === null || s.stoppedAtCtx > s.startCtx);
  }
}

function setup(): { b: FakeBackend; s: AudioScheduler; log: CueLogEntry[] } {
  const b = new FakeBackend();
  const log: CueLogEntry[] = [];
  const s = new AudioScheduler(b, (e) => log.push(e));
  return { b, s, log };
}

describe('AudioScheduler — dispatch-once, scopes, cancel', () => {
  it('the same (scope, cueId) twice gives ONE start', () => {
    const { b, s } = setup();
    const outcome = {};
    const scope = s.openScope(outcome);
    expect(s.scheduleCue(scope, 'contact:0', 500, 'strike', 'contact')).toBe('schedule');
    expect(s.scheduleCue(scope, 'contact:0', 500, 'strike', 'contact')).toBe('duplicate');
    expect(b.sources).toHaveLength(1);
    expect(s.stats().duplicates).toBe(1);
  });

  it('scopes are keyed by object IDENTITY: an equal-looking new object is a new scope', () => {
    const { b, s } = setup();
    const a = s.openScope({ round: 1 });
    const c = s.openScope({ round: 1 });
    s.scheduleCue(a, 'x', 500, 'strike', 'contact');
    s.scheduleCue(c, 'x', 500, 'strike', 'contact');
    expect(b.sources).toHaveLength(2);
    const key = {};
    expect(s.openScope(key)).toBe(s.openScope(key));
  });

  it('EXCHANGE-scope StrictMode simulation (the scope a resolve effect opens per outcome): open → schedule → cancel → reopen → schedule leaves exactly ONE live source, the first stopped before its start', () => {
    const { b, s } = setup();
    const outcome = {};
    b.now = 100;
    const run1 = s.openScope(outcome);
    s.scheduleCue(run1, 'contact:0', 600, 'strike', 'contact');
    // effect cleanup (dev double-run)
    run1.cancel();
    const run2 = s.openScope(outcome);
    expect(s.scheduleCue(run2, 'contact:0', 600, 'strike', 'contact')).toBe('schedule');

    expect(b.sources).toHaveLength(2);
    const [first, second] = b.sources;
    expect(first.stoppedAtCtx).not.toBeNull();
    expect(first.stoppedAtCtx as number).toBeLessThan(first.startCtx); // stopped BEFORE it started: silent
    expect(second.stoppedAtCtx).toBeNull();
    expect(b.audible()).toHaveLength(1);
    expect(s.liveCueIds(run2)).toEqual(['contact:0']);
    expect(s.stats().live).toBe(1);
  });

  it('a cancelled scope refuses new cues until it is reopened', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    scope.cancel();
    expect(s.scheduleCue(scope, 'late-timer', 500, 'strike', 'contact')).toBe('cancelled');
    expect(b.sources).toHaveLength(0);
  });

  it('cancel stops STARTED sources too, and keeps cue ids of already-ended sources (no replay)', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    s.scheduleCue(scope, 'early', 0, 'strike', 'contact'); // ends at 0.5 s
    s.scheduleCue(scope, 'playing', 600, 'strike', 'contact'); // 0.6 .. 1.1 s
    b.now = 800; // 'early' has ended, 'playing' is sounding
    scope.cancel();
    expect(b.sources[1].stoppedAtCtx).toBeCloseTo(0.8, 12);
    expect(b.sources[0].stoppedAtCtx).toBeNull(); // ended on its own, not stopped
    const again = s.openScope(scope.key);
    expect(s.scheduleCue(again, 'early', 900, 'strike', 'contact')).toBe('duplicate');
    expect(s.scheduleCue(again, 'playing', 900, 'strike', 'contact')).toBe('schedule');
  });

  it('phase cancel (cancelAll) stops every non-music scope and spares music scopes', () => {
    const { b, s } = setup();
    const ex = s.openScope({});
    const music = s.openScope({}, { music: true });
    s.scheduleCue(ex, 'a', 500, 'strike', 'contact');
    s.scheduleCue(music, 'loop', 500, 'victory', 'fanfare');
    s.cancelAll();
    expect(b.sources[0].stoppedAtCtx).not.toBeNull();
    expect(b.sources[1].stoppedAtCtx).toBeNull();
    s.cancelAll(true);
    expect(b.sources[1].stoppedAtCtx).not.toBeNull();
  });
});

describe('AudioScheduler — re-commit replaces, never adds', () => {
  it('moves a not-yet-started cue: the old source is stopped before its start, one live source at the new time', () => {
    const { b, s, log } = setup();
    const scope = s.openScope({});
    b.now = 1144;
    s.scheduleCue(scope, 'contact:1', 1204, 'strike', 'contact');
    b.now = 1150;
    expect(s.recommitCue(scope, 'contact:1', 1244)).toBe(true);
    expect(b.sources).toHaveLength(2);
    expect(b.sources[0].stoppedAtCtx as number).toBeLessThan(b.sources[0].startCtx);
    expect(b.sources[1].startCtx).toBeCloseTo(1.244, 12);
    expect(b.audible()).toHaveLength(1);
    expect(s.liveCueIds(scope)).toEqual(['contact:1']);
    expect(log[log.length - 1].recommitted).toBe(true);
    expect(s.stats().recommits).toBe(1);
  });

  it('refuses to move a source that already started, or an unknown cue', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    s.scheduleCue(scope, 'c', 100, 'strike', 'contact');
    b.now = 150;
    expect(s.recommitCue(scope, 'c', 300)).toBe(false);
    expect(s.recommitCue(scope, 'nope', 300)).toBe(false);
    expect(b.sources).toHaveLength(1);
  });
});

describe('AudioScheduler — timing, fallback, drops', () => {
  it('start = T − syncMs/rate for a sample (rate from the cosmetic pick)', () => {
    const { b, s, log } = setup();
    b.samples.add('/a/strike.opus');
    const scope = s.openScope({});
    const voice: SampleVoice = { url: '/a/strike.opus', syncMs: 30, fallback: 'strike' };
    s.scheduleCue(scope, 'c', 1000, voice, 'contact');
    const src = b.sources[0];
    expect(src.kind).toBe('sample');
    expect(src.rate).toBeGreaterThanOrEqual(0.97);
    expect(src.rate).toBeLessThanOrEqual(1.03);
    expect(src.startCtx).toBeCloseTo(1.0 - 0.03 / src.rate, 12);
    expect(log[0].ctxStart).toBeCloseTo(src.startCtx, 12);
  });

  it('a MISSING buffer plays the synth fallback at the identical context time (same sync instant)', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    // strike synth: sync 0 → starts exactly at ctxAt(T)
    s.scheduleCue(scope, 'c', 1000, { url: '/missing.opus', syncMs: 30, fallback: 'strike' }, 'contact');
    expect(b.sources[0].kind).toBe('synth');
    expect(b.sources[0].id).toBe('strike');
    expect(b.sources[0].startCtx + SYNTH_SYNC_MS.strike / 1000).toBeCloseTo(1.0, 12);
    // swing synth: peak at 40 ms → starts 40 ms earlier so its PEAK lands on T
    s.scheduleCue(scope, 'w', 1000, { url: '/missing-whoosh.opus', syncMs: 55, fallback: 'swing' }, 'swing');
    expect(b.sources[1].id).toBe('swing');
    expect(b.sources[1].startCtx).toBeCloseTo(0.96, 12);
    expect(s.stats().synthFallbacks).toBe(2);
  });

  it('a voice line with no buffer is silent and logged no-asset', () => {
    const { b, s, log } = setup();
    const scope = s.openScope({});
    expect(s.scheduleCue(scope, 'line:ko', 1000, { url: '/voice/ko.opus', syncMs: 10, fallback: null }, 'voice')).toBe('no-asset');
    expect(b.sources).toHaveLength(0);
    expect(log[0].disposition).toBe('no-asset');
    expect(s.stats().noAsset).toBe(1);
  });

  it('drop-stale and drop-hidden are counted, nothing starts', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    b.now = 1000;
    expect(s.scheduleCue(scope, 'stale', 1000 - 121, 'strike', 'contact')).toBe('drop-stale');
    expect(s.scheduleCue(scope, 'late', 1000 - 120, 'strike', 'contact')).toBe('late-play');
    b.visible = false;
    expect(s.scheduleCue(scope, 'hidden', 1500, 'strike', 'contact')).toBe('drop-hidden');
    b.visible = true;
    b.running = false;
    expect(s.scheduleCue(scope, 'suspended', 1500, 'strike', 'contact')).toBe('drop-suspended');
    const st = s.stats();
    expect([st.dropStale, st.dropHidden, st.dropSuspended, st.latePlayed]).toEqual([1, 1, 1, 1]);
    expect(b.sources).toHaveLength(1); // only the late-play
    // late-play starts from sample start NOW (never skipping the transient)
    expect(b.sources[0].startCtx).toBeCloseTo(1.0, 12);
  });

  it('the swing peak-after-impact rule reaches the scheduler through contact0Perf', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    b.now = 100;
    expect(s.scheduleCue(scope, 'swing', 65, 'swing', 'swing', { contact0Perf: 125 })).toBe('drop-stale');
    expect(s.scheduleCue(scope, 'c0', 125, 'strike', 'contact')).toBe('schedule');
    expect(b.sources.map((x) => x.id)).toEqual(['strike']);
  });

  it('gain, bus and pan come from the frozen profile and the owner, never from the caller', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    s.scheduleCue(scope, 'a', 500, 'strike', 'contact', { owner: 'p1' });
    s.scheduleCue(scope, 'b', 500, 'pickTick', 'ui', { owner: 'p2' });
    expect(b.sources[0]).toMatchObject({ bus: 'sfx', gainDb: 0, pan: -0.3 });
    expect(b.sources[1]).toMatchObject({ bus: 'ui', gainDb: 0, pan: 0.3 });
    // RG-C5 (d): scheduleCue has no gain/intensity parameter — its declared arity is the 5 + timing.
    expect(s.scheduleCue.length).toBeLessThanOrEqual(6);
  });
});

describe('AudioScheduler — voice stealing', () => {
  it('a third cue in one slot steals the oldest of the slot', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    s.scheduleCue(scope, '1', 500, 'strike', 'contact', { slot: 'p1:impact' });
    s.scheduleCue(scope, '2', 510, 'strike', 'contact', { slot: 'p1:impact' });
    s.scheduleCue(scope, '3', 520, 'strike', 'contact', { slot: 'p1:impact' });
    expect(b.sources[0].stoppedAtCtx).not.toBeNull();
    expect(b.sources[1].stoppedAtCtx).toBeNull();
    expect(b.sources[2].stoppedAtCtx).toBeNull();
    expect(s.liveCueIds(scope).sort()).toEqual(['2', '3']);
    expect(s.stats().steals).toBe(1);
  });

  it('16 high-priority sfx voices refuse a low-priority cue (never steal upward)', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    for (let i = 0; i < 16; i += 1) s.scheduleCue(scope, `k${i}`, 500, 'ko', 'koSweet', { slot: `s${i}` });
    expect(s.scheduleCue(scope, 'exert', 500, 'strike', 'exert', { slot: 'e' })).toBe('voice-refused');
    expect(b.sources).toHaveLength(16);
    expect(b.sources.every((x) => x.stoppedAtCtx === null)).toBe(true);
    expect(s.stats().voiceRefused).toBe(1);
  });

  it('ended sources free their voice (no phantom voices)', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    for (let i = 0; i < 16; i += 1) s.scheduleCue(scope, `k${i}`, 0, 'ko', 'koSweet', { slot: `s${i}` });
    b.now = 1000; // all ended (0.5 s each)
    expect(s.scheduleCue(scope, 'exert', 1100, 'strike', 'exert', { slot: 'e' })).toBe('schedule');
  });
});

describe('AudioScheduler — a backend that throws never escapes', () => {
  it('every entry point returns instead of throwing', () => {
    const boom = (): never => {
      throw new Error('backend exploded');
    };
    const throwing: AudioBackend = {
      nowPerf: boom,
      isVisible: boom,
      isRunning: boom,
      currentCtxTime: boom,
      ctxAt: boom,
      outputLatencyS: boom,
      hasSample: boom,
      startSample: boom,
      startSynth: boom,
    };
    const s = new AudioScheduler(throwing, () => {
      throw new Error('logger exploded');
    });
    const scope = s.openScope({});
    expect(() => s.scheduleCue(scope, 'a', 0, 'strike', 'contact')).not.toThrow();
    expect(s.scheduleCue(scope, 'b', 0, { url: 'x', syncMs: 0, fallback: null }, 'voice')).toBe('error');
    expect(() => s.recommitCue(scope, 'a', 10)).not.toThrow();
    expect(() => scope.cancel()).not.toThrow();
    expect(() => s.cancelAll(true)).not.toThrow();
    expect(s.stats().errors).toBeGreaterThanOrEqual(2);
  });

  it('a source whose stop() throws does not break cancel', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    s.scheduleCue(scope, 'a', 500, 'strike', 'contact');
    const orig = b.startSynth.bind(b);
    b.startSynth = (...args) => ({ ...orig(...args), stop: () => { throw new Error('stop exploded'); } });
    s.scheduleCue(scope, 'b', 500, 'strike', 'contact', { slot: 'other' });
    expect(() => scope.cancel()).not.toThrow();
    expect(b.sources[0].stoppedAtCtx).not.toBeNull();
  });
});

describe('AudioScheduler — provider (transient) scope: NOT deduped, by design', () => {
  it('documents HEAD behaviour: provider cues carry fresh ids, so two identical calls in one tick BOTH sound', () => {
    // The facade (engine.fireProviderCue) gives every play*() call a new id in one transient scope.
    // That matches HEAD (every call played); StrictMode cannot double-fire them because the provider
    // calls them from timers and handlers, never from render/updaters (spec A7).
    const { b, s } = setup();
    const provider = s.openScope({}, { transient: true });
    expect(s.scheduleCue(provider, 'clockTick#1', 500, 'clockTick', 'ui')).toBe('schedule');
    expect(s.scheduleCue(provider, 'clockTick#2', 500, 'clockTick', 'ui')).toBe('schedule');
    expect(b.sources).toHaveLength(2);
    // Only a LIVE duplicate id is refused (never an orphaned, uncancellable source) …
    expect(s.scheduleCue(provider, 'clockTick#2', 500, 'clockTick', 'ui')).toBe('duplicate');
    // … and once it has ended the id is forgotten.
    b.now = 2000;
    expect(s.scheduleCue(provider, 'clockTick#2', 2100, 'clockTick', 'ui')).toBe('schedule');
  });
});

describe('AudioScheduler — RG-C5: no gain side door through the options', () => {
  it('CueOptions is EXACTLY {contact0Perf?, slot?, owner?} (type equality, both directions)', () => {
    expectTypeOf<CueOptions>().toEqualTypeOf<{
      readonly contact0Perf?: number | null;
      readonly slot?: string;
      readonly owner?: 'p1' | 'p2' | null;
    }>();
  });

  it('a smuggled gainDb / intensity option never reaches the backend: every kind gets exactly its EVENT_PROFILE gain and bus', () => {
    for (const kind of CUE_KINDS) {
      const { b, s } = setup();
      const scope = s.openScope({});
      const smuggled = { gainDb: 12, intensity: 3, volume: 2, slot: 'x' } as unknown as CueOptions;
      const r = s.scheduleCue(scope, 'c', 500, kind === 'swing' ? 'swing' : 'strike', kind, smuggled);
      expect(r, kind).toBe('schedule');
      expect(b.sources[0].gainDb, kind).toBe(EVENT_PROFILE[kind].gainDb);
      expect(b.sources[0].bus, kind).toBe(EVENT_PROFILE[kind].bus);
      // recommit must not pick it up either
      s.recommitCue(scope, 'c', 520);
      expect(b.sources.every((x) => x.gainDb === EVENT_PROFILE[kind].gainDb), kind).toBe(true);
    }
  });
});

describe('AudioScheduler — recommit runs the disposition, stats prune', () => {
  it('a recommit to a stale, hidden or suspended time is refused and the committed source is kept', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    b.now = 1000;
    s.scheduleCue(scope, 'c', 1300, 'strike', 'contact');
    expect(s.recommitCue(scope, 'c', 1000 - 121)).toBe(false); // stale
    b.visible = false;
    expect(s.recommitCue(scope, 'c', 1310)).toBe(false); // hidden
    b.visible = true;
    b.running = false;
    expect(s.recommitCue(scope, 'c', 1310)).toBe(false); // suspended
    b.running = true;
    expect(b.sources).toHaveLength(1);
    expect(b.sources[0].stoppedAtCtx).toBeNull();
    expect(s.liveCueIds(scope)).toEqual(['c']);
    // the swing rule applies on recommit too
    s.scheduleCue(scope, 'w', 1100, 'swing', 'swing', { contact0Perf: 1300 });
    expect(s.recommitCue(scope, 'w', 1295)).toBe(false); // peak 1295 > 1290
    expect(s.recommitCue(scope, 'w', 1290)).toBe(true);
  });

  it('when start() throws during a recommit, no dead handle is left in live', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    s.scheduleCue(scope, 'c', 1300, 'strike', 'contact');
    b.startSynth = () => {
      throw new Error('start exploded');
    };
    expect(s.recommitCue(scope, 'c', 1310)).toBe(false);
    expect(s.liveCueIds(scope)).toEqual([]);
    expect(s.stats().live).toBe(0);
    expect(s.stats().errors).toBe(1);
    expect(b.sources[0].stoppedAtCtx).not.toBeNull(); // the old source was stopped, not leaked
  });

  it('a recommit whose old stop() throws leaves no half-state: exactly one live entry, on the NEW source', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    const orig = b.startSynth.bind(b);
    let first = true;
    b.startSynth = (...args) => {
      const h = orig(...args);
      if (!first) return h;
      first = false;
      return { ...h, stop: () => { throw new Error('stop exploded'); } };
    };
    s.scheduleCue(scope, 'c', 1300, 'strike', 'contact');
    expect(s.recommitCue(scope, 'c', 1310)).toBe(true);
    expect(s.liveCueIds(scope)).toEqual(['c']);
    expect(b.sources).toHaveLength(2);
    expect(b.sources[1].startCtx).toBeCloseTo(1.31, 12);
    expect(s.stats().errors).toBe(1); // the throwing stop was counted, not propagated
    scope.cancel(); // and the live entry is the new one: cancel stops it
    expect(b.sources[1].stoppedAtCtx).not.toBeNull();
  });

  it('stats().live counts only sources that have not ended', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    s.scheduleCue(scope, 'a', 0, 'strike', 'contact'); // ends 0.5 s
    s.scheduleCue(scope, 'b', 900, 'strike', 'contact', { slot: 'b' }); // ends 1.4 s
    expect(s.stats().live).toBe(2);
    b.now = 600;
    expect(s.stats().live).toBe(1);
    b.now = 1500;
    expect(s.stats().live).toBe(0);
  });
});
