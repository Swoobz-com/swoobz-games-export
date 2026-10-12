// THE MUTE SWITCHES (round pv13, Tim 2026-10-12): an action whose every variant Tim marked "past niet" on the list page and for which NO recorded
// CC0 replacement passed the gate (scripts/audio/replace-cc0.mjs, select-pv13.mjs) is left with zero variants. Such an action is switched OFF here
// rather than falling back to anything else: true = muted (no sample, no synth stand-in; the scheduler logs it `no-asset`, its beat stays on the
// timeline). Keyed `<set>/<slot>`: set = shared | male | female (voiceMap.ts), slot = a FighterSlot name (soundsets.ts).
//
// A muted action comes back by putting a passing take into the selection (select-pv13.mjs, emit-manifest.mjs) and setting its switch to false.
// RG-C5: module constants; nothing here can see the match.

export const MUTED_ACTIONS = Object.freeze({
  /** 0 of 12 CC0 candidates passed (late transient 8, post loudness 7, sine screen 2). The global clashSweet layer still sounds on a clash. */
  'shared/clash': true,
  /** The vocal takes: every CC0 candidate's local transcript held an interjection the gate counts as a word ("UGH!", "Ah!", "Hmm", "AHHH"). */
  'male/exert': true,
  'male/hurtVocal': true,
  'male/koVocal': true,
  'female/exert': true,
  /** female/hurtVocal keeps ONE take (Cici Fyre voice 3, "damaged 1", transcript empty); it is not muted. */
  'female/koVocal': true,
} as const satisfies Record<string, boolean>);

export type MutedAction = keyof typeof MUTED_ACTIONS;

/** Is this action of this set muted? (set: 'shared' for every non-vocal slot, else the fighter's voice set) */
export function actionMuted(set: string, slot: string): boolean {
  return (MUTED_ACTIONS as Readonly<Record<string, boolean>>)[`${set}/${slot}`] === true;
}
