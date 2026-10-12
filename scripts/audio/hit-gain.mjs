// UNIVERSAL-HIT GAIN (Tim 2026-10-12): a fixed per-asset gain so the universal hit is as loud as the impacts it replaced.
//
//   node scripts/audio/hit-gain.mjs            writes audio-src/universal-hit-gain.json (read by emit-manifest.mjs, which bakes `gainDb` per candidate)
//
// The comparison is SHORT-WINDOW, K-weighted (lib/measure.mjs kShortDb, 50 ms): the 400 ms LUFS-M meter averages a ~200 ms hit with silence, so it
// rates every candidate 6-11 LU under the impact target even where the hit is as loud as an old impact to the ear. Reference = the MEDIAN of the old
// per-fighter strikeImpact files that were chosen in audio-src/selection.json (the impacts that shipped before the ruling). Each candidate's gain is
// reference - its own 50 ms level, rounded to 0.1 dB and clamped to [GAIN_MIN_DB, GAIN_MAX_DB]. It is a constant per FILE: the same for every hit,
// for every fighter, and never a function of the win value or the streak (RG-C5). The all-candidate median is printed as a cross-check.
import fs from 'node:fs';
import path from 'node:path';
import { AUDIO_SRC, ROOT } from './lib/common.mjs';
import { kShortDb, median } from './lib/measure.mjs';

export const WINDOW_MS = 50;
export const GAIN_MIN_DB = -3;
export const GAIN_MAX_DB = 6;

const sel = JSON.parse(fs.readFileSync(path.join(AUDIO_SRC, 'selection.json'), 'utf8'));
const universal = JSON.parse(fs.readFileSync(path.join(AUDIO_SRC, 'universal-hit.json'), 'utf8'));

const old = [];
for (const [key, slot] of Object.entries(sel.slots)) {
  if (key.endsWith('/strikeImpact')) for (const c of slot.chosen) old.push(kShortDb(path.join(ROOT, c.files.opus), WINDOW_MS));
}
const ref = median(old);

const allOld = [];
for (const d of fs.readdirSync(path.join(AUDIO_SRC, 'post')).filter((n) => n.endsWith('_strikeImpact'))) {
  for (const c of fs.readdirSync(path.join(AUDIO_SRC, 'post', d))) {
    const f = path.join(AUDIO_SRC, 'post', d, c, 'asset.opus');
    if (fs.existsSync(f)) allOld.push(kShortDb(f, WINDOW_MS));
  }
}

const gains = {};
const rows = [];
for (const c of universal.candidates) {
  const level = kShortDb(path.join(ROOT, c.files.opus), WINDOW_MS);
  const g = Math.min(GAIN_MAX_DB, Math.max(GAIN_MIN_DB, Math.round((ref - level) * 10) / 10));
  gains[c.number] = g;
  rows.push(`  hit-${c.number}: ${level.toFixed(1)} dB (${WINDOW_MS} ms K-weighted) -> gain ${g >= 0 ? '+' : ''}${g.toFixed(1)} dB`);
}
const doc = {
  schema: 1,
  generatedAt: new Date().toISOString(),
  windowMs: WINDOW_MS,
  referenceDb: Number(ref.toFixed(2)),
  referenceN: old.length,
  allCandidatesMedianDb: Number(median(allOld).toFixed(2)),
  allCandidatesN: allOld.length,
  clamp: [GAIN_MIN_DB, GAIN_MAX_DB],
  gainDb: gains,
};
fs.writeFileSync(path.join(AUDIO_SRC, 'universal-hit-gain.json'), JSON.stringify(doc, null, 1));
console.log(`old strikeImpact median ${ref.toFixed(2)} dB over ${old.length} chosen files (all ${allOld.length} candidates: ${median(allOld).toFixed(2)} dB)\n${rows.join('\n')}`);
