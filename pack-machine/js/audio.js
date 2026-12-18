/* RONIN ZERO ARMORY — sound. Exposes window.RoninZeroAudio
 *
 * Palette: a dark dojo machine. Woodblock ticks, a ratchet coil, a taiko drop
 * thud, a low two-note bell for the chute, a shoji clack, paper-tear noise for
 * the pack, card-flip ticks, and a single fixed deep gong for a LEGENDARY flip.
 * Synthesised via WebAudio, no asset files, works from file://.
 *
 * RG-C5 structural discipline: every play*() is ZERO-parameter, every amplitude /
 * duration / interval is a module constant, and NO cue is ever scaled by session
 * value, streak or count. playLegend is rarity-keyed (a fixed cue for a fixed
 * card rank, byte-identical every time), exactly like a tier chip is.
 *
 * Headless-safe: richer nodes are feature-detected and skipped when absent.
 */
(function () {
  'use strict';

  // ===================== MODULE CONSTANTS (RG-C5) =========================
  var MASTER = 0.14;

  // keypad tick — dry woodblock: short bandpassed click, lower than a beep
  var TICK_BP = 1100, TICK_Q = 4, TICK_MS = 30, TICK_MUL = 0.55;

  // coil ratchet — filtered noise clicks across the coil turn (~1.1s)
  var COIL_TOTAL_MS = 1100, COIL_CLICKS = 10, COIL_CLICK_MS = 34;
  var COIL_BP = 1100, COIL_Q = 3, COIL_MUL = 0.4;

  // drop thud — taiko: lower sine drop + lowpassed noise body
  var THUD_HZ = 92, THUD_LP = 380, THUD_MS = 240, THUD_MUL = 1.0;

  // chute bell — low two-note (fixed), dark triangle
  var CHIME = [392.0, 523.25], CHIME_STEP_MS = 130, CHIME_TONE_MS = 300, CHIME_LP = 1800, CHIME_MUL = 0.7;

  // claim flap clack — shoji slide: mid noise tap
  var CLACK_BP = 800, CLACK_Q = 2, CLACK_MS = 80, CLACK_MUL = 0.8;

  // pack tear — one longer highpassed noise sweep (paper)
  var TEAR_HP = 1200, TEAR_MS = 260, TEAR_MUL = 0.5;

  // card flip tick — soft square blip through a lowpass
  var FLIP_HZ = 480, FLIP_LP = 1500, FLIP_MS = 46, FLIP_MUL = 0.55;

  // legendary gong — ONE fixed deep strike (rarity-keyed, byte-identical)
  var GONG_HZ = 130.8, GONG_MS = 900, GONG_LP = 900, GONG_MUL = 0.9;

  // enlist confirm — soft two-note up (fixed, success)
  var CLAIM = [523.25, 784.0], CLAIM_STEP_MS = 95, CLAIM_TONE_MS = 210, CLAIM_LP = 2200, CLAIM_MUL = 0.7;

  // deny — one low short buzz (insufficient demo credits), quiet, no alarm
  var DENY_HZ = 160, DENY_MS = 140, DENY_LP = 700, DENY_MUL = 0.5;

  // coin clink — payment accepted: two tiny high metal taps (fixed)
  var COIN_HZ = 2300, COIN_MS = 40, COIN_GAP_MS = 70, COIN_LP = 4200, COIN_MUL = 0.4;

  // mythical strike — TWO fixed deep gongs (rarity-keyed cue, byte-identical)
  var MYTH_HZ = 98, MYTH_MS = 1100, MYTH_GAP_MS = 260, MYTH_LP = 800, MYTH_MUL = 1.0;

  var NOISE_BUF_SEC = 1;

  // ============================ ENGINE ====================================
  var ctx = null;
  var enabled = true;
  var _noiseBuf = null;

  function ac() {
    if (!enabled) return null;
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }

  function noiseBuf() {
    var c = ac();
    if (!c || !c.createBuffer) return null;
    if (_noiseBuf) return _noiseBuf;
    var len = Math.max(1, Math.floor(c.sampleRate * NOISE_BUF_SEC));
    var b = c.createBuffer(1, len, c.sampleRate);
    var d = b.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    _noiseBuf = b;
    return b;
  }

  function noiseSrc() {
    var c = ac();
    if (!c || !c.createBufferSource) return null;
    var buf = noiseBuf();
    if (!buf) return null;
    var s = c.createBufferSource();
    s.buffer = buf;
    return s;
  }

  function filter(type, freq, q) {
    var c = ac();
    if (!c || !c.createBiquadFilter) return null;
    var f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, c.currentTime);
    if (q != null && f.Q) f.Q.setValueAtTime(q, c.currentTime);
    return f;
  }

  function tone(freq, ms, type, mul, filt, startT) {
    var c = ac();
    if (!c) return;
    var t0 = startT != null ? startT : c.currentTime;
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(MASTER * (mul || 1), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
    osc.connect(g);
    if (filt) { g.connect(filt); filt.connect(c.destination); }
    else g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + ms / 1000 + 0.02);
  }

  function noiseBurst(ftype, freq, q, ms, mul, startT) {
    var c = ac();
    if (!c) return;
    var src = noiseSrc();
    var f = filter(ftype, freq, q);
    if (!src || !f) return;                    // headless -> silent, no throw
    var g = c.createGain();
    var t0 = startT != null ? startT : c.currentTime, dur = ms / 1000;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(MASTER * mul, t0 + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  // ============================ PUBLIC play* (all zero-param) ==============

  function playTick() { noiseBurst('bandpass', TICK_BP, TICK_Q, TICK_MS, TICK_MUL); }

  function playCoil() {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime, step = (COIL_TOTAL_MS / 1000) / COIL_CLICKS;
    for (var i = 0; i < COIL_CLICKS; i++) {
      noiseBurst('bandpass', COIL_BP, COIL_Q, COIL_CLICK_MS, COIL_MUL, t0 + i * step);
    }
  }

  function playThud() {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime, dur = THUD_MS / 1000;
    var osc = c.createOscillator(), g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(THUD_HZ, t0);
    osc.frequency.exponentialRampToValueAtTime(THUD_HZ * 0.5, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(MASTER * THUD_MUL, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
    var src = noiseSrc();
    if (src) {
      var lp = filter('lowpass', THUD_LP, 0.7);
      var ng = c.createGain();
      ng.gain.setValueAtTime(MASTER * THUD_MUL * 0.5, t0);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.7);
      src.connect(lp ? lp : ng);
      if (lp) lp.connect(ng);
      ng.connect(c.destination);
      src.start(t0); src.stop(t0 + dur + 0.02);
    }
  }

  function playChime() {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime;
    for (var i = 0; i < CHIME.length; i++) {
      tone(CHIME[i], CHIME_TONE_MS, 'triangle', CHIME_MUL, filter('lowpass', CHIME_LP, 0.8), t0 + i * (CHIME_STEP_MS / 1000));
    }
  }

  function playClack() { noiseBurst('bandpass', CLACK_BP, CLACK_Q, CLACK_MS, CLACK_MUL); }

  function playTear() { noiseBurst('highpass', TEAR_HP, 0.7, TEAR_MS, TEAR_MUL); }

  function playFlip() { tone(FLIP_HZ, FLIP_MS, 'square', FLIP_MUL, filter('lowpass', FLIP_LP, 0.8)); }

  // one fixed deep gong: sine fundamental + a fifth overtone, both lowpassed
  function playLegend() {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime;
    tone(GONG_HZ, GONG_MS, 'sine', GONG_MUL, filter('lowpass', GONG_LP, 0.7), t0);
    tone(GONG_HZ * 1.5, GONG_MS * 0.7, 'sine', GONG_MUL * 0.4, filter('lowpass', GONG_LP, 0.7), t0 + 0.02);
  }

  function playClaim() {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime;
    for (var i = 0; i < CLAIM.length; i++) {
      tone(CLAIM[i], CLAIM_TONE_MS, 'triangle', CLAIM_MUL, filter('lowpass', CLAIM_LP, 0.8), t0 + i * (CLAIM_STEP_MS / 1000));
    }
  }

  function playDeny() { tone(DENY_HZ, DENY_MS, 'square', DENY_MUL, filter('lowpass', DENY_LP, 0.8)); }

  function playCoin() {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime;
    tone(COIN_HZ, COIN_MS, 'triangle', COIN_MUL, filter('lowpass', COIN_LP, 1.2), t0);
    tone(COIN_HZ * 0.82, COIN_MS, 'triangle', COIN_MUL * 0.8, filter('lowpass', COIN_LP, 1.2), t0 + COIN_GAP_MS / 1000);
  }

  // two deep strikes + fifth overtone: the mythical (red) takeover cue
  function playMythic() {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime;
    tone(MYTH_HZ, MYTH_MS, 'sine', MYTH_MUL, filter('lowpass', MYTH_LP, 0.7), t0);
    tone(MYTH_HZ * 1.5, MYTH_MS * 0.6, 'sine', MYTH_MUL * 0.35, filter('lowpass', MYTH_LP, 0.7), t0 + 0.02);
    tone(MYTH_HZ, MYTH_MS, 'sine', MYTH_MUL * 0.8, filter('lowpass', MYTH_LP, 0.7), t0 + MYTH_GAP_MS / 1000);
  }

  // ============================ TOGGLE ====================================
  function setEnabled(on) { enabled = !!on; }
  function isEnabled() { return enabled; }
  function resume() { ac(); }

  window.RoninZeroAudio = {
    playTick: playTick,
    playCoil: playCoil,
    playThud: playThud,
    playChime: playChime,
    playClack: playClack,
    playTear: playTear,
    playFlip: playFlip,
    playLegend: playLegend,
    playMythic: playMythic,
    playClaim: playClaim,
    playDeny: playDeny,
    playCoin: playCoin,
    resume: resume,
    setEnabled: setEnabled,
    isEnabled: isEnabled
  };
})();
