// Audits the ledger for completeness (the WI-10 / WI-12 holdgate): every generated candidate must carry prompt, model,
// settings, request id, cost (estimate + actual + basis), raw file + raw sha256 (re-hashed against the file on disk when it
// exists), and a `post` record with the exact ffmpeg chain. No FAL key may appear anywhere in the ledger. No candidate may be
// for a `rest` batch before a valid GO, and no special-take candidate may name an unregistered clip.
//
//   npx vite-node scripts/audio/ledger-audit.mjs        exit 0 = complete, 1 = gaps found, 3 = ledger unreadable
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { FIGHTERS } from '../../src/characters/index.ts';
import { clipVariants } from '../../src/characters/types.ts';
import { parseLedger } from '../../src/audio/tooling/genBudget.ts';
import { LEDGER, ROOT } from './lib/common.mjs';

const text = fs.readFileSync(LEDGER, 'utf8');
const parsed = parseLedger(text);
if (!parsed.ok) {
  console.error(`ledger unreadable: ${parsed.reason}`);
  process.exit(3);
}
const st = parsed.state;
const gaps = [];
const key = (r) => `${r.assetId}#${r.round}#${r.cand}#${r.rawSha256}`;
const posts = new Map();
for (const r of st.records) if (r.kind === 'post') posts.set(key(r), r);
const cands = st.records.filter((r) => r.kind === 'candidate');
const nonEmpty = (v) => v !== undefined && v !== null && !(typeof v === 'string' && v.trim() === '') && !(Array.isArray(v) && v.length === 0);

for (const c of cands) {
  const id = `${c.assetId} c${c.cand}${/minimax/.test(c.model ?? '') ? ' (minimax)' : ''}`;
  for (const f of ['prompt', 'negative', 'model', 'endpoint', 'settings', 'requestId', 'reserveId', 'submittedAt', 'completedAt', 'costBasis', 'chargedTo', 'rawFile', 'rawSha256']) if (!nonEmpty(c[f])) gaps.push(`${id}: empty ${f}`);
  for (const f of ['estimateMicro', 'actualMicro']) if (!Number.isSafeInteger(c[f])) gaps.push(`${id}: ${f} is not an integer`);
  if (c.batch !== 'pilot' && !st.validGo) gaps.push(`${id}: batch ${c.batch} generated before a valid GO`);
  const file = path.join(ROOT, c.rawFile ?? '');
  if (fs.existsSync(file)) {
    const h = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    if (h !== c.rawSha256) gaps.push(`${id}: raw file sha256 differs from the ledger`);
  } else gaps.push(`${id}: raw file missing on disk (${c.rawFile})`);
  const p = posts.get(key(c));
  if (!p) gaps.push(`${id}: no post record`);
  else {
    const q = p.post ?? {};
    if (!nonEmpty(q.chain)) gaps.push(`${id}: post record has no ffmpeg chain`);
    if (!nonEmpty(q.ffmpegVersion)) gaps.push(`${id}: post record has no ffmpeg version`);
    if (!nonEmpty(p.verdict)) gaps.push(`${id}: post record has no verdict`);
    if (!nonEmpty(p.judgedBy)) gaps.push(`${id}: post record has no judgedBy`);
    for (const f of ['lufsBefore', 'lufsAfter', 'truePeakDb', 'durMs', 'samples', 'outFiles', 'outSha256', 'outBytes', 'checks']) if (!nonEmpty(q[f]) && q[f] !== 0) gaps.push(`${id}: post.${f} missing`);
    if (p.verdict === 'reject' && !nonEmpty(p.rejectReason)) gaps.push(`${id}: rejected with no reason`);
    // the post outputs exist and match their hashes
    for (const k of ['opus', 'm4a']) {
      const f = q.outFiles?.[k] && path.join(ROOT, q.outFiles[k]);
      if (!f || !fs.existsSync(f)) gaps.push(`${id}: ${k} output missing on disk`);
      else if (crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') !== q.outSha256?.[k]) gaps.push(`${id}: ${k} sha256 differs from the ledger (re-posted since?)`);
    }
  }
  // unregistered take check
  if (c.category === 'fighter' && c.specialUrl) {
    const def = FIGHTERS[c.fighterId];
    const reg = def ? clipVariants(def, 'special').map((x) => x.url) : [];
    if (!reg.includes(c.specialUrl)) gaps.push(`${id}: specialUrl ${c.specialUrl} is not a registered clip`);
  }
}
// request ids unique across candidates of different (asset,cand)
const seen = new Map();
for (const c of cands) {
  if (seen.has(c.requestId)) gaps.push(`request id ${c.requestId} used by two candidates`);
  seen.set(c.requestId, c.assetId);
}
// every settled reserve has a basis; no open reserves
for (const [id, rs] of st.reserves) {
  if (!st.settles.has(id)) gaps.push(`reserve ${id} (${rs.assetId}) is not settled`);
}
for (const r of st.records.filter((x) => x.kind === 'settle')) if (!nonEmpty(r.costBasis)) gaps.push(`settle ${r.reserveId}: no costBasis`);
// secrets
const key0 = process.env.FAL_KEY;
if (key0 && key0.length > 8 && text.includes(key0)) gaps.push('the live FAL_KEY appears in the ledger');
if (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{16,}|\bfal_[A-Za-z0-9_-]{16,}/i.test(text)) gaps.push('a key-shaped string appears in the ledger');

console.log(`ledger audit: ${cands.length} candidates, ${[...posts.values()].length} post records, ${st.reserves.size} reserves, ${st.records.filter((r) => r.kind === 'probe').length} probes`);
if (gaps.length) {
  console.error(`\n${gaps.length} GAP(S):\n  - ${gaps.slice(0, 60).join('\n  - ')}${gaps.length > 60 ? `\n  ... and ${gaps.length - 60} more` : ''}`);
  process.exit(1);
}
console.log('ledger audit PASSED: every candidate carries prompt, model, settings, request id, cost + basis, raw sha256 (re-hashed), post chain, verdict; every reserve is settled; no key; no rest asset; no unregistered take.');
