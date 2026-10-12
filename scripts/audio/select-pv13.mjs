// ROUND pv13: put the gated CC0 replacements (replace-cc0.mjs --gate) into the shared / voice-set selection, ONLY on the rows Tim marked
// "past niet" on the list page (2026-10-12). Every unmarked variant stays exactly as it is, at its own position.
//
//   node scripts/audio/select-pv13.mjs [--rank <jev ranking json>]      rewrites /audio-src/shared-selection.json (a copy of the old one is kept
//                                                                       as shared-selection.pre-pv13.json), then run emit-manifest.mjs
//
// Per action: the passing candidates, ordered by the Jev choice over their measured features (--rank; probabilities high first), ties and
// unranked by the lower raw energy above 4 kHz. The marked positions take them in order; a marked position with no passing candidate left is
// REMOVED from the rotation; an action left with zero variants is listed as MUTED (src/audio/mutedActions.ts must then switch it off).
import fs from 'node:fs';
import path from 'node:path';
import { AUDIO_SRC, ROOT } from './lib/common.mjs';

export const REV = 'pv13';
/** Tim's marks, verbatim keys of the list page ("kopieer lijst", 2026-10-12): owner/slot/variant. */
export const MARKED = [
  'shared/select/1', 'shared/select/2', 'shared/confirm/1', 'shared/confirm/3', 'shared/strikeWhoosh/1', 'shared/strikeWhoosh/2',
  'shared/throwGrab/1', 'shared/throwGrab/2', 'shared/parry/1', 'shared/clash/1', 'shared/clash/2', 'shared/clash/3',
  'shared/specialCharge/1', 'shared/specialCharge/2', 'shared/specialCharge/3', 'shared/specialRelease/1', 'shared/specialRelease/2',
  'shared/koFall/1', 'shared/koFall/2', 'shared/koFall/3',
  ...['male', 'female'].flatMap((g) => ['exert', 'hurtVocal', 'koVocal'].flatMap((s) => [1, 2, 3].map((n) => `${g}/${s}/${n}`))),
];
/** list-page slot name -> selection key (the manifest's slot key) */
const KEY_OF = { specialCharge: 'special/charge', specialRelease: 'special/release' };

const argv = process.argv.slice(2);
const flag = (n, d = null) => {
  const i = argv.indexOf(`--${n}`);
  return i < 0 ? d : argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[i + 1];
};
const base = (f) => f.split('/').pop().replace(/\.(ogg|wav|flac|mp3)$/i, '');

function main() {
  const selFile = path.join(AUDIO_SRC, 'shared-selection.json');
  const backup = path.join(AUDIO_SRC, 'shared-selection.pre-pv13.json');
  if (!fs.existsSync(backup)) fs.copyFileSync(selFile, backup);
  const sel = JSON.parse(fs.readFileSync(backup, 'utf8')); // always start from the pre-pv13 selection: re-runs are idempotent
  const gate = JSON.parse(fs.readFileSync(path.join(AUDIO_SRC, 'cc0r', 'gate.json'), 'utf8'));
  const rankFile = flag('rank', null);
  const rank = typeof rankFile === 'string' ? JSON.parse(fs.readFileSync(rankFile, 'utf8')) : {};
  const removed = [];
  const log = [];
  const groups = [...new Set(MARKED.map((m) => m.split('/').slice(0, 2).join('/')))];
  for (const g of groups) {
    const [owner, slot] = g.split('/');
    const key = KEY_OF[slot] ?? slot;
    const row = `${owner}/${key}`;
    const table = owner === 'shared' ? sel.shared : sel.vox[owner];
    const old = table[key] ?? [];
    const probs = rank[row]?.probabilities ?? {};
    const pass = gate.filter((r) => r.row === row && r.pass).sort((a, b) => (probs[`c${b.cand}`] ?? 0) - (probs[`c${a.cand}`] ?? 0) || a.rawHfPct - b.rawHfPct);
    const next = [];
    old.forEach((pick, i) => {
      const id = `${owner}/${slot}/${i + 1}`;
      if (!MARKED.includes(id)) {
        next.push({ ...pick });
        return;
      }
      const r = pass.shift();
      if (!r) {
        const fails = gate.filter((x) => x.row === row);
        const cat = (s) => (/^words/.test(s) ? 'words in the transcript' : /^post verdict/.test(s) ? 'post loudness/level' : /^transient/.test(s) ? 'late transient' : /^sine/.test(s) ? 'sine screen' : /^tone/.test(s) ? 'tone/whistle' : /4 kHz/.test(s) ? 'energy above 4 kHz' : /^start/.test(s) ? 'start not at sample 0' : /^peak sync/.test(s) ? 'peak sync longer than the shortest observed lead' : /^charge sync/.test(s) ? 'charge sync too late to place' : s.split(':')[0]);
        const hist = {};
        for (const x of fails.filter((y) => !y.pass)) for (const c of new Set(x.reasons.map(cat))) hist[c] = (hist[c] ?? 0) + 1;
        const top = Object.entries(hist).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(', ');
        const why = fails.length ? `${fails.filter((x) => x.pass).length} of ${fails.length} CC0 candidates passed the gate, too few for every marked variant (failures: ${top})` : 'no candidate was built';
        removed.push({ id, file: `${key.replace('/', '-')}-${i + 1}.opus`, was: `${pick.sourceFighter} · c${pick.cand}.r${pick.round}`, outcome: 'removed', reason: why });
        log.push(`${id}: REMOVED (${why})`);
        return;
      }
      const packs = [...new Set(r.sources.map((s) => s.pack))];
      next.push({
        variant: 0,
        sourceFighter: null,
        sourceSlot: 'cc0',
        assetId: `pv13/${row}`,
        cand: r.cand,
        round: 0,
        model: 'cc0-recorded',
        files: r.files,
        outSha256: { opus: r.outSha256 },
        syncMs: r.syncMs,
        durMs: r.durMs,
        label: r.label,
        replaces: id,
        cc0: { pack: packs.join(' + '), file: r.sources.map((s) => base(s.file)).join(' + '), rev: REV },
      });
      log.push(`${id}: REPLACED by c${r.cand} "${r.label}" (${packs.join(' + ')})`);
    });
    next.forEach((p, i) => (p.variant = i + 1));
    table[key] = next;
    if (next.length === 0) {
      for (const r of removed.filter((x) => x.id.startsWith(`${owner}/${slot}/`))) r.outcome = 'muted';
      log.push(`${g}: ZERO variants left -> MUTED`);
    }
  }
  writeProvenance(sel, gate, removed);
  sel.removed = removed;
  sel.pv13 = { at: new Date().toISOString(), rule: 'Tim\'s "past niet" rows only; passing CC0 candidates by Jev choice probability, then lower raw energy above 4 kHz', log };
  fs.writeFileSync(selFile, JSON.stringify(sel, null, 1));
  for (const l of log) console.log(l);
  console.log(`wrote ${path.relative(ROOT, selFile)} (removed ${removed.filter((r) => r.outcome === 'removed').length}, muted rows ${removed.filter((r) => r.outcome === 'muted').length})`);
}

/** public/assets/audio/sfx-cc0/PROVENANCE-pv13.md: every SHIPPED pv13 file, its recipe, and every source recording with its page and licence. */
function writeProvenance(sel, gate, removed) {
  const rows = [];
  const packs = new Map();
  const tables = [['shared', sel.shared], ['male', sel.vox.male], ['female', sel.vox.female]];
  for (const [owner, table] of tables) {
    for (const [key, picks] of Object.entries(table)) {
      for (const p of picks) {
        if (!p.cc0) continue;
        const g = gate.find((r) => r.row === `${owner}/${key}` && r.cand === p.cand);
        const dir = owner === 'shared' ? 'shared' : `vox/${owner}`;
        for (const s of g.sources) packs.set(s.pack, s);
        rows.push(`| ${dir}/${key.replace('/', '-')}-${p.variant}.opus / .m4a | ${p.replaces} | ${p.label} | ${g.sources.map((s) => `${s.pack}: ${s.file} (source flat-top runs ${s.sourceClipRuns})`).join('<br>')} | ${g.sources.map((s) => s.license).filter((v, i, a) => a.indexOf(v) === i).join('; ')} |`);
      }
    }
  }
  const md = [
    '# pv13 replacements: recorded CC0 samples (provenance)',
    '',
    'Generated by `scripts/audio/replace-cc0.mjs` + `scripts/audio/select-pv13.mjs` (2026-10-12) for the rows Tim marked "past niet" on the list page.',
    'Every file below is an offline ffmpeg bake (trim / fade / low-pass / pitch / layer) of recordings whose source page states CC0. Each licence was',
    'read on the source page on 2026-10-12 (OpenGameArt "License(s)" field; Kenney page + License.txt in the zip). Nothing here is CC-BY only,',
    'non-commercial, or taken from any commercial game. CC0 needs no attribution; credit is given here anyway.',
    '',
    '| Source pack | Page | Author | Licence (as stated) |',
    '|---|---|---|---|',
    ...[...packs.values()].map((s) => `| ${s.pack} | ${s.packUrl} | ${s.author} | ${s.license} |`),
    '',
    '| Published file (assets/audio/) | Replaces the marked row | Recipe | Source recordings (pack: file) | Licence |',
    '|---|---|---|---|---|',
    ...rows,
    '',
    removed.length ? `Removed / muted rows (no replacement passed the gate): ${removed.map((r) => `${r.id} (${r.outcome})`).join(', ')}.` : 'No marked row was removed or muted.',
    '',
    'Processing: post chain (scripts/audio/post.mjs, the class loudness of the slot), then the hype finish (scripts/audio/hype.mjs finishSfx: onset at',
    'sample 0, 4.5 kHz low-pass, opus 48k + AAC 48k). "source flat-top runs" = runs of >= 3 consecutive full-scale samples in the source recording',
    'itself, at its own rate (the gate measures the bake; this records whether an ingredient was clipped at the source).',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(ROOT, 'public', 'assets', 'audio', 'sfx-cc0', 'PROVENANCE-pv13.md'), md);
}

main();
