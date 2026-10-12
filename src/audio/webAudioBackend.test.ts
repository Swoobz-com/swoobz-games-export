// Lifecycle of the Web Audio backend against a FAKE window / document / AudioContext (spec §E).
//
// The fake context models Chrome's autoplay rule as Chrome keys it: on STICKY activation
// (`userActivation.hasBeenActive`), not on the transient `isActive`. resume() resolves once the page
// has ever been activated; before that every ask stays pending, and the first activation resolves
// EVERY outstanding ask at once (what Chrome does after Esc / Shift, then a real click).
// `holdResumes` additionally parks all asks (a slow device) so a pending window can be observed.
// The BACKEND, by contrast, only trusts a pending ask while `isActive === true` — the stricter test.

import { afterEach, describe, expect, it } from 'vitest';
import { createWebEngine, fireCalCue, setEngineForTests, audioCueLogForTests } from './engine';
import { playClockTick } from './fightAudio';
import { BED_RETRIES, BUS_GAIN, createWebAudioBackend, MASTER_GAIN, PREFS_RAMP_S, RESUME_GRACE_MS, TONE_LOWPASS_HZ, TONE_LOWPASS_Q_DB, TONE_SHELF_DB, TONE_SHELF_HZ, type BackendEnv } from './webAudioBackend';
import { MAX_DECODED_LOOPS_PER_BUS, type BedRetain } from './bedDirector';
import { AMBIENCE_LOOPS, MUSIC_LOOPS } from './loops';
import { DEFAULT_AUDIO_PREFS, serializeAudioPrefs, AUDIO_PREFS_KEY } from './prefs';
import { DUCK_ATTACK_S, DUCK_RELEASE_S } from './duck';

type Fn = (ev: { isTrusted?: boolean }) => void;

type ParamCall = readonly ['set' | 'ramp' | 'cancel', ...number[]];

function makeHarness(opts: { userActivationApi?: boolean; debug?: boolean; syncBiasMs?: number; tapsFactory?: BackendEnv['tapsFactory']; storedPrefs?: string; fetchBytes?: BackendEnv['fetchBytes']; decodeFails?: number; bedEviction?: boolean } = {}) {
  const log: string[] = [];
  let now = 1000;
  const ua = { isActive: false, hasBeenActive: false };
  let holdResumes = false;
  const listeners = new Map<string, Set<Fn>>();
  const win = {
    addEventListener(type: string, fn: Fn): void {
      if (!listeners.has(type)) listeners.set(type, new Set());
      (listeners.get(type) as Set<Fn>).add(fn);
    },
    removeEventListener(type: string, fn: Fn): void {
      listeners.get(type)?.delete(fn);
    },
  };
  const armed = (): number => [...listeners.values()].reduce((n, s) => n + s.size, 0);
  const dispatch = (type: string, isTrusted: boolean): void => {
    for (const fn of [...(listeners.get(type) ?? [])]) fn({ isTrusted });
  };
  const visListeners: Array<() => void> = [];
  const doc = {
    visibilityState: 'visible',
    addEventListener(type: string, fn: () => void): void {
      if (type === 'visibilitychange') visListeners.push(fn);
    },
  };
  const setVisibility = (v: 'visible' | 'hidden'): void => {
    doc.visibilityState = v;
    for (const fn of visListeners) fn();
  };

  // every automation call is recorded (WI-7 asserts the mute / level ramps and the duck envelopes on the recorded calls)
  const param = () => {
    const calls: ParamCall[] = [];
    return {
      value: 0,
      calls,
      setValueAtTime(v: number, t: number): void {
        this.value = v;
        calls.push(['set', v, t]);
      },
      exponentialRampToValueAtTime: () => undefined,
      linearRampToValueAtTime(v: number, t: number): void {
        calls.push(['ramp', v, t]);
      },
      cancelScheduledValues(t: number): void {
        calls.push(['cancel', t]);
      },
    };
  };
  /** setInterval callbacks the harness captured (the debug master meter's poll), so a test can drive them. */
  const intervals: Array<() => void> = [];
  const ctxs: FakeCtx[] = [];
  /** WI-8-R2: decodeAudioData calls that fail before the next one succeeds. */
  let decodeFails = opts.decodeFails ?? 0;

  class FakeCtx {
    state: string = 'suspended';
    currentTime = 0;
    sampleRate = 48000;
    outputLatency = 0.01;
    baseLatency = 0.005;
    onstatechange: (() => void) | null = null;
    starts = 0;
    resumeCalls = 0;
    destination = this.node();
    constructor() {
      ctxs.push(this);
      log.push('ctx:new');
    }
    setState(s: string): void {
      this.state = s;
      this.onstatechange?.();
    }
    outstanding: Array<() => void> = [];
    resume(): Promise<void> {
      this.resumeCalls += 1;
      log.push('resume');
      return new Promise<void>((res) => {
        this.outstanding.push(res);
        this.tryResolve();
      });
    }
    /** Chrome: once the page has (ever) been activated, every outstanding resume() resolves together. */
    tryResolve(): void {
      if (!ua.hasBeenActive || holdResumes || this.outstanding.length === 0) return;
      const asks = this.outstanding.splice(0);
      void Promise.resolve().then(() => {
        this.setState('running');
        for (const r of asks) r();
      });
    }
    suspend(): Promise<void> {
      log.push('suspend');
      return Promise.resolve().then(() => this.setState('suspended'));
    }
    getOutputTimestamp(): { contextTime: number; performanceTime: number } {
      return { contextTime: this.currentTime, performanceTime: now };
    }
    gains: Array<{ conn: unknown[] }> = [];
    node(): Record<string, unknown> {
      const self = this;
      return {
        conn: [] as unknown[],
        connect(to: unknown) {
          (this as unknown as { conn: unknown[] }).conn.push(to);
        },
        // WI-7 fix round (verifier MAJOR, mutant M3c): disconnect REMOVES edges like the real AudioNode (no argument = every
        // outgoing edge, an argument = the edges to that node), so the topology test below sees a bus that kept its direct path.
        disconnect(to?: unknown) {
          const me = this as unknown as { conn: unknown[] };
          me.conn = to === undefined ? [] : me.conn.filter((c) => c !== to);
        },
        gain: param(),
        frequency: param(),
        Q: param(),
        pan: param(),
        playbackRate: param(),
        threshold: param(),
        ratio: param(),
        knee: param(),
        attack: param(),
        release: param(),
        type: '',
        buffer: null,
        fftSize: 2048,
        getFloatTimeDomainData: () => undefined,
        start(): void {
          self.starts += 1;
          log.push('start');
        },
        stop(when?: number): void {
          if (when === 0) log.push('stop0');
        },
      };
    }
    createGain = () => {
      const n = this.node();
      this.gains.push(n as { conn: unknown[] });
      return n;
    };
    compressors: Array<Record<string, unknown>> = [];
    analysers: Array<Record<string, unknown>> = [];
    createDynamicsCompressor = () => {
      const n = this.node();
      this.compressors.push(n);
      return n;
    };
    createAnalyser = () => {
      const n = this.node();
      this.analysers.push(n);
      return n;
    };
    createOscillator = () => this.node();
    filters: Array<Record<string, unknown>> = [];
    createBiquadFilter = () => {
      const n = this.node();
      this.filters.push(n);
      return n;
    };
    createStereoPanner = () => this.node();
    /** WI-8-R2: every buffer source with its start / stop calls (its `onended` is the node's own, fired by the test). */
    sources: Array<{ node: Record<string, unknown>; starts: number[][]; stops: number[] }> = [];
    /** WI-8-R2: while set, a decode waits until the test releases it (heldDecodes). */
    holdDecodes = false;
    heldDecodes: Array<() => void> = [];
    createBufferSource = () => {
      const node = this.node();
      const rec = { node, starts: [] as number[][], stops: [] as number[] };
      const start0 = node.start as () => void;
      const stop0 = node.stop as (w?: number) => void;
      node.start = (...a: number[]) => {
        rec.starts.push(a);
        start0();
      };
      node.stop = (w?: number) => {
        rec.stops.push(w ?? 0);
        stop0(w);
      };
      this.sources.push(rec);
      return node;
    };
    createBuffer = (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n), duration: n / 48000 });
    /** WI-8-R2: a decode is one stereo buffer of 100 frames per fetched byte (so a loop's size is known); `decodeFails` reject first. */
    decodeAudioData = (b: ArrayBuffer): Promise<{ length: number; numberOfChannels: number; sampleRate: number; duration: number; tag: number }> => {
      if (decodeFails > 0) {
        decodeFails -= 1;
        return Promise.reject(new Error('EncodingError'));
      }
      const tag = new Uint8Array(b)[0] ?? 0;
      const buf = { length: b.byteLength * 100, numberOfChannels: 2, sampleRate: 48000, duration: (b.byteLength * 100) / 48000, tag };
      if (this.holdDecodes) return new Promise((res) => void this.heldDecodes.push(() => res(buf)));
      return Promise.resolve(buf);
    };
  }

  const env: BackendEnv = {
    win,
    doc,
    AudioContextCtor: FakeCtx as unknown as BackendEnv['AudioContextCtor'],
    nav: opts.userActivationApi === false ? {} : { userActivation: ua },
    now: () => now,
    storage: opts.storedPrefs === undefined ? null : { getItem: (k: string) => (k === AUDIO_PREFS_KEY ? (opts.storedPrefs as string) : null) },
    setInterval: (fn) => {
      intervals.push(fn);
      return 0;
    },
    tapsFactory: opts.tapsFactory,
    fetchBytes: opts.fetchBytes,
  };
  const web = createWebAudioBackend({ debug: opts.debug ?? false, env, syncBiasMs: opts.syncBiasMs, bedEviction: opts.bedEviction });
  const engine = createWebEngine(web, true);
  return {
    log,
    intervals,
    ua,
    web,
    engine,
    ctxs,
    armed,
    dispatch,
    setVisibility,
    /** A real activation (trusted click): transient + sticky; outstanding resumes resolve. */
    activate: () => {
      ua.isActive = true;
      ua.hasBeenActive = true;
      for (const c of ctxs) c.tryResolve();
    },
    hold: (on: boolean) => {
      holdResumes = on;
      if (!on) for (const c of ctxs) c.tryResolve();
    },
    advance: (ms: number) => {
      now += ms;
      for (const c of ctxs) if (c.state === 'running') c.currentTime += ms / 1000;
    },
    now: () => now,
  };
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
};

/** A trusted, activating click: the page has live activation while the handler runs. */
async function trustedClick(h: ReturnType<typeof makeHarness>): Promise<void> {
  h.activate();
  h.dispatch('pointerdown', true);
  await flush();
}

afterEach(() => setEngineForTests(null));

describe('unlock', () => {
  it('installs 3 capture listeners at boot and creates NO context before a gesture', () => {
    const h = makeHarness();
    expect(h.armed()).toBe(3);
    expect(h.ctxs).toHaveLength(0);
    expect(h.web.backendStats().state).toBe('none');
  });

  it('an UNTRUSTED (script-dispatched) event is ignored: no context, nothing resumed', async () => {
    const h = makeHarness();
    h.ua.isActive = true; // even with activation around, a synthetic event is not a gesture
    h.dispatch('pointerdown', false);
    h.dispatch('keydown', false);
    await flush();
    expect(h.ctxs).toHaveLength(0);
    expect(h.web.isRunning()).toBe(false);
  });

  it('a trusted activating click creates the context, resumes it, and removes the listeners once running', async () => {
    const h = makeHarness();
    await trustedClick(h);
    expect(h.ctxs).toHaveLength(1);
    expect(h.web.backendStats()).toMatchObject({ state: 'running', unlocked: true });
    expect(h.armed()).toBe(0);
  });
});

describe('THE STUCK-PENDING BACKLOG CASE (trusted but non-activating input: Esc / Shift)', () => {
  it('isRunning stays FALSE while resume() is stuck, and cues are drop-suspended, never queued', async () => {
    const h = makeHarness();
    h.ua.isActive = false;
    h.dispatch('keydown', true); // Esc: trusted, but Chrome grants no activation
    await flush();
    expect(h.ctxs).toHaveLength(1);
    expect(h.ctxs[0].state).toBe('suspended'); // resume() is pending forever
    expect(h.web.isRunning()).toBe(false);

    // (d) cues in that state: exchange scope and the provider facade alike
    const scope = h.engine.scheduler.openScope({});
    expect(h.engine.scheduler.scheduleCue(scope, 'c0', h.now() + 200, 'strike', 'contact')).toBe('drop-suspended');
    setEngineForTests(h.engine);
    playClockTick();
    const last = audioCueLogForTests().slice(-1)[0];
    expect(last.disposition).toBe('drop-suspended');
    const startsBefore = h.ctxs[0].starts; // only the 1-sample unlock buffer so far
    expect(h.engine.scheduler.stats().live).toBe(0);

    // The first REAL click: nothing that was dropped bursts out.
    await trustedClick(h);
    expect(h.ctxs[0].state).toBe('running');
    expect(h.ctxs[0].starts - startsBefore).toBe(1); // just this click's silent unlock sample
    expect(h.engine.scheduler.scheduleCue(scope, 'c1', h.now() + 200, 'strike', 'contact')).toBe('schedule');
  });

  it('the pending window is pinned: a gesture ask with live activation counts for exactly 250 ms, then not', async () => {
    expect(RESUME_GRACE_MS).toBe(250);
    const h = makeHarness();
    h.hold(true); // a slow device: the ask stays pending although the page is activated
    await trustedClick(h);
    expect(h.ctxs[0].state).toBe('suspended');
    expect(h.web.isRunning()).toBe(true); // just asked, live activation
    h.advance(250);
    expect(h.web.isRunning()).toBe(true);
    h.advance(1);
    expect(h.web.isRunning()).toBe(false);
    const scope = h.engine.scheduler.openScope({});
    expect(h.engine.scheduler.scheduleCue(scope, 'c', h.now() + 100, 'strike', 'contact')).toBe('drop-suspended');
    h.hold(false);
    await flush();
    expect(h.web.isRunning()).toBe(true); // genuinely running now
  });

  it('a pending gesture ask does NOT count once the transient activation has lapsed (isActive false), even inside 250 ms', async () => {
    const h = makeHarness();
    h.hold(true);
    await trustedClick(h);
    expect(h.web.isRunning()).toBe(true);
    h.ua.isActive = false;
    expect(h.web.isRunning()).toBe(false);
  });

  it('NO userActivation API (Safari < 16.4, Firefox < 120): a pending ask NEVER counts — cues are drop-suspended until genuinely running', async () => {
    const h = makeHarness({ userActivationApi: false });
    h.hold(true);
    await trustedClick(h); // a real activating click, the context just has not resumed yet
    expect(h.ctxs[0].state).toBe('suspended');
    expect(h.web.isRunning()).toBe(false); // at t = 0, not only after a window
    const scope = h.engine.scheduler.openScope({});
    expect(h.engine.scheduler.scheduleCue(scope, 'c', h.now() + 100, 'strike', 'contact')).toBe('drop-suspended');
    h.hold(false);
    await flush();
    expect(h.ctxs[0].state).toBe('running');
    expect(h.web.isRunning()).toBe(true);
    expect(h.engine.scheduler.scheduleCue(scope, 'c2', h.now() + 100, 'strike', 'contact')).toBe('schedule');
  });

  it('the VISIBLE-resume ask (byGesture: false) never counts as running, even with live activation', async () => {
    const h = makeHarness();
    await trustedClick(h);
    h.setVisibility('hidden');
    await flush();
    h.hold(true);
    h.ua.isActive = true; // strongest case: activation is live, the ask still must not count
    h.setVisibility('visible');
    expect(h.ctxs[0].state).toBe('suspended');
    expect(h.web.isRunning()).toBe(false);
    const scope = h.engine.scheduler.openScope({});
    expect(h.engine.scheduler.scheduleCue(scope, 'c', h.now() + 100, 'strike', 'contact')).toBe('drop-suspended');
    h.hold(false);
    await flush();
    expect(h.web.isRunning()).toBe(true); // onstatechange('running') flipped it
  });

  it('the fake behaves like Chrome: one activation resolves EVERY outstanding resume ask', async () => {
    const h = makeHarness();
    h.dispatch('keydown', true); // Esc #1
    h.dispatch('keydown', true); // Esc #2 (listeners still armed)
    await flush();
    expect(h.ctxs[0].outstanding.length).toBe(2);
    await trustedClick(h);
    expect(h.ctxs[0].outstanding.length).toBe(0);
    expect(h.ctxs[0].state).toBe('running');
  });
});

describe('visibility', () => {
  it('(a) hidden: every non-music scope is cancelled BEFORE the context is suspended', async () => {
    const h = makeHarness();
    await trustedClick(h);
    const scope = h.engine.scheduler.openScope({});
    expect(h.engine.scheduler.scheduleCue(scope, 'c0', h.now() + 500, 'strike', 'contact')).toBe('schedule');
    h.log.length = 0;
    h.setVisibility('hidden');
    await flush();
    const stop = h.log.indexOf('stop0');
    const suspend = h.log.indexOf('suspend');
    expect(stop).toBeGreaterThanOrEqual(0);
    expect(suspend).toBeGreaterThan(stop);
    expect(h.engine.scheduler.stats().live).toBe(0);
    expect(h.web.backendStats().state).toBe('suspended');
  });

  it('(c) while hidden-suspended isRunning is false and cues are drop-hidden', async () => {
    const h = makeHarness();
    await trustedClick(h);
    h.setVisibility('hidden');
    await flush();
    expect(h.web.isRunning()).toBe(false);
    const scope = h.engine.scheduler.openScope({});
    expect(h.engine.scheduler.scheduleCue(scope, 'c', h.now() + 100, 'strike', 'contact')).toBe('drop-hidden');
  });

  it('(b) visible resumes ONLY if previously unlocked', async () => {
    // never unlocked: a stuck Esc context, hidden then visible → no resume call
    const locked = makeHarness();
    locked.dispatch('keydown', true);
    await flush();
    const calls = locked.ctxs[0].resumeCalls;
    locked.setVisibility('hidden');
    locked.setVisibility('visible');
    await flush();
    expect(locked.ctxs[0].resumeCalls).toBe(calls);
    expect(locked.web.isRunning()).toBe(false);

    // unlocked: hidden then visible → resumed and running again
    const h = makeHarness();
    await trustedClick(h);
    h.ua.isActive = false; // no fresh activation needed for an already-unlocked page
    h.setVisibility('hidden');
    await flush();
    const before = h.ctxs[0].resumeCalls;
    h.setVisibility('visible');
    await flush();
    expect(h.ctxs[0].resumeCalls).toBe(before + 1);
    expect(h.web.backendStats().state).toBe('running');
  });
});

describe('OS interruption (onstatechange)', () => {
  for (const s of ['interrupted', 'suspended']) {
    it(`after unlock, a move to '${s}' re-arms the passive capture unlock listeners; the next click restores audio`, async () => {
      const h = makeHarness();
      await trustedClick(h);
      expect(h.armed()).toBe(0);
      h.ua.isActive = false;
      h.ctxs[0].setState(s);
      expect(h.armed()).toBe(3);
      expect(h.web.isRunning()).toBe(false);
      await trustedClick(h);
      expect(h.ctxs[0].state).toBe('running');
      expect(h.armed()).toBe(0);
    });
  }

  it('control: a state change BEFORE any unlock does not arm a second listener set', async () => {
    const h = makeHarness();
    h.dispatch('keydown', true); // creates the context, stuck
    await flush();
    h.ctxs[0].setState('suspended');
    expect(h.armed()).toBe(3); // still the original set, not 6
  });
});

describe('WI-3 residual: onstatechange with any state other than running clears the pending resume ask', () => {
  for (const state of ['suspended', 'interrupted', 'closed']) {
    it(`a pending gesture ask stops counting as running the moment the context reports ${state}`, async () => {
      const h = makeHarness();
      h.hold(true); // a slow device: the resume() stays pending although the page is activated
      await trustedClick(h);
      expect(h.ctxs[0].state).toBe('suspended');
      expect(h.web.isRunning()).toBe(true); // control: inside the 250 ms window, with live activation, the ask counts
      h.ctxs[0].setState(state);
      expect(h.web.isRunning()).toBe(false); // cleared by the state change, still inside the window and still activated
      expect(h.ua.isActive).toBe(true);
      const scope = h.engine.scheduler.openScope({});
      expect(h.engine.scheduler.scheduleCue(scope, 'c', h.now() + 100, 'strike', 'contact')).toBe('drop-suspended');
    });
  }

  it('control: a state change to running does not strand the context (it genuinely runs)', async () => {
    const h = makeHarness();
    h.hold(true);
    await trustedClick(h);
    h.ctxs[0].setState('running');
    expect(h.web.isRunning()).toBe(true);
    expect(h.web.backendStats().state).toBe('running');
  });
});

describe('WI-3 instruments: syncbias, taps routing, and being inert without the debug flag', () => {
  it('syncBiasMs shifts every commit by exactly that much (debug only)', async () => {
    const plain = makeHarness({ debug: true });
    const biased = makeHarness({ debug: true, syncBiasMs: 100 });
    await trustedClick(plain);
    await trustedClick(biased);
    const target = plain.now() + 200;
    expect(biased.web.ctxAt(target) - plain.web.ctxAt(target)).toBeCloseTo(0.1, 9);
    // and it reaches a scheduled cue's start
    const a = plain.engine.scheduler.openScope({});
    const b = biased.engine.scheduler.openScope({});
    plain.engine.scheduler.scheduleCue(a, 'c', plain.now() + 300, 'strike', 'contact');
    biased.engine.scheduler.scheduleCue(b, 'c', biased.now() + 300, 'strike', 'contact');
    const pa = plain.engine.cueLog.find((e) => e.cueId === 'c');
    const pb = biased.engine.cueLog.find((e) => e.cueId === 'c');
    expect(pa?.ctxStart).not.toBeUndefined();
    expect((pb?.ctxStart as number) - (pa?.ctxStart as number)).toBeCloseTo(0.1, 9);
  });

  it('negative control: the same bias WITHOUT debug moves nothing (a stray option cannot move a sound)', async () => {
    const plain = makeHarness();
    const stray = makeHarness({ syncBiasMs: 100 }); // debug: false
    await trustedClick(plain);
    await trustedClick(stray);
    const target = plain.now() + 200;
    expect(stray.web.ctxAt(target)).toBeCloseTo(plain.web.ctxAt(target), 9);
  });

  function fakeTaps() {
    const impactIn = { id: 'impact' };
    const swingIn = { id: 'swing' };
    const taps = {
      impactIn,
      swingIn,
      ready: () => true,
      readyPromise: Promise.resolve(true),
      read: () => ({ onsets: [], swings: [], masterOnsets: [], clockSamples: 0, unresolved: 0 }),
      reset: () => undefined,
    };
    return { taps, impactIn, swingIn };
  }
  const feeds = (h: ReturnType<typeof makeHarness>, node: unknown): number => h.ctxs[0].gains.filter((g) => g.conn.includes(node)).length;

  it('impact-family cues feed sfxImpactTap, swing cues feed sfxSwingTap, every other kind feeds neither', async () => {
    const f = fakeTaps();
    const h = makeHarness({ debug: true, tapsFactory: () => f.taps as never });
    await trustedClick(h);
    expect(h.web.debugTaps()).toBe(f.taps);
    const scope = h.engine.scheduler.openScope({});
    type Row = ['strike' | 'swing' | 'pickTick' | 'victory', 'contact' | 'swing' | 'ui' | 'fanfare', number, number];
    const rows: Row[] = [
      ['strike', 'contact', 1, 0],
      ['swing', 'swing', 0, 1],
      ['pickTick', 'ui', 0, 0],
      ['victory', 'fanfare', 0, 0],
    ];
    let impact = feeds(h, f.impactIn);
    let swing = feeds(h, f.swingIn);
    for (const [voice, kind, wantImpact, wantSwing] of rows) {
      const extra = kind === 'swing' ? { contact0Perf: h.now() + 600 } : {};
      expect(['schedule', 'late-play']).toContain(h.engine.scheduler.scheduleCue(scope, `${voice}-id`, h.now() + 300, voice, kind, { slot: `${voice}-id`, ...extra }));
      expect(feeds(h, f.impactIn) - impact).toBe(wantImpact);
      expect(feeds(h, f.swingIn) - swing).toBe(wantSwing);
      impact = feeds(h, f.impactIn);
      swing = feeds(h, f.swingIn);
    }
  });

  it('without the debug flag no tap is built, even if a factory is supplied, and debugTaps() is null', async () => {
    const f = fakeTaps();
    let built = 0;
    const h = makeHarness({
      debug: false,
      tapsFactory: () => {
        built += 1;
        return f.taps as never;
      },
    });
    await trustedClick(h);
    const scope = h.engine.scheduler.openScope({});
    h.engine.scheduler.scheduleCue(scope, 'a', h.now() + 300, 'strike', 'contact');
    expect(built).toBe(0);
    expect(h.web.debugTaps()).toBeNull();
    expect(feeds(h, f.impactIn)).toBe(0);
  });

  it('a tap factory that throws never breaks the graph', async () => {
    const h = makeHarness({
      debug: true,
      tapsFactory: () => {
        throw new Error('no worklet');
      },
    });
    await trustedClick(h);
    expect(h.web.backendStats().state).toBe('running');
    expect(h.web.debugTaps()).toBeNull();
    const scope = h.engine.scheduler.openScope({});
    expect(h.engine.scheduler.scheduleCue(scope, 'a', h.now() + 300, 'strike', 'contact')).toBe('schedule');
  });
});

describe('WI-3 calibration cues (debug): a known-truth cue through the normal scheduler', () => {
  it('an impact calibration cue sits exactly leadMs ahead and is a contact-kind synth; a swing one is accepted by the E-L1 peak rule', async () => {
    const h = makeHarness({ debug: true });
    await trustedClick(h);
    const imp = fireCalCue(h.engine, 'impact', 300);
    expect(imp.intendedPerf).toBe(h.now() + 300);
    expect(imp.disposition).toBe('schedule');
    const sw = fireCalCue(h.engine, 'swing', 300);
    expect(sw.intendedPerf).toBe(h.now() + 300);
    expect(sw.disposition).toBe('schedule'); // peak 300 ms ahead, contact_0 120 ms after it: not peak-after-impact
    const entry = h.engine.cueLog.find((e) => e.cueId === imp.cueId);
    expect(entry).toMatchObject({ kind: 'contact', via: 'synth', syncMs: 0 });
    expect(h.engine.cueLog.find((e) => e.cueId === sw.cueId)).toMatchObject({ kind: 'swing', syncMs: 40 });
  });

  it('a block calibration pair schedules the tink and, 90 ms later, the smack, both ahead (the WI-5 parry -> counter pattern)', async () => {
    const h = makeHarness({ debug: true });
    await trustedClick(h);
    const b = fireCalCue(h.engine, 'block', 300);
    expect(b.disposition).toBe('schedule');
    expect(b.counterDisposition).toBe('schedule');
    expect((b.counterIntendedPerf as number) - b.intendedPerf).toBe(90);
    expect(h.engine.cueLog.find((e) => e.cueId === b.cueId)).toMatchObject({ kind: 'parry', via: 'synth' });
    expect(h.engine.cueLog.find((e) => e.cueId === b.counterCueId)).toMatchObject({ kind: 'counter', via: 'synth' });
  });

  it('ids are unique across calls (never deduplicated into silence)', async () => {
    const h = makeHarness({ debug: true });
    await trustedClick(h);
    const a = fireCalCue(h.engine, 'impact', 300);
    const b = fireCalCue(h.engine, 'impact', 300);
    expect(a.cueId).not.toBe(b.cueId);
    expect(b.disposition).toBe('schedule');
  });

  it('before the unlock the calibration cue is dropped like any cue (it cannot sound on a suspended context)', () => {
    const h = makeHarness({ debug: true });
    expect(fireCalCue(h.engine, 'impact', 300).disposition).toBe('drop-suspended');
  });
});

// =================================================================================================================================
// WI-7: the mix. Mute and levels are ramped writes on the master / bed params; the beds are ducked through their own stage; the debug
// master meter reads the limiter. All against the recording fake context.
// =================================================================================================================================

type FakeParam = { value: number; calls: ParamCall[] };
type FakeGain = { gain: FakeParam };

/** The graph's gain nodes in BUILD order: master, then the five buses (music, ambience, sfx, ui, voice), then the two duck stages. */
function graphGains(h: ReturnType<typeof makeHarness>) {
  const g = (h.ctxs[0] as unknown as { gains: FakeGain[] }).gains;
  return { master: g[0].gain, music: g[1].gain, ambience: g[2].gain, sfx: g[3].gain, ui: g[4].gain, voice: g[5].gain, duckMusic: g[6].gain, duckAmbience: g[7].gain };
}
const ramps = (p: FakeParam): Array<readonly [number, number]> => p.calls.filter((c) => c[0] === 'ramp').map((c) => [c[1] as number, c[2] as number] as const);
/** The automation that is actually LIVE: the calls after the last cancelScheduledValues (a cancel drops everything scheduled before it). */
const liveRamps = (p: FakeParam): Array<readonly [number, number]> => {
  const cut = p.calls.map((c) => c[0]).lastIndexOf('cancel');
  return p.calls.slice(cut + 1).filter((c) => c[0] === 'ramp').map((c) => [c[1] as number, c[2] as number] as const);
};

describe('WI-7 prefs: mute and levels are short ramps on the master / bed params and touch nothing else', () => {
  it('the graph is built at the bus table gains, the duck stages at unity', async () => {
    const h = makeHarness();
    await trustedClick(h);
    const p = graphGains(h);
    expect(p.master.value).toBeCloseTo(MASTER_GAIN, 9);
    expect(p.music.value).toBeCloseTo(BUS_GAIN.music, 9);
    expect(p.ambience.value).toBeCloseTo(BUS_GAIN.ambience, 9);
    expect(p.sfx.value).toBeCloseTo(BUS_GAIN.sfx, 9);
    expect(p.ui.value).toBeCloseTo(BUS_GAIN.ui, 9);
    expect(p.voice.value).toBeCloseTo(BUS_GAIN.voice, 9);
    expect(p.duckMusic.value).toBe(1);
    expect(p.duckAmbience.value).toBe(1);
    expect(h.web.backendStats()).toMatchObject({ muted: false, musicDuckDb: 0, ambienceDuckDb: 0 });
  });

  it('muting is ONE ramp of the master to 0 over PREFS_RAMP_S, cancelling stale automation first; no bus, duck or source is touched', async () => {
    const h = makeHarness();
    await trustedClick(h);
    const p = graphGains(h);
    const others = [p.music, p.ambience, p.sfx, p.ui, p.voice, p.duckMusic, p.duckAmbience];
    const before = others.map((x) => x.calls.length);
    const startsBefore = (h.ctxs[0] as unknown as { starts: number }).starts;
    h.advance(500);
    const t = h.ctxs[0].currentTime;
    h.web.applyPrefs({ ...DEFAULT_AUDIO_PREFS, muted: true });
    expect(p.master.calls.slice(-3)).toEqual([['cancel', t], ['set', MASTER_GAIN, t], ['ramp', 0, t + PREFS_RAMP_S]]);
    expect(PREFS_RAMP_S).toBeLessThanOrEqual(0.02);
    expect(h.web.backendStats().muted).toBe(true);
    // the music / ambience params are re-written at their (unchanged) level, the sfx / ui / voice buses and the duck stages are not touched
    expect(others.slice(2).map((x) => x.calls.length)).toEqual(others.slice(2).map((_, i) => before[i + 2]));
    expect((h.ctxs[0] as unknown as { starts: number }).starts).toBe(startsBefore);
    // unmute: back up to the master level
    h.web.applyPrefs({ ...DEFAULT_AUDIO_PREFS, muted: false });
    expect(ramps(p.master).slice(-1)[0][0]).toBeCloseTo(MASTER_GAIN, 9);
    expect(h.web.backendStats().muted).toBe(false);
  });

  it('muting does not stop scheduling: a cue is scheduled and its source started exactly as when unmuted (the scheduler and the sync never see the mute)', async () => {
    const run = async (muted: boolean) => {
      const h = makeHarness({ debug: true });
      await trustedClick(h);
      if (muted) h.web.applyPrefs({ ...DEFAULT_AUDIO_PREFS, muted: true });
      const scope = h.engine.scheduler.openScope({});
      const disposition = h.engine.scheduler.scheduleCue(scope, 'c', h.now() + 300, 'strike', 'contact', { slot: 'c' });
      return { disposition, starts: h.web.startLog().map((s) => s.kind), log: h.engine.cueLog.map((e) => `${e.cueId}:${e.disposition}`), stats: h.engine.scheduler.stats() };
    };
    const a = await run(false);
    const b = await run(true);
    expect(b).toEqual(a);
    expect(a.disposition).toBe('schedule');
    expect(a.starts).toEqual(['contact']);
  });

  it('music / ambience / master levels scale the bus and master params (clamped by the prefs parser, ramped from the live value)', async () => {
    const h = makeHarness();
    await trustedClick(h);
    const p = graphGains(h);
    h.web.applyPrefs({ v: 1, muted: false, master: 0.5, music: 0.25, ambience: 0 });
    expect(ramps(p.master).slice(-1)[0][0]).toBeCloseTo(MASTER_GAIN * 0.5, 9);
    expect(ramps(p.music).slice(-1)[0][0]).toBeCloseTo(BUS_GAIN.music * 0.25, 9);
    expect(ramps(p.ambience).slice(-1)[0][0]).toBe(0);
  });

  it('prefs applied BEFORE the graph exists are kept when it is built (storage may be blocked); stored prefs load when none were applied', async () => {
    const a = makeHarness();
    a.web.applyPrefs({ ...DEFAULT_AUDIO_PREFS, muted: true });
    await trustedClick(a);
    expect(graphGains(a).master.value).toBe(0);
    expect(a.web.backendStats().muted).toBe(true);

    const stored = makeHarness({ storedPrefs: serializeAudioPrefs({ ...DEFAULT_AUDIO_PREFS, muted: true, music: 0.5 }) });
    await trustedClick(stored);
    expect(graphGains(stored).master.value).toBe(0);
    expect(graphGains(stored).music.value).toBeCloseTo(BUS_GAIN.music * 0.5, 9);

    const fresh = makeHarness();
    await trustedClick(fresh);
    expect(graphGains(fresh).master.value).toBeCloseTo(MASTER_GAIN, 9);
  });

  it('applyPrefs never throws (a context that rejects automation does not reach a click handler)', async () => {
    const h = makeHarness();
    await trustedClick(h);
    const p = graphGains(h);
    (p.master as unknown as { cancelScheduledValues: () => never }).cancelScheduledValues = () => {
      throw new Error('boom');
    };
    expect(() => h.web.applyPrefs({ ...DEFAULT_AUDIO_PREFS, muted: true })).not.toThrow();
  });
});

describe('WI-7 ducking: the beds go down under the cues that matter, through their own stage', () => {
  const duckSetup = async () => {
    const h = makeHarness({ debug: true });
    await trustedClick(h);
    return { h, p: graphGains(h) };
  };
  const dbOf = (g: number): number => 20 * Math.log10(g);

  it('a clash ducks music -6 dB and ambience -4 dB: 15 ms attack to full AT the onset, 200 ms hold, 350 ms release back to unity', async () => {
    const { h, p } = await duckSetup();
    const scope = h.engine.scheduler.openScope({});
    expect(h.engine.scheduler.scheduleCue(scope, 'k', h.now() + 300, 'clash', 'clash', { slot: 'k' })).toBe('schedule');
    const at = h.web.startLog().filter((s) => s.kind === 'clash')[0].startCtx;
    const m = ramps(p.duckMusic);
    expect(m).toHaveLength(4);
    expect(m[0][1]).toBeCloseTo(at - DUCK_ATTACK_S, 9);
    expect(m[0][0]).toBe(1);
    expect(dbOf(m[1][0])).toBeCloseTo(-6, 6);
    expect(m[1][1]).toBeCloseTo(at, 9);
    expect(m[2][1]).toBeCloseTo(at + 0.2, 9);
    expect(m[3]).toEqual([1, expect.closeTo(at + 0.2 + DUCK_RELEASE_S, 9)]);
    const a = ramps(p.duckAmbience);
    expect(dbOf(a[1][0])).toBeCloseTo(-4, 6);
    expect(p.duckMusic.calls.filter((c) => c[0] === 'cancel')).toHaveLength(1);
  });

  it('late play (WI-7 fix round): a ducking cue started NOW still gets the full 15 ms attack from now: the stage is set to unity at now, never stepped', async () => {
    const { h, p } = await duckSetup();
    const scope = h.engine.scheduler.openScope({});
    h.engine.scheduler.scheduleCue(scope, 'k', h.now(), 'clash', 'clash', { slot: 'k' });
    const ctxNow = (h.ctxs[0] as unknown as { currentTime: number }).currentTime;
    const at = h.web.startLog().filter((s) => s.kind === 'clash')[0].startCtx;
    expect(at - ctxNow).toBeLessThan(DUCK_ATTACK_S); // the cue really is late for its attack (liveness of the case)
    const sets = p.duckMusic.calls.filter((c) => c[0] === 'set');
    expect(sets[sets.length - 1]).toEqual(['set', 1, ctxNow]);
    const m = ramps(p.duckMusic);
    expect(dbOf(m[0][0])).toBeCloseTo(-6, 6);
    expect(m[0][1]).toBeCloseTo(ctxNow + DUCK_ATTACK_S, 9);
  });

  it('a KO ducks the music -9 dB for 800 ms and leaves the ambience alone; a plain contact and a UI tick duck nothing', async () => {
    const { h, p } = await duckSetup();
    const scope = h.engine.scheduler.openScope({});
    h.engine.scheduler.scheduleCue(scope, 'c', h.now() + 300, 'strike', 'contact', { slot: 'c' });
    h.engine.scheduler.scheduleCue(scope, 't', h.now() + 300, 'pickTick', 'ui', { slot: 't' });
    expect(ramps(p.duckMusic)).toHaveLength(0);
    h.engine.scheduler.scheduleCue(scope, 'ko', h.now() + 300, 'ko', 'koSweet', { slot: 'ko' });
    const at = h.web.startLog().filter((s) => s.kind === 'koSweet')[0].startCtx;
    const m = ramps(p.duckMusic);
    expect(dbOf(m[1][0])).toBeCloseTo(-9, 6);
    expect(m[2][1] - m[1][1]).toBeCloseTo(0.8, 9);
    expect(m[1][1]).toBeCloseTo(at, 9);
    expect(ramps(p.duckAmbience)).toHaveLength(0);
  });

  it('a banner voice ducks -3 dB for its own length (kind ui alone does not); a sting (fanfare) -12 dB for its own length', async () => {
    const { h, p } = await duckSetup();
    const scope = h.engine.scheduler.openScope({});
    h.engine.scheduler.scheduleCue(scope, 'b', h.now() + 300, 'roundBanner', 'ui', { slot: 'b' });
    const m1 = ramps(p.duckMusic);
    expect(dbOf(m1[1][0])).toBeCloseTo(-3, 6);
    expect(m1[2][1] - m1[1][1]).toBeGreaterThan(0.15); // the banner voice's own length (200 ms voice + tail)
    h.advance(5000);
    const scope2 = h.engine.scheduler.openScope({});
    const before = ramps(p.duckMusic).length;
    h.engine.scheduler.scheduleCue(scope2, 'v', h.now() + 300, 'victory', 'fanfare', { slot: 'v' });
    const m2 = ramps(p.duckMusic).slice(before);
    expect(dbOf(m2[m2.length - 3][0])).toBeCloseTo(-12, 6);
  });

  it('overlapping ducks merge by the deepest: a clash inside a sting never lifts the bed, and the bed ends at unity', async () => {
    const { h, p } = await duckSetup();
    const scope = h.engine.scheduler.openScope({});
    h.engine.scheduler.scheduleCue(scope, 'v', h.now() + 300, 'victory', 'fanfare', { slot: 'v' });
    h.engine.scheduler.scheduleCue(scope, 'k', h.now() + 400, 'clash', 'clash', { slot: 'k' });
    const m = liveRamps(p.duckMusic);
    const floorDb = Math.min(...m.map((r) => dbOf(r[0])));
    expect(floorDb).toBeCloseTo(-12, 6); // never deeper than the deepest, never shallower while the sting holds
    expect(m[m.length - 1][0]).toBe(1);
    const times = m.map((r) => r[1]);
    expect([...times].sort((a, b) => a - b)).toEqual(times); // monotone automation times
  });

  it('stats() reads the live duck level of each bed', async () => {
    const { h, p } = await duckSetup();
    p.duckMusic.value = 10 ** (-6 / 20);
    p.duckAmbience.value = 10 ** (-4 / 20);
    expect(h.web.backendStats()).toMatchObject({ musicDuckDb: -6, ambienceDuckDb: -4 });
  });

  it('a duck that throws never throws out of the cue start', async () => {
    const { h, p } = await duckSetup();
    (p.duckMusic as unknown as { cancelScheduledValues: () => never }).cancelScheduledValues = () => {
      throw new Error('boom');
    };
    const scope = h.engine.scheduler.openScope({});
    expect(h.engine.scheduler.scheduleCue(scope, 'k', h.now() + 300, 'clash', 'clash', { slot: 'k' })).toBe('schedule');
  });
});

describe('WI-7 master meter (debug): the peak has no noise floor, the limiter reduction and the poll count are read', () => {
  const meter = async () => {
    const h = makeHarness({ debug: true });
    await trustedClick(h);
    const ctx = h.ctxs[0] as unknown as { analysers: Array<Record<string, unknown>>; compressors: Array<Record<string, unknown>> };
    const tap = ctx.analysers[0];
    const lim = ctx.compressors[0];
    const poll = (level: number, reduction: number): void => {
      tap.getFloatTimeDomainData = (buf: Float32Array) => buf.fill(level);
      lim.reduction = reduction;
      for (const fn of h.intervals) fn();
    };
    return { h, poll };
  };

  it('reads the largest sample, converts it to dBFS, counts polls, and keeps the deepest limiter reduction as a positive number', async () => {
    const { h, poll } = await meter();
    poll(0.5, -2);
    poll(0.25, -4.5);
    poll(0.1, -1);
    expect(h.web.masterPeak()).toMatchObject({ peak: 0.5, polls: 3, limiterReductionDb: 4.5 });
    expect(h.web.masterPeak()?.peakDb).toBeCloseTo(-6.0206, 3);
  });

  it('has no noise floor: a signal at -120 dBFS is seen (a muted mix must read as exactly silent, and "below -90" needs the meter to see that low)', async () => {
    const { h, poll } = await meter();
    poll(0, 0);
    expect(h.web.masterPeak()).toMatchObject({ peak: 0, peakDb: -Infinity, polls: 1, limiterReductionDb: 0 });
    poll(1e-6, 0);
    expect(h.web.masterPeak()?.peakDb).toBeCloseTo(-120, 3);
  });

  it('reset clears the peak, the reduction and the poll count; the peak log keeps only audible polls', async () => {
    const { h, poll } = await meter();
    poll(0.3, -3);
    expect(h.web.masterPeakLog()).toHaveLength(1);
    poll(1e-6, 0);
    expect(h.web.masterPeakLog()).toHaveLength(1);
    h.web.resetMasterPeak();
    expect(h.web.masterPeak()).toMatchObject({ peak: 0, peakDb: -Infinity, atPerf: null, limiterReductionDb: 0, polls: 0 });
    expect(h.web.masterPeak()?.gains).toMatchObject({ sfx: BUS_GAIN.sfx, ui: BUS_GAIN.ui, voice: BUS_GAIN.voice, duckMusic: 1 });
    expect(h.web.masterPeakLog()).toEqual([]);
  });

  it('a limiter without a numeric reduction reads as none', async () => {
    const { h, poll } = await meter();
    poll(0.2, Number.NaN);
    expect(h.web.masterPeak()?.limiterReductionDb).toBe(0);
  });

  it('without the debug flag there is no meter at all', async () => {
    const h = makeHarness({ debug: false });
    await trustedClick(h);
    expect(h.intervals).toHaveLength(0);
    expect(h.web.masterPeak()).toBeNull();
  });
});

describe('WI-7 topology: every edge of the graph is pinned (bus -> duck | tone -> master -> limiter -> destination / masterTap)', () => {
  type N = { conn: unknown[] };
  const graph = async (debug: boolean) => {
    const h = makeHarness({ debug });
    await trustedClick(h);
    const ctx = h.ctxs[0] as unknown as { gains: N[]; compressors: N[]; analysers: N[]; filters: N[]; destination: N };
    const [master, music, ambience, sfx, ui, voice, duckMusic, duckAmbience] = ctx.gains;
    return { h, ctx, master, music, ambience, sfx, ui, voice, duckMusic, duckAmbience, shelf: ctx.filters[0], lowpass: ctx.filters[1], limiter: ctx.compressors[0], dest: ctx.destination };
  };
  const edges = (g: Awaited<ReturnType<typeof graph>>): string[] => {
    const name = new Map<unknown, string>([
      [g.master, 'master'], [g.music, 'music'], [g.ambience, 'ambience'], [g.sfx, 'sfx'], [g.ui, 'ui'], [g.voice, 'voice'],
      [g.duckMusic, 'duckMusic'], [g.duckAmbience, 'duckAmbience'], [g.limiter, 'limiter'], [g.dest, 'destination'], [g.shelf, 'toneShelf'], [g.lowpass, 'toneLowpass'],
    ]);
    g.ctx.analysers.forEach((a, i) => name.set(a, i === 0 ? 'masterTap' : `analyser${i}`));
    const out: string[] = [];
    for (const [node, n] of name) for (const to of (node as N).conn) out.push(`${n} -> ${name.get(to) ?? 'UNKNOWN'}`);
    return out.sort();
  };

  it('debug: exactly the 12 edges (sfx and ui through the tone stage, 2026-10-12), with masterTap AFTER the limiter (it measures what reaches the destination)', async () => {
    const g = await graph(true);
    expect(g.ctx.gains).toHaveLength(8);
    expect(g.ctx.compressors).toHaveLength(1);
    expect(g.ctx.analysers).toHaveLength(1);
    expect(edges(g)).toEqual([
      'ambience -> duckAmbience',
      'duckAmbience -> master',
      'duckMusic -> master',
      'limiter -> destination',
      'limiter -> masterTap',
      'master -> limiter',
      'music -> duckMusic',
      'sfx -> toneShelf',
      'toneLowpass -> master',
      'toneShelf -> toneLowpass',
      'ui -> toneShelf',
      'voice -> master',
    ]);
  });

  it('release: the same 11 audio edges and no meter at all', async () => {
    const g = await graph(false);
    expect(g.ctx.analysers).toHaveLength(0);
    expect(edges(g)).toEqual([
      'ambience -> duckAmbience',
      'duckAmbience -> master',
      'duckMusic -> master',
      'limiter -> destination',
      'master -> limiter',
      'music -> duckMusic',
      'sfx -> toneShelf',
      'toneLowpass -> master',
      'toneShelf -> toneLowpass',
      'ui -> toneShelf',
      'voice -> master',
    ]);
  });

  it('tone stage (Tim 2026-10-12): a high shelf then a low-pass, on the sfx and ui buses only, with the module constants', async () => {
    const g = await graph(false);
    const sh = g.shelf as unknown as { type: string; frequency: { value: number }; gain: { value: number } };
    const lp = g.lowpass as unknown as { type: string; frequency: { value: number }; Q: { value: number } };
    expect([sh.type, sh.frequency.value, sh.gain.value]).toEqual(['highshelf', TONE_SHELF_HZ, TONE_SHELF_DB]);
    expect([lp.type, lp.frequency.value]).toEqual(['lowpass', TONE_LOWPASS_HZ]);
    expect(lp.Q.value).toBeCloseTo(TONE_LOWPASS_Q_DB, 6); // dB in Web Audio: the flat corner, no resonance bump
    expect(TONE_SHELF_DB).toBeLessThan(0); // pure attenuation: it can never add to the limiter's input
    for (const bus of [g.music, g.ambience, g.voice]) expect(bus.conn).not.toContain(g.shelf); // beds and the announcer stay untouched
  });

  it('positive control: the FAKE disconnect removes edges like the real node (else a kept bus -> master path would be invisible)', async () => {
    const g = await graph(true);
    const music = g.music as N & { connect(to: unknown): void; disconnect(to?: unknown): void };
    music.connect(g.master);
    expect(edges(g)).toContain('music -> master'); // the M3c shape is visible to the edge list
    music.disconnect(g.master);
    expect(music.conn).toEqual([g.duckMusic]);
    music.disconnect();
    expect(music.conn).toEqual([]);
  });
});

// ---- WI-8 bed loops: load, start, fade, and the WI-8-R2 eviction + retry -----------------------------------------------------------------
describe('WI-8 bed loops (WI-8-R2): loadLoop / startLoop / fadeOut, eviction to the retain set, one retry', () => {
  const MENU = MUSIC_LOOPS.menu;
  const SELECT = MUSIC_LOOPS.select;
  const DOCKS = MUSIC_LOOPS['arena:docks'];
  const AMB = AMBIENCE_LOOPS['arena:docks'];
  /** Each url's bytes carry a distinct first byte (the decoded buffer's `tag`), 10 bytes long: 1000 frames x 2 ch x 4 B = 8000 B decoded. */
  const TAGS: Record<string, number> = { [MENU.url]: 1, [SELECT.url]: 2, [DOCKS.url]: 3, [AMB.url]: 4 };
  const ONE = 1000 * 2 * 4;
  const settle = async (): Promise<void> => {
    for (let i = 0; i < 4; i += 1) await flush();
  };
  const keep = (music: { need: string[]; preload?: string[] }, ambience: { need: string[]; preload?: string[] } = { need: [] }): BedRetain => ({
    music: { need: music.need, preload: music.preload ?? [] },
    ambience: { need: ambience.need, preload: ambience.preload ?? [] },
  });
  async function bedRig(o: { fetchFails?: number; decodeFails?: number; bedEviction?: boolean; debug?: boolean } = {}) {
    const fetched: string[] = [];
    let fetchFails = o.fetchFails ?? 0;
    const h = makeHarness({
      debug: o.debug ?? true,
      decodeFails: o.decodeFails,
      bedEviction: o.bedEviction,
      fetchBytes: (url) => {
        fetched.push(url);
        if (fetchFails > 0) {
          fetchFails -= 1;
          return Promise.reject(new Error('net'));
        }
        const b = new Uint8Array(10);
        b[0] = TAGS[url] ?? 9;
        return Promise.resolve(b.buffer);
      },
    });
    await trustedClick(h);
    const ctx = h.ctxs[0] as unknown as { sources: Array<{ node: Record<string, unknown>; starts: number[][]; stops: number[] }>; gains: unknown[]; currentTime: number; holdDecodes: boolean; heldDecodes: Array<() => void> };
    const decoded = (): string[] => h.web.bedDecoded().map((d) => d.url).sort();
    const bytes = (): number => h.web.backendStats().decodedBytes;
    const ended = (i: number): void => (ctx.sources[i].node.onended as () => void)();
    return { h, ctx, fetched, decoded, bytes, ended };
  }

  it('loadLoop fetches a loop ONCE and decodes it once; hasLoop then holds; decodedBytes counts it; the debug log has its row', async () => {
    const r = await bedRig();
    r.h.web.loadLoop(MENU.url, MENU);
    r.h.web.loadLoop(MENU.url, MENU);
    await settle();
    expect(r.fetched).toEqual([MENU.url]);
    expect(r.h.web.hasLoop(MENU.url)).toBe(true);
    expect(r.bytes()).toBe(ONE);
    expect(r.h.web.bedLoads()).toHaveLength(1);
    r.h.web.loadLoop(MENU.url, MENU);
    await settle();
    expect(r.fetched).toHaveLength(1);
    expect(r.h.web.bedLoads()).toHaveLength(1);
  });

  it('startLoop plays exactly the requested loop: its own buffer, its loop region, bar 0, a 0 -> 1 fade-in, on the requested bus; null if not decoded', async () => {
    const r = await bedRig();
    expect(r.h.web.startLoop('music', MENU.url, MENU, 1, 0.05)).toBeNull();
    r.h.web.loadLoop(MENU.url, MENU);
    r.h.web.loadLoop(AMB.url, AMB);
    await settle();
    const n0 = r.ctx.sources.length;
    const h1 = r.h.web.startLoop('music', MENU.url, MENU, 2, 0.05);
    const h2 = r.h.web.startLoop('ambience', AMB.url, AMB, 3, 1.5);
    expect(h1?.startCtx).toBe(2);
    expect(h2?.startCtx).toBe(3);
    const [m, a] = r.ctx.sources.slice(n0);
    expect((m.node.buffer as { tag: number }).tag).toBe(TAGS[MENU.url]);
    expect((a.node.buffer as { tag: number }).tag).toBe(TAGS[AMB.url]);
    expect(m.node).toMatchObject({ loop: true, loopStart: MENU.loopStartS, loopEnd: MENU.loopEndS });
    expect(m.starts).toEqual([[2, MENU.loopStartS]]);
    const env = (m.node.conn as Array<{ gain: FakeParam; conn: unknown[] }>)[0];
    expect(env.gain.calls).toEqual([['set', 0, 2], ['ramp', 1, 2.05]]);
    expect(env.conn[0]).toBe(r.ctx.gains[1]); // the music bus
    expect((a.node.conn as Array<{ conn: unknown[] }>)[0].conn[0]).toBe(r.ctx.gains[2]); // the ambience bus
    // a start in the past starts now
    r.ctx.currentTime = 5;
    expect(r.h.web.startLoop('music', MENU.url, MENU, 1, 0.05)?.startCtx).toBe(5);
  });

  it('fadeOut ramps the loop to 0 from its time over its length and stops it 20 ms after; after stop() a fade is a no-op', async () => {
    const r = await bedRig();
    r.h.web.loadLoop(MENU.url, MENU);
    await settle();
    const n0 = r.ctx.sources.length;
    const hd = r.h.web.startLoop('music', MENU.url, MENU, 1, 0.05);
    const src = r.ctx.sources[n0];
    const env = (src.node.conn as Array<{ gain: FakeParam }>)[0];
    hd?.fadeOut(4, 1.5);
    expect(env.gain.calls.slice(2)).toEqual([['cancel', 4], ['set', 1, 4], ['ramp', 0, 5.5]]);
    expect(src.stops).toHaveLength(1);
    expect(src.stops[0]).toBeCloseTo(5.52, 9);
    const hd2 = r.h.web.startLoop('music', MENU.url, MENU, 1, 0.05);
    const src2 = r.ctx.sources[n0 + 1];
    hd2?.stop();
    expect(src2.stops).toEqual([0]);
    hd2?.fadeOut(4, 1.5);
    expect(src2.stops).toEqual([0]);
  });

  it('EVICTION: only the retain set decodes; a loop leaving it is dropped and leaves decodedBytes; its bytes stay (no refetch when needed again)', async () => {
    const r = await bedRig();
    r.h.web.retainLoops(keep({ need: [MENU.url] }));
    for (const l of [MENU, SELECT, DOCKS]) r.h.web.loadLoop(l.url, l);
    await settle();
    expect(r.fetched).toHaveLength(3);
    expect(r.decoded()).toEqual([MENU.url]);
    expect(r.bytes()).toBe(ONE);
    r.h.web.retainLoops(keep({ need: [SELECT.url] }));
    await settle();
    expect(r.decoded()).toEqual([SELECT.url]);
    expect(r.bytes()).toBe(ONE);
    r.h.web.retainLoops(keep({ need: [MENU.url] }));
    await settle();
    expect(r.decoded()).toEqual([MENU.url]);
    expect(r.fetched).toHaveLength(3); // decoded again from the kept bytes
    expect(r.h.web.hasLoop(SELECT.url)).toBe(false);
  });

  it(`the preload part fills a bus only up to MAX_DECODED_LOOPS_PER_BUS (${MAX_DECODED_LOOPS_PER_BUS}), in its order; need is never refused`, async () => {
    const r = await bedRig();
    r.h.web.retainLoops(keep({ need: [MENU.url], preload: [DOCKS.url, SELECT.url] }, { need: [], preload: [AMB.url] }));
    for (const l of [MENU, SELECT, DOCKS, AMB]) r.h.web.loadLoop(l.url, l);
    await settle();
    expect(r.decoded()).toEqual([AMB.url, DOCKS.url, MENU.url].sort());
    expect(MAX_DECODED_LOOPS_PER_BUS).toBe(2);
    r.h.web.retainLoops(keep({ need: [MENU.url, SELECT.url, DOCKS.url] }));
    await settle();
    expect(r.decoded()).toEqual([DOCKS.url, MENU.url, SELECT.url].sort());
  });

  it('NEVER evicts a loop that is playing or fading: it leaves when its source ENDS (fade) or is stopped, not before', async () => {
    const r = await bedRig();
    r.h.web.retainLoops(keep({ need: [MENU.url] }));
    for (const l of [MENU, SELECT, DOCKS]) r.h.web.loadLoop(l.url, l);
    await settle();
    const n0 = r.ctx.sources.length;
    const menu = r.h.web.startLoop('music', MENU.url, MENU, 1, 0.05);
    r.h.web.retainLoops(keep({ need: [SELECT.url] }));
    await settle();
    expect(r.decoded()).toEqual([MENU.url, SELECT.url].sort()); // menu plays on
    menu?.fadeOut(2, 1.5);
    r.h.web.retainLoops(keep({ need: [SELECT.url] }));
    await settle();
    expect(r.decoded()).toContain(MENU.url); // fading
    expect(r.h.web.bedDecoded().find((d) => d.url === MENU.url)?.playing).toBe(1);
    r.ended(n0);
    await settle();
    expect(r.decoded()).toEqual([SELECT.url]);
    expect(r.bytes()).toBe(ONE);
    // stop() releases at once (a superseded start that never sounded)
    const sel = r.h.web.startLoop('music', SELECT.url, SELECT, 5, 0.05);
    r.h.web.retainLoops(keep({ need: [DOCKS.url] }));
    await settle();
    expect(r.decoded()).toEqual([DOCKS.url, SELECT.url].sort());
    sel?.stop();
    await settle();
    expect(r.decoded()).toEqual([DOCKS.url]);
    expect(r.bytes()).toBe(ONE);
    r.ended(n0 + 1); // a late onended after stop() changes nothing (released once)
    expect(r.h.web.bedDecoded().find((d) => d.url === DOCKS.url)?.playing).toBe(0);
  });

  it('a loop un-needed while it decodes is never held', async () => {
    const r = await bedRig();
    r.ctx.holdDecodes = true;
    r.h.web.retainLoops(keep({ need: [MENU.url] }));
    r.h.web.loadLoop(MENU.url, MENU);
    await settle();
    expect(r.ctx.heldDecodes).toHaveLength(1); // the decode is in flight
    r.h.web.retainLoops(keep({ need: [SELECT.url] }));
    r.ctx.heldDecodes.splice(0).forEach((f) => f());
    await settle();
    expect(r.decoded()).toEqual([]);
    expect(r.bytes()).toBe(0);
  });

  it('the positive control `bedEviction: false` (debug only) keeps everything; the same option without debug changes nothing', async () => {
    const off = await bedRig({ bedEviction: false });
    off.h.web.retainLoops(keep({ need: [MENU.url] }));
    for (const l of [MENU, SELECT, DOCKS]) off.h.web.loadLoop(l.url, l);
    await settle();
    expect(off.bytes()).toBe(3 * ONE);
    const rel = await bedRig({ bedEviction: false, debug: false });
    rel.h.web.retainLoops(keep({ need: [MENU.url] }));
    for (const l of [MENU, SELECT, DOCKS]) rel.h.web.loadLoop(l.url, l);
    await settle();
    expect(rel.bytes()).toBe(ONE);
    expect(rel.h.web.bedDecoded()).toEqual([]); // the debug list is empty without debug
  });

  it(`RETRY: a failed fetch is tried again ${BED_RETRIES} time; two failures leave the bed absent and nothing fetches it again`, async () => {
    const once = await bedRig({ fetchFails: 1 });
    once.h.web.loadLoop(MENU.url, MENU);
    await settle();
    expect(once.fetched).toEqual([MENU.url, MENU.url]);
    expect(once.h.web.hasLoop(MENU.url)).toBe(true);
    const twice = await bedRig({ fetchFails: 2 });
    twice.h.web.loadLoop(MENU.url, MENU);
    await settle();
    twice.h.web.loadLoop(MENU.url, MENU);
    await settle();
    expect(twice.fetched).toEqual([MENU.url, MENU.url]);
    expect(twice.h.web.hasLoop(MENU.url)).toBe(false);
  });

  it('RETRY: a failed decode refetches and decodes once more; a second failed decode leaves the bed absent', async () => {
    const once = await bedRig({ decodeFails: 1 });
    once.h.web.loadLoop(MENU.url, MENU);
    await settle();
    expect(once.fetched).toEqual([MENU.url, MENU.url]);
    expect(once.h.web.hasLoop(MENU.url)).toBe(true);
    expect(once.bytes()).toBe(ONE);
    const twice = await bedRig({ decodeFails: 2 });
    twice.h.web.loadLoop(MENU.url, MENU);
    await settle();
    twice.h.web.loadLoop(MENU.url, MENU);
    await settle();
    expect(twice.fetched).toEqual([MENU.url, MENU.url]);
    expect(twice.h.web.hasLoop(MENU.url)).toBe(false);
    expect(twice.bytes()).toBe(0);
  });

  it('retainLoops / loadLoop never throw (a malformed request is absorbed)', async () => {
    const r = await bedRig();
    expect(() => r.h.web.retainLoops(null as unknown as BedRetain)).not.toThrow();
    expect(() => r.h.web.retainLoops({} as unknown as BedRetain)).not.toThrow();
    expect(() => r.h.web.loadLoop(MENU.url, null as unknown as typeof MENU)).not.toThrow();
  });
});
