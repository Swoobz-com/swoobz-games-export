# My own figure table vs exact (verify-p6-money)

Derived by `exact-vs-printed.mjs` (log: `exact-vs-printed.log`). My own `C(n,k)` hypergeometric,
exact rationals, no reuse of `keno-math.ts`. The frozen `js/math.js` is used only for `payRow`
(the paytable literals); `rtpRational` is recomputed from scratch and agreed on 40/40 rows.

## Printed vs exact, all four risks (shipped `public/originals/keno/js/pay-disclosure.js` at 874f1504c)

| risk | printed low | printed high | exact MIN | exact MAX | low <= exact min | high <= exact max | low tight (<0.01) | high tight (<0.01) |
|---|---|---|---|---|---|---|---|---|
| classic | 96.17 | 96.55 | 96.17436262 | 96.55870445 | YES | YES | yes | yes |
| low     | 96.27 | 96.75 | 96.27782761 | 96.75000000 | YES | YES | yes | yes |
| medium  | 96.34 | 96.55 | 96.34615384 | 96.55006018 | YES | YES | yes | yes |
| high    | 96.34 | 96.55 | 96.34615384 | 96.55870445 | YES | YES | yes | yes |

Every printed figure is at or below the exact value, and within one unit of the last printed
digit. Every one of the 40 (risk, pick-count) rows is at or above its risk's printed low, and
every row's own floored figure lies inside its printed band.

## My own BEFORE control (base commit fbf63f3fb, log: `base-before.log`)

| risk | printed high (before) | exact MAX | verdict |
|---|---|---|---|
| classic | 96.56 | 96.55870445 | OVER-CLAIM |
| low     | 96.75 | 96.75000000 | ok (unchanged) |
| medium  | 96.56 | 96.55006018 | OVER-CLAIM |
| high    | 96.56 | 96.55870445 | OVER-CLAIM |

Reproduces the maker's claim exactly: three risks over-claimed, `low` unchanged, all four lows
unchanged (the low end was already a floor before the fix).

## The in-game chip (section 5 of the log)

| risk | chip prints | honest floor of exact max | verdict |
|---|---|---|---|
| classic | 96.5% | 96.5% | OK |
| low     | 96.7% | 96.7% | OK |
| medium  | 96.5% | 96.5% | OK |
| high    | 96.5% | 96.5% | OK |

This closes the latent NOTE from phase 5d ("the chip prints floor(ceil(exactBps)/10)"): the chip
now receives an already-floored bps, so it prints floor(exactBps/10) by construction.

## Why the fix is exact, not a coincidence of today's numbers

The edit replaces `rtpMax = max over picks of ceil(exact_i)` with `rtpMax = max over picks of
floor(exact_i)`. Because `floor` is monotone non-decreasing and the maximum is attained at the
argmax of `exact_i`, `max_i floor(exact_i) == floor(max_i exact_i)` for every possible paytable.
So the printed top is identically `floor(exact max)` and can never exceed the exact return after
any future retune. The same argument gives `min_i floor(exact_i) == floor(min_i exact_i)` for the
low end.

## Per-row exact RTP (my derivation), all 40 rows

| picks | classic | low | medium | high |
|---|---|---|---|---|
| 1 | 96.50000000 | 96.75000000 | 96.50000000 | 96.50000000 |
| 2 | 96.50000000 | 96.53846153 | 96.34615384 | 96.34615384 |
| 3 | 96.55870445 | 96.49797570 | 96.54352226 | 96.55870445 |
| 4 | 96.28214246 | 96.47745924 | 96.52998139 | 96.50289966 |
| 5 | 96.17436262 | 96.49578728 | 96.48894846 | 96.51767151 |
| 6 | 96.47611883 | 96.50910931 | 96.55006018 | 96.49660794 |
| 7 | 96.43961239 | 96.38392828 | 96.47774888 | 96.47774888 |
| 8 | 96.33884983 | 96.38254632 | 96.46355953 | 96.52708349 |
| 9 | 96.38665799 | 96.60544835 | 96.51076035 | 96.50717622 |
| 10 | 96.32263539 | 96.27782761 | 96.50335438 | 96.49110833 |

0 of 40 rows at or above 100% (Tim's ceiling). 0 of 40 rows below 92% (jurisdiction floor).
Observed band across the whole matrix: 96.17436262% to 96.75000000%.

A stronger guard than my charter requires already exists: `keno-math.ts` `assertKenoTables` runs at
module load and refuses to import unless every one of the 40 rows lies inside
[`KENO_RTP_MIN_BPS` 9600, `KENO_RTP_MAX_BPS` 9700] bps, the paytable fingerprint matches the frozen
source, and the golden vector (1 pick, 1 hit, 1.000000 staked -> 3.860000) holds.

## Hard-coded expected payouts in the e2e test, re-derived (log: `hand-payouts.log`)

| case | risk | picks | hits | stake micro | cell bps | my payout | test asserts | match |
|---|---|---|---|---|---|---|---|---|
| B1/1 | classic | 1 | 1 | 1000000 | 38600 | 3860000 | 3860000 | YES |
| B1/2 | classic | 2 | 0 | 250000 | 0 | 0 | 0 | YES |
| B1/3 | low | 1 | 1 | 250000 | 18000 | 450000 | 450000 | YES |
| B1/4 | low | 2 | 0 | 500000 | 0 | 0 | 0 | YES |
| B1/5 | medium | 3 | 2 | 2000000 | 27100 | 5420000 | 5420000 | YES |
| B1/6 | medium | 2 | 0 | 250000 | 0 | 0 | 0 | YES |
| B1/7 | high | 2 | 2 | 100000 | 167000 | 1670000 | 1670000 | YES |
| B1/8 | high | 1 | 0 | 1000000 | 0 | 0 | 0 | YES |
| B2 | classic | 3 | 2 | 500000 | 30200 | 1510000 | 1510000 | YES |

B5b: `low` / 10 picks / 10 hits = 10,000,000 bps (1000x). A 10 USDC stake owes 10,000 USDC against
the 5,000 USDC cap, so the over-cap case the test builds is real.
Flooring loss in all nine cases: 0 (every stake x cell is a whole multiple of 10,000).

## Integrity (log: `integrity.log`)

- 161 / 161 `source-manifest.json` `files{}` sha256 match the bytes on disk, 0 missing.
- 31 / 31 SRI sha384 pins in `KENO_DOCUMENT` resolve to files whose bytes hash to the pinned value.
- `documentSha256` a274e0a0... matches the sha256 of the `KENO_DOCUMENT` string.
- The pay-disclosure SRI computed from the shipped bytes equals the pin in the document.
- The only change inside `KENO_DOCUMENT` is the one pay-disclosure.js base64 SRI value; the rest of
  `keno-document.ts` is byte-identical to the base commit (diffed region by region).
- All six frozen source md5s hold, `js/math.js` = cac313964ca6fb7f3f96d89dacccdf9c.
- Zero `Number(` / `parseFloat` / `parseInt` / `toFixed` / `Math.` in the shipped pay-disclosure
  bundle; only the BigInt literals 0n, 100n, 10000n. The keno tile band path
  (`kenoRtpBandRational` + `tenthsToPercent`) is BigInt-only too.
