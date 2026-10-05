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
import { createWebAudioBackend, RESUME_GRACE_MS, type BackendEnv } from './webAudioBackend';

type Fn = (ev: { isTrusted?: boolean }) => void;

function makeHarness(opts: { userActivationApi?: boolean; debug?: boolean; syncBiasMs?: number; tapsFactory?: BackendEnv['tapsFactory'] } = {}) {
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

  const param = () => ({ value: 0, setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined });
  const ctxs: FakeCtx[] = [];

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
        disconnect: () => undefined,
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
    createDynamicsCompressor = () => this.node();
    createAnalyser = () => this.node();
    createOscillator = () => this.node();
    createBiquadFilter = () => this.node();
    createStereoPanner = () => this.node();
    createBufferSource = () => this.node();
    createBuffer = (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n), duration: n / 48000 });
  }

  const env: BackendEnv = {
    win,
    doc,
    AudioContextCtor: FakeCtx as unknown as BackendEnv['AudioContextCtor'],
    nav: opts.userActivationApi === false ? {} : { userActivation: ua },
    now: () => now,
    storage: null,
    setInterval: () => 0,
    tapsFactory: opts.tapsFactory,
  };
  const web = createWebAudioBackend({ debug: opts.debug ?? false, env, syncBiasMs: opts.syncBiasMs });
  const engine = createWebEngine(web, true);
  return {
    log,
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
