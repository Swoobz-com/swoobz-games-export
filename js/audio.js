/* Maze Runner — sound. Exposes window.MazeAudio
 *
 * Palette: "torchlit stone chamber". Foreground cues are built from noise bursts
 * through resonant filters (stone taps, rubble, torch flares), not bare chiptune
 * oscillators; a low brown-noise room-tone bed with a randomised torch-crackle
 * scheduler sits underneath everything. Synthesised via WebAudio — no asset files.
 *
 * RG-C5 structural discipline (Swoobz): every play*() is ZERO-parameter, all
 * amplitudes / durations / intervals are module constants, and the win fanfare is
 * IDENTICAL regardless of streak, depth, session count or amount. No escalating
 * "you're on a heater" audio. The only randomness anywhere is the AMBIENT crackle
 * spacing (CRACKLE_MIN_MS..CRACKLE_MAX_MS) — cosmetic bed timing, never a game value.
 *
 * Headless-safe: the smoke harness stubs AudioContext with only createOscillator /
 * createGain. Every richer node (createBuffer / createBufferSource / createBiquadFilter
 * / createDelay) is feature-detected and skipped when absent, so no path throws and
 * startAmbient() is a silent no-op that arms NO timer (the process stays exitable).
 */
(function () {
  'use strict';

  // ===================== MODULE CONSTANTS (RG-C5) =========================
  // Every value below is a module-level constant. None is ever derived from win
  // value, streak, depth or session. The win fanfare is byte-identical always.

  // Master trim. Foreground peaks are MASTER * <mul> so the whole palette moves
  // together. The ambient bed is an absolute floor (AMBIENT_GAIN), always under it.
  var MASTER = 0.16;

  // ---- MIX HIERARCHY (peak gain, quietest -> loudest) --------------------
  //   ambient bed 0.025  <  crackle 0.05  <  ui-tick 0.36x  <  spinner-tick 0.5x
  //   <  turn-start 0.7x  <  select 0.9x  <  state transitions ~1.0x
  // Nothing reaches "in your face" — brand register is the quiet expert at the
  // stone table, not a slot machine. State transitions are always the loudest,
  // UI ticks sit below selects, and the ambient layer is the quietest of all.

  // ---- micro-interaction / UI (below state transitions) ------------------
  var TICK_HZ = 660, TICK_MS = 40, TICK_MUL = 0.5, TICK_LP = 1800;       // spinner tick
  var SELECT_HZ = 520, SELECT_MS = 70, SELECT_MUL = 0.9, SELECT_LP = 1400; // tile select
  var UITICK_HP = 2000, UITICK_MS = 20, UITICK_MUL = 0.36;               // 0.4x select peak
  var CASH_HZ = 587, CASH_MS = 130, CASH_MUL = 1.0, CASH_LP = 2400;      // cash confirm

  // ---- step (noise stone-tap, bandpass sweep ~520 -> 250 Hz) -------------
  var STEP_BP_HI = 520, STEP_BP_LO = 250, STEP_Q = 6, STEP_MS = 90, STEP_MUL = 1.0;
  // pioneer flare: bright high-passed torch shimmer layered over the stone tap
  var FLARE_HP = 1800, FLARE_BP = 3200, FLARE_MS = 120, FLARE_MUL = 0.45;

  // ---- crash (saw sweep + lowpassed rubble + one sub-thump) --------------
  var CRASH_HZ = 90, CRASH_MS = 320, CRASH_MUL = 1.0, CRASH_LP_OPEN = 2200;
  var CRASH_RUBBLE_LP = 900, CRASH_RUBBLE_MUL = 0.8;
  var CRASH_SUB_HZ = 55, CRASH_SUB_MS = 80, CRASH_SUB_MUL = 1.1;
  // distant crash (NPC deaths): quieter + extra-lowpassed, no sub emphasis
  var CRASH_DISTANT_MUL = 0.5, CRASH_DISTANT_LP = 700;

  // ---- win fanfare (detuned bell dyads + stone slapback tail) — FIXED -----
  var FANFARE = [523.25, 659.25, 783.99];        // C5-E5-G5, same chord for every win
  var FANFARE_STEP_MS = 90, FANFARE_TONE_MS = 220, WIN_MUL = 1.0;
  var WIN_DETUNE = 1.006;                          // 2nd osc per note, bell shimmer
  var WIN_DELAY_S = 0.075, WIN_FB = 0.34, WIN_WET = 0.5, WIN_TAIL_LP = 2600; // slapback

  // ---- new state-transition cues -----------------------------------------
  var TURN_BP = 600, TURN_MS = 150, TURN_MUL = 0.7;                 // your-turn torch swell (< select)
  var WHOOSH_BP_LO = 400, WHOOSH_BP_HI = 2400, WHOOSH_MS = 260, WHOOSH_MUL = 0.8; // shuffle carousel
  var THUD_HZ = 120, THUD_LP = 500, THUD_MS = 180, THUD_MUL = 1.0;  // shove / landing thud
  var RISER_LO = 180, RISER_HI = 900, RISER_LP = 2000, RISER_MS = 420, RISER_MUL = 0.75; // peek->spin
  var STINGER_HZ = 98, STINGER_DETUNE = 1.01, STINGER_LP = 1400, STINGER_MS = 520, STINGER_MUL = 0.9; // final-two hit

  // ---- TRAP-CASTLE re-voice (R1): plucked string on pick, wooden hatch-open thunk, falling whoosh ----
  // All fixed-pitch, module-const, zero-param (RG-C5). A pluck/hatch/fall replace the old select/step/crash
  // WOOD & STRING palette without touching any existing cue's amplitude behaviour.
  var PLUCK_HZ = 330, PLUCK_MS = 260, PLUCK_MUL = 0.8, PLUCK_BP = 900, PLUCK_Q = 8; // biwa-ish plucked note
  var PLUCK_NOISE_MS = 24, PLUCK_NOISE_MUL = 0.5;                                    // short attack transient
  var HATCHOPEN_HZ = 176, HATCHOPEN_MS = 170, HATCHOPEN_MUL = 1.0, HATCHOPEN_LP = 620; // hollow wooden thunk
  var HATCHOPEN_NOISE_LP = 1400, HATCHOPEN_NOISE_MUL = 0.55;                          // dry plank knock body
  var FALL_BP_HI = 2600, FALL_BP_LO = 160, FALL_SAW_HI = 340, FALL_SAW_LO = 60;       // whoosh sweeps DOWN
  var FALL_MS = 460, FALL_MUL = 1.0, FALL_NOISE_MUL = 0.85;                           // then an abrupt all-stop
  var FALL_DISTANT_MUL = 0.5, FALL_DISTANT_LP = 700, FALL_DISTANT_MS = 340;           // a rival falling, further off
  // castle-shift groan (R2): a low wooden timber creak on a section advance — slow swell, sagging pitch
  var GROAN_HZ = 74, GROAN_HZ2 = 111, GROAN_MS = 620, GROAN_MUL = 0.85, GROAN_LP = 340, GROAN_CREAK_LP = 900;
  // intro heartbeat (R3): a low lub-dub thump at 72bpm (1.2Hz cycle) under the boss dialogue. Scheduled
  // on setTimeout like the ambient crackle; FIXED amplitude (RG-C5), gated by the sound toggle.
  var HEART_HZ = 58, HEART_LP = 220, HEART_THUMP_MS = 110, HEART_MUL = 0.7;
  var HEART_INTERVAL_MS = 833, HEART_DUB_S = 0.17;   // 60000/72 ≈ 833ms per beat; dub 170ms after the lub

  // ---- R22 BIWA TWANG (the boss's signature motif: every safe hatch-open IS his pluck) ----
  // Six REAL recorded plucks (assets/audio/biwa-twang-1..6.wav), low→high, indexed by STRUCTURAL
  // section depth ONLY at the call site (RG-C5 — never bet/win/streak/session). Every player is a
  // ZERO-parameter buffer-source at ONE fixed gain (BIWA_MUL, identical for all six — amplitude is
  // value-independent; only the samples' own recorded levels differ, no programmatic scaling).
  // Fetched + decoded on the first sound-unlock gesture, feature-detected exactly like every richer
  // node: no real AudioContext (no decodeAudioData) OR no fetch → no load, no sound, and the smoke
  // process still exits silently (its stub context has only createOscillator/createGain).
  var BIWA_COUNT = 6;
  var BIWA_MUL   = 2.5;                         // fixed playback gain (× MASTER) — the SAME for every sample
  var BIWA_SRC   = 'assets/audio/biwa-twang-'; // + (i+1) + '.wav'
  var biwaBufs = [null, null, null, null, null, null];
  var biwaLoadStarted = false;

  // ---- ambient bed + torch-crackle scheduler (quietest layer) ------------
  var NOISE_BUF_SEC = 1;                            // scratch white-noise buffer (short bursts)
  var AMBIENT_BUF_SEC = 3;                          // looping brown-noise room-tone
  var AMBIENT_LP = 380, AMBIENT_GAIN = 0.025, AMBIENT_FADE_S = 0.8;
  var CRACKLE_BP = 2200, CRACKLE_Q = 4, CRACKLE_MS = 45, CRACKLE_GAIN = 0.05;
  var CRACKLE_MIN_MS = 2000, CRACKLE_MAX_MS = 6000; // randomised bed spacing (cosmetic only)

  // ============================ ENGINE ====================================
  var ctx = null;
  var enabled = true;

  function ac() {
    if (!enabled) return null;
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }

  // ---- feature-detected node builders (return null when the factory is
  //      absent, e.g. the headless smoke stub — callers then skip that layer) ---
  var _whiteBuf = null, _brownBuf = null;

  function whiteNoiseBuf() {
    var c = ac();
    if (!c || !c.createBuffer) return null;
    if (_whiteBuf) return _whiteBuf;
    var len = Math.max(1, Math.floor(c.sampleRate * NOISE_BUF_SEC));
    var b = c.createBuffer(1, len, c.sampleRate);
    var d = b.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    _whiteBuf = b;
    return b;
  }

  function brownNoiseBuf() {
    var c = ac();
    if (!c || !c.createBuffer) return null;
    if (_brownBuf) return _brownBuf;
    var len = Math.max(1, Math.floor(c.sampleRate * AMBIENT_BUF_SEC));
    var b = c.createBuffer(1, len, c.sampleRate);
    var d = b.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) {
      var w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;   // integrate white -> brown (low rumble)
      d[i] = last * 3.5;
    }
    _brownBuf = b;
    return b;
  }

  function noiseSrc(buf, loop) {
    var c = ac();
    if (!c || !c.createBufferSource || !buf) return null;
    var s = c.createBufferSource();
    s.buffer = buf;
    if (loop) s.loop = true;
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

  // ---- shared envelope: setValue + exponential ramps only (the sole AudioParam
  //      methods the smoke stub implements) — pluck up, decay to silence ---------
  function env(g, peak, ms, atkS) {
    var t0 = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + (atkS || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
  }

  // ---- oscillator tone, optionally routed through a filter (warm UI cues) -----
  function tone(freq, ms, type, mul, filt) {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime;
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    env(g, MASTER * (mul || 1), ms, 0.008);
    osc.connect(g);
    if (filt) { g.connect(filt); filt.connect(c.destination); }
    else g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + ms / 1000 + 0.02);
  }

  // ---- noise stone-tap: white noise through a sweeping resonant bandpass ------
  function stoneTap(fHi, fLo, ms, mul) {
    var c = ac();
    if (!c) return;
    var src = noiseSrc(whiteNoiseBuf(), false);
    var bp = filter('bandpass', fHi, STEP_Q);
    if (!src || !bp) return;                 // headless -> silent, no throw
    var g = c.createGain();
    var t0 = c.currentTime, dur = ms / 1000;
    bp.frequency.setValueAtTime(fHi, t0);
    bp.frequency.exponentialRampToValueAtTime(fLo, t0 + dur);
    env(g, MASTER * mul, ms, 0.004);
    src.connect(bp); bp.connect(g); g.connect(c.destination);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  // ---- bright torch-flare shimmer layered on a pioneer reveal -----------------
  function torchFlare() {
    var c = ac();
    if (!c) return;
    var src = noiseSrc(whiteNoiseBuf(), false);
    var hp = filter('highpass', FLARE_HP, 0.7);
    if (!src || !hp) return;
    var bp = filter('bandpass', FLARE_BP, 1.2);
    var g = c.createGain();
    var t0 = c.currentTime, dur = FLARE_MS / 1000;
    env(g, MASTER * FLARE_MUL, FLARE_MS, 0.006);
    src.connect(hp);
    if (bp) { hp.connect(bp); bp.connect(g); } else hp.connect(g);
    g.connect(c.destination);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  // ---- crash body: saw sweep (+ optional lowpassed rubble + sub-thump) --------
  function crashBody(mul, lpFreq, withSub) {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime, dur = CRASH_MS / 1000;
    // 1) sawtooth downward sweep
    var osc = c.createOscillator(), og = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(CRASH_HZ * 2.4, t0);
    osc.frequency.exponentialRampToValueAtTime(CRASH_HZ, t0 + dur);
    og.gain.setValueAtTime(MASTER * mul, t0);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(og);
    var lp = filter('lowpass', lpFreq, 0.9);
    if (lp) { og.connect(lp); lp.connect(c.destination); } else og.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
    // 2) lowpassed noise rubble (feature-detected)
    var src = noiseSrc(whiteNoiseBuf(), false);
    if (src) {
      var nlp = filter('lowpass', CRASH_RUBBLE_LP, 0.6);
      var ng = c.createGain();
      ng.gain.setValueAtTime(MASTER * mul * CRASH_RUBBLE_MUL, t0);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(nlp ? nlp : ng);
      if (nlp) nlp.connect(ng);
      ng.connect(c.destination);
      src.start(t0); src.stop(t0 + dur + 0.02);
    }
    // 3) one short sub-thump (only the near crash gets the body punch)
    if (withSub) {
      var sub = c.createOscillator(), sg = c.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(CRASH_SUB_HZ, t0);
      sg.gain.setValueAtTime(0.0001, t0);
      sg.gain.exponentialRampToValueAtTime(MASTER * mul * CRASH_SUB_MUL, t0 + 0.01);
      sg.gain.exponentialRampToValueAtTime(0.0001, t0 + CRASH_SUB_MS / 1000);
      sub.connect(sg); sg.connect(c.destination);
      sub.start(t0); sub.stop(t0 + CRASH_SUB_MS / 1000 + 0.02);
    }
  }

  // ---- win: stone-chamber slapback bus (feedback delay; dry when unsupported) --
  function winReverbInput() {
    var c = ac();
    if (!c) return null;
    if (!c.createDelay) return c.destination;     // headless -> dry, straight to out
    var t0 = c.currentTime;
    var input = c.createGain();
    input.gain.setValueAtTime(1, t0);
    input.connect(c.destination);                 // dry path
    var delay = c.createDelay();
    delay.delayTime.setValueAtTime(WIN_DELAY_S, t0);
    var fb = c.createGain(); fb.gain.setValueAtTime(WIN_FB, t0);   // < 1 -> decays
    var wet = c.createGain(); wet.gain.setValueAtTime(WIN_WET, t0);
    var lp = filter('lowpass', WIN_TAIL_LP, 0.7);
    input.connect(delay);
    delay.connect(fb); fb.connect(delay);         // feedback loop (self-decaying)
    if (lp) { delay.connect(lp); lp.connect(wet); } else delay.connect(wet);
    wet.connect(c.destination);
    return input;
  }

  function bellNote(freq, startT, dur, dest) {
    var c = ac();
    if (!c) return;
    for (var k = 0; k < 2; k++) {
      var osc = c.createOscillator(), g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * (k === 0 ? 1 : WIN_DETUNE), startT);
      var peak = MASTER * WIN_MUL * (k === 0 ? 1 : 0.7);
      g.gain.setValueAtTime(0.0001, startT);
      g.gain.exponentialRampToValueAtTime(peak, startT + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, startT + dur);
      osc.connect(g); g.connect(dest);
      osc.start(startT); osc.stop(startT + dur + 0.02);
    }
  }

  // ============================ PUBLIC play* (all zero-param) ==============

  function playTick()   { tone(TICK_HZ, TICK_MS, 'square', TICK_MUL, filter('lowpass', TICK_LP, 0.7)); }
  function playSelect() { tone(SELECT_HZ, SELECT_MS, 'triangle', SELECT_MUL, filter('lowpass', SELECT_LP, 0.9)); }
  function playCash()   { tone(CASH_HZ, CASH_MS, 'triangle', CASH_MUL, filter('lowpass', CASH_LP, 0.8)); }

  function playStep()        { stoneTap(STEP_BP_HI, STEP_BP_LO, STEP_MS, STEP_MUL); }
  function playStepPioneer() { stoneTap(STEP_BP_HI, STEP_BP_LO, STEP_MS, STEP_MUL); torchFlare(); }

  function playCrash()        { crashBody(CRASH_MUL, CRASH_LP_OPEN, true); }
  function playCrashDistant() { crashBody(CRASH_DISTANT_MUL, CRASH_DISTANT_LP, false); }

  // Fixed three-note bell arpeggio + stone slapback — the SAME for a 1.01x nudge
  // and a 240x jackpot. Scheduled on the audio clock (no setTimeout).
  function playWin() {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime;
    var dest = winReverbInput();
    if (!dest) return;
    for (var i = 0; i < FANFARE.length; i++) {
      bellNote(FANFARE[i], t0 + i * (FANFARE_STEP_MS / 1000), FANFARE_TONE_MS / 1000, dest);
    }
  }

  // soft ~150ms torch-whoosh swell for your-turn start (deliberately below select)
  function playTurnStart() {
    var c = ac();
    if (!c) return;
    var src = noiseSrc(whiteNoiseBuf(), false);
    var bp = filter('bandpass', TURN_BP, 0.8);
    if (!src || !bp) return;
    var g = c.createGain();
    var t0 = c.currentTime, dur = TURN_MS / 1000, peak = MASTER * TURN_MUL;
    bp.frequency.setValueAtTime(TURN_BP * 0.6, t0);
    bp.frequency.exponentialRampToValueAtTime(TURN_BP * 1.3, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + dur * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp); bp.connect(g); g.connect(c.destination);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  // 15-25ms high-passed click for bet / mode / lobby / modal buttons (~0.4x select)
  function playUiTick() {
    var c = ac();
    if (!c) return;
    var src = noiseSrc(whiteNoiseBuf(), false);
    var hp = filter('highpass', UITICK_HP, 0.7);
    if (!src || !hp) return;
    var g = c.createGain();
    var t0 = c.currentTime, dur = UITICK_MS / 1000;
    env(g, MASTER * UITICK_MUL, UITICK_MS, 0.002);
    src.connect(hp); hp.connect(g); g.connect(c.destination);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  // shuffle-carousel whoosh: noise band swept up then back down
  function playWhoosh() {
    var c = ac();
    if (!c) return;
    var src = noiseSrc(whiteNoiseBuf(), false);
    var bp = filter('bandpass', WHOOSH_BP_LO, 0.9);
    if (!src || !bp) return;
    var g = c.createGain();
    var t0 = c.currentTime, dur = WHOOSH_MS / 1000, peak = MASTER * WHOOSH_MUL;
    bp.frequency.setValueAtTime(WHOOSH_BP_LO, t0);
    bp.frequency.exponentialRampToValueAtTime(WHOOSH_BP_HI, t0 + dur * 0.5);
    bp.frequency.exponentialRampToValueAtTime(WHOOSH_BP_LO, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp); bp.connect(g); g.connect(c.destination);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  // low shove / landing thud: sine drop (+ optional lowpassed noise body)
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
    var src = noiseSrc(whiteNoiseBuf(), false);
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

  // short peek->spin riser with a FIXED pitch ramp (module-const, never value-scaled)
  function playRiser() {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime, dur = RISER_MS / 1000;
    var osc = c.createOscillator(), g = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(RISER_LO, t0);
    osc.frequency.exponentialRampToValueAtTime(RISER_HI, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(MASTER * RISER_MUL, t0 + dur * 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    var lp = filter('lowpass', RISER_LP, 1.0);
    osc.connect(g);
    if (lp) { g.connect(lp); lp.connect(c.destination); } else g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  // single low detuned tension hit for the WTA final-two moment
  function playStinger() {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime, dur = STINGER_MS / 1000;
    for (var k = 0; k < 2; k++) {
      var osc = c.createOscillator(), g = c.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(STINGER_HZ * (k === 0 ? 1 : STINGER_DETUNE), t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(MASTER * STINGER_MUL * (k === 0 ? 1 : 0.7), t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      var lp = filter('lowpass', STINGER_LP, 1.2);
      osc.connect(g);
      if (lp) { g.connect(lp); lp.connect(c.destination); } else g.connect(c.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.02);
    }
  }

  // ---- plucked string (biwa-ish) on a tile pick: a short noise attack transient into a resonant
  //      bandpass, plus a fast-attack / medium-decay triangle at a FIXED pitch (never value-scaled) ----
  function playPluck() {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime, dur = PLUCK_MS / 1000;
    // the ringing string body (always plays — pure oscillator path)
    var osc = c.createOscillator(), g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(PLUCK_HZ, t0);
    osc.frequency.exponentialRampToValueAtTime(PLUCK_HZ * 0.985, t0 + dur);   // tiny slack as it decays
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(MASTER * PLUCK_MUL, t0 + 0.004);      // sharp pluck attack
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    var bp = filter('bandpass', PLUCK_BP, PLUCK_Q);
    osc.connect(g);
    if (bp) { g.connect(bp); bp.connect(c.destination); } else g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
    // the pick transient (feature-detected noise burst — headless skips it silently)
    var src = noiseSrc(whiteNoiseBuf(), false);
    if (src) {
      var nbp = filter('bandpass', PLUCK_BP * 1.6, PLUCK_Q);
      var ng = c.createGain();
      env(ng, MASTER * PLUCK_MUL * PLUCK_NOISE_MUL, PLUCK_NOISE_MS, 0.001);
      src.connect(nbp ? nbp : ng);
      if (nbp) nbp.connect(ng);
      ng.connect(c.destination);
      src.start(t0); src.stop(t0 + PLUCK_NOISE_MS / 1000 + 0.02);
    }
  }

  // ---- wooden hatch-open thunk on a SAFE reveal: a hollow low knock (sine drop) + a dry lowpassed
  //      plank-knock noise body. Woodier + a touch higher than the shove THUD. ----
  function playHatchOpen() {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime, dur = HATCHOPEN_MS / 1000;
    var osc = c.createOscillator(), g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(HATCHOPEN_HZ, t0);
    osc.frequency.exponentialRampToValueAtTime(HATCHOPEN_HZ * 0.62, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(MASTER * HATCHOPEN_MUL, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    var lp = filter('lowpass', HATCHOPEN_LP, 0.9);
    osc.connect(g);
    if (lp) { g.connect(lp); lp.connect(c.destination); } else g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
    var src = noiseSrc(whiteNoiseBuf(), false);
    if (src) {
      var nlp = filter('lowpass', HATCHOPEN_NOISE_LP, 0.7);
      var ng = c.createGain();
      env(ng, MASTER * HATCHOPEN_MUL * HATCHOPEN_NOISE_MUL, HATCHOPEN_MS * 0.5, 0.002);
      src.connect(nlp ? nlp : ng);
      if (nlp) nlp.connect(ng);
      ng.connect(c.destination);
      src.start(t0); src.stop(t0 + dur + 0.02);
    }
  }

  // ---- the floor gives way: a falling WHOOSH (bandpass + saw both sweeping DOWN) that ends on an
  //      abrupt all-stop — no explosion, no reverberant tail. `distant` = a rival falling further off. ----
  function fallBody(mul, ms, distant) {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime, dur = ms / 1000;
    // 1) sawtooth pitch plummeting
    var osc = c.createOscillator(), og = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(FALL_SAW_HI, t0);
    osc.frequency.exponentialRampToValueAtTime(FALL_SAW_LO, t0 + dur);
    og.gain.setValueAtTime(MASTER * mul, t0);
    og.gain.exponentialRampToValueAtTime(MASTER * mul * 0.5, t0 + dur * 0.85);
    og.gain.setValueAtTime(0.0001, t0 + dur);            // ABRUPT cut → silence (all-stop)
    var lp = filter('lowpass', distant ? FALL_DISTANT_LP : 2400, 0.9);
    osc.connect(og);
    if (lp) { og.connect(lp); lp.connect(c.destination); } else og.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.01);
    // 2) noise whoosh, bandpass swept high→low (the air rushing past) — feature-detected
    var src = noiseSrc(whiteNoiseBuf(), false);
    if (src) {
      var bp = filter('bandpass', FALL_BP_HI, 0.8);
      var ng = c.createGain();
      if (bp) { bp.frequency.setValueAtTime(FALL_BP_HI, t0); bp.frequency.exponentialRampToValueAtTime(FALL_BP_LO, t0 + dur); }
      ng.gain.setValueAtTime(0.0001, t0);
      ng.gain.exponentialRampToValueAtTime(MASTER * mul * FALL_NOISE_MUL, t0 + dur * 0.4);
      ng.gain.exponentialRampToValueAtTime(MASTER * mul * FALL_NOISE_MUL * 0.4, t0 + dur * 0.85);
      ng.gain.setValueAtTime(0.0001, t0 + dur);          // ABRUPT cut with the body
      src.connect(bp ? bp : ng);
      if (bp) bp.connect(ng);
      ng.connect(c.destination);
      src.start(t0); src.stop(t0 + dur + 0.01);
    }
  }
  function playFall()        { fallBody(FALL_MUL, FALL_MS, false); }
  function playFallDistant() { fallBody(FALL_DISTANT_MUL, FALL_DISTANT_MS, true); }

  // ---- the castle SHIFTS on a section advance: a low wooden groan — two detuned saws sagging downward
  //      under a slow swell (like timber taking load) + a dry lowpassed creak. No strike, no explosion. ----
  function playGroan() {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime, dur = GROAN_MS / 1000;
    for (var k = 0; k < 2; k++) {
      var osc = c.createOscillator(), g = c.createGain();
      osc.type = 'sawtooth';
      var f = k === 0 ? GROAN_HZ : GROAN_HZ2;
      osc.frequency.setValueAtTime(f * 1.06, t0);
      osc.frequency.exponentialRampToValueAtTime(f, t0 + dur);          // pitch sags as the structure settles
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(MASTER * GROAN_MUL * (k === 0 ? 1 : 0.6), t0 + dur * 0.4); // slow swell
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      var lp = filter('lowpass', GROAN_LP, 0.8);
      osc.connect(g);
      if (lp) { g.connect(lp); lp.connect(c.destination); } else g.connect(c.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.02);
    }
    var src = noiseSrc(whiteNoiseBuf(), false);
    if (src) {
      var nlp = filter('lowpass', GROAN_CREAK_LP, 0.7);
      var ng = c.createGain();
      ng.gain.setValueAtTime(0.0001, t0);
      ng.gain.exponentialRampToValueAtTime(MASTER * GROAN_MUL * 0.4, t0 + dur * 0.3);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.8);
      src.connect(nlp ? nlp : ng);
      if (nlp) nlp.connect(ng);
      ng.connect(c.destination);
      src.start(t0); src.stop(t0 + dur + 0.02);
    }
  }

  // ============================ R22 BIWA SAMPLE LOADER + PLAYERS ===========
  // Kick the fetch+decode of the six wavs. Idempotent, feature-detected: bails BEFORE any fetch when
  // the context can't decode (headless / disabled), so smoke never touches the network and stays
  // exitable. Called on the first sound-unlock gesture (startAmbient at round start, and the intro).
  function loadBiwa() {
    if (biwaLoadStarted) return;                       // idempotent
    var c = ac();
    if (!c || !c.decodeAudioData) return;              // no real ctx / disabled → no load (RG-C5-safe, headless-safe)
    if (typeof fetch !== 'function') return;           // no fetch → no network, process stays exitable
    biwaLoadStarted = true;
    for (var i = 0; i < BIWA_COUNT; i++) {
      (function (idx) {
        fetch(BIWA_SRC + (idx + 1) + '.wav')
          .then(function (r) { return r.arrayBuffer(); })
          .then(function (ab) {
            // decodeAudioData: promise form (modern) OR callback form (older Safari) — support both.
            return new Promise(function (res, rej) {
              var p;
              try { p = c.decodeAudioData(ab, function (b) { res(b); }, function (e) { rej(e); }); }
              catch (e) { rej(e); return; }
              if (p && p.then) p.then(res, rej);
            });
          })
          .then(function (buf) { biwaBufs[idx] = buf; })
          .catch(function () {});                        // a missing/undecodable sample simply never sounds
      })(i);
    }
  }

  // One buffer-source at the FIXED amplitude (no value scaling). If the sample is not decoded yet
  // (first gesture still in flight) it kicks the loader and plays nothing — never throws.
  function playBiwa(i) {
    var c = ac();
    if (!c || !c.createBufferSource) return;           // disabled / headless → silent
    var buf = biwaBufs[i];
    if (!buf) { loadBiwa(); return; }                  // not ready: ensure load is running, play nothing this time
    var t0 = c.currentTime;
    var src = c.createBufferSource();
    src.buffer = buf;
    var g = c.createGain();
    g.gain.setValueAtTime(MASTER * BIWA_MUL, t0);      // ONE fixed gain for all six (value-independent)
    src.connect(g); g.connect(c.destination);
    try { src.start(t0); } catch (e) {}
  }

  // Six zero-param players, low→high. The call site picks the index by section depth (structural).
  function twang1() { playBiwa(0); }
  function twang2() { playBiwa(1); }
  function twang3() { playBiwa(2); }
  function twang4() { playBiwa(3); }
  function twang5() { playBiwa(4); }
  function twang6() { playBiwa(5); }

  // ============================ AMBIENT BED ================================
  var ambientOn = false;
  var ambientNodes = null;   // { src, gain }
  var crackleTimer = null;

  function crackle() {
    var c = ac();
    if (!c) return;
    var src = noiseSrc(whiteNoiseBuf(), false);
    var bp = filter('bandpass', CRACKLE_BP, CRACKLE_Q);
    if (!src || !bp) return;
    var g = c.createGain();
    var t0 = c.currentTime, dur = CRACKLE_MS / 1000;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(CRACKLE_GAIN, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp); bp.connect(g); g.connect(c.destination);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  // Re-arms itself only while ambientOn. Because startAmbient() bails BEFORE
  // setting ambientOn whenever noise buffers are unsupported (headless), this
  // scheduler is never entered under the smoke stub — so no timer is ever armed
  // and the node process stays exitable.
  function scheduleCrackle() {
    if (!ambientOn) return;
    var wait = CRACKLE_MIN_MS + Math.random() * (CRACKLE_MAX_MS - CRACKLE_MIN_MS);
    crackleTimer = setTimeout(function () {
      crackleTimer = null;
      if (!ambientOn) return;
      crackle();
      scheduleCrackle();
    }, wait);
  }

  function startAmbient() {
    if (ambientOn) return;                       // idempotent
    var c = ac();
    if (!c) return;                              // disabled
    loadBiwa();                                  // R22: first sound-unlock gesture also primes the biwa samples (feature-detected)
    var src = noiseSrc(brownNoiseBuf(), true);
    if (!src) return;                            // no buffer support -> no bed, no timer
    var t0 = c.currentTime;
    var lp = filter('lowpass', AMBIENT_LP, 0.7);
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(AMBIENT_GAIN, t0 + AMBIENT_FADE_S);
    src.connect(lp ? lp : g);
    if (lp) lp.connect(g);
    g.connect(c.destination);
    try { src.start(t0); } catch (e) { return; }
    ambientNodes = { src: src, gain: g };
    ambientOn = true;
    scheduleCrackle();
  }

  function stopAmbient() {
    ambientOn = false;
    if (crackleTimer != null) { try { clearTimeout(crackleTimer); } catch (e) {} crackleTimer = null; }
    if (ambientNodes && ctx) {
      var t = ctx.currentTime;
      try {
        ambientNodes.gain.gain.setValueAtTime(AMBIENT_GAIN, t);
        ambientNodes.gain.gain.exponentialRampToValueAtTime(0.0001, t + AMBIENT_FADE_S);
        ambientNodes.src.stop(t + AMBIENT_FADE_S + 0.05);
      } catch (e) {}
    }
    ambientNodes = null;
  }

  // ============================ INTRO HEARTBEAT (R3) =======================
  // A low lub-dub thump repeating at 72bpm under the boss dialogue. Same self-rescheduling setTimeout
  // pattern as the ambient crackle: startHeartbeat bails BEFORE arming any timer when audio is disabled,
  // and the scheduler only re-arms while heartOn — so it is never a stray timer (a stopped/muted intro
  // leaves nothing running). FIXED amplitude, module-const timings (RG-C5). Oscillator-only (no buffers).
  var heartOn = false, heartTimer = null;
  function heartThump(delayS, mul) {
    var c = ac();
    if (!c) return;
    var t0 = c.currentTime + delayS, dur = HEART_THUMP_MS / 1000;
    var osc = c.createOscillator(), g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(HEART_HZ, t0);
    osc.frequency.exponentialRampToValueAtTime(HEART_HZ * 0.6, t0 + dur);   // pitch drops as the thump decays
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(MASTER * HEART_MUL * mul, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    var lp = filter('lowpass', HEART_LP, 0.8);
    osc.connect(g);
    if (lp) { g.connect(lp); lp.connect(c.destination); } else g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  function playHeartbeat() { heartThump(0, 1); heartThump(HEART_DUB_S, 0.6); }   // lub (full) + dub (softer)
  function scheduleHeart() {
    if (!heartOn) return;
    heartTimer = setTimeout(function () {
      heartTimer = null;
      if (!heartOn) return;
      playHeartbeat();
      scheduleHeart();
    }, HEART_INTERVAL_MS);
  }
  function startHeartbeat() {
    if (heartOn) return;                         // idempotent
    var c = ac();
    if (!c) return;                              // disabled / headless → no-op, arms NO timer
    heartOn = true;
    playHeartbeat();
    scheduleHeart();
  }
  function stopHeartbeat() {
    heartOn = false;
    if (heartTimer != null) { try { clearTimeout(heartTimer); } catch (e) {} heartTimer = null; }
  }

  // ============================ TOGGLE ====================================
  function setEnabled(on) {
    enabled = !!on;
    if (!enabled) { stopAmbient(); stopHeartbeat(); }   // muting kills the bed + the heartbeat too
  }
  function isEnabled() { return enabled; }

  window.MazeAudio = {
    // existing (timbre-swapped, same signatures)
    playTick: playTick, playSelect: playSelect, playStep: playStep,
    playCash: playCash, playCrash: playCrash, playWin: playWin,
    // new zero-param cues
    playStepPioneer: playStepPioneer, playCrashDistant: playCrashDistant,
    playTurnStart: playTurnStart, playUiTick: playUiTick, playWhoosh: playWhoosh,
    playThud: playThud, playRiser: playRiser, playStinger: playStinger,
    // TRAP-CASTLE re-voice (R1): pluck on pick · wooden thunk on safe reveal · falling whoosh + all-stop
    playPluck: playPluck, playHatchOpen: playHatchOpen,
    playFall: playFall, playFallDistant: playFallDistant,
    playGroan: playGroan,   // R2: low wooden castle-shift groan on a section advance
    // R22 biwa motif: six zero-param recorded plucks (low→high) + the first-gesture sample loader.
    // The call site indexes biwaTwang by STRUCTURAL depth only (RG-C5); loadBiwa is the unlock primer.
    biwaTwang: [twang1, twang2, twang3, twang4, twang5, twang6], loadBiwa: loadBiwa,
    // R3 intro heartbeat (72bpm lub-dub; start/stop like the ambient bed)
    startHeartbeat: startHeartbeat, stopHeartbeat: stopHeartbeat,
    // ambient bed
    startAmbient: startAmbient, stopAmbient: stopAmbient,
    // toggle
    setEnabled: setEnabled, isEnabled: isEnabled,
  };
})();
