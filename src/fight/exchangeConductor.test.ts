// exchangeConductor tests (AUDIO-SPEC r3 G1, WI-4). A fake clock (setTimer/clearTimer/now) and a fake
// video (samples fed by hand) drive the conductor; two recording consumers stand in for audio and visual.
//
// THE UNISON INVARIANT, asserted in every case through `expectUnison`: a beat that fires on time fires at
// exactly the perf its single live audio source starts at; a re-commit stops the old source BEFORE its
// start and replaces it (never adds); a beat that was already late at commit fires at the commit moment and
// both consumers were handed the same (past) time.
//
// Times are REAL ms, dispatch = resolve start = t 0, unless a case says otherwise. Plans are built with
// the A2 `i*H` term ON (that is how the presentation builds them in WI-4).
import { describe, expect, it } from 'vitest';
import { FIGHTERS } from '../characters';
import { clipVariants } from '../characters/types';
import type { FighterClip, FighterDef, FighterState } from '../characters/types';
import { createMatch } from '../engine/fightEngine';
import type { ExchangeOutcome, MatchState, Move } from '../engine/fightEngine';
import { cueDisposition } from '../audio/clock';
import { CHO, PLAN_RESOLVE_HIT_MS, PLAN_RESOLVE_MS, WHOOSH_LEAD_MS } from './choreoConsts';
import { exchangeFactsFrom } from './exchangeFacts';
import type { CampaignAudioFacts, ExchangeFacts } from './exchangeFacts';
import { planExchange, resolveBeatTimes } from './exchangePlan';
import type { ExchangePlan, Side, TakePicks } from './exchangePlan';
import {
  ANCHOR_DEADLINE_MAX_MS,
  ANCHOR_REFINE_LEAD_MS,
  REFINE_MIN_FRAMES,
  WHOOSH_REFINE_LEAD_MS,
  ANCHOR_HOLD_CAP_MS,
  holdBound,
  segmentPrediction,
  RATE_FAST_MIN,
  RATE_MAX_DEVIATION,
  RATE_MIN_PAIRS,
  EARLY_REFINE_FRAMES,
  EARLY_REFINE_MIN_MS,
  AUDIO_MIN_LEAD_MS,
  COMMIT_LEAD_MS,
  ExchangeConductor,
  trueMedian,
  HITSTOP_GATE_MAX_MS,
  RECOMMIT_GUARD_MS,
  RECOMMIT_MIN_DELTA_MS,
  STALE_ANCHOR_TOLERANCE_MS,
  STALL_GAP_MS,
  STALL_POLL_MS,
  STALL_CADENCE_GAP_MS,
  STALL_CADENCE_MIN,
  LEAD_SILENCE_MS,
  REANCHOR_ACCEPT_MAX_MS,
  REANCHOR_ACCEPT_MIN_MS,
} from './exchangeConductor';
import type { ConductedBeat, ConductorDeps } from './exchangeConductor';

// ------------------------------------------------------------------------------------------------
// Fixtures
// ------------------------------------------------------------------------------------------------
class FakeClock implements ConductorDeps {
  t = 0;
  private seq = 0;
  private readonly q = new Map<number, { at: number; fn: () => void }>();
  now = (): number => this.t;
  setTimer = (fn: () => void, ms: number): unknown => {
    this.seq += 1;
    this.q.set(this.seq, { at: this.t + ms, fn });
    return this.seq;
  };
  clearTimer = (h: unknown): void => {
    this.q.delete(h as number);
  };
  pending(): number {
    return this.q.size;
  }
  /** Run every timer due at or before T, in time order (ties: arm order), then set the clock to T. */
  advanceTo(T: number): void {
    for (;;) {
      let best: { id: number; at: number; fn: () => void } | null = null;
      for (const [id, e] of this.q) {
        if (e.at <= T && (best === null || e.at < best.at || (e.at === best.at && id < best.id))) best = { id, ...e };
      }
      if (best === null) break;
      this.q.delete(best.id);
      this.t = Math.max(this.t, best.at);
      best.fn();
    }
    this.t = Math.max(this.t, T);
  }
}

interface Src {
  beatId: string;
  start: number;
  createdAt: number;
  stoppedAt: number | null;
}
interface Fire {
  id: string;
  at: number;
  perf: number;
  late: boolean;
  clamped: boolean;
}

function record(c: ExchangeConductor, clock: FakeClock) {
  const sources: Src[] = [];
  const fires: Fire[] = [];
  const commits: Array<{ id: string; at: number; perf: number; late: boolean; clamped: boolean }> = [];
  const moves: Array<{ id: string; at: number; from: number; to: number }> = [];
  const hitstopBegins: Array<{ id: string; at: number }> = [];
  const hitstopEnds: Array<{ id: string; at: number }> = [];
  const violations: string[] = [];
  c.addConsumer({
    // the AUDIO consumer: schedules a source at the binding time, moves it on re-commit
    onBeatTimeKnown(b, info) {
      commits.push({ id: b.id, at: clock.t, perf: b.perf, late: info.late, clamped: b.clamped });
      sources.push({ beatId: b.id, start: b.perf, createdAt: clock.t, stoppedAt: null });
    },
    onBeatMoved(b, prev) {
      moves.push({ id: b.id, at: clock.t, from: prev, to: b.perf });
      const live = sources.filter((s) => s.beatId === b.id && s.stoppedAt === null);
      if (live.length !== 1) violations.push(`move of ${b.id} found ${live.length} live sources`);
      const old = live[0];
      if (old) {
        if (old.start !== prev) violations.push(`move of ${b.id}: live source at ${old.start}, conductor says ${prev}`);
        if (!(clock.t < old.start)) violations.push(`move of ${b.id}: old source stopped at ${clock.t}, NOT before its start ${old.start}`);
        old.stoppedAt = clock.t;
      }
      sources.push({ beatId: b.id, start: b.perf, createdAt: clock.t, stoppedAt: null });
    },
  });
  c.addConsumer({
    // the VISUAL consumer
    onBeat(b, info) {
      fires.push({ id: b.id, at: clock.t, perf: b.perf, late: info.late, clamped: b.clamped });
    },
    onHitstopBegin(b) {
      hitstopBegins.push({ id: b.id, at: clock.t });
    },
    onHitstopEnd(b) {
      hitstopEnds.push({ id: b.id, at: clock.t });
    },
  });
  const live = (id: string): Src[] => sources.filter((s) => s.beatId === id && s.stoppedAt === null);
  const fireOf = (id: string): Fire => {
    const f = fires.find((x) => x.id === id);
    if (!f) throw new Error(`beat ${id} never fired (fired: ${fires.map((x) => x.id).join(', ')})`);
    return f;
  };
  return { sources, fires, commits, moves, hitstopBegins, hitstopEnds, violations, live, fireOf };
}
type Rec = ReturnType<typeof record>;

/** The unison invariant over a finished run. */
function expectUnison(rec: Rec): void {
  expect(rec.violations).toEqual([]);
  expect(rec.fires.length).toBeGreaterThan(0);
  for (const f of rec.fires) {
    const live = rec.live(f.id);
    expect(live.length, `${f.id}: exactly one live audio source`).toBe(1);
    expect(live[0].start, `${f.id}: visual and audio hold the same time`).toBe(f.perf);
    if (f.late) {
      expect(f.at, `${f.id}: a late beat fires at its commit`).toBeGreaterThan(f.perf);
    } else {
      expect(f.at, `${f.id}: visual fire time == audio start perf`).toBe(live[0].start);
    }
  }
  // every committed beat fired exactly once
  const ids = rec.fires.map((f) => f.id);
  expect(new Set(ids).size).toBe(ids.length);
}

const NONE: CampaignAudioFacts = { absorbed: false, defenseKind: null, guarded: false };
const LOSE: Record<Move, Move> = { strike: 'throw', throw: 'block', block: 'strike' };
const fighter = (id: string): FighterDef => {
  const d = FIGHTERS[id];
  if (!d) throw new Error(`no fighter ${id}`);
  return d;
};
function hitFacts(p1: FighterDef, p2: FighterDef, winner: Side, move: Move, roundEnding: boolean, reduced = false): ExchangeFacts {
  const outcome: ExchangeOutcome = { kind: 'hit', winner, move, loserMove: LOSE[move] };
  const rec = winner === 'p1' ? { p1: move, p2: LOSE[move] } : { p1: LOSE[move], p2: move };
  const state: MatchState = { ...createMatch(), roundOver: roundEnding ? winner : undefined, history: [{ ...rec, outcome }] };
  return exchangeFactsFrom(state, outcome, NONE, reduced, p1, p2);
}
function clashFacts(p1: FighterDef, p2: FighterDef, move: Move): ExchangeFacts {
  const outcome: ExchangeOutcome = { kind: 'clash' };
  const state: MatchState = { ...createMatch(), history: [{ p1: move, p2: move, outcome }] };
  return exchangeFactsFrom(state, outcome, NONE, false, p1, p2);
}
const ON = { accumulateHitstop: true } as const;
const plan = (facts: ExchangeFacts, picks: TakePicks = { p1: 0, p2: 0 }): ExchangePlan => planExchange(facts, picks, ON);

const thorn = fighter('thorn-warden');
const ir37 = fighter('ir37-pink-tessen');
const NOCLIP: FighterDef = { id: 'noclip', name: 'NOCLIP', still: '', faces: 'right', clips: {}, quotes: [] };
/** thorn attack_throw#0 [1917, 2208], non-KO: contacts 958.5 and 1204 (= 2208/2 + 1*H), swing 898.5, exert 708.5. */
const thornThrow = (): ExchangePlan => plan(hitFacts(thorn, thorn, 'p1', 'throw', false));

function synth(contacts: number[]): FighterDef {
  const cal = { h: 1, bottom: 0, left: 50 };
  const take = (url: string, extra: Partial<FighterClip>): FighterClip => ({ url, cal, ...extra });
  return {
    id: 'synth',
    name: 'SYNTH',
    still: '',
    faces: 'right',
    quotes: [],
    clips: { hit: take('hit', {}), attack_strike: take('s', { contacts }) },
  };
}

/** thorn throw anchored at 0 whose contact-0 frame (media 1917) is on screen at 958.5, so contact 0's freeze
 *  runs exactly [958.5, 1058.5] and a re-anchor sample may arrive from 1058.5 on. */
function frozenAtContact0() {
  const r = run(thornThrow());
  r.c.videoSample(play('p1', 0));
  r.clock.advanceTo(950);
  r.c.videoSample(frameAt('p1', 958.5, 1917));
  return r;
}

/** The (single) re-anchor taken from a real post-hitstop frame. Runs that feed no frames at all also show
 *  a 'stall' record (a lower bound the acceptance window rejects): this skips it on purpose. */
const hitstopReanchor = (c: ExchangeConductor) => {
  const hs = c.reanchors.filter((r) => r.kind === 'hitstop');
  expect(hs).toHaveLength(1);
  return hs[0];
};

/** One conductor + recorders, started at t = 0. */
function run(p: ExchangePlan) {
  const clock = new FakeClock();
  const c = new ExchangeConductor(p, clock);
  const rec = record(c, clock);
  c.start();
  return { clock, c, rec };
}
const sample = (side: Side, presentedPerf: number, mediaMs: number) => ({ side, presentedPerf, mediaTimeS: mediaMs / 1000 });
/** The first PLAYING frame of a video whose clip time 0 is (would have been) shown at `anchor`: media 40 ms
 *  presented 20 ms later (rate 2), so its implied anchor is exactly `anchor`. (A media-0 rVFC frame is the
 *  seek frame and never resolves the anchor: see the seek-frame test.) */
const play = (side: Side, anchor: number) => sample(side, anchor + 20, 40);
/** The attacker's contact frame (media >= the contact) presented at `presented`. */
const frameAt = (side: Side, presented: number, clipMs: number) => sample(side, presented, clipMs);

// ------------------------------------------------------------------------------------------------
describe('exchangeConductor: anchor, deadline, commit', () => {
  it('the thorn fixture is the spec one: [1917, 2208] -> 958.5 / 1204 with i*H on', () => {
    const r = resolveBeatTimes(thornThrow());
    expect(r.filter((b) => b.kind === 'contact').map((b) => b.absMs)).toEqual([958.5, 1204]);
    expect(r.find((b) => b.kind === 'swing')?.absMs).toBe(898.5);
    expect(r.find((b) => b.kind === 'exert')?.absMs).toBe(708.5);
  });

  it('an anchor latency of 80 ms shifts every beat by exactly 80, and nothing commits before the anchor resolves', () => {
    const { clock, c, rec } = run(thornThrow());
    clock.advanceTo(79);
    expect(rec.commits).toEqual([]);
    expect(c.isResolved).toBe(false);
    clock.advanceTo(80);
    c.videoSample(play('p1', 80));
    expect(c.anchorMode('p1')).toBe('video');
    expect(rec.commits.every((x) => x.at >= 80)).toBe(true);
    clock.advanceTo(5000);
    const nominal = Object.fromEntries(resolveBeatTimes(thornThrow()).map((b) => [b.id, b.absMs]));
    for (const f of rec.fires) expect(f.at, f.id).toBe(nominal[f.id] + 80);
    expect(rec.fires.map((f) => f.id).sort()).toEqual(['contact-0', 'contact-1', 'exert', 'swing']);
    expectUnison(rec);
  });

  it('commit timing (WI-5): contact 0 and the beats BEFORE it bind at anchor resolution; every later beat COMMIT_LEAD_MS before its time', () => {
    const { clock, c, rec } = run(thornThrow());
    c.videoSample(play('p1', 0));
    clock.advanceTo(5000);
    const at = (id: string) => rec.commits.find((x) => x.id === id)?.at;
    expect(at('contact-0')).toBe(0);
    // WI-5 (PRE_CONTACT_KINDS): the whoosh source must start before its beat, so the pre-contact beats bind with contact 0
    expect(at('exert')).toBe(0);
    expect(at('swing')).toBe(0);
    expect(rec.fireOf('exert').at).toBe(708.5); // ...and still fire at their own time
    expect(rec.fireOf('swing').at).toBe(898.5);
    expect(at('contact-1')).toBe(1204 - COMMIT_LEAD_MS); // 1144, the spec's late-sample setup
    expectUnison(rec);
  });

  it('WI-5b-R6: no sample by the deadline -> the clip clock is HELD (nothing binds), and at the hold expiry (W - H - 40 - c0r = 901.5) it resolves EXPIRED: silent, contact 0 exactly at the window latest (1860)', () => {
    const { clock, c, rec } = run(thornThrow());
    clock.advanceTo(ANCHOR_DEADLINE_MAX_MS - 1);
    expect(c.anchorMode('p1')).toBe('pending');
    expect(c.holds).toEqual([]);
    clock.advanceTo(ANCHOR_DEADLINE_MAX_MS);
    expect(c.anchorMode('p1')).toBe('pending'); // HELD, not nominal (round 5 and before: nominal, beats at 958.5 / 1204)
    expect(c.holds).toEqual([{ clock: 'p1', startPerf: 150, endPerf: null, expired: false }]);
    expect(c.holdExpiry('p1')).toBe(2000 - CHO.HITSTOP_MS - 40 - 958.5); // 901.5
    clock.advanceTo(901);
    expect(rec.commits).toEqual([]); // nothing bound, nothing fired, through the whole hold
    expect(rec.fires).toEqual([]);
    expect(c.silent).toBe(false);
    clock.advanceTo(5000);
    expect(c.anchorMode('p1')).toBe('expired');
    expect(c.anchorPerf('p1')).toBe(901.5);
    expect(c.silent).toBe(true);
    expect(c.heldExpired).toBe(thornThrow().beats.length);
    expect(c.heldMs).toBeNull();
    expect(c.holds).toEqual([{ clock: 'p1', startPerf: 150, endPerf: 901.5, expired: true }]);
    expect(rec.commits.every((x) => x.at >= 901.5)).toBe(true);
    expect(rec.fireOf('contact-0')).toMatchObject({ at: 1860, clamped: false }); // the fx land at the window's latest beat time
    expect(rec.fireOf('contact-1')).toMatchObject({ at: 1860, clamped: true });
    expectUnison(rec);
  });

  it('a stale first frame (implied anchor long before dispatch) is ignored, the next real one resolves', () => {
    const { clock, c, rec } = run(thornThrow());
    clock.advanceTo(10);
    c.videoSample(sample('p1', 10, 1500)); // implied anchor 10 - 750: a frame from an earlier playback
    expect(c.anchorMode('p1')).toBe('pending');
    c.videoSample(play('p1', 20));
    expect(c.anchorPerf('p1')).toBe(20);
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-0').at).toBe(978.5);
    expectUnison(rec);
  });

  it('samples from the other side and stage frames do not anchor a clip hit', () => {
    const { clock, c } = run(thornThrow());
    c.videoSample(play('p2', 5));
    c.stageFrame(5);
    expect(c.anchorMode('p1')).toBe('pending');
    clock.advanceTo(150);
    expect(c.anchorMode('p1')).toBe('pending'); // WI-5b-R6: held at the deadline (round 5: nominal)
    expect(c.holds.map((h) => h.clock)).toEqual(['p1']);
  });
});

describe('exchangeConductor: re-anchor after the hitstop', () => {
  it('a 16 ms resume lag is absorbed by the re-anchor (error < 1 ms against the fake video`s true contact frame)', () => {
    // Fake video, rate 2, anchor 0. Contact 0's frame at 958.5 pauses it (no pause lag); the conductor ends
    // the hitstop at 1058.5 but the video only moves again at 1074.5 (a 16 ms React resume lag).
    const { clock, c, rec } = frozenAtContact0();
    clock.advanceTo(958.5);
    expect(rec.fireOf('contact-0').at).toBe(958.5);
    clock.advanceTo(1058.5);
    expect(rec.hitstopEnds.map((h) => h).find((h) => h.id === 'contact-0')?.at).toBe(1058.5);
    const pauseStart = 958.5;
    const resume = 1074.5;
    const mediaAt = (t: number): number => (t - (resume - pauseStart)) * 2; // ms of clip time, after the pause
    const truthContact1 = 2208 / 2 + (resume - pauseStart); // the frame where media reaches 2208: 1220
    clock.advanceTo(1094.5);
    c.videoSample(sample('p1', 1094.5, mediaAt(1094.5)));
    clock.advanceTo(5000);
    const fired = rec.fireOf('contact-1').at;
    expect(Math.abs(fired - truthContact1)).toBeLessThan(1);
    expect(Math.abs(1204 - truthContact1)).toBeGreaterThanOrEqual(15); // control: without the re-anchor it is 16 ms early
    expect(c.reanchors).toEqual([{ atPerf: 1094.5, kind: 'hitstop', correctionMs: 16, accepted: true }]);
    // it arrived before contact 1's commit point (1144), so contact 1 commits AT its re-anchor: no move needed
    expect(rec.commits.find((x) => x.id === 'contact-1')?.at).toBe(1094.5);
    expect(rec.moves).toEqual([]);
    expectUnison(rec);
  });

  it('a +400 ms correction is rejected: contact 1 keeps its prediction', () => {
    const { clock, c, rec } = frozenAtContact0();
    clock.advanceTo(1070);
    // presented 1070, media chosen so that contact 1 would land at 1604 (= 1204 + 400)
    c.videoSample(sample('p1', 1070, 2208 - (1604 - 1070) * 2));
    clock.advanceTo(5000);
    expect(c.reanchors).toHaveLength(1);
    expect(c.reanchors[0].accepted).toBe(false);
    expect(c.reanchors[0].correctionMs).toBeCloseTo(400, 6);
    expect(rec.fireOf('contact-1').at).toBe(1204);
    expectUnison(rec);
  });

  it('the acceptance window edges: -40 and +250 accepted, -41 and +251 rejected', () => {
    for (const [corr, ok] of [
      [REANCHOR_ACCEPT_MIN_MS, true],
      [REANCHOR_ACCEPT_MAX_MS, true],
      [REANCHOR_ACCEPT_MIN_MS - 1, false],
      [REANCHOR_ACCEPT_MAX_MS + 1, false],
    ] as const) {
      const { clock, c, rec } = frozenAtContact0();
      clock.advanceTo(1060);
      c.videoSample(sample('p1', 1060, 2208 - (1204 + corr - 1060) * 2));
      clock.advanceTo(5000);
      expect(c.reanchors[0].accepted, `correction ${corr}`).toBe(ok);
      expect(rec.fireOf('contact-1').at, `correction ${corr}`).toBe(ok ? 1204 + corr : 1204);
      expectUnison(rec);
    }
  });

  it('only the FIRST sample after the hitstop re-anchors; frames during the pause/before the resume do not', () => {
    const { clock, c, rec } = frozenAtContact0();
    clock.advanceTo(970);
    c.videoSample(sample('p1', 970, 1940)); // before the hitstop ended: not a re-anchor
    expect(c.reanchors).toEqual([]);
    clock.advanceTo(1070);
    c.videoSample(sample('p1', 1070, 2208 - (1224 - 1070) * 2)); // +20, accepted
    c.videoSample(sample('p1', 1090, 2208 - (1300 - 1090) * 2)); // a second sample: ignored
    clock.advanceTo(5000);
    expect(c.reanchors).toHaveLength(1);
    expect(rec.fireOf('contact-1').at).toBe(1224);
    expectUnison(rec);
  });

  it('`waiting` after the anchor: while NO frame follows, nothing chases the video; the next presented frame ends the stall and is used', () => {
    const { clock, c, rec } = frozenAtContact0(); // freeze [958.5, 1058.5]
    clock.advanceTo(1000);
    c.videoWaiting('p1');
    expect(c.videoUnreliable).toBe(true);
    expect(c.waitings).toEqual([{ atPerf: 1000, counted: true, recoveredAtPerf: null }]);
    clock.advanceTo(1174); // the stall check point: skipped while the video is stalled (A3.6)
    expect(c.reanchors).toEqual([]);
    clock.advanceTo(1176);
    c.videoSample(sample('p1', 1176, 2208 - (1244 - 1176) * 2)); // the video moves again, +40
    expect(c.videoUnreliable).toBe(false);
    expect(c.waitings[0].recoveredAtPerf).toBe(1176);
    expect(hitstopReanchor(c)).toMatchObject({ accepted: true });
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-1').at).toBe(1244); // re-committed (1176 <= 1204 - 25)
    expectUnison(rec);
  });

  it('control: the MEASURED failure mode - a counted startup `waiting` no longer disables the hitstop re-anchor', () => {
    // fix-round finding: a `waiting` right after the first playing frame (after resolution) used to set
    // `unreliable` for the whole exchange; 29 of 32 such exchanges were stall-free and lost every re-anchor.
    const { clock, c, rec } = run(thornThrow());
    c.videoSample(play('p1', 0));
    clock.advanceTo(30);
    c.videoWaiting('p1'); // counted (anchor resolved), but frames keep coming
    c.videoSample(sample('p1', 45, 90));
    expect(c.videoUnreliable).toBe(false);
    clock.advanceTo(950);
    c.videoSample(frameAt('p1', 958.5, 1917));
    clock.advanceTo(1070);
    c.videoSample(sample('p1', 1070, 2208 - (1224 - 1070) * 2)); // +20
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-1').at).toBe(1224);
    expectUnison(rec);
  });

  it('`waiting` BEFORE the anchor resolved is the restart`s own seek: recorded, not counted; re-anchoring stays on', () => {
    const { clock, c, rec } = run(thornThrow());
    clock.advanceTo(3);
    c.videoWaiting('p1'); // the seek to 0 at the restart
    expect(c.videoUnreliable).toBe(false);
    expect(c.waitings).toEqual([{ atPerf: 3, counted: false, recoveredAtPerf: null }]);
    c.videoSample(play('p1', 0));
    clock.advanceTo(950);
    c.videoSample(frameAt('p1', 958.5, 1917));
    clock.advanceTo(1070);
    c.videoSample(sample('p1', 1070, 2208 - (1224 - 1070) * 2)); // +20
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-1').at).toBe(1224);
    expect(c.waitings).toEqual([{ atPerf: 3, counted: false, recoveredAtPerf: null }]);
  });

  it('`waiting` on the OTHER side (not this exchange`s clock) changes nothing', () => {
    const { clock, c } = frozenAtContact0();
    c.videoWaiting('p2');
    expect(c.videoUnreliable).toBe(false);
    clock.advanceTo(1070);
    c.videoSample(sample('p1', 1070, 2208 - (1244 - 1070) * 2));
    expect(c.reanchors).toHaveLength(1);
  });
});

describe('exchangeConductor: the hitstop gate (the freeze holds ON the contact frame) and the seek frame', () => {
  it('the fx fire at T; the freeze waits for the contact frame and starts the moment it is reported', () => {
    const { clock, c, rec } = run(thornThrow());
    c.videoSample(play('p1', 0));
    clock.advanceTo(958.5);
    expect(rec.fireOf('contact-0').at).toBe(958.5); // fx (and audio) at the committed time
    expect(rec.hitstopBegins).toEqual([]); // the frame shown is still before the contact
    c.videoSample(frameAt('p1', 955, 1875)); // a frame BEFORE the contact does not open it
    expect(rec.hitstopBegins).toEqual([]);
    clock.advanceTo(972);
    c.videoSample(frameAt('p1', 979, 1917)); // the contact frame
    expect(rec.hitstopBegins).toEqual([{ id: 'contact-0', at: 972 }]);
    clock.advanceTo(5000);
    expect(rec.hitstopEnds.find((h) => h.id === 'contact-0')?.at).toBe(972 + CHO.HITSTOP_MS);
    expectUnison(rec);
  });

  it('a contact frame already on screen at T: the freeze starts with the fx', () => {
    const { clock, rec } = frozenAtContact0();
    clock.advanceTo(958.5);
    expect(rec.hitstopBegins).toEqual([{ id: 'contact-0', at: 958.5 }]);
  });

  it('no contact frame within HITSTOP_GATE_MAX_MS: the freeze starts at the fallback', () => {
    const { clock, c, rec } = run(thornThrow());
    c.videoSample(play('p1', 0));
    clock.advanceTo(958.5 + HITSTOP_GATE_MAX_MS - 1);
    expect(rec.hitstopBegins).toEqual([]);
    clock.advanceTo(958.5 + HITSTOP_GATE_MAX_MS);
    expect(rec.hitstopBegins).toEqual([{ id: 'contact-0', at: 958.5 + HITSTOP_GATE_MAX_MS }]);
  });

  it('a CLAMPED contact freezes at once (its truth is the beat, its frame is not coming in time)', () => {
    const lich = fighter('lich-scythe');
    const p = plan(hitFacts(lich, lich, 'p1', 'block', false), { p1: 1, p2: 0 });
    const { clock, c, rec } = run(p);
    c.videoSample(play('p1', 150));
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-0')).toMatchObject({ at: 1860, clamped: true });
    expect(rec.hitstopBegins).toEqual([{ id: 'contact-0', at: 1860 }]);
  });

  it('an unclamped clip clash freezes only when BOTH sides have shown their first-contact frame', () => {
    const garg = fighter('gargoyle-spear');
    const p = plan(clashFacts(garg, garg, 'strike'));
    expect(p.firstContactMs).toEqual({ p1: 541.5, p2: 541.5 });
    const { clock, c, rec } = run(p);
    c.videoSample(play('p1', 0));
    c.videoSample(play('p2', 0));
    clock.advanceTo(541.5);
    expect(rec.fireOf('clash').at).toBe(541.5);
    c.videoSample(frameAt('p1', 545, 1083));
    expect(rec.hitstopBegins).toEqual([]);
    clock.advanceTo(550);
    c.videoSample(frameAt('p2', 552, 1083));
    expect(rec.hitstopBegins).toEqual([{ id: 'clash', at: 550 }]);
    clock.advanceTo(5000);
    expect(rec.hitstopEnds).toEqual([{ id: 'clash', at: 550 + CHO.CLASH_CLIP_FREEZE_MS }]);
  });

  it('the seek frame (rVFC, mediaTime 0) does not resolve the anchor; the first playing frame does; a `playing` event at 0 does', () => {
    const { clock, c } = run(thornThrow());
    clock.advanceTo(5);
    c.videoSample(sample('p1', 5, 0)); // the restart's seek frame: shown before the playback clock runs
    expect(c.anchorMode('p1')).toBe('pending');
    clock.advanceTo(30);
    c.videoSample(sample('p1', 34, 20)); // first playing frame: anchor 34 - 10 = 24
    expect(c.anchorPerf('p1')).toBe(24);
    const b = run(thornThrow());
    b.clock.advanceTo(12);
    b.c.videoSample({ side: 'p1', mediaTimeS: 0, presentedPerf: 12, source: 'playing' });
    expect(b.c.anchorPerf('p1')).toBe(12);
  });

  it('dispose() while a freeze waits for its frame: the freeze never starts', () => {
    const { clock, c, rec } = run(thornThrow());
    c.videoSample(play('p1', 0));
    clock.advanceTo(960);
    c.dispose();
    c.videoSample(frameAt('p1', 965, 1917));
    clock.advanceTo(5000);
    expect(rec.hitstopBegins).toEqual([]);
  });
});

describe('exchangeConductor: spec constants and the re-anchor clamp', () => {
  it('the A3 / WI-4 constants hold their spec (and measured) values', () => {
    expect({
      ANCHOR_DEADLINE_MAX_MS,
      AUDIO_MIN_LEAD_MS,
      COMMIT_LEAD_MS,
      RECOMMIT_MIN_DELTA_MS,
      RECOMMIT_GUARD_MS,
      REANCHOR_ACCEPT_MIN_MS,
      REANCHOR_ACCEPT_MAX_MS,
      STALE_ANCHOR_TOLERANCE_MS,
      HITSTOP_GATE_MAX_MS,
      STALL_GAP_MS,
      STALL_POLL_MS,
      STALL_CADENCE_GAP_MS,
      STALL_CADENCE_MIN,
      LEAD_SILENCE_MS,
      ANCHOR_REFINE_LEAD_MS,
      REFINE_MIN_FRAMES,
    }).toEqual({
      ANCHOR_DEADLINE_MAX_MS: 150,
      AUDIO_MIN_LEAD_MS: 25,
      COMMIT_LEAD_MS: 60,
      RECOMMIT_MIN_DELTA_MS: 8,
      RECOMMIT_GUARD_MS: 25,
      REANCHOR_ACCEPT_MIN_MS: -40,
      REANCHOR_ACCEPT_MAX_MS: 250,
      STALE_ANCHOR_TOLERANCE_MS: 40,
      HITSTOP_GATE_MAX_MS: 50,
      STALL_GAP_MS: 50,
      STALL_POLL_MS: 10,
      STALL_CADENCE_GAP_MS: 45,
      STALL_CADENCE_MIN: 3,
      LEAD_SILENCE_MS: 40,
      ANCHOR_REFINE_LEAD_MS: 180,
      REFINE_MIN_FRAMES: 3,
    });
  });

  it('a re-anchor that pushes a contact past the window is clamped to latest (1860 non-KO) and flagged clamped', () => {
    // contacts [1000, 3400] -> 500 and 1700 + H = 1800 (unclamped); a +100 re-anchor predicts 1900 > 1860
    const p = plan(hitFacts(synth([1000, 3400]), thorn, 'p1', 'strike', false));
    const { clock, c, rec } = run(p);
    c.videoSample(play('p1', 0));
    clock.advanceTo(495);
    c.videoSample(frameAt('p1', 500, 1000));
    clock.advanceTo(610);
    c.videoSample(sample('p1', 610, 3400 - (1900 - 610) * 2)); // first frame after the hitstop: +100
    expect(c.reanchors[0]).toMatchObject({ kind: 'hitstop', accepted: true });
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-1')).toMatchObject({ at: 1860, clamped: true });
    expectUnison(rec);
  });
});

describe('exchangeConductor: fix round - gate bound, overlapping freezes, late seek frame', () => {
  it('the gate never pushes a hitstop-off past W - 40: an unclamped contact at latest - 5 freezes within 5 ms', () => {
    // contacts [3710] -> 1855 at anchor 0, 5 ms before the non-KO latest 1860 (unclamped); no contact frame comes
    const p = plan(hitFacts(synth([3710]), thorn, 'p1', 'strike', false));
    const { clock, c, rec } = run(p);
    c.videoSample(play('p1', 0));
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-0')).toMatchObject({ at: 1855, clamped: false });
    expect(rec.hitstopBegins).toEqual([{ id: 'contact-0', at: 1860 }]);
    expect(rec.hitstopEnds).toEqual([{ id: 'contact-0', at: 1960 }]); // = W - 40, not 1855 + 50 + 100 = 2005
  });

  it('a clip clash gate is bounded by W - H - RETURN - 40 (the settle-home also fits)', () => {
    const garg = fighter('gargoyle-spear');
    const p = plan(clashFacts(garg, garg, 'strike'));
    const { clock, c, rec } = run(p);
    c.videoSample(play('p1', 1270 - 541.5)); // clash at 1270, unclamped, 10 ms before the clash latest 1280
    c.videoSample(play('p2', 1270 - 541.5));
    clock.advanceTo(5000);
    expect(rec.fireOf('clash')).toMatchObject({ at: 1270, clamped: false });
    expect(rec.hitstopBegins).toEqual([{ id: 'clash', at: 1280 }]);
    expect(rec.hitstopEnds[0].at + CHO.RETURN_MS).toBeLessThanOrEqual(PLAN_RESOLVE_MS - 40);
  });

  it('overlapping freezes: contact 1 fires inside contact 0`s gate; contact 0`s end must not unfreeze contact 1', () => {
    // flag OFF on purpose so the two contacts sit 20 ms apart: 500 and 520 (no i*H between them)
    const p = planExchange(hitFacts(synth([1000, 1040]), thorn, 'p1', 'strike', false), { p1: 0, p2: 0 });
    const { clock, c, rec } = run(p);
    c.videoSample(play('p1', 0));
    clock.advanceTo(520); // contact 0 fired at 500 and still waits for its frame; contact 1 fires now
    expect(rec.hitstopBegins).toEqual([{ id: 'contact-0', at: 520 }]); // the waiting freeze is started now
    clock.advanceTo(525);
    c.videoSample(frameAt('p1', 525, 1040));
    expect(rec.hitstopBegins).toEqual([
      { id: 'contact-0', at: 520 },
      { id: 'contact-1', at: 525 },
    ]);
    clock.advanceTo(5000);
    // contact 0's end (620) falls inside contact 1's freeze: not announced, the videos stay frozen to 625
    expect(rec.hitstopEnds).toEqual([{ id: 'contact-1', at: 525 + CHO.HITSTOP_MS }]);
  });

  it('a media-0 (seek) frame AFTER the deadline does not end the hold; the first PLAYING frame resolves the held clock (WI-5b-R6)', () => {
    const ir37Special = plan(hitFacts(ir37, ir37, 'p1', 'strike', true));
    const { clock, c, rec } = run(ir37Special);
    clock.advanceTo(105); // deadline 100: HELD
    expect(c.anchorMode('p1')).toBe('pending');
    c.videoSample(sample('p1', 105, 0)); // the seek frame arriving late
    expect(c.anchorMode('p1')).toBe('pending');
    expect(rec.commits).toEqual([]);
    clock.advanceTo(120);
    c.videoSample(play('p1', 100)); // the first PLAYING frame: anchor 100
    expect(c.anchorMode('p1')).toBe('video');
    expect(c.reanchors).toEqual([]);
    expect(c.heldMs).toBe(20);
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-1').at).toBe(782.5); // 100 + 562.5 + 120
    expectUnison(rec);
  });
});

describe('exchangeConductor: contact-0 anchor refinement (median of the playing frames, at T0 - 180)', () => {
  it('later frames implying a later clock move contact 0 (and the beats after it) to the MEDIAN implied anchor', () => {
    const { clock, c, rec } = run(thornThrow());
    c.videoSample(play('p1', 0)); // first playing frame: anchor 0 -> contact 0 at 958.5, contact 1 at 1204
    // later playing frames imply anchors 0, 14, 16, 20 (median of [0, 0, 14, 16, 20] = 14)
    clock.advanceTo(100);
    c.videoSample(sample('p1', 100, 200));
    c.videoSample(sample('p1', 64, 100)); // implies 14
    clock.advanceTo(300);
    c.videoSample(sample('p1', 16 + 150, 300));
    c.videoSample(sample('p1', 20 + 200, 400));
    clock.advanceTo(958.5 - ANCHOR_REFINE_LEAD_MS);
    expect(c.reanchors).toEqual([{ atPerf: 778.5, kind: 'refine', correctionMs: 14, accepted: true }]);
    expect(rec.moves.find((m) => m.id === 'contact-0')).toEqual({ id: 'contact-0', at: 778.5, from: 958.5, to: 972.5 });
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-0').at).toBe(972.5);
    expect(rec.fireOf('contact-1').at).toBe(1218); // not committed yet at 778.5: takes the new prediction
    expectUnison(rec);
  });

  it('an EARLIER clock moves contact 0 earlier too (inside the guard at this lead)', () => {
    const { clock, c, rec } = run(thornThrow());
    c.videoSample(play('p1', 20)); // first frame late by its vsync phase: anchor 20
    clock.advanceTo(200);
    c.videoSample(sample('p1', 200, 400)); // implies 0
    c.videoSample(sample('p1', 300, 600)); // implies 0
    clock.advanceTo(5000);
    expect(c.reanchors[0]).toMatchObject({ kind: 'refine', correctionMs: -20, accepted: true });
    expect(rec.fireOf('contact-0').at).toBe(958.5);
    expectUnison(rec);
  });

  it('controls: consistent frames (< 8 ms) change nothing and leave no record; a stalled video is not refined', () => {
    const a = run(thornThrow());
    a.c.videoSample(play('p1', 0));
    a.clock.advanceTo(200);
    a.c.videoSample(sample('p1', 205, 400)); // implies 5
    a.clock.advanceTo(5000);
    expect(a.c.reanchors.filter((r) => r.kind === 'refine')).toEqual([]); // (a later 'stall' record is the no-frame run)
    expect(a.rec.fireOf('contact-0').at).toBe(958.5);
    const b = run(thornThrow());
    b.c.videoSample(play('p1', 0));
    b.clock.advanceTo(200);
    b.c.videoSample(sample('p1', 230, 400)); // implies 30...
    b.c.videoWaiting('p1'); // ...then the video stalls with no frame after it
    b.clock.advanceTo(5000);
    expect(b.c.reanchors).toEqual([]); // neither refined nor stall-chased while stalled
    expect(b.rec.fireOf('contact-0').at).toBe(958.5);
  });

  it('REFINE_MIN_FRAMES (WI-5b-R4): two playing frames [0, 20] (median +10) are not enough to refine contact 0', () => {
    const { clock, c, rec } = run(thornThrow());
    c.videoSample(play('p1', 0));
    clock.advanceTo(200);
    c.videoSample(sample('p1', 220, 400)); // implies 20: [0, 20] -> median 10 >= 8 would move contact 0, but there are two frames
    clock.advanceTo(5000);
    expect(c.reanchors.filter((r) => r.kind === 'refine')).toEqual([]);
    expect(rec.fireOf('contact-0').at).toBe(958.5);
  });

  it('frames at or past contact 0`s own frame are not refinement input', () => {
    const { clock, c } = run(thornThrow());
    c.videoSample(play('p1', 0));
    clock.advanceTo(200);
    c.videoSample(sample('p1', 1000, 1917)); // the contact frame itself (implies 41.5): ignored for refinement
    clock.advanceTo(5000);
    expect(c.reanchors.filter((r) => r.kind === 'refine')).toEqual([]);
  });
});

// ---- WI-5c ruling 1: the STALL WATCHDOG (replaces the single T - 30 stall check) and "sound never leads the picture" ----

/** WI-5c: an AUDIO consumer with a device output latency. Each beat's source STARTS `lat` ms before its beat (measured ~50 ms, WI-3), so
 *  it cannot move once that start has passed ('sounding', like scheduler.cueStarted). Silencing cuts a source only within one render
 *  quantum of its start (or before it); otherwise it keeps playing and answers 'leadStarted' (scheduler.cancelCue). `refuse`: every move of
 *  an unsilenced beat is refused (a placement this audio cannot make). A silenced beat never objects (useExchangeAudio). */
function latencyAudio(c: ExchangeConductor, clock: FakeClock, opts: { lat?: number; refuse?: boolean } = {}) {
  const lat = opts.lat ?? 50;
  const Q = (128 / 44100) * 1000;
  const src = new Map<string, { perf: number; cut: boolean; started: boolean }>();
  c.addConsumer({
    onBeatTimeKnown(b) {
      if (!c.beatSilent(b.id)) src.set(b.id, { perf: b.perf, cut: false, started: false });
    },
    canMove(b, to) {
      const s = src.get(b.id);
      if (!s || s.cut || c.beatSilent(b.id)) return true;
      if (clock.t >= s.perf - lat - Q) return 'sounding';
      if (opts.refuse) return false;
      return to - lat >= clock.t + Q;
    },
    onBeatMoved(b) {
      const s = src.get(b.id);
      if (s && !s.cut && !c.beatSilent(b.id)) s.perf = b.perf;
      return true;
    },
    onBeatSilenced(b) {
      const s = src.get(b.id);
      if (!s) return undefined;
      if (clock.t - (s.perf - lat) < Q) {
        s.cut = true;
        return undefined;
      }
      s.started = true;
      return 'leadStarted';
    },
  });
  /** The sounds that PLAY: beat id -> the beat time its source plays at. */
  const heard = (): Map<string, number> => new Map([...src].filter(([, s]) => !s.cut).map(([id, s]) => [id, s.perf]));
  return { heard, src };
}

/** thornThrow (or `p`) with a REAL attacker cadence: anchor 0, a frame every 41.7 media ms (20.85 ms) from media 40 up to contact 0's
 *  frame, which is on screen exactly at contact 0 (958.5): freeze [958.5, 1058.5]. The watchdog is armed from the third gap on. */
function cadenceToContact0(p: ExchangePlan = thornThrow()) {
  const r = run(p);
  const clip0 = (p.beats.find((b) => b.kind === 'contact' && b.index === 0)?.clipMs ?? 0) as number;
  for (let m = 40; m < clip0; m += 41.7) {
    r.clock.advanceTo(m / 2);
    r.c.videoSample(sample('p1', m / 2, m));
  }
  r.clock.advanceTo(clip0 / 2);
  r.c.videoSample(frameAt('p1', clip0 / 2, clip0));
  return { ...r, la: null as ReturnType<typeof latencyAudio> | null };
}
/** Frames at the nominal rate after contact 0's freeze (resume 1058.5, media 1917 -> 1917 + 2 (t - 1058.5)) at the given times. */
function playAfterResume(r: { clock: FakeClock; c: ExchangeConductor }, times: readonly number[]): void {
  for (const t of times) {
    r.clock.advanceTo(t);
    r.c.videoSample(sample('p1', t, 1917 + 2 * (t - 1058.5)));
  }
}
const every = (from: number, to: number, step = 20.85): number[] => {
  const out: number[] = [];
  for (let t = from; t <= to + 1e-9; t += step) out.push(t);
  return out;
};

describe('exchangeConductor: the stall watchdog (WI-5c ruling 1)', () => {
  it('no frame after the resume: from resume + STALL_GAP_MS the next contact is chased to its lower bound every STALL_POLL_MS; the late resume frame then binds it on its picture', () => {
    const r = cadenceToContact0(); // freeze [958.5, 1058.5]; last media 1917
    r.clock.advanceTo(1058.5 + STALL_GAP_MS - 1);
    expect(r.c.reanchors.filter((x) => x.kind === 'stall')).toEqual([]);
    r.clock.advanceTo(1058.5 + STALL_GAP_MS); // 1108.5: lower bound 1108.5 + (2208 - 1917)/2 = 1254 (contact 1 commits at its own re-anchor)
    expect(r.c.reanchors.filter((x) => x.kind === 'stall')).toEqual([{ atPerf: 1108.5, kind: 'stall', correctionMs: 50, accepted: true }]);
    expect(r.c.bindingTime('contact-1')).toBe(1254);
    r.clock.advanceTo(1108.5 + 3 * STALL_POLL_MS); // three polls: +10 each
    expect(r.c.bindingTime('contact-1')).toBe(1284);
    expect(r.rec.moves.map((m) => m.to)).toEqual([1264, 1274, 1284]);
    expect(r.c.moves.every((m) => m.cause === 'stall')).toBe(true);
    // the video resumes at 1290 on the frame after the contact-0 frame: contact 1's picture is 1290 + (2208 - 1958)/2 = 1415
    r.clock.advanceTo(1290);
    r.c.videoSample(sample('p1', 1290, 1958));
    expect(r.c.bindingTime('contact-1')).toBe(1415);
    for (const t of every(1310.85, 1420)) {
      r.clock.advanceTo(t);
      r.c.videoSample(sample('p1', t, 1958 + 2 * (t - 1290)));
    }
    r.clock.advanceTo(5000);
    expect(r.rec.fireOf('contact-1').at).toBe(1415);
    expect(r.c.leads).toEqual([]);
    expectUnison(r.rec);
  });

  it('control: normal playback after the resume (a frame every 20.85 ms) means the watchdog never chases', () => {
    const r = cadenceToContact0();
    playAfterResume(r, every(1062, 1260));
    r.clock.advanceTo(5000);
    expect(r.c.reanchors.filter((x) => x.kind === 'stall')).toEqual([]);
    expect(r.c.moves.filter((m) => m.cause === 'stall')).toEqual([]);
    expect(r.rec.fireOf('contact-1').at).toBeCloseTo(1204, 6);
    expectUnison(r.rec);
  });

  it('control: no cadence (two frames: a sparse feed, or the `playing` fallback without rVFC) never arms the watchdog, even with no frame after the resume', () => {
    const r = frozenAtContact0();
    r.clock.advanceTo(5000);
    expect(r.c.reanchors).toEqual([]);
    expect(r.rec.fireOf('contact-1').at).toBe(1204);
  });

  it('a freeze suspends the watchdog: the 100 ms hitstop (longer than STALL_GAP_MS) is not a stall', () => {
    const r = cadenceToContact0();
    r.clock.advanceTo(1058.5 + STALL_GAP_MS - 0.5); // the freeze ran [958.5, 1058.5] with no frame at all
    expect(r.c.reanchors.filter((x) => x.kind === 'stall')).toEqual([]);
  });

  // WI-5c verifier finding 4: videoSample re-armed the watchdog for EVERY sample, including a stale one (a frame of an earlier playback, its
  // implied anchor long before this dispatch). A stale frame is no sign of life of THIS playback: it must not postpone the chase.
  it('a STALE sample (implied anchor far before the dispatch) does not re-arm the watchdog: the chase still starts STALL_GAP_MS after the resume', () => {
    const r = cadenceToContact0(); // freeze [958.5, 1058.5]: the watchdog is armed at the freeze end for 1108.5
    r.clock.advanceTo(1100);
    r.c.videoSample(sample('p1', 1100, 5000)); // implied anchor 1100 - 2500 = -1400 < dispatch (0) - STALE_ANCHOR_TOLERANCE_MS: stale
    r.clock.advanceTo(1108.5);
    expect(r.c.reanchors.filter((x) => x.kind === 'stall')).toEqual([{ atPerf: 1108.5, kind: 'stall', correctionMs: 50, accepted: true }]);
  });

  it('control: an ACCEPTED frame (a frame of this playback) at the same instant DOES re-arm it: no chase at 1108.5, the chase starts STALL_GAP_MS after that frame', () => {
    const r = cadenceToContact0();
    r.clock.advanceTo(1100);
    r.c.videoSample(sample('p1', 1100, 1917 + 2 * (1100 - 1058.5))); // on the nominal clock: accepted
    r.clock.advanceTo(1108.5);
    expect(r.c.reanchors.filter((x) => x.kind === 'stall')).toEqual([]);
    r.clock.advanceTo(1100 + STALL_GAP_MS - 0.5);
    expect(r.c.reanchors.filter((x) => x.kind === 'stall')).toEqual([]);
    r.clock.advanceTo(1100 + STALL_GAP_MS);
    expect(r.c.reanchors.filter((x) => x.kind === 'stall').length).toBe(1);
  });

  it('under a counted `waiting` nothing chases (A3.6), but a bound contact whose picture is now known to be > LEAD_SILENCE_MS late is SILENCED (not cut: its source had not started)', () => {
    const r = cadenceToContact0();
    const la = latencyAudio(r.c, r.clock);
    r.clock.advanceTo(1100);
    r.c.videoWaiting('p1');
    r.clock.advanceTo(5000);
    expect(r.c.reanchors).toEqual([]); // nothing chased (A3.6)
    // first poll after contact 1 bound at 1144 (T - 60): 1148.5, lower bound 1294 - 1204 = 90 > 40
    expect(r.c.leads).toEqual([{ beatId: 'contact-1', atPerf: 1148.5, started: false }]);
    expect(la.heard().has('contact-1')).toBe(false);
    expect(r.rec.fireOf('contact-1').at).toBe(1204); // its fx fire on time (A3.6: the conductor does not chase a waiting video)
    expect(r.c.heldExpired).toBe(0); // a lead silence is not a hold
  });

  it('a gap of DROPPED frames (the clock kept running) is undone by the next frame: the chase is a lower bound, measured from the pre-stall prediction', () => {
    const r = cadenceToContact0();
    playAfterResume(r, [1062, 1080]);
    r.clock.advanceTo(1140); // no frame since 1080 (media 1960): chased at 1130 (to 1254) and 1140 (1264)
    expect(r.c.moves.filter((m) => m.cause === 'stall').length).toBeGreaterThan(0);
    const chased = r.c.bindingTime('contact-1') as number;
    expect(chased - 1204).toBeGreaterThan(-REANCHOR_ACCEPT_MIN_MS); // more than the window's own lower edge (40)
    playAfterResume(r, [1150]); // media 2100: the clock ran the whole time, contact 1 is still at 1204
    expect(r.c.bindingTime('contact-1')).toBeCloseTo(1204, 6);
    playAfterResume(r, every(1170.85, 1260));
    r.clock.advanceTo(5000);
    expect(r.rec.fireOf('contact-1').at).toBeCloseTo(1204, 6);
    expectUnison(r.rec);
  });

  it('the frame that ends a stall RESTARTS the segment refinement: frames from before the stall (another clock offset) never pull contact j back ahead of its picture', () => {
    // thorn throw take #1 (contacts 1333 / 2958): contact 0 at 666.5, resume 766.5, contact 1 nominal 1579; its segment refine runs at 1399
    const p = plan(hitFacts(thorn, thorn, 'p1', 'throw', false), { p1: 1, p2: 0 });
    const r = cadenceToContact0(p);
    const S = 35; // the clock stops 35 ms after the 25th post-resume frame: 24 frames on offset 0, then every frame on offset +35
    const media = (t: number, off: number): number => 1333 + 2 * (t - 766.5 - off);
    let t = 770;
    for (let k = 0; k <= 24; k += 1, t += 20.85) {
      r.clock.advanceTo(t);
      r.c.videoSample(sample('p1', t, media(t, 0)));
    }
    for (t += S; t <= 1660; t += 20.85) {
      r.clock.advanceTo(t);
      r.c.videoSample(sample('p1', t, media(t, S)));
    }
    r.clock.advanceTo(5000);
    expect(r.c.moves.some((m) => m.cause === 'stall')).toBe(true); // the 55.85 ms gap was a stall
    expect(r.rec.fireOf('contact-1').at).toBeCloseTo(1579 + S, 6); // on its picture; mixing the 25 old frames in would fire it 35 ms early
    expect(r.c.moves.filter((m) => m.cause === 'refine' && m.beatId === 'contact-1')).toEqual([]);
    expectUnison(r.rec);
  });

  it('the fx of a beat silenced for a lead FOLLOW its picture when nothing else moves it (contact 0, the early refinement, an audio that cannot move it)', () => {
    const r = run(thornThrow());
    const la = latencyAudio(r.c, r.clock, { refuse: true });
    r.clock.advanceTo(20);
    r.c.videoSample(sample('p1', 20, 40)); // implied anchor 0: contact 0 bound at 958.5, its sound scheduled
    // the clip really runs 45 ms later: every further frame implies anchor 45; the early refinement (3rd frame) proposes +45
    for (let m = 82; m < 1917; m += 41.7) {
      const t = 45 + m / 2;
      r.clock.advanceTo(t);
      r.c.videoSample(sample('p1', t, m));
    }
    r.clock.advanceTo(1003.5);
    r.c.videoSample(frameAt('p1', 1003.5, 1917));
    // the freeze [1003.5, 1103.5], then the clip plays on at its nominal rate past contact 1 (1249)
    for (let m = 1958.7; m < 2400; m += 41.7) {
      const t = 1103.5 + (m - 1917) / 2;
      r.clock.advanceTo(t);
      r.c.videoSample(sample('p1', t, m));
    }
    r.clock.advanceTo(5000);
    expect(r.c.vetoes.some((v) => v.beatId === 'contact-0' && v.reason === 'refused')).toBe(true); // the audio could not move it...
    expect(r.c.leads.map((l) => [l.beatId, l.started])).toEqual([['contact-0', false]]); // ...so it is silent (cut before its start)
    expect(la.heard().has('contact-0')).toBe(false);
    expect(r.rec.fireOf('contact-0').at).toBeCloseTo(1003.5, 6); // and its fx follow the picture (no later re-anchor would move them)
  });

  it('a stall that starts after the source started (the last ~50 ms before a contact) cannot be undone: the beat is recorded `leadStarted` (not cut, judged) and fires on time', () => {
    const r = cadenceToContact0();
    const la = latencyAudio(r.c, r.clock);
    playAfterResume(r, every(1062, 1150)); // last frame 1145.4 (media 2090.8); contact 1's source starts at 1154
    r.clock.advanceTo(5000);
    // watchdog at 1195.4: lower bound 1195.4 + 58.6 = 1254 > 1204 + 40; the source started 41.4 ms ago: sounding, not movable, not cut
    expect(r.c.leads).toHaveLength(1);
    expect(r.c.leads[0]).toMatchObject({ beatId: 'contact-1', started: true });
    expect(r.c.leads[0].atPerf).toBeCloseTo(1195.4, 6);
    expect(la.heard().get('contact-1')).toBe(1204);
    expect(r.rec.fireOf('contact-1').at).toBe(1204); // inside the 25 ms guard: its fx fire on time
  });
});

// ---- WI-5c: exchange 1007 of the WI-5b release attempt 1 (session 0, thorn throw KO take 0, contacts [1917, 2208], H 120, W 2400), its REAL
// attacker frame log: [media ms, presented perf, callback perf], ms from the exchange start. After contact 0's freeze (ended 1118.8) the
// video showed NO frame until 1268 and then nothing until 1441 (that second gap was the old code's own contact-1 freeze, begun at its
// 60 ms gate fallback while the picture was still on media 1958). Old code: contact 1 + KO sounded at 1259, picture 1523.9 (-267 ms). ----
const F1007: ReadonlyArray<readonly [number, number, number]> = [[42,24.4,16],[83,46.7,49.5],[125,80.6,83.3],[167,102.8,105.5],[208,136.1,138.4],[250,158.8,161.7],[333,182.1,184.4],[375,214.8,217.5],[417,236.8,239.5],[500,258.9,262.6],[542,293.1,296.8],[583,317,319.7],[625,350.1,352.9],[750,394.9,397.6],[792,417,419.2],[833,449.7,452.3],[875,471.8,474.8],[958,493.7,497.8],[1000,528.7,532.4],[1042,551.8,555],[1125,574.9,577.8],[1167,608.8,611.6],[1208,631,633.8],[1292,653,655.8],[1333,686.3,688.6],[1375,707.4,710.1],[1417,740.4,742.6],[1458,762.2,765],[1542,784.3,787],[1583,816.2,819.4],[1625,838.8,841.5],[1750,883.4,875],[1792,917.9,920.6],[1833,939.9,942.6],[1875,973.1,975.6],[1917,995,997.8],[1958,1268,1272.8],[2042,1441.2,1444.6],[2125,1467.7,1469.6],[2167,1496.6,1498],[2208,1523.9,1519.7],[2250,1546.1,1541.9],[2333,1566.9,1558.6],[2375,1602.7,1594.3],[2417,1625.1,1616.7],[2458,1657.8,1649.5],[2500,1680.1,1671.8],[2583,1701.9,1693.7],[2625,1733.4,1725.1],[2667,1755.2,1746.9],[2750,1777,1768.6],[2792,1809.3,1801],[2833,1831.2,1822.8],[2875,1865.2,1856.9],[2917,1888.2,1879.9],[3000,1911.1,1902.7],[3042,1943.9,1935.6],[3083,1966.2,1957.8],[3167,1988.9,1980.5],[3208,2020.3,2012],[3250,2042.3,2034.1],[3292,2077,2068.7],[3375,2088.3,2080],[3417,2121.7,2113.3],[3458,2143.2,2134.9],[3500,2177.1,2168.7],[3542,2199.6,2191.3],[3625,2222.2,2213.8],[3667,2255.9,2247.5],[3708,2277.3,2269],[3792,2299,2290.7],[3833,2333.1,2324.9],[3875,2355.1,2346.7],[3917,2387.1,2378.7],[3958,2409.5,2401.1],[4000,2431.1,2422.8]];
/** The picture of a clip time in that log: the first presented frame at or past it (the sync judge's rVFC truth). */
const truth1007 = (clipMs: number): number => (F1007.find((f) => f[0] >= clipMs) as readonly [number, number, number])[1];

describe('exchangeConductor: exchange 1007 replayed from its real frame log (WI-5c ruling 1: sound never leads the picture)', () => {
  function replay(audio: { refuse?: boolean } = {}) {
    const p = plan(hitFacts(thorn, thorn, 'p1', 'throw', true));
    const r = run(p);
    const la = latencyAudio(r.c, r.clock, audio);
    for (const [m, presented, callback] of F1007) {
      r.clock.advanceTo(Math.max(r.clock.t, callback)); // delivered at its rVFC callback, carrying its presentation time
      r.c.videoSample(sample('p1', presented, m));
    }
    r.clock.advanceTo(4000);
    return { p, ...r, la };
  }

  it('the fixture is the real exchange: KO, H 120, W 2400, contacts [1917, 2208]; truths 995 and 1523.9', () => {
    const { p } = replay();
    expect([p.hitstopMs, p.windowMs, p.beats.filter((b) => b.kind === 'contact').map((b) => b.clipMs)]).toEqual([120, 2400, [1917, 2208]]);
    expect([truth1007(1917), truth1007(2208)]).toEqual([995, 1523.9]);
  });

  it('SOUND: no beat is heard ahead of its picture; contact 1 and its KO call are chased through both gaps and sound on contact 1`s picture', () => {
    const { c, la, p } = replay();
    const heard = la.heard();
    expect(c.leads).toEqual([]);
    expect(c.beatSilent('contact-1')).toBe(false);
    for (const [id, k] of [['contact-0', 1917], ['contact-1', 2208]] as const) {
      expect(heard.get(id) as number, id).toBeGreaterThanOrEqual(truth1007(k) - 15);
    }
    expect(Math.abs((heard.get('contact-1') as number) - 1523.9)).toBeLessThan(5);
    expect(heard.get('koCall')).toBeCloseTo((heard.get('contact-1') as number) + p.hitstopMs + 150, 6);
    expect(c.reanchors.filter((x) => x.kind === 'stall').length).toBeGreaterThan(0);
  });

  it('SIGHT: contact 1`s fx fire on its picture (within 5 ms), and the visual and the audio hold one time per beat', () => {
    const { rec, la } = replay();
    expect(Math.abs(rec.fireOf('contact-1').at - 1523.9)).toBeLessThan(5);
    expect(rec.fireOf('contact-1').at).toBe(la.heard().get('contact-1'));
    expectUnison(rec);
  });

  it('an audio that cannot move any beat: contact 1 and its KO call are SILENCED (cut before their sources start), and their fx still follow the picture', () => {
    const { c, la, rec } = replay({ refuse: true });
    const heard = la.heard();
    expect(heard.has('contact-1')).toBe(false);
    expect(heard.has('koCall')).toBe(false);
    expect(c.leads.map((l) => [l.beatId, l.started])).toEqual([['contact-1', false], ['koCall', false]]);
    expect(Math.abs(rec.fireOf('contact-1').at - 1523.9)).toBeLessThan(5);
    // nothing that IS heard leads its picture by more than the frame rule
    expect(heard.get('contact-0') as number).toBeGreaterThanOrEqual(truth1007(1917) - LEAD_SILENCE_MS);
  });
});

describe('exchangeConductor: the late-sample cases (a)-(c) (thorn throw, contact 1 at 1204, commit at 1144)', () => {
  const setup = () => {
    const r = run(thornThrow());
    r.c.videoSample(play('p1', 0));
    r.clock.advanceTo(1144);
    expect(r.rec.commits.find((x) => x.id === 'contact-1')).toMatchObject({ at: 1144, perf: 1204 });
    return r;
  };

  it('(a) re-anchor at 1150 with +40: re-commit moves BOTH consumers to 1244, one live source, the first stopped before its start', () => {
    const { clock, c, rec } = setup();
    clock.advanceTo(1150);
    c.videoSample(sample('p1', 1150, 2208 - (1244 - 1150) * 2));
    expect(rec.moves).toEqual([{ id: 'contact-1', at: 1150, from: 1204, to: 1244 }]);
    expect(c.bindingTime('contact-1')).toBe(1244);
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-1').at).toBe(1244); // the visual timer moved with the audio
    expect(rec.live('contact-1')).toHaveLength(1);
    const all = rec.sources.filter((s) => s.beatId === 'contact-1');
    expect(all).toHaveLength(2);
    expect(all[0]).toMatchObject({ start: 1204, stoppedAt: 1150 });
    expect(all[0].stoppedAt!).toBeLessThan(all[0].start);
    expectUnison(rec);
  });

  it('(b) the sample at 1190 is inside the 25 ms guard (1190 > 1204 - 25): both consumers stay at 1204', () => {
    const { clock, c, rec } = setup();
    clock.advanceTo(1190);
    c.videoSample(sample('p1', 1190, 2208 - (1244 - 1190) * 2));
    expect(hitstopReanchor(c)).toMatchObject({ accepted: true, correctionMs: 40 }); // the prediction was accepted...
    expect(rec.moves).toEqual([]); // ...but the committed beat may not move this close to its time
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-1').at).toBe(1204);
    expect(rec.sources.filter((s) => s.beatId === 'contact-1')).toHaveLength(1);
    expectUnison(rec);
  });

  it('(b-edge) the guard is inclusive: a sample at exactly 1204 - 25 = 1179 still moves the beat', () => {
    const { clock, c, rec } = setup();
    clock.advanceTo(1204 - RECOMMIT_GUARD_MS);
    c.videoSample(sample('p1', 1179, 2208 - (1244 - 1179) * 2));
    expect(rec.moves).toHaveLength(1);
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-1').at).toBe(1244);
    expectUnison(rec);
  });

  it('(b-small) a correction below 8 ms does not re-commit', () => {
    const { clock, c, rec } = setup();
    clock.advanceTo(1150);
    c.videoSample(sample('p1', 1150, 2208 - (1211 - 1150) * 2)); // +7
    expect(hitstopReanchor(c).accepted).toBe(true);
    expect(rec.moves).toEqual([]);
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-1').at).toBe(1204);
    expectUnison(rec);
  });

  it('(c) the sample at 1210 arrives after contact 1 fired: contact 1 is unchanged', () => {
    const { clock, c, rec } = setup();
    clock.advanceTo(1210);
    expect(rec.fireOf('contact-1').at).toBe(1204);
    c.videoSample(sample('p1', 1210, 2208 - (1244 - 1210) * 2));
    clock.advanceTo(5000);
    expect(rec.moves).toEqual([]);
    expect(rec.fires.filter((f) => f.id === 'contact-1')).toHaveLength(1);
    expectUnison(rec);
  });

  it('(c) ...and a late sample IS used for later beats (3-contact witness: contact 1 fired, contact 2 moves)', () => {
    // contacts [1000, 1800, 2400] clip -> 500, 1000 (900 + H), 1400 (1200 + 2H); non-KO latest 1860
    const p = plan(hitFacts(synth([1000, 1800, 2400]), thorn, 'p1', 'strike', false));
    expect(resolveBeatTimes(p).filter((b) => b.kind === 'contact').map((b) => b.absMs)).toEqual([500, 1000, 1400]);
    const { clock, c, rec } = run(p);
    c.videoSample(play('p1', 0));
    clock.advanceTo(1010); // contact 0's hitstop ended at 600 with no frame since; contact 1 fired at 1000
    expect(rec.fireOf('contact-1').at).toBe(1000);
    // A frame presented at 1005 (before contact 1's pause took hold), 40 ms behind schedule: it predicts
    // contact 2 at 1005 + (2400 - m)/2 + 1*H (contact 1's hitstop is still ahead of that frame).
    const m = (1005 - 100) * 2 - 80; // on schedule media 1810 minus 40 ms of real time
    c.videoSample(sample('p1', 1005, m));
    expect(hitstopReanchor(c)).toMatchObject({ accepted: true });
    expect(hitstopReanchor(c).correctionMs).toBeCloseTo(40, 6);
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-1').at).toBe(1000); // unchanged
    expect(rec.fireOf('contact-2').at).toBe(1440); // used for the later beat
    // not ITS re-anchor (that is the one after contact 1's hitstop), so it commits at T - 60, not at once
    expect(rec.commits.find((x) => x.id === 'contact-2')?.at).toBe(1440 - COMMIT_LEAD_MS);
    expectUnison(rec);
  });
});

describe('exchangeConductor (d): anchor resolution (ir37 special#0, KO, contacts [250, 1125])', () => {
  const ir37Special = (): ExchangePlan => {
    const p = plan(hitFacts(ir37, ir37, 'p1', 'strike', true));
    expect(p.attackerState).toBe('special');
    const take = clipVariants(ir37, 'special')[0];
    expect(take.contacts).toEqual([250, 1125]);
    return p;
  };

  it('sample variant (L0 = 120): nothing commits before the sample resolves the anchor; swing 185, contact 0 245', () => {
    const { clock, c, rec } = run(ir37Special());
    // The deadline is min(150, 125 - 25) = 100, so an anchor of 120 must be DELIVERED before t = 100: an rVFC
    // callback runs ahead of its frame's expectedDisplayTime, so the frame presented at 120 is reported at 95.
    clock.advanceTo(94);
    expect(rec.commits).toEqual([]);
    expect(c.isResolved).toBe(false);
    clock.advanceTo(95);
    c.videoSample(play('p1', 120));
    expect(c.anchorPerf('p1')).toBe(120);
    expect(rec.commits.every((x) => x.at >= 95)).toBe(true);
    clock.advanceTo(5000);
    expect(rec.fireOf('swing').at).toBe(185);
    expect(rec.fireOf('contact-0').at).toBe(245);
    expect(rec.fireOf('start').at).toBe(120);
    expect(rec.fireOf('contact-1').at).toBe(120 + 562.5 + CHO.KO_HITSTOP_MS); // 802.5
    expect(rec.fireOf('koCall').at).toBe(802.5 + 120 + 150);
    // the swing binds at the resolution (95, WI-5 PRE_CONTACT_KINDS) and is scheduled (its whoosh peak at 185, source start 185 - 40 = 145)
    const swingCommit = rec.commits.find((x) => x.id === 'swing')!;
    expect(swingCommit.at).toBe(95);
    expect(cueDisposition(swingCommit.at, swingCommit.perf, 'swing', true, true, { syncMs: 40, contact0Perf: 245 })).toBe('schedule');
    expect(swingCommit.perf - 40).toBe(145);
    expectUnison(rec);
  });

  it('held variant (WI-5b-R6, replaces the deadline variant): no frame at all -> held from 100 to its expiry 2240 - 125 = 2115, then SILENT with contact 0 at 2240; nothing binds before 2115', () => {
    const { clock, c, rec } = run(ir37Special());
    clock.advanceTo(2114);
    expect(rec.commits).toEqual([]);
    expect(c.anchorMode('p1')).toBe('pending');
    clock.advanceTo(5000);
    expect(c.anchorMode('p1')).toBe('expired');
    expect(c.silent).toBe(true);
    expect(rec.commits.every((x) => x.at >= 2115)).toBe(true);
    expect(rec.fireOf('swing').at).toBe(2115 + 65);
    expect(rec.fireOf('contact-0').at).toBe(2240);
    expectUnison(rec);
    // the spec's old deadline example stays a property of the disposition (no conductor path produces it any more)
    expect(cueDisposition(100, 65, 'swing', true, true, { syncMs: 40, contact0Perf: 125 })).toBe('drop-stale');
  });

  it('a first frame that arrives AFTER the deadline (WI-5b-R6): the clock was HELD, so EVERY beat binds on that frame (round 5: contact 0 stayed at its nominal 125, 120 ms ahead of its picture)', () => {
    const { clock, c, rec } = run(ir37Special());
    clock.advanceTo(120);
    expect(rec.commits).toEqual([]);
    c.videoSample(play('p1', 120)); // the real anchor, 20 ms after the deadline
    expect(c.anchorMode('p1')).toBe('video');
    expect(c.reanchors).toEqual([]);
    expect(c.holds).toEqual([{ clock: 'p1', startPerf: 100, endPerf: 120, expired: false }]);
    clock.advanceTo(5000);
    expect(rec.fireOf('swing').at).toBe(185);
    expect(rec.fireOf('contact-0').at).toBe(245); // on its picture: anchor 120 + c0r 125
    expect(rec.fireOf('contact-1').at).toBe(802.5);
    expect(rec.fireOf('koCall').at).toBe(802.5 + 120 + 150);
    expect(c.silent).toBe(false);
    expectUnison(rec);
  });
});

describe('exchangeConductor: other paths', () => {
  it('clip clash: both anchors must resolve; clash = min(max(anchor_k + c0r_k), 1280); swings per side; hitstop end at +260', () => {
    const sora = fighter('sora-yari');
    const garg = fighter('gargoyle-spear');
    const p = plan(clashFacts(sora, garg, 'strike'));
    expect(p.path).toBe('clipClash');
    const { clock, c, rec } = run(p);
    clock.advanceTo(10);
    c.videoSample(play('p1', 10));
    expect(c.isResolved).toBe(false);
    expect(rec.commits).toEqual([]);
    clock.advanceTo(30);
    c.videoSample(play('p2', 30));
    expect(c.isResolved).toBe(true);
    clock.advanceTo(5000);
    expect(rec.fireOf('clash')).toMatchObject({ at: 1280, clamped: true });
    expect(rec.fireOf('swing-p1').at).toBe(1220);
    expect(rec.fireOf('swing-p2').at).toBe(30 + 541.5 - 60);
    // a clamped clash freezes at once (its truth is the beat), and holds CLASH_CLIP_FREEZE_MS
    expect(rec.hitstopBegins).toEqual([{ id: 'clash', at: 1280 }]);
    expect(rec.hitstopEnds).toEqual([{ id: 'clash', at: 1280 + CHO.CLASH_CLIP_FREEZE_MS }]);
    expectUnison(rec);
  });

  it('CSS strike: anchored at the first stage frame; deadline 95 when no frame comes', () => {
    const p = plan(hitFacts(NOCLIP, NOCLIP, 'p1', 'strike', false));
    expect(p.path).toBe('cssStrike');
    const a = run(p);
    a.clock.advanceTo(12);
    a.c.stageFrame(12);
    a.clock.advanceTo(5000);
    expect(a.c.anchorMode('stage')).toBe('stage');
    expect(a.rec.fireOf('swing').at).toBe(12);
    expect(a.rec.fireOf('contact-0').at).toBe(12 + CHO.LUNGE_MS);
    expect(a.rec.hitstopEnds).toEqual([]); // no video hitstop on a CSS path
    expectUnison(a.rec);
    const b = run(p);
    b.clock.advanceTo(94);
    expect(b.rec.commits).toEqual([]);
    b.clock.advanceTo(5000);
    expect(b.c.anchorMode('stage')).toBe('nominal');
    expect(b.rec.fireOf('contact-0').at).toBe(CHO.LUNGE_MS);
    expectUnison(b.rec);
  });

  it('CSS throw and block: beats at 120 / 330 and parry 120 / counter 210 from the stage anchor', () => {
    const t = run(plan(hitFacts(NOCLIP, NOCLIP, 'p1', 'throw', false)));
    t.c.stageFrame(0);
    t.clock.advanceTo(5000);
    expect([t.rec.fireOf('swing').at, t.rec.fireOf('contact-0').at]).toEqual([120, 330]);
    expectUnison(t.rec);
    const b = run(plan(hitFacts(NOCLIP, NOCLIP, 'p1', 'block', false)));
    b.c.stageFrame(0);
    b.clock.advanceTo(5000);
    expect([b.rec.fireOf('parry').at, b.rec.fireOf('contact-0').at]).toEqual([120, 210]);
    expectUnison(b.rec);
  });

  it('reduced path: anchored at the effect run itself (no sample, no deadline)', () => {
    const p = plan(hitFacts(thorn, thorn, 'p1', 'block', false, true));
    expect(p.path).toBe('reduced');
    const { clock, c, rec } = run(p);
    expect(c.anchorMode('stage')).toBe('nominal');
    clock.advanceTo(5000);
    expect([rec.fireOf('parry').at, rec.fireOf('contact-0').at]).toEqual([120, 210]);
    expect(rec.fires.some((f) => f.id === 'swing' || f.id === 'exert')).toBe(false);
    expectUnison(rec);
  });
});

describe('exchangeConductor: derived timers, dispose, consumer isolation', () => {
  it('derived timers fire at the beat`s actual fire + offset, so a re-commit moves them with the beat', () => {
    const { clock, c, rec } = run(thornThrow());
    const log: Array<[string, number]> = [];
    // registered after start is fine as long as the beat has not fired
    c.after('contact-1', CHO.HITSTOP_MS, () => log.push(['launch', clock.t]));
    c.after('contact-0', 0, () => log.push(['zero', clock.t]));
    c.on('contact-0', () => log.push(['c0', clock.t]));
    c.videoSample(play('p1', 0));
    clock.advanceTo(1150);
    c.videoSample(sample('p1', 1150, 2208 - (1244 - 1150) * 2)); // (a): contact 1 -> 1244
    clock.advanceTo(5000);
    expect(log).toEqual([
      ['c0', 958.5],
      ['zero', 958.5],
      ['launch', 1244 + CHO.HITSTOP_MS],
    ]);
    // no contact frame was reported in this run, so each freeze starts at the gate fallback (fire + 50)
    // and ends H later; the derived launch keeps its fire + H.
    expect(rec.hitstopBegins).toEqual([
      { id: 'contact-0', at: 958.5 + HITSTOP_GATE_MAX_MS },
      { id: 'contact-1', at: 1244 + HITSTOP_GATE_MAX_MS },
    ]);
    expect(rec.hitstopEnds).toEqual([
      { id: 'contact-0', at: 958.5 + HITSTOP_GATE_MAX_MS + CHO.HITSTOP_MS },
      { id: 'contact-1', at: 1244 + HITSTOP_GATE_MAX_MS + CHO.HITSTOP_MS },
    ]);
  });

  it('registration is fail-closed: an unknown beat id or a negative offset throws', () => {
    const { c } = run(thornThrow());
    expect(() => c.on('contact-7', () => {})).toThrow(/no beat 'contact-7'/);
    expect(() => c.after('contact-0', -1, () => {})).toThrow(RangeError);
  });

  it('dispose() cancels everything: no beat, derived timer or hitstop end fires afterwards, and inputs are ignored', () => {
    const { clock, c, rec } = run(thornThrow());
    let derived = 0;
    c.after('contact-1', 10, () => (derived += 1));
    c.videoSample(play('p1', 0));
    clock.advanceTo(1000); // exert, swing, contact 0 fired; contact 0's hitstop end, contact 1 pending
    expect(c.pendingTimerCount()).toBeGreaterThan(0);
    const firedBefore = rec.fires.length;
    c.dispose();
    expect(c.pendingTimerCount()).toBe(0);
    expect(clock.pending()).toBe(0);
    c.videoSample(sample('p1', 1070, 2000));
    c.videoWaiting('p1');
    clock.advanceTo(10_000);
    expect(rec.fires.length).toBe(firedBefore);
    expect(rec.hitstopEnds.filter((h) => h.at > 1000)).toEqual([]);
    expect(derived).toBe(0);
    expect(c.videoUnreliable).toBe(false);
  });

  it('dispose() before resolution: the deadline never fires and nothing commits', () => {
    const { clock, c, rec } = run(thornThrow());
    c.dispose();
    clock.advanceTo(5000);
    expect(rec.commits).toEqual([]);
    expect(c.anchorMode('p1')).toBe('pending');
  });

  it('a throwing consumer never stops the visual timeline (errors are captured, not thrown)', () => {
    const clock = new FakeClock();
    const c = new ExchangeConductor(thornThrow(), clock);
    c.addConsumer({
      onBeatTimeKnown: () => {
        throw new Error('backend down');
      },
    });
    const rec = record(c, clock);
    c.start();
    c.videoSample(play('p1', 0));
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-1').at).toBe(1204);
    expect(c.errors.length).toBeGreaterThan(0);
  });
});

// ------------------------------------------------------------------------------------------------
// THE SWEEP through the conductor: every registered take of all 12 fighters x L0 in {0, 150} x
// {non-KO hit, KO hit, clash}, plans built with i*H ON, no re-anchor. The clamped set the CONDUCTOR
// commits must EQUAL the frozen A2 table; every committed time must equal the planner's own
// resolveBeatTimes at that anchor; every contact / clash + H must fit in W - 40.
// The frozen table is copied VERBATIM from exchangePlan.test.ts (it is a spec table, not derived here).
// ------------------------------------------------------------------------------------------------
const MOVES: readonly Move[] = ['strike', 'throw', 'block'];
const ATTACK: Record<Move, FighterState> = { strike: 'attack_strike', throw: 'attack_throw', block: 'attack_block' };
const ID: Record<string, string> = {
  eclipse: 'eclipse-ofuda',
  ir48: 'ir48-hex-paper-lord',
  lich: 'lich-scythe',
  oni: 'oni-tetsubo',
  sora: 'sora-yari',
  thorn: 'thorn-warden',
  hollow: 'hollow-pale',
  ir37: 'ir37-pink-tessen',
  satoshi: 'satoshi-odachi',
};
const entry = (short: string, state: string, take: number): string => `${ID[short]}|${state}|${take}`;
const CLASH_0 = [
  entry('eclipse', 'attack_block', 0),
  entry('ir48', 'attack_block', 1),
  entry('lich', 'attack_block', 0),
  entry('lich', 'attack_block', 1),
  entry('oni', 'attack_block', 0),
  entry('sora', 'attack_strike', 0),
  entry('sora', 'attack_throw', 1),
  entry('sora', 'attack_block', 0),
  entry('sora', 'attack_block', 1),
  entry('thorn', 'attack_strike', 0),
];
const FROZEN: Record<string, { hit: string[]; ko: string[]; clash: string[] }> = {
  '0': { hit: [], ko: [], clash: CLASH_0 },
  '150': {
    hit: [entry('lich', 'attack_block', 0), entry('lich', 'attack_block', 1)],
    ko: [],
    clash: [...CLASH_0, entry('hollow', 'attack_strike', 0), entry('ir37', 'attack_throw', 1), entry('satoshi', 'attack_block', 1)],
  },
};

const withoutSpecial = (d: FighterDef): FighterDef => {
  const clips = { ...d.clips };
  delete clips.special;
  return { ...d, clips };
};

interface ConductedRun {
  clamped: boolean;
  matchesPlanner: boolean;
  fits: boolean;
  commitsBeforeResolve: number;
  /** A freeze was started early because a full gate wait would have overrun the window (the bound engaged). */
  gateBounded: boolean;
}

/** Run one plan through the conductor with every anchor at L0 (delivered at t 0), to the end. */
function conduct(p: ExchangePlan, L0: number): ConductedRun {
  const clock = new FakeClock();
  const c = new ExchangeConductor(p, clock);
  const got = new Map<string, ConductedBeat>();
  let commitsBeforeResolve = 0;
  const fired = new Map<string, number>();
  const ends: Array<{ id: string; at: number; begin: number }> = [];
  const begins = new Map<string, number>();
  c.addConsumer({
    onBeatTimeKnown: (b) => {
      if (!c.isResolved) commitsBeforeResolve += 1;
      got.set(b.id, b);
    },
    onBeat: (b) => fired.set(b.id, clock.t),
    onHitstopBegin: (b) => begins.set(b.id, clock.t),
    onHitstopEnd: (b) => ends.push({ id: b.id, at: clock.t, begin: begins.get(b.id) ?? NaN }),
  });
  c.start();
  if (p.path === 'clipClash') {
    c.videoSample(play('p1', L0));
    c.videoSample(play('p2', L0));
  } else {
    c.videoSample(play(p.attacker ?? 'p1', L0));
  }
  clock.advanceTo(10_000);
  const want = resolveBeatTimes(p, { anchorMs: L0, resolveStartMs: 0 });
  const matchesPlanner = want.every((b) => got.get(b.id)?.perf === b.absMs && got.get(b.id)?.clamped === b.clamped) && got.size === want.length;
  // NO contact frame is ever reported here, so every unclamped freeze waits its full gate: the worst case.
  // Every beat + H, every hitstop END, and (clip clash) the settle-home after it must fit in W - 40.
  const ret = p.path === 'clipClash' ? CHO.RETURN_MS : 0;
  const beatsFit = [...got.values()]
    .filter((b) => b.kind === 'contact' || b.kind === 'clash')
    .every((b) => b.perf + p.hitstopMs <= p.windowMs - 40);
  const endsFit = ends.every((e) => e.at + ret <= p.windowMs - 40);
  const everyFreezeEnded = [...fired.keys()].filter((id) => id.startsWith('contact') || id === 'clash').length === ends.length || p.path !== 'clipClash';
  const gateBounded = ends.some((e) => {
    const f = fired.get(e.id) ?? 0;
    const b = got.get(e.id);
    return !b?.clamped && e.begin - f > 0 && e.begin - f < HITSTOP_GATE_MAX_MS;
  });
  return { clamped: [...got.values()].some((b) => b.clamped), matchesPlanner, fits: beatsFit && endsFit && everyFreezeEnded, commitsBeforeResolve, gateBounded };
}

function conductorSweep(L0: number) {
  const out = { hit: [] as string[], ko: [] as string[], clash: [] as string[], swept: 0, mismatches: [] as string[], unfit: [] as string[], early: 0, bounded: 0 };
  const note = (key: string, r: ConductedRun, bucket: string[]) => {
    if (r.gateBounded) out.bounded += 1;
    if (r.clamped) bucket.push(key);
    if (!r.matchesPlanner) out.mismatches.push(key);
    if (!r.fits) out.unfit.push(key);
    out.early += r.commitsBeforeResolve;
  };
  for (const [id, def] of Object.entries(FIGHTERS)) {
    for (const move of MOVES) {
      const state = ATTACK[move];
      clipVariants(def, state).forEach((_, take) => {
        out.swept += 1;
        const key = `${id}|${state}|${take}`;
        const hit = plan(hitFacts(def, def, 'p1', move, false), { p1: take, p2: 0 });
        expect(hit.path).toBe('clipHit');
        expect(hit.accumulateHitstop).toBe(true);
        note(key, conduct(hit, L0), out.hit);
        const ko = plan(hitFacts(withoutSpecial(def), withoutSpecial(def), 'p1', move, true), { p1: take, p2: 0 });
        note(key, conduct(ko, L0), out.ko);
        const clash = plan(clashFacts(def, def, move), { p1: take, p2: take });
        expect(clash.path).toBe('clipClash');
        note(key, conduct(clash, L0), out.clash);
      });
    }
    clipVariants(def, 'special').forEach((_, take) => {
      out.swept += 1;
      const p = plan(hitFacts(def, def, 'p1', 'strike', true), { p1: take, p2: 0 });
      expect(p.attackerState).toBe('special');
      note(`${id}|special|${take}`, conduct(p, L0), out.ko);
    });
  }
  return out;
}

describe('exchangeConductor (8): the conducted clamped set equals the frozen A2 table', () => {
  for (const L0 of [0, 150]) {
    it(`L0 = ${L0}: hit, KO and clash clamped sets equal the frozen table; commits == planner; every contact + H fits`, () => {
      const s = conductorSweep(L0);
      const want = FROZEN[String(L0)];
      expect(s.hit.slice().sort()).toEqual(want.hit.slice().sort());
      expect(s.ko.slice().sort()).toEqual(want.ko.slice().sort());
      expect(s.clash.slice().sort()).toEqual(want.clash.slice().sort());
      expect(s.mismatches).toEqual([]);
      expect(s.unfit).toEqual([]);
      expect(s.early).toBe(0);
      expect(s.swept).toBeGreaterThan(40);
    });
  }

  it('the gate bound, swept: L0 = 0..300 step 10, every hitstop-off (and clash settle) stays <= W - 40, and the bound really engaged', () => {
    let bounded = 0;
    const unfit: string[] = [];
    for (let L0 = 0; L0 <= 300; L0 += 10) {
      const s = conductorSweep(L0);
      bounded += s.bounded;
      unfit.push(...s.unfit.map((k) => `L0=${L0} ${k}`));
    }
    expect(unfit).toEqual([]);
    expect(bounded).toBeGreaterThan(0); // liveness: some freezes started early BECAUSE of the bound
  });

  it('positive controls: a late anchor clamps a strict superset, and the set comparison can fail', () => {
    const s = conductorSweep(150);
    const late = conductorSweep(600);
    expect(late.hit.length).toBeGreaterThan(s.hit.length);
    for (const k of s.clash) expect(late.clash).toContain(k);
    expect(late.clash.length).toBeGreaterThan(s.clash.length);
    const sorted = (xs: string[]) => xs.slice().sort();
    expect(sorted(s.clash)).not.toEqual(sorted([...FROZEN['150'].clash, entry('lich', 'attack_strike', 0)]));
    expect(sorted(s.clash)).not.toEqual(sorted(FROZEN['150'].clash.slice(1)));
  });

  it('the hit window the sweep clamps against is the provider mirror (non-KO latest 1860)', () => {
    expect(PLAN_RESOLVE_HIT_MS - CHO.HITSTOP_MS - 40).toBe(1860);
  });
});

// ------------------------------------------------------------------------------------------------
// WI-4 -> WI-5 additions 7 (KO zoom cap) and 9 (true median; re-arm the refinement after a late first sample)
// ------------------------------------------------------------------------------------------------
describe('exchangeConductor: WI-4 addition 9 (refinement median and re-arm)', () => {
  it('trueMedian: the middle value for an odd count, the MEAN of the two middle values for an even one', () => {
    expect(trueMedian([3, 1, 2])).toBe(2);
    expect(trueMedian([30, 0, 20, 10])).toBe(15);
    expect(trueMedian([7])).toBe(7);
    expect(Number.isNaN(trueMedian([]))).toBe(true);
    // control: the old upper-middle pick would read 20 on the even set, so the two rules really differ here
    const s = [0, 10, 20, 30];
    expect(s[Math.floor(s.length / 2)]).toBe(20);
  });

  it('an EVEN number of playing frames refines contact 0 by the true median (15), not the upper middle (20)', () => {
    const { clock, c, rec } = run(thornThrow());
    c.videoSample(play('p1', 0)); // implies 0
    clock.advanceTo(400);
    c.videoSample(sample('p1', 110, 200)); // implies 10
    c.videoSample(sample('p1', 220, 400)); // implies 20
    c.videoSample(sample('p1', 330, 600)); // implies 30
    clock.advanceTo(958.5 - ANCHOR_REFINE_LEAD_MS);
    expect(c.reanchors).toEqual([{ atPerf: 778.5, kind: 'refine', correctionMs: 15, accepted: true }]);
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-0').at).toBe(973.5);
    expectUnison(rec);
  });

  it('a HELD clock (WI-5b-R6) arms the refinement from its frame-resolved contact 0 (T0\' - 180), where it still refines', () => {
    const { clock, c, rec } = run(thornThrow());
    clock.advanceTo(150); // deadline: HELD (round 5: nominal anchor 0, contact 0 bound at 958.5, refinement armed for 778.5)
    expect(c.anchorMode('p1')).toBe('pending');
    clock.advanceTo(200);
    c.videoSample(play('p1', 180)); // the real first frame: anchor 180, contact 0 binds at 1138.5
    expect(c.reanchors).toEqual([]);
    expect(c.bindingTime('contact-0')).toBe(1138.5);
    // nothing refines at the OLD time...
    clock.advanceTo(778.5);
    expect(c.reanchors.filter((r) => r.kind === 'refine')).toEqual([]);
    // ...the playing frames after it imply 200, and the re-armed refinement at 1138.5 - 180 = 958.5 uses them
    clock.advanceTo(900);
    c.videoSample(sample('p1', 900, 1400)); // implies 200
    clock.advanceTo(920);
    c.videoSample(sample('p1', 920, 1440)); // implies 200
    clock.advanceTo(940);
    c.videoSample(sample('p1', 940, 1480)); // implies 200
    clock.advanceTo(958.5);
    // median of [180, 200, 200, 200] = 200: +20 over the held clock's first-frame prediction
    expect(c.reanchors.filter((r) => r.kind === 'refine')).toEqual([{ atPerf: 958.5, kind: 'refine', correctionMs: 20, accepted: true }]);
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-0').at).toBe(1158.5);
    expectUnison(rec);
  });

  it('control: the refinement is armed once, from the resolution, and never re-armed', () => {
    const { clock, c } = run(thornThrow());
    c.videoSample(play('p1', 0));
    clock.advanceTo(5000);
    expect(c.reanchors.filter((r) => r.kind === 'refine').length).toBeLessThanOrEqual(1);
    expect(c.pendingTimerCount()).toBe(0);
  });
});

describe('exchangeConductor: WI-4 addition 7 (a derived timer capped at resolveStart + latest)', () => {
  it('a hold that would outlast the cap ends AT the cap; a cap before the beat runs it with the beat; no cap = beat + offset', () => {
    const { clock, c } = run(thornThrow());
    const log: Array<[string, number]> = [];
    c.after('contact-0', 1000, () => log.push(['capped', clock.t]), 1500); // 958.5 + 1000 > 1500: ends at 1500
    c.after('contact-0', 1000, () => log.push(['free', clock.t])); // 1958.5
    c.after('contact-0', 100, () => log.push(['early cap', clock.t]), 900); // the cap lies before the beat: runs at the beat
    c.after('contact-0', 100, () => log.push(['under cap', clock.t]), 2000); // 1058.5 < 2000: the offset rules
    c.videoSample(play('p1', 0));
    clock.advanceTo(5000);
    expect(log).toEqual([
      ['early cap', 958.5],
      ['under cap', 1058.5],
      ['capped', 1500],
      ['free', 1958.5],
    ]);
  });

  it('the KO zoom shape: a KO final at 1900 (+ an 800 ms hold = 2700) is released AT W - 40 = 2360, inside the window', () => {
    const late = synth([3800]); // c0r 1900: unclamped (KO latest 2400 - 120 - 40 = 2240)
    const p = plan(hitFacts(late, late, 'p1', 'strike', true));
    const { clock, c } = run(p);
    const finalId = p.beats.filter((b) => b.kind === 'contact').pop()?.id as string;
    const log: Array<[string, number]> = [];
    c.on(finalId, () => log.push(['final', clock.t]));
    c.after(finalId, CHO.KO_ZOOM_HOLD_MS, () => log.push(['release', clock.t]), p.windowMs - 40);
    c.videoSample(play('p1', 0));
    clock.advanceTo(10_000);
    expect(log).toEqual([
      ['final', 1900],
      ['release', p.windowMs - 40],
    ]);
    expect(p.windowMs - 40).toBe(2360);
    // control: the same hold uncapped would end at 2700, past the window (the phase reset's snap)
    expect(1900 + CHO.KO_ZOOM_HOLD_MS).toBeGreaterThan(p.windowMs);
  });

  it('a negative cap is refused (fail-closed registration)', () => {
    const { c } = run(thornThrow());
    expect(() => c.after('contact-0', 10, () => {}, -1)).toThrow(RangeError);
  });
});

describe('exchangeConductor: clip-clash contact refinement at min(T - 180, earliest whoosh - 120) (WI-5b fix rounds 3-5)', () => {
  const garg = fighter('gargoyle-spear'); // attack_strike #0: c0r 541.5 (see the clip clash case above)
  /** Both sides resolve by a playing frame BEFORE the 150 ms anchor deadline (p1 anchored at 40, p2 at 100 -> unclamped clash at
   *  641.5); then p2 shows `n` more playing frames before its contact frame whose implied anchor is `impliedP2`. */
  function clashRefineRun(impliedP2: number, n = 3, extra?: (c: ExchangeConductor, clock: FakeClock) => void) {
    const p = plan(clashFacts(garg, garg, 'strike'));
    expect(p.path).toBe('clipClash');
    const { clock, c, rec } = run(p);
    extra?.(c, clock);
    clock.advanceTo(60);
    c.videoSample(play('p1', 40));
    clock.advanceTo(120);
    c.videoSample(play('p2', 100));
    expect(c.isResolved).toBe(true);
    expect(c.bindingTime('clash')).toBe(641.5);
    for (let k = 1; k <= n; k += 1) {
      const mediaMs = 100 * k; // 100, 200, 300 ms of clip: all before p2's first contact (1083 ms of clip)
      const presented = impliedP2 + mediaMs / 2;
      clock.advanceTo(presented);
      c.videoSample(sample('p2', presented, mediaMs));
    }
    clock.advanceTo(5000);
    return { c, rec };
  }

  it('p2\'s playing frames imply an anchor 20 ms later than its first frame: at 401.5 (swing-p1 521.5 - WHOOSH_REFINE_LEAD_MS, earlier than clash 641.5 - 180) the clash moves 641.5 -> 661.5 AND p2\'s whoosh 581.5 -> 601.5, one group, for BOTH consumers (refine record +20)', () => {
    const { c, rec } = clashRefineRun(120);
    expect(c.reanchors.filter((r) => r.kind === 'refine')).toEqual([{ atPerf: 401.5, kind: 'refine', correctionMs: 20, accepted: true }]);
    expect(rec.moves).toEqual([
      { id: 'clash', at: 401.5, from: 641.5, to: 661.5 },
      { id: 'swing-p2', at: 401.5, from: 581.5, to: 601.5 }, // WI-5b-R5: the whoosh follows its side's refined anchor (A5)
    ]);
    expect(rec.fireOf('clash')).toMatchObject({ at: 661.5, clamped: false });
    expect(rec.fireOf('swing-p2').at).toBe(601.5);
    expect(rec.fireOf('swing-p1').at).toBe(521.5); // p1 has one frame (< REFINE_MIN_FRAMES): its anchor, and so its whoosh, stay
    expectUnison(rec);
  });

  it('REFINE_MIN_FRAMES (WI-5b-R4): p2 with only TWO playing frames (its first and one more, median +10) keeps its resolved anchor: no refinement', () => {
    const { c, rec } = clashRefineRun(120, 1); // [100, 120] -> median 110 would move the clash +10
    expect(c.reanchors.filter((r) => r.kind === 'refine')).toEqual([]);
    expect(rec.fireOf('clash').at).toBe(641.5);
    expectUnison(rec);
  });

  it('control: frames implying +5 ms (under the 8 ms re-commit minimum) record no refinement and the clash fires at 641.5', () => {
    const { c, rec } = clashRefineRun(105);
    expect(c.reanchors.filter((r) => r.kind === 'refine')).toEqual([]);
    expect(rec.moves).toEqual([]);
    expect(rec.fireOf('clash').at).toBe(641.5);
    expectUnison(rec);
  });

  it('control: an EARLIER median (-12 ms) moves the clash earlier too, and a refinement outside the acceptance window (-60) is recorded as rejected', () => {
    const early = clashRefineRun(88);
    expect(early.c.reanchors.filter((r) => r.kind === 'refine')).toEqual([{ atPerf: 401.5, kind: 'refine', correctionMs: -12, accepted: true }]);
    expect(early.rec.fireOf('clash').at).toBe(629.5);
    expectUnison(early.rec);
    const far = clashRefineRun(40); // median [100, 40, 40, 40] = 40: the meet moves -60, outside the [-40, +250] window (at T - 180 a +300 run has too few frames)
    expect(far.c.reanchors.filter((r) => r.kind === 'refine')).toEqual([{ atPerf: 401.5, kind: 'refine', correctionMs: -60, accepted: false }]);
    expect(far.rec.fireOf('clash').at).toBe(641.5);
    expectUnison(far.rec);
  });

  it('WHOOSH LEAD (WI-5b-R5): the refinement runs at the EARLIEST of clash - 180 and every unfired whoosh - 120; a whoosh time already past is skipped', () => {
    expect(WHOOSH_REFINE_LEAD_MS).toBe(ANCHOR_REFINE_LEAD_MS - WHOOSH_LEAD_MS);
    const { c, rec } = clashRefineRun(120);
    expect(c.reanchors.filter((r) => r.kind === 'refine').map((r) => r.atPerf)).toEqual([521.5 - WHOOSH_REFINE_LEAD_MS]); // 401.5 < 641.5 - 180
    expect(rec.fireOf('swing-p2').at).toBe(601.5);
  });

  it('WHOOSH LEAD: too few frames on EVERY side at the early time -> re-armed ONCE at clash - 180, where the frames that came since refine it', () => {
    const p = plan(clashFacts(garg, garg, 'strike'));
    const { clock, c, rec } = run(p);
    clock.advanceTo(60);
    c.videoSample(play('p1', 40));
    clock.advanceTo(120);
    c.videoSample(play('p2', 100));
    clock.advanceTo(401.5); // the early time: p2 has one frame, p1 one frame
    expect(c.reanchors.filter((r) => r.kind === 'refine')).toEqual([]);
    for (let k = 1; k <= 3; k += 1) {
      const presented = 410 + 10 * k; // three more p2 frames after the early time, all implying anchor 120
      clock.advanceTo(presented);
      c.videoSample(sample('p2', presented, (presented - 120) * 2));
    }
    clock.advanceTo(5000);
    expect(c.reanchors.filter((r) => r.kind === 'refine')).toEqual([{ atPerf: 461.5, kind: 'refine', correctionMs: 20, accepted: true }]);
    expect(rec.fireOf('clash').at).toBe(661.5);
    expectUnison(rec);
  });

  it('control (WHOOSH LEAD): with the early time and clash - 180 both in the past at arming, nothing is armed (no refinement, no throw)', () => {
    const p = plan(clashFacts(garg, garg, 'strike'));
    const { clock, c, rec } = run(p);
    clock.advanceTo(470); // past 401.5 and 461.5 before either side resolves
    c.videoSample(play('p1', 40 + 430));
    c.videoSample(play('p2', 100 + 370));
    clock.advanceTo(5000);
    expect(c.reanchors.filter((r) => r.kind === 'refine')).toEqual([]);
    expectUnison(rec);
  });

  // WI-5c verifier finding 2: the lead-silence branch of the CLASH refinement (a bound clash whose refined meet the audio refuses to follow
  // although its picture is now more than LEAD_SILENCE_MS later) had no test; the mutant `if (false)` survived 155 tests.
  describe('the lead silence of the clash refinement (WI-5c ruling 1)', () => {
    /** An audio consumer that refuses every move of an UNSILENCED beat it has not started (a placement it cannot make); a silenced beat never objects. */
    const refusingAudio = (c: ExchangeConductor, clock: FakeClock) => latencyAudio(c, clock, { refuse: true });

    it('the p2 anchor is 60 ms later (> LEAD_SILENCE_MS) and the audio refuses the group: the CLASH is SILENCED (cue cut, recorded as a lead) and its fx FOLLOW the picture to 701.5; the whoosh the audio refused keeps its time', () => {
      let audio: ReturnType<typeof latencyAudio> | null = null;
      const { c, rec } = clashRefineRun(160, 3, (cc, clock) => {
        audio = refusingAudio(cc, clock);
      });
      expect(c.reanchors.filter((r) => r.kind === 'refine')).toEqual([{ atPerf: 401.5, kind: 'refine', correctionMs: 60, accepted: true }]);
      expect(c.beatSilent('clash')).toBe(true);
      expect(c.leads).toEqual([{ beatId: 'clash', atPerf: 401.5, started: false }]);
      const heard = (audio as unknown as ReturnType<typeof latencyAudio>).heard();
      expect(heard.has('clash')).toBe(false); // the cue was cancelled before its source started: nothing sounds early
      expect(heard.get('swing-p2')).toBe(581.5); // the refused whoosh stays at its bound time, and sounds
      expect(rec.moves).toEqual([{ id: 'clash', at: 401.5, from: 641.5, to: 701.5 }]); // the fx follow the picture (only the clash moved)
      expect(rec.fireOf('clash')).toMatchObject({ at: 701.5 });
      expect(c.vetoes.map((v) => v.beatId)).toEqual(['clash', 'swing-p2']); // the refusal itself is still on record
      expectUnison(rec);
    });

    it('boundary: a picture exactly LEAD_SILENCE_MS later (+40) is NOT silenced (strictly greater), +41 is', () => {
      const run40 = clashRefineRun(140, 3, refusingAudio);
      expect(run40.c.beatSilent('clash')).toBe(false);
      expect(run40.c.leads).toEqual([]);
      expect(run40.rec.fireOf('clash').at).toBe(641.5); // refused and kept: on its bound time
      const run41 = clashRefineRun(141, 3, refusingAudio);
      expect(run41.c.beatSilent('clash')).toBe(true);
      expect(run41.c.leads.map((l) => l.beatId)).toEqual(['clash']);
      expect(run41.rec.fireOf('clash').at).toBe(682.5);
    });

    it('control: when the audio can follow (no refusal) the clash MOVES with its sound: nothing is silenced', () => {
      const { c, rec } = clashRefineRun(160);
      expect(c.beatSilent('clash')).toBe(false);
      expect(c.leads).toEqual([]);
      expect(rec.fireOf('clash').at).toBe(701.5);
    });
  });

  it('a consumer veto keeps the clash AND its whoosh at their bound times (one group, one record per member)', () => {
    const { c, rec } = clashRefineRun(120, 3, (cc) => cc.addConsumer({ canMove: () => false }));
    expect(c.vetoes).toEqual([
      { beatId: 'clash', atPerf: 401.5, fromPerf: 641.5, toPerf: 661.5, reason: 'refused' },
      { beatId: 'swing-p2', atPerf: 401.5, fromPerf: 581.5, toPerf: 601.5, reason: 'refused' },
    ]);
    expect(rec.fireOf('swing-p2').at).toBe(581.5);
    expect(rec.moves).toEqual([]);
    expect(rec.fireOf('clash').at).toBe(641.5);
    expectUnison(rec);
  });
});

describe('exchangeConductor: a consumer VETO keeps the beat (WI-5b fix round)', () => {
  it('canMove = false: case (a) re-anchor (+40) is refused, every consumer keeps 1204, the veto is recorded; a throwing canMove does not object', () => {
    const { clock, c, rec } = run(thornThrow());
    c.addConsumer({ canMove: () => false });
    c.videoSample(play('p1', 0));
    clock.advanceTo(1150);
    c.videoSample(sample('p1', 1150, 2208 - (1244 - 1150) * 2));
    clock.advanceTo(5000);
    expect(c.vetoes).toEqual([{ beatId: 'contact-1', atPerf: 1150, fromPerf: 1204, toPerf: 1244, reason: 'refused' }]);
    expect(rec.moves).toEqual([]);
    expect(rec.fireOf('contact-1').at).toBe(1204);
    expectUnison(rec);
    // control: a consumer that THROWS in canMove does not object (the move happens, the error is captured)
    const t = run(thornThrow());
    t.c.addConsumer({
      canMove: () => {
        throw new Error('audio exploded');
      },
    });
    t.c.videoSample(play('p1', 0));
    t.clock.advanceTo(1150);
    t.c.videoSample(sample('p1', 1150, 2208 - (1244 - 1150) * 2));
    t.clock.advanceTo(5000);
    expect(t.c.vetoes).toEqual([]);
    expect(t.rec.fireOf('contact-1').at).toBe(1244);
    expect(t.c.errors.length).toBeGreaterThan(0);
    expectUnison(t.rec);
  });
});

describe('exchangeConductor: the move is checked BEFORE anything moves and executed as a unit (WI-5b-R4)', () => {
  it('a consumer that CANNOT follow (onBeatMoved -> false) puts the beat back for every consumer already told, the visual stays at 1204, and the veto is recorded as failed', () => {
    const { clock, c, rec } = run(thornThrow()); // `rec` is told first (registered first)
    const told: Array<[string, number, number]> = [];
    c.addConsumer({
      onBeatMoved: (b, prev) => {
        told.push([b.id, prev, b.perf]);
        return false; // e.g. the audio clock crossed a start between the veto round and the move
      },
    });
    c.videoSample(play('p1', 0));
    clock.advanceTo(1150);
    c.videoSample(sample('p1', 1150, 2208 - (1244 - 1150) * 2)); // predicts contact 1 at 1244 (+40)
    clock.advanceTo(5000);
    expect(told).toEqual([['contact-1', 1204, 1244]]); // the refusing consumer was asked once...
    expect(rec.moves).toEqual([
      { id: 'contact-1', at: 1150, from: 1204, to: 1244 }, // ...the consumer told before it moved...
      { id: 'contact-1', at: 1150, from: 1244, to: 1204 }, // ...and was told the reverse move at once
    ]);
    expect(c.vetoes).toEqual([{ beatId: 'contact-1', atPerf: 1150, fromPerf: 1204, toPerf: 1244, reason: 'failed' }]);
    expect(c.moves).toEqual([]);
    expect(c.bindingTime('contact-1')).toBe(1204);
    expect(rec.fireOf('contact-1').at).toBe(1204); // SIGHT stayed with the time every consumer holds
    expectUnison(rec);
  });

  it('control: the same move with every consumer following lands at 1244 for all of them and is recorded in `moves` with its cause', () => {
    const { clock, c, rec } = run(thornThrow());
    c.addConsumer({ onBeatMoved: () => true });
    c.videoSample(play('p1', 0));
    clock.advanceTo(1150);
    c.videoSample(sample('p1', 1150, 2208 - (1244 - 1150) * 2));
    clock.advanceTo(5000);
    expect(c.vetoes).toEqual([]);
    expect(c.moves).toEqual([{ beatId: 'contact-1', atPerf: 1150, fromPerf: 1204, toPerf: 1244, cause: 'hitstop' }]);
    expect(rec.fireOf('contact-1').at).toBe(1244);
    expectUnison(rec);
  });

  it('the veto round runs before ANY consumer is told: a refusal in canMove means no onBeatMoved at all (nothing to undo)', () => {
    const { clock, c, rec } = run(thornThrow());
    const order: string[] = [];
    c.addConsumer({ canMove: () => (order.push('canMove'), false), onBeatMoved: () => void order.push('onBeatMoved') });
    c.videoSample(play('p1', 0));
    clock.advanceTo(1150);
    c.videoSample(sample('p1', 1150, 2208 - (1244 - 1150) * 2));
    clock.advanceTo(5000);
    expect(order).toEqual(['canMove']);
    expect(rec.moves).toEqual([]);
    expect(c.vetoes.map((v) => v.reason)).toEqual(['refused']);
    expectUnison(rec);
  });
});

describe('exchangeConductor: contact i >= 1 refinement from the post-resume frames (WI-5b-R4)', () => {
  /** A synth take [1000, 3400] clip ms: contact 0 at 500 (freeze [500, 600]), the first post-resume frame (610, media 1020) re-anchors
   *  contact 1 to 610 + (3400 - 1020) / 2 = 1800 and binds it; `later` frames follow before the refinement at 1800 - 180 = 1620. */
  function segmentRun(later: Array<[presented: number, mediaMs: number]>, stallAfter = false) {
    const r = run(plan(hitFacts(synth([1000, 3400]), thorn, 'p1', 'strike', false)));
    r.c.videoSample(play('p1', 0));
    r.clock.advanceTo(495);
    r.c.videoSample(frameAt('p1', 500, 1000));
    r.clock.advanceTo(610);
    r.c.videoSample(frameAt('p1', 610, 1020)); // implies 100: contact 1 at 1800
    expect(r.c.bindingTime('contact-1')).toBeCloseTo(1800, 6);
    for (const [p, m] of later) {
      r.clock.advanceTo(p);
      r.c.videoSample(sample('p1', p, m));
    }
    if (stallAfter) r.c.videoWaiting('p1');
    r.clock.advanceTo(5000);
    return r;
  }

  it('two later frames implying a clock 14 ms later: at 1620 the median [100, 114, 114] moves contact 1 1800 -> 1814 for every consumer (refine record +14)', () => {
    const { c, rec } = segmentRun([[664, 1100], [714, 1200]]); // both imply 114
    expect(c.reanchors.filter((r) => r.kind === 'refine')).toEqual([{ atPerf: 1620, kind: 'refine', correctionMs: 14, accepted: true }]);
    expect(c.moves).toEqual([{ beatId: 'contact-1', atPerf: 1620, fromPerf: 1800, toPerf: 1814, cause: 'refine' }]);
    expect(rec.fireOf('contact-1').at).toBeCloseTo(1814, 6);
    expectUnison(rec);
  });

  it('controls: fewer than REFINE_MIN_FRAMES post-resume frames, consistent frames (< 8 ms), a frame from BEFORE the previous contact, and a stalled video change nothing', () => {
    const few = segmentRun([[679, 1100]]); // [100, 129]: median 114.5 would move contact 1 by +14.5, but two frames are not three
    expect(few.c.reanchors.filter((r) => r.kind === 'refine')).toEqual([]);
    expect(few.rec.fireOf('contact-1').at).toBeCloseTo(1800, 6);
    const calm = segmentRun([[655, 1100], [705, 1200]]); // imply 105 and 105: median 105, +5
    expect(calm.c.reanchors.filter((r) => r.kind === 'refine')).toEqual([]);
    const stale = segmentRun([[664, 900], [714, 950]]); // media before contact 0's frame (1000): not this segment's clock
    expect(stale.c.reanchors.filter((r) => r.kind === 'refine')).toEqual([]);
    const stalled = segmentRun([[664, 1100], [714, 1200]], true); // the same frames that refine above, then a counted `waiting`
    expect(stalled.c.reanchors.filter((x) => x.kind === 'refine')).toEqual([]);
    expect(stalled.rec.fireOf('contact-1').at).toBeCloseTo(1800, 6);
  });
});

describe('exchangeConductor: a contact-0 refinement moves its PRE-CONTACT beats in the same atomic group (WI-5b-R5 ruling 1)', () => {
  /** thorn block take 0: exert 750, parry 910, contact 0 at 1000 (clip 2000). Two frames implying anchor +20 arrive before the refinement
   *  at 1000 - 180 = 820: median of [0, 20, 20] = 20. */
  const thornBlock = (): ExchangePlan => plan(hitFacts(thorn, thorn, 'p1', 'block', false));
  const plus20 = (r: ReturnType<typeof run>): void => {
    r.c.videoSample(play('p1', 0));
    r.clock.advanceTo(220);
    r.c.videoSample(sample('p1', 220, 400));
    r.clock.advanceTo(320);
    r.c.videoSample(sample('p1', 320, 600));
  };

  it('parry (T - 90) and contact 0 move TOGETHER by the refinement delta (+20); the exert has fired; one record per moved beat', () => {
    const r = run(thornBlock());
    plus20(r);
    r.clock.advanceTo(5000);
    expect(r.c.moves.map((m) => [m.beatId, m.atPerf, m.fromPerf, m.toPerf])).toEqual([
      ['contact-0', 820, 1000, 1020],
      ['parry', 820, 910, 930],
    ]);
    expect(r.rec.fireOf('parry').at).toBe(930); // the parry is NOT left stale inside the 25 ms guard (round 4: -72.3 ms)
    expect(r.rec.fireOf('contact-0').at).toBe(1020);
    expect(r.c.vetoes).toEqual([]);
    expectUnison(r.rec);
  });

  it('swing (T - 60) follows contact 0 on a throw: both +14 at 778.5', () => {
    const r = run(thornThrow());
    r.c.videoSample(play('p1', 0));
    r.clock.advanceTo(100);
    r.c.videoSample(sample('p1', 114, 200)); // implies 14
    r.c.videoSample(sample('p1', 164, 300)); // implies 14
    r.clock.advanceTo(5000);
    expect(r.c.moves.map((m) => [m.beatId, m.toPerf - m.fromPerf])).toEqual([
      ['contact-0', 14],
      ['swing', 14],
    ]);
    expect(r.rec.fireOf('swing').at).toBe(912.5);
    expectUnison(r.rec);
  });

  it('MOVE CONTEXT: every member is asked and told with contact 0 at its MOVED time (972.5), and a reverse move tells contact 0 at its time BEFORE (958.5)', () => {
    const r = run(thornThrow());
    const asked: Array<[string, number | null | undefined]> = [];
    const told: Array<[string, number, number | null | undefined]> = [];
    r.c.addConsumer({
      canMove: (b, _n, ctx) => {
        asked.push([b.id, ctx?.contact0Perf]);
        return true;
      },
      onBeatMoved: (b, _p, ctx) => {
        told.push([b.id, b.perf, ctx?.contact0Perf]);
        return b.id !== 'swing' || b.perf !== 912.5; // the swing cannot follow -> the group reverses
      },
    });
    r.c.videoSample(play('p1', 0));
    r.clock.advanceTo(100);
    r.c.videoSample(sample('p1', 114, 200)); // implies 14
    r.c.videoSample(sample('p1', 164, 300)); // implies 14
    r.clock.advanceTo(5000);
    expect(asked).toEqual([
      ['contact-0', 972.5],
      ['swing', 972.5],
    ]);
    expect(told).toEqual([
      ['contact-0', 972.5, 972.5],
      ['swing', 912.5, 972.5],
      ['contact-0', 958.5, 958.5], // the reverse: contact 0 back, with contact 0's original time as the reference
    ]);
    expect(r.c.moves).toEqual([]);
    expect(r.c.vetoes.map((v) => [v.beatId, v.reason])).toEqual([
      ['contact-0', 'failed'],
      ['swing', 'failed'],
    ]);
    expect(r.c.revertFailures).toBe(0);
  });

  it('a consumer that refuses ONLY the swing (its whoosh is already playing) keeps the WHOLE group: contact 0 does not move without it, every member is recorded', () => {
    const r = run(thornThrow());
    r.c.addConsumer({ canMove: (b) => b.id !== 'swing' });
    r.c.videoSample(play('p1', 0));
    r.clock.advanceTo(100);
    r.c.videoSample(sample('p1', 114, 200));
    r.c.videoSample(sample('p1', 164, 300));
    r.clock.advanceTo(5000);
    expect(r.c.moves).toEqual([]);
    expect(r.c.vetoes.map((v) => [v.beatId, v.fromPerf, v.toPerf, v.reason])).toEqual([
      ['contact-0', 958.5, 972.5, 'refused'],
      ['swing', 898.5, 912.5, 'refused'],
    ]);
    expect([r.rec.fireOf('swing').at, r.rec.fireOf('contact-0').at]).toEqual([898.5, 958.5]);
    expectUnison(r.rec);
  });

  it('a member inside the 25 ms guard (the parry, an EARLY refinement at 890) keeps the whole group: recorded as a GUARD veto, never a silent stale beat', () => {
    const r = run(thornBlock());
    r.c.videoSample(play('p1', 0)); // anchor 0: parry 910, contact 0 1000 (the T - 180 refinement at 820 finds 1 frame: skipped)
    r.clock.advanceTo(880);
    r.c.videoSample(sample('p1', 880, 1680)); // implies 40
    r.clock.advanceTo(890);
    r.c.videoSample(sample('p1', 890, 1700)); // implies 40: the 3rd playing frame -> early refinement, median 40 -> +40
    r.clock.advanceTo(5000);
    expect(r.c.reanchors[0]).toMatchObject({ kind: 'refine', accepted: true, correctionMs: 40 });
    expect(r.c.vetoes.map((v) => [v.beatId, v.reason])).toEqual([
      ['contact-0', 'guard'],
      ['parry', 'guard'],
    ]);
    expect([r.rec.fireOf('parry').at, r.rec.fireOf('contact-0').at]).toEqual([910, 1000]);
    expect(r.c.moves).toEqual([]);
    expectUnison(r.rec);
  });

  it('a failed execution half-way (the parry cannot follow) puts contact 0 back too; a reverse the consumer cannot follow either is COUNTED (revertFailures)', () => {
    const r = run(thornBlock());
    r.c.addConsumer({
      onBeatMoved: (b, prev) => {
        if (b.id === 'parry') return false; // cannot follow the parry's move
        if (b.id === 'contact-0' && prev === 1020) return false; // ...nor the reverse of contact 0's move
        return true;
      },
    });
    plus20(r);
    r.clock.advanceTo(5000);
    expect(r.c.vetoes.map((v) => [v.beatId, v.reason])).toEqual([
      ['contact-0', 'failed'],
      ['parry', 'failed'],
    ]);
    expect(r.c.revertFailures).toBe(1);
    expect([r.rec.fireOf('parry').at, r.rec.fireOf('contact-0').at]).toEqual([910, 1000]);
    expect(r.c.moves).toEqual([]);
    expectUnison(r.rec);
    // control: the same group with a consumer that follows everything moves and counts nothing
    const ok = run(thornBlock());
    ok.c.addConsumer({ onBeatMoved: () => true });
    plus20(ok);
    ok.clock.advanceTo(5000);
    expect(ok.c.revertFailures).toBe(0);
    expect(ok.c.moves).toHaveLength(2);
  });
});

describe('exchangeConductor: the EARLY large-correction refinement (WI-5b-R5)', () => {
  it('a start-up hiccup (two frames after the first imply +40): on the 3rd playing frame contact 0 AND its swing move +40 at once, long before any pre-contact sound', () => {
    const r = run(thornThrow());
    r.c.videoSample(play('p1', 0)); // the hiccup frame: anchor 0
    r.clock.advanceTo(140);
    r.c.videoSample(sample('p1', 140, 200)); // implies 40
    expect(r.c.moves).toEqual([]); // two frames: not yet
    r.clock.advanceTo(190);
    r.c.videoSample(sample('p1', 190, 300)); // implies 40: median [0, 40, 40] = 40 -> +40 >= EARLY_REFINE_MIN_MS
    expect(r.c.moves.map((m) => [m.beatId, m.atPerf, m.toPerf - m.fromPerf])).toEqual([
      ['contact-0', 190, 40],
      ['exert', 190, 40], // the exert (708.5) has not fired yet either: it follows too
      ['swing', 190, 40],
    ]);
    expect(r.c.reanchors.filter((x) => x.kind === 'refine')).toEqual([{ atPerf: 190, kind: 'refine', correctionMs: 40, accepted: true }]);
    r.clock.advanceTo(5000);
    expect([r.rec.fireOf('swing').at, r.rec.fireOf('contact-0').at]).toEqual([938.5, 998.5]);
    expectUnison(r.rec);
    expect([EARLY_REFINE_FRAMES, EARLY_REFINE_MIN_MS]).toEqual([3, 30]);
  });

  it('controls: +25 (under 30) does not refine early (the T - 180 refinement handles it), and the early refinement runs at most once', () => {
    const small = run(thornThrow());
    small.c.videoSample(play('p1', 0));
    small.clock.advanceTo(125);
    small.c.videoSample(sample('p1', 125, 200)); // implies 25
    small.clock.advanceTo(175);
    small.c.videoSample(sample('p1', 175, 300)); // implies 25
    expect(small.c.moves).toEqual([]);
    small.clock.advanceTo(5000);
    expect(small.c.reanchors.filter((x) => x.kind === 'refine').map((x) => [x.kind, x.atPerf, x.correctionMs])).toEqual([['refine', 778.5, 25]]); // at T - 180
    const once = run(thornThrow());
    once.c.videoSample(play('p1', 0));
    once.clock.advanceTo(140);
    once.c.videoSample(sample('p1', 140, 200)); // implies 40
    once.clock.advanceTo(190);
    once.c.videoSample(sample('p1', 190, 300)); // early: +40
    // four more frames implying 100: the median of all seven frames is 100 (+60 over the moved contact): an early refinement that ran
    // again would move it now; it runs once, and the next refinement is the T - 180 one (at 998.5 - 180 = 818.5)
    for (const [at, media] of [[300, 400], [350, 500], [400, 600], [450, 700]] as const) {
      once.clock.advanceTo(at);
      once.c.videoSample(sample('p1', at, media));
    }
    expect(once.c.reanchors.filter((x) => x.kind === 'refine' && x.atPerf < 800)).toEqual([{ atPerf: 190, kind: 'refine', correctionMs: 40, accepted: true }]);
  });
});

describe('exchangeConductor: a pre-contact beat whose sound is already playing (canMove: sounding) (WI-5b-R5)', () => {
  const refine14 = (canMove: (b: { id: string }) => boolean | 'sounding') => {
    const r = run(thornThrow());
    r.c.addConsumer({ canMove });
    r.c.videoSample(play('p1', 0));
    r.clock.advanceTo(100);
    r.c.videoSample(sample('p1', 114, 200));
    r.c.videoSample(sample('p1', 164, 300));
    r.clock.advanceTo(5000);
    return r;
  };

  it('the SWING is sounding: it keeps its time (recorded as a sounding veto), contact 0 moves +14 without it; each beat fires with its own sound', () => {
    const r = refine14((b) => (b.id === 'swing' ? 'sounding' : true));
    expect(r.c.vetoes.map((v) => [v.beatId, v.reason])).toEqual([['swing', 'sounding']]);
    expect(r.c.moves.map((m) => [m.beatId, m.toPerf - m.fromPerf])).toEqual([['contact-0', 14]]);
    expect([r.rec.fireOf('swing').at, r.rec.fireOf('contact-0').at]).toEqual([898.5, 972.5]);
    expectUnison(r.rec);
  });

  it('CONTACT 0 itself sounding holds the whole group (refused, every member recorded); a plain refusal of the swing does too', () => {
    const c0 = refine14((b) => (b.id === 'contact-0' ? 'sounding' : true));
    expect(c0.c.vetoes.map((v) => [v.beatId, v.reason])).toEqual([
      ['contact-0', 'refused'],
      ['swing', 'refused'],
    ]);
    expect(c0.c.moves).toEqual([]);
    const sw = refine14((b) => b.id !== 'swing');
    expect(sw.c.vetoes.map((v) => [v.beatId, v.reason])).toEqual([
      ['contact-0', 'refused'],
      ['swing', 'refused'],
    ]);
    expectUnison(sw.rec);
  });
});

// ---- WI-5b-R6 ruling 2: sound never fires ahead of the picture. The nominal-anchor fallback of a CLIP clock is replaced by a HOLD
// (see ANCHOR_HOLD_CAP_MS). THE FIXTURE is exchange 1005 of round 5: gargoyle-spear `special` take 1 on a KO (attacker p2, c0r 625),
// whose clip presented its first frame at +1440 ms; round 5 fired its contact (sight and sound) at 638, 1.4 s ahead of the picture.
describe('exchangeConductor: a clip that presents no frame by its deadline is HELD, never run nominally (WI-5b-R6)', () => {
  const garg = fighter('gargoyle-spear');
  const ex1005 = (): ExchangePlan => {
    const p = plan(hitFacts(thorn, garg, 'p2', 'block', true), { p1: 0, p2: 1 });
    expect([p.path, p.attacker, p.attackerState, p.attackerTake, p.windowMs, p.hitstopMs, p.firstContactMs.p2]).toEqual(['clipHit', 'p2', 'special', 1, 2400, 120, 625]);
    return p;
  };
  /** The picture of every contact of a clip whose clip time 0 is shown at `anchor` (contact i: anchor + its nominal offset). */
  const pictureOf = (p: ExchangePlan, anchor: number, id: string): number => anchor + (p.beats.find((b) => b.id === id)?.nominalMs ?? NaN);

  it('THE FIXTURE (first frame at +1440): nothing binds or fires before the frame; every beat binds on it, and no beat fires ahead of its picture', () => {
    const p = ex1005();
    const { clock, c, rec } = run(p);
    clock.advanceTo(150);
    expect(c.holds).toEqual([{ clock: 'p2', startPerf: 150, endPerf: null, expired: false }]);
    expect(c.holdExpiry('p2')).toBe(2400 - 120 - 40 - 625); // 1615: a frame up to here still puts contact 0 on its picture
    clock.advanceTo(1440);
    c.videoSample(sample('p2', 1440, 0)); // the seek frame: not the playing clock
    expect(rec.commits).toEqual([]);
    expect(rec.fires).toEqual([]);
    clock.advanceTo(1460);
    c.videoSample(play('p2', 1440)); // the first PLAYING frame: clip time 0 shown at 1440
    expect(c.anchorMode('p2')).toBe('video');
    expect(c.heldMs).toBe(1460 - 150);
    expect(rec.commits.every((x) => x.at >= 1460)).toBe(true);
    clock.advanceTo(5000);
    expect(c.silent).toBe(false);
    expect(c.heldExpired).toBe(0);
    for (const b of p.beats.filter((x) => x.kind === 'contact')) {
      expect(rec.fireOf(b.id).at, b.id).toBe(pictureOf(p, 1440, b.id)); // ON its picture: 2065 for contact 0 (round 5: 638)
      expect(rec.fireOf(b.id).clamped).toBe(false);
    }
    expect(rec.fireOf('contact-0').at).toBe(2065);
    expect(Math.min(...rec.fires.map((f) => f.at))).toBeGreaterThanOrEqual(1440); // nothing at all before the picture exists
    expectUnison(rec);
  });

  it('a first frame AFTER the hold expiry (1700 > 1615): the exchange already expired -> SILENT, fx on the expiry anchor (contact 0 at the window latest 2240), the late frame moves nothing', () => {
    const p = ex1005();
    const { clock, c, rec } = run(p);
    clock.advanceTo(1615);
    expect(c.anchorMode('p2')).toBe('expired');
    expect(c.silent).toBe(true);
    expect(c.heldExpired).toBe(p.beats.length);
    clock.advanceTo(1720);
    c.videoSample(play('p2', 1700));
    clock.advanceTo(5000);
    expect(c.anchorMode('p2')).toBe('expired');
    expect(rec.fireOf('contact-0')).toMatchObject({ at: 2240, clamped: false });
    expect(c.moves).toEqual([]);
    expect(c.reanchors.filter((r) => r.accepted)).toEqual([]);
    expectUnison(rec);
  });

  it('control: a first frame inside the deadline is the ordinary path (no hold, nothing recorded)', () => {
    const p = ex1005();
    const { clock, c, rec } = run(p);
    clock.advanceTo(40);
    c.videoSample(play('p2', 20));
    clock.advanceTo(5000);
    expect(c.holds).toEqual([]);
    expect(c.heldMs).toBeNull();
    expect(c.silent).toBe(false);
    expect(rec.fireOf('contact-0').at).toBe(20 + 625);
    expectUnison(rec);
  });

  it('clip clash: a side with no frame is held; the clash binds when BOTH sides have presented (here p2 at +900): clash = max(anchor_k + c0r_k), nothing before', () => {
    const p = plan(clashFacts(garg, garg, 'strike'));
    const { clock, c, rec } = run(p);
    clock.advanceTo(60);
    c.videoSample(play('p1', 40));
    clock.advanceTo(400);
    expect(c.holds.map((h) => [h.clock, h.endPerf])).toEqual([['p2', null]]);
    expect(rec.commits).toEqual([]);
    clock.advanceTo(160);
    expect(c.holdExpiry('p2')).toBe(1800 - CHO.CLASH_CLIP_FREEZE_MS - CHO.RETURN_MS - 40 - 541.5); // 738.5
    clock.advanceTo(620);
    c.videoSample(play('p2', 600));
    clock.advanceTo(5000);
    expect(c.anchorMode('p2')).toBe('video');
    expect(rec.fireOf('clash')).toMatchObject({ at: 600 + 541.5, clamped: false }); // 1141.5 <= the window latest 1280
    expect(Math.min(...rec.fires.map((f) => f.at))).toBeGreaterThanOrEqual(600);
    expectUnison(rec);
  });

  it('a take whose first contact lies BEYOND the window (sora-yari, clamped whatever the anchor) is held up to latest - AUDIO_MIN_LEAD_MS, not expired at once: a frame at +400 still sounds its (clamped) clash', () => {
    const sora = fighter('sora-yari');
    const p = plan(clashFacts(sora, garg, 'strike'));
    expect((p.firstContactMs.p1 ?? 0) > 1800 - CHO.CLASH_CLIP_FREEZE_MS - CHO.RETURN_MS - 40).toBe(true);
    const { clock, c, rec } = run(p);
    clock.advanceTo(30);
    c.videoSample(play('p2', 10));
    expect(c.holdExpiry('p1')).toBe(1280 - AUDIO_MIN_LEAD_MS);
    clock.advanceTo(420);
    expect(c.silent).toBe(false);
    c.videoSample(play('p1', 400));
    clock.advanceTo(5000);
    expect(c.silent).toBe(false);
    expect(rec.fireOf('clash')).toMatchObject({ at: 1280, clamped: true }); // the same clamp the frame path always had
    expectUnison(rec);
  });

  it('dispose during a hold: no timer is left, nothing ever binds or fires (the effect teardown at a phase change)', () => {
    const { clock, c, rec } = run(ex1005());
    clock.advanceTo(500);
    expect(c.pendingTimerCount()).toBeGreaterThan(0); // the expiry
    c.dispose();
    expect(c.pendingTimerCount()).toBe(0);
    clock.advanceTo(5000);
    expect(rec.commits).toEqual([]);
    expect(rec.fires).toEqual([]);
  });

  it('control: the STAGE clock (CSS paths) keeps its nominal deadline: there is no clip to wait for', () => {
    const p = plan(hitFacts(NOCLIP, NOCLIP, 'p1', 'strike', false));
    expect(p.path).toBe('cssStrike');
    const { clock, c, rec } = run(p);
    clock.advanceTo(5000);
    expect(c.anchorMode('stage')).toBe('nominal');
    expect(c.holds).toEqual([]);
    expect(c.silent).toBe(false);
    expect(rec.fireOf('contact-0').at).toBe(CHO.LUNGE_MS);
  });
});

// ---- WI-5b-R7 (second opinion MED B): on a clip clash whose own move is < 8 ms, a whoosh that moves >= 8 ms on its own side's refined
// anchor still MOVES (or is VETOED with a record). Round 6 returned before moveGroup and dropped it silently. ----
describe('exchangeConductor: a clash that stays still no longer drops its whoosh move (WI-5b-R7 MED B)', () => {
  const garg = fighter('gargoyle-spear');
  /** garg vs garg: p1 anchor 40, p2 anchor 100 -> clash 641.5 (p2's side dominates), swing-p1 521.5, swing-p2 581.5. p1 then shows three
   *  playing frames implying `impliedP1`: its whoosh moves, the clash (set by p2) does not. Refinement at 521.5 - 120 = 401.5. */
  function p1OnlyRun(impliedP1: number, extra?: (c: ExchangeConductor) => void) {
    const p = plan(clashFacts(garg, garg, 'strike'));
    const r = run(p);
    extra?.(r.c);
    r.clock.advanceTo(60);
    r.c.videoSample(play('p1', 40));
    r.clock.advanceTo(120);
    r.c.videoSample(play('p2', 100));
    for (const at of [150, 200, 250]) {
      r.clock.advanceTo(at);
      r.c.videoSample(sample('p1', at, (at - impliedP1) * 2));
    }
    r.clock.advanceTo(5000);
    return r;
  }

  it('p1 frames imply +15 (median of [40, 55, 55, 55] = 55): the clash stays at 641.5, swing-p1 MOVES 521.5 -> 536.5 (a recorded move), sight with it', () => {
    const r = p1OnlyRun(55);
    expect(r.c.reanchors.filter((x) => x.kind === 'refine')).toEqual([]); // the clash's own correction (0) is under the minimum: no record
    expect(r.c.moves.map((m) => [m.beatId, m.atPerf, m.fromPerf, m.toPerf, m.cause])).toEqual([['swing-p1', 401.5, 521.5, 536.5, 'refine']]);
    expect(r.c.vetoes).toEqual([]);
    expect(r.rec.fireOf('swing-p1').at).toBe(536.5);
    expect(r.rec.fireOf('clash').at).toBe(641.5);
    expectUnison(r.rec);
  });

  it('the other side: a consumer that refuses the whoosh move -> swing-p1 keeps 521.5 and the refusal is RECORDED as a veto (round 6: no mark at all)', () => {
    const r = p1OnlyRun(55, (c) => c.addConsumer({ canMove: (b) => b.id !== 'swing-p1' }));
    expect(r.c.moves).toEqual([]);
    expect(r.c.vetoes.map((v) => [v.beatId, v.fromPerf, v.toPerf, v.reason])).toEqual([['swing-p1', 521.5, 536.5, 'refused']]);
    expect(r.rec.fireOf('swing-p1').at).toBe(521.5);
    expectUnison(r.rec);
  });

  it('control: a whoosh correction under 8 ms on its own (+5) moves nothing and records nothing', () => {
    const r = p1OnlyRun(45);
    expect(r.c.moves).toEqual([]);
    expect(r.c.vetoes).toEqual([]);
    expect(r.rec.fireOf('swing-p1').at).toBe(521.5);
  });
});

// ---- WI-5b-R7 ruling 3 (MED C): after a HOLD, a contact the window CLAMPS can no longer land on its picture: it plays SILENT ----
describe('exchangeConductor: a contact clamped ahead of its picture after a late hold is SILENT (WI-5b-R7 MED C)', () => {
  it('THE RESOLVED-LATE TWIN (thornThrow, first frame at +900 implying anchor 880, just inside the bound 901.5): contact 0 binds on its picture (1838.5) and sounds; contact 1 (raw 2184) is clamped to 1860, 324 ms before its picture -> SILENT, its fx still run', () => {
    const { clock, c, rec } = run(thornThrow());
    clock.advanceTo(900);
    c.videoSample(sample('p1', 900, 40)); // the first playing frame: implied anchor 900 - 20 = 880
    clock.advanceTo(5000);
    expect(c.anchorMode('p1')).toBe('video');
    expect(c.silent).toBe(false);
    expect(rec.fireOf('contact-0')).toMatchObject({ at: 880 + 958.5, clamped: false });
    expect(rec.fireOf('contact-1')).toMatchObject({ at: 1860, clamped: true }); // its picture: 880 + 1204 + 100 = 2184
    expect(c.beatSilent('contact-0')).toBe(false);
    expect(c.beatSilent('contact-1')).toBe(true);
    expect(c.heldExpired).toBe(1); // reported like an expired hold: never on time
    expectUnison(rec);
  });

  it('control: the same clamp WITHOUT a hold (a long take on an on-time anchor) keeps its sound (the pre-existing A2 clamp, judged as clamped)', () => {
    const { clock, c } = run(thornThrow());
    clock.advanceTo(40);
    c.videoSample(play('p1', 700)); // an on-time frame (no hold) whose anchor puts contact 1 past the window
    clock.advanceTo(5000);
    expect(c.holds).toEqual([]);
    expect(c.beatSilent('contact-1')).toBe(false);
    expect(c.heldExpired).toBe(0);
  });

  it('a KO whose silenced final contact is followed by the KO call: the call is silenced too (it would lead the picture with it)', () => {
    const ir37Special = plan(hitFacts(ir37, ir37, 'p1', 'strike', true));
    const { clock, c } = run(ir37Special);
    const late = 2080; // anchor 2080, frame presented 2100 <= the bound 2115: contact 0 (2205) lands on its picture, the final contact (2762.5) is clamped
    clock.advanceTo(late + 20);
    c.videoSample(play('p1', late));
    clock.advanceTo(6000);
    expect(c.silent).toBe(false);
    expect(c.beatSilent('contact-0')).toBe(false);
    const finalId = [...ir37Special.beats].reverse().find((b) => b.kind === 'contact')?.id as string;
    expect(c.beatSilent(finalId)).toBe(true);
    expect(c.beatSilent('koCall')).toBe(true);
  });
});

// ---- WI-5b-R7 (MINOR 4): ANCHOR_HOLD_CAP_MS never binds (0 of 272 live clocks): pinned as a CEILING over every registered take ----
describe('exchangeConductor: the hold bound of EVERY registered take is <= ANCHOR_HOLD_CAP_MS (the cap is a ceiling, WI-5b-R7)', () => {
  it('every clip-hit (each fighter as attacker, each move, KO or not, each take) and every clip clash (each pair, each move): holdBound <= 2240', () => {
    const defs = Object.values(FIGHTERS) as FighterDef[];
    const moves: Move[] = ['strike', 'throw', 'block'];
    let n = 0;
    let max = -Infinity;
    const check = (p: ExchangePlan): void => {
      for (const clock of ['p1', 'p2'] as const) {
        if (p.firstContactMs[clock] == null) continue;
        const b = holdBound(p, clock);
        max = Math.max(max, b);
        expect(b, `${p.path} ${clock}`).toBeLessThanOrEqual(ANCHOR_HOLD_CAP_MS);
        n += 1;
      }
    };
    for (const atk of defs) for (const move of moves) for (const ko of [false, true]) for (let take = 0; take < 4; take += 1) {
      let p: ExchangePlan;
      try {
        p = plan(hitFacts(atk, thorn, 'p1', move, ko), { p1: take, p2: 0 });
      } catch {
        continue; // no such take
      }
      if (p.path === 'clipHit') check(p);
    }
    for (const a of defs) for (const b of defs) for (const move of moves) {
      const p = plan(clashFacts(a, b, move));
      if (p.path === 'clipClash') check(p);
    }
    expect(n).toBeGreaterThan(100); // positive control: the sweep really covered the roster
    expect(max).toBeLessThanOrEqual(ANCHOR_HOLD_CAP_MS);
  });
});

// ---- WI-5b-R8 (verifier MAJOR 1): after a HOLD, a contact bound UNCLAMPED (sound scheduled) that a LATER re-anchor pushes past the A2
// window is SILENCED at that re-anchor (round 7 moved it to `latest` and fired it WITH its sound, 14-84 ms ahead of its picture) ----
describe('exchangeConductor: a bound contact clamped by a later re-anchor after a hold is SILENCED (WI-5b-R8)', () => {
  /** thornThrow, first frame at `firstFrame` (anchor firstFrame - 20, held since 150); contact 0's frame on time; at `reanchorAt` the
   *  post-resume frame puts contact 1's picture `correction` ms later than predicted. Records onBeatSilenced. */
  function scenario(firstFrame: number, reanchorAt: number, correction: number) {
    const r = run(thornThrow());
    const silenced: Array<{ id: string; at: number }> = [];
    r.c.addConsumer({ onBeatSilenced: (b) => void silenced.push({ id: b.id, at: r.clock.t }) });
    const anchor = firstFrame - 20;
    r.clock.advanceTo(firstFrame);
    r.c.videoSample(sample('p1', firstFrame, 40));
    const c0 = anchor + 958.5;
    r.clock.advanceTo(c0 - 5);
    r.c.videoSample(sample('p1', c0 - 5, 1917));
    r.clock.advanceTo(reanchorAt);
    const picture1 = anchor + 1204 + correction;
    r.c.videoSample(sample('p1', reanchorAt, 2208 - (picture1 - reanchorAt) * 2));
    r.clock.advanceTo(5000);
    return { ...r, silenced, picture1 };
  }

  it('THE TWIN THAT FAILED IN ROUND 7: frame +660, contact 1 bound UNCLAMPED at 1844 (committed 1784), re-anchor +30 at 1800 -> its picture is 1874 > latest 1860: SILENCED at 1800 (told to every consumer), its fx still fire at 1860', () => {
    const r = scenario(660, 1800, 30);
    const commit1 = r.rec.commits.find((x) => x.id === 'contact-1');
    expect(commit1).toMatchObject({ at: 1784, perf: 1844, clamped: false }); // bound unclamped first: its sound WAS scheduled
    expect(r.silenced).toEqual([{ id: 'contact-1', at: 1800 }]);
    expect(r.c.beatSilent('contact-1')).toBe(true);
    expect(r.c.beatSilent('contact-0')).toBe(false);
    expect(r.rec.fireOf('contact-1')).toMatchObject({ at: 1860, clamped: true });
    expect(r.c.heldExpired).toBe(1);
    expectUnison(r.rec);
  });

  it('+100 (picture 1944, 84 ms past latest): silenced the same way', () => {
    const r = scenario(660, 1800, 100);
    expect(r.silenced.map((x) => x.id)).toEqual(['contact-1']);
    expect(r.rec.fireOf('contact-1').at).toBe(1860);
  });

  it('twin: the same hold with a re-anchor that stays INSIDE the window (+10: picture 1854 <= 1860) moves contact 1 WITH its sound, nothing silenced', () => {
    const r = scenario(660, 1800, 10);
    expect(r.silenced).toEqual([]);
    expect(r.c.beatSilent('contact-1')).toBe(false);
    expect(r.rec.fireOf('contact-1')).toMatchObject({ at: 1854, clamped: false });
    expect(r.c.heldExpired).toBe(0);
  });

  it('control: NO hold (first frame inside the deadline) is the pre-existing clamp path, out of R7 3: nothing silenced', () => {
    const r = run(thornThrow());
    const silenced: string[] = [];
    r.c.addConsumer({ onBeatSilenced: (b) => void silenced.push(b.id) });
    r.clock.advanceTo(30);
    r.c.videoSample(play('p1', 10));
    expect(r.c.holds).toEqual([]);
    r.clock.advanceTo(5000);
    expect(silenced).toEqual([]);
  });

  it('the CLASH path: p2 held to +600 binds the clash UNCLAMPED (1121.5); its refinement then puts the meet past the window (1301.5 > 1280): the clash is SILENCED, its fx at 1280', () => {
    const garg = fighter('gargoyle-spear');
    const p = plan(clashFacts(garg, garg, 'strike'));
    const r = run(p);
    const silenced: string[] = [];
    r.c.addConsumer({ onBeatSilenced: (b) => void silenced.push(b.id) });
    r.clock.advanceTo(60);
    r.c.videoSample(play('p1', 40));
    r.clock.advanceTo(600);
    r.c.videoSample(play('p2', 580)); // p2 held since 150; the clash binds at max(40, 580) + 541.5
    expect(r.c.bindingTime('clash')).toBe(1121.5);
    for (const at of [800, 850, 900]) {
      r.clock.advanceTo(at);
      r.c.videoSample(sample('p2', at, (at - 760) * 2)); // p2's playing frames imply anchor 760
    }
    r.clock.advanceTo(5000);
    expect(silenced).toEqual(['clash']);
    expect(r.rec.fireOf('clash').at).toBe(1280);
  });

  it('a silenced FINAL contact silences the KO call with it (lich-scythe special KO, one contact; held to +1700, a refinement then puts its picture past the window)', () => {
    const p = plan(hitFacts(fighter('lich-scythe'), thorn, 'p1', 'strike', true));
    expect([p.attackerState, p.windowMs, p.hitstopMs, p.firstContactMs.p1]).toEqual(['special', 2400, 120, 479]);
    const r = run(p);
    const silenced: string[] = [];
    r.c.addConsumer({ onBeatSilenced: (b) => void silenced.push(b.id) });
    r.clock.advanceTo(1700);
    r.c.videoSample(play('p1', 1680)); // held since the deadline; contact 0 binds UNCLAMPED at 2159 (latest 2240)
    expect(r.c.bindingTime('contact-0')).toBe(2159);
    for (const at of [1800, 1850]) {
      r.clock.advanceTo(at);
      r.c.videoSample(sample('p1', at, (at - 1770) * 2)); // the playing frames imply anchor 1770: contact 0's picture 2249 > 2240
    }
    r.clock.advanceTo(6000);
    expect(silenced).toEqual(['contact-0', 'koCall']);
    expect(r.c.beatSilent('koCall')).toBe(true);
    expect(r.rec.fireOf('contact-0').at).toBe(2240);
  });
});

// ---- WI-5b-R8 (verifier MAJOR 3): the i >= 1 segment refinement predicts at the clip's MEASURED rate when it runs >= 2% fast ----
describe('segmentPrediction: the i >= 1 estimate at the measured clip rate (one-sided, clamped) (WI-5b-R8)', () => {
  const pts = (slope: number, n = 12, m0 = 1400, step = 42, p0 = 800) => Array.from({ length: n }, (_, k) => ({ m: m0 + k * step, p: p0 + slope * k * step }));
  it('a clip at the NOMINAL rate: nominal, and exactly the old estimate (median implied anchor + clipMs / 2)', () => {
    const P = pts(0.5);
    const r = segmentPrediction(P, 2958);
    expect(r.nominal).toBe(true);
    expect(r.perf).toBeCloseTo(trueMedian(P.map((x) => x.p - x.m / 2)) + 2958 / 2, 9);
  });
  it('a clip 3% FAST (slope 0.485): measured, and the prediction lands on the extrapolated frame (old estimate ~23 ms late)', () => {
    const P = pts(0.485);
    const truth = 800 + 0.485 * (2958 - 1400);
    const r = segmentPrediction(P, 2958);
    expect(r.nominal).toBe(false);
    expect(r.slope).toBeCloseTo(0.485, 9);
    expect(r.perf).toBeCloseTo(truth, 6);
    const old = trueMedian(P.map((x) => x.p - x.m / 2)) + 2958 / 2;
    expect(old - truth).toBeGreaterThan(15);
  });
  it('a clip that reads SLOW (+2%) or only 1% fast: nominal (offline the slow-side estimates moved contacts away from their frames)', () => {
    expect(segmentPrediction(pts(0.51), 2958).nominal).toBe(true);
    expect(segmentPrediction(pts(0.495), 2958).nominal).toBe(true);
    expect(RATE_FAST_MIN).toBe(0.02);
  });
  it('WI-5c (verifier MINOR): a clip 4% SLOW (slope 0.52) stays nominal: exactly the old estimate (the slow side is never used, so it is never clamped either)', () => {
    const P = pts(0.52);
    const r = segmentPrediction(P, 2958);
    expect(r.nominal).toBe(true);
    expect(r.slope).toBe(0.5);
    expect(r.perf).toBeCloseTo(trueMedian(P.map((x) => x.p - x.m / 2)) + 2958 / 2, 9);
  });
  it('WI-5c (verifier MINOR): RATE_MIN_PAIRS is pinned at 3: three frames giving only TWO pairs >= 80 media ms apart stay nominal; three pairs are measured', () => {
    expect(RATE_MIN_PAIRS).toBe(3);
    const at = (ms: number[]) => ms.map((m) => ({ m: 1400 + m, p: 800 + 0.485 * m }));
    const two = segmentPrediction(at([0, 200, 210]), 2958); // pairs 200 and 210 qualify, 10 does not; span 210 >= 200
    const three = segmentPrediction(at([0, 100, 200]), 2958); // 100, 200, 100: three pairs
    expect([two.nominal, three.nominal]).toEqual([true, false]);
    expect(three.slope).toBeCloseTo(0.485, 9);
  });
  it('a wild slope (a seek or a stall, 20% fast) is CLAMPED to -6%; too few frames or too short a media span stays nominal', () => {
    const r = segmentPrediction(pts(0.4), 2958);
    expect(r.slope).toBeCloseTo(0.5 * (1 - RATE_MAX_DEVIATION), 9);
    expect(segmentPrediction(pts(0.485, 2), 2958).nominal).toBe(true); // < REFINE_MIN_FRAMES
    expect(segmentPrediction(pts(0.485, 5, 1400, 30), 2958).nominal).toBe(true); // span 120 < 200 media ms
  });
  it('THE CONDUCTOR uses it: the thorn throw take #1 (contacts 1333 / 2958 ms of clip, the verifier 9005 shape) running 3% fast after contact 0 binds contact 1 on its frame; the nominal estimate would fire it ~24 ms late', () => {
    const p = plan(hitFacts(thorn, thorn, 'p1', 'throw', false), { p1: 1, p2: 0 });
    expect(p.beats.filter((x) => x.kind === 'contact').map((x) => x.clipMs)).toEqual([1333, 2958]);
    const { clock, c, rec } = run(p);
    c.videoSample(play('p1', 0)); // anchor 0: contact 0 at 666.5, contact 1 predicted 1579
    clock.advanceTo(666.5);
    c.videoSample(sample('p1', 666.5, 1333));
    const resume = 666.5 + p.hitstopMs;
    const slope = 0.485;
    const truth1 = resume + slope * (2958 - 1333);
    // the clip keeps playing past contact 1 (WI-5c: a feed that stopped 185 ms early would now read as a STALL and be chased)
    for (let m = 1340; resume + slope * (m - 1333) <= truth1 + 40; m += 42) {
      const at = resume + slope * (m - 1333);
      clock.advanceTo(at);
      c.videoSample(sample('p1', at, m));
    }
    clock.advanceTo(5000);
    expect(c.reanchors.filter((x) => x.kind === 'refine').length).toBeGreaterThan(0);
    expect(Math.abs(rec.fireOf('contact-1').at - truth1)).toBeLessThan(2);
    expect(1579 - truth1).toBeGreaterThan(20); // what the nominal rate predicted
    expectUnison(rec);
  });
});
