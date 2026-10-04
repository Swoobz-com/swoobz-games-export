import { describe, expect, it } from 'vitest';
import { FIGHTERS } from '../characters';
import { applyExchange, createMatch, resolveExchange } from '../engine/fightEngine';
import type { ExchangeOutcome, MatchState, Move } from '../engine/fightEngine';
import { EXCHANGE_FACTS_KEYS, exchangeFactsFrom } from './exchangeFacts';
import type { AbsorbFact, CampaignAudioFacts, ExchangeFacts } from './exchangeFacts';

const P1 = FIGHTERS['gargoyle-spear'];
const P2 = FIGHTERS['sora-yari'];
const NONE: CampaignAudioFacts = { absorbed: false, defenseKind: null, guarded: false };

function played(p1: Move, p2: Move): { state: MatchState; outcome: ExchangeOutcome } {
  const state = applyExchange(createMatch(), p1, p2);
  return { state, outcome: resolveExchange(p1, p2) };
}

describe('exchangeFactsFrom', () => {
  it('maps shield / bulk / guard / none from campaignAudioFacts', () => {
    const { state, outcome } = played('strike', 'throw');
    const f = (c: CampaignAudioFacts) => exchangeFactsFrom(state, outcome, c, false, P1, P2);
    expect(f(NONE).absorb).toBe('none');
    expect(f({ absorbed: true, defenseKind: 'shield', guarded: false }).absorb).toBe('shield');
    expect(f({ absorbed: true, defenseKind: 'bulk', guarded: false }).absorb).toBe('bulk');
    // a defense kind with no absorb this exchange is `none`; so is absorbed with no known kind
    expect(f({ absorbed: false, defenseKind: 'shield', guarded: false }).absorb).toBe('none');
    expect(f({ absorbed: true, defenseKind: null, guarded: false }).absorb).toBe('none');
    // guard is carried as its own boolean, independent of absorb
    expect(f({ absorbed: false, defenseKind: null, guarded: true }).guarded).toBe(true);
    expect(f(NONE).guarded).toBe(false);
  });

  it('roundEnding follows the engine round-over flag; reduced and the defs pass through', () => {
    const { state, outcome } = played('strike', 'throw');
    expect(exchangeFactsFrom(state, outcome, NONE, false, P1, P2).roundEnding).toBe(false);
    const over: MatchState = { ...state, roundOver: 'p1' };
    const facts = exchangeFactsFrom(over, outcome, NONE, true, P1, P2);
    expect(facts.roundEnding).toBe(true);
    expect(facts.reduced).toBe(true);
    expect(facts.p1Def).toBe(P1);
    expect(facts.p2Def).toBe(P2);
    expect(facts.outcome).toBe(outcome);
  });

  it('clashMove is the clashed move on a clash and null on a hit', () => {
    const c = played('block', 'block');
    expect(c.outcome.kind).toBe('clash');
    expect(exchangeFactsFrom(c.state, c.outcome, NONE, false, P1, P2).clashMove).toBe('block');
    const h = played('strike', 'throw');
    expect(exchangeFactsFrom(h.state, h.outcome, NONE, false, P1, P2).clashMove).toBeNull();
    // a clash with an empty history cannot name its move: fail to null, not to a guess
    expect(exchangeFactsFrom(createMatch(), { kind: 'clash' }, NONE, false, P1, P2).clashMove).toBeNull();
  });

  it('its output keys equal the closed ExchangeFacts key set (both directions)', () => {
    // Compile-time half: adding or removing an ExchangeFacts field breaks this literal.
    const closed: Record<keyof ExchangeFacts, true> = {
      outcome: true,
      clashMove: true,
      roundEnding: true,
      absorb: true,
      guarded: true,
      reduced: true,
      p1Def: true,
      p2Def: true,
    };
    const { state, outcome } = played('strike', 'throw');
    const facts = exchangeFactsFrom(state, outcome, NONE, false, P1, P2);
    expect(Object.keys(facts).sort()).toEqual(Object.keys(closed).sort());
    expect([...EXCHANGE_FACTS_KEYS].sort()).toEqual(Object.keys(closed).sort());
    const absorbs: AbsorbFact[] = ['none', 'shield', 'bulk'];
    expect(absorbs).toContain(facts.absorb);
  });

  it('carries no big integers anywhere in its output (RG-C5: no money-sized values reach the planner)', () => {
    const { state, outcome } = played('strike', 'throw');
    const facts = exchangeFactsFrom(state, outcome, NONE, false, P1, P2);
    const walk = (v: unknown, depth: number): void => {
      expect(typeof v).not.toBe('bigint');
      if (depth > 6 || v == null || typeof v !== 'object') return;
      for (const x of Object.values(v as Record<string, unknown>)) walk(x, depth + 1);
    };
    walk(facts, 0);
  });
});
