# BRIEF verify round 4, part C: logic and canvas delta after repair 4e (Jev d-20261120T084936-f2ffc6)

## 1. Context
Swoobah Man is a real-money canvas maze chase (thief, ghosts, warden) with a DOM HUD. Round 4 added impact effects (camera punch, cash-out hold and flare, warden light dim) and sound. All of it must be presentation only. Part A verified the build before repair round 4e; 4e then changed `boardxl.html`, `js/boardxl.js` and `js/xlplay.js`. You are the independent verifier of that changed build for logic and canvas. Sound and HUD are another run; skip them.

You act as an adversarial verifier: read and run only, judge from your own tool output, default to NOT PROVEN when unsure. Doctrine: `C:/Users/Erstr/.claude/agents/verotty.md` (read its verdict rules; you differ from it only in that you may write your own harness files).

Short paths (use these, the shell breaks on long commands):
- CA (code under test, read-only): `C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/` — md5 (first 8): boardxl.html 7dfc2d7b, boardxl.js 6be08aa2, xlplay.js b320eeed, xlsfx.js 6dcfebed, envworld.js c39f2377, xlmobile.js 33d6eafb. If they differ, stop and report.
- BASE (verified round 3, read-only): `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/`.
- OUT = `C:/Users/Erstr/swoobz-work/m4/` (a junction to the evidence folder `swoobah-man/output/motion-20261114`). Your folder: `OUT/verify-r4c/`.
- Read first: `OUT/r4e/BUILD-LOG.md` and `OUT/r4e/delta.diff` (what changed and how the maker checked it), `OUT/verify-r4b/VERDICT-A.md` (part A method and findings). Harnesses to reuse after reading them: `OUT/verify-r4b/tools-a/` (virtual clock, logic state hash, forced fake and real warden, play bot), `OUT/r4e/tools/`, `OUT/r4c/tools/gates.sh`. A maker's script is a lead, not proof: say what each reused script measures.
- Pages: `boardxl.html` and `boardxl.html?env=new`; desktop 1280x720, phone 390x844.

## 2. Task: prove or refute, in this order
Append each result to `OUT/verify-r4c/VERDICT-C.md` as soon as it is settled.

- **C1 logic neutrality.** Per-frame logic hashes CA = BASE for 8 seeds, dt 16.667, both pages, desktop and phone (page's own paint loop running), with a must-fail control. Report the number of rounds that ended in a catch and in a cash-out. Money files in CA: `js/xlmath.js` bfa9be3d, `js/xlround.js` 974f4c02, `js/round.js` b39ecb7b.
- **C2 punch reset (4e E1).** PLAY pressed 1, 5 and 10 frames after a catch: the punch is exactly 1 on every paint of the new round. Show that your probe detects a carried punch (the pre-4e files are in `OUT/r4e/before/`).
- **C3 punch is a pure post-transform (4e E2).** On every frame where the punch is 1, the camera transform in CA equals BASE exactly, desktop and phone, through strike, catch and cash-out. On punched frames the scale is BASE times the punch. Peak values: strike 1.012, catch 1.02, cash-out 1.015.
- **C4 board size (4e E3).** Board scale and board box in CA equal BASE at 1280x720 and 1920x1080 on both pages.
- **C5 lantern guard (4e E4).** On both pages no paint of a new round carries a lantern dim from the previous round, also when PLAY is pressed during the catch hold. The maker notes `fx.dimPath` has the same unguarded read and was left alone: measure whether a path dim carries into a new round, and whether it differs between fake and real.
- **C6 integrity after 4e.** Fake vs real warden approach: punch, dim envelope, lantern factor, flare and the twelve cue counters are equal until the reveal frame (data channels; same-run control and a must-fail control). Canvas pixels only if your same-run control gives 0 differing pixels; otherwise say NOT PROVEN for pixels and do not spend more than a small part of your budget there.
- **C7 reduced motion.** With `prefers-reduced-motion: reduce` there is no camera punch and no cash-out hold; say what the flare and the warden dim do in that mode.
- **C8 cue counters.** `P.cues()` is a frozen read-only view (assignment, defineProperty and delete all fail to change it); each of the twelve counters only rises during a full round; no logic reads `cn` (grep proof).
- **C9 gates, quick.** From the gate root described in `OUT/r4e/BUILD-LOG.md`: `_qa-ghost-trace` 6/6, `_qa-hit-visible` on both pages, `_qa-lavabounce`, `_qa-xl-play --core` 3 runs (quote check 1c each; one red 1c run is known to happen on BASE as well, report it but it is not a round-4 blocker on its own). `_qa-warden-shadow` may be red on W1/W2/W4 only. The gate picks a port from its PID; a run that hits a taken port and executes no assertion is void, repeat it.

## 3. Constraints
- Never edit CA, BASE, the game source in the main folder or any gate. Never run `_qa-player-art`. No git commit, no push, no package installs. Write only under `OUT/verify-r4c/` (`VERDICT-C.md`, `tools/`, `data/`, `logs/`).
- The preview on port 5470 (PID 29232) is the owner's; do not touch it. Port 5499 belongs to another session. Use 5494 and 5496 for your static servers, check they are free first, kill only your own PIDs when done.
- The PC is shared: publish no frame-time numbers; every check must be clock-independent.
- Shell limit: a Bash command longer than about 150 characters fails with "unexpected EOF". Write every script with the Write tool into `OUT/verify-r4c/tools/` and run it with one short command (`node C:/Users/Erstr/swoobz-work/m4/verify-r4c/tools/x.mjs`). No sleep above 2 s; long runs write a log and you read its tail.
- Budget: stop adding new work at about 200k tokens; VERDICT-C.md must by then hold every settled line. A line you could not run is NOT PROVEN with the reason, never PASS.
- No sub-agents.

## 4. Expected output
`OUT/verify-r4c/VERDICT-C.md`: overall verdict (PASS / FAIL / NOT PROVEN), a table C1-C9 with verdict + numbers + the file with the raw output, findings ranked BLOCKER / MAJOR / MINOR / INFO with file:line, and what you did not check. Your reply: the same table in short form plus the findings.

## 5. Verification criterion
A line is PASS only with quoted tool output from your own run and a control that can fail. Any logic hash difference, any change in a money file, or a fake-versus-real difference before the reveal frame in a channel round 4 added is a BLOCKER.
