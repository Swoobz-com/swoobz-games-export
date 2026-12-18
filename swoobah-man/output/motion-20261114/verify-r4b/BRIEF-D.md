# BRIEF verify round 4, part D: sound and HUD (Jev d-20261120T091400-3df2d2)

## 1. Context
Swoobah Man is a real-money canvas maze chase (thief, ghosts, warden) with a DOM HUD. Round 4 added sound cues (`js/xlsfx.js`, a SOUND switch in the HUD) and impact effects; all of it must be presentation only. A first sound-and-HUD verifier (part B) settled only two lines because it had no Write tool and the shell breaks on long commands. You finish that work. Logic, canvas and gates are settled by part C; do not re-run them.

You act as an adversarial verifier: read and run only, judge from your own tool output, default to NOT PROVEN when unsure. Doctrine: `C:/Users/Erstr/.claude/agents/verotty.md` (verdict rules; you differ only in that you may write your own harness files).

Short paths (use these):
- CA (code under test, read-only): `C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/` — md5 (first 8): boardxl.html 7dfc2d7b, boardxl.js 6be08aa2, xlplay.js b320eeed, xlsfx.js 6dcfebed, envworld.js c39f2377, xlmobile.js 33d6eafb. If they differ, stop and report.
- BASE (verified round 3, no sound, read-only): `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/`.
- OUT = `C:/Users/Erstr/swoobz-work/m4/` (junction to the evidence folder). Your folder: `OUT/verify-r4d/`.
- Read first: `OUT/verify-r4b/VERDICT-B.md` (what part B settled: S3 level PASS at -8.88 dBFS, S4 structure PASS on source; and its S1 result), `OUT/r4d/BUILD-LOG.md` and `OUT/r4e/BUILD-LOG.md` (the SOUND switch and context handling as built). Harnesses to reuse after reading them: `OUT/verify-r4c/tools/` and `OUT/verify-r4b/tools-a/` (virtual clock, forced fake and real warden, play bot, static server), `OUT/verify-r4b/tools-b/`, `OUT/r4d/tools/`, `OUT/r4e/tools/`. A maker's script is a lead, not proof.
- Pages: `boardxl.html` and `boardxl.html?env=new`. Viewports: 390x844, 360x640, 1024x600, 1280x720, 1920x1080.
- Known and not yours to re-prove: in a real catch the thief stops walking from the first approach frame while in a fake it keeps walking (`js/xlplay.js:4839`); this is already in BASE and goes to the owner. Leave the thief's position out of your parity channels and say so.

## 2. Task: prove or refute, in this order
Append each result to `OUT/verify-r4d/VERDICT-D.md` as soon as it is settled.

- **D1 sound contract.** (a) No AudioContext exists before a user gesture. (b) With sound stored off none is ever created, through a full round. (c) A first gesture on the SOUND switch or key N that turns sound off creates none; turning it on again inside a gesture gives one running context and the next cue plays. (d) A cue counter rise and its play-log entry happen in the same frame, for every cue that fires in a full round. (e) After the tab is hidden for 5 s and shown again there is no burst: at most one play per cue in the first frame back. (f) Between the end of a round and the next PLAY no play-log entry appears apart from the round-end cue itself. (g) Footfalls stop when the warden withdraws or the round ends. Count contexts by wrapping the `AudioContext` constructor before page scripts run; log plays through the `__ctx` seam or by wrapping oscillator and buffer-source `start`.
- **D2 preference.** The on/off choice survives a reload; `aria-pressed` matches the state; with `localStorage` blocked (getItem and setItem throw) nothing errors and the default applies. Runtime check that all twelve play functions have `length` 0.
- **D3 SOUND switch and layout.** Hidden at first paint; stays hidden with `js/xlsfx.js` returning 404, with no error beyond that 404; visible and keyboard-focusable after load, with a visible focus ring (computed outline or box-shadow on `:focus-visible`); key N toggles; hit target at least 44 px tall at 390x844 and 360x640; no overlap with any other visible HUD box at the five viewports on both pages (report the smallest gap in px); no layout shift when the switch appears. The key legend text equals BASE.
- **D4 HUD parity, fake vs real.** Inside a live round, the HUD DOM (text, classes, attributes, `disabled`, `aria-*`, `hidden`, and `document.title`) is equal between a fake and a real warden approach until the reveal frame, on both pages, desktop and phone. Freeze or pause Web Animations and CSS transitions (part B found they run on real time and break the control), or compare only discrete state. Then the input cells: during the approach press bet up, bet down, PLAY or its key, help and SOUND once each, and compare what the HUD shows and what the play log holds, fake vs real. Needs a same-run control (fake vs fake equal) and a must-fail control. For any difference, run the same probe on BASE and say "new in round 4" or "already in BASE".
- **D5 console.** Rounds that end in a catch and in a cash-out, both pages, desktop and phone, sound on: no console error or warning beyond the favicon 404. A bot-driven round with the page's own loop counts; say which kind you ran.
- **D6 reduced motion and sound.** With `prefers-reduced-motion: reduce`, report what the sound does (there is no rule yet; the owner decides).

## 3. Constraints
- Never edit CA, BASE, game source or any gate. Never run `_qa-player-art`. No git commit, no push, no package installs. Write only under `OUT/verify-r4d/` (`VERDICT-D.md`, `tools/`, `data/`, `logs/`).
- The preview on port 5470 (PID 29232) is the owner's; do not touch it. Port 5499 belongs to another session. Use 5494 and 5496 for your static servers, check they are free first, kill only your own PIDs when done.
- The PC is shared: publish no frame-time numbers. Nobody can hear the output; judge sound by play logs and counts only, and say so.
- Shell limit: a Bash command longer than about 150 characters fails with "unexpected EOF". Write every script with the Write tool into `OUT/verify-r4d/tools/` and run it with one short command. No sleep above 2 s; long runs write a log and you read its tail.
- Budget: stop adding new work at about 200k tokens; VERDICT-D.md must by then hold every settled line. A line you could not run is NOT PROVEN with the reason, never PASS.
- No sub-agents.

## 4. Expected output
`OUT/verify-r4d/VERDICT-D.md`: overall verdict (PASS / FAIL / NOT PROVEN), a table D1-D6 with verdict + numbers + the file with the raw output, findings ranked BLOCKER / MAJOR / MINOR / INFO with file:line and "new in round 4" or "already in BASE", and what you did not check. Your reply: the same table in short form plus the findings.

## 5. Verification criterion
A line is PASS only with quoted tool output from your own run and a control that can fail. A fake-versus-real difference before the reveal frame that is new in round 4 is a BLOCKER; one already in BASE is a MAJOR to report. An AudioContext without a gesture, or a sound that depends on money, is a MAJOR.
