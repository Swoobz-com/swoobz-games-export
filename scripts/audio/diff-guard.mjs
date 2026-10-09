// THE G5 DIFF GUARD (AUDIO-SPEC r3 G5 rules 1-7 + r3.1 E-M1/E-M2 rule 8 + FREEZE N1/N2).
//
//   node scripts/audio/diff-guard.mjs <base> [--exact] [--json out.json]
//
// --exact (WI-6, ruling WI-5c 3): also require fightProvider.ts's diff to be EXACTLY the intended one (exactProviderDiff: every frozen
// removal and every A7 addition, each exactly as often). Against the pre-WI-5 base (9858208 / b795392) that is the 31 removals + the 4
// additions; against a base that already carries WI-5b (a067083) it is WI-6's own 1 removal + the 4 additions.
//
// Compares the WORKING TREE against <base> (a commit) and runs the pure classifier of src/audio/tooling/diffGuard.ts
// (unit-tested with every control in diffGuard.test.ts). Exit 0 = every rule holds, 1 = a rule failed, 2 = the guard
// could not run (no git, an unknown base, a missing file): a guard that cannot run is NOT a pass.
//
// Rule 1 here covers the five named engine modules AND every file under src/engine/** and src/characters/** (tracked
// or not, at base or at head): each must be byte-identical, and the git blob SHAs are printed as the proof. Rules 2+3
// are the proof that every NON-audio line of fightProvider.ts is unchanged: a removed line must byte-match the frozen
// removable list, an added line must be one of the frozen WI-6 lines, so no other line can differ.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { classify, exactProviderDiff, FP, FE, CHOREO, FROZEN_FILES } from '../../src/audio/tooling/diffGuard.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const base = argv.find((a) => !a.startsWith('--'));
const jsonOut = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : null;
const exact = argv.includes('--exact');
const abort = (msg) => {
  console.log(`[ ABORT ] ${msg} (exit 2: the guard did not run, this is NOT a pass)`);
  process.exit(2);
};
if (!base) abort('usage: node scripts/audio/diff-guard.mjs <base>');

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
let baseSha;
try {
  baseSha = git('rev-parse', '--verify', `${base}^{commit}`).trim();
} catch {
  abort(`unknown base ${base}`);
}
const headDesc = git('rev-parse', '--short', 'HEAD').trim();

const atBase = (p) => {
  try {
    return git('show', `${baseSha}:${p}`);
  } catch {
    return null;
  }
};
const atHead = (p) => {
  const f = path.join(ROOT, p);
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
};
const blobBase = (p) => {
  try {
    return git('rev-parse', `${baseSha}:${p}`).trim();
  } catch {
    return null;
  }
};
const blobHead = (p) => (fs.existsSync(path.join(ROOT, p)) ? git('hash-object', '--', p).trim() : null);

// rule 1's set: the five named files + every path under src/engine and src/characters at base or at head (incl. untracked)
const listBase = git('ls-tree', '-r', '--name-only', baseSha, '--', 'src/engine', 'src/characters').split('\n').filter(Boolean);
const listHead = git('ls-files', '--cached', '--others', '--exclude-standard', '--', 'src/engine', 'src/characters').split('\n').filter(Boolean);
const frozenFiles = [...new Set([...FROZEN_FILES, ...listBase, ...listHead])].sort();
for (const p of [FP, FE, CHOREO]) if (atHead(p) === null || atBase(p) === null) abort(`${p} is missing at base or at head`);

const files = [...new Set([FP, FE, CHOREO, ...frozenFiles])];
const baseMap = {};
const headMap = {};
for (const p of files) {
  baseMap[p] = atBase(p);
  headMap[p] = atHead(p);
}

// rule 9 (WI-5b-R4) resolves FightExperience.tsx's imports through the head file set: every src module of the working tree (tracked or not)
const srcHead = git('ls-files', '--cached', '--others', '--exclude-standard', '--', 'src').split('\n').filter(Boolean);
for (const p of srcHead) if (!(p in headMap)) headMap[p] = atHead(p);
const out = classify({ base: baseMap, head: headMap, frozenFiles });

console.log(`=== G5 DIFF GUARD: working tree (HEAD ${headDesc} + uncommitted changes) vs base ${base} (${baseSha.slice(0, 7)}) ===`);
const NAMES = {
  1: 'untouched files (engine + characters, byte-identical)',
  2: 'fightProvider.ts removed lines are all in the frozen list; the settle lines are byte-identical (WI-6)',
  3: 'fightProvider.ts added lines are only the frozen WI-6 lines / comments',
  4: 'forbidden identifiers in added FP lines and in FE audio/plan hunks',
  5: 'frozen tables (FP timing consts, CHO, choreo exports)',
  7: 'FE call-site allowlist + frozen declarations / writes',
  8: 'FE declaration closure (checker, writes followed) has no forbidden identifier',
  9: 'no audio reference outside the frozen allowlist: FE hook + exchange statement (R4); repo-wide audio-API ban, audio importers, pinned data-sfx / aria-pressed / highlight sites in src/ui (R5)',
};
for (const r of out.results) {
  console.log(`${r.ok ? '[ PASS ]' : '[ FAIL ]'} rule ${r.rule}: ${NAMES[r.rule]}`);
  for (const f of r.findings.slice(0, 25)) console.log(`         - ${f}`);
  if (r.findings.length > 25) console.log(`         ... ${r.findings.length - 25} more`);
}
if (out.closure) {
  console.log(`[ INFO ] rule 8 closure: ${out.closure.nodes} nodes from ${out.closure.symbols} symbols, ${out.closure.writes} write sites followed; audio call sites seeded: ${out.closure.audioCalls}; seeds: ${out.closure.seeds.join(', ')}`);
}

// the blob-SHA proof for rule 1, and the FP change summary
const shaRows = frozenFiles.map((p) => ({ p, b: blobBase(p), h: blobHead(p) }));
const diffShas = shaRows.filter((r) => r.b !== r.h);
console.log(`[ INFO ] blob SHAs: ${shaRows.length} files under src/engine + src/characters (+ the 5 named), ${diffShas.length} differ${diffShas.length ? `: ${diffShas.map((r) => `${r.p} ${r.b} -> ${r.h}`).join('; ')}` : ' (every base blob == head blob)'}`);
for (const p of ['src/engine/fightCampaign.ts', 'src/engine/fightStakes.ts', 'src/engine/secureRng.ts', 'src/engine/fightEngine.ts']) {
  const r = shaRows.find((x) => x.p === p);
  if (r) console.log(`         ${p}: base ${r.b}  head ${r.h}`);
}
const fpNum = git('diff', '--numstat', baseSha, '--', FP).trim();
console.log(`[ INFO ] ${FP}: base blob ${blobBase(FP)}, working-tree blob ${blobHead(FP)}; numstat (added, removed): ${fpNum || '0 0 (unchanged)'}`);

// WI-6 (ruling WI-5c 3): --exact, the provider diff equals the intended one
const exactFindings = exact ? exactProviderDiff(baseMap[FP] ?? '', headMap[FP] ?? '') : null;
if (exactFindings) {
  console.log(`${exactFindings.length ? '[ FAIL ]' : '[ PASS ]'} --exact: ${FP}'s diff is EXACTLY the intended one (every frozen removal and every A7 addition, each exactly as often)`);
  for (const f of exactFindings) console.log(`         - ${f}`);
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ base, baseSha, results: out.results, failing: out.failing, closure: out.closure, shaRows, exact: exactFindings }, null, 1));
const pass = out.failing.length === 0 && !(exactFindings && exactFindings.length > 0);
console.log(pass ? `\n=== DIFF GUARD PASS: all rules hold vs ${base} ===` : `\n=== DIFF GUARD FAIL: rules ${out.failing.join(', ')} ===`);
process.exit(pass ? 0 : 1);
