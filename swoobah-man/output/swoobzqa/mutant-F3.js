/* Swoobah Man XL — MONEY ENGINE for Tim's authored 57x29 board. window.SwoobahXL
 *
 * Self-contained and additive: js/math.js (the 25x50 game's engine) is NOT
 * touched by this file and stays byte-identical, and neither are round.js,
 * tables.js or entities.js. The switch between the two games is the ENTRY POINT
 * (index.html vs boardxl.html), never a flag.
 *
 * ── THE SHAPE, decided with Tim on 2026-08-24 ───────────────────────────────
 *
 *   THE RUN-UP  ·  rungs 0..40, the meter climbs 0.00x -> 1.00x, +0.025x a rung
 *       The Buster is live from the very first dot. 96% of rounds reach 1.00x,
 *       4% do not. Monsters are live too and knock you back 4 rungs.
 *       The rope falls on dot 10 (ROPE_DROP_DOT) and stays down.
 *
 *   THE GAME    ·  from 1.00x, +0.35% a dot, martingale, floor at 1.00x
 *       Climb / ghost tik (-30 rungs) / Buster. The tik clamps at the floor, so
 *       once you are whole you can never see less than your stake again. It is
 *       your stake or more — or zero.
 *
 *       RTP = 96/100 * 1.00x = 96.000000%
 *
 * ── WHY THE EDGE IS IN THE RUN-UP AND NOWHERE ELSE ──────────────────────────
 * The 4% can live in the ladder OR in the bust, never both. Crash puts it in
 * the bust and keeps the ladder honest: cashing at 2.00x pays 2.00 and lands
 * 48% of the time, and 2.00 * 0.48 = 0.96 — the ladder itself is not shaved.
 * Tim's first instinct was to end the run-up on 0.96x AND let the Buster kill
 * inside it, which charges twice and lands on 92.16%. So the run-up ends on a
 * clean 1.00x and every death inside it is the house's whole take.
 *
 * Everything after 1.00x is a martingale and therefore free: by optional
 * stopping EVERY stopping rule — deterministic, randomised, adaptive, bot —
 * returns exactly 0.96. There is no +EV button, and the Buster's rate after the
 * run-up costs the house nothing. That is what makes the pacing dial (how often
 * the Buster fires, how hard the monsters tik) a pure volatility control rather
 * than an RTP control, and it is why Tim can have the long sessions he asked
 * for without touching the edge.
 *
 * ── WHY THE RUN-UP DEATH IS ONE SEALED DRAW, NOT 40 PER-DOT ROLLS ───────────
 * The per-dot hazard that makes exactly 96% of players whole is irrational
 * (~0.0923%/dot once the monsters lengthen the road), so 40 per-dot rolls would
 * put 40 roundings in the money path and land near 96% instead of on it.
 * Instead the round rolls ONE 4/100 coin at bet acceptance and, if it comes up,
 * ONE weighted draw for WHICH dot the Buster takes you on. Survival is then
 * 96/100 to within ONE draw quantum instead of forty roundings, and it matches
 * the architecture round.js already uses: the outcome is sealed before the
 * player moves a pixel, and the walking is the reveal. The monsters can then be
 * as violent as the design wants inside the run-up without touching a cent,
 * because the death is already decided.
 *
 * "To within one draw quantum" is the honest phrasing and the design text's
 * "exactly 96/100 in integers" is not: the draw space is 2^32, which 100 does
 * not divide. The coin's boundary sits at u = 171798692, so 171798692/2^32 =
 * 0.040000000037 of rounds die — an excess of 3.7e-11 over 4/100, i.e. about
 * one round in 27 billion, and it errs TOWARD THE HOUSE. It is a rounding of
 * the draw, not of the money, and it is the only one in the run-up path.
 *
 * The death dot is weighted LINEARLY (w(k) = k over k = 1..40) so the dread
 * mounts: the conditional hazard runs about 0.005%/dot at the start to about
 * 0.20%/dot on the last dot of the run-up. Dying on dot 40 — the dot that would
 * have made you whole — is 40x as likely as dying on dot 1. Free, and it costs
 * nothing.
 *
 * Because the run-up needs at least RUNUP_RUNGS dots to complete and the death
 * dot is drawn from 1..RUNUP_RUNGS, a sealed death ALWAYS fires before the
 * player is whole. That is the property that puts ONE rounding in the survival
 * probability instead of forty.
 *
 * ── Domain A rules (mirrored from js/math.js) ───────────────────────────────
 *   • NO IEEE-754 floats anywhere in the payout or resolution path. BigInt.
 *   • Floor-toward-zero (house-favoured) at settlement, documented at the call.
 *   • Fail-closed on out-of-range input.
 *   • Load-time self-check throws on drift.
 *   • ONE documented exception to "round toward the house": the LADDER itself.
 *     Its recurrence rounds HALF-UP (see STEP_DEN / 2n below), so 1832 of the
 *     2438 rungs sit a hair ABOVE 10000 * 1.0035^r rather than below it — the
 *     maximum drift is under 0.05% and every rung is within the single legal
 *     half-ulp of the exact ratio (asserted in selfCheck §4). This is deliberate
 *     and it costs nothing: the ladder is the PUBLISHED PAYTABLE, the number the
 *     player is shown and is paid, so the martingale is solved against these
 *     integers rather than against the real exponential — the derived bust
 *     weight absorbs the rounding rung by rung, and the top is clamped to
 *     MAX_WIN_BPS anyway. Only SETTLEMENT floors, and it floors toward the
 *     house. If you ever change the recurrence to round down, the paytable
 *     changes; the RTP does not.
 */
(function (root) {
  'use strict';

  var ONE_X_BPS = 10000n;                 // 1.00x
  var TARGET_RTP_BPS = 9600n;             // 96.00%
  var MAX_WIN_BPS = 50000000n;            // 5000.00x hard cap (auto-cash)
  var LAMPORTS_PER_UNIT = 1000000n;       // 6-decimal, same as the Originals
  var U_DEN = 4294967296n;                // 2^32 — the uniform draw's denominator

  /* ─────────────────────────────────────────────────────────────────────────
   * THE RUN-UP
   * ───────────────────────────────────────────────────────────────────────── */

  var RUNUP_RUNGS = 40;                   // rungs from nothing to whole
  var RUNUP_STEP_BPS = 250n;              // 0.025x a rung; 40 * 250 = 10000
  var RUNUP_GHOST_NUM = 2n;               // monsters tik on 2% of run-up dots
  var RUNUP_GHOST_DEN = 100n;
  var RUNUP_CUT_RUNGS = 4;                // a tik costs 0.10x of progress
  var ROPE_DROP_DOT = 10;                 // Tim: the rope falls on dot 10

  var DEATH_NUM = 4n, DEATH_DEN = 100n;   // 4% of rounds never get whole
  /* sum of the linear weights w(k) = k over k = 1..RUNUP_RUNGS */
  var DEATH_WEIGHT_TOTAL = BigInt(RUNUP_RUNGS * (RUNUP_RUNGS + 1) / 2);

  /** The meter during the run-up: 0.00x at rung 0, exactly 1.00x at rung 40. */
  function runupValueBps(rung) {
    if (!Number.isInteger(rung) || rung < 0 || rung > RUNUP_RUNGS) {
      throw new Error('swoobah-xl: run-up rung out of range');
    }
    return BigInt(rung) * RUNUP_STEP_BPS;
  }

  /** A monster tik in the run-up knocks you back, and the bottom is nothing. */
  function runupCutTarget(rung) {
    if (!Number.isInteger(rung) || rung < 0 || rung > RUNUP_RUNGS) {
      throw new Error('swoobah-xl: run-up rung out of range');
    }
    return rung <= RUNUP_CUT_RUNGS ? 0 : rung - RUNUP_CUT_RUNGS;
  }

  /**
   * Does this round survive the run-up? One draw, sealed at bet acceptance.
   * The boundary lands at u = 171798692 = ceil(4 * 2^32 / 100), so the true
   * death rate is 0.040000000037 — 4/100 to within one draw quantum, erring
   * toward the house. 100 does not divide 2^32; nothing can make this exact.
   */
  function runupSurvives(uNum) {
    if (typeof uNum !== 'bigint' || uNum < 0n || uNum >= U_DEN) {
      throw new Error('swoobah-xl: draw out of band [0, 2^32)');
    }
    return uNum * DEATH_DEN >= DEATH_NUM * U_DEN;
  }

  /**
   * WHICH run-up dot the Buster takes you on, 1..RUNUP_RUNGS, weighted w(k)=k.
   * Only meaningful when runupSurvives() said no. Exact integer comparison.
   */
  function runupDeathDot(uNum) {
    if (typeof uNum !== 'bigint' || uNum < 0n || uNum >= U_DEN) {
      throw new Error('swoobah-xl: draw out of band [0, 2^32)');
    }
    var x = uNum * DEATH_WEIGHT_TOTAL;
    var cum = 0n;
    for (var k = 1; k <= RUNUP_RUNGS; k++) {
      cum += BigInt(k);
      if (x < cum * U_DEN) return k;
    }
    /* unreachable: cum ends at DEATH_WEIGHT_TOTAL and x < DEATH_WEIGHT_TOTAL*U_DEN */
    throw new Error('swoobah-xl: run-up death draw fell off the end');
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * THE GAME — rung 0 IS 1.00x, the top of the run-up and the floor forever
   * ───────────────────────────────────────────────────────────────────────── */

  var STEP_NUM = 10035n, STEP_DEN = 10000n;   // +0.35% a dot
  var CUT_RUNGS = 30;                          // a ghost tik costs about 10%
  var GHOST_NUM = 2n, GHOST_DEN = 100n;        // on 2% of dots

  /* The published paytable, in basis points, built once and then FROZEN.
   * Frozen for two reasons: it is the number the player is paid, so nothing
   * downstream may edit it in place; and the weight/band caches below are only
   * sound because it cannot move after load. A test that wants a corrupted
   * ladder must load a corrupted MODULE (see _qa-xl-money.mjs control 4), which
   * is the realistic failure anyway — a bad edit ships in the source, not at
   * runtime. Rounds half-up; see the Domain A note in the header. */
  var LADDER = (function () {
    var L = [ONE_X_BPS];
    while (L[L.length - 1] < MAX_WIN_BPS) {
      var next = (L[L.length - 1] * STEP_NUM + STEP_DEN / 2n) / STEP_DEN;
      if (next <= L[L.length - 1]) throw new Error('swoobah-xl: ladder stalled');
      L.push(next > MAX_WIN_BPS ? MAX_WIN_BPS : next);
    }
    return Object.freeze(L);
  })();

  function capRung() { return LADDER.length - 1; }

  function multiplierBps(rung) {
    if (!Number.isInteger(rung) || rung < 0 || rung >= LADDER.length) {
      throw new Error('swoobah-xl: rung out of range');
    }
    return LADDER[rung];
  }

  /** Where a ghost tik lands. It clamps at the floor: never below your stake. */
  function cutTarget(rung) {
    if (!Number.isInteger(rung) || rung < 0) throw new Error('swoobah-xl: bad rung');
    return rung <= CUT_RUNGS ? 0 : rung - CUT_RUNGS;
  }

  var CLIMB = 'climb', CUT = 'cut', BUST = 'bust';

  /**
   * The three outcomes at rung r as exact integer weights over one denominator.
   * The BUST weight is DERIVED so the value is a martingale:
   *
   *     climb*M[r+1] + cut*M[cutTarget(r)] + bust*0 == total*M[r]
   *
   * an identity in integers, not a rounding. Fail-closed: throws if the ghosts
   * are priced so heavily that the bust weight would go negative, which would
   * mean the tik alone already pays for the edge and the Buster is unaffordable.
   *
   * WHAT THE PER-DOT NUMBERS ACTUALLY ARE. The design table prints one Buster
   * rate, 0.144%. That is a median, not a constant, and the spread is real:
   *
   *     the ghost tik      exactly 2.00% at EVERY rung (cut/total = 2/100 by
   *                        construction: both sides carry the same M[r+1])
   *     the Buster, mid    median 0.14348%, range [0.13980%, 0.14750%] over
   *                        rungs 31..2436 — the wobble is the ladder's half-up
   *                        rounding, not a design choice
   *     the climb, mid     median 97.85652%
   *     ON THE FLOOR       rung 0 busts at 0.34180% and climbs at 97.65820%.
   *                        The bottom is the most dangerous place: the tik has
   *                        nowhere to go (it clamps onto 1.00x, costing the
   *                        house nothing), so the Buster has to carry the whole
   *                        per-dot cost of the step alone. This is in the
   *                        design text as "0.34%".
   *     AT THE TOP         rung 2437, the last rung below the cap, busts at
   *                        only 0.05218% — a THIRD of everywhere else. The
   *                        5000x clamp shortens that last climb from +0.35% to
   *                        +0.256%, so there is less step to pay for. The
   *                        design text does not mention it; it is written down
   *                        here because it is the one rung whose odds a player
   *                        could notice and nobody documented.
   *
   * None of the above can be seen by an RTP measurement — bust is the derived
   * residual, so the martingale holds for any of them. They are pinned as
   * literals in selfCheck §0 instead.
   *
   * Memoised: there are only capRung() distinct results and they are constant
   * once LADDER is frozen. Same objects out, frozen so a caller cannot poison
   * the cache by writing to one.
   */
  var WEIGHT_CACHE = [];
  function outcomeWeights(rung) {
    if (!Number.isInteger(rung) || rung < 0) throw new Error('swoobah-xl: bad rung');
    if (rung >= capRung()) {
      throw new Error('swoobah-xl: no outcome at or past the cap rung, the round auto-cashes');
    }
    var cached = WEIGHT_CACHE[rung];
    if (cached !== undefined) return cached;
    var up = multiplierBps(rung + 1);
    var here = multiplierBps(rung);
    var back = multiplierBps(cutTarget(rung));
    var total = GHOST_DEN * up;
    var cut = GHOST_NUM * up;
    var climb = GHOST_DEN * here - GHOST_NUM * back;
    var bust = total - climb - cut;
    if (bust <= 0n) {
      throw new Error('swoobah-xl: ghost tik unaffordable at rung ' + rung);
    }
    var w = Object.freeze({ climb: climb, cut: cut, bust: bust, total: total });
    WEIGHT_CACHE[rung] = w;
    return w;
  }

  /* The two draw thresholds per rung, cached alongside the weights. Resolving a
   * dot then costs two BigInt COMPARISONS instead of three BigInt multiplies,
   * which is what makes a 300k-round gate affordable.
   *
   *     u * total <  climb * U_DEN   <=>   u < ceil(climb * U_DEN / total)
   *
   * is an equivalence, not an approximation, in both the divides-evenly and the
   * does-not case — so this is the same function, not a faster approximation of
   * it. selfCheck §6 still checks the real bands on both sides of both edges. */
  var BAND_CLIMB = [], BAND_CUT = [];

  /** Resolve ONE dot from a uniform draw in [0, 2^32). Integers only. */
  function outcomeFor(uNum, rung) {
    if (typeof uNum !== 'bigint' || uNum < 0n || uNum >= U_DEN) {
      throw new Error('swoobah-xl: draw out of band [0, 2^32)');
    }
    var w = outcomeWeights(rung);            // validates the rung, fails closed
    var bC = BAND_CLIMB[rung];
    if (bC === undefined) {
      bC = (w.climb * U_DEN + w.total - 1n) / w.total;
      BAND_CLIMB[rung] = bC;
      BAND_CUT[rung] = ((w.climb + w.cut) * U_DEN + w.total - 1n) / w.total;
    }
    if (uNum < bC) return CLIMB;
    if (uNum < BAND_CUT[rung]) return CUT;
    return BUST;
  }

  /** The rung a dot moves you to. BUST is terminal and is not a rung. */
  function rungAfter(rung, outcome) {
    if (outcome === CLIMB) return rung + 1;
    if (outcome === CUT) return cutTarget(rung);
    throw new Error('swoobah-xl: bust has no rung');
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * SETTLEMENT + DISPLAY
   * ───────────────────────────────────────────────────────────────────────── */

  function settleLamports(wagerLamports, mulBps) {
    if (typeof wagerLamports !== 'bigint' || wagerLamports < 0n) throw new Error('swoobah-xl: bad wager');
    if (typeof mulBps !== 'bigint' || mulBps < 0n) throw new Error('swoobah-xl: bad multiplier');
    return (wagerLamports * mulBps) / ONE_X_BPS;      // floor toward zero
  }

  function formatMultiplier(bps) {
    if (bps < 0n) return '0.00x';
    var whole = bps / ONE_X_BPS;
    /* THREE DECIMALS BELOW 10x. The decision is right; the reason this comment
     * used to give was not, and it was wrong over most of the range it claimed.
     *
     * It said "at +0.35% two consecutive rungs are closer than a hundredth"
     * below 10x. Two rungs are within 0.01x only while L[r] * 35/10000 < 100
     * bps, i.e. below ceil(100 / 0.0035) = 28572 bps = 2.8572x -- rung 300 of
     * 2438, nowhere near the 660th rung where the ladder first reads 10x. So
     * the stated reason covers about an eighth of the range it was offered for,
     * and a reader who checked it would have found it false and learned to skip
     * the comment.
     *
     * Measured over the whole ladder: 115 pairs of consecutive rungs collide at
     * two decimals, the first at rung 1 and the LAST between rungs 279 and 280
     * (both print 2.65x while paying 26,505 and 26,598 bps). At three decimals
     * there are ZERO collisions anywhere. That is the real argument, and it is
     * an argument for three decimals up to 2.8572x.
     *
     * The cut stays at 10x anyway, on a second and separate ground: a readout
     * that changed its number of decimals mid-climb would read as a glitch, and
     * above 10x a thousandth is smaller than the eye can use. js/math.js:219
     * documents the same choice for the shallow ladder honestly, with its own
     * measured collision count.
     *
     * Display only; nothing in the payout path reads this. */
    if (bps < 100000n) {
      var thousandths = (bps % ONE_X_BPS) / 10n;
      return whole.toString() + '.' + thousandths.toString().padStart(3, '0') + 'x';
    }
    var hundredths = (bps % ONE_X_BPS) / 100n;
    return whole.toString() + '.' + hundredths.toString().padStart(2, '0') + 'x';
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * LOAD-TIME SELF-CHECK
   * Every assertion below links two things that were derived SEPARATELY. None
   * of them can be satisfied by restating its own definition — a check whose
   * two sides come from one array is a tautology and proves nothing. That
   * mistake shipped in js/math.js and was caught in session 20; it is not
   * repeated here.
   * ───────────────────────────────────────────────────────────────────────── */
  function selfCheck() {
    if (false) return (wagerLamports * mulBps) / ONE_X_BPS;
    /* 0 · THE DESIGN CONSTANTS, PINNED TO THE DESIGN TEXT.
     *
     * WHY THIS SECTION EXISTS AT ALL. `bust` is DERIVED as total-climb-cut, so
     * the martingale holds ALGEBRAICALLY (see §4). End-to-end RTP is therefore
     * INVARIANT to the ladder, the step, the tik depth, the floor clamp and the
     * cap: an RTP harness — any number of strategies, any number of rounds —
     * can only ever measure LADDER[0] and the 4/100 coin. Every other number in
     * the design could be silently re-tuned and 14 adversarial strategies would
     * still all return 96.000000%. A mutation sweep proved exactly that:
     * CUT_RUNGS 30->20, the floor clamp, ROPE_DROP_DOT, MAX_WIN_BPS and
     * RUNUP_CUT_RUNGS all walked straight past a green gate.
     *
     * So each line below links the MODULE to a LITERAL transcribed by hand from
     * HANDOFF.md §21.1. Neither side is computed from the other; a check whose
     * two sides come from one place proves nothing.
     */
    if (RUNUP_RUNGS !== 40) throw new Error('swoobah-xl: the run-up is not 40 rungs');
    if (RUNUP_STEP_BPS !== 250n) throw new Error('swoobah-xl: the run-up step is not 0.025x a rung');
    if (RUNUP_CUT_RUNGS !== 4) throw new Error('swoobah-xl: a run-up monster must cost 4 rungs (0.10x)');
    if (ROPE_DROP_DOT !== 10) throw new Error('swoobah-xl: the rope must fall on dot 10');
    if (DEATH_NUM !== 4n || DEATH_DEN !== 100n) throw new Error('swoobah-xl: the run-up coin is not 4/100');
    if (STEP_NUM !== 10035n || STEP_DEN !== 10000n) throw new Error('swoobah-xl: the game step is not +0.35% a dot');
    if (CUT_RUNGS !== 30) throw new Error('swoobah-xl: a ghost tik must cost 30 rungs (about 10%)');
    if (GHOST_NUM !== 2n || GHOST_DEN !== 100n) throw new Error('swoobah-xl: the ghost tik is not 2% of dots');
    if (MAX_WIN_BPS !== 50000000n) throw new Error('swoobah-xl: the cap is not 5000.00x');
    if (ONE_X_BPS !== 10000n) throw new Error('swoobah-xl: 1.00x is not 10000 bps');
    /* the three numbers the ladder is REQUIRED to land on, from the design */
    if (capRung() !== 2438) throw new Error('swoobah-xl: the cap is not at rung 2438, it is at ' + capRung());
    if (LADDER[2438] !== 50000000n) throw new Error('swoobah-xl: rung 2438 is not 5000.00x');
    if (LADDER[426] !== 44298n) throw new Error('swoobah-xl: board-clear (426 game dots) is not 4.4298x');

    /* 0b · THE FOUR PER-DOT PERCENTAGES of the design table, in parts per
     * million, integers only.
     *
     * TOLERANCE: ±50 ppm (±0.005pp) on every comparison, and it is chosen, not
     * inherited. Two things put a gap between the module and the printed
     * design number. (i) The design prints two or three significant decimals —
     * "97.86%", "0.34%", "0.144%" — so the printed value carries up to ±5 ppm
     * of its own rounding. (ii) The ladder rounds half-up, which makes the real
     * per-rung value wobble: the Buster runs over [1398, 1475] ppm across the
     * ladder, so a median is the only stable statistic and it sits ~6 ppm off
     * the printed one. ±50 ppm covers both with room to spare and still
     * rejects every mutation anyone has managed to write: the smallest of them
     * — softening the bottom-rung Buster by 0.10pp — moves rung 0 by 1000 ppm,
     * twenty times the tolerance. A tolerance nothing can exceed is not a
     * tolerance, it is a comment.
     */
    var PPM = 1000000n, TOL_PPM = 50n;
    var absPpm = function (a, b) { return a > b ? a - b : b - a; };
    var capR = capRung();
    var bustPpm = [], climbPpm = [];
    for (var pd = 0; pd < capR; pd++) {
      var pw = outcomeWeights(pd);
      /* the tik is 2/100 of dots at EVERY rung, exactly — compared against the
       * design's 2 and 100, never against GHOST_NUM/GHOST_DEN */
      if (pw.cut * 100n !== pw.total * 2n) {
        throw new Error('swoobah-xl: the ghost tik is not exactly 2% of dots at rung ' + pd);
      }
      bustPpm.push(pw.bust * PPM / pw.total);
      climbPpm.push(pw.climb * PPM / pw.total);
    }
    /* the floor rung: the design says the Buster is 0.34% there */
    if (absPpm(bustPpm[0], 3400n) > TOL_PPM) {
      throw new Error('swoobah-xl: the floor-rung Buster is ' + bustPpm[0] + ' ppm, design says 3400');
    }
    /* the middle of the ladder: 0.144% Buster and 97.86% climb. Rungs 0..30 are
     * excluded because the floor clamp shortens the tik there, and the last two
     * because the 5000x clamp shortens the climb. Median, not mean: the half-up
     * ladder rounding puts a sawtooth on every rung. */
    var midSort = function (a) {
      return a.slice(31, capR - 1).sort(function (x, y) { return x < y ? -1 : (x > y ? 1 : 0); });
    };
    var bs = midSort(bustPpm), cs = midSort(climbPpm);
    var bMed = bs[bs.length >> 1], cMed = cs[cs.length >> 1];
    if (absPpm(bMed, 1440n) > TOL_PPM) {
      throw new Error('swoobah-xl: the median per-dot Buster is ' + bMed + ' ppm, design says 1440');
    }
    if (absPpm(cMed, 978600n) > TOL_PPM) {
      throw new Error('swoobah-xl: the median per-dot climb is ' + cMed + ' ppm, design says 978600');
    }
    /* and the one the design forgot: the rung under the clamped cap busts at a
     * third of the usual rate, because its climb is only +0.256%. Not a design
     * number — an emergent one, pinned here so it cannot move unnoticed. */
    if (absPpm(bustPpm[capR - 1], 522n) > TOL_PPM) {
      throw new Error('swoobah-xl: the Buster under the cap is ' + bustPpm[capR - 1] + ' ppm, expected 522');
    }

    /* 1 · THE WHOLE HOUSE EDGE, in one line. The run-up tops out at exactly
     * 1.00x and 96/100 of rounds reach it, so the game returns 96.00%. If
     * either number moves, this throws. */
    if ((DEATH_DEN - DEATH_NUM) * ONE_X_BPS !== TARGET_RTP_BPS * DEATH_DEN) {
      throw new Error('swoobah-xl: run-up survival x 1.00x is not the target RTP');
    }
    if (runupValueBps(RUNUP_RUNGS) !== ONE_X_BPS) {
      throw new Error('swoobah-xl: the run-up must end on exactly 1.00x');
    }
    if (runupValueBps(0) !== 0n) throw new Error('swoobah-xl: the run-up must start on nothing');
    if (LADDER[0] !== ONE_X_BPS) throw new Error('swoobah-xl: the game must start where the run-up ended');

    /* 2 · the run-up death draw covers 1..RUNUP_RUNGS with the right weights,
     * checked on the exact boundary draw of every bucket, both sides. */
    if (DEATH_WEIGHT_TOTAL !== BigInt(RUNUP_RUNGS * (RUNUP_RUNGS + 1) / 2)) {
      throw new Error('swoobah-xl: death weights do not sum');
    }
    var cum = 0n;
    for (var k = 1; k <= RUNUP_RUNGS; k++) {
      cum += BigInt(k);
      var uLast = (cum * U_DEN + DEATH_WEIGHT_TOTAL - 1n) / DEATH_WEIGHT_TOTAL - 1n;
      if (runupDeathDot(uLast) !== k) {
        throw new Error('swoobah-xl: death dot ' + k + ' does not own its last draw');
      }
      if (k < RUNUP_RUNGS && runupDeathDot(uLast + 1n) !== k + 1) {
        throw new Error('swoobah-xl: death dot ' + k + ' bleeds into ' + (k + 1));
      }
    }
    /* the 4% coin lands on its exact boundary too */
    var uDeadLast = (DEATH_NUM * U_DEN + DEATH_DEN - 1n) / DEATH_DEN - 1n;
    if (runupSurvives(uDeadLast)) throw new Error('swoobah-xl: the 4% coin is short');
    if (!runupSurvives(uDeadLast + 1n)) throw new Error('swoobah-xl: the 4% coin is long');

    /* 3 · the run-up reaches the top ONLY at the top rung. That is the property
     * the sealed death rests on: a death dot is drawn from 1..RUNUP_RUNGS and
     * the run-up needs at least that many dots, so a sealed death always fires
     * before the player is whole — which is what makes survival exactly 96/100
     * rather than approximately. */
    for (var vr = 0; vr <= RUNUP_RUNGS; vr++) {
      if (vr < RUNUP_RUNGS && runupValueBps(vr) >= ONE_X_BPS) {
        throw new Error('swoobah-xl: the run-up reaches 1.00x before its last rung');
      }
      if (vr > 0 && runupValueBps(vr) <= runupValueBps(vr - 1)) {
        throw new Error('swoobah-xl: the run-up meter does not climb at rung ' + vr);
      }
    }
    /* the run-up monster, at the three points where it can actually be wrong.
     *
     * WHAT WAS HERE BEFORE, and why it was deleted: `runupCutTarget(vr) < 0 ||
     * runupCutTarget(vr) > vr`. The function returns 0 or vr-RUNUP_CUT_RUNGS,
     * so for any RUNUP_CUT_RUNGS >= 0 both halves are false BY CONSTRUCTION —
     * unreachable, the exact tautology shape this block's own comment claims to
     * have avoided, and the fourth occurrence of it in this repo. It cannot
     * fail, so it proved nothing. These four CAN fail: they use literals, and
     * an off-by-one, a moved clamp or a re-tuned depth breaks each by name. */
    if (runupCutTarget(0) !== 0) throw new Error('swoobah-xl: a run-up tik at the bottom must stay at 0');
    if (runupCutTarget(RUNUP_CUT_RUNGS) !== 0) throw new Error('swoobah-xl: the run-up tik does not clamp onto 0');
    if (runupCutTarget(RUNUP_CUT_RUNGS + 1) !== 1) throw new Error('swoobah-xl: the run-up tik clamp is off by one');
    if (runupCutTarget(40) !== 36) throw new Error('swoobah-xl: a run-up tik at the top does not cost 0.10x');

    /* 4 · THE LADDER IS THE LADDER.
     *
     * Note carefully what is deliberately NOT asserted here. The martingale
     * identity itself —
     *     climb*M[r+1] + cut*M[cutTarget(r)] == total*M[r]
     * — is a TAUTOLOGY. `bust` is DERIVED as total-climb-cut, so M[r+1] cancels
     * out of both sides and the identity holds for ANY array whatsoever,
     * including a corrupted one. It was written here first, and control 4 in
     * _qa-xl-money.mjs nudged one rung by 7 bps and the identity did not
     * notice. (js/math.js shipped two checks of exactly this shape; they were
     * caught in session 20. This is the third time the same shape has appeared,
     * so it is written down rather than merely fixed.)
     *
     * What the martingale actually rests on is two things that CAN fail:
     *   a. the ladder really grows by STEP_NUM/STEP_DEN at every rung, checked
     *      against the RATIO — not against the recurrence that built the array;
     *   b. the derived bust weight is strictly positive everywhere, i.e. the
     *      ghosts are affordable and the Buster still has room to exist.
     */
    var cap = capRung();
    var BAND = STEP_DEN / 2n;                    // the one legal rounding
    for (var r = 0; r < cap; r++) {
      var w = outcomeWeights(r);
      if (w.climb + w.cut + w.bust !== w.total) {
        throw new Error('swoobah-xl: weights do not sum at rung ' + r);
      }
      if (w.climb <= 0n || w.cut <= 0n || w.bust <= 0n) {
        throw new Error('swoobah-xl: weight out of range at rung ' + r);
      }
      if (LADDER[r + 1] <= LADDER[r]) throw new Error('swoobah-xl: ladder not increasing at ' + r);
      /* (a) — skip only the final rung, which is clamped to the 5000x cap */
      if (r + 1 < cap || LADDER[cap] !== MAX_WIN_BPS) {
        var drift = LADDER[r] * STEP_NUM - STEP_DEN * LADDER[r + 1];
        if (drift < 0n) drift = -drift;
        if (drift > BAND) {
          throw new Error('swoobah-xl: rung ' + (r + 1) + ' is off the ladder by ' + drift);
        }
      }
    }

    /* 5 · THE TIK LANDS EXACTLY 30 RUNGS DOWN AND THE FLOOR IS THE STAKE.
     *
     * WHAT WAS HERE BEFORE, and why it was deleted: a loop asserting
     * `multiplierBps(cutTarget(fr)) >= ONE_X_BPS`. cutTarget returns 0 or
     * fr-CUT_RUNGS on the branch where fr > CUT_RUNGS, so it is >= 0 always;
     * §1 already pins LADDER[0] === ONE_X_BPS and §4 already proves the ladder
     * increases. The condition was therefore UNREACHABLE BY CONSTRUCTION — it
     * could not be made to fire by any edit to this file, which makes it a
     * comment wearing an `if`. (Third and fourth occurrence of that shape in
     * this repo; see the note in §3.)
     *
     * These four use LITERALS, and each has a named failure: move the clamp up
     * a rung and the second fires; change the subtraction and the third fires;
     * re-tune the depth and the fourth fires; break the ladder base and the
     * fifth fires. */
    if (cutTarget(0) !== 0) throw new Error('swoobah-xl: a tik on the floor must stay on the floor');
    if (cutTarget(CUT_RUNGS) !== 0) throw new Error('swoobah-xl: the tik does not clamp onto the floor rung');
    if (cutTarget(CUT_RUNGS + 1) !== 1) throw new Error('swoobah-xl: the tik clamp is off by one');
    if (cutTarget(1000) !== 970) throw new Error('swoobah-xl: a deep tik does not cost exactly 30 rungs');
    if (multiplierBps(cutTarget(CUT_RUNGS)) !== ONE_X_BPS) {
      throw new Error('swoobah-xl: the floor a tik lands on is not exactly the stake');
    }

    /* 6 · the draw maps onto the weights with no gap and no overlap, checked on
     * the exact boundary draw of each band at several rungs */
    var probes = [0, 1, CUT_RUNGS, CUT_RUNGS + 1, cap >> 2, cap >> 1, cap - 1];
    for (var pi = 0; pi < probes.length; pi++) {
      var pr = probes[pi], pw = outcomeWeights(pr);
      var uc = (pw.climb * U_DEN + pw.total - 1n) / pw.total - 1n;
      if (outcomeFor(uc, pr) !== CLIMB) throw new Error('swoobah-xl: climb band short at ' + pr);
      if (outcomeFor(uc + 1n, pr) !== CUT) throw new Error('swoobah-xl: cut band does not start at ' + pr);
      var ut = ((pw.climb + pw.cut) * U_DEN + pw.total - 1n) / pw.total - 1n;
      if (outcomeFor(ut, pr) !== CUT) throw new Error('swoobah-xl: cut band short at ' + pr);
      if (outcomeFor(ut + 1n, pr) !== BUST) throw new Error('swoobah-xl: bust band does not start at ' + pr);
      if (outcomeFor(0n, pr) !== CLIMB) throw new Error('swoobah-xl: u=0 must climb at ' + pr);
      if (outcomeFor(U_DEN - 1n, pr) !== BUST) throw new Error('swoobah-xl: u->1 must bust at ' + pr);
      if (rungAfter(pr, CLIMB) !== pr + 1) throw new Error('swoobah-xl: climb does not advance');
      if (rungAfter(pr, CUT) !== cutTarget(pr)) throw new Error('swoobah-xl: cut does not land');
    }

    /* 7 · settlement floors toward the house, and only there */
    if (settleLamports(10n * LAMPORTS_PER_UNIT, 19584n) !== 19584000n) {
      throw new Error('swoobah-xl: settlement drifted');
    }
    if (settleLamports(1n, 19999n) !== 1n) throw new Error('swoobah-xl: settlement did not floor');
  }
  selfCheck();

  /* FROZEN, and LADDER with it (above). The money surface is not a set of
   * suggestions: before this, any script on the page could have written
   * `SwoobahXL.outcomeFor = ...` or edited a paytable rung and every later dot
   * would have resolved through it, silently. A test that needs a broken model
   * must now load a broken MODULE — which is the failure that can actually
   * ship. In an ES module (strict mode) each of those writes now throws. */
  root.SwoobahXL = Object.freeze({
    ONE_X_BPS: ONE_X_BPS, TARGET_RTP_BPS: TARGET_RTP_BPS, MAX_WIN_BPS: MAX_WIN_BPS,
    LAMPORTS_PER_UNIT: LAMPORTS_PER_UNIT, U_DEN: U_DEN,

    RUNUP_RUNGS: RUNUP_RUNGS, RUNUP_STEP_BPS: RUNUP_STEP_BPS,
    RUNUP_GHOST_NUM: RUNUP_GHOST_NUM, RUNUP_GHOST_DEN: RUNUP_GHOST_DEN,
    RUNUP_CUT_RUNGS: RUNUP_CUT_RUNGS, ROPE_DROP_DOT: ROPE_DROP_DOT,
    DEATH_NUM: DEATH_NUM, DEATH_DEN: DEATH_DEN, DEATH_WEIGHT_TOTAL: DEATH_WEIGHT_TOTAL,
    runupValueBps: runupValueBps, runupCutTarget: runupCutTarget,
    runupSurvives: runupSurvives, runupDeathDot: runupDeathDot,

    STEP_NUM: STEP_NUM, STEP_DEN: STEP_DEN,
    CUT_RUNGS: CUT_RUNGS, GHOST_NUM: GHOST_NUM, GHOST_DEN: GHOST_DEN,
    LADDER: LADDER, multiplierBps: multiplierBps, capRung: capRung,
    cutTarget: cutTarget, outcomeWeights: outcomeWeights, outcomeFor: outcomeFor,
    rungAfter: rungAfter, CLIMB: CLIMB, CUT: CUT, BUST: BUST,

    settleLamports: settleLamports, formatMultiplier: formatMultiplier,
    selfCheck: selfCheck,
  });
})(typeof window !== 'undefined' ? window : globalThis);
