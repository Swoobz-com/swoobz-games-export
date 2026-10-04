import { describe, expect, it } from 'vitest';
import {
  ctxAt,
  cueDisposition,
  cueLatenessMs,
  DISPOSITION_CLASS,
  LATE_PLAY_MS,
  ON_TIME_TOLERANCE_MS,
  PEAK_BEFORE_CONTACT_MS,
  sourceStartCtx,
  type ClockSnapshot,
} from './clock';
import { CUE_KINDS, type CueKind } from './cues';
import { SYNTH_SYNC_MS } from './synthVoices';

// The E-L1 per-kind table, restated as data so every row is asserted at its boundaries.
const TABLE: Array<{ kinds: CueKind[]; thresholdMs: number }> = [
  { kinds: ['contact', 'counter', 'clash', 'parry', 'shieldAbsorb', 'koSweet'], thresholdMs: 120 },
  { kinds: ['swing'], thresholdMs: 60 },
  { kinds: ['exert'], thresholdMs: 60 },
  { kinds: ['charge', 'release'], thresholdMs: 60 },
  { kinds: ['voice'], thresholdMs: 250 }, // N6
  { kinds: ['ui', 'fanfare'], thresholdMs: 60 }, // UI (provider)
];

describe('ctxAt (A6 clock mapping)', () => {
  it('uses getOutputTimestamp when performanceTime > 0', () => {
    const snap: ClockSnapshot = {
      nowPerf: 5000,
      currentTime: 9.9,
      outputTimestamp: { contextTime: 2.0, performanceTime: 1000 },
      outputLatency: 0.5,
    };
    // 2.0 + (1500 − 1000)/1000 — current time and latency are ignored on this path.
    expect(ctxAt(1500, snap)).toBeCloseTo(2.5, 12);
  });

  it('falls back to currentTime − outputLatency when performanceTime is 0', () => {
    const snap: ClockSnapshot = {
      nowPerf: 1000,
      currentTime: 3.0,
      outputTimestamp: { contextTime: 7.0, performanceTime: 0 },
      outputLatency: 0.04,
      baseLatency: 0.01,
    };
    expect(ctxAt(1100, snap)).toBeCloseTo(3.0 + 0.1 - 0.04, 12);
  });

  it('falls back to baseLatency, then 0, when outputLatency is missing / no timestamp exists', () => {
    expect(ctxAt(1100, { nowPerf: 1000, currentTime: 3, outputTimestamp: null, baseLatency: 0.01 })).toBeCloseTo(3.09, 12);
    expect(ctxAt(1100, { nowPerf: 1000, currentTime: 3, outputTimestamp: null })).toBeCloseTo(3.1, 12);
  });

  it('start = T − syncMs/1000/rate', () => {
    expect(sourceStartCtx(2.0, 40, 1)).toBeCloseTo(1.96, 12);
    expect(sourceStartCtx(2.0, 40, 1.03)).toBeCloseTo(2.0 - 0.04 / 1.03, 12);
    expect(sourceStartCtx(2.0, 0, 0.97)).toBe(2.0);
  });
});

describe('cueDisposition — the E-L1 table', () => {
  it('the table covers every cue kind exactly once, and matches the module consts', () => {
    const covered = TABLE.flatMap((r) => r.kinds).sort();
    expect(covered).toEqual([...CUE_KINDS].sort());
    for (const row of TABLE) {
      for (const k of row.kinds) expect(LATE_PLAY_MS[DISPOSITION_CLASS[k]]).toBe(row.thresholdMs);
    }
  });

  for (const row of TABLE) {
    for (const kind of row.kinds) {
      it(`${kind}: schedule at lateness 0, late-play at exactly ${row.thresholdMs} ms, drop-stale at ${row.thresholdMs + 1} ms`, () => {
        const T = 10_000;
        expect(cueDisposition(T, T, kind, true, true)).toBe('schedule');
        expect(cueDisposition(T - 1, T, kind, true, true)).toBe('schedule');
        expect(cueDisposition(T + 1, T, kind, true, true)).toBe('late-play');
        expect(cueDisposition(T + row.thresholdMs, T, kind, true, true)).toBe('late-play');
        expect(cueDisposition(T + row.thresholdMs + 1, T, kind, true, true)).toBe('drop-stale');
      });
      it(`${kind}: document hidden → drop-hidden (even on time), context not running → drop-suspended`, () => {
        expect(cueDisposition(0, 1000, kind, false, true)).toBe('drop-hidden');
        expect(cueDisposition(0, 1000, kind, false, false)).toBe('drop-hidden');
        expect(cueDisposition(0, 1000, kind, true, false)).toBe('drop-suspended');
      });
    }
  }

  it('sub-millisecond lateness (the second clock read of a "play now" cue) counts as on time; 1 ms does not', () => {
    expect(ON_TIME_TOLERANCE_MS).toBe(1);
    expect(cueDisposition(1000.004, 1000, 'ui', true, true)).toBe('schedule');
    expect(cueDisposition(1000.999, 1000, 'contact', true, true)).toBe('schedule');
    expect(cueDisposition(1001, 1000, 'contact', true, true)).toBe('late-play');
  });

  it('lateness is measured at the SYNC POINT: a 40 ms sync offset makes a cue late 40 ms earlier', () => {
    // Intended sync at 1000. Starting at now=960 puts the peak exactly on 1000: on time.
    expect(cueLatenessMs(960, 1000, { syncMs: 40 })).toBe(0);
    expect(cueDisposition(960, 1000, 'contact', true, true, { syncMs: 40 })).toBe('schedule');
    expect(cueDisposition(961, 1000, 'contact', true, true, { syncMs: 40 })).toBe('late-play');
    // Threshold boundary with a sync offset: lateness = now + 40 − 1000.
    expect(cueDisposition(1080, 1000, 'contact', true, true, { syncMs: 40 })).toBe('late-play'); // 120
    expect(cueDisposition(1081, 1000, 'contact', true, true, { syncMs: 40 })).toBe('drop-stale'); // 121
    // rate divides the sync offset.
    expect(cueLatenessMs(1000, 1000, { syncMs: 40, rate: 2 })).toBe(20);
  });
});

describe('cueDisposition — the peak/onset-before-contact conditions', () => {
  const swingSync = SYNTH_SYNC_MS.swing;

  it('the synth swing peaks at 40 ms (syncMs = 40)', () => {
    expect(swingSync).toBe(40);
  });

  it('E-L1 corrected example: ir37 special deadline path — swing dropped (peak after impact)', () => {
    // contact_0 at 125, intended swing peak at 65, anchor resolved at t = 100.
    // Earliest possible peak = 100 + 40 = 140 > 115 (= 125 − 10) → drop-stale, even though the
    // lateness (75 ms) alone would be judged on the 60 ms threshold too.
    expect(cueDisposition(100, 65, 'swing', true, true, { syncMs: swingSync, contact0Perf: 125 })).toBe('drop-stale');
    // Contact 0 itself commits at 100 with 25 ms lead: schedule.
    expect(cueDisposition(100, 125, 'contact', true, true, { syncMs: 0 })).toBe('schedule');
  });

  it('the peak-after-impact rule bites INSIDE the late-play threshold (it is not the threshold)', () => {
    // Intended peak 100, contact_0 at 130. now = 75: earliest peak 75 + 40 = 115 (lateness 15 ≤ 60)
    // and 115 ≤ 120 → late-play. now = 81: earliest peak 121 > 120 → drop-stale at lateness 21.
    expect(cueDisposition(75, 100, 'swing', true, true, { syncMs: swingSync, contact0Perf: 130 })).toBe('late-play');
    expect(cueDisposition(80, 100, 'swing', true, true, { syncMs: swingSync, contact0Perf: 130 })).toBe('late-play'); // peak 120 = c0 − 10
    expect(cueDisposition(81, 100, 'swing', true, true, { syncMs: swingSync, contact0Perf: 130 })).toBe('drop-stale'); // peak 121
    // Positive control: the same timings WITHOUT a contact_0 are a plain late-play.
    expect(cueDisposition(81, 100, 'swing', true, true, { syncMs: swingSync })).toBe('late-play');
  });

  it('a swing scheduled exactly on time still may not peak after contact_0 − 10 ms', () => {
    expect(cueDisposition(0, 120, 'swing', true, true, { syncMs: swingSync, contact0Perf: 130 })).toBe('schedule');
    expect(cueDisposition(0, 121, 'swing', true, true, { syncMs: swingSync, contact0Perf: 130 })).toBe('drop-stale');
    expect(PEAK_BEFORE_CONTACT_MS).toBe(10);
  });

  it('release follows the swing rule (peak ≤ contact_0 − 10); charge has no extra condition', () => {
    expect(cueDisposition(0, 120, 'release', true, true, { syncMs: 0, contact0Perf: 130 })).toBe('schedule');
    expect(cueDisposition(0, 121, 'release', true, true, { syncMs: 0, contact0Perf: 130 })).toBe('drop-stale');
    expect(cueDisposition(0, 500, 'charge', true, true, { syncMs: 0, contact0Perf: 130 })).toBe('schedule');
  });

  it('exert: onset ≤ contact_0', () => {
    expect(cueDisposition(0, 130, 'exert', true, true, { contact0Perf: 130 })).toBe('schedule');
    expect(cueDisposition(0, 131, 'exert', true, true, { contact0Perf: 130 })).toBe('drop-stale');
    // late exert whose late onset would land after the contact
    expect(cueDisposition(140, 100, 'exert', true, true, { contact0Perf: 130 })).toBe('drop-stale');
    expect(cueDisposition(130, 100, 'exert', true, true, { contact0Perf: 130 })).toBe('late-play');
  });

  it('impacts, voice and ui ignore contact_0', () => {
    for (const k of ['contact', 'clash', 'voice', 'ui'] as const) {
      expect(cueDisposition(0, 500, k, true, true, { contact0Perf: 100 })).toBe('schedule');
    }
  });
});
