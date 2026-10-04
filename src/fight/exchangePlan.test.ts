// exchangePlan tests (AUDIO-SPEC r3 G1). All expected values are REAL ms; anchor = resolveStart = 0
// unless a case says otherwise. Cases (1)-(8) follow the spec's numbering. The golden "no behaviour
// change" test lives in src/ui/exchangePlanGolden.test.ts because it must read FightExperience.tsx.
import { describe, expect, it } from 'vitest';
import { FIGHTERS } from '../characters';
import { clipVariants } from '../characters/types';
import type { FighterDef, FighterState } from '../characters/types';
import { createMatch } from '../engine/fightEngine';
import type { ExchangeOutcome, MatchState, Move } from '../engine/fightEngine';
import { CHO, CLIP_RATE, PLAN_RESOLVE_HIT_MS, PLAN_RESOLVE_KO_MS } from './choreoConsts';
import { exchangeFactsFrom } from './exchangeFacts';
import type { CampaignAudioFacts, ExchangeFacts } from './exchangeFacts';
import { deriveContactTimes, planExchange, resolveBeatTimes } from './exchangePlan';
import type { ExchangePlan, ResolvedBeat, Side } from './exchangePlan';

const NONE: CampaignAudioFacts = { absorbed: false, defenseKind: null, guarded: false };
const NO_CLIPS: FighterDef = { id: 'noclip', name: 'NOCLIP', still: '', faces: 'right', clips: {}, quotes: [] };
const LOSE: Record<Move, Move> = { strike: 'throw', throw: 'block', block: 'strike' };

const fighter = (id: string): FighterDef => {
  const d = FIGHTERS[id];
  if (!d) throw new Error(`no fighter ${id}`);
  return d;
};

function hitFacts(
  p1: FighterDef,
  p2: FighterDef,
  winner: Side,
  move: Move,
  roundEnding: boolean,
  extra: { campaign?: CampaignAudioFacts; reduced?: boolean } = {},
): ExchangeFacts {
  const outcome: ExchangeOutcome = { kind: 'hit', winner, move, loserMove: LOSE[move] };
  const record = winner === 'p1' ? { p1: move, p2: LOSE[move] } : { p1: LOSE[move], p2: move };
  const state: MatchState = { ...createMatch(), roundOver: roundEnding ? winner : undefined, history: [{ ...record, outcome }] };
  return exchangeFactsFrom(state, outcome, extra.campaign ?? NONE, extra.reduced ?? false, p1, p2);
}

function clashFacts(p1: FighterDef, p2: FighterDef, move: Move, reduced = false): ExchangeFacts {
  const outcome: ExchangeOutcome = { kind: 'clash' };
  const state: MatchState = { ...createMatch(), history: [{ p1: move, p2: move, outcome }] };
  return exchangeFactsFrom(state, outcome, NONE, reduced, p1, p2);
}

const at = (res: ResolvedBeat[], id: string): number => {
  const b = res.find((x) => x.id === id);
  if (!b) throw new Error(`no beat ${id} in [${res.map((x) => x.id).join(', ')}]`);
  return b.absMs;
};
const contacts = (res: ResolvedBeat[]): number[] => res.filter((b) => b.kind === 'contact').map((b) => b.absMs);

describe('exchangePlan: spec cases (1)-(7)', () => {
  it('(1) thorn attack_throw#0 [1917,2208]: contacts, swing and exert; the i*H drift term is a flag, default OFF', () => {
    const thorn = fighter('thorn-warden');
    expect(clipVariants(thorn, 'attack_throw')[0].contacts).toEqual([1917, 2208]); // fixture precondition
    const facts = hitFacts(thorn, thorn, 'p1', 'throw', false);
    const on = planExchange(facts, { p1: 0, p2: 0 }, { accumulateHitstop: true });
    const r = resolveBeatTimes(on);
    expect(on.path).toBe('clipHit');
    expect(contacts(r)).toEqual([958.5, 1204]);
    expect(at(r, 'swing')).toBe(898.5);
    expect(at(r, 'exert')).toBe(708.5);
    // default = nominal mode = today's schedule (no i*H): 1104, not 1204
    const off = planExchange(facts, { p1: 0, p2: 0 });
    expect(off.accumulateHitstop).toBe(false);
    expect(contacts(resolveBeatTimes(off))).toEqual([958.5, 1104]);
  });

  it('(2) ir37 special#0 KO [250,1125]: start/exert at 0, release 65, contacts, koCall', () => {
    const ir37 = fighter('ir37-pink-tessen');
    expect(clipVariants(ir37, 'special')[0].contacts).toEqual([250, 1125]);
    const plan = planExchange(hitFacts(ir37, ir37, 'p1', 'strike', true), { p1: 0, p2: 0 }, { accumulateHitstop: true });
    const r = resolveBeatTimes(plan);
    expect(plan.attackerState).toBe('special');
    expect(plan.specialUrl).toBe(clipVariants(ir37, 'special')[0].url);
    expect(plan.hitstopMs).toBe(120);
    expect(at(r, 'start')).toBe(0);
    expect(at(r, 'exert')).toBe(0);
    expect(at(r, 'swing')).toBe(65);
    expect(contacts(r)).toEqual([125, 682.5]);
    expect(at(r, 'koCall')).toBe(682.5 + 120 + 150); // 952.5
    const finalContact = plan.beats.find((b) => b.id === 'contact-1');
    expect(finalContact?.final).toBe(true);
    expect(finalContact?.heavy).toBe(true);
    expect(plan.beats.find((b) => b.id === 'contact-0')?.heavy).toBe(false);
  });

  it('(3) eclipse attack_block#0 [3167] block-counter: exert, parry (no swing), contact', () => {
    const eclipse = fighter('eclipse-ofuda');
    const take = clipVariants(eclipse, 'attack_block')[0];
    expect(take.contacts ?? [take.contactMs]).toEqual([3167]);
    const plan = planExchange(hitFacts(eclipse, eclipse, 'p1', 'block', false), { p1: 0, p2: 0 });
    const r = resolveBeatTimes(plan);
    expect(contacts(r)).toEqual([1583.5]);
    expect(at(r, 'parry')).toBe(1493.5);
    expect(at(r, 'exert')).toBe(1333.5);
    expect(plan.beats.some((b) => b.kind === 'swing')).toBe(false);
  });

  it('(4) clash sora strike#0 (2667) vs gargoyle strike#0 (1083): the meeting point clamps to 1280', () => {
    const sora = fighter('sora-yari');
    const garg = fighter('gargoyle-spear');
    const raw = (d: FighterDef) => {
      const c = clipVariants(d, 'attack_strike')[0];
      return c.contacts?.[0] ?? c.contactMs;
    };
    expect([raw(sora), raw(garg)]).toEqual([2667, 1083]);
    const plan = planExchange(clashFacts(sora, garg, 'strike'), { p1: 0, p2: 0 });
    expect(plan.path).toBe('clipClash');
    const r = resolveBeatTimes(plan);
    expect(at(r, 'clash')).toBe(Math.min(1333.5, 1280));
    expect(r.find((b) => b.id === 'clash')?.clamped).toBe(true);
    expect(at(r, 'swing-p1')).toBe(1220); // sora
    expect(at(r, 'swing-p2')).toBe(481.5); // gargoyle
  });

  it('(5) lich attack_block#1, anchor 150, non-KO: contact clamped to 1860 (the spec swing / exert values)', () => {
    const lich = fighter('lich-scythe');
    const take = clipVariants(lich, 'attack_block')[1];
    expect(take.contacts ?? [take.contactMs]).toEqual([3667]);
    const plan = planExchange(hitFacts(lich, lich, 'p1', 'block', false), { p1: 1, p2: 0 });
    const r = resolveBeatTimes(plan, { anchorMs: 150 });
    const c = r.find((b) => b.id === 'contact-0');
    expect(c?.absMs).toBe(1860);
    expect(c?.clamped).toBe(true);
    // lich attack_block is a block-counter, so its pre-contact beat is the parry (90 before), not a swing
    expect(at(r, 'parry')).toBe(1860 - 90);
    expect(at(r, 'exert')).toBe(1610);
    // the clamp is the A2 guard on ABSOLUTE time: the same take with anchor 0 is untouched
    const r0 = resolveBeatTimes(plan);
    expect(r0.find((b) => b.id === 'contact-0')).toMatchObject({ absMs: 1833.5, clamped: false });
  });

  it('(5b) the same clamp on a strike-family take gives the spec swing value 1800', () => {
    // A synthetic strike take with the lich take-1 contact, so a "swing" (not a parry) is observed.
    const clip = { url: 'x', cal: { h: 1, bottom: 0, left: 50 }, contactMs: 3667 };
    const def: FighterDef = { ...NO_CLIPS, id: 'synthetic', clips: { attack_strike: clip, hit: clip } };
    const plan = planExchange(hitFacts(def, def, 'p1', 'strike', false), { p1: 0, p2: 0 });
    const r = resolveBeatTimes(plan, { anchorMs: 150 });
    expect(at(r, 'contact-0')).toBe(1860);
    expect(at(r, 'swing')).toBe(1800);
    expect(at(r, 'exert')).toBe(1610);
  });

  it('(6) CSS times are exactly 120 / 330 / 120-210 / 120, derived from choreoConsts', () => {
    const slam = CHO.LUNGE_MS + CHO.GRAB_CYCLES * CHO.GRAB_CYCLE_MS;
    expect([CHO.LUNGE_MS, slam, CHO.LUNGE_MS + CHO.BLOCK_TINK_MS]).toEqual([120, 330, 210]);
    const strike = planExchange(hitFacts(NO_CLIPS, NO_CLIPS, 'p1', 'strike', false), { p1: 0, p2: 0 });
    expect(strike.path).toBe('cssStrike');
    const rs = resolveBeatTimes(strike);
    expect([at(rs, 'swing'), at(rs, 'contact-0')]).toEqual([0, 120]);
    const thr = planExchange(hitFacts(NO_CLIPS, NO_CLIPS, 'p2', 'throw', false), { p1: 0, p2: 0 });
    expect(thr.path).toBe('cssThrow');
    const rt = resolveBeatTimes(thr);
    expect([at(rt, 'swing'), at(rt, 'contact-0')]).toEqual([120, 330]); // grab, slam
    const blk = planExchange(hitFacts(NO_CLIPS, NO_CLIPS, 'p1', 'block', false), { p1: 0, p2: 0 });
    expect(blk.path).toBe('cssBlock');
    const rb = resolveBeatTimes(blk);
    expect([at(rb, 'swing'), at(rb, 'parry'), at(rb, 'contact-0')]).toEqual([0, 120, 210]);
    const clash = planExchange(clashFacts(NO_CLIPS, NO_CLIPS, 'strike'), { p1: 0, p2: 0 });
    expect(clash.path).toBe('cssClash');
    const rc = resolveBeatTimes(clash);
    expect([at(rc, 'swing-p1'), at(rc, 'swing-p2'), at(rc, 'clash')]).toEqual([0, 0, 120]);
    // a CSS beat is never clamped, and a non-zero anchor just shifts it
    expect(resolveBeatTimes(strike, { anchorMs: 16 }).map((b) => b.absMs)).toEqual([16, 136]);
    expect(rs.every((b) => !b.clamped)).toBe(true);
    // a round-ending CSS hit carries the KO call 120 + 150 after the contact
    const ko = planExchange(hitFacts(NO_CLIPS, NO_CLIPS, 'p1', 'strike', true), { p1: 0, p2: 0 });
    expect(at(resolveBeatTimes(ko), 'koCall')).toBe(120 + 120 + 150);
  });

  it('(7a) reduced path has no swing or exert and keeps the CSS-family contact / parry / clash times', () => {
    const garg = fighter('gargoyle-spear');
    const strike = planExchange(hitFacts(garg, garg, 'p1', 'strike', false, { reduced: true }), { p1: 0, p2: 0 });
    expect(strike.path).toBe('reduced');
    expect(strike.beats.map((b) => b.kind)).toEqual(['contact']);
    expect(contacts(resolveBeatTimes(strike))).toEqual([120]);
    const throwP = planExchange(hitFacts(garg, garg, 'p1', 'throw', false, { reduced: true }), { p1: 0, p2: 0 });
    expect(contacts(resolveBeatTimes(throwP))).toEqual([330]);
    const block = planExchange(hitFacts(garg, garg, 'p1', 'block', false, { reduced: true }), { p1: 0, p2: 0 });
    expect(block.beats.map((b) => b.kind)).toEqual(['parry', 'contact']);
    expect(resolveBeatTimes(block).map((b) => b.absMs)).toEqual([120, 210]);
    const ko = planExchange(hitFacts(garg, garg, 'p1', 'strike', true, { reduced: true }), { p1: 0, p2: 0 });
    expect(ko.beats.map((b) => b.kind)).toEqual(['contact', 'koCall']);
    const clash = planExchange(clashFacts(garg, garg, 'strike', true), { p1: 0, p2: 0 });
    expect(clash.path).toBe('reduced');
    expect(clash.beats.map((b) => b.kind)).toEqual(['clash']);
    for (const p of [strike, throwP, block, ko, clash]) {
      expect(p.beats.some((b) => b.kind === 'swing' || b.kind === 'exert')).toBe(false);
    }
  });

  it('(7b) shield path: no KO or koCall, still applies i*H when the flag is on; shield + round end is refused', () => {
    const thorn = fighter('thorn-warden');
    const shield: CampaignAudioFacts = { absorbed: true, defenseKind: 'shield', guarded: false };
    const facts = hitFacts(thorn, thorn, 'p1', 'throw', false, { campaign: shield });
    const plan = planExchange(facts, { p1: 0, p2: 0 }, { accumulateHitstop: true });
    expect(plan.absorb).toBe('shield');
    expect(plan.defenderState).toBe('idle'); // the defended fighter plays no hit reaction
    expect(plan.beats.some((b) => b.kind === 'koCall' || b.heavy)).toBe(false);
    expect(contacts(resolveBeatTimes(plan))).toEqual([958.5, 1204]);
    expect(() => planExchange(hitFacts(thorn, thorn, 'p1', 'throw', true, { campaign: shield }), { p1: 0, p2: 0 })).toThrow();
  });

  it('(7c) bulk === guard === none: deep-equal plans', () => {
    const thorn = fighter('thorn-warden');
    const lich = fighter('lich-scythe');
    for (const [a, d, move, ro] of [
      [thorn, lich, 'throw', false],
      [lich, thorn, 'block', false],
      [thorn, thorn, 'strike', true],
    ] as const) {
      const base = planExchange(hitFacts(a, d, 'p1', move, ro), { p1: 0, p2: 0 });
      const bulk = planExchange(
        hitFacts(a, d, 'p1', move, ro, { campaign: { absorbed: true, defenseKind: 'bulk', guarded: false } }),
        { p1: 0, p2: 0 },
      );
      const guard = planExchange(
        hitFacts(a, d, 'p1', move, ro, { campaign: { absorbed: false, defenseKind: null, guarded: true } }),
        { p1: 0, p2: 0 },
      );
      const both = planExchange(
        hitFacts(a, d, 'p1', move, ro, { campaign: { absorbed: true, defenseKind: 'bulk', guarded: true } }),
        { p1: 0, p2: 0 },
      );
      expect(bulk).toEqual(base);
      expect(guard).toEqual(base);
      expect(both).toEqual(base);
      expect(bulk.absorb).toBe('none');
    }
    // positive control: shield genuinely differs from none, so the equality above is not vacuous
    const shield = planExchange(
      hitFacts(thorn, lich, 'p1', 'throw', false, { campaign: { absorbed: true, defenseKind: 'shield', guarded: false } }),
      { p1: 0, p2: 0 },
    );
    expect(shield).not.toEqual(planExchange(hitFacts(thorn, lich, 'p1', 'throw', false), { p1: 0, p2: 0 }));
  });
});

// ---------------------------------------------------------------------------------------------
// (8) THE SWEEP. Every registered take of all 12 fighters x anchor latency L0 in {0,150} x
// {non-KO hit, KO hit, clash}. The clamped set must EQUAL the frozen A2 table, member for member.
// ---------------------------------------------------------------------------------------------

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

/** The frozen A2 table (AUDIO-SPEC r3). Edit ONLY with Tim's retime decision, never to make this pass. */
const FROZEN: Record<string, { hit: string[]; ko: string[]; clash: string[] }> = {
  '0': {
    hit: [],
    ko: [],
    clash: [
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
    ],
  },
  '150': {
    hit: [entry('lich', 'attack_block', 0), entry('lich', 'attack_block', 1)],
    ko: [],
    clash: [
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
      entry('hollow', 'attack_strike', 0),
      entry('ir37', 'attack_throw', 1),
      entry('satoshi', 'attack_block', 1),
    ],
  },
};

const withoutSpecial = (d: FighterDef): FighterDef => {
  const clips = { ...d.clips };
  delete clips.special;
  return { ...d, clips };
};

interface Sweep {
  hit: string[];
  ko: string[];
  koAttackTakes: string[];
  clash: string[];
  swept: number;
  everyBeatFits: boolean;
  /** Hypothetical only: attack takes played in the KO window by a fighter that DOES ship a special. */
  koCallOvershoot: Record<string, number>;
}

function sweep(L0: number): Sweep {
  const out: Sweep = { hit: [], ko: [], koAttackTakes: [], clash: [], swept: 0, everyBeatFits: true, koCallOvershoot: {} };
  // Every resolved beat + H must fit in W - 40. `koCall` is checked too unless the caller says it is
  // hypothetical (see below), in which case it is excluded here and reported by name instead.
  const fits = (plan: ExchangePlan, res: ResolvedBeat[], includeKoCall = true): void => {
    for (const b of res) {
      if (b.kind === 'koCall' && !includeKoCall) continue;
      if (b.absMs + plan.hitstopMs > plan.windowMs - 40) out.everyBeatFits = false;
    }
  };
  for (const [id, def] of Object.entries(FIGHTERS)) {
    for (const move of MOVES) {
      const state = ATTACK[move];
      clipVariants(def, state).forEach((_, take) => {
        out.swept += 1;
        const key = `${id}|${state}|${take}`;
        // non-KO hit (defender = itself: every fighter ships `hit`, asserted below)
        const hitPlan = planExchange(hitFacts(def, def, 'p1', move, false), { p1: take, p2: 0 });
        expect(hitPlan.path).toBe('clipHit');
        const hitRes = resolveBeatTimes(hitPlan, { anchorMs: L0 });
        if (hitRes.some((b) => b.clamped)) out.hit.push(key);
        fits(hitPlan, hitRes);
        // KO window with the attack take itself (special stripped so the planner cannot swap it)
        const koPlan = planExchange(hitFacts(withoutSpecial(def), withoutSpecial(def), 'p1', move, true), { p1: take, p2: 0 });
        const koRes = resolveBeatTimes(koPlan, { anchorMs: L0 });
        if (koRes.some((b) => b.clamped)) out.koAttackTakes.push(key);
        // A fighter with no special (sora, thorn) REALLY plays this attack take on a KO: every beat incl. koCall
        // must fit. A fighter WITH a special never plays it, so there the koCall is hypothetical: excluded from
        // the fit check and its overshoot (if any) is recorded by name and pinned in the test.
        const playsAttackOnKo = clipVariants(def, 'special').length === 0;
        fits(koPlan, koRes, playsAttackOnKo);
        if (!playsAttackOnKo) {
          const call = koRes.find((b) => b.kind === 'koCall');
          const over = call ? call.absMs + koPlan.hitstopMs - (koPlan.windowMs - 40) : 0;
          if (over > 0) out.koCallOvershoot[key] = over; // ms past the bound; pinned exactly in the test
        }
        // clip clash, each take against itself so the clamp is attributable to this take alone
        const clashPlan = planExchange(clashFacts(def, def, move), { p1: take, p2: take });
        expect(clashPlan.path).toBe('clipClash');
        const clashRes = resolveBeatTimes(clashPlan, { anchorMs: L0 });
        if (clashRes.some((b) => b.clamped)) out.clash.push(key);
        fits(clashPlan, clashRes);
      });
    }
    // KO as the game plays it: a round-ending win by a fighter with `special` plays that special
    clipVariants(def, 'special').forEach((_, take) => {
      out.swept += 1;
      const plan = planExchange(hitFacts(def, def, 'p1', 'strike', true), { p1: take, p2: 0 });
      expect(plan.attackerState).toBe('special');
      const res = resolveBeatTimes(plan, { anchorMs: L0 });
      if (res.some((b) => b.clamped)) out.ko.push(`${id}|special|${take}`);
      fits(plan, res);
    });
  }
  return out;
}

const sameSet = (a: string[], b: string[]): boolean => {
  const x = [...a].sort();
  const y = [...b].sort();
  return x.length === y.length && x.every((v, i) => v === y[i]);
};

describe('exchangePlan (8): the sweep equals the frozen A2 clamped-take set', () => {
  it('every fighter ships `hit`, so every swept hit is a clip path (liveness of the sweep)', () => {
    for (const def of Object.values(FIGHTERS)) expect(clipVariants(def, 'hit').length).toBeGreaterThan(0);
    const total = Object.values(FIGHTERS).reduce(
      (n, d) => n + MOVES.reduce((m, mv) => m + clipVariants(d, ATTACK[mv]).length, 0) + clipVariants(d, 'special').length,
      0,
    );
    expect(total).toBeGreaterThan(40);
    expect(sweep(0).swept).toBe(total);
  });

  for (const L0 of [0, 150]) {
    it(`L0 = ${L0}: hit, KO and clash clamped sets equal the frozen table`, () => {
      const s = sweep(L0);
      const want = FROZEN[String(L0)];
      expect(s.hit.slice().sort()).toEqual(want.hit.slice().sort());
      expect(s.ko.slice().sort()).toEqual(want.ko.slice().sort());
      expect(s.koAttackTakes.slice().sort()).toEqual(want.ko.slice().sort());
      expect(s.clash.slice().sort()).toEqual(want.clash.slice().sort());
      expect(s.everyBeatFits).toBe(true); // every resolved beat + H <= W - 40 on the paths the game plays, koCall included
      // The explicit koCall bound: only the hypothetical lich attack_block#1 KO at a 150 ms anchor overshoots, by exactly 13.5 ms.
      // ...and its MAGNITUDE is pinned exactly, so a retune that grows the overshoot fails (1983.5 + 270 + 120 - 2360).
      expect(s.koCallOvershoot).toEqual(L0 === 150 ? { [entry('lich', 'attack_block', 1)]: 13.5 } : {});
    });
  }

  it('positive controls: the comparison detects a new member, a removed member, and a real clamp', () => {
    const s = sweep(150);
    const want = FROZEN['150'].clash;
    expect(sameSet(s.clash, want)).toBe(true);
    expect(sameSet(s.clash, [...want, entry('lich', 'attack_strike', 0)])).toBe(false); // new member fails
    expect(sameSet(s.clash, want.slice(1))).toBe(false); // removed member fails
    // the sweep really clamps when the anchor is late: a 600 ms latency clamps a strict superset
    const late = sweep(600);
    expect(late.clash.length).toBeGreaterThan(s.clash.length);
    for (const k of s.clash) expect(late.clash).toContain(k);
    expect(late.hit.length).toBeGreaterThan(s.hit.length);
  });
});

describe('exchangePlan: take picks and deriveContactTimes', () => {
  it('a take pick that does not exist is refused (fail-closed), not clamped to a neighbour', () => {
    const thorn = fighter('thorn-warden');
    const n = clipVariants(thorn, 'attack_throw').length;
    expect(() => planExchange(hitFacts(thorn, thorn, 'p1', 'throw', false), { p1: n, p2: 0 })).toThrow(RangeError);
    expect(() => planExchange(hitFacts(thorn, thorn, 'p1', 'throw', false), { p1: -1, p2: 0 })).toThrow(RangeError);
  });

  it('winner p2 maps the attacker clock and the picks to the p2 side', () => {
    const thorn = fighter('thorn-warden');
    const lich = fighter('lich-scythe');
    const plan = planExchange(hitFacts(lich, thorn, 'p2', 'throw', false), { p1: 0, p2: 1 });
    expect(plan.attacker).toBe('p2');
    expect(plan.defender).toBe('p1');
    expect(plan.attackerTake).toBe(1);
    expect(plan.beats.filter((b) => b.kind !== 'koCall').every((b) => b.clock === 'p2')).toBe(true);
  });

  it('deriveContactTimes keeps the combo-string semantics (scale, clamp, supersede, default)', () => {
    expect(deriveContactTimes({ contactMs: 800 }, 100000, 100)).toEqual([400]);
    expect(deriveContactTimes({}, 100000, 100)).toEqual([800]);
    expect(deriveContactTimes({ contacts: [400], contactMs: 5000 }, 100000, 100)).toEqual([200]);
    expect(deriveContactTimes({ contactMs: 1000 }, 500, 100)).toEqual([360]);
    expect(CLIP_RATE).toBe(2);
  });

  it('the window mirrors are what the clamp uses (non-KO latest 1860, KO latest 2240)', () => {
    expect(PLAN_RESOLVE_HIT_MS - CHO.HITSTOP_MS - 40).toBe(1860);
    expect(PLAN_RESOLVE_KO_MS - CHO.KO_HITSTOP_MS - 40).toBe(2240);
  });
});
