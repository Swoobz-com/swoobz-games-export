/* Maze Runner — TRAP CASTLE intro cinematic (R3). Exposes window.MazeIntro.
 *
 * v3 storyboard "the fall IS the opening": serene dusk exterior → biwa PLUCK + trapline glow →
 * the floor DROPS the party → falling shaft → LAND in the first layer → boss dialogue on a
 * 72bpm heartbeat → the hatch-floor game behind. Tim's mandate this batch: NO CHARACTER
 * ANIMATION — the party is represented by the game's own medallion tokens (coloured discs),
 * never fighter art. All motion is CSS/rAF; this file only sequences audio + dialogue + skip.
 *
 * Entry is decided by game.js (localStorage-gated); this file just performs when play() is called,
 * so smoke.mjs (which never loads intro.js) gains ZERO new behaviour. Skippable at any moment
 * (Escape or click). prefers-reduced-motion: static final frame + full dialogue, no pulse/plunge.
 */
(function () {
  'use strict';

  // ---- beat timeline (ms from .play). Mirrors the approved mockup's CSS animation delays. ----
  var BEATS = {
    PLUCK: 3000,    // biwa pluck; the trapline ignites amber under the party
    DROP: 4200,     // the floor gives way — tokens plunge, falling shaft begins
    LAND: 7300,     // the party lands in the first layer (drop-in + settle)
    BOSS: 8400,     // dark veil + the Trap Commander looms in + red veil
    DLG: 9000,      // the arcade dialogue box slides in
    LINE1: 9400,    // line 1 types
    HEART: 9600,    // the 72bpm heartbeat begins under the dialogue
    LINE2: 11400,   // line 2 types + the nameplate flips ??? → TRAP COMMANDER
    LINE3: 13600,   // line 3 types
    END: 16000      // cinematic resolves → the hatch-floor game behind
  };
  var TYPE_MS = 34;                     // per-character typing cadence (module-const)
  var FADE_MS = 300;                    // natural-end fade (a SKIP is instant, no fade)
  // R6: background clicks NEVER skip (the 900ms grace still ate the intro for anyone who clicks
  // around on load). Only Escape and the visible skip button skip.

  var LINES = [
    'So. New blood drops in.',
    'I am the TRAP COMMANDER. First of the Commanders. This castle is mine.',
    'Every floor below is mine to open. Land true, or fall forever.'
  ];

  var timers = [];
  var active = false;
  var doneCb = null;
  var playStart = 0;
  var onKey = null, onSkip = null;

  function $(id) { return document.getElementById(id); }
  function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
  function clearTimers() { for (var i = 0; i < timers.length; i++) { try { clearTimeout(timers[i]); } catch (e) {} } timers = []; }

  function audio(fn) {                 // guarded audio call (never throws if MazeAudio absent)
    try { var A = window.MazeAudio; if (A && typeof A[fn] === 'function') A[fn](); } catch (e) {}
  }

  // R5: the party is the 4 playable fighters (STATIC keyed renders — no limb motion; only the whole
  // sprite is transformed by CSS). Built into both the walking group and the landed group from the
  // single roster manifest, so the art stays swappable.
  function buildParty() {
    var roster = window.MazeRoster;
    var cast = (roster && roster.playables) ? roster.playables : [];
    ['intro-tokens', 'intro-tokens2'].forEach(function (id) {
      var host = $(id); if (!host) return;
      host.innerHTML = '';
      for (var i = 0; i < cast.length; i++) {
        var f = document.createElement('div');
        f.className = 'intro-fighter';
        var img = document.createElement('img');
        img.src = cast[i].full;
        img.alt = '';                  // decorative in the cinematic
        f.appendChild(img);
        host.appendChild(f);
      }
    });
  }

  function typeLine(text) {
    var el = $('intro-line'); if (!el) return;
    var i = 0;
    (function step() {
      i++;
      el.innerHTML = text.slice(0, i).replace(/</g, '&lt;') + '<span class="intro-caret"></span>';
      if (i < text.length) later(step, TYPE_MS);
    })();
  }

  function flipNameplate() {
    var who = $('intro-who');
    if (who) who.innerHTML = 'TRAP COMMANDER &middot; First of the Commanders';
  }

  function finish(skipped) {
    if (!active) return;                 // guard: skip + natural-end can't double-fire
    active = false;
    clearTimers();
    audio('stopHeartbeat');
    if (onKey) { try { window.removeEventListener('keydown', onKey, true); } catch (e) {} onKey = null; }
    var overlay = $('intro-overlay');
    var skipBtn = $('intro-skip');
    if (onSkip && skipBtn) { try { skipBtn.removeEventListener('click', onSkip); } catch (e) {} onSkip = null; }
    var cb = doneCb; doneCb = null;
    function hide() { if (overlay) { overlay.hidden = true; overlay.className = overlay.className.replace(/\s*\bplay\b/, '').replace(/\s*\breduced\b/, '').replace(/\s*\bintro-done\b/, ''); } if (cb) cb(); }
    if (skipped || FADE_MS <= 0) { hide(); }          // SKIP → instant, jump straight to the game
    else { if (overlay) overlay.className += ' intro-done'; later(hide, FADE_MS); }
  }

  function play(onDone) {
    var overlay = $('intro-overlay');
    if (!overlay || active) { if (onDone) onDone(); return; }   // fail-safe: no overlay → just mark seen
    active = true;
    doneCb = onDone || null;
    playStart = Date.now();

    // reset dialogue + build the party (4 static fighter renders)
    var lineEl = $('intro-line'); if (lineEl) lineEl.innerHTML = '<span class="intro-caret"></span>';
    var whoEl = $('intro-who'); if (whoEl) whoEl.innerHTML = '??? &middot; he knows you are here';
    buildParty();

    var reduced = false;
    try { reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

    // Escape ALWAYS skips (drivers depend on it); the skip BUTTON always skips. Background clicks
    // never skip (R6 — every grace window still ate the intro for click-happy loads).
    onKey = function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); finish(true); } };
    window.addEventListener('keydown', onKey, true);
    onSkip = function (ev) { if (ev) ev.stopPropagation(); finish(true); };
    var skipBtn = $('intro-skip'); if (skipBtn) skipBtn.addEventListener('click', onSkip);

    overlay.hidden = false;
    // force reflow so the .play transition/animations start cleanly from the initial state
    void overlay.offsetWidth;

    if (reduced) {
      // static final frame: boss + full dialogue at once, nameplate flipped, no pulse/plunge/heartbeat.
      overlay.className += ' play reduced';
      flipNameplate();
      if (lineEl) lineEl.innerHTML = LINES.join('<br>');
      var skip = $('intro-skip'); if (skip) skip.textContent = 'continue ›';
      return;   // waits for the continue/Escape click — no auto-advance under reduced motion
    }

    overlay.className += ' play';
    audio('loadBiwa');                  // R22: prime the biwa samples on this gesture so the LAND twang sounds
    // audio + dialogue + heartbeat scheduled to the CSS beat delays
    later(function () { audio('playPluck'); }, BEATS.PLUCK);
    later(function () { audio('playFall'); }, BEATS.DROP);
    // R22: the intro's hatch beat layers the LOW biwa twang (fixed index 0 — the intro has no section,
    // so the pitch is structural-lowest). Same layered voice as the in-game safe-open. No boss bloom
    // here (the #boss-hud loom lives only in the in-round stage; js/intro.js owns the intro boss).
    later(function () { audio('playHatchOpen'); try { var Ai = window.MazeAudio; if (Ai && Ai.biwaTwang && Ai.biwaTwang[0]) Ai.biwaTwang[0](); } catch (e) {} }, BEATS.LAND);
    later(function () { audio('playGroan'); }, BEATS.BOSS);
    later(function () { typeLine(LINES[0]); }, BEATS.LINE1);
    later(function () { audio('startHeartbeat'); }, BEATS.HEART);
    later(function () { flipNameplate(); typeLine(LINES[1]); }, BEATS.LINE2);
    later(function () { typeLine(LINES[2]); }, BEATS.LINE3);
    later(function () { finish(false); }, BEATS.END);
  }

  window.MazeIntro = { play: play };
})();
