# BRIEF round 4d: small repairs after verify-r4 (Jev d-20261120T052512-8a90e5)

## 1. Context
Swoobah Man is a real-money canvas maze chase. Round 4 (impact + sound) is built in a scratch copy and got a first independent check: 0 blocker, 0 major, 6 minor. You repair four of the minors. Nothing else.

- CA (the only place you edit): `C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/`
- BASE (verified round 3, read-only, serves the owner's preview on port 5470): `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/`
- MAIN (gates + evidence, source read-only): `C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/`
- OUT = `MAIN/output/motion-20261114/`. Read first: `OUT/verify-r4/VERDICT.md` (findings F2-F6), `OUT/r4c/BUILD-LOG.md` (how the gates and the hash check are run), `OUT/r4c/tools/gates.sh`.

CA md5 (first 8) before you start: xlplay.js 6100a09f, boardxl.js 2f0a0170, xlsfx.js 40d1ba53, envworld.js e3e99431, boardxl.html cf3b6bfa, xlmobile.js 33d6eafb. If they differ, stop and report.

## 2. Task
- **F2** `js/xlsfx.js:95` with `:71-75`: the capture-phase unlock listeners create the AudioContext on the first gesture, also when that gesture is the one that turns sound off (click on `#sfxbtn`, key `N`). Required: when the stored or toggled state is off at the end of that gesture, no AudioContext exists (or it is closed and released). A later toggle to on, inside a user gesture, must still unlock and play.
- **F5** `boardxl.html:231`: `#sfxbtn` is visible from first paint but dead until `js/xlsfx.js` loads (`:575-582`), and stays dead if art never gets ready. Required: `hidden` in the markup, unhidden only when the module is loaded; no layout shift of other HUD boxes when it appears (measure the boxes before/after at 390x844 and 1280x720).
- **F4** `js/envworld.js:1987` reads the test seams `X.__imp` / `X.__play()` and hard-codes 0.6. Required: one read-only export next to `cues` in `js/xlplay.js` (e.g. `lanternDim: function () { return fx.dimLantern || 0; }`), and envworld uses it (`k = X && X.lanternDim ? 1 - X.lanternDim() : 1`). The lantern factor per frame must be numerically identical to the current CA (prove it over a fake and a real warden approach on `?env=new`). No second copy of the 0.6.
- **F3** `js/xlplay.js:4188, 4217, 4755, 4790`: four of the twelve cue counters (`commit`, `rope`, `power`, `dot`) are raised inline in logic handlers; the contract comment says all are raised in `impAfterUpdate()`. Do NOT move the raises. Correct the comment so it states the truth: which four are inline, and that no logic reads `cn`.
- **F6** `__ctx` (`xlsfx.js:93`) and `__punchAlways` (`boardxl.js:1311`) stay; add a one-line comment on each that it is a test seam used by the QA harnesses.

## 3. Constraints
- Presentation only. `js/xlmath.js` (bfa9be3d), `js/xlround.js` (974f4c02), `js/round.js` (b39ecb7b) stay byte-identical. No new timer, random or wall clock feeding game state. No logic may read `cn`, `fx` or any sound state.
- RG-C5: sound functions keep zero parameters; nothing scales with stake, win, streak or session. No particles, no loss jingle.
- Integrity: a fake and a real warden approach stay indistinguishable until the reveal frame in every channel you touch.
- Weight: `?env=new` stays under 10,485,760 B on the wire; report the byte delta of your edits.
- Never edit a gate, never run `_qa-player-art`, no git commit, no push, no package installs. Do not touch BASE, the preview on 5470 or its PID. Ports 5470, 5481-5483, 5485, 5486, 5499 are taken; use 5491 or 5492 with `--strictPort`-style fixed ports and kill only your own server PID when done.
- No sleep above 2 s; keep output of long commands piped through tail/grep.
- UI part (the SOUND switch): apply the skills `emil-design-eng`, `taste-skill`, `ui-design`, `anti-ui-slop`, `apple-design`, `apple-hig`, `deslop`. Do not restyle the switch; the owner has not judged its look yet.
- Do not dispatch your own verifier or any sub-agent.

## 4. Expected output
- Edited files in CA only, plus `OUT/r4d/BUILD-LOG.md`: per finding what changed (file:line before → after), new md5 + size of every changed file, byte delta, and every check with its real output quoted.
- `OUT/r4d/delta.diff`: `diff -u` of each changed file, old CA → new CA. Save the old versions first under `OUT/r4d/before/`.
- Your harness scripts under `OUT/r4d/tools/`.

## 5. Verification criterion (yours to run, an independent verifier re-runs it)
1. Logic frame hashes CA-new = BASE for 8 seeds at dt 16.667 on both pages (`boardxl.html`, `?env=new`), with a must-fail control that does fail.
2. Gates from the gate root: `_qa-ghost-trace` 6/6, `_qa-xl-play --core` 54/54 in at least 3 runs, `_qa-hit-visible` on both pages, `_qa-lavabounce`; `_qa-warden-shadow` may stay red on W1/W2/W4 only.
3. F2: headless run with a real click as first gesture on `#sfxbtn` (and one with key `N`): AudioContext count stays 0 (or state `closed`); then toggle on and a cue produces a play-log entry. And the normal path: first gesture elsewhere with sound on still unlocks.
4. F5: button `hidden` at first paint, visible after load; with `js/xlsfx.js` blocked (404) it stays hidden and the console shows no error beyond the 404.
5. F4: lantern factor series identical before vs after, fake and real.
6. Console clean through one full round on both pages.

End your reply with a short report: Gedaan / Checks (PASS or FAIL per line 1-6, with numbers) / Niet gelukt of onzeker / Nieuwe md5s. Claims without quoted tool output count as not done.
