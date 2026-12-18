# BRIEF verify round 4f: delta check (Jev d-20261120T102341-2b3b64)

## 1. Context
Swoobah Man is a real-money canvas maze chase with a DOM HUD. Round 4 (impact + sound) passed its independent checks; one last repair round (4f) then changed 28 lines in three files. You are the independent verifier of that delta only. Act as an adversarial verifier: read and run only, judge from your own tool output, NOT PROVEN when unsure. Doctrine: `C:/Users/Erstr/.claude/agents/verotty.md` (verdict rules; you may write your own harness files).

Short paths:
- CA (code under test, read-only): `C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/` — md5 (first 8): boardxl.html 071e13a0, xlsfx.js b29c973e, xlplay.js e29286d1, boardxl.js 6be08aa2, envworld.js c39f2377, xlmobile.js 33d6eafb, xlmath.js bfa9be3d, xlround.js 974f4c02, round.js b39ecb7b. If they differ, stop and report.
- The files before 4f: `C:/Users/Erstr/swoobz-work/m4/r4f/before/` (use them for must-fail controls).
- BASE (verified round 3, read-only): `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/`.
- OUT = `C:/Users/Erstr/swoobz-work/m4/`. Your folder: `OUT/verify-r4f/`.
- Read first: `OUT/r4f/delta.diff` (104 lines, the whole change), `OUT/r4f/BUILD-LOG.md` (the maker's claims), `OUT/verify-r4d/VERDICT-D.md` (how the sound and HUD lines were measured). Harness to reuse after reading it: `OUT/verify-r4d/tools/` (written by the previous independent verifier: AudioContext counter, virtual clock, servers, D1 and D3 scripts). `OUT/r4f/tools/` is the maker's: a lead, not proof.

## 2. Task: prove or refute, in this order
Append each result to `OUT/verify-r4f/VERDICT-F.md` as soon as it is settled.

- **F1 comment-only and untouched files.** `js/xlplay.js` differs from `r4f/before/js/xlplay.js` in comments only (strip comments with a real tokenizer or show the single hunk lies inside a block comment). The six other files have the md5s above. Because no code outside `boardxl.html` and `js/xlsfx.js` changed, logic hashes are not re-run; say so.
- **F2 gap at 360x640.** Smallest gap from the SOUND switch to any other visible HUD box at 360x640 and 390x844 is at least 8 px, both pages, idle and in a round; hit target at least 44 x 44 px; a tap on each corner and edge midpoint of the switch (inset 1 px) reaches the switch. At 1024x600, 1280x720 and 1920x1080 nothing changed against the before-files. Also measure 320x568 and 375x667 and report the gap there (no rule yet; the owner decides). Control: the before-files overlap at 360x640.
- **F3 Space on the focused switch.** Real keyboard: Tab to the switch, Space: sound toggles, no round starts, balance unchanged. Space with focus on the body, on PLAY and on a bet button behaves exactly as in the before-files and in BASE (report what that is). Enter and key N still toggle. Control: the before-files start a round from the switch.
- **F4 no queued cues.** With the AudioContext suspended while cues rise (suspend it from the test, keep the page visible), no voice is started or scheduled; after resume only cues that rise from then on play; no burst. The first gesture being the PLAY click still gives `playStart`. A cue within 250 ms after a real gesture that resumes a suspended context plays; a cue later than that on a still-suspended context does not. Control: the before-files queue voices.
- **F5 trusted gestures.** Script-dispatched `keydown`, `pointerup`, `mousedown`, `touchend` create no AudioContext; a real key press creates one. Control: the before-files create one.
- **F6 regression of the sound contract.** Re-run the part D probes on the new files: no context before a gesture; none with sound stored off through a full round; first gesture on the switch (click and key N) that turns sound off creates none and turning it on again plays the next cue; rise and play in the same frame for all cues of a full round on both pages (desktop and 390 phone); hidden for 5 s then shown gives no burst; preference survives a reload. Console clean through a round on both pages.
- **F7 integrity.** Nothing in the delta can differ between a fake and a real warden approach: argue from the diff (which inputs the new code reads), and re-run the play-log parity of one forced fake/real pair per page.

## 3. Constraints
- Never edit CA, BASE, game source or any gate. No git commit, no push, no package installs. Write only under `OUT/verify-r4f/`.
- The preview on port 5470 (PID 29232) is the owner's; do not touch it. Port 5499 belongs to another session. Use 5494 and 5496, check they are free first, kill only your own PIDs when done.
- Shell limit: a Bash command longer than about 150 characters fails with "unexpected EOF". Write scripts with the Write tool and run each with one short command. No sleep above 2 s; long runs write a log and you read its tail. Do not end your turn while one of your own runs is still going.
- No frame-time numbers (shared PC). Nobody can hear the output; say so.
- Budget: stop adding new work at about 180k tokens. A line you could not run is NOT PROVEN with the reason, never PASS. No sub-agents.

## 4. Expected output
`OUT/verify-r4f/VERDICT-F.md`: overall verdict (PASS / FAIL / NOT PROVEN), a table F1-F7 with verdict + numbers + raw-output file, findings ranked BLOCKER / MAJOR / MINOR / INFO with file:line, and what you did not check. Your reply: the same table in short form plus the findings.

## 5. Verification criterion
A line is PASS only with quoted tool output from your own run and a control that fails on the before-files (or a mutation). A sound that depends on money, an AudioContext without a real gesture, or a round started by Space on the switch is a MAJOR.
