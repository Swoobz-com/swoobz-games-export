/* Maze Runner — TRAP CASTLE opening cinematic VIDEO (R16). Exposes window.MazeIntroV.
 *
 * Plays Tim's finished hyperreal trailer (assets/intro.mp4, ends on the gold TRAP CASTLE title card)
 * fullscreen as the FIRST-TIME cinematic, REPLACING the DOM-beat intro (js/intro.js) — which stays in
 * the build as the fallback + prefers-reduced-motion path.
 *
 * Contract mirrors MazeIntro.play(onDone): it only performs when called, and game.js calls it ONLY from
 * the localStorage-gated entry-confirm path, so smoke (which never triggers it) gains ZERO new behaviour.
 * On natural 'ended' OR a skip (Escape ALWAYS, or the visible skip button) it hides + UNLOADS the video
 * (stops the 8.5MB download/decoder) and calls the SAME onDone the DOM intro used → single completion path.
 * Background clicks NEVER skip (R6 law). On 'error' / >~4s of no playback progress (stall) / reduced-motion
 * it falls through to window.MazeIntro (the DOM intro) with the same onDone. Respects the sound toggle:
 * a muted game → muted video; the ambient bed is paused while the video owns audio and resumed after
 * (zero-param calls only, RG-C5).
 */
(function () {
  'use strict';

  var VIDEO_SRC = 'assets/intro.mp4?v=1';   // ?v=1 cache-buster (matches index.html)
  var STALL_MS = 4000;                       // no currentTime progress for this long → stalled → DOM fallback
  var WATCH_MS = 500;                        // progress-watchdog poll cadence (module-const)
  var VOL_KEY = 'mr_vid_vol', VOL_DEFAULT = 0.8;   // R17: the entry pane's persisted level applies to the replay too

  // R17: the volume the player set on the entry pane (persisted) applies to this fullscreen replay too.
  function storedVol() {
    var v = VOL_DEFAULT;
    try { if (window.localStorage) { var s = window.localStorage.getItem(VOL_KEY); if (s != null) { var n = parseFloat(s); if (isFinite(n)) v = n < 0 ? 0 : n > 1 ? 1 : n; } } } catch (e) {}
    return v;
  }

  var active = false;
  var doneCb = null;
  var onKey = null, onSkip = null, onEnded = null, onError = null;
  var watch = null;
  var lastT = 0, lastAdvance = 0;
  var wasAudioOn = false;

  function $(id) { return document.getElementById(id); }

  function audio(fn) {                 // guarded, zero-param audio call (never throws if MazeAudio absent)
    try { var A = window.MazeAudio; if (A && typeof A[fn] === 'function') A[fn](); } catch (e) {}
  }
  function audioEnabled() {
    try { var A = window.MazeAudio; return A && typeof A.isEnabled === 'function' ? !!A.isEnabled() : true; } catch (e) { return true; }
  }
  function reducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }

  // detach every listener + timer and UNLOAD the video (release the download/decoder so it never lingers).
  function teardown() {
    if (watch) { try { clearInterval(watch); } catch (e) {} watch = null; }
    if (onKey) { try { window.removeEventListener('keydown', onKey, true); } catch (e) {} onKey = null; }
    var skipBtn = $('introv-skip');
    if (onSkip && skipBtn) { try { skipBtn.removeEventListener('click', onSkip); } catch (e) {} onSkip = null; }
    var v = $('introv-video');
    if (v) {
      if (onEnded) { try { v.removeEventListener('ended', onEnded); } catch (e) {} onEnded = null; }
      if (onError) { try { v.removeEventListener('error', onError); } catch (e) {} onError = null; }
      try { v.pause(); } catch (e) {}
      try { v.removeAttribute('src'); v.load(); } catch (e) {}   // stop the fetch/decoder; frees the 8.5MB
    }
  }

  function hideOverlay() { var ov = $('introv-overlay'); if (ov) ov.hidden = true; }

  // natural end OR skip → tear down, hide, resume the bed we paused, call onDone exactly once.
  function finish() {
    if (!active) return;                 // guard: ended + skip + stall can't double-fire
    active = false;
    teardown();
    hideOverlay();
    if (wasAudioOn) audio('startAmbient');   // resume the ambient bed (idempotent, zero-param)
    var cb = doneCb; doneCb = null;
    if (cb) cb();
  }

  // error / stall / no video support → tear down the video layer and hand off to the DOM intro
  // with the SAME onDone, so the game still reaches the identical completion path.
  function fallback() {
    if (!active) return;
    active = false;
    teardown();
    hideOverlay();
    if (wasAudioOn) audio('startAmbient');
    var cb = doneCb; doneCb = null;
    if (window.MazeIntro && window.MazeIntro.play) { window.MazeIntro.play(cb); }
    else if (cb) { cb(); }
  }

  function play(onDone) {
    // prefers-reduced-motion: NEVER autoplay the video → the DOM intro's static reduced path.
    if (reducedMotion() || typeof window.HTMLVideoElement === 'undefined') {
      if (window.MazeIntro && window.MazeIntro.play) { window.MazeIntro.play(onDone); } else if (onDone) { onDone(); }
      return;
    }
    var ov = $('introv-overlay');
    var v = $('introv-video');
    if (!ov || !v || active) {           // no video layer (or already running) → DOM intro fallback
      if (window.MazeIntro && window.MazeIntro.play) { window.MazeIntro.play(onDone); } else if (onDone) { onDone(); }
      return;
    }
    active = true;
    doneCb = onDone || null;

    // respect the sound toggle: muted game → muted video. Pause the ambient bed while the video owns audio.
    wasAudioOn = audioEnabled();
    v.muted = !wasAudioOn;
    try { v.volume = storedVol(); } catch (e) {}   // R17: apply the player's persisted entry-pane level
    if (wasAudioOn) audio('stopAmbient');

    // Escape ALWAYS skips (drivers depend on it); the skip BUTTON always skips; background clicks NEVER skip.
    onKey = function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); finish(); } };
    window.addEventListener('keydown', onKey, true);
    onSkip = function (ev) { if (ev) ev.stopPropagation(); finish(); };
    var skipBtn = $('introv-skip'); if (skipBtn) skipBtn.addEventListener('click', onSkip);

    onEnded = function () { finish(); };
    v.addEventListener('ended', onEnded);
    onError = function () { fallback(); };
    v.addEventListener('error', onError);

    // (re)assert the src (teardown strips it after a play, so a help-modal replay re-arms it) and upgrade
    // preload — kept 'none' at page-load so the first paint never fetched the 8.5MB.
    if (v.getAttribute('src') !== VIDEO_SRC) { try { v.setAttribute('src', VIDEO_SRC); } catch (e) {} }
    try { v.preload = 'auto'; } catch (e) {}
    ov.hidden = false;
    try { v.currentTime = 0; } catch (e) {}

    // progress watchdog: if currentTime doesn't advance for STALL_MS → stalled → fall through to the DOM intro.
    lastT = 0; lastAdvance = Date.now();
    watch = setInterval(function () {
      if (!active) return;
      var t = 0; try { t = v.currentTime || 0; } catch (e) {}
      if (t > lastT + 0.01) { lastT = t; lastAdvance = Date.now(); }
      else if (Date.now() - lastAdvance > STALL_MS) { fallback(); }
    }, WATCH_MS);

    // play() may reject (autoplay blocked / decode error) → fall through to the DOM intro.
    try {
      var p = v.play();
      if (p && typeof p.catch === 'function') p.catch(function () { fallback(); });
    } catch (e) { fallback(); }
  }

  window.MazeIntroV = { play: play };
})();
