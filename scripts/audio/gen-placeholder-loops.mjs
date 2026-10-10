// WI-8 PLACEHOLDER BED LOOPS (AUDIO-SPEC H row 8: "locally generated placeholder loops (ffmpeg sine plus a bar click; no credits)").
//
// NO PAID GENERATION. Nothing here calls fal, ElevenLabs or any network service: every sample is made by the local ffmpeg.
// WI-9 / WI-12 replace these files (and the emitted src/audio/loops.ts) with the chosen assets; until then they let the director, the
// loader path, the seam metric and the live gate run end to end on real decoded audio.
//
//   MUSIC (13: menu, map, select + the 10 arenas, sanctum included). ffmpeg `aevalsrc`: a sine pad (a chord whose every frequency is
//     quantised to a WHOLE number of cycles over the loop, so the loop is exactly periodic and needs no crossfade: an equal-power crossfade
//     of correlated material would bulge the head by 3 dB) plus a 3 kHz click on every beat, accented on beat one of each bar. The click
//     is what the live gate (scripts/qa-audio-director.mjs) times on the masterTap. 8 bars of 4/4 at 90 / 96 / 100 BPM (the BPMs in the
//     90-110 band whose bar is a whole number of 48 kHz samples), so `samples` = 8 bars exactly. SANCTUM is the final-boss arrangement in
//     placeholder form: the same motif a full octave lower, a fuller chord and a slower 90 BPM, levelled to the SAME -24 LUFS-I as every
//     arena (spec D: "imposing" never comes from louder or faster).
//   AMBIENCE (11: map + the 10 arenas). ffmpeg `anoisesrc` (a fixed seed per bed, so a re-run is byte-reproducible before the encoder),
//     low-passed, a shared component in both channels (mono-safe), a slow level swell of 2 cycles per tile; the tile is closed with the
//     spec's equal-power crossfade of the audio AFTER the cut end onto the head (post-loop.mjs makeLoopBody, 2 s, as the ambience post).
//   Levels: music -24 LUFS-I (TP <= -3 dBTP), ambience -32 LUFS-I (TP <= -6 dBTP), measured with ffmpeg ebur128 (spec C).
//   Format: Ogg Opus (spec C): music stereo 48 kbps, ambience stereo 32 kbps, vbr. The .m4a fallback is NOT made here (the format probe that
//     would choose it is WI-9); the loader only ever asks for the .opus.
//   Every file is decoded back with ffmpeg and its length must equal `samples` exactly (Opus pre-skip + end trim), or the run fails.
//
//   node scripts/audio/gen-placeholder-loops.mjs [--check]     (--check: rebuild in a temp dir and compare the emitted table; writes nothing)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { ROOT, ensureDir } from './lib/common.mjs';
import { SR, decodeF32, measureLoudness, phaseMean, run, writeWavF32 } from './lib/audio.mjs';
import { makeLoopBody } from './post-loop.mjs';

export const PLACEHOLDER_BARS = 8;
export const CLICK_HZ = 3000;
/** The click marks each beat this long AFTER the beat line (the gate subtracts it; see musicExpr). */
export const CLICK_OFFSET_S = 0.04;
const MUSIC_LUFS = -24;
const MUSIC_TP_MAX = -3;
const AMB_LUFS = -32;
const AMB_TP_MAX = -6;
const AMB_TILE_S = 16;
const AMB_FADE_S = 2;
/** Roll-in / roll-out around the loop region, in samples (100 ms; see generate()). */
export const ROLL = 4800;

// root (Hz, before quantisation), chord as ratios over the root, BPM. One motif, re-voiced per scene.
const ARENAS = ['docks', 'torii', 'bamboo', 'snowfang', 'kawa', 'shrine', 'pagoda', 'gorge', 'moat', 'sanctum'];
const MAJ = [1, 1.25, 1.5];
const MIN = [1, 1.2, 1.5];
const SUS = [1, 4 / 3, 1.5];
export const MUSIC_SCENES = [
  { scene: 'menu', root: 220, chord: MAJ, bpm: 100 },
  { scene: 'map', root: 196, chord: SUS, bpm: 96 },
  { scene: 'select', root: 246.94, chord: MAJ, bpm: 100 },
  { scene: 'arena:docks', root: 220, chord: MIN, bpm: 96 },
  { scene: 'arena:torii', root: 233.08, chord: MIN, bpm: 100 },
  { scene: 'arena:bamboo', root: 261.63, chord: SUS, bpm: 90 },
  { scene: 'arena:snowfang', root: 293.66, chord: MIN, bpm: 96 },
  { scene: 'arena:kawa', root: 196, chord: MAJ, bpm: 100 },
  { scene: 'arena:shrine', root: 207.65, chord: SUS, bpm: 90 },
  { scene: 'arena:pagoda', root: 174.61, chord: MIN, bpm: 96 },
  { scene: 'arena:gorge', root: 164.81, chord: MIN, bpm: 100 },
  { scene: 'arena:moat', root: 185, chord: SUS, bpm: 90 },
  // the final-boss arrangement: the motif an octave down, a fuller minor voicing (root, minor third, fifth, octave, minor tenth); same loudness, same band
  { scene: 'arena:sanctum', root: 110, chord: [1, 1.2, 1.5, 2, 2.4], bpm: 90 },
];
export const AMBIENCE_BEDS = [
  { id: 'map', seed: 11, lowpass: 900, color: 'pink' },
  ...ARENAS.map((a, i) => ({ id: `arena:${a}`, seed: 101 + i * 7, lowpass: 500 + 70 * i, color: i % 2 ? 'brown' : 'pink' })),
];

const fileOf = (kind, id) => `assets/audio/${kind}/${id.replace(':', '-')}.opus`;
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const must = (r, what) => {
  if (r.status !== 0) throw new Error(`${what} failed: ${r.stderr.slice(-400)}`);
  return r;
};

/** Samples per bar at 48 kHz (4/4). Integer for the BPMs used (90, 96, 100); asserted. */
export function barSamples(bpm) {
  const s = (4 * 60 * SR) / bpm;
  if (!Number.isInteger(s)) throw new Error(`bpm ${bpm}: a bar is not a whole number of samples`);
  return s;
}

/** The ffmpeg aevalsrc expression of one channel of a music loop. `width` scales the upper chord tones per channel: a little width that
 *  keeps the channels IN PHASE (a detune drifts them in and out of phase and fails the spec's aphasemeter >= 0.3 mono-safety rule). */
function musicExpr(sc, loopS, width) {
  const beatS = 60 / sc.bpm;
  const barS = 4 * beatS;
  const q = (f) => Math.round(f * loopS) / loopS; // a whole number of cycles over the loop: exactly periodic, no seam
  const pad = sc.chord
    .map((r, i) => `${(0.11 / sc.chord.length * (i === 0 ? 1.4 : 1 + width * (i % 2 ? 1 : -1))).toFixed(5)}*sin(2*PI*${q(sc.root * r).toFixed(6)}*t)`)
    .join('+');
  // a phrase swell over the whole loop, lowest (0.3) at the seam: Opus' noise scales with the signal, so the seam sits where the pad is
  // quiet (measured at a constant pad level: 0.02 FS of codec noise across the wrap, the spec's whole jump budget)
  const swell = `(0.65-0.35*cos(2*PI*t/${loopS.toFixed(9)}))`;
  // the click sits CLICK_OFFSET_S after each beat line, so the loop seam (bar 0, sample 0 of the region) lies in the pad and not on a
  // transient: measured with the click ON the seam, Opus' own noise around a 3 kHz transient left a 0.03-0.11 FS sample jump at the wrap
  const tb = `mod(t+${(beatS - CLICK_OFFSET_S).toFixed(9)},${beatS.toFixed(9)})`;
  const accent = `if(lt(mod(t+${(barS - CLICK_OFFSET_S).toFixed(9)},${barS.toFixed(9)}),${(beatS / 2).toFixed(9)}),0.32,0.12)`;
  // 0.4 ms linear attack, 5 ms exponential decay; the beat-relative phase starts every click at sin(0)
  const env = `if(lt(${tb},0.0004),${tb}/0.0004,exp(-(${tb}-0.0004)/0.005))`;
  const click = `${accent}*${env}*sin(2*PI*${CLICK_HZ}*${tb})`;
  return `${swell}*(${pad})+${click}`;
}

function loudnessTo(file, target, out) {
  const m = measureLoudness(file, { padS: 0 });
  const gain = target - m.I;
  must(run(['-hide_banner', '-v', 'error', '-y', '-i', file, '-af', `volume=${gain.toFixed(4)}dB`, '-c:a', 'pcm_f32le', out]), 'gain');
  return gain;
}

function encodeOpus(wav, out, kbps) {
  must(run(['-hide_banner', '-v', 'error', '-y', '-i', wav, '-c:a', 'libopus', '-b:a', `${kbps}k`, '-vbr', 'on', '-application', 'audio', '-ac', '2', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', out]), 'opus encode');
}

function buildMusic(sc, dir) {
  const bar = barSamples(sc.bpm);
  const samples = PLACEHOLDER_BARS * bar;
  const loopS = samples / SR;
  const raw = path.join(dir, `music-${sc.scene.replace(':', '-')}.raw.wav`);
  const expr = `${musicExpr(sc, loopS, 0.15)}|${musicExpr(sc, loopS, -0.15)}`;
  must(run(['-hide_banner', '-v', 'error', '-y', '-f', 'lavfi', '-i', `aevalsrc=exprs='${expr}':s=${SR}:d=${(loopS + 0.5).toFixed(3)}:c=stereo`, '-af', `atrim=end_sample=${samples}`, '-c:a', 'pcm_f32le', raw]), `aevalsrc ${sc.scene}`);
  return { raw, samples, bar };
}

function buildAmbience(bed, dir) {
  const samples = AMB_TILE_S * SR;
  const fadeN = AMB_FADE_S * SR;
  const src = path.join(dir, `ambience-${bed.id.replace(':', '-')}.noise.wav`);
  const total = (samples + fadeN) / SR + 0.1;
  // three seeded noise streams: a shared component (both channels) and one private per channel
  const noise = (seed, o) => must(run(['-hide_banner', '-v', 'error', '-y', '-f', 'lavfi', '-i', `anoisesrc=d=${total.toFixed(3)}:c=${bed.color}:r=${SR}:a=0.5:s=${seed}`, '-af', `lowpass=f=${bed.lowpass},lowpass=f=${bed.lowpass}`, '-c:a', 'pcm_f32le', o]), 'anoisesrc');
  const parts = [0, 1, 2].map((k) => path.join(dir, `ambience-${bed.id.replace(':', '-')}.n${k}.wav`));
  parts.forEach((p, k) => noise(bed.seed * 10 + k, p));
  const [a, b, c] = parts.map((p) => decodeF32(p).channels[0]);
  const n = samples + fadeN;
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    // a slow swell, 2 cycles per tile: periodic over the tile, so the crossfaded head continues it; 0.25 .. 1.0 (about 12 dB)
    const swell = 0.625 - 0.375 * Math.cos((2 * Math.PI * 2 * (i % samples)) / samples);
    L[i] = swell * (a[i] + 0.45 * b[i]);
    R[i] = swell * (a[i] + 0.45 * c[i]);
  }
  const body = makeLoopBody([L, R], 0, samples, fadeN);
  writeWavF32(src, body);
  return { raw: src, samples };
}

export function generate(outRoot, workDir) {
  ensureDir(workDir);
  const rows = [];
  const all = [
    ...MUSIC_SCENES.map((sc) => ({ kind: 'music', id: sc.scene, sc })),
    ...AMBIENCE_BEDS.map((bed) => ({ kind: 'ambience', id: bed.id, bed })),
  ];
  for (const it of all) {
    const isMusic = it.kind === 'music';
    const built = isMusic ? buildMusic(it.sc, workDir) : buildAmbience(it.bed, workDir);
    const levelled = built.raw.replace(/\.(raw|noise)\.wav$/, '.lvl.wav');
    const gainDb = loudnessTo(built.raw, isMusic ? MUSIC_LUFS : AMB_LUFS, levelled);
    const url = fileOf(it.kind, it.id);
    const out = path.join(outRoot, url);
    ensureDir(path.dirname(out));
    // ROLL-IN / ROLL-OUT (measured, WI-8): Opus does not decode continuously ACROSS its own file boundary. Encoded as the bare loop, the
    // decoded wrap jumped 0.078 FS (menu; 0.0038 in the PCM) and 0.021 FS (kawa ambience): the encoder starts from silence and the last
    // frame is padded, so the first and last few ms are codec edge, not the loop. So the file carries the loop's own last ROLL samples
    // before it and its first ROLL samples after it; the loop region [loopStartS, loopEndS) is decoded MID-STREAM at both ends, and the
    // runtime loops exactly that region (AudioBufferSourceNode loopStart / loopEnd, started at offset loopStartS).
    const body = decodeF32(levelled).channels;
    const L = built.samples;
    const padded = body.map((c) => {
      const o = new Float32Array(ROLL + L + ROLL);
      o.set(c.subarray(L - ROLL), 0);
      o.set(c, ROLL);
      o.set(c.subarray(0, ROLL), ROLL + L);
      return o;
    });
    const paddedWav = levelled.replace(/\.lvl\.wav$/, '.roll.wav');
    writeWavF32(paddedWav, padded);
    encodeOpus(paddedWav, out, isMusic ? 48 : 32);
    const dec = decodeF32(out);
    const m = measureLoudness(out, { padS: 0 });
    const ph = phaseMean(out);
    const bytes = fs.statSync(out).size;
    const row = {
      kind: it.kind,
      id: it.id,
      url,
      samples: ROLL + L + ROLL,
      loopSamples: L,
      decodedSamples: dec.n,
      sampleRate: SR,
      bpm: isMusic ? it.sc.bpm : null,
      beatsPerBar: isMusic ? 4 : null,
      bars: isMusic ? PLACEHOLDER_BARS : null,
      loopStartS: ROLL / SR,
      loopEndS: (ROLL + L) / SR,
      lufsI: m.I,
      tpDb: m.truePeak,
      phase: ph.mean,
      gainDb,
      bytes,
      sha256: sha256(fs.readFileSync(out)),
    };
    const tpMax = isMusic ? MUSIC_TP_MAX : AMB_TP_MAX;
    const lufs = isMusic ? MUSIC_LUFS : AMB_LUFS;
    row.checks = {
      lengthExact: dec.n === ROLL + L + ROLL,
      loudness: Math.abs(m.I - lufs) <= 1,
      truePeak: m.truePeak <= tpMax,
      monoSafe: ph.mean !== null && ph.mean >= 0.3,
    };
    rows.push(row);
    console.log(`${row.checks.lengthExact && row.checks.loudness && row.checks.truePeak && row.checks.monoSafe ? '[ ok ]' : '[FAIL]'} ${it.kind.padEnd(8)} ${it.id.padEnd(16)} samples ${row.samples} decoded ${row.decodedSamples}  ${m.I.toFixed(1)} LUFS-I  TP ${m.truePeak.toFixed(1)}  phase ${ph.mean?.toFixed(2)}  ${bytes} B`);
  }
  return rows;
}

/** The emitted manifest stub (src/audio/loops.ts). Deterministic text from the rows. */
export function emitLoopsTs(rows) {
  const ref = (r) =>
    `{ url: '${r.url}', samples: ${r.samples}, sampleRate: ${r.sampleRate}, bpm: ${r.bpm}, beatsPerBar: ${r.beatsPerBar}, loopStartS: ${r.loopStartS}, loopEndS: ${r.loopEndS}, lufsI: ${r.lufsI}, tpDb: ${r.tpDb}, bytes: ${r.bytes} }`;
  const music = rows.filter((r) => r.kind === 'music');
  const amb = rows.filter((r) => r.kind === 'ambience');
  return [
    '// EMITTED by scripts/audio/gen-placeholder-loops.mjs (WI-8). Do not edit by hand: re-run the generator.',
    '// The bed-loop manifest STUB: locally generated PLACEHOLDER loops (ffmpeg sine pad + beat click / filtered noise; no credits).',
    '// WI-9 (manifest.ts, the loader) and WI-12 (the chosen assets) replace this table. Status is `placeholder` on every row.',
    '// `samples` is the exact DECODED length of each file at 48 kHz (the generator decoded every file back and asserted it). The loop is the',
    '// region [loopStartS, loopEndS): the file carries 100 ms of the loop\'s own tail before it and of its head after it, because Opus does',
    '// not decode continuously across its own file edges (measured: a 0.078 FS jump at the bare wrap). The runtime loops exactly that region.',
    '',
    `/** The placeholder music marks every beat with a ${CLICK_HZ} Hz click ${CLICK_OFFSET_S * 1000} ms after the beat line (accented on beat one); the live gate times it. */`,
    `export const PLACEHOLDER_CLICK = Object.freeze({ hz: ${CLICK_HZ}, offsetS: ${CLICK_OFFSET_S} });`,
    '',
    'export type LoopStatus = \'placeholder\' | \'pilot\' | \'final\';',
    'export const LOOP_STATUS: LoopStatus = \'placeholder\';',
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
    '/** Music loops by scene id (menu, map, select, arena:<arenaId>). A missing `map` falls back to `menu` (director.ts). */',
    'export const MUSIC_LOOPS: Readonly<Record<string, LoopRef>> = Object.freeze({',
    ...music.map((r) => `  '${r.id}': ${ref(r)},`),
    '});',
    '',
    '/** Ambience loops by bed id (map, arena:<arenaId>). */',
    'export const AMBIENCE_LOOPS: Readonly<Record<string, LoopRef>> = Object.freeze({',
    ...amb.map((r) => `  '${r.id}': ${ref(r)},`),
    '});',
    '',
  ].join('\r\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const check = process.argv.includes('--check');
  const outRoot = check ? fs.mkdtempSync(path.join(os.tmpdir(), 'wi8-loops-')) : path.join(ROOT, 'public');
  const work = path.join(ROOT, 'audio-src', 'placeholders');
  const rows = generate(outRoot, work);
  const bad = rows.filter((r) => !Object.values(r.checks).every(Boolean));
  const ts = emitLoopsTs(rows);
  const tsFile = path.join(ROOT, 'src', 'audio', 'loops.ts');
  if (check) {
    const same = fs.existsSync(tsFile) && fs.readFileSync(tsFile, 'utf8') === ts;
    console.log(same ? 'CHECK: the emitted table is identical to src/audio/loops.ts' : 'CHECK: src/audio/loops.ts DIFFERS from a fresh build');
    process.exit(bad.length || !same ? 1 : 0);
  }
  fs.writeFileSync(tsFile, ts);
  fs.writeFileSync(path.join(work, 'report.json'), JSON.stringify(rows, null, 2));
  console.log(`${rows.length} loops written; ${bad.length} failed a check; table -> src/audio/loops.ts; report -> audio-src/placeholders/report.json`);
  process.exit(bad.length ? 1 : 0);
}
