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
 * exactly 96/100 in integers, and it matches the architecture round.js already
 * uses: the outcome is sealed before the player moves a pixel, and the walking
 * is the reveal. The monsters can then be as violent as the design wants inside
 * the run-up without touching a cent, because the death is already decided.
 *
 * The death dot is weighted LINEARLY (w(k) = k over k = 1..40) so the dread
 * mounts: the conditional hazard runs about 0.005%/dot at the start to about
 * 0.20%/dot on the last dot of the run-up. Dying on dot 40 — the dot that would
 * have made you whole — is 40x as likely as dying on dot 1. Free, and it costs
 * nothing.
 *
 * Because the run-up needs at least RUNUP_RUNGS dots to complete and the death
 * dot is drawn from 1..RUNUP_RUNGS, a sealed death ALWAYS fires before the
 * player is whole. That is the property that makes survival exactly 96/100.
 *
 * ── Domain A rules (mirrored from js/math.js) ───────────────────────────────
 *   • NO IEEE-754 floats anywhere in the payout or resolution path. BigInt.
 *   • Floor-toward-zero (house-favoured) at settlement, documented at the call.
 *   • Fail-closed on out-of-range input.
 *   • Load-time self-check throws on drift.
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

  /** Does this round survive the run-up? One draw, sealed at bet acceptance. */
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

  /* The published paytable, in basis points, built once. */
  var LADDER = (function () {
    var L = [ONE_X_BPS];
    while (L[L.length - 1] < MAX_WIN_BPS) {
      var next = (L[L.length - 1] * STEP_NUM + STEP_DEN / 2n) / STEP_DEN;
      if (next <= L[L.length - 1]) throw new Error('swoobah-xl: ladder stalled');
      L.push(next > MAX_WIN_BPS ? MAX_WIN_BPS : next);
    }
    return L;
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
   */
  function outcomeWeights(rung) {
    if (!Number.isInteger(rung) || rung < 0) throw new Error('swoobah-xl: bad rung');
    if (rung >= capRung()) {
      throw new Error('swoobah-xl: no outcome at or past the cap rung — the round auto-cashes');
    }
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
    return { climb: climb, cut: cut, bust: bust, total: total };
  }

  /** Resolve ONE dot from a uniform draw in [0, 2^32). Integers only. */
  function outcomeFor(uNum, rung) {
    if (typeof uNum !== 'bigint' || uNum < 0n || uNum >= U_DEN) {
      throw new Error('swoobah-xl: draw out of band [0, 2^32)');
    }
    var w = outcomeWeights(rung);
    var x = uNum * w.total;
    if (x < w.climb * U_DEN) return CLIMB;
    if (x < (w.climb + w.cut) * U_DEN) return CUT;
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
    /* Three decimals below 10x: at +0.35% two consecutive rungs are closer than
     * a hundredth, so two decimals would print the same multiplier next to two
     * different amounts of money. Display only; nothing in the payout path
     * reads this. */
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
      if (runupCutTarget(vr) < 0 || runupCutTarget(vr) > vr) {
        throw new Error('swoobah-xl: run-up tik does not go backwards at rung ' + vr);
      }
    }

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

    /* 5 · the floor really is the floor: a tik can never pay less than 1.00x */
    for (var fr = 0; fr < Math.min(cap, CUT_RUNGS + 6); fr++) {
      if (multiplierBps(cutTarget(fr)) < ONE_X_BPS) {
        throw new Error('swoobah-xl: a tik landed below the stake at rung ' + fr);
      }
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

  root.SwoobahXL = {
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
  };
})(typeof window !== 'undefined' ? window : globalThis);
