/* Swoobah Man — SWOOBZ CHASSIS (the Experience analogue).
 *
 * DOM instrument chrome around the pixel CRT. Owns the HAUL gauge, the flying
 * motes, the bet console and the fairness strip. Computes NO game math and NO
 * money — it reads SwoobahMath / SwoobahRound and paints.
 *
 * The gauge/needle/pips/fill ALL derive their position from ONE call to
 * SwoobahMath.meterFrac(). Nothing here computes its own scale — that is the
 * lesson Pulse paid for when its SVG pips drifted from the live curve
 * (pulseCurveCanvas.milestonePips.ts:6-15).
 *
 * RG-C5 STRUCTURAL: every duration below is a module const, and no function
 * here takes a win size, a streak or a session value as a parameter. The mote
 * for 1.01x→1.03x is identical to the one for 400x→408x.
 */
(function (root) {
  'use strict';

  var Math_ = root.SwoobahMath, Round = root.SwoobahRound;

  // ── module-const timings (mirrors AssayExperience's COIN_FLY/TALLY set) ──
  var MOTE_FLY_MS = 520;
  /* RATE-COALESCING WINDOW. At ~6 dots/sec against a 520ms flight the old
   * one-mote-per-dot rule (plus a 55ms stagger QUEUE) kept 3-5 motes airborne
   * continuously and kicked the gauge ~6x/sec: event-juice turned into a
   * particle fountain purely as a function of event rate. One mote per window,
   * COALESCED — the extra eats inside the window are dropped, never queued,
   * because a backlog that drains after the eating stops is still a fountain.
   * Ceiling is now 2 airborne (520 / 300), and the gauge kick can no longer
   * overlap itself (300 > GAUGE_KICK_MS). */
  var MOTE_MIN_GAP_MS = 300;
  var GAUGE_KICK_MS = 260;

  // gauge geometry
  var CX = 100, CY = 88, R = 62, A0 = -168, A1 = -12;   // degrees, left → right

  var el = {};
  var state = null;
  var liveMotes = [];          // { el, timer } — the timer IS the landing
  var lastLaunchAt = -1e9;
  var kickTimer = null;

  function nowMs() {
    return (root.performance && root.performance.now) ? root.performance.now() : Date.now();
  }

  function $(id) { return document.getElementById(id); }

  function polar(frac, radius) {
    var a = (A0 + (A1 - A0) * frac) * Math.PI / 180;
    return { x: CX + Math.cos(a) * radius, y: CY + Math.sin(a) * radius };
  }

  function arcPath(fromFrac, toFrac, radius) {
    if (toFrac <= fromFrac + 0.0005) return '';
    var a = polar(fromFrac, radius), b = polar(toFrac, radius);
    var large = (toFrac - fromFrac) > 0.5 ? 1 : 0;
    return 'M' + a.x.toFixed(2) + ' ' + a.y.toFixed(2) +
           ' A' + radius + ' ' + radius + ' 0 ' + large + ' 1 ' + b.x.toFixed(2) + ' ' + b.y.toFixed(2);
  }

  /* Pips are ENGRAVED TICKS ONLY. Six text labels in 7px type made this read as
   * a speedometer diagram, and the values already live in the readouts below
   * (NEXT / MAX). Only the terminal 5000x is engraved, because that one is a
   * promise rather than a gradation.
   * (The old labels also carried `font-family="var(--mono)"` as an SVG
   * presentation attribute, which does not resolve var() — so they silently
   * rendered in the prose font, breaking the numbers-are-always-mono law.) */
  function buildGauge() {
    el.ring.setAttribute('d', arcPath(0, 1, R + 11));
    el.track.setAttribute('d', arcPath(0, 1, R));
    var g = el.pips, out = '';
    for (var i = 0; i < Math_.MILESTONES_BPS.length; i++) {
      var f = Math_.meterFrac(Math_.MILESTONES_BPS[i]);
      var last = i === Math_.MILESTONES_BPS.length - 1;
      var p1 = polar(f, R - 6), p2 = polar(f, R + 6);
      out += '<line x1="' + p1.x.toFixed(1) + '" y1="' + p1.y.toFixed(1) +
             '" x2="' + p2.x.toFixed(1) + '" y2="' + p2.y.toFixed(1) +
             '" stroke="#3a4150" stroke-width="' + (last ? 1.8 : 1.2) + '" data-pip="' + i + '"/>';
      if (last) {
        var lb = polar(f, R + 17);
        out += '<text x="' + lb.x.toFixed(1) + '" y="' + lb.y.toFixed(1) +
               '" fill="#9aa3b2" font-size="7" style="font-family:' +
               '\'Geist Mono\',ui-monospace,monospace" text-anchor="end"' +
               ' dominant-baseline="middle" data-piplabel="' + i + '">5000x</text>';
      }
    }
    g.innerHTML = out;
  }

  /** Paint the gauge from ONE frac. Called on every rung change, never per frame. */
  function paintGauge(mulBps, live) {
    var frac = Math_.meterFrac(mulBps);
    el.fill.setAttribute('d', live ? arcPath(0, frac, R) : '');
    var n = polar(frac, R - 12);
    el.needle.setAttribute('x2', n.x.toFixed(2));
    el.needle.setAttribute('y2', n.y.toFixed(2));
    el.needle.setAttribute('opacity', live ? '1' : '0.25');
    for (var i = 0; i < Math_.MILESTONES_BPS.length; i++) {
      var lit = live && mulBps >= Math_.MILESTONES_BPS[i];
      var pip = el.pips.querySelector('[data-pip="' + i + '"]');
      var lab = el.pips.querySelector('[data-piplabel="' + i + '"]');
      if (pip) pip.setAttribute('stroke', lit ? '#f0b542' : '#3a4150');
      if (lab) lab.setAttribute('fill', lit ? '#f0b542' : '#9aa3b2');
    }
  }

  /**
   * Launch a mote from a screen point into the gauge — at most one per
   * MOTE_MIN_GAP_MS. Takes a POSITION and nothing else: no rung, no value, no
   * streak (RG-C5), so eat #2 and eat #400 fly identically.
   */
  function flyMote(fromX, fromY) {
    var t = nowMs();
    if (t - lastLaunchAt < MOTE_MIN_GAP_MS) return;   // coalesced away, not queued
    lastLaunchAt = t;
    launch(fromX, fromY);
  }

  function launch(fromX, fromY) {
    var well = el.well.getBoundingClientRect();
    /* Integer coordinates end to end. A 2px square parked on a half-pixel is
     * resampled into a soft 3x3 smudge, which is the exact blur the hard-pixel
     * body exists to avoid. */
    var toX = Math.round(well.left + well.width / 2);
    var toY = Math.round(well.top + well.height * 0.72);
    var x0 = Math.round(fromX), y0 = Math.round(fromY);
    var m = document.createElement('div');
    m.className = 'mote';
    m.style.left = x0 + 'px';
    m.style.top = y0 + 'px';
    m.style.transform = 'translate(0,0)';
    document.body.appendChild(m);
    // force layout so the transition runs from the start point
    void m.offsetWidth;
    // Pure translate: a pixel travels, it does not shrink on the way.
    m.style.transform = 'translate(' + (toX - x0) + 'px,' + (toY - y0) + 'px)';
    m.style.opacity = '0.15';
    var rec = { el: m, timer: 0 };
    rec.timer = window.setTimeout(function () {
      m.remove();
      liveMotes = liveMotes.filter(function (x) { return x !== rec; });
      kickGauge();                                    // ONE kick, per landing
    }, MOTE_FLY_MS);
    liveMotes.push(rec);
  }

  function kickGauge() {
    el.well.classList.remove('kick');
    void el.well.offsetWidth;
    el.well.classList.add('kick');
    if (kickTimer) window.clearTimeout(kickTimer);
    kickTimer = window.setTimeout(function () { el.well.classList.remove('kick'); }, GAUGE_KICK_MS);
  }

  /**
   * THE BUST CANCEL. The instant the Warden lands, kill every airborne mote AND
   * its landing timer, so nothing arrives in the gauge after you died. Abyss
   * shipped this bug and fixed it twice (AssayGridCanvas.tsx:811, .tsx:786).
   * The old version removed the ELEMENTS but left their timers running, so up
   * to 520ms of dead motes still kicked the gauge on a corpse — the same bug,
   * one layer down.
   */
  function cancelMotes() {
    liveMotes.forEach(function (r) { window.clearTimeout(r.timer); r.el.remove(); });
    liveMotes = [];
    if (kickTimer) { window.clearTimeout(kickTimer); kickTimer = null; }
    if (el.well) el.well.classList.remove('kick');
  }

  // ── readouts ──────────────────────────────────────────────────────────────
  function render() {
    var s = state;
    var active = s.phase.kind === 'active';
    var settled = s.phase.kind === 'settled';

    el.balance.textContent = Math_.formatUsd(s.balanceLamports);
    el.wager.textContent = Math_.formatUsd(s.wagerLamports);

    var mul = active || settled ? Round.liveMultiplierBps(s) : 0n;
    if (settled && !s.outcome.won) mul = 0n;

    el.mult.textContent = Math_.formatMultiplier(mul);
    el.mult.classList.toggle('idle', mul === 0n);
    el.mult.style.color = settled && !s.outcome.won ? 'var(--danger)' : '';
    // The CTA is a control before and after a run, and a standing instruction
    // during one — gold, because during a run the only thing it says is "the
    // gate is where your money is".
    el.cash.textContent = Math_.formatUsd(
      settled ? (s.outcome.won ? s.outcome.payoutLamports : 0n)
              : (active ? Round.liveValueLamports(s) : 0n),
    );
    el.rung.textContent = String(s.rung);
    // Derived from the SELECTED profile, never a literal — a hardcoded '1.01x'
    // is a stale value waiting to contradict the lit volatility chip.
    el.next.textContent = Math_.formatMultiplier(
      active ? Round.nextMultiplierBps(s) : Math_.multiplierBps(1, s.profile),
    );
    paintGauge(mul, active || (settled && s.outcome.won));

    el.betControls.style.display = active ? 'none' : '';
    el.eyebrow.textContent = active ? 'RUN LIVE' : settled ? 'RUN SETTLED' : 'SET YOUR RUN';

    if (active) {
      el.cta.textContent = 'CASH OUT AT THE GATE';
      el.cta.className = 'cta gate';
      el.cta.disabled = true;
      el.ctaHint.innerHTML = '<span>Drive to the <b>GATE</b> to bank ' +
        Math_.formatUsd(Round.liveValueLamports(s)) + '</span>';
    } else if (settled) {
      el.cta.textContent = 'NEW RUN';
      el.cta.className = 'cta';
      el.cta.disabled = false;
      el.ctaHint.innerHTML = s.outcome.won
        ? '<span>Banked <b>' + Math_.formatUsd(s.outcome.payoutLamports) + '</b> at ' +
          Math_.formatMultiplier(s.outcome.multiplierBps) + (s.outcome.cappedOut ? ' · CAP' : '') + '</span>'
        : '<span>The <b>WARDEN</b> was under dot ' + (s.survived + 1) + '</span>';
    } else {
      el.cta.textContent = 'START RUN';
      el.cta.className = 'cta';
      el.cta.disabled = s.wagerLamports > s.balanceLamports;
      el.ctaHint.innerHTML = '<span>Cash out by <b>walking into the GATE</b></span>';
    }

    // chips
    Array.prototype.forEach.call(el.chips.children, function (c) {
      c.setAttribute('aria-pressed', String(BigInt(c.dataset.v) === s.wagerLamports));
    });
    Array.prototype.forEach.call(el.profiles.children, function (c) {
      c.setAttribute('aria-pressed', String(c.dataset.p === s.profile));
      c.disabled = active;
    });

    // history
    if (s.history.length === 0) el.hist.innerHTML = '<span class="none">no runs yet</span>';
    else el.hist.innerHTML = s.history.map(function (h) {
      return '<span class="' + (h.won ? 'w' : 'l') + '">' +
        (h.won ? Math_.formatMultiplier(h.multiplierBps) : 'BUST ' + h.rung) + '</span>';
    }).join('');

    // fairness
    el.fair.innerHTML = s.audit
      ? '<b>seed hash</b> ' + s.audit.serverSeedHashHex + '<br><b>client seed</b> ' + s.audit.clientSeedHex +
        (settled ? '<br><b>revealed seed</b> ' + s.audit.serverSeedHex.slice(0, 32) + '…' : '')
      : 'Commit a run to publish its seed hash.';
  }

  function bind() {
    el = {
      balance: $('balance'), wager: $('wager'), mult: $('mult'), cash: $('cash'),
      rung: $('rung'), next: $('next'), hist: $('hist'), fair: $('fair'),
      cta: $('cta'), ctaHint: $('cta-hint'), eyebrow: $('console-eyebrow'),
      betControls: $('bet-controls'), chips: $('chips'), profiles: $('profiles'),
      well: $('gauge-well'), track: $('g-track'), fill: $('g-fill'), ring: $('g-ring'),
      pips: $('g-pips'), needle: $('g-needle'),
    };

    Round.WAGER_PRESETS.forEach(function (v) {
      var b = document.createElement('button');
      b.className = 'chip'; b.type = 'button'; b.dataset.v = v.toString();
      b.textContent = Math_.formatUsd(v);
      b.addEventListener('click', function () {
        if (state.phase.kind === 'active') return;
        state.wagerLamports = v; render();
      });
      el.chips.appendChild(b);
    });

    Math_.PROFILE_ORDER.forEach(function (id) {
      var p = Math_.PROFILES[id];
      var pct = ((Number(p.kn) / Number(p.kd) - 1) * 100).toFixed(0);
      var bust = ((1 - Number(p.kd) / Number(p.kn)) * 100).toFixed(1);
      var b = document.createElement('button');
      b.className = 'chip'; b.type = 'button'; b.dataset.p = id;
      b.innerHTML = p.label + '<small>+' + pct + '% a dot<br>' + bust + '% bust risk</small>';
      b.addEventListener('click', function () {
        if (state.phase.kind === 'active') return;
        state.profile = id; render();
      });
      el.profiles.appendChild(b);
    });

    $('w-down').addEventListener('click', function () { stepWager(-1); });
    $('w-up').addEventListener('click', function () { stepWager(1); });
    buildGauge();
  }

  function stepWager(dir) {
    if (state.phase.kind === 'active') return;
    var presets = Round.WAGER_PRESETS;
    var i = presets.findIndex(function (v) { return v >= state.wagerLamports; });
    if (i < 0) i = presets.length - 1;
    var next = Math.max(0, Math.min(presets.length - 1, i + dir));
    state.wagerLamports = presets[next];
    render();
  }

  root.SwoobahUI = {
    init: function (s) { state = s; bind(); render(); },
    render: render,
    flyMote: flyMote,
    cancelMotes: cancelMotes,
    onCta: function (fn) { $('cta').addEventListener('click', fn); },
    MOTE_FLY_MS: MOTE_FLY_MS,
  };
})(typeof window !== 'undefined' ? window : globalThis);
