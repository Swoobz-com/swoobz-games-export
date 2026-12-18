/* SWOOB KENO · js/keno-audio.js — the game's audio layer (S10). Built from audio-concept-s9/web/s9audio.js; API in
 * audio-concept-s9/MODULE.md. Classic script (no import/export) so it works over file:// in every browser; it defines
 * window.KenoAudio. B1 (2026-11-08): the sound data are binary files in audio-b1/ (sfx/*.wav, opus/*.opus OR aac/*.m4a, the FILES
 * table below), fetched + decoded only AFTER the first trusted gesture: nothing audio is requested before it. SFX first (the press
 * tick first), then the ambience, the selected music, the other music. Needs http(s): fetch() cannot read file:// (silent there).
 *
 * RG-C5, structural:
 *  - ONE frozen CUE table holds every gain, voice cap, spacing and offset (the S9 table, unchanged: cannon C 0.80, HIT 0.75
 *    with no boost). A frozen TURBO table holds only turbo caps / spacing and the 75 ms turbo lid file, never a gain. The frozen
 *    CHOKE table (S11b) holds only the cue list, times and floors; a voice's gain is never above its CUE[name].GAIN: a choke fades an
 *    older voice from that const to 0, and unchoke (a cancel of the newer voice) restores exactly that frozen const, nothing more.
 *    Every play*() takes ZERO parameters and never reads `arguments`.
 *  - No input carries amplitude, length or count. anchor(t0, frameTs) carries only times (S14 r2: frameTs = the visible frame the next
 *    cue belongs to, optional); setRate() only the global presentation speed.
 *  - Nothing here knows about wager, payout, streak, session length or hit count. The coin jingle (= playWin) plays at most
 *    once per ROUND. Ducks have one depth per event type. There is no loss sound and no playMiss export.
 *  - playWin must only be called behind the game's real win gate (payout >= wager, js/game.js). That gate lives in the game.
 * Failure policy: audio never throws into the game. Every public function is wrapped; problems go to the capped log. */
(function () {
  'use strict';
  if (window.KenoAudio) return;

  var F = Object.freeze;
  // MAX / SPACING (S10 M3 fix): voices that can still sound when the next one of the same cue starts at the game's cadence
  // (normal: shot step 340 ms, lid stagger 70 ms) even if the older one was played up to MIX.LATE_PLAY_MS late. S9 had SINK 1
  // (450 ms file vs 340 ms step: the 2nd of two hits in a row was dropped), DRAWN 1, CHEST 2, HINGE 2, CANNON 1.
  // Spacing is measured on the INTENDED start, so a cue clamped late never blocks the next on-time one. Gains and offsets = S9.
  // OFF / OFF_RM: ms after the anchor t0 (CUES.md §2). OFF_RM null = silent under RUSTIG / reduced motion (S9 ruling, Tim
  // 2026-09-25: tick only on pick, the boom stays, impact + chest on the highlight, hinge + ONE jingle per round on the lid crossfade).
  var CUE = F({
    PRESS:  F({ file: 'sfx_01_raft_press',    GAIN: 0.35, MAX: 1, SPACING: 40,  OFF: 0,   OFF_RM: 0 }),
    BREAK:  F({ file: 'sfx_02_raft_break',    GAIN: 0.55, MAX: 2, SPACING: 90,  OFF: 90,  OFF_RM: null }),
    LAND:   F({ file: 'sfx_03_boat_land',     GAIN: 0.55, MAX: 2, SPACING: 90,  OFF: 140, OFF_RM: null }),
    UNPICK: F({ file: 'sfx_06_boat_sink',     GAIN: 0.30, MAX: 1, SPACING: 120, OFF: 0,   OFF_RM: null }),
    CANNON: F({ file: 'sfx_04_cannon',        GAIN: 0.80, MAX: 2, SPACING: 150, OFF: 0,   OFF_RM: 0 }),
    DRAWN:  F({ file: 'sfx_03_boat_land',     GAIN: 0.30, MAX: 2, SPACING: 150, OFF: 10,  OFF_RM: 10 }),
    HIT:    F({ file: 'sfx_05_boat_hit',      GAIN: 0.75, MAX: 2, SPACING: 150, OFF: 10,  OFF_RM: 10 }),
    CHEST:  F({ file: 'sfx_07_chest_surface', GAIN: 0.55, MAX: 3, SPACING: 150, OFF: 110, OFF_RM: 60 }),
    SINK:   F({ file: 'sfx_06_boat_sink',     GAIN: 0.40, MAX: 2, SPACING: 150, OFF: 150, OFF_RM: null }),
    HINGE:  F({ file: 'sfx_08a_lid_hinge',    GAIN: 0.45, MAX: 3, SPACING: 60,  OFF: 30,  OFF_RM: 0 }),
    JINGLE: F({ file: 'sfx_08b_coin_jingle',  GAIN: 0.50, MAX: 1, SPACING: 0,   OFF: 180, OFF_RM: 0 })
  });
  var BED = F({ A: 'mus_a_cozy_harbour_loop', B: 'mus_b_playful_adventure_loop', AMB: 'amb_harbour_loop', SWITCH_S: 0.4, TRACK_DEFAULT: 'A' });
  var DUCK = F({ DRAW_MUSIC_DB: -4, DRAW_AMB_DB: -2, KEY_MUSIC_DB: -2, DRAW_ATTACK_TC: 0.04, DRAW_RELEASE_TC: 0.25,
    KEY_ATTACK_TC: 0.005, KEY_HOLD_S: 0.15, KEY_RELEASE_TC: 0.12 });
  // LATE_PLAY_MS: a cue whose intended start has already passed still plays (at once) up to this much late; later = dropped-stale.
  // RESUME_GRACE_MS: a cue fired while the context is still suspended (the first gesture's resume is async) waits for 'running'
  // and plays then if it is at most this old (mouse / keyboard: a few ms; touch: until the finger lifts); older = dropped.
  var MIX = F({ MUSIC_DEFAULT: 0.55, AMB_DEFAULT: 0.6, SFX_DEFAULT: 0.85, SFX_VOICES: 12, LATE_PLAY_MS: 100, RESUME_GRACE_MS: 250, LAT_MS: 0,
    MUTE_TC: 0.02, HIDE_RAMP_S: 0.03, SHOW_RAMP_S: 0.25, MASTER_DB: -1, ANCHOR_PAST_MS: 100, ANCHOR_FUTURE_MS: 1000,
    RATE_MIN: 0.25, RATE_MAX: 4, LOG_CAP: 300, DECODE_SLICE_MS: 5, B64_CHUNK: 16384, RM_CANCEL_TC: 0.003,
    // OUTPUT CEILING (orchestrator ruling S10 M3, Tim: headroom, no limiter). ONE constant. The master scales by
    // min(1, OUT_CEIL / the loudest bus gain), so every bus and every cue keeps its relative level and the output can never exceed
    // "all sliders at 1.0 x OUT_CEIL". 0.51 (-5.85 dB at all-max) = the worst full turbo round (10 hits back to back, worst of 400
    // jittered renders, edit/headroom_sim.py: +4.54 dBTP) brought to -1.3 dBTP. At the default sliders the master drops 3.03 dB.
    // It depends only on the slider settings, never on an outcome.
    OUT_CEIL: 0.51 });
  // TURBO (HIT-RULES-D14 §2.2, S10 M3): voice caps and spacing for the draw and ceremony cues at the turbo cadence (shot step 150 ms,
  // lid stagger 40 ms), plus the 75 ms turbo lid file (edit/sfx_08c_lid_hinge_turbo.wav, cut from the hinge, no gain change).
  // Caps, spacing and that one file only: every GAIN and every offset still comes from CUE. In force from commit() to rearm()
  // when the root element has class "turbo" at commit (the game freezes turbo at commit as well). Pick-phase cues never use it.
  var TURBO = F({
  // MAX = the voices of one cue that can still sound at a 150 ms step (lid: 40 ms) when the older ones were up to LATE_PLAY_MS late,
  // +1 where an older voice ends within 10 ms of the new start: cannon 200 ms -> 3 · drawn 295 -> 4 · hit 346 -> 4 · chest 551 -> 5 ·
  // sink 450 -> 4 · turbo lid 75 -> 5 (on time at most two lids overlap, HIT-RULES-D14 §2.2).
    CANNON: F({ MAX: 3, SPACING: 100 }), DRAWN: F({ MAX: 4, SPACING: 100 }), HIT: F({ MAX: 4, SPACING: 100 }),
    CHEST:  F({ MAX: 5, SPACING: 100 }), SINK: F({ MAX: 4, SPACING: 100 }),
    HINGE:  F({ file: 'sfx_08c_lid_hinge_turbo', MAX: 5, SPACING: 30 }),
    SFX_VOICES: 24
  });
  // CHOKE (S11b, Tim 2026-09-29: "a recognisable sound for EVERY visible landing", the turbo drops were not accepted). Since S11 the
  // game hands a landing / chest / wreck / lid cue over only after its first VISIBLE frame, so two such cues are as far apart as their
  // pictures: at 4x CPU in turbo 77-95 ms, under the 100 ms turbo SPACING, and the old "drop, never shift" rule silenced ~5 per round.
  // For the cues in CUES the rule is now CHOKE, never drop:
  //  - the new onset ALWAYS plays (the spacing no longer drops it);
  //  - an older voice of the SAME cue that started less than SPACING before it is faded out (linear, FADE_MS): the "compact turbo
  //    tail". Since S11t9 never before its FLOOR_MS (below), so same-cue voices DO overlap until FLOOR_MS + FADE_MS after the older start (when the choke is only
  //    scheduled after that floor: from now, ending FADE_MS after now; derivation + table in MODULE.md §7.8 rule 3)
  //    and a burst can be louder than one voice (measured on the WAVs: DRAWN +0.7 dB, HIT +3.4, CHEST +3.1, SINK +2.0 above one voice);
  //    bounded by the output budget (worst all-max -1.86 dBTP in edit/headroom_sim_s11b.py, -2.13 in verotty's model; budget -1.0) and
  //    set by onset times only, never by a value (RG-C5). Voices at least SPACING apart overlap exactly as before (the S10 caps);
  //  - two onsets of the same cue closer than MIN_GAP_MS (two landings that become visible in the same frame after a stall) would fuse
  //    into one louder hit: the newer one starts MIN_GAP_MS after the older one. ONLY LATER, never earlier than its intended time, and
  //    the spread adds at most MIX.LATE_PLAY_MS to the earliest time it could play (S11t9). S14: when that spread would add more, the cue
  //    is NOT dropped (S11t9 dropped it). S14 r3/r4 (option A, provisional, chosen by the orchestrator): spreadPlan() / respread()
  //    place it together with every same-cue voice that has not started yet (r4: also the flam-placed ones; not within the measured
  //    lookahead), in landing order, in equal steps, after every earlier onset and at most
  //    LATE_PLAY_MS after each one's own earliest start; such onsets may sit closer than MIN_GAP_MS (fused) (rec.spreadCapped,
  //    rec.spread, counted per cue in state().burst);
  //  - S14 BURST RULE (TIM RULING 2026-10-01): a cue is 'dropped-burst' ONLY when it is the 5th or later same-cue onset of ONE visible
  //    frame (BURST_PER_FRAME 4). S14 r2: the visible frame is the GAME's frame time, passed with the anchor (anchor(t0, frameTs);
  //    js/game.js giveCommitted for the committed cues, flushCues for the just-in-time ones), and the group is keyed on that value
  //    alone (rec.frameSrc 'game'). Without it the module falls back to the S14 r1 guess (rec.frameSrc 'timeline': the document
  //    timeline's frame at the hand-over AND an intended time less than MIN_GAP_MS from the group's first cue), counted per cue in
  //    state().burst.frameFallback; no frame at all (rec.frameSrc 'none') = its own group, never 'dropped-burst'. Sounds of separate
  //    landings in following frames are never dropped by this rule;
  //  - voice cap full: the OLDEST voice of that cue is faded (stolen), the new one plays.
  //  - S11t9 FLOOR (verotty S11b r1 MAJOR: a voice choked at 22-100 ms kept only its first transient; CHEST / SINK / HINGE peak late, at
  //    128 / 135 / 88 ms, and kept 0-4 % of their energy = "played" but not heard): an older voice is NEVER faded before FLOOR_MS[cue]
  //    after its own start (its envelope peak + ~20 ms, measured on the files: DRAWN peak 12 -> 40 keeps 92 % energy; HIT peak 93 -> 120
  //    keeps 55 % (a long low splash tail); CHEST 128 -> 150 keeps 81 %; SINK 135 -> 155 keeps 78 %; HINGE 88 -> 110 keeps ~all). Until
  //    then the older and the newer voice of that cue overlap; the fade (FADE_MS) starts at the floor. A floor at or past the file's end =
  //    never faded (the 75 ms turbo lid). The overlap stays inside the output budget: edit/headroom_sim_s11b.py (S11t9 run).
  //  - a 'dropped-burst' IS reachable (5+ same-cue onsets in ONE visible frame). The S11t9 figures (0 in every S11b / S11t9 game run;
  //    stress model 0.01-0.20 per 10-landing round at a 25 % same-frame chance, 0.28-0.36 at 60 %, MODULE.md §7.9) were measured on the
  //    old TIME rule (5+ onsets in ~120 ms, any frames); they were NOT re-measured for the S14 count rule.
  //    TIM RULING 2026-10-01: accepted as a bounded emergency measure for the 5th and later sound of exactly the same kind in the same
  //    picture; NOT permission to leave out sounds at separate, successive landings. 'dropped-burst' stays its own status in every count
  //    (never folded into 'played' or another drop); rec.frameRank = the cue's rank in its frame; MODULE.md §7.8 (TIM RULING, burst).
  // All consts; no gain is changed: a voice is never above CUE[name].GAIN (the fade goes from it to 0; unchoke restores that frozen
  // const). Nothing reads an outcome.
  // Cues not in CUES (pick beats, CANNON, JINGLE) keep "drop, never shift".
  // BURST_PER_FRAME (S14) is a COUNT, not a time: Tim's "more than four" (2026-10-01). It equals the onsets the old time bound let fit
  // in one frame, floor(LATE_PLAY_MS / MIN_GAP_MS) + 1 = floor(100 / 30) + 1 = 4 (placed +0/+30/+60/+90 by the flam floor), so a same-frame
  // burst keeps exactly what S11t9 kept; it no longer follows from the times. Since S14 r4 a later spread in the same window moves those
  // of the four that have not started to its equal steps (spreadPlan()); all four still play.
  var CHOKE = F({ CUES: F(['DRAWN', 'HIT', 'CHEST', 'SINK', 'HINGE']), MIN_GAP_MS: 30, FADE_MS: 12, FADE_MIN_MS: 4, BURST_PER_FRAME: 4,
    FLOOR_MS: F({ DRAWN: 40, HIT: 120, CHEST: 150, SINK: 155, HINGE: 110 }) });
  var KEY = 'swoobKeno.audio.v1';                         // per-viewer settings (music test switch + bus volumes)
  var VERSION = 'keno-audio S14r5 burst-per-frame landing-frame respread-all lookahead 2026-10-03 + B1 files-after-gesture 2026-11-08';
  var dbg = function (d) { return Math.pow(10, d / 20); };

  // ---- where the data files live: audio-b1/ next to js/ (works for js/ in the game and ../js/ from the test page) ----
  var selfSrc = (document.currentScript && document.currentScript.src) || '';
  var DATA_BASE = selfSrc ? selfSrc.replace(/js\/keno-audio\.js(\?[^#]*)?(#.*)?$/, 'audio-b1/') : 'audio-b1/';   // + FILES[...].file
  // B1: the file table (paths, byte counts, sha256, the S10 onsets and loop lengths, the AAC loop wrap). Data only: no gain, no time
  // that depends on an outcome. Same shape as the S10 pack meta (META.sfx[id].onset_in_file_ms, META.beds[id].LEN, META.wrap[fmt].PRE).
  // <B1-AUDIO-FILES> generated by audio-b1/_build/build_b1.py; do not edit by hand (python build_b1.py --check verifies it)
  var FILES = {"v":2,"built":"B1 2026-11-08","sr":48000,"sfx":{"sfx_01_raft_press":{"file":"sfx/sfx_01_raft_press.wav","bytes":17838,"sha256":"034bc3148ffe8ed2fdad805d743583700c91dc8fb3abd35212120a9037137211","samples_48k":8880,"onset_in_file_ms":5},"sfx_02_raft_break":{"file":"sfx/sfx_02_raft_break.wav","bytes":32238,"sha256":"04cb572d55b3c19f9576fb68c52eec139913e647cefb70d5818feddbea2e70ff","samples_48k":16080,"onset_in_file_ms":5},"sfx_03_boat_land":{"file":"sfx/sfx_03_boat_land.wav","bytes":28398,"sha256":"76deab730e56f59a0cb18281c36d794ee4d853772d42c6cf228f496d45ac91cd","samples_48k":14160,"onset_in_file_ms":5},"sfx_04_cannon":{"file":"sfx/sfx_04_cannon.wav","bytes":19278,"sha256":"77e5aaee62b8ff0ff4ee9bddf502dc21f5d7fc71e27d5de76f7317a14772f997","samples_48k":9600,"onset_in_file_ms":0},"sfx_05_boat_hit":{"file":"sfx/sfx_05_boat_hit.wav","bytes":33294,"sha256":"38fad491d7c03c71eee7a59f940be4dc28872ff915fea4d68ec2e25dfc7011ac","samples_48k":16608,"onset_in_file_ms":5},"sfx_06_boat_sink":{"file":"sfx/sfx_06_boat_sink.wav","bytes":43278,"sha256":"597d4425434328dfa65c811b7da03acd1ad86d4fd30b20494c181c4d097e3bf0","samples_48k":21600,"onset_in_file_ms":1},"sfx_07_chest_surface":{"file":"sfx/sfx_07_chest_surface.wav","bytes":52974,"sha256":"96d7a61329f36ec756456f970740285c4fd47d45bcf1c4552735172496a1c643","samples_48k":26448,"onset_in_file_ms":1},"sfx_08a_lid_hinge":{"file":"sfx/sfx_08a_lid_hinge.wav","bytes":11598,"sha256":"989efd440f695ea1087a2d2cfa5a5332d71135b3d89f8bd015b14f4bece9dbac","samples_48k":5760,"onset_in_file_ms":1},"sfx_08b_coin_jingle":{"file":"sfx/sfx_08b_coin_jingle.wav","bytes":38574,"sha256":"e4dc0d1ec45210df7a6b2f1e8842a23f9b19473ffca5d2dbdc21ad7a6cf51865","samples_48k":19248,"onset_in_file_ms":1},"sfx_08c_lid_hinge_turbo":{"file":"sfx/sfx_08c_lid_hinge_turbo.wav","bytes":7244,"sha256":"6837d29affc276b131e5b2b268c7dba45cdc8dacd02103ff4a0762a0f4a03338","samples_48k":3600,"onset_in_file_ms":1}},"beds":{"mus_a_cozy_harbour_loop":{"LEN":2093909,"opus":{"file":"opus/mus_a_cozy_harbour_loop.opus","bytes":481198,"sha256":"c14e28d56dc1fa48d7e6db32013b950f847eb6bdb2144995ae098f4a3ae80565","step":"opus 88k vbr=on"},"aac":{"file":"aac/mus_a_cozy_harbour_loop.m4a","bytes":539657,"sha256":"d1dd24630c646e8629014fd7b2a5ca82d2422dc6b1370497aebf7230ca3c5c36","step":"aac-lc 96k"}},"mus_b_playful_adventure_loop":{"LEN":2093531,"opus":{"file":"opus/mus_b_playful_adventure_loop.opus","bytes":354984,"sha256":"f70a469be26ad2c1156f32a91a42d9a0dda2a3e42e7db70fc4717955aa0a89fa","step":"opus 64k vbr=constrained"},"aac":{"file":"aac/mus_b_playful_adventure_loop.m4a","bytes":539212,"sha256":"0b0d9a4f4561af5ce144eb2721e6880a0ef64b6df999a478d7c304b9ed8abdd0","step":"aac-lc 96k"}},"amb_harbour_loop":{"LEN":959819,"opus":{"file":"opus/amb_harbour_loop.opus","bytes":145094,"sha256":"e77c8588505941890b6119ec1cc9c89dfe79ce3e811ca79c1f74aea627ce67bc","step":"opus 64k vbr=on"},"aac":{"file":"aac/amb_harbour_loop.m4a","bytes":291621,"sha256":"803b8dad3bae660d508847a5476db3f48adf44d257e8deea085e0fe52a0ebb4f","step":"aac-lc 112k"}}},"wrap":{"opus":{"PRE":0,"POST":0},"aac":{"PRE":9600,"POST":9600}}};
  // </B1-AUDIO-FILES>
  (function deepFreeze(o) { Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') deepFreeze(o[k]); }); return F(o); })(FILES);

  // ---- URL overrides (test only): ?music=a|b for this page load (not stored), ?bedfmt=opus|aac forces the bed format ----
  var q = (function () { var o = {}; try { new URLSearchParams(location.search).forEach(function (v, k) { o[k] = String(v).toLowerCase(); }); } catch (e) {} return o; })();

  // ---- persisted settings: every storage call in try/catch; defaults on any failure (file://, private mode) ----
  var DEF = { v: 1, track: BED.TRACK_DEFAULT, vol: { music: MIX.MUSIC_DEFAULT, amb: MIX.AMB_DEFAULT, sfx: MIX.SFX_DEFAULT } };
  function loadSettings() {
    var o = JSON.parse(JSON.stringify(DEF)), s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; }
    if (s && s.v === 1) {
      if (s.track === 'A' || s.track === 'B') o.track = s.track;
      if (s.vol) for (var b in o.vol) if (typeof s.vol[b] === 'number' && isFinite(s.vol[b])) o.vol[b] = Math.max(0, Math.min(1, s.vol[b]));
    }
    return o;
  }
  function saveSettings() { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) { /* keep in memory */ } }
  var set = loadSettings();
  var urlTrack = q.music === 'a' ? 'A' : q.music === 'b' ? 'B' : null;
  var track = urlTrack || set.track;                       // the track in force (URL wins for this load only)
  var muted = false;
  var reduced = false;
  try { reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
  var rate = 1;

  // ---- capped log (never grows without bound in a long session) ----
  var logBuf = [];
  function log(rec) { logBuf.push(rec); if (logBuf.length > MIX.LOG_CAP) logBuf.splice(0, logBuf.length - MIX.LOG_CAP); }
  function now() { return performance.now(); }
  // S14 r2: FALLBACK ONLY (the game passes its frame time with the anchor). The document timeline's current frame time at the hand-over
  // (in an animation-frame callback it is that callback's timestamp; in a task after the rendering update it can already be the NEXT
  // frame's, verotty S14 r1 M1). null where the browser has no document timeline.
  function frameNow() { try { var tl = document.timeline, t = tl ? tl.currentTime : null; return typeof t === 'number' && isFinite(t) ? t : null; } catch (e) { return null; } }

  // ---- bed format: canPlayType first, the other format as a per-bed decode fallback ----
  function pickFormat() {
    if (q.bedfmt === 'opus' || q.bedfmt === 'aac') return { first: q.bedfmt, why: 'url' };
    var o = '', m = '';
    try { var a = document.createElement('audio'); o = a.canPlayType('audio/ogg; codecs="opus"'); m = a.canPlayType('audio/mp4; codecs="mp4a.40.2"'); } catch (e) {}
    if (o === 'probably') return { first: 'opus', why: 'opus=' + o + ' aac=' + m };
    if (m) return { first: 'aac', why: 'opus=' + (o || 'no') + ' aac=' + m };
    return { first: 'opus', why: 'opus=' + (o || 'no') + ' aac=' + (m || 'no') };
  }
  var fmt = pickFormat();

  // ---- graph ----
  var ctx = null, bus = {}, buf = {}, bedInfo = {}, ready = false, dataState = 'idle', bedSrc = { music: null, amb: null }, musicT0 = 0;
  var active = [], last = {}, burst = {}, pending = null, pendingFrame = null, jingleDone = false, unlocking = false, built = false, META = FILES, packsLoaded = [], filesLoaded = [], turboOn = false, ctxBefore = false;
  function busGain(b) { return muted ? 0 : set.vol[b] * set.vol[b]; }   // slider law: gain = slider^2
  function ceilGain() { var m = Math.max(set.vol.music * set.vol.music, set.vol.amb * set.vol.amb, set.vol.sfx * set.vol.sfx); return m > MIX.OUT_CEIL ? MIX.OUT_CEIL / m : 1; }
  function masterGain() { return dbg(MIX.MASTER_DB) * ceilGain(); }
  function applyGains() {
    if (!ctx || !bus.master) return; var t = ctx.currentTime;
    ['music', 'amb', 'sfx'].forEach(function (b) { bus[b].user.gain.setTargetAtTime(busGain(b), t, MIX.MUTE_TC); });
    if (!document.hidden) bus.master.gain.setTargetAtTime(masterGain(), t, MIX.MUTE_TC);   // the ceiling follows the sliders
  }
  // Inside the gesture only what iOS requires: create + resume the context and start one silent buffer (unlock()). The bus graph
  // and the data load run after the frame (afterFrame: requestAnimationFrame -> setTimeout 0), so they never share the tap's frame.
  function makeCtx() {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) { log({ warn: 'no AudioContext' }); return false; }
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { ctx = null; return false; } }
    return true;
  }
  function afterFrame(f) {
    var done = false, go = function () { if (!done) { done = true; f(); } };
    try { requestAnimationFrame(function () { setTimeout(go, 0); }); } catch (e) { /* no rAF */ }
    setTimeout(go, 100);                                   // a hidden tab has no rAF
  }
  function build() {
    bus.master = ctx.createGain(); bus.master.gain.value = masterGain(); bus.master.connect(ctx.destination);
    ['music', 'amb', 'sfx'].forEach(function (b) { bus[b] = { user: ctx.createGain() }; bus[b].user.gain.value = busGain(b); });
    bus.music.duckDraw = ctx.createGain(); bus.music.duckKey = ctx.createGain();
    bus.music.user.connect(bus.music.duckDraw); bus.music.duckDraw.connect(bus.music.duckKey); bus.music.duckKey.connect(bus.master);
    bus.amb.duckDraw = ctx.createGain(); bus.amb.user.connect(bus.amb.duckDraw); bus.amb.duckDraw.connect(bus.master);
    bus.sfx.user.connect(bus.master);
    return true;
  }
  // ---- B1 loader: binary files (no base64), one fetch per file, one decodeAudioData at a time (the decode runs off the main thread).
  // Only the canPlayType format is fetched for the beds; a bed whose file fails to load or decode is fetched once in the other format.
  // The SFX are format-independent WAV (the approved bytes), shared by both. Nothing here runs before the first trusted gesture.
  var yieldTask = (function () {
    if (typeof MessageChannel === 'function') { var ch = new MessageChannel(), q = []; ch.port1.onmessage = function () { var f = q.shift(); if (f) f(); }; return function (f) { q.push(f); ch.port2.postMessage(0); }; }
    return function (f) { setTimeout(f, 0); };
  })();
  function getBytes(rel) {                                // resolves to an ArrayBuffer or null (never rejects)
    var url = DATA_BASE + rel;
    return new Promise(function (res) {
      var fail = function (why) { log({ warn: 'file load failed', src: url, why: String(why) }); res(null); };
      try {
        if (typeof fetch === 'function') {
          fetch(url).then(function (r) { if (!r.ok) { fail('http ' + r.status); return null; } return r.arrayBuffer(); })
            .then(function (ab) { if (ab) { filesLoaded.push(rel); res(ab); } }, fail);
          return;
        }
        var x = new XMLHttpRequest(); x.open('GET', url); x.responseType = 'arraybuffer';
        x.onload = function () { if (x.status >= 200 && x.status < 300 && x.response) { filesLoaded.push(rel); res(x.response); } else fail('http ' + x.status); };
        x.onerror = function () { fail('xhr'); }; x.send();
      } catch (e) { fail(e && e.message || e); }
    });
  }
  function decodeAB(ab) {                                 // promise + callback forms (old Safari is callback-only)
    if (!ab) return Promise.resolve(null);
    return new Promise(function (res) {
      var done = false, fin = function (b) { if (!done) { done = true; res(b || null); } };
      try { var p = ctx.decodeAudioData(ab, fin, function () { fin(null); }); if (p && p.then) p.then(fin, function () { fin(null); }); } catch (e) { fin(null); }
    });
  }
  function seq(ids, fn) { return ids.reduce(function (p, id) { return p.then(function () { return fn(id); }); }, Promise.resolve()); }
  function loadSfx() {                                    // every SFX request starts at once; decodes follow in order, press tick first
    var ids = Object.keys(META.sfx), got = {};
    ids.forEach(function (id) { got[id] = getBytes(META.sfx[id].file); });
    return seq(ids, function (id) {
      return got[id].then(decodeAB).then(function (b) { buf[id] = b; if (!b) log({ warn: 'decode failed', id: id }); flushSuspended(); });
    });
  }
  function loadBed(id, f, isFallback) {                   // resolves true when decoded
    var e = META.beds[id] && META.beds[id][f]; if (!e) return Promise.resolve(false);
    return getBytes(e.file).then(decodeAB).then(function (b) {
      if (!b) { log({ warn: 'bed decode failed', id: id, fmt: f }); if (!bedInfo[id]) bedInfo[id] = { fmt: null, error: 'decode failed (' + f + ')' }; return false; }
      var W = META.wrap[f], LEN = META.beds[id].LEN, st = W.PRE / META.sr, en = Math.min(b.duration, (W.PRE + LEN) / META.sr);
      buf[id] = b; bedInfo[id] = { fmt: f, fallback: !!isFallback, length: b.length, sampleRate: b.sampleRate, channels: b.numberOfChannels,
        loopStart: st, loopEnd: en, loopLenS: en - st, expectedLoopLenS: LEN / META.sr };
      if (packsLoaded.indexOf(f) < 0) packsLoaded.push(f);
      startBeds(); emit();                                // a bed starts as soon as it is decoded (after the first gesture only)
      return true;
    });
  }
  function decodeAll() {                                  // resolves true when every file had its attempt (SFX, then beds)
    var first = fmt.first, other = first === 'aac' ? 'opus' : 'aac';
    var order = [BED.AMB, BED[track], BED[track === 'A' ? 'B' : 'A']].filter(function (id) { return META.beds[id]; });
    return loadSfx().then(function () {
      return seq(order, function (id) { return loadBed(id, first, false).then(function (ok) { return ok || loadBed(id, other, true); }); });
    }).then(function () { return Object.keys(META.sfx).some(function (id) { return !!buf[id]; }); });
  }
  function unlockIOS() {                                  // old iOS unlocks output only if a source starts inside the gesture
    try { var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(0); } catch (e) {}
  }
  // S10 M3 (coordinator, simulated phone test): the first tap must already sound. So the context and the bus graph are prepared
  // BEFORE any gesture, right after page load (the context starts 'suspended'; creating one needs no gesture in Chrome, Firefox or
  // Safari). The first gesture only calls resume() and starts one silent 1-sample buffer (old iOS).
  // B1 (orchestrator, Tim 2026-11-08: ~1 MB first load, sound "zo klein mogelijk"): the DATA is no longer fetched before the gesture.
  // The first trusted gesture starts the requests (startLoad, in the next task); a cue fired after the gesture while its file is still
  // loading waits in the same queue as a cue fired into a suspended context ('queued-data') and plays when its file is decoded if it
  // is at most MIX.RESUME_GRACE_MS old, else 'not-ready' (the S10 status for a cue without data). The press tick is decoded first.
  // Fallback: if the context cannot be created before the gesture (constructor throws / missing), it is created inside the
  // gesture as in M3 (on pointerup / touchend / click / keydown, never on pointerdown) and the graph follows after the frame.
  var DEFER_EV = /^(pointerdown|mousedown|touchstart)$/, prepared = false, iosDone = false;
  // S10 M3c: NO SOUND BEFORE THE FIRST GESTURE. The context may exist (and some browsers let it run) before any gesture, but
  // nothing starts until the first TRUSTED user gesture: the beds start after it (off the tap frame), and a cue fired before it
  // is dropped ('silent-pre-gesture'), never queued for later. The first tap's tick still plays: the capture listener below
  // (or the public unlock(), or fire() itself through window.event) marks the gesture before the game's own handler fires it.
  var GESTURE_EV = /^(pointerdown|pointerup|mousedown|mouseup|touchstart|touchend|keydown|click)$/, gestured = false;
  function markGesture(ev) {
    if (gestured || !ev || ev.isTrusted !== true || !GESTURE_EV.test(ev.type)) return;
    gestured = true; log({ cue: 'GESTURE', ev: ev.type, at: now() });
    startLoad();
    flushSuspended();
    afterFrame(function () { startBeds(); emit(); });
  }
  function graph() {                                     // the bus graph + the statechange hook, once; no data
    if (built) return true;
    try { build(); } catch (e) { dataState = 'error'; log({ warn: 'build', msg: String(e) }); emit(); return false; }
    built = true;
    try { ctx.addEventListener('statechange', function () { flushSuspended(); emit(); }); } catch (e) { ctx.onstatechange = function () { flushSuspended(); emit(); }; }
    emit(); return true;
  }
  function startData() {                                 // B1: only after the first trusted gesture
    if (unlocking || !gestured || !ctx) return;
    if (!graph()) { flushSuspended(); return; }          // dataState 'error' (graph): the queued cues become 'not-ready'
    unlocking = true;
    dataState = 'loading'; emit();
    decodeAll().then(function (ok) {
      if (!ok) { dataState = 'missing'; flushSuspended(); emit(); return; }
      dataState = 'ready'; ready = true; flushSuspended(); startBeds(); emit();
    }).catch(function (e) { dataState = 'error'; log({ warn: 'unlock chain', msg: String(e) }); flushSuspended(); emit(); });
  }
  function startLoad() {                                 // off the gesture handler, in the next task; 'loading' at once, so a cue the
    if (!ctx || unlocking || dataState !== 'idle') return;   // same gesture fires (the first tap's tick) waits for its file
    dataState = 'loading'; yieldTask(safe(startData));
  }
  function prepare() {                                   // no gesture: a suspended context + graph (B1: no data before the gesture)
    if (prepared || ctx) return; prepared = true;
    if (!makeCtx()) { log({ warn: 'no context before the gesture: fallback to the in-gesture path' }); return; }
    ctxBefore = true; graph();
  }
  function unlock() {
    if (!ctx) {                                            // fallback path only
      var ev = window.event; if (ev && DEFER_EV.test(ev.type)) return;
      if (!makeCtx()) return;
      try { ctx.resume(); } catch (e) {}
      unlockIOS(); iosDone = true;
      afterFrame(startData);
      return;
    }
    if (ctx.state !== 'running' && !document.hidden) {
      try { var p = ctx.resume(); if (p && p.then) p.then(function () { flushSuspended(); emit(); }, function () {}); } catch (e) {}
      if (!iosDone) { unlockIOS(); iosDone = true; }
    }
  }

  // ---- beds: free-running loops; music A/B = 400 ms equal-power crossfade at the SAME loop phase ----
  function loopSrc(id, dest, phaseS) {
    var b = buf[id], L = bedInfo[id]; if (!b || !L) return null;
    var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = L.loopStart; s.loopEnd = L.loopEnd;
    var off = L.loopStart + ((phaseS || 0) % L.loopLenS + L.loopLenS) % L.loopLenS;
    s.connect(g); g.connect(dest); s.start(ctx.currentTime + 0.02, off); return { s: s, g: g, id: id };
  }
  function startBeds() {                                  // B1: each bed starts once ITS file is decoded (amb, then the track in force)
    if (!ctx || !gestured || !bus.master) return;         // M3c: never before the first gesture
    if (!bedSrc.amb) bedSrc.amb = loopSrc(BED.AMB, bus.amb.user, 0);
    if (!bedSrc.music) { musicT0 = ctx.currentTime + 0.02; bedSrc.music = loopSrc(BED[track], bus.music.user, 0); }
    else if (bedSrc.music.id !== BED[track]) switchTo(track);   // the switch was pressed before that track was decoded
  }
  function switchTo(tr) {
    if (!ctx || !bedSrc.music || bedSrc.music.id === BED[tr]) return;   // a track not decoded yet: loopSrc() -> null, startBeds() retries
    var t = ctx.currentTime, old = bedSrc.music, nu = loopSrc(BED[tr], bus.music.user, t - musicT0 + 0.02); if (!nu) return;
    var n = 32, up = new Float32Array(n), dn = new Float32Array(n);
    for (var i = 0; i < n; i++) { var x = i / (n - 1); up[i] = Math.sin(x * Math.PI / 2); dn[i] = Math.cos(x * Math.PI / 2); }
    nu.g.gain.setValueCurveAtTime(up, t + 0.02, BED.SWITCH_S); old.g.gain.setValueCurveAtTime(dn, t + 0.02, BED.SWITCH_S);
    old.s.stop(t + 0.03 + BED.SWITCH_S); bedSrc.music = nu;
  }
  function setMusic(v) {
    var tr = String(v).toUpperCase(); if (tr !== 'A' && tr !== 'B') return false;
    track = tr; set.track = tr; saveSettings(); switchTo(tr); emit(); return true;
  }

  // ---- one-shots: anchor -> offset -> audio clock; lateness drops; spacing / voice cap: CHOKE for the event cues (S11b), drop for the rest ----
  // S14 r2: frameTs (optional) = the game's time of the visible frame the next cue belongs to (a requestAnimationFrame timestamp). It is
  // only compared for equality with other cues' frames (the burst count); never a value, never an amplitude. Not a finite number = absent.
  function anchor(t0, frameTs) {
    var n = now();
    pendingFrame = typeof frameTs === 'number' && isFinite(frameTs) ? frameTs : null;
    if (typeof t0 !== 'number' || !isFinite(t0) || t0 < n - MIX.ANCHOR_PAST_MS || t0 > n + MIX.ANCHOR_FUTURE_MS) {
      pending = null; log({ warn: 'anchor rejected', t0: t0, at: n }); return false;
    }
    pending = t0; return true;
  }
  var suspQ = [];                                        // cues fired while the context is not yet running (first gesture)
  // M3c CANCEL: every play*() returns a frozen handle { cancel(), status() }; KenoAudio.cancel(handle) does the same. A handle
  // carries no input (RG-C5 is about inputs: the play functions stay zero-parameter). HANDLES maps a handle to its queue entry.
  var HANDLES = typeof WeakMap === 'function' ? new WeakMap() : null;
  var NOOP = F({ cancel: function () { return false; }, status: function () { return 'none'; } });
  function mkHandle(box, rec) {
    var h = F({ cancel: function () { try { return cancelQ(box.q); } catch (e) { return false; } }, status: function () { return rec.status; } });
    if (HANDLES) HANDLES.set(h, box); return h;
  }
  function fire(name) {
    var t0 = pending, fr = pendingFrame; pending = null; pendingFrame = null;
    var src = fr != null ? 'game' : (fr = frameNow()) != null ? 'timeline' : 'none';   // S14 r2: the game's frame; the timeline only as a fallback
    var c = CUE[name], T = turboOn && TURBO[name] ? TURBO[name] : null, file = (T && T.file) || c.file;
    var r = reduced, off = r ? c.OFF_RM : c.OFF, rec = { cue: name, t0: t0, rm: r, turbo: turboOn, rate: rate, at: now(), frame: fr, frameSrc: src };
    log(rec);
    var box = { q: null }, h = mkHandle(box, rec);
    if (t0 == null) t0 = rec.at;
    if (off == null) { rec.status = 'silent-rm'; return h; }
    if (!gestured) markGesture(window.event);             // a game handler that runs before our capture listener
    if (!gestured) { rec.status = 'silent-pre-gesture'; return h; }
    if (name === 'JINGLE') { if (jingleDone) { rec.status = 'once-per-round'; return h; } jingleDone = true; }
    var q = { name: name, c: c, file: file, MAXV: T ? T.MAX : c.MAX, SP: T ? T.SPACING : c.SPACING, turbo: turboOn, rec: rec, tDoc: t0 + off / rate };
    rec.tDoc = q.tDoc; box.q = q;
    if (!ctx || !bus.master || !buf[file]) {
      if (ctx && bus.master && dataState === 'loading') {   // B1: its file is on the way (first gesture): wait like a suspended cue
        rec.status = 'queued-data'; rec.queued = true; suspQ.push(q); if (suspQ.length > 16) { suspQ.shift().rec.status = 'dropped-queue'; }
        return h;
      }
      rec.status = 'not-ready'; if (name === 'JINGLE') jingleDone = false; box.q = null; return h;
    }
    if (ctx.state !== 'running') {                        // suspended: queue until the gesture's resume completes (RESUME_GRACE_MS)
      rec.status = 'queued-resume'; rec.queued = true; suspQ.push(q); if (suspQ.length > 16) { suspQ.shift().rec.status = 'dropped-queue'; }
      return h;
    }
    schedule(q, MIX.LATE_PLAY_MS);
    return h;
  }
  // cancel a cue that has not started yet: a queued one leaves the queue; a scheduled one is stopped before its start (it never
  // sounds), its voice slot and its spacing mark are given back (so a re-timed copy of it is not dropped for spacing), a jingle
  // gives back its once-per-round slot, and a HIT / HINGE key duck is taken back. A cue already sounding is left alone: false.
  function cancelQ(q) {
    if (!q || q.done) return false;
    var i = suspQ.indexOf(q), v = q.v;
    if (i >= 0) suspQ.splice(i, 1);
    else {
      if (!ctx || !v || v.cancelled || active.indexOf(v) < 0 || v.start <= ctx.currentTime) return false;
      try { v.s.stop(); } catch (e) {}                    // stop before the start time: the source never plays
      v.cancelled = true; active = active.filter(function (x) { return x !== v; });
      if (last[q.name] === v.target) last[q.name] = v.prevLast;
      unchoke(v);                                         // S11b: an older voice it had faded sounds on as before
      if (q.name === 'HIT' || q.name === 'HINGE') reduck(v.start);
    }
    if (q.name === 'JINGLE') jingleDone = false;
    q.done = true; q.rec.status = 'cancelled'; q.rec.cancelledAt = now();
    log({ cue: q.name, status: 'cancel', startsInMs: v && ctx ? Math.round((v.start - ctx.currentTime) * 1000) : null });
    return true;
  }
  function cancel(h) { var b = HANDLES && h ? HANDLES.get(h) : null; return b ? cancelQ(b.q) : false; }
  function flushSuspended() {
    if (!ctx || !gestured || ctx.state !== 'running' || !suspQ.length) return;
    var q = suspQ; suspQ = [];
    q.forEach(function (x) {
      var old = now() - x.rec.at > MIX.RESUME_GRACE_MS;
      if (!buf[x.file]) {                                  // B1: still no data for it
        if (!old && dataState === 'loading') { suspQ.push(x); return; }
        x.rec.status = 'not-ready'; if (x.name === 'JINGLE') jingleDone = false; return;
      }
      if (old) { x.rec.status = 'dropped-suspended'; return; }
      schedule(x, MIX.RESUME_GRACE_MS);
    });
  }
  function schedule(q, lateOk) {
    var rec = q.rec, name = q.name, file = q.file, tDoc = q.tDoc;
    var meta = (META && META.sfx[file]) || {}, onsetIn = meta.onset_in_file_ms || 0;
    // clock map: getOutputTimestamp pairs a context time with the performance time at which it is HEARD
    var ts = ctx.getOutputTimestamp ? ctx.getOutputTimestamp() : null, n = now(), okTs = ts && ts.contextTime > 0 && ts.performanceTime > 0;
    // M3c: without an output timestamp, ctx.currentTime is HEARD one output latency from now, so the latency goes on the heard
    // side of the pair (pT): counted once here, and zero on the timestamp path (performanceTime already includes it).
    var latS = okTs ? 0 : (ctx.outputLatency || ctx.baseLatency || 0);
    var cT = okTs ? ts.contextTime : ctx.currentTime, pT = okTs ? ts.performanceTime : n + latS * 1000;
    var target = cT + (tDoc - onsetIn - MIX.LAT_MS - pT) / 1000, late = n - tDoc;
    rec.clock = okTs ? 'ts' : 'fallback'; rec.latS = latS; rec.cT = cT; rec.pT = pT; rec.nS = n; rec.onsetIn = onsetIn; rec.target = target;
    if (late > lateOk) { rec.status = 'dropped-stale'; rec.staleMs = late; return; }
    var when = Math.max(target, ctx.currentTime);        // a slightly late cue plays at once
    var L = last[name], ck = CHOKE.CUES.indexOf(name) >= 0, cnow = ctx.currentTime;
    active = active.filter(function (v) { return v.end > cnow; });
    var mine = active.filter(function (v) { return v.cue === name; }), choked = [];
    if (ck) {
      // S14 BURST RULE (TIM RULING 2026-10-01): count the same-cue onsets of ONE visible frame; only the 5th and later may drop.
      // S14 r2: same frame = the same GAME frame time (rec.frameSrc 'game', anchor(t0, frameTs)): keyed on that value alone, however far
      // apart the hand-over tasks run. Fallback (counted): the same document-timeline frame at the hand-over AND an intended time less
      // than MIN_GAP_MS from the group's first cue (the S14 r1 guess). Never a game frame with a timeline one. No frame = its own group.
      var B = burst[name], K = burstCount(name), same = !!B && B.src === rec.frameSrc && B.frame === rec.frame;
      if (rec.frameSrc === 'timeline') { K.frameFallback++; same = same && Math.abs(tDoc - B.tDoc) < CHOKE.MIN_GAP_MS; }
      else if (rec.frameSrc === 'none') { K.frameNone++; same = false; }
      if (same) B.n++; else B = burst[name] = { frame: rec.frame, src: rec.frameSrc, tDoc: tDoc, n: 1 };
      rec.frameRank = B.n;
      if (B.n > CHOKE.BURST_PER_FRAME) { K.droppedBurst++; rec.status = 'dropped-burst'; return; }
      // CHOKE (S11b): flam floor first (only later, bounded), then fade every same-cue voice that started less than SPACING before
      var lastStart = mine.reduce(function (m, v) { return Math.max(m, v.start); }, -Infinity), w0 = when, plan = null;
      if (lastStart > when - CHOKE.MIN_GAP_MS / 1000) {
        var shifted = lastStart + CHOKE.MIN_GAP_MS / 1000;
        // S11t9: the bound is on the delay the SPREAD adds (shifted - when, when = max(intended, now)), not on shifted - intended: a cue
        // handed over 'now' already has an intended time ~ one output latency (40 ms) in the past, so the old bound dropped the 3rd of
        // three lids shown in one frame (verified in the S11t9 game runs). Now 4 same-frame onsets always fit (placed +0/+30/+60/+90;
        // a later spread may move the ones not yet started to equal steps, S14 r4).
        // S14: past the bound the cue is no longer dropped (that was a TIME rule, wider than the ruling): spreadPlan() (S14 r3) places it
        // and every not-yet-started cue kept the same way, in landing order, in equal steps, each within LATE_PLAY_MS of its own earliest
        // start, so the lag never adds up over following frames or rounds.
        if ((shifted - when) * 1000 > MIX.LATE_PLAY_MS) {
          rec.spreadCapped = true; K.spreadCapped++; plan = spreadPlan(mine, when);
          if (plan) when = plan.at(plan.n - 1);
          else { when = when + MIX.LATE_PLAY_MS / 1000; rec.orderBound = true; K.orderBound++; }   // no room after the earlier onsets: the bound wins
        }
        else when = shifted;
        rec.shiftMs = Math.round((when - w0) * 1000);
      }
      if (plan) respread(plan);                            // the earlier kept-by-spread cues move to their new equal steps first
      choked = chokeSet(q, when);
      if (!choked) { rec.status = 'dropped-global'; return; }
    } else {
      if (L != null && (target - L) * 1000 < q.SP - 0.5) { rec.status = 'dropped-spacing'; return; }   // spacing on the INTENDED start
      if (mine.filter(function (v) { return v.end > when; }).length >= q.MAXV) { rec.status = 'dropped-voices'; return; }
      if (active.filter(function (v) { return v.end > when; }).length >= (q.turbo ? TURBO.SFX_VOICES : MIX.SFX_VOICES)) { rec.status = 'dropped-global'; return; }
    }
    startVoice(q, when, choked, target, L, w0);
    if (plan) rec.spread = { s: plan.s, g: plan.g, n: plan.n, k: plan.n - 1 };
  }
  // CHOKE (S11b) for a CHOKE cue starting at `when`: every same-cue voice that started less than SPACING before it, the oldest while the
  // voice cap is full, and the oldest CHOKE voice while the global cap is full (null: none to steal -> 'dropped-global', as before).
  function chokeSet(q, when) {
    var cnow = ctx.currentTime, choked = [];
    active = active.filter(function (v) { return v.end > cnow; });
    var mine = active.filter(function (v) { return v.cue === q.name; });
    mine.forEach(function (v) { if (v.start < when && (when - v.start) * 1000 < q.SP - 0.5) choked.push(v); });
    var left = mine.filter(function (v) { return choked.indexOf(v) < 0 && v.end > when; }).sort(function (a, b) { return a.start - b.start; });
    while (left.length >= q.MAXV) choked.push(left.shift());   // voice cap full: steal the oldest, never drop the new onset
    var others = active.filter(function (v) { return choked.indexOf(v) < 0 && v.end > when; }), cap = q.turbo ? TURBO.SFX_VOICES : MIX.SFX_VOICES;
    if (others.length >= cap) {                          // global cap: steal the oldest CHOKE-cue voice; none -> drop as before
      var st = others.filter(function (v) { return CHOKE.CUES.indexOf(v.cue) >= 0; }).sort(function (a, b) { return a.start - b.start; });
      if (!st.length) return null; choked.push(st[0]);
    }
    return choked;
  }
  function startVoice(q, when, choked, target, L, w0) {
    var rec = q.rec, name = q.name, file = q.file;
    var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[file]; g.gain.value = q.c.GAIN;   // the ONLY gain: the frozen const
    s.connect(g); g.connect(bus.sfx.user);
    when = Math.max(when, ctx.currentTime);               // S11t9: the time it REALLY starts (a past `when` starts now), read right before start()
    s.start(when);
    var v = { cue: name, s: s, g: g, rec: rec, start: when, end: when + s.buffer.duration, target: target, prevLast: L, chokes: [],
      q: q, w0: w0, capped: !!rec.spreadCapped }; active.push(v); last[name] = target; q.v = v;
    s.onended = function () { active = active.filter(function (x) { return x !== v; }); };
    choked.forEach(function (o) { chokeVoice(o, when, v); });
    if (rec.firstWhen == null) rec.firstWhen = when;     // S14 r4: its first start (a later respread may move it; regression line)
    rec.status = 'played'; rec.when = when; rec.gain = q.c.GAIN; rec.file = file; rec.lateMs = Math.max(0, Math.round((when - target) * 1000));
    if (choked.length) rec.choked = choked.length; else delete rec.choked;
    if (name === 'HIT' || name === 'HINGE') keyDuck(when);
  }
  // S14 r3/r4 (verotty S14 r2: two kept onsets 0.0 ms apart; verotty S14 r3 F2: a flam-placed cue near `hi` that never moved left a
  // window of 0.26 ms; F3: no lookahead before stopping a voice). A cue whose flam floor lies more than LATE_PLAY_MS after `when` (its
  // earliest start, = max(intended, now)) is placed TOGETHER with every same-cue voice that has NOT started yet, however it was placed
  // (flam floor or an earlier spread; "movable"). Not movable = started, or starting within the lookahead `lead` (below): a = the latest
  // start of those (none: no lower bound from it). Cue k = 0..n-1 in landing order (the movable ones by start, the new one last),
  // w_k = its own earliest start, hi_k = w_k + LATE_PLAY_MS, start_k = s + k g. The constraints: w_k <= start_k <= hi_k (never before
  // its own picture, never more than LATE_PLAY_MS after it), s >= a + g (an equal step after the last onset that does not move),
  // s >= now + lead (every moved source starts after the lookahead). They give, for every pair k < j,
  //   g <= (hi_j - w_k) / (j - k),  g >= (w_j - hi_k) / (j - k),  g <= (hi_j - a) / (j + 1),  g <= (hi_j - now - lead) / j,
  // and g is the LARGEST equal step they allow; s = the earliest start that step allows. Cues that share one window (one instant: equal
  // w, hi) with no onset before them: g = LATE_PLAY_MS / (n - 1) (a round of 10: 11.1 ms); after a fixed onset at w: (hi - a) / n
  // (10 ms). No step fits -> the OLDEST movable keeps its place (it joins `a`) and the rest are planned again; none left and still no
  // step -> null: the cue starts at its bound, counted (state().burst.orderBound). Onset times and a count only (RG-C5).
  // `lead` (F3, measured in headless Chrome 2026-10-03, 48 kHz, baseLatency 0.01 s): the main thread reads ctx.currentTime in steps
  // of one render quantum (128 frames = 2.67 ms) but up to 10.67 ms at once (4 quanta rendered in one burst = ceil(baseLatency /
  // quantum) quanta), so the audio thread may already be that far past `now`; a stop() lands at the next quantum boundary. lead = one
  // quantum + ceil(baseLatency / quantum) quanta = 2.67 + 10.67 = 13.33 ms here; computed per context, never a fixed number.
  // S14 r5 (verotty r4: `baseLatency || 0` collapsed to one quantum where a browser does not report baseLatency): the render-burst term
  // uses ctx.baseLatency when reported, else ctx.outputLatency when reported (larger: it also holds the device buffer after rendering,
  // so it only over-covers), else 0 = one quantum only (older Safari / some Firefox report neither: MODULE.md §7.10 residual).
  function lookahead() {
    var qn = 128 / ctx.sampleRate, lat = ctx.baseLatency > 0 ? ctx.baseLatency : ctx.outputLatency > 0 ? ctx.outputLatency : 0;
    return qn + Math.ceil(lat / qn - 1e-9) * qn;
  }
  function spreadPlan(mine, when) {
    var cnow = ctx.currentTime, LATE = MIX.LATE_PLAY_MS / 1000, lead = lookahead(), E = 1e-9;
    var mov = mine.filter(function (v) { return v.start > cnow + lead; });
    var a = mine.filter(function (v) { return mov.indexOf(v) < 0; }).reduce(function (m, v) { return Math.max(m, v.start); }, -Infinity);
    mov = mov.filter(function (v) { return v.start > a; }).sort(function (x, y) { return x.start - y.start; });
    for (;;) {
      var w = mov.map(function (v) { return v.w0; }).concat([when]), n = w.length, gHi = Infinity, gLo = 0, j, k;
      for (j = 0; j < n; j++) {
        var hj = w[j] + LATE;
        if (a > -Infinity) gHi = Math.min(gHi, (hj - a) / (j + 1));
        if (j > 0) gHi = Math.min(gHi, (hj - cnow - lead) / j);
        for (k = 0; k < j; k++) { gHi = Math.min(gHi, (hj - w[k]) / (j - k)); gLo = Math.max(gLo, (w[j] - (w[k] + LATE)) / (j - k)); }
      }
      if (n === 1) gHi = Math.min(gHi, LATE);               // a lone cue: any step; its start is s itself
      if (gHi > 0 && gHi >= gLo - E) {
        var g = gHi, s = Math.max(a > -Infinity ? a + g : -Infinity, cnow + lead), ok = true;
        for (k = 0; k < n; k++) s = Math.max(s, w[k] - k * g);
        for (k = 0; k < n; k++) if (s + k * g > w[k] + LATE + E) ok = false;
        if (ok) return { mov: mov, s: s, g: g, n: n, at: function (i) { return s + i * g; } };
      }
      if (!mov.length) return null;
      a = Math.max(a, mov.shift().start);                // the oldest movable keeps its place; the rest are planned again after it
    }
  }
  function respread(plan) {
    for (var i = plan.mov.length - 1; i >= 0; i--) {     // newest first: its unchoke gives the older ones their gain back before they move
      var v = plan.mov[i];
      try { v.s.stop(); } catch (e) {}                    // starts after now + lookahead: it never sounds
      v.moved = true; active = active.filter(function (x) { return x !== v; });
      unchoke(v);
      if (v.cue === 'HIT' || v.cue === 'HINGE') reduck(v.start);
    }
    plan.mov.forEach(function (v, k) {
      var q = v.q, r = q.rec, t = plan.at(k), ch = chokeSet(q, t), K = burstCount(q.name);
      K.respread++; r.respread = (r.respread || 0) + 1;
      if (!ch) { r.status = 'dropped-global'; return; }
      startVoice(q, t, ch, v.target, v.prevLast, v.w0);
      r.shiftMs = Math.round((r.when - v.w0) * 1000); r.spread = { s: plan.s, g: plan.g, n: plan.n, k: k };
    });
  }
  // S14 r2/r3: per-cue counters since page load (diagnostics only, never read by the rule): dropped-burst, kept by spreadPlan(), moved
  // again by a later spread (respread), started at its bound (orderBound), and the burst checks without a game frame (timeline / none).
  var burstN = {};
  function burstCount(name) { return burstN[name] || (burstN[name] = { droppedBurst: 0, spreadCapped: 0, respread: 0, orderBound: 0, frameFallback: 0, frameNone: 0 }); }
  // fade an older voice to 0 (linear). With F = start + FLOOR_MS, `at` = the new onset, now = ctx.currentTime:
  //   F > at - FADE_MS : a = max(now, F),                 b = a + FADE_MS            (floor branch: the fade waits for the floor, the voices overlap)
  //   else             : a = max(start, now, at - FADE_MS), b = max(at, a + FADE_MIN_MS)  (onset branch: ends AT `at`, but never sooner than
  //                      FADE_MIN_MS after a: with now >= at - FADE_MIN_MS it runs FADE_MIN_MS + (now - at) past `at`, else 0)
  // F at / past the natural end = never faded. Worked table + the 8.8 ms question: MODULE.md §7.8 rule 3. The gain
  // is never above the voice's own const CUE[name].GAIN. The source keeps running silent to its natural end (no second stop() call), so a
  // cancel of the new voice before its start can give the old one back (unchoke restores that frozen const, never more).
  function chokeVoice(o, at, by) {
    if (o.choke) return;
    var t = ctx.currentTime, fl = o.start + (CHOKE.FLOOR_MS[o.cue] || 0) / 1000, a, b;
    if (fl >= o.end) return;                              // the floor is at / past its natural end: it plays out (turbo lid 75 ms)
    if (fl > at - CHOKE.FADE_MS / 1000) { a = Math.max(t, fl); b = a + CHOKE.FADE_MS / 1000; }   // S11t9: not before its peak; overlap
    else { a = Math.max(o.start, t, at - CHOKE.FADE_MS / 1000); b = Math.max(at, a + CHOKE.FADE_MIN_MS / 1000); }
    try { o.g.gain.cancelScheduledValues(a); o.g.gain.setValueAtTime(o.rec.gain, a); o.g.gain.linearRampToValueAtTime(0, b); } catch (e) { return; }
    o.choke = { a: a, b: b, natEnd: o.end, by: by }; o.end = b; by.chokes.push(o);
    o.rec.chokeFrom = Math.round((a - o.start) * 1000);   // ms from its real start: full level until chokeFrom, 0 at chokedAt
    o.rec.chokedAt = Math.round((b - o.start) * 1000);
  }
  function unchoke(by) {                                  // the choker was cancelled before its start: give the older voices back
    var t = ctx.currentTime;
    (by.chokes || []).forEach(function (o) {
      if (!o.choke || o.choke.natEnd <= t) return;
      try {
        if (o.choke.a > t) o.g.gain.cancelScheduledValues(o.choke.a);   // the fade has not begun: remove it
        else {                                            // S11t9: mid-fade or after it (the source runs on silent): ramp back up in FADE_MIN_MS
          var gp = o.g.gain;
          if (gp.cancelAndHoldAtTime) gp.cancelAndHoldAtTime(t); else { gp.cancelScheduledValues(t); gp.setValueAtTime(gp.value, t); }
          gp.linearRampToValueAtTime(o.rec.gain, t + CHOKE.FADE_MIN_MS / 1000);
        }
      } catch (e) { return; }
      o.end = o.choke.natEnd; o.choke = null; delete o.rec.chokedAt; delete o.rec.chokeFrom; o.rec.unchoked = true; if (active.indexOf(o) < 0) active.push(o);
    });
  }
  function keyDuck(t) {
    var g = bus.music.duckKey.gain; g.cancelScheduledValues(t); g.setTargetAtTime(dbg(DUCK.KEY_MUSIC_DB), t, DUCK.KEY_ATTACK_TC);
    g.setTargetAtTime(1, t + DUCK.KEY_HOLD_S, DUCK.KEY_RELEASE_TC);
  }
  function reduck(t0) {                                   // a cancelled HIT / HINGE: drop its duck, keep the other voices' ducks
    var g = bus.music.duckKey.gain, t = Math.max(t0, ctx.currentTime), rel = t;
    var keys = active.filter(function (v) { return v.cue === 'HIT' || v.cue === 'HINGE'; });
    keys.forEach(function (v) { if (v.start < t) rel = Math.max(rel, v.start + DUCK.KEY_HOLD_S); });
    g.cancelScheduledValues(t); g.setTargetAtTime(1, rel, DUCK.KEY_RELEASE_TC);
    keys.filter(function (v) { return v.start >= t; }).sort(function (a, b) { return a.start - b.start; }).forEach(function (v) { keyDuck(v.start); });
  }
  function commit() {                                     // a round starts: one draw duck; the once-per-round jingle flag resets
    jingleDone = false; pending = null; pendingFrame = null;
    try { turboOn = document.documentElement.classList.contains('turbo'); } catch (e) { turboOn = false; }
    log({ cue: 'COMMIT', at: now(), turbo: turboOn });
    if (!ctx || !bus.master) return; var t = ctx.currentTime;
    bus.music.duckDraw.gain.setTargetAtTime(dbg(DUCK.DRAW_MUSIC_DB), t, DUCK.DRAW_ATTACK_TC);
    bus.amb.duckDraw.gain.setTargetAtTime(dbg(DUCK.DRAW_AMB_DB), t, DUCK.DRAW_ATTACK_TC);
  }
  function rearm() {
    turboOn = false; log({ cue: 'REARM', at: now() });
    if (!ctx || !bus.master) return; var t = ctx.currentTime;
    bus.music.duckDraw.gain.setTargetAtTime(1, t, DUCK.DRAW_RELEASE_TC); bus.amb.duckDraw.gain.setTargetAtTime(1, t, DUCK.DRAW_RELEASE_TC);
  }

  // ---- hidden tab: stop one-shots, ramp master down, suspend; resume on show (beds keep their phase) ----
  function hide() {
    if (!ctx || !bus.master) return; var t = ctx.currentTime;
    active.forEach(function (v) { try { v.s.stop(); } catch (e) {} }); active = [];
    bus.master.gain.cancelScheduledValues(t); bus.master.gain.setTargetAtTime(0, t, MIX.HIDE_RAMP_S / 3);
    setTimeout(function () { if (document.hidden && ctx) ctx.suspend(); }, 40);
  }
  function show() {
    if (!ctx || !bus.master) return;
    ctx.resume().then(function () { var t = ctx.currentTime; bus.master.gain.cancelScheduledValues(t); bus.master.gain.setTargetAtTime(masterGain(), t, MIX.SHOW_RAMP_S / 3); }, function () {});
  }
  var inited = false;
  function init() {
    if (inited) return; inited = true;
    ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'].forEach(function (ev) { document.addEventListener(ev, safe(function (e) { markGesture(e); unlock(); }), true); });
    document.addEventListener('visibilitychange', safe(function () { if (document.hidden) hide(); else show(); }));
    addEventListener('pagehide', safe(hide));
    var go = function () { afterFrame(safe(prepare)); };   // after load, off the load frame
    if (document.readyState === 'complete') go(); else addEventListener('load', go);
  }

  // ---- settings ----
  var listeners = [];
  function state() {
    return { version: VERSION, ctx: ctx ? ctx.state : 'none', data: dataState, ready: ready, track: track, trackStored: set.track,
      trackFromUrl: urlTrack, reduced: reduced, gestured: gestured, turbo: turboOn, ctxBeforeGesture: ctxBefore, queued: suspQ.length, outCeilGain: ceilGain(), masterGain: masterGain(), muted: muted, rate: rate, vol: JSON.parse(JSON.stringify(set.vol)),
      bedFormat: fmt.first, bedFormatWhy: fmt.why, packsLoaded: packsLoaded.slice(), files: filesLoaded.slice(), beds: JSON.parse(JSON.stringify(bedInfo)),
      sampleRate: ctx ? ctx.sampleRate : null, baseLatency: ctx ? ctx.baseLatency : null, outputLatency: ctx ? ctx.outputLatency : null,
      burst: JSON.parse(JSON.stringify(burstN)) };
  }
  function emit() { var s = state(); listeners.forEach(function (f) { try { f(s); } catch (e) {} }); }
  // RUSTIG from the switch on (coordinator S10 M3): cues are scheduled ahead, so a switch INTO reduced motion stops every
  // scheduled or sounding one-shot whose cue is silent under RM (OFF_RM null: BREAK, LAND, UNPICK, SINK). Not started yet ->
  // it never starts; already sounding -> a 3 ms fade then stop (no click). Every kept cue is left exactly as it is.
  function setReduced(on) {
    var was = reduced; reduced = !!on;
    if (reduced && !was && ctx) {
      var t = ctx.currentTime;
      active.forEach(function (v) {
        if (CUE[v.cue].OFF_RM !== null) return;
        try { if (v.start > t) v.s.stop(); else { v.g.gain.setTargetAtTime(0, t, MIX.RM_CANCEL_TC); v.s.stop(t + 6 * MIX.RM_CANCEL_TC); } } catch (e) {}
        v.cancelled = true; v.rec.status = 'cancelled-rm'; v.rec.cancelledAt = now();
        log({ cue: v.cue, status: 'cancel-rm', startsInMs: Math.round((v.start - t) * 1000) });
      });
      active = active.filter(function (v) { return !v.cancelled; });
      suspQ = suspQ.filter(function (x) { if (CUE[x.name].OFF_RM !== null) return true; x.rec.status = 'cancelled-rm'; return false; });
    }
    emit();
  }
  function setMuted(on) { muted = !!on; applyGains(); emit(); }
  function setVolume(b, v) { if (!set.vol.hasOwnProperty(b) || typeof v !== 'number' || !isFinite(v)) return false; set.vol[b] = Math.max(0, Math.min(1, v)); saveSettings(); applyGains(); emit(); return true; }
  function setRate(r) { if (typeof r !== 'number' || !isFinite(r)) return false; rate = Math.max(MIX.RATE_MIN, Math.min(MIX.RATE_MAX, r)); return true; }

  function safe(f) { return function () { try { return f.apply(null, arguments); } catch (e) { log({ warn: 'caught', msg: String(e && e.message || e) }); } }; }
  function cue(name) { var f = function () { try { return fire(name) || NOOP; } catch (e) { log({ warn: 'caught', cue: name, msg: String(e && e.message || e) }); return NOOP; } }; return f; }
  var playCoinJingle = cue('JINGLE');                   // the round's one win sound; playWin is the SAME function object

  init();
  window.KenoAudio = F({
    VERSION: VERSION, CUE: CUE, TURBO: TURBO, CHOKE: CHOKE, BED: BED, DUCK: DUCK, MIX: MIX, KEY: KEY,
    init: safe(init), unlock: safe(function () { markGesture(window.event); unlock(); }),
    cancel: function (h) { try { return cancel(h); } catch (e) { return false; } }, anchor: function (t0, frameTs) { try { return anchor(t0, frameTs); } catch (e) { return false; } },
    commit: safe(commit), rearm: safe(rearm),
    setMusic: safe(setMusic), getMusic: function () { return track; }, setReduced: safe(setReduced),
    setMuted: safe(setMuted), isMuted: function () { return muted; }, setVolume: safe(setVolume), getVolume: function (b) { return set.vol[b]; },
    setRate: safe(setRate),
    // zero-parameter play functions (function.length === 0; none reads its arguments); each returns a cancel handle (M3c)
    playPress: cue('PRESS'), playRaftBreak: cue('BREAK'), playBoatLand: cue('LAND'), playUnpick: cue('UNPICK'),
    playCannon: cue('CANNON'), playDrawnSplash: cue('DRAWN'), playBoatHit: cue('HIT'), playChestSurface: cue('CHEST'),
    playBoatSink: cue('SINK'), playLidHinge: cue('HINGE'), playCoinJingle: playCoinJingle, playWin: playCoinJingle,
    state: state, onChange: function (f) { if (typeof f === 'function') { listeners.push(f); try { f(state()); } catch (e) {} } },
    log: function () { return logBuf.slice(); },
    _buffer: function (id) { return buf[id] || null; },    // test page only (seam + level readout)
    _voices: function () { return active.map(function (v) { return { cue: v.cue, gain: v.g.gain.value, start: v.start, end: v.end, file: v.rec.file }; }); },
    _ctx: function () { return ctx; },                     // test page / probes only (suspend to exercise the first-gesture queue)
    _beds: function () { return { music: bedSrc.music && bedSrc.music.id, musicT0: musicT0, ctxNow: ctx ? ctx.currentTime : null }; }
  });
})();
