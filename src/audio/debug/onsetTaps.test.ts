// The WI-3 onset taps, tested WITHOUT a browser: the worklet source string (the very code that ships) is
// evaluated against fake worklet globals and fed synthetic signals with known onsets and peaks.
// Positive controls are in the same file: each "must NOT detect" case has a twin that must.

import { describe, expect, it } from 'vitest';
import {
  createOnsetTaps,
  ctxToPerf,
  ONSET_PROCESSOR_NAME,
  ONSET_TAP,
  ONSET_WORKLET_SOURCE,
  onsetTapOptions,
  SWING_TAP_LEVELS,
  tapFamilyOf,
  TAP_RESOLVE_DELAY_MS,
  type ClockSample,
  type TapDeps,
} from './onsetTaps';
import { CUE_KINDS } from '../cues';

const SR = 48000;
const ms = (x: number): number => Math.round((x / 1000) * SR);

interface Msg {
  k: string;
  frame?: number;
  peak: number;
  onsetFrame?: number;
  peakFrame?: number;
}

function makeProcessor(mode: 'onset' | 'swing') {
  const posted: Msg[] = [];
  const scope: Record<string, unknown> = {
    sampleRate: SR,
    currentFrame: 0,
    AudioWorkletProcessor: class {
      port = { postMessage: (m: Msg) => posted.push(m) };
    },
    registerProcessor: (_n: string, ctor: unknown) => {
      scope.ctor = ctor;
    },
  };
  // `with (scope)` lets the shipped source read the worklet globals (currentFrame, sampleRate) by bare name.
  new Function('scope', `with (scope) { ${ONSET_WORKLET_SOURCE} }`)(scope);
  const Ctor = scope.ctor as new (o: unknown) => { process(inputs: Float32Array[][]): boolean };
  const proc = new Ctor({ processorOptions: onsetTapOptions(mode) });
  return {
    posted,
    feed(signal: Float32Array, startFrame = 0): void {
      for (let i = 0; i < signal.length; i += 128) {
        scope.currentFrame = startFrame + i;
        const chunk = signal.subarray(i, Math.min(i + 128, signal.length));
        const buf = new Float32Array(128);
        buf.set(chunk);
        proc.process([[buf]]);
      }
    },
  };
}

/** `total` ms of signal built from segments: sine bursts with an exponential attack and a decay, over silence. */
function build(totalMs: number, bursts: Array<{ atMs: number; lenMs: number; amp: number; hz?: number; attackMs?: number }>): Float32Array {
  const out = new Float32Array(ms(totalMs));
  for (const b of bursts) {
    const hz = b.hz ?? 180;
    const att = b.attackMs ?? 3;
    const start = ms(b.atMs);
    const len = ms(b.lenMs);
    for (let i = 0; i < len && start + i < out.length; i += 1) {
      const t = i / SR;
      const env = Math.min(1, t / (att / 1000)) * Math.exp(-i / (len * 0.35));
      out[start + i] += b.amp * env * Math.sin(2 * Math.PI * hz * t);
    }
  }
  return out;
}

const firstAtOrAbove = (sig: Float32Array, level: number): number => sig.findIndex((v) => Math.abs(v) >= level);
const ON = Math.pow(10, ONSET_TAP.onDb / 20);

describe('onset tap (worklet source, evaluated)', () => {
  it('registers under the shipped processor name', () => {
    expect(ONSET_WORKLET_SOURCE).toContain(`registerProcessor('${ONSET_PROCESSOR_NAME}'`);
  });

  it('detects a slow-attack 180 Hz voice (zero crossing inside its first lobe) exactly at its -30 dBFS crossing', () => {
    const sig = build(1000, [{ atMs: 300, lenMs: 250, amp: 0.2, hz: 180, attackMs: 6 }]);
    const p = makeProcessor('onset');
    p.feed(sig);
    expect(p.posted.filter((m) => m.k === 'onset')).toHaveLength(1);
    expect(p.posted[0].frame).toBe(firstAtOrAbove(sig, ON));
  });

  it('detects a voice that starts at a sample step (no ramp) at its first sample', () => {
    const sig = build(800, [{ atMs: 200, lenMs: 100, amp: 0.3, hz: 900, attackMs: 0.001 }]);
    const p = makeProcessor('onset');
    p.feed(sig);
    expect(p.posted).toHaveLength(1);
    expect(p.posted[0].frame).toBe(firstAtOrAbove(sig, ON));
  });

  it('detects each of a series of cues spaced 430 ms apart', () => {
    const sig = build(3000, [0, 1, 2, 3, 4, 5].map((k) => ({ atMs: 200 + k * 430, lenMs: 220, amp: 0.2 })));
    const p = makeProcessor('onset');
    p.feed(sig);
    expect(p.posted).toHaveLength(6);
  });

  it('refractory: a second rise inside 80 ms is ignored, the same rise after 80 ms is detected', () => {
    const early = build(800, [
      { atMs: 100, lenMs: 8, amp: 0.3 },
      { atMs: 150, lenMs: 8, amp: 0.3 }, // 50 ms later, after > 40 ms of silence: the refractory alone must drop it
    ]);
    const a = makeProcessor('onset');
    a.feed(early);
    expect(a.posted).toHaveLength(1);
    const late = build(800, [
      { atMs: 100, lenMs: 8, amp: 0.3 },
      { atMs: 230, lenMs: 8, amp: 0.3 }, // 130 ms later
    ]);
    const b = makeProcessor('onset');
    b.feed(late);
    expect(b.posted).toHaveLength(2);
  });

  it('quiet precondition: a step from a -40 dBFS bed is NOT an onset; the same step from silence is', () => {
    const bed = new Float32Array(ms(800));
    for (let i = 0; i < bed.length; i += 1) bed[i] = 0.01 * Math.sin((2 * Math.PI * 300 * i) / SR); // -40 dBFS: above -50, below -30
    const step = build(800, [{ atMs: 400, lenMs: 100, amp: 0.2, attackMs: 0.001 }]);
    const withBed = new Float32Array(bed.length);
    for (let i = 0; i < bed.length; i += 1) withBed[i] = bed[i] + step[i];
    const a = makeProcessor('onset');
    a.feed(withBed);
    expect(a.posted).toHaveLength(0);
    const b = makeProcessor('onset');
    b.feed(step);
    expect(b.posted).toHaveLength(1);
  });

  it('a soft attack that dips back under -50 dBFS inside its own rise is still ONE onset (it must not disarm)', () => {
    const sig = build(900, [
      { atMs: 300, lenMs: 1, amp: 0.006, attackMs: 0.001, hz: 2000 }, // a blip just above -50 dBFS ...
      { atMs: 316, lenMs: 200, amp: 0.2, attackMs: 8, hz: 180 }, // ... 15 ms of silence (longer than the 4 ms hold), then the real rise
    ]);
    const p = makeProcessor('onset');
    p.feed(sig);
    expect(p.posted).toHaveLength(1);
  });

  it('re-attack: a second hit 90 ms later, inside the tail of the first (never quiet), is a second onset', () => {
    const sig = build(1000, [
      { atMs: 200, lenMs: 400, amp: 0.3 }, // a long decaying tail: still about -23 dBFS at +90 ms
      { atMs: 290, lenMs: 100, amp: 0.8 },
    ]);
    const p = makeProcessor('onset');
    p.feed(sig);
    expect(p.posted).toHaveLength(2);
  });

  it('re-attack controls: a hit inside the 80 ms refractory, a swell under +10 dB, and a loud step with NO earlier onset are not onsets', () => {
    const tail = { atMs: 200, lenMs: 400, amp: 0.3 };
    const inside = makeProcessor('onset');
    inside.feed(build(1000, [tail, { atMs: 260, lenMs: 100, amp: 0.8 }])); // 60 ms later: refractory
    expect(inside.posted).toHaveLength(1);
    const soft = makeProcessor('onset');
    soft.feed(build(1000, [tail, { atMs: 290, lenMs: 100, amp: 0.2 }])); // adds well under +10 dB over the tail
    expect(soft.posted).toHaveLength(1);
    const lone = makeProcessor('onset');
    const bed = new Float32Array(ms(1000));
    for (let i = 0; i < bed.length; i += 1) bed[i] = 0.01 * Math.sin((2 * Math.PI * 300 * i) / SR);
    const step = build(1000, [{ atMs: 500, lenMs: 100, amp: 0.5, attackMs: 0.001 }]);
    lone.feed(bed.map((v, i) => v + step[i]));
    expect(lone.posted).toHaveLength(0);
  });

  it('a re-attack more than 400 ms after the previous onset is not accepted by the tail rule (no earlier onset in the tail)', () => {
    const p = makeProcessor('onset');
    // a sustained -23 dBFS bed that started loud: its onset fires once; a +12 dB step 700 ms later is outside the tail window
    const sig = build(1500, [{ atMs: 100, lenMs: 2000, amp: 0.07, attackMs: 0.001 }, { atMs: 900, lenMs: 200, amp: 0.4, attackMs: 0.001 }]);
    p.feed(sig);
    expect(p.posted).toHaveLength(1);
  });

  it('a sound below -30 dBFS is never an onset (negative control for the threshold)', () => {
    const sig = build(600, [{ atMs: 100, lenMs: 100, amp: 0.02 }]); // -34 dBFS
    const p = makeProcessor('onset');
    p.feed(sig);
    expect(p.posted).toHaveLength(0);
  });

  it('the swing tap uses -40 / -60 dBFS: a -36 dBFS whoosh is heard by it and not by the impact tap', () => {
    expect(SWING_TAP_LEVELS).toEqual({ onDb: -40, offDb: -60 });
    const quiet = build(800, [{ atMs: 200, lenMs: 120, amp: 0.016 }]); // -36 dBFS
    const impact = makeProcessor('onset');
    impact.feed(quiet);
    expect(impact.posted).toHaveLength(0);
    const swing = makeProcessor('swing');
    swing.feed(quiet);
    expect(swing.posted.filter((m) => m.k === 'swing')).toHaveLength(1);
  });

  it('reports the onset frame as an absolute context frame (currentFrame + index)', () => {
    const sig = build(400, [{ atMs: 100, lenMs: 60, amp: 0.2 }]);
    const p = makeProcessor('onset');
    p.feed(sig, 96000);
    expect(p.posted[0].frame).toBe(96000 + firstAtOrAbove(sig, ON));
  });
});

describe('swing tap (the same detector, then the envelope PEAK within 200 ms)', () => {
  /** A swell: raised-cosine envelope over `lenMs`, peaking at `peakMs` (the synth whoosh peaks at 40 ms of 120). */
  function swell(totalMs: number, atMs: number, lenMs: number, peakMs: number, amp: number): Float32Array {
    const out = new Float32Array(ms(totalMs));
    const start = ms(atMs);
    const len = ms(lenMs);
    const pk = ms(peakMs);
    let seed = 7;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
    for (let i = 0; i < len; i += 1) {
      const env = i < pk ? Math.sin((Math.PI / 2) * (i / pk)) : Math.cos((Math.PI / 2) * ((i - pk) / (len - pk)));
      out[start + i] = amp * env * rnd();
    }
    return out;
  }

  it('reports one swing, its peak within a few ms of the true envelope peak (the 2 ms smoother biases it late)', () => {
    const sig = swell(1000, 300, 120, 40, 0.3);
    const p = makeProcessor('swing');
    p.feed(sig);
    const sw = p.posted.filter((m) => m.k === 'swing');
    expect(sw).toHaveLength(1);
    const truePeakFrame = ms(300) + ms(40);
    const errMs = (((sw[0].peakFrame as number) - truePeakFrame) / SR) * 1000;
    expect(Math.abs(errMs)).toBeLessThanOrEqual(8);
    expect((sw[0].onsetFrame as number) < (sw[0].peakFrame as number)).toBe(true);
  });

  it('a louder sound that arrives after the 200 ms window does not become the peak', () => {
    const sig = build(1400, [
      { atMs: 300, lenMs: 100, amp: 0.1 },
      { atMs: 700, lenMs: 100, amp: 0.6 }, // 400 ms after the onset: outside the window
    ]);
    const p = makeProcessor('swing');
    p.feed(sig);
    const sw = p.posted.filter((m) => m.k === 'swing')[0];
    expect((((sw.peakFrame as number) - (sw.onsetFrame as number)) / SR) * 1000).toBeLessThanOrEqual(200);
    expect(sw.peak).toBeLessThan(0.2);
  });

  it('control: the onset-mode detector posts onsets, never swings (modes do not leak)', () => {
    const sig = swell(800, 200, 120, 40, 0.3);
    const p = makeProcessor('onset');
    p.feed(sig);
    expect(p.posted.every((m) => m.k === 'onset')).toBe(true);
    expect(p.posted.length).toBeGreaterThan(0);
  });
});

describe('ctxToPerf (context time -> performance time)', () => {
  const offsetMs = 12345.6;
  const samples = (n: number, jitter: (i: number) => number): ClockSample[] =>
    Array.from({ length: n }, (_, i) => {
      const c = 10 + i * 0.02;
      return { c, p: c * 1000 + offsetMs + jitter(i) };
    });

  it('recovers the offset from a clean clock', () => {
    const s = samples(100, () => 0);
    expect(ctxToPerf(s, 10.5)).toBeCloseTo(10500 + offsetMs, 6);
  });

  it('the window median shrugs off outlier samples (a nearest-sample reading would not)', () => {
    const s = samples(100, (i) => (i % 5 === 0 ? 8 : 0));
    expect(ctxToPerf(s, 10.5)).toBeCloseTo(10500 + offsetMs, 6);
  });

  it('is null without a clock (fewer than 3 samples even in the widened window)', () => {
    expect(ctxToPerf([], 5)).toBeNull();
    expect(ctxToPerf(samples(2, () => 0), 10.01)).toBeNull();
    expect(ctxToPerf(samples(100, () => 0), 500)).toBeNull(); // far outside every sample
  });
});

describe('tapFamilyOf: taps are chosen by cue KIND only', () => {
  it('impact family = contact, counter, clash, parry, shieldAbsorb, koSweet; swing = swing; nothing else', () => {
    const impact = ['contact', 'counter', 'clash', 'parry', 'shieldAbsorb', 'koSweet'];
    for (const k of CUE_KINDS) {
      const fam = tapFamilyOf(k);
      if (impact.includes(k)) expect(fam).toBe('impact');
      else if (k === 'swing') expect(fam).toBe('swing');
      else expect(fam).toBeNull();
    }
    expect(tapFamilyOf(undefined)).toBeNull();
  });
});

describe('createOnsetTaps (fake context and deps)', () => {
  function harness() {
    const intervals: Array<() => void> = [];
    const timeouts: Array<() => void> = [];
    const nodes: Array<{ port: { onmessage: ((e: { data: unknown }) => void) | null }; connected: unknown[] }> = [];
    let t = 0;
    const gainNode = () => ({ gain: { value: 1 }, connected: [] as unknown[], connect(n: unknown) { this.connected.push(n); } });
    const ctx = {
      sampleRate: SR,
      destination: {},
      createGain: gainNode,
      getOutputTimestamp: () => ({ contextTime: t, performanceTime: 5000 + t * 1000 + 3 }),
    };
    const deps: TapDeps = {
      addModule: async () => undefined,
      makeWorkletNode: () => {
        const n = { port: { onmessage: null as ((e: { data: unknown }) => void) | null }, connected: [] as unknown[], connect(x: unknown) { this.connected.push(x); } };
        nodes.push(n);
        return n as never;
      },
      setInterval: (fn) => {
        intervals.push(fn);
        return 0;
      },
      setTimeout: (fn) => {
        timeouts.push(fn);
        return 0;
      },
    };
    const master = { connected: [] as unknown[], connect(x: unknown) { this.connected.push(x); } };
    const taps = createOnsetTaps(ctx as never, master as never, deps);
    return {
      taps,
      nodes,
      master,
      tick: (cs: number) => {
        t = cs;
        for (const f of intervals) f();
      },
      flushTimeouts: () => {
        for (const f of timeouts.splice(0)) f();
      },
    };
  }

  it('wires impact, swing and master worklets, and becomes ready', async () => {
    const h = harness();
    expect(h.taps.ready()).toBe(false);
    await h.taps.readyPromise;
    expect(h.taps.ready()).toBe(true);
    expect(h.nodes).toHaveLength(3);
    expect(h.master.connected).toContain(h.nodes[2]); // the master worklet hangs off the post-limiter node
  });

  it('maps an onset to performance time through the clock window, and reports it as unresolved until then', async () => {
    const h = harness();
    await h.taps.readyPromise;
    for (let k = 0; k <= 100; k += 1) h.tick(1 + k * 0.02); // clock samples around context time 2.0
    h.nodes[0].port.onmessage?.({ data: { k: 'onset', frame: 2 * SR, peak: 0.2 } });
    expect(h.taps.read().unresolved).toBe(1);
    expect(h.taps.read().onsets[0].perf).toBeNull();
    h.flushTimeouts();
    const o = h.taps.read().onsets[0];
    expect(o.ctxS).toBeCloseTo(2, 9);
    expect(o.perf).toBeCloseTo(5000 + 2000 + 3, 6);
    expect(h.taps.read().unresolved).toBe(0);
    expect(TAP_RESOLVE_DELAY_MS).toBeGreaterThanOrEqual(650); // the +-0.6 s window must have closed
  });

  it('keeps swing and master events apart from impact onsets', async () => {
    const h = harness();
    await h.taps.readyPromise;
    for (let k = 0; k <= 100; k += 1) h.tick(1 + k * 0.02);
    h.nodes[1].port.onmessage?.({ data: { k: 'swing', onsetFrame: 2 * SR, peakFrame: 2 * SR + 1920, peak: 0.1 } });
    h.nodes[2].port.onmessage?.({ data: { k: 'onset', frame: 2 * SR, peak: 0.1 } });
    h.flushTimeouts();
    const r = h.taps.read();
    expect(r.onsets).toHaveLength(0);
    expect(r.swings).toHaveLength(1);
    expect(r.masterOnsets).toHaveLength(1);
    expect((r.swings[0].peakPerf as number) - (r.swings[0].onsetPerf as number)).toBeCloseTo(40, 6);
  });

  it('a failing module load leaves ready() false and never throws', async () => {
    const intervals: Array<() => void> = [];
    const ctx = { sampleRate: SR, destination: {}, createGain: () => ({ gain: { value: 1 }, connect: () => undefined }), getOutputTimestamp: () => ({}) };
    const taps = createOnsetTaps(ctx as never, { connect: () => undefined } as never, {
      addModule: async () => {
        throw new Error('no worklet');
      },
      makeWorkletNode: () => {
        throw new Error('unreachable');
      },
      setInterval: (fn) => {
        intervals.push(fn);
        return 0;
      },
      setTimeout: () => 0,
    });
    expect(await taps.readyPromise).toBe(false);
    expect(taps.ready()).toBe(false);
    for (const f of intervals) f(); // an empty clock must not throw
  });
});
