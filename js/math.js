/* Maze Runner — GLASS BRIDGE money engine (pure, no DOM). Exposes window.MazeMath
 *
 * One board, no difficulty modes — the RISK is self-selected: pioneer a scary board for a
 * big multiplier step, or follow/cash to play safe. The model stays FAIR by construction:
 * every safe PIONEER step multiplies your running multiplier by 1/q (q = the real odds you
 * beat), and RTP is folded in once at cash-out. Each step is EV-neutral (q·1/q = 1), so the
 * edge is exactly (1−RTP) no matter how deep you go or when you stop. FOLLOWING a proven tile
 * is guaranteed safe and pays nothing (factor 1) — the pioneer already claimed that reward.
 *
 * Money is integer cents. Values are truncated (Math.floor) at three points on the money path —
 * displayMultBps() (the shown multiplier), wtaPayoutBps() (the WTA win multiplier) and
 * settleCents() (final payout). Every floor rounds DOWN, so each is a sub-cent house-favored
 * truncation stacked on top of the (1−RTP) edge; none can ever pay the player more than exact.
 */
(function () {
  'use strict';

  var ONE_X_BPS = 10000;   // 1.00x
  var RTP_BPS = 9650;      // 96.5% return-to-player
  var SECTIONS = 9;        // S1..S9 down to the GOAL
  var TILES = 5;           // panels per section

  // Bombs hidden among the currently-fresh (unknown) tiles. Ramps with depth AND with how
  // "shoved" the board is (each pick reshuffles + adds danger) — so pioneering later is harder.
  // Always leaves at least one safe fresh tile (q > 0) and, while there are ≥2 fresh, ≥1 bomb.
  //
  // DIFFICULTY (R11): these ramp constants are the ONLY difficulty lever. The model stays FAIR in
  // EVERY mode BY CONSTRUCTION — pioneerFactor = freshTotal/safe exactly cancels the survival odds
  // and RTP is folded in once at cash-out — so more/fewer traps only reshapes VARIANCE (win% and
  // the multiplier-step size), never the 96.5% edge. NORMAL's constants are the pre-R11 formula
  // (BOMB_BASE=1 / SEC_RAMP=0.45 / SHV_RAMP=0.40) verbatim, so with the default param every legacy
  // call site is bit-identical.
  var DIFF = {
    easy:   { base: 1, sec: 0.25, shv: 0.20 },   // fewer traps · smaller steps
    normal: { base: 1, sec: 0.45, shv: 0.40 },   // == legacy BOMB_BASE / SEC_RAMP / SHV_RAMP
    hard:   { base: 2, sec: 0.60, shv: 0.50 },   // more traps · bigger steps
  };
  var DIFFICULTIES = ['easy', 'normal', 'hard'];
  // unknown/absent difficulty coerces to NORMAL (the safe, legacy-identical default)
  function coerceDiff(difficulty) { return Object.prototype.hasOwnProperty.call(DIFF, difficulty) ? difficulty : 'normal'; }
  function bombCountFor(section, shoveStep, freshTotal, difficulty) {
    if (freshTotal <= 1) return 0;             // a lone fresh tile MUST be safe (no forced death)
    var d = DIFF[coerceDiff(difficulty)];
    var raw = d.base + Math.floor(section * d.sec) + Math.floor(shoveStep * d.shv);
    return Math.max(1, Math.min(raw, freshTotal - 1));
  }

  // Fair pioneer step factor (the 1/q). Pure float — accumulates the running multiplier.
  function pioneerFactor(freshTotal, bombCount) {
    var safe = freshTotal - bombCount;
    if (safe <= 0) return 1;
    return freshTotal / safe;
  }
  // FOLLOW a proven tile: guaranteed safe, no reward.
  var followFactor = 1;

  // Accumulated raw multiplier → CASHABLE multiplier (bps), RTP folded in.
  function displayMultBps(rawFactor) { return Math.floor(RTP_BPS * rawFactor); }

  // ---- WINNER-TAKES-ALL (pot mode) ----
  // Every seat antes the SAME stake into one pot; bombs stay CONSTANT every section (no ramp)
  // — it's pure attrition until one survivor is left. The survivor takes the pot minus the
  // house edge. FAIR by symmetry: with a uniform-random start (the spinner), every seat is the
  // last-standing with probability 1/N, so paying pot×RTP makes the human's RTP exactly 96.5%.
  var WTA_TILES = 5;          // panels per glass-bridge section
  var WTA_BOMBS = 1;          // bombs per section — CONSTANT (never harder deeper)
  // pot the winner claims, as a multiplier of their OWN stake (bps). field × RTP.
  function wtaPayoutBps(fieldSize) { return Math.floor(RTP_BPS * Math.max(1, fieldSize)); }
  // total pot in cents (every seat antes the same stake)
  function wtaPotCents(fieldSize, stakeCents) { return Math.max(1, fieldSize) * stakeCents; }
  // odds a single pioneer beats one section (survival probability q)
  function wtaSurviveProb() { return (WTA_TILES - WTA_BOMBS) / WTA_TILES; }

  function settleCents(wagerCents, displayBps) {
    if (!Number.isFinite(wagerCents) || wagerCents < 0) throw new Error('bad wager');
    if (!Number.isFinite(displayBps) || displayBps < 0) throw new Error('bad mult');
    return Math.floor((wagerCents * displayBps) / ONE_X_BPS);
  }

  function formatX(bps) {
    var x = bps / ONE_X_BPS;
    return (x >= 100 ? x.toFixed(0) : x.toFixed(2)) + 'x';
  }
  function formatMoney(cents) {
    var neg = cents < 0, v = Math.abs(cents) / 100;
    return (neg ? '-' : '') + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // ---- load-time self-check: throws on drift ----
  (function selfCheck() {
    var F = 5, B = 2, q = (F - B) / F, fac = pioneerFactor(F, B);
    if (Math.abs(q * fac - 1) > 1e-9) throw new Error('pioneer EV drift');
    if (followFactor !== 1) throw new Error('follow must be a no-op factor');
    if (displayMultBps(1) !== RTP_BPS) throw new Error('RTP fold drift');
    if (bombCountFor(8, 5, 1) !== 0) throw new Error('lone fresh tile must be safe');
    for (var s = 0; s < SECTIONS; s++) for (var sh = 0; sh < 8; sh++)
      for (var ft = 2; ft <= TILES; ft++) {
        var b = bombCountFor(s, sh, ft);
        if (b < 1 || b > ft - 1) throw new Error('bomb clamp drift ft=' + ft);
      }
    // ---- DIFFICULTY ramps (R11) ----
    // (a) every mode leaves a safe fresh tile AND ≥1 bomb across the whole board space
    for (var di = 0; di < DIFFICULTIES.length; di++) {
      var dk = DIFFICULTIES[di];
      for (var ds = 0; ds <= 8; ds++) for (var dsh = 0; dsh <= 7; dsh++)
        for (var dft = 2; dft <= TILES; dft++) {
          var db = bombCountFor(ds, dsh, dft, dk);
          if (db < 1 || db > dft - 1) throw new Error('difficulty clamp drift ' + dk + ' ft=' + dft);
        }
    }
    // (b) NORMAL == legacy: values computed by hand from the pre-R11 formula
    //     raw = 1 + floor(section*0.45) + floor(shove*0.40), clamped to [1, fresh-1].
    //     The default param, explicit 'normal', and any unknown value MUST all match.
    var NORMAL_TABLE = [
      [0, 0, 5, 1], [2, 1, 5, 1], [4, 2, 5, 2], [8, 5, 5, 4],
      [3, 0, 5, 2], [5, 3, 5, 4], [6, 4, 4, 3], [0, 0, 2, 1],
    ];
    for (var ni = 0; ni < NORMAL_TABLE.length; ni++) {
      var row = NORMAL_TABLE[ni], want = row[3];
      if (bombCountFor(row[0], row[1], row[2], 'normal') !== want) throw new Error('NORMAL legacy drift at ' + row.slice(0, 3));
      if (bombCountFor(row[0], row[1], row[2]) !== want) throw new Error('NORMAL default-param drift at ' + row.slice(0, 3));
      if (bombCountFor(row[0], row[1], row[2], 'bogus') !== want) throw new Error('NORMAL coerce drift at ' + row.slice(0, 3));
    }
    // (c) monotone ramp everywhere: easy <= normal <= hard (the honest difficulty direction)
    for (var cs = 0; cs <= 8; cs++) for (var csh = 0; csh <= 7; csh++)
      for (var cft = 2; cft <= TILES; cft++) {
        var be = bombCountFor(cs, csh, cft, 'easy'),
            bn = bombCountFor(cs, csh, cft, 'normal'),
            bh = bombCountFor(cs, csh, cft, 'hard');
        if (!(be <= bn && bn <= bh)) throw new Error('difficulty ramp order broke at ' + [cs, csh, cft]);
      }
    // (d) lone / empty fresh tile is safe in EVERY mode (never a forced death)
    for (var li = 0; li < DIFFICULTIES.length; li++) {
      if (bombCountFor(8, 5, 1, DIFFICULTIES[li]) !== 0) throw new Error('lone fresh must be safe ' + DIFFICULTIES[li]);
      if (bombCountFor(0, 0, 0, DIFFICULTIES[li]) !== 0) throw new Error('empty fresh must be 0 ' + DIFFICULTIES[li]);
    }
    // winner-takes-all: pot multiple = field × RTP, and one live bomb keeps q > 0
    if (wtaPayoutBps(8) !== RTP_BPS * 8) throw new Error('WTA payout drift');
    if (wtaPotCents(4, 5000) !== 20000) throw new Error('WTA pot drift');
    if (!(WTA_BOMBS >= 1 && WTA_BOMBS < WTA_TILES)) throw new Error('WTA bomb count out of range');
  })();

  window.MazeMath = {
    ONE_X_BPS: ONE_X_BPS, RTP_BPS: RTP_BPS, SECTIONS: SECTIONS, TILES: TILES,
    bombCountFor: bombCountFor, pioneerFactor: pioneerFactor, followFactor: followFactor,
    DIFF: DIFF, DIFFICULTIES: DIFFICULTIES, coerceDiff: coerceDiff,
    displayMultBps: displayMultBps, settleCents: settleCents,
    formatX: formatX, formatMoney: formatMoney,
    // winner-takes-all
    WTA_TILES: WTA_TILES, WTA_BOMBS: WTA_BOMBS,
    wtaPayoutBps: wtaPayoutBps, wtaPotCents: wtaPotCents, wtaSurviveProb: wtaSurviveProb,
  };
})();
