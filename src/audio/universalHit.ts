// THE UNIVERSAL HIT (Tim's ruling 2026-10-11, qa-boss/AUDIO-RUN-LOG.md "one universal hit"). Pure data: no DOM, no React, no provider.
//
// Every hit slot (strikeImpact, counterImpact, throwSlam, the special contact) plays this ONE sound, for every fighter; hurtMaterial is removed
// so a hit never doubles. The candidates and their measurements live in manifest.ts (UNIVERSAL_HIT_CANDIDATES, emitted by
// scripts/audio/emit-manifest.mjs from scripts/audio/universal-hit.mjs); the list page (audio-list.html) plays all of them, numbered.
//
// ALL SIX ROTATE (Tim 2026-10-12: "je mag alle hit effect gebruiken"). The list below names the candidates that take part; each hit plays one of them,
// never the same one twice running (variants.ts pickSampleVariant, via sampleBank.ts rotating), each with its own fixed gainDb from manifest.ts.
// The draw is cosmetic: Math.random only, no parameter, nothing the round or the match can influence (RG-C5).
// TO NARROW LATER: remove numbers from the list (one number = that one hit, always). Every candidate's file stays served for the list page.

export const UNIVERSAL_HIT_ACTIVE: readonly number[] = [1, 2, 3, 4, 5, 6];

/** The fighter slots that play the universal hit. */
export const UNIVERSAL_HIT_SLOTS: ReadonlySet<string> = new Set(['strikeImpact', 'counterImpact', 'throwSlam', 'specialContact']);

/** Slots removed by the ruling: they stay in the cue plan (its timing is proven) but play nothing, deliberately (not a missing asset). */
export const REMOVED_SLOTS: ReadonlySet<string> = new Set(['hurtMaterial']);
