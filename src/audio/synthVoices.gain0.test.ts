// WI-7-R5 (ruling): the structural, DETERMINISTIC guard for the WI-7-R4 mix-headroom fix. A GainNode's intrinsic value is 1.0, and that is what
// its AudioParam holds before its first automation event; a source that starts exactly on a render quantum can let its first sample through
// at that 1.0 (a one-sample full-scale transient, measured at -0.90 dBFS on a victory). `voiceGain()` in synthVoices.ts therefore creates every
// voice gain at 0. This suite renders EVERY SynthId (enumerated from SYNTH_IDS, cross-checked against the renderSynth switch in the source and
// against SYNTH_SYNC_MS) onto a recording fake AudioContext and asserts that every GainNode the voice builders created holds exactly 0
// when its first automation event lands. It needs no audio render and no noise, so it cannot flake. Dropping `voiceGain()` from any one builder
// (stab / noiseBurst / swing / shieldAbsorb's shimmer) or turning it into a no-op fails it, by voice id.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { renderSynth, SYNTH_IDS, SYNTH_SYNC_MS, type SynthId } from './synthVoices';

/** An AudioParam that records the value it HELD when its first automation event (or a plain `.value` write after it) was issued. */
class FakeParam {
  private v: number;
  /** The value held before the first automation event; null while no event has been issued. */
  valueBeforeFirstEvent: number | null = null;
  events = 0;
  constructor(initial: number) {
    this.v = initial;
  }
  get value(): number {
    return this.v;
  }
  set value(x: number) {
    this.v = x;
  }
  private event(): this {
    if (this.valueBeforeFirstEvent === null) this.valueBeforeFirstEvent = this.v;
    this.events += 1;
    return this;
  }
  setValueAtTime(): this {
    return this.event();
  }
  linearRampToValueAtTime(): this {
    return this.event();
  }
  exponentialRampToValueAtTime(): this {
    return this.event();
  }
}

class FakeNode {
  connect<T>(dest: T): T {
    return dest;
  }
}
class FakeGain extends FakeNode {
  readonly gain = new FakeParam(1); // the Web Audio default (intrinsic) gain
}
class FakeSource extends FakeNode {
  buffer: unknown = null;
  type = 'sine';
  readonly frequency = new FakeParam(440);
  start(): void {}
  stop(): void {}
}
class FakeBiquad extends FakeNode {
  type = 'lowpass';
  readonly frequency = new FakeParam(350);
  readonly Q = new FakeParam(1);
}

class FakeContext {
  readonly sampleRate = 48000;
  readonly gains: FakeGain[] = [];
  createGain(): FakeGain {
    const g = new FakeGain();
    this.gains.push(g);
    return g;
  }
  createOscillator(): FakeSource {
    return new FakeSource();
  }
  createBufferSource(): FakeSource {
    return new FakeSource();
  }
  createBiquadFilter(): FakeBiquad {
    return new FakeBiquad();
  }
  createBuffer(_channels: number, length: number): { getChannelData(): Float32Array } {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
}

// DELIBERATELY STRICT (WI-7-R6): this pins the `gain.gain.value = 0` form of voiceGain(), not merely "the node ends up silent". The close
// alternative `gain.gain.setValueAtTime(0, 0)` would be REJECTED here (the recorder sees the param still holding its intrinsic 1.0 when that
// first event is issued), and that is on purpose, not an oversight: the recorder models the value the param holds BEFORE its first event, which
// is the exact quantity the quantum-start spike reads, and it cannot model event times. Only the plain `.value` write is proven by the real
// render (scripts/qa-audio-mix.mjs S1 sweep: 0 spikes with it, 12.7-20 dB spikes without). If voiceGain() ever changes form, re-prove the new
// form with that sweep and only then teach this checker about it.
/** The violations of the invariant on every gain node the context created: one string per offender. */
function violations(ctx: FakeContext): string[] {
  const out: string[] = [];
  ctx.gains.forEach((g, i) => {
    if (g.gain.events === 0) out.push(`gain #${i} never receives an automation event (it would sit at ${g.gain.value})`);
    else if (g.gain.valueBeforeFirstEvent !== 0) out.push(`gain #${i} holds ${g.gain.valueBeforeFirstEvent} before its first automation event (must be 0)`);
  });
  return out;
}

function render(id: SynthId): FakeContext {
  const ctx = new FakeContext();
  renderSynth(ctx as unknown as BaseAudioContext, id, 0.5, new FakeNode() as unknown as AudioNode);
  return ctx;
}

describe('synth voice gain nodes start silent (WI-7-R5, the voiceGain guard)', () => {
  it('the id list is the source of truth: SYNTH_IDS, the SYNTH_SYNC_MS keys and the renderSynth switch cases are the same set', () => {
    const src = readFileSync(fileURLToPath(new URL('./synthVoices.ts', import.meta.url)), 'utf8');
    const body = src.slice(src.indexOf('export function renderSynth'));
    const cases = [...body.matchAll(/^\s*case '(\w+)':/gm)].map((m) => m[1]);
    expect(SYNTH_IDS.length).toBeGreaterThan(0);
    expect([...cases].sort()).toEqual([...SYNTH_IDS].sort());
    expect(Object.keys(SYNTH_SYNC_MS).sort()).toEqual([...SYNTH_IDS].sort());
    expect(new Set(SYNTH_IDS).size).toBe(SYNTH_IDS.length);
  });

  for (const id of SYNTH_IDS) {
    it(`${id}: every GainNode it creates holds 0 before its first automation event, and the voice creates at least one`, () => {
      const ctx = render(id);
      expect(ctx.gains.length, `${id} created no gain node (the voice would be unobservable here)`).toBeGreaterThan(0);
      expect(violations(ctx), `${id}: gain nodes that would pass a quantum-start sample at the intrinsic 1.0`).toEqual([]);
    });
  }

  it('positive control: the checker flags a gain left at its intrinsic 1.0 (a builder that skipped voiceGain)', () => {
    const ctx = new FakeContext();
    const bad = ctx.createGain(); // what a builder without voiceGain() does
    bad.gain.setValueAtTime();
    const good = ctx.createGain();
    good.gain.value = 0;
    good.gain.setValueAtTime();
    const idle = ctx.createGain(); // never scheduled at all
    expect(violations(ctx)).toEqual([
      'gain #0 holds 1 before its first automation event (must be 0)',
      'gain #2 never receives an automation event (it would sit at 1)',
    ]);
    expect(idle.gain.events).toBe(0);
  });
});
