## Line 4. Lantern guard (MINOR 4 of the M1c second opinion)

Real pages, desktop and phone (tools/vv-m1d-lantern.cjs, vv-lantern.json, vv-run.lantern.log, engine md5 asserted bec92b17):
- Unreduced board: `census().lantern.guard === "ok"` on desktop and on phone; `B.lanternAlpha(0,0)` = 0.05 against a mean of 0.10, so the probe really is at the bottom of the breath; console errors 0 at load and after 3 s; pageerrors 0.
- Reduced motion at load: `pending (the board is reduced)` (the board answers the mean, 0.1); after reduced motion goes off: `ok`; switched on again: stays `ok` (final, one boolean per frame). Desktop and phone identical. Console errors 0.
- Must-fail control, `lanternAlpha` removed from the board: guard `DRIFT`, drift:false (the env keeps its own copy), exactly 1 console error at load and still 1 after 3 s (no per-frame logging), env ready, no pageerror.
- Must-fail control, board formula drifted by +0.01: guard `DRIFT`, drift:true (the env now draws the lanterns through B.lanternAlpha), 1 console error, 3 s later still 1.
- vm (vv-faultvm.v7d.json): `lanternAlpha throws` -> ERROR, fail closed (cb false once); both exports gone -> FATAL, fail closed; `lanternAlpha is not a function` -> DRIFT/ready. v7c control: load() throws `B.lanternAlpha is not a function` for 4 of these rows.
