// WHAT THE ANNOUNCER NAMES (the hype pass, Tim 2026-10-12): the round the next ROUND call names, and which two fighters are in the match (so the
// match-end call can shout the winner's name). Pure module state, no imports: gameAudio.ts writes the round call from the closed AudioView,
// src/ui/useExchangeAudio.ts writes the two fighter ids it already receives, and sampleBank.ts (announcerVoice) reads both.
//
// RG-C5: both facts are IDENTITY or PHASE, never an amount. The round call is the same fact the round banner prints ("ROUND 2", "FINAL
// ROUND"); the winner's name is who won, the same line at any node, wager or score. Nothing here counts wins in a row.

/** The announcer's round lines (hype-voice.json line ids). */
export type RoundCall = 'round1' | 'round2' | 'round3' | 'round4' | 'final';

/** The round line for round `round` of a first-to-`roundsToWin` match: FINAL ROUND on the last possible round (2R - 1), exactly as the banner
 *  (FightExperience: `round >= 2 * roundsNeeded - 1 ? 'FINAL ROUND'`), else the number. */
export function roundCallFor(round: number, roundsToWin: 2 | 3): RoundCall {
  if (!Number.isInteger(round) || round < 1) return 'round1';
  if (round >= 2 * roundsToWin - 1) return 'final';
  return round === 1 ? 'round1' : round === 2 ? 'round2' : round === 3 ? 'round3' : 'round4';
}

let nextRound: RoundCall = 'round1';
/** Remember the round the NEXT round banner names (gameAudio.ts, from the view). */
export function noteRoundCall(call: RoundCall): void {
  nextRound = call;
}
/** The round the next round banner names. */
export function currentRoundCall(): RoundCall {
  return nextRound;
}

const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
let p1: string | null = null;
let p2: string | null = null;
/** The two fighters of the exchange being played (useExchangeAudio). Anything that is not a plain id clears that side. */
export function noteMatchFighters(p1Id: string, p2Id: string): void {
  p1 = typeof p1Id === 'string' && ID.test(p1Id) ? p1Id : null;
  p2 = typeof p2Id === 'string' && ID.test(p2Id) ? p2Id : null;
}
/** The fighter on one side of the current match (null before the first exchange). */
export function matchFighter(side: 'p1' | 'p2'): string | null {
  return side === 'p1' ? p1 : p2;
}
/** Test seam: forget both facts. */
export function resetAnnouncerStateForTests(): void {
  nextRound = 'round1';
  p1 = null;
  p2 = null;
}
