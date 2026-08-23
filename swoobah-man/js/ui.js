/* Swoobah Man — SWOOBZ CHASSIS (the Experience analogue).
 *
 * DOM instrument chrome around the pixel CRT. Owns the RUNG LADDER, the flying
 * motes, the bet console and the fairness strip. Computes NO game math and NO
 * money — it reads SwoobahMath / SwoobahRound and paints.
 *
 * THE LADDER REPLACED A GAUGE. The gauge was a linear-to-5000x speedometer:
 * 0.00x → 1.33x moved the needle four degrees, and a 5x run — already a good
 * run — moved it ten out of two hundred. The instrument did not respond to the
 * only thing the player was doing, and an arc with tick marks is the stock
 * dashboard answer to "show a multiplier": selected, not authored. What this
 * game IS is a ladder — one dot, one rung, and "one more dot" is the only
 * decision in it. So the instrument is the rungs themselves.
 *
 * RG-C5 STRUCTURAL: every duration below is a module const, and no function
 * here takes a win size, a streak or a session value as a parameter. The mote
 * for 1.01x→1.03x is identical to the one for 400x→408x, and `ladderModel()`
 * emits the SAME rows with the same roles at rung 1 and at rung 400 — only the
 * numerals differ. validate.mjs asserts that structurally; _qa-ladder.mjs
 * asserts it in real pixels.
 */
(function (root) {
  'use strict';

  var Math_ = root.SwoobahMath, Round = root.SwoobahRound;

  // ── module-const timings (mirrors AssayExperience's COIN_FLY/TALLY set) ──
  var MOTE_FLY_MS = 520;
  /* RATE-COALESCING WINDOW. At ~6 dots/sec against a 520ms flight the old
   * one-mote-per-dot rule (plus a 55ms stagger QUEUE) kept 3-5 motes airborne
   * continuously and kicked the instrument ~6x/sec: event-juice turned into a
   * particle fountain purely as a function of event rate. One mote per window,
   * COALESCED — the extra eats inside the window are dropped, never queued,
   * because a backlog that drains after the eating stops is still a fountain.
   * Ceiling is now 2 airborne (520 / 300), and the landing flash can no longer
   * overlap itself (300 > LAND_FLASH_MS). */
  var MOTE_MIN_GAP_MS = 300;
  /* The landing acknowledgement on the rung you are holding. Same 260ms the
   * gauge kick used, same rule: ONE fixed duration, fired by the mote landing
   * and by nothing else. A rung advance at 1.01x and one at 400x run the same
   * 260ms. Deliberately NOT a transform — scaling a row of numerals resamples
   * the type, and this build's whole register is hard pixels. */
  var LAND_FLASH_MS = 260;
  /* Where in the HOLDING row the gold lands, measured in from that row's right
   * edge: 7px of row padding plus half a digit. A constant, so the flight is
   * the same length whether you are holding 10.10 or 27,271.06. */
  var MOTE_SINK_INSET_X = 14;

  /* THE LADDER'S SHAPE — the one source of truth for the row count. Two rungs
   * ahead (the next dot, and the one after, so the climb has somewhere to go),
   * the rung you hold, two just passed. */
  var LADDER_AHEAD = 2;
  var LADDER_PAST = 2;
  var LADDER_ROWS = LADDER_AHEAD + 1 + LADDER_PAST;

  /* THE DEATH SEQUENCE'S THREE CHASSIS STAGES. The engine owns the clock; this
   * owns what the instrument says at each stage.
   *
   *   0 LIVE     — normal. render() paints from round state.
   *   1 HELD      — the six frames of the reveal. render() is a NO-OP, so the
   *                 last live paint stays on the glass. Nothing is invented and
   *                 nothing is repainted: the instrument simply does not resolve
   *                 the run before the board has said anything.
   *   2 LOCKED    — from the frame the pursuer spawns. The run is visibly over
   *                 and cannot be re-entered, and this is the whole reason the
   *                 chase is legitimate rather than a manufactured near-miss:
   *                 the player can SEE that the outcome was decided at spawn.
   *                 It goes back to 0 when the corpse comes to rest and the
   *                 receipt lands.
   *
   * The stage takes no argument. It cannot be keyed on a rung, a wager or a
   * streak because there is nothing to key it on (RG-C5, structurally). */
  var LIVE = 0, HELD = 1, LOCKED = 2;
  var stage = LIVE;

  var el = {};
  var state = null;
  /* The arcade score used to be printed twice — `SCORE 000150` in the 8px pixel
   * font inside the CRT and `DOTS 15` in Geist Mono 200px away, the same state
   * in two typographic registers with neither trusting the other
   * (taste-guardian 4b). The canvas copy is gone with the in-canvas HUD, so
   * this is now the only one, and `NO CASH VALUE` came with it — that
   * disclaimer belongs directly under the number it disclaims. */
  var lastScore = -1;
  var liveMotes = [];          // { el, timer } — the timer IS the landing
  var lastLaunchAt = -1e9;
  var landTimer = null;

  function nowMs() {
    return (root.performance && root.performance.now) ? root.performance.now() : Date.now();
  }

  function $(id) { return document.getElementById(id); }

  /**
   * THE LADDER, as pure data. No DOM, no timing, no colour — a fixed-length
   * array of rows whose ROLES never change: [ahead, next, HOLDING, past, past]
   * top to bottom, always LADDER_ROWS long, at every rung, in every phase. A
   * rung can only ever change the NUMERALS inside those rows.
   *
   * That is deliberate and load-bearing twice over:
   *   • RG-C5 — the rung-1 render and the rung-400 render are the same boxes in
   *     the same places, so "the animation does not read the stake" is true by
   *     construction rather than by review;
   *   • no reflow — the card never changes height as you climb, so nothing
   *     below it jumps while you are driving.
   *
   * Money rules it obeys: the multiplier is a RATIO and reads neutral; the
   * cash column is MONEY and is therefore gold, one hue, no exceptions.
   * Rungs BELOW you print their multiplier only — that money is history, and
   * five gold numerals stacked would compete with the one that is yours.
   */
  function ladderModel(s) {
    var active = s.phase.kind === 'active';
    var settled = s.phase.kind === 'settled';
    var won = settled && s.outcome && s.outcome.won;
    var onLadder = active || settled;

    // The rung you are holding, and what it is worth. This derivation used to
    // live inline in render(); it lives here so ONE function decides what the
    // money says and the painter only paints.
    var mul = onLadder ? Round.liveMultiplierBps(s) : 0n;
    if (settled && !won) mul = 0n;
    var cash = settled ? (won ? s.outcome.payoutLamports : 0n)
                       : (active ? Round.liveValueLamports(s) : 0n);

    var n = onLadder ? s.rung : 0;
    var cap = Math_.capRung(s.profile);
    var rows = [];
    for (var i = LADDER_AHEAD; i >= -LADDER_PAST; i--) {
      var role = i === 0 ? 'now' : i === 1 ? 'next' : i > 1 ? 'ahead' : 'past';
      var idx = n + i;
      var x = '', v = '';
      if (i === 0) {
        x = Math_.formatMultiplier(mul);
        v = Math_.formatUsd(cash);
      } else if (i > 0) {
        /* Nothing is printed ahead of a FINISHED run. "You were one dot from
         * 13.90" is a manufactured near-miss, which is exactly the beat this
         * build refuses to sell (RTS 7C, and the same reason the Warden is
         * never dodgeable). Above the cap there is nothing ahead either. */
        if (!settled && idx <= cap) {
          x = Math_.formatMultiplier(Math_.multiplierBps(idx, s.profile));
          v = Math_.formatUsd(Math_.settleLamports(s.wagerLamports, Math_.multiplierBps(idx, s.profile)));
        }
      } else if (onLadder && idx >= 0) {
        x = Math_.formatMultiplier(Math_.multiplierBps(idx, s.profile));
      }
      /* LABELS. Two rules:
       *   • HOLDING while it can still be taken from you, BANKED once it cannot
       *     — the same word the CRT prints on its settled frame. "HOLDING
       *     15.61" after the money has already moved into the balance is the
       *     kind of small lie a first-timer reads as "is that still at risk?".
       *   • A label with nothing under it is worse than no label: after a bust
       *     the run-up is deliberately blank, and "+1 DOT" left hanging over an
       *     empty slot reads as a rung that failed to load. The tag belongs to
       *     its numerals, so it leaves with them. */
      /* HOLDING while it can still be taken from you, BANKED once it cannot,
       * LOST once it has been. The third case used to print HOLDING over a
       * busted 0.00x, which is the small lie a first-timer reads as "is that
       * still at risk?" — and it becomes an outright contradiction now that the
       * row is tagged LOCKED three seconds earlier in the same sequence. The
       * word only ever moves forwards: HOLDING → LOCKED → LOST. */
      rows.push({
        role: role,
        tag: role === 'now' ? (won ? 'BANKED' : settled ? 'LOST' : 'HOLDING')
                            : (role === 'next' && x !== '') ? '+1 DOT' : '',
        x: x,
        v: v,
      });
    }
    return rows;
  }

  /** Build the fixed row boxes ONCE. Only text is written after this. */
  function buildLadder() {
    var model = ladderModel(state), out = '';
    for (var i = 0; i < model.length; i++) {
      var r = model[i];
      out += '<div class="rung ' + r.role + '" data-role="' + r.role + '">' +
             '<span class="x"' + (r.role === 'now' ? ' id="mult"' : '') + '></span>' +
             '<span class="t"></span>' +
             '<span class="v"' + (r.role === 'now' ? ' id="cash"' : '') + '></span>' +
             '</div>';
    }
    el.ladder.innerHTML = out;
    el.rungs = el.ladder.querySelectorAll('.rung');
    el.now = el.ladder.querySelector('.rung.now');
  }

  /** Paint the ladder from the model. Called on rung changes, never per frame. */
  function paintLadder() {
    var model = ladderModel(state);
    for (var i = 0; i < model.length; i++) {
      var row = el.rungs[i], r = model[i];
      row.querySelector('.x').textContent = r.x;
      row.querySelector('.t').textContent = r.tag;
      row.querySelector('.v').textContent = r.v;
    }
  }

  /**
   * Launch a mote from a screen point into the rung you are holding — at most
   * one per MOTE_MIN_GAP_MS. Takes a POSITION and nothing else: no rung, no
   * value, no streak (RG-C5), so eat #2 and eat #400 fly identically.
   */
  function flyMote(fromX, fromY) {
    var t = nowMs();
    if (t - lastLaunchAt < MOTE_MIN_GAP_MS) return;   // coalesced away, not queued
    lastLaunchAt = t;
    launch(fromX, fromY);
  }

  function launch(fromX, fromY) {
    /* THE SINK. It used to be the gauge's centre PIVOT — the one part of that
     * instrument that never moved, so the gold arrived at a hinge and nothing
     * happened (taste-guardian 5c). Value must land on the thing that
     * REPRESENTS value: the gold cash numeral of the rung you are holding.
     *
     * Derived from the ROW's box and a constant inset, NOT from the numeral's
     * own box. The cash numeral is right-aligned and content-sized, so its
     * centre sits further left the more digits you have won — targeting it made
     * the flight 18px shorter at 2727x than at 1.01x. Same duration, different
     * distance, is a different speed, and a mote that travels faster when you
     * are up is precisely the thing RG-C5 exists to forbid. The row is rigid
     * (fixed height, `minmax(0, 1fr)` columns), so this point is identical at
     * every rung, and it lands on the pennies. */
    var sink = (el.now || el.ladder).getBoundingClientRect();
    /* Integer coordinates end to end. A 2px square parked on a half-pixel is
     * resampled into a soft 3x3 smudge, which is the exact blur the hard-pixel
     * body exists to avoid. */
    var toX = Math.round(sink.right - MOTE_SINK_INSET_X);
    var toY = Math.round(sink.top + sink.height / 2);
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
      landRung();                                     // ONE flash, per landing
    }, MOTE_FLY_MS);
    liveMotes.push(rec);
  }

  /* The pixel arrives and the money brightens — cause and effect, on the row
   * that owns the value. Fires ONLY on a landing: the settled frame, and every
   * frame in which nothing has been eaten, is completely still. */
  function landRung() {
    if (!el.now) return;
    el.now.classList.remove('land');
    void el.now.offsetWidth;
    el.now.classList.add('land');
    if (landTimer) window.clearTimeout(landTimer);
    landTimer = window.setTimeout(function () { el.now.classList.remove('land'); }, LAND_FLASH_MS);
  }

  /**
   * THE BUST CANCEL. The instant the Warden lands, kill every airborne mote AND
   * its landing timer, so nothing arrives on the ladder after you died. Abyss
   * shipped this bug and fixed it twice (AssayGridCanvas.tsx:811, .tsx:786).
   * The old version removed the ELEMENTS but left their timers running, so up
   * to 520ms of dead motes still flashed the rung on a corpse — the same bug,
   * one layer down.
   */
  function cancelMotes() {
    liveMotes.forEach(function (r) { window.clearTimeout(r.timer); r.el.remove(); });
    liveMotes = [];
    if (landTimer) { window.clearTimeout(landTimer); landTimer = null; }
    if (el.now) el.now.classList.remove('land');
  }

  // ── readouts ──────────────────────────────────────────────────────────────
  function render() {
    var s = state;
    /* THE HELD FRAMES. The round is already settled in the model — `eatDot()`
     * resolved it before the first pixel of the death moved — so painting here
     * would resolve the instrument six frames before the board reveals the dot.
     * Returning leaves the previous live paint up, untouched. */
    if (stage === HELD) return;
    var active = s.phase.kind === 'active';
    var settled = s.phase.kind === 'settled';
    var locked = stage === LOCKED;

    el.balance.textContent = Math_.formatUsd(s.balanceLamports);
    el.wager.textContent = Math_.formatUsd(s.wagerLamports);
    /* The stake is the point, and the bet console is HIDDEN during a run — so
     * without this the amount at risk is invisible at exactly the moment it is
     * at risk. It sits under the ladder, against the rung you are holding:
     * put in 10.00, holding 13.60. */
    el.stake.textContent = Math_.formatUsd(s.wagerLamports);

    // ONE derivation of the money display, in ladderModel(); this paints it.
    paintLadder();
    var mul = active || settled ? Round.liveMultiplierBps(s) : 0n;
    if (settled && !s.outcome.won) mul = 0n;
    // A zero holding is not money and must not wear money's colour. This keys
    // off "is it zero", never off how big it is (RG-C5).
    el.mult.classList.toggle('idle', mul === 0n);
    el.cash.classList.toggle('idle', mul === 0n);
    el.now.classList.toggle('lost', settled && !s.outcome.won);
    /* THE MULTIPLIER GREYS AT SPAWN AND REDDENS AT THE RECEIPT — two states,
     * two different facts, three seconds apart, and never the other way round.
     * Grey says DECIDED (the number is dead and cannot move again); the danger
     * red arrives with the verdict, the history row and the revealed seed. A
     * red numeral at spawn would spend the loudest colour on the chassis before
     * the board has finished saying what happened. */
    el.mult.style.color = locked ? 'var(--faint)'
                        : settled && !s.outcome.won ? 'var(--danger)' : '';
    /* The whole card goes dead on the lock frame: past rungs, the cash column,
     * the stake and the arcade score. `run-locked` carries all of it in CSS so
     * there is exactly one class to add and one to remove. */
    document.body.classList.toggle('run-locked', locked);
    if (locked) el.now.querySelector('.t').textContent = 'LOCKED';

    /* The bet console must NOT come back while the pursuer is still running —
     * `active` is already false by then, so without this the chips, the
     * steppers and the profile buttons reappear under a live death. */
    el.betControls.style.display = (active || locked) ? 'none' : '';
    el.eyebrow.textContent = locked ? 'RUN OVER'
                           : active ? 'RUN LIVE' : settled ? 'RUN SETTLED' : 'SET YOUR RUN';

    // The CTA is a control before and after a run, and a standing instruction
    // during one — gold, because during a run the only thing it says is "the
    // gate is where your money is".
    if (locked) {
      /* RUN OVER, and not yet NEW RUN. The old build flipped straight to an
       * ENABLED "NEW RUN" on the fatal eat, three seconds before the corpse had
       * finished falling — you could start the next round over your own death
       * animation. This state is a statement, not a control: nothing here is
       * clickable until he is at rest. */
      el.cta.textContent = 'RUN OVER';
      el.cta.className = 'cta over';
      el.cta.disabled = true;
      el.ctaHint.innerHTML = '<span>The <b>GATE</b> is closed.</span>';
    } else if (active) {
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

  /* ── the death sequence's three chassis beats ──────────────────────────────
   * Each takes NO argument, on purpose: there is no win size, rung, streak or
   * session value in this file's death path at all, so "the sequence does not
   * read the stake" is true by construction rather than by review (RG-C5).
   * The engine calls them on fixed frames of a fixed-length window. */

  /** The fatal eat. Freeze the instrument for the six frames of the reveal. */
  function holdRun() { stage = HELD; }

  /** The pursuer spawns. The run is over and the chassis says so, on this
   *  frame: multiplier grey and tagged LOCKED, CTA RUN OVER, arcade score
   *  grey, bet console still shut. */
  function lockRun() { stage = LOCKED; render(); }

  /** He comes to rest. The receipt lands — verdict, history, revealed seed and
   *  the only enabled control on the page. */
  function releaseRun() { stage = LIVE; render(); }

  /**
   * The arcade score, which is NOT money and is labelled as such one line
   * below. Called from the render loop, so it is a compare on every frame in
   * which nothing has been eaten and a DOM write on the ones where something
   * has. Takes the score and nothing else — no rung, no streak, no session
   * (RG-C5); it changes a numeral and never a duration, a size or a colour.
   */
  function setScore(v) {
    if (v === lastScore || !el.score) return;
    lastScore = v;
    el.score.textContent = String(v).padStart(6, '0');
  }

  function bind() {
    el = {
      balance: $('balance'), wager: $('wager'), stake: $('stake'), score: $('score'),
      hist: $('hist'), fair: $('fair'),
      cta: $('cta'), ctaHint: $('cta-hint'), eyebrow: $('console-eyebrow'),
      betControls: $('bet-controls'), chips: $('chips'), profiles: $('profiles'),
      ladder: $('ladder'),
    };
    // The rows carry #mult and #cash, so they must exist before anything reads
    // them — build first, then bind the two the rest of render() talks to.
    buildLadder();
    el.mult = $('mult');
    el.cash = $('cash');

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
      /* toFixed(0) printed a +0.5% step as "+1% a dot" -- a label that lied about
       * the money. Round to hundredths and let the number decide its own width. */
      var pct = String(Math.round((Number(p.kn) / Number(p.kd) - 1) * 10000) / 100);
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
    init: function (s) { state = s; bind(); render(); setScore(0); },
    render: render,
    flyMote: flyMote,
    cancelMotes: cancelMotes,
    setScore: setScore,
    holdRun: holdRun, lockRun: lockRun, releaseRun: releaseRun,
    /** Exported so a probe can read which chassis stage the death is in without
     *  scraping the DOM for it. */
    stage: function () { return stage; },
    onCta: function (fn) { $('cta').addEventListener('click', fn); },
    MOTE_FLY_MS: MOTE_FLY_MS,
    LAND_FLASH_MS: LAND_FLASH_MS,
    /* Exported for the gates: validate.mjs proves rung 1 and rung 400 emit the
     * same rows with the same roles (RG-C5, structurally), and _qa-ladder.mjs
     * proves the same thing in real pixels. Pure — no DOM required. */
    ladderModel: ladderModel,
    LADDER_AHEAD: LADDER_AHEAD, LADDER_PAST: LADDER_PAST, LADDER_ROWS: LADDER_ROWS,
  };
})(typeof window !== 'undefined' ? window : globalThis);
