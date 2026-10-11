// SUPERSEDED 2026-10-11: this checks the per-fighter layout (public/assets/audio/sfx/<fighter>/), which the shared set replaced. Use scripts/qa-audio-shared.mjs.
// qa-audio-bakein-slots: the B look of qa-audio-bakein.mjs WITHOUT a browser (pure modules, run by vite-node):
//
//   npx vite-node scripts/qa-audio-bakein-slots.mjs
//
// For every (fighter, engine slot), every global slot, provider cue and announcer line: the voices the LIVE selectors return (80 draws) are exactly
// the files audio-src/selection.json chose for that slot (fighter, slot, variant), derived here independently of the emitted manifest. A slot with
// nothing chosen (or no sample slot) must return its synth / silence. It does not decode or hash the files (that is look A of the browser script).
// Exit 0 nothing wrong, 1 something wrong.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIGHTER_SLOTS, GLOBAL_SLOTS, GLOBAL_SOUNDS, bindSoundset } from '../src/audio/soundsets.ts';
import { FIGHTER_SAMPLE_KEY, PROVIDER_GLOBAL_SLOT, announcerVoice, providerVoice } from '../src/audio/sampleBank.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sel = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio-src', 'selection.json'), 'utf8'));
const ALIAS = { stakeCommit: 'commitChime', payout: 'bankNote' };
const urlsOf = (key) => {
  const slot = sel.slots[key];
  if (!slot) return [];
  const [head, ...rest] = key.split('/');
  const r = rest.join('/');
  return slot.chosen.map((_, i) => (head === 'global' ? `assets/audio/global/${ALIAS[r] ?? r}-${i + 1}.opus` : head === 'voice' ? `assets/audio/voice/${r}-${i + 1}.opus` : `assets/audio/sfx/${head}/${r.replace(/\//g, '-')}-${i + 1}.opus`));
};
const selKeyOfGlobal = (name) => 'global/' + (Object.entries(ALIAS).find(([, v]) => v === name)?.[0] ?? name);
const keyFor = (f, slot) => {
  const k = FIGHTER_SAMPLE_KEY[slot];
  if (!k || !k.startsWith('special/')) return k ?? null;
  const phase = k.slice(8);
  for (const t of ['special', 'special-b', 'special-c']) if (urlsOf(`${f}/${t}/${phase}`).length) return `${t}/${phase}`;
  return null;
};
const draw = (fn, n = 80) => {
  const seen = new Set();
  for (let i = 0; i < n; i++) {
    const v = fn();
    seen.add(v === null || v === undefined ? 'null' : typeof v === 'string' ? `synth:${v}` : v.url);
  }
  return [...seen].sort();
};
let correct = 0;
let wrong = 0;
let fallback = 0;
const bad = [];
const judge = (label, observed, key) => {
  const want = key ? urlsOf(key) : [];
  if (want.length > 0) {
    const ok = observed.length === want.length && want.every((u) => observed.includes(u));
    if (ok) correct += 1;
    else {
      wrong += 1;
      bad.push(`${label}: got ${JSON.stringify(observed)} want ${JSON.stringify(want)}`);
    }
  } else if (observed.some((o) => o.startsWith('assets/audio/'))) {
    wrong += 1;
    bad.push(`${label}: a sample plays for a slot with no chosen asset: ${JSON.stringify(observed)}`);
  } else fallback += 1;
};
const fighters = [...new Set(Object.keys(sel.slots).map((k) => k.split('/')[0]).filter((h) => !['global', 'voice', 'music', 'ambience'].includes(h)))];
for (const f of fighters) {
  const set = bindSoundset(f);
  for (const slot of FIGHTER_SLOTS) {
    const key = keyFor(f, slot);
    judge(`${f}/${slot}`, draw(set[slot]), key ? `${f}/${key}` : null);
  }
}
for (const g of GLOBAL_SLOTS) judge(`global/${g}`, draw(GLOBAL_SOUNDS[g]), g === 'voiceKo' ? 'voice/ko' : selKeyOfGlobal(g));
for (const s of ['pickTick', 'lockIn', 'clockTick', 'roundBanner', 'fightBanner', 'flawless', 'victory', 'defeat', 'commitChime', 'bankNote', 'ko', 'clash', 'strike', 'throw', 'parry', 'counter', 'swing']) {
  const g = PROVIDER_GLOBAL_SLOT[s];
  judge(`provider/${s}`, draw(() => providerVoice(s)), g ? selKeyOfGlobal(g) : null);
}
for (const l of ['round', 'fight', 'flawless', 'victory']) judge(`announcer/${l}`, draw(() => announcerVoice(l)), `voice/${l}`);
console.log(`slots checked ${correct + wrong + fallback}: correct ${correct}, WRONG ${wrong}, fallback ${fallback}`);
for (const b of bad) console.log('  WRONG ' + b);
process.exit(wrong === 0 ? 0 : 1);
