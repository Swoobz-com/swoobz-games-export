/* Swoobah Man — MONEY ENGINE (Domain A). Pure, no DOM. window.SwoobahMath
 *
 * ── The one load-bearing idea ────────────────────────────────────────────────
 * Every dot you eat is a rung. The published paytable is a table of INTEGER
 * multipliers in basis points, M[0..N]. The survival probability is then
 * DERIVED from the paytable, not the other way round:
 *
 *     P(survive n dots) = P_n = M[0] / M[n]           (exact rational)
 *     p_n = P_n / P_{n-1} = M[n-1] / M[n]             (exact rational)
 *
 * With M[0] = TARGET_RTP_BPS = 9600, that gives, at EVERY rung:
 *
 *     RTP(n) = P_n · M[n] = (9600 / M[n]) · M[n] = 9600 bps = 96.0000%
 *
 * — an integer identity, exactly true for every n, for ANY increasing integer
 * sequence M. No division, no rounding, nothing to floor. So:
 *
 *   • worst-case RTP = best-case RTP = 96.000000%, by construction;
 *   • cash-out value is a martingale (p_{n+1}·M[n+1] = M[n] identically), so by
 *     optional stopping EVERY stopping rule — deterministic, randomised,
 *     adaptive, bot — returns exactly 0.96. There is no +EV button.
 *
 * This is deliberately NOT assay's `T(L) = floor(R · Sden / Snum)`. A floored
 * ladder is correct for a FORCED-COMPLETION game (assayMath.ts:32-51), but this
 * game is cash-out-anytime: a floor there leaves a per-rung deficit that varies
 * by rung, which makes realized RTP weakly strategy-dependent. Deriving the
 * probabilities from integer multipliers removes the floor from the ladder
 * entirely. The ONLY rounding left in the whole money path is the single
 * house-favoured truncation at settlement (fractional lamports).
 *
 * ── Domain A rules (mirrored from vaultMath.ts / assayMath.ts) ──────────────
 *   • NO IEEE-754 floats anywhere in the payout or resolution path. BigInt.
 *   • Floor-toward-zero (house-favoured) at settlement, documented at the call.
 *   • Fail-closed on out-of-range input.
 *   • Load-time self-check throws on drift.
 */
(function (root) {
  'use strict';

  var ONE_X_BPS = 10000n;                 // 1.00x
  var TARGET_RTP_BPS = 9600n;             // 96.00% — M[0], and the RTP identity
  var MAX_WIN_BPS = 50000000n;            // 5000.00x hard cap (auto-cash)
  var LAMPORTS_PER_UNIT = 1000000n;       // 6-decimal, same as the Originals

  /* Volatility profiles. `kn/kd` is the per-dot step as an exact rational.
   * EVERY profile returns exactly 96.00% — the step only reshapes variance,
   * never the edge. (Same principle as assay's depth tiers and Maze Runner's
   * difficulty ramp: density sets volatility, never RTP.) */
  var PROFILES = {
    gentle:  { id: 'gentle',  label: 'SHALLOW', kn: 201n, kd: 200n },  // +0.5%/ dot  ← ship
    low:     { id: 'low',     label: 'STEADY',  kn: 101n, kd: 100n },  // +1%  / dot
    medium:  { id: 'medium',  label: 'STANDARD', kn: 51n, kd: 50n  },  // +2%  / dot
    high:    { id: 'high',    label: 'STEEP',    kn: 26n, kd: 25n  },  // +4%  / dot
    extreme: { id: 'extreme', label: 'SHEER',   kn: 27n, kd: 25n  },  // +8%  / dot
  };
  var PROFILE_ORDER = ['gentle', 'low', 'medium', 'high', 'extreme'];
  /* SHIPPED ON STEADY 2026-08-11 FOR THE 25x50 BOARD. Superseded as the default
   * by the XL-board note below, and kept in full because the reasoning and the
   * numbers are still correct for the board they were measured on. STEADY's
   * step is unchanged and it is still selectable.
   *
   * The ask was "people can walk straight to
   * the gate for a 1.40x" and "play a little longer to get the 96%". Both are
   * the same dial, and it is this one — NOT the 5000x cap, which only 0.0192%
   * of runs ever reach (identically in every profile, by the identity below).
   *
   * The maze fixes the shortest spawn->GATE route at 33 dots. What the profile
   * changes is what those same 33 dots are WORTH:
   *
   *   profile    33-dot gate rush   survives   median run
   *   STEADY       1.39x              69.1%      66 dots   ← ship
   *   STANDARD     1.90x              50.4%      34 dots
   *   STEEP        3.54x              27.1%      18 dots
   *   SHEER       11.85x               8.1%      10 dots
   *
   * RTP is untouched and cannot be touched by this: P_n = M[0]/M[n] makes
   * P_n * M[n] == 9600 an integer identity at every rung of every profile, so
   * all four are exactly 96.000000%. The step reshapes VARIANCE, never the edge.
   *
   * KNOWN TRADE-OFF, accepted: the gate rush gets safer (31% die, was 50%).
   * Making it pay 1.40x AND kill ~50% needs MORE DOTS on the gate route — a
   * maze.js topology change, which is a separate job with its own verify round.
   * Do not try to recover the danger by making the pursuer react to the player's
   * position: that is the declined proposal, and it is declined on arithmetic —
   * +0.1pp of positional edge compounds to ~149% RTP. */
  /* SHIPS ON SHALLOW (Tim, 2026-08-23) FOR THE XL BOARD.
   *
   * Tim's XL board carries 466 dots. On STEADY that is a ceiling of ~103x which
   * 0.93% of runs reach -- a board-clear fantasy, on a board built to be
   * cleared, that essentially nobody clears. The step is the only dial that
   * moves it, and it moves the chaser at the same time, because THEY ARE THE
   * SAME NUMBER: p_n = M[n-1]/M[n], so a rarer bust must mean a smaller dot.
   *
   *   step      bust/dot   median run   one board of 466   who clears it
   *   +0.25%      0.247%       259           3.23x             29.8%
   *   +0.5%       0.499%       130          10.27x              9.3%   <- ship
   *   +1%         0.989%        66          103.2x              0.93%
   *   +2%         1.960%        34           5000x              0.02%
   *
   * RTP is untouched and cannot be touched by this: P_n = M[0]/M[n] makes
   * P_n * M[n] == 9600 an integer identity at every rung of every profile, so
   * all five are exactly 96.000000%. The step reshapes VARIANCE, never the
   * edge. If the edge is ever meant to move, the one number is M[0] -- which
   * is also what walking out with zero dots pays -- and the lobby copy has to
   * move with it.
   *
   * The 5000x cap sits at rung 1707 on SHALLOW, which is 3.7 clears of the XL
   * board. That is only reachable if the board RE-LIGHTS when it is cleared.
   * Nothing in this file knows what a board is, so that is a board decision
   * and not a money one -- and it was still open when this shipped. */
  var DEFAULT_PROFILE = 'gentle';

  /**
   * Build the integer multiplier ladder for a profile.
   * M[0] = 9600; M[n] = round(M[n-1] * kn / kd); stop at the first rung that
   * would exceed the cap and CLAMP that rung to exactly MAX_WIN_BPS.
   *
   * Clamping the final rung DOWN makes the last step EASIER (p_N = M[N-1]/M[N]
   * is larger than the uniform step), which is the spec's cap rule. It is NOT
   * `min(M, cap)` clipping applied at payout time — that would make realized
   * RTP strategy-dependent and is nowhere in this file.
   */
  /* SEED RUNG. M[1] is pinned to 1.01x rather than following the uniform step,
   * for two reasons the spec asks for at once:
   *   • p_1 = 9600/10100 = 0.9505 ≤ 0.95, so the VERY FIRST dot already pays a
   *     profit (a uniform +2% start would leave you underwater until dot 3);
   *   • it puts a real ~4.95% chance of dying on dot one — the "some rounds
   *     were never winnable" bite, visible immediately.
   * A rung with a locally different p_n is explicitly permitted: it is folded
   * into P, not bolted on, so the RTP identity is untouched. */
  var SEED_RUNG_BPS = 10100n;

  function buildLadder(profile) {
    var p = PROFILES[profile];
    if (!p) throw new Error('swoobah: unknown volatility profile ' + String(profile));
    var M = [TARGET_RTP_BPS, SEED_RUNG_BPS];
    for (;;) {
      var prev = M[M.length - 1];
      // round-half-up; direction is irrelevant to RTP (the identity holds for
      // any increasing integer sequence) — it just makes a tidier paytable.
      var next = (prev * p.kn + p.kd / 2n) / p.kd;
      if (next <= prev) next = prev + 1n;            // fail-closed: must increase
      if (next >= MAX_WIN_BPS) { M.push(MAX_WIN_BPS); break; }
      M.push(next);
    }
    return M;
  }

  var LADDERS = {};
  for (var i = 0; i < PROFILE_ORDER.length; i++) {
    LADDERS[PROFILE_ORDER[i]] = buildLadder(PROFILE_ORDER[i]);
  }

  /** Multiplier in bps after `n` dots. Fail-closed above the cap rung. */
  function multiplierBps(n, profile) {
    var M = LADDERS[profile || DEFAULT_PROFILE];
    if (!M) throw new Error('swoobah: unknown profile');
    if (!Number.isInteger(n) || n < 0) throw new Error('swoobah: dot count must be a non-negative integer');
    return n >= M.length ? M[M.length - 1] : M[n];
  }

  /** Rungs in this profile (the dot count that reaches the 5000x cap). */
  function capRung(profile) { return LADDERS[profile || DEFAULT_PROFILE].length - 1; }

  /**
   * Survival probability of reaching n dots, as the EXACT rational
   * { num: M[0], den: M[n] }. Never evaluated as a float in the money path.
   */
  function survivalRational(n, profile) {
    return { num: TARGET_RTP_BPS, den: multiplierBps(n, profile) };
  }

  /** Per-dot survival for the n-th dot (1-based), exact: M[n-1] / M[n]. */
  function stepRational(n, profile) {
    if (n < 1) throw new Error('swoobah: dot index is 1-based');
    return { num: multiplierBps(n - 1, profile), den: multiplierBps(n, profile) };
  }

  /**
   * Resolve a round from a uniform draw. `uNum / U_DEN` is the draw as an exact
   * integer fraction (never a float — §4.3). Returns how many dots the player
   * SURVIVES; the dot at `survived + 1` is the one carrying the Warden.
   *
   *   survive n  ⟺  u < P_n  ⟺  uNum · M[n] < M[0] · U_DEN
   *
   * Pure integer comparison against the certified table. Monotone in n, so a
   * binary search is exact.
   */
  var U_DEN = 4294967296n;                // 2^32

  function resolveSurvived(uNum, profile) {
    if (typeof uNum !== 'bigint' || uNum < 0n || uNum >= U_DEN) {
      throw new Error('swoobah: draw out of band [0, 2^32)');
    }
    var M = LADDERS[profile || DEFAULT_PROFILE];
    var lo = 0, hi = M.length - 1, best = 0;
    var rhs = TARGET_RTP_BPS * U_DEN;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (uNum * M[mid] < rhs) { best = mid; lo = mid + 1; }
      else { hi = mid - 1; }
    }
    return best;
  }

  /**
   * Settlement. The ONE house-favoured truncation in the whole money path:
   * fractional lamports belong to the house. Everything upstream is exact.
   */
  function settleLamports(wagerLamports, mulBps) {
    if (typeof wagerLamports !== 'bigint' || wagerLamports < 0n) throw new Error('swoobah: bad wager');
    if (typeof mulBps !== 'bigint' || mulBps < 0n) throw new Error('swoobah: bad multiplier');
    return (wagerLamports * mulBps) / ONE_X_BPS;      // floor toward zero
  }

  // ── Display ───────────────────────────────────────────────────────────────
  function formatMultiplier(bps) {
    if (bps < 0n) return '0.00x';
    var whole = bps / ONE_X_BPS;
    /* THREE DECIMALS BELOW 10x. At the SHALLOW step two consecutive rungs are
     * 0.5% apart, and at two decimals 1.010x and 1.015x both printed '1.01x' --
     * 38 collisions in the first 600 rungs, so the HAUL panel showed the same
     * multiplier on two different rows with two different amounts of money next
     * to it. Display only; nothing in the payout path reads this. */
    if (bps < 100000n) {
      var thousandths = (bps % ONE_X_BPS) / 10n;
      return whole.toString() + '.' + thousandths.toString().padStart(3, '0') + 'x';
    }
    var hundredths = (bps % ONE_X_BPS) / 100n;
    return whole.toString() + '.' + hundredths.toString().padStart(2, '0') + 'x';
  }
  function formatUsd(lamports) {
    var neg = lamports < 0n, abs = neg ? -lamports : lamports;
    var whole = abs / LAMPORTS_PER_UNIT;
    var cents = ((abs % LAMPORTS_PER_UNIT) / 10000n).toString().padStart(2, '0');
    return (neg ? '-' : '') + whole.toString() + '.' + cents;
  }

  /** Milestone pips for the meter — fixed display scale, log-spaced. */
  var MILESTONES_BPS = [20000n, 50000n, 100000n, 500000n, 5000000n, 50000000n];
  var MILESTONE_LABELS = ['2x', '5x', '10x', '50x', '500x', '5000x'];

  /**
   * THE single projection function. The gauge fill, the needle, the pip
   * highlight, the in-maze gate charge and the audio tick ALL call this and
   * nothing computes its own position — the lesson Pulse paid for when its
   * SVG pips drifted from the live curve (pulseCurveCanvas.milestonePips.ts:6).
   * Log scale, because 1.00x → 5000.00x is hopeless linearly.
   * DISPLAY ONLY — never touches a payout.
   */
  function meterFrac(mulBps) {
    var x = Number(mulBps) / 10000;
    if (x <= 1) return 0;
    if (x >= 5000) return 1;
    /* PIECEWISE log. A single log(1..5000) crams 1x-10x — where virtually every
     * round actually lives — into the first 27% of the arc, so the needle
     * barely moves during normal play. Give 1x-10x the first HALF of the dial
     * and 10x-5000x the second half: the instrument reads where the player is,
     * and the tail still fits. */
    if (x <= 10) return 0.5 * (Math.log(x) / Math.log(10));
    return 0.5 + 0.5 * (Math.log(x / 10) / Math.log(500));
  }

  // ── Load-time drift gate (mirrors assayMath / vaultMath discipline) ───────
  /* ── THE GHOST CUT (XL board) ───────────────────────────────────────────
   *
   * A ghost does not kill. It knocks you CUT_RUNGS back down the same ladder.
   * At rung r a dot now has three outcomes instead of two:
   *
   *     climb -> r+1        cut -> cutTarget(r)        bust -> 0
   *
   * and the BUST probability is DERIVED so the value stays a martingale —
   * exactly the move the no-cut ladder already makes, with the cut folded in
   * rather than bolted on. So every stopping rule still returns M[0] = 96%.
   *
   * THERE IS ONE BUDGET AND THE GHOSTS AND THE BUSTER SHARE IT. Everything
   * the ghosts take, the Buster no longer has to. Measured on this ladder:
   *
   *     tik      max ghost rate before the Buster becomes unnecessary
   *     -5%          9.3% of dots
   *     -10%         4.8%
   *     -20%         2.4%
   *     to 1.00x     0.50%   <- i.e. that ghost IS the Buster, only softer
   *
   * Ship: -10% at 2% of dots. Buster falls 0.498% -> 0.290% a dot, the median
   * run goes 130 -> 238 dots (over half the board, so players finally see the
   * map), and a run takes ~4.8 tikken — constant pressure, recoverable in 21
   * dots. RTP is 96.000000% for ANY setting of these two; they buy pacing.
   *
   * IT IS EXACT IN INTEGERS. With W = gd*M[r+1] as the denominator:
   *     cut   c = gn * M[r+1]
   *     climb m = gd * M[r] - gn * M[cutTarget(r)]
   *     bust  b = W - m - c
   * then  m*M[r+1] + c*M[cut] == W*M[r]  is an IDENTITY, not a rounding.
   * Verified at all 1707 rungs, 0 with a negative bust weight. */
  var CUT_RUNGS = 21n;                    // -10% on the +0.5% ladder
  var GHOST_NUM = 2n, GHOST_DEN = 100n;   // a tik on 2% of dots

  /**
   * THE BOTTOM IS 0.00, NOT 0.96. A tik knocks you CUT_RUNGS down and clamps
   * at rung 0 — but a tik that finds you ALREADY on rung 0 kills you. There
   * is no safe floor to sit on, so being knocked down is dangerous rather
   * than liberating: at the bottom you have nothing left to lose, and that is
   * exactly where the ghost becomes lethal.
   *
   * The lethal zone is rung 0 and nothing above it, and that is arithmetic:
   * a lethal event costs 100% of bank, the budget above the seed rung is
   * 1 - M[r]/M[r+1] = 0.4975% of bank a dot, so a ghost on 2% of dots is four
   * times over budget there and the bust weight would go negative. Rung 0 is
   * the one place it fits: the seed rung jumps 0.96x -> 1.01x and affords
   * 4.95% a dot. Try to widen the zone and outcomeWeights throws.
   */
  function cutIsLethal(r) { return r === 0; }

  /** Where a surviving tik at rung r lands. */
  function cutTarget(r) { return r <= Number(CUT_RUNGS) ? 0 : r - Number(CUT_RUNGS); }

  /**
   * The three outcomes at rung r as exact integer weights over one
   * denominator. Fail-closed: throws if the ghosts are priced so heavily that
   * the bust weight would go negative (which would mean the tik alone already
   * pays for the edge and the Buster is unaffordable).
   */
  function outcomeWeights(r, profile) {
    if (!Number.isInteger(r) || r < 0) throw new Error('swoobah: rung must be a non-negative integer');
    var cap = capRung(profile);
    if (r >= cap) throw new Error('swoobah: no outcome at or past the cap rung — the round auto-cashes');
    var up = multiplierBps(r + 1, profile);
    var here = multiplierBps(r, profile);
    /* a lethal tik contributes NOTHING to the player's expectation, which is
     * what makes rung 0 affordable at all */
    var back = cutIsLethal(r) ? 0n : multiplierBps(cutTarget(r), profile);
    var total = GHOST_DEN * up;
    var cut = GHOST_NUM * up;
    var climb = GHOST_DEN * here - GHOST_NUM * back;
    var bust = total - climb - cut;
    if (bust < 0n) {
      throw new Error('swoobah: ghost tik is unaffordable at rung ' + r +
        ' (' + GHOST_NUM + '/' + GHOST_DEN + ' at -' + CUT_RUNGS + ' rungs)');
    }
    return { climb: climb, cut: cut, bust: bust, total: total };
  }

  var CLIMB = 'climb', CUT = 'cut', BUST = 'bust';

  /**
   * Resolve ONE dot from a uniform draw in [0, 2^32). Pure integer comparison
   * against the weights above — no float, no division.
   */
  function outcomeFor(uNum, r, profile) {
    if (typeof uNum !== 'bigint' || uNum < 0n || uNum >= U_DEN) {
      throw new Error('swoobah: draw out of band [0, 2^32)');
    }
    var w = outcomeWeights(r, profile);
    var x = uNum * w.total;
    if (x < w.climb * U_DEN) return CLIMB;
    if (x < (w.climb + w.cut) * U_DEN) return CUT;
    return BUST;
  }

  /** The rung a dot moves you to. BUST is terminal and is not a rung. */
  function rungAfter(r, outcome) {
    if (outcome === CUT && cutIsLethal(r)) {
      throw new Error('swoobah: a tik on rung 0 is lethal — it has no rung, ask cutIsLethal first');
    }
    if (outcome === CLIMB) return r + 1;
    if (outcome === CUT) return cutTarget(r);
    throw new Error('swoobah: bust has no rung');
  }

  function selfCheck() {
    for (var pi = 0; pi < PROFILE_ORDER.length; pi++) {
      var id = PROFILE_ORDER[pi];
      var M = LADDERS[id], p = PROFILES[id];
      if (M[0] !== TARGET_RTP_BPS) throw new Error('swoobah: ' + id + ' M[0] != 9600');
      if (M[M.length - 1] !== MAX_WIN_BPS) throw new Error('swoobah: ' + id + ' does not end at the 5000x cap');

      /* WHAT USED TO BE HERE COULD NOT FAIL.
       *
       * Two checks ran at every rung:
       *   survivalRational(n).num * M[n] === 9600 * survivalRational(n).den
       *   stepRational(n).num      * M[n] === M[n-1] * stepRational(n).den
       * Both sides of each are derived from the same M, so they expand to
       * 9600*M[n] === 9600*M[n] and M[n-1]*M[n] === M[n-1]*M[n]. They were
       * green for ANY strictly increasing array, including a corrupted one --
       * measured: setting one rung to a wrong but still-increasing value left
       * the whole self-check passing.
       *
       * P_n * M[n] == 9600 and p_n * M[n] == M[n-1] are THEOREMS about how
       * survivalRational and stepRational are defined ten lines above. They
       * are exactly true and nothing at runtime can make them truer. What CAN
       * go wrong is the ladder not being the one kn/kd produces -- so the
       * ladder is rebuilt here by a second copy of the recipe that never reads
       * LADDERS, and compared rung by rung. That has teeth. */
      var ref = [TARGET_RTP_BPS, SEED_RUNG_BPS];
      for (;;) {
        var prevR = ref[ref.length - 1];
        var nextR = (prevR * p.kn + p.kd / 2n) / p.kd;
        if (nextR <= prevR) nextR = prevR + 1n;
        if (nextR >= MAX_WIN_BPS) { ref.push(MAX_WIN_BPS); break; }
        ref.push(nextR);
      }
      if (ref.length !== M.length) {
        throw new Error('swoobah: ' + id + ' has ' + M.length + ' rungs, the ' +
          p.kn + '/' + p.kd + ' step gives ' + ref.length);
      }
      for (var n = 1; n < M.length; n++) {
        // strictly increasing ⇒ every step probability is < 1 (real risk)
        if (M[n] <= M[n - 1]) throw new Error('swoobah: ' + id + ' ladder not strictly increasing at ' + n);
        if (M[n] !== ref[n]) {
          throw new Error('swoobah: ' + id + ' rung ' + n + ' is ' + M[n] + ', the ' +
            p.kn + '/' + p.kd + ' step says ' + ref[n]);
        }
        // the accessor the game actually calls must agree with the array
        if (multiplierBps(n, id) !== ref[n]) {
          throw new Error('swoobah: multiplierBps disagrees with the ' + id + ' ladder at rung ' + n);
        }
      }
      // cap identity: P_N == R / C
      var PN = survivalRational(M.length - 1, id);
      if (PN.num * MAX_WIN_BPS !== TARGET_RTP_BPS * PN.den) {
        throw new Error('swoobah: cap identity broken for ' + id);
      }
    }
    /* THE CUT IS A MARTINGALE AT EVERY RUNG, in exact integers:
     *     climb*M[r+1] + cut*M[cutTarget(r)] + bust*0 == total*M[r]
     * Unlike the identity this replaced, both sides are NOT derived from one
     * another — climb/cut/bust come from the weights, M from the ladder — so
     * this one can actually fail. It is checked on the shipping profile at
     * every rung, and spot-checked on the rest. */
    for (var ci = 0; ci < PROFILE_ORDER.length; ci++) {
      var cid = PROFILE_ORDER[ci];
      var ccap = capRung(cid);
      var stride = cid === DEFAULT_PROFILE ? 1 : 7;
      for (var cr = 0; cr < ccap; cr += stride) {
        var w = outcomeWeights(cr, cid);
        if (w.climb + w.cut + w.bust !== w.total) {
          throw new Error('swoobah: cut weights do not sum at ' + cid + ' rung ' + cr);
        }
        if (w.climb <= 0n || w.cut <= 0n || w.bust < 0n) {
          throw new Error('swoobah: cut weight out of range at ' + cid + ' rung ' + cr);
        }
        var land = cutIsLethal(cr) ? 0n : multiplierBps(cutTarget(cr), cid);
        if (w.climb * multiplierBps(cr + 1, cid) + w.cut * land
            !== w.total * multiplierBps(cr, cid)) {
          throw new Error('swoobah: cut martingale broken at ' + cid + ' rung ' + cr);
        }
      }
    }
    /* THE BOTTOM IS LETHAL, AND IT IS AFFORDABLE. Both halves are checked:
     * rung 0 must price the tik as worth nothing (so it is death), and the
     * rung above it must NOT (so the lethal zone did not creep upward). */
    for (var li = 0; li < PROFILE_ORDER.length; li++) {
      var lid = PROFILE_ORDER[li];
      if (!cutIsLethal(0)) throw new Error('swoobah: rung 0 must be lethal');
      if (cutIsLethal(1)) throw new Error('swoobah: the lethal zone must be rung 0 only');
      var w0 = outcomeWeights(0, lid);
      /* at rung 0 the tik pays the player nothing, so climb alone must carry it */
      if (w0.climb * multiplierBps(1, lid) !== w0.total * multiplierBps(0, lid)) {
        throw new Error('swoobah: lethal-bottom martingale broken for ' + lid);
      }
      if (w0.bust <= 0n) {
        throw new Error('swoobah: rung 0 must still leave room for the Buster on ' + lid);
      }
    }

    /* and the draw maps onto those weights without a gap or an overlap */
    if (outcomeFor(0n, 100, DEFAULT_PROFILE) !== CLIMB) {
      throw new Error('swoobah: u=0 must climb');
    }
    if (outcomeFor(U_DEN - 1n, 100, DEFAULT_PROFILE) !== BUST) {
      throw new Error('swoobah: u->1 must bust');
    }

    // settlement spot check: 10.00 wager x 1.9584x = 19.58 (floored)
    var pay = settleLamports(10000000n, 19584n);
    if (pay !== 19584000n) throw new Error('swoobah: settle drift, got ' + pay);
    // resolution boundary: u = 0 must survive every rung; u just under 1 busts at 0
    if (resolveSurvived(0n, DEFAULT_PROFILE) !== capRung(DEFAULT_PROFILE)) {
      throw new Error('swoobah: u=0 must ride to the cap');
    }
    if (resolveSurvived(U_DEN - 1n, DEFAULT_PROFILE) !== 0) {
      throw new Error('swoobah: u→1 must bust on the first dot');
    }
    /* AND IT AGREES WITH THE LADDER AT REAL RUNGS, not only at the two ends.
     * For rung n the last draw that still survives it is the largest u with
     * u*M[n] < 9600*U_DEN, and one more must not survive it. Endpoints alone
     * would pass on a resolver that ignored every rung in between. */
    for (var qi = 0; qi < PROFILE_ORDER.length; qi++) {
      var qid = PROFILE_ORDER[qi], QM = LADDERS[qid];
      var probes = [1, QM.length >> 2, QM.length >> 1, QM.length - 1];
      for (var pj = 0; pj < probes.length; pj++) {
        var rung = probes[pj];
        var lastOk = (TARGET_RTP_BPS * U_DEN + QM[rung] - 1n) / QM[rung] - 1n;
        if (resolveSurvived(lastOk, qid) < rung) {
          throw new Error('swoobah: ' + qid + ' resolve should survive rung ' + rung);
        }
        if (lastOk + 1n < U_DEN && resolveSurvived(lastOk + 1n, qid) >= rung) {
          throw new Error('swoobah: ' + qid + ' resolve should NOT survive rung ' + rung);
        }
      }
    }
  }
  selfCheck();

  root.SwoobahMath = {
    ONE_X_BPS: ONE_X_BPS, TARGET_RTP_BPS: TARGET_RTP_BPS, MAX_WIN_BPS: MAX_WIN_BPS,
    LAMPORTS_PER_UNIT: LAMPORTS_PER_UNIT, U_DEN: U_DEN,
    PROFILES: PROFILES, PROFILE_ORDER: PROFILE_ORDER, DEFAULT_PROFILE: DEFAULT_PROFILE,
    LADDERS: LADDERS, multiplierBps: multiplierBps, capRung: capRung,
    survivalRational: survivalRational, stepRational: stepRational,
    resolveSurvived: resolveSurvived, settleLamports: settleLamports,
    CUT_RUNGS: CUT_RUNGS, GHOST_NUM: GHOST_NUM, GHOST_DEN: GHOST_DEN,
    CLIMB: CLIMB, CUT: CUT, BUST: BUST,
    cutTarget: cutTarget, cutIsLethal: cutIsLethal, outcomeWeights: outcomeWeights,
    outcomeFor: outcomeFor, rungAfter: rungAfter,
    formatMultiplier: formatMultiplier, formatUsd: formatUsd,
    MILESTONES_BPS: MILESTONES_BPS, MILESTONE_LABELS: MILESTONE_LABELS,
    meterFrac: meterFrac, selfCheck: selfCheck,
  };
})(typeof window !== 'undefined' ? window : globalThis);
