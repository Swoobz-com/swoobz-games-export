/* Maze Runner — sound. Exposes window.MazeAudio
 *
 * RG-C5 structural discipline (Swoobz): every play*() is ZERO-parameter, all timings are
 * module constants, and the win fanfare is IDENTICAL regardless of streak, depth, or amount.
 * No escalating "you're on a heater" audio. Synthesised via WebAudio — no asset files.
 */
(function () {
  'use strict';

  // ---- module-const timings/levels (never derived from game value) ----
  var MASTER = 0.16;
  var TICK_HZ = 660, TICK_MS = 40;
  var SELECT_HZ = 520, SELECT_MS = 70;
  var STEP_HZ = 392, STEP_MS = 90;
  var CRASH_HZ = 90, CRASH_MS = 320;
  var CASH_HZ = 587, CASH_MS = 130;
  var FANFARE = [523.25, 659.25, 783.99]; // C5-E5-G5, fixed chord — same for every win
  var FANFARE_STEP_MS = 90, FANFARE_TONE_MS = 220;

  var ctx = null;
  var enabled = true;

  function ac() {
    if (!enabled) return null;
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, ms, type, gainMul) {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime;
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    var peak = MASTER * (gainMul || 1);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
    osc.connect(g); g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + ms / 1000 + 0.02);
  }

  function playTick()   { tone(TICK_HZ, TICK_MS, 'square', 0.5); }
  function playSelect() { tone(SELECT_HZ, SELECT_MS, 'triangle', 0.9); }
  function playStep()   { tone(STEP_HZ, STEP_MS, 'sine', 1); }
  function playCash()   { tone(CASH_HZ, CASH_MS, 'triangle', 1); }

  function playCrash() {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime;
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(CRASH_HZ * 2.4, t0);
    osc.frequency.exponentialRampToValueAtTime(CRASH_HZ, t0 + CRASH_MS / 1000);
    g.gain.setValueAtTime(MASTER, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + CRASH_MS / 1000);
    osc.connect(g); g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + CRASH_MS / 1000 + 0.02);
  }

  // Fixed three-note chord arpeggio — the SAME for a 1.4x cash and a 247x jackpot.
  function playWin() {
    var c = ac();
    if (!c) return;
    for (var i = 0; i < FANFARE.length; i++) {
      (function (idx) {
        setTimeout(function () { tone(FANFARE[idx], FANFARE_TONE_MS, 'triangle', 1); }, idx * FANFARE_STEP_MS);
      })(i);
    }
  }

  function setEnabled(on) { enabled = !!on; }
  function isEnabled() { return enabled; }

  window.MazeAudio = {
    playTick, playSelect, playStep, playCash, playCrash, playWin,
    setEnabled, isEnabled,
  };
})();
