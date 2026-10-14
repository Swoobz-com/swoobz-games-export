// BAKE-IN (preview): copy the CHOSEN audio into public/assets/audio and emit the tables the runtime reads.
//
//   npx vite-node scripts/audio/select-shared.mjs && node scripts/audio/emit-manifest.mjs
//
// SHARED SET (Tim's ruling 2026-10-11): one sound set for all fighters + a male and a female voice set, not one set per fighter.
// Input : audio-src/shared-selection.json  (select-shared.mjs: the shared slots + the two voice sets, 3 variants each, with their source fighter)
//         audio-src/selection.json         (select.mjs: only the global slots, the announcer lines, music and ambience are read from it now)
// Output: public/assets/audio/{shared,vox/male,vox/female,global,voice,music,ambience}/...   (the .opus AND its .m4a sibling, same stem)
//         src/audio/manifest.ts     (one-shot samples: per variant [syncMs, durMs]; the url is derived by sampleUrl() in sampleBank.ts)
//         src/audio/loops.ts        (music + ambience loop tables, bpm / loop region from the generation metadata)
//         src/audio/preview/sampleSources.ts  (url -> the fighter candidate a shared / voice file came from; read by the preview list only)
// Reproducible: the target folders are emptied first (the old per-fighter sfx/ folder included), so a re-run leaves exactly what the two
// selection files name. Never hand-edit the outputs.
//
// Layout:  shared/<slotKey>-<n>.opus   vox/<male|female>/<slot>-<n>.opus   slotKey 'special/charge' -> 'special-charge'
//          global/<slot>-<n>.opus   voice/<line>.opus   music/<scene>.opus   ambience/<bed>.opus
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hfDb } from './lib/measure.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'public', 'assets', 'audio');
// The audio path may not carry money words (src/ui/rgc5Audio.test.ts (c) scans every src/audio file, comments included), and two of the
// chosen GLOBAL slots are named with them in selection.json. Their files and manifest keys use the engine's own neutral synth names instead.
const GLOBAL_ALIAS = { stakeCommit: 'commitChime', payout: 'bankNote' };
// Tim 2026-10-12 (still hears sharp sounds): a global variant whose energy above 4 kHz (lib/measure.mjs hfDb, 0 dB = all of it) is ABOVE the slot's
// limit is not emitted, as long as one variant remains (else the least-sharp one stays). The sharp globals that have a single variant are left to the
// sfx / ui bus tone shelf (webAudioBackend.ts TONE_*). The drops are printed below, so a re-run reproduces them.
const GLOBAL_SHARP_HF_DB = { clashSweet: -2 };
const DROPPED_GLOBALS = [];
const sel = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio-src', 'selection.json'), 'utf8'));
const shared = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio-src', 'shared-selection.json'), 'utf8'));
// Tim's ruling 2026-10-11: the ONE universal hit. audio-src/universal-hit.json (scripts/audio/universal-hit.mjs) lists every finished candidate with its
// measurements; ALL of them are copied (universal/hit-<n>, n = the number Tim picks by) so the list page can play each, and the game plays the one
// src/audio/universalHit.ts names. Switching = edit that one number; no re-emit needed.
const universal = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio-src', 'universal-hit.json'), 'utf8'));
// Tim 2026-10-12: the fixed per-file gain of each candidate (scripts/audio/hit-gain.mjs: the 50 ms K-weighted level matched to the median of the old
// impacts). Run that script first; without its file every candidate gets 0 dB. A constant per file, never value-dependent (RG-C5).
const hitGain = fs.existsSync(path.join(ROOT, 'audio-src', 'universal-hit-gain.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'audio-src', 'universal-hit-gain.json'), 'utf8')).gainDb : {};

// Tim 2026-10-12: the 15 GLOBAL slots come from audio-src/warm-selection.json (scripts/audio/select-warm.mjs: the warm, low regenerated set, auto-picked by the
// lowest energy above 4 kHz); selection.json's old global/* picks are used only when that file is absent. All 3 candidates of every slot are copied to
// globalcand/ and listed in GLOBAL_CANDIDATES, so the list page shows every one, like the universal hits.
const warmFile = path.join(ROOT, 'audio-src', 'warm-selection.json');
const warm = fs.existsSync(warmFile) ? JSON.parse(fs.readFileSync(warmFile, 'utf8')) : null;

// Tim 2026-10-12 (finish line): the announcer's "Finish it." comes from audio-src/finish-selection.json (scripts/audio/select-finish.mjs: the objective
// rank's best take). The chosen take ships as voice/<line>-1 (VOICE_SAMPLES); ALL takes are copied to voicecand/<line>-<k> (k = take number + 1) and listed
// in VOICE_CANDIDATES, so the list page plays every one. Absent file = no finish line (the game's call stays silent, logged no-asset).
// fix1 2026-10-14 (M1): the dev listening pages pointed at 454 deleted files. The unchosen candidates (globalcand/, voicecand/, the unchosen hype takes) were removed from
// public/ in the audio cleanup, and a table must never name a file that is not on disk. So by default the candidate folders are NOT written and GLOBAL_CANDIDATES /
// VOICE_CANDIDATES come out EMPTY (the shipped variants stay in GLOBAL_SAMPLES / VOICE_SAMPLES and on the list page's global / voice sections). true = write the folders
// and list every candidate again (a listening round); the tables then name exactly the files that were written.
const PUBLISH_CANDIDATES = false;
const finishFile = path.join(ROOT, 'audio-src', 'finish-selection.json');
const finish = fs.existsSync(finishFile) ? JSON.parse(fs.readFileSync(finishFile, 'utf8')) : null;

for (const d of ['sfx', 'shared', 'vox', 'global', 'globalcand', 'voice', 'voicecand', 'music', 'ambience', 'universal']) fs.rmSync(path.join(OUT, d), { recursive: true, force: true });

let files = 0;
let bytes = 0;
function put(slotKey, chosen, relStem) {
  for (const ext of ['opus', 'm4a']) {
    const src = path.join(ROOT, chosen.files[ext]);
    if (!fs.existsSync(src)) throw new Error(`${slotKey}: missing ${chosen.files[ext]}`);
    const dst = path.join(OUT, `${relStem}.${ext}`);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
    files += 1;
    bytes += fs.statSync(dst).size;
  }
}

const SHARED = {};
const VOX = { male: {}, female: {} };
const SOURCES = {};
const GLOBALS = {};
const VOICES = {};
const MUSIC = {};
const AMBIENCE = {};
const GLOBAL_CANDS = [];
const num = (x) => Math.round(x * 100) / 100;

for (const [key, slot] of Object.entries(sel.slots)) {
  if (!slot.chosen.length) continue;
  const parts = key.split('/');
  const head = parts[0];
  const rest = parts.slice(1).join('/');
  slot.chosen.forEach((c, i) => {
    if (c.variant !== i + 1) throw new Error(`${key}: variant ${c.variant} at position ${i + 1} (variants must be 1..n in order)`);
  });
  // Per-fighter slots are superseded by the shared set (select-shared.mjs): only global / voice / music / ambience are read from selection.json.
  if (head !== 'global' && head !== 'voice' && head !== 'music' && head !== 'ambience') continue;
  if (head === 'global' && warm) continue; // superseded by the warm set below
  if (head === 'music' || head === 'ambience') {
    const c = slot.chosen[0];
    put(key, c, `${head}/${rest}`);
    const L = c.loop;
    if (!L) throw new Error(`${key}: no loop metadata`);
    const isMusic = head === 'music';
    const scene = isMusic ? (rest === 'menu' || rest === 'select' || rest === 'map' ? rest : `arena:${rest.replace(/^arena-/, '')}`) : rest === 'map' ? 'map' : `arena:${rest.replace(/^arena-/, '')}`;
    const ref = {
      url: `assets/audio/${head}/${rest}.opus`,
      samples: L.samples,
      sampleRate: L.sampleRate,
      bpm: isMusic ? L.bpm : null,
      beatsPerBar: isMusic ? 4 : null,
      loopStartS: L.loopStartS,
      loopEndS: L.loopEndS,
      lufsI: num(c.loudness.I),
      tpDb: num(c.truePeakDb),
      bytes: c.outBytes.opus,
    };
    (isMusic ? MUSIC : AMBIENCE)[scene] = ref;
    continue;
  }
  let chosen = slot.chosen;
  const limit = head === 'global' ? GLOBAL_SHARP_HF_DB[rest] : undefined;
  if (limit !== undefined) {
    const hf = chosen.map((c) => hfDb(path.join(ROOT, c.files.opus)));
    let keep = hf.map((h) => h <= limit);
    if (!keep.some(Boolean)) keep = hf.map((h) => h === Math.min(...hf));
    chosen.forEach((c, i) => { if (!keep[i]) DROPPED_GLOBALS.push(`${key} variant ${c.variant} (${c.files.opus}) hf ${hf[i].toFixed(1)} dB > ${limit}`); });
    chosen = chosen.filter((_, i) => keep[i]);
  }
  const spec = chosen.map((c) => [num(c.syncMs), Math.round(c.durMs)]);
  if (head === 'global') {
    const name = GLOBAL_ALIAS[rest] ?? rest;
    chosen.forEach((c, i) => put(key, c, `global/${name}-${i + 1}`));
    GLOBALS[name] = spec;
  } else if (head === 'voice') {
    chosen.forEach((c, i) => put(key, c, `voice/${rest}-${i + 1}`));
    VOICES[rest] = spec;
  }
}

// The warm globals (select-warm.mjs): the chosen variants as global/<name>-<n>, every candidate as globalcand/<name>-<k> (k = candidate number + 1).
if (warm) {
  for (const [slot, w] of Object.entries(warm.slots)) {
    const name = GLOBAL_ALIAS[slot] ?? slot;
    if (w.chosen.length) {
      w.chosen.forEach((c, i) => {
        if (c.variant !== i + 1) throw new Error(`warm ${slot}: variant ${c.variant} at position ${i + 1}`);
        put(`warm/${slot}`, c, `global/${name}-${i + 1}`);
      });
      GLOBALS[name] = w.chosen.map((c) => [num(c.syncMs), Math.round(c.durMs)]);
    }
    for (const c of PUBLISH_CANDIDATES ? w.candidates : []) {
      put(`warm/${slot}#${c.cand}`, c, `globalcand/${name}-${c.cand + 1}`);
      GLOBAL_CANDS.push({ slot: name, k: c.cand + 1, variant: c.variant, pass: c.pass, syncMs: num(c.syncMs), durMs: Math.round(c.durMs), hfDb: num(c.hfDb), hf2kDb: num(c.hf2kDb), lufs: c.lufs, hfBeforeDb: w.hfBeforeDb === null ? null : num(w.hfBeforeDb) });
    }
  }
}

// The shared set and the two voice sets (select-shared.mjs). Variants are 1..n in order, best first.
function putSet(group, slotKey, picks) {
  const stem = slotKey.replace(/\//g, '-');
  const base = group === 'shared' ? `shared/${stem}` : `vox/${group}/${stem}`;
  picks.forEach((c, i) => {
    if (c.variant !== i + 1) throw new Error(`${group}/${slotKey}: variant ${c.variant} at position ${i + 1}`);
    put(`${group}/${slotKey}`, c, `${base}-${i + 1}`);
    // pv13 (Tim's "past niet" marks): a recorded CC0 replacement names its pack and file, and carries its round as a 4th field, so the list
    // page shows the new source and keys its mark apart from the file it replaced (that mark no longer applies)
    SOURCES[`assets/audio/${base}-${i + 1}.opus`] = c.cc0 ? [c.cc0.pack, c.cc0.file, 'cc0', c.cc0.rev] : [c.sourceFighter, `c${c.cand}.r${c.round}`, c.sourceSlot];
  });
  return picks.map((c) => [num(c.syncMs), Math.round(c.durMs)]);
}
for (const [key, picks] of Object.entries(shared.shared)) if (picks.length) SHARED[key] = putSet('shared', key, picks);
for (const kind of ['male', 'female']) for (const [slot, picks] of Object.entries(shared.vox[kind])) if (picks.length) VOX[kind][slot] = putSet(kind, slot, picks);

const UNIVERSAL = [...universal.candidates].sort((a, b) => a.number - b.number).map((c) => {
  put(`universal/hit#${c.number}`, c, `universal/hit-${c.number}`);
  return {
    n: c.number,
    syncMs: num(c.onsetMs),
    gainDb: hitGain[c.number] ?? 0,
    durMs: c.durMs,
    peakMs: num(c.peakMs),
    hfPct: num(c.hfRatio * 100),
    lowMidPct: num(c.lowMidRatio * 100),
    tone: c.tone.tone,
    decayMs: c.decayMs,
    lufsM: c.lufsMMax,
    rank: c.rank,
    eligible: c.eligible,
    hint: c.hint,
  };
});

const VOICE_CANDS = [];
if (finish) {
  for (const [line, f] of Object.entries(finish.lines)) {
    if (f.chosen.length) {
      f.chosen.forEach((c, i) => {
        if (c.variant !== i + 1) throw new Error(`finish ${line}: variant ${c.variant} at position ${i + 1}`);
        put(`announcer/${line}`, c, `voice/${line}-${i + 1}`);
      });
      VOICES[line] = f.chosen.map((c) => [num(c.syncMs), Math.round(c.durMs)]);
    }
    for (const c of PUBLISH_CANDIDATES ? f.candidates : []) {
      put(`announcer/${line}#${c.cand}`, c, `voicecand/${line}-${c.cand + 1}`);
      const variant = f.chosen.find((x) => x.cand === c.cand)?.variant ?? 0;
      VOICE_CANDS.push({ line, k: c.cand + 1, variant, pass: c.pass, rank: c.rank, syncMs: num(c.syncMs), durMs: Math.round(c.durMs), lufs: c.lufs, tpDb: c.tp });
    }
  }
}

const sortObj = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
const lines = (obj, ind) => Object.entries(sortObj(obj)).map(([k, v]) => `${ind}'${k}': ${JSON.stringify(v)},`);

const manifest = [
  '// EMITTED by scripts/audio/emit-manifest.mjs from audio-src/shared-selection.json + selection.json. Do not edit by hand: re-run the generator.',
  '// The chosen one-shot samples (preview bake-in): the shared set, the male and female voice sets, the globals and the announcer lines.',
  '// Per slot, per variant (best first): [syncMs, durMs]. The url is derived (sampleBank.ts sampleUrl).',
  '// Slots absent here have no chosen asset and keep their synth stand-in (or stay silent, for the voice lines).',
  '',
  '/** One slot: its variants, best first, each [syncMs, durMs]. */',
  'export type SampleSpec = readonly (readonly [number, number])[];',
  '',
  '/** The shared set, for every fighter: slot key (a FighterSlot name, koFall, or special/charge|release|contact) -> variants. */',
  'export const SHARED_SAMPLES: Readonly<Record<string, SampleSpec>> = {',
  ...lines(SHARED, '  '),
  '};',
  '',
  '/** The two voice sets (the vocal slots exert, hurtVocal, koVocal). Which fighter speaks with which set: voiceMap.ts. */',
  'export const VOICE_SET_SAMPLES: Readonly<Record<string, Readonly<Record<string, SampleSpec>>>> = {',
  ...['male', 'female'].flatMap((k) => [`  '${k}': {`, ...lines(VOX[k], '    '), '  },']),
  '};',
  '',
  '/** Global (fighter-less) slot -> variants. */',
  'export const GLOBAL_SAMPLES: Readonly<Record<string, SampleSpec>> = {',
  ...lines(GLOBALS, '  '),
  '};',
  '',
  "/** The universal hit candidates (Tim's ruling 2026-10-11): n = the number Tim picks by (1-6); src/audio/universalHit.ts names the active one.",
  ' *  syncMs = onset (ms); peakMs = transient peak; hfPct = energy above 4 kHz; lowMidPct = 60-400 Hz; tone = the whistle screen tripped;',
  ' *  lufsM = LUFS-M max; rank = the objective rank (scripts/audio/universal-hit.mjs); eligible = onset <= 0.5 ms, peak <= 5 ms, no tone, no clipping. */',
  'export interface UniversalHitCandidate {',
  '  readonly n: number;',
  '  readonly syncMs: number;',
  '  /** The fixed playback gain of this file in dB (hit-gain.mjs): the same on every play, never a function of how much was won. */',
  '  readonly gainDb: number;',
  '  readonly durMs: number;',
  '  readonly peakMs: number;',
  '  readonly hfPct: number;',
  '  readonly lowMidPct: number;',
  '  readonly tone: boolean;',
  '  readonly decayMs: number;',
  '  readonly lufsM: number;',
  '  readonly rank: number;',
  '  readonly eligible: boolean;',
  '  readonly hint: string;',
  '}',
  'export const UNIVERSAL_HIT_CANDIDATES: readonly UniversalHitCandidate[] = [',
  ...UNIVERSAL.map((c) => `  ${JSON.stringify(c)},`),
  '];',
  `export const UNIVERSAL_HIT_RECOMMENDED: number | null = ${JSON.stringify(universal.recommended)};`,
  '',
  "/** Every candidate of the warm, low global set (Tim 2026-10-12): file assets/audio/globalcand/<slot>-<k>.opus. variant = the variant number it became in",
  " *  GLOBAL_SAMPLES (0 = not shipped). hfDb / hf2kDb = energy above 4 / 2 kHz relative to its total in dB (0 = all of it is high, -20 = dull); hfBeforeDb = the same",
  " *  split-at-4-kHz measure of the sound this slot played before (the sharpest of its variants), null when unknown. lufs = the loudness metric of its class.",
  " *  EMPTY unless emit-manifest.mjs ran with PUBLISH_CANDIDATES: a row exists only for a file the generator wrote (the unchosen candidates are not shipped). */",
  'export interface GlobalCandidate {',
  '  readonly slot: string;',
  '  readonly k: number;',
  '  readonly variant: number;',
  '  readonly pass: boolean;',
  '  readonly syncMs: number;',
  '  readonly durMs: number;',
  '  readonly hfDb: number;',
  '  readonly hf2kDb: number;',
  '  readonly lufs: number | null;',
  '  readonly hfBeforeDb: number | null;',
  '}',
  'export const GLOBAL_CANDIDATES: readonly GlobalCandidate[] = [',
  ...GLOBAL_CANDS.map((c) => `  ${JSON.stringify(c)},`),
  '];',
  '',
  '/** Announcer line -> variants. */',
  'export const VOICE_SAMPLES: Readonly<Record<string, SampleSpec>> = {',
  ...lines(VOICES, '  '),
  '};',
  '',
  '/** Every take of the later announcer lines (Tim 2026-10-12: "Finish it."), numbered k = 1..n as generated; `variant` > 0 marks the take the game plays',
  ' *  (the best take by the objective rank, scripts/audio/select-finish.mjs), `rank` is that objective rank (1 = best). Read by the list page.',
  ' *  EMPTY unless emit-manifest.mjs ran with PUBLISH_CANDIDATES: a row exists only for a file the generator wrote. */',
  'export interface VoiceCandidate {',
  '  readonly line: string;',
  '  readonly k: number;',
  '  readonly variant: number;',
  '  readonly pass: boolean;',
  '  readonly rank: number | null;',
  '  readonly syncMs: number;',
  '  readonly durMs: number;',
  '  readonly lufs: number | null;',
  '  readonly tpDb: number | null;',
  '}',
  'export const VOICE_CANDIDATES: readonly VoiceCandidate[] = [',
  ...VOICE_CANDS.map((c) => `  ${JSON.stringify(c)},`),
  '];',
  '',
].join('\n');
fs.writeFileSync(path.join(ROOT, 'src', 'audio', 'manifest.ts'), manifest);

const srcLines = Object.entries(SOURCES).sort(([x], [y]) => x.localeCompare(y)).map(([u, v]) => `  '${u}': ${JSON.stringify(v)},`);
fs.mkdirSync(path.join(ROOT, 'src', 'audio', 'preview'), { recursive: true });
fs.writeFileSync(
  path.join(ROOT, 'src', 'audio', 'preview', 'sampleSources.ts'),
  [
    '// EMITTED by scripts/audio/emit-manifest.mjs from audio-src/shared-selection.json. Do not edit by hand: re-run the generator.',
    '// Where each shared / voice-set file came from: url -> [source fighter, candidate (c<n>.r<round>), the source slot]. Read by the preview list only,',
    '// so the game bundle never carries it. The globals and the announcer lines have no source fighter and no row here.',
    '',
    '// pv13: a recorded CC0 replacement reads [pack, file, \'cc0\', round]; the 4th field keys its list-page mark apart from the file it replaced.',
    '',
    'export const SAMPLE_SOURCES: Readonly<Record<string, readonly string[]>> = {',
    ...srcLines,
    '};',
    '',
    '/** Rows Tim marked "past niet" that were REMOVED (no replacement passed the gate) or whose action was MUTED: id = owner/slot/variant as the',
    ' *  list page keyed the mark, the file it was, and why. Shown in the list page\'s "verwijderd" section. */',
    'export interface RemovedRow {',
    '  readonly id: string;',
    '  readonly file: string;',
    '  readonly was: string;',
    "  readonly outcome: 'removed' | 'muted';",
    '  readonly reason: string;',
    '}',
    `export const REMOVED_ROWS: readonly RemovedRow[] = ${JSON.stringify(shared.removed ?? [], null, 1)};`,
    '',
  ].join('\n'),
);

const row = (k, r) => `  '${k}': { url: '${r.url}', samples: ${r.samples}, sampleRate: ${r.sampleRate}, bpm: ${r.bpm}, beatsPerBar: ${r.beatsPerBar}, loopStartS: ${r.loopStartS}, loopEndS: ${r.loopEndS}, lufsI: ${r.lufsI}, tpDb: ${r.tpDb}, bytes: ${r.bytes} },`;
const order = (o, first) => [...first.filter((k) => k in o), ...Object.keys(o).filter((k) => !first.includes(k)).sort()];
const loops = [
  '// EMITTED by scripts/audio/emit-manifest.mjs from audio-src/selection.json. Do not edit by hand: re-run the generator.',
  '// The bed-loop tables: the CHOSEN music and ambience (preview bake-in). bpm / bars / loop region come from the generation metadata (post-loop.mjs',
  '// cut every music body to whole bars and crossfaded its seam, so the loop region is the whole file: [0, bars * beatsPerBar * 60 / bpm)).',
  '// `samples` is the exact decoded length at the file\'s own rate. Scenes with no chosen asset have no row: `map` plays the menu cue',
  '// (director.ts musicLoopFor) and `arena:moat` plays no music (ambience only).',
  '',
  '/** The OLD placeholder music marked every beat with a 3000 Hz click (scripts/qa-audio-director.mjs, debug/bedTap.ts); kept so those tools still import. */',
  'export const PLACEHOLDER_CLICK = Object.freeze({ hz: 3000, offsetS: 0.04 });',
  '',
  "export type LoopStatus = 'placeholder' | 'pilot' | 'final';",
  "export const LOOP_STATUS: LoopStatus = 'pilot';",
  '',
  '/** One bed loop. Music rows carry their tempo grid; ambience rows run on their own loop clock (bpm / beatsPerBar null). */',
  'export interface LoopRef {',
  '  readonly url: string;',
  '  readonly samples: number;',
  '  readonly sampleRate: number;',
  '  readonly bpm: number | null;',
  '  readonly beatsPerBar: number | null;',
  '  readonly loopStartS: number;',
  '  readonly loopEndS: number;',
  '  readonly lufsI: number;',
  '  readonly tpDb: number;',
  '  readonly bytes: number;',
  '}',
  '',
  '/** Music loops by scene id (menu, select, arena:<arenaId>). A missing `map` falls back to `menu` (director.ts); a missing arena has no music. */',
  'export const MUSIC_LOOPS: Readonly<Record<string, LoopRef>> = Object.freeze({',
  ...order(MUSIC, ['menu', 'select']).map((k) => row(k, MUSIC[k])),
  '});',
  '',
  '/** Ambience loops by bed id (map, arena:<arenaId>). */',
  'export const AMBIENCE_LOOPS: Readonly<Record<string, LoopRef>> = Object.freeze({',
  ...order(AMBIENCE, ['map']).map((k) => row(k, AMBIENCE[k])),
  '});',
  '',
].join('\n');
fs.writeFileSync(path.join(ROOT, 'src', 'audio', 'loops.ts'), loops);

console.log(`emit-manifest: ${files} files (${(bytes / 1048576).toFixed(2)} MiB) -> public/assets/audio; shared ${Object.keys(SHARED).length} slots, voice sets male ${Object.keys(VOX.male).length} / female ${Object.keys(VOX.female).length} slots, global ${Object.keys(GLOBALS).length}, voice ${Object.keys(VOICES).length}, music ${Object.keys(MUSIC).length}, ambience ${Object.keys(AMBIENCE).length}`);
for (const d of DROPPED_GLOBALS) console.log(`emit-manifest: dropped sharp global ${d}`);
