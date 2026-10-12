// ROUND pv13 (Tim 2026-10-12, the list page's "past niet" marks on 38 rows: 20 shared combat sounds + all 18 vocal takes): RECORDED CC0
// replacements. Each candidate is an offline ffmpeg bake of CC0 recordings (Kenney packs + OpenGameArt items whose page licence is CC0),
// posted by post.mjs's own postSfxCandidate (the class loudness of its slot), transcribed LOCALLY (gen.mjs transcribe --local), then run
// through the UNCHANGED gate (hype.mjs finishSfx: words, tone, clipping, energy above 4 kHz, length, start) plus the shared-set selector's
// rule (post verdict pass). No network, no spend.
//
//   npx vite-node scripts/audio/replace-cc0.mjs --kenney <dir> --oga <dir>    bake + post every recipe -> /audio-src/cc0r/index.json
//   node scripts/audio/gen.mjs transcribe --local                             the speech check (calibrated, local Whisper)
//   npx vite-node scripts/audio/replace-cc0.mjs --gate                        gate every candidate -> /audio-src/cc0r/gate.json
//
// --kenney <dir>: <dir>/<pack>/Audio/<file>.ogg (the kenney.nl zips). --oga <dir>: the OpenGameArt downloads (<dir>/x/<pack>/... for the zips,
// <dir>/<file> for the single files), URLs and licences in PACKS below and in public/assets/audio/sfx-cc0/PROVENANCE-pv13.md.
//
// THE GATE PER ROW KIND (no threshold of hype.mjs is changed; nothing is loosened):
//   sfx    every finishSfx reason + post verdict 'pass' + the sine screen (hype.mjs sineScreen, SINE_FLAT_MIN / SINE_PROM_MAX) + for the IMPACT
//          rows (clash, parry, koFall) the transient, both ways: the hit rule of hype.mjs (the first sample within 1 dB of the peak at <= HIT_PEAK_MS,
//          5 ms) AND, measured with a 50 ms window, the loudest 50 ms window must begin inside the first 50 ms (WINDOW_EARLY_MS: the window that
//          holds the onset; ~50 ms is the span in which a sound and an impact fuse into one event), so a boom that swells to its energy peak later
//          (round 1: 205 ms) fails. (The first gate run of 2026-10-12 compared the window start against 5 ms, the per-sample number: a unit
//          mismatch, corrected here; both numbers are reported for every candidate.)
//   vocal  every finishSfx reason EXCEPT the tone screen (a voiced human sound is harmonic by nature; the tone screen is an SFX rule and is
//          reported, not applied) + post verdict 'pass'. The words rule (hasWords on the calibrated local transcript) is what keeps a vocal
//          nonverbal; a take whose transcript holds any word fails.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { AUDIO_SRC, ROOT, ensureDir } from './lib/common.mjs';
import { SR, clipRuns, decodeF32, run } from './lib/audio.mjs';
import { FIGHTER_SLOTS, SPECIAL_BEATS } from './lib/slots.mjs';
import { postSfxCandidate } from './post.mjs';

export const CC0R_DIR = path.join(AUDIO_SRC, 'cc0r');
export const CC0R_INDEX = path.join(CC0R_DIR, 'index.json');
export const CC0R_GATE = path.join(CC0R_DIR, 'gate.json');
export const HIT_PEAK_MS = 5;
export const WINDOW_EARLY_MS = 50;
/** The special charge cue fires at its own time with no lead (src/audio/cues.ts `start`), and the scheduler drops a charge more than
 *  LATE_PLAY_MS.charge (60 ms, src/audio/clock.ts) late; the qa match logs the cue ~17 ms after its intended time. A charge whose sync point is
 *  past half that budget can be dropped at runtime (the pv13 match dropped syncMs 50 and 263): the gate rejects it. */
export const CHARGE_SYNC_MAX_MS = 30;
/** A PEAK-sync whoosh (strikeWhoosh, throwGrab, special/release) is started syncMs before its beat, and the beat is announced only a
 *  fighter-dependent time ahead; a swing-class cue whose peak cannot land 10 ms before contact is DROPPED (src/audio/clock.ts). The shortest lead
 *  each cue got in the pv13 CPU matches (3 matches, scratchpad pv13/observed-leads.txt): a replacement's peak sync must fit inside it, so it is
 *  placed on time for every observed beat. (Measured: the special release at sync 348 ms was dropped at a 296 ms lead.) */
export const OBSERVED_MIN_LEAD_MS = { 'shared/strikeWhoosh': 210, 'shared/throwGrab': 505, 'shared/special/release': 296 };
export const IMPACT_ROWS = ['shared/clash', 'shared/parry', 'shared/koFall'];

/** Every source pack: where it lives under --kenney / --oga, its page, author and the licence the page states (checked 2026-10-12). */
export const PACKS = {
  'impact-sounds': { base: 'kenney', dir: 'impact-sounds/Audio', name: 'Kenney Impact Sounds', url: 'https://kenney.nl/assets/impact-sounds', author: 'Kenney', license: 'CC0 1.0 (page + License.txt)' },
  'rpg-audio': { base: 'kenney', dir: 'rpg-audio/Audio', name: 'Kenney RPG Audio', url: 'https://kenney.nl/assets/rpg-audio', author: 'Kenney', license: 'CC0 1.0 (page + License.txt)' },
  'sci-fi-sounds': { base: 'kenney', dir: 'sci-fi-sounds/Audio', name: 'Kenney Sci-fi Sounds', url: 'https://kenney.nl/assets/sci-fi-sounds', author: 'Kenney', license: 'CC0 1.0 (page + License.txt)' },
  swoshes: { base: 'oga', dir: 'x/swoshes', name: 'OGA "Swish - bamboo stick weapon swhoshes"', url: 'https://opengameart.org/content/swish-bamboo-stick-weapon-swhoshes', author: 'qubodup', license: 'CC0 (page licence field)' },
  swishes: { base: 'oga', dir: 'x/swishes/swishes', name: 'OGA "Swishes Sound Pack"', url: 'https://opengameart.org/content/swishes-sound-pack', author: 'artisticdude', license: 'CC0 (page licence field)' },
  'wet-floor': { base: 'oga', dir: 'x/wet_towel_on_floor/wet_towel_on_floor', name: 'OGA "12 wet towel hitting/falling/punching floor sounds"', url: 'https://opengameart.org/content/12-wet-towel-hittingfallingpunching-floor-sounds', author: 'qubodup', license: 'CC0 (page licence field; the in-zip info.txt from 2009 also grants MIT/zlib/BSD)' },
  'wet-body': { base: 'oga', dir: 'x/wet_towel_on_body/wet_towel_on_body', name: 'OGA "40 wet towel club/pound/hit/attack sounds"', url: 'https://opengameart.org/content/40-wet-towel-clubpoundhitattack-sounds', author: 'qubodup', license: 'CC0 (page licence field)' },
  bfh: { base: 'oga', dir: 'x/sfx_breaking_and_falling', name: 'OGA "75 CC0 breaking/falling/hit sfx"', url: 'https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx', author: 'rubberduck', license: 'CC0 (page licence field)' },
  clangs: { base: 'oga', dir: 'x/clangs', name: 'OGA "Metal clang sounds"', url: 'https://opengameart.org/content/metal-clang-sounds', author: 'bart', license: 'CC0 (page licence field)' },
  thwack: { base: 'oga', dir: 'x/thwack-1.0/PCM', name: 'OGA "Thwack sounds"', url: 'https://opengameart.org/content/thwack-sounds', author: 'antumdeluge', license: 'CC0 (page licence field + LICENSE.txt: CC0 1.0 Universal)' },
  yell: { base: 'oga', dir: 'x/yelling_sounds/yelling sounds', name: 'OGA "Male Grunt/Yelling Sounds" (4 male voices)', url: 'https://opengameart.org/content/male-gruntyelling-sounds', author: 'HaelDB', license: 'CC0 (page lists OGA-BY 3.0 AND CC0: used under CC0)' },
  slight: { base: 'oga', dir: 'x/slightscreams', name: 'OGA "15 vocal male strain/hurt/pain/jump sounds"', url: 'https://opengameart.org/content/15-vocal-male-strainhurtpainjump-sounds', author: 'qubodup', license: 'CC0 (page licence field: CC0 starting 2024-08-30)' },
  pain: { base: 'oga', dir: 'x/painsounds', name: 'OGA "Pain sounds by emopreben"', url: 'https://opengameart.org/content/pain-sounds-by-emopreben', author: 'emopreben', license: 'CC0 (page licence field; page text: public domain)' },
  deathgrunts: { base: 'oga', dir: '.', name: 'OGA "Grunts: male death and pain"', url: 'https://opengameart.org/content/grunts-male-death-and-pain', author: 'thebardofblasphemy', license: 'CC0 (page licence field)' },
  fhurt: { base: 'oga', dir: '.', name: 'OGA "Female hurt grunts/groans" (AuraVoice)', url: 'https://opengameart.org/content/female-hurt-grunts-groans', author: 'nocturnalvanguard (AuraVoice)', license: 'CC0 (page licence field)' },
  fscream: { base: 'oga', dir: '.', name: 'OGA "Female scream 1"', url: 'https://opengameart.org/content/female-scream-1', author: 'nocturnalvanguard', license: 'CC0 (page licence field)' },
  fyell: { base: 'oga', dir: '.', name: 'OGA "Female exasperated yell"', url: 'https://opengameart.org/content/female-exasperated-yell', author: 'nocturnalvanguard', license: 'CC0 (page licence field)' },
  rpgvoice: { base: 'oga', dir: 'x/RPG_Voice_Starter_Pack/RPG Voice Starter Pack', name: 'OGA "Female RPG Voice Starter Pack"', url: 'https://opengameart.org/content/female-rpg-voice-starter-pack', author: 'Cici Fyre', license: 'CC0 (page licence field)' },
};

// ---- layer helpers ---------------------------------------------------------------------------------------------------------------------------
const IMP = (k, n) => `impact-sounds/impact${k}_00${n}.ogg`;
const CRUNCH = (n) => `sci-fi-sounds/explosionCrunch_00${n}.ogg`;
const LOWBOOM = (n) => `sci-fi-sounds/lowFrequency_explosion_00${n}.ogg`;
const SW = (n) => `swoshes/swosh-${String(n).padStart(2, '0')}.flac`;
const WF = (n) => `wet-floor/wet_towel_on_floor-${String(n).padStart(2, '0')}.flac`;
// the low booms carry a 330-400 Hz partial in their tail (round d: toneScreen 27-38 dB): only their sub weight is used, low-passed at 250 Hz
const SUB = 'lowpass=f=250:p=2,lowpass=f=250:p=2';
const trimFade = (s, fadeFrac = 0.6) => `atrim=0:${s},afade=t=out:st=${(s * (1 - fadeFrac)).toFixed(3)}:d=${(s * fadeFrac).toFixed(3)}`;
const pitch = (semis) => `asetrate=${Math.round(SR * Math.pow(2, semis / 12))},aresample=${SR}`;
/** A vocal take cut out of a longer recording: [start, end] seconds, 5 ms fade in, 60 ms fade out. */
const seg = (a, b) => `atrim=start=${a}:end=${b},asetpts=PTS-STARTPTS,afade=t=in:d=0.005,afade=t=out:st=${(b - a - 0.06).toFixed(3)}:d=0.06`;
const V = (src, label, extra = {}) => ({ label, layers: [{ src, db: 0, ...extra }] });

/** row -> recipes. A row is `<group>/<slotKey>` as the manifest names it (shared, male, female). */
export const RECIPES = {
  'shared/select': [
    { label: 'heavy wood knock (pitched down) + soft body tap', layers: [{ src: IMP('Wood_heavy', 0), db: 0, af: pitch(-3) }, { src: IMP('Soft_medium', 1), db: -6 }] },
    { label: 'heavy wood knock + soft medium tap', layers: [{ src: IMP('Wood_heavy', 2), db: 0, af: 'lowpass=f=3000' }, { src: IMP('Soft_medium', 3), db: -8 }] },
    { label: 'plank knock (low-passed, short)', layers: [{ src: IMP('Plank_medium', 1), db: 0, af: `lowpass=f=2600,${trimFade(0.35)}` }] },
    { label: 'soft heavy thump + wood knock', layers: [{ src: IMP('Soft_heavy', 2), db: 0, af: trimFade(0.3) }, { src: IMP('Wood_heavy', 3), db: -8 }] },
    { label: 'short swish into a wood knock', layers: [{ src: 'swishes/swish-3.wav', db: -6 }, { src: IMP('Wood_heavy', 1), db: 0, at: 60 }] },
    { label: 'thwack (soft) + soft medium tap', layers: [{ src: 'thwack/thwack-02.wav', db: -2, af: 'lowpass=f=3200' }, { src: IMP('Soft_medium', 3), db: -6 }] },
    // round 2 (the sine screen rejected every round-1 knock: the Kenney wood / soft layers are so dark that flatness 100 Hz-4 kHz < 0.01): a
    // textured layer (door, wet towel) carries the 100 Hz-4 kHz band
    { label: 'door knock (short, low-passed) + heavy wood', layers: [{ src: 'rpg-audio/doorClose_4.ogg', db: 0, attack: 3, af: `lowpass=f=2800,${trimFade(0.25)}` }, { src: IMP('Wood_heavy', 1), db: -6 }] },
    { label: 'wet towel tap (short) + heavy wood', layers: [{ src: WF(5), db: -2, attack: 2, af: `lowpass=f=3200,${trimFade(0.25)}` }, { src: IMP('Wood_heavy', 2), db: -6 }] },
  ],
  'shared/confirm': [
    { label: 'heavy punch + sub boom + plate', layers: [{ src: IMP('Punch_heavy', 1), db: 0, attack: 3 }, { src: LOWBOOM(1), db: -6, af: `${trimFade(0.4)},${SUB}` }, { src: IMP('Plate_heavy', 3), db: -10 }] },
    { label: 'soft heavy thump + wood knock + sub', layers: [{ src: IMP('Soft_heavy', 0), db: 0 }, { src: IMP('Wood_heavy', 0), db: -4 }, { src: LOWBOOM(1), db: -8, af: `${trimFade(0.4)},${SUB}` }] },
    { label: 'wood door thud (low-passed) + heavy punch', layers: [{ src: 'rpg-audio/doorClose_4.ogg', db: 0, attack: 3, af: `lowpass=f=2800,${trimFade(0.45)}` }, { src: IMP('Punch_heavy', 3), db: -3, attack: 3 }] },
    { label: 'thwack + soft heavy thump + sub', layers: [{ src: 'thwack/thwack-05.wav', db: -2, af: 'lowpass=f=3200' }, { src: IMP('Soft_heavy', 4), db: 0 }, { src: LOWBOOM(1), db: -8, af: `${trimFade(0.4)},${SUB}` }] },
    { label: 'wet towel on floor + heavy wood knock', layers: [{ src: WF(3), db: 0, af: 'lowpass=f=3200' }, { src: IMP('Wood_heavy', 4), db: -4 }] },
    { label: 'plank (low-passed) + heavy punch', layers: [{ src: IMP('Plank_medium', 2), db: -2, af: `lowpass=f=2600,${trimFade(0.45)}` }, { src: IMP('Punch_heavy', 0), db: -4, attack: 3 }] },
  ],
  'shared/strikeWhoosh': [
    { label: 'bamboo swoosh 3 (pitched down 2) + cloth', layers: [{ src: SW(3), db: 0, af: pitch(-2) }, { src: 'rpg-audio/cloth3.ogg', db: -10 }] },
    { label: 'bamboo swoosh 5 + swoosh 14 doubled', layers: [{ src: SW(5), db: 0 }, { src: SW(14), db: -6, at: 20 }] },
    { label: 'bamboo swoosh 20 (pitched down 3) + cloth', layers: [{ src: SW(20), db: 0, af: pitch(-3) }, { src: 'rpg-audio/cloth1.ogg', db: -12, af: 'lowpass=f=3000' }] },
    { label: 'bamboo swoosh 40', layers: [{ src: SW(40), db: 0 }] },
    { label: 'bamboo swoosh 34 (long)', layers: [{ src: SW(34), db: 0 }] },
    { label: 'bamboo swoosh 29 (pitched down 2)', layers: [{ src: SW(29), db: 0, af: pitch(-2) }] },
    { label: 'bamboo swoosh 43 + swish 7', layers: [{ src: SW(43), db: 0 }, { src: 'swishes/swish-7.wav', db: -6, at: 40 }] },
    { label: 'bamboo swoosh 13 (pitched down 3)', layers: [{ src: SW(13), db: 0, af: pitch(-3) }] },
  ],
  'shared/throwGrab': [
    { label: 'cloth grab + swish + leather', layers: [{ src: 'rpg-audio/cloth1.ogg', db: 0 }, { src: 'swishes/swish-4.wav', db: -4 }, { src: 'rpg-audio/dropLeather.ogg', db: -8, at: 120 }] },
    { label: 'cloth grab + bamboo swoosh 9', layers: [{ src: 'rpg-audio/cloth3.ogg', db: 0 }, { src: SW(9), db: -6 }] },
    { label: 'cloth grab + wet towel slap (low-passed)', layers: [{ src: 'rpg-audio/cloth2.ogg', db: 0 }, { src: 'wet-body/wet_towel_on_body-04.flac', db: -6, af: 'lowpass=f=3000' }] },
    { label: 'cloth grab + soft body tap at the peak', layers: [{ src: 'rpg-audio/cloth1.ogg', db: 0 }, { src: IMP('Soft_medium', 2), db: -4, at: 170 }] },
    { label: 'bamboo swoosh 12 + cloth', layers: [{ src: SW(12), db: -2 }, { src: 'rpg-audio/cloth3.ogg', db: -4 }] },
    { label: 'cloth + bamboo swoosh 25 + leather', layers: [{ src: 'rpg-audio/cloth4.ogg', db: -2, af: 'lowpass=f=3000' }, { src: SW(25), db: -2 }, { src: 'rpg-audio/dropLeather.ogg', db: -8, at: 90 }] },
  ],
  // parry: a first draft of 4 short knocks (metal + plate + tap) all failed post.mjs's loudness (6.9-9.5 LU short of -14 LUFS-M: too short to
  // carry level); replaced by these 4 with a body underneath (the cap of 4 candidates per marked row is kept)
  'shared/parry': [
    { label: 'soft heavy body + heavy metal knock + plate + sub', layers: [{ src: IMP('Soft_heavy', 1), db: 0 }, { src: IMP('Metal_heavy', 2), db: -2 }, { src: IMP('Plate_heavy', 1), db: -4 }, { src: LOWBOOM(1), db: -6, af: `${trimFade(0.35)},${SUB}` }] },
    { label: 'wet towel on floor + medium metal knock + crunch tail', layers: [{ src: WF(8), db: 0, af: 'lowpass=f=3200' }, { src: IMP('Metal_medium', 1), db: -2 }, { src: CRUNCH(0), db: -10, af: `${trimFade(0.3)},lowpass=f=3000` }] },
    { label: 'long heavy plate + heavy punch + sub', layers: [{ src: IMP('Plate_heavy', 4), db: 0 }, { src: IMP('Punch_heavy', 3), db: -2, attack: 1 }, { src: LOWBOOM(1), db: -6, af: `${trimFade(0.35)},${SUB}` }] },
    { label: 'soft heavy body + heavy plate 0 + crunch tail', layers: [{ src: IMP('Soft_heavy', 3), db: 0 }, { src: IMP('Plate_heavy', 0), db: -3 }, { src: CRUNCH(1), db: -10, af: `${trimFade(0.3)},lowpass=f=3000` }] },
    // draft 3 (draft 2: c0/c2 failed the sine screen, flatness < 0.01; c1 the post loudness; c3 the 50 ms transient): a textured front layer
    { label: 'door thud + heavy metal knock + wet towel', layers: [{ src: 'rpg-audio/doorClose_4.ogg', db: 0, attack: 2, af: `lowpass=f=2800,${trimFade(0.45)}` }, { src: IMP('Metal_heavy', 2), db: -3 }, { src: WF(3), db: -6, attack: 1, af: 'lowpass=f=3200' }] },
    { label: 'wet towel floor 10 + heavy metal 3 + long plate', layers: [{ src: WF(10), db: 0, attack: 1, af: 'lowpass=f=3200' }, { src: IMP('Metal_heavy', 3), db: -2 }, { src: IMP('Plate_heavy', 4), db: -4 }] },
    { label: 'leather drop + heavy metal 4 + plate + crunch', layers: [{ src: 'rpg-audio/dropLeather.ogg', db: 0, attack: 1 }, { src: IMP('Metal_heavy', 4), db: -2 }, { src: IMP('Plate_heavy', 2), db: -3 }, { src: CRUNCH(0), db: -8, attack: 1, af: `${trimFade(0.3)},lowpass=f=3000` }] },
    { label: 'heavy punch + long plate + crunch + medium metal', layers: [{ src: IMP('Punch_heavy', 2), db: 0, attack: 1 }, { src: IMP('Plate_heavy', 4), db: -3 }, { src: CRUNCH(0), db: -6, attack: 1, af: `${trimFade(0.3)},lowpass=f=3000` }, { src: IMP('Metal_medium', 0), db: -4 }] },
  ],
  'shared/clash': [
    { label: 'heavy metal 3 + plate + sub thump + crunch tail', layers: [{ src: IMP('Metal_heavy', 3), db: 0 }, { src: IMP('Plate_heavy', 0), db: -3 }, { src: LOWBOOM(1), db: -8, af: `${trimFade(0.35)},${SUB}` }, { src: CRUNCH(0), db: -10, af: `${trimFade(0.25)},lowpass=f=3200` }] },
    { label: 'heavy metal 4 + plate 4 + punch + sub', layers: [{ src: IMP('Metal_heavy', 4), db: 0 }, { src: IMP('Plate_heavy', 4), db: -4 }, { src: IMP('Punch_heavy', 0), db: -6, attack: 1 }, { src: LOWBOOM(1), db: -8, af: `${trimFade(0.35)},${SUB}` }] },
    { label: 'metal hit (bfh 04) + heavy metal 2 + sub', layers: [{ src: 'bfh/bfh1_metal_hit_04.ogg', db: 0, af: 'lowpass=f=3500' }, { src: IMP('Metal_heavy', 2), db: -3 }, { src: LOWBOOM(1), db: -8, af: `${trimFade(0.35)},${SUB}` }] },
    { label: 'metal clang 5 (short, low-passed) + punch', layers: [{ src: 'clangs/clang - Marker #5.wav', db: 0, af: `lowpass=f=3000,${trimFade(0.8)}` }, { src: IMP('Punch_heavy', 1), db: -4, attack: 1 }] },
    { label: 'medium metal 0 + heavy plate 2 + crunch tail + sub', layers: [{ src: IMP('Metal_medium', 0), db: 0 }, { src: IMP('Plate_heavy', 2), db: -3 }, { src: CRUNCH(1), db: -10, af: `${trimFade(0.3)},lowpass=f=3200` }, { src: LOWBOOM(1), db: -8, af: `${trimFade(0.35)},${SUB}` }] },
    { label: 'heavy metal 0 doubled + sub', layers: [{ src: IMP('Metal_heavy', 0), db: 0, af: 'lowpass=f=3500' }, { src: IMP('Metal_heavy', 3), db: -4, at: 15 }, { src: LOWBOOM(1), db: -8, af: `${trimFade(0.35)},${SUB}` }] },
    { label: 'metal clang 7 (short, low-passed) + plate + sub', layers: [{ src: 'clangs/clang - Marker #7.wav', db: 0, af: `lowpass=f=3000,${trimFade(0.7)}` }, { src: IMP('Plate_heavy', 1), db: -4 }, { src: LOWBOOM(1), db: -8, af: `${trimFade(0.35)},${SUB}` }] },
    { label: 'metal hit (bfh 02, low-passed) + heavy plate 3 + punch', layers: [{ src: 'bfh/bfh1_metal_hit_02.ogg', db: 0, af: 'lowpass=f=3000' }, { src: IMP('Plate_heavy', 3), db: -3 }, { src: IMP('Punch_heavy', 4), db: -6, attack: 1 }] },
    // round 2: louder crunch body (post loudness), the sub cut to its peak (the 50 ms transient)
    { label: 'heavy metal 3 + plate + crunch body + sub (front)', layers: [{ src: IMP('Metal_heavy', 3), db: 0 }, { src: IMP('Plate_heavy', 0), db: -3 }, { src: CRUNCH(1), db: -4, attack: 1, af: `${trimFade(0.4)},lowpass=f=3200` }, { src: LOWBOOM(1), db: -8, attack: 2, af: `${trimFade(0.35)},${SUB}` }] },
    { label: 'heavy metal 4 + plate 4 + crunch body + punch', layers: [{ src: IMP('Metal_heavy', 4), db: 0 }, { src: IMP('Plate_heavy', 4), db: -2 }, { src: CRUNCH(3), db: -5, attack: 1, af: `${trimFade(0.35)},lowpass=f=3200` }, { src: IMP('Punch_heavy', 0), db: -4, attack: 1 }] },
    { label: 'metal hit (bfh 04) + plate 2 + crunch + sub (front)', layers: [{ src: 'bfh/bfh1_metal_hit_04.ogg', db: 0, af: 'lowpass=f=3500' }, { src: IMP('Plate_heavy', 2), db: -2 }, { src: CRUNCH(0), db: -6, attack: 1, af: `${trimFade(0.3)},lowpass=f=3200` }, { src: LOWBOOM(1), db: -10, attack: 2, af: `${trimFade(0.35)},${SUB}` }] },
    { label: 'heavy metal 2 + metal clang 5 (short) + crunch + punch', layers: [{ src: IMP('Metal_heavy', 2), db: 0 }, { src: 'clangs/clang - Marker #5.wav', db: -6, attack: 1, af: `lowpass=f=3000,${trimFade(0.5)}` }, { src: CRUNCH(2), db: -6, attack: 2, af: `${trimFade(0.3)},lowpass=f=3200` }, { src: IMP('Punch_heavy', 1), db: -4, attack: 1 }] },
  ],
  'shared/special/charge': [
    { label: 'reversed crunch riser + reversed sub', layers: [{ src: CRUNCH(3), db: -3, rev: true, af: 'lowpass=f=2400,afade=t=in:d=0.6' }, { src: LOWBOOM(1), db: 0, rev: true, af: `afade=t=in:d=0.5,${SUB}` }] },
    { label: 'low space engine swell + reversed swoosh 28', layers: [{ src: 'sci-fi-sounds/spaceEngineLow_002.ogg', db: -2, af: 'atrim=0.6:1.8,asetpts=PTS-STARTPTS,afade=t=in:d=0.7,afade=t=out:st=1.0:d=0.2' }, { src: SW(28), db: -4, rev: true }] },
    { label: 'thruster swell (low-passed) + reversed sub', layers: [{ src: 'sci-fi-sounds/thrusterFire_003.ogg', db: -2, af: 'atrim=0.4:1.5,asetpts=PTS-STARTPTS,lowpass=f=2400,afade=t=in:d=0.8,afade=t=out:st=0.95:d=0.15' }, { src: LOWBOOM(1), db: 0, rev: true, af: `afade=t=in:d=0.5,${SUB}` }] },
    { label: 'reversed swoosh 31 + reversed crunch 4', layers: [{ src: SW(31), db: 0, rev: true }, { src: CRUNCH(4), db: -6, rev: true, af: 'atrim=end=1.2,lowpass=f=2400,afade=t=in:d=0.7' }] },
    { label: 'reversed crunch 0 + low space engine', layers: [{ src: CRUNCH(0), db: -2, rev: true, af: 'lowpass=f=2400,afade=t=in:d=0.4' }, { src: 'sci-fi-sounds/spaceEngineLow_004.ogg', db: -4, af: 'atrim=0.2:1.1,asetpts=PTS-STARTPTS,afade=t=in:d=0.6,afade=t=out:st=0.75:d=0.15' }] },
    { label: 'reversed swoosh 41 + reversed sub', layers: [{ src: SW(41), db: 0, rev: true, af: pitch(-2) }, { src: LOWBOOM(1), db: -2, rev: true, af: `afade=t=in:d=0.5,${SUB}` }] },
    { label: 'reversed crunch 1 riser + reversed sub', layers: [{ src: CRUNCH(1), db: -3, rev: true, af: 'lowpass=f=2400,afade=t=in:d=0.6' }, { src: LOWBOOM(1), db: 0, rev: true, af: `afade=t=in:d=0.5,${SUB}` }] },
    { label: 'reversed crunch 2 + reversed swoosh 31', layers: [{ src: CRUNCH(2), db: -3, rev: true, af: 'lowpass=f=2400,afade=t=in:d=0.6' }, { src: SW(31), db: -4, rev: true }, { src: LOWBOOM(1), db: -4, rev: true, af: `afade=t=in:d=0.5,${SUB}` }] },
    { label: 'reversed crunch 4 (cut) + reversed low boom', layers: [{ src: CRUNCH(4), db: -2, rev: true, af: 'atrim=end=1.2,lowpass=f=2400,afade=t=in:d=0.7' }, { src: LOWBOOM(0), db: -2, rev: true, af: `atrim=end=1.2,afade=t=in:d=0.6,${SUB}` }] },
    // round 3: the one CPU match showed every round-1/2 charge DROPPED at runtime (drop-stale): a riser that fades in from silence has its onset
    // (the project's -30 dBFS / peak-20 dB onset) 50-260 ms in, and the charge cue fires with no lookahead (late-play limit 60 ms). An ignition
    // layer at t = 0 puts the onset at the file start, as the old charge files had it (5-18 ms); the riser follows
    { label: 'ignition thump + reversed crunch 1 riser + reversed sub', layers: [{ src: IMP('Soft_heavy', 1), db: -6, af: 'lowpass=f=2400' }, { src: CRUNCH(1), db: -3, rev: true, af: 'lowpass=f=2400,afade=t=in:d=0.6' }, { src: LOWBOOM(1), db: 0, rev: true, af: `afade=t=in:d=0.5,${SUB}` }] },
    { label: 'ignition swoosh + reversed crunch 2 + reversed swoosh 31', layers: [{ src: SW(9), db: -4 }, { src: CRUNCH(2), db: -3, rev: true, af: 'lowpass=f=2400,afade=t=in:d=0.6' }, { src: SW(31), db: -4, rev: true }, { src: LOWBOOM(1), db: -4, rev: true, af: `afade=t=in:d=0.5,${SUB}` }] },
    { label: 'ignition leather + reversed crunch 0 riser + reversed sub', layers: [{ src: 'rpg-audio/dropLeather.ogg', db: -6, attack: 1, af: 'lowpass=f=2800' }, { src: CRUNCH(0), db: -2, rev: true, af: 'lowpass=f=2400,afade=t=in:d=0.4' }, { src: LOWBOOM(1), db: -2, rev: true, af: `afade=t=in:d=0.5,${SUB}` }] },
  ],
  'shared/special/release': [
    { label: 'bamboo swoosh 35 + crunch + sub at the peak', layers: [{ src: SW(35), db: 0 }, { src: CRUNCH(1), db: -8, at: 585, af: `${trimFade(0.4)},lowpass=f=2600` }, { src: LOWBOOM(1), db: -4, at: 585, af: `${trimFade(0.5)},${SUB}` }] },
    // c1 / c2 rebuilt in place 2026-10-12 (first versions: swoosh 38 + sub, failed the sine screen; swoosh 41 + crunch, failed words + tone): the
    // match showed a release peak at 348 ms dropped at a 296 ms lead, so these peak early (~170 / ~235 ms)
    { label: 'bamboo swoosh 40 + crunch 2 + sub at the peak (early peak)', layers: [{ src: SW(40), db: 0 }, { src: CRUNCH(2), db: -6, at: 170, af: `${trimFade(0.4)},lowpass=f=2600` }, { src: LOWBOOM(1), db: -8, at: 170, attack: 2, af: `${trimFade(0.5)},${SUB}` }] },
    { label: 'bamboo swoosh 24 + crunch 3 + sub at the peak (early peak)', layers: [{ src: SW(24), db: 0 }, { src: CRUNCH(3), db: -6, at: 235, af: `${trimFade(0.4)},lowpass=f=2600` }, { src: LOWBOOM(1), db: -8, at: 235, attack: 2, af: `${trimFade(0.5)},${SUB}` }] },
    { label: 'bamboo swoosh 30 + heavy punch + sub at the peak', layers: [{ src: SW(30), db: 0 }, { src: IMP('Punch_heavy', 4), db: -6, at: 330, attack: 2 }, { src: LOWBOOM(1), db: -6, at: 330, af: `${trimFade(0.5)},${SUB}` }] },
    { label: 'bamboo swoosh 24 (pitched down 2) + sub', layers: [{ src: SW(24), db: 0, af: pitch(-2) }, { src: LOWBOOM(1), db: -6, at: 260, af: `${trimFade(0.5)},${SUB}` }] },
    { label: 'bamboo swoosh 35 + crunch 3 + sub (front) at the peak', layers: [{ src: SW(35), db: 0 }, { src: CRUNCH(3), db: -6, at: 585, af: `${trimFade(0.5)},lowpass=f=2600` }, { src: LOWBOOM(1), db: -6, at: 585, attack: 2, af: `${trimFade(0.5)},${SUB}` }] },
    { label: 'bamboo swoosh 38 + crunch 1 at the peak', layers: [{ src: SW(38), db: 0 }, { src: CRUNCH(1), db: -6, at: 555, af: `${trimFade(0.4)},lowpass=f=2600` }] },
    { label: 'bamboo swoosh 30 + crunch 2 + sub at the peak', layers: [{ src: SW(30), db: 0 }, { src: CRUNCH(2), db: -6, at: 330, af: `${trimFade(0.4)},lowpass=f=2600` }, { src: LOWBOOM(1), db: -8, at: 330, attack: 2, af: `${trimFade(0.5)},${SUB}` }] },
  ],
  'shared/koFall': [
    { label: 'soft heavy body drop + sub boom + leather + bounce', layers: [{ src: IMP('Soft_heavy', 0), db: 0 }, { src: LOWBOOM(0), db: -2, af: `${trimFade(1.2)},${SUB}` }, { src: 'rpg-audio/dropLeather.ogg', db: -6, attack: 2 }, { src: WF(3), db: -8, at: 180, af: 'lowpass=f=3000' }] },
    { label: 'wet towel floor drop 7 + heavy punch + sub', layers: [{ src: WF(7), db: 0, af: 'lowpass=f=3200' }, { src: IMP('Punch_heavy', 2), db: -4, attack: 1 }, { src: LOWBOOM(0), db: -3, af: `${trimFade(1.2)},${SUB}` }] },
    { label: 'soft heavy drop + second bounce + sub', layers: [{ src: IMP('Soft_heavy', 3), db: 0 }, { src: IMP('Soft_heavy', 1), db: -8, at: 160 }, { src: LOWBOOM(0), db: -3, af: `${trimFade(1.2)},${SUB}` }] },
    { label: 'wet towel floor drop 10 + crunch rumble + sub', layers: [{ src: WF(10), db: 0, af: 'lowpass=f=3200' }, { src: CRUNCH(4), db: -10, af: `${trimFade(1.0)},lowpass=f=2000` }, { src: LOWBOOM(0), db: -3, af: `${trimFade(1.2)},${SUB}` }] },
    { label: 'plank (low-passed) + soft heavy drop + sub', layers: [{ src: IMP('Plank_medium', 0), db: -4, af: 'lowpass=f=2400' }, { src: IMP('Soft_heavy', 2), db: 0 }, { src: LOWBOOM(0), db: -3, af: `${trimFade(1.2)},${SUB}` }] },
    { label: 'wet towel floor drop 5 + soft heavy + low boom', layers: [{ src: WF(5), db: 0, af: 'lowpass=f=3200' }, { src: IMP('Soft_heavy', 4), db: -3 }, { src: LOWBOOM(0), db: -2, af: `${trimFade(1.2)},${SUB}` }] },
    // round 2: the boom cut to its own peak (round 1 swelled to its peak at ~205 ms, failing the 50 ms transient), a crunch rumble for texture
    { label: 'wet towel drop 3 + soft heavy + crunch rumble + boom (front) + leather', layers: [{ src: WF(3), db: 0, attack: 1, af: 'lowpass=f=3200' }, { src: IMP('Soft_heavy', 0), db: -2 }, { src: CRUNCH(4), db: -8, attack: 1, af: `${trimFade(1.0)},lowpass=f=2000` }, { src: LOWBOOM(1), db: -4, attack: 2, af: `${trimFade(0.9)},${SUB}` }, { src: 'rpg-audio/dropLeather.ogg', db: -6, attack: 1 }] },
    { label: 'wet towel drop 10 + heavy punch + crunch + boom (front)', layers: [{ src: WF(10), db: 0, attack: 1, af: 'lowpass=f=3200' }, { src: IMP('Punch_heavy', 2), db: -3, attack: 1 }, { src: CRUNCH(1), db: -8, attack: 1, af: `${trimFade(0.8)},lowpass=f=2200` }, { src: LOWBOOM(1), db: -4, attack: 2, af: `${trimFade(0.9)},${SUB}` }] },
    { label: 'leather drop + wet towel 7 + crunch + boom (front)', layers: [{ src: 'rpg-audio/dropLeather.ogg', db: 0, attack: 1 }, { src: WF(7), db: -2, attack: 1, af: 'lowpass=f=3200' }, { src: CRUNCH(3), db: -8, attack: 1, af: `${trimFade(0.9)},lowpass=f=2200` }, { src: LOWBOOM(1), db: -5, attack: 2, af: `${trimFade(0.9)},${SUB}` }] },
    { label: 'soft heavy 3 + wet towel 5 + crunch + low boom (front)', layers: [{ src: IMP('Soft_heavy', 3), db: 0 }, { src: WF(5), db: -2, attack: 1, af: 'lowpass=f=3200' }, { src: CRUNCH(0), db: -8, attack: 1, af: `${trimFade(0.7)},lowpass=f=2200` }, { src: LOWBOOM(0), db: -5, attack: 2, af: `${trimFade(1.0)},${SUB}` }] },
    { label: 'wet towel drop 12 + heavy punch + crunch rumble + boom (front)', layers: [{ src: WF(12), db: 0, attack: 1, af: 'lowpass=f=3200' }, { src: IMP('Punch_heavy', 0), db: -4, attack: 1 }, { src: CRUNCH(4), db: -10, attack: 1, af: `${trimFade(1.0)},lowpass=f=2000` }, { src: LOWBOOM(1), db: -5, attack: 2, af: `${trimFade(0.9)},${SUB}` }] },
    { label: 'wet towel drop 1 + soft heavy 4 + crunch + low boom (front)', layers: [{ src: WF(1), db: 0, attack: 1, af: 'lowpass=f=3200' }, { src: IMP('Soft_heavy', 4), db: -3 }, { src: CRUNCH(2), db: -8, attack: 1, af: `${trimFade(0.8)},lowpass=f=2200` }, { src: LOWBOOM(0), db: -4, attack: 2, af: `${trimFade(1.0)},${SUB}` }] },
  ],
  // ---- vocals: real human nonverbal takes, one take per candidate (trimmed / faded only; no pitch change, so the voice stays the actor's)
  'male/exert': [
    V('yell/3grunt1.wav', 'HaelDB voice 3: grunt 1'),
    V('yell/3grunt3.wav', 'HaelDB voice 3: grunt 3'),
    V('yell/3grunt5.wav', 'HaelDB voice 3: grunt 5'),
    V('yell/3grunt6.wav', 'HaelDB voice 3: grunt 6'),
    V('slight/slightscream-11.flac', 'qubodup strain 11'),
    V('slight/slightscream-14.flac', 'qubodup strain 14'),
    V('slight/slightscream-01.flac', 'qubodup strain 01'),
    V('yell/yell7.wav', 'HaelDB voice 1: yell 7 (short)'),
    V('yell/yell12.wav', 'HaelDB voice 1: yell 12 (short)'),
    V('slight/slightscream-08.flac', 'qubodup strain 08'),
  ],
  'male/hurtVocal': [
    V('pain/Painsounds v2 - Track 1 - Arrrch.ogg', 'emopreben pain 1 "arrrch"'),
    V('pain/Painsounds v2 - Track 3 - Huuurh.ogg', 'emopreben pain 3 "huuurh"'),
    V('pain/Painsounds v2 - Track 5 - Urggh.ogg', 'emopreben pain 5 "urggh"'),
    V('pain/Painsounds v2 - Track 6 - hyyrdhh.ogg', 'emopreben pain 6 "hyyrdhh"'),
    V('pain/Painsounds v2 - Track 4 - Arrggh .ogg', 'emopreben pain 4 "arrggh"'),
    V('slight/slightscream-03.flac', 'qubodup hurt 03'),
    V('slight/slightscream-15.flac', 'qubodup hurt 15'),
    V('deathgrunts/death_pain_grunts.wav', 'bard: pain grunt at 6.94 s', { af: seg(6.9, 7.42) }),
    V('deathgrunts/death_pain_grunts.wav', 'bard: pain grunt at 8.36 s', { af: seg(8.32, 9.22) }),
    V('deathgrunts/death_pain_grunts.wav', 'bard: pain grunt at 27.58 s', { af: seg(27.54, 28.53) }),
  ],
  'male/koVocal': [
    V('deathgrunts/death_pain_grunts.wav', 'bard: death grunt at 0.5 s', { af: seg(0.46, 1.95) }),
    V('deathgrunts/death_pain_grunts.wav', 'bard: death grunt at 14.46 s', { af: seg(14.42, 16.15) }),
    V('deathgrunts/death_pain_grunts.wav', 'bard: death grunt at 20.35 s', { af: seg(20.31, 21.96) }),
    V('deathgrunts/death_pain_grunts.wav', 'bard: death grunt at 33.54 s', { af: seg(33.5, 34.87) }),
    V('deathgrunts/death_pain_grunts.wav', 'bard: death grunt at 35.97 s', { af: seg(35.93, 37.38) }),
    V('deathgrunts/death_pain_grunts.wav', 'bard: death grunt at 47.37 s', { af: seg(47.33, 49.12) }),
    V('yell/3yell2.wav', 'HaelDB voice 3: yell 2 (long)'),
    V('yell/3yell6.wav', 'HaelDB voice 3: yell 6 (long)'),
    V('yell/yell4.wav', 'HaelDB voice 1: yell 4 (long)'),
    V('yell/3yell9.wav', 'HaelDB voice 3: yell 9 (long)'),
  ],
  'female/exert': [
    V('rpgvoice/Type 1/attack1.wav', 'Cici Fyre voice 1: attack 1'),
    V('rpgvoice/Type 1/attack3.wav', 'Cici Fyre voice 1: attack 3'),
    V('rpgvoice/Type 2/attack2.wav', 'Cici Fyre voice 2: attack 2'),
    V('rpgvoice/Type 3/attack1.wav', 'Cici Fyre voice 3: attack 1'),
    V('rpgvoice/Type 3/attack2.wav', 'Cici Fyre voice 3: attack 2'),
    V('rpgvoice/Type 1/attack2.wav', 'Cici Fyre voice 1: attack 2'),
    V('fhurt/female_hurt_grunts_groans_1.ogg', 'AuraVoice: grunt at 3.72 s', { af: seg(3.68, 4.2) }),
    V('fhurt/female_hurt_grunts_groans_1.ogg', 'AuraVoice: grunt at 2.10 s', { af: seg(2.06, 2.78) }),
  ],
  'female/hurtVocal': [
    V('fhurt/female_hurt_grunts_groans_1.ogg', 'AuraVoice: hurt at 0.35 s', { af: seg(0.31, 1.2) }),
    V('fhurt/female_hurt_grunts_groans_1.ogg', 'AuraVoice: hurt at 7.34 s', { af: seg(7.3, 8.16) }),
    V('fhurt/female_hurt_grunts_groans_1.ogg', 'AuraVoice: hurt at 9.39 s', { af: seg(9.35, 10.38) }),
    V('fhurt/female_hurt_grunts_groans_1.ogg', 'AuraVoice: hurt at 11.70 s', { af: seg(11.66, 12.64) }),
    V('rpgvoice/Type 2/damaged3.wav', 'Cici Fyre voice 2: damaged 3'),
    V('rpgvoice/Type 1/damaged1.wav', 'Cici Fyre voice 1: damaged 1'),
    V('rpgvoice/Type 3/damaged1.wav', 'Cici Fyre voice 3: damaged 1'),
    V('rpgvoice/Type 2/damaged2.wav', 'Cici Fyre voice 2: damaged 2'),
  ],
  'female/koVocal': [
    V('fscream/female_scream_1.ogg', 'nocturnalvanguard: female scream 1'),
    V('fyell/female_exasperated_yell.ogg', 'nocturnalvanguard: female exasperated yell'),
    V('fhurt/female_hurt_grunts_groans_1.ogg', 'AuraVoice: groan at 4.92 s', { af: seg(4.88, 6.17) }),
    V('fhurt/female_hurt_grunts_groans_1.ogg', 'AuraVoice: groan at 9.39 s (long)', { af: seg(9.35, 10.38) }),
    V('fhurt/female_hurt_grunts_groans_1.ogg', 'AuraVoice: groan at 0.35 s (long)', { af: seg(0.31, 1.2) }),
  ],
};

export const VOCAL_GROUPS = ['male', 'female'];
export const isVocal = (row) => VOCAL_GROUPS.includes(row.split('/')[0]);

/** The slot facts (class, maxMs, sync) of a row, from lib/slots.mjs (the same table post.mjs judged the shipped files by). */
export function slotDefOf(row) {
  const key = row.split('/').slice(1).join('/');
  if (key.startsWith('special/')) return SPECIAL_BEATS.find((s) => s.slot === key.split('/')[1]);
  return FIGHTER_SLOTS.find((s) => s.slot === key);
}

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

function resolveSrc(src, roots) {
  const i = src.indexOf('/');
  const pack = PACKS[src.slice(0, i)];
  if (!pack) throw new Error(`unknown pack in ${src}`);
  const file = path.join(roots[pack.base], pack.dir, src.slice(i + 1));
  if (!fs.existsSync(file)) throw new Error(`missing source file ${file}`);
  return { file, pack };
}

/** ms of the loudest sample of a file (for `attack`). */
function argmaxMs(file) {
  const x = decodeF32(file, { channels: 1 }).channels[0];
  let k = 0;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > Math.abs(x[k])) k = i;
  return (k / SR) * 1000;
}

/** Flat-top runs of an INGREDIENT at its own sample rate (the gate sees only the bake, so a clipped source is measured here and recorded). */
function sourceClipRuns(file) {
  const r = run(['-hide_banner', '-nostats', '-v', 'error', '-i', file, '-ac', '1', '-f', 'f32le', '-']);
  const b = r.stdout;
  const x = new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4));
  return clipRuns([x]);
}

/** Bake one recipe into a mono 48 kHz float WAV, the mix brought to a -1 dBFS sample peak (post.mjs then sets the class level). */
function bake(r, roots, out) {
  const args = ['-hide_banner', '-nostats', '-v', 'error', '-y'];
  const chains = [];
  r.layers.forEach((l, i) => {
    const { file } = resolveSrc(l.src, roots);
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
  must(run([...args, '-filter_complex', `${chains.join(';')};${mix}`, '-map', '[m]', '-c:a', 'pcm_f32le', '-ar', String(SR), '-ac', '1', tmp]), `bake ${r.label}`);
  const x = decodeF32(tmp, { channels: 1 }).channels[0];
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  const g = peak > 0 ? -1 - 20 * Math.log10(peak) : 0;
  must(run(['-hide_banner', '-nostats', '-v', 'error', '-y', '-i', tmp, '-af', `volume=${g.toFixed(3)}dB`, '-c:a', 'pcm_f32le', out]), 'peak -1 dBFS');
  fs.rmSync(tmp, { force: true });
}

function build(roots, only) {
  // --only <row>[,<row>]: rebuild just those rows and merge them into the existing index (every other row's candidates stay as they are)
  const rows = typeof only === 'string' ? only.split(',') : null;
  const index = rows && fs.existsSync(CC0R_INDEX) ? JSON.parse(fs.readFileSync(CC0R_INDEX, 'utf8')).filter((x) => !rows.includes(x.c.row)) : [];
  for (const [row, recipes] of Object.entries(RECIPES)) {
    if (rows && !rows.includes(row)) continue;
    const slot = slotDefOf(row);
    if (!slot) throw new Error(`${row}: no slot facts in lib/slots.mjs`);
    const slotId = `pv13/${row}`;
    recipes.forEach((r, cand) => {
      const dir = path.join(CC0R_DIR, 'raw', row.replace(/\//g, '_'));
      ensureDir(dir);
      const rawFile = path.join(dir, `c${cand}.r0.wav`);
      bake(r, roots, rawFile);
      const sources = [...new Set(r.layers.map((l) => l.src))].map((s) => {
        const { file, pack } = resolveSrc(s, roots);
        return { pack: pack.name, packUrl: pack.url, author: pack.author, file: s.slice(s.indexOf('/') + 1), license: pack.license, sourceClipRuns: sourceClipRuns(file) };
      });
      const c = { kind: 'candidate', source: 'cc0', assetId: slotId, slotId, row, slot: slot.slot, cand, round: 0, category: isVocal(row) ? 'voice' : 'sfx', model: 'cc0-recorded', requestId: null, prompt: `CC0 bake · alt: CC0 ${r.label}`, label: r.label, layers: r.layers, sources, rawFile: rel(rawFile), rawSha256: sha256(rawFile) };
      const res = postSfxCandidate(c, slot, { outRoot: path.join(CC0R_DIR, 'post') });
      index.push({ c, p: { kind: 'post', verdict: res.verdict, rejectReason: res.rejectReason, post: res.post } });
      console.log(`${row} c${cand} ${r.label}: post ${res.verdict}${res.rejectReason ? ` (${res.rejectReason})` : ''}`);
    });
  }
  ensureDir(CC0R_DIR);
  fs.writeFileSync(CC0R_INDEX, JSON.stringify(index, null, 1));
  console.log(`wrote ${rel(CC0R_INDEX)} (${index.length} candidates)`);
}

async function gate() {
  process.env.HYPE_IMPORT = '1';
  const { finishSfx, SINE_FLAT_MIN, SINE_PROM_MAX } = await import('./hype.mjs');
  const index = JSON.parse(fs.readFileSync(CC0R_INDEX, 'utf8'));
  const tf = path.join(AUDIO_SRC, 'transcripts.json');
  const transcripts = fs.existsSync(tf) ? JSON.parse(fs.readFileSync(tf, 'utf8')) : {};
  const out = [];
  for (const x of index) {
    const row = x.c.row;
    const def = slotDefOf(row);
    const tr = transcripts[`${x.c.slotId}#${x.c.round}#${x.c.cand}`];
    // the finish dir is /audio-src/hype/pv13-<row>/ (no hype slot carries this name, so no hype-only rule keys on it)
    const r = finishSfx(x, { slot: `pv13-${row.replace(/\//g, '-')}`, maxMs: def.maxMs }, tr && tr.engine ? tr : null);
    const vocal = isVocal(row);
    const reasons = r.reasons.filter((s) => !(vocal && s === 'tone/whistle'));
    if (x.p.verdict !== 'pass') reasons.push(`post verdict ${x.p.verdict}: ${x.p.rejectReason}`);
    if (!vocal && (r.flatness < SINE_FLAT_MIN || r.lowPromDb > SINE_PROM_MAX)) reasons.push(`sine tone: flatness ${r.flatness} (min ${SINE_FLAT_MIN}), ${r.lowPeakHz} Hz partial ${r.lowPromDb} dB (max ${SINE_PROM_MAX})`);
    if (IMPACT_ROWS.includes(row) && r.peakMs > HIT_PEAK_MS) reasons.push(`transient peak ${r.peakMs} ms > ${HIT_PEAK_MS} ms`);
    if (IMPACT_ROWS.includes(row) && r.peakAtMs >= WINDOW_EARLY_MS) reasons.push(`transient: loudest 50 ms window starts at ${r.peakAtMs} ms (must start before ${WINDOW_EARLY_MS} ms)`);
    // the sync point the scheduler aligns: onset slots = the onset of the finished file; peak slots = post's peak minus the start cut
    const syncMs = def.sync === 'peak' ? Number(Math.max(0, x.p.post.syncMs - r.startCutMs).toFixed(2)) : r.syncMs;
    if (def.sync === 'peak' && OBSERVED_MIN_LEAD_MS[row] !== undefined && syncMs > OBSERVED_MIN_LEAD_MS[row]) reasons.push(`peak sync ${syncMs} ms > ${OBSERVED_MIN_LEAD_MS[row]} ms (the shortest lead this beat got in the pv13 matches): it would be dropped`);
    if (row === 'shared/special/charge' && syncMs > CHARGE_SYNC_MAX_MS) reasons.push(`charge sync ${syncMs} ms > ${CHARGE_SYNC_MAX_MS} ms: the scheduler would drop it (no lead, 60 ms late-play limit)`);
    out.push({ row, cand: x.c.cand, label: x.c.label, sources: x.c.sources, vocal, transcript: r.transcript, transcriptEngine: tr?.engine ?? null, pass: reasons.length === 0, reasons, toneScreenVocalOnly: vocal ? r.tone : undefined, syncMs, syncKind: def.sync, durMs: r.durMs, rawHfPct: r.rawHfPct, hfPct: r.hfPct, lowMidPct: r.lowMidPct, peakMs: r.peakMs, peakAtMs: r.peakAtMs, onsetMs: r.onsetMs, flatness: r.flatness, lowPeakHz: r.lowPeakHz, lowPromDb: r.lowPromDb, lufsMMax: r.lufsMMax, truePeakDb: r.truePeakDb, postVerdict: x.p.verdict, files: r.files, outSha256: r.outSha256 });
  }
  fs.writeFileSync(CC0R_GATE, JSON.stringify(out, null, 1));
  const rows = [...new Set(out.map((r) => r.row))];
  for (const row of rows) {
    const list = out.filter((r) => r.row === row);
    console.log(`${row.padEnd(26)} ${list.filter((r) => r.pass).length}/${list.length} pass`);
    for (const r of list) console.log(`   c${r.cand} ${r.pass ? 'PASS' : 'FAIL'} "${r.transcript ?? ''}" rawHF ${r.rawHfPct}% HF ${r.hfPct}% flat ${r.flatness} prom ${r.lowPromDb}@${r.lowPeakHz} pk ${r.peakMs}ms win50 ${r.peakAtMs}ms dur ${r.durMs} M ${r.lufsMMax} :: ${r.label}${r.pass ? '' : ` :: ${r.reasons.join('; ')}`}`);
  }
  console.log(`wrote ${rel(CC0R_GATE)}`);
}

async function main() {
  if (flag('gate', false) === true) return gate();
  const kenney = flag('kenney');
  const oga = flag('oga');
  if (typeof kenney !== 'string' || typeof oga !== 'string') throw new Error('usage: replace-cc0.mjs --kenney <dir> --oga <dir> | --gate');
  build({ kenney, oga }, flag('only', null));
}

if (process.env.CC0R_IMPORT !== '1') {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
