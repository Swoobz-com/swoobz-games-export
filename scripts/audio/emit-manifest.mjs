// BAKE-IN (preview): copy the CHOSEN audio into public/assets/audio and emit the two tables the runtime reads.
//
//   node scripts/audio/emit-manifest.mjs
//
// Input : audio-src/selection.json (slots[<key>].chosen[], best first; files.opus / files.m4a are repo-relative, gitignored).
// Output: public/assets/audio/{sfx,global,voice,music,ambience}/...   (the .opus AND its .m4a sibling, same stem)
//         src/audio/manifest.ts  (one-shot samples: per variant [syncMs, durMs]; the url is derived by sampleUrl() in sampleBank.ts)
//         src/audio/loops.ts     (music + ambience loop tables, bpm / loop region from the generation metadata)
// Reproducible: the target folders are emptied first, so a re-run leaves exactly what selection.json names. Never hand-edit the outputs.
//
// Layout:  sfx/<fighterId>/<slotKey>-<n>.opus   slotKey 'special/charge' -> 'special-charge'
//          global/<slot>-<n>.opus   voice/<line>.opus   music/<scene>.opus   ambience/<bed>.opus
// Slots with no chosen asset (status none) emit nothing: the runtime falls back (synth; map -> menu cue; moat -> no music).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'public', 'assets', 'audio');
// The audio path may not carry money words (src/ui/rgc5Audio.test.ts (c) scans every src/audio file, comments included), and two of the
// chosen GLOBAL slots are named with them in selection.json. Their files and manifest keys use the engine's own neutral synth names instead.
const GLOBAL_ALIAS = { stakeCommit: 'commitChime', payout: 'bankNote' };
const sel = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio-src', 'selection.json'), 'utf8'));

for (const d of ['sfx', 'global', 'voice', 'music', 'ambience']) fs.rmSync(path.join(OUT, d), { recursive: true, force: true });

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

const FIGHTERS = {};
const GLOBALS = {};
const VOICES = {};
const MUSIC = {};
const AMBIENCE = {};
const num = (x) => Math.round(x * 100) / 100;

for (const [key, slot] of Object.entries(sel.slots)) {
  if (!slot.chosen.length) continue;
  const parts = key.split('/');
  const head = parts[0];
  const rest = parts.slice(1).join('/');
  slot.chosen.forEach((c, i) => {
    if (c.variant !== i + 1) throw new Error(`${key}: variant ${c.variant} at position ${i + 1} (variants must be 1..n in order)`);
  });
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
  const spec = slot.chosen.map((c) => [num(c.syncMs), Math.round(c.durMs)]);
  if (head === 'global') {
    const name = GLOBAL_ALIAS[rest] ?? rest;
    slot.chosen.forEach((c, i) => put(key, c, `global/${name}-${i + 1}`));
    GLOBALS[name] = spec;
  } else if (head === 'voice') {
    slot.chosen.forEach((c, i) => put(key, c, `voice/${rest}-${i + 1}`));
    VOICES[rest] = spec;
  } else {
    const stem = rest.replace(/\//g, '-');
    slot.chosen.forEach((c, i) => put(key, c, `sfx/${head}/${stem}-${i + 1}`));
    (FIGHTERS[head] ??= {})[rest] = spec;
  }
}

const sortObj = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
const lines = (obj, ind) => Object.entries(sortObj(obj)).map(([k, v]) => `${ind}'${k}': ${JSON.stringify(v)},`);

const manifest = [
  '// EMITTED by scripts/audio/emit-manifest.mjs from audio-src/selection.json. Do not edit by hand: re-run the generator.',
  '// The chosen one-shot samples (preview bake-in). Per slot, per variant (best first): [syncMs, durMs]. The url is derived (sampleBank.ts sampleUrl).',
  '// Slots absent here have no chosen asset and keep their synth stand-in (or stay silent, for the voice lines).',
  '',
  '/** One slot: its variants, best first, each [syncMs, durMs]. */',
  'export type SampleSpec = readonly (readonly [number, number])[];',
  '',
  '/** Fighter id -> slot key (a FighterSlot name, koFall, or special[-b|-c]/charge|release|contact) -> variants. */',
  'export const FIGHTER_SAMPLES: Readonly<Record<string, Readonly<Record<string, SampleSpec>>>> = {',
  ...Object.entries(sortObj(FIGHTERS)).flatMap(([f, slots]) => [`  '${f}': {`, ...lines(slots, '    '), '  },']),
  '};',
  '',
  '/** Global (fighter-less) slot -> variants. */',
  'export const GLOBAL_SAMPLES: Readonly<Record<string, SampleSpec>> = {',
  ...lines(GLOBALS, '  '),
  '};',
  '',
  '/** Announcer line -> variants. */',
  'export const VOICE_SAMPLES: Readonly<Record<string, SampleSpec>> = {',
  ...lines(VOICES, '  '),
  '};',
  '',
].join('\n');
fs.writeFileSync(path.join(ROOT, 'src', 'audio', 'manifest.ts'), manifest);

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

console.log(`emit-manifest: ${files} files (${(bytes / 1048576).toFixed(2)} MiB) -> public/assets/audio; fighters ${Object.keys(FIGHTERS).length}, global ${Object.keys(GLOBALS).length}, voice ${Object.keys(VOICES).length}, music ${Object.keys(MUSIC).length}, ambience ${Object.keys(AMBIENCE).length}`);
