# BRIEF verify round 4, part B: sound and HUD (Jev d-20261120T082746-1e1c07)

## 1. Context
Swoobah Man is a real-money canvas maze chase (thief, ghosts, warden) with a DOM HUD. Round 4 added sound cues (`js/xlsfx.js`, a SOUND switch in the HUD) and impact effects. All of it must be presentation only. Part A (integrity and canvas) is done by another verifier; you are the independent verifier for sound and HUD only. Do not re-run logic hashes or gates.

- CA (code under test, read-only for you): `C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/` — md5 (first 8): boardxl.html 7dfc2d7b, boardxl.js 6be08aa2, xlplay.js b320eeed, xlsfx.js 6dcfebed, envworld.js c39f2377, xlmobile.js 33d6eafb. If they differ, stop and report.
- BASE (verified round 3, no sound, read-only): `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/`.
- MAIN: `C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/`; OUT = `MAIN/output/motion-20261114/`.
- Read first: `OUT/verify-r4b/VERDICT-A.md` (finding 7: in a real catch the phase is `settled` from the first approach frame, a fake stays `game`; the HUD masks it with `busy()` at `boardxl.html:491`), `OUT/r4b/BUILD-LOG.md` (how the sound bank was built and measured), `OUT/r4d/BUILD-LOG.md` and `OUT/r4e/BUILD-LOG.md` (repairs to the switch and the context handling). Harnesses you may reuse after reading them: `OUT/verify-r4b/tools-a/` (virtual clock, forced fake and real warden, play bot), `OUT/r4d/tools/`, `OUT/r4e/tools/`. Maker harnesses are leads, not proof.
- Pages: `boardxl.html` (default) and `boardxl.html?env=new`. Viewports: 390x844, 360x640, 1280x720, 1920x1080.
- Anchors in CA: `js/xlsfx.js` whole file (about 110 lines; `unlock`, `toggle`, the per-frame poll, test seam `__ctx`), cue counters `P.cues()` (`js/xlplay.js` near `:8050`), SOUND switch in `boardxl.html` (`#sfxbtn`, `sfxFlip`, `sfxLoad`), HUD tick that polls the sound module after `paint()`.

## 2. Task: prove or refute these lines, in this order
Append each result to `OUT/verify-r4b/VERDICT-B.md` as soon as the line is settled.

- **S1 (integrity, highest priority).** Inside a live round, a fake and a real warden approach are indistinguishable until the reveal frame in everything outside the canvas: the HUD DOM (text, classes, attributes, `disabled`, `aria-*`, `hidden`, computed opacity and visibility of every HUD element, `document.title`), the sound play log, and the response to player input. For the input part, repeat the approach and during it press each control once (bet up, bet down, PLAY or its key, help, SOUND, an arrow key): any difference between fake and real in what the page shows or does before the reveal frame is a tell. Run the same probes on BASE and say for each difference whether it is new in round 4 or already in BASE. Needs a same-run control (fake vs fake: no difference) and a must-fail control.
- **S2 (sound contract).** (a) No AudioContext exists before a user gesture. (b) With sound stored off, none is ever created. (c) A first gesture on the SOUND switch or key N that turns sound off creates none. (d) A cue counter rise and its play-log entry happen in the same frame. (e) After the tab is hidden for 5 s and shown again there is no burst: at most one play per cue. (f) No play-log entries between the end of a round and the next PLAY apart from the round-end cue itself. (g) Footfalls stop when the warden withdraws or the round ends.
- **S3 (level).** Measured output peak with the worst realistic stack of cues (dot stream at 8 per second plus step, strike and caught) is at or below -6 dBFS. Measure it (OfflineAudioContext or a tap through the `__ctx` seam); a code comment is not a measurement. Report the peak in dBFS.
- **S4 (RG-C5, structure).** Every play function takes zero parameters (`Function.length` and source), all levels and timings are module constants, nothing reads stake, win, streak or session, the catch plays no melodic lose sound (say what `caught` actually does), and there are no particles.
- **S5 (preference).** The on/off choice survives a reload; `aria-pressed` matches; with `localStorage` blocked (getItem and setItem throw) nothing errors and the default applies.
- **S6 (SOUND switch and layout).** Hidden at first paint; stays hidden with `js/xlsfx.js` returning 404 and when art never becomes ready, with no error beyond the 404; visible and keyboard-focusable after load, with a visible focus ring; key N toggles; hit target at least 44 px tall at 390x844 and 360x640; no overlap with any other HUD box at the four viewports and at 1024x600; board scale and board box equal to BASE at 1280x720 and 1920x1080; no layout shift when the switch appears.
- **S7 (reduced motion).** With `prefers-reduced-motion: reduce`: no camera punch and no cash-out hold. Report what sound does in that mode (there is no rule yet; the owner decides).
- **S8 (console).** Real-input rounds that end in a catch and in a cash-out, both pages, desktop and phone: no console error or warning beyond the favicon 404.

## 3. Constraints
- Read and run only. Never edit CA, BASE, MAIN source or any gate. Never run `_qa-player-art`. No git commit, no push, no package installs. Write only under `OUT/verify-r4b/` (`VERDICT-B.md`, `data-b/`, `tools-b/`, `logs-b/`).
- The preview on port 5470 (PID 29232) is the owner's; do not touch it. Port 5499 belongs to another session. Use 5494 and 5496 for your static servers, check they are free first, kill only your own PIDs when done.
- The PC is shared: publish no frame-time numbers. Nobody can hear the output; say so, and judge sound by play logs and measured samples only.
- Bash commands that chain several commands with `&&` or `;` fail here with an "unexpected EOF" error. Put every multi-step command in a script file under `tools-b/` and run it as one `bash file.sh` or `node file.mjs` call. No sleep above 2 s.
- Judge from your own tool output. The makers' reports are claims.
- Budget: stop adding new work at about 200k tokens of your own context; VERDICT-B.md must by then hold every settled line. A line you could not run is NOT PROVEN with the reason, never PASS.
- No sub-agents.

## 4. Expected output
`OUT/verify-r4b/VERDICT-B.md`: overall verdict (PASS / FAIL / NOT PROVEN), a table S1-S8 with verdict + numbers + the file with the raw output, findings ranked BLOCKER / MAJOR / MINOR / INFO with file:line and "new in round 4" or "already in BASE", and what you did not check. Your reply: the same table in short form plus the findings.

## 5. Verification criterion
A line is PASS only with quoted tool output from your own run and a control that can fail. A fake-versus-real difference before the reveal frame that is new in round 4 is a BLOCKER; one that already exists in BASE is a MAJOR finding to report, not a round-4 blocker. An AudioContext without a gesture, a sound that scales with money, or a peak above -6 dBFS is a MAJOR.
