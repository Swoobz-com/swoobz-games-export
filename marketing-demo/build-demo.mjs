// BUILD THE MARKETING DEMO — a self-contained static site for Vercel.
//
//   node marketing-demo/build-demo.mjs
//
// Produces marketing-demo/out/, which is the folder to deploy. Everything in it is GENERATED and
// gitignored: the repo keeps the recipe, never the pixels (AGENTS.md, "Generated-asset discipline").
//
// It differs from `npm run build` in exactly three ways, each with a reason:
//
//   1. VITE_STANDOFF_NO_RELAY=1 hides VS FRIEND. That mode needs a websocket relay riding the Node
//      process that serves the game; a static host runs no Node process, so CREATE ROOM could only
//      spin and fail. Hiding it is a build-time constant, so the branch is dropped from the bundle.
//      Nothing about the relay, the transport or their tests changes — a later Node host is a
//      rebuild WITHOUT the flag, not a revert.
//
//   2. It prunes the dead two-fighter prototype assets. 25 .webm and 4 .png are referenced by
//      nothing the game runs (verified by grep over src/, scripts/, index.html, configs and specs;
//      the only survivors are the four .png, used solely by scripts/key-fighters.mjs, an asset-prep
//      tool). vite copies public/ verbatim, so without this they would ship. This prunes the COPY —
//      public/ is never touched.
//
//   3. It drops vercel.json in beside index.html, because Vercel reads that from the deploy root.
//
// Both differences are asserted after the fact, not assumed: the script FAILS if the relay string
// survives into the bundle, or if a pruned file is still present, or if a file the game genuinely
// needs went missing. A build script that cannot fail is not a build script.
import { execFileSync } from 'node:child_process';
import { cp, rm, mkdir, stat, readdir, readFile, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const DIST = join(ROOT, 'dist');
const OUT = join(HERE, 'out');

const mb = (b) => (b / 1048576).toFixed(1);
const log = (s) => console.log(s);

async function dirSize(dir) {
  let total = 0;
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    total += e.isDirectory() ? await dirSize(p) : (await stat(p)).size;
  }
  return total;
}

// The dead two-fighter prototype. Prefix-matched inside dist/assets/ ONLY (never public/).
// background.png is deliberately NOT here — src/arenas/arenas.ts still uses it.
const DEAD_PREFIXES = ['fighter-1', 'fighter-2'];

log('\n=== STANDOFF — marketing demo build ===\n');

// ---- 1. build -------------------------------------------------------------------------------
log('  [1/5] building with VS FRIEND hidden (VITE_STANDOFF_NO_RELAY=1)...');
execFileSync('npm', ['run', 'build'], {
  cwd: ROOT,
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, VITE_STANDOFF_NO_RELAY: '1' },
});
if (!existsSync(join(DIST, 'index.html'))) throw new Error('build produced no dist/index.html');

// ---- 2. copy --------------------------------------------------------------------------------
log('\n  [2/5] copying dist -> marketing-demo/out ...');
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await cp(DIST, OUT, { recursive: true });
const beforeBytes = await dirSize(OUT);

// ---- 3. prune -------------------------------------------------------------------------------
log('  [3/5] pruning the dead two-fighter prototype assets ...');
const assetsDir = join(OUT, 'assets');
let pruned = 0;
let prunedBytes = 0;
for (const name of await readdir(assetsDir)) {
  if (!DEAD_PREFIXES.some((p) => name.startsWith(p))) continue;
  const p = join(assetsDir, name);
  const s = await stat(p);
  if (!s.isFile()) continue;
  prunedBytes += s.size;
  pruned += 1;
  await rm(p);
}

// ---- 4. vercel.json -------------------------------------------------------------------------
log('  [4/5] adding vercel.json ...');
await copyFile(join(HERE, 'vercel.json'), join(OUT, 'vercel.json'));

// ---- 5. VERIFY ------------------------------------------------------------------------------
// Every claim this script makes is checked here. If any fails the build is not shipped.
log('  [5/5] verifying ...\n');
const problems = [];

// (a) VS FRIEND CANNOT BE REACHED.
//
// Assert the ENTRY POINTS, not the relay path. The first version of this check looked for '/fr-ws'
// and failed the build — wrongly. That string survives because fightProvider.ts imports WsTransport
// at module scope, so the transport module stays in the graph as ~1kB of unreachable code even
// though nothing can call it. Unreachability is the property that matters; whole-module elimination
// would mean restructuring the provider for no user-visible gain.
//
// These three strings exist ONLY inside the gated panel, and the panel holds the only two callers of
// startFriendCreate/startFriendJoin. If the gate ever stops working they reappear, so their absence
// is real evidence rather than a restatement of the flag.
const jsFiles = (await readdir(join(OUT, 'assets'))).filter((f) => f.endsWith('.js'));
if (jsFiles.length === 0) problems.push('no JS bundle in out/assets');
const UI_ENTRY_POINTS = ['INVITE A FRIEND', 'CREATE ROOM', 'ROOM CODE'];
const leaked = [];
for (const f of jsFiles) {
  const src = await readFile(join(OUT, 'assets', f), 'utf8');
  for (const s of UI_ENTRY_POINTS) if (src.includes(s) && !leaked.includes(s)) leaked.push(s);
}
if (leaked.length) problems.push(`VS FRIEND is still offerable — these survived in the bundle: ${leaked.join(', ')}`);

// POSITIVE CONTROL for (a), anchored to the SOURCE. Without it, a typo in a needle — or a future
// rename of the panel's copy — makes the check above pass by matching nothing, which is exactly the
// vacuous-gate failure this repo has found eight of. Note the control CANNOT be "grep a normal
// build": step 1 overwrote dist/ with the demo build, so dist/ has no panel to find either.
const uiSource = await readFile(join(ROOT, 'src', 'ui', 'FightExperience.tsx'), 'utf8');
const staleNeedles = UI_ENTRY_POINTS.filter((s) => !uiSource.includes(s));
if (staleNeedles.length) {
  problems.push(
    `CONTROL FAILED: ${staleNeedles.join(', ')} no longer appear in FightExperience.tsx, so the ` +
      'VS FRIEND check above proves nothing. Update the needles to the panel\'s current copy.',
  );
}

// (b) the prune hit what it was supposed to, and nothing else.
if (pruned === 0) problems.push('pruned 0 files — the dead-asset prefixes no longer match anything');
for (const name of await readdir(assetsDir)) {
  if (DEAD_PREFIXES.some((p) => name.startsWith(p))) problems.push(`dead asset survived the prune: ${name}`);
}

// (c) POSITIVE CONTROL — the things the game genuinely needs must still be there. Without this,
//     "prune everything" would also report a clean, tiny, completely broken build.
const MUST_EXIST = [
  'index.html',
  'vercel.json',
  'assets/background.png',                        // still used by src/arenas/arenas.ts
  'assets/enemies/oni-tetsubo-pfp.webp',          // a HUD medallion plate
  'assets/characters/gargoyle-spear/idle.webm',   // the default player's idle
  'assets/arenas/docks.webp',                     // node 1's arena
];
for (const rel of MUST_EXIST) {
  if (!existsSync(join(OUT, rel))) problems.push(`MISSING a file the game needs: ${rel}`);
}

const afterBytes = await dirSize(OUT);
log(`  deploy folder : ${OUT}`);
log(`  size          : ${mb(afterBytes)} MB   (was ${mb(beforeBytes)} MB; pruned ${pruned} files / ${mb(prunedBytes)} MB)`);
log(`  VS FRIEND     : ${leaked.length ? `STILL OFFERABLE (${leaked.join(', ')})` : 'unreachable — no entry point in the bundle'}`);

if (problems.length) {
  log('\n  BUILD FAILED:');
  for (const p of problems) log(`    - ${p}`);
  process.exit(1);
}

log('\n  OK. Deploy it with either:');
log('      cd marketing-demo/out && vercel deploy --prod');
log('      ...or drag the `out` folder onto https://vercel.com/new');
log('');
