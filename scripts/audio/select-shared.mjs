// SHARED-SET SELECTION (Tim's ruling 2026-10-11): one shared sound set for all fighters + a male and a female voice set.
//
//   npx vite-node scripts/audio/select-shared.mjs [--out <file>]      writes /audio-src/shared-selection.json
//
// From the ledger it pools every PASSING candidate of the per-fighter slots and takes the 3 best per shared slot (the objective rank of
// lib/rank.mjs, lower score first, the same order the listening page uses). Variety: at most ONE candidate per source fighter while that
// is possible, so the 3 variants are never three takes from the same fighter's prompt. Only passing candidates are ever chosen.
//   - SHARED slots pool the candidates of ALL fighters (the special takes special / special-b / special-c pool into one set).
//   - VOCAL slots (exert, hurtVocal, koVocal) pool per voice: MALE fighters' candidates fill the male set, FEMALE fighters' the female
//     set (src/audio/voiceMap.ts says which fighter is which).
// Globals, the announcer, music and ambience are not touched here: emit-manifest.mjs keeps taking them from selection.json.
import fs from 'node:fs';
import path from 'node:path';
import { AUDIO_SRC, ROOT } from './lib/common.mjs';
import { readLedgerText } from './lib/ledger.mjs';
import { candidatesBySlot } from './lib/rank.mjs';
import { hfDb } from './lib/measure.mjs';
import { parseLedger, sha256Hex } from '../../src/audio/tooling/genBudget.ts';
import { VOICE_MAP } from '../../src/audio/voiceMap.ts';

export const VARIANTS = 3;
/** Tim 2026-10-12 ("ik hoor nog steeds hoge scherpe geluiden"): a shared variant whose energy above 4 kHz, relative to its total (lib/measure.mjs
 *  hfDb), is ABOVE this many dB is too sharp and is dropped from its slot, EXCEPT that every slot keeps at least its least-sharp variant. The rule
 *  runs on the picked set (no back-fill: a drop never brings in a sound nobody has heard), the measurement is recorded per variant in the output
 *  (`hfDb`) and the drops in the report, so a re-run reproduces them. 0 dB = all energy is high, -20 dB = dull. */
export const SHARP_HF_DB = -3;
export const VOCAL_SLOTS = ['exert', 'hurtVocal', 'koVocal'];
/** Tim's ruling 2026-10-11 ("one universal hit"): these per-fighter hit slots are NOT selected any more. strikeImpact, throwSlam, counterImpact and
 *  the special contact all play the ONE universal hit (scripts/audio/universal-hit.mjs, src/audio/universalHit.ts); hurtMaterial is removed so a
 *  hit never doubles. Their generated candidates stay in the ledger, untouched. */
export const REMOVED_BY_UNIVERSAL_HIT = ['strikeImpact', 'throwSlam', 'counterImpact', 'hurtMaterial', 'special/contact'];

/** shared slot key -> the per-fighter slot ids (without the fighter) that feed it. */
export const SHARED_SOURCES = {
  select: ['select'],
  confirm: ['confirm'],
  strikeWhoosh: ['strikeWhoosh'],
  throwGrab: ['throwGrab'],
  parry: ['parry'],
  clash: ['clash'],
  koFall: ['koFall'],
  victory: ['victory'],
  'special/charge': ['special/charge', 'special-b/charge', 'special-c/charge'],
  'special/release': ['special/release', 'special-b/release', 'special-c/release'],
};
for (const k of REMOVED_BY_UNIVERSAL_HIT) if (k in SHARED_SOURCES) throw new Error(`${k} is removed by the universal-hit ruling`);

const argv = process.argv.slice(2);
const out = argv.includes('--out') ? path.resolve(argv[argv.indexOf('--out') + 1]) : path.join(AUDIO_SRC, 'shared-selection.json');

const text = readLedgerText();
const parsed = parseLedger(text);
if (!parsed.ok) throw new Error(`ledger unreadable: ${parsed.reason}`);
const bySlot = candidatesBySlot(parsed.state.records);
const fighterIds = Object.keys(VOICE_MAP);

/** Every passing, non-minimax candidate for `slotIds` (per-fighter slot ids) of the given fighters, tagged with its source. */
function pool(slotIds, fighters) {
  const list = [];
  for (const f of fighters) {
    for (const sid of slotIds) {
      for (const c of bySlot.get(`${f}/${sid}`) ?? []) {
        if (c.minimax || !c.pass) continue;
        if (!c.files?.opus || !c.files?.m4a) continue;
        if (!fs.existsSync(path.join(ROOT, c.files.opus)) || !fs.existsSync(path.join(ROOT, c.files.m4a))) continue;
        list.push({ ...c, sourceFighter: f, sourceSlot: sid });
      }
    }
  }
  // Equal scores (many candidates sit exactly on target) break by the raw file hash: deterministic, and it does not favour any fighter's name.
  return list.sort((a, b) => a.score - b.score || (a.rawSha256 < b.rawSha256 ? -1 : 1));
}

/** One tier: best first, one per source fighter, then the remainder (best first) if fewer fighters than needed have a passer. */
function takeTier(list, n, picked) {
  const seen = new Set(picked.map((c) => c.sourceFighter));
  for (const c of list) {
    if (picked.length >= n) break;
    if (seen.has(c.sourceFighter)) continue;
    seen.add(c.sourceFighter);
    picked.push(c);
  }
  for (const c of list) {
    if (picked.length >= n) break;
    if (!picked.includes(c)) picked.push(c);
  }
}

/** Best `n`: a clean (not crest-limited) candidate always beats a crest-limited one; inside a tier, one per source fighter first. */
function take(list, n) {
  const picked = [];
  takeTier(list.filter((c) => !c.crestLimited), n, picked);
  takeTier(list.filter((c) => c.crestLimited), n, picked);
  return picked;
}

const row = (c, i) => ({
  variant: i + 1,
  sourceFighter: c.sourceFighter,
  sourceSlot: c.sourceSlot,
  assetId: c.assetId,
  cand: c.cand,
  round: c.round,
  model: c.model,
  requestId: c.requestId,
  rawSha256: c.rawSha256,
  files: { opus: c.files.opus, m4a: c.files.m4a },
  outSha256: c.outSha256,
  outBytes: c.outBytes,
  durMs: c.durMs,
  samples: c.samples,
  syncMs: c.syncMs,
  syncKind: c.syncKind,
  loudness: { metric: c.metricKind, value: c.lufs, I: c.lufsI, mMax: c.lufsMMax, target: c.target },
  truePeakDb: c.tp,
  crestLimited: c.crestLimited,
  score: Number(c.score.toFixed(3)),
  ...(c.hfDb === undefined ? {} : { hfDb: c.hfDb }),
});

const doc = {
  schema: 2,
  generatedAt: new Date().toISOString(),
  ledgerSha256: sha256Hex(text),
  rule: `${VARIANTS} best PASSING candidates per slot by objective rank (lib/rank.mjs), at most one per source fighter while possible; shared slots pool all fighters, vocal slots pool per voice (src/audio/voiceMap.ts); then shared variants above ${SHARP_HF_DB} dB of energy over 4 kHz are dropped, keeping at least the least-sharp one per slot (2026-10-12)`,
  variants: VARIANTS,
  voiceMap: Object.fromEntries(Object.entries(VOICE_MAP).map(([id, v]) => [id, v.voice])),
  shared: {},
  vox: { male: {}, female: {} },
  report: { shared: {}, vox: { male: {}, female: {} } },
};

/** Drop the sharp variants of one shared slot (SHARP_HF_DB), keeping the rank order and always at least the least-sharp one. */
function dropSharp(picked) {
  const hf = picked.map((c) => hfDb(path.join(ROOT, c.files.opus)));
  let keep = hf.map((h) => h <= SHARP_HF_DB);
  if (!keep.some(Boolean)) {
    const least = hf.indexOf(Math.min(...hf));
    keep = hf.map((_, i) => i === least);
  }
  return { kept: picked.filter((_, i) => keep[i]).map((c) => ({ ...c, hfDb: Number(hf[picked.indexOf(c)].toFixed(2)) })), dropped: picked.filter((_, i) => !keep[i]).map((c) => ({ from: `${c.sourceFighter}/${c.sourceSlot} c${c.cand}.r${c.round}`, hfDb: Number(hf[picked.indexOf(c)].toFixed(2)) })) };
}

for (const [key, sids] of Object.entries(SHARED_SOURCES)) {
  const list = pool(sids, fighterIds);
  const { kept, dropped } = dropSharp(take(list, VARIANTS));
  doc.shared[key] = kept.map(row);
  doc.report.shared[key] = { passing: list.length, fighters: new Set(list.map((c) => c.sourceFighter)).size, chosen: kept.length, droppedSharp: dropped };
}
for (const kind of ['male', 'female']) {
  const fighters = fighterIds.filter((f) => VOICE_MAP[f].voice === kind);
  for (const slot of VOCAL_SLOTS) {
    const list = pool([slot], fighters);
    const picked = take(list, VARIANTS);
    doc.vox[kind][slot] = picked.map(row);
    doc.report.vox[kind][slot] = { passing: list.length, fighters: new Set(list.map((c) => c.sourceFighter)).size, chosen: picked.length };
  }
}

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(doc, null, 1));

const short = [];
let total = 0;
for (const [k, v] of Object.entries(doc.shared)) {
  total += v.length;
  if (v.length < VARIANTS) short.push(`shared/${k}: ${v.length}`);
}
for (const kind of ['male', 'female']) {
  for (const [k, v] of Object.entries(doc.vox[kind])) {
    total += v.length;
    if (v.length < VARIANTS) short.push(`vox/${kind}/${k}: ${v.length}`);
  }
}
console.log(`wrote ${path.relative(ROOT, out)}: ${total} sounds (${Object.keys(doc.shared).length} shared slots + ${VOCAL_SLOTS.length} vocal slots x 2 voices), short: ${short.length ? short.join(', ') : 'none'}`);
if (short.length) process.exitCode = 0; // reported, not fatal: the runtime keeps a synth stand-in for any slot with no sample
