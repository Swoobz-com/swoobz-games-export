// duckHold.ts (round b, Tim 2026-10-12 "de geluiden blenden niet goed in"): a hype file holds the bed duck for its own dry part, never longer than itself.
import { describe, expect, it } from 'vitest';
import { duckHoldS, hypeStem } from './duckHold';
import { HYPE_SAMPLES } from './hypeManifest';
import { HYPE_MIX } from './hypeEnabled';
import { sampleUrl } from './sampleBank';

describe('duckHold', () => {
  it('builds the same url as sampleBank for every shipped hype file', () => {
    for (const [slot, list] of Object.entries(HYPE_SAMPLES)) for (const h of list) expect(`${hypeStem(slot, h.n)}.opus`).toBe(sampleUrl('hype', slot, h.n));
  });

  it('holds a shipped call for its dry speech only, and never longer than the file', () => {
    expect(HYPE_MIX.duckDryHold).toBe(true);
    const round1 = HYPE_SAMPLES.round1[0];
    const url = sampleUrl('hype', 'round1', round1.n);
    const len = round1.durMs / 1000;
    expect(round1.duckMs).toBeGreaterThan(0);
    expect(round1.duckMs).toBeLessThan(round1.durMs); // the baked hall tail is not held
    expect(duckHoldS(url, len)).toBeCloseTo(round1.duckMs / 1000, 6);
    expect(duckHoldS(url, 0.1)).toBe(0.1); // never longer than what actually plays
  });

  it('leaves every other file at its own length', () => {
    expect(duckHoldS('assets/audio/global/victory-1.opus', 2.2)).toBe(2.2);
    expect(duckHoldS('assets/audio/hype/no-such-slot-1.opus', 1.5)).toBe(1.5);
  });

  it('every shipped hype file carries a finite, non-negative hold', () => {
    for (const list of Object.values(HYPE_SAMPLES)) for (const h of list) expect(Number.isFinite(h.duckMs) && h.duckMs >= 0 && h.duckMs <= h.durMs).toBe(true);
  });
});
