/* RONIN ZERO ARMORY — pack machine for STANDOFF (streetfighter). Classic script,
 * ES5 style, no build step, file:// safe. Sibling of swoobz-vending, fresh code.
 *
 * State machine: idle -> selected -> vending(coil) -> drop -> chute -> claim -> reveal -> idle
 * Plus a PREVIEW path (tier demo buttons): idle -> reveal(preview) -> idle. Preview
 * spends nothing, enlists nothing; it exists so every tier's opening scene is viewable.
 *
 * DEMO MONEY, BY EXPLICIT DECISION (Tim, 2026-07-20): packs are priced $5..$50 in
 * DEMO CREDITS only. The wallet is a resettable local demo balance, "DEMO · NO REAL
 * MONEY" stays on screen, and the exact tier odds per pack are disclosed on the info
 * panel AND the prize-pool view. Higher price = better rare odds. If this ever becomes
 * REAL money it is a new wired decision (seeded fair RNG, RG review).
 *
 * ROSTER: Tim's "NOT FINAL MKOMBAT" set (56 PFPs, assets/roster/*.webp) + RONIN ZERO
 * (season boss, crest card until his art lands). Tier split per Tim's rule: normal
 * humans sit in COMMON/UNCOMMON, named elites in RARE, beasts in EPIC, oni-class
 * yokai in LEGENDARY, and the great horrors + RONIN ZERO in MYTHICAL.
 *
 * RG-C5 structure: all choreography durations are module consts (mirrored in CSS),
 * audio zero-param, reveal scene color is RARITY-KEYED (fixed per best-card tier,
 * mythical = red), never streak/value-derived.
 */
(function () {
  'use strict';

  // ============================ CHOREOGRAPHY (module const) ================
  var COIL_MS = 1100;
  var DROP_MS = 650;
  var CHUTE_DELAY_MS = 250;
  var FLAP_MS = 350;
  var REVEAL_STAGGER_MS = 300;
  var PACK_TO_CENTER_MS = 520;
  var TEAR_MS = 420;
  var CARD_FLIP_MS = 520;
  var RESTOCK_MS = 420;
  var SHAKE_MS = 340;
  var DONE_HOLD_MS = 1500;
  var TOAST_MS = 2600;
  var IDLE_SUB_MS = 4200;

  // ============================ ECONOMY (module const) =====================
  var WALLET_START_CENTS = 25000;  // $250.00 demo credits on first visit / reset
  var WALLET_KEY = 'rz_wallet_cents';
  var STORE_KEY = 'rz_barracks';

  // ============================ TIERS ======================================
  // Fixed rarity ladder + its color language (mirrored in styles.css):
  // common ash · uncommon green · rare blue · epic purple · legendary gold ·
  // MYTHICAL RED (the Ronin Zero takeover).
  var TIERS = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythical'];
  var TIER_RANK = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4, mythical: 5 };
  var TIER_LABEL = { common: 'COMMON', uncommon: 'UNCOMMON', rare: 'RARE', epic: 'EPIC', legendary: 'LEGENDARY', mythical: 'MYTHICAL' };

  // Four priced packs. odds are the REAL draw weights (percent, sum 100) and are
  // rendered verbatim on the info panel + prize pool — the disclosure IS the data.
  var PACKS = [
    { code: 'Z1', name: 'WANDERER', priceCents: 500,  klass: 'pack-z1', reveal: 'reveal-z1',
      desc: 'the road pack',
      odds: { common: 55, uncommon: 30, rare: 11, epic: 3, legendary: 0.9, mythical: 0.1 } },
    { code: 'Z2', name: 'BLADE',    priceCents: 1000, klass: 'pack-z2', reveal: 'reveal-z2',
      desc: 'better RARE odds',
      odds: { common: 40, uncommon: 32, rare: 18, epic: 7, legendary: 2.6, mythical: 0.4 } },
    { code: 'Z3', name: 'WARLORD',  priceCents: 2500, klass: 'pack-z3', reveal: 'reveal-z3',
      desc: 'strong EPIC odds',
      odds: { common: 24, uncommon: 30, rare: 25, epic: 14, legendary: 5.5, mythical: 1.5 } },
    { code: 'Z4', name: 'ZERO',     priceCents: 5000, klass: 'pack-z4', reveal: 'reveal-z4',
      desc: 'best MYTHICAL odds',
      odds: { common: 12, uncommon: 20, rare: 28, epic: 22, legendary: 13, mythical: 5 } }
  ];

  // ---- the roster (id doubles as assets/roster/<id>.webp) ----
  function F(id, name, tier) {
    return { id: id, name: name, tier: tier, art: 'assets/roster/' + id + '.webp' };
  }
  var ROSTER = [
    // COMMON — rank-and-file humans (18)
    F('brigitte-flail', 'Brigitte Flail', 'common'),
    F('daigo-tetsubo', 'Daigo Tetsubo', 'common'),
    F('edric-glaive', 'Edric Glaive', 'common'),
    F('elowen-spear', 'Elowen Spear', 'common'),
    F('haru-jutte', 'Haru Jutte', 'common'),
    F('jin-kama', 'Jin Kama', 'common'),
    F('kaito-kusarigama', 'Kaito Kusarigama', 'common'),
    F('kengo-tonfa', 'Kengo Tonfa', 'common'),
    F('malric-dagger', 'Malric Dagger', 'common'),
    F('masaru-bo', 'Masaru Bo', 'common'),
    F('rin-tonfa', 'Rin Tonfa', 'common'),
    F('ryu-kanabo', 'Ryu Kanabo', 'common'),
    F('shin-naginata', 'Shin Naginata', 'common'),
    F('sora-yari', 'Sora Yari', 'common'),
    F('theobald-spear', 'Theobald Spear', 'common'),
    F('toru-sai', 'Toru Sai', 'common'),
    F('yori-tanto', 'Yori Tanto', 'common'),
    F('yuki-kama', 'Yuki Kama', 'common'),
    // UNCOMMON — seasoned humans (14)
    F('bjorn-waraxe', 'Bjorn Waraxe', 'uncommon'),
    F('cedric-flailmark', 'Cedric Flailmark', 'uncommon'),
    F('freya-waraxe', 'Freya Waraxe', 'uncommon'),
    F('garrick-ironmace', 'Garrick Ironmace', 'uncommon'),
    F('godric-halberd', 'Godric Halberd', 'uncommon'),
    F('hana-katana', 'Hana Katana', 'uncommon'),
    F('hector-warhammer', 'Hector Warhammer', 'uncommon'),
    F('isolde-longsword', 'Isolde Longsword', 'uncommon'),
    F('lucius-falchion', 'Lucius Falchion', 'uncommon'),
    F('mireille-glaive', 'Mireille Glaive', 'uncommon'),
    F('osric-pollaxe', 'Osric Pollaxe', 'uncommon'),
    F('ren-bisento', 'Ren Bisento', 'uncommon'),
    F('roland-claymore', 'Roland Claymore', 'uncommon'),
    F('satoshi-odachi', 'Satoshi Odachi', 'uncommon'),
    // RARE — named elites + restless dead (9)
    F('sir-aldric-thorn', 'Sir Aldric Thorn', 'rare'),
    F('kenji-ashblade', 'Kenji Ashblade', 'rare'),
    F('takeshi-stormyari', 'Takeshi Stormyari', 'rare'),
    F('hiroto-dualwake', 'Hiroto Dualwake', 'rare'),
    F('kappa-bo', 'Kappa Bo', 'rare'),
    F('skeleton-nodachi', 'Skeleton Nodachi', 'rare'),
    F('ghast-flail', 'Ghast Flail', 'rare'),
    F('wight-spear', 'Wight Spear', 'rare'),
    F('yokai-kama', 'Yokai Kama', 'rare'),
    // EPIC — beasts and constructs (7)
    F('minotaur-axe', 'Minotaur Axe', 'epic'),
    F('golem-mace', 'Golem Mace', 'epic'),
    F('gargoyle-spear', 'Gargoyle Spear', 'epic'),
    F('troll-hammer', 'Troll Hammer', 'epic'),
    F('kitsune-tanto', 'Kitsune Tanto', 'epic'),
    F('nekomata-kama', 'Nekomata Kama', 'epic'),
    F('nurikabe-shield', 'Nurikabe Shield', 'epic'),
    // LEGENDARY — oni-class yokai (5)
    F('oni-tetsubo', 'Oni Tetsubo', 'legendary'),
    F('tengu-naginata', 'Tengu Naginata', 'legendary'),
    F('raiju-naginata', 'Raiju Naginata', 'legendary'),
    F('jorogumo-kusarigama', 'Jorogumo Kusarigama', 'legendary'),
    F('drake-glaive', 'Drake Glaive', 'legendary'),
    // MYTHICAL — the great horrors + the season boss (4)
    F('lich-scythe', 'Lich Scythe', 'mythical'),
    F('hydra-flail', 'Hydra Flail', 'mythical'),
    F('onryo-katana', 'Onryo Katana', 'mythical'),
    { id: 'roninzero', name: 'RONIN ZERO', tier: 'mythical', kanji: '零', art: null }
  ];
  var CARDS_PER_PACK = 3;

  // ============================ STATE ======================================
  var state = 'idle';
  var selectedIndex = -1;
  var walletCents = WALLET_START_CENTS;
  var toastTimer = null;
  var doneTimer = null;
  var idleSubTimer = null, idleSubOn = false;
  var drawnCards = [];
  var isPreview = false;       // reveal opened from a tier demo button
  var forcedTier = null;       // dev-only: forces one card of this tier into the next draw

  var frontPacks = [];
  var laneEls = [];
  var legendRows = [];

  // ============================ SMALL HELPERS ==============================
  function $(id) { return document.getElementById(id); }
  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn); }
  function A() { return window.RoninZeroAudio; }
  function play(fn) { var a = A(); if (a && a[fn]) { try { a[fn](); } catch (e) {} } }
  function money(cents) {
    var d = Math.floor(cents / 100), c = cents % 100;
    return '$' + d + '.' + (c < 10 ? '0' : '') + c;
  }
  function rosterByTier(tier) {
    var out = [], i;
    for (i = 0; i < ROSTER.length; i++) if (ROSTER[i].tier === tier) out.push(ROSTER[i]);
    return out;
  }
  function bestTier(cards) {
    var best = 'common', i;
    for (i = 0; i < cards.length; i++) {
      if (TIER_RANK[cards[i].tier] > TIER_RANK[best]) best = cards[i].tier;
    }
    return best;
  }

  // enso brush ring + kanji: the crest used for art-less fighters (RONIN ZERO)
  function crestSVG(kanji, big) {
    return '<svg viewBox="0 0 64 64" aria-hidden="true" class="crest' + (big ? ' crest-big' : '') + '">' +
      '<path d="M32 6a26 26 0 1 0 18.4 7.6" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" opacity="0.85"/>' +
      '<text x="32" y="41" text-anchor="middle" font-size="26" fill="currentColor" font-family="serif">' + kanji + '</text></svg>';
  }

  // ============================ BUILD: coil SVG ============================
  var COIL_VB_W = 240, COIL_MID = 15, COIL_RX = 22, COIL_RY = 8.5, COIL_SPAN = 30;
  function coilSVG() {
    var back = '', front = '', cx;
    for (cx = -COIL_SPAN * 2; cx <= COIL_VB_W + COIL_SPAN * 2; cx += COIL_SPAN) {
      back  += 'M' + (cx - COIL_RX) + ' ' + COIL_MID + ' Q' + cx + ' ' + (COIL_MID - COIL_RY) + ' ' + (cx + COIL_RX) + ' ' + COIL_MID + ' ';
      front += 'M' + (cx - COIL_RX) + ' ' + COIL_MID + ' Q' + cx + ' ' + (COIL_MID + COIL_RY) + ' ' + (cx + COIL_RX) + ' ' + COIL_MID + ' ';
    }
    return '<svg viewBox="0 0 ' + COIL_VB_W + ' 30" preserveAspectRatio="none">' +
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
      '<div class="pack-seal">' + crestSVG('零') + '</div>' +
      '<div class="pack-mark">STANDOFF</div>' +
      '<div class="pack-name">' + pack.name + '</div>' +
      '<div class="pack-price mono">' + money(pack.priceCents) + '</div>';
  }

  function buildShelves() {
    var shelves = $('shelves');
    var html = '';

    html += '<div class="shelf shelf--live"><div class="lanes lanes-4">';
    for (var i = 0; i < PACKS.length; i++) {
      var p = PACKS[i];
      html += '<div class="lane" data-index="' + i + '">' +
        '<div class="lane-depth" aria-hidden="true"><span class="depth-slab"></span><span class="depth-slab"></span></div>' +
        '<button class="pack ' + p.klass + '" data-index="' + i + '" type="button" ' +
        'aria-label="Select ' + p.code + ' ' + p.name + ' pack, ' + money(p.priceCents) + '">' + packInner(p) + '</button>' +
        '<div class="coil" aria-hidden="true">' + coilSVG() + '</div>' +
        '</div>';
    }
    html += '</div><div class="rail">';
    for (var t = 0; t < PACKS.length; t++) {
      html += '<span class="tag mono is-lit" data-code="' + PACKS[t].code + '">' + PACKS[t].code + '</span>';
    }
    html += '</div></div>';

    html += '<div class="shelf shelf--stock"><div class="lanes lanes-4">';
    for (var s = 0; s < PACKS.length; s++) {
      var sp = PACKS[(s + 1) % PACKS.length];
      html += '<div class="lane">' +
        '<div class="lane-depth" aria-hidden="true"><span class="depth-slab"></span></div>' +
        '<div class="pack ' + sp.klass + '" aria-hidden="true">' + packInner(sp) + '</div>' +
        '<div class="coil" aria-hidden="true">' + coilSVG() + '</div>' +
        '</div>';
    }
    html += '</div><div class="rail">';
    for (var u = 0; u < PACKS.length; u++) html += '<span class="tag mono">Y' + (u + 1) + '</span>';
    html += '</div></div>';

    shelves.innerHTML = html;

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
  }

  // ============================ BUILD: legend =============================
  // Each row carries the price AND the two headline chances so the buy decision
  // ("what can I win at what odds") is readable before any tap.
  function buildLegend() {
    var wrap = $('legend');
    if (!wrap) return;
    var html = '';
    for (var i = 0; i < PACKS.length; i++) {
      var p = PACKS[i];
      html += '<button class="legend-row" data-index="' + i + '" type="button" ' +
        'aria-label="Select ' + p.code + ' ' + p.name + ' pack, ' + money(p.priceCents) + ', ' + p.desc + '">' +
        '<span class="legend-swatch ' + p.klass + '" aria-hidden="true"></span>' +
        '<span class="legend-body">' +
          '<span class="legend-top"><span class="legend-code mono">' + p.code + '</span>' +
          '<span class="legend-name">' + p.name + '</span>' +
          '<span class="legend-price mono">' + money(p.priceCents) + '</span></span>' +
          '<span class="legend-desc">' + p.desc + '</span>' +
          '<span class="legend-odds mono">' +
            '<i class="tc-legendary">LEG ' + p.odds.legendary + '%</i>' +
            '<i class="tc-mythical">MYTH ' + p.odds.mythical + '%</i>' +
          '</span>' +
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

  // ============================ BUILD: odds table (info panel) ============
  function buildOddsTable() {
    var el = $('odds-table');
    if (!el) return;
    var html = '<div class="odds-row odds-head"><span>PACK</span>';
    for (var h = 0; h < TIERS.length; h++) html += '<span class="tc-' + TIERS[h] + '">' + TIER_LABEL[TIERS[h]].slice(0, 4) + '</span>';
    html += '</div>';
    for (var i = 0; i < PACKS.length; i++) {
      var p = PACKS[i];
      html += '<div class="odds-row"><span>' + p.code + ' · ' + money(p.priceCents) + '</span>';
      for (var t = 0; t < TIERS.length; t++) html += '<span>' + p.odds[TIERS[t]] + '%</span>';
      html += '</div>';
    }
    el.innerHTML = html;
  }

  // ============================ BUILD: prize pool =========================
  // "What you can win": every fighter in the season pool, grouped by tier, with
  // the per-pack chance of that tier. Opened from the WHAT YOU CAN WIN button.
  function buildPrizes() {
    var el = $('prizes-list');
    if (!el) return;
    var html = '';
    for (var t = TIERS.length - 1; t >= 0; t--) {
      var tier = TIERS[t];
      var pool = rosterByTier(tier);
      html += '<div class="prize-tier scene-' + tier + '">' +
        '<div class="prize-tier-head">' +
          '<span class="prize-tier-name tc-' + tier + '">' + TIER_LABEL[tier] + '</span>' +
          '<span class="prize-tier-count mono">' + pool.length + ' FIGHTERS</span>' +
          '<span class="prize-tier-odds mono">';
      for (var pi = 0; pi < PACKS.length; pi++) {
        html += '<i>' + PACKS[pi].code + ' ' + PACKS[pi].odds[tier] + '%</i>';
      }
      html += '</span></div><div class="prize-grid">';
      for (var f = 0; f < pool.length; f++) {
        var fr = pool[f];
        html += '<div class="prize-cell tier-ring-' + tier + '" title="' + fr.name + '">' +
          (fr.art
            ? '<img src="' + fr.art + '" alt="' + fr.name + '" loading="lazy" draggable="false" />'
            : '<span class="prize-crest tc-' + tier + '">' + crestSVG(fr.kanji || '零') + '</span>') +
          '<span class="prize-name">' + fr.name + '</span>' +
          '</div>';
      }
      html += '</div></div>';
    }
    el.innerHTML = html;
  }

  // ============================ BUILD: tier demo strip ====================
  // Visible on the page by request: one PREVIEW button per tier that plays that
  // tier's opening scene with demo cards. No credits spent, nothing enlisted.
  function buildDemoStrip() {
    var el = $('demo-strip-btns');
    if (!el) return;
    var html = '';
    for (var t = 0; t < TIERS.length; t++) {
      html += '<button class="demo-tier-btn tier-btn-' + TIERS[t] + '" data-tier="' + TIERS[t] + '" type="button" ' +
        'aria-label="Preview a ' + TIER_LABEL[TIERS[t]] + ' opening">' + TIER_LABEL[TIERS[t]] + '</button>';
    }
    el.innerHTML = html;
    var btns = el.querySelectorAll('.demo-tier-btn');
    for (var b = 0; b < btns.length; b++) {
      (function (btn) {
        on(btn, 'click', function () {
          if (state !== 'idle' && state !== 'selected') return;
          openPreview(btn.getAttribute('data-tier'));
        });
      })(btns[b]);
    }
  }

  // ============================ BUILD: marquee ============================
  var SEG_A = 'RONIN ZERO · SEASON 00 · RONIN ZERO · SEASON 00 · RONIN ZERO · SEASON 00 · ';
  var SEG_B = 'BRING THE COMMUNITY · BREAK THE HOUSE · BRING THE COMMUNITY · BREAK THE HOUSE · ';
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
    setMarqueeText(SEG_A);
    on(track, 'animationiteration', function () {
      marqueeLoops++;
      setMarqueeText(marqueeLoops % 3 === 0 ? SEG_B : SEG_A);
    });
  }

  // ============================ MINI SCREEN ================================
  function setMini(text, sub, done) {
    var el = $('mini-text'), su = $('mini-sub');
    if (el) { el.textContent = text; if (done) el.classList.add('is-done'); else el.classList.remove('is-done'); }
    if (su) { su.textContent = sub || ''; su.style.display = sub ? '' : 'none'; }
  }
  function startIdleSub() {
    stopIdleSub();
    idleSubOn = false;
    idleSubTimer = setInterval(function () {
      if (state !== 'idle') return;
      idleSubOn = !idleSubOn;
      var su = $('mini-sub');
      if (su) { su.textContent = idleSubOn ? 'DEMO CREDITS ONLY' : 'PICK Z1 Z2 Z3 Z4'; su.style.display = ''; }
    }, IDLE_SUB_MS);
  }
  function stopIdleSub() { if (idleSubTimer) { clearInterval(idleSubTimer); idleSubTimer = null; } }

  // ============================ WALLET ====================================
  function loadWallet() {
    try {
      var v = localStorage.getItem(WALLET_KEY);
      if (v === null) return WALLET_START_CENTS;
      var n = parseInt(v, 10);
      return isNaN(n) ? WALLET_START_CENTS : Math.max(0, n);
    } catch (e) { return WALLET_START_CENTS; }
  }
  function saveWallet() {
    try { localStorage.setItem(WALLET_KEY, String(walletCents)); } catch (e) {}
  }
  function renderWallet() {
    var el = $('wallet-amount');
    if (el) el.textContent = money(walletCents) + ' DEMO';
    document.body.classList.toggle('is-broke', walletCents < PACKS[0].priceCents);
  }
  function resetWallet() {
    walletCents = WALLET_START_CENTS;
    saveWallet();
    renderWallet();
    play('playTick');
    showToast('<span class="tk">Demo credits</span> reset to ' + money(WALLET_START_CENTS));
    if (state === 'selected' && selectedIndex >= 0) showSelectedMini();
  }

  // ============================ KEYPAD ====================================
  function keypadLight(index) {
    var keys = document.querySelectorAll('.keypad .key');
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], code = k.getAttribute('data-key');
      k.classList.remove('is-lit');
      if (index >= 0 && (code === 'Z' || code === String(index + 1))) k.classList.add('is-lit');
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
    if (state === 'vending' || state === 'drop') return;
    flashKey(el);
    if (code === 'Z') { play('playTick'); return; }
    if (code === '1' || code === '2' || code === '3' || code === '4') {
      play('playTick');
      selectPack(parseInt(code, 10) - 1);
      return;
    }
    if (code === 'OK') { play('playTick'); if (selectedIndex >= 0 && state === 'selected') vend(); return; }
    if (code === 'CLR') { play('playTick'); clearSelection(); return; }
  }

  // ============================ SELECTION =================================
  function showSelectedMini() {
    var p = PACKS[selectedIndex];
    var afford = walletCents >= p.priceCents;
    setMini(p.code + ' · ' + p.name + ' · ' + money(p.priceCents),
      afford ? 'OK TO BUY · ' + p.desc : 'NOT ENOUGH DEMO CREDITS');
  }
  function selectPack(index) {
    if (index < 0 || index >= PACKS.length) return;
    if (state !== 'idle' && state !== 'selected') return;
    selectedIndex = index;
    state = 'selected';
    for (var i = 0; i < frontPacks.length; i++) {
      frontPacks[i].classList.toggle('is-selected', i === index);
    }
    for (var g = 0; g < legendRows.length; g++) {
      legendRows[g].classList.toggle('is-active', g === index);
    }
    keypadLight(index);
    stopIdleSub();
    showSelectedMini();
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
    var p = PACKS[selectedIndex];
    if (walletCents < p.priceCents) {
      play('playDeny');
      setMini('NOT ENOUGH DEMO CREDITS', 'RESET refills the demo wallet');
      setTimeout(function () { if (state === 'selected') showSelectedMini(); }, 1600);
      return;
    }
    walletCents -= p.priceCents;
    saveWallet();
    renderWallet();
    play('playCoin');

    state = 'vending';
    var i = selectedIndex;
    stopIdleSub();
    lockKeypad(true);
    // the vending-machine change line: what you paid and what came back
    setMini('VENDING...', 'PAID ' + money(p.priceCents) + ' · CHANGE ' + money(walletCents));
    play('playCoil');

    laneEls[i].classList.add('is-spinning');
    frontPacks[i].classList.add('is-tipping');

    setTimeout(function () { startDrop(i); }, COIL_MS);
  }

  function startDrop(i) {
    state = 'drop';
    laneEls[i].classList.remove('is-spinning');
    frontPacks[i].classList.remove('is-tipping');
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
    if (chutePack) chutePack.className = 'chute-pack ' + PACKS[i].klass;
    $('hatch').classList.add('is-lit', 'is-clickable');
    play('playChime');

    var machine = $('machine');
    machine.classList.add('is-shaking', 'is-delivering');
    setTimeout(function () { machine.classList.remove('is-shaking'); }, SHAKE_MS);

    setMini('COLLECT BELOW ▾', PACKS[i].name + ' PACK · CHANGE ' + money(walletCents));

    var flap = $('push-flap');
    flap.classList.add('is-ready');
    flap.setAttribute('tabindex', '0');
  }

  function claim() {
    if (state !== 'chute') return;
    state = 'claim';
    var flap = $('push-flap');
    flap.classList.remove('is-ready');
    flap.classList.add('is-open');
    flap.setAttribute('tabindex', '-1');
    play('playClack');

    $('hatch').classList.remove('is-lit', 'is-clickable');
    $('machine').classList.remove('is-delivering');

    setTimeout(function () {
      flap.classList.remove('is-open');
      openReveal(selectedIndex);
    }, FLAP_MS);
  }

  // ============================ DRAW ======================================
  function weightedTier(odds) {
    var total = 0, i;
    for (i = 0; i < TIERS.length; i++) total += odds[TIERS[i]];
    var r = Math.random() * total;
    // walk from MYTHICAL down so the small slices sit at the front of the line
    for (i = TIERS.length - 1; i >= 0; i--) {
      var w = odds[TIERS[i]];
      if (r < w) return TIERS[i];
      r -= w;
    }
    return 'common';
  }
  function pickFrom(pool, used) {
    var cand = [], i;
    for (i = 0; i < pool.length; i++) if (!used[pool[i].id]) cand.push(pool[i]);
    if (!cand.length) return null;
    return cand[Math.floor(Math.random() * cand.length)];
  }
  function drawCards(pack) {
    var chosen = [], used = {}, guard = 0;
    if (forcedTier) {
      var fp = pickFrom(rosterByTier(forcedTier), used);
      if (fp) { chosen.push(fp); used[fp.id] = true; }
      forcedTier = null;
    }
    while (chosen.length < CARDS_PER_PACK && guard < 120) {
      guard++;
      var tier = weightedTier(pack.odds);
      var pick = pickFrom(rosterByTier(tier), used);
      if (!pick) pick = pickFrom(ROSTER, used);
      if (!pick) break;
      used[pick.id] = true;
      chosen.push(pick);
    }
    // best pull flips last (drama ordering is rank-fixed, not value-derived)
    chosen.sort(function (a, b) { return TIER_RANK[a.tier] - TIER_RANK[b.tier]; });
    return chosen;
  }
  // preview draw: the headline card IS the asked tier; the two side cards come
  // from the tiers below it so the scene reads exactly like a real pull of that tier
  function drawPreview(tier) {
    var used = {}, chosen = [];
    var head = pickFrom(rosterByTier(tier), used);
    if (head) { used[head.id] = true; }
    var lowerRank = Math.max(0, TIER_RANK[tier] - 1);
    for (var k = 0; k < CARDS_PER_PACK - 1; k++) {
      var t = TIERS[Math.floor(Math.random() * (lowerRank + 1))];
      var pick = pickFrom(rosterByTier(t), used);
      if (!pick) pick = pickFrom(ROSTER, used);
      if (pick) { used[pick.id] = true; chosen.push(pick); }
    }
    chosen.sort(function (a, b) { return TIER_RANK[a.tier] - TIER_RANK[b.tier]; });
    if (head) chosen.push(head);
    return chosen;
  }

  // ============================ REVEAL ====================================
  function buildCard(f) {
    var el = document.createElement('div');
    el.className = 'card card-t-' + f.tier;
    var artHtml = f.art
      ? '<div class="card-art"><img src="' + f.art + '" alt="" draggable="false" /></div>'
      : '<div class="card-art card-art-crest tc-' + f.tier + '">' + crestSVG(f.kanji || '零', true) + '</div>';
    el.innerHTML =
      '<div class="card-inner">' +
        '<div class="card-face card-back">' +
          '<div class="card-back-mark">STANDOFF</div>' +
          crestSVG('零') +
          '<div class="card-back-mark">SEASON 00</div>' +
        '</div>' +
        '<div class="card-face card-front tier-' + f.tier + '">' +
          '<div class="card-aura" aria-hidden="true"></div>' +
          artHtml +
          '<div class="card-name">' + f.name + '</div>' +
          '<div class="card-tier tier-chip-' + f.tier + '">' + TIER_LABEL[f.tier] + '</div>' +
        '</div>' +
      '</div>';
    return el;
  }

  // shared reveal runner for real opens AND previews. The scene class is keyed to
  // the BEST tier in the pack: scene-common .. scene-mythical (red takeover).
  function runReveal(packIndex, cards, preview) {
    state = 'reveal';
    isPreview = !!preview;
    drawnCards = cards;
    var top = bestTier(cards);

    var overlay = $('reveal-overlay');
    var revealBox = overlay.querySelector('.reveal');
    var packClass = packIndex >= 0 ? PACKS[packIndex].reveal : 'reveal-z4';
    if (revealBox) revealBox.className = 'reveal ' + packClass;

    var pack = $('reveal-pack');
    pack.className = 'reveal-pack ' + (packIndex >= 0 ? PACKS[packIndex].klass : 'pack-z4');

    var tagEl = $('reveal-preview-tag');
    if (tagEl) tagEl.hidden = !isPreview;

    var cardsWrap = $('cards');
    cardsWrap.innerHTML = '';
    var cardEls = [];
    for (var c = 0; c < cards.length; c++) {
      var el = buildCard(cards[c]);
      cardsWrap.appendChild(el);
      cardEls.push(el);
    }
    var btn = $('claim-all');
    btn.hidden = true;
    btn.textContent = isPreview ? 'CLOSE PREVIEW' : 'ENLIST ALL';
    $('reveal-live').textContent = '';

    overlay.hidden = false;
    void pack.offsetWidth;

    setTimeout(function () { pack.classList.add('is-torn'); play('playTear'); }, PACK_TO_CENTER_MS);

    var cardsStart = PACK_TO_CENTER_MS + TEAR_MS;
    for (var k = 0; k < cardEls.length; k++) {
      (function (el, card, idx) {
        setTimeout(function () {
          if (state !== 'reveal') return;
          el.classList.add('is-in', 'is-flipped');
          if (card.tier === 'mythical') play('playMythic');
          else if (card.tier === 'legendary') play('playLegend');
          else play('playFlip');
        }, cardsStart + idx * REVEAL_STAGGER_MS);
      })(cardEls[k], cards[k], k);
    }

    var lastFlipStart = cardsStart + (cardEls.length - 1) * REVEAL_STAGGER_MS;
    setTimeout(function () {
      if (state !== 'reveal') return;
      // the tier-colored opening scene lands with the final (= best) flip
      if (revealBox) revealBox.classList.add('scene-' + top);
      var names = [];
      for (var n = 0; n < drawnCards.length; n++) names.push(drawnCards[n].name);
      $('reveal-live').textContent = (isPreview ? 'Preview: ' : 'You pulled: ') + names.join(', ');
      btn.hidden = false;
      try { btn.focus(); } catch (e) {}
    }, lastFlipStart + CARD_FLIP_MS);
  }

  function openReveal(i) {
    setMini('OPENING...', PACKS[i].name + ' PACK');
    runReveal(i, drawCards(PACKS[i]), false);
  }

  // tier demo button entry: straight to the reveal, nothing spent, nothing kept
  function openPreview(tier) {
    if (TIER_RANK[tier] === undefined) return;
    clearSelection();
    stopIdleSub();
    setMini('PREVIEW · ' + TIER_LABEL[tier], 'demo opening, nothing spent');
    play('playTick');
    runReveal(3, drawPreview(tier), true);
  }

  // ============================ BARRACKS (localStorage) ===================
  function loadBarracks() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function saveBarracks(c) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(c)); } catch (e) {}
  }
  function barracksTotal(c) {
    var n = 0, k;
    for (k in c) { if (c.hasOwnProperty(k)) n += c[k].count; }
    return n;
  }
  function updateBarracksBadge() {
    var badge = $('collection-count');
    if (badge) badge.textContent = String(barracksTotal(loadBarracks()));
  }

  function closeReveal() {
    if (state !== 'reveal') return;
    if (isPreview) {
      // preview: keep nothing, restore the idle machine
      $('reveal-overlay').hidden = true;
      isPreview = false;
      state = 'idle';
      setMini('SELECT A PACK');
      startIdleSub();
      return;
    }
    var coll = loadBarracks();
    for (var i = 0; i < drawnCards.length; i++) {
      var f = drawnCards[i];
      if (!coll[f.id]) coll[f.id] = { name: f.name, tier: f.tier, art: f.art || null, kanji: f.kanji || null, count: 0 };
      coll[f.id].count += 1;
    }
    saveBarracks(coll);
    updateBarracksBadge();
    play('playClaim');
    showToast('<span class="tk">Enlisted</span> to your barracks');

    $('reveal-overlay').hidden = true;
    finishVend();
  }

  function finishVend() {
    var i = selectedIndex;
    if (i >= 0 && frontPacks[i]) {
      frontPacks[i].classList.remove('is-hidden');
      frontPacks[i].classList.add('is-restock');
      (function (el) { setTimeout(function () { el.classList.remove('is-restock'); }, RESTOCK_MS); })(frontPacks[i]);
    }
    $('hatch').classList.remove('is-lit', 'is-clickable');
    $('machine').classList.remove('is-delivering');

    clearSelection();
    lockKeypad(false);
    stopIdleSub();
    setMini('ENLISTED', 'added to barracks', true);
    if (doneTimer) clearTimeout(doneTimer);
    doneTimer = setTimeout(function () { if (state === 'idle') { setMini('SELECT A PACK'); startIdleSub(); } }, DONE_HOLD_MS);
    state = 'idle';
  }

  // ============================ BARRACKS DRAWER ===========================
  function openDrawer() {
    var coll = loadBarracks();
    var list = $('drawer-list');
    var empty = $('drawer-empty');
    var ids = [];
    for (var k in coll) { if (coll.hasOwnProperty(k)) ids.push(k); }
    ids.sort(function (a, b) {
      var ta = TIER_RANK[coll[b].tier] - TIER_RANK[coll[a].tier];
      if (ta !== 0) return ta;
      return coll[a].name < coll[b].name ? -1 : 1;
    });
    if (!ids.length) {
      list.innerHTML = '';
      empty.hidden = false;
    } else {
      empty.hidden = true;
      var html = '';
      for (var i = 0; i < ids.length; i++) {
        var item = coll[ids[i]];
        var thumb = item.art
          ? '<img class="drawer-thumb tier-ring-' + item.tier + '" src="' + item.art + '" alt="" draggable="false" />'
          : '<span class="drawer-crest tc-' + item.tier + '">' + crestSVG(item.kanji || '零') + '</span>';
        html += '<div class="drawer-row">' +
          thumb +
          '<span class="drawer-row-name">' + item.name + '</span>' +
          '<span class="drawer-row-tier tier-chip-' + item.tier + '">' + TIER_LABEL[item.tier] + '</span>' +
          '<span class="drawer-row-count mono">x' + item.count + '</span>' +
          '</div>';
      }
      list.innerHTML = html;
    }
    $('drawer-overlay').hidden = false;
  }
  function closeDrawer() { $('drawer-overlay').hidden = true; }

  // ============================ PRIZES OVERLAY ============================
  function openPrizes() {
    $('prizes-overlay').hidden = false;
    play('playTick');
  }
  function closePrizes() { $('prizes-overlay').hidden = true; }

  // ============================ INFO MODAL ================================
  var infoLastFocus = null, infoTrap = null;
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
    walletCents = loadWallet();
    saveWallet();
    buildShelves();
    buildLegend();
    buildOddsTable();
    buildPrizes();
    buildDemoStrip();
    buildMarquee();
    renderWallet();
    updateBarracksBadge();
    initKeypad();
    initSound();

    on($('push-flap'), 'click', function () { if (state === 'chute') claim(); });
    on($('hatch'), 'click', function () { if (state === 'chute') claim(); });
    on($('claim-all'), 'click', closeReveal);
    on($('wallet-reset'), 'click', resetWallet);

    on($('collection-btn'), 'click', openDrawer);
    on($('drawer-close'), 'click', closeDrawer);
    on($('drawer-scrim'), 'click', closeDrawer);
    on($('reveal-scrim'), 'click', closeReveal);

    on($('prizes-btn'), 'click', openPrizes);
    on($('prizes-close'), 'click', closePrizes);
    on($('prizes-scrim'), 'click', closePrizes);

    on($('btn-info'), 'click', openInfo);
    on($('odds-link'), 'click', openInfo);
    on($('info-close'), 'click', closeInfo);
    on($('info-scrim'), 'click', closeInfo);

    on(document, 'keydown', function (e) {
      if (e.key === 'Escape' || e.keyCode === 27) {
        if (!$('info-overlay').hidden) closeInfo();
        else if (!$('prizes-overlay').hidden) closePrizes();
        else if (!$('reveal-overlay').hidden) closeReveal();
        else if (!$('drawer-overlay').hidden) closeDrawer();
      }
    });

    var unlock = function () { var a = A(); if (a) a.resume(); document.removeEventListener('pointerdown', unlock); };
    document.addEventListener('pointerdown', unlock);

    setMini('SELECT A PACK');
    startIdleSub();
  }

  // ---- dev/QA force hooks (force-state-hooks doctrine), gated on ?dev=1 ----
  if (/[?&]dev=1\b/.test((window.location && window.location.search) || '')) {
    window.__rzState = function () { return state; };
    window.__rz = {
      state: function () { return state; },
      setBalance: function (cents) { walletCents = Math.max(0, cents | 0); saveWallet(); renderWallet(); },
      select: function (idx) { selectPack(idx); },
      vend: function () { if (state === 'selected') vend(); },
      claim: function () { if (state === 'chute') claim(); },
      claimAll: function () { if (state === 'reveal') closeReveal(); },
      forceTier: function (t) { forcedTier = (TIER_RANK[t] !== undefined) ? t : null; },
      preview: function (t) { openPreview(t); },
      openInfo: openInfo,
      openPrizes: openPrizes
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
