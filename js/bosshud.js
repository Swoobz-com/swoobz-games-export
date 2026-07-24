/* Maze Runner — TRAP CASTLE · BOSS-AS-HUD (R21). Exposes window.MazeBoss.
 *
 * The Trap Commander is the tension meter. He is a STATIC keyed webp (assets/trapcommander.webp);
 * ALL aliveness is CONTAINER-LEVEL composition — position / scale / translate / filter-brightness /
 * veil tint / taunt text / regime colour. The figure himself is NEVER animated (no sprite, limb, eye
 * or video work). He narrates state; he never changes it.
 *
 * INTEGRATION = one read-only getter. This module rAF-polls window.MazeState() (a snapshot game.js
 * publishes) and DIFFS edges — no events are pushed, so game.js flow is untouched. Every boss intensity
 * is a TABLE LOOKUP on phase + regime ONLY (RG-C5): nothing scales with bet / win / streak / session.
 *
 * SMOKE-INERT: like js/intro.js / js/rg.js, this file does no work unless a real DOM with #boss-hud
 * exists (smoke.mjs never even loads it — it requires only rng/math/audio/game). Every DOM touch is
 * feature-detected. window.MazeState (defined by game.js) is read lazily and guarded.
 *
 * ACCESSIBILITY: #boss-hud is aria-hidden (decorative — it carries NO information a player needs to act;
 * turn/fell/banked are already announced by #turn-status / #banner). pointer-events:none (never eats a
 * tap). prefers-reduced-motion: a static resting frame at regime brightness; state changes swap ONLY the
 * taunt text + static veil tint — zero transitions, zero pulse. No luminance component exceeds 1.5Hz.
 */
(function () {
  'use strict';

  // ============================ TIMING CONSTS (§B.4 — module-const, Hz-checked) ============================
  // regime index = [amber, indigo, crimson]. The luminance pulse is ONE brightness peak per cycle, so the
  // flash rate = 1 / cycle. Every duration below is a named const; NONE derive from bet/win/streak/session.
  var BOSS_IN_MS          = 1400;                 // one-shot rise-in (opacity 0→rest · +12px→0). Hz: one-shot
  var BOSS_BREATH_MS      = [1400, 1100, 900];    // REST breathing cycle per regime → 0.71 / 0.91 / 1.11 Hz
  var BOSS_WATCH_MS       = 380;                  // your-turn lean (scale→1.04 · ty→-6). Hz: one-shot
  var BOSS_HUNGER_MS      = 620;                  // suspense surge (scale→1.10 · ty→-14). one-shot, fits SUSPENSE_MS 700
  var BOSS_HUNGER_PULSE_MS = 833;                 // HUNGER hold pulse → 1.20 Hz (== intro heartbeat); the max in the game
  var BOSS_PLUCK_MS       = 300;                  // biwa-side bloom on a SAFE hatch-open. DEFINED per §B.4; live wiring is R22.
                                                  // one-shot, non-repeating (reveals are ≥~700ms apart via SUSPENSE/hold → effective rate <1.5Hz)
  var BOSS_RECOIL_MS      = 560;                  // you survived (scale→0.96 · ty→+8 · dim). one-shot
  var BOSS_SATISFY_MS     = 480;                  // you fell (scale→1.12 · ty→+18 · darkest veil). one-shot → HOLD, pulse OFF
  var BOSS_WITHDRAW_MS    = 620;                  // you cashed out (tx→+18 · scale→0.90 · fade). one-shot
  var BOSS_SHIFT_MS       = 520;                  // new band (ty +10→0 · veil hue crossfade). one-shot (== CAM_BEAT_MS)
  var BOSS_DEFEAT_MS      = 680;                  // you won deep (scale→0.86 · tx→-20 · fade · dim). one-shot (== WIN_BEAT_MS)
  var BOSS_TAUNT_FADE_MS  = 240;                  // taunt caption fade in / out (dwell between). Hz: ≤1 event
  var BOSS_TAUNT_DWELL_MS = 2600;                 // how long a line holds before fading out
  var BOSS_IDLE_TAUNT_MS  = 7000;                 // REST idle-line cadence (module const, NEVER value-scaled). Hz: ≤0.15

  // Rest ANCHOR: he steps one notch closer each band, CAPPED at regime 2 (§B.4 — table-driven per RG-C5).
  var BOSS_ANCHOR = [
    { scale: 0.82, ty: -10 },   // 0 amber — high / far
    { scale: 0.90, ty:  -5 },   // 1 indigo — mid
    { scale: 0.98, ty:   0 }    // 2 crimson — low / near (capped)
  ];

  // filter-brightness bands (dim..warm — NO hard white; max 1.20Hz < 1.5Hz law < 3Hz ban). Named consts only.
  var BREATH_LO   = [0.72, 0.76, 0.80];   // REST trough per regime
  var BREATH_HI   = [0.92, 0.98, 1.04];   // REST peak per regime (also the reduced-motion static frame)
  var WATCH_BR    = 1.02;                  // steady brighten on your turn
  var HUNGER_LO   = 0.94, HUNGER_HI = 1.14; // HUNGER hold pulse band (833ms → 1.20Hz)
  var RECOIL_BR   = 0.80;                  // cooled after a survive
  var SATISFY_BR  = 0.34;                  // darkest — the pulse CUTS to nothing (dead silence sells the fall)
  var WITHDRAW_BR = 0.66;                  // unimpressed recede
  var DEFEAT_BR   = 0.70;                  // turns from the glow-core
  var SHIFT_BR    = 1.06;                  // brief warm on a band step
  var PLUCK_BASE  = 0.98, PLUCK_HI = 1.18; // one-shot bloom envelope (safe hatch-open)

  // Transform end-states (§B.4). scale/translate targets are ABSOLUTE ("rest→1.04" etc); brightness is
  // owned by the pulse loop. ease strings map to the table's easing column.
  var TRANSFORM = {
    watch:    { scale: 1.04, tx:  0, ty:  -6, op: 1,    ms: BOSS_WATCH_MS,    ease: 'cubic-bezier(0.16,0.84,0.44,1)' },       // ease-out
    hunger:   { scale: 1.10, tx:  0, ty: -14, op: 1,    ms: BOSS_HUNGER_MS,   ease: 'cubic-bezier(0.16,0.84,0.44,1)' },       // ease-out
    recoil:   { scale: 0.96, tx:  0, ty:   8, op: 1,    ms: BOSS_RECOIL_MS,   ease: 'cubic-bezier(0.16,0.84,0.44,1)' },       // ease-out
    satisfy:  { scale: 1.12, tx:  0, ty:  18, op: 1,    ms: BOSS_SATISFY_MS,  ease: 'cubic-bezier(0.5,0,0.9,0.6)' },          // ease-in
    withdraw: { scale: 0.90, tx: 18, ty:   0, op: 0.72, ms: BOSS_WITHDRAW_MS, ease: 'cubic-bezier(0.5,0,0.9,0.6)' },          // ease-in
    defeat:   { scale: 0.86, tx: -20, ty:  0, op: 0.66, ms: BOSS_DEFEAT_MS,   ease: 'cubic-bezier(0.65,0,0.35,1)' }           // ease-in-out
  };

  // ================================ COPY TABLES (§B.5 — RG-C5-clean) ================================
  // Cold, skill-taunting; middot only; no wallet, no "one more". HUNGER is deliberately SILENT.
  // Picked ROUND-ROBIN (never S.round.rng, never value-derived — RG-C5).
  var COPY = {
    rest:     ['The floor is listening.',
               'Every hatch below is mine.',
               'You descend. The castle decides the rest.'],
    watch:    ['Choose.',
               'Pick a hatch · I will remember which.',
               'Your move. The floor waits.'],
    hunger:   [],   // no line — the surge carries it
    recoil:   ['You read that one.',
               'The floor held.',
               'Well stepped · for now.'],
    shift:    ['Deeper. The castle turns.',                    // [0]
               'My second floor · fewer stand here.',     // [1]
               'The crimson deep. Mine entirely.'],            // [2]  — indexed by regime, not round-robin
    satisfy:  ['You fell.',
               'The floor was never yours.',
               'Gone · as I opened it.'],
    withdraw: ['You ran.',
               'You kept your footing. Rare.',
               'Out · with what the castle allowed.'],
    defeat:   ['You crossed my castle. Once.',
               'The deep let you pass · it will not forget.']
  };
  var rrIdx = { rest: 0, watch: 0, recoil: 0, satisfy: 0, withdraw: 0, defeat: 0 };

  // ============================ module state ============================
  var hud = null, veil = null, fig = null, taunt = null;
  var booted = false, reduced = false, paused = false;   // paused: bossdev force hook owns the state
  var curState = 'rest', curRegime = 0, lastTarget = null, lastRegime = 0;
  var stateStart = 0, brFrom = BREATH_HI[0];              // brightness at the moment of the last state change
  var shiftUntil = 0, pluckUntil = 0;                    // one-shot suppression windows
  var idleTimer = null, tauntTimer = null;
  var rafId = 0;

  function now() { try { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); } catch (e) { return Date.now(); } }
  function $(id) { try { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; } catch (e) { return null; } }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  // single peak per cycle → flash rate = 1/period (this IS the Hz the audit measures)
  function osc(lo, hi, period, phaseMs) { return lo + (hi - lo) * (0.5 - 0.5 * Math.cos(2 * Math.PI * (phaseMs % period) / period)); }

  function readReduced() { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function snapshot() { try { return (typeof window !== 'undefined' && typeof window.MazeState === 'function') ? window.MazeState() : null; } catch (e) { return null; } }

  // ---- brightness (the ONLY luminance source; written to fig.style.filter each frame) ----
  function steadyBrightFor(state, rg) {
    switch (state) {
      case 'watch':    return WATCH_BR;
      case 'recoil':   return RECOIL_BR;
      case 'satisfy':  return SATISFY_BR;
      case 'withdraw': return WITHDRAW_BR;
      case 'defeat':   return DEFEAT_BR;
      case 'shift':    return SHIFT_BR;
      case 'hunger':   return HUNGER_HI;   // only used under reduced-motion (static, no pulse)
      default:         return BREATH_HI[rg];   // rest
    }
  }
  function computeBright(t) {
    var rg = curRegime;
    if (reduced) return BREATH_HI[rg];                 // static regime frame — zero pulse for every state
    if (curState === 'rest')   return osc(BREATH_LO[rg], BREATH_HI[rg], BOSS_BREATH_MS[rg], t);
    if (curState === 'hunger') return osc(HUNGER_LO, HUNGER_HI, BOSS_HUNGER_PULSE_MS, t - stateStart);  // 1.20Hz hold
    if (curState === 'pluck') {
      var pe = t - stateStart;
      if (pe <= BOSS_PLUCK_MS) return PLUCK_BASE + (PLUCK_HI - PLUCK_BASE) * Math.sin(Math.PI * pe / BOSS_PLUCK_MS);
      return PLUCK_BASE;
    }
    var target = steadyBrightFor(curState, rg);
    var dur = TRANSFORM[curState] ? TRANSFORM[curState].ms : 600;
    var k = easeOut(clamp((t - stateStart) / Math.max(1, dur), 0, 1));
    return brFrom + (target - brFrom) * k;
  }

  // ---- transform + veil + taunt application ----
  function applyTransform(state, rg) {
    if (!fig) return;
    if (reduced) {
      // static resting frame — no per-state transform, no transition (accessibility law)
      fig.style.transition = 'none';
      var a0 = BOSS_ANCHOR[rg];
      fig.style.transform = 'translate(0px,' + a0.ty + 'px) scale(' + a0.scale + ')';
      fig.style.opacity = '1';
      return;
    }
    var d = TRANSFORM[state];
    if (!d) {  // rest / pluck sit at the regime anchor
      var a = BOSS_ANCHOR[rg];
      var ms = (state === 'rest' && !booted) ? BOSS_IN_MS : (state === 'shift' ? BOSS_SHIFT_MS : 900);
      fig.style.transition = 'transform ' + ms + 'ms cubic-bezier(0.16,0.84,0.44,1), opacity ' + ms + 'ms ease-out';
      fig.style.transform = 'translate(0px,' + a.ty + 'px) scale(' + a.scale + ')';
      fig.style.opacity = '1';
      return;
    }
    fig.style.transition = 'transform ' + d.ms + 'ms ' + d.ease + ', opacity ' + d.ms + 'ms ' + d.ease;
    fig.style.transform = 'translate(' + d.tx + 'px,' + d.ty + 'px) scale(' + d.scale + ')';
    fig.style.opacity = String(d.op);
  }

  function pickLine(state) {
    var arr = COPY[state];
    if (!arr || !arr.length) return null;
    if (state === 'shift') return arr[clamp(curRegime, 0, arr.length - 1)];   // band line by regime
    var i = rrIdx[state] || 0;
    rrIdx[state] = (i + 1) % arr.length;   // round-robin — never rng, never value-derived
    return arr[i];
  }
  function showTaunt(text) {
    if (!taunt) return;
    if (tauntTimer) { clearTimeout(tauntTimer); tauntTimer = null; }
    if (!text) { taunt.classList.remove('is-on'); taunt.textContent = ''; return; }
    taunt.textContent = text;
    taunt.classList.add('is-on');
    if (!reduced) {
      tauntTimer = setTimeout(function () { if (taunt) taunt.classList.remove('is-on'); }, BOSS_TAUNT_DWELL_MS);
    }
  }

  function clearIdle() { if (idleTimer) { clearInterval(idleTimer); idleTimer = null; } }
  function startIdle() {
    clearIdle();
    idleTimer = setInterval(function () {
      if (curState === 'rest') showTaunt(pickLine('rest'));
    }, BOSS_IDLE_TAUNT_MS);
  }

  // Apply a boss state (the ONE place data-state/transform/veil/taunt/brightness-target change).
  function applyState(state, rg, opts) {
    if (!hud) return;
    opts = opts || {};
    reduced = readReduced();
    if (rg == null) rg = curRegime;
    rg = clamp(rg, 0, 2);
    brFrom = computeBright(now());   // capture current brightness so the ease starts smooth
    curState = state; curRegime = rg;
    stateStart = now();
    hud.setAttribute('data-state', state);
    hud.setAttribute('data-regime', String(rg));
    applyTransform(state, rg);
    // taunt: HUNGER is silent (clear any lingering line); every other state speaks once on enter.
    if (state === 'hunger') showTaunt(null);
    else if (state === 'rest') { /* REST speaks on the idle cadence, not on entry */ if (opts.force) showTaunt(pickLine('rest')); }
    else showTaunt(pickLine(state));
    // idle cadence only runs at REST
    if (state === 'rest') startIdle(); else clearIdle();
    booted = true;
  }

  // ---- the poller: derive the boss edge from the state snapshot ----
  function targetFrom(s) {
    switch (s.phase) {
      case 'crash':    return 'satisfy';                              // check crash BEFORE recoil (§B.3)
      case 'suspense': return 'hunger';
      case 'cashout':  return 'withdraw';
      case 'winbeat':  return (s.winTier >= 1) ? 'defeat' : 'withdraw';   // tier-0 winbeat = same recede
      case 'hold': case 'shove': case 'gap': return 'recoil';         // safe resolution (crash already handled)
      case 'turn':     return s.youActive ? 'watch' : (lastTarget || 'watch');
      case 'idle': case 'ended': case 'lobby': case 'shuffle': return 'rest';
      default:         return lastTarget || 'rest';                   // reveal / spin → hold the current read
    }
  }

  function poll() {
    if (!paused) {
      var s = snapshot();
      if (s) {
        // SHIFT: a band increment re-anchors him one step closer + crossfades the veil (one-shot overlay).
        if (s.regime > lastRegime) {
          lastRegime = s.regime;
          applyState('shift', s.regime);
          shiftUntil = now() + BOSS_SHIFT_MS;
        } else if (s.regime < lastRegime) {
          lastRegime = s.regime;   // new round reset — no SHIFT downward
        }
        if (now() >= shiftUntil && now() >= pluckUntil) {   // hold the one-shot SHIFT / PLUCK bloom before re-targeting
          var t = targetFrom(s);
          // keep the boss on the live regime even without a SHIFT (e.g. round reset to band 0)
          if (t !== lastTarget || s.regime !== curRegime) {
            lastTarget = t;
            applyState(t, s.regime);
          }
        }
      }
    }
    // brightness: the single luminance writer, every frame (constant under reduced-motion → 0 peaks)
    if (fig) fig.style.filter = 'brightness(' + computeBright(now()).toFixed(4) + ')';
    rafId = requestAnimationFrame(poll);
  }

  // ---- dev force hook (§B.8) — gated behind ?bossdev; a player can never reach it ----
  function installForce() {
    var on = false;
    try { on = (typeof location !== 'undefined' && String(location.search).indexOf('bossdev') >= 0); } catch (e) { on = false; }
    if (!on) return;
    window.__bossForce = function (state, arg) {
      paused = true;                 // suspend the live poller so the forced state holds deterministically
      var rg;
      if (state === 'shift') rg = (arg != null) ? clamp(arg, 0, 2) : curRegime;
      else if (state === 'defeat') rg = (arg != null) ? 2 : 2;   // deep-win takeover reads at crimson
      else rg = (arg != null) ? clamp(arg, 0, 2) : curRegime;
      lastRegime = rg;
      if (state === 'pluck') { applyState('pluck', rg, { force: true }); pluckUntil = now() + BOSS_PLUCK_MS; }
      else applyState(state, rg, { force: true });
      return { state: curState, regime: curRegime };
    };
    window.__bossResume = function () { paused = false; return true; };
  }

  function boot() {
    if (booted && hud) return;
    hud = $('boss-hud'); veil = $('boss-veil'); fig = $('boss-fig'); taunt = $('boss-taunt');
    if (!hud || !fig) return;                       // no DOM → inert (smoke never reaches here anyway)
    reduced = readReduced();
    // live matchMedia listener so a mid-session preference flip is honoured
    try {
      var mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
      if (mq && mq.addEventListener) mq.addEventListener('change', function () { reduced = readReduced(); applyState(curState, curRegime); });
    } catch (e) {}
    installForce();
    applyState('rest', 0);          // one-shot rise-in
    booted = true;
    rafId = requestAnimationFrame(poll);
  }

  // R22: the biwa-side PLUCK-BLOOM one-shot. Fired by the audio call site on a SAFE hatch-open (with the
  // twang). Single 300ms brightness/veil peak, non-repeating; the poller holds it for BOSS_PLUCK_MS then
  // resumes to RECOIL. Reduced-motion shows NO bloom (accessibility). Guarded: a call before boot / with
  // no DOM / while a bossdev force holds the state is a silent no-op. Effective rate <1.5Hz (reveals are
  // ≥~700ms apart via the suspense/hold beats).
  function pluck() {
    if (!hud || !fig) return;               // not booted / no DOM
    if (paused) return;                     // bossdev force hook owns the state — don't fight it
    if (reduced) return;                    // reduced-motion: no bloom
    applyState('pluck', curRegime, { force: true });
    pluckUntil = now() + BOSS_PLUCK_MS;
  }

  // public surface (mostly for tests / a controlled teardown)
  window.MazeBoss = {
    boot: boot,
    pluck: pluck,   // R22: one-shot biwa-side bloom on the safe hatch-open
    state: function () { return { state: curState, regime: curRegime, paused: paused, reduced: reduced }; },
    stop: function () { try { cancelAnimationFrame(rafId); } catch (e) {} clearIdle(); if (tauntTimer) clearTimeout(tauntTimer); }
  };

  if (typeof document !== 'undefined' && document.addEventListener) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})();
