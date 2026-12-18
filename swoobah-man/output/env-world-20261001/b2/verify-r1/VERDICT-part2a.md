
## Overall verdict: FAIL (0 BLOCKER, 1 MAJOR, 7 MINOR, 5 INFO)

The single MAJOR is F1 (load watchdog design, A4). Everything the three user rulings cover is within its bound. The default URL is untouched, zone 1 is pixel-identical to the committed v6 when zone 2 answers 404, and zone 2 holds its own contracts. No money or RNG code exists in this diff (grep: 0 Math.random added, 0 wager/balance/payout words in b2-full.diff; no package.json in the project, no new dependency).

| axis | verdict | one line |
|---|---|---|
| 1. Acceptance | FAIL | 9 of 9 backlog items are in the code and 8 are proven by a run; the load watchdog (F1) does not bound what the player sees (zone 1 held back 12.7 min by a hung zone 2, origin starved under held sockets). The v6 bytes-per-frame row was not delivered by the maker (F3). |
| 2. Regression | PASS | A1 0 env requests and 0 px; A2 0 px (desktop 54 of 54 pins, phone fixed camera 41 of 41); A3 residual at most 1 level (26 px desktop, 38 px phone), controls fire on a 1/255 change. No test suite or typecheck exists in this project, so the pixel harness is the regression gate. |
| 3. Security | PASS | No money, RNG, secret, eval or dependency in the diff; 66-case manifest matrix 0 failures with prototype-pollution keys and caps; two MINOR hygiene items (F2 path constraints, F4 census). |
| 4. Performance | PASS | No measurable frame-time change at 1x on desktop or phone emulation; CPU 4x holds 56.8-59.1 fps on phone emulation; on the desktop viewport at CPU 4x zones 1+2 drop to 31-42 fps (default 57-59), a stress case (F8). Memory zones 1+2 on phone 30.9 MiB census against 64 MiB (F7). |

## A1-A8 table

All numbers come from files under ENV/b2/verify-r1/. Timings are from a shared PC that was not quiet and are labelled as such.

| # | maker claim | my measured number | command / file | verdict |
|---|---|---|---|---|
