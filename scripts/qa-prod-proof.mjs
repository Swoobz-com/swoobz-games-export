// PRODUCTION PROOF: a built bundle (dist/, marketing-demo/out/) must carry NONE of the sync instruments (src/audio/debug/*, the cue log, the
// master meter, the calibration cues, the onset-tap worklet, the `?audiodebug` / `syncbias` switches). The instruments are gated on
// `import.meta.env.DEV` and `vite build` must dead-code-eliminate them; this greps the OUTPUT to prove it, per build, by name.
//
//   node scripts/qa-prod-proof.mjs <dir> [<dir> ...]     scan the builds (exit 1 on any needle, 2 when a scan could not be meaningful: no bundle, or a STALE build, i.e. a
//                                                       source file newer than the newest file of the build)
//   node scripts/qa-prod-proof.mjs --selftest            prove the scan can fail (planted needles are found, a clean dir passes)
//
// A scan is only a proof if it COULD have found something, so every run also states: files and bytes scanned, that the bundle holds the
// production audio engine (marker `__standoffAudio`, which is exposed in prod for stats() only), and the POSITIVE CONTROL: the same needles
// scanned in the DEV source (src/audio/*.ts) must each hit, so a renamed symbol cannot turn the proof vacuous.
// `fireTestTick` is in the WI-3 binding's list; the shipped symbol is `fireTestCue` (there is no `fireTestTick` in the source), so both are scanned.
//
// TWO CLASSES of needle. HARD needles (the `?audiodebug` / `syncbias` switches, the taps, the calibration cues, the test cue, the worklet
// registration) must not occur at all: without the switch string the debug mode cannot be turned on, and the taps and calibration cues
// are dead-code-eliminated by `import.meta.env.DEV`. STUB needles are members of interfaces the production code still has to satisfy
// (`WebAudioBackend.masterPeak / resetMasterPeak / masterPeakLog`, `Engine.cueLog`): vite keeps the member NAME and drops the implementation,
// so they occur in a production bundle as inert stubs (`masterPeak(){return null}`, `resetMasterPeak(){}`, `masterPeakLog(){return[]}`,
// `cueLog:<array>` fed by a null log sink). A STUB needle passes only if EVERY occurrence has exactly that inert shape and no read of it
// exists (`.cueLog` / `.masterPeak(` is a failure); any other occurrence is a failure. The minified shape is asserted, so a change of the
// stub into a real implementation fails loudly instead of passing as "a name".
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HARD_NEEDLES = [
  'audiodebug', 'syncbias', 'syncBiasMs', '__standoffSync', 'audiofault',
  'tapReadout', 'tapsReady', 'resetTaps', 'calCue', 'cal-block', 'calibration',
  'fireTestCue', 'fireTestTick',
  'sfxImpactTap', 'sfxSwingTap', 'standoff-onset-tap', 'registerProcessor', 'AudioWorkletNode',
  // WI-8: the director's live-gate positive control switch and the bed tap's worklet
  'bedbias', 'standoff-bed-tap',
];
/** Member names a production bundle keeps as inert stubs: needle -> the ONLY allowed shape of an occurrence (regexes are global). */
export const STUB_SHAPES = {
  cueLog: /cueLog:[A-Za-z_$][\w$]*\}/g,
  masterPeak: /masterPeak(?:Log)?\(\)\{return(?: null|\[\])\}/g,
  resetMasterPeak: /resetMasterPeak\(\)\{\}/g,
  masterPeakLog: /masterPeakLog\(\)\{return\[\]\}/g,
  debugTaps: /debugTaps\(\)\{return null\}/g,
};
export const NEEDLES = [...HARD_NEEDLES, ...Object.keys(STUB_SHAPES)];
/** Scanned in the dev SOURCE as the positive control: every needle but the one that is only a name in the binding text. */
export const ALIASES_NOT_IN_SOURCE = new Set(['fireTestTick']);
const TEXT_EXT = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.html', '.css', '.json', '.map', '.txt', '.webmanifest']);
const PROD_MARKER = '__standoffAudio';

export function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

/** Scan a directory (or a list of files). Returns { files, bytes, hits: {needle: [files]}, marker, biggestJs }. */
export function scan(target, needles = NEEDLES) {
  const files = Array.isArray(target) ? target : walk(target);
  const text = files.filter((f) => TEXT_EXT.has(path.extname(f).toLowerCase()));
  const hits = {};
  const stubs = {};
  let bytes = 0;
  let marker = false;
  let biggestJs = 0;
  for (const f of text) {
    const t = fs.readFileSync(f, 'utf8');
    bytes += t.length;
    if (/\.m?js$/i.test(f)) biggestJs = Math.max(biggestJs, t.length);
    if (t.includes(PROD_MARKER)) marker = true;
    for (const n of needles) if (!(n in STUB_SHAPES) && t.includes(n)) (hits[n] ??= []).push(path.basename(f));
    for (const [n, shape] of Object.entries(STUB_SHAPES)) {
      if (!needles.includes(n) || !t.includes(n)) continue;
      const all = t.split(n).length - 1;
      const stub = (t.match(shape) ?? []).length;
      const read = (t.match(new RegExp('\\.' + n + '\\b', 'g')) ?? []).length; // NOT a template literal: there backslash-b is a backspace and backslash-dot any character
      (stubs[n] ??= []).push({ file: path.basename(f), all, stub, read });
    }
  }
  return { files: text.length, bytes, hits, stubs, marker, biggestJs };
}

/** The build inputs: every non-test file under src/, plus the files that shape a bundle. Test files never reach a bundle. */
export function sourceFiles(root, extra = []) {
  const src = path.join(root, 'src');
  const files = fs.existsSync(src) ? walk(src).filter((f) => /\.(tsx?|css|html|json)$/i.test(f) && !/\.test\.[tj]sx?$/i.test(f)) : [];
  for (const e of ['index.html', 'vite.config.ts', 'package.json', ...extra]) {
    const p = path.join(root, e);
    if (fs.existsSync(p)) files.push(p);
  }
  return files;
}

/**
 * BUILD FRESHNESS. A bundle can only prove anything about the code it was built from. The build is stale when the newest source input is newer
 * than the newest file in the build directory (a source edit after the build); a source set that is EMPTY proves nothing and is not fresh either.
 */
export function freshness(buildDir, srcFiles) {
  const newest = (files) => files.reduce((b, f) => { const m = fs.statSync(f).mtimeMs; return !b || m > b.mtimeMs ? { file: f, mtimeMs: m } : b; }, null);
  const s = newest(srcFiles);
  const b = newest(walk(buildDir));
  if (!s) return { fresh: false, reason: 'no source files found: the freshness check proves nothing', newestSrc: null, newestBuild: b };
  if (!b) return { fresh: false, reason: 'the build directory is empty', newestSrc: s, newestBuild: null };
  return s.mtimeMs > b.mtimeMs
    ? { fresh: false, reason: `source ${path.relative(path.dirname(buildDir), s.file)} (${new Date(s.mtimeMs).toISOString()}) is newer than the newest build file (${new Date(b.mtimeMs).toISOString()}): rebuild first`, newestSrc: s, newestBuild: b }
    : { fresh: true, reason: '', newestSrc: s, newestBuild: b };
}


/** A stub needle is inert when every occurrence has the stub shape and none is read. */
export function stubVerdict(r) {
  const bad = [];
  for (const [n, list] of Object.entries(r.stubs)) for (const x of list) if (x.stub !== x.all || x.read > 0) bad.push(`${n} in ${x.file}: ${x.all} occurrence(s), ${x.stub} inert-stub shaped, ${x.read} read`);
  return bad;
}

export function selftest(log = console.log) {
  let bad = 0;
  const ok = (cond, msg) => {
    log(`${cond ? '[ PASS ]' : '[ FAIL ]'} ${msg}`);
    if (!cond) bad += 1;
  };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prodproof-'));
  const plant = (name, text) => {
    const d = fs.mkdtempSync(path.join(dir, 'p-'));
    fs.writeFileSync(path.join(d, name), text);
    return scan(d);
  };
  try {
    fs.writeFileSync(path.join(dir, 'clean.js'), `${PROD_MARKER};var a=1;`.padEnd(300000, ' '));
    const clean = scan(dir);
    ok(Object.keys(clean.hits).length === 0 && stubVerdict(clean).length === 0 && clean.marker && clean.biggestJs >= 200000, 'a clean bundle: no needle, marker present, large js scanned');
    for (const n of HARD_NEEDLES) ok(Object.keys(plant('x.js', `${PROD_MARKER};var q="${n}";`).hits).includes(n), `planted HARD needle "${n}" is found`);
    ok(Object.keys(plant('index.html', '<script>location.search.includes("audiodebug")</script>').hits).includes('audiodebug'), 'a HARD needle inside an html file is found');
    ok(Object.keys(plant('a.js.map', '{"sourcesContent":["export const syncBiasMs = 1"]}').hits).includes('syncBiasMs'), 'a HARD needle inside a source map is found');
    const stubOk = 'x={debugTaps(){return null},masterPeak(){return null},resetMasterPeak(){},masterPeakLog(){return[]}};y={scheduler:1,cueLog:r};';
    ok(stubVerdict(plant('s.js', stubOk)).length === 0, 'the four inert stubs and an inert cueLog member pass as stubs (control: the proof can pass them)');
    ok(stubVerdict(plant('s.js', 'x={masterPeak(){return{peak:0}}};')).length > 0, 'a masterPeak that returns a real value is NOT an inert stub');
    ok(stubVerdict(plant('s.js', 'x={resetMasterPeak(){peak=0}};')).length > 0, 'a resetMasterPeak with a body is NOT an inert stub');
    ok(stubVerdict(plant('s.js', 'x={masterPeakLog(){return peakLog.slice()}};')).length > 0, 'a masterPeakLog with an implementation is NOT an inert stub');
    ok(stubVerdict(plant('s.js', 'a={cueLog:r};e.cueLog.slice()')).length > 0, 'a READ of cueLog (.cueLog) is not inert');
    ok(stubVerdict(plant('s.js', 'window.__a={cueLog:()=>e.slice()}')).length > 0, 'a cueLog exposed as an accessor is not inert');
    ok(stubVerdict(plant('s.js', 'x=e.web.masterPeak();')).length > 0, 'a call of masterPeak is not inert');
    // a READ whose every occurrence is stub-shaped: all === stub, read > 0. Only the read count can catch it.
    const readOnly = plant('s.js', 'a={};a.debugTaps(){return null}');
    ok(readOnly.stubs.debugTaps[0].all === readOnly.stubs.debugTaps[0].stub && readOnly.stubs.debugTaps[0].read > 0, 'fixture: every occurrence is stub-shaped AND the name is read (all === stub, read > 0)');
    ok(stubVerdict(readOnly).length > 0, 'a read of a stub name fails even when every occurrence is stub-shaped (the read regex bites)');
    const readMp = plant('s2.js', 'z=e.masterPeak(){return null}');
    ok(stubVerdict(readMp).length > 0 && readMp.stubs.masterPeak[0].all === readMp.stubs.masterPeak[0].stub, 'the same for masterPeak');
    // ---- build freshness ----
    const mk = (name, srcAge, buildAge, extraSrc = {}) => {
      const root = fs.mkdtempSync(path.join(dir, `f-${name}-`));
      fs.mkdirSync(path.join(root, 'src'));
      fs.mkdirSync(path.join(root, 'dist'));
      const put = (rel, ageS) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, 'x'); const t = Date.now() / 1000 - ageS; fs.utimesSync(f, t, t); };
      put('src/a.ts', srcAge);
      put('dist/x.js', buildAge);
      for (const [rel, age] of Object.entries(extraSrc)) put(rel, age);
      return { root, check: () => freshness(path.join(root, 'dist'), sourceFiles(root)) };
    };
    ok(mk('ok', 100, 10).check().fresh === true, 'freshness: a build newer than every source input is fresh (control)');
    const st = mk('stale', 10, 100).check();
    ok(st.fresh === false && /newer than the newest build file/.test(st.reason), 'freshness: a source edit AFTER the build is stale, with the file named');
    ok(mk('test', 100, 50, { 'src/a.test.ts': 1 }).check().fresh === true, 'freshness: a newer *.test.ts does not make the build stale (tests never reach a bundle)');
    ok(mk('html', 100, 50, { 'index.html': 1 }).check().fresh === false, 'freshness: a newer index.html makes the build stale');
    ok(mk('nested', 100, 50, { 'src/deep/b.tsx': 1 }).check().fresh === false, 'freshness: a newer nested source file makes the build stale');
    const emptySrc = fs.mkdtempSync(path.join(dir, 'f-empty-'));
    fs.mkdirSync(path.join(emptySrc, 'dist'));
    fs.writeFileSync(path.join(emptySrc, 'dist', 'x.js'), 'x');
    ok(freshness(path.join(emptySrc, 'dist'), sourceFiles(emptySrc)).fresh === false, 'freshness: no source files at all is not fresh (a check that cannot find its inputs proves nothing)');
    ok(freshness(path.join(emptySrc, 'dist'), sourceFiles(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'))).newestSrc !== null, 'freshness: the real repo yields source files (positive control for the scan)');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  return bad;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) {
    const bad = selftest();
    console.log(bad ? `${bad} self-test check(s) FAILED` : 'prod-proof self-test: the scan can fail (planted needles are found) and passes a clean bundle');
    process.exit(bad ? 1 : 0);
  }
  if (!args.length) {
    console.log('usage: node scripts/qa-prod-proof.mjs <dir> [<dir>...] | --selftest');
    process.exit(2);
  }
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  // positive control: the dev source must hit every needle that exists in the source at all
  const srcFiles = walk(path.join(root, 'src/audio')).filter((f) => f.endsWith('.ts') && !f.includes('.test.'));
  const src = scan(srcFiles);
  const missing = NEEDLES.filter((n) => !ALIASES_NOT_IN_SOURCE.has(n) && !src.hits[n] && !(src.stubs[n] && src.stubs[n].some((x) => x.all > 0)));
  console.log(`positive control: the dev source (src/audio, ${srcFiles.length} files) hits ${NEEDLES.length - ALIASES_NOT_IN_SOURCE.size - missing.length}/${NEEDLES.length - ALIASES_NOT_IN_SOURCE.size} needles${missing.length ? `, MISSING: ${missing.join(', ')}` : ''}; aliases with no source symbol: ${[...ALIASES_NOT_IN_SOURCE].join(', ')} (shipped as fireTestCue)`);
  if (missing.length) {
    console.log('[ ABORT ] a needle is not found even in the dev source: the proof could pass vacuously (rename the needle)');
    process.exit(2);
  }
  let exit = 0;
  for (const d of args) {
    const dir = path.resolve(d);
    if (!fs.existsSync(dir)) {
      console.log(`[ ABORT ] ${d}: no such directory (build it first)`);
      exit = 2;
      continue;
    }
    const fr = freshness(dir, sourceFiles(root, ['marketing-demo/build-demo.mjs']));
    if (!fr.fresh) {
      console.log(`[ ABORT ] ${d}: STALE BUILD, it proves nothing about the current code: ${fr.reason}`);
      exit = Math.max(exit, 2);
      continue;
    }
    console.log(`${d}: build is fresh (newest source ${path.relative(root, fr.newestSrc.file)} ${new Date(fr.newestSrc.mtimeMs).toISOString()} <= newest build file ${new Date(fr.newestBuild.mtimeMs).toISOString()})`);
    const r = scan(dir);
    const hitNames = Object.keys(r.hits);
    const stubBad = stubVerdict(r);
    const stubSeen = Object.entries(r.stubs).map(([n, l]) => `${n} x${l.reduce((a, x) => a + x.all, 0)}`);
    const meaningful = r.files > 0 && r.biggestJs >= 200000 && r.marker;
    console.log(`${d}: ${r.files} text files, ${(r.bytes / 1e6).toFixed(2)} MB scanned, largest js ${(r.biggestJs / 1e3).toFixed(0)} KB, production audio engine marker "${PROD_MARKER}" ${r.marker ? 'present' : 'ABSENT'}`);
    if (!meaningful) {
      console.log(`[ ABORT ] ${d}: the scan covers no production bundle (no large js with the audio engine marker): it proves nothing`);
      exit = Math.max(exit, 2);
      continue;
    }
    if (hitNames.length || stubBad.length) {
      if (hitNames.length) console.log(`[ FAIL ] ${d}: debug surface in the production build: ${hitNames.map((n) => `${n} (${r.hits[n].join(', ')})`).join('; ')}`);
      if (stubBad.length) console.log(`[ FAIL ] ${d}: a stub needle is not an inert stub: ${stubBad.join('; ')}`);
      exit = Math.max(exit, 1);
    } else {
      console.log(`[ PASS ] ${d}: 0 of ${HARD_NEEDLES.length} hard needles (${HARD_NEEDLES.join(', ')}); stub needles only as inert interface stubs${stubSeen.length ? ` (${stubSeen.join(', ')})` : ''}, never read`);
    }
  }
  process.exit(exit);
}
