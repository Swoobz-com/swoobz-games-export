// Writes /audio-src/selection.json: the chosen candidate per slot (BEST OBJECTIVE, the same ranking as the listening page), with
// everything the integration agent needs to emit the manifests: shipped asset ids, the post-chain files, hashes, sync points,
// loudness, loop data. It does NOT choose by ear; Tim's ear overrides are applied by editing this file's "override" map later.
//
//   node scripts/audio/select.mjs [--out <file>]
//
// A slot with `variants` assets gets the top `variants` passing candidates (best first) mapped to variant 1..N. Fewer passers than
// variants => status "short" and the missing asset ids are listed (the integration agent falls back to synth for those); none =>
// "none". Only PASSING candidates are ever chosen. The minimax docks cue is NOT chosen: it is listed under `comparisons`.
import fs from 'node:fs';
import path from 'node:path';
import { AUDIO_SRC, PLAN, ROOT } from './lib/common.mjs';
import { readLedgerText } from './lib/ledger.mjs';
import { candidatesBySlot } from './lib/rank.mjs';
import { parseLedger, sha256Hex } from '../../src/audio/tooling/genBudget.ts';

const argv = process.argv.slice(2);
const out = argv.includes('--out') ? path.resolve(argv[argv.indexOf('--out') + 1]) : path.join(AUDIO_SRC, 'selection.json');
const plan = JSON.parse(fs.readFileSync(PLAN, 'utf8'));
const text = readLedgerText();
const parsed = parseLedger(text);
if (!parsed.ok) throw new Error(`ledger unreadable: ${parsed.reason}`);
const bySlot = candidatesBySlot(parsed.state.records);
const assetsBySlot = new Map();
for (const a of plan.assets) {
  if (!assetsBySlot.has(a.slotId)) assetsBySlot.set(a.slotId, []);
  assetsBySlot.get(a.slotId).push(a);
}

const pick = (c, assetId, variant) => ({
  assetId,
  variant,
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
  phaseMean: c.phaseMean,
  crestLimited: c.crestLimited,
  ...(c.loop ? { loop: { bpm: c.bpm, bars: c.bars, loopStartS: 0, loopEndS: c.loopEndS, samples: c.samples, sampleRate: 48000 } } : {}),
});

const slots = {};
const counts = { slots: 0, ok: 0, short: 0, none: 0, assetsChosen: 0, assetsMissing: 0, crestLimitedChosen: 0, byCategory: {} };
const comparisons = {};
for (const s of plan.slots) {
  const all = bySlot.get(s.slotId) ?? [];
  const normal = all.filter((x) => !x.minimax).filter((x) => x.pass).sort((a, b) => a.score - b.score);
  const assets = assetsBySlot.get(s.slotId) ?? [];
  const chosen = normal.slice(0, assets.length).map((c, i) => pick(c, assets[i].assetId, assets[i].variant));
  const missing = assets.slice(chosen.length).map((a) => a.assetId);
  const status = chosen.length === 0 ? 'none' : missing.length ? 'short' : 'ok';
  slots[s.slotId] = {
    kind: s.kind,
    category: s.category,
    batch: s.batch,
    fighterId: s.fighterId,
    arenaId: s.arenaId,
    slot: s.slot,
    specialUrl: s.specialUrl,
    conditional: s.conditional === true,
    cls: s.cls,
    need: assets.length,
    candidatesGenerated: all.filter((x) => !x.minimax).length,
    candidatesPassing: all.filter((x) => !x.minimax && x.pass).length,
    status,
    chosen,
    missingAssetIds: missing,
  };
  counts.slots++;
  counts[status]++;
  counts.assetsChosen += chosen.length;
  counts.assetsMissing += missing.length;
  counts.crestLimitedChosen += chosen.filter((c) => c.crestLimited).length;
  const bc = (counts.byCategory[s.category] ??= { slots: 0, ok: 0, short: 0, none: 0 });
  bc.slots++;
  bc[status]++;
  const mm = all.filter((x) => x.minimax);
  if (mm.length) comparisons[s.slotId] = { minimax: mm.map((c) => pick(c, s.slotId, 0)).map((p, i) => ({ ...p, pass: mm[i].pass, rejectReason: mm[i].reason })) };
}
const doc = {
  schema: 1,
  generatedAt: new Date().toISOString(),
  ledgerSha256: sha256Hex(text),
  rule: 'best OBJECTIVE candidate per slot (scripts/audio/lib/rank.mjs); only passing candidates; an ear override edits `override` below, never `slots`',
  note: 'files are repo-relative paths under /audio-src/ (gitignored): the integration agent copies them into public/assets/audio. Candidates ship in the shown order: variant 1 is the best.',
  override: {},
  counts,
  comparisons,
  slots,
};
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(doc, null, 1));

// internal consistency: chosen are passers with files on disk, no asset chosen twice
const problems = [];
const seen = new Set();
for (const [id, s] of Object.entries(slots)) {
  for (const c of s.chosen) {
    if (seen.has(c.assetId)) problems.push(`${c.assetId} chosen twice`);
    seen.add(c.assetId);
    for (const k of ['opus', 'm4a']) if (!c.files[k] || !fs.existsSync(path.join(ROOT, c.files[k]))) problems.push(`${id}: ${k} file missing`);
  }
}
console.log(`wrote ${path.relative(ROOT, out)}: ${JSON.stringify({ slots: counts.slots, ok: counts.ok, short: counts.short, none: counts.none, assetsChosen: counts.assetsChosen, assetsMissing: counts.assetsMissing, crestLimitedChosen: counts.crestLimitedChosen })}`);
if (problems.length) {
  console.error(problems.slice(0, 20).join('\n'));
  process.exit(1);
}
