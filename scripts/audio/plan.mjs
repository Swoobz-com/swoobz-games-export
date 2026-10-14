// WI-10 DRY RUN. No network, no spend. Reads FIGHTERS + clipVariants from src/characters and writes /audio-src/plan.json,
// marking every asset batch 'pilot' | 'rest'. Then checks the counts against AUDIO-SPEC r3.1 F and exits NON-ZERO if any
// of them is off (a plan that cannot fail is not a plan).
//
//   npx vite-node scripts/audio/plan.mjs
import fs from 'node:fs';
import path from 'node:path';
import { FIGHTERS } from '../../src/characters/index.ts';
import { clipVariants } from '../../src/characters/types.ts';
import { AUDIO_SRC, PLAN, ROOT, ensureDir } from './lib/common.mjs';
import {
  AMBIENCE_CUES,
  AMBIENCE_REQUEST_S,
  FIGHTER_SLOTS,
  GLOBAL_SLOTS,
  MUSIC_CUES,
  MUSIC_REQUEST_S,
  PILOT_AMBIENCE,
  PILOT_FIGHTERS,
  PILOT_MUSIC,
  SPECIAL_BEATS,
  UNIVERSAL_SLOTS,
  WARM_SLOTS,
  FINISH_LINES,
  HYPE_SLOTS,
  HYPE_LINE_MAX_MS,
  VOICE_LINES,
  VOICE_TAKES,
} from './lib/slots.mjs';

const slots = []; // one record per candidate POOL (slot): the unit gen.mjs generates for
const assets = []; // one record per shipped asset (variant)

function addSlot(s) {
  const candidatesRound0 = s.candidatesRound0 ?? s.variants + 1;
  slots.push({ ...s, candidatesRound0 });
  for (let i = 1; i <= s.variants; i++) {
    assets.push({
      assetId: s.kind === 'sfx' ? `${s.slotId}/${i}` : s.slotId,
      slotId: s.slotId,
      category: s.category,
      batch: s.batch,
      kind: s.kind,
      fighterId: s.fighterId,
      arenaId: s.arenaId,
      slot: s.slot,
      variant: i,
      specialUrl: s.specialUrl,
      conditional: s.conditional === true,
    });
  }
}

const ids = Object.keys(FIGHTERS);
for (const fid of ids) {
  const def = FIGHTERS[fid];
  const batch = PILOT_FIGHTERS.includes(fid) ? 'pilot' : 'rest';
  for (const d of FIGHTER_SLOTS) {
    addSlot({ slotId: `${fid}/${d.slot}`, kind: 'sfx', category: 'fighter', batch, fighterId: fid, slot: d.slot, cls: d.cls, variants: d.variants, durS: d.durS, maxMs: d.maxMs, sync: d.sync, conditional: d.conditional });
  }
  // registered special takes ONLY (clipVariants), keyed by the registered clip url
  clipVariants(def, 'special').forEach((clip) => {
    const take = path.basename(clip.url, path.extname(clip.url)); // special | special-b | special-c
    for (const b of SPECIAL_BEATS) {
      addSlot({ slotId: `${fid}/${take}/${b.slot}`, kind: 'sfx', category: 'fighter', batch, fighterId: fid, slot: `special:${b.slot}`, specialUrl: clip.url, cls: b.cls, variants: b.variants, durS: b.durS, maxMs: b.maxMs, sync: b.sync });
    }
  });
}
for (const d of GLOBAL_SLOTS) {
  addSlot({ slotId: `global/${d.slot}`, kind: 'sfx', category: 'global', batch: 'pilot', slot: d.slot, cls: d.cls, variants: d.variants, durS: d.durS, maxMs: d.maxMs, sync: d.sync });
}
for (const c of VOICE_LINES) {
  addSlot({ slotId: `voice/${c}`, kind: 'voice', category: 'announcer', batch: 'pilot', slot: c, cls: 'announcer', variants: 1, candidatesRound0: VOICE_TAKES, maxMs: 1200, sync: 'onset' });
}
for (const c of MUSIC_CUES) {
  addSlot({ slotId: `music/${c}`, kind: 'music', category: 'music', batch: PILOT_MUSIC.includes(c) ? 'pilot' : 'rest', slot: c, cls: 'music', variants: 1, candidatesRound0: 2, durS: MUSIC_REQUEST_S, arenaId: c.startsWith('arena-') ? c.slice(6) : undefined });
}
for (const c of AMBIENCE_CUES) {
  addSlot({ slotId: `ambience/${c}`, kind: 'ambience', category: 'ambience', batch: PILOT_AMBIENCE.includes(c) ? 'pilot' : 'rest', slot: c, cls: 'ambience', variants: 1, candidatesRound0: 2, durS: AMBIENCE_REQUEST_S, arenaId: c.startsWith('arena-') ? c.slice(6) : undefined });
}

// ---- counts ----
const count = (arr, f) => arr.filter(f).length;
const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
const perFighter = Object.fromEntries(ids.map((f) => [f, count(assets, (a) => a.fighterId === f)]));
const specialTakes = {};
for (const fid of ids) specialTakes[fid] = clipVariants(FIGHTERS[fid], 'special').length;
const counts = {
  assetsTotal: assets.length,
  assetsPilot: count(assets, (a) => a.batch === 'pilot'),
  fighterAssets: count(assets, (a) => a.category === 'fighter'),
  fighterAssetsPilot: count(assets, (a) => a.category === 'fighter' && a.batch === 'pilot'),
  perFighter,
  specialTakes,
  specialTakesTotal: Object.values(specialTakes).reduce((a, b) => a + b, 0),
  globals: count(assets, (a) => a.category === 'global'),
  voice: count(assets, (a) => a.category === 'announcer'),
  music: count(assets, (a) => a.category === 'music'),
  musicPilot: count(assets, (a) => a.category === 'music' && a.batch === 'pilot'),
  ambience: count(assets, (a) => a.category === 'ambience'),
  ambiencePilot: count(assets, (a) => a.category === 'ambience' && a.batch === 'pilot'),
  round0: {
    fighterPilot: sum(slots.filter((s) => s.category === 'fighter' && s.batch === 'pilot'), (s) => s.candidatesRound0),
    fighterRest: sum(slots.filter((s) => s.category === 'fighter' && s.batch === 'rest'), (s) => s.candidatesRound0),
    global: sum(slots.filter((s) => s.category === 'global'), (s) => s.candidatesRound0),
    musicPilot: sum(slots.filter((s) => s.category === 'music' && s.batch === 'pilot'), (s) => s.candidatesRound0),
    musicAll: sum(slots.filter((s) => s.category === 'music'), (s) => s.candidatesRound0),
    ambiencePilot: sum(slots.filter((s) => s.category === 'ambience' && s.batch === 'pilot'), (s) => s.candidatesRound0),
    ambienceAll: sum(slots.filter((s) => s.category === 'ambience'), (s) => s.candidatesRound0),
    announcer: sum(slots.filter((s) => s.category === 'announcer'), (s) => s.candidatesRound0),
  },
};

// ---- the checks (spec F "Counts" + allocation table) ----
const failures = [];
const expect = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? '[ ok ]' : '[FAIL]'} ${name}: ${JSON.stringify(got)}${ok ? '' : `  (want ${JSON.stringify(want)})`}`);
  if (!ok) failures.push(name);
};
expect('registered special takes (manifests)', counts.specialTakesTotal, 26);
expect('special takes per fighter', specialTakes, { 'gargoyle-spear': 3, 'lich-scythe': 3, 'oni-tetsubo': 2, 'satoshi-odachi': 2, 'ir37-pink-tessen': 3, 'ir48-hex-paper-lord': 3, 'ir56-lion-serpent': 3, 'eclipse-ofuda': 2, 'lady-kurotachi': 2, 'hollow-pale': 3, 'sora-yari': 0, 'thorn-warden': 0 });
expect('fighters', ids.length, 12);
expect('plain slots per fighter (15)', FIGHTER_SLOTS.length, 15);
expect('plain assets per fighter (38 incl. koFall)', sum(FIGHTER_SLOTS, (s) => s.variants), 38);
expect('Sora assets', perFighter['sora-yari'], 38);
expect('Oni assets', perFighter['oni-tetsubo'], 44);
expect('IR-48 assets', perFighter['ir48-hex-paper-lord'], 47);
expect('fighter assets (534)', counts.fighterAssets, 534);
expect('globals', counts.globals, 21);
expect('voice', counts.voice, 5);
expect('music cues', counts.music, 13);
expect('ambience cues', counts.ambience, 11);
expect('assets total (584)', counts.assetsTotal, 584);
expect('pilot assets (162)', counts.assetsPilot, 162);
expect('pilot fighter assets (129)', counts.fighterAssetsPilot, 129);
expect('pilot music (4)', counts.musicPilot, 4);
expect('pilot ambience (3)', counts.ambiencePilot, 3);
expect('round-0 fighter candidates, pilot (189)', counts.round0.fighterPilot, 189);
expect('round-0 fighter candidates, rest (603)', counts.round0.fighterRest, 603);
expect('round-0 fighter candidates total (792)', counts.round0.fighterPilot + counts.round0.fighterRest, 792);
expect('round-0 global candidates (36)', counts.round0.global, 36);
expect('round-0 music candidates pilot (8)', counts.round0.musicPilot, 8);
expect('round-0 music candidates all (26)', counts.round0.musicAll, 26);
expect('round-0 ambience candidates pilot (6)', counts.round0.ambiencePilot, 6);
expect('round-0 ambience candidates all (22)', counts.round0.ambienceAll, 22);
expect('round-0 announcer takes (50)', counts.round0.announcer, 50);
expect('every asset id unique', new Set(assets.map((a) => a.assetId)).size, assets.length);
expect('every slot id unique', new Set(slots.map((s) => s.slotId)).size, slots.length);

// ---- Tim's ruling 2026-10-11: the ONE universal hit, added AFTER the F counts above (it is not an F asset) and checked on its own ----
for (const d of UNIVERSAL_SLOTS) {
  addSlot({ slotId: `universal/${d.slot}`, kind: 'sfx', category: 'global', batch: 'rest', slot: d.slot, cls: d.cls, variants: d.variants, durS: d.durS, maxMs: d.maxMs, sync: d.sync, candidatesRound0: d.candidatesRound0 });
}
counts.universal = { slots: count(slots, (s) => s.slotId.startsWith('universal/')), candidatesRound0: sum(slots.filter((s) => s.slotId.startsWith('universal/')), (s) => s.candidatesRound0) };
expect('universal hit (Tim 2026-10-11): 1 slot, 6 round-0 candidates', counts.universal, { slots: 1, candidatesRound0: 6 });
expect('every asset id unique (incl. universal)', new Set(assets.map((a) => a.assetId)).size, assets.length);

// ---- Tim's ruling 2026-10-12: the 15 globals again in a WARM, LOW register, added after the F counts and checked on their own ----
for (const d of WARM_SLOTS) {
  addSlot({ slotId: `warm/${d.slot}`, kind: 'sfx', category: 'global', batch: 'rest', slot: d.slot, cls: d.cls, variants: d.variants, durS: d.durS, maxMs: d.maxMs, sync: d.sync, candidatesRound0: d.candidatesRound0 });
}
counts.warm = { slots: count(slots, (s) => s.slotId.startsWith('warm/')), candidatesRound0: sum(slots.filter((s) => s.slotId.startsWith('warm/')), (s) => s.candidatesRound0) };
expect('warm globals (Tim 2026-10-12): 15 slots, 45 round-0 candidates', counts.warm, { slots: 15, candidatesRound0: 45 });
expect('every asset id unique (incl. warm)', new Set(assets.map((a) => a.assetId)).size, assets.length);
expect('every slot id unique (incl. warm)', new Set(slots.map((s) => s.slotId)).size, slots.length);

// ---- Tim's ruling 2026-10-12 (finish line): the announcer's "Finish it.", added after the F counts and checked on its own ----
for (const d of FINISH_LINES) {
  addSlot({ slotId: `announcer/${d.line}`, kind: 'voice', category: 'announcer', batch: 'rest', slot: d.line, cls: 'announcer', variants: 1, candidatesRound0: d.candidatesRound0, maxMs: 1200, sync: 'onset' });
}
counts.finishLine = { slots: count(slots, (s) => s.slotId.startsWith('announcer/')), candidatesRound0: sum(slots.filter((s) => s.slotId.startsWith('announcer/')), (s) => s.candidatesRound0) };
expect('finish line (Tim 2026-10-12): 1 slot, 3 round-0 takes', counts.finishLine, { slots: 1, candidatesRound0: 3 });
expect('every asset id unique (incl. finish line)', new Set(assets.map((a) => a.assetId)).size, assets.length);
expect('every slot id unique (incl. finish line)', new Set(slots.map((s) => s.slotId)).size, slots.length);

// ---- Tim feedback 2026-10-12 (hype) + ruling (budget, quality bar): the hype SFX and the shouted announcer, added after the F counts ----
for (const d of HYPE_SLOTS) {
  addSlot({ slotId: `hype/${d.slot}`, kind: 'sfx', category: 'global', batch: 'rest', slot: d.slot, cls: d.cls, variants: d.variants, durS: d.durS, maxMs: d.maxMs, sync: d.sync, candidatesRound0: d.candidatesRound0 });
}
const hypeVoice = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'audio', 'prompts', 'hype-voice.json'), 'utf8'));
for (const [line, e] of Object.entries(hypeVoice.lines)) {
  addSlot({ slotId: `hypevox/${line}`, kind: 'voice', category: 'announcer', batch: 'rest', slot: line, cls: 'announcer', variants: 1, candidatesRound0: e.takes.length, maxMs: HYPE_LINE_MAX_MS, sync: 'onset' });
}
counts.hype = { sfxSlots: count(slots, (s) => s.slotId.startsWith('hype/')), voiceLines: count(slots, (s) => s.slotId.startsWith('hypevox/')) };
expect('hype (Tim 2026-10-12 + rounds b, c, d + hud18 2026-10-14 match start: stingVs, accentBanner): 27 SFX slots, 33 announcer lines', counts.hype, { sfxSlots: 27, voiceLines: 33 });
expect('every asset id unique (incl. hype)', new Set(assets.map((a) => a.assetId)).size, assets.length);
expect('every slot id unique (incl. hype)', new Set(slots.map((s) => s.slotId)).size, slots.length);

// ---- positive control: unregistered clip files on disk get NOTHING ----
const unregistered = [];
const charDir = path.join(ROOT, 'public', 'assets', 'characters');
if (fs.existsSync(charDir)) {
  for (const fid of fs.readdirSync(charDir)) {
    const def = FIGHTERS[fid];
    const regAll = new Set(def ? Object.values(def.clips).flatMap((v) => (Array.isArray(v) ? v : [v]).map((c) => c.url)) : []);
    const walk = (dir) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.webm$/i.test(e.name)) {
          const rel = 'assets/' + path.relative(path.join(ROOT, 'public', 'assets'), p).split(path.sep).join('/');
          if (!regAll.has(rel)) unregistered.push(rel);
        }
      }
    };
    walk(path.join(charDir, fid));
  }
}
const planned = new Set(assets.map((a) => a.specialUrl).filter(Boolean));
const leaked = unregistered.filter((u) => planned.has(u));
console.log(`unregistered disk clips found: ${unregistered.length} (e.g. ${unregistered.slice(0, 4).join(', ')})`);
expect('no unregistered disk clip received an asset', leaked, []);
const mustBeUnregistered = ['assets/characters/satoshi-odachi/special-c.webm', 'assets/characters/thorn-warden/special-b.webm', 'assets/characters/lady-kurotachi/special-c.webm', 'assets/characters/eclipse-ofuda/special-b.webm'];
const seenUnreg = mustBeUnregistered.filter((u) => unregistered.includes(u));
expect('control is live: the spec-named unregistered files are seen as unregistered on disk', seenUnreg.length, mustBeUnregistered.length);

ensureDir(AUDIO_SRC);
fs.writeFileSync(PLAN, JSON.stringify({ generatedAt: new Date().toISOString(), counts, slots, assets, unregisteredDiskClips: unregistered }, null, 1));
console.log(`\nwrote ${path.relative(ROOT, PLAN)}  (${assets.length} assets, ${slots.length} slots, ${count(assets, (a) => a.batch === 'pilot')} pilot)`);
if (failures.length) {
  console.error(`\nPLAN CHECK FAILED: ${failures.length} count(s) off: ${failures.join(' | ')}`);
  process.exit(1);
}
console.log('PLAN CHECK PASSED: every count matches AUDIO-SPEC r3.1 F.');
