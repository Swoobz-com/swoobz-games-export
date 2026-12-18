# BRIEF round 4e: repairs after verify part A (Jev d-20261120T065816-7eab5c)

## 1. Context
Swoobah Man is a real-money canvas maze chase. Round 4 (impact + sound) lives in a scratch copy. An independent verifier (part A, integrity and canvas) found no logic or money difference, but four small picture faults and one gate run without a control. You repair those. Nothing else.

- CA (the only place you edit): `C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/` — md5 (first 8) before you start: xlplay.js 07caeeb0, boardxl.js c9406c71, xlsfx.js 6dcfebed, envworld.js c39f2377, boardxl.html 259fc7d4, xlmobile.js 33d6eafb. If they differ, stop and report.
- BASE (verified round 3, read-only, serves the owner's preview on port 5470): `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/`.
- MAIN: `C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/`; OUT = `MAIN/output/motion-20261114/`.
- Read first: `OUT/verify-r4b/VERDICT-A.md` (findings 1, 3, 4, 5, 6 and their evidence files under `logs-a/`), `OUT/r4d/BUILD-LOG.md` (your predecessor's method: gate root, hash check, HUD box measure), `OUT/r4c/tools/gates.sh`.
- Anchors in CA: punch `js/boardxl.js:260-270` (`punchM`, `camPunch`, `punchLive`), light-layer reset on punch `js/boardxl.js:917`, lantern read `js/boardxl.js:1252`, punch constants and `impAfterUpdate` body near `js/xlplay.js:7752-7800`, exports `cues` / `lanternDim` near `js/xlplay.js:8050`, SOUND switch `boardxl.html:72-75`, `:233`, key legend `:234-240`.

## 2. Task
- **E1 punch carries into the next round** (finding 3). PLAY pressed 5 frames after a catch: the punch tail (1.0020, 1.0012, 1.0007, 1.0004) still shows in the new round. Required: from the first paint of a new round the punch is exactly 1, however early PLAY is pressed. The reset must live on the presentation side (for example in `impAfterUpdate`, on the rise of the `commit` cue); no logic handler may write punch state.
- **E2 phone camera residue** (finding 4). On 390x844 the camera y stays up to 0.5 px off BASE for about 20 frames after a punch has ended. Find the cause (likely the clamp or follow solve seeing the punched scale). Required: the punch is a pure post-transform; once the punch is back to 1 the camera transform equals BASE exactly on the same frame, on desktop and phone. If that cannot be done without touching camera logic that gates depend on, stop and report the cause with file:line instead of forcing it.
- **E3 desktop board shrank** (finding 5). At 1280x720 the board scale is 0.36105 in CA against 0.36887 in BASE (2.12% smaller on every frame); phone is unaffected. Isolate the cause (the SOUND switch box, the longer key legend, or a wrap). Required: board scale and board box identical to BASE at 1280x720 and 1920x1080, with the SOUND switch still visible, reachable by keyboard, 44 px tall hit target on phone, and no layout shift when it appears. Prefer the smallest change (take the switch out of the row's flow, or keep the legend to its BASE length). Do not restyle the switch.
- **E4 stale lantern dim on the default page** (finding 6). `js/boardxl.js:1252` reads `fx.dimLantern` directly; `?env=new` already reads the guarded export `lanternDim()` (0 when no warden is on the board). Required: the default page uses the same guarded value, so no paint after PLAY carries an old dim. The lantern factor per frame during a fake and a real approach stays numerically identical to the current CA.
- **E5 control series for the core gate** (finding 1). `_qa-xl-play --core` check 1c went red once in 10 runs (dE00 17.0 against floor 17) while four other browser jobs ran. Run the gate 8 times against BASE and 8 times against your final CA, alternating BASE, CA, BASE, CA, with nothing else of yours running. Report all sixteen 1c values and the pass counts. Do not edit the gate, do not tune the game to the gate. If CA is lower than BASE by more than the run-to-run spread, say so plainly and name the round-4 feature you suspect.

## 3. Constraints
- Presentation only. `js/xlmath.js` (bfa9be3d), `js/xlround.js` (974f4c02), `js/round.js` (b39ecb7b) stay byte-identical. No new timer, random or wall clock feeding game state. No logic may read `cn`, `fx`, punch or sound state.
- RG-C5: nothing scales with stake, win, streak or session. No particles.
- Integrity: a fake and a real warden approach stay indistinguishable until the reveal frame in every channel you touch (punch, dim, lantern factor, HUD boxes).
- Weight: `?env=new` stays under 10,485,760 B on the wire; report your byte delta.
- Never edit a gate, never run `_qa-player-art`, no git commit, no push, no package installs. Do not touch BASE, the preview on 5470 or its PID. Ports 5470, 5481-5483, 5485, 5486, 5493, 5499 are taken; use 5491 and 5492, check they are free, kill only your own PIDs when done.
- The PC is shared: publish no frame-time numbers.
- Bash commands that chain several commands with `&&` or `;` fail here with an "unexpected EOF" error: put multi-step commands in a script file under `OUT/r4e/tools/` and run that one file. No sleep above 2 s.
- UI part (E3): apply the skills `emil-design-eng`, `taste-skill`, `ui-design`, `anti-ui-slop`, `apple-design`, `apple-hig`, `deslop`.
- No sub-agents. Stay under about 250k tokens; a check you cannot finish is NOT PROVEN, not PASS.

## 4. Expected output
- Edited files in CA only. Old versions saved first under `OUT/r4e/before/`.
- `OUT/r4e/BUILD-LOG.md`: per item E1-E5 the cause, the change (file:line before → after), every check with its real output quoted, new md5 + size of each changed file, byte delta.
- `OUT/r4e/delta.diff` (`diff -u`, old CA → new CA), harness scripts under `OUT/r4e/tools/`.

## 5. Verification criterion (yours to run; an independent verifier re-runs it)
1. Logic frame hashes CA-new = BASE, 8 seeds, dt 16.667, both pages, desktop and phone, with a must-fail control that fails.
2. E1: punch value per paint after PLAY pressed 1, 5 and 10 frames after a catch: exactly 1 from the first paint of the new round. The old CA must fail the same probe.
3. E2: camera transform CA-new vs BASE per frame on phone and desktop through strike, catch and cash-out: equal on every frame where the punch is 1. The old CA must fail the same probe on phone.
4. E3: board scale and board box CA-new = BASE at 1280x720 and 1920x1080 on both pages; all HUD boxes at 390x844 and 360x640 unchanged against the current CA; the switch is visible and focusable after load and hidden before it.
5. E4: lantern factor series before vs after identical for fake and real on the default page; no dimmed paint after PLAY in the pinned-drift, manual-step probe the verifier used (`OUT/verify-r4b/logs-a/v3-stale.txt`).
6. Gates from the gate root: `_qa-ghost-trace` 6/6, `_qa-hit-visible` both pages, `_qa-lavabounce`, `_qa-warden-shadow` red on W1/W2/W4 only, and the E5 series.
7. Console clean through one full round on both pages.

End your reply with: Gedaan / Checks 1-7 (PASS, FAIL or NOT PROVEN with numbers) / E5 table / Niet gelukt of onzeker / Nieuwe md5s. Claims without quoted tool output count as not done.
