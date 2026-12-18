/* SWOOB KENO S9 · AUDIO CONCEPT engine (listening page + preview-audio copy). Not shipping audio.
 * Plain script, file:// safe: the audio comes from web/audio-data.js (base64), never from fetch.
 * RG-C5 shape:
 *  - ONE frozen cue table; every gain, voice cap, spacing and offset is a module-level const.
 *  - every play*() takes ZERO parameters. Time is the only input, set once through anchor(t0) (a timeline timestamp in the
 *    performance.now() domain, clamped to [now - 100, now + 1000] ms: the 10th lid starts ~710 ms ahead); anchor carries no amplitude, length or count.
 *  - no playWin / playMiss: there is no fanfare in this concept (no game-confirmed win in the preview, draw.js:45) and a loss
 *    is silent. The coin jingle is once per ROUND, never per chest. Ducks have one depth per event type, never per count.
 * Buses: music · amb · sfx (user gain = slider^2) -> master. No compressor. */
(function () {
  'use strict';
  var KEY = 'swoobKeno.s9.audioConcept.v1';
  var C = function (o) { return Object.freeze(o); };
  // OFF / OFF_RM: ms from the anchor t0 (CUES.md), OFF_RM null = silent under reduced motion (Tim 2026-09-25)
  var CUE = C({
    PRESS:  C({ file: 'sfx_01_raft_press',    GAIN: 0.35, MAX: 1, SPACING: 40,  OFF: 0,   OFF_RM: 0 }),
    BREAK:  C({ file: 'sfx_02_raft_break',    GAIN: 0.55, MAX: 2, SPACING: 90,  OFF: 90,  OFF_RM: null }),
    LAND:   C({ file: 'sfx_03_boat_land',     GAIN: 0.55, MAX: 2, SPACING: 90,  OFF: 140, OFF_RM: null }),
    UNPICK: C({ file: 'sfx_06_boat_sink',     GAIN: 0.30, MAX: 1, SPACING: 120, OFF: 0,   OFF_RM: null }),
    CANNON: C({ file: 'sfx_04_cannon',        GAIN: 0.80, MAX: 1, SPACING: 150, OFF: 0,   OFF_RM: 0 }),
    DRAWN:  C({ file: 'sfx_03_boat_land',     GAIN: 0.30, MAX: 1, SPACING: 150, OFF: 10,  OFF_RM: 10 }),   // +10: impact drawn on the first frame after the landing timer (draw.js:286-289)
    HIT:    C({ file: 'sfx_05_boat_hit',      GAIN: 0.75, MAX: 2, SPACING: 150, OFF: 10,  OFF_RM: 10 }),
    CHEST:  C({ file: 'sfx_07_chest_surface', GAIN: 0.55, MAX: 2, SPACING: 150, OFF: 110, OFF_RM: 60 }),
    SINK:   C({ file: 'sfx_06_boat_sink',     GAIN: 0.40, MAX: 1, SPACING: 150, OFF: 150, OFF_RM: null }),
    HINGE:  C({ file: 'sfx_08a_lid_hinge',    GAIN: 0.45, MAX: 2, SPACING: 60,  OFF: 30,  OFF_RM: 0 }),
    JINGLE: C({ file: 'sfx_08b_coin_jingle',  GAIN: 0.50, MAX: 1, SPACING: 0,   OFF: 180, OFF_RM: 0 })
  });
  var BED = C({ A: 'mus_a_cozy_harbour_loop', B: 'mus_b_playful_adventure_loop', AMB: 'amb_harbour_loop', SWITCH_S: 0.4 });
  var DUCK = C({ DRAW_MUSIC_DB: -4, DRAW_AMB_DB: -2, KEY_MUSIC_DB: -2, DRAW_ATTACK_TC: 0.04, DRAW_RELEASE_TC: 0.25,
    KEY_ATTACK_TC: 0.005, KEY_HOLD_S: 0.15, KEY_RELEASE_TC: 0.12 });
  var MIX = C({ MUSIC_DEFAULT: 0.55, AMB_DEFAULT: 0.6, SFX_DEFAULT: 0.85, SFX_VOICES: 8, LATE_DROP_MS: 40, LAT_MS: 0,
    HIDE_RAMP_S: 0.03, SHOW_RAMP_S: 0.25, MASTER_DB: -1,   // master trim: all sliders at max measured -0.6 dBFS peak before this trim
    ANCHOR_PAST_MS: 100, ANCHOR_FUTURE_MS: 1000 });
  var dbg = function (d) { return Math.pow(10, d / 20); };

  // ---- persisted settings (try/catch around every storage call; defaults on any failure) ----
  var DEF = { v: 1, master: { muted: false }, music: { vol: MIX.MUSIC_DEFAULT, muted: false, track: 'A' }, amb: { vol: MIX.AMB_DEFAULT, muted: false }, sfx: { vol: MIX.SFX_DEFAULT, muted: false } };
  function loadSettings() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; }
    var o = JSON.parse(JSON.stringify(DEF));
    if (s && s.v === 1) ['master', 'music', 'amb', 'sfx'].forEach(function (b) { if (s[b]) for (var k in o[b]) if (typeof s[b][k] === typeof o[b][k]) o[b][k] = s[b][k]; });
    return o;
  }
  function saveSettings() { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) { /* file:// or private mode: keep in memory */ } }
  var set = loadSettings();

  var ctx = null, bus = {}, buf = {}, ready = false, bedSrc = { music: null, amb: null }, musicT0 = 0, active = [], last = {}, pending = null, jingleDone = false;
  var log = window.__s9AudioLog = [];
  function now() { return performance.now(); }
  function rm() { return !!(window.S8 && window.S8.reduced); }
  function rate() { return window.S8 && window.S8.rate ? window.S8.rate() : 1; }

  function busGain(b) { return (set[b].muted || set.master.muted) ? 0 : set[b].vol * set[b].vol; }
  function applyGains(t) {
    if (!ctx) return; t = t == null ? ctx.currentTime : t;
    ['music', 'amb', 'sfx'].forEach(function (b) { bus[b].user.gain.setTargetAtTime(busGain(b), t, 0.02); });
  }
  function build() {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = null; return false; }
    bus.master = ctx.createGain(); bus.master.gain.value = dbg(MIX.MASTER_DB); bus.master.connect(ctx.destination);
    ['music', 'amb', 'sfx'].forEach(function (b) { bus[b] = { user: ctx.createGain() }; bus[b].user.gain.value = busGain(b); });
    bus.music.duckDraw = ctx.createGain(); bus.music.duckKey = ctx.createGain();
    bus.music.user.connect(bus.music.duckDraw); bus.music.duckDraw.connect(bus.music.duckKey); bus.music.duckKey.connect(bus.master);
    bus.amb.duckDraw = ctx.createGain(); bus.amb.user.connect(bus.amb.duckDraw); bus.amb.duckDraw.connect(bus.master);
    bus.sfx.user.connect(bus.master);
    return true;
  }
  function b64(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
  function decodeAll() {
    var D = window.S9_AUDIO || {}, M = window.S9_AUDIO_META || {}, ids = Object.keys(D);
    return Promise.all(ids.map(function (id) {
      return new Promise(function (res) {
        var done = function (b) { buf[id] = b; var exp = M[id] ? Math.round(M[id].samples_48k * ctx.sampleRate / 48000) : null;
          if (b && exp != null && Math.abs(b.length - exp) > 1) log.push({ warn: 'decoded length', id: id, got: b.length, expected: exp }); res(); };
        try { var p = ctx.decodeAudioData(b64(D[id]), done, function () { done(null); }); if (p && p.catch) p.catch(function () { done(null); }); } catch (e) { done(null); }
      });
    }));
  }
  var unlocking = false;
  function unlock() {
    if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); return; }
    if (unlocking) return; unlocking = true;
    if (!build()) return;
    ctx.resume();
    decodeAll().then(function () { ready = true; startBeds(); emit(); });
  }
  ['pointerdown', 'touchend', 'keydown', 'click'].forEach(function (ev) { document.addEventListener(ev, unlock, true); });

  // ---- beds: free-running loops; music A/B switches with an equal-power crossfade at the SAME loop phase ----
  function loopSrc(id, dest, offset) {
    var b = buf[id]; if (!b) return null;
    var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0; s.loopEnd = b.duration;
    s.connect(g); g.connect(dest); s.start(ctx.currentTime + 0.02, (offset || 0) % b.duration); return { s: s, g: g, id: id };
  }
  function startBeds() {
    if (!ready || !ctx || ctx.state !== 'running' && ctx.state !== 'suspended') return;
    if (!bedSrc.amb) bedSrc.amb = loopSrc(BED.AMB, bus.amb.user, 0);
    if (!bedSrc.music) { musicT0 = ctx.currentTime + 0.02; bedSrc.music = loopSrc(BED[set.music.track], bus.music.user, 0); }
  }
  function setTrack(tr) {
    if (tr !== 'A' && tr !== 'B') return; set.music.track = tr; saveSettings(); emit();
    if (!ready || !bedSrc.music || bedSrc.music.id === BED[tr]) return;
    var t = ctx.currentTime, old = bedSrc.music, phase = t - musicT0;
    var nu = loopSrc(BED[tr], bus.music.user, phase + 0.02); if (!nu) return;
    var n = 32, up = new Float32Array(n), dn = new Float32Array(n);
    for (var i = 0; i < n; i++) { var x = i / (n - 1); up[i] = Math.sin(x * Math.PI / 2); dn[i] = Math.cos(x * Math.PI / 2); }
    nu.g.gain.setValueCurveAtTime(up, t + 0.02, BED.SWITCH_S); old.g.gain.setValueCurveAtTime(dn, t + 0.02, BED.SWITCH_S);
    old.s.stop(t + 0.03 + BED.SWITCH_S); bedSrc.music = nu;
  }

  function bedsAudible(on) {                      // listening page: silence the beds while the seam player runs
    if (!ctx) return; ['music', 'amb'].forEach(function (b) { var v = bedSrc[b]; if (v) { v.g.gain.cancelScheduledValues(ctx.currentTime); v.g.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.03); } });
  }

  // ---- one-shots: anchor -> offset -> audio clock; drop (never shift) on spacing / voice cap / lateness ----
  function anchor(t0) {
    var n = now();
    if (typeof t0 !== 'number' || !isFinite(t0) || t0 < n - MIX.ANCHOR_PAST_MS || t0 > n + MIX.ANCHOR_FUTURE_MS) throw new Error('S9A.anchor: t0 out of range');
    pending = t0;
  }
  function fire(name) {
    var t0 = pending; pending = null; var c = CUE[name], r = rm(), off = r ? c.OFF_RM : c.OFF, rec = { cue: name, t0: t0, rm: r, rate: rate(), at: now() };
    log.push(rec);
    if (t0 == null) t0 = rec.at;
    if (off == null) { rec.status = 'silent-rm'; return; }
    if (name === 'JINGLE') { if (jingleDone) { rec.status = 'once-per-round'; return; } jingleDone = true; }
    var tDoc = t0 + off / rec.rate; rec.tDoc = tDoc;
    if (!ctx || !ready || !buf[c.file]) { rec.status = 'not-ready'; return; }
    if (ctx.state !== 'running') { rec.status = 'ctx-' + ctx.state; return; }
    var onsetIn = ((window.S9_AUDIO_META || {})[c.file] || {}).onset_in_file_ms || 0;
    // clock map: getOutputTimestamp pairs a context time with the performance time at which it is HEARD (includes output
    // latency); fallback = currentTime vs now()
    var ts = ctx.getOutputTimestamp ? ctx.getOutputTimestamp() : null, n = now();
    var cT = ts && ts.contextTime > 0 && ts.performanceTime > 0 ? ts.contextTime : ctx.currentTime, pT = ts && ts.contextTime > 0 && ts.performanceTime > 0 ? ts.performanceTime : n;
    rec.clock = cT === ctx.currentTime ? 'currentTime' : 'outputTimestamp';
    var when = cT + (tDoc - onsetIn - MIX.LAT_MS - pT) / 1000, stale = n - tDoc;
    if (stale > MIX.LATE_DROP_MS) { rec.status = 'dropped-stale'; rec.staleMs = stale; return; }   // the EVENT is old (throttled tab etc.)
    var heardLate = Math.max(0, (ctx.currentTime - when) * 1000);          // unavoidable: output latency on offset-0 cues
    if (when < ctx.currentTime) when = ctx.currentTime;
    var L = last[name];
    if (L != null && (when - L) * 1000 < c.SPACING - 0.5) { rec.status = 'dropped-spacing'; return; }
    active = active.filter(function (v) { return v.end > ctx.currentTime; });
    if (active.filter(function (v) { return v.cue === name && v.end > when; }).length >= c.MAX) { rec.status = 'dropped-voices'; return; }
    if (active.filter(function (v) { return v.end > when; }).length >= MIX.SFX_VOICES) { rec.status = 'dropped-global'; return; }
    var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[c.file]; g.gain.value = c.GAIN;
    s.connect(g); g.connect(bus.sfx.user); s.start(when);
    var v = { cue: name, s: s, end: when + s.buffer.duration }; active.push(v); last[name] = when;
    s.onended = function () { active = active.filter(function (x) { return x !== v; }); };
    rec.status = 'played'; rec.when = when; rec.heardLateMs = heardLate;
    rec.perfOnset = pT + (when - cT) * 1000 + onsetIn;                            // when it is HEARD (output latency included)
    rec.perfOnsetRender = n + (when - ctx.currentTime) * 1000 + onsetIn;           // when it is RENDERED (render clock)
    if (name === 'HIT' || name === 'HINGE') keyDuck(when);
  }
  function keyDuck(t) {
    var g = bus.music.duckKey.gain; g.cancelScheduledValues(t); g.setTargetAtTime(dbg(DUCK.KEY_MUSIC_DB), t, DUCK.KEY_ATTACK_TC);
    g.setTargetAtTime(1, t + DUCK.KEY_HOLD_S, DUCK.KEY_RELEASE_TC);
  }
  function commit() {                               // a round starts: one sustained draw duck, the per-round jingle flag resets
    jingleDone = false; log.push({ cue: 'COMMIT', at: now() });
    if (!ctx) return; var t = ctx.currentTime;
    bus.music.duckDraw.gain.setTargetAtTime(dbg(DUCK.DRAW_MUSIC_DB), t, DUCK.DRAW_ATTACK_TC);
    bus.amb.duckDraw.gain.setTargetAtTime(dbg(DUCK.DRAW_AMB_DB), t, DUCK.DRAW_ATTACK_TC);
  }
  function rearm() {
    log.push({ cue: 'REARM', at: now() });
    if (!ctx) return; var t = ctx.currentTime;
    bus.music.duckDraw.gain.setTargetAtTime(1, t, DUCK.DRAW_RELEASE_TC); bus.amb.duckDraw.gain.setTargetAtTime(1, t, DUCK.DRAW_RELEASE_TC);
  }

  // ---- pause on a hidden tab: stop one-shots, ramp master down, suspend; resume on show (beds continue) ----
  function hide() {
    if (!ctx) return; var t = ctx.currentTime;
    active.forEach(function (v) { try { v.s.stop(); } catch (e) {} }); active = [];
    bus.master.gain.cancelScheduledValues(t); bus.master.gain.setTargetAtTime(0, t, MIX.HIDE_RAMP_S / 3);
    setTimeout(function () { if (document.hidden && ctx) ctx.suspend(); }, 40);
  }
  function show() {
    if (!ctx) return; ctx.resume().then(function () { var t = ctx.currentTime; bus.master.gain.cancelScheduledValues(t); bus.master.gain.setTargetAtTime(dbg(MIX.MASTER_DB), t, MIX.SHOW_RAMP_S / 3); });
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) hide(); else show(); });
  addEventListener('pagehide', hide);

  // ---- settings API (for the panels) ----
  var listeners = [];
  function emit() { listeners.forEach(function (f) { try { f(state()); } catch (e) {} }); }
  function state() { return { ctx: ctx ? ctx.state : 'none', ready: ready, set: JSON.parse(JSON.stringify(set)), sampleRate: ctx ? ctx.sampleRate : null,
    baseLatency: ctx ? ctx.baseLatency : null, outputLatency: ctx ? ctx.outputLatency : null }; }
  function setVol(b, v) { if (!set[b]) return; set[b].vol = Math.max(0, Math.min(1, +v)); saveSettings(); applyGains(); emit(); }
  function setMute(b, m) { if (!set[b]) return; set[b].muted = !!m; saveSettings(); applyGains(); emit(); }

  var z = function (n) { return function () { fire(n); }; };   // zero-parameter play functions
  window.S9A = Object.freeze({
    CUE: CUE, BED: BED, DUCK: DUCK, MIX: MIX, KEY: KEY,
    unlock: unlock, anchor: anchor, commit: commit, rearm: rearm,
    playPress: z('PRESS'), playRaftBreak: z('BREAK'), playBoatLand: z('LAND'), playUnpick: z('UNPICK'), playCannon: z('CANNON'),
    playDrawnSplash: z('DRAWN'), playBoatHit: z('HIT'), playChestSurface: z('CHEST'), playBoatSink: z('SINK'),
    playLidHinge: z('HINGE'), playCoinJingle: z('JINGLE'),
    setVol: setVol, setMute: setMute, setTrack: setTrack, bedsAudible: bedsAudible, state: state, onChange: function (f) { listeners.push(f); f(state()); },
    ctx: function () { return ctx; }, buffer: function (id) { return buf[id] || null; }, bus: function (b) { return bus[b] ? bus[b].user : null; },
    capture: function () { if (!ctx) return null; var d = ctx.createMediaStreamDestination(); bus.master.connect(d); return d.stream; }   // probe / A-B recording tap
  });
})();
