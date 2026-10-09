// useExchangeAudio (WI-5): the audio consumer of one ExchangeConductor, end to end through the REAL scheduler,
// with a fake clock that drives both the conductor and a fake audio backend (ctx time = perf / 1000, zero latency,
// so a source's sync point in ms is exactly the perf it is heard at).
//
// What is pinned: every sounding cue is scheduled at its beat's binding time and sounds when the visual fires (one
// time per beat, A1); a re-commit moves the source (one live source, the old one stopped before its start); the
// teardown cancels everything and detaches; a StrictMode re-run leaves one live source per cue; a throwing backend
// never throws out; the reduced plan sounds with no visual consumer; the E-L1 pre-contact rule drops a whoosh that
// could only peak after the impact.
import { afterEach, describe, expect, it } from 'vitest';
import { FIGHTERS } from '../characters';
import type { FighterDef } from '../characters/types';
import { createMatch } from '../engine/fightEngine';
import type { ExchangeOutcome, MatchState, Move } from '../engine/fightEngine';
import { audioCueLogForTests, setAudioBackendForTests } from '../audio/engine';
import type { AudioBackend, SourceHandle } from '../audio/scheduler';
import { exchangeFactsFrom } from '../fight/exchangeFacts';
import type { CampaignAudioFacts } from '../fight/exchangeFacts';
import { planExchange } from '../fight/exchangePlan';
import type { ExchangePlan, Side } from '../fight/exchangePlan';
import { ExchangeConductor } from '../fight/exchangeConductor';
import type { ConductorDeps } from '../fight/exchangeConductor';
import { useExchangeAudio } from './useExchangeAudio';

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
  advanceTo(T: number): void {
    for (;;) {
      let best: { id: number; at: number; fn: () => void } | null = null;
      for (const [id, e] of this.q) if (e.at <= T && (best === null || e.at < best.at || (e.at === best.at && id < best.id))) best = { id, ...e };
      if (best === null) break;
      this.q.delete(best.id);
      this.t = Math.max(this.t, best.at);
      best.fn();
    }
    this.t = Math.max(this.t, T);
  }
}

interface Source {
  id: string;
  kind: string | undefined;
  startMs: number;
  createdAt: number;
  stoppedAt: number | null;
}

/** `latencyMs`: the device output latency. The context renders `latencyMs` ahead of what is heard, so a source started at
 *  context time c is heard at perf c*1000, and the context's current time is (now + latency) / 1000. */
function fakeBackend(clock: FakeClock, latencyMs = 0) {
  const sources: Source[] = [];
  const backend: AudioBackend = {
    nowPerf: () => clock.t,
    isVisible: () => true,
    isRunning: () => true,
    currentCtxTime: () => (clock.t + latencyMs) / 1000,
    ctxAt: (perf) => perf / 1000,
    outputLatencyS: () => latencyMs / 1000,
    hasSample: () => false,
    startSample: (): SourceHandle => {
      throw new Error('no samples in WI-5');
    },
    startSynth: (id, startCtx, _bus, _gain, _pan, kind): SourceHandle => {
      const s: Source = { id, kind, startMs: startCtx * 1000, createdAt: clock.t, stoppedAt: null };
      sources.push(s);
      return { startCtx, endCtx: startCtx + 0.3, stop: () => (s.stoppedAt ??= clock.t) };
    },
  };
  return { backend, sources };
}

const NONE: CampaignAudioFacts = { absorbed: false, defenseKind: null, guarded: false };
const LOSE: Record<Move, Move> = { strike: 'throw', throw: 'block', block: 'strike' };
const fighter = (id: string): FighterDef => FIGHTERS[id] as FighterDef;
function hitPlan(p1: FighterDef, p2: FighterDef, winner: Side, move: Move, roundEnding: boolean, reduced = false): ExchangePlan {
  const outcome: ExchangeOutcome = { kind: 'hit', winner, move, loserMove: LOSE[move] };
  const rec = winner === 'p1' ? { p1: move, p2: LOSE[move] } : { p1: LOSE[move], p2: move };
  const state: MatchState = { ...createMatch(), roundOver: roundEnding ? winner : undefined, history: [{ ...rec, outcome }] };
  return planExchange(exchangeFactsFrom(state, outcome, NONE, reduced, p1, p2), { p1: 0, p2: 0 }, { accumulateHitstop: true });
}
const thorn = fighter('thorn-warden');
const gargoyle = fighter('gargoyle-spear');
const ir37 = fighter('ir37-pink-tessen');
/** The first PLAYING frame of a clip whose clip time 0 is shown at `anchor` (media 40 ms, presented 20 ms later). */
const play = (side: Side, anchor: number) => ({ side, presentedPerf: anchor + 20, mediaTimeS: 0.04 });

function setup(plan: ExchangePlan) {
  const clock = new FakeClock();
  const fake = fakeBackend(clock);
  setAudioBackendForTests(fake.backend);
  const conductor = new ExchangeConductor(plan, clock);
  const fires: Array<{ id: string; at: number }> = [];
  const stop = useExchangeAudio({ conductor, p1Id: plan.attacker === 'p2' ? 'gargoyle-spear' : 'thorn-warden', p2Id: 'gargoyle-spear' });
  conductor.addConsumer({ onBeat: (b) => fires.push({ id: b.id, at: clock.t }) });
  return { clock, conductor, stop, fires, sources: fake.sources };
}

afterEach(() => setAudioBackendForTests(null));

describe('useExchangeAudio: cues ride the conductor', () => {
  it('thorn throw string: every sounding cue starts so that its sync point is its beat, which is when the visual fires', () => {
    const { clock, conductor, fires, sources } = setup(hitPlan(thorn, gargoyle, 'p1', 'throw', false));
    conductor.start();
    conductor.videoSample(play('p1', 0));
    clock.advanceTo(5000);
    // the sounding synths: the grab (peak 40 ms after its start), then a slam at each contact
    const sounding = [...sources].sort((a, b) => a.startMs - b.startMs).map((s) => `${s.id}@${Math.round(s.startMs * 1000) / 1000}`);
    expect(sounding).toEqual(['swing@858.5', 'throw@958.5', 'throw@1204']);
    const fireAt = (id: string) => fires.find((f) => f.id === id)?.at;
    expect(fireAt('swing')).toBe(898.5); // = 858.5 + SYNTH_SYNC_MS.swing (40): the whoosh PEAKS on the beat
    expect(fireAt('contact-0')).toBe(958.5);
    expect(fireAt('contact-1')).toBe(1204);
    // the silent placeholders are scheduled and logged, never sounded (no doubled synth on the defender)
    const log = audioCueLogForTests();
    const noAsset = log.filter((e) => e.disposition === 'no-asset').map((e) => e.cueId).sort();
    expect(noAsset).toEqual(['contact-0/p2/hurtMaterial', 'contact-0/p2/hurtVocal', 'contact-1/p2/hurtMaterial', 'exert/p1/exert'].sort());
    // every scheduled cue was scheduled AHEAD (on time): no late-play, no drop
    expect(log.filter((e) => e.via === 'synth').every((e) => e.disposition === 'schedule')).toBe(true);
  });

  it('a re-commit moves the source with the beat: one live source at 1244, the first stopped BEFORE its start', () => {
    const { clock, conductor, fires, sources } = setup(hitPlan(thorn, gargoyle, 'p1', 'throw', false));
    conductor.start();
    conductor.videoSample(play('p1', 0));
    clock.advanceTo(1150);
    // the spec's late-sample case (a): a post-hitstop frame at 1150 implies contact 1 at 1244 (+40)
    conductor.videoSample({ side: 'p1', presentedPerf: 1150, mediaTimeS: (2208 - (1244 - 1150) * 2) / 1000 });
    clock.advanceTo(5000);
    const c1 = sources.filter((s) => s.id === 'throw' && s.startMs > 1000);
    expect(c1.map((s) => s.startMs)).toEqual([1204, 1244]);
    expect(c1[0].stoppedAt).not.toBeNull();
    expect(c1[0].stoppedAt as number).toBeLessThan(1204);
    expect(c1[1].stoppedAt).toBeNull();
    expect(fires.find((f) => f.id === 'contact-1')?.at).toBe(1244);
    expect(audioCueLogForTests().filter((e) => e.recommitted).map((e) => e.cueId)).toEqual(['contact-1/p1/throwSlam']);
  });

  // ---- WI-5b fix round: the audio VETOES a re-commit it cannot follow, so sight and sound never split ----
  function latencyRun(sampleAt: number) {
    const clock = new FakeClock();
    const fake = fakeBackend(clock, 50); // 50 ms output latency (WI-3 measured ~46-52 ms)
    setAudioBackendForTests(fake.backend);
    const conductor = new ExchangeConductor(hitPlan(thorn, gargoyle, 'p1', 'throw', false), clock);
    useExchangeAudio({ conductor, p1Id: 'thorn-warden', p2Id: 'gargoyle-spear' });
    const fires: Array<{ id: string; at: number }> = [];
    conductor.addConsumer({ onBeat: (b) => fires.push({ id: b.id, at: clock.t }) });
    conductor.start();
    conductor.videoSample(play('p1', 0));
    clock.advanceTo(sampleAt);
    // a post-hitstop frame that predicts contact 1 at 1244 (+40 over its bound 1204)
    conductor.videoSample({ side: 'p1', presentedPerf: sampleAt, mediaTimeS: (2208 - (1244 - sampleAt) * 2) / 1000 });
    clock.advanceTo(5000);
    const slams = fake.sources.filter((s) => s.id === 'throw' && s.startMs > 1000);
    return { conductor, fires, slams, fake };
  }

  it('LATENCY 50 ms, a +40 ms move at T - 40: the source has already started on the device clock, so the audio VETOES and BOTH stay at 1204', () => {
    const { conductor, fires, slams } = latencyRun(1164);
    expect(conductor.vetoes).toEqual([{ beatId: 'contact-1', atPerf: 1164, fromPerf: 1204, toPerf: 1244, reason: 'refused' }]);
    expect(fires.find((f) => f.id === 'contact-1')?.at).toBe(1204); // the visual did NOT move...
    expect(slams.map((s) => s.startMs)).toEqual([1204]); // ...and the one source still sounds at 1204
    expect(slams[0].stoppedAt).toBeNull();
    expect(audioCueLogForTests().some((e) => e.recommitted)).toBe(false);
  });

  it('LATENCY 50 ms control: the same +40 ms move at T - 54 (source not started yet, new start placeable) moves BOTH to 1244', () => {
    const { conductor, fires, slams } = latencyRun(1150);
    expect(conductor.vetoes).toEqual([]);
    expect(fires.find((f) => f.id === 'contact-1')?.at).toBe(1244);
    expect(slams.map((s) => s.startMs)).toEqual([1204, 1244]);
    expect(slams[0].stoppedAt as number).toBeLessThan(1154); // stopped before the device reached its start
    expect(slams[1].stoppedAt).toBeNull();
  });

  // ---- WI-5b fix round 3: a beat's cues move as ONE chord or not at all (measured split: the impact moved +12.4 ms, its koSweet stayed) ----
  /** A KO throw: contact-1 is the final blow (nominal 2208/2 + KO hitstop 120 = 1224) and carries TWO sounding cues (throwSlam + koSweet)
   *  that must stay a chord. The context clock can be stepped by whole render quanta between calls, the way a real AudioContext's
   *  currentTime advances. With 50 ms of latency the device reaches the 1224 start at t = 1174; the 2.9 ms margin closes at t ~ 1171.1. */
  function chordRun(sampleAt: number, stepQuantaBetweenCheckAndMove: number) {
    const clock = new FakeClock();
    const Q = 128 / 44100;
    let extraQuanta = 0;
    const fake = fakeBackend(clock, 50);
    const base = fake.backend.currentCtxTime;
    fake.backend.currentCtxTime = () => base() + extraQuanta * Q;
    setAudioBackendForTests(fake.backend);
    const conductor = new ExchangeConductor(hitPlan(thorn, gargoyle, 'p1', 'throw', true), clock);
    // registered BEFORE the audio consumer, so it runs between the conductor's canMove round and the audio's onBeatMoved
    conductor.addConsumer({ onBeatMoved: () => { extraQuanta += stepQuantaBetweenCheckAndMove; } });
    useExchangeAudio({ conductor, p1Id: 'thorn-warden', p2Id: 'gargoyle-spear' });
    const fires: Array<{ id: string; at: number }> = [];
    conductor.addConsumer({ onBeat: (b) => fires.push({ id: b.id, at: clock.t }) });
    conductor.start();
    conductor.videoSample(play('p1', 0));
    clock.advanceTo(sampleAt);
    conductor.videoSample({ side: 'p1', presentedPerf: sampleAt, mediaTimeS: (2208 - (1244 - sampleAt) * 2) / 1000 });
    clock.advanceTo(5000);
    const final = fake.sources.filter((s) => (s.id === 'throw' || s.id === 'ko') && s.startMs > 1000);
    const live = final.filter((s) => s.stoppedAt === null).map((s) => `${s.id}@${s.startMs}`).sort();
    return { conductor, fires, live, final };
  }

  it('ATOMIC: with the old starts 1.5 ms ahead (inside the quantum margin) the audio VETOES before any cue moves: both cues stay at 1224, the visual too', () => {
    const r = chordRun(1172.5, 0); // the old starts are 1.5 ms ahead on the device clock: inside the margin
    expect(r.conductor.vetoes.map((v) => v.beatId)).toEqual(['contact-1']);
    expect(r.live).toEqual(['ko@1224', 'throw@1224']);
    expect(r.fires.find((f) => f.id === 'contact-1')?.at).toBe(1224);
  });

  it('control: with 4 ms to spare and no clock step, BOTH cues move with the beat to 1244 (one chord, two sources, nothing left behind)', () => {
    const r = chordRun(1170, 0);
    expect(r.conductor.vetoes).toEqual([]);
    expect(r.live).toEqual(['ko@1244', 'throw@1244']);
    expect(r.fires.find((f) => f.id === 'contact-1')?.at).toBe(1244);
  });

  // WI-5b-R4 (A/V split): the check happens BEFORE anything moves, and a move the audio cannot execute after all is undone for the
  // VISUAL too. Round 3 asserted only the audio side of this case and missed that the visual had already moved to 1244 (a split).
  it('ALL OR NONE, BOTH SIDES: the clock steps past the starts between the veto round and the move (two quanta, beyond the model): NO cue moves AND the visual stays at 1224; the veto is recorded as failed', () => {
    const r = chordRun(1170, 2); // 4 ms to spare at the check, then +5.8 ms before the move: both old starts are now in the past
    // the veto round said yes, the execution could not follow: recorded as a FAILED veto (the beat kept its bound time)
    expect(r.conductor.vetoes).toEqual([{ beatId: 'contact-1', atPerf: 1170, fromPerf: 1224, toPerf: 1244, reason: 'failed' }]);
    expect(r.conductor.moves).toEqual([]);
    // SOUND: the chord is intact at the bound time, nothing at the new one
    expect(r.live).toEqual(['ko@1224', 'throw@1224']);
    expect(r.final.filter((s) => s.startMs === 1244)).toEqual([]);
    // SIGHT: the visual fired at the bound time too (the timer was never re-armed), so sight and sound did not part
    expect(r.fires.filter((f) => f.id === 'contact-1')).toEqual([{ id: 'contact-1', at: 1224 }]);
  });

  it('control (same rig, no clock step): the move executes, and BOTH the visual and the chord sit at 1244; the move is recorded', () => {
    const r = chordRun(1170, 0);
    expect(r.conductor.vetoes).toEqual([]);
    expect(r.conductor.moves).toEqual([{ beatId: 'contact-1', atPerf: 1170, fromPerf: 1224, toPerf: 1244, cause: 'hitstop' }]);
    expect(r.live).toEqual(['ko@1244', 'throw@1244']);
    expect(r.fires.filter((f) => f.id === 'contact-1')).toEqual([{ id: 'contact-1', at: 1244 }]);
  });

  it('a THROWING backend during a re-commit: no throw escapes, no veto, and the visual beat still moves and fires (VS FRIEND)', () => {
    const clock = new FakeClock();
    const boom = (): never => {
      throw new Error('backend exploded');
    };
    setAudioBackendForTests({ nowPerf: boom, isVisible: boom, isRunning: boom, currentCtxTime: boom, ctxAt: boom, outputLatencyS: boom, hasSample: boom, startSample: boom, startSynth: boom });
    const conductor = new ExchangeConductor(hitPlan(thorn, gargoyle, 'p1', 'throw', false), clock);
    useExchangeAudio({ conductor, p1Id: 'thorn-warden', p2Id: 'gargoyle-spear' });
    const fires: Array<{ id: string; at: number }> = [];
    conductor.addConsumer({ onBeat: (b) => fires.push({ id: b.id, at: clock.t }) });
    expect(() => {
      conductor.start();
      conductor.videoSample(play('p1', 0));
      clock.advanceTo(1150);
      conductor.videoSample({ side: 'p1', presentedPerf: 1150, mediaTimeS: (2208 - (1244 - 1150) * 2) / 1000 });
      clock.advanceTo(5000);
    }).not.toThrow();
    expect(conductor.vetoes).toEqual([]);
    expect(fires.find((f) => f.id === 'contact-1')?.at).toBe(1244);
    expect(conductor.errors).toEqual([]);
  });

  it('teardown cancels every source of the exchange and detaches: nothing is scheduled afterwards', () => {
    const { clock, conductor, stop, sources } = setup(hitPlan(thorn, gargoyle, 'p1', 'throw', false));
    conductor.start();
    conductor.videoSample(play('p1', 0));
    clock.advanceTo(400); // contact 0 and the grab are bound (at resolution) and scheduled; nothing has sounded yet
    expect(sources.map((s) => Math.round(s.startMs * 10) / 10).sort((a, b) => a - b)).toEqual([858.5, 958.5]);
    stop();
    expect(sources.every((s) => s.stoppedAt === 400)).toBe(true); // stopped before their start: they never sound
    clock.advanceTo(5000);
    expect(sources).toHaveLength(2);
    stop(); // idempotent
  });

  it('a StrictMode re-run (attach, tear down, attach again) leaves exactly ONE live source per cue', () => {
    const plan = hitPlan(thorn, gargoyle, 'p1', 'strike', false);
    const clock = new FakeClock();
    const fake = fakeBackend(clock);
    setAudioBackendForTests(fake.backend);
    const first = new ExchangeConductor(plan, clock);
    const stop1 = useExchangeAudio({ conductor: first, p1Id: 'thorn-warden', p2Id: 'gargoyle-spear' });
    first.start();
    first.videoSample(play('p1', 0));
    first.dispose();
    stop1();
    const second = new ExchangeConductor(plan, clock);
    useExchangeAudio({ conductor: second, p1Id: 'thorn-warden', p2Id: 'gargoyle-spear' });
    second.start();
    second.videoSample(play('p1', 0));
    clock.advanceTo(5000);
    const live = fake.sources.filter((s) => s.stoppedAt === null);
    const byStart = new Map<string, number>();
    for (const s of live) byStart.set(`${s.id}@${s.startMs}`, (byStart.get(`${s.id}@${s.startMs}`) ?? 0) + 1);
    expect([...byStart.values()].every((n) => n === 1)).toBe(true);
    expect(fake.sources.filter((s) => s.stoppedAt !== null).every((s) => (s.stoppedAt as number) < s.startMs)).toBe(true);
  });

  it('a backend that THROWS on every call: no throw escapes, and the visual timeline is untouched', () => {
    const clock = new FakeClock();
    const boom = (): never => {
      throw new Error('backend exploded');
    };
    setAudioBackendForTests({ nowPerf: boom, isVisible: boom, isRunning: boom, currentCtxTime: boom, ctxAt: boom, outputLatencyS: boom, hasSample: boom, startSample: boom, startSynth: boom });
    const conductor = new ExchangeConductor(hitPlan(thorn, gargoyle, 'p1', 'throw', true), clock);
    const fires: string[] = [];
    let stop: () => void = () => undefined;
    expect(() => {
      stop = useExchangeAudio({ conductor, p1Id: 'thorn-warden', p2Id: 'gargoyle-spear' });
    }).not.toThrow();
    conductor.addConsumer({ onBeat: (b) => fires.push(b.id) });
    expect(() => {
      conductor.start();
      conductor.videoSample(play('p1', 0));
      clock.advanceTo(5000);
      stop();
    }).not.toThrow();
    expect(fires).toEqual(['exert', 'swing', 'contact-0', 'contact-1', 'koCall']);
    expect(conductor.errors).toEqual([]); // the scheduler absorbed every throw; the consumer itself never threw
  });

  it('reduced motion: the reduced plan sounds (contact, KO layer) with no visual consumer at all', () => {
    const plan = hitPlan(thorn, gargoyle, 'p1', 'strike', true, true);
    expect(plan.path).toBe('reduced');
    const clock = new FakeClock();
    const fake = fakeBackend(clock);
    setAudioBackendForTests(fake.backend);
    const conductor = new ExchangeConductor(plan, clock);
    useExchangeAudio({ conductor, p1Id: 'thorn-warden', p2Id: 'gargoyle-spear' });
    conductor.start();
    clock.advanceTo(5000);
    expect(fake.sources.map((s) => `${s.id}@${s.startMs}`).sort()).toEqual(['ko@120', 'strike@120'].sort());
    expect(audioCueLogForTests().find((e) => e.cueId === 'koCall/global/voiceKo')?.disposition).toBe('no-asset');
  });

  it('ir37 special with NO frame at all (WI-5b-R6, replaces the deadline path): held to its expiry (2115), then SILENT: no source is ever started for the exchange, while the visual contact 0 still lands (at the window latest, 2240)', () => {
    const { clock, conductor, sources, fires } = setup(hitPlan(ir37, gargoyle, 'p1', 'strike', true));
    conductor.start();
    clock.advanceTo(5000); // no frame: round 5 resolved nominally at the deadline (100) and sounded contact 0 at 125
    expect(conductor.silent).toBe(true);
    expect(sources).toEqual([]);
    expect(audioCueLogForTests().filter((e) => e.disposition === 'schedule' || e.disposition === 'late-play')).toEqual([]);
    expect(fires.find((f) => f.id === 'contact-0')?.at).toBe(2240);
  });

  it('E-L1 peak-before-contact is applied with contact 0 as the reference: a quick flick only 51 ms late (late-play by lateness alone) whose earliest peak (106) is after contact 0 - 10 (105) is DROPPED', () => {
    const { clock, conductor } = setup(hitPlan(ir37, gargoyle, 'p1', 'strike', true));
    conductor.start();
    clock.advanceTo(98);
    conductor.videoSample(play('p1', -10)); // anchor -10 (inside the 40 ms stale tolerance): peak due at 55, contact 0 at 115; bound at 98
    clock.advanceTo(5000);
    expect(conductor.bindingTime('swing')).toBe(55);
    expect(conductor.bindingTime('contact-0')).toBe(115);
    expect(audioCueLogForTests().find((e) => e.cueId === 'swing/p1/quickWhoosh')?.disposition).toBe('drop-stale');
  });

  it('control: the same special WITH its first frame at 120 schedules the quick flick on time (peak 185, start 177)', () => {
    const { clock, conductor, sources } = setup(hitPlan(ir37, gargoyle, 'p1', 'strike', true));
    conductor.start();
    clock.advanceTo(95);
    conductor.videoSample(play('p1', 120));
    clock.advanceTo(5000);
    expect(audioCueLogForTests().find((e) => e.cueId === 'swing/p1/quickWhoosh')?.disposition).toBe('schedule');
    expect(sources.find((s) => s.id === 'swingQuick')?.startMs).toBeCloseTo(177, 6);
  });
});

// ---- WI-5b-R5 ruling 1: the contact-0 refinement moves the whoosh in the SAME atomic round, both sides asserted ----
describe('useExchangeAudio: the refinement moves contact 0 and its whoosh as one group (sight AND sound)', () => {
  /** thorn throw: swing 898.5, contact 0 958.5. Frames implying anchor +14 arrive before the refinement at 958.5 - 180 = 778.5. */
  function refineRun(latencyMs: number, impliedMs = 14) {
    const clock = new FakeClock();
    const fake = fakeBackend(clock, latencyMs);
    setAudioBackendForTests(fake.backend);
    const conductor = new ExchangeConductor(hitPlan(thorn, gargoyle, 'p1', 'throw', false), clock);
    useExchangeAudio({ conductor, p1Id: 'thorn-warden', p2Id: 'gargoyle-spear' });
    const fires: Array<{ id: string; at: number }> = [];
    conductor.addConsumer({ onBeat: (b) => fires.push({ id: b.id, at: clock.t }) });
    conductor.start();
    conductor.videoSample(play('p1', 0));
    clock.advanceTo(100 + impliedMs);
    conductor.videoSample({ side: 'p1', presentedPerf: 100 + impliedMs, mediaTimeS: 0.2 }); // implies impliedMs (14 by default)
    clock.advanceTo(150 + impliedMs);
    conductor.videoSample({ side: 'p1', presentedPerf: 150 + impliedMs, mediaTimeS: 0.3 }); // implies impliedMs
    clock.advanceTo(5000);
    const live = (kind: string) => fake.sources.filter((s) => s.kind === kind && s.stoppedAt === null).map((s) => Math.round(s.startMs * 10) / 10);
    const fireAt = (id: string) => fires.find((f) => f.id === id)?.at;
    return { conductor, live, fireAt };
  }

  it('latency 50: the whoosh has not started at 778.5, so contact 0 (+14) AND the whoosh (+14) move: sources and visual fires at the new times', () => {
    const r = refineRun(50);
    expect(r.conductor.vetoes).toEqual([]);
    expect(r.conductor.moves.map((m) => [m.beatId, m.fromPerf, m.toPerf])).toEqual([
      ['contact-0', 958.5, 972.5],
      ['swing', 898.5, 912.5],
    ]);
    expect(r.live('swing')).toEqual([872.5]); // the whoosh peaks 40 ms after its start: at 912.5, the moved beat
    expect(r.live('contact')).toEqual([972.5, 1218]); // contact 1 (unbound at 778.5) also took the new prediction
    expect([r.fireAt('swing'), r.fireAt('contact-0')]).toEqual([912.5, 972.5]);
  });

  it('latency 90: the whoosh is ALREADY PLAYING at 778.5 (its start 858.5 is behind the device clock): it cannot follow by any mechanism, so it keeps its time WITH its sound and is recorded (sounding); contact 0 still moves +14 (sound and sight)', () => {
    const r = refineRun(90);
    expect(r.conductor.vetoes.map((v) => [v.beatId, v.reason, v.fromPerf, v.toPerf])).toEqual([['swing', 'sounding', 898.5, 912.5]]);
    expect(r.conductor.moves.map((m) => [m.beatId, m.fromPerf, m.toPerf])).toEqual([['contact-0', 958.5, 972.5]]);
    expect(r.live('swing')).toEqual([858.5]); // the whoosh that was already playing: never stopped, never moved
    expect(r.live('contact')).toEqual([972.5, 1218]);
    expect([r.fireAt('swing'), r.fireAt('contact-0')]).toEqual([898.5, 972.5]); // each beat's sight is with its own sound
  });

  it('a LARGE shift (+60): the whoosh moved +60 peaks at 958.5, which is AFTER contact 0 - 10 by contact 0 OLD time (948.5) but well before it by its NEW time (1008.5). The E-L1 check is made against the moved contact 0 (move context), so the group moves: sound and sight', () => {
    const r = refineRun(50, 60);
    expect(r.conductor.vetoes).toEqual([]);
    expect(r.conductor.moves.map((m) => [m.beatId, m.fromPerf, m.toPerf])).toEqual([
      ['contact-0', 958.5, 1018.5],
      ['exert', 708.5, 768.5], // 60 >= the early-refinement minimum: it lands at the third frame (210), while the exert can still follow
      ['swing', 898.5, 958.5],
    ]);
    expect(r.live('swing')).toEqual([918.5]);
    expect(r.live('contact')[0]).toBe(1018.5);
    expect([r.fireAt('swing'), r.fireAt('contact-0')]).toEqual([958.5, 1018.5]);
  });
});

// ---- WI-5b-R5, clip clash: each side's whoosh sits at its OWN strike (garg vs garg: swing-p1 521.5, swing-p2 581.5, clash 641.5);
// at clash - 180 (461.5) p1's whoosh (start 521.5 - 40 - 50 = 431.5) is already playing, so the refinement runs at 521.5 - 120 = 401.5 ----
describe('useExchangeAudio: a clip-clash refinement reaches every whoosh before it starts (sight AND sound)', () => {
  function clashRun(latencyMs: number) {
    const clock = new FakeClock();
    const fake = fakeBackend(clock, latencyMs);
    setAudioBackendForTests(fake.backend);
    const outcome: ExchangeOutcome = { kind: 'clash' };
    const state: MatchState = { ...createMatch(), history: [{ p1: 'strike', p2: 'strike', outcome }] };
    const plan = planExchange(exchangeFactsFrom(state, outcome, NONE, false, gargoyle, gargoyle), { p1: 0, p2: 0 }, { accumulateHitstop: true });
    expect(plan.path).toBe('clipClash');
    const conductor = new ExchangeConductor(plan, clock);
    useExchangeAudio({ conductor, p1Id: 'gargoyle-spear', p2Id: 'gargoyle-spear' });
    const fires: Array<{ id: string; at: number }> = [];
    conductor.addConsumer({ onBeat: (b) => fires.push({ id: b.id, at: clock.t }) });
    conductor.start();
    clock.advanceTo(60);
    conductor.videoSample(play('p1', 40));
    clock.advanceTo(120);
    conductor.videoSample(play('p2', 100));
    for (let k = 1; k <= 3; k += 1) {
      const presented = 60 + 50 * k; // p1 frames implying anchor 60 (+20 on its first frame), before the early refinement time
      clock.advanceTo(presented);
      conductor.videoSample({ side: 'p1', presentedPerf: presented, mediaTimeS: ((presented - 60) * 2) / 1000 });
      conductor.videoSample({ side: 'p2', presentedPerf: presented + 60, mediaTimeS: ((presented - 60) * 2) / 1000 }); // p2: anchor 120 (+20)
    }
    clock.advanceTo(5000);
    const live = (kind: string) => fake.sources.filter((s) => s.kind === kind && s.stoppedAt === null).map((s) => Math.round(s.startMs * 10) / 10);
    return { conductor, live, fireAt: (id: string) => fires.find((f) => f.id === id)?.at };
  }

  it('latency 50: at 401.5 p1’s whoosh has not started, so the clash and BOTH whooshes move +20 as one group: no veto, sources and visuals at the new times', () => {
    const r = clashRun(50);
    expect(r.conductor.vetoes).toEqual([]);
    expect(r.conductor.moves.map((m) => [m.beatId, m.atPerf, m.fromPerf, m.toPerf])).toEqual([
      ['clash', 401.5, 641.5, 661.5],
      ['swing-p1', 401.5, 521.5, 541.5],
      ['swing-p2', 401.5, 581.5, 601.5],
    ]);
    expect([r.fireAt('swing-p1'), r.fireAt('swing-p2'), r.fireAt('clash')]).toEqual([541.5, 601.5, 661.5]);
    expect(r.live('swing')).toEqual([501.5, 561.5]); // each whoosh starts at its moved beat - 40 (pre-peak); none left at its old time
  });
});

// ---- WI-5b-R6 ruling 2, THE FIXTURE (round-5 exchange 1005: gargoyle-spear special #1 on a KO, attacker p2, first frame at +1440),
// both sides asserted: the SOUND (every source the scheduler starts) and the SIGHT (every visual fire) ----
describe('useExchangeAudio: a clip whose first frame comes 1.4 s late is HELD: sound and sight bind on the picture (WI-5b-R6)', () => {
  function ex1005Run(firstFrameAnchor: number | null) {
    const clock = new FakeClock();
    const fake = fakeBackend(clock, 50);
    setAudioBackendForTests(fake.backend);
    const outcome: ExchangeOutcome = { kind: 'hit', winner: 'p2', move: 'block', loserMove: 'strike' };
    const state: MatchState = { ...createMatch(), roundOver: 'p2', history: [{ p1: 'strike', p2: 'block', outcome }] };
    const plan = planExchange(exchangeFactsFrom(state, outcome, NONE, false, thorn, gargoyle), { p1: 0, p2: 1 }, { accumulateHitstop: true });
    expect([plan.attacker, plan.attackerState, plan.attackerTake, plan.firstContactMs.p2]).toEqual(['p2', 'special', 1, 625]);
    const conductor = new ExchangeConductor(plan, clock);
    useExchangeAudio({ conductor, p1Id: 'thorn-warden', p2Id: 'gargoyle-spear' });
    const fires: Array<{ id: string; at: number }> = [];
    conductor.addConsumer({ onBeat: (b) => fires.push({ id: b.id, at: clock.t }) });
    conductor.start();
    if (firstFrameAnchor !== null) {
      clock.advanceTo(firstFrameAnchor);
      conductor.videoSample({ side: 'p2', presentedPerf: firstFrameAnchor, mediaTimeS: 0 }); // the seek frame
      clock.advanceTo(firstFrameAnchor + 20);
      conductor.videoSample({ side: 'p2', presentedPerf: firstFrameAnchor + 20, mediaTimeS: 0.04 }); // first PLAYING frame
    }
    clock.advanceTo(6000);
    return { conductor, plan, fires, sources: fake.sources };
  }

  it('first frame at +1440: NO source and NO visual before the frame; contact 0 SOUNDS and FIRES at its picture (2065), the KO layer with it', () => {
    const r = ex1005Run(1440);
    expect(r.conductor.silent).toBe(false);
    expect(r.sources.length).toBeGreaterThan(0);
    expect(Math.min(...r.sources.map((s) => s.createdAt))).toBeGreaterThanOrEqual(1460); // nothing scheduled while held
    expect(Math.min(...r.fires.map((f) => f.at))).toBeGreaterThanOrEqual(1440);
    const c0 = r.fires.find((f) => f.id === 'contact-0')?.at;
    expect(c0).toBe(1440 + 625); // the picture of contact 0 (round 5: 638)
    const impacts = r.sources.filter((s) => s.kind === 'contact' || s.kind === 'koSweet');
    expect(impacts.length).toBeGreaterThanOrEqual(2);
    for (const s of impacts) expect(s.startMs, s.id).toBe(2065); // sound on the picture, not 1.4 s before it
    for (const s of r.sources) expect(s.startMs + 0.5, s.id).toBeGreaterThanOrEqual(1440); // no source at all before the clip exists
  });

  it('no frame within the hold (expiry 1615): the exchange is SILENT (no source at all) and its fx run on the expiry anchor (contact 0 at 2240)', () => {
    const r = ex1005Run(null);
    expect(r.conductor.silent).toBe(true);
    expect(r.sources).toEqual([]);
    expect(r.fires.find((f) => f.id === 'contact-0')?.at).toBe(2240);
  });

  it('control: a first frame inside the deadline is the ordinary path: no hold, contact 0 sounds at anchor + 625', () => {
    const r = ex1005Run(20);
    expect(r.conductor.holds).toEqual([]);
    expect(r.fires.find((f) => f.id === 'contact-0')?.at).toBe(20 + 625);
    expect(r.sources.filter((s) => s.kind === 'contact').map((s) => s.startMs)).toEqual([645]);
  });
});

// ---- WI-5b-R7 MED B, the SOUND side: the clash stays (p2 sets it), p1's frames imply +15: p1's whoosh source moves with its beat ----
describe('useExchangeAudio: a still clash no longer drops its whoosh move (WI-5b-R7 MED B)', () => {
  it('latency 50: swing-p1 moves 521.5 -> 536.5 for sight AND sound (one live p1 whoosh, started at 496.5); the clash sounds at 641.5', () => {
    const clock = new FakeClock();
    const fake = fakeBackend(clock, 50);
    setAudioBackendForTests(fake.backend);
    const outcome: ExchangeOutcome = { kind: 'clash' };
    const state: MatchState = { ...createMatch(), history: [{ p1: 'strike', p2: 'strike', outcome }] };
    const plan = planExchange(exchangeFactsFrom(state, outcome, NONE, false, gargoyle, gargoyle), { p1: 0, p2: 0 }, { accumulateHitstop: true });
    const conductor = new ExchangeConductor(plan, clock);
    useExchangeAudio({ conductor, p1Id: 'gargoyle-spear', p2Id: 'gargoyle-spear' });
    const fires: Array<{ id: string; at: number }> = [];
    conductor.addConsumer({ onBeat: (b) => fires.push({ id: b.id, at: clock.t }) });
    conductor.start();
    clock.advanceTo(60);
    conductor.videoSample(play('p1', 40));
    clock.advanceTo(120);
    conductor.videoSample(play('p2', 100));
    for (const at of [150, 200, 250]) {
      clock.advanceTo(at);
      conductor.videoSample({ side: 'p1', presentedPerf: at, mediaTimeS: ((at - 55) * 2) / 1000 });
    }
    clock.advanceTo(5000);
    expect(conductor.moves.map((m) => [m.beatId, m.toPerf])).toEqual([['swing-p1', 536.5]]);
    expect(conductor.vetoes).toEqual([]);
    expect(fires.find((f) => f.id === 'swing-p1')?.at).toBe(536.5);
    const liveSwings = fake.sources.filter((x) => x.kind === 'swing' && x.stoppedAt === null).map((x) => Math.round(x.startMs * 10) / 10);
    expect(liveSwings).toContain(496.5); // p1's whoosh, moved with its beat (peak 536.5)
    expect(liveSwings).not.toContain(481.5); // ...and not left at its old time
    expect(fires.find((f) => f.id === 'clash')?.at).toBe(641.5);
  });
});

// ---- WI-5b-R7 ruling 3 (MED C), the SOUND side of the resolved-late twin: thorn throw, first frame at +900 (anchor 880, bound 901.5) ----
describe('useExchangeAudio: a contact clamped ahead of its picture after a late hold is SILENT (WI-5b-R7 MED C)', () => {
  it('contact 0 sounds on its picture (1838.5); contact 1, clamped to 1860 while its picture is at 2184, has NO source; both fire for sight', () => {
    const { clock, conductor, sources, fires } = setup(hitPlan(thorn, gargoyle, 'p1', 'throw', false));
    conductor.start();
    clock.advanceTo(900);
    conductor.videoSample({ side: 'p1', presentedPerf: 900, mediaTimeS: 0.04 });
    clock.advanceTo(5000);
    const impacts = sources.filter((x) => x.kind === 'contact').map((x) => Math.round(x.startMs * 10) / 10);
    expect(impacts).toEqual([1838.5]); // round 6: [1838.5, 1860] - the second one 324 ms ahead of its picture
    expect(fires.find((f) => f.id === 'contact-1')?.at).toBe(1860);
    expect(conductor.heldExpired).toBe(1);
    for (const s of sources) expect(s.startMs + 0.5, s.id).toBeGreaterThanOrEqual(880); // nothing before the clip existed
  });
});

// ---- WI-5b-R8 (verifier MAJOR 1), the SOUND side: after a hold, contact 1 bound UNCLAMPED (its source scheduled at 1844), then a
// re-anchor puts its picture past the window (+30 -> 1874 > 1860): its scheduled source is CANCELLED by cue id, none sounds at 1860 ----
describe('useExchangeAudio: a bound contact clamped by a later re-anchor after a hold loses its scheduled sound (WI-5b-R8)', () => {
  function scenario(correction: number) {
    const { clock, conductor, sources, fires } = setup(hitPlan(thorn, gargoyle, 'p1', 'throw', false));
    conductor.start();
    clock.advanceTo(660);
    conductor.videoSample({ side: 'p1', presentedPerf: 660, mediaTimeS: 0.04 }); // anchor 640, held since 150
    clock.advanceTo(1593.5);
    conductor.videoSample({ side: 'p1', presentedPerf: 1593.5, mediaTimeS: 1.917 }); // contact 0's frame on time
    clock.advanceTo(1800);
    const picture1 = 640 + 1204 + correction;
    conductor.videoSample({ side: 'p1', presentedPerf: 1800, mediaTimeS: (2208 - (picture1 - 1800) * 2) / 1000 });
    clock.advanceTo(5000);
    const contacts = sources.filter((x) => x.kind === 'contact');
    return { conductor, fires, contacts };
  }

  it('+30: the source scheduled for contact 1 at 1844 is STOPPED (cancelled at 1800, before it started); no contact source lives at 1860; the visual still fires at 1860', () => {
    const r = scenario(30);
    const c1 = r.contacts.find((x) => Math.round(x.startMs) === 1844);
    expect(c1).toBeDefined(); // it WAS scheduled (bound unclamped after the hold)
    expect(c1?.stoppedAt).toBe(1800);
    expect(r.contacts.filter((x) => x.stoppedAt === null).map((x) => Math.round(x.startMs * 10) / 10)).toEqual([1598.5]); // only contact 0
    expect(r.fires.find((f) => f.id === 'contact-1')?.at).toBe(1860);
    expect(r.conductor.beatSilent('contact-1')).toBe(true);
  });

  it('twin: +10 (picture 1854 inside the window): contact 1 moves WITH its sound (one live source at 1854)', () => {
    const r = scenario(10);
    expect(r.contacts.filter((x) => x.stoppedAt === null).map((x) => Math.round(x.startMs * 10) / 10)).toEqual([1598.5, 1854]);
    expect(r.fires.find((f) => f.id === 'contact-1')?.at).toBe(1854);
  });
});

// ---- WI-5c ruling 1, through the REAL scheduler: a stall detected after the source started (it is recorded leadStarted, NOT cut) and the
// fx of the silenced beat still follow the picture; a stall detected before the start cuts the source ----
describe('useExchangeAudio: a mid-clip stall (WI-5c ruling 1) with a 50 ms output latency', () => {
  /** thorn throw (contacts 958.5 / 1204), frames at the nominal rate up to contact 0's frame, the freeze, frames after the resume at
   *  `after`, then NO frame until `resumeAt`, where the clip resumes from where it stopped (its contact 1 picture moves later). */
  function stalled(after: readonly number[], resumeAt: number) {
    const clock = new FakeClock();
    const fake = fakeBackend(clock, 50);
    setAudioBackendForTests(fake.backend);
    const plan = hitPlan(thorn, gargoyle, 'p1', 'throw', false);
    const conductor = new ExchangeConductor(plan, clock);
    const fires: Array<{ id: string; at: number }> = [];
    const stop = useExchangeAudio({ conductor, p1Id: 'thorn-warden', p2Id: 'gargoyle-spear' });
    conductor.addConsumer({ onBeat: (b) => fires.push({ id: b.id, at: clock.t }) });
    conductor.start();
    const feed = (t: number, m: number): void => {
      clock.advanceTo(t);
      conductor.videoSample({ side: 'p1', presentedPerf: t, mediaTimeS: m / 1000 });
    };
    for (let m = 40; m < 1917; m += 41.7) feed(m / 2, m);
    feed(958.5, 1917);
    const mediaAfter = (t: number): number => 1917 + 2 * (t - 1058.5);
    for (const t of after) feed(t, mediaAfter(t));
    const last = mediaAfter(after[after.length - 1]);
    for (let t = resumeAt; t <= resumeAt + 200; t += 20.85) feed(t, last + 2 * (t - resumeAt) + 41.7);
    clock.advanceTo(5000);
    const picture1 = resumeAt + (2208 - (last + 41.7)) / 2;
    return { conductor, fires, sources: fake.sources, stop, picture1 };
  }

  it('detected 6 ms AFTER contact 1`s source started (it is audible): recorded leadStarted, the source keeps playing, and its fx still follow the picture', () => {
    const r = stalled([1062, 1083, 1104, 1110], 1290); // no frame after 1110: the watchdog fires at 1160; the throw source started at 1154
    expect(r.conductor.leads).toEqual([{ beatId: 'contact-1', atPerf: 1160, started: true }]);
    const throw1 = r.sources.filter((s) => s.id === 'throw').sort((a, b) => a.startMs - b.startMs)[1];
    expect(throw1.startMs).toBeCloseTo(1204, 6);
    expect(throw1.stoppedAt).toBeNull(); // NOT cut: it started > one render quantum ago
    const fire1 = r.fires.find((f) => f.id === 'contact-1')?.at as number;
    expect(Math.abs(fire1 - r.picture1)).toBeLessThan(1); // the fx follow the picture (the audio does not object to a silenced beat)
    r.stop();
  });

  it('control: detected BEFORE the source started: the chase moves contact 1 WITH its sound (nothing silenced), sight and sound on the picture', () => {
    const r = stalled([1062, 1083], 1290); // no frame after 1083: the watchdog fires at 1133, contact 1 is chased (its source moves)
    expect(r.conductor.leads).toEqual([]); // the chase moved it WITH its sound: nothing had to be silenced
    const fire1 = r.fires.find((f) => f.id === 'contact-1')?.at as number;
    const live = r.sources.filter((s) => s.id === 'throw' && s.stoppedAt === null).map((s) => s.startMs);
    expect(Math.abs(fire1 - r.picture1)).toBeLessThan(1);
    expect(live.some((ms) => Math.abs(ms - fire1) < 0.001)).toBe(true); // the sound sits on the moved beat
    r.stop();
  });
});
