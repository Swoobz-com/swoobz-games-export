/* Swoobz Vending — sound. Exposes window.SwoobzVendAudio
 *
 * Palette: a quiet machine. Soft filtered clicks and taps, a mechanical coil
 * ratchet, a low drop thud, a two-note chute chime, a flap clack, card-flip ticks.
 * Synthesised via WebAudio, no asset files, works from file://.
 *
 * RG-C5 structural discipline (Swoobz): every play*() is ZERO-parameter, every
 * amplitude / duration / interval is a module constant, and NO cue is ever scaled
 * by session value, streak or count (there is no money surface here anyway). The
 * chute chime is byte-identical every vend.
 *
 * Headless-safe: richer nodes (createBuffer / createBufferSource / createBiquadFilter)
 * are feature-detected and skipped when absent, so no path throws under a stubbed
 * AudioContext and nothing arms a lingering timer (the coil ratchet is scheduled on
 * the audio clock, not setInterval).
 */
(function () {
  'use strict';

  // ===================== MODULE CONSTANTS (RG-C5) =========================
  var MASTER = 0.14;

  // keypad tick — short high-passed click
  var TICK_HP = 2000, TICK_MS = 22, TICK_MUL = 0.5;

  // coil ratchet — a burst of filtered noise clicks over the coil turn (~1.1s)
  var COIL_TOTAL_MS = 1100, COIL_CLICKS = 10, COIL_CLICK_MS = 34;
  var COIL_BP = 1400, COIL_Q = 3, COIL_MUL = 0.4;

  // drop thud — low sine drop + short lowpassed body
  var THUD_HZ = 118, THUD_LP = 480, THUD_MS = 200, THUD_MUL = 1.0;

  // chute chime — soft two-note (fixed), warm triangle
  var CHIME = [523.25, 659.25], CHIME_STEP_MS = 120, CHIME_TONE_MS = 260, CHIME_LP = 2200, CHIME_MUL = 0.7;

  // claim flap clack — mid noise tap
  var CLACK_BP = 900, CLACK_Q = 2, CLACK_MS = 70, CLACK_MUL = 0.8;

  // card flip tick — soft square blip through a lowpass
  var FLIP_HZ = 560, FLIP_LP = 1600, FLIP_MS = 44, FLIP_MUL = 0.55;

  // claim-all confirm — soft two-note up (fixed, success)
  var CLAIM = [587.33, 880.0], CLAIM_STEP_MS = 90, CLAIM_TONE_MS = 200, CLAIM_LP = 2400, CLAIM_MUL = 0.75;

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

  // oscillator tone (optionally filtered), scheduled at startT (default now)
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

  // one filtered noise burst, scheduled at startT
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

  function playTick() { noiseBurst('highpass', TICK_HP, 0.7, TICK_MS, TICK_MUL); }

  // coil ratchet: COIL_CLICKS filtered clicks scheduled across the coil turn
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
    // lowpassed noise body (feature-detected)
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

  function playFlip() { tone(FLIP_HZ, FLIP_MS, 'square', FLIP_MUL, filter('lowpass', FLIP_LP, 0.8)); }

  function playClaim() {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime;
    for (var i = 0; i < CLAIM.length; i++) {
      tone(CLAIM[i], CLAIM_TONE_MS, 'triangle', CLAIM_MUL, filter('lowpass', CLAIM_LP, 0.8), t0 + i * (CLAIM_STEP_MS / 1000));
    }
  }

  // ============================ TOGGLE ====================================
  function setEnabled(on) { enabled = !!on; }
  function isEnabled() { return enabled; }
  // a user gesture can unlock the context (mobile autoplay policy)
  function resume() { ac(); }

  window.SwoobzVendAudio = {
    playTick: playTick,
    playCoil: playCoil,
    playThud: playThud,
    playChime: playChime,
    playClack: playClack,
    playFlip: playFlip,
    playClaim: playClaim,
    resume: resume,
    setEnabled: setEnabled,
    isEnabled: isEnabled
  };
})();
