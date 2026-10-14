// THE PICK MENU: the pure parts (JSX has no unit coverage here, so everything that can be a plain function is one).
//
// Tim, 2026-10-14: "kunnen we keuze menu van strik throw block aanpassen geen emotes gebruiken zorg dat rock paper
// scissor beter uitegedrukt is want niemand snapt strike throw block". Then, after the preview: "ga verder op C zorg
// wel dat de icontjes strik throw block zijn maar wel dat het duidelijk is dat rock paper scissor is".
//
// So the big glyph on each disc is the COMBAT MOVE (a punch, a throw, a guard), and the rock / scissors / paper
// sign rides on a small coin on the disc's rim, with the word under the move name. The relation words ("LOSES TO
// STRIKE", "BEATS STRIKE") are derived from the ENGINE's BEATS table, never typed a second time, so the menu can
// not drift from the rules (pickMenu.test.ts pins every pair).
//
// RG-C5: nothing in here takes a stake, a streak, a multiplier or a result. PICK_MS is the ONE module-level
// timing const; the CSS reads it through custom properties set once by PickMenu.
import { BEATS } from '../engine/fightEngine';
import type { Move } from '../engine/fightEngine';

export const PICK_ORDER: readonly Move[] = ['strike', 'throw', 'block'];

export const PICK_LABEL: Readonly<Record<Move, string>> = Object.freeze({ strike: 'STRIKE', throw: 'THROW', block: 'BLOCK' });

export const PICK_TIP: Readonly<Record<Move, string>> = Object.freeze({
  strike: 'a fist is faster than a grab',
  throw: "you can't block a grab",
  block: 'blocked hits leave them wide open',
});

export type HandSignId = 'rock' | 'scissors' | 'paper';

// STRIKE = ROCK, THROW = SCISSORS, BLOCK = PAPER. Derived, not chosen by taste: the engine's cycle is
// strike > throw > block > strike, and rock > scissors > paper > rock lines up with it in exactly one way.
export const PICK_RPS: Readonly<Record<Move, { sign: HandSignId; name: string }>> = Object.freeze({
  strike: { sign: 'rock', name: 'ROCK' },
  throw: { sign: 'scissors', name: 'SCISSORS' },
  block: { sign: 'paper', name: 'PAPER' },
});

/** What pressing `pressed` means against the OTHER disc `other`. */
export type PickRelation = 'win' | 'lose' | 'clash';

export function pickRelation(pressed: Move, other: Move): PickRelation {
  if (pressed === other) return 'clash';
  return BEATS[pressed] === other ? 'win' : 'lose';
}

/** The move that beats `m`. */
export function beatenBy(m: Move): Move {
  const found = PICK_ORDER.find((x) => BEATS[x] === m);
  if (!found) throw new Error(`no move beats ${m}`);
  return found;
}

/** The tag that sits ABOVE disc `other` while `preview` is the hovered / focused / held move.
 *  It is a sentence about the disc it sits on (its own name is right under it), so it can never be read as
 *  the label of a neighbour:  "LOSES TO STRIKE" over THROW,  "BEATS STRIKE" over BLOCK,  "YOUR PICK" over STRIKE.
 *  The colour says what it means for YOU: gold = good for you (you beat that disc), red = bad, cool = the one you hold. */
export function relationTag(preview: Move, other: Move): { kind: PickRelation; verb: string; subject: string | null } {
  const kind = pickRelation(preview, other);
  if (kind === 'clash') return { kind, verb: 'YOUR PICK', subject: null };
  if (kind === 'win') return { kind, verb: 'LOSES TO', subject: PICK_LABEL[preview] };
  return { kind, verb: 'BEATS', subject: PICK_LABEL[preview] };
}

/** aria-label for a pick button: starts with the move name (the QA drivers match /^(STRIKE|THROW|BLOCK)/), then its
 *  rock-paper-scissors sign, then the two relations, then the key. */
export function pickAria(m: Move): string {
  const index = PICK_ORDER.indexOf(m) + 1;
  return `${PICK_LABEL[m]}, ${PICK_RPS[m].name.toLowerCase()}. Beats ${PICK_LABEL[BEATS[m]]}. Loses to ${PICK_LABEL[beatenBy(m)]}. Key ${index}.`;
}

/** The ONE timing const for the pick menu (ms). Module-level and frozen: never derived from stake, streak,
 *  multiplier or result (RG-C5). Every value drives a CSS transition or animation on transform / opacity only. */
export const PICK_MS = Object.freeze({
  LIFT: 120, // hover / focus / hold lift of the inner plate (transform)
  GLOW: 160, // gold rim layer and glyph colour crossfade (opacity)
  RELATION: 140, // the relation tags fade in (opacity)
  LOCK: 180, // LOCKED seal and cool layer fade in (opacity)
  DIM: 220, // the two un-picked moves fade back after a lock (opacity)
  LOW_PULSE: 1000, // low-clock ember layer, each direction: a 0.5 Hz cycle, far under 3 Hz
  WAIT_DOTS: 1200, // "waiting for opponent" dot cycle (opacity)
});

/** Slowest a looping animation here may repeat. The WCAG ceiling is 3 flashes per second. */
export const PICK_MAX_HZ = 3;

/** CSS custom properties for the timings, built once from PICK_MS. */
export const PICK_CSS_VARS: Readonly<Record<string, string>> = Object.freeze({
  '--pk-t-lift': `${PICK_MS.LIFT}ms`,
  '--pk-t-glow': `${PICK_MS.GLOW}ms`,
  '--pk-t-rel': `${PICK_MS.RELATION}ms`,
  '--pk-t-lock': `${PICK_MS.LOCK}ms`,
  '--pk-t-dim': `${PICK_MS.DIM}ms`,
  '--pk-t-pulse': `${PICK_MS.LOW_PULSE}ms`,
  '--pk-t-wait': `${PICK_MS.WAIT_DOTS}ms`,
});
