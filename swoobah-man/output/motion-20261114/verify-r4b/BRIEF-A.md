# BRIEF verify round 4, part A: integrity and canvas (Jev d-20261120T061734-a4cc2e)

## 1. Context
Swoobah Man is a real-money canvas maze chase (thief, ghosts, warden). Round 4 added impact (camera punch, cash-out hold and flare, warden light dim) and sound cues. All of it must be presentation only. A first verifier proved the logic hashes and gates but left most lines NOT PROVEN because one run covered 14 lines. Since then a repair round (4d) changed five files. You are the independent verifier for the integrity and canvas half only. A second verifier does sound, HUD and timing; do not spend budget there.

- CA (code under test, read-only for you): `C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/` — md5 (first 8): xlplay.js 07caeeb0, boardxl.js c9406c71, xlsfx.js 6dcfebed, envworld.js c39f2377, boardxl.html 259fc7d4, xlmobile.js 33d6eafb. If they differ, stop and report.
- BASE (verified round 3, read-only): `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/`.
- MAIN: `C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/`; OUT = `MAIN/output/motion-20261114/`.
- Read first: `OUT/verify-r4/VERDICT.md` (first pass, findings F1-F9, and why its pixel channel was discarded), `OUT/r4d/BUILD-LOG.md` + `OUT/r4d/delta.diff` (the repairs), `OUT/r4c/BUILD-LOG.md` (gate root and how gates run). Harnesses you may reuse after reading them: `OUT/verify-r4/tools/`, `OUT/r4c/tools/`, `OUT/r4d/tools/`. Maker harnesses are leads, not proof: state for each reused script what it measures.
- Pages: `boardxl.html` (default) and `boardxl.html?env=new` (living cave). Desktop 1280x720 and phone 390x844.
- Anchors in CA: punch `js/boardxl.js:258-270`, constants `js/xlplay.js:7752-7754` (`PUNCH_STRIKE 0.012, PUNCH_CATCH 0.02, PUNCH_CASH 0.015, PUNCH_MS 180, PUNCH_RISE_MS 34`, `CASH_HOLD_MS 80, CASH_FLARE_MS 300`, `WD_IN_MS 240, WD_OUT_MS 360, WD_CAUGHT_HOLD_MS 500, WD_LANTERN 0.6`), `impAfterUpdate()` call at `js/xlplay.js:4892`, exports `cues` and `lanternDim` near `js/xlplay.js:8050`, lantern read `js/envworld.js:1987` and `js/boardxl.js:1252`.

## 2. Task: prove or refute these lines, in this order
Append each result to `OUT/verify-r4b/VERDICT-A.md` as soon as the line is settled, so a budget stop loses nothing.

- **V1 (integrity, highest priority).** A fake and a real warden approach are indistinguishable until the reveal frame in what the player sees: canvas pixels on both pages, and the env lantern alpha on `?env=new`. Use a frozen or fully virtual clock (rAF, `performance.now`, `Date.now`, and any breath phase) so that two identical runs give 0 differing pixels (same-run control, must pass first), plus a must-fail control (a run that does differ is detected). Desktop and phone, dt 16.667. State the first differing frame per channel and the reveal frame.
- **V2 (logic neutrality after 4d).** Per-frame logic hashes CA = BASE, 8 seeds, both pages, dt 16.667, desktop and phone, with a must-fail control. On the phone arm the page's own paint loop must run (the first pass held it), so camera and paint coupling is exercised. Include rounds that end in a catch and in a cash-out; report how many of each.
- **V3 (warden dim).** The dim envelope returns to exactly 0 after a catch (hold 500 ms, out 360 ms) and after a fake withdraw; the next round starts at 0, also when PLAY is pressed during the hold. The 4d maker reports that on the default page one paint after PLAY can still carry the old dim (`js/boardxl.js:1252` reads `fx.dimLantern` before the next update). Measure it: is it there, how many paints, is it visible in pixels, and does it differ between fake and real?
- **V4 (camera punch).** Peak magnitude and timing match the constants for strike, catch and cash-out; the camera transform returns exactly to rest; nothing carries into the next round; with `prefers-reduced-motion: reduce` there is no punch and no cash-out hold; punch is value-blind (same for stake 1.00 and 100.00).
- **V5 (cash-out).** Hold 80 ms and flare 300 ms as built; frames, punch, flare, cue counters and the sound play log are identical for stake 1.00 vs 100.00 and for a small vs a large multiplier at cash-out; logic hashes unaffected.
- **V6 (cue contract).** Twelve counters (`commit, dot, power, rope, ropeLive, cashout, strike, step, search, lunge, caught, withdraw`), frozen read-only view, each only rises during play, and each rises on the frame the picture shows that event: give an event → frame table from one full round per page. No logic reads `cn` (grep proof with the pattern you used).
- **V7 (gates and weight, delta).** From the gate root: `_qa-ghost-trace` 6/6, `_qa-xl-play --core` 54/54 in 5 runs (quote check 1c per run), `_qa-hit-visible` on both pages (quote H2b), `_qa-lavabounce` (quote LB5); `_qa-warden-shadow` may be red on W1/W2/W4 only. Wire weight of `?env=new` under 10,485,760 B with your own count; money files `js/xlmath.js` bfa9be3d, `js/xlround.js` 974f4c02, `js/round.js` b39ecb7b.

## 3. Constraints
- Read and run only. Never edit CA, BASE, MAIN source or any gate. Never run `_qa-player-art`. No git commit, no push, no package installs. Write only under `OUT/verify-r4b/` (`VERDICT-A.md`, `data-a/`, `tools-a/`, `logs-a/`).
- The preview on port 5470 (PID 29232) is the owner's; do not touch it. Ports 5481-5483, 5485, 5486, 5499 belong to another session. Use 5493 and 5494 for your static servers, check they are free first, kill only your own PIDs when done.
- The PC is shared and loaded: publish no frame-time numbers. All your equality checks must be clock-independent.
- Bash commands that chain several commands with `&&` or `;` fail in this environment with an "unexpected EOF" error. Put every multi-step command in a script file under `tools-a/` and run it as one `bash file.sh` or `node file.mjs` call. No sleep above 2 s; long runs in a script that writes a log, output piped through tail.
- Judge from your own tool output. The makers' reports and build logs are claims.
- Budget: stop adding new work at about 220k tokens of your own context; by then VERDICT-A.md must already hold every settled line. A line you could not run is NOT PROVEN with the reason, never PASS.

## 4. Expected output
`OUT/verify-r4b/VERDICT-A.md`: overall verdict (PASS / FAIL / NOT PROVEN), a table V1-V7 with verdict + the numbers + the file that holds the raw output, findings ranked BLOCKER / MAJOR / MINOR / INFO with file:line, and what you did not check. Your reply: the same table in short form plus the findings.

## 5. Verification criterion
A line is PASS only with quoted tool output from your own run and a control that can fail. Any difference between fake and real before the reveal frame, in any channel a player can perceive, is a BLOCKER. Any logic hash difference, any change in a money file, or a gate that turns red beyond the known W1/W2/W4 is a BLOCKER.
