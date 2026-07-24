/* Maze Runner — TRAP CASTLE · RG-C8 SAFETY SURFACE (R19). Exposes window.MazeRG.
 *
 * The Swoobz platform shell owns responsible-gambling policy (session/loss/deposit limits,
 * reality-check cadence, self-exclusion registry). This module is the game side of that seam:
 *   (a) REPORTS the two facts only the game knows — a stake was placed, a round settled;
 *   (b) OBEYS pushed policy — reality-check, forced-idle, self-exclusion;
 *   (c) carries a MINIMAL, always-accessible in-game entry point (chip · entry link · help · panel).
 *
 * Transport is window.postMessage with ONE envelope: { ns:'swoobz.rg', v:1, type, payload }.
 * Origins are validated against an allowlist. The game NEVER accepts money/balance/odds over the
 * channel — the shell pushes POLICY only. No RG state is persisted (no localStorage). No RG surface
 * is behind a "don't show again" flag. On load the game posts game.ready and waits ~1.5s for config;
 * with no shell it runs STANDALONE (neutral notice, no forced-idle possible) so the bare build stays
 * honest and puppeteer-testable.
 *
 * SMOKE-INERT: like js/intro.js, this file performs no work unless a real DOM + window exist. Every
 * window/document/postMessage/localStorage touch is feature-detected or try/caught, and smoke.mjs
 * never even loads this file — so the headless controller gains ZERO behaviour. game.js guards every
 * call into window.MazeRG, and window.MazeRGHost (defined by game.js) is read lazily.
 */
(function () {
  'use strict';

  var NS = 'swoobz.rg', PROTO_V = 1;
  var GAME_NAME = 'trap-castle', GAME_VERSION = 'r19';
  var CONFIG_WAIT_MS = 1500;             // module-const handshake window before standalone fallback
  var SAFE_POLL_MS = 120;                // how often we re-check for a safe point to surface a reality-check

  var STANDALONE_NOTICE = 'Safer-play tools are provided by your platform.';
  var DEFAULT_IDLE_MSG = 'You have reached a limit set with your platform. New rounds are paused · your last round was settled in full.';
  var DEFAULT_EXCLUDE_MSG = 'You are self-excluded. This game is locked · your platform is handling the rest.';

  // ---- module state (never persisted) ----
  var st = {
    booted: false,
    standalone: true,        // true until a valid `config` arrives
    resolved: false,         // handshake settled (config OR the 1.5s timeout)
    config: null,            // { currencyLabel, limitsAvailable, selfExclusionAvailable, locale }
    session: null,           // { elapsedMs, stakesTotal, currency }
    allow: [],               // origin allowlist
    parentOrigin: null,      // locked to the shell's origin once config validates
    terminal: false,         // self-excluded → permanent lock, ignores unlock
    idleOn: false,
    realityPending: null,    // message text waiting for a safe point
    realityShowing: false,
    safeTimer: null,
    configTimer: null,
    dev: false,
  };

  // ---- tiny DOM/feature-detect helpers (all no-throw) ----
  function hasDoc() { return typeof document !== 'undefined' && document && typeof document.getElementById === 'function'; }
  function hasWin() { return typeof window !== 'undefined' && window; }
  function $(id) { try { return hasDoc() ? document.getElementById(id) : null; } catch (e) { return null; } }
  function show(el) { if (el) el.hidden = false; }
  function hide(el) { if (el) el.hidden = true; }
  function setText(id, t) { var el = $(id); if (el) el.textContent = t; }
  function host() { try { return (hasWin() && window.MazeRGHost) ? window.MazeRGHost : null; } catch (e) { return null; } }

  function nowTs() { try { return Date.now(); } catch (e) { return 0; } }

  // =====================================================================
  //  OUTBOUND — the game reports to the shell (and records under ?rgdev)
  // =====================================================================
  function post(type, payload) {
    payload = payload || {};
    // enrich money reports with the shell-declared currency when known (never invented)
    if ((type === 'stake.placed' || type === 'round.settled') && payload.currency == null) {
      payload.currency = (st.config && st.config.currencyLabel) || null;
    }
    var env = { ns: NS, v: PROTO_V, type: type, payload: payload };
    if (st.dev && hasWin() && window.MazeRGDev) { try { window.MazeRGDev.sent.push({ type: type, payload: payload, ts: nowTs() }); } catch (e) {} }
    try {
      if (!hasWin() || !window.parent || window.parent === window) return;   // standalone / top-level: nobody to tell
      var target = st.parentOrigin || '*';                                   // '*' only before config locks the origin
      window.parent.postMessage(env, target);
    } catch (e) {}
  }
  // game.js → shell bridge
  function report(type, payload) { post(type, payload); }

  // =====================================================================
  //  INBOUND — origin-validated envelope handling
  // =====================================================================
  function originAllowed(origin) {
    if (!origin) return false;
    for (var i = 0; i < st.allow.length; i++) if (st.allow[i] === origin) return true;
    return false;
  }
  // returns true iff the message was accepted (valid origin + envelope)
  function handleEnvelope(origin, data) {
    if (!originAllowed(origin)) return false;                       // C.5.7: unknown origin ignored
    if (!data || data.ns !== NS || data.v !== PROTO_V) return false; // C.5.7: missing/wrong ns|v ignored
    dispatch(origin, data.type, data.payload || {});
    return true;
  }

  function dispatch(origin, type, p) {
    switch (type) {
      case 'config':
        st.config = {
          currencyLabel: p.currencyLabel || null,
          limitsAvailable: !!p.limitsAvailable,
          selfExclusionAvailable: !!p.selfExclusionAvailable,
          locale: p.locale || null,
        };
        if (p.allowedOrigin && st.allow.indexOf(p.allowedOrigin) < 0) st.allow.push(p.allowedOrigin);
        st.parentOrigin = origin;         // lock outbound to the shell's own origin from here on
        st.standalone = false;
        settleHandshake();
        refreshPanel();
        break;
      case 'session.info':
        st.session = { elapsedMs: p.elapsedMs, stakesTotal: p.stakesTotal, currency: p.currency || (st.config && st.config.currencyLabel) || null };
        refreshPanel();
        break;
      case 'realityCheck':
        queueReality(p.message || 'You have been playing for a while. Take a moment.');
        break;
      case 'limit.state':
        if (p.reached) applyIdle(p.message || DEFAULT_IDLE_MSG, false);
        else clearIdle();
        break;
      case 'forceIdle':
        if (p.on) applyIdle(p.reason || DEFAULT_IDLE_MSG, false);
        else clearIdle();
        break;
      case 'selfExcluded':
        applyExclusion(p.redirectUrl || null);
        break;
      default: break;   // unknown type → ignore (forward-compatible)
    }
  }

  // =====================================================================
  //  FORCED-IDLE / SELF-EXCLUSION  (additive lock — game.js guards the 3 start entry points)
  // =====================================================================
  function applyIdle(message, terminal) {
    var h = host();
    if (terminal) { st.terminal = true; if (h && h.terminalLock) h.terminalLock(); }
    else { if (st.terminal) return; if (h && h.lock) h.lock(message); }
    st.idleOn = true;
    setText('rg-idle-msg', message || DEFAULT_IDLE_MSG);
    setText('rg-idle-kicker', terminal ? 'SELF-EXCLUDED' : 'SAFER PLAY');
    setText('rg-idle-title', terminal ? 'Self-excluded' : 'Take a break');
    var saferBtn = $('rg-idle-safer'); if (saferBtn) saferBtn.hidden = !!terminal;   // no panel escape once terminal
    show($('rg-idle'));
  }
  function clearIdle() {
    if (st.terminal) return;                 // self-exclusion is permanent — never re-enable
    var h = host(); if (h && h.unlock) h.unlock();
    st.idleOn = false;
    hide($('rg-idle'));
  }
  function applyExclusion(redirectUrl) {
    applyIdle(DEFAULT_EXCLUDE_MSG, true);
    if (redirectUrl) post('navigate', { redirectUrl: redirectUrl });   // courtesy — the shell handles navigation
  }

  // =====================================================================
  //  REALITY-CHECK  (pause at a safe point — never mid-suspense — explicit Acknowledge; re-shows each push)
  // =====================================================================
  function isSafePoint() {
    var h = host();
    if (h && h.isSafePoint) { try { return !!h.isSafePoint(); } catch (e) { return true; } }
    return true;   // no host (e.g. no game) → treat as safe
  }
  function queueReality(message) {
    st.realityPending = message;
    if (isSafePoint()) { showReality(); return; }
    // defer: poll until the game reaches a safe point (between rounds), then surface
    if (st.safeTimer == null) {
      try { st.safeTimer = setInterval(function () { if (st.realityPending && isSafePoint()) showReality(); }, SAFE_POLL_MS); } catch (e) {}
    }
  }
  function showReality() {
    if (st.safeTimer != null) { try { clearInterval(st.safeTimer); } catch (e) {} st.safeTimer = null; }
    if (st.realityPending == null) return;
    st.realityShowing = true;
    setText('rg-reality-text', st.realityPending);
    show($('rg-reality'));
    // mirror an Acknowledge affordance inside the panel too (C.3)
    var pa = $('rg-panel-ack'); if (pa) { setText('rg-panel-ack-msg', st.realityPending); pa.hidden = false; }
  }
  function acknowledgeReality() {
    if (!st.realityShowing && st.realityPending == null) return;
    st.realityShowing = false; st.realityPending = null;
    hide($('rg-reality'));
    var pa = $('rg-panel-ack'); if (pa) pa.hidden = true;
    post('player.acknowledgedRealityCheck', { ts: nowTs() });
  }

  // =====================================================================
  //  THE SAFETY PANEL (#rg-modal) — reuses game.js openModal/closeModal focus-trap
  // =====================================================================
  function fmtElapsed(ms) {
    if (ms == null || isNaN(ms)) return '·';
    var s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    return (h > 0 ? h + ':' + p2(m) : m) + ':' + p2(ss);
  }
  function fmtStakes(v, cur) {
    if (v == null || isNaN(v)) return '·';
    var n = (Math.round(v * 100) / 100).toFixed(2);
    return cur ? (cur + ' ' + n) : n;
  }
  function refreshPanel() {
    var sess = $('rg-session'), standalone = $('rg-standalone');
    var limitsBtn = $('rg-limits'), excludeBtn = $('rg-exclude');
    var hasShell = !st.standalone && st.config;
    if (hasShell && st.session) {
      if (sess) sess.hidden = false;
      setText('rg-elapsed', fmtElapsed(st.session.elapsedMs));
      setText('rg-stakes', fmtStakes(st.session.stakesTotal, st.session.currency));
    } else if (sess) { sess.hidden = true; }
    if (standalone) standalone.hidden = !!hasShell;   // neutral notice only when there is no shell
    // reflect shell-declared availability on the action buttons
    if (limitsBtn) limitsBtn.disabled = !!(hasShell && !st.config.limitsAvailable);
    if (excludeBtn) excludeBtn.disabled = !!(hasShell && !st.config.selfExclusionAvailable);
    // panel-embedded reality-check ack visibility
    var pa = $('rg-panel-ack'); if (pa) pa.hidden = !st.realityShowing;
  }
  function openPanel() {
    refreshPanel();
    var h = host(); var el = $('rg-modal');
    if (h && h.openModal && el) h.openModal(el);
    else if (el) el.hidden = false;   // fallback if the host bridge is unavailable
  }
  function closePanel() {
    var h = host(); var el = $('rg-modal');
    if (h && h.closeModal && el) h.closeModal(el);
    else if (el) el.hidden = true;
  }

  // =====================================================================
  //  HANDSHAKE + WIRE-UP
  // =====================================================================
  function settleHandshake() {
    st.resolved = true;
    if (st.configTimer != null) { try { clearTimeout(st.configTimer); } catch (e) {} st.configTimer = null; }
  }
  function seedAllowlist() {
    // 1) the game's own origin (covers a same-origin parent AND the ?rgdev simulator)
    try { if (hasWin() && window.location && window.location.origin && window.location.origin !== 'null') st.allow.push(window.location.origin); } catch (e) {}
    // 2) explicit ?rgorigin=<a>,<b> allowlist supplied at load
    try {
      var q = (hasWin() && window.location && window.location.search) ? window.location.search : '';
      var m = /[?&]rgorigin=([^&]+)/.exec(q);
      if (m) decodeURIComponent(m[1]).split(',').forEach(function (o) { o = o.trim(); if (o && st.allow.indexOf(o) < 0) st.allow.push(o); });
    } catch (e) {}
    // 3) the parent's own origin, if the referrer exposes it (the "parent's own origin" fallback)
    try {
      if (hasDoc() && document.referrer) { var u = new URL(document.referrer); if (u.origin && st.allow.indexOf(u.origin) < 0) st.allow.push(u.origin); }
    } catch (e) {}
  }
  function wire() {
    // entry points into the panel
    var chip = $('btn-safer'); if (chip) chip.addEventListener('click', function () { post('player.requestedSafetyToolsView', { ts: nowTs() }); openPanel(); });
    var entryLink = $('entry-safer'); if (entryLink) entryLink.addEventListener('click', openPanel);
    var helpBtn = $('help-safer'); if (helpBtn) helpBtn.addEventListener('click', function () { closeHelp(); openPanel(); });
    var idleSafer = $('rg-idle-safer'); if (idleSafer) idleSafer.addEventListener('click', openPanel);
    // panel controls
    var closeBtn = $('rg-close'); if (closeBtn) closeBtn.addEventListener('click', closePanel);
    var scrim = $('rg-modal'); if (scrim) scrim.addEventListener('click', function (ev) { if (ev.target === scrim) closePanel(); });
    var limits = $('rg-limits'); if (limits) limits.addEventListener('click', function () { post('player.requestedSafetyTools', { ts: nowTs() }); });
    var exclude = $('rg-exclude'); if (exclude) exclude.addEventListener('click', function () { post('player.requestedSelfExclusion', { ts: nowTs() }); });
    // reality-check acknowledge (overlay + panel-embedded)
    var ack = $('rg-reality-ack'); if (ack) ack.addEventListener('click', acknowledgeReality);
    var pack = $('rg-panel-ack-btn'); if (pack) pack.addEventListener('click', acknowledgeReality);
    // Escape closes the panel (only when it is the open surface)
    try {
      window.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Escape') return;
        var el = $('rg-modal'); if (el && !el.hidden) { closePanel(); }
      });
    } catch (e) {}
  }
  function closeHelp() { var h = host(); var el = $('help-modal'); if (h && h.closeModal && el) h.closeModal(el); else if (el) el.hidden = true; }

  function setupDev() {
    // dev-gated shell simulator (?rgdev): posts inbound messages through the REAL validator and records
    // outbound ones. A player can never reach this (it is query-gated); a driver opts in.
    var q = ''; try { q = (hasWin() && window.location && window.location.search) ? window.location.search : ''; } catch (e) {}
    if (q.indexOf('rgdev') < 0) return;
    st.dev = true;
    try {
      window.MazeRGDev = {
        sent: [],
        // inject a raw (origin, envelope) pair through the real allowlist+envelope check → returns accepted?
        inject: function (origin, data) { return handleEnvelope(origin, data); },
        // convenience: build a valid envelope from THIS origin (allowlisted) and inject it
        send: function (type, payload, origin) {
          var o = origin || (window.location && window.location.origin) || '';
          return handleEnvelope(o, { ns: NS, v: PROTO_V, type: type, payload: payload || {} });
        },
        state: function () { return { standalone: st.standalone, resolved: st.resolved, terminal: st.terminal, idleOn: st.idleOn, realityShowing: st.realityShowing, realityPending: st.realityPending, config: st.config, allow: st.allow.slice() }; },
        phase: function () { var h = host(); return (h && h.phase) ? h.phase() : null; },
        safePoint: isSafePoint,
        clearSent: function () { this.sent.length = 0; },
      };
    } catch (e) {}
  }

  function boot() {
    if (st.booted) return; st.booted = true;
    if (!hasDoc() || !hasWin()) return;   // smoke-inert: no DOM/window → do nothing at all
    seedAllowlist();
    setupDev();
    wire();
    refreshPanel();
    // inbound listener
    try { window.addEventListener('message', function (ev) { handleEnvelope(ev.origin, ev.data); }); } catch (e) {}
    // handshake: announce, then fall back to standalone after ~1.5s if no config arrives
    post('game.ready', { name: GAME_NAME, version: GAME_VERSION });
    try { st.configTimer = setTimeout(function () { if (!st.config) { st.standalone = true; settleHandshake(); refreshPanel(); } }, CONFIG_WAIT_MS); } catch (e) { st.standalone = true; st.resolved = true; }
  }

  // public API consumed by game.js (all guarded on its side)
  var api = {
    report: report,
    currency: function () { return (st.config && st.config.currencyLabel) || null; },
    surfaceIdle: function () { if (st.idleOn || st.terminal) show($('rg-idle')); },   // re-assert the overlay on a blocked start
    isStandalone: function () { return st.standalone; },
  };
  try { if (hasWin()) window.MazeRG = api; } catch (e) {}

  // boot when the DOM is ready (mirrors game.js)
  try {
    if (hasDoc()) {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
      else boot();
    }
  } catch (e) {}
})();
