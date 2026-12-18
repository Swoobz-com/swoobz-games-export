/* WACKER MOLE — ROUND MACHINE (the dealer). Pure, no DOM. globalThis.WackerRound
 *
 * One round = drop a stake, then a sequence of BEATS. On each beat some of the
 * crew pop out of the holes; each one carries the multiplier you will be at if
 * you whack it clean. You may:
 *
 *   WHACK a hole   — resolves at the published chance B/T. Clean → B becomes T.
 *                    Fox → the round is over and the stake is gone.
 *   SKIP           — nobody gets hit, the crew duck, a new beat is dealt.
 *                    Always free. It is how you decline a menu you don't like.
 *   COLLECT        — settle at the current bank. Always available.
 *
 * TWO INDEPENDENT RNG STREAMS. Offer generation and whack resolution never
 * share a stream, so what you are offered can carry no information about
 * whether it is a fox. The seed reproduces both exactly.
 *
 * NOTHING in this file may change RTP — it only deals menus. That is a testable
 * claim, not a comment: validate.mjs flattens every tier weight to 1, changes
 * the hole count and the offers-per-beat, and re-derives 96.000000%.
 */
(function (root) {
  'use strict';

  var M = root.WackerMath;
  if (!M) throw new Error('wacker: round.js needs math.js first');

  var DEFAULT_HOLES = 9;
  var DEFAULT_OFFERS = 3;
  var LOW_GUARANTEE_TRIES = 16;   // bounded; a deterministic fallback follows

  /* Stream separation. Different constants, so the two streams cannot be the
   * same sequence for any seed. */
  var STREAM_OFFERS = 0xA5A5A5A5A5A5A5A5n;
  var STREAM_RESOLVE = 0x5A5A5A5A5A5A5A5An;

  function Round(opts) {
    opts = opts || {};
    var seed = opts.seed === undefined ? 'wacker' : opts.seed;
    var seed64 = (typeof seed === 'bigint') ? seed : M.seedFromString(seed);

    this.seedLabel = String(seed);
    this.seed64 = seed64;
    this.stakeUnits = opts.stakeUnits === undefined ? 1n * M.UNITS_PER_COIN : BigInt(opts.stakeUnits);
    this.holes = opts.holes || DEFAULT_HOLES;
    this.offersPerBeat = opts.offersPerBeat || DEFAULT_OFFERS;
    if (this.offersPerBeat > M.TIERS.length) throw new Error('wacker: more offers than tiers');
    if (this.offersPerBeat > this.holes) throw new Error('wacker: more offers than holes');

    /* `lean` drops the receipt log only. It must not change a single outcome —
     * validate.mjs replays lean and full side by side on the same seed and
     * requires identical banks, draws and payouts. */
    this.lean = !!opts.lean;

    /* Both stream seeds are PUBLISHED on the round, not just used. A verifier
     * needs them to replay, and a gate needs them to prove the two streams are
     * not the same stream — which cannot be seen from the live rng objects,
     * because the constructor deals a beat before anyone can look at them. */
    this.seedOffers = (seed64 ^ STREAM_OFFERS) & 0xFFFFFFFFFFFFFFFFn;
    this.seedResolve = (seed64 ^ STREAM_RESOLVE) & 0xFFFFFFFFFFFFFFFFn;
    this.rngOffers = new M.Rng(this.seedOffers);
    this.rngResolve = new M.Rng(this.seedResolve);

    this.bank = M.START_CMUL;
    this.beat = 0;
    this.status = 'live';         // 'live' | 'busted' | 'collected'
    this.payoutUnits = 0n;
    this.history = [];
    this.offers = [];

    /* THE BLIND CLIMB. See the long note in math.js for why the unlock is keyed
     * to the BANK rather than to a streak, and why the whole feature is
     * EV-neutral. State only — none of it may move a payout. */
    this.bonusUsed = false;       // once per round, so it stays an event
    this.inBonus = false;
    this.bonusEntryBank = 0n;
    this.bonusPopsLeft = 0;

    this.deal();
  }

  /* Progress toward the unlock, 0..1. Presentation only — the meter is a VIEW
   * of the bank, which is exactly why it cannot be farmed. */
  Round.prototype.meterFrac = function () {
    if (this.bonusUsed || this.inBonus) return 1;
    var span = Number(M.BONUS_AT_CMUL - M.START_CMUL);
    var got = Number(this.bank - M.START_CMUL);
    if (got <= 0) return 0;
    return got >= span ? 1 : got / span;
  };

  Round.prototype.bonusAvailable = function () {
    return this.status === 'live' && !this.inBonus && !this.bonusUsed &&
           this.bank >= M.BONUS_AT_CMUL && this.bank < M.MAX_WIN_CMUL;
  };

  /* Entering is a CHOICE and it consumes no resolution draw — like a skip, it
   * only re-deals. The bank is not banked: it goes back on the table, which is
   * what keeps the feature EV-neutral. */
  Round.prototype.enterBonus = function () {
    if (!this.bonusAvailable()) throw new Error('wacker: bonus not available');
    this.inBonus = true;
    this.bonusUsed = true;
    this.bonusEntryBank = this.bank;
    this.bonusPopsLeft = M.BONUS_POPS;
    if (!this.lean) this.history.push({
      beat: this.beat, action: 'bonus-enter', bankBefore: this.bank, bankAfter: this.bank,
    });
    this.beat++;
    this.deal();
    return { bank: this.bank, popsLeft: this.bonusPopsLeft };
  };

  /* The ceiling, published up front — BEFORE the player commits, not after.
   * Takes an explicit bank so the UI can show "up to X" while the offer is
   * still just an offer, which is the moment the number actually matters. */
  Round.prototype.bonusCeilingFrom = function (bank) {
    var b = bank;
    for (var i = 0; i < M.BONUS_POPS; i++) {
      var t = M.offerTarget(b, M.BONUS_STEP);
      if (t === null) break;
      b = t;
    }
    return b;
  };
  Round.prototype.bonusCeiling = function () {
    return this.bonusCeilingFrom(this.bonusEntryBank);
  };

  /* ── dealing ────────────────────────────────────────────────────────────── */

  /* Weighted sample of N DISTINCT tiers, then a guarantee: at least one of them
   * is a low tier, so a cautious player always has a move and is never forced to
   * either take a coin-flip or skip. Enforced by rejection with a bounded loop
   * and a deterministic fallback — never by an unbounded while. */
  Round.prototype.pickTiers = function () {
    var n = this.offersPerBeat, i, chosen;
    for (var tries = 0; tries < LOW_GUARANTEE_TRIES; tries++) {
      var pool = M.TIERS.slice();
      chosen = [];
      for (i = 0; i < n; i++) {
        var pick = this.rngOffers.pickWeighted(pool, function (t) { return t.weight; });
        chosen.push(pick);
        pool.splice(pool.indexOf(pick), 1);
      }
      for (i = 0; i < chosen.length; i++) {
        if (M.LOW_TIERS.indexOf(chosen[i].id) !== -1) return chosen;
      }
    }
    chosen[0] = M.TIER_BY_ID.safe;   // deterministic fallback, still n distinct
    return chosen;
  };

  Round.prototype.pickHoles = function (n) {
    var pool = [], i;
    for (i = 0; i < this.holes; i++) pool.push(i);
    var out = [];
    for (i = 0; i < n; i++) {
      var idx = Number(this.rngOffers.uniformBelow(BigInt(pool.length)));
      out.push(pool[idx]);
      pool.splice(idx, 1);
    }
    return out;
  };

  Round.prototype.deal = function () {
    if (this.status !== 'live') { this.offers = []; return; }
    if (this.bank >= M.MAX_WIN_CMUL) { this.offers = []; return; }

    /* IN THE BONUS the whole board fills: one crew per remaining pop, every one
     * on the same CLIMB step. Because the step is a fixed ratio, each offer's
     * published chance is the same ~92.6% whatever the hidden bank is — which is
     * how the total can be concealed while the odds stay fully disclosed. */
    if (this.inBonus) {
      var target = M.offerTarget(this.bank, M.BONUS_STEP);
      if (target === null || this.bonusPopsLeft <= 0) { this.endBonus(); return this.deal(); }
      var ch = M.chance(this.bank, target);
      var pool = this.pickHoles(Math.min(this.bonusPopsLeft, this.holes));
      var bonusOffers = [];
      for (var b = 0; b < pool.length; b++) {
        bonusOffers.push({
          hole: pool[b], tier: M.BONUS_STEP.id, label: M.BONUS_STEP.label,
          target: target, chanceNum: ch.num, chanceDen: ch.den, bonus: true,
        });
      }
      this.offers = bonusOffers;
      return;
    }

    var tiers = this.pickTiers();
    var holes = this.pickHoles(tiers.length);
    var offers = [];
    for (var i = 0; i < tiers.length; i++) {
      var target = M.offerTarget(this.bank, tiers[i]);
      var c = M.chance(this.bank, target);
      offers.push({
        hole: holes[i], tier: tiers[i].id, label: tiers[i].label,
        target: target, chanceNum: c.num, chanceDen: c.den,
      });
    }
    this.offers = offers;
  };

  Round.prototype.offerAt = function (hole) {
    for (var i = 0; i < this.offers.length; i++) if (this.offers[i].hole === hole) return this.offers[i];
    return null;
  };

  /* ── actions ────────────────────────────────────────────────────────────── */

  Round.prototype.whack = function (hole) {
    if (this.status !== 'live') throw new Error('wacker: round is over');
    var offer = this.offerAt(hole);
    if (!offer) throw new Error('wacker: nobody is up in that hole');

    var u = this.rngResolve.uniformBelow(offer.target);
    var survived = M.whackSurvives(this.bank, offer.target, u);
    var before = this.bank;

    if (!this.lean) this.history.push({
      beat: this.beat, action: 'whack', hole: hole, tier: offer.tier,
      bankBefore: before, target: offer.target,
      chanceNum: offer.chanceNum, chanceDen: offer.chanceDen,
      u: u, survived: survived, bankAfter: survived ? offer.target : 0n,
      offers: this.offers.slice(),
    });

    this.beat++;
    if (survived) {
      this.bank = offer.target;
      if (this.inBonus) {
        this.bonusPopsLeft--;
        if (this.bonusPopsLeft <= 0) this.endBonus();
      }
      if (this.bank >= M.MAX_WIN_CMUL) return this.collect('cap');
      this.deal();
    } else {
      this.bank = 0n;
      this.status = 'busted';
      this.payoutUnits = 0n;
      this.offers = [];
    }
    return { survived: survived, bank: this.bank, status: this.status, u: u, target: offer.target };
  };

  /* Leaving the climb — because the pops ran out, or the cap was hit. It only
   * clears state and reveals; it never touches the bank or the payout. */
  Round.prototype.endBonus = function () {
    if (!this.inBonus) return;
    this.inBonus = false;
    this.bonusPopsLeft = 0;
    if (!this.lean) this.history.push({
      beat: this.beat, action: 'bonus-end', bankBefore: this.bank, bankAfter: this.bank,
      entry: this.bonusEntryBank,
    });
  };

  /* Inside the climb a skip means STEP DOWN — you stop climbing and keep the
   * bank you have. That is deliberate: it gives the idle rule something safe to
   * do (a player who walks away mid-climb must not be left standing on a live
   * stake), and it keeps "do nothing" from ever being a way to lose. */
  Round.prototype.skip = function () {
    if (this.status !== 'live') throw new Error('wacker: round is over');
    var leaving = this.inBonus;
    if (!this.lean) this.history.push({
      beat: this.beat, action: leaving ? 'bonus-leave' : 'skip',
      bankBefore: this.bank, bankAfter: this.bank, offers: this.offers.slice(),
    });
    if (leaving) this.endBonus();
    this.beat++;
    this.deal();
    return { bank: this.bank, status: this.status };
  };

  Round.prototype.collect = function (reason) {
    if (this.status !== 'live') throw new Error('wacker: round is over');
    this.status = 'collected';
    this.payoutUnits = M.settleUnits(this.stakeUnits, this.bank);
    this.offers = [];
    if (!this.lean) this.history.push({
      beat: this.beat, action: 'collect', reason: reason || 'player',
      bankBefore: this.bank, bankAfter: this.bank, payoutUnits: this.payoutUnits,
    });
    return { bank: this.bank, status: this.status, payoutUnits: this.payoutUnits };
  };

  /* ── receipt (Glass Box) ────────────────────────────────────────────────── */
  Round.prototype.receipt = function () {
    var lines = [];
    lines.push('seed        ' + this.seedLabel + '  (0x' + this.seed64.toString(16) + ')');
    lines.push('stake       ' + M.formatUnits(this.stakeUnits));
    for (var i = 0; i < this.history.length; i++) {
      var h = this.history[i];
      if (h.action === 'whack') {
        lines.push(
          'beat ' + String(h.beat).padStart(2) + '  WHACK ' + h.tier.toUpperCase().padEnd(6) +
          ' ' + M.formatX(h.bankBefore) + ' -> ' + M.formatX(h.target) +
          '  p=' + h.chanceNum + '/' + h.chanceDen + ' (' + M.formatPct(h.chanceNum, h.chanceDen) + ')' +
          '  u=' + h.u + '  ' + (h.survived ? 'CLEAN' : 'FOX'));
      } else if (h.action === 'skip') {
        lines.push('beat ' + String(h.beat).padStart(2) + '  SKIP         ' + M.formatX(h.bankBefore));
      } else if (h.action === 'bonus-enter') {
        lines.push('beat ' + String(h.beat).padStart(2) + '  CLIMB IN     ' + M.formatX(h.bankBefore) + '  goes back on the table');
      } else if (h.action === 'bonus-leave') {
        lines.push('beat ' + String(h.beat).padStart(2) + '  CLIMB OUT    ' + M.formatX(h.bankBefore));
      } else if (h.action === 'bonus-end') {
        lines.push('beat ' + String(h.beat).padStart(2) + '  CLIMB DONE   ' + M.formatX(h.entry) + ' -> ' + M.formatX(h.bankAfter));
      } else {
        lines.push('beat ' + String(h.beat).padStart(2) + '  COLLECT ' + (h.reason === 'cap' ? '(cap) ' : '      ') +
          M.formatX(h.bankBefore) + '  pays ' + M.formatUnits(h.payoutUnits));
      }
    }
    return lines.join('\n');
  };

  root.WackerRound = { Round: Round, DEFAULT_HOLES: DEFAULT_HOLES, DEFAULT_OFFERS: DEFAULT_OFFERS };
})(typeof window !== 'undefined' ? window : globalThis);
