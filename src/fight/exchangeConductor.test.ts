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
import { CHO, PLAN_RESOLVE_HIT_MS, PLAN_RESOLVE_MS } from './choreoConsts';
import { exchangeFactsFrom } from './exchangeFacts';
import type { CampaignAudioFacts, ExchangeFacts } from './exchangeFacts';
import { planExchange, resolveBeatTimes } from './exchangePlan';
import type { ExchangePlan, Side, TakePicks } from './exchangePlan';
import {
  ANCHOR_DEADLINE_MAX_MS,
  ANCHOR_REFINE_LEAD_MS,
  AUDIO_MIN_LEAD_MS,
  COMMIT_LEAD_MS,
  ExchangeConductor,
  HITSTOP_GATE_MAX_MS,
  RECOMMIT_GUARD_MS,
  RECOMMIT_MIN_DELTA_MS,
  STALE_ANCHOR_TOLERANCE_MS,
  STALL_CHECK_MARGIN_MS,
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

  it('commit timing: contact 0 commits at anchor resolution, every other beat COMMIT_LEAD_MS before its time', () => {
    const { clock, c, rec } = run(thornThrow());
    c.videoSample(play('p1', 0));
    clock.advanceTo(5000);
    const at = (id: string) => rec.commits.find((x) => x.id === id)?.at;
    expect(at('contact-0')).toBe(0);
    expect(at('exert')).toBe(708.5 - COMMIT_LEAD_MS);
    expect(at('swing')).toBe(898.5 - COMMIT_LEAD_MS);
    expect(at('contact-1')).toBe(1204 - COMMIT_LEAD_MS); // 1144, the spec's late-sample setup
    expectUnison(rec);
  });

  it('deadline fallback: no sample -> anchor = dispatch at min(150, c0r - 25), mode nominal', () => {
    const { clock, c, rec } = run(thornThrow());
    clock.advanceTo(ANCHOR_DEADLINE_MAX_MS - 1);
    expect(c.anchorMode('p1')).toBe('pending');
    expect(rec.commits).toEqual([]);
    clock.advanceTo(5000);
    expect(c.anchorMode('p1')).toBe('nominal');
    expect(c.anchorPerf('p1')).toBe(0);
    expect(rec.commits.find((x) => x.id === 'contact-0')?.at).toBe(150); // committed at resolution = the deadline
    expect(rec.fireOf('contact-0').at).toBe(958.5);
    expect(rec.fireOf('contact-1').at).toBe(1204);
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
    expect(c.anchorMode('p1')).toBe('nominal');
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
      STALL_CHECK_MARGIN_MS,
      ANCHOR_REFINE_LEAD_MS,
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
      STALL_CHECK_MARGIN_MS: 5,
      ANCHOR_REFINE_LEAD_MS: 60,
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

  it('a media-0 (seek) frame AFTER the deadline is skipped and does not consume the late-first-sample re-anchor', () => {
    const ir37Special = plan(hitFacts(ir37, ir37, 'p1', 'strike', true));
    const { clock, c, rec } = run(ir37Special);
    clock.advanceTo(105); // deadline 100 resolved nominally
    expect(c.anchorMode('p1')).toBe('nominal');
    c.videoSample(sample('p1', 105, 0)); // the seek frame arriving late
    expect(c.reanchors).toEqual([]);
    clock.advanceTo(120);
    c.videoSample(play('p1', 100)); // the first PLAYING frame: anchor 100
    expect(c.reanchors[0]).toMatchObject({ kind: 'late-first-sample', accepted: true, correctionMs: 100 });
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-1').at).toBe(782.5); // 100 + 562.5 + 120
    expectUnison(rec);
  });
});

describe('exchangeConductor: contact-0 anchor refinement (median of the playing frames, at T0 - 60)', () => {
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
    expect(c.reanchors).toEqual([{ atPerf: 898.5, kind: 'refine', correctionMs: 14, accepted: true }]);
    expect(rec.moves.find((m) => m.id === 'contact-0')).toEqual({ id: 'contact-0', at: 898.5, from: 958.5, to: 972.5 });
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-0').at).toBe(972.5);
    expect(rec.fireOf('contact-1').at).toBe(1218); // not committed yet at 898.5: takes the new prediction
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

  it('frames at or past contact 0`s own frame are not refinement input', () => {
    const { clock, c } = run(thornThrow());
    c.videoSample(play('p1', 0));
    clock.advanceTo(200);
    c.videoSample(sample('p1', 1000, 1917)); // the contact frame itself (implies 41.5): ignored for refinement
    clock.advanceTo(5000);
    expect(c.reanchors.filter((r) => r.kind === 'refine')).toEqual([]);
  });
});

describe('exchangeConductor: the stall check (no frame since the hitstop ended)', () => {
  it('no frame by T - 30: contact 1 moves to the lower bound now + (2208 - 1917)/2; the late resume frame then refines it', () => {
    const { clock, c, rec } = frozenAtContact0(); // freeze [958.5, 1058.5]; last media 1917
    clock.advanceTo(1204 - RECOMMIT_GUARD_MS - STALL_CHECK_MARGIN_MS); // 1174, still no frame since 1058.5
    expect(c.reanchors).toEqual([{ atPerf: 1174, kind: 'stall', correctionMs: 1174 + 145.5 - 1204, accepted: true }]);
    expect(rec.moves).toEqual([{ id: 'contact-1', at: 1174, from: 1204, to: 1319.5 }]);
    clock.advanceTo(1290);
    c.videoSample(frameAt('p1', 1290, 1917)); // the video finally moves again: contact 1 at 1290 + 145.5
    expect(rec.moves[1]).toEqual({ id: 'contact-1', at: 1290, from: 1319.5, to: 1435.5 });
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-1').at).toBe(1435.5);
    expectUnison(rec);
  });

  it('control: a frame after the resume (normal playback) means the stall check does nothing', () => {
    const { clock, c, rec } = frozenAtContact0();
    clock.advanceTo(1070);
    c.videoSample(frameAt('p1', 1070, 1917 + 24)); // on schedule: contact 1 at 1070 + 133.5 = 1203.5
    clock.advanceTo(5000);
    expect(c.reanchors.map((r) => r.kind)).toEqual(['hitstop']);
    expect(rec.fireOf('contact-1').at).toBeCloseTo(1203.5, 6);
    expectUnison(rec);
  });

  it('control: after `waiting` the stall check does not chase the video (A3.6)', () => {
    const { clock, c, rec } = frozenAtContact0();
    clock.advanceTo(1100);
    c.videoWaiting('p1');
    clock.advanceTo(5000);
    expect(c.reanchors).toEqual([]);
    expect(rec.fireOf('contact-1').at).toBe(1204);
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
    expect(c.committedTime('contact-1')).toBe(1244);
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
    // the swing commits 60 ms ahead and is scheduled (its whoosh peak at 185, source start 185 - 40 = 145)
    const swingCommit = rec.commits.find((x) => x.id === 'swing')!;
    expect(swingCommit.at).toBe(125);
    expect(cueDisposition(swingCommit.at, swingCommit.perf, 'swing', true, true, { syncMs: 40, contact0Perf: 245 })).toBe('schedule');
    expect(swingCommit.perf - 40).toBe(145);
    expectUnison(rec);
  });

  it('deadline variant: resolution at 100, the swing (65) is late -> audio drop-stale (peak after impact), contact 0 at 125', () => {
    const { clock, c, rec } = run(ir37Special());
    clock.advanceTo(99);
    expect(rec.commits).toEqual([]);
    clock.advanceTo(5000);
    expect(c.anchorMode('p1')).toBe('nominal');
    const swing = rec.commits.find((x) => x.id === 'swing')!;
    expect(swing).toMatchObject({ at: 100, perf: 65, late: true });
    expect(rec.fireOf('swing')).toMatchObject({ at: 100, late: true }); // the visual fires immediately
    expect(cueDisposition(swing.at, swing.perf, 'swing', true, true, { syncMs: 40, contact0Perf: 125 })).toBe('drop-stale');
    const c0 = rec.commits.find((x) => x.id === 'contact-0')!;
    expect(c0).toMatchObject({ at: 100, perf: 125, late: false });
    expect(cueDisposition(c0.at, c0.perf, 'contact', true, true)).toBe('schedule');
    expect(rec.fireOf('contact-0').at).toBe(125);
    expectUnison(rec);
  });

  it('a first frame that arrives AFTER the deadline corrects only the beats still far enough ahead', () => {
    const { clock, c, rec } = run(ir37Special());
    clock.advanceTo(120);
    c.videoSample(play('p1', 120)); // the real anchor, 20 ms after the deadline resolved nominally
    expect(c.anchorMode('p1')).toBe('nominal');
    expect(c.reanchors[0]).toMatchObject({ kind: 'late-first-sample', accepted: true, correctionMs: 120 });
    clock.advanceTo(5000);
    expect(rec.fireOf('contact-0').at).toBe(125); // committed at 100; 120 > 125 - 25: may not move
    expect(rec.fireOf('contact-1').at).toBe(802.5); // not committed yet: takes the corrected prediction
    expect(rec.fireOf('koCall').at).toBe(802.5 + 120 + 150);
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
