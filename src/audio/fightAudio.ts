// The audio FACADE: the 14 zero-parameter play*() functions the provider (13) and the UI
// (playPickTick) call. Names and arity are unchanged; each one now routes through the engine
// (scheduler → Web Audio backend → synth voice; samples arrive in later work items).
//
// RG-C5, structurally:
// - every export takes ZERO parameters (rgc5Audio.test asserts `.length === 0` and the export set);
// - every sound's timing, pitch and level is a module const (synthVoices.ts tables, EVENT_PROFILE),
//   so the victory fanfare and every other sting are identical every time, whatever happened;
// - cosmetic randomness is Math.random only; nothing here imports the provider, the campaign,
//   the engine's pricing modules or the outcome RNG (rgc5Audio.test walks the import graph).
//
// Lifecycle: there is NO resume-on-every-play any more. The AudioContext is created and resumed
// only inside a trusted gesture, and resumed again only when a hidden tab becomes visible (§E).
// A play*() before that, or while hidden, is dropped and counted; it never throws, blocks or
// delays a phase.

import { bootAudio, fireProviderCue, fireProviderVoice } from './engine';
import { playFighterVictory } from './fighterCues';
import { HYPE_ENABLED } from './hypeEnabled';

/** The block's smack follows its tink by this much (today's two-stage block sound, FA:217). */
const HIT_BLOCK_SMACK_DELAY_MS = 90;

export function playPickTick(): void {
  fireProviderCue('pickTick', 'ui', 0);
}

export function playLockIn(): void {
  fireProviderCue('lockIn', 'ui', 0);
}

export function playClash(): void {
  fireProviderCue('clash', 'clash', 0);
}

export function playHitStrike(): void {
  fireProviderCue('strike', 'contact', 0);
}

export function playHitThrow(): void {
  fireProviderCue('throw', 'contact', 0);
}

export function playHitBlock(): void {
  // Two-stage: tink (parry) then smack (counter).
  fireProviderCue('parry', 'parry', 0);
  fireProviderCue('counter', 'counter', HIT_BLOCK_SMACK_DELAY_MS);
}

export function playKo(): void {
  fireProviderCue('ko', 'koSweet', 0);
}

export function playRoundBanner(): void {
  if (HYPE_ENABLED.bannerHit) fireProviderCue('roundBanner', 'ui', 0);
  fireProviderVoice('round', 0);
}

export function playFightBanner(): void {
  if (HYPE_ENABLED.bannerHit) fireProviderCue('fightBanner', 'ui', 0);
  fireProviderVoice('fight', 0);
}

export function playFlawless(): void {
  fireProviderCue('flawless', 'fanfare', 0);
  fireProviderVoice('flawless', 0);
}

export function playVictory(): void {
  fireProviderCue('victory', 'fanfare', 0);
  fireProviderVoice('victory', 0);
  // WI-6b: the local fighter's victory foley under the fanfare. Called only where the provider calls this (the local player's own win);
  // silent when the audio layer has not been told who is highlighted. Zero-parameter, a fixed kind and level.
  playFighterVictory();
}

/** WI-6 (A7): the LOCAL player lost the match (a non-campaign match won by p2, or a campaign node 'failed'). Zero parameters: the
 *  same sting for every loss, it has no input at all (RG-C5). */
export function playDefeat(): void {
  fireProviderCue('defeat', 'fanfare', 0);
  // the hype pass (Tim 2026-10-12): the announcer shouts the WINNER's name (the opponent's "<NAME> WINS"); silent without that line
  fireProviderVoice('defeat', 0);
}

export function playClockTick(): void {
  fireProviderCue('clockTick', 'ui', 0);
}

export function playStakeCommit(): void {
  fireProviderCue('commitChime', 'ui', 0);
}

export function playPayout(): void {
  fireProviderCue('bankNote', 'fanfare', 0);
}

bootAudio();
