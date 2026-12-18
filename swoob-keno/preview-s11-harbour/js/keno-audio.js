/* SWOOB KENO · js/keno-audio.js — the game's audio layer (S10). Built from audio-concept-s9/web/s9audio.js; API in
 * audio-concept-s9/MODULE.md. Classic script (no import/export) so it works over file:// in every browser; it defines
 * window.KenoAudio. The sound data (js/keno-audio-data-opus.js OR -aac.js, base64) is loaded lazily after the first gesture.
 *
 * RG-C5, structural:
 *  - ONE frozen CUE table holds every gain, voice cap, spacing and offset (the S9 table, unchanged: cannon C 0.80, HIT 0.75
 *    with no boost). A frozen TURBO table holds only turbo caps / spacing and the 75 ms turbo lid file, never a gain.
 *    Every play*() takes ZERO parameters and never reads `arguments`.
 *  - No input carries amplitude, length or count. anchor(t0) carries only a time; setRate() only the global presentation speed.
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
  var KEY = 'swoobKeno.audio.v1';                         // per-viewer settings (music test switch + bus volumes)
  var VERSION = 'keno-audio S10 M3c 2026-09-28';
  var dbg = function (d) { return Math.pow(10, d / 20); };

  // ---- where the data file lives: next to this script (works for js/ in the game and ../js/ from the test page) ----
  var selfSrc = (document.currentScript && document.currentScript.src) || '';
  var DATA_BASE = selfSrc ? selfSrc.replace(/keno-audio\.js(\?[^#]*)?(#.*)?$/, 'keno-audio-data-') : 'js/keno-audio-data-';   // + 'opus.js' | 'aac.js'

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
  var active = [], last = {}, pending = null, jingleDone = false, unlocking = false, META = null, packsLoaded = [], turboOn = false, ctxBefore = false;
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
  // ---- main thread (S10 M3): base64 -> bytes in time-boxed slices (MIX.DECODE_SLICE_MS) with a yield between slices, one
  // decodeAudioData at a time (the decode itself runs off the main thread). No task of ours holds the thread for long.
  var yieldTask = (function () {
    if (typeof MessageChannel === 'function') { var ch = new MessageChannel(), q = []; ch.port1.onmessage = function () { var f = q.shift(); if (f) f(); }; return function (f) { q.push(f); ch.port2.postMessage(0); }; }
    return function (f) { setTimeout(f, 0); };
  })();
  function b64Sliced(s) {
    return new Promise(function (res) {
      var n = s.length; if (!n || n % 4) { res(null); return; }
      var pad = s.charAt(n - 1) === '=' ? (s.charAt(n - 2) === '=' ? 2 : 1) : 0, u = new Uint8Array(n / 4 * 3 - pad), pos = 0, o = 0;
      (function step() {
        var t = now();
        try {
          while (pos < n) {
            var end = Math.min(n, pos + MIX.B64_CHUNK), bin = atob(s.slice(pos, end));
            for (var i = 0; i < bin.length; i++) u[o++] = bin.charCodeAt(i);
            pos = end; if (now() - t > MIX.DECODE_SLICE_MS) break;
          }
        } catch (e) { res(null); return; }
        if (pos < n) yieldTask(step); else res(u.buffer);
      })();
    });
  }
  function decode(s) {                                    // promise + callback forms (old Safari is callback-only)
    return b64Sliced(s).then(function (ab) {
      if (!ab) return null;
      return new Promise(function (res) {
        var done = false, fin = function (b) { if (!done) { done = true; res(b || null); } };
        try { var p = ctx.decodeAudioData(ab, fin, function () { fin(null); }); if (p && p.then) p.then(fin, function () { fin(null); }); } catch (e) { fin(null); }
      });
    });
  }
  function seq(ids, fn) { return ids.reduce(function (p, id) { return p.then(function () { return fn(id); }); }, Promise.resolve()); }
  // ---- data packs (orchestrator ruling S10): one file per bed format, each = 9 SFX + 3 beds. Only the canPlayType pick is
  // loaded; the other pack is fetched only if a bed fails to decode (or the first pack fails to load). Script tags: file:// safe.
  function packs() { return window.KENO_AUDIO_PACKS || {}; }
  function loadPack(f) {
    return new Promise(function (res) {
      if (packs()[f]) { res(packs()[f]); return; }
      var src = DATA_BASE + f + '.js', s = document.createElement('script'); s.src = src; s.async = true;
      s.onload = function () { packsLoaded.push(f); res(packs()[f] || null); };
      s.onerror = function () { log({ warn: 'pack load failed', src: src }); res(null); };
      (document.head || document.documentElement).appendChild(s);
    });
  }
  function freePack(f) {                                   // drop the base64 strings once decoded; keep the small meta (onsets) readable
    var P = window.KENO_AUDIO_PACKS; if (!P || !P[f]) return; var m = P[f].meta;
    try { delete P[f]; } catch (e) { /* non-configurable */ }
    try { P[f] = { meta: m }; } catch (e) { /* frozen */ }
  }
  function decodeSfx(pk) {
    return seq(Object.keys(pk.sfx), function (id) {
      return decode(pk.sfx[id]).then(function (b) { buf[id] = b; if (!b) log({ warn: 'decode failed', id: id }); });
    });
  }
  function decodeBeds(pk, f, ids, isFallback) {             // resolves to the ids that failed
    var M = pk.meta, failed = [];
    return seq(ids, function (id) {
      var s = pk.beds[id]; if (!s) { failed.push(id); return null; }
      return decode(s).then(function (b) {
        if (!b) { failed.push(id); log({ warn: 'bed decode failed', id: id, fmt: f }); if (!bedInfo[id]) bedInfo[id] = { fmt: null, error: 'decode failed (' + f + ')' }; return; }
        var W = M.wrap[f], LEN = M.beds[id].LEN, st = W.PRE / M.sr, en = Math.min(b.duration, (W.PRE + LEN) / M.sr);
        buf[id] = b; bedInfo[id] = { fmt: f, fallback: !!isFallback, length: b.length, sampleRate: b.sampleRate, channels: b.numberOfChannels,
          loopStart: st, loopEnd: en, loopLenS: en - st, expectedLoopLenS: LEN / M.sr };
      });
    }).then(function () { return failed; });
  }
  function decodeAll() {                                    // resolves true when the SFX and at least the first attempt are done
    var first = fmt.first, other = first === 'aac' ? 'opus' : 'aac', used = first, fb = false;
    return loadPack(first).then(function (p) {
      if (p) return p;
      used = other; fb = true; return loadPack(other);
    }).then(function (pk) {
      if (!pk) return false;
      META = pk.meta;
      var order = [BED.AMB, BED[track], BED[track === 'A' ? 'B' : 'A']].filter(function (id) { return pk.meta.beds[id]; });
      return decodeSfx(pk).then(function () { return decodeBeds(pk, used, order, fb); }).then(function (failed) {
        freePack(used);
        if (!failed.length || fb) return true;
        return loadPack(other).then(function (q) {
          if (!q) return true;
          return decodeBeds(q, other, failed, true).then(function () { freePack(other); return true; });
        });
      });
    });
  }
  function unlockIOS() {                                  // old iOS unlocks output only if a source starts inside the gesture
    try { var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(0); } catch (e) {}
  }
  // S10 M3 (coordinator, simulated phone test): the first tap must already sound. So the context, the bus graph and the decode
  // are prepared BEFORE any gesture, right after page load (the context starts 'suspended'; creating one needs no gesture in
  // Chrome, Firefox or Safari). The first gesture only calls resume() and starts one silent 1-sample buffer (old iOS).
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
    flushSuspended();
    afterFrame(function () { startBeds(); emit(); });
  }
  function startData() {
    if (unlocking) return; unlocking = true;
    dataState = 'loading';
    try { build(); } catch (e) { dataState = 'error'; log({ warn: 'build', msg: String(e) }); emit(); return; }
    try { ctx.addEventListener('statechange', function () { flushSuspended(); emit(); }); } catch (e) { ctx.onstatechange = function () { flushSuspended(); emit(); }; }
    emit();
    decodeAll().then(function (ok) {
      if (!ok) { dataState = 'missing'; emit(); return; }
      dataState = 'ready'; ready = true; startBeds(); emit();          // startBeds() waits for the first gesture
    }).catch(function (e) { dataState = 'error'; log({ warn: 'unlock chain', msg: String(e) }); emit(); });
  }
  function prepare() {                                   // no gesture: a suspended context + graph + decode
    if (prepared || ctx) return; prepared = true;
    if (!makeCtx()) { log({ warn: 'no context before the gesture: fallback to the in-gesture path' }); return; }
    ctxBefore = true; startData();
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
  function startBeds() {
    if (!ready || !ctx || !gestured) return;              // M3c: never before the first gesture
    if (!bedSrc.amb) bedSrc.amb = loopSrc(BED.AMB, bus.amb.user, 0);
    if (!bedSrc.music) { musicT0 = ctx.currentTime + 0.02; bedSrc.music = loopSrc(BED[track], bus.music.user, 0); }
  }
  function switchTo(tr) {
    if (!ready || !ctx || !bedSrc.music || bedSrc.music.id === BED[tr]) return;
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

  // ---- one-shots: anchor -> offset -> audio clock; drop (never shift) on spacing / voice cap / lateness ----
  function anchor(t0) {
    var n = now();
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
    var t0 = pending; pending = null;
    var c = CUE[name], T = turboOn && TURBO[name] ? TURBO[name] : null, file = (T && T.file) || c.file;
    var r = reduced, off = r ? c.OFF_RM : c.OFF, rec = { cue: name, t0: t0, rm: r, turbo: turboOn, rate: rate, at: now() };
    log(rec);
    var box = { q: null }, h = mkHandle(box, rec);
    if (t0 == null) t0 = rec.at;
    if (off == null) { rec.status = 'silent-rm'; return h; }
    if (!gestured) markGesture(window.event);             // a game handler that runs before our capture listener
    if (!gestured) { rec.status = 'silent-pre-gesture'; return h; }
    if (name === 'JINGLE') { if (jingleDone) { rec.status = 'once-per-round'; return h; } jingleDone = true; }
    var q = { name: name, c: c, file: file, MAXV: T ? T.MAX : c.MAX, SP: T ? T.SPACING : c.SPACING, turbo: turboOn, rec: rec, tDoc: t0 + off / rate };
    rec.tDoc = q.tDoc; box.q = q;
    if (!ctx || !bus.master || !buf[file]) { rec.status = 'not-ready'; if (name === 'JINGLE') jingleDone = false; box.q = null; return h; }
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
      if (now() - x.rec.at > MIX.RESUME_GRACE_MS) { x.rec.status = 'dropped-suspended'; return; }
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
    var L = last[name];                                   // spacing on the INTENDED start, never on a late clamp
    if (L != null && (target - L) * 1000 < q.SP - 0.5) { rec.status = 'dropped-spacing'; return; }
    active = active.filter(function (v) { return v.end > ctx.currentTime; });
    if (active.filter(function (v) { return v.cue === name && v.end > when; }).length >= q.MAXV) { rec.status = 'dropped-voices'; return; }
    if (active.filter(function (v) { return v.end > when; }).length >= (q.turbo ? TURBO.SFX_VOICES : MIX.SFX_VOICES)) { rec.status = 'dropped-global'; return; }
    var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[file]; g.gain.value = q.c.GAIN;   // the ONLY gain: the frozen const
    s.connect(g); g.connect(bus.sfx.user); s.start(when);
    var v = { cue: name, s: s, g: g, rec: rec, start: when, end: when + s.buffer.duration, target: target, prevLast: L }; active.push(v); last[name] = target; q.v = v;
    s.onended = function () { active = active.filter(function (x) { return x !== v; }); };
    rec.status = 'played'; rec.when = when; rec.gain = q.c.GAIN; rec.file = file; rec.lateMs = Math.max(0, Math.round((when - target) * 1000));
    if (name === 'HIT' || name === 'HINGE') keyDuck(when);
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
    jingleDone = false; pending = null;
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
      bedFormat: fmt.first, bedFormatWhy: fmt.why, packsLoaded: packsLoaded.slice(), beds: JSON.parse(JSON.stringify(bedInfo)),
      sampleRate: ctx ? ctx.sampleRate : null, baseLatency: ctx ? ctx.baseLatency : null, outputLatency: ctx ? ctx.outputLatency : null };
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
    VERSION: VERSION, CUE: CUE, TURBO: TURBO, BED: BED, DUCK: DUCK, MIX: MIX, KEY: KEY,
    init: safe(init), unlock: safe(function () { markGesture(window.event); unlock(); }),
    cancel: function (h) { try { return cancel(h); } catch (e) { return false; } }, anchor: function (t0) { try { return anchor(t0); } catch (e) { return false; } },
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
