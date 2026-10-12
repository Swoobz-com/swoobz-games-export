import { describe, expect, expectTypeOf, it } from 'vitest';
import { AudioScheduler, RECOMMIT_MARGIN_S, type AudioBackend, type CueLogEntry, type CueOptions, type SampleVoice, type SourceHandle } from './scheduler';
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

describe('AudioScheduler — canRecommit (WI-5b fix rounds 2 and 3)', () => {
  it('refuses a new time that would be a LATE-PLAY placement (N1c): the moved source would land late and split from its beat; a `schedule` placement is allowed', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    b.now = 1000;
    s.scheduleCue(scope, 'c', 1300, 'strike', 'contact'); // start 1.300, 300 ms ahead
    b.now = 1100;
    expect(s.canRecommit(scope, 'c', 1340)).toBe(true); // schedule: on time, the old source starts 200 ms from now
    expect(s.canRecommit(scope, 'c', 1100 - 50)).toBe(false); // 50 ms late: `late-play` disposition, not exact
    expect(s.recommitCue(scope, 'c', 1100 - 50)).toBe(true); // recommitCue itself still accepts late-play by design (the consumer asks first)
  });

  // WI-5b-R4 (N1c survived round 3: deleting `if (disposition !== 'schedule') return false;` passed every test, because each case above
  // that is not `schedule` is ALSO refused by the start-margin line after it). Here every refusal comes from the DISPOSITION alone: the
  // new start lies far in the future (the margin line would say yes), so only the disposition check can say no.
  it('N1c pinned: a non-`schedule` disposition refuses even when the new start clears the margin by far (hidden, suspended, a whoosh moved past its contact); twin: the same move on a visible, running page with the contact ahead is allowed', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    b.now = 1000;
    s.scheduleCue(scope, 'w', 1200, 'swing', 'swing', { contact0Perf: 1300 }); // a whoosh 100 ms before its contact
    expect(s.canRecommit(scope, 'w', 1240)).toBe(true); // twin: schedule, peak 1240 <= contact 1300 - 10, start 240 ms ahead
    expect(s.canRecommit(scope, 'w', 1295)).toBe(false); // drop-stale: its peak would land after contact - 10 (start still 295 ms ahead)
    b.visible = false;
    expect(s.canRecommit(scope, 'w', 1240)).toBe(false); // drop-hidden
    b.visible = true;
    b.running = false;
    expect(s.canRecommit(scope, 'w', 1240)).toBe(false); // drop-suspended
    b.running = true;
    expect(s.canRecommit(scope, 'w', 1240)).toBe(true); // control: back to the twin
    expect(s.recommitChord(scope, ['w'], 1295)).toBe(false); // the chord execution refuses it too, and nothing moved
    expect(b.sources).toHaveLength(1);
    expect(b.sources[0].stoppedAtCtx).toBeNull();
  });

  // WI-5b-R5 (release run 1 of round 5): a GROUP move shifts contact 0 and its whoosh together, so the whoosh's E-L1 check must use contact
  // 0's time AFTER the move. With the reference stored at scheduling time, every large refinement was refused (whoosh +60 vs OLD contact 0).
  it('MOVE CONTEXT: the E-L1 check of a moved whoosh uses the moved contact 0 when given (refused against the old one), the new reference is stored with the move, and a cue scheduled without a reference never gains one', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    b.now = 1000;
    s.scheduleCue(scope, 'w', 1200, 'swing', 'swing', { contact0Perf: 1260 }); // whoosh 60 ms before its contact
    expect(s.canRecommit(scope, 'w', 1260)).toBe(false); // twin: the stored (old) contact 0: peak 1260 > 1250
    expect(s.canRecommit(scope, 'w', 1260, null)).toBe(false); // null = no context: the stored reference still applies
    expect(s.canRecommit(scope, 'w', 1260, 1320)).toBe(true); // the group moved contact 0 +60 as well: peak 1260 <= 1310
    expect(s.recommitChord(scope, ['w'], 1260, 1320)).toBe(true);
    expect(s.canRecommit(scope, 'w', 1305)).toBe(true); // the reference MOVED with the group (1320): peak 1305 <= 1310 ...
    expect(s.canRecommit(scope, 'w', 1315)).toBe(false); // ... and still binds: 1315 > 1310
    s.scheduleCue(scope, 'c', 1260, 'strike', 'contact'); // a contact carries no reference
    expect(s.canRecommit(scope, 'c', 1400, 1300)).toBe(true); // a context never applies the whoosh rule to it
    expect(s.recommitCue(scope, 'c', 1400, 1300)).toBe(true);
    expect(s.canRecommit(scope, 'c', 1500)).toBe(true); // and it did not gain the reference (1500 > 1290 would be refused)
    s.scheduleCue(scope, 'w0', 1200, 'swing', 'swing'); // a whoosh scheduled WITHOUT a reference (no contact 0 in its plan)
    expect(s.canRecommit(scope, 'w0', 1400, 1300)).toBe(true); // a context does not invent one: 1400 > 1290 would be refused
    expect(s.recommitChord(scope, ['w0'], 1400, 1300)).toBe(true);
  });

  it('MOVE CONTEXT rollback: a chord that cannot move puts each member back at its time AND its old reference', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    b.now = 1000;
    s.scheduleCue(scope, 'w1', 1200, 'swing', 'swing', { contact0Perf: 1260 });
    s.scheduleCue(scope, 'w2', 1200, 'swing', 'swing', { contact0Perf: 1260 });
    const orig = b.startSynth.bind(b);
    let n = 0;
    b.startSynth = (...args) => {
      n += 1;
      if (n === 2) throw new Error('second member cannot start'); // w1 moves, w2 fails -> w1 goes back
      return orig(...args);
    };
    expect(s.recommitChord(scope, ['w1', 'w2'], 1260, 1320)).toBe(false);
    b.startSynth = orig;
    expect(s.canRecommit(scope, 'w1', 1260)).toBe(false); // w1 is back on the OLD reference (1260): peak 1260 > 1250
    expect(s.canRecommit(scope, 'w1', 1240)).toBe(true);
  });

  it('recommitChord: all members move together (twin), a member that has already started stops the WHOLE chord before anything moves', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    b.now = 1000;
    s.scheduleCue(scope, 'impact', 1200, 'strike', 'contact');
    s.scheduleCue(scope, 'ko', 1200, 'ko', 'koSweet');
    s.scheduleCue(scope, 'early', 1100, 'strike', 'contact'); // a member that will have started by the move
    expect(s.recommitChord(scope, ['impact', 'ko'], 1240)).toBe(true);
    expect(b.sources.filter((x) => x.stoppedAtCtx === null).map((x) => Math.round(x.startCtx * 1000)).sort()).toEqual([1100, 1240, 1240]);
    b.now = 1150; // 'early' started at 1100
    expect(s.recommitChord(scope, ['impact', 'ko', 'early'], 1260)).toBe(false);
    expect(b.sources.filter((x) => x.stoppedAtCtx === null).map((x) => Math.round(x.startCtx * 1000)).sort()).toEqual([1100, 1240, 1240]); // nothing moved
    expect(s.stats().chordSplits).toBe(0);
  });

  it('cueStarted (WI-5b-R5): true once the live source has started on the device clock (or will within one quantum); false before, for an unknown cue, and on a cancelled scope', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    b.now = 1000;
    s.scheduleCue(scope, 'w', 1200, 'swing', 'swing'); // the whoosh starts at 1160 (40 ms pre-peak)
    expect(s.cueStarted(scope, 'w')).toBe(false);
    b.now = 1158; // 2 ms before the start: inside one quantum
    expect(s.cueStarted(scope, 'w')).toBe(true);
    b.now = 1170;
    expect(s.cueStarted(scope, 'w')).toBe(true);
    expect(s.cueStarted(scope, 'nope')).toBe(false);
    scope.cancel();
    expect(s.cueStarted(scope, 'w')).toBe(false);
  });

  it('recommitChord checks EVERY member before ANY moves: a later member refused by its disposition (an exert past its contact) means not one recommit happens (no move-then-undo)', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    b.now = 1000;
    s.scheduleCue(scope, 'imp', 1200, 'strike', 'contact');
    s.scheduleCue(scope, 'ex', 1200, 'strike', 'exert', { contact0Perf: 1230 }); // same start as the impact, listed second
    const before = s.stats().recommits;
    expect(s.recommitChord(scope, ['imp', 'ex'], 1240)).toBe(false); // the exert would sound after its contact at 1240
    expect(s.stats().recommits).toBe(before); // nothing was moved and put back: the check came first
    expect(b.sources).toHaveLength(2);
    expect(s.recommitChord(scope, ['imp', 'ex'], 1220)).toBe(true); // twin: both placeable, both move
    expect(s.stats().recommits).toBe(before + 2);
  });

  it('recommitChord puts every moved member BACK when a later one fails after the check (the context clock stepped past its start mid-chord); chordSplits stays 0', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    b.now = 1000;
    s.scheduleCue(scope, 'a', 1200, 'strike', 'contact');
    s.scheduleCue(scope, 'b', 1200, 'ko', 'koSweet');
    const orig = b.startSynth.bind(b);
    let starts = 0;
    b.startSynth = (...args: Parameters<FakeBackend['startSynth']>) => {
      const h = orig(...args);
      starts += 1;
      if (starts === 1) b.now = 1201; // right after the FIRST member moved, the clock passes the second member's old start (1200)
      return h;
    };
    b.now = 1100;
    expect(s.recommitChord(scope, ['a', 'b'], 1240)).toBe(false);
    const live = b.sources.filter((x) => x.stoppedAtCtx === null).map((x) => x.startCtx * 1000);
    expect(live.every((t) => t <= 1201 + 1e-6)).toBe(true); // nothing is left at 1240: the moved member came back
    expect(live).toHaveLength(2);
    expect(s.stats().chordSplits).toBe(0);
  });

  it('demands RECOMMIT_MARGIN_S (one render quantum) between the context clock and BOTH the old start and the new start', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    b.now = 1000;
    s.scheduleCue(scope, 'c', 1204, 'strike', 'contact'); // old start 1.204
    b.now = 1204 - RECOMMIT_MARGIN_S * 1000 - 0.5; // 3.4 ms before the old start: a quantum to spare
    expect(s.canRecommit(scope, 'c', 1244)).toBe(true);
    b.now = 1204 - RECOMMIT_MARGIN_S * 1000 + 0.5; // 2.4 ms before: inside the margin, the clock may step past it before the move
    expect(s.canRecommit(scope, 'c', 1244)).toBe(false);
    b.now = 1000;
    // the NEW start must also clear the margin: a move to now + 2 ms is refused, now + 4 ms is allowed
    expect(s.canRecommit(scope, 'c', 1002)).toBe(false);
    expect(s.canRecommit(scope, 'c', 1004)).toBe(true);
    expect(RECOMMIT_MARGIN_S).toBeCloseTo(128 / 44100, 12);
    expect(RECOMMIT_MARGIN_S).toBeGreaterThanOrEqual(128 / 48000);
  });

  it('FAIL-CLOSED: a backend that throws while a source is live answers false (veto); with nothing live it answers true', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    s.scheduleCue(scope, 'c', 1300, 'strike', 'contact');
    const orig = b.currentCtxTime.bind(b);
    b.currentCtxTime = () => {
      throw new Error('clock exploded');
    };
    expect(s.canRecommit(scope, 'c', 1340)).toBe(false); // a live source whose state cannot be read: do not split the beat
    expect(s.canRecommit(scope, 'never-scheduled', 1340)).toBe(true); // nothing live: a broken audio layer never pins the visuals
    expect(s.stats().errors).toBeGreaterThan(0);
    b.currentCtxTime = orig;
    expect(s.canRecommit(scope, 'c', 1340)).toBe(true); // control: the same question with a working clock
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

  it("a sample's own fixed gain (SampleVoice.gainDb, the universal hit) is added to the profile's; a voice without it plays at the profile's", () => {
    const { b, s } = setup();
    b.samples.add('/a/hit.opus');
    const scope = s.openScope({});
    s.scheduleCue(scope, 'g', 1000, { url: '/a/hit.opus', syncMs: 0, fallback: 'strike', gainDb: 2.5 }, 'contact');
    s.scheduleCue(scope, 'n', 1000, { url: '/a/hit.opus', syncMs: 0, fallback: 'strike' }, 'contact');
    expect(b.sources[0].gainDb).toBeCloseTo(EVENT_PROFILE.contact.gainDb + 2.5, 9);
    expect(b.sources[1].gainDb).toBeCloseTo(EVENT_PROFILE.contact.gainDb, 9);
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

describe('AudioScheduler - cancelCue (WI-5b-R8, WI-5c ruling 1)', () => {
  it('stops ONE live cue by id before its start (the others keep sounding): cut; the id can never be scheduled again; an unknown id or scope is none; nothing throws', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    b.now = 1000;
    s.scheduleCue(scope, 'a', 1300, 'strike', 'contact');
    s.scheduleCue(scope, 'k', 1300, 'ko', 'koSweet');
    expect(s.cancelCue(scope, 'a')).toBe('cut');
    expect(b.sources[0].stoppedAtCtx).not.toBeNull();
    expect(b.sources[1].stoppedAtCtx).toBeNull();
    expect(s.liveCueIds(scope)).toEqual(['k']);
    expect(s.scheduleCue(scope, 'a', 1310, 'strike', 'contact')).not.toBe('schedule'); // dispatched once: never again
    expect(b.sources).toHaveLength(2);
    expect(s.cancelCue(scope, 'a')).toBe('none'); // nothing live any more
    expect(s.cancelCue(scope, 'nope')).toBe('none');
    expect(s.cancelCue(s.openScope({}), 'k')).toBe('none'); // another scope
  });

  it('a source that STARTED less than one render quantum ago is still cut; one that started earlier is NOT cut: leadStarted, it keeps playing (recorded and judged)', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    b.now = 1000;
    s.scheduleCue(scope, 'a', 1300, 'strike', 'contact'); // the strike synth starts exactly at 1.300 s
    s.scheduleCue(scope, 'c', 1300, 'strike', 'contact');
    b.now = 1300 + RECOMMIT_MARGIN_S * 1000 - 0.1; // 2.8 ms after its start: inside one quantum
    expect(s.cancelCue(scope, 'a')).toBe('cut');
    expect(b.sources[0].stoppedAtCtx).not.toBeNull();
    b.now = 1300 + RECOMMIT_MARGIN_S * 1000; // exactly one quantum after its start: no longer cut
    expect(s.cancelCue(scope, 'c')).toBe('leadStarted');
    expect(b.sources[1].stoppedAtCtx).toBeNull();
    expect(s.liveCueIds(scope)).toEqual(['c']);
  });

  it('defence in depth: a cancel that arrives BEFORE the cue was ever scheduled marks the id dispatched, so a later schedule is refused', () => {
    const { b, s } = setup();
    const scope = s.openScope({});
    b.now = 1000;
    expect(s.cancelCue(scope, 'early')).toBe('none');
    expect(s.scheduleCue(scope, 'early', 1300, 'strike', 'contact')).toBe('duplicate');
    expect(b.sources).toHaveLength(0);
  });
});
