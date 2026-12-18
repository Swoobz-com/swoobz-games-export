/* WACKER MOLE — THE SOUND. globalThis.WackerAudio
 *
 * Every cue here is SYNTHESISED at runtime. Not one sample, not one fetch, not
 * one base64 blob: this page is opened straight off disk over file://, and
 * anything that had to be loaded would either 404 or arrive after the beat it
 * was for. What you hear is oscillators, two deterministic noise buffers,
 * filters and envelopes. (It is also why nothing was generated: Higgsfield's
 * audio models are game-pipeline-only and cannot make standalone SFX.)
 *
 * ── THE LAW OF THE IMPACT SOUND ─────────────────────────────────────────────
 * whack() TAKES NO ARGUMENTS and is acoustically identical on a clean whack and
 * on a fox. The hammer lands BEFORE the player learns the outcome, so a thock
 * that differed by even a few Hz would hand the result to an attentive ear a
 * third of a second early and the reveal would be dead on arrival. This is the
 * audio half of the rule the fight cloud already obeys in game.js: everything
 * the player can PERCEIVE before the reveal must be identical across outcomes.
 * bust() fires LATER, at the reveal, and that one is allowed to be its own
 * sound.
 * It is enforced structurally, not by care. whack() is arity 0; the builder it
 * calls reads no state at all, only the module consts declared above it; and
 * the whole export is frozen, so a future maintainer cannot quietly replace it
 * with a wider signature. If you find yourself wanting to pass something in
 * here, the thing you actually want is a second cue that fires at the reveal.
 *
 * ── RG-C5 ───────────────────────────────────────────────────────────────────
 * Every timing, frequency, gain and envelope number in this file is a
 * module-level constant. Nothing is computed from the bank, the win, the stake,
 * the streak or the session, so collect() at 0.96x is the same 800ms of coins
 * as collect() at 5000x — there is no big-win variant and adding one is the
 * violation, not the feature. The ONLY permitted variation is pitch by TIER
 * (popUp, rare), because the tier is printed on the crew member's plaque before
 * the player commits: it describes the choice on offer, not the reward
 * received. Every public cue except those two is arity 0, which is the cheapest
 * possible proof — `WackerAudio.collect.length === 0` is a test anyone can run.
 *
 * ── WHAT IT MEASURES ────────────────────────────────────────────────────────
 * Rendered through an OfflineAudioContext at 48kHz, 2026-08-18. Length is to
 * -60dBFS absolute; the spec column is the style guide's section 06.
 *
 *   cue          spec    measured   peak dBFS   rms dBFS
 *   pop-up       90ms    89.9ms     -16.5       -23.6     (all six tiers)
 *   whack        140ms   139.3ms    -11.9       -23.2     the loudest thing here
 *   duck         160ms   158.2ms    -19.0       -36.1
 *   rare         400ms   399.5ms    -14.0       -24.5
 *   collect      800ms   799.3ms    -17.5       -29.9
 *   bust         500ms   499.0ms    -17.4       -29.2
 *   ambient bed  loop    n/a        -18.1       -28.0     <- the style guide's one hard number
 *
 * The whack identity was measured, not asserted: eight renders, all 28 pairs
 * compared sample by sample, and the emitted graph (23 automation/start/stop
 * events) byte-identical every time. The rendered PCM agrees to 2.98e-8, one
 * float32 ULP, 138dB under the cue's own peak — and a three-layer graph built
 * outside this file, with WackerAudio never loaded, disagrees with ITSELF by
 * exactly the same amount, because Chromium sums a node's inputs in an order
 * that is not stable across contexts and float addition is not associative.
 * If you re-run that and see a difference LARGER than about 1e-6, something in
 * here has started reading state and the reveal is leaking.
 *
 * ── NEVER BLOCKS THE GAME ───────────────────────────────────────────────────
 * No AudioContext is constructed at load time (on file:// that yields a
 * suspended context and a console warning before the player has done anything).
 * It is built lazily in unlock(), from the first real gesture. If the API is
 * missing, or anything throws, `dead` latches and every public function becomes
 * a silent no-op — a machine with no audio must play exactly as it does now,
 * and must not print anything to the console while doing it.
 */
(function (root) {
  'use strict';

  /* ── master ─────────────────────────────────────────────────────────────── */

  var MASTER_GAIN = 0.8;        // headroom, not loudness: cues sum, see NO LIMITER below
  var MUTE_FADE_S = 0.06;       // long enough that a mute is a fade and not a click
  var CUE_TAIL_S = 0.004;       // every cue is hard-zeroed over its last 4ms
  var MAX_VOICES = 10;          // the deal fires 3 pop-ups inside ~120ms; 10 is slack, not a ceiling anyone reaches
  var EPS = 0.00008;            // exponentialRamp cannot touch zero; this is the floor everything falls to
  var STORE_KEY = 'wacker.muted';

  /* NO LIMITER, NO COMPRESSOR, DELIBERATELY. A DynamicsCompressor would ride the
   * output down when several cues overlap — which means the loudness of a cue
   * would depend on what happened just before it, i.e. on how busy the round is,
   * i.e. on the streak. That is exactly the coupling RG-C5 exists to forbid,
   * even though it points the "safe" way. Headroom is bought with fixed gains
   * instead: peaks are measured, not hoped for. */

  /* ── the cue lengths, straight off the style guide (section 06) ──────────── */
  var POP_MS = 90;
  var WHACK_MS = 140;
  var DUCK_MS = 160;
  var RARE_MS = 400;
  var COLLECT_MS = 800;
  var BUST_MS = 500;

  /* ── POP-UP: a short rising blip, pitched per tier ───────────────────────── */

  /* The pitch ramp IS the risk ramp — SAFE lowest, MAD highest, so a player
   * learns the menu by ear inside one session and can rank three offers before
   * their eye reaches the numbers. The set is D major pentatonic (D4 F#4 A4 D5
   * F#5): 2.52x from bottom to top so the ends are unmistakable, and consonant
   * so three of them landing 60ms apart on one deal is a chord, not a pile-up.
   *
   * CLIMB IS DELIBERATELY THE SAME PITCH AS SAFE, and that is not an oversight.
   * The climb step is 27/25 — the identical ratio SAFE offers — so every climb
   * pop really is a safe-sized step and really does carry safe's ~92.6% chance.
   * Pitch here encodes the STEP, and the step is the same step. Giving the climb
   * a pitch of its own would be inventing a difference the maths does not have. */
  var POP_HZ = {
    safe: 293.66, steady: 369.99, bold: 440.00, wild: 587.33, mad: 739.99,
    climb: 293.66,
  };
  var POP_RISE = 1.19;          // the "rising" in rising blip — a whole tone up over the cue
  var POP_RISE_S = 0.055;       // …and it lands before the decay, or the rise is inaudible
  var POP_GAIN = 0.16;          // the deal is background; the impact is the star
  var POP_ATTACK_S = 0.004;
  var POP_END_FRAC = 0.30;      // still well above -60dBFS at 90ms, so the cue measures its stated length
  var POP_LP_HZ = 2600;         // a raw square at 740Hz is a dentist drill; this makes it a toy
  var POP_LP_Q = 0.7;

  /* ── WHACK: wooden thock with a sub-bass thump under it ──────────────────── */

  /* Three layers, and the order they decay in is the whole trick: the CLACK is
   * the contact (gone in 30ms), the THOCK is the hollow wooden body of the
   * mallet (55ms), and the THUMP is the only thing still sounding at 140ms.
   * The style guide is right that the thump is what makes it feel good — it is
   * the layer you feel in the desk rather than hear, and it is what stops a
   * whack reading as a mouse click. */
  var CLACK_BP_HZ = 1500;
  var CLACK_Q = 2.2;
  var CLACK_GAIN = 0.17;
  var CLACK_S = 0.030;
  var THOCK_HZ = 210;
  var THOCK_DROP_HZ = 128;      // a body that falls in pitch reads as wood; a steady one reads as a bell
  var THOCK_GAIN = 0.22;
  var THOCK_S = 0.055;
  var THUMP_HZ = 108;
  var THUMP_DROP_HZ = 42;
  var THUMP_GAIN = 0.34;
  var THUMP_ATTACK_S = 0.005;
  var THUMP_END_FRAC = 0.02;

  /* ── DUCK: descending airy pfft. Comic, not punishing ────────────────────── */

  /* Noise-led on purpose. A skip is not a loss and must never sound like one:
   * pitch it and it becomes a sad little tone, so the pitched layer under this
   * is at a third of the noise's gain and exists only to give the fall a
   * direction. */
  var DUCK_BP_FROM = 1900;
  var DUCK_BP_TO = 430;
  var DUCK_Q = 1.1;
  var DUCK_GAIN = 0.22;         // sounds high, but a Q=1.1 bandpass throws most of the noise away — measured peak is -17dBFS
  var DUCK_ATTACK_S = 0.010;
  var DUCK_END_FRAC = 0.10;
  var DUCK_WHISTLE_FROM = 520;
  var DUCK_WHISTLE_TO = 190;
  var DUCK_WHISTLE_GAIN = 0.062;

  /* ── RARE: two-note klaxon + bulb-buzz, when a long shot is on the board ──── */

  /* WILD and MAD are the rare deals (weights 13 and 5 against 30/30/22 — see
   * TIERS in math.js). This is the cue that is allowed to be a bit rude, because
   * its job is to make you look up. It is NOT a reward sound and never plays on
   * an outcome: it announces an OFFER, before any commitment exists.
   * A klaxon is two alternating notes, so these are pairs, and MAD's pair sits a
   * fifth above WILD's — same ramp direction as the pop-ups, so the two cues
   * agree about which way "wilder" is. */
  var RARE_HZ = { wild: [523.25, 392.00], mad: [783.99, 587.33] };
  var RARE_NOTE_S = 0.190;      // 190 + 20 gap + 190 = the published 400ms exactly
  var RARE_GAP_S = 0.020;
  var RARE_GAIN = 0.13;
  var RARE_TAIL_FRAC = 0.06;    // the last note is still sounding AT 400ms; the cue tail cuts it. Ramping it to zero early made the cue measure 359ms.
  var RARE_DETUNE = 8;          // cents; two saws a hair apart is a klaxon, one saw is a buzzer
  var RARE_LP_HZ = 1800;
  var RARE_ATTACK_S = 0.012;    // not zero: an instant saw edge is the harsh thing we are avoiding
  var BUZZ_HZ = 120;            // the bulb in the sign, i.e. mains hum's second harmonic
  var BUZZ_BP_HZ = 900;
  var BUZZ_Q = 6;
  var BUZZ_GAIN = 0.045;

  /* ── COLLECT: coin cascade, resolving upward. The only long cue ──────────── */

  /* NINE COINS BECAUSE THERE ARE NINE HOLES — a constant, not a count of
   * anything that happened. This cue is byte-identical at 0.96x and at 5000x:
   * no extra coins for a bigger bank, no higher resolve note for a longer round,
   * no second layer past some threshold. If someone ever asks for a "big win"
   * variant, the answer is in the RG-C5 note at the top of this file. */
  var COIN_COUNT = 9;
  var COIN_STEP_S = 0.062;
  var COIN_S = 0.210;
  var COIN_HZ = [523.25, 587.33, 659.25, 783.99, 880.00, 987.77, 1174.66, 1318.51, 1567.98];
  var COIN_GAIN = 0.115;
  var COIN_PARTIAL = 2.76;      // an inharmonic partial is what makes a sine sound like metal
  var COIN_PARTIAL_GAIN = 0.34;
  var COIN_ATTACK_S = 0.003;
  var SHIMMER_HP_HZ = 3200;
  var SHIMMER_GAIN = 0.045;     // the sound of coins hitting each other, under the notes
  var RESOLVE_AT_S = 0.560;
  var RESOLVE_S = 0.240;
  var RESOLVE_HZ = 1046.50;     // the octave the cascade has been climbing towards — it lands, it does not launch
  var RESOLVE_GAIN = 0.100;

  /* ── BUST: descending three-note sting. Sad, brief, never a buzzer ───────── */

  /* G4 → E4 → B3: a fall the ear hears as a shrug, not a punishment. Everything
   * about this cue is chosen to stay on the right side of "not cruel" — sine and
   * triangle only (no saw, no noise, nothing with an edge), a 12ms attack so
   * nothing stabs, a 1200Hz lowpass over the lot, and it is over in half a
   * second. The sub underneath is felt rather than heard and is the only reason
   * this reads as weight instead of as a wrong-answer beep. */
  var BUST_HZ = [392.00, 329.63, 246.94];
  var BUST_STEP_S = 0.120;
  var BUST_NOTE_S = [0.150, 0.150, 0.260];
  var BUST_GAIN = 0.160;
  var BUST_TAIL_FRAC = 0.05;    // the third note is still sounding AT 500ms; the cue tail cuts it. Without this the sting measured 405ms against a 500ms spec.
  var BUST_ATTACK_S = 0.012;
  var BUST_LP_HZ = 1200;
  var BUST_SUB_HZ = 98.00;      // an octave under the last note
  var BUST_SUB_GAIN = 0.100;
  var BUST_SUB_TAIL_FRAC = 0.04;

  /* ── AMBIENT: the boardwalk bed ──────────────────────────────────────────── */

  /* -28dBFS, and it must never build, swell or resolve. Everything that moves in
   * here moves on a sub-0.1Hz LFO, which is slow enough that the change is not
   * perceivable as a direction — it just stops the bed sounding like a dead
   * loop. There is no envelope over session time and nothing here reacts to the
   * game at all: the bed is the room, and the room does not care how you are
   * doing. That is also what makes it safe under RG-C5 — an ambient layer that
   * thickened as the bank grew would be an escalation with no volume knob. */
  var AMB_GAIN = 0.1375;        // NOT chosen by ear: tuned until the bed's steady-state RMS measured -28dBFS through the master. Change it and the style guide's one hard audio number is wrong.
  var AMB_FADE_S = 0.5;
  var HUM_A_HZ = 100.0;         // mains hum, the sound of a lit sign from thirty feet away
  var HUM_B_HZ = 150.7;         // a fifth up and deliberately NOT 150: the beat is what keeps it alive
  var HUM_GAIN = 0.30;
  var HUM_LP_HZ = 320;
  var HUM_LFO_HZ = 0.071;
  var HUM_LFO_DEPTH = 0.09;
  var WASH_S = 4.0;             // the crowd loop; its ends are crossfaded, see brownBuffer()
  var WASH_LP_HZ = 700;
  var WASH_LFO_HZ = 0.037;
  var WASH_LFO_DEPTH_HZ = 160;
  var WASH_GAIN = 0.55;
  var CHIME_HZ = [1046.50, 1318.51, 1567.98, 880.00];   // a far-off cabinet paying out, four floors away
  var CHIME_GAIN = 0.055;
  var CHIME_S = 0.9;
  var CHIME_PARTIAL = 2.4;
  var CHIME_MIN_S = 9;          // sparse enough that it never becomes a rhythm you can wait for
  var CHIME_MAX_S = 26;
  var SCHED_TICK_MS = 2000;     // lookahead scheduler: cheap, and immune to timer jitter
  var SCHED_WINDOW_S = 6;

  /* ── noise ──────────────────────────────────────────────────────────────── */

  /* THE NOISE IS DETERMINISTIC AND THAT IS A CORRECTNESS PROPERTY, not a
   * micro-optimisation. Math.random() in the whack's clack layer would make two
   * whacks physically different waveforms, and the identity claim at the top of
   * this file would become unprovable — you cannot assert "the fox and the clean
   * whack sound the same" about a sound that is never the same twice. One fixed
   * seed, one buffer per context, every cue reads it from offset 0. */
  var NOISE_SEED = 0x9E3779B9;
  var WHITE_S = 1.0;            // longer than the longest noise layer any cue uses

  function xorshift(state) {
    var s = state >>> 0;
    s ^= (s << 13); s >>>= 0;
    s ^= (s >>> 17); s >>>= 0;
    s ^= (s << 5); s >>>= 0;
    return s;
  }

  var bufCache = (typeof WeakMap === 'function') ? new WeakMap() : null;
  function cachedBuffer(ctx, key, make) {
    if (!bufCache) return make(ctx);
    var m = bufCache.get(ctx);
    if (!m) { m = {}; bufCache.set(ctx, m); }
    if (!m[key]) m[key] = make(ctx);
    return m[key];
  }

  function whiteBuffer(ctx) {
    return cachedBuffer(ctx, 'white', function (c) {
      var n = Math.max(1, Math.floor(c.sampleRate * WHITE_S));
      var buf = c.createBuffer(1, n, c.sampleRate);
      var d = buf.getChannelData(0), s = NOISE_SEED;
      for (var i = 0; i < n; i++) { s = xorshift(s); d[i] = (s / 2147483648) - 1; }
      return buf;
    });
  }

  /* The crowd wash loops forever, so its two ends have to MEET. Generating n+x
   * samples and crossfading the overhang back over the head makes sample n-1 →
   * sample 0 a continuous step in the original stream — a plain noise buffer set
   * to loop clicks once every WASH_S, quietly, forever, and it is the kind of
   * defect nobody can name but everybody hears. */
  function brownBuffer(ctx) {
    return cachedBuffer(ctx, 'brown', function (c) {
      var n = Math.max(2, Math.floor(c.sampleRate * WASH_S));
      var x = Math.max(1, Math.floor(c.sampleRate * 0.25));
      var tmp = new Float32Array(n + x);
      var s = NOISE_SEED ^ 0x5A5A5A5A, last = 0;
      for (var i = 0; i < n + x; i++) {
        s = xorshift(s);
        var w = (s / 2147483648) - 1;
        last = (last + 0.02 * w) / 1.02;
        tmp[i] = last * 3.2;
      }
      var buf = c.createBuffer(1, n, c.sampleRate);
      var d = buf.getChannelData(0);
      for (i = 0; i < n; i++) d[i] = tmp[i];
      for (i = 0; i < x; i++) {
        var w2 = i / x;
        d[i] = tmp[i] * w2 + tmp[n + i] * (1 - w2);
      }
      return buf;
    });
  }

  /* The bed's chime times and pitches. Seeded so an offline render of the bed is
   * reproducible and can be measured; the sequence never repeats inside a
   * session, which is all "random" has to mean here. */
  var chimeState = NOISE_SEED ^ 0x2545F491;
  function rnd01() { chimeState = xorshift(chimeState); return chimeState / 4294967296; }

  /* ── param helpers ──────────────────────────────────────────────────────── */

  /* Wrapped because a hostile or partial AudioParam implementation must degrade
   * to silence rather than throw into the game's click handler. */
  function setV(p, v, t) { try { p.setValueAtTime(v, t); } catch (e) { /* silent by design */ } }
  function expR(p, v, t) {
    try { p.exponentialRampToValueAtTime(v < EPS ? EPS : v, t); } catch (e) { setV(p, v, t); }
  }
  function linR(p, v, t) {
    if (p && typeof p.linearRampToValueAtTime === 'function') {
      try { p.linearRampToValueAtTime(v, t); return; } catch (e) { /* fall through */ }
    }
    setV(p, v, t);
  }

  /* ── the voice ──────────────────────────────────────────────────────────── */

  var live = 0;                 // voices currently sounding; the cap lives on this

  var FEAT = { filter: false, buffer: false };

  function Voice(ctx, dest, t0, durS) {
    this.ctx = ctx;
    this.t0 = t0;
    this.endT = t0 + durS;
    this.nodes = [];
    this.pending = 0;
    this.gone = false;
    var out = ctx.createGain();
    /* Every cue is hard-zeroed over its last CUE_TAIL_S. That is what makes the
     * published lengths in the table above TRUE rather than approximate: an
     * exponential decay never actually stops, so without this a 140ms whack
     * measures whatever its slowest layer felt like. At the level the tail
     * starts from the cut is far under audibility. */
    setV(out.gain, 1, t0);
    setV(out.gain, 1, Math.max(t0, this.endT - CUE_TAIL_S));
    linR(out.gain, 0, this.endT);
    out.connect(dest);
    this.out = out;
    this.nodes.push(out);
    live++;
  }
  Voice.prototype.keep = function (n) { this.nodes.push(n); return n; };
  Voice.prototype.gainNode = function (v) {
    var g = this.ctx.createGain();
    setV(g.gain, v, this.t0);
    return this.keep(g);
  };
  Voice.prototype.osc = function (type, hz) {
    var o = this.ctx.createOscillator();
    try { o.type = type; } catch (e) { /* some stubs only do sine */ }
    setV(o.frequency, hz, this.t0);
    return this.keep(o);
  };
  Voice.prototype.filter = function (type, hz, q) {
    if (!FEAT.filter) return null;
    var f = this.ctx.createBiquadFilter();
    f.type = type;
    setV(f.frequency, hz, this.t0);
    if (q !== undefined) setV(f.Q, q, this.t0);
    return this.keep(f);
  };
  Voice.prototype.noise = function () {
    if (!FEAT.buffer) return null;
    var s = this.ctx.createBufferSource();
    s.buffer = whiteBuffer(this.ctx);
    return this.keep(s);
  };
  /* start + stop + teardown in one call, so no source can be created without
   * also being scheduled to end and to disconnect itself. That is the whole
   * leak story: a session is thousands of cues and every node here is unreachable
   * garbage the instant its source fires onended. */
  Voice.prototype.play = function (src, startT, stopT) {
    var self = this;
    try {
      src.start(startT);
      src.stop(stopT);
    } catch (e) { this.dispose(); return; }
    this.pending++;
    src.onended = function () {
      src.onended = null;
      if (--self.pending <= 0) self.dispose();
    };
  };
  Voice.prototype.dispose = function () {
    if (this.gone) return;
    this.gone = true;
    live--;
    for (var i = 0; i < this.nodes.length; i++) {
      try { this.nodes[i].disconnect(); } catch (e) { /* already gone */ }
    }
    this.nodes.length = 0;
  };

  /* ── the cues ───────────────────────────────────────────────────────────────
   * Each builder takes (ctx, dest, t0) and NOTHING ELSE. There is no parameter
   * on any of them through which a bank, an outcome, a streak or a stake could
   * arrive, which is the structural half of the two laws at the top. */

  function buildPop(ctx, dest, t0, hz) {
    var v = new Voice(ctx, dest, t0, POP_MS / 1000);
    var o = v.osc('square', hz);
    expR(o.frequency, hz * POP_RISE, t0 + POP_RISE_S);
    var g = v.gainNode(EPS);
    expR(g.gain, POP_GAIN, t0 + POP_ATTACK_S);
    expR(g.gain, POP_GAIN * POP_END_FRAC, v.endT);
    var lp = v.filter('lowpass', POP_LP_HZ, POP_LP_Q);
    o.connect(g);
    if (lp) { g.connect(lp); lp.connect(v.out); } else { g.connect(v.out); }
    v.play(o, t0, v.endT);
    return v;
  }

  function buildWhack(ctx, dest, t0) {
    var v = new Voice(ctx, dest, t0, WHACK_MS / 1000);

    /* the contact — a filtered noise chip, gone before you can name it */
    var n = v.noise();
    if (n) {
      var ng = v.gainNode(EPS);
      expR(ng.gain, CLACK_GAIN, t0 + 0.002);
      expR(ng.gain, EPS, t0 + CLACK_S);
      var bp = v.filter('bandpass', CLACK_BP_HZ, CLACK_Q);
      n.connect(ng);
      if (bp) { ng.connect(bp); bp.connect(v.out); } else { ng.connect(v.out); }
      v.play(n, t0, t0 + CLACK_S);
    }

    /* the wooden body */
    var t = v.osc('triangle', THOCK_HZ);
    expR(t.frequency, THOCK_DROP_HZ, t0 + THOCK_S);
    var tg = v.gainNode(EPS);
    expR(tg.gain, THOCK_GAIN, t0 + 0.003);
    expR(tg.gain, EPS, t0 + THOCK_S);
    t.connect(tg); tg.connect(v.out);
    v.play(t, t0, t0 + THOCK_S);

    /* the thump — the only layer still sounding at 140ms, and the reason a
     * whack lands in the desk instead of in the speakers */
    var s = v.osc('sine', THUMP_HZ);
    expR(s.frequency, THUMP_DROP_HZ, v.endT);
    var sg = v.gainNode(EPS);
    expR(sg.gain, THUMP_GAIN, t0 + THUMP_ATTACK_S);
    expR(sg.gain, THUMP_GAIN * THUMP_END_FRAC, v.endT);
    s.connect(sg); sg.connect(v.out);
    v.play(s, t0, v.endT);

    return v;
  }

  function buildDuck(ctx, dest, t0) {
    var v = new Voice(ctx, dest, t0, DUCK_MS / 1000);
    var n = v.noise();
    if (n) {
      var g = v.gainNode(EPS);
      expR(g.gain, DUCK_GAIN, t0 + DUCK_ATTACK_S);
      expR(g.gain, DUCK_GAIN * DUCK_END_FRAC, v.endT);
      var bp = v.filter('bandpass', DUCK_BP_FROM, DUCK_Q);
      if (bp) {
        expR(bp.frequency, DUCK_BP_TO, v.endT);
        n.connect(bp); bp.connect(g);
      } else {
        n.connect(g);
      }
      g.connect(v.out);
      v.play(n, t0, v.endT);
    }
    /* the direction of the fall, under the air. Kept quiet on purpose — a skip
     * is not a loss and must not get a sad little tune of its own. */
    var o = v.osc('sine', DUCK_WHISTLE_FROM);
    expR(o.frequency, DUCK_WHISTLE_TO, v.endT);
    var og = v.gainNode(EPS);
    expR(og.gain, DUCK_WHISTLE_GAIN, t0 + DUCK_ATTACK_S);
    expR(og.gain, EPS, v.endT);
    o.connect(og); og.connect(v.out);
    v.play(o, t0, v.endT);
    return v;
  }

  function buildRare(ctx, dest, t0, pair) {
    var v = new Voice(ctx, dest, t0, RARE_MS / 1000);
    var lp = v.filter('lowpass', RARE_LP_HZ, 0.9);
    var bus = lp || v.out;
    if (lp) lp.connect(v.out);

    for (var i = 0; i < pair.length; i++) {
      var last = (i === pair.length - 1);
      var at = t0 + i * (RARE_NOTE_S + RARE_GAP_S);
      /* The last note is deliberately still sounding AT the published length and
       * is ended by the cue tail, not by its own release. A release that fades to
       * silence just before the end makes the cue measure short — this one used
       * to report 359ms against a 400ms spec for exactly that reason. */
      var off = last ? v.endT : at + RARE_NOTE_S;
      var g = v.gainNode(EPS);
      setV(g.gain, EPS, at);
      expR(g.gain, RARE_GAIN, at + RARE_ATTACK_S);
      expR(g.gain, RARE_GAIN, off - 0.02);
      expR(g.gain, last ? RARE_GAIN * RARE_TAIL_FRAC : EPS, off);
      g.connect(bus);
      for (var d = 0; d < 2; d++) {
        var o = v.osc('sawtooth', pair[i]);
        try { setV(o.detune, d === 0 ? -RARE_DETUNE : RARE_DETUNE, t0); } catch (e) { /* no detune param */ }
        o.connect(g);
        v.play(o, at, off);
      }
    }

    /* the bulb in the sign. It runs under both notes and holds all the way to the
     * end, which is what stops the klaxon ending like a car alarm switching off. */
    var b = v.osc('square', BUZZ_HZ);
    var bg = v.gainNode(EPS);
    expR(bg.gain, BUZZ_GAIN, t0 + 0.03);
    expR(bg.gain, BUZZ_GAIN * 0.5, v.endT);
    var bbp = v.filter('bandpass', BUZZ_BP_HZ, BUZZ_Q);
    b.connect(bg);
    if (bbp) { bg.connect(bbp); bbp.connect(v.out); } else { bg.connect(v.out); }
    v.play(b, t0, v.endT);

    return v;
  }

  function buildCollect(ctx, dest, t0) {
    var v = new Voice(ctx, dest, t0, COLLECT_MS / 1000);

    for (var i = 0; i < COIN_COUNT; i++) {
      var at = t0 + i * COIN_STEP_S;
      var off = at + COIN_S;
      var g = v.gainNode(EPS);
      setV(g.gain, EPS, at);
      expR(g.gain, COIN_GAIN, at + COIN_ATTACK_S);
      expR(g.gain, EPS, off);
      g.connect(v.out);
      var o = v.osc('sine', COIN_HZ[i]);
      o.connect(g);
      v.play(o, at, off);
      var p = v.osc('sine', COIN_HZ[i] * COIN_PARTIAL);
      var pg = v.gainNode(COIN_PARTIAL_GAIN);
      p.connect(pg); pg.connect(g);
      v.play(p, at, off);
    }

    /* coins hitting each other, rather than coins as notes */
    var n = v.noise();
    if (n) {
      var sg = v.gainNode(EPS);
      expR(sg.gain, SHIMMER_GAIN, t0 + 0.02);
      expR(sg.gain, EPS, t0 + RESOLVE_AT_S);
      var hp = v.filter('highpass', SHIMMER_HP_HZ, 0.8);
      n.connect(sg);
      if (hp) { sg.connect(hp); hp.connect(v.out); } else { sg.connect(v.out); }
      v.play(n, t0, t0 + RESOLVE_AT_S);
    }

    /* the landing. It is the octave the cascade has been walking towards, so the
     * cue RESOLVES rather than just stopping — and it is a fixed note, because a
     * resolve that climbed with the payout would be an escalation. */
    var rAt = t0 + RESOLVE_AT_S;
    var rOff = rAt + RESOLVE_S;
    var rg = v.gainNode(EPS);
    setV(rg.gain, EPS, rAt);
    expR(rg.gain, RESOLVE_GAIN, rAt + 0.01);
    expR(rg.gain, RESOLVE_GAIN * 0.10, v.endT);
    rg.connect(v.out);
    var r1 = v.osc('sine', RESOLVE_HZ);
    r1.connect(rg);
    v.play(r1, rAt, rOff < v.endT ? v.endT : rOff);
    var r2 = v.osc('triangle', RESOLVE_HZ / 2);
    var r2g = v.gainNode(0.5);
    r2.connect(r2g); r2g.connect(rg);
    v.play(r2, rAt, rOff < v.endT ? v.endT : rOff);

    return v;
  }

  function buildBust(ctx, dest, t0) {
    var v = new Voice(ctx, dest, t0, BUST_MS / 1000);
    var lp = v.filter('lowpass', BUST_LP_HZ, 0.7);
    var bus = lp || v.out;
    if (lp) lp.connect(v.out);

    for (var i = 0; i < BUST_HZ.length; i++) {
      var last = (i === BUST_HZ.length - 1);
      var at = t0 + i * BUST_STEP_S;
      /* as in buildRare: the last note is ended by the cue tail at the published
       * length, not by its own release, or the sting measures short */
      var off = last ? v.endT : at + BUST_NOTE_S[i];
      if (off > v.endT) off = v.endT;
      var g = v.gainNode(EPS);
      setV(g.gain, EPS, at);
      expR(g.gain, BUST_GAIN, at + BUST_ATTACK_S);
      expR(g.gain, last ? BUST_GAIN * BUST_TAIL_FRAC : EPS, off);
      g.connect(bus);
      var o = v.osc('triangle', BUST_HZ[i]);
      o.connect(g);
      v.play(o, at, off);
    }

    /* weight, not volume. Without this the three notes read as a wrong-answer
     * beep; with it they read as something sitting down. */
    var s = v.osc('sine', BUST_SUB_HZ);
    var sg = v.gainNode(EPS);
    expR(sg.gain, BUST_SUB_GAIN, t0 + 0.04);
    expR(sg.gain, BUST_SUB_GAIN * BUST_SUB_TAIL_FRAC, v.endT);
    s.connect(sg); sg.connect(v.out);
    v.play(s, t0, v.endT);

    return v;
  }

  /* ── the bed ────────────────────────────────────────────────────────────── */

  function chimeAt(ctx, dest, at, hz) {
    var g = ctx.createGain();
    setV(g.gain, EPS, at);
    expR(g.gain, CHIME_GAIN, at + 0.006);
    expR(g.gain, EPS, at + CHIME_S);
    g.connect(dest);
    var o = ctx.createOscillator();
    try { o.type = 'sine'; } catch (e) { /* sine is the default anyway */ }
    setV(o.frequency, hz, at);
    o.connect(g);
    var p = ctx.createOscillator();
    try { p.type = 'sine'; } catch (e) { /* as above */ }
    setV(p.frequency, hz * CHIME_PARTIAL, at);
    var pg = ctx.createGain();
    setV(pg.gain, 0.3, at);
    p.connect(pg); pg.connect(g);
    var stop = at + CHIME_S;
    var open = 2;
    function done() { if (--open > 0) return; try { g.disconnect(); pg.disconnect(); } catch (e) { /* gone */ } }
    o.onended = done; p.onended = done;
    o.start(at); o.stop(stop);
    p.start(at); p.stop(stop);
  }

  /* Builds the whole bed. `horizonS > 0` pre-schedules every chime for a fixed
   * span, which is how the bed can be rendered offline and measured; live it is
   * 0 and the lookahead scheduler in ambientOn() keeps topping it up. */
  function buildBed(ctx, dest, t0, horizonS) {
    var nodes = [];
    function keep(n) { nodes.push(n); return n; }

    var bed = keep(ctx.createGain());
    setV(bed.gain, EPS, t0);
    expR(bed.gain, AMB_GAIN, t0 + AMB_FADE_S);
    bed.connect(dest);

    var sources = [];

    /* the sign, humming */
    var humG = keep(ctx.createGain());
    setV(humG.gain, HUM_GAIN, t0);
    var humLp = FEAT.filter ? keep(ctx.createBiquadFilter()) : null;
    if (humLp) { humLp.type = 'lowpass'; setV(humLp.frequency, HUM_LP_HZ, t0); humLp.connect(bed); }
    humG.connect(humLp || bed);
    [HUM_A_HZ, HUM_B_HZ].forEach(function (hz) {
      var o = keep(ctx.createOscillator());
      try { o.type = 'sine'; } catch (e) { /* default */ }
      setV(o.frequency, hz, t0);
      o.connect(humG);
      sources.push(o);
    });
    var humLfo = keep(ctx.createOscillator());
    try { humLfo.type = 'sine'; } catch (e) { /* default */ }
    setV(humLfo.frequency, HUM_LFO_HZ, t0);
    var humAmt = keep(ctx.createGain());
    setV(humAmt.gain, HUM_LFO_DEPTH, t0);
    humLfo.connect(humAmt); humAmt.connect(humG.gain);
    sources.push(humLfo);

    /* the crowd, four hundred feet away and behind a wall */
    if (FEAT.buffer) {
      var wash = keep(ctx.createBufferSource());
      wash.buffer = brownBuffer(ctx);
      wash.loop = true;
      var washG = keep(ctx.createGain());
      setV(washG.gain, WASH_GAIN, t0);
      var washLp = FEAT.filter ? keep(ctx.createBiquadFilter()) : null;
      if (washLp) {
        washLp.type = 'lowpass';
        setV(washLp.frequency, WASH_LP_HZ, t0);
        wash.connect(washLp); washLp.connect(washG);
        var wLfo = keep(ctx.createOscillator());
        try { wLfo.type = 'sine'; } catch (e) { /* default */ }
        setV(wLfo.frequency, WASH_LFO_HZ, t0);
        var wAmt = keep(ctx.createGain());
        setV(wAmt.gain, WASH_LFO_DEPTH_HZ, t0);
        wLfo.connect(wAmt); wAmt.connect(washLp.frequency);
        sources.push(wLfo);
      } else {
        wash.connect(washG);
      }
      washG.connect(bed);
      sources.push(wash);
    }

    var handle = {
      bed: bed,
      nodes: nodes,
      sources: sources,
      until: t0,
      stopped: false,
    };

    if (horizonS > 0) scheduleChimes(ctx, handle, t0 + horizonS);
    return handle;
  }

  /* Chimes are scheduled ahead on the AUDIO clock, never fired from a timer.
   * A setTimeout that plays a note lands wherever the main thread happens to be;
   * this only has to be woken often enough to top the queue up. */
  function scheduleChimes(ctx, handle, untilT) {
    var t = handle.until;
    var guard = 0;
    while (t < untilT && guard++ < 64) {
      t += CHIME_MIN_S + rnd01() * (CHIME_MAX_S - CHIME_MIN_S);
      if (t >= untilT) break;
      chimeAt(ctx, handle.bed, t, CHIME_HZ[Math.floor(rnd01() * CHIME_HZ.length) % CHIME_HZ.length]);
    }
    handle.until = untilT;
  }

  /* ── the cue table ──────────────────────────────────────────────────────────
   * The single place a cue name maps to a builder. Everything public below goes
   * through this, including the offline test seam — which is exactly why the
   * seam cannot smuggle anything in: it can name a cue, and naming is all it can
   * do. There is no entry that takes an outcome because there is no builder that
   * accepts one. */
  var CUES = {
    'popup:safe':   function (c, d, t) { return buildPop(c, d, t, POP_HZ.safe); },
    'popup:steady': function (c, d, t) { return buildPop(c, d, t, POP_HZ.steady); },
    'popup:bold':   function (c, d, t) { return buildPop(c, d, t, POP_HZ.bold); },
    'popup:wild':   function (c, d, t) { return buildPop(c, d, t, POP_HZ.wild); },
    'popup:mad':    function (c, d, t) { return buildPop(c, d, t, POP_HZ.mad); },
    'popup:climb':  function (c, d, t) { return buildPop(c, d, t, POP_HZ.climb); },
    'whack':        function (c, d, t) { return buildWhack(c, d, t); },
    'duck':         function (c, d, t) { return buildDuck(c, d, t); },
    'rare:wild':    function (c, d, t) { return buildRare(c, d, t, RARE_HZ.wild); },
    'rare:mad':     function (c, d, t) { return buildRare(c, d, t, RARE_HZ.mad); },
    'collect':      function (c, d, t) { return buildCollect(c, d, t); },
    'bust':         function (c, d, t) { return buildBust(c, d, t); },
  };

  /* The published length of every cue, so a gate can check the sound against the
   * style guide without re-reading this file. */
  var CUE_MS = Object.freeze({
    popup: POP_MS, whack: WHACK_MS, duck: DUCK_MS,
    rare: RARE_MS, collect: COLLECT_MS, bust: BUST_MS,
  });

  /* WHICH TIERS GET THE KLAXON — a measured number, not a taste call. The style
   * guide says "Wild appears", but it was written for a three-tier board where
   * WILD was the top of the ramp; this game has five and MAD is that tier.
   * Driven against the real engine over 200,000 beats: a beat contains WILD
   * 47.8% of the time and MAD 19.5%, so a klaxon on both would sound on 62.9%
   * of beats — once every 1.6 deals. A cue that fires on two beats out of three
   * is not an alarm, it is wallpaper, and it is the "boop on everything" failure
   * the brand register exists to prevent. On MAD alone it is one beat in five.
   * RARE_HZ still carries a WILD pair, so widening this is a one-word change if
   * anyone wants to hear it before deciding. */
  var RARE_TIERS = ['mad'];

  /* ── the live context ───────────────────────────────────────────────────── */

  var ctx = null;
  var master = null;
  var dead = false;             // latched: something threw, so this subsystem is a no-op forever
  var muted = false;
  var wantBed = false;
  var bed = null;
  var schedTimer = null;
  var visWired = false;

  (function readMuted() {
    try { muted = root.localStorage.getItem(STORE_KEY) === '1'; } catch (e) { muted = false; }
  })();

  function die() { dead = true; }

  function masterTarget() { return muted ? 0 : MASTER_GAIN; }

  /* Lazily built, from a gesture, and never at load: on file:// a context
   * constructed at parse time comes up suspended and some browsers log about it
   * before the player has touched anything. Safe to call on every click. */
  function unlock() {
    if (dead) return false;
    try {
      if (!ctx) {
        var AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) { die(); return false; }
        ctx = new AC();
        if (!ctx.createGain || !ctx.createOscillator) { ctx = null; die(); return false; }
        FEAT.filter = typeof ctx.createBiquadFilter === 'function';
        FEAT.buffer = typeof ctx.createBuffer === 'function' &&
                      typeof ctx.createBufferSource === 'function';
        master = ctx.createGain();
        setV(master.gain, masterTarget(), ctx.currentTime);
        master.connect(ctx.destination);
        wireVisibility();
      }
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
      if (wantBed && !bed) startBed();
      return true;
    } catch (e) { die(); return false; }
  }

  /* A boardwalk humming away in a background tab is the single most hated thing
   * an ambient bed can do. Suspending the whole context also stops any cue
   * mid-flight, which is correct: nobody is looking. */
  function wireVisibility() {
    if (visWired || typeof root.document === 'undefined' || !root.document.addEventListener) return;
    visWired = true;
    try {
      root.document.addEventListener('visibilitychange', function () {
        if (!ctx || dead) return;
        try {
          if (root.document.hidden) { if (ctx.suspend) ctx.suspend(); }
          else if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
        } catch (e) { /* a browser that refuses is not a reason to break the game */ }
      });
    } catch (e) { /* as above */ }
  }

  /* One gate for every cue: no context, no gesture, too many voices, or muted →
   * nothing happens and nothing throws. `muted` is checked here as well as on
   * the master gain so a muted session does no synthesis work at all. */
  function fire(name) {
    if (dead || !ctx || !master || muted) return;
    if (live >= MAX_VOICES) return;
    var build = CUES[name];
    if (!build) return;
    try { build(ctx, master, ctx.currentTime); } catch (e) { die(); }
  }

  function startBed() {
    if (dead || !ctx || !master || bed) return;
    try {
      bed = buildBed(ctx, master, ctx.currentTime, 0);
      for (var i = 0; i < bed.sources.length; i++) {
        try { bed.sources[i].start(ctx.currentTime); } catch (e) { /* already started */ }
      }
      bed.until = ctx.currentTime;
      tickChimes();
      schedTimer = root.setInterval(tickChimes, SCHED_TICK_MS);
    } catch (e) { bed = null; die(); }
  }

  function tickChimes() {
    if (dead || !ctx || !bed || bed.stopped) return;
    try { scheduleChimes(ctx, bed, ctx.currentTime + SCHED_WINDOW_S); } catch (e) { /* skip a window */ }
  }

  function stopBed() {
    if (!bed) return;
    var h = bed;
    bed = null;
    h.stopped = true;
    if (schedTimer) { root.clearInterval(schedTimer); schedTimer = null; }
    try {
      var t = ctx.currentTime;
      setV(h.bed.gain, h.bed.gain.value, t);
      expR(h.bed.gain, EPS, t + AMB_FADE_S);
      for (var i = 0; i < h.sources.length; i++) {
        try { h.sources[i].stop(t + AMB_FADE_S + 0.02); } catch (e) { /* already stopped */ }
      }
      root.setTimeout(function () {
        for (var j = 0; j < h.nodes.length; j++) {
          try { h.nodes[j].disconnect(); } catch (e) { /* gone */ }
        }
        h.nodes.length = 0;
      }, (AMB_FADE_S + 0.2) * 1000);
    } catch (e) { die(); }
  }

  /* ── the public surface ─────────────────────────────────────────────────── */

  function isRare(tier) { return RARE_TIERS.indexOf(tier) !== -1; }

  var api = {
    /* Call from the first click or keydown, and from every one after — it is
     * idempotent and cheap. Returns false if this machine has no audio. */
    unlock: unlock,

    /* THE DEAL. One call per crew member as it rises. `tier` is the tier printed
     * on that crew member's plaque — a published property of the offer, which is
     * the only thing any cue in this file is allowed to vary with. */
    popUp: function (tier) {
      if (dead) return;
      if (!POP_HZ.hasOwnProperty(tier)) return;   // an unknown tier means a wiring bug, and a wrong pitch would lie about the risk
      fire('popup:' + tier);
    },

    /* THE IMPACT. NO ARGUMENTS, EVER — see THE LAW at the top of this file. The
     * mallet lands before the player knows anything, so this must be the same
     * 140ms on a clean whack and on a fox. bust() is the cue that is allowed to
     * know. */
    whack: function () { fire('whack'); },

    /* A skip, or the idle auto-duck. Same sound for both: standing still and
     * choosing to pass are the same move as far as the crew is concerned. */
    duck: function () { fire('duck'); },

    /* The klaxon, when a long shot is on the board. No-op for the common tiers
     * so the caller can hand it every dealt tier without a lookup table of its
     * own. */
    rare: function (tier) {
      if (dead || !isRare(tier)) return;
      fire('rare:' + tier);
    },

    /* Cash out. Identical at 0.96x and at 5000x. */
    collect: function () { fire('collect'); },

    /* The fox reveal — fired at the REVEAL, never at the impact. */
    bust: function () { fire('bust'); },

    /* The boardwalk bed. Remembered if it is asked for before unlock(), so the
     * caller can turn it on at start-up and let the first gesture light it. */
    ambient: function (on) {
      if (dead) return;
      wantBed = !!on;
      if (wantBed) { if (ctx) startBed(); }
      else stopBed();
    },
    isAmbientOn: function () { return !!bed; },

    setMuted: function (on) {
      muted = !!on;
      try { root.localStorage.setItem(STORE_KEY, muted ? '1' : '0'); } catch (e) { /* opaque origin */ }
      if (dead || !ctx || !master) return muted;
      try {
        var t = ctx.currentTime;
        setV(master.gain, master.gain.value, t);
        linR(master.gain, masterTarget(), t + MUTE_FADE_S);
      } catch (e) { die(); }
      return muted;
    },
    isMuted: function () { return muted; },
    toggleMute: function () { return api.setMuted(!muted); },

    /* Whether a tier gets the klaxon, published so no caller has to hardcode the
     * list and drift from it. */
    isRare: isRare,

    /* True once there is a live, running context. */
    ready: function () { return !dead && !!ctx && ctx.state === 'running'; },

    /* The style guide's published lengths, for gates. */
    CUE_MS: CUE_MS,
    cueNames: Object.keys(CUES),

    /* ── OFFLINE TEST SEAM ────────────────────────────────────────────────────
     * Renders one named cue into a caller-supplied context — the only way to
     * MEASURE this file rather than describe it (peak, RMS, length to -60dBFS,
     * and the sample-for-sample whack identity proof). It takes a cue NAME out
     * of the frozen CUES table and an audio graph to draw into: naming is all it
     * can do, so it is not a back door for game state. It applies the same
     * MASTER_GAIN the live path does, or the numbers it reports would be of a
     * signal nobody hears.
     * `name` = 'whack' | 'duck' | 'collect' | 'bust' | 'popup:<tier>' |
     *          'rare:wild' | 'rare:mad' | 'ambient'. */
    renderCue: function (offlineCtx, name, horizonS) {
      var m = offlineCtx.createGain();
      m.gain.value = MASTER_GAIN;
      m.connect(offlineCtx.destination);
      FEAT.filter = typeof offlineCtx.createBiquadFilter === 'function';
      FEAT.buffer = typeof offlineCtx.createBuffer === 'function' &&
                    typeof offlineCtx.createBufferSource === 'function';
      if (name === 'ambient') {
        var h = buildBed(offlineCtx, m, 0, horizonS || 0);
        for (var i = 0; i < h.sources.length; i++) h.sources[i].start(0);
        return true;
      }
      var build = CUES[name];
      if (!build) return false;
      build(offlineCtx, m, 0);
      return true;
    },
  };

  /* FROZEN. Not tidiness: it is the last structural lock on THE LAW. A frozen
   * export cannot be reassigned, so nobody can ship
   * `WackerAudio.whack = function (survived) { ... }` in a hurry six months from
   * now and have every other file keep calling it. */
  root.WackerAudio = Object.freeze(api);

})(typeof window !== 'undefined' ? window : globalThis);
