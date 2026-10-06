// Prompt kits (AUDIO-SPEC r3.1 F "Prompt template", WI-11). One composer, used by gen.mjs to build the text that is sent
// to the model AND by the schema test (src/audio/tooling/promptKits.test.ts) to prove every slot has a filled template.
//
// Template (spec F), contracted to fit ElevenLabs' 450-character limit (documented deviations: shorter block labels
// ("contact", "alt"), "no music, speech, words, crowd, reverb wash", and a style block that names no existing game: the
// spec's "Street-Fighter-inspired" is dropped because the binding rule is original sounds with no imitation):
//   [ONE-SHOT] · action: .. · identity: .. · contact: .. · weight: .. · attack: .. · body: compact · decay: .. ·
//   duration ≈ N s · perspective: close mic, mono, centred · style: arcade fighter, punchy · NEGATIVE: ..
// A candidate's prompt is the base text plus " · alt: <hint>" (round 0 uses hint index = candidate index; the label is 'alt').
import fs from 'node:fs';
import path from 'node:path';
import { PROMPTS } from './common.mjs';

export const SFX_MAX_CHARS = 450;
export const REQUIRED_SFX_FIELDS = ['kind', 'action', 'identity', 'contact', 'weight', 'attack', 'body', 'decay', 'durationS', 'perspective', 'style', 'negative', 'hints', 'prompt'];

export const DEFAULTS = {
  body: 'compact',
  perspective: 'close mic, mono, centred',
  style: 'arcade fighter, punchy',
  negative: 'no music, speech, words, crowd, reverb wash',
};

export function composeSfx(f) {
  return `[${f.kind}] · action: ${f.action} · identity: ${f.identity} · contact: ${f.contact} · weight: ${f.weight} · attack: ${f.attack} · body: ${f.body} · decay: ${f.decay} · duration ≈ ${f.durationS} s · perspective: ${f.perspective} · style: ${f.style} · NEGATIVE: ${f.negative}`;
}

/** The exact text sent for candidate `cand` (0-based). */
export function candidateSfxPrompt(entry, cand) {
  const hint = entry.hints[cand % entry.hints.length];
  return `${entry.prompt} · alt: ${hint}`;
}

/** Words that must never appear in the POSITIVE part of an SFX prompt (the negative block is allowed to say them). */
export const FORBIDDEN_POSITIVE = /\b(music|musical|melody|melodic|tune|singing|sings?|song|lyrics?|speech|speaks?|speaking|saying|says|words?|talking|shouts? (?:a )?word|dialogue)\b/i;
export const FORBIDDEN_ANYWHERE = /street ?fighter|mortal ?kombat|tekken|killer instinct|capcom|netherrealm|bandai|king of fighters|guilty gear|soul ?calibur/i;

export function positivePart(entry) {
  return composeSfx({ ...entry, negative: '' }).replace(/NEGATIVE:\s*$/, '');
}

export function kitFile(name) {
  return path.join(PROMPTS, `${name}.json`);
}

export function loadKit(name) {
  return JSON.parse(fs.readFileSync(kitFile(name), 'utf8'));
}

export function fighterKitName(fighterId) {
  return fighterId;
}

/** Validate one SFX entry; returns a list of problems (empty = ok). */
export function validateSfxEntry(key, e, maxHintLen = 40) {
  const problems = [];
  for (const f of REQUIRED_SFX_FIELDS) {
    const v = e?.[f];
    const empty = v === undefined || v === null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0);
    if (empty) problems.push(`${key}: empty field ${f}`);
  }
  if (problems.length) return problems;
  if (!['ONE-SHOT', 'SEAMLESS LOOP'].includes(e.kind)) problems.push(`${key}: kind must be ONE-SHOT or SEAMLESS LOOP`);
  if (typeof e.durationS !== 'number' && Number.isNaN(Number(e.durationS))) problems.push(`${key}: durationS not numeric`);
  if (composeSfx(e) !== e.prompt) problems.push(`${key}: prompt is not the composition of its fields`);
  const longestHint = Math.max(...e.hints.map((h) => h.length));
  if (longestHint > maxHintLen) problems.push(`${key}: a hint is ${longestHint} chars (max ${maxHintLen})`);
  const worst = e.prompt.length + ' · alt: '.length + longestHint;
  if (worst > SFX_MAX_CHARS) problems.push(`${key}: worst-case candidate prompt is ${worst} chars (limit ${SFX_MAX_CHARS})`);
  if (FORBIDDEN_POSITIVE.test(positivePart(e))) problems.push(`${key}: positive part mentions music/speech/words: ${positivePart(e).match(FORBIDDEN_POSITIVE)[0]}`);
  for (const h of e.hints) if (FORBIDDEN_POSITIVE.test(h)) problems.push(`${key}: hint "${h}" mentions music/speech/words`);
  if (FORBIDDEN_ANYWHERE.test(JSON.stringify(e))) problems.push(`${key}: names an existing game or studio`);
  if (!/no (music|melody)/i.test(e.negative) || !/speech/i.test(e.negative) || !/words/i.test(e.negative)) problems.push(`${key}: negative block must exclude music (or melody), speech and words`);
  return problems;
}

// ------------------------------------------------------------------------------------------------------------------
// Music / ambience / voice templates (WI-11).
// ------------------------------------------------------------------------------------------------------------------
export const MUSIC_MAX_CHARS = 4100; // elevenlabs/music/v2.5 prompt limit
export const REQUIRED_MUSIC_FIELDS = ['mood', 'bpm', 'timeSignature', 'key', 'instrumentation', 'structure', 'motifTreatment', 'loopNotes', 'negative', 'lengthMs', 'prompt'];

export function composeMusic(f) {
  return `Instrumental only: no vocals, no lyrics, no spoken words. ${f.mood}. Tempo ${f.bpm} BPM, steady, ${f.timeSignature}, key ${f.key}. Instrumentation: ${f.instrumentation}. Structure: ${f.structure}. Motif: ${f.motifTreatment}. Loop: ${f.loopNotes}. Original composition that resembles no existing song or game score. Avoid: ${f.negative}.`;
}

export function validateMusicEntry(key, e) {
  const problems = [];
  for (const f of REQUIRED_MUSIC_FIELDS) {
    const v = e?.[f];
    if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) problems.push(`${key}: empty field ${f}`);
  }
  if (problems.length) return problems;
  if (composeMusic(e) !== e.prompt) problems.push(`${key}: prompt is not the composition of its fields`);
  if (e.prompt.length > MUSIC_MAX_CHARS) problems.push(`${key}: prompt is ${e.prompt.length} chars (limit ${MUSIC_MAX_CHARS})`);
  if (!(e.bpm >= 90 && e.bpm <= 110)) problems.push(`${key}: bpm ${e.bpm} outside the 90-110 band`);
  if (e.timeSignature !== '4/4') problems.push(`${key}: time signature must be 4/4`);
  if (FORBIDDEN_ANYWHERE.test(JSON.stringify(e))) problems.push(`${key}: names an existing game or studio`);
  if (!/instrumental/i.test(e.prompt) || !/no vocals/i.test(e.prompt)) problems.push(`${key}: must state instrumental / no vocals`);
  return problems;
}

export const REQUIRED_AMBIENCE_FIELDS = ['scene', 'sources', 'texture', 'negative', 'durationS', 'prompt'];
export function composeAmbience(f) {
  return `SEAMLESS LOOP ambience, ${f.scene}: ${f.sources}. Texture: ${f.texture}. Steady, no events that stand out, no build, no fade. NEGATIVE: ${f.negative}`;
}
export function validateAmbienceEntry(key, e) {
  const problems = [];
  for (const f of REQUIRED_AMBIENCE_FIELDS) {
    const v = e?.[f];
    if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) problems.push(`${key}: empty field ${f}`);
  }
  if (problems.length) return problems;
  if (composeAmbience(e) !== e.prompt) problems.push(`${key}: prompt is not the composition of its fields`);
  if (e.prompt.length > 1000) problems.push(`${key}: prompt is ${e.prompt.length} chars (keep it under 1000)`);
  if (FORBIDDEN_ANYWHERE.test(JSON.stringify(e))) problems.push(`${key}: names an existing game or studio`);
  if (!/no music/i.test(e.negative) || !/no (speech|voices)/i.test(e.negative)) problems.push(`${key}: negative must exclude music and speech`);
  return problems;
}

/** Voice lines (E-L5): zero-parameter, no round numbers. The ledger text of every voice asset must not match this. */
export const VOICE_FORBIDDEN_TEXT = /\d|\b(one|two|three|four|five|final)\b/i;
export const VOICE_LINE_IDS = ['round', 'fight', 'ko', 'flawless', 'victory'];
export const REQUIRED_VOICE_FIELDS = ['text', 'delivery', 'voice', 'takes'];
export function validateVoiceEntry(key, e, takes = 10) {
  const problems = [];
  for (const f of REQUIRED_VOICE_FIELDS) {
    const v = e?.[f];
    if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0)) problems.push(`${key}: empty field ${f}`);
  }
  if (problems.length) return problems;
  if (VOICE_FORBIDDEN_TEXT.test(e.text)) problems.push(`${key}: text carries a number or a number word: "${e.text}"`);
  if (e.takes.length !== takes) problems.push(`${key}: ${e.takes.length} takes (want ${takes})`);
  e.takes.forEach((t, i) => {
    if (!Number.isInteger(t.seed) || t.seed < 0) problems.push(`${key}: take ${i} seed`);
    if (!(t.stability >= 0 && t.stability <= 1)) problems.push(`${key}: take ${i} stability`);
    if (!(t.similarity_boost >= 0 && t.similarity_boost <= 1)) problems.push(`${key}: take ${i} similarity_boost`);
  });
  if (FORBIDDEN_ANYWHERE.test(JSON.stringify(e))) problems.push(`${key}: names an existing game or studio`);
  return problems;
}
