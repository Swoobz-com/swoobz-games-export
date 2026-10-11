// Which voice set each fighter speaks with: the ONE small file to correct by hand.
//
// Tim's ruling 2026-10-11: one shared sound set for every fighter (blows, whooshes, foley, specials, select, confirm, victory) plus TWO voice
// sets, a male and a female, so the three vocal slots (exert, hurtVocal, koVocal) differ only by voice. Each fighter plays the voice set named here.
//
// Where the reason comes from: the pronoun the fighter's own manifest uses for it (src/characters/<id>.ts comments), checked against its portrait
// (public/assets/enemies/<id>-pfp.webp). The creatures (oni, gargoyle, lich, ...) take the voice their manifest's pronoun names.
//
// To change a fighter, edit its `voice` here, then re-run  `npx vite-node scripts/audio/select-shared.mjs && node scripts/audio/emit-manifest.mjs`.
// The runtime follows the edit at once; the re-run re-picks each voice set from the candidates generated for fighters of that voice.
// Pure data: no DOM, no engine, nothing that can take a value.

export type VoiceKind = 'male' | 'female';

export interface VoiceEntry {
  readonly voice: VoiceKind;
  /** One line: why this voice. */
  readonly why: string;
}

export const VOICE_MAP: Readonly<Record<string, VoiceEntry>> = Object.freeze({
  'eclipse-ofuda': { voice: 'female', why: 'manifest says "she"; portrait is a woman in a straw hat with talismans' },
  'gargoyle-spear': { voice: 'male', why: 'manifest says "he"; huge stone gargoyle, grinding growl' },
  'hollow-pale': { voice: 'male', why: 'manifest says "he"; hollow skeletal yokai with antlers' },
  'ir37-pink-tessen': { voice: 'female', why: 'manifest says "she"; slim pink-trimmed machine fighter with a war fan' },
  'ir48-hex-paper-lord': { voice: 'male', why: 'manifest says "he"; oni-mask lord with a low ritual voice' },
  'ir56-lion-serpent': { voice: 'male', why: 'manifest says "he"; mechanical lion, metallic growl' },
  'lady-kurotachi': { voice: 'female', why: 'manifest says "she"; named Lady, warlord in black armour' },
  'lich-scythe': { voice: 'male', why: 'manifest says "he"; skeletal lich, dry rasp' },
  'oni-tetsubo': { voice: 'male', why: 'manifest says "he"; huge oni brute, deep gravelly chest voice' },
  'satoshi-odachi': { voice: 'male', why: 'manifest says "he"; weathered ronin with a calm low voice' },
  'sora-yari': { voice: 'male', why: 'manifest says "he" (the portrait is masked and androgynous: flip to female if you hear it that way)' },
  'thorn-warden': { voice: 'male', why: 'manifest says "he"; bark-skinned forest yokai, creaking low voice' },
});

/** The voice set of one fighter, or null for an id this table does not know (its vocal slots then stay silent: no guess is made). */
export function voiceOf(fighterId: string): VoiceKind | null {
  return VOICE_MAP[fighterId]?.voice ?? null;
}
