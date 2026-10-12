// THE UNIVERSAL HIT (Tim's ruling 2026-10-11, qa-boss/AUDIO-RUN-LOG.md "one universal hit"). Pure data: no DOM, no React, no provider.
//
// Every hit slot (strikeImpact, counterImpact, throwSlam, the special contact) plays this ONE sound, for every fighter; hurtMaterial is removed
// so a hit never doubles. The candidates and their measurements live in manifest.ts (UNIVERSAL_HIT_CANDIDATES, emitted by
// scripts/audio/emit-manifest.mjs from scripts/audio/universal-hit.mjs); the list page (audio-list.html) plays all of them, numbered.
//
// TO SWITCH: set the number Tim picked (1-6) below. Nothing else changes: every candidate's file is already served.
// Currently: the best candidate by objective measurement (the rank in universal-hit.mjs), not yet picked by ear.

export const UNIVERSAL_HIT_ACTIVE: number = 2;

/** The fighter slots that play the universal hit. */
export const UNIVERSAL_HIT_SLOTS: ReadonlySet<string> = new Set(['strikeImpact', 'counterImpact', 'throwSlam', 'specialContact']);

/** Slots removed by the ruling: they stay in the cue plan (its timing is proven) but play nothing, deliberately (not a missing asset). */
export const REMOVED_SLOTS: ReadonlySet<string> = new Set(['hurtMaterial']);
