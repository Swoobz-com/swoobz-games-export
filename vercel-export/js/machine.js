/* Swoobz Vending — the machine. Classic script, ES5 style, no build step, file:// safe.
 *
 * State machine:  idle -> selected -> vending(coil) -> drop -> chute -> claim -> reveal -> idle
 * No money path anywhere: energy pips pace the vends, cosmetics are the only payout,
 * Math.random draws are fine (no fairness surface). All choreography durations are
 * module constants below and mirror the CSS curves in styles.css.
 */
(function () {
  'use strict';

  // ============================ CHOREOGRAPHY (module const) ================
  var COIL_MS = 1100;          // coil rotation + anticipation tips
  var DROP_MS = 650;           // gravity drop + bounce
  var CHUTE_DELAY_MS = 250;    // gap after the pack vanishes before the hatch lights
  var CHUTE_GLOW_MS = 400;     // hatch interior glow-in
  var FLAP_MS = 350;           // PUSH flap swing
  var REVEAL_STAGGER_MS = 280; // stagger between the 3 card flips
  var PACK_TO_CENTER_MS = 520; // pack scales up to center stage
  var TEAR_MS = 420;           // tear strip slides off
  var CARD_FLIP_MS = 520;      // one card back->face flip
  var RESTOCK_MS = 420;        // next pack slides forward
  var SHAKE_MS = 340;          // machine settle shake
  var DONE_HOLD_MS = 1500;     // "ENJOY" hold before returning to idle copy
  var ENERGY_MAX = 3;          // vend energy pips
  var ENERGY_REFILL_MS = 20000;// refill one pip every 20s (quiet pacing, no countdown)
  var TOAST_MS = 2600;

  // ============================ DATA =======================================
  // desc: one quiet qualitative descriptor per pack (no odds %, no money, no hype).
  var PACKS = [
    { code: 'A1', name: 'CORE',   klass: 'pack-core',   reveal: 'reveal-core',   desc: 'everyday pulls',   accent: 'linear-gradient(158deg,#33404f,#131a24)' },
    { code: 'A2', name: 'SIGNAL', klass: 'pack-signal', reveal: 'reveal-signal', desc: 'better RARE odds', accent: 'linear-gradient(158deg,#3f2e63,#170f2b)' },
    { code: 'A3', name: 'MYTHIC', klass: 'pack-mythic', reveal: 'reveal-mythic', desc: 'best EPIC odds',    accent: 'linear-gradient(158deg,#16130e,#070607)' }
  ];

  // cosmetic-only card pools (~8 per pack): table felts, cursors, chat flairs, trails, auras.
  // cat: cosmetic CATEGORY (felt/trail/aura/cursor/emote/back) -> drives the per-item preview
  // glyph in the reveal card, so each cosmetic reads as a distinct object, not one hex chip.
  var CARD_POOLS = {
    A1: [
      { name: 'Slate Table Felt', tier: 'common', cat: 'felt' },
      { name: 'Hex Grid Back',    tier: 'common', cat: 'back' },
      { name: 'Cyan Rail Trim',   tier: 'common', cat: 'felt' },
      { name: 'Matte Chip Set',   tier: 'common', cat: 'felt' },
      { name: 'Signal Dot Cursor',tier: 'rare',   cat: 'cursor' },
      { name: 'Core Pulse Back',  tier: 'rare',   cat: 'back' },
      { name: 'Blueprint Felt',   tier: 'rare',   cat: 'felt' },
      { name: 'Prime Cyan Aura',  tier: 'epic',   cat: 'aura' }
    ],
    A2: [
      { name: 'Petal Trail',       tier: 'common', cat: 'trail' },
      { name: 'Static Flair',      tier: 'common', cat: 'emote' },
      { name: 'Violet Dot Cursor', tier: 'common', cat: 'cursor' },
      { name: 'Signal Bars Emote', tier: 'common', cat: 'emote' },
      { name: 'Holo Hairline Back',tier: 'rare',   cat: 'back' },
      { name: 'Pulse Wave Trail',  tier: 'rare',   cat: 'trail' },
      { name: 'Uplink Flair',      tier: 'rare',   cat: 'emote' },
      { name: 'Violet Nova Aura',  tier: 'epic',   cat: 'aura' }
    ],
    A3: [
      { name: 'Tomb Ember Felt',  tier: 'common', cat: 'felt' },
      { name: 'Ash Grid Back',    tier: 'common', cat: 'back' },
      { name: 'Ember Dot Cursor', tier: 'common', cat: 'cursor' },
      { name: 'Holo Grid Back',   tier: 'rare',   cat: 'back' },
      { name: 'Ember Aura Trail', tier: 'rare',   cat: 'trail' },
      { name: 'Cinder Flair',     tier: 'rare',   cat: 'emote' },
      { name: 'Mythic Ember Felt',tier: 'epic',   cat: 'felt' },
      { name: 'Warm Eclipse Aura',tier: 'epic',   cat: 'aura' }
    ]
  };
  // per-pack tier weights (A3 skews richer). Cosmetic only, so a plain weighted draw is fine.
  var TIER_WEIGHTS = {
    A1: { common: 70, rare: 25, epic: 5 },
    A2: { common: 55, rare: 35, epic: 10 },
    A3: { common: 35, rare: 40, epic: 25 }
  };
  var TIER_ORDER = { epic: 0, rare: 1, common: 2 };

  var STORE_KEY = 'sv_collection';

  // ============================ STATE ======================================
  var state = 'idle';          // idle | selected | vending | drop | chute | claim | reveal
  var selectedIndex = -1;
  var energy = ENERGY_MAX;
  var refillTimer = null;
  var toastTimer = null;
  var doneTimer = null;
  var drawnCards = [];

  var frontPacks = [];         // the interactive front pack of each live lane
  var laneEls = [];            // the live lane containers (coil spin host)
  var liveTags = [];           // the lit rail tags A1..A3
  var legendRows = [];         // the legend sticker-stack rows (third selection path)

  // ============================ SMALL HELPERS ==============================
  function $(id) { return document.getElementById(id); }
  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn); }
  function A() { return window.SwoobzVendAudio; }
  function play(fn) { var a = A(); if (a && a[fn]) { try { a[fn](); } catch (e) {} } }

  function hexMark() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8.66 5v10L12 22 3.34 17V7z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
  }
  function hexMarkLg(cls) {
    return '<svg class="' + cls + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8.66 5v10L12 22 3.34 17V7z" fill="none" stroke="rgba(56,189,248,0.65)" stroke-width="1.4" stroke-linejoin="round"/><path d="M12 8l3.5 2v4L12 16l-3.5-2v-4z" fill="none" stroke="rgba(56,189,248,0.5)" stroke-width="1.2" stroke-linejoin="round"/></svg>';
  }
  // a crisp hex outline chip (currentColor): the generic fallback glyph.
  function hexChip() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M12 3l7.79 4.5v9L12 21 4.21 16.5v-9z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>' +
      '<path d="M12 8.4l3.7 2.15v4.3L12 16.6l-3.7-2.15v-4.3z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" opacity="0.7"/></svg>';
  }
  // per-CATEGORY procedural mini-preview glyph (currentColor, tinted by item theme). Each
  // cosmetic type reads as its own object: a felt swatch, a fading trail, glow rings, a
  // pointer, a face plate, a card-back, never one shared hex.
  function glyphSVG(cat) {
    var open = '<svg viewBox="0 0 24 24" aria-hidden="true">', close = '</svg>';
    if (cat === 'felt') {
      // rounded fabric swatch: filled rect + a woven weft/warp texture
      return open +
        '<rect x="3.4" y="6" width="17.2" height="12" rx="2.6" fill="currentColor" fill-opacity="0.20" stroke="currentColor" stroke-width="1.6"/>' +
        '<path d="M6.2 9.2h11.6M6.2 12h11.6M6.2 14.8h11.6" stroke="currentColor" stroke-width="0.8" opacity="0.45"/>' +
        '<path d="M9 7.2v9.6M12 7.2v9.6M15 7.2v9.6" stroke="currentColor" stroke-width="0.8" opacity="0.28"/>' + close;
    }
    if (cat === 'trail') {
      // a curved arc with dots fading off the tail
      return open +
        '<path d="M4 17.5Q9.5 5.5 20 8.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/>' +
        '<circle cx="5.6" cy="15.6" r="2" fill="currentColor"/>' +
        '<circle cx="9.4" cy="10.8" r="1.5" fill="currentColor" opacity="0.66"/>' +
        '<circle cx="13.6" cy="8.6" r="1.1" fill="currentColor" opacity="0.44"/>' +
        '<circle cx="17.6" cy="8.1" r="0.8" fill="currentColor" opacity="0.28"/>' + close;
    }
    if (cat === 'aura') {
      // concentric glow rings around a hot core
      return open +
        '<circle cx="12" cy="12" r="2.7" fill="currentColor" fill-opacity="0.6"/>' +
        '<circle cx="12" cy="12" r="5.6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.7"/>' +
        '<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.38"/>' + close;
    }
    if (cat === 'cursor') {
      // a classic arrow pointer silhouette
      return open +
        '<path d="M6 3.6 6 19 9.7 15.3 12.2 20.6 14.6 19.5 12.1 14.2 17.6 14z" fill="currentColor" fill-opacity="0.9" stroke="currentColor" stroke-width="1" stroke-linejoin="round"/>' + close;
    }
    if (cat === 'emote') {
      // a small rounded-square face plate
      return open +
        '<rect x="4" y="4" width="16" height="16" rx="5" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.5"/>' +
        '<circle cx="9.2" cy="10.4" r="1.3" fill="currentColor"/>' +
        '<circle cx="14.8" cy="10.4" r="1.3" fill="currentColor"/>' +
        '<path d="M8.4 14.4Q12 17.6 15.6 14.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>' + close;
    }
    if (cat === 'back') {
      // a mini card-back: portrait card with a hex emblem
      return open +
        '<rect x="5.6" y="3" width="12.8" height="18" rx="2.6" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-width="1.5"/>' +
        '<path d="M12 7.4l3.3 1.95v3.9L12 15.2l-3.3-1.95v-3.9z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" opacity="0.85"/>' +
        '<path d="M8.4 18.2h7.2" stroke="currentColor" stroke-width="1" opacity="0.5"/>' + close;
    }
    return hexChip();
  }
  // glyphs tint to the item's own cosmetic theme (ember / violet / cyan / slate), not the tier.
  function themeFor(name) {
    var n = (name || '').toLowerCase();
    if (/ember|cinder|eclipse|tomb|ash|warm|mythic/.test(n)) return 'ember';
    if (/violet|nova|petal|uplink|pulse|signal|static|flair/.test(n)) return 'violet';
    if (/cyan|holo|blueprint|prime|grid|core|rail|hex|dot|bars/.test(n)) return 'cyan';
    return 'slate';
  }

  // ============================ BUILD: coil SVG ============================
  // A believable front-view helical auger: overlapping loops drawn as ellipse halves.
  // The dark BACK ply (top arcs) sits behind the bright FRONT ply (bottom arcs); the
  // front arcs form the cradle the pack base rests in. The pattern is periodic (period
  // = SPAN), drawn with overhang past both ends, so translating it by exactly one SPAN
  // during a vend reads as one full turn with no visible seam (the .coil mask fades the
  // ends so it foreshortens into perspective).
  var COIL_VB_W = 240, COIL_VB_H = 30, COIL_MID = 15, COIL_RX = 22, COIL_RY = 8.5, COIL_SPAN = 30;
  function coilSVG() {
    var back = '', front = '', cx;
    for (cx = -COIL_SPAN * 2; cx <= COIL_VB_W + COIL_SPAN * 2; cx += COIL_SPAN) {
      // top (far / return) arc, then bottom (near / cradle) arc, one ellipse per loop
      back  += 'M' + (cx - COIL_RX) + ' ' + COIL_MID + ' Q' + cx + ' ' + (COIL_MID - COIL_RY) + ' ' + (cx + COIL_RX) + ' ' + COIL_MID + ' ';
      front += 'M' + (cx - COIL_RX) + ' ' + COIL_MID + ' Q' + cx + ' ' + (COIL_MID + COIL_RY) + ' ' + (cx + COIL_RX) + ' ' + COIL_MID + ' ';
    }
    // four plies stacked back->front so each loop reads as a rounded, dimensional wire:
    // dark return ply (behind) · deep under-shadow · mid-metal body · bright top-light.
    return '<svg viewBox="0 0 ' + COIL_VB_W + ' ' + COIL_VB_H + '" preserveAspectRatio="none">' +
      '<g class="coil-spin">' +
        '<path class="coil-back" d="' + back + '" />' +
        '<path class="coil-front-sh" d="' + front + '" />' +
        '<path class="coil-front" d="' + front + '" />' +
        '<path class="coil-front-hi" d="' + front + '" />' +
      '</g></svg>';
  }

  // ============================ BUILD: packs / shelves ====================
  function packInner(pack) {
    return '<div class="pack-foil"></div>' +
      '<div class="pack-seal">' + hexMark() + '</div>' +
      '<div class="pack-mark">SWOOBZ</div>' +
      '<div class="pack-name">' + pack.name + '</div>';
  }

  function buildShelves() {
    var shelves = $('shelves');
    var html = '';

    // --- live shelf A ---
    html += '<div class="shelf shelf--live"><div class="lanes">';
    for (var i = 0; i < 3; i++) {
      var p = PACKS[i];
      html += '<div class="lane" data-index="' + i + '">' +
        '<div class="lane-depth" aria-hidden="true"><span class="depth-slab"></span><span class="depth-slab"></span></div>' +
        '<button class="pack ' + p.klass + '" data-index="' + i + '" type="button" ' +
        'aria-label="Select ' + p.code + ' ' + p.name + ' pack">' + packInner(p) + '</button>' +
        '<div class="coil" aria-hidden="true">' + coilSVG() + '</div>' +
        '</div>';
    }
    html += '</div><div class="rail">';
    for (var t = 0; t < 3; t++) {
      html += '<span class="tag mono is-lit" data-code="' + PACKS[t].code + '">' + PACKS[t].code + '</span>';
    }
    html += '</div></div>';

    // --- stock shelves B and C (dim, non-interactive) ---
    var rows = ['B', 'C'];
    for (var r = 0; r < rows.length; r++) {
      html += '<div class="shelf shelf--stock"><div class="lanes">';
      for (var s = 0; s < 3; s++) {
        var sp = PACKS[(s + r + 1) % 3];
        html += '<div class="lane">' +
          '<div class="lane-depth" aria-hidden="true"><span class="depth-slab"></span></div>' +
          '<div class="pack ' + sp.klass + '" aria-hidden="true">' + packInner(sp) + '</div>' +
          '<div class="coil" aria-hidden="true">' + coilSVG() + '</div>' +
          '</div>';
      }
      html += '</div><div class="rail">';
      for (var u = 0; u < 3; u++) {
        html += '<span class="tag mono">' + rows[r] + (u + 1) + '</span>';
      }
      html += '</div></div>';
    }

    shelves.innerHTML = html;

    // cache live references + wire pack taps
    var packBtns = shelves.querySelectorAll('.shelf--live .pack');
    for (var b = 0; b < packBtns.length; b++) {
      frontPacks.push(packBtns[b]);
      (function (btn) {
        on(btn, 'click', function () {
          var idx = parseInt(btn.getAttribute('data-index'), 10);
          if (state === 'idle' || state === 'selected') selectPack(idx);
        });
      })(packBtns[b]);
    }
    var lanes = shelves.querySelectorAll('.shelf--live .lane');
    for (var l = 0; l < lanes.length; l++) laneEls.push(lanes[l]);
    var tags = shelves.querySelectorAll('.shelf--live .tag');
    for (var g = 0; g < tags.length; g++) liveTags.push(tags[g]);
  }

  // ============================ BUILD: legend sticker-stack ===============
  function buildLegend() {
    var wrap = $('legend');
    if (!wrap) return;
    var html = '';
    for (var i = 0; i < PACKS.length; i++) {
      var p = PACKS[i];
      html += '<button class="legend-row" data-index="' + i + '" type="button" ' +
        'aria-label="Select ' + p.code + ' ' + p.name + ' pack, ' + p.desc + '">' +
        '<span class="legend-swatch ' + p.klass + '" style="background:' + p.accent + '" aria-hidden="true"></span>' +
        '<span class="legend-body">' +
          '<span class="legend-top"><span class="legend-code mono">' + p.code + '</span>' +
          '<span class="legend-name">' + p.name + '</span></span>' +
          '<span class="legend-desc">' + p.desc + '</span>' +
        '</span>' +
        '</button>';
    }
    wrap.innerHTML = html;
    var rows = wrap.querySelectorAll('.legend-row');
    for (var r = 0; r < rows.length; r++) {
      legendRows.push(rows[r]);
      (function (row) {
        on(row, 'click', function () {
          var idx = parseInt(row.getAttribute('data-index'), 10);
          if (state === 'idle' || state === 'selected') selectPack(idx);
        });
      })(rows[r]);
    }
  }

  // ============================ BUILD: marquee ============================
  var SWOOBZ_SEG = 'SWOOBZ · SWOOBZ · SWOOBZ · SWOOBZ · SWOOBZ · SWOOBZ · SWOOBZ · SWOOBZ · ';
  var ALT_SEG = 'PICK YOUR PACK · A1 A2 A3 · PICK YOUR PACK · A1 A2 A3 · PICK YOUR PACK · A1 A2 A3 · ';
  var marqueeLoops = 0;

  function setMarqueeText(txt) {
    var track = $('marquee-track');
    if (!track) return;
    var segs = track.querySelectorAll('.marquee-seg');
    for (var i = 0; i < segs.length; i++) segs[i].textContent = txt;
  }
  function buildMarquee() {
    var track = $('marquee-track');
    if (!track) return;
    track.innerHTML = '<span class="marquee-seg"></span><span class="marquee-seg"></span>';
    setMarqueeText(SWOOBZ_SEG);
    // nice-to-have: every 4th loop swaps to the alt message for one pass, then back.
    // Text is swapped exactly at the iteration boundary (translate has wrapped to 0),
    // and both segs are identical, so the -50% loop stays seamless whatever the text.
    on(track, 'animationiteration', function () {
      marqueeLoops++;
      setMarqueeText(marqueeLoops % 4 === 0 ? ALT_SEG : SWOOBZ_SEG);
    });
  }

  // ============================ MINI SCREEN ================================
  var IDLE_SUB_MS = 4200;      // idle second-line alternates on a fixed timer (quiet)
  var idleSubTimer = null, idleSubOn = false;
  function setMini(text, sub, done) {
    var el = $('mini-text'), su = $('mini-sub');
    if (el) { el.textContent = text; if (done) el.classList.add('is-done'); else el.classList.remove('is-done'); }
    if (su) { su.textContent = sub || ''; su.style.display = sub ? '' : 'none'; }
  }
  // idle: the second line alternates between a gentle prompt and the free/cosmetics note.
  function startIdleSub() {
    stopIdleSub();
    idleSubOn = false;
    idleSubTimer = setInterval(function () {
      if (state !== 'idle') return;
      idleSubOn = !idleSubOn;
      var su = $('mini-sub');
      if (su) { su.textContent = idleSubOn ? 'FREE · COSMETICS ONLY' : 'PICK A1 A2 A3'; su.style.display = ''; }
    }, IDLE_SUB_MS);
  }
  function stopIdleSub() { if (idleSubTimer) { clearInterval(idleSubTimer); idleSubTimer = null; } }

  // ============================ ENERGY PIPS ================================
  function renderPips() {
    var pips = $('pips');
    if (pips) {
      var h = '';
      for (var i = 0; i < ENERGY_MAX; i++) {
        // the first empty pip (the one charging next) gets a quiet shimmer while at zero
        var chg = (energy === 0 && i === 0) ? ' is-charging' : '';
        h += '<span class="pip' + (i < energy ? ' is-full' : '') + chg + '"></span>';
      }
      pips.innerHTML = h;
    }
    var count = $('energy-count');
    if (count) count.textContent = 'VENDS ' + energy + '/' + ENERGY_MAX;
    var sr = $('energy-sr');
    if (sr) sr.textContent = energy + ' of ' + ENERGY_MAX + ' energy ready';
    // at zero, the OK key drops its armed pulse to a neutral, quiet state (no urgency).
    document.body.classList.toggle('no-energy', energy === 0);
  }
  function scheduleRefill() {
    if (refillTimer || energy >= ENERGY_MAX) return;
    refillTimer = setTimeout(function () {
      refillTimer = null;
      if (energy < ENERGY_MAX) { energy++; renderPips(); }
      if (energy < ENERGY_MAX) scheduleRefill();
    }, ENERGY_REFILL_MS);
  }

  // ============================ KEYPAD ====================================
  function keypadLight(index) {
    var keys = document.querySelectorAll('.keypad .key');
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], code = k.getAttribute('data-key');
      k.classList.remove('is-lit');
      if (index >= 0) {
        if (code === 'A' || code === String(index + 1)) k.classList.add('is-lit');
      }
    }
    var ok = document.querySelector('.key-ok');
    if (ok) { if (index >= 0) ok.classList.add('is-armed'); else ok.classList.remove('is-armed'); }
  }
  function lockKeypad(lock) {
    var kp = $('keypad');
    if (kp) { if (lock) kp.classList.add('is-locked'); else kp.classList.remove('is-locked'); }
  }
  function flashKey(el) {
    if (!el) return;
    el.classList.add('is-press');
    setTimeout(function () { el.classList.remove('is-press'); }, 90);
  }

  function onKey(code, el) {
    if (state === 'vending' || state === 'drop') return; // locked mid-vend
    flashKey(el);
    if (code === 'A') { play('playTick'); return; }
    if (code === '1' || code === '2' || code === '3') {
      play('playTick');
      selectPack(parseInt(code, 10) - 1);
      return;
    }
    if (code === 'OK') {
      play('playTick');
      if (selectedIndex >= 0 && (state === 'selected')) vend();
      return;
    }
    if (code === 'CLR') { play('playTick'); clearSelection(); return; }
  }

  // ============================ SELECTION =================================
  function selectPack(index) {
    if (index < 0 || index > 2) return;
    if (state !== 'idle' && state !== 'selected') return;
    selectedIndex = index;
    state = 'selected';
    for (var i = 0; i < frontPacks.length; i++) {
      if (i === index) frontPacks[i].classList.add('is-selected');
      else frontPacks[i].classList.remove('is-selected');
    }
    for (var t = 0; t < liveTags.length; t++) {
      if (t === index) liveTags[t].classList.add('is-lit'); // already lit; keep
    }
    for (var g = 0; g < legendRows.length; g++) {
      if (g === index) legendRows[g].classList.add('is-active');
      else legendRows[g].classList.remove('is-active');
    }
    keypadLight(index);
    stopIdleSub();
    setMini(PACKS[index].code + ' · ' + PACKS[index].name + ' PACK', PACKS[index].desc);
    play('playTick');
  }

  function clearSelection() {
    selectedIndex = -1;
    state = 'idle';
    for (var i = 0; i < frontPacks.length; i++) frontPacks[i].classList.remove('is-selected');
    for (var g = 0; g < legendRows.length; g++) legendRows[g].classList.remove('is-active');
    keypadLight(-1);
    setMini('SELECT A PACK');
    startIdleSub();
  }

  // ============================ VEND CHOREOGRAPHY =========================
  function vend() {
    if (state !== 'selected' || selectedIndex < 0) return;
    if (energy <= 0) {
      setMini('RECHARGING · ONE MOMENT', 'next vend charging');
      setTimeout(function () {
        if (state === 'selected') setMini(PACKS[selectedIndex].code + ' · ' + PACKS[selectedIndex].name + ' PACK', PACKS[selectedIndex].desc);
      }, 1400);
      return;
    }
    energy--;
    renderPips();
    scheduleRefill();

    state = 'vending';
    var i = selectedIndex;
    stopIdleSub();
    lockKeypad(true);
    setMini('VENDING...', PACKS[i].name + ' PACK');
    play('playCoil');

    laneEls[i].classList.add('is-spinning');
    frontPacks[i].classList.add('is-tipping');

    setTimeout(function () { startDrop(i); }, COIL_MS);
  }

  function startDrop(i) {
    state = 'drop';
    laneEls[i].classList.remove('is-spinning');
    frontPacks[i].classList.remove('is-tipping');
    // drop the cyan selection ring the instant the pack falls so it reads as a solid
    // pack, never a translucent cyan-ringed ghost; the live shelf's z-index (CSS) keeps
    // it painting IN FRONT of the B/C stock rows as it travels down.
    frontPacks[i].classList.remove('is-selected');
    frontPacks[i].classList.add('is-dropping');
    setTimeout(function () { play('playThud'); }, Math.round(DROP_MS * 0.62));

    setTimeout(function () {
      frontPacks[i].classList.remove('is-dropping');
      frontPacks[i].classList.add('is-hidden');
      setTimeout(function () { toChute(i); }, CHUTE_DELAY_MS);
    }, DROP_MS);
  }

  function toChute(i) {
    state = 'chute';
    var chutePack = $('chute-pack');
    if (chutePack) {
      chutePack.style.background = PACKS[i].accent;
      // carry the pack's family class so the near-black MYTHIC pack gets its hatch rim-light
      chutePack.className = 'chute-pack ' + PACKS[i].klass;
    }
    $('hatch').classList.add('is-lit', 'is-clickable');
    play('playChime');

    var machine = $('machine');
    // tray-bloom hook: the lower dispense-tray mouth lights in sync with the chute glow
    // (the only presentation state added beyond the existing machine choreography).
    machine.classList.add('is-shaking', 'is-delivering');
    setTimeout(function () { machine.classList.remove('is-shaking'); }, SHAKE_MS);

    setMini('COLLECT BELOW ▾', PACKS[i].name + ' PACK');

    var flap = $('push-flap');
    flap.classList.add('is-ready');
    flap.setAttribute('tabindex', '0');
  }

  function claim() {
    if (state !== 'chute') return;
    state = 'claim';
    var i = selectedIndex;
    var flap = $('push-flap');
    flap.classList.remove('is-ready');
    flap.classList.add('is-open');
    flap.setAttribute('tabindex', '-1');
    play('playClack');

    var hatch = $('hatch');
    hatch.classList.remove('is-lit', 'is-clickable');
    $('machine').classList.remove('is-delivering');

    setTimeout(function () {
      flap.classList.remove('is-open');
      openReveal(i);
    }, FLAP_MS);
  }

  // ============================ REVEAL ====================================
  function weightedTier(w) {
    var sum = w.common + w.rare + w.epic;
    var r = Math.random() * sum;
    if (r < w.epic) return 'epic';
    if (r < w.epic + w.rare) return 'rare';
    return 'common';
  }
  function drawCards(code) {
    var pool = CARD_POOLS[code], w = TIER_WEIGHTS[code];
    var chosen = [], used = {}, guard = 0;
    while (chosen.length < 3 && guard < 60) {
      guard++;
      var tier = weightedTier(w);
      var cand = pool.filter(function (p) { return p.tier === tier && !used[p.name]; });
      if (!cand.length) cand = pool.filter(function (p) { return !used[p.name]; });
      if (!cand.length) break;
      var pick = cand[Math.floor(Math.random() * cand.length)];
      used[pick.name] = true;
      chosen.push(pick);
    }
    return chosen;
  }

  function buildCard(card) {
    var el = document.createElement('div');
    el.className = 'card';
    var theme = themeFor(card.name);
    el.innerHTML =
      '<div class="card-inner">' +
        '<div class="card-face card-back">' +
          '<div class="card-back-mark">SWOOBZ</div>' +
          hexMarkLg('card-back-hex') +
          '<div class="card-back-mark">ORIGINALS</div>' +
        '</div>' +
        '<div class="card-face card-front tier-' + card.tier + '">' +
          '<div class="card-aura glyph-' + theme + '" aria-hidden="true"></div>' +
          '<div class="card-icon glyph-' + theme + '">' + glyphSVG(card.cat) + '</div>' +
          '<div class="card-name">' + card.name + '</div>' +
          '<div class="card-tier tier-chip-' + card.tier + '">' + card.tier.toUpperCase() + '</div>' +
        '</div>' +
      '</div>';
    return el;
  }

  function openReveal(i) {
    state = 'reveal';
    setMini('OPENING...', PACKS[i].name + ' PACK');
    drawnCards = drawCards(PACKS[i].code);

    var overlay = $('reveal-overlay');
    // tier-keyed escalation, FIXED per pack tier (never streak/session/value):
    // CORE standard · SIGNAL adds a rarity aura · MYTHIC adds aura + shine sweep + bigger cards.
    var revealBox = overlay.querySelector('.reveal');
    if (revealBox) revealBox.className = 'reveal ' + PACKS[i].reveal;
    var pack = $('reveal-pack');
    var body = pack.querySelector('.reveal-pack-body');
    body.style.background = PACKS[i].accent;
    pack.className = 'reveal-pack ' + PACKS[i].klass;

    var cardsWrap = $('cards');
    cardsWrap.innerHTML = '';
    var cardEls = [];
    for (var c = 0; c < drawnCards.length; c++) {
      var el = buildCard(drawnCards[c]);
      cardsWrap.appendChild(el);
      cardEls.push(el);
    }
    $('claim-all').hidden = true;
    $('reveal-live').textContent = '';

    overlay.hidden = false;
    // force reflow so the packToCenter animation restarts cleanly
    void pack.offsetWidth;

    // tear the pack after it lands
    setTimeout(function () { pack.classList.add('is-torn'); }, PACK_TO_CENTER_MS);

    // staggered card reveal after the tear
    var cardsStart = PACK_TO_CENTER_MS + TEAR_MS;
    for (var k = 0; k < cardEls.length; k++) {
      (function (el, idx) {
        setTimeout(function () {
          if (state !== 'reveal') return;
          el.classList.add('is-in', 'is-flipped');
          play('playFlip');
        }, cardsStart + idx * REVEAL_STAGGER_MS);
      })(cardEls[k], k);
    }

    // announce + show CLAIM ALL after the last flip
    var lastFlipStart = cardsStart + (cardEls.length - 1) * REVEAL_STAGGER_MS;
    setTimeout(function () {
      if (state !== 'reveal') return;
      var names = [];
      for (var n = 0; n < drawnCards.length; n++) names.push(drawnCards[n].name);
      $('reveal-live').textContent = 'You pulled: ' + names.join(', ');
      var btn = $('claim-all');
      btn.hidden = false;
      try { btn.focus(); } catch (e) {}
    }, lastFlipStart + CARD_FLIP_MS);
  }

  // ============================ COLLECTION (localStorage) =================
  function loadCollection() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function saveCollection(c) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(c)); } catch (e) {}
  }
  function collectionTotal(c) {
    var n = 0, k;
    for (k in c) { if (c.hasOwnProperty(k)) n += c[k].count; }
    return n;
  }
  function updateCollectionBadge() {
    var badge = $('collection-count');
    if (badge) badge.textContent = String(collectionTotal(loadCollection()));
  }

  function claimAll() {
    if (state !== 'reveal') return;
    var coll = loadCollection();
    for (var i = 0; i < drawnCards.length; i++) {
      var card = drawnCards[i];
      if (!coll[card.name]) coll[card.name] = { tier: card.tier, count: 0 };
      coll[card.name].count += 1;
    }
    saveCollection(coll);
    updateCollectionBadge();
    play('playClaim');
    showToast('<span class="tk">Added</span> to your collection');

    $('reveal-overlay').hidden = true;
    finishVend();
  }

  function finishVend() {
    var i = selectedIndex;
    // restock: the vended slot slides a fresh pack forward
    if (i >= 0 && frontPacks[i]) {
      frontPacks[i].classList.remove('is-hidden');
      frontPacks[i].classList.add('is-restock');
      (function (el) { setTimeout(function () { el.classList.remove('is-restock'); }, RESTOCK_MS); })(frontPacks[i]);
    }
    var hatch = $('hatch');
    hatch.classList.remove('is-lit', 'is-clickable');
    $('machine').classList.remove('is-delivering');

    clearSelection();
    lockKeypad(false);
    stopIdleSub();
    setMini('ENJOY', 'added to collection', true);
    if (doneTimer) clearTimeout(doneTimer);
    doneTimer = setTimeout(function () { if (state === 'idle') { setMini('SELECT A PACK'); startIdleSub(); } }, DONE_HOLD_MS);
    state = 'idle';
  }

  // ============================ COLLECTION DRAWER =========================
  function openDrawer() {
    var coll = loadCollection();
    var list = $('drawer-list');
    var empty = $('drawer-empty');
    var names = [];
    for (var k in coll) { if (coll.hasOwnProperty(k)) names.push(k); }
    names.sort(function (a, b) {
      var ta = TIER_ORDER[coll[a].tier], tb = TIER_ORDER[coll[b].tier];
      if (ta !== tb) return ta - tb;
      return a < b ? -1 : 1;
    });
    if (!names.length) {
      list.innerHTML = '';
      empty.hidden = false;
    } else {
      empty.hidden = true;
      var html = '';
      for (var i = 0; i < names.length; i++) {
        var nm = names[i], item = coll[nm];
        // swatch reads the item's THEME color (consistent with its reveal icon), while the
        // CHIP still carries the tier read, so identity and rarity are two separate signals.
        html += '<div class="drawer-row">' +
          '<span class="drawer-swatch theme-' + themeFor(nm) + '"></span>' +
          '<span class="drawer-row-name">' + nm + '</span>' +
          '<span class="drawer-row-tier tier-chip-' + item.tier + '">' + item.tier.toUpperCase() + '</span>' +
          '<span class="drawer-row-count mono">x' + item.count + '</span>' +
          '</div>';
      }
      list.innerHTML = html;
    }
    $('drawer-overlay').hidden = false;
  }
  function closeDrawer() { $('drawer-overlay').hidden = true; }

  // ============================ INFO MODAL ================================
  var infoLastFocus = null;
  function focusTrap(overlayEl) {
    return function (e) {
      if (e.key !== 'Tab' && e.keyCode !== 9) return;
      var f = overlayEl.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey) { if (document.activeElement === first) { e.preventDefault(); last.focus(); } }
      else { if (document.activeElement === last) { e.preventDefault(); first.focus(); } }
    };
  }
  var infoTrap = null;
  function openInfo() {
    var ov = $('info-overlay');
    if (!ov) return;
    infoLastFocus = document.activeElement;
    ov.hidden = false;
    infoTrap = focusTrap(ov);
    ov.addEventListener('keydown', infoTrap);
    var c = $('info-close');
    if (c) { try { c.focus(); } catch (e) {} }
  }
  function closeInfo() {
    var ov = $('info-overlay');
    if (!ov || ov.hidden) return;
    if (infoTrap) { ov.removeEventListener('keydown', infoTrap); infoTrap = null; }
    ov.hidden = true;
    if (infoLastFocus) { try { infoLastFocus.focus(); } catch (e) {} }
  }

  // ============================ TOAST =====================================
  function showToast(html) {
    var t = $('toast');
    if (!t) return;
    t.innerHTML = html;
    t.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, TOAST_MS);
  }

  // ============================ SOUND TOGGLE ==============================
  function initSound() {
    var btn = $('btn-sound');
    if (!btn) return;
    on(btn, 'click', function () {
      var a = A();
      var next = !(a && a.isEnabled());
      if (a) a.setEnabled(next);
      btn.setAttribute('aria-pressed', next ? 'true' : 'false');
      btn.textContent = next ? '♪' : '✕';
      if (next && a) a.resume();
    });
  }

  // ============================ WIRING ====================================
  function initKeypad() {
    var keys = document.querySelectorAll('.keypad .key');
    for (var i = 0; i < keys.length; i++) {
      (function (k) {
        if (k.disabled) return;
        on(k, 'click', function () { onKey(k.getAttribute('data-key'), k); });
      })(keys[i]);
    }
  }

  function init() {
    buildShelves();
    buildLegend();
    buildMarquee();
    renderPips();
    updateCollectionBadge();
    initKeypad();
    initSound();

    on($('push-flap'), 'click', function () { if (state === 'chute') claim(); });
    on($('hatch'), 'click', function () { if (state === 'chute') claim(); });
    on($('claim-all'), 'click', claimAll);

    on($('collection-btn'), 'click', openDrawer);
    on($('drawer-close'), 'click', closeDrawer);
    on($('drawer-scrim'), 'click', closeDrawer);
    on($('reveal-scrim'), 'click', function () { claimAll(); });

    on($('btn-info'), 'click', openInfo);
    on($('info-close'), 'click', closeInfo);
    on($('info-scrim'), 'click', closeInfo);

    // Escape closes the reveal (collecting what you pulled), the info modal or the drawer
    on(document, 'keydown', function (e) {
      if (e.key === 'Escape' || e.keyCode === 27) {
        if (!$('info-overlay').hidden) closeInfo();
        else if (!$('reveal-overlay').hidden) claimAll();
        else if (!$('drawer-overlay').hidden) closeDrawer();
      }
    });

    // unlock the audio context on the first user gesture (mobile autoplay policy)
    var unlock = function () { var a = A(); if (a) a.resume(); document.removeEventListener('pointerdown', unlock); };
    document.addEventListener('pointerdown', unlock);

    setMini('SELECT A PACK');
    startIdleSub();
  }

  // ---- dev/QA force hooks (force-state-hooks doctrine): deterministic state control for QA
  // drivers, but DEV-GATED so the shipped page exposes nothing (setEnergy bypasses the energy
  // pacing, the product's only scarcity). Drivers opt in with ?dev=1.
  if (/[?&]dev=1\b/.test((window.location && window.location.search) || '')) {
    window.__svState = function () { return state; };
    window.__sv = {
      state: function () { return state; },
      setEnergy: function (n) { energy = Math.max(0, Math.min(ENERGY_MAX, n | 0)); renderPips(); },
      select: function (idx) { selectPack(idx); },
      vend: function () { if (state === 'selected') vend(); },
      openInfo: openInfo
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
