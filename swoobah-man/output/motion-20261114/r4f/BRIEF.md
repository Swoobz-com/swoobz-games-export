# BRIEF round 4f: last small repairs (Jev d-20261120T095351-ae9094)

## 1. Context
Swoobah Man is a real-money canvas maze chase with a DOM HUD. Round 4 (impact + sound) lives in a scratch copy and has passed its independent checks on logic, canvas and sound, and a diff-only second opinion (AGREE). Five small points are left. You repair those and nothing else. Only `boardxl.html` and `js/xlsfx.js` may change behaviour; `js/xlplay.js` gets one comment fix.

Short paths:
- CA (the only place you edit): `C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/` — md5 (first 8) before you start: boardxl.html 7dfc2d7b, boardxl.js 6be08aa2, xlplay.js b320eeed, xlsfx.js 6dcfebed, envworld.js c39f2377, xlmobile.js 33d6eafb. If they differ, stop and report.
- BASE (verified round 3, read-only, serves the owner's preview on port 5470): `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/`.
- OUT = `C:/Users/Erstr/swoobz-work/m4/` (junction to the evidence folder). Your folder: `OUT/r4f/`.
- Read first: `OUT/verify-r4d/VERDICT-D.md` (D3 overlap numbers, MINOR 2) and its harness in `OUT/verify-r4d/tools/` (AudioContext counter `p2.js`, virtual clock `vc.js`, servers, the D1 and D3 scripts): reuse it for your checks.

## 2. Task
- **G1 overlap at 360x640.** The SOUND switch (phone rule at `boardxl.html:79`: `position: fixed; left: 12px; bottom: 10px`) overlaps the left pad key by 1.45 px (switch x 12..77.45, y 586..630; key x 76..140, y 534..598). A tap on that strip goes to the key. Required: a gap of at least 8 px to every other visible HUD box at 360x640 and 390x844, on both pages, idle and in a round; the hit target stays at least 44 px tall and at least 44 px wide; nothing else in the HUD moves. Smallest change; do not restyle the switch.
- **G2 Space on the focused switch.** The global Space keydown handler (`boardxl.html:641`) calls `go()` whatever has focus, so Space on the focused SOUND switch starts a round instead of toggling the sound. Required: with focus on `#sfxbtn`, Space toggles the sound and starts no round. Everywhere else Space behaves exactly as in BASE (do not change what Space does with focus on other controls; that is an owner decision).
- **G3 no queued cues on a context that is not running.** `poll` in `js/xlsfx.js` plays when `on && ctx && !document.hidden && !(dt > MAX_DT)`; it does not look at `ctx.state`. A visible but suspended or interrupted context (phone call, system interruption) queues voices at a frozen `ctx.currentTime` and releases them together on resume. Required: when the context has not been running for longer than a short module constant (suggest 250 ms), cues are dropped, not queued; the counters are still consumed so there is no backlog. The first cue after a gesture that creates or resumes the context must still sound (the PLAY click that is also the first gesture gives `playStart`).
- **G4 trusted gestures only.** The gesture handler in `js/xlsfx.js` unlocks on any `pointerup`, `mousedown`, `touchend` or `keydown`, also a script-dispatched one. Required: ignore events with `isTrusted === false`.
- **G5 comment.** `js/xlplay.js` near `:7754` says "Write-only: no logic reads cn", but `cn.commit` is read at `:7764` and `:7770` to scope a punch to its round. Correct the comment (no game logic reads `cn`; the punch reads `cn.commit` for its own scope). Comment only: the file must be identical to the current one once comments are stripped.

## 3. Constraints
- Presentation only. `js/xlmath.js`, `js/xlround.js`, `js/round.js`, `js/boardxl.js`, `js/envworld.js`, `js/xlmobile.js` stay byte-identical. No logic change.
- RG-C5: play functions keep zero parameters; every level and timing a module constant; nothing reads stake, win, streak or session.
- Integrity: nothing you add may differ between a fake and a real warden approach.
- Never edit a gate, never run `_qa-player-art`, no git commit, no push, no package installs. Do not touch BASE, the preview on 5470 or its PID. Use ports 5491 and 5492, check they are free, kill only your own PIDs when done.
- Shell limit: a Bash command longer than about 150 characters fails with "unexpected EOF". Write scripts with the Write tool into `OUT/r4f/tools/` and run each with one short command. No sleep above 2 s. No frame-time numbers (shared PC).
- UI part (G1, G2): apply the skills `emil-design-eng`, `taste-skill`, `ui-design`, `anti-ui-slop`, `apple-design`, `apple-hig`, `deslop`.
- No sub-agents. Stay under about 200k tokens; a check you cannot finish is NOT PROVEN, not PASS.

## 4. Expected output
- Edited files in CA only; old versions saved first under `OUT/r4f/before/`.
- `OUT/r4f/BUILD-LOG.md`: per item the change (file:line before → after), each check with its real output quoted, new md5 + size of every changed file, byte delta.
- `OUT/r4f/delta.diff` (`diff -u`, old CA → new CA), scripts under `OUT/r4f/tools/`.

## 5. Verification criterion (yours to run; an independent verifier re-runs it)
1. G1: smallest gap from the switch to any other visible HUD box at 360x640, 390x844, 1024x600, 1280x720, 1920x1080, both pages: at least 8 px on the two phones, not smaller than before on the others; hit target at least 44 x 44 px on the phones; 0 other boxes moved against the current CA. The old CA must fail the 360x640 probe.
2. G2: real keyboard: Tab to the switch, Space: sound toggles, round phase unchanged, no bet placed. Space with focus on the body still starts a round as in BASE. The old CA must fail the first probe.
3. G3: with the context forced to `suspended` for 2 s while cues rise, then resumed: 0 voices start in the first frame after resume beyond the cues that rise in that frame. First gesture = PLAY click: `playStart` sounds. The old CA must fail the first probe.
4. G4: a script-dispatched `keydown` and `pointerup` create 0 AudioContexts; a real key press creates 1.
5. G5: `js/xlplay.js` equals the current one after stripping comments (show the method and the result).
6. Regression: the part D sound probes still pass (no context before a gesture, none with sound stored off, first gesture on the switch that turns sound off creates none, rise and play in the same frame for a full round on both pages); console clean through one round on both pages; md5 of the six untouched files unchanged.

End your reply with: Gedaan / Checks 1-6 (PASS, FAIL or NOT PROVEN with numbers) / Niet gelukt of onzeker / Nieuwe md5s. Claims without quoted tool output count as not done.
