/* WACKER MOLE — GREYBOX SHELL. Presentation only.
 *
 * This file owns nothing that decides money. It reads WackerRound and draws it.
 * Every outcome, every chance and every payout comes from the engine; if you
 * find a number computed in here, that is a bug.
 *
 * RG-C5: all timings are module constants. Nothing in the presentation scales
 * with the bank, the streak, the session or the stake — the bonk is the same
 * bonk at 0.96x and at 5000x. The only thing allowed to differ by outcome is
 * WHICH beat plays (clean vs fox), because that is a published property of the
 * whack the player chose.
 */

/* ── THE COMIC IMPACT BURST — window.WackerBurst ─────────────────────────────
 * Style guide section 07: the onomatopoeia burst, which that document calls the
 * single highest-value effect in the whole guide.
 *
 * ── THE LAW OF THE IMPACT ───────────────────────────────────────────────────
 * fire() TAKES A CELL AND A TIER, AND THERE IS NO THIRD ARGUMENT. The hammer
 * lands before the player learns anything, so a burst that differed by outcome
 * would hand the result to an attentive eye a third of a second early and the
 * fox reveal would be dead on arrival. TIER is fine and is the point — it is
 * printed on the crew member's plaque before the player commits, so it
 * describes the CHOICE ON OFFER, not the reward received. Outcome is not.
 *
 * This is the visual half of the rule js/audio.js already obeys for whack()
 * and js/game.js obeys for the fight cloud: everything the player can perceive
 * before the reveal must be identical across outcomes.
 *
 * It is enforced STRUCTURALLY, not by care, in four ways:
 *   1. THIS IS ITS OWN TOP-LEVEL IIFE, deliberately not a function inside the
 *      game's. A nested function would close over the game's scope, so `round`,
 *      `res` and the engine would all be one identifier away. From in here they
 *      are not in scope at all; there is nothing to reach for.
 *   2. The export is FROZEN, so nobody can ship
 *      `WackerBurst.fire = function (cell, tier, survived) {...}` in a hurry six
 *      months from now and have the call site keep working.
 *   3. fire() is arity 2 and its second argument is validated against the frozen
 *      WORDS table — an unknown tier is a silent no-op rather than a guess.
 *   4. It schedules its OWN contact delay. The call site is therefore a plain
 *      synchronous call that sits ABOVE the engine's resolve in whack(); if the
 *      wait lived at the call site instead, its callback would run after the
 *      outcome existed and a maintainer could pass it in without noticing.
 * If you find yourself wanting to pass something else in here, the thing you
 * actually want is a second effect that fires at the REVEAL.
 *
 * ── RG-C5 ───────────────────────────────────────────────────────────────────
 * Every duration, scale, offset and count below is a module-level constant.
 * Nothing is computed from the bank, the win, the stake, the streak or the
 * session: the burst on a 1.03x whack is the same burst as on a 24.00x whack
 * except for the tier's word, size and colour, all three of which were on
 * screen before the player committed. The ONE piece of state in this file is
 * `cursor`, the word-bank cursor, and it exists because the guide is right that
 * randomising repeats itself and reads as broken. It is deliberately a SINGLE
 * cursor shared by every tier rather than one per tier: a per-tier cursor would
 * quietly count that tier's hits, which is a combo counter wearing a disguise,
 * and Tim dropped the combo counter. Nothing about the word, the size or the
 * timing changes as it advances — the four words in a bank are four equal words.
 *
 * The only thing read from the live page is the CELL'S RENDERED WIDTH, so the
 * burst is the same fraction of a hole on a 172px desktop cell and a 99px phone
 * cell. That is a layout read, the same one .fly already makes; no game state
 * can arrive through it. */
(function (root) {
  'use strict';

  var doc = root.document;

  /* THE WORD BANK. SAFE, STEADY and WILD are the guide's own rows, verbatim —
   * WILD keeps its words because this game genuinely has a tier by that name.
   * The guide was written for a THREE-rung board on which WILD was the top; this
   * engine has five and MAD is the top, so BOLD is filled in between STEADY and
   * WILD and MAD is written hotter than anything the guide had a rung for.
   * CLIMB is SAFE's bank, and that is not laziness: the climb step is 27/25, the
   * identical ratio SAFE offers, so a climb pop really is a safe-sized step. It
   * is the same call js/audio.js made for POP_HZ.climb, for the same reason —
   * giving it a voice of its own would be inventing a difference the maths does
   * not have.
   * There is no MISS row and there cannot be one: a bust is not a miss, the
   * whack connects. */
  var WORDS = Object.freeze({
    safe:   Object.freeze(['BONK!', 'BOP!', 'TAP!', 'PLONK!']),
    steady: Object.freeze(['WHAM!', 'SMACK!', 'THWK!', 'KLONK!']),
    bold:   Object.freeze(['WHUMP!', 'CLONK!', 'SOCKO!', 'THWAK!']),
    wild:   Object.freeze(['KAPOW!', 'KRAKK!', 'BADOOM!', 'SWOOSH!']),
    mad:    Object.freeze(['KABLAM!', 'WHAMMO!', 'KRUNCH!', 'ZOWIE!']),
    climb:  Object.freeze(['BONK!', 'BOP!', 'TAP!', 'PLONK!']),
  });

  /* SCALE IS THE TIER TELL — "players feel the difference between a BONK and a
   * KAPOW before they've read either word", which is the pitched pop-up sound's
   * trick in the visual channel. The guide's ramp is 0.96 -> 1.12 -> 1.32 over
   * three rungs; five rungs keep BOTH of its endpoints and space the gap evenly,
   * so the ends still mean exactly what the guide says they mean. */
  var SIZE = Object.freeze({
    safe: 0.96, steady: 1.05, bold: 1.14, wild: 1.23, mad: 1.32, climb: 0.96,
  });

  /* 6, and 8 on the two rarest rungs — the guide gives 6/6/8 over its three, so
   * this keeps the shape of that ramp rather than the literal row names. */
  var LINES = Object.freeze({
    safe: 6, steady: 6, bold: 6, wild: 8, mad: 8, climb: 6,
  });

  /* SCREEN SHAKE: MAD ONLY, and this array is the whole switch — empty it and
   * the effect is gone. Style guide 05 allows it on the rarest tier alone ("if
   * everything shakes, nothing does") and js/audio.js already measured what
   * "rarest" costs on THIS engine: a beat contains WILD 47.8% of the time and
   * MAD 19.5% over 200,000 beats, so a shake on WILD would fire on half of all
   * beats and become wallpaper. One beat in five is an event. */
  var SHAKE_TIERS = Object.freeze(['mad']);

  /* 35% of --hit (220ms) — the frame @keyframes bonk squashes on. The squash,
   * the wooden thock (BONK_CONTACT_MS in game.js) and this all land on that one
   * frame on purpose: three channels, one impact. Move the keyframe and move all
   * three, or the beat splits into a stutter. */
  var IMPACT_AT_MS = 77;
  var BURST_MS = 640;         /* == --burst in styles.css; change one, change the other */
  var SHAKE_MS = 400;         /* == 2 x --shake, plus a frame of slack               */
  var STAR_FRAC = 0.86;       /* the star, as a fraction of the cell it is thrown off */

  /* Alternating +/- 5-8 degrees, cycled with the words. A perfectly level burst
   * looks like a UI toast, not a comic panel. */
  var TILT = Object.freeze([6, -7, 5, -8]);

  var cursor = 0;

  function build(cell, tier) {
    if (!cell || !cell.parentNode) return;              /* the board was redrawn under us */
    var w = cell.getBoundingClientRect().width;
    if (!w) return;

    /* ONE BURST PER WHACK — the guide's other hard limit. Nothing in the current
     * beat can produce two (the game is `busy` from the whack to the redeal), so
     * this is insurance against a future caller, not a live bug. */
    var stale = cell.querySelector('.burst');
    if (stale) stale.parentNode.removeChild(stale);

    var bank = WORDS[tier];
    var ix = cursor++;
    var px = Math.round(w * STAR_FRAC);

    var pow = doc.createElement('div');
    pow.className = 'burst tier-' + tier;
    /* decorative by definition: a screen reader announcing "KAPOW!" over the
     * cell's own aria-label would be noise on top of the only description of the
     * offer a non-sighted player gets */
    pow.setAttribute('aria-hidden', 'true');
    pow.style.setProperty('--bpx', px + 'px');
    pow.style.setProperty('--bsize', String(SIZE[tier]));
    pow.style.setProperty('--tilt', TILT[ix % TILT.length] + 'deg');
    /* quoted, because it is substituted into `content:` */
    pow.style.setProperty('--word', '"' + bank[ix % bank.length] + '"');

    var n = LINES[tier], lines = '';
    /* +12 degrees so no stroke fires along the horizontal, where it would read
     * as an underline rather than as force */
    for (var i = 0; i < n; i++) lines += '<i style="--a:' + ((360 / n) * i + 12) + 'deg"></i>';
    pow.innerHTML =
      '<div class="bbody"><div class="bink"></div><div class="bstar"></div><div class="bword"></div></div>' +
      '<div class="blines">' + lines + '</div>';
    cell.appendChild(pow);
    root.setTimeout(function () {
      if (pow.parentNode) pow.parentNode.removeChild(pow);
    }, BURST_MS);

    if (SHAKE_TIERS.indexOf(tier) === -1) return;
    var board = cell.parentNode;
    if (!board || !board.classList) return;
    board.classList.remove('quake');
    void board.offsetWidth;     /* force a reflow, or a second MAD in one round
                                 * never replays the keyframe */
    board.classList.add('quake');
    root.setTimeout(function () { board.classList.remove('quake'); }, SHAKE_MS);
  }

  var api = {
    /* THE IMPACT. A CELL AND A TIER. NO THIRD ARGUMENT, EVER — see THE LAW
     * above. Call it the moment the mallet is committed, from above the resolve;
     * it waits for the contact frame itself. */
    fire: function (cell, tier) {
      if (!doc || !cell) return;
      if (!WORDS.hasOwnProperty(tier)) return;   // an unknown tier is a wiring bug, and a guessed word would lie about the risk
      root.setTimeout(function () { build(cell, tier); }, IMPACT_AT_MS);
    },
    /* published so a gate can check the banks without re-reading this file */
    WORDS: WORDS,
    IMPACT_AT_MS: IMPACT_AT_MS,
  };

  root.WackerBurst = Object.freeze(api);

})(typeof window !== 'undefined' ? window : globalThis);

(function () {
  'use strict';

  var M = window.WackerMath, R = window.WackerRound;
  var A = window.WackerAudio;
  var B = window.WackerBurst;

  var POP_MS = 180;
  var DUCK_MS = 140;
  var HIT_MS = 120;
  var REVEAL_MS = 320;
  var CLEAN_MS = 420;   // the clean-whack beat — same length as the cloud

  /* 35% of --hit (220ms), i.e. the frame @keyframes bonk squashes on. Firing at
   * 0 would land the thock 77ms before the mallet visibly connects, which reads
   * as the sound belonging to the click rather than to the hit. It moved from 66
   * to 77 when the squash moved from 30% to 35% (style guide 05, scale(1.15,.82)
   * at 35%) — the number tracks the keyframe, so change them together, along
   * with IMPACT_AT_MS in the burst module above. */
  var BONK_CONTACT_MS = 77;

  /* ── THE DEAL STAGGER (style guide 05) ──────────────────────────────────────
   * "Stagger cards 60ms apart, left to right. Never all at once."
   *
   * BY THE OFFER'S ORDINAL IN THE DEAL, NEVER BY ITS HOLE INDEX. Holes are 0-8
   * and the dealer places offers freely, so indexing by hole would spread three
   * crew over as much as 480ms instead of 120ms — and would make the spread
   * depend on WHICH holes were drawn, i.e. a presentation timing that varies
   * with the RNG.
   *
   * The cap exists because THE CLIMB deals up to NINE offers at once, where a
   * flat 60ms step is 480ms from the first crew to the last. That is long enough
   * to matter twice: it is half a second of dead board, and it is half a second
   * during which a cell is a live button standing over an empty hole. The second
   * one is the defect class the mobile audit measured and fixed (a tap resolving
   * a whack the player never chose), so the step shrinks to keep the whole deal
   * inside 240ms — 3 offers stagger at the guide's 60ms, 9 at 30ms. Cells are
   * also held inert until their own crew is up; see @keyframes armcell.
   * --rise-delay in styles.css consumes this; change one, change the other. */
  var DEAL_STAGGER_MS = 60;
  var DEAL_SPREAD_MAX_MS = 240;

  /* ── THE FIGHT CLOUD ────────────────────────────────────────────────────────
   * The classic cartoon brawl puffball. It is not decoration: it is the COVER
   * for the swap. The crew member under it is replaced while the cloud is at
   * full opacity, so a swoob can become a fox without a morph.
   *
   * THE LAW OF THIS EFFECT: the cloud plays IDENTICALLY on a clean whack and on
   * a fox — same frames, same holds, same scales, same everything. The moment it
   * differs by outcome, an expert reads the result before the reveal and the
   * tension dies. Only what is UNDERNEATH may differ. The general form, which
   * binds any future effect in this game: everything the player can SEE before
   * the reveal must be identical across outcomes.
   * It is also why no cloud frame may contain a coloured limb: an orange paw in
   * the puff is a fox tell. Every paw in these plates is grey or cream.
   *
   * RG-C5: holds and scales are module constants. Nothing here scales with the
   * bank, the tier, the streak or the session. */
  var CLOUD_FRAMES = [
    { src: 'assets/cloud-0-impact.png', hold: 70,  scale: 0.55, alpha: 1 },
    { src: 'assets/cloud-1-boilA.png',  hold: 80,  scale: 1.00, alpha: 1 },
    { src: 'assets/cloud-2-boilB.png',  hold: 80,  scale: 1.14, alpha: 1 },
    { src: 'assets/cloud-3-boilC.png',  hold: 80,  scale: 1.06, alpha: 1 },
    { src: 'assets/cloud-4-clear.png',  hold: 110, scale: 1.34, alpha: 0 },
  ];
  var CLOUD_SWAP_FRAME = 2;   // the swap lands here, under full cover
  var CLOUD_TOTAL = CLOUD_FRAMES.reduce(function (a, f) { return a + f.hold; }, 0);

  /* Preload, or the first whack of a session stutters through the beat. */
  var cloudImgs = CLOUD_FRAMES.map(function (f) { var i = new Image(); i.src = f.src; return i; });

  /* ── THE CREW ───────────────────────────────────────────────────────────────
   * One plate per tier, plus the fox. SPECIES ENCODES TIER — that is allowed and
   * useful, it is how a player learns the risk ramp by sight. What species must
   * NEVER encode is the OUTCOME: nothing about the pop-up may hint that this one
   * is a fox, or the result is known before the commit and the game collapses.
   *
   * All six plates are normalised onto ONE camera by art/_normalize-plates.mjs:
   * the shared sweater band is scaled to the same width and every plate is
   * cropped by the SAME rectangle. That is a correctness property, not tidiness
   * — the fox REPLACES a crew member under the cloud, and a fox with a different
   * camera would pop visibly when the cloud clears. Re-run that script, never
   * hand-edit a plate, or the set silently drifts off one camera. */
  var PLATE = {
    safe:   'assets/crew-safe-rabbit.png',
    steady: 'assets/crew-steady-panda.png',
    bold:   'assets/crew-bold-blackfuzz.png',
    wild:   'assets/crew-wild-gecko.png',
    mad:    'assets/crew-mad-monster.png',
  };
  var PLATE_FOX = 'assets/crew-bust-fox.png';

  /* The fox in particular MUST be warm before the first bust: it is swapped in
   * mid-beat under a 420ms cloud, and a cold fetch there would show an empty
   * hole at the exact frame the reveal lands. */
  var crewImgs = Object.keys(PLATE).map(function (k) { var i = new Image(); i.src = PLATE[k]; return i; })
    .concat([(function () { var i = new Image(); i.src = PLATE_FOX; return i; })()]);
  var IDLE_MS = 25000;        // a beat left alone ducks by itself
  var IDLE_WARN_MS = 8000;    // the bar only appears in the last stretch
  var IDLE_LIMIT = 3;         // …and three of those pay the round out

  /* ── THE CLIMB'S PRESENTATION BEATS ─────────────────────────────────────────
   * RG-C5: every duration below is a module constant and the beats they drive
   * are the SAME beats whatever the number is. The reveal takes exactly
   * 10 x 30 = 300ms at 0.00x and at 5000.00x — the step COUNT is fixed, so a
   * bigger number counts in bigger steps rather than for longer — and the
   * nine-of-nine ceremony is the same 1600ms whatever it paid. Nothing here
   * reads the streak, the session, the stake or the size of the win.
   *
   * Deliberately NOT built, on Tim's RG-C5 call (2026-08-17, "drop both"): no
   * combo counter and no win-size-scaled CASHED!, even though the style guide
   * proposes both. */
  var CLIMB_REVEAL_STEPS = 10;    /* frames, incl. the one painted immediately */
  var CLIMB_REVEAL_STEP_MS = 30;  /* so the beat is (10-1) x 30 = 270ms, always */
  var CLIMB_CREST_MS = 1600;
  var SKIP_ARM_MS = 2600;     // how long STEP DOWN stays armed for a HUMAN tap

  /* The standing explainer under the board. Inside the climb the base-game
   * sentence is actively wrong — "three times and the round pays out" is true,
   * but the thing an idle expiry does FIRST in the climb is step you down, and
   * a player needs to know that costs nothing. (D2 lives here too: all nine
   * plaques in the climb are identical by construction, so say so once rather
   * than let a player hunt for a difference that provably is not there.) */
  var IDLE_NOTE_BASE = 'the % on each crew member is the chance that whack is clean · ' +
    'stand still and the crew duck by themselves — three times and the round pays out';
  var IDLE_NOTE_CLIMB = 'every hole in the climb is the same offer at the same odds — the only ' +
    'choice left is when to stop · stand still and you step down safely, it never costs you the bank';

  var STAKES = [50000n, 100000n, 250000n, 500000n, 1000000n, 2500000n, 5000000n];

  var el = function (id) { return document.getElementById(id); };
  var board = el('board'), bankEl = el('bank'), cashEl = el('cash'), beatEl = el('beat');
  var promptEl = el('prompt'), receiptEl = el('receipt'), stakeEl = el('stake');
  var seedEl = el('seed'), idleFill = el('idlefill'), collectHint = el('collecthint');
  var overlay = el('overlay'), overCard = el('overlaycard'), overTitle = el('overtitle'), overText = el('overtext');
  var meterWrap = el('meterwrap'), meterFill = el('meterfill'), meterHint = el('meterhint'), climbBtn = el('climbbtn');
  var meterGoal = el('metergoal'), idleNote = el('idlenote');
  var skipBtn = el('skip'), skipLabel = el('skiplabel'), skipHint = el('skiphint');

  var round = null;
  var stakeIdx = 4;
  var busy = false;
  var idleAt = 0, idleSkips = 0, idleTimer = null;

  /* climb presentation state — none of it may be read by anything that decides
   * money, and none of it lives on the round (the ENGINE's `inBonus` is a
   * truthful record that the round was in the climb when it ended, and stays
   * set after every exit on purpose; these are the DISPLAY's own flags) */
  var wasClimbing = false;    // for the hidden -> shown transition, i.e. THE REVEAL
  var revealTimer = null;
  var cresting = false;       // the nine-of-nine ceremony is on screen
  var skipArmed = false, skipArmTimer = null;

  /* ── drawing ──────────────────────────────────────────────────────────── */

  /* Species normally encodes TIER — it is how a player learns the risk ramp by
   * sight. In the climb every offer is the same tier, so species carries no
   * information there and is free to be decorative: the whole cast turns out,
   * cycled by hole so the board reads as a crowd rather than nine clones.
   * It still never encodes the OUTCOME, which is the only rule that matters. */
  var CLIMB_CAST = ['safe', 'steady', 'bold', 'wild', 'mad'];

  function crewMarkup(offer) {
    var plate = offer.bonus
      ? PLATE[CLIMB_CAST[offer.hole % CLIMB_CAST.length]]
      : PLATE[offer.tier];
    return '<div class="crew tier-' + (offer.bonus ? 'climb' : offer.tier) + '">' +
             '<img class="plush" src="' + plate + '" alt="" draggable="false">' +
           '</div>';
  }

  /* The offer readout is a SIBLING of .crew, not a child, and it is written
   * after .lip so it paints last.
   * This is not a style preference. `.crew` carries a z-index and is animated
   * with a transform, so it is its own stacking context: every z-index inside it
   * collapses into .crew's own, and the hole's rim — a later sibling — paints
   * over ALL of it however high the inner z-index is set. Raising the readout's
   * z-index cannot work across that boundary. Ordering the DOM can, and needs no
   * z-index at all. Keep this element outside .crew. */
  function plaqueMarkup(offer) {
    /* In the climb the TARGET is concealed — printing it would hand back the
     * running total the feature exists to hide. The CHANCE is still printed,
     * and it can be: the climb step is a fixed ratio, so every pop reads the
     * same ~92.6% whatever the hidden bank is, and therefore leaks nothing. */
    var head = offer.bonus ? '?.??x' : M.formatX(offer.target);
    return '<div class="plaque tier-' + offer.tier + '">' +
             '<span class="mult">' + head + '</span>' +
             '<span class="offerline"><b class="tiername">' + offer.label + '</b> · ' +
               '<span class="chance">' + M.formatPct(offer.chanceNum, offer.chanceDen) + '</span>' +
               '<span class="cleanword"> clean</span></span>' +
           '</div>';
  }

  function draw() {
    board.innerHTML = '';
    /* The step is derived from how many crew are actually coming up, so the deal
     * always finishes inside DEAL_SPREAD_MAX_MS. Both inputs are constants and a
     * count of offers on the board — a published property of the beat, the same
     * three every base beat and the same nine every climb beat. Nothing here can
     * see the bank, the win, the stake or the streak. */
    var dealt = round ? round.offers.length : 0;
    var step = dealt > 1
      ? Math.min(DEAL_STAGGER_MS, Math.round(DEAL_SPREAD_MAX_MS / (dealt - 1)))
      : 0;
    var ord = 0;
    for (var h = 0; h < (round ? round.holes : R.DEFAULT_HOLES); h++) {
      var offer = round ? round.offerAt(h) : null;
      var cell = document.createElement(offer ? 'button' : 'div');
      /* THE TIER IS ON THE CELL, not only on the crew and the plaque, so that
       * .pit and .lip can read --fur for the rim light. It is written once, at
       * the deal, and never changes for the life of the cell — the `.fox` class
       * that repaints --fur red is put on .crew and .plaque, which are inside
       * this element and cannot reach back out to it. Keep it that way: a rim
       * that turned fox-red under the fight cloud would announce the outcome
       * from under the cover, in a channel _qa-outcomeleak.mjs cannot see. */
      cell.className = 'hole ' + (offer ? 'live tier-' + offer.tier : 'empty');
      /* pit (the opening, behind) → crew → lip (the front rim, in front).
       * The lip belongs to the CELL and not to the crew, which is the whole
       * point: the crew's rise/duck animations translate it, and a rim that
       * travelled with the character would defeat the illusion it exists to
       * create. Because the lip is a sibling that paints later, a crew member
       * genuinely disappears BEHIND the front of its hole. */
      cell.innerHTML = '<div class="pit"></div>' + (offer ? crewMarkup(offer) : '') +
                       '<div class="lip"></div>' + (offer ? plaqueMarkup(offer) : '');
      if (offer) {
        /* THE LABEL MUST CONCEAL EXACTLY WHAT THE PLAQUE CONCEALS.
         * This read `offer.target` unconditionally while `plaqueMarkup()` above
         * prints `?.??x` in the climb — so a screen-reader player was handed
         * "whack the CLIMB crew for 2.80x" and could reconstruct the running
         * total the whole feature exists to hide, pop by pop. Not a money
         * defect (under the martingale every stopping rule pays the same, so
         * knowing the target buys no edge) but the accessible and the visual
         * representation have to carry the SAME information, or the feature
         * simply does not exist for part of the audience.
         * The CHANCE is still announced, for the same reason it is still
         * printed: the climb step is a fixed ratio, so every pop reads ~92.6%
         * whatever the hidden bank is, and therefore leaks nothing. */
        cell.setAttribute('aria-label', offer.bonus
          ? 'whack the ' + offer.label + ' crew, target hidden while you climb, ' +
            M.formatPct(offer.chanceNum, offer.chanceDen) + ' clean'
          : 'whack the ' + offer.label + ' crew for ' + M.formatX(offer.target) +
            ', ' + M.formatPct(offer.chanceNum, offer.chanceDen) + ' clean');
        cell.dataset.hole = String(h);
        cell.addEventListener('click', onWhack);
        /* THE STAGGER, and the cue that rides with it. The delay goes on the
         * CELL so it inherits to .crew, .plaque, .pit and .lip at once — one
         * property write per offer, and the sign lag and the rim lag are
         * expressed in styles.css as offsets from it, so all four stay in step
         * by construction rather than by four numbers agreeing.
         *
         * THE IIFE IS NOT DECORATION. This loop declares `offer` with `var`, so
         * it is one binding shared by all nine iterations: a setTimeout closing
         * over it directly would find the LAST offer by the time it ran, and
         * every crew would announce whatever tier came up in hole 8. */
        cell.style.setProperty('--rise-delay', (ord * step) + 'ms');
        (function (tier, delay) {
          window.setTimeout(function () { A.popUp(tier); A.rare(tier); }, delay);
        })(offer.tier, ord * step);
        ord++;
      }
      board.appendChild(cell);
    }
    syncMeters();
  }

  /* THE REVEAL. The climb's whole promise is "stop and it is revealed", and for
   * three exits out of three the panel never performed it: the rail sat on
   * `?.??x` and "hidden while you climb" for ever, on a collect, on a fox and on
   * the cap.
   *
   * The cause was two variables of the same name in this one file. syncClimb()
   * computes `climbing = live && round.inBonus`, where `live` requires
   * status === 'live'; this function computed `climbing = !!round && round.inBonus`
   * with NO status guard. The engine is right and is not the bug: round.js never
   * clears `inBonus` on any exit, deliberately, because it is a truthful record
   * that the round was in the climb when it ended. The DISPLAY has to ask the
   * other question — "am I climbing RIGHT NOW" — and it now does.
   *
   * A number this game spent nine pops hiding must never come back silently, so
   * the transition also fires a fixed-duration count-up (see revealBank). */
  function revealBank(target) {
    if (revealTimer) { window.clearInterval(revealTimer); revealTimer = null; }
    bankEl.classList.remove('revealing');
    void bankEl.offsetWidth;          /* force a reflow, or a second reveal in
                                       * one session never replays the keyframe */
    bankEl.classList.add('revealing');
    /* THE COUNT-UP STARTS AT THE FIRST STEP, NEVER AT ZERO. In this game 0.00x
     * is not "nothing yet", it is BUSTED — so a reveal that opens on 0.00x and
     * climbs would tell a player who just stepped down safely, for one frame,
     * that the fox had them. (Caught by the driver: it read the rail the instant
     * it stopped saying ?.??x and got "0.00x" on a 4.80x step-down.) On a real
     * bust the target IS zero, so every frame reads 0.00x and that is correct. */
    var i = 1;
    bankEl.textContent = M.formatX(target / BigInt(CLIMB_REVEAL_STEPS));
    revealTimer = window.setInterval(function () {
      i++;
      var last = i >= CLIMB_REVEAL_STEPS;
      /* integer all the way: the ladder is cmul BigInt and the last step is the
       * target ITSELF, never a rounded approach to it */
      bankEl.textContent = M.formatX(last ? target : target * BigInt(i) / BigInt(CLIMB_REVEAL_STEPS));
      if (last) { window.clearInterval(revealTimer); revealTimer = null; bankEl.classList.remove('revealing'); }
    }, CLIMB_REVEAL_STEP_MS);
  }
  function stopReveal() {
    if (revealTimer) { window.clearInterval(revealTimer); revealTimer = null; }
    bankEl.classList.remove('revealing');
  }

  function syncMeters() {
    var bank = round ? round.bank : M.START_CMUL;
    var stake = round ? round.stakeUnits : STAKES[stakeIdx];
    var live = !!round && round.status === 'live';
    var climbing = live && round.inBonus;

    /* the hidden -> shown edge, whichever of the three exits caused it */
    if (wasClimbing && !climbing) revealBank(bank);
    wasClimbing = climbing;

    /* THE BLIND CLIMB: the running total is concealed, the odds never are.
     * Hiding it is provably free — under a martingale every stopping rule
     * returns the same EV, so a player who cannot see their bank does exactly
     * as well as one who can. Each crew still prints its own chance, and the
     * receipt reveals every step afterwards. */
    bankEl.classList.toggle('hidden', climbing);
    /* while the count-up owns the readout, leave it alone — writing the final
     * value here would flash the answer and then rewind it */
    if (!revealTimer) bankEl.textContent = climbing ? '?.??x' : M.formatX(bank);
    cashEl.textContent = climbing
      ? 'hidden while you climb — COLLECT or STEP DOWN reveals it'
      : 'worth ' + M.formatUnits(M.settleUnits(stake, bank));
    collectHint.textContent = climbing ? 'reveal it and cash out' : 'take ' + M.formatX(bank);

    /* C1 — SKIP IS NOT "SKIP" INSIDE THE CLIMB, IT IS STEP DOWN.
     * The mechanic is correct and does not change: a step down keeps the bank
     * untouched (bankBefore == bankAfter on the receipt), it costs exactly zero
     * EV under the martingale, and it is what gives the idle rule something safe
     * to do — standing still must never be a way to lose. The LABEL was the
     * defect. `SKIP · free · nobody gets hit` is true of the base game and a lie
     * about the climb: one tap ends the feature, and a fresh player took it
     * because the button promised nothing was lost. */
    skipLabel.textContent = climbing ? (skipArmed ? 'STEP DOWN?' : 'STEP DOWN') : 'SKIP';
    skipHint.textContent = climbing
      ? (skipArmed ? 'tap again to leave the climb' : 'leave the climb · keep your bank')
      : 'free · nobody gets hit';
    skipBtn.classList.toggle('stepdown', climbing);
    skipBtn.classList.toggle('stepdownarm', climbing && skipArmed);
    idleNote.textContent = climbing ? IDLE_NOTE_CLIMB : IDLE_NOTE_BASE;

    syncClimb();
    beatEl.textContent = round ? round.beat : 0;
    stakeEl.textContent = M.formatUnits(STAKES[stakeIdx]);
    skipBtn.disabled = !live;
    el('collect').disabled = !live;
    el('stakeup').disabled = !!round && round.status === 'live';
    el('stakedown').disabled = !!round && round.status === 'live';
    receiptEl.textContent = round ? round.receipt() : 'drop a stake to start.';
    receiptEl.scrollTop = receiptEl.scrollHeight;
  }

  /* The meter is a VIEW OF THE BANK. It is deliberately not a streak counter:
   * a streak is farmable (always-SAFE reaches ten clean whacks 48.24% of the
   * time, always-BOLD 0.10%), whereas P(reach a bank of X) is START/X for every
   * policy, so this bar fills at 48% no matter how anyone plays. */
  function syncClimb() {
    if (!meterWrap) return;
    var live = !!round && round.status === 'live';
    var ready = live && round.bonusAvailable();
    var climbing = live && round.inBonus;
    var popped = round ? M.BONUS_POPS - round.bonusPopsLeft : 0;
    var onTheClimb = climbing || cresting;

    /* C4 — INSIDE THE CLIMB THE BAR STOPS BEING A VIEW OF THE BANK.
     * It cannot be one: the bank is hidden, which is the whole feature. It was
     * therefore pinned at 100% from the first pop to the ninth and read exactly
     * the same at 0-of-9 as at 8-of-9. It becomes the pop counter instead — one
     * of the nine segments per clean pop, which is the only progress there is
     * left to show. Outside the climb it is the bank again, unchanged. */
    meterFill.style.width =
      (100 * (onTheClimb ? popped / M.BONUS_POPS : (round ? round.meterFrac() : 0))).toFixed(1) + '%';
    meterWrap.classList.toggle('ready', ready);
    meterWrap.classList.toggle('climbing', climbing);
    /* 2.00x is the UNLOCK threshold, so inside the climb the goal chip is
     * showing a number that has already happened. Swap it for the count that is
     * actually running out. */
    meterGoal.textContent = onTheClimb ? popped + '/' + M.BONUS_POPS : M.formatX(M.BONUS_AT_CMUL);

    /* THE COPY IS THE FEATURE. A bonus that hides your total is unusual enough
     * that nobody will infer it — every state has to say, in plain words, what
     * is at stake, what can be won, and that stopping is always allowed.
     * Numbers are real, not illustrative: the ceiling is computed from the
     * actual bank that is about to go back on the table.
     *
     * VOCABULARY (D1): the feature's own word is HIDDEN, everywhere. "blind"
     * appeared in exactly one state — the pre-unlock hint — and cold readers
     * guessed it meant "can't see the multipliers" / "can't choose" / "must hit
     * blindly" before they guessed "can't see the total". One word, one meaning. */
    if (cresting) {
      /* C2 — surviving all nine used to be indistinguishable from a routine
       * whack: same prompt words, same everything, and a grey "the climb is
       * spent" as the only marker. It gets its own beat now. */
      meterHint.textContent = 'NINE OF NINE — the climb is done';
      climbBtn.hidden = true;
    } else if (climbing) {
      var leftN = round.bonusPopsLeft;
      /* the countdown is what is LEFT, not what is done, and the last pop says
       * so out loud — nothing ever warned the player that nine was the end */
      meterHint.textContent = leftN <= 1
        ? 'LAST POP — then the climb ends by itself'
        : leftN + ' POPS LEFT · stop any time and keep it';
      climbBtn.hidden = true;
    } else if (ready) {
      /* B3 — this said the single word "unlocked" at the exact moment the only
       * real decision in the game gets made. */
      meterHint.textContent = M.formatX(M.BONUS_AT_CMUL) + ' reached — your bank can go back on the table';
      /* B1 — THE CONTROL HAS TO SAY THE MONEY IS AT RISK.
       * It used to read `RIDE 2.24x` / `nine blind pops → up to 4.42x · stop any
       * time`: a verb, a money number and a ceiling, with no "risk", "lose" or
       * "at risk" anywhere on it — in the same mint green as COLLECT and as the
       * win card. A fresh player's expectation before pressing was "I keep my
       * 2.24x and get nine free extra pops." All three facts are on it now: the
       * bank goes back on the table, a fox takes it, and the number that goes. */
      climbBtn.innerHTML =
        'RISK ' + M.formatX(round.bank) + ' FOR NINE MORE POPS' +
        '<span class="climbrisk">your bank goes back on the table — a fox takes all ' +
          M.formatX(round.bank) + '</span>' +
        '<span class="climbsub">stop any time and keep what you have · up to ' +
          M.formatX(round.bonusCeilingFrom(round.bank)) + '</span>';
      /* …but only once the beat it arrived on has finished playing. The button
       * used to appear at HIT_MS (120ms), while `busy` stayed true through the
       * clean beat and the duck for another ~560ms — so the first tap on the
       * most important control in the game hit a live-looking button and did
       * nothing at all. Found by the driver, not by reading: it clicked the
       * button the frame it appeared and the round carried on as if it had not.
       * The HINT still flips the moment the unlock is true; only the control
       * waits until it can honour a press. */
      climbBtn.hidden = busy;
    } else if (round && round.bonusUsed) {
      meterHint.textContent = 'the climb is spent for this round';
      climbBtn.hidden = true;
    } else {
      meterHint.textContent = 'fill to ' + M.formatX(M.BONUS_AT_CMUL) + ' → nine more pops, your total hidden';
      climbBtn.hidden = true;
    }
  }

  /* THE NINE-OF-NINE CEREMONY (C2). A fixed-duration beat, identical whatever
   * the climb paid — RG-C5: CLIMB_CREST_MS is a module constant and nothing
   * about this scales with the number that just came out from under the cover. */
  function crest() {
    cresting = true;
    meterWrap.classList.add('crested');
    window.setTimeout(function () {
      cresting = false;
      meterWrap.classList.remove('crested');
      syncClimb();
    }, CLIMB_CREST_MS);
  }

  /* ── actions ──────────────────────────────────────────────────────────── */

  function onWhack(ev) {
    if (busy || !round || round.status !== 'live') return;
    whack(Number(ev.currentTarget.dataset.hole));
  }

  /* Runs the cloud over one cell. `onSwap` fires while the cloud fully covers
   * the crew — that is the only moment the thing underneath may change. */
  function playCloud(cell, onSwap, onDone) {
    var puff = document.createElement('img');
    puff.className = 'cloud';
    /* mounted on the CREW, not the cell — see the .cloud rule in styles.css */
    (cell.querySelector('.crew') || cell).appendChild(puff);
    var t = 0;
    CLOUD_FRAMES.forEach(function (f, i) {
      window.setTimeout(function () {
        puff.src = f.src;
        puff.style.transform = 'translate(-50%, -50%) scale(' + f.scale + ')';
        puff.style.opacity = f.alpha;
        if (i === CLOUD_SWAP_FRAME && onSwap) onSwap();
      }, t);
      t += f.hold;
    });
    window.setTimeout(function () {
      if (puff.parentNode) puff.parentNode.removeChild(puff);
      if (onDone) onDone();
    }, CLOUD_TOTAL);
  }

  /* THE CLEAN BEAT — what a whack that PAYS looks like.
   *
   * Tim, 2026-08-17: "why does every hit have the same effect, the fight cloud
   * is only when it's a fox." He was right, and the deeper problem was that a
   * clean whack had no beat of its own AT ALL — it played the same cloud and
   * then silently redealt, so every outcome looked identical.
   *
   * The cloud is now the BUST animation. A clean whack gets this instead: the
   * crew member pops, and the multiplier flies off their plaque into the bank,
   * which is also the clearest possible statement of where the money went.
   *
   * RG-C5: every timing here is a module constant and the beat is IDENTICAL for
   * a 1.03x and a 24.00x — nothing about it scales with the win, the bank, the
   * streak or the stake. Only WHICH beat plays differs, and that is a published
   * property of the whack the player chose. */
  function playClean(cell, onDone) {
    cell.classList.add('clean');
    var plaque = cell.querySelector('.plaque');
    var bank = bankEl;
    if (plaque && bank) {
      var from = plaque.getBoundingClientRect();
      var to = bank.getBoundingClientRect();
      var fly = document.createElement('div');
      fly.className = 'fly';
      /* concealed in the climb, for the same reason the plaque is */
      fly.textContent = round.inBonus ? '+?' : M.formatX(round.bank);
      fly.style.left = (from.left + from.width / 2) + 'px';
      fly.style.top = (from.top + from.height / 2) + 'px';
      document.body.appendChild(fly);
      /* next frame, or the transition has no start value to move from */
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          /* the -50%/-50% centring has to be REPEATED here: setting transform
           * replaces the whole value, so dropping it would snap the token by
           * half its own size before it started travelling */
          fly.style.transform = 'translate(-50%, -50%) translate(' +
            (to.left + to.width / 2 - (from.left + from.width / 2)) + 'px,' +
            (to.top + to.height / 2 - (from.top + from.height / 2)) + 'px) scale(.7)';
          fly.style.opacity = '0';
        });
      });
      window.setTimeout(function () { if (fly.parentNode) fly.parentNode.removeChild(fly); }, CLEAN_MS);
    }
    window.setTimeout(function () { if (onDone) onDone(); }, CLEAN_MS);
  }

  /* "one pop" reads; "1 pops" does not. */
  function popsWord(n) { return n === 1 ? 'one pop' : n + ' pops'; }

  function whack(hole) {
    if (busy || !round || round.status !== 'live' || !round.offerAt(hole)) return;
    busy = true;
    disarmSkip();
    var cell = board.children[hole];
    /* THE TIER OF THE THING BEING HIT, read while the offer still exists. It is
     * a PUBLISHED property of the choice — it is printed on the plaque, in the
     * cell's aria-label and in the crew member's species, all before the player
     * commits — which is exactly why the impact is allowed to vary with it. */
    var tier = round.offerAt(hole).tier;
    cell.classList.add('bonked');

    /* ── THE IMPACT BEAT ────────────────────────────────────────────────────
     * BOTH OF THESE FIRE ABOVE THE RESOLVE, ON PURPOSE AND STRUCTURALLY.
     * The mallet lands before the player learns anything, so nothing in this
     * beat may know the outcome — and neither of these two lines is in a
     * position to, whatever a future maintainer does:
     *   · A.whack() is arity 0 and frozen (js/audio.js, THE LAW OF THE IMPACT
     *     SOUND). There is no parameter to widen.
     *   · B.fire() is arity 2, frozen, and lives in its own top-level IIFE with
     *     no line of sight to `round` or `res`. It also owns its own contact
     *     delay, which is why this call is synchronous and sits here rather than
     *     inside a callback that would run after the outcome existed.
     * `res` does not even hold a value on this line. Keep it that way: move
     * either call below the resolve and the burst becomes able to differ by
     * outcome, which is the one thing that would kill the fox reveal. */
    B.fire(cell, tier);
    window.setTimeout(function () { A.whack(); }, BONK_CONTACT_MS);

    /* read BEFORE the engine resolves: the only way inBonus can go false across
     * a surviving whack is the ninth pop running the climb out (round.js drops
     * it in whack() when bonusPopsLeft hits zero), which is the beat C2 exists
     * for. A cap hit force-collects instead, so the status guard below keeps the
     * ceremony off a round that is already showing its win card. */
    var wasInBonus = round.inBonus;
    var res = round.whack(hole);

    /* A CLEAN whack never plays the cloud. The cloud exists to cover the swap,
     * and on a clean whack there is nothing to swap — the crew member stays who
     * they were. Nothing leaks by showing it only on a bust either: the whack is
     * already resolved by the line above, before a single frame is drawn, so the
     * player has committed long before any animation starts. */
    if (res.survived) {
      window.setTimeout(function () {
        var crested = wasInBonus && !round.inBonus && round.status === 'live';
        if (crested) crest();      /* before syncMeters, so the meter draws it */
        syncMeters();
        /* D2 — all nine plaques in the climb are identical BY CONSTRUCTION (one
         * tier, one ratio, therefore one target and one chance), so a player who
         * goes hunting for a difference is hunting for something that provably
         * is not there. Say it, every beat, rather than let them look. */
        promptEl.textContent = crested
          ? 'NINE OF NINE. the climb is done — your total is back on show.'
          : round.inBonus
            ? 'clean — ' + popsWord(round.bonusPopsLeft) + ' to go. every hole is the same offer, so pick any.'
            : 'clean. bank is ' + M.formatX(round.bank) + '.';
        playClean(cell, duckThenDraw);
      }, HIT_MS);
      return;
    }

    window.setTimeout(function () {
      playCloud(cell,
        function () {
          /* under full cover — swap ONLY the thing the cloud is actually hiding.
           *
           * THE SWAP. The whole reason the fight cloud exists: the crew member's
           * plate is exchanged for the fox's while the cloud is at full opacity,
           * so a swoob becomes a fox with no morph to generate. Both plates come
           * off one camera, so nothing shifts when the cloud clears.
           *
           * The offer PLAQUE is deliberately NOT touched here. It is a sibling
           * of .crew painted above it, so it is not under the cloud — flipping
           * its text to FOX at this moment printed the outcome in words while
           * the cloud was still playing, roughly 270ms before the reveal. Only
           * what is genuinely underneath the cover may change under the cover. */
          var crew = cell.querySelector('.crew');
          if (crew) crew.classList.add('fox');
          var plush = cell.querySelector('.plush');
          if (plush) plush.src = PLATE_FOX;
        },
        function () {
          /* only a bust ever reaches here, so there is no clean branch.
           * The plaque turns over exactly WHEN THE CLOUD CLEARS, in the same
           * frame the fox becomes visible — never before it.
           *
           * THE RAIL IS SYNCED HERE TOO, and that is the point: this call used
           * to sit in the swap callback above, where it dropped the bank
           * readout to 0.00x — and, in the climb, fired the reveal of a total
           * the feature had spent nine pops hiding — a full ~190ms before the
           * fox was visible. Same defect class as the plaque flipping to FOX
           * early: only what is genuinely UNDERNEATH the cover may change under
           * the cover, and the rail is not under it. */
          /* THE STING FIRES AT THE REVEAL, NEVER AT THE IMPACT. It is the one
           * cue in the game that is allowed to know the outcome, and it may
           * only because this callback runs on the frame the cloud CLEARS —
           * the same frame the fox becomes visible. Moved a single step earlier,
           * into the swap callback, it would announce the bust from under the
           * cover in a channel no gate here can see (the outcome-leak gate is a
           * text digest, and sound is not text). */
          A.bust();
          syncMeters();
          var plaque = cell.querySelector('.plaque');
          if (plaque) plaque.classList.add('fox');
          var sweater = cell.querySelector('.mult');
          if (sweater) sweater.textContent = 'FOX';
          /* the whole sub-line is replaced, not just the chance: the tier label
           * sits on it too, and "SAFE · it was never a swoob" is nonsense */
          var sub = cell.querySelector('.offerline');
          if (sub) sub.textContent = 'it was never a swoob';
          window.setTimeout(function () { finish(false); }, REVEAL_MS);
        });
    }, HIT_MS);
  }

  function duckThenDraw() {
    for (var i = 0; i < board.children.length; i++) {
      /* drop `clean` first: `.hole.clean .crew` and `.hole.ducking .crew` have
       * the same specificity and clean is written later, so leaving it on would
       * win the cascade and the crew would never play its duck */
      board.children[i].classList.remove('clean');
      board.children[i].classList.add('ducking');
    }
    window.setTimeout(function () {
      busy = false;
      if (round.status !== 'live') { finish(true); return; }
      draw();
      armIdle();
    }, DUCK_MS);
  }

  /* THE PROGRAMMATIC PATH. tickIdle() calls this directly with auto=true and it
   * must stay reachable with nothing in the way — the published law is that
   * standing still can never be a way to lose, and a confirm dialog on this
   * function is the obvious way to break it by accident. The human tap goes
   * through onSkipPressed() instead; this one is never gated. */
  function skip(auto) {
    if (busy || !round || round.status !== 'live') return;
    busy = true;
    disarmSkip();
    var leaving = round.inBonus;
    promptEl.textContent = leaving
      ? (auto ? 'nobody moved, so you stepped down out of the climb — your bank is safe and back on show.'
              : 'you stepped down out of the climb — your bank is safe and back on show.')
      : (auto ? 'nobody was hit — the crew ducked by themselves.' : 'skipped. next crew coming up.');
    round.skip();
    /* Here and NOT in duckThenDraw(), which also runs after a clean whack — a
     * pfft on the beat where the money was just won is the wrong sound entirely.
     * This one call covers both the manual skip and the idle auto-duck, because
     * standing still and choosing to pass are the same move as far as the crew
     * is concerned, and the cue is the same either way. */
    A.duck();
    duckThenDraw();
  }

  /* THE HUMAN TAP, and the ONLY thing that is gated (C1).
   *
   * Inside the climb one tap of a button reading "free · nobody gets hit" ended
   * the feature, so the first human tap now arms and the second one leaves. It
   * lives HERE and not in skip() by construction: tickIdle() calls skip(true)
   * directly, so an idle round still ducks by itself and still force-collects on
   * the third expiry with this code nowhere in its path. Arming also never
   * touches idleAt, so an ARMED round is on exactly the same idle clock as an
   * unarmed one — a player who taps once and walks away is stepped down and paid
   * out on schedule, not stranded on a live stake.
   *
   * Outside the climb there is no confirm at all: a skip really is free there,
   * and friction on the base loop would be a defect, not a fix. */
  function onSkipPressed() {
    if (busy || !round || round.status !== 'live') return;
    if (!round.inBonus) { skip(false); return; }
    if (skipArmed) { skip(false); return; }
    skipArmed = true;
    if (skipArmTimer) window.clearTimeout(skipArmTimer);
    skipArmTimer = window.setTimeout(function () {
      skipArmed = false; skipArmTimer = null; syncMeters();
    }, SKIP_ARM_MS);
    syncMeters();
  }
  function disarmSkip() {
    skipArmed = false;
    if (skipArmTimer) { window.clearTimeout(skipArmTimer); skipArmTimer = null; }
  }

  function collect() {
    if (busy || !round || round.status !== 'live') return;
    round.collect();
    finish(true);
  }

  /* C3 — WHAT THE CLIMB WAS WORTH. The reveal card said "2.80x / collected 2.80
   * from a 1.00 stake" and never mentioned the 2.24x that went back on the
   * table, so the feature was never shown to have been worth anything. The entry
   * is on the round; the exit is the bonus-end / bonus-leave row, or the live
   * bank if the player collected from inside the climb and so never wrote one. */
  function climbSpan() {
    if (!round || !round.bonusUsed) return null;
    var exit = round.bank;
    for (var i = round.history.length - 1; i >= 0; i--) {
      var h = round.history[i];
      if (h.action === 'bonus-end' || h.action === 'bonus-leave') { exit = h.bankAfter; break; }
    }
    return { entry: round.bonusEntryBank, exit: exit };
  }

  function finish(won) {
    busy = true;
    disarmIdle();
    disarmSkip();
    /* The round is over, so the board must stop offering itself. Without this
     * the dead cells stay focusable buttons still announcing "whack the WILD
     * crew" to a screen reader, and still lifting on hover — inert in the
     * engine, live to everything else. */
    for (var i = 0; i < board.children.length; i++) {
      var cell = board.children[i];
      cell.classList.remove('live');
      cell.removeAttribute('aria-label');
      if (cell.tagName === 'BUTTON') cell.disabled = true;
    }
    syncMeters();
    overCard.className = 'card ' + (won && round.payoutUnits > 0n ? 'win' : 'loss');
    var span = climbSpan();
    if (round.status === 'busted') {
      var last = round.history[round.history.length - 1];
      overTitle.textContent = 'FOX';
      /* A2 — THIS PRINTED A NUMBER THE PLAYER NEVER HELD. `.target` is the number
       * on the crew's SIGN, not the bank. In the base game both are on screen, so
       * "came off at 1.92x" reads as what you were reaching for. Inside the climb
       * the bank is hidden and the target is the ONLY number on screen, so a
       * fresh player read "came off at 4.42x" as "I lost 4.42x" while actually
       * holding 4.10x. Name the bank that was held — and say out loud that a fox
       * in the climb also takes the bank you rode in with, which is the sentence
       * the entry copy is promising and the receipt is the only other proof of. */
      overText.innerHTML = round.inBonus
        ? 'the sweater came off while you were climbing. you were holding ' +
          M.formatX(last.bankBefore) + ' — and a fox in the climb takes all of it, including the ' +
          M.formatX(round.bonusEntryBank) + ' you rode in with. stake gone.'
        : 'the sweater came off. you were holding ' + M.formatX(last.bankBefore) +
          ' and reaching for ' + M.formatX(last.target) + '. stake gone.';
    } else {
      /* HERE AND NOT IN collect(), which is only one of the three ways a round
       * gets paid: the third idle expiry force-collects, and so does the 5000x
       * cap. Both of those reach this branch without going anywhere near that
       * function, and a player who walked away and came back to a win card in
       * silence would have been paid without being told. */
      A.collect();
      overTitle.textContent = M.formatX(round.bank);
      overText.innerHTML = 'collected ' + M.formatUnits(round.payoutUnits) +
        ' from a ' + M.formatUnits(round.stakeUnits) + ' stake' +
        (round.bank >= M.MAX_WIN_CMUL ? ' — the cap.' : '.') +
        (span ? '<span class="climbspan">THE CLIMB · rode in at ' + M.formatX(span.entry) +
                ' &rarr; came out at ' + M.formatX(span.exit) + '</span>' : '');
    }
    overlay.classList.add('on');
    el('overbtn').focus();
  }

  /* ── the idle rule: standing still must never hold the money ──────────── */
  function armIdle() {
    idleAt = Date.now() + IDLE_MS;
    if (!idleTimer) idleTimer = window.setInterval(tickIdle, 100);
  }
  function disarmIdle() {
    if (idleTimer) { window.clearInterval(idleTimer); idleTimer = null; }
    idleFill.style.width = '0';
  }
  function tickIdle() {
    if (!round || round.status !== 'live' || busy) { idleFill.style.width = '0'; return; }
    var left = idleAt - Date.now();
    idleFill.style.width = left < IDLE_WARN_MS
      ? Math.max(0, (1 - left / IDLE_WARN_MS) * 100).toFixed(1) + '%' : '0';
    if (left > 0) return;
    idleSkips++;
    if (idleSkips >= IDLE_LIMIT) { collect(); return; }
    skip(true);
  }

  /* ── round lifecycle ──────────────────────────────────────────────────── */
  function nextSeed(seed) {
    var m = /^(.*?)(\d+)$/.exec(seed);
    return m ? m[1] + (Number(m[2]) + 1) : seed + '-2';
  }

  function newRound() {
    /* A3 — THE BOX SHOWS THE SEED IN PLAY, NEVER THE NEXT ONE.
     * It used to bump itself the instant a round was constructed, so the panel
     * read `jesse-2` while the receipt directly beneath it read `seed jesse-1`,
     * and a fresh player believed they were playing a different round than they
     * were. That is a cheap bug in an expensive place: this is the one panel
     * whose entire job is being believable.
     * The bump belongs to the PRESS, not to the start. Pressing NEW ROUND on the
     * seed that is already in play advances to the next one; a seed the player
     * (or a gate) typed in is played exactly as typed. */
    var typed = seedEl.value.trim() || 'swoobz';
    var seed = (round && typed === round.seedLabel) ? nextSeed(typed) : typed;
    seedEl.value = seed;

    stopReveal();
    disarmSkip();
    cresting = false;
    meterWrap.classList.remove('crested');
    wasClimbing = false;   /* NEW ROUND pressed mid-climb must not read as a reveal */

    round = new R.Round({ seed: seed, stakeUnits: STAKES[stakeIdx], holes: R.DEFAULT_HOLES });
    busy = false;
    idleSkips = 0;
    overlay.classList.remove('on');
    promptEl.textContent = 'pick one, or skip and wait for the next crew';
    draw();
    armIdle();
  }

  /* ── wiring ───────────────────────────────────────────────────────────── */
  climbBtn.addEventListener('click', function () {
    if (busy || !round || !round.bonusAvailable()) return;
    disarmSkip();
    round.enterBonus();
    promptEl.textContent = 'THE CLIMB. every hole is the same offer, so pick any — your total stays hidden until you stop.';
    draw();
    armIdle();
  });
  skipBtn.addEventListener('click', onSkipPressed);
  el('collect').addEventListener('click', collect);
  el('newround').addEventListener('click', newRound);
  el('overbtn').addEventListener('click', newRound);
  el('stakeup').addEventListener('click', function () {
    stakeIdx = Math.min(STAKES.length - 1, stakeIdx + 1); syncMeters();
  });
  el('stakedown').addEventListener('click', function () {
    stakeIdx = Math.max(0, stakeIdx - 1); syncMeters();
  });
  document.addEventListener('keydown', function (e) {
    if (e.target && e.target.tagName === 'INPUT') return;
    var k = e.key.toLowerCase();
    if (k >= '1' && k <= '9') { whack(Number(k) - 1); return; }
    /* the keyboard is a HUMAN input too, so it takes the same confirm the tap
     * does — never the raw skip(), which belongs to the idle timer alone */
    if (k === 's') { e.preventDefault(); onSkipPressed(); }
    if (k === 'c') { e.preventDefault(); collect(); }
    if (k === 'n') { e.preventDefault(); newRound(); }
    /* routed through the BUTTON rather than calling toggleMute() directly, so
     * the label and the state cannot drift apart — there is one place that
     * decides what the icon says, and both inputs go through it */
    if (k === 'm') { e.preventDefault(); el('sfx').click(); }
  });

  /* ── sound ────────────────────────────────────────────────────────────────
   * A browser will not let a page make a noise until it has been touched, so
   * the context is built from the first real gesture. Both calls are idempotent
   * and cheap, which is why there is no `{once:true}`: `once` would bind the
   * whole session's audio to a single event that a browser might not honour
   * (a suspended context can need resuming again later, e.g. after a tab
   * switch), and paying for one no-op call per click is not worth that risk.
   * Every function on WackerAudio is a silent no-op on a machine with no audio,
   * so none of this needs a guard. */
  function wakeAudio() { A.unlock(); A.ambient(true); }
  document.addEventListener('pointerdown', wakeAudio);
  document.addEventListener('keydown', wakeAudio);

  el('sfx').addEventListener('click', function () {
    el('sfx').textContent = A.toggleMute() ? '🔇' : '🔊';
  });
  /* the preference is persisted, so the icon has to be written from the STORED
   * value at start-up — markup that always said 🔊 would lie to a muted player
   * until they pressed it */
  el('sfx').textContent = A.isMuted() ? '🔇' : '🔊';

  draw();
  newRound();
})();
