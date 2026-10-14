// The slot table of AUDIO-SPEC r3.1 F ("Slots per fighter", "Globals", "Voice"), the C loudness classes, and the
// per-slot generation facts (class, requested duration, duration ceiling, sync kind). One place, used by plan.mjs,
// gen.mjs, post.mjs and the prompt-kit schema test.
//
// CLASS ASSIGNMENTS NOT IN THE SPEC'S C TABLE (assumptions, flagged in the report): hurtMaterial -> parry level (-14),
// koFall -> impact (-12), per-fighter victory foley -> exert level (-17), specialCharge/Release -> whoosh (-18),
// banner (roundBanner/fightBanner) -> fanfare LUFS-I with a 1500 ms ceiling, payout/flawless -> fanfare.

/** metric: 'M' = max momentary loudness (LUFS-M), 'I' = integrated (LUFS-I). tp = true-peak ceiling in dBTP. */
export const CLASSES = {
  impact: { metric: 'M', target: -12, tp: -3 },
  specialContact: { metric: 'M', target: -11, tp: -3 },
  parry: { metric: 'M', target: -14, tp: -3 },
  whoosh: { metric: 'M', target: -18, tp: -3 },
  exert: { metric: 'M', target: -17, tp: -3 },
  koVocal: { metric: 'M', target: -15, tp: -3 },
  select: { metric: 'M', target: -18, tp: -3 },
  uiTick: { metric: 'M', target: -24, tp: -3 },
  fanfare: { metric: 'I', target: -16, tp: -3 },
  announcer: { metric: 'I', target: -16, tp: -2 },
  music: { metric: 'I', target: -24, tp: -3 },
  ambience: { metric: 'I', target: -32, tp: -6 },
};

/** Per fighter slot: variants (shipped assets), class, requested seconds, duration ceiling (ms), sync kind. */
export const FIGHTER_SLOTS = [
  { slot: 'select', variants: 1, cls: 'select', durS: 0.6, maxMs: 1200, sync: 'onset' },
  { slot: 'confirm', variants: 1, cls: 'select', durS: 0.6, maxMs: 1200, sync: 'onset' },
  { slot: 'exert', variants: 3, cls: 'exert', durS: 0.7, maxMs: 1200, sync: 'onset' },
  { slot: 'strikeWhoosh', variants: 3, cls: 'whoosh', durS: 0.8, maxMs: 1500, sync: 'peak' },
  { slot: 'strikeImpact', variants: 3, cls: 'impact', durS: 1.2, maxMs: 2000, sync: 'onset' },
  { slot: 'throwGrab', variants: 3, cls: 'whoosh', durS: 0.8, maxMs: 1500, sync: 'peak' },
  { slot: 'throwSlam', variants: 3, cls: 'impact', durS: 1.5, maxMs: 2500, sync: 'onset' },
  { slot: 'parry', variants: 3, cls: 'parry', durS: 0.9, maxMs: 1600, sync: 'onset' },
  { slot: 'counterImpact', variants: 3, cls: 'impact', durS: 1.2, maxMs: 2000, sync: 'onset' },
  { slot: 'clash', variants: 3, cls: 'impact', durS: 1.2, maxMs: 2000, sync: 'onset' },
  { slot: 'hurtMaterial', variants: 3, cls: 'parry', durS: 0.8, maxMs: 1500, sync: 'onset' },
  { slot: 'hurtVocal', variants: 4, cls: 'exert', durS: 0.8, maxMs: 1500, sync: 'onset' },
  { slot: 'koVocal', variants: 3, cls: 'koVocal', durS: 1.5, maxMs: 2500, sync: 'onset' },
  { slot: 'koFall', variants: 1, cls: 'impact', durS: 1.5, maxMs: 2500, sync: 'onset', conditional: true },
  { slot: 'victory', variants: 1, cls: 'exert', durS: 1.8, maxMs: 3000, sync: 'onset' },
];

/** Per registered special take: charge, release, contact, 1 variant each. */
export const SPECIAL_BEATS = [
  { slot: 'charge', variants: 1, cls: 'whoosh', durS: 1.2, maxMs: 2000, sync: 'onset' },
  { slot: 'release', variants: 1, cls: 'whoosh', durS: 0.8, maxMs: 1500, sync: 'peak' },
  { slot: 'contact', variants: 1, cls: 'specialContact', durS: 1.3, maxMs: 2200, sync: 'onset' },
];

export const GLOBAL_SLOTS = [
  { slot: 'pickTick', variants: 1, cls: 'uiTick', durS: 0.5, maxMs: 600, sync: 'onset' },
  { slot: 'lockIn', variants: 1, cls: 'select', durS: 0.6, maxMs: 1200, sync: 'onset' },
  { slot: 'clockTick', variants: 1, cls: 'uiTick', durS: 0.5, maxMs: 600, sync: 'onset' },
  { slot: 'roundBanner', variants: 1, cls: 'fanfare', durS: 1.0, maxMs: 1500, sync: 'onset' },
  { slot: 'fightBanner', variants: 1, cls: 'fanfare', durS: 1.0, maxMs: 1500, sync: 'onset' },
  { slot: 'flawless', variants: 1, cls: 'fanfare', durS: 2.2, maxMs: 2500, sync: 'onset' },
  { slot: 'victory', variants: 1, cls: 'fanfare', durS: 2.2, maxMs: 2500, sync: 'onset' },
  { slot: 'defeat', variants: 1, cls: 'fanfare', durS: 1.1, maxMs: 1200, sync: 'onset' },
  { slot: 'stakeCommit', variants: 1, cls: 'select', durS: 0.6, maxMs: 1200, sync: 'onset' },
  { slot: 'payout', variants: 1, cls: 'fanfare', durS: 2.2, maxMs: 2500, sync: 'onset' },
  { slot: 'uiConfirm', variants: 1, cls: 'select', durS: 0.6, maxMs: 1200, sync: 'onset' },
  { slot: 'uiBack', variants: 1, cls: 'select', durS: 0.6, maxMs: 1200, sync: 'onset' },
  { slot: 'koSweet', variants: 3, cls: 'impact', durS: 1.5, maxMs: 2500, sync: 'onset' },
  { slot: 'clashSweet', variants: 3, cls: 'impact', durS: 1.2, maxMs: 2000, sync: 'onset' },
  { slot: 'shieldAbsorb', variants: 3, cls: 'parry', durS: 0.9, maxMs: 1600, sync: 'onset' },
];

/** Tim's ruling 2026-10-11 ("one universal hit", qa-boss/AUDIO-RUN-LOG.md): ONE game-wide hit replaces every per-fighter hit sound. Generated
 *  AFTER the r3.1 F plan was frozen, so it is NOT one of the 584 F assets: plan.mjs adds it after the F count checks, with its own check.
 *  Category `global` (it belongs to no fighter, charged to the global sub-cap), batch `rest` (post-GO). 6 round-0 candidates, Tim picks one by ear.
 *  Requested at 0.5 s (the model's minimum, one billed second); the prompt asks for a <= 250 ms dry decay. */
export const UNIVERSAL_SLOTS = [{ slot: 'hit', variants: 1, cls: 'impact', durS: 0.5, maxMs: 600, sync: 'onset', candidatesRound0: 6 }];

/** Tim's ruling 2026-10-12 ("global sounds hoor ik nog steeds super hoge tonen"): the 15 globals are regenerated in a WARM, LOW register (prompt kit
 *  scripts/audio/prompts/warm-globals.json). Same slot meaning, class and duration as GLOBAL_SLOTS; 3 round-0 candidates each, all kept visible on the list page,
 *  the auto-pick (scripts/audio/select-warm.mjs) takes the passing candidate with the lowest energy above 4 kHz. Generated AFTER the r3.1 F plan was frozen,
 *  so, like the universal hit, they are NOT F assets: plan.mjs adds them after the F count checks, with their own check. Category `global`, batch `rest`.
 *  `keep` = how many variants the slot ships (the 3 multi-variant globals keep up to 3, every other slot keeps 1). */
export const WARM_SLOTS = GLOBAL_SLOTS.map((d) => ({ ...d, keep: d.variants, variants: 1, candidatesRound0: 3 }));

export const VOICE_LINES = ['round', 'fight', 'ko', 'flawless', 'victory'];
export const VOICE_TAKES = 10; // spec F: "about 10 takes per line"

/** Tim's ruling 2026-10-12 (finish line): one extra announcer line, "Finish it." (prompt kit scripts/audio/prompts/finish-line.json, the same voice
 *  as voice.json). Generated AFTER the r3.1 F plan was frozen, so it is NOT an F asset: plan.mjs adds it after the F count checks, with its own check.
 *  Slot id `announcer/<line>`, category `announcer`, batch `rest`, 3 round-0 takes; the objective rank auto-picks one (select.mjs). */
export const FINISH_LINES = [{ line: 'finish', candidatesRound0: 3 }];

/** 10 arenas (src/arenas/arenas.ts) + 3 calm cues. */
export const ARENAS = ['docks', 'torii', 'bamboo', 'snowfang', 'kawa', 'shrine', 'pagoda', 'gorge', 'moat', 'sanctum'];
export const MUSIC_CUES = ['menu', 'select', 'map', ...ARENAS.map((a) => `arena-${a}`)];
export const AMBIENCE_CUES = ['map', ...ARENAS.map((a) => `arena-${a}`)];
export const PILOT_FIGHTERS = ['sora-yari', 'oni-tetsubo', 'ir48-hex-paper-lord'];
export const PILOT_MUSIC = ['menu', 'arena-docks', 'arena-torii', 'arena-sanctum'];
export const PILOT_AMBIENCE = ['arena-docks', 'arena-torii', 'arena-sanctum'];

// Orchestrator ruling (a), 2026-10-06: music is requested at <= 60 s. MEASURED CORRECTION (WI-13 round 0): fal bills
// elevenlabs/music/v2.5 in whole MINUTES of OUTPUT, and a 60 s request comes back 60.0-60.07 s (1,440,045 to 1,441,773 bytes at 192 kbps):
// 16 of 18 such requests were billed 2 units ($1.20), only the ones that landed on exactly 60.000 s were billed 1. So the request is 58 s,
// which returns under 60 s and bills ONE unit ($0.60). Loops are cut to <= 48 s anyway (first downbeat + 48 s + ~4.4 s fits in 58 s).
export const MUSIC_REQUEST_S = 58;
// Mirelo bills whole seconds of OUTPUT, rounded up, and its output runs ~16 ms over the request: a 20 s request is 21 units
// ($0.21), a 19.5 s request is 20 units ($0.20). 19.5 s keeps the ambience category inside its 450-cent sub-cap.
export const AMBIENCE_REQUEST_S = 19.5;

/** Tim feedback 2026-10-12 (hype, qa-boss/AUDIO-RUN-LOG.md) + Tim ruling 2026-10-12 (budget, quality bar): the HYPE pass. SFX kit
 *  scripts/audio/prompts/hype.json (slot id `hype/<slot>`, category `global`), voice kit scripts/audio/prompts/hype-voice.json (slot id
 *  `hypevox/<line>`, category `announcer`). Generated AFTER the r3.1 F plan was frozen, so NOT F assets: plan.mjs adds them after the F counts.
 *  Up to 5 candidates per slot (the ruling). scripts/audio/hype.mjs finishes, gates and picks; a slot with no passing candidate is NOT added. */
export const HYPE_SLOTS = [
  { slot: 'cursor', variants: 1, cls: 'select', durS: 0.6, maxMs: 900, sync: 'onset', candidatesRound0: 4 },
  { slot: 'pickSlam', variants: 1, cls: 'fanfare', durS: 2, maxMs: 2600, sync: 'onset', candidatesRound0: 4 },
  { slot: 'vsSlam', variants: 1, cls: 'fanfare', durS: 3, maxMs: 3600, sync: 'onset', candidatesRound0: 5 },
  { slot: 'koBoom', variants: 1, cls: 'fanfare', durS: 3, maxMs: 3600, sync: 'onset', candidatesRound0: 5 },
  { slot: 'hit', variants: 1, cls: 'impact', durS: 0.7, maxMs: 1000, sync: 'onset', candidatesRound0: 5 },
  // ROUND 2026-10-12b (Tim: "het geluid zelf klinkt heel gek", "het aftellen ... helemaal niks"): real drums / wood / foley instead of sine tones,
  // and the match start built up (roundHit under ROUND ONE, riseFight into FIGHT, fightSlam on FIGHT, tick + heartbeat on the shot clock).
  { slot: 'cursorKnock', variants: 1, cls: 'select', durS: 0.5, maxMs: 900, sync: 'onset', candidatesRound0: 4 },
  { slot: 'pickTaiko', variants: 1, cls: 'fanfare', durS: 1.5, maxMs: 2600, sync: 'onset', candidatesRound0: 4 },
  { slot: 'roundHit', variants: 1, cls: 'fanfare', durS: 1.5, maxMs: 2600, sync: 'onset', candidatesRound0: 4 },
  { slot: 'riseFight', variants: 1, cls: 'fanfare', durS: 1.5, maxMs: 2200, sync: 'onset', candidatesRound0: 4 },
  { slot: 'fightSlam', variants: 1, cls: 'fanfare', durS: 1.5, maxMs: 2200, sync: 'onset', candidatesRound0: 4 },
  { slot: 'tick', variants: 1, cls: 'uiTick', durS: 0.5, maxMs: 700, sync: 'onset', candidatesRound0: 4 },
  { slot: 'heartbeat', variants: 1, cls: 'select', durS: 0.8, maxMs: 1000, sync: 'onset', candidatesRound0: 4 },
  { slot: 'hitBody', variants: 1, cls: 'impact', durS: 0.7, maxMs: 1000, sync: 'onset', candidatesRound0: 6 },
  // ROUND c (same day): round b came back sine-dominated; the same jobs described as plain foley in natural words (prompts/hype.json rationale).
  { slot: 'woodTick', variants: 1, cls: 'uiTick', durS: 0.5, maxMs: 700, sync: 'onset', candidatesRound0: 4 },
  { slot: 'rimKnock', variants: 1, cls: 'select', durS: 0.5, maxMs: 900, sync: 'onset', candidatesRound0: 4 },
  { slot: 'taikoRound', variants: 1, cls: 'fanfare', durS: 1.5, maxMs: 2600, sync: 'onset', candidatesRound0: 4 },
  { slot: 'taikoFight', variants: 1, cls: 'fanfare', durS: 1.5, maxMs: 2200, sync: 'onset', candidatesRound0: 4 },
  { slot: 'taikoPick', variants: 1, cls: 'fanfare', durS: 1.5, maxMs: 2600, sync: 'onset', candidatesRound0: 4 },
  { slot: 'drumRoll', variants: 1, cls: 'fanfare', durS: 1.5, maxMs: 2200, sync: 'onset', candidatesRound0: 4 },
  // ROUND d, the SFX bake-off (Tim 2026-10-12: "ja probeer wat uit geluids effecte zijn nog steeds kinda badd"): recorded CC0 samples (Track A, local
  // candidates, cand >= 10, scripts/audio/sfx-cc0.mjs) against two other fal SFX models (Track B, 3 candidates per model: cand 0-2 the first model,
  // 3-5 the second, prompts/hype.json `trackB`). Every candidate of both tracks goes through the same gate in hype.mjs.
  { slot: 'hitCrunch', variants: 1, cls: 'impact', durS: 1, maxMs: 1000, sync: 'onset', candidatesRound0: 6 },
  { slot: 'slamPick', variants: 1, cls: 'fanfare', durS: 2, maxMs: 2600, sync: 'onset', candidatesRound0: 6 },
  { slot: 'slamVs', variants: 1, cls: 'fanfare', durS: 3, maxMs: 3600, sync: 'onset', candidatesRound0: 6 },
  { slot: 'boomKo', variants: 1, cls: 'impact', durS: 2, maxMs: 2500, sync: 'onset', candidatesRound0: 6 },
  { slot: 'tickClock', variants: 1, cls: 'uiTick', durS: 1, maxMs: 700, sync: 'onset', candidatesRound0: 6 },
  { slot: 'confirmUi', variants: 1, cls: 'select', durS: 1, maxMs: 1200, sync: 'onset', candidatesRound0: 6 },
  // hud18 2026-10-14 (Tim: "wanneer de banner op komt aan t begin moet er ook niet iets van een soundtrack komen ?" + "en geluid tijdens de first
  // roundpanels"): the match start. stingVs = a dry MK-style sting under the VS card, landing with the card (1.0-1.8 s); accentBanner = one dry low drum
  // accent under every ROUND N / FINAL ROUND and FIGHT! banner, under the shouted call. Recorded CC0 only (Track A, cand >= 10).
  { slot: 'stingVs', variants: 1, cls: 'fanfare', durS: 1.5, maxMs: 1800, sync: 'onset', candidatesRound0: 3 },
  { slot: 'accentBanner', variants: 1, cls: 'impact', durS: 0.7, maxMs: 900, sync: 'onset', candidatesRound0: 3 },
];
/** The hype announcer lines: line id -> takes. maxMs is the raw (pre-reverb) length ceiling post.mjs checks. */
export const HYPE_LINE_MAX_MS = 4000; // the IR names run 3.0-3.7 s shouted ("I.R. Fifty-Six, Lion Serpent wins!")
