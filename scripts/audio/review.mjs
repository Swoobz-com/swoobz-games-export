// Writes /audio-src/pilot/REVIEW.md from the ledger: per slot, the candidates that PASSED the objective suite with their
// metrics, plus a one-line summary of the rejects and why. It does NOT choose: the ear checks (wordless, material read,
// "sanctum reads as final boss", "announcer works") belong to the orchestrator and Tim.
//
//   node scripts/audio/review.mjs [--batch pilot] [--out <file>]
import fs from 'node:fs';
import path from 'node:path';
import { AUDIO_SRC, PLAN, ROOT, ensureDir } from './lib/common.mjs';
import { readLedgerText } from './lib/ledger.mjs';
import { CLASSES } from './lib/slots.mjs';

const argv = process.argv.slice(2);
const batch = argv.includes('--batch') ? argv[argv.indexOf('--batch') + 1] : 'pilot';
const out = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : path.join(AUDIO_SRC, 'pilot', 'REVIEW.md');
const plan = JSON.parse(fs.readFileSync(PLAN, 'utf8'));
const cands = [];
const posts = new Map();
for (const l of readLedgerText().split('\n')) {
  if (!l) continue;
  const r = JSON.parse(l);
  if (r.kind === 'candidate') cands.push(r);
  if (r.kind === 'post') posts.set(`${r.assetId}#${r.round}#${r.cand}#${r.rawSha256}`, r);
}
const byslot = new Map();
for (const c of cands) {
  const p = posts.get(`${c.assetId}#${c.round}#${c.cand}#${c.rawSha256}`);
  const key = c.slotId;
  if (!byslot.has(key)) byslot.set(key, []);
  byslot.get(key).push({ c, p });
}
const f = (v, d = 1) => (v === null || v === undefined || Number.isNaN(v) ? 'n/a' : Number(v).toFixed(d));
const lines = [];
const L = (s = '') => lines.push(s);
let totals = { slots: 0, cands: 0, pass: 0, reject: 0, unposted: 0, slotsWithoutEnough: 0 };

function sfxRow({ c, p }) {
  const q = p.post;
  const flags = [q.crestLimited ? `crest-limited (${f(q.loudnessShortfallLu)} LU short, peak GR ~${f(q.estGainReductionDb)} dB)` : null].filter(Boolean).join('; ');
  const metric = q.metric === 'M' ? q.lufsAfter?.mMax : q.lufsAfter?.I;
  return `| c${c.cand}${c.model && /minimax/.test(c.model) ? ' (minimax)' : ''} | ${f(q.durMs, 0)} | ${f(q.syncMs)} (${q.syncKind}) | ${q.metric === 'M' ? 'M' : 'I'} ${f(metric)} / ${f(q.target, 0)} | ${f(q.truePeakDb)} | ${f(q.phaseMean, 2)} | ${flags || 'on target'} | \`${q.outFiles?.opus}\` |`;
}
function loopRow({ c, p }) {
  const q = p.post;
  const grid = q.seam?.grid;
  return `| c${c.cand}${/minimax/.test(c.model ?? '') ? ' (minimax)' : ''} | ${f(q.durMs / 1000, 2)} s | ${q.bpm ? `${f(q.bpm, 2)} (${q.bars} bars)` : 'tile'} | I ${f(q.lufsAfter?.I)} / ${q.target} | ${f(q.truePeakDb)} | ${f(q.phaseMean, 2)} | seam: flux ${f(q.seam?.seamFlux, 0)}/${f(q.seam?.threshold, 0)}, jump ${f(q.seam?.jump, 4)}, grid ${grid ? (grid.inconclusive ? 'n/a' : f(grid.deltaMs) + ' ms') : 'n/a'}; control fails: ${q.seamControl?.failsAsRequired} | \`${q.outFiles?.opus}\` |`;
}

L(`# ${batch.toUpperCase()} round 0: objective review (no ear picks)`);
L();
L(`Generated ${new Date().toISOString()} from \`scripts/audio/ledger/ledger.jsonl\` by \`scripts/audio/review.mjs\`.`);
L();
L('Every candidate was judged on the OBJECTIVE suite only: loudness target, true peak, duration, onset found, no clipping, phase rule, codec peak (+ seam, hard-cut control, BPM band, decoded length for loops). **Not judged here (by ear, for the orchestrator and Tim):** wordless / no music in SFX, material read, "sanctum reads as the final boss", "announcer works", and the minimax-vs-ElevenLabs docks A/B.');
L();
L('Reading the tables: `loud` is the class metric (M = max momentary LUFS-M, I = integrated LUFS-I) / its target. **A class target is a MAXIMUM** ("-12 LUFS-M max", spec C): a peaky candidate is limited by at most 6 dB of peak reduction and then stops short of the target, flagged `crest-limited`; the shortfall is for the mix (WI-7) to make up. `sync` is the onset (whoosh/grab/release: the envelope peak) in ms from the start of the trimmed file (the pre-roll is 5 ms).');
L();

const order = [...plan.slots].filter((s) => s.batch === batch);
const groups = new Map();
for (const s of order) {
  const g = s.category === 'fighter' ? s.fighterId : s.category;
  if (!groups.has(g)) groups.set(g, []);
  groups.get(g).push(s);
}
for (const [g, slots] of groups) {
  L(`## ${g}`);
  L();
  for (const s of slots) {
    const rows = byslot.get(s.slotId) ?? [];
    if (!rows.length) {
      L(`### ${s.slotId}: NO CANDIDATES GENERATED`);
      L();
      continue;
    }
    totals.slots++;
    const pass = rows.filter((r) => r.p?.verdict === 'pass');
    const rej = rows.filter((r) => r.p && r.p.verdict !== 'pass');
    const unposted = rows.filter((r) => !r.p);
    totals.cands += rows.length;
    totals.pass += pass.length;
    totals.reject += rej.length;
    totals.unposted += unposted.length;
    const need = s.kind === 'voice' ? 1 : s.variants;
    const short = pass.length < need;
    if (short) totals.slotsWithoutEnough++;
    const cls = CLASSES[s.cls];
    L(`### ${s.slotId}  (${s.kind}, class ${s.cls}: ${cls.metric === 'M' ? 'LUFS-M max' : 'LUFS-I'} ${cls.target}, TP <= ${cls.tp}; needs ${need} ${s.kind === 'voice' ? 'pick' : 'variant(s)'})`);
    L();
    L(`${pass.length} of ${rows.length} pass${short ? ` **SHORT: ${need} needed, ${pass.length} available**` : ''}${unposted.length ? `; ${unposted.length} not yet posted` : ''}.`);
    L();
    if (pass.length) {
      if (s.kind === 'music' || s.kind === 'ambience') {
        L('| cand | length | tempo | loud | TP dBTP | phase | seam | file |');
        L('|---|---|---|---|---|---|---|---|');
        for (const r of pass) L(loopRow(r));
      } else {
        L('| cand | dur ms | sync ms | loud | TP dBTP | phase | note | file |');
        L('|---|---|---|---|---|---|---|---|');
        for (const r of pass) L(sfxRow(r));
        const vals = pass.map((r) => (r.p.post.metric === 'M' ? r.p.post.lufsAfter.mMax : r.p.post.lufsAfter.I)).filter((v) => typeof v === 'number');
        if (vals.length > 1) {
          const spread = Math.max(...vals) - Math.min(...vals);
          L();
          L(`Variant spread among passers: ${f(spread, 2)} LU (limit 1.5)${spread > 1.5 ? ' **OVER**' : ''}.`);
        }
      }
      L();
    }
    if (rej.length) {
      L(`Rejected (${rej.length}): ` + rej.map((r) => `c${r.c.cand}: ${String(r.p.rejectReason).replace(/\s+/g, ' ').slice(0, 180)}`).join(' / '));
      L();
    }
  }
}
L('## Totals');
L();
L(`${totals.slots} slots, ${totals.cands} candidates: **${totals.pass} pass**, ${totals.reject} rejected, ${totals.unposted} not posted. ${totals.slotsWithoutEnough} slot(s) have fewer passing candidates than variants needed.`);
L();
ensureDir(path.dirname(out));
fs.writeFileSync(out, lines.join('\n'));
console.log(`wrote ${path.relative(ROOT, out)}: ${JSON.stringify(totals)}`);
