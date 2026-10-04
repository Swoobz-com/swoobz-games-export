// ExchangeFacts: the closed, value-free description of ONE resolved exchange that the audio/choreo
// planner is allowed to see (AUDIO-SPEC r3 A1/B). PURE: no React, no DOM, no provider.
//
// The rule this file exists to enforce: the planner can only be fed the fields below, and they are
// built ONLY by `exchangeFactsFrom`. Nothing in here carries an amount, a running total or a
// per-player history, so presentation timing can never depend on what the exchange was worth.
import type { FighterDef } from '../characters/types';
import type { ExchangeOutcome, MatchState, Move } from '../engine/fightEngine';

/** Which defense soaked this exchange, as the campaign reports it (null = none / not a campaign). */
export type DefenseKind = 'shield' | 'bulk';

/** The three booleans/enums the campaign layer contributes, already stripped of every amount. */
export interface CampaignAudioFacts {
  readonly absorbed: boolean;
  readonly defenseKind: DefenseKind | null;
  readonly guarded: boolean;
}

/** `bulk` is kept distinct here only so the planner can PROVE it collapses to `none`. */
export type AbsorbFact = 'none' | 'shield' | 'bulk';

export interface ExchangeFacts {
  readonly outcome: ExchangeOutcome;
  /** The clashed move (both picks are equal in a clash); null for a hit. */
  readonly clashMove: Move | null;
  readonly roundEnding: boolean;
  readonly absorb: AbsorbFact;
  readonly guarded: boolean;
  readonly reduced: boolean;
  readonly p1Def: FighterDef;
  readonly p2Def: FighterDef;
}

/** The closed key set of ExchangeFacts, for the structural test. */
export const EXCHANGE_FACTS_KEYS = [
  'outcome',
  'clashMove',
  'roundEnding',
  'absorb',
  'guarded',
  'reduced',
  'p1Def',
  'p2Def',
] as const;

function absorbFrom(facts: CampaignAudioFacts): AbsorbFact {
  if (!facts.absorbed) return 'none';
  if (facts.defenseKind === 'shield') return 'shield';
  if (facts.defenseKind === 'bulk') return 'bulk';
  return 'none';
}

/**
 * THE ONLY builder of ExchangeFacts.
 *  - `roundEnding` is the engine's own round-over flag for this exchange.
 *  - `clashMove` is read off the just-recorded exchange (both picks are equal in a clash), exactly as
 *    the choreography effect reads `lastRecord?.p1`; it is null for a hit.
 *  - `absorb`: a soaked exchange is `shield` or `bulk` by the node's defense kind; anything else
 *    (including `absorbed` with no known kind) is `none`.
 */
export function exchangeFactsFrom(
  matchState: MatchState,
  lastOutcome: ExchangeOutcome,
  campaignAudioFacts: CampaignAudioFacts,
  reduced: boolean,
  p1Def: FighterDef,
  p2Def: FighterDef,
): ExchangeFacts {
  const lastRecord = matchState.history[matchState.history.length - 1];
  return {
    outcome: lastOutcome,
    clashMove: lastOutcome.kind === 'clash' ? (lastRecord?.p1 ?? null) : null,
    roundEnding: Boolean(matchState.roundOver),
    absorb: absorbFrom(campaignAudioFacts),
    guarded: campaignAudioFacts.guarded,
    reduced,
    p1Def,
    p2Def,
  };
}
