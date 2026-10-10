// The per-fighter identity hooks (AUDIO-SPEC H row 6, WI-6b): select, confirm and victory. Each is a ZERO-PARAMETER play function whose
// sound is picked by two things only, the FIGHTER the player has highlighted and the SLOT: `bindSoundset(fighter)[slot]()`.
//
// Where the three come from (no new door into the UI; the allowlist of rule 9 is unchanged by them):
//   select   a fighter tile takes the highlight in the character-select grid. gameAudio.ts derives it from the SAME highlight transition
//            that draws the selection (WI-5b-R5 ruling 3), so it sounds once per selection and a re-click is silent. The tile names its
//            fighter in its frozen `data-fighter-id` attribute (WI-7-R1 #3), which is how the audio layer learns WHO is highlighted.
//   confirm  the character-select screen is left forward, onto the next screen (a state transition of the closed AudioView).
//   victory  the provider's existing victory point (playVictory(), already frozen line-by-line by rules 2-3) sounds the LOCAL fighter's
//            foley under the fanfare. It fires only where playVictory() fires, i.e. only for the local player's own win.
//
// The fighter the audio layer remembers is exactly the one the highlight last named (the tile's `data-fighter-id`); the
// provider never learns it and nothing here asks it. When no fighter has been named (a match reached without the select screen), the
// three hooks stay silent: there is no identity to play.
//
// RG-C5: every function is zero-parameter; the level and kind of each cue are module consts (EVENT_PROFILE); the slot is a literal. A
// result or an amount cannot reach any of them: the only inputs are the highlighted fighter and which hook fired.
// Never throws, blocks or delays the UI.

import { getAudioEngine } from './engine';
import type { CueKind } from './cues';
import { bindSoundset, type FighterSlot } from './soundsets';

/** The three hooks' slots and the cue kind each plays as (a fixed table: kind decides bus, level and duck). */
export const FIGHTER_HOOKS = Object.freeze({
  select: 'ui',
  confirm: 'ui',
  victory: 'fanfare',
} as const satisfies Partial<Record<FighterSlot, CueKind>>);

export type FighterHook = keyof typeof FIGHTER_HOOKS;

let localFighter: string | null = null;

/** The fighter the highlight last named (null = none yet). */
export function localFighterId(): string | null {
  return localFighter;
}

/** Remember the fighter the highlight names. Anything that is not a plain id string clears it. */
export function noteLocalFighter(id: string | null): void {
  localFighter = typeof id === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(id) ? id : null;
}

const FIGHTER_SCOPE_KEY: object = Object.freeze({ scope: 'fighter' });
let seq = 0;

function fire(hook: FighterHook): void {
  try {
    const id = localFighter;
    if (id === null) return;
    const e = getAudioEngine();
    const scope = e.scheduler.openScope(FIGHTER_SCOPE_KEY, { transient: true });
    seq += 1;
    e.scheduler.scheduleCue(scope, `${id}/${hook}#${seq}`, e.backend.nowPerf(), bindSoundset(id)[hook](), FIGHTER_HOOKS[hook], { slot: `${id}:${hook}` });
  } catch {
    // audio must never throw, block or delay the UI
  }
}

/** A fighter tile took the highlight: the highlighted fighter's select sound. */
export function playFighterSelect(): void {
  fire('select');
}

/** The select screen was left forward: the highlighted fighter's confirm sound. */
export function playFighterConfirm(): void {
  fire('confirm');
}

/** The local player won the match (called from playVictory()): the local fighter's victory foley. */
export function playFighterVictory(): void {
  fire('victory');
}

/**
 * WI-7-R1 ruling 3: the attribute a fighter tile names its fighter with. FightExperience's CharacterTile renders it as the literal
 * `data-fighter-id={def.id}` on the tile button, and diff-guard rule 9 (g8) freezes that site and the whole CharacterTile, so the identity
 * cannot be re-routed, conditioned on a value or dropped without the guard failing (it no longer rides on the portrait file name).
 */
export const FIGHTER_ID_ATTR = 'data-fighter-id';

/** A tile's `data-fighter-id` value -> the fighter id; anything that is not a plain id (absent, empty, a path, a value) -> null. */
export function fighterIdFromTileAttr(value: string | null | undefined): string | null {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value) ? value : null;
}
