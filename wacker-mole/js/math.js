/* WACKER MOLE — MONEY ENGINE (Domain A). Pure, no DOM. globalThis.WackerMath
 *
 * ── The one load-bearing idea ────────────────────────────────────────────────
 * The bank B is an integer number of CENTI-MULTIPLIERS (1 cmul = 0.01x). It
 * starts at 96 (= 0.96x). A crew member popping out of a hole carries an
 * integer TARGET T > B — the multiplier you will be at if you whack it and it
 * is not a fox. The chance it is not a fox is DERIVED from that target:
 *
 *     P(clean whack) = B / T           (exact rational, both sides integers)
 *
 * so the expected bank after the whack is
 *
 *     (B / T) · T  +  (1 − B / T) · 0  =  B        — exactly, for ANY T > B.
 *
 * The bank is therefore a MARTINGALE. Every action in the game preserves it:
 *
 *     whack   →  EV unchanged (identity above)
 *     skip    →  EV unchanged (B untouched)
 *     collect →  EV unchanged (you are paid exactly B)
 *
 * By optional stopping, EVERY policy — cautious, greedy, adaptive, randomised,
 * a bot with perfect information about the seed's future — returns exactly
 * B0 = 96 cmul = 96.000000% of stake. There is no +EV line of play, so the
 * game cannot be skill-based. That is not a tuning result; it is an integer
 * identity, and `validate.mjs` proves it by exhaustive enumeration.
 *
 * ── Why the unit is 1/100 and not basis points ──────────────────────────────
 * The usual choice is basis points (1e-4) with a 2-decimal display, so what is
 * shown is a rounded VIEW of the real number. That is fine when the number is
 * only shown after the fact. Here the target is PRINTED ON THE CHARACTER'S
 * CHEST before you commit, so a displayed number that is not the number in the
 * math is a defect class by construction. At 1/100 every on-screen multiplier
 * IS the integer the engine resolved on. formatX() is a pure integer split,
 * never a float, and validate.mjs round-trips the string back to the BigInt.
 *
 * ── Where the rounding is, and why it cannot leak edge ──────────────────────
 * offerTarget() floors when it scales the bank by a tier's nominal step. That
 * floor happens UPSTREAM of the probability: whatever integer T comes out, the
 * chance is then defined as B/T. So the floor moves the offer, never the edge.
 * The failure mode this avoids: flooring a ladder whose probabilities were
 * fixed INDEPENDENTLY of it. That leaves a per-rung deficit that varies by
 * rung, which makes realised RTP weakly strategy-dependent — tolerable in a
 * forced-completion game, fatal in a cash-out-anytime game like this one.
 * Deriving the chance from whatever integer the floor produced removes it.
 * The ONLY rounding in the money path is the single house-favoured truncation
 * at settlement (fractional units).
 *
 * ── Domain A rules ──────────────────────────────────────────────────────────
 *   • NO IEEE-754 floats anywhere in the offer, resolution or payout path.
 *   • Floor-toward-zero (house-favoured) at settlement, documented at the call.
 *   • Fail-closed on out-of-range input.
 *   • Load-time self-check throws on drift.
 */
(function (root) {
  'use strict';

  /* ── units ──────────────────────────────────────────────────────────────── */
  var ONE_X = 100n;              // 1.00x, in cmul
  var START_CMUL = 96n;          // 0.96x — the house edge, taken once, at the drop
  var MAX_WIN_CMUL = 500000n;    // 5000.00x hard cap (forces a collect)
  var UNITS_PER_COIN = 1000000n; // 6-decimal settlement, same as the Originals

  /* ── the tiers ──────────────────────────────────────────────────────────────
   * A tier is a NOMINAL step, nothing more. It never touches RTP — it only
   * decides how far one whack moves you, and therefore how likely that whack is
   * to be a fox. The player picks a tier every single beat, which is why this
   * game has no volatility setting: the choice IS the volatility dial.
   *
   * `weight` shapes which offers appear. It is pure feel. Changing every weight
   * to 1 leaves RTP at exactly 96.000000% — asserted in validate.mjs. */
  var TIERS = [
    { id: 'safe',   label: 'SAFE',   num: 27n, den: 25n, weight: 30, blurb: 'a nudge' },
    { id: 'steady', label: 'STEADY', num: 13n, den: 10n, weight: 30, blurb: 'a step'  },
    { id: 'bold',   label: 'BOLD',   num:  2n, den:  1n, weight: 22, blurb: 'double'  },
    { id: 'wild',   label: 'WILD',   num:  5n, den:  1n, weight: 13, blurb: 'five'    },
    { id: 'mad',    label: 'MAD',    num: 25n, den:  1n, weight:  5, blurb: 'twentyfive' },
  ];
  var TIER_BY_ID = {};
  for (var ti = 0; ti < TIERS.length; ti++) TIER_BY_ID[TIERS[ti].id] = TIERS[ti];
  var LOW_TIERS = ['safe', 'steady'];   // a beat always contains one of these

  /* ── THE BLIND CLIMB (the bonus) ────────────────────────────────────────────
   *
   * WHY IT UNLOCKS ON THE BANK AND NOT ON A STREAK. A streak counter is
   * FARMABLE: always-SAFE reaches ten clean whacks 48.24% of the time while
   * always-BOLD reaches it 0.10% of the time — a 482x spread — so any bonus
   * worth anything would make one policy strictly better and the game would
   * stop being non-skill-based, which is its entire structural claim.
   * A BANK threshold cannot be farmed, because this engine already guarantees
   *
   *     P(ever reaching X) = START / X,  whatever route you take
   *
   * so the unlock fires at exactly 96/200 = 48.00% for EVERY policy. The SAFE
   * farmer gets there in ~10 slow whacks, the BOLD player can get there in one,
   * and neither is favoured. The trigger is fair by construction, not by tuning.
   *
   * WHY IT ADDS NOTHING. Entering is a CHOICE that puts the bank back on the
   * table, and every pop is priced by the same B/T rule as the base game, so the
   * whole feature is EV-neutral. That is not a nicety — a bonus that handed out
   * free value would multiply a return that is ALREADY exactly 96%: at an
   * average of just 1.05x it makes always-SAFE a 100.8% strategy, i.e. a money
   * printer. Nothing here may pay out value that was not wagered.
   *
   * WHY THE TOTAL CAN BE HIDDEN. Under a martingale every stopping rule returns
   * identical EV, so a player who cannot see their running bank does exactly as
   * well as one who can. Concealing it is provably free. The ODDS are never
   * concealed — and because the step is a fixed ratio, the published chance is
   * ~92.6% on every pop and therefore leaks nothing about the total either. */
  var BONUS_AT_CMUL = 200n;   // 2.00x — unlock threshold. 96/200 = 48% for all.
  var BONUS_POPS = 9;         // nine crew, the whole board
  /* 27/25 nine times is 1.999x, i.e. "up to 2x your bank". Any ladder would be
   * EV-neutral; this one is chosen so the ceiling is a round number to state. */
  var BONUS_STEP = { id: 'climb', label: 'CLIMB', num: 27n, den: 25n, weight: 1, blurb: 'blind' };

  /* ── offers ─────────────────────────────────────────────────────────────── */

  /* The integer target a tier offers from a given bank.
   * Guarantees, in this order:
   *   1. T > B always (a whack that cannot pay is not an offer), and
   *   2. T <= MAX_WIN_CMUL (the cap is reachable, never overshot).
   * Returns null when the bank is already at the cap — there is nothing to
   * offer and the round must force-collect. */
  function offerTarget(bankCmul, tier) {
    if (typeof bankCmul !== 'bigint') throw new Error('wacker: bank must be BigInt');
    if (bankCmul <= 0n) throw new Error('wacker: bank out of range');
    if (bankCmul >= MAX_WIN_CMUL) return null;
    var t = (bankCmul * tier.num) / tier.den;   // floor; both operands positive
    if (t <= bankCmul) t = bankCmul + 1n;       // smallest real rung is +0.01x
    if (t > MAX_WIN_CMUL) t = MAX_WIN_CMUL;
    return t;
  }

  /* The exact chance of a clean whack, as a reduced-free rational B/T.
   * This is the published number. Nothing else in the engine may define it. */
  function chance(bankCmul, targetCmul) {
    if (targetCmul <= bankCmul) throw new Error('wacker: target must exceed bank');
    return { num: bankCmul, den: targetCmul };
  }

  /* Resolution. `u` is a uniform integer in [0, target).
   * Exactly `bank` of the `target` possible draws survive, so the realised
   * frequency IS B/T with no float and no bias. */
  function whackSurvives(bankCmul, targetCmul, u) {
    if (u < 0n || u >= targetCmul) throw new Error('wacker: u out of range');
    return u < bankCmul;
  }

  /* ── settlement ─────────────────────────────────────────────────────────── */

  /* stakeUnits is an integer count of 1e-6 coins. House-favoured floor. */
  function settleUnits(stakeUnits, bankCmul) {
    if (stakeUnits < 0n) throw new Error('wacker: stake out of range');
    if (bankCmul < 0n) throw new Error('wacker: bank out of range');
    return (stakeUnits * bankCmul) / ONE_X;    // floor toward zero == house-favoured
  }

  /* ── deterministic RNG — SplitMix64, exact 64-bit BigInt ────────────────── */
  var MASK64 = 0xFFFFFFFFFFFFFFFFn;
  var TWO64 = 1n << 64n;
  var GOLDEN = 0x9E3779B97F4A7C15n;
  var MIX1 = 0xBF58476D1CE4E5B9n;
  var MIX2 = 0x94D049BB133111EBn;

  function seedFromString(str) {
    var h = 0xCBF29CE484222325n;                       // FNV-1a 64
    var s = String(str);
    for (var i = 0; i < s.length; i++) {
      h = (h ^ BigInt(s.charCodeAt(i) & 0xFF)) & MASK64;
      h = (h * 0x100000001B3n) & MASK64;
    }
    return h;
  }

  function Rng(seed64) {
    this.state = BigInt(seed64) & MASK64;
    this.draws = 0;
  }
  Rng.prototype.next64 = function () {
    this.state = (this.state + GOLDEN) & MASK64;
    var z = this.state;
    z = ((z ^ (z >> 30n)) * MIX1) & MASK64;
    z = ((z ^ (z >> 27n)) * MIX2) & MASK64;
    z = (z ^ (z >> 31n)) & MASK64;
    this.draws++;
    return z;
  };
  /* Unbiased uniform in [0, n) by rejection. Modulo alone would over-represent
   * the low residues; at n = 500000 that bias is ~2.7e-14 per draw, which is
   * small and STILL not allowed to exist in a resolution path. */
  Rng.prototype.uniformBelow = function (n) {
    if (typeof n !== 'bigint' || n <= 0n) throw new Error('wacker: bad range');
    if (n === 1n) { this.next64(); return 0n; }
    var bound = TWO64 - (TWO64 % n);
    for (;;) {
      var r = this.next64();
      if (r < bound) return r % n;
    }
  };
  /* Weighted pick over integer weights; consumes exactly one usable draw. */
  Rng.prototype.pickWeighted = function (items, weightOf) {
    var total = 0n, i;
    for (i = 0; i < items.length; i++) total += BigInt(weightOf(items[i]));
    if (total <= 0n) throw new Error('wacker: empty weight');
    var r = this.uniformBelow(total);
    for (i = 0; i < items.length; i++) {
      var w = BigInt(weightOf(items[i]));
      if (r < w) return items[i];
      r -= w;
    }
    return items[items.length - 1];
  };

  /* ── formatting — integer only, never a float ───────────────────────────── */
  function formatX(cmul) {
    var neg = cmul < 0n ? '-' : '';
    var v = cmul < 0n ? -cmul : cmul;
    var whole = v / ONE_X, frac = v % ONE_X;
    return neg + whole.toString() + '.' + (frac < 10n ? '0' : '') + frac.toString() + 'x';
  }
  /* Chance as a percentage to 2dp, rounded half-up. The EXACT fraction always
   * travels with it in the receipt — this string is for the eye only. */
  function formatPct(num, den) {
    var hundredths = (num * 20000n + den) / (2n * den);
    var whole = hundredths / 100n, frac = hundredths % 100n;
    return whole.toString() + '.' + (frac < 10n ? '0' : '') + frac.toString() + '%';
  }
  function formatUnits(units) {
    var whole = units / UNITS_PER_COIN;
    var frac = units % UNITS_PER_COIN;
    var s = frac.toString();
    while (s.length < 6) s = '0' + s;
    return whole.toString() + '.' + s.slice(0, 2);
  }

  /* ── load-time self-check ───────────────────────────────────────────────────
   * Deliberately contains NO tautologies. Every assertion below can be made to
   * fail by a plausible one-line edit to the code above it — that is the test
   * for whether an assertion is worth writing. An assertion that cannot be
   * broken (`a*b === b*a`) reads as coverage and provides none. */
  function selfCheck() {
    var i, t, tier;

    // 1. EXHAUSTIVE, not algebraic: over every draw u in [0,T), the number that
    //    survive must be exactly B. Ties whackSurvives() to the published
    //    chance. `u <= bank` instead of `u < bank` makes this go red.
    for (i = 0; i < TIERS.length; i++) {
      t = offerTarget(START_CMUL, TIERS[i]);
      var lived = 0n;
      for (var u = 0n; u < t; u++) if (whackSurvives(START_CMUL, t, u)) lived++;
      if (lived !== START_CMUL) {
        throw new Error('wacker: ' + TIERS[i].id + ' survivors ' + lived + ' != ' + START_CMUL);
      }
    }

    // 2. Exhaustive EV at depth 1: sum of payouts over all draws == B · T.
    for (i = 0; i < TIERS.length; i++) {
      t = offerTarget(START_CMUL, TIERS[i]);
      var sum = 0n;
      for (var v = 0n; v < t; v++) sum += whackSurvives(START_CMUL, t, v) ? t : 0n;
      if (sum !== START_CMUL * t) throw new Error('wacker: EV drift at ' + TIERS[i].id);
    }

    // 3. Every offer is a real rung, and the cap is never overshot.
    var probes = [START_CMUL, 97n, 100n, 4999n, 499999n];
    for (i = 0; i < probes.length; i++) {
      for (var k = 0; k < TIERS.length; k++) {
        var tt = offerTarget(probes[i], TIERS[k]);
        if (tt === null) throw new Error('wacker: null offer below cap');
        if (tt <= probes[i]) throw new Error('wacker: offer did not advance the bank');
        if (tt > MAX_WIN_CMUL) throw new Error('wacker: offer overshot the cap');
      }
    }
    if (offerTarget(MAX_WIN_CMUL, TIERS[0]) !== null) throw new Error('wacker: cap must stop offering');

    // 4. Settlement truncates toward the house and never away from it.
    if (settleUnits(10n * UNITS_PER_COIN, 195n) !== 19500000n) throw new Error('wacker: settle drift');
    if (settleUnits(1000001n, 133n) !== 1330001n) throw new Error('wacker: settle rounding drift');
    if (settleUnits(1n, 96n) !== 0n) throw new Error('wacker: sub-unit must floor to zero');

    // 5. RNG is deterministic and range-bound. Pinned golden values: a change to
    //    any SplitMix64 constant makes this red, which is the point.
    var a = new Rng(1n), b = new Rng(1n);
    var g = [a.next64(), a.next64(), a.next64()];
    if (g[0] !== 10451216379200822465n || g[1] !== 13757245211066428519n || g[2] !== 17911839290282890590n) {
      throw new Error('wacker: RNG stream changed — ' + g.join(','));
    }
    if (b.next64() !== g[0]) throw new Error('wacker: RNG not reproducible');
    var r = new Rng(seedFromString('probe'));
    for (i = 0; i < 500; i++) {
      var x = r.uniformBelow(103n);
      if (x < 0n || x >= 103n) throw new Error('wacker: uniform out of range');
    }

    // 6. Formatters are exact, including the carry cases.
    if (formatX(96n) !== '0.96x') throw new Error('wacker: formatX drift');
    if (formatX(500000n) !== '5000.00x') throw new Error('wacker: formatX cap drift');
    if (formatX(107n) !== '1.07x') throw new Error('wacker: formatX pad drift');
    if (formatPct(96n, 192n) !== '50.00%') throw new Error('wacker: formatPct drift');
    if (formatPct(96n, 2400n) !== '4.00%') throw new Error('wacker: formatPct drift');
  }
  selfCheck();

  root.WackerMath = {
    ONE_X: ONE_X, START_CMUL: START_CMUL, MAX_WIN_CMUL: MAX_WIN_CMUL,
    UNITS_PER_COIN: UNITS_PER_COIN,
    TIERS: TIERS, TIER_BY_ID: TIER_BY_ID, LOW_TIERS: LOW_TIERS,
    BONUS_AT_CMUL: BONUS_AT_CMUL, BONUS_POPS: BONUS_POPS, BONUS_STEP: BONUS_STEP,
    offerTarget: offerTarget, chance: chance, whackSurvives: whackSurvives,
    settleUnits: settleUnits,
    Rng: Rng, seedFromString: seedFromString,
    formatX: formatX, formatPct: formatPct, formatUnits: formatUnits,
    selfCheck: selfCheck,
  };
})(typeof window !== 'undefined' ? window : globalThis);
