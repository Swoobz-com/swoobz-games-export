// Ducking (spec §D): the profile table, the 15 ms attack / 500 ms release trapezoids (round b, Tim 2026-10-12: release 350 -> 500 ms, line -6 -> -8 dB), and the exact merge of overlapping ducks.
import { describe, expect, it } from 'vitest';
import { CUE_KINDS, EVENT_PROFILE, type DuckProfile } from './cues';
import { BANNER_SYNTHS, combineDuck, DUCK_ATTACK_S, DUCK_PROFILES, DUCK_RELEASE_S, duckEnvelope, duckProfileFor, envelopeAt, type DuckPoint } from './duck';
import { SYNTH_IDS } from './synthVoices';

const dbOf = (g: number): number => 20 * Math.log10(g);
const PROFILES = Object.keys(DUCK_PROFILES) as DuckProfile[];

describe('the duck table (spec §D)', () => {
  it('attack 15 ms, release 500 ms', () => {
    expect(DUCK_ATTACK_S).toBe(0.015);
    expect(DUCK_RELEASE_S).toBe(0.5);
  });

  it('depths and holds equal the spec table, frozen', () => {
    const t = (p: DuckProfile) => [DUCK_PROFILES[p].musicDb, DUCK_PROFILES[p].ambienceDb, DUCK_PROFILES[p].holdMs];
    expect(t('clash')).toEqual([-6, -4, 200]);
    expect(t('ko')).toEqual([-9, 0, 800]);
    expect(t('banner')).toEqual([-3, 0, null]);
    expect(t('line')).toEqual([-8, 0, null]);
    expect(t('sting')).toEqual([-12, 0, null]);
    expect(PROFILES.sort()).toEqual(['banner', 'clash', 'ko', 'line', 'sting']);
    expect(Object.isFrozen(DUCK_PROFILES)).toBe(true);
    for (const p of PROFILES) expect(Object.isFrozen(DUCK_PROFILES[p])).toBe(true);
    expect(Object.isFrozen(BANNER_SYNTHS)).toBe(true);
  });

  it('every profile is reachable: four from the cue kind, `banner` from the two banner voices only', () => {
    const byKind = new Set(CUE_KINDS.map((k) => EVENT_PROFILE[k].duck).filter(Boolean));
    expect([...byKind].sort()).toEqual(['clash', 'ko', 'line', 'sting']);
    expect(duckProfileFor('koSweet')).toBe('ko');
    expect(duckProfileFor('clash')).toBe('clash');
    expect(duckProfileFor('voice')).toBe('line');
    expect(duckProfileFor('fanfare')).toBe('sting');
    expect(duckProfileFor('ui', 'roundBanner')).toBe('banner');
    expect(duckProfileFor('ui', 'fightBanner')).toBe('banner');
    expect(BANNER_SYNTHS).toEqual(['roundBanner', 'fightBanner']);
  });

  it('nothing else ducks: every other kind, every other synth, and no kind at all', () => {
    for (const k of CUE_KINDS) {
      if (EVENT_PROFILE[k].duck === null) expect(duckProfileFor(k), k).toBeNull();
    }
    for (const id of SYNTH_IDS) {
      if (!BANNER_SYNTHS.includes(id)) expect(duckProfileFor('ui', id), id).toBeNull();
      expect(duckProfileFor('contact', id), id).toBeNull(); // a banner synth under a contact kind is still not a banner
    }
    expect(duckProfileFor(undefined)).toBeNull();
    expect(duckProfileFor(undefined, 'roundBanner')).toBeNull();
  });

  it('RG-C5: the profile is a function of the kind (and the banner voice id) alone: the same call returns the same profile, with no other input', () => {
    expect(duckProfileFor.length).toBe(2);
    for (const k of CUE_KINDS) expect(duckProfileFor(k, 'pickTick')).toBe(duckProfileFor(k));
  });
});

describe('duckEnvelope: one trapezoid per bed, FULL at the cue onset', () => {
  it('clash at 10 s: music -6 dB, ambience -4 dB, 15 ms attack ending at the onset, 200 ms hold, 500 ms release', () => {
    const e = duckEnvelope('clash', 10);
    expect(e.music).toHaveLength(4);
    expect(e.music[0]).toEqual({ t: 10 - 0.015, gain: 1 });
    expect(e.music[1].t).toBe(10);
    expect(dbOf(e.music[1].gain)).toBeCloseTo(-6, 9);
    expect(e.music[2]).toEqual({ t: 10.2, gain: e.music[1].gain });
    expect(e.music[3].t).toBeCloseTo(10.7, 9);
    expect(e.music[3].gain).toBe(1);
    expect(dbOf(e.ambience[1].gain)).toBeCloseTo(-4, 9);
    expect(e.endCtx).toBeCloseTo(10.7, 9);
  });

  it('ko: music -9 dB for the 800 ms KO zoom hold; no ambience duck at all', () => {
    const e = duckEnvelope('ko', 3);
    expect(dbOf(e.music[1].gain)).toBeCloseTo(-9, 9);
    expect(e.music[2].t - e.music[1].t).toBeCloseTo(0.8, 9);
    expect(e.ambience).toEqual([]);
  });

  it('banner / line / sting hold for the cue\'s OWN length (the hold of a fixed voice), at -3 / -8 / -12 dB', () => {
    for (const [p, db] of [['banner', -3], ['line', -8], ['sting', -12]] as const) {
      const e = duckEnvelope(p, 5, 0.82);
      expect(dbOf(e.music[1].gain)).toBeCloseTo(db, 9);
      expect(e.music[2].t - e.music[1].t).toBeCloseTo(0.82, 9);
      expect(e.endCtx).toBeCloseTo(5 + 0.82 + 0.5, 9);
    }
  });

  it('a negative / NaN length is a zero hold (never an inverted envelope)', () => {
    for (const len of [-1, Number.NaN, Number.POSITIVE_INFINITY * 0]) {
      const e = duckEnvelope('sting', 2, len);
      expect(e.music[2].t).toBe(e.music[1].t);
    }
  });

  it('the duck is exactly at depth at the onset, unity 15 ms earlier and after the release, halfway through the attack at 7.5 ms', () => {
    const e = duckEnvelope('sting', 1, 0.5);
    const g = e.music[1].gain;
    expect(envelopeAt(e.music, 1)).toBeCloseTo(g, 12);
    expect(envelopeAt(e.music, 1 - DUCK_ATTACK_S)).toBe(1);
    expect(envelopeAt(e.music, 1 - DUCK_ATTACK_S / 2)).toBeCloseTo((1 + g) / 2, 12);
    expect(envelopeAt(e.music, 1.5)).toBeCloseTo(g, 12);
    expect(envelopeAt(e.music, 1.5 + DUCK_RELEASE_S / 2)).toBeCloseTo((1 + g) / 2, 12);
    expect(envelopeAt(e.music, 1.5 + DUCK_RELEASE_S)).toBe(1);
    expect(envelopeAt(e.music, 99)).toBe(1);
    expect(envelopeAt([], 1)).toBe(1);
  });

  it('plateau is read by the spec\'s control: start + 100 ms is inside the plateau of every profile with a hold of 200 ms or more', () => {
    for (const p of PROFILES) {
      const e = duckEnvelope(p, 7, 0.6);
      expect(envelopeAt(e.music, 7.1), p).toBeCloseTo(e.music[1].gain, 12);
    }
  });
});

describe('late play (WI-7 fix round): a cue placed less than the attack ahead of now gets the FULL 15 ms ramp from now, never a step', () => {
  it('on time (onset >= now + attack): unchanged, full at the onset', () => {
    const e = duckEnvelope('clash', 10, 0, 10 - DUCK_ATTACK_S);
    expect(e).toEqual(duckEnvelope('clash', 10));
    expect(e.music[0].t).toBeCloseTo(10 - DUCK_ATTACK_S, 12);
    expect(e.music[1].t).toBeCloseTo(10, 12);
  });

  it('late by any amount: unity AT now, full exactly one attack later, the hold still ends where it would have', () => {
    for (const lateMs of [1, 7.5, 15, 40, 150]) {
      const now = 10;
      const at = now + DUCK_ATTACK_S - lateMs / 1000; // the onset: from 14 ms ahead to 135 ms in the past
      const e = duckEnvelope('clash', at, 0, now);
      const g = e.music[1].gain;
      expect(e.music[0], `${lateMs}`).toEqual({ t: now, gain: 1 });
      expect(e.music[1].t, `${lateMs}`).toBeCloseTo(now + DUCK_ATTACK_S, 12);
      expect(dbOf(g), `${lateMs}`).toBeCloseTo(-6, 9);
      // never a step: the stage is at unity at now and moves no faster than the on-time attack slope
      expect(envelopeAt(e.music, now)).toBe(1);
      expect(envelopeAt(e.music, now + DUCK_ATTACK_S / 2)).toBeCloseTo((1 + g) / 2, 12);
      const holdEnd = Math.max(now + DUCK_ATTACK_S, at + 0.2);
      expect(e.music[2].t, `${lateMs}`).toBeCloseTo(holdEnd, 12);
      expect(e.endCtx, `${lateMs}`).toBeCloseTo(holdEnd + DUCK_RELEASE_S, 12);
      expect(e.music[0].t).toBeGreaterThanOrEqual(now); // nothing is laid in the past
    }
  });

  it('positive control: without the late-play floor the same cue WOULD start its attack in the past (the step this prevents)', () => {
    const e = duckEnvelope('clash', 10.002, 0);
    expect(e.music[0].t).toBeLessThan(10);
    expect(envelopeAt(e.music, 10)).toBeLessThan(0.7); // already most of the way down at now: applied from now this is a jump
  });
});

describe('combineDuck: the pointwise MINIMUM of several envelopes, exact', () => {
  const grid = (from: number, to: number, step: number): number[] => {
    const out: number[] = [];
    for (let t = from; t <= to; t += step) out.push(t);
    return out;
  };
  // a COMBINED curve starts at `fromCtx` with the value there (envelopeAt treats everything before a curve's first point as unity)
  const at = (pts: readonly DuckPoint[], t: number): number => (pts.length > 0 && t <= pts[0].t && pts[0].gain < 1 ? pts[0].gain : envelopeAt(pts, t));

  it('one envelope from before its start is that envelope', () => {
    const e = duckEnvelope('clash', 10).music;
    expect(combineDuck([e], 0)).toEqual([{ t: 0, gain: 1 }, ...e]);
  });

  it('resumes mid-duck: the first point is the value at fromCtx, the rest follow, the last is back at unity', () => {
    const e = duckEnvelope('ko', 10).music;
    const c = combineDuck([e], 10.3);
    expect(c[0].t).toBe(10.3);
    expect(c[0].gain).toBeCloseTo(e[1].gain, 12);
    expect(c[c.length - 1].gain).toBe(1);
    expect(c[c.length - 1].t).toBeCloseTo(10 + 0.8 + 0.5, 9);
  });

  it('nothing to duck (no envelope, all finished, empty) yields no points', () => {
    expect(combineDuck([], 0)).toEqual([]);
    expect(combineDuck([[]], 0)).toEqual([]);
    expect(combineDuck([duckEnvelope('clash', 1).music], 5)).toEqual([]);
  });

  it('a clash inside a sting never lifts the bed: the deeper duck wins everywhere', () => {
    const sting = duckEnvelope('sting', 10, 1).music;
    const clash = duckEnvelope('clash', 10.3).music;
    const c = combineDuck([sting, clash], 0);
    for (const t of grid(9.9, 12, 0.001)) expect(at(c, t), `t=${t}`).toBeCloseTo(Math.min(at(sting, t), at(clash, t)), 9);
    expect(Math.min(...c.map((p) => p.gain))).toBeCloseTo(10 ** (-12 / 20), 12);
  });

  it('crossings are exact: two ducks whose releases cross are merged at the crossing point, not at a vertex', () => {
    // A is deep and releasing; B is shallow and attacking: they cross inside one interval
    const a: DuckPoint[] = [{ t: 0, gain: 1 }, { t: 1, gain: 0.2 }, { t: 2, gain: 1 }];
    const b: DuckPoint[] = [{ t: 0.5, gain: 1 }, { t: 1.5, gain: 0.5 }, { t: 3, gain: 1 }];
    const c = combineDuck([a, b], 0);
    for (const t of grid(0, 3.2, 0.005)) expect(at(c, t), `t=${t}`).toBeCloseTo(Math.min(at(a, t), at(b, t)), 9);
    // a crossing vertex exists strictly between the inputs' own vertices
    const own = new Set([...a, ...b].map((p) => p.t));
    expect(c.some((p) => !own.has(p.t) && p.t > 0 && p.t < 3)).toBe(true);
  });

  it('property: 100 deterministic random stacks of 1-5 ducks equal the brute-force minimum on a 2 ms grid; times ascend; ends at unity; never below the deepest, never above 1', () => {
    let seed = 20261009;
    const rnd = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    for (let n = 0; n < 100; n += 1) {
      const profiles = PROFILES;
      const envs: DuckPoint[][] = [];
      const k = 1 + Math.floor(rnd() * 5);
      for (let i = 0; i < k; i += 1) envs.push([...duckEnvelope(profiles[Math.floor(rnd() * profiles.length)], rnd() * 2, rnd() * 1.2).music]);
      const from = rnd() * 1.5;
      const c = combineDuck(envs, from);
      if (c.length === 0) {
        for (const t of grid(from, 6, 0.01)) expect(Math.min(...envs.map((e) => at(e, t)))).toBeCloseTo(1, 12);
        continue;
      }
      expect(c[0].t).toBe(from);
      expect(c[c.length - 1].gain).toBe(1);
      for (let j = 1; j < c.length; j += 1) expect(c[j].t).toBeGreaterThan(c[j - 1].t);
      for (const t of grid(from, 5, 0.002)) {
        const want = Math.min(...envs.map((e) => at(e, t)));
        expect(Math.abs(at(c, t) - want), `seed run ${n} t=${t}`).toBeLessThan(1e-9);
      }
      const deepest = Math.min(...envs.flatMap((e) => e.map((p) => p.gain)));
      for (const p of c) {
        expect(p.gain).toBeGreaterThanOrEqual(deepest - 1e-12);
        expect(p.gain).toBeLessThanOrEqual(1 + 1e-12);
      }
    }
  });
});
