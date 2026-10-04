import { afterEach, describe, expect, it, vi } from 'vitest';
import { COSMETIC_RATE_SPREAD, pickPlaybackRate, pickSampleVariant } from './variants';

afterEach(() => {
  vi.restoreAllMocks();
});

/** A deterministic LCG so the 10k-draw test is reproducible. */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('pickSampleVariant', () => {
  it('10k draws: never an immediate repeat, always in range, every variant reachable (n = 2..5)', () => {
    for (const n of [2, 3, 4, 5]) {
      const rand = lcg(n * 7919);
      const seen = new Array<number>(n).fill(0);
      let last: number | null = null;
      for (let i = 0; i < 10_000; i += 1) {
        const v = pickSampleVariant(n, last, rand);
        expect(Number.isInteger(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThan(n);
        if (last !== null) expect(v).not.toBe(last);
        seen[v] += 1;
        last = v;
      }
      for (const c of seen) expect(c).toBeGreaterThan(10_000 / n / 2);
    }
  });

  it('positive control: the repeat check above CAN fail — a naive picker repeats', () => {
    const rand = lcg(1);
    const naive = (n: number): number => Math.floor(rand() * n);
    let repeats = 0;
    let last = -1;
    for (let i = 0; i < 1000; i += 1) {
      const v = naive(3);
      if (v === last) repeats += 1;
      last = v;
    }
    expect(repeats).toBeGreaterThan(0);
  });

  it('edge draws: rand → 0 and rand → 1−ε stay in range and skip `last`', () => {
    expect(pickSampleVariant(3, 0, () => 0)).toBe(1);
    expect(pickSampleVariant(3, 2, () => 0.9999999999)).toBe(1);
    expect(pickSampleVariant(3, 1, () => 0.9999999999)).toBe(2);
    expect(pickSampleVariant(3, null, () => 0.9999999999)).toBe(2);
    expect(pickSampleVariant(3, 7, () => 0)).toBe(0); // out-of-range last = no previous
  });

  it('n ≤ 1 returns 0 and draws NOTHING', () => {
    const rand = vi.fn(() => 0.5);
    expect(pickSampleVariant(1, null, rand)).toBe(0);
    expect(pickSampleVariant(1, 0, rand)).toBe(0);
    expect(pickSampleVariant(0, null, rand)).toBe(0);
    expect(rand).not.toHaveBeenCalled();
  });

  it('the default rand is Math.random (spy): exactly one draw per pick', () => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    expect(pickSampleVariant(3, 0)).toBe(2); // floor(0.5 * 2) = 1 → skips 0 → 2
    expect(spy).toHaveBeenCalledTimes(1);
    pickSampleVariant(4, null);
    expect(spy).toHaveBeenCalledTimes(2);
    pickSampleVariant(1, null);
    expect(spy).toHaveBeenCalledTimes(2);
  });
});

describe('pickPlaybackRate', () => {
  it('±3% around 1, default rand = Math.random; voice lines are never pitched and draw nothing', () => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(pickPlaybackRate('contact')).toBeCloseTo(1 - COSMETIC_RATE_SPREAD, 12);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockReturnValue(0.5);
    expect(pickPlaybackRate('swing')).toBeCloseTo(1, 12);
    expect(pickPlaybackRate('voice')).toBe(1);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(COSMETIC_RATE_SPREAD).toBe(0.03);
  });
});
