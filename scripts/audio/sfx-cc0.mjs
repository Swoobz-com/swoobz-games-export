// TRACK A of the SFX bake-off (round d, Tim 2026-10-12: "ja probeer wat uit geluids effecte zijn nog steeds kinda badd"): RECORDED CC0 samples
// instead of generated ones. Each candidate is a layered bake of Kenney CC0 recordings (kenney.nl, License.txt "Creative Commons Zero, CC0" in every
// pack), mixed offline with ffmpeg into ONE file, then posted by post.mjs's own postSfxCandidate (the same post chain as every generated candidate).
// No network, no spend. The packs are downloaded by hand into --packs <dir>/<pack>/Audio/*.ogg (URLs in public/assets/audio/sfx-cc0/PROVENANCE.md).
//
//   npx vite-node scripts/audio/sfx-cc0.mjs --packs <dir>            bake + post every recipe, write /audio-src/cc0/index.json
//   HYPE_IMPORT=1 npx vite-node scripts/audio/sfx-cc0.mjs --packs <dir> --preview
//                                                                     the same, then run hype.mjs finishSfx on each with an EMPTY transcript
//                                                                     (a scouting preview only: the real pass needs the real transcript)
// Then `node scripts/audio/gen.mjs transcribe --local` (the speech check) and `npx vite-node scripts/audio/hype.mjs` (the gate, both tracks).
//
// Candidate numbers 10+ (Track B, the fal models, uses 0-5 in the same slot). A candidate's `prompt` carries `· alt: <source label>` so the gate
// records its source the same way it records a generated candidate's hint.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { AUDIO_SRC, PLAN, ROOT, ensureDir } from './lib/common.mjs';
import { SR, decodeF32, run } from './lib/audio.mjs';
import { postSfxCandidate } from './post.mjs';

export const CC0_INDEX = path.join(AUDIO_SRC, 'cc0', 'index.json');
export const CC0_CAND_BASE = 10;
const PACK_URL = {
  'impact-sounds': 'https://kenney.nl/assets/impact-sounds',
  'sci-fi-sounds': 'https://kenney.nl/assets/sci-fi-sounds',
  'rpg-audio': 'https://kenney.nl/assets/rpg-audio',
  'casino-audio': 'https://kenney.nl/assets/casino-audio',
  'interface-sounds': 'https://kenney.nl/assets/interface-sounds',
};
const PACK_NAME = { 'impact-sounds': 'Kenney Impact Sounds', 'sci-fi-sounds': 'Kenney Sci-fi Sounds', 'rpg-audio': 'Kenney RPG Audio', 'casino-audio': 'Kenney Casino Audio', 'interface-sounds': 'Kenney Interface Sounds' };

// A layer: src = <pack>/<file>; db = gain; at = ms offset; af = extra filter; attack = start the layer `attack` ms before its own loudest sample
// (a punch's 15-25 ms swell cut to a hard front, so the hit's transient lands in the first 5 ms); rev = reversed (a riser).
const P = (n) => `impact-sounds/impactPunch_heavy_00${n}.ogg`;
const CRUNCH = (n) => `sci-fi-sounds/explosionCrunch_00${n}.ogg`;
const PLATE = (n) => `impact-sounds/impactPlate_heavy_00${n}.ogg`;
const LOWBOOM = (n) => `sci-fi-sounds/lowFrequency_explosion_00${n}.ogg`;
// the low booms carry a 330-400 Hz partial in their tail (toneScreen 27-38 dB): only their sub weight is used, low-passed at 250 Hz
const SUB = 'lowpass=f=250:p=2,lowpass=f=250:p=2';
const crunchTail = (ms) => `atrim=0:${ms / 1000},afade=t=out:st=${(ms * 0.4) / 1000}:d=${(ms * 0.6) / 1000},lowpass=f=3200`;

export const RECIPES = [
  // ---- hitCrunch: the universal hit, six that rotate. Body punch + a short low-passed crunch + a plate slap for the front + (some) a low boom.
  { slot: 'hitCrunch', label: 'punch heavy 0 + crunch + plate', layers: [{ src: P(0), db: 0, attack: 3 }, { src: CRUNCH(0), db: -9, af: crunchTail(160) }, { src: PLATE(1), db: -8 }] },
  { slot: 'hitCrunch', label: 'punch heavy 1 + crunch + low boom', layers: [{ src: P(1), db: 0, attack: 3 }, { src: CRUNCH(2), db: -10, af: crunchTail(150) }, { src: LOWBOOM(1), db: -10, af: 'atrim=0:0.35,afade=t=out:st=0.15:d=0.2' }] },
  { slot: 'hitCrunch', label: 'punch heavy 2 + crunch + plate', layers: [{ src: P(2), db: -3, attack: 1.5 }, { src: CRUNCH(1), db: -7, af: crunchTail(200) }, { src: PLATE(3), db: -3 }] },
  { slot: 'hitCrunch', label: 'punch heavy 3 + crunch + leather', layers: [{ src: P(3), db: 0, attack: 2 }, { src: CRUNCH(0), db: -8, af: crunchTail(220) }, { src: 'rpg-audio/dropLeather.ogg', db: -6, attack: 2 }] },
  { slot: 'hitCrunch', label: 'punch heavy 4 + crunch + plate', layers: [{ src: P(4), db: 0, attack: 3 }, { src: CRUNCH(3), db: -11, af: crunchTail(150) }, { src: PLATE(0), db: -9 }] },
  { slot: 'hitCrunch', label: 'punch heavy 0 + crunch + sub boom + plate', layers: [{ src: P(0), db: -3, attack: 2 }, { src: CRUNCH(2), db: -8, af: crunchTail(200) }, { src: LOWBOOM(1), db: -12, af: `atrim=0:0.3,afade=t=out:st=0.12:d=0.18,${SUB}` }, { src: PLATE(2), db: -3 }] },
  { slot: 'hitCrunch', label: 'punch heavy 1 + plate 4 + crunch', layers: [{ src: P(1), db: -3, attack: 2 }, { src: PLATE(4), db: -2 }, { src: CRUNCH(3), db: -8, af: crunchTail(200) }] },
  { slot: 'hitCrunch', label: 'punch heavy 4 + crunch + leather', layers: [{ src: P(4), db: 0, attack: 3 }, { src: CRUNCH(1), db: -9, af: crunchTail(130) }, { src: 'rpg-audio/dropLeather.ogg', db: -7, attack: 2 }] },
  // ---- slamPick: the fighter pick, MK character-select weight. Low boom + punch + metal plate + crunch tail.
  { slot: 'slamPick', label: 'low boom + punch + plate + crunch', layers: [{ src: LOWBOOM(0), db: 0, af: SUB }, { src: P(0), db: -2, attack: 3 }, { src: PLATE(0), db: -6 }, { src: CRUNCH(1), db: -8, af: 'lowpass=f=2500' }] },
  { slot: 'slamPick', label: 'sub boom + wood door + crunch + punch', layers: [{ src: LOWBOOM(0), db: 0, af: SUB }, { src: 'rpg-audio/doorClose_4.ogg', db: -4, attack: 3, af: 'lowpass=f=2800' }, { src: CRUNCH(4), db: -6, af: 'lowpass=f=2500' }, { src: P(1), db: -3, attack: 3 }] },
  { slot: 'slamPick', label: 'crunch slam + punch + low boom', layers: [{ src: CRUNCH(3), db: -3, af: 'lowpass=f=2800' }, { src: P(2), db: -2, attack: 3 }, { src: LOWBOOM(0), db: -2, af: SUB }, { src: PLATE(2), db: -8 }] },
  // ---- slamVs: a short riser (a reversed crunch / boom) straight into the slam.
  { slot: 'slamVs', label: 'reversed crunch riser + boom slam', layers: [{ src: CRUNCH(3), db: -6, rev: true, af: 'lowpass=f=2500,afade=t=in:d=0.6' }, { src: LOWBOOM(0), db: 0, at: 1553, af: SUB }, { src: P(0), db: -2, attack: 3, at: 1553 }, { src: PLATE(0), db: -6, at: 1553 }, { src: CRUNCH(1), db: -6, at: 1553, af: 'lowpass=f=2600' }] },
  { slot: 'slamVs', label: 'reversed sub riser + crunch slam', layers: [{ src: LOWBOOM(1), db: -2, rev: true, af: `afade=t=in:d=0.5,${SUB}` }, { src: CRUNCH(4), db: -10, rev: true, af: 'atrim=end=1.0,lowpass=f=2400,afade=t=in:d=0.6' }, { src: CRUNCH(1), db: -4, at: 1000, af: 'lowpass=f=2600' }, { src: P(2), db: -2, attack: 3, at: 1000 }, { src: LOWBOOM(0), db: -1, at: 1000, af: SUB }] },
  { slot: 'slamVs', label: 'reversed crunch riser + punch slam', layers: [{ src: CRUNCH(0), db: -5, rev: true, af: 'lowpass=f=2400,afade=t=in:d=0.4' }, { src: CRUNCH(2), db: -4, at: 777, af: 'lowpass=f=2600' }, { src: LOWBOOM(0), db: 0, at: 777, af: SUB }, { src: P(4), db: -3, attack: 3, at: 777 }, { src: PLATE(2), db: -7, at: 777 }] },
  // ---- boomKo: the K.O. impact (replaces the koSweet sample under the K.O. moment).
  { slot: 'boomKo', label: 'low boom + crunch + punch + plate', layers: [{ src: LOWBOOM(0), db: 0, af: SUB }, { src: CRUNCH(1), db: -6, af: 'lowpass=f=2600' }, { src: P(2), db: -3, attack: 3 }, { src: PLATE(4), db: -8 }] },
  { slot: 'boomKo', label: 'crunch boom + low boom + body fall', layers: [{ src: CRUNCH(4), db: -4, af: 'lowpass=f=2400' }, { src: LOWBOOM(0), db: -1, af: SUB }, { src: 'rpg-audio/dropLeather.ogg', db: -4, attack: 2 }, { src: P(0), db: -4, attack: 3 }] },
  { slot: 'boomKo', label: 'crunch + sub boom + plate + punch', layers: [{ src: CRUNCH(2), db: -4, af: 'lowpass=f=2600' }, { src: LOWBOOM(0), db: 0, af: SUB }, { src: PLATE(1), db: -7 }, { src: P(4), db: -4, attack: 3 }] },
  // ---- tickClock: the shot clock, low, wooden, tense. A wood knock pitched down + a little dry texture for grain.
  { slot: 'tickClock', label: 'wood knock (pitched down) + book place grain', layers: [{ src: 'impact-sounds/impactWood_medium_000.ogg', db: 0, af: 'asetrate=38400,aresample=48000,atrim=0:0.25,afade=t=out:st=0.1:d=0.15' }, { src: 'rpg-audio/bookPlace2.ogg', db: -10, attack: 2, af: 'lowpass=f=2500,atrim=0:0.12,afade=t=out:st=0.05:d=0.07' }] },
  { slot: 'tickClock', label: 'book close (low-passed)', layers: [{ src: 'rpg-audio/bookClose.ogg', db: 0, attack: 2, af: 'lowpass=f=2600' }] },
  { slot: 'tickClock', label: 'wooden footstep + chop grain', layers: [{ src: 'impact-sounds/footstep_wood_001.ogg', db: 0, af: 'asetrate=40800,aresample=48000' }, { src: 'rpg-audio/chop.ogg', db: -12, attack: 2, af: 'lowpass=f=2500,atrim=0:0.1,afade=t=out:st=0.04:d=0.06' }] },
  { slot: 'tickClock', label: 'die on wood (low-passed)', layers: [{ src: 'casino-audio/die-throw-2.ogg', db: 0, attack: 2, af: 'lowpass=f=2600,atrim=0:0.25,afade=t=out:st=0.1:d=0.15' }] },
  // ---- confirmUi: a menu screen left forward. A warm, dry wooden thunk, no beep.
  { slot: 'confirmUi', label: 'wood door thud (low-passed)', layers: [{ src: 'rpg-audio/doorClose_4.ogg', db: 0, attack: 3, af: 'lowpass=f=2800,atrim=0:0.4,afade=t=out:st=0.15:d=0.25' }] },
  { slot: 'confirmUi', label: 'leather drop + wood knock', layers: [{ src: 'rpg-audio/dropLeather.ogg', db: 0, attack: 2, af: 'lowpass=f=2800' }, { src: 'impact-sounds/impactWood_heavy_001.ogg', db: -8 }] },
  { slot: 'confirmUi', label: 'book place + soft punch', layers: [{ src: 'rpg-audio/bookPlace2.ogg', db: 0, attack: 2, af: 'lowpass=f=2800' }, { src: 'impact-sounds/impactPunch_medium_001.ogg', db: -8, attack: 3 }] },
  // ---- hud18 2026-10-14 (Tim: "wanneer de banner op komt aan t begin moet er ook niet iets van een soundtrack komen ?" / "en geluid tijdens de first
  // roundpanels"). DRY: no reverb, no echo, no noise-snare crack (Tim: "robotic snare", "de kunstmatige galm moet overal weg"). Any ring is the struck
  // object's own (the plate in stingVs c12), never a synthetic hall.
  // stingVs: the MK-style hit under the VS card, landing with it (viewCues.ts VS_STING_AT_MS): a real hit (punch + heavy wood / leather) over a
  // low-passed crunch body and the sub, 1.2-1.5 s. No bell or gong: the pitched bells were rejected by the tone screen (a held partial).
  { slot: 'stingVs', label: 'taiko hit (punch + heavy wood) + crunch body + sub', layers: [{ src: 'impact-sounds/impactPunch_heavy_000.ogg', db: -2, attack: 3, af: 'lowpass=f=2400' }, { src: 'impact-sounds/impactWood_heavy_000.ogg', db: 0, attack: 2, af: 'asetrate=40000,aresample=48000' }, { src: 'sci-fi-sounds/explosionCrunch_001.ogg', db: -9, af: 'lowpass=f=2400,atrim=0:1.3,afade=t=out:st=0.3:d=1.0' }, { src: 'sci-fi-sounds/lowFrequency_explosion_000.ogg', db: -3, af: 'atrim=0:1.4,afade=t=out:st=0.4:d=1.0,lowpass=f=250:p=2,lowpass=f=250:p=2' }] },
  { slot: 'stingVs', label: 'crunch boom + leather + punch + sub', layers: [{ src: 'sci-fi-sounds/explosionCrunch_002.ogg', db: -4, af: 'lowpass=f=2400,atrim=0:1.5,afade=t=out:st=0.4:d=1.1' }, { src: 'sci-fi-sounds/lowFrequency_explosion_000.ogg', db: -2, af: 'atrim=0:1.5,afade=t=out:st=0.5:d=1.0,lowpass=f=250:p=2,lowpass=f=250:p=2' }, { src: 'rpg-audio/dropLeather.ogg', db: -5, attack: 2, af: 'lowpass=f=2500' }, { src: 'impact-sounds/impactPunch_heavy_004.ogg', db: -4, attack: 3, af: 'lowpass=f=2400' }] },
  { slot: 'stingVs', label: 'taiko + crunch + low plate + sub (longer)', layers: [{ src: 'impact-sounds/impactPunch_heavy_002.ogg', db: -1, attack: 3, af: 'lowpass=f=2400' }, { src: 'impact-sounds/impactWood_heavy_001.ogg', db: -2, attack: 2, af: 'asetrate=36000,aresample=48000' }, { src: 'impact-sounds/impactPlate_heavy_000.ogg', db: -10, attack: 2, af: 'lowpass=f=2400' }, { src: 'sci-fi-sounds/explosionCrunch_004.ogg', db: -5, af: 'lowpass=f=2400,atrim=0:1.5,afade=t=out:st=0.4:d=1.1' }, { src: 'sci-fi-sounds/lowFrequency_explosion_001.ogg', db: -3, af: 'atrim=0:1.6,afade=t=out:st=0.5:d=1.1,lowpass=f=250:p=2,lowpass=f=250:p=2' }] },
  // accentBanner: one SHORT drum accent (350 ms) under ROUND N / FIGHT!, firing with the shouted call (whose speech builds 40-200 ms later, 300 Hz-3 kHz):
  // a punch + leather skin cut at 120 ms, a 150 ms low-passed grit (the sine screen needs a real skin, Tim: no sine booms) and a sub low-passed at 160 Hz
  // (3 x 2-pole, so the low boom's 330-400 Hz tail partial cannot pass the tone screen). Measured in the real mix, a first set with a 300 ms grit and a
  // 550 ms boom sat only 9 dB under the ROUND call's voice band 100-150 ms into its speech; this set is 36-38 dBFS in that band by 100 ms (was -30).
  { slot: 'accentBanner', label: 'short drum: punch 0 + leather + 150 ms grit + 350 ms deep sub', layers: [{ src: 'impact-sounds/impactPunch_heavy_000.ogg', db: 0, attack: 3, af: 'lowpass=f=2200,atrim=0:0.12,afade=t=out:st=0.05:d=0.07' }, { src: 'rpg-audio/dropLeather.ogg', db: -2, attack: 2, af: 'lowpass=f=2500,atrim=0:0.12,afade=t=out:st=0.05:d=0.07' }, { src: 'sci-fi-sounds/explosionCrunch_001.ogg', db: 0, af: 'lowpass=f=2200,atrim=0:0.15,afade=t=out:st=0.03:d=0.12' }, { src: 'sci-fi-sounds/lowFrequency_explosion_001.ogg', db: 0, af: 'atrim=0:0.35,afade=t=out:st=0.08:d=0.27,lowpass=f=160:p=2,lowpass=f=160:p=2,lowpass=f=160:p=2' }] },
  { slot: 'accentBanner', label: 'short drum: punch 2 + leather + 150 ms grit + 350 ms deep sub', layers: [{ src: 'impact-sounds/impactPunch_heavy_002.ogg', db: 0, attack: 3, af: 'lowpass=f=2200,atrim=0:0.12,afade=t=out:st=0.05:d=0.07' }, { src: 'rpg-audio/dropLeather.ogg', db: -2, attack: 2, af: 'lowpass=f=2500,atrim=0:0.12,afade=t=out:st=0.05:d=0.07' }, { src: 'sci-fi-sounds/explosionCrunch_001.ogg', db: 2, af: 'lowpass=f=2200,atrim=0:0.15,afade=t=out:st=0.03:d=0.12' }, { src: 'sci-fi-sounds/lowFrequency_explosion_001.ogg', db: 1, af: 'atrim=0:0.35,afade=t=out:st=0.08:d=0.27,lowpass=f=160:p=2,lowpass=f=160:p=2,lowpass=f=160:p=2' }] },
  { slot: 'accentBanner', label: 'short drum: punch 1 + leather + 150 ms grit + 350 ms deep sub', layers: [{ src: 'impact-sounds/impactPunch_heavy_001.ogg', db: 0, attack: 3, af: 'lowpass=f=2200,atrim=0:0.12,afade=t=out:st=0.05:d=0.07' }, { src: 'rpg-audio/dropLeather.ogg', db: -2, attack: 2, af: 'lowpass=f=2500,atrim=0:0.12,afade=t=out:st=0.05:d=0.07' }, { src: 'sci-fi-sounds/explosionCrunch_001.ogg', db: 1, af: 'lowpass=f=2200,atrim=0:0.15,afade=t=out:st=0.03:d=0.12' }, { src: 'sci-fi-sounds/lowFrequency_explosion_001.ogg', db: 0, af: 'atrim=0:0.35,afade=t=out:st=0.08:d=0.27,lowpass=f=160:p=2,lowpass=f=160:p=2,lowpass=f=160:p=2' }] },
];

const argv = process.argv.slice(2);
const flag = (n, d = null) => {
  const i = argv.indexOf(`--${n}`);
  return i < 0 ? d : argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[i + 1];
};
const must = (r, what) => {
  if (r.status !== 0) throw new Error(`${what} failed: ${String(r.stderr).slice(-400)}`);
  return r;
};
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

/** ms of the loudest sample of a file (for `attack`). */
function argmaxMs(file) {
  const x = decodeF32(file, { channels: 1 }).channels[0];
  let k = 0;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > Math.abs(x[k])) k = i;
  return (k / SR) * 1000;
}

/** Bake one recipe into a mono 48 kHz float WAV; the mix is brought to a -1 dBFS sample peak (no clipping; post.mjs sets the level). */
function bake(r, packs, out) {
  const args = ['-hide_banner', '-nostats', '-v', 'error', '-y'];
  const chains = [];
  r.layers.forEach((l, i) => {
    const file = path.join(packs, l.src.split('/')[0], 'Audio', l.src.split('/')[1]);
    if (!fs.existsSync(file)) throw new Error(`missing pack file ${file}`);
    args.push('-i', file);
    const f = ['aformat=channel_layouts=mono', `aresample=${SR}`];
    if (l.attack !== undefined) {
      const st = Math.max(0, argmaxMs(file) - l.attack) / 1000;
      f.push(`atrim=start=${st.toFixed(4)}`, 'asetpts=PTS-STARTPTS', 'afade=t=in:d=0.0008');
    }
    if (l.rev) f.push('areverse');
    if (l.af) f.push(l.af);
    f.push(`volume=${l.db}dB`);
    if (l.at) f.push(`adelay=${l.at}`);
    chains.push(`[${i}:a]${f.join(',')}[l${i}]`);
  });
  const mix = `${r.layers.map((_, i) => `[l${i}]`).join('')}amix=inputs=${r.layers.length}:normalize=0:duration=longest[m]`;
  const tmp = `${out}.mix.wav`;
  must(run([...args, '-filter_complex', `${chains.join(';')};${mix}`, '-map', '[m]', '-c:a', 'pcm_f32le', '-ar', String(SR), '-ac', '1', tmp]), `bake ${r.slot} ${r.label}`);
  const x = decodeF32(tmp, { channels: 1 }).channels[0];
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  const g = peak > 0 ? -1 - 20 * Math.log10(peak) : 0;
  must(run(['-hide_banner', '-nostats', '-v', 'error', '-y', '-i', tmp, '-af', `volume=${g.toFixed(3)}dB`, '-c:a', 'pcm_f32le', out]), 'peak -1 dBFS');
  fs.rmSync(tmp, { force: true });
}

/** public/assets/audio/sfx-cc0/PROVENANCE.md: every published CC0 candidate (assets/audio/hype/<slot>-<cand+1>.{opus,m4a}) and the Kenney files in it. */
export const PROVENANCE_MD = path.join(ROOT, 'public', 'assets', 'audio', 'sfx-cc0', 'PROVENANCE.md');
function writeProvenance(index) {
  const lines = [
    '# SFX bake-off, Track A: recorded CC0 samples (provenance)',
    '',
    'Generated by `scripts/audio/sfx-cc0.mjs` (round d, 2026-10-12). Every file below is an offline ffmpeg mix of recordings from Kenney audio packs.',
    'Each pack was downloaded from its kenney.nl page; the pack page states "Creative Commons CC0" (link to creativecommons.org/publicdomain/zero/1.0/)',
    'and the `License.txt` inside every zip reads "Creative Commons Zero, CC0". CC0 1.0: no attribution required (credit appreciated: Kenney, kenney.nl).',
    'Nothing here is CC-BY, "personal use only", or taken from any commercial game.',
    '',
    '| Pack | Page | Zip downloaded |',
    '|---|---|---|',
    ...Object.entries(PACK_URL).filter(([k]) => index.some((x) => x.c.sources.some((s) => s.pack === PACK_NAME[k]))).map(([k, u]) => `| ${PACK_NAME[k]} | ${u} | kenney_${k}.zip (link on the page) |`),
    '',
    '| Published file (assets/audio/hype/) | Slot | Recipe | Kenney source files (pack: file) | License |',
    '|---|---|---|---|---|',
    ...index.map((x) => `| ${x.c.slot}-${x.c.cand + 1}.opus / .m4a | ${x.c.slot} | ${x.c.label} | ${x.c.sources.map((s) => `${s.pack}: ${s.file}`).join('<br>')} | CC0 1.0 |`),
    '',
    'Processing: layers trimmed / reversed / low-passed / pitched and mixed with ffmpeg (recipes in `RECIPES`, scripts/audio/sfx-cc0.mjs), peak -1 dBFS,',
    'then the project post chain (scripts/audio/post.mjs) and the hype finish (scripts/audio/hype.mjs: onset trim, 4.5 kHz low-pass, opus 48k + AAC 48k).',
    '',
  ];
  ensureDir(path.dirname(PROVENANCE_MD));
  fs.writeFileSync(PROVENANCE_MD, lines.join(String.fromCharCode(10)));
  console.log(`wrote ${rel(PROVENANCE_MD)}`);
}

async function main() {
  if (flag('provenance-only', false) === true) return writeProvenance(JSON.parse(fs.readFileSync(CC0_INDEX, 'utf8')));
  const packs = flag('packs');
  if (typeof packs !== 'string') throw new Error('usage: sfx-cc0.mjs --packs <dir with <pack>/Audio/*.ogg> [--preview]');
  const plan = JSON.parse(fs.readFileSync(PLAN, 'utf8'));
  const slotOf = new Map(plan.slots.map((s) => [s.slotId, s]));
  const next = new Map();
  const index = [];
  for (const r of RECIPES) {
    const slotId = `hype/${r.slot}`;
    const slot = slotOf.get(slotId);
    if (!slot) throw new Error(`${slotId} is not in plan.json (run plan.mjs)`);
    const cand = next.get(r.slot) ?? CC0_CAND_BASE;
    next.set(r.slot, cand + 1);
    const dir = path.join(AUDIO_SRC, 'cc0', r.slot);
    ensureDir(dir);
    const rawFile = path.join(dir, `c${cand}.r0.wav`);
    bake(r, packs, rawFile);
    const sources = [...new Set(r.layers.map((l) => l.src))].map((s) => ({ pack: PACK_NAME[s.split('/')[0]], packUrl: PACK_URL[s.split('/')[0]], file: `Audio/${s.split('/')[1]}`, license: 'CC0 1.0 (pack License.txt: Creative Commons Zero, CC0)' }));
    const c = { kind: 'candidate', source: 'cc0', assetId: slotId, slotId, slot: r.slot, cand, round: 0, category: 'global', model: 'cc0-recorded', requestId: null, prompt: `CC0 bake · alt: CC0 ${r.label}`, label: r.label, layers: r.layers, sources, rawFile: rel(rawFile), rawSha256: sha256(rawFile) };
    const res = postSfxCandidate(c, slot);
    index.push({ c, p: { kind: 'post', verdict: res.verdict, rejectReason: res.rejectReason, post: res.post } });
    console.log(`${r.slot} c${cand} ${r.label}: post ${res.verdict}${res.rejectReason ? ` (${res.rejectReason})` : ''}`);
  }
  ensureDir(path.dirname(CC0_INDEX));
  fs.writeFileSync(CC0_INDEX, JSON.stringify(index, null, 1));
  console.log(`wrote ${rel(CC0_INDEX)} (${index.length} candidates)`);
  writeProvenance(index);
  if (flag('preview', false) === true) {
    const { finishSfx } = await import('./hype.mjs');
    for (const x of index) {
      const slot = slotOf.get(x.c.slotId);
      const g = finishSfx(x, slot, { text: '' });
      console.log(`PREVIEW ${x.c.slot.padEnd(10)} c${x.c.cand} ${g.pass ? 'PASS' : 'FAIL'} flat ${g.flatness} prom ${g.lowPromDb}@${g.lowPeakHz} rawHF ${g.rawHfPct}% HF ${g.hfPct}% peak ${g.peakMs}ms onset ${g.onsetMs?.toFixed?.(2)}ms dur ${g.durMs} M ${g.lufsMMax} :: ${x.c.label}${g.pass ? '' : ` :: ${g.reasons.join('; ')}`}`);
    }
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
