# VERDICT-F round 4f delta check (Jev d-20261120T102341-2b3b64), verifier = Sonnet 5.5, independent of the maker (Opus 5.5)
CA md5 at start = brief for all nine files (boardxl.html 071e13a0, xlsfx.js b29c973e, xlplay.js e29286d1, boardxl.js 6be08aa2, envworld.js c39f2377, xlmobile.js 33d6eafb, xlmath.js bfa9be3d, xlround.js 974f4c02, round.js b39ecb7b). Before-files md5 7dfc2d7b / 6dcfebed / b320eeed (= maker's log).
Servers: 5494 = CA, and `/old/` on 5494 = CA tree with the three r4f/before files (the "before" control); 5496 = BASE (tools/srv.mjs, read-only; pids in logs/pids.txt). Own harness in tools/, raw output in data/ and logs/. Nobody can hear the output: judged by counts, start() logs and layout numbers only. Headless Chrome, no real device.

## Settled lines (appended as settled)

### F1 PASS (logs/f1.txt, logs/f1b.txt, tools/f1.mjs)
- The maker's `r4f/delta.diff` is exactly my own `diff -u` of the three before-files against CA (bodies byte-identical, 98 lines each, 19 added and 9 removed lines = the "28 changed lines"; logs/my_delta_body.txt vs maker_delta_body.txt, tools/dchk.sh). The before-files md5 equal the maker's recorded old md5 (7dfc2d7b, 6dcfebed, b320eeed).
- Whole-file line diff old vs new xlplay.js: 8365 lines both, differing line numbers `[7754]` only (one hunk).
- Hunk inside a block comment: comment opens at 7750 (`/* r4a IMPACT + CUES ...`, line before is blank), 0 `*/` between 7750 and 7753, the first `*/` on 7754 is at col 110 of 112 with an empty tail after it (old line: `*/` at col 36, empty tail). The new text is `No game logic reads cn; the punch reads cn.commit only to scope itself to its round (impKick, impPunch). */`.
- Own lexer (tools/f1.mjs, strings, template literals and regex literals kept, `//` and block comments removed, whitespace collapsed): stripped length old/new 166223 / 166223, sha256/16 e16ac083f7de8a25 both, EQUAL true, 1043 comments seen on both sides.
- Controls that fail: A one code char changed (`PUNCH_K = 7` to `8`) -> stripped equal false; C code smuggled at a comment boundary -> equal false; B comment word changed -> equal true (must be true).
- The six other files: md5 of CA = the brief for boardxl.js, envworld.js, xlmobile.js, xlmath.js, xlround.js, round.js (first 8 hex all match; full list in the md5 run at the top of this file). Of the CA code files only boardxl.html, js/xlsfx.js, js/xlplay.js, js/boardxl.js, js/envworld.js differ from BASE (earlier rounds); the last six hours changed only those five by mtime, and boardxl.js and envworld.js hold the brief's md5.
- Because no code outside boardxl.html and js/xlsfx.js changed, the logic hashes (part C gates) are NOT re-run. Stated, not proven by a re-run.

### F2 PASS on gap, hit target and desktop-unchanged; 7 of 8 border taps at 1 px inset (see MINOR 1) (data/f2.json, f2c.json, logs/f2_sum.txt, f2.log, f2b.log, f2c.log, tools/f2*.mjs)
Method: every visible leaf box (text spans, buttons, legend; canvas and viewport-sized wrappers excluded) of the page, gap = distance to the switch, negative = overlap; idle and 1.8 s into a round started by a real click on PLAY; both pages (def, env); new = CA, old = the same tree with the three r4f/before files (`/old/` on 5494). Real clock, real input, headless Chrome.
- 360x640 new: switch x 8..65.45, y 586..630 (57.45 x 44), nearest `button.k.lf` at **10.55 px**, idle and in a round, both pages. **Control:** old = switch 12..77.45 (65.45 x 44), gap **-1.45** (overlap), idle and round, both pages: the before-files fail, the new files pass.
- 390x844 new: gap **15.16** (idle and round, both pages), switch 65.45 x 44, rect of every element identical to old (66 of 66 unchanged, the 390 rule is the old one).
- Hit target: 57.45 x 44 at 360 (width >= 44, height 44), 65.45 x 44 at 390.
- Taps: elementFromPoint plus REAL taps (touchscreen) on the 4 corners and 4 edge midpoints. At **2 px inset: 8 of 8 toggled the switch** at 360x640 and 390x844, both pages (logs/f2c.log). At the brief's **1 px inset: 7 of 8**: the bottom-right corner (x = right-1, y = bottom-1) lands on `div#pad` (phone) / `div.hud` (desktop), not on the switch. Cause: the switch has `border-radius: 4px`; the hit grid (logs/f2b.log) shows the 1 px corner pixel at bottom-right is outside the rounded corner (dx 1, dy 1 -> pad; dx 2, dy 2 -> switch). The before-files do exactly the same at 390 and on desktop, so 4f did not cause it and the point is outside the painted shape. Reported as MINOR 1, not as FAIL: I read the brief's "reaches the switch" as the painted switch; if the owner means the literal 1 px corner, this line is 7/8.
- Desktop 1024x600, 1280x720, 1920x1080, both pages: rect of every body element (66) incl. the switch **identical to old, moved 0** in all six cells; gaps 9.75 / 13.75 / 596.36 same as old. Control that can fail: the same comparator at 360x640 reports moved 1 (`BUTTON#sfxbtn 12,586,65.45,44 -> 8,586,57.45,44`), at 320 and 375 also 1.
- Extra widths (no rule yet, for the owner): **375x667 new 18.05 px (old 6.05)**; **320x568 new -9.45 px = still an overlap (old -12)**. Measured: 360 -> 10.55, 375 -> 18.05, 390 -> 15.16; 320 px phones still overlap the left pad key by 9.45 px (MINOR 2). Between 320 and 360 only 320 was measured (the maker computes the gap falls under 8 px below about 355 px; not measured by me).
- Not a violation, noted: `div#pad` (0,490 -> 360,640, pointer-events auto) and `div.hud` are full containers whose box contains the switch; they are in the before-files too and are not leaf boxes.

### F3 PASS (data/f3.json, logs/f3.log, logs/f3_sum.txt, tools/f3.mjs)
Real keyboard (puppeteer keyboard.press), real clock; `startRound` wrapped as a counter (`sr`); phase kind, balance and bet read from the DOM/engine before and 600-700 ms after each press. Both pages x desktop 1280x720 and phone 390x844; variants new (CA), old (before-files via `/old/`), base (5496, no switch).
- **New, Tab to the switch (4 tabs desktop, 5 phone), Space:** sound toggles (`on` true -> false, `aria-pressed` "false"), phase stays `bet-entry`, `sr` 0, balance stays `1000.00`, bet `10.00`. Second Space toggles back (`on` true, `sr` 0). Then Enter toggles, then key N toggles, phase still `bet-entry`, `sr` 0. 4 of 4 cells (def/env x d1280/p390): `spaceToggles true noRound true balSame true enter true n true`.
- **Control (before-files), same press:** `on` stays true, phase `bet-entry` -> `runup`, `sr` 1, balance `1000.00` -> `990.00`; the second Space makes `sr` 2. 4 of 4 cells. So the check fails on the old files and passes on the new.
- **What Space does elsewhere (new = old = BASE, identical in all 12 cells):** focus on body: round starts (`sr` 1, `bet-entry` -> `runup`, balance 1000.00 -> 990.00). Focus on `#bet-down` (first Tab stop): same, bet stays `10.00` (the key handler runs `go()` and `preventDefault()`, the bet button does not fire). Focus on `#go` (PLAY, third Tab stop): same, one round (`sr` 1, not 2). So behaviour on body, PLAY and a bet button is unchanged by 4f and equals BASE.

### F5 PASS as specified (data/f5.json, logs/f5.log, tools/f5.mjs) + a MAJOR found next to it (data/f5b.json, logs/f5b.log, tools/f5b.mjs)
Real clock, 1280x720, both pages. Scripted batch from page script, all `isTrusted=false` (printed): keydown on window ('x'), keydown on body (Enter), pointerup on body, mousedown on body, touchend on body, pointerup on #go. AudioContext constructions counted with the Proxy from p2.js.
```
new_def  scripted made 0 | real key x -> made 1 running | real mouse click -> 0 -> 1 running | real touch tap (phone) -> 0 -> 1 running
new_env  same numbers
old_def  scripted made 1 (control: the before-files create a context from script events)
old_env  scripted made 1
m3_def   (new files with `!e.isTrusted || ` deleted from js/xlsfx.js:104, served by request interception) scripted made 1
m3_env   scripted made 1
```
Controls that fail: the before-files and the one-token mutation both build a context from the scripted batch; the new files do not. A real key press, a real mouse click and a real touch tap each create exactly one running context on the new files, so the gate is not simply closed.

**F5b MAJOR (not in the brief's four event types, but the brief's severity rule names "an AudioContext without a real gesture"):** two script paths still build an AudioContext because they reach `toggle()` -> `unlock()` without passing `gesture()`:
1. a script-dispatched `keydown` with key `n` (boardxl.html:651 `if (k === 'n') sfxFlip();`, no isTrusted check), and
2. a programmatic `document.getElementById('sfxbtn').click()` (boardxl.html:594 click listener -> sfxFlip, no isTrusted check).
Whenever such an event turns sound ON, `js/xlsfx.js:84` (`if (on) X.unlock()`) constructs the context. Raw (logs/f5b.log, `isTrusted:false` on the dispatched event):
```
new_def_storedOff  start made 0 | scripted keydown n  -> made 1 state running on true | again -> closed on false | .click() -> made 2 on true
new_def_storedOn   start made 0 | scripted keydown n  -> made 0 on false | again -> made 1 running on true | .click() -> made 1 closed | .click() -> made 2
new_env_*          same numbers;  old_def_* / old_env_*: identical to new (the path was never gated)
```
So the 4f repair (G4) closes the generic gesture handler only; it does not close the sound-switch path. Not caused by 4f (old = new on this probe), but 4f claims "no AudioContext without a real gesture" and this is the remaining way. In a real browser the autoplay policy would keep that context suspended (not audible) until a real gesture, in this headless run it read "running" at once, so I cannot show audible output; the construction itself is what the rule forbids. Fix direction (owner / maker decide): gate `sfxFlip` (or `toggle`'s `unlock()` call) on the triggering event's `isTrusted`.

### F4 PASS (data/f4.json, data/f4b.json, logs/f4.log, logs/f4b.log, tools/f4.mjs, f4b.mjs, p3.js)
Virtual clock (vc.js), seeded round (seed 19), real PLAY click as the first gesture, every oscillator/buffer-source `start()` logged with the frame and the context state, every `S.play*` logged. Frame = 16.667 ms virtual. Variants: new (CA), old (before-files), m1 (CA with `live()` cut to `ctx.state === 'running'`, grace removed), m2 (CA with `live()` = true, gate removed); m1 and m2 are served by request interception, nothing on disk changed.

**S1, the context suspended from the test (real `ctx.suspend()` awaited, page visible) while cues rise, then `ctx.resume()`:**
```
new def d1280: first gesture plays [playStart,playDot,playDot] made 1 running | suspended 120 frames, cue rises 15, plays 0, voice starts logged while suspended 0
               resume frame plays 0 starts 0, next frame 0 | after resume rises 11 plays 11, per-frame mismatch 0, max plays in one frame 1
new env d1280, new env p390: identical numbers
old def d1280: suspended rises 15, plays 15, voice starts while suspended 17 (they sound at resume); max plays in one frame 2   <- control fails
old env d1280, old env p390: same (15 / 17)
```
So with the new files nothing is started or scheduled while suspended, after resume only cues that rise from then on play (11 rises, 11 plays, same frame), no burst (0 voices in the resume frame, 0 in the next).

**S2, the grace band** (state model p3.js: the page READS `suspended` until 600 ms after the resume request, the real context keeps running so voices are countable; pinned `suspended` and no gesture first, then one real key press `x`). Rises are listed as `k:plays` with k = frames after the gesture (x 16.667 ms):
```
new def d1280  no-gesture rises 3 plays 0 | 2:1 10:1 19:0 27:0 35:0 44:1 52:1 60:1 69:1 77:1  bad 0
old def d1280  no-gesture plays 4          | 2:1 10:1 19:1! 27:1! 35:1! 44:1 ...          bad 3 (cues later than 250 ms on a suspended context play)
m1  def d1280  no-gesture plays 0          | 2:0! 10:0! 19:0 27:0 35:0 44:1 ...           bad 2 (a cue within 250 ms is dropped)
m2  def d1280  no-gesture plays 4          | 19:1! 27:1! 35:1!                            bad 3
new env p390: same table as new def; old and m1 env p390: same failures
```
Boundary sweep (gesture later by 4, 5, 8, 9 frames, new, def d1280, data/f4b.json): `k=14` (233.3 ms) plays, `k=15` (250.005 ms) does not, `k=35` (583 ms, still reads suspended) does not, `k=36` (600 ms, reads running) plays; zero bad in all four, and m1 fails the same rows that are within 250 ms (6:0!, 5:0! 14:0!, 2:0! 11:0!). Rule as implemented: `live()` is true while the context runs or within WAKE_MS (250 ms) of a creation, `resume()` request or visibility resume (js/xlsfx.js:34-37).

**S3, the first gesture is the PLAY click** and the context reads `suspended` for 100 ms after creation (model D = 100): new, def d1280 and env p390: first plays `[frame 30 playStart, 38 playDot, 46 playDot, 54 playDot]`, 3 voices started at frame 30 while the state read `suspended`. m1 (grace removed): first play is `playDot` at frame 38, `playStart` lost -> the check fails on the mutation. (old and m2 also play it; they have no gate, so they are not the control for this line.)
With the context running at creation (S1, the usual headless case) `playStart` is the first play in all variants.

Limits: the "suspended" state in S2 and S3 is a model of what the page reads (headless Chrome never leaves a context suspended after a gesture), S1 is a real suspend. The 250 ms grace is a boundary I verified in virtual time; on a real device where resume takes longer than 250 ms the first cues drop by design (INFO 3). Nobody can hear the output.

### F7 PASS (logs/f7.log, data/d4/*.json.gz, tools/f7.sh, d4.mjs and cmp4.mjs copied from verify-r4d)
Argument from the diff: which inputs the new code reads. boardxl.html: the viewport width (CSS media query on `body.is-portrait`, which comes from the layout predicate, not from the round), and in the key handler only `e.key` and `e.target === elSfx` (boardxl.html:644-645). js/xlsfx.js: `ctx.state`, `performance.now()`, `document.hidden`, `e.isTrusted`, `e.type`, `e.key`, `e.target`, and the existing `P.cues()` at :89. A grep of js/xlsfx.js for `SwoobahXLPlay|hunter|fake|balance|stake|wager|P.` finds only :89 (`P.cues()`), the comment at :2 and the test seam comment at :98. js/xlplay.js is comment only (F1). `woke` is set only by a gesture, a context creation or a visibility change, never by the warden. So nothing the delta reads can differ between a fake and a real warden approach; the cue counters stay the only game input and part D (D4) showed them equal up to the reveal.
Re-run of the forced pair (same seed 19, same script A, same 12 dots eaten, a real PLAY click as first gesture; the only difference is the fake flag), one pair per page, real mouse input, virtual clock, frozen CSS transitions, DOM + title + computed style + cue counters + audio counters + phase + play log compared row by row up to the reveal row:
```
def FA vs RA : reveal 37, 37 rows compared, fake true/false, playsPre 16/16, firstDiff {} EQUAL
env FA vs RA : reveal 37, 37 rows compared, fake true/false, playsPre 16/16, firstDiff {} EQUAL
def FA sfx vs RA sfx (SOUND clicked during the approach): reveal 37, playsPre 15/15 EQUAL
env FA sfx vs RA sfx: reveal 37, playsPre 15/15 EQUAL
same-run controls (fake vs fake, 151 rows): def EQUAL, env EQUAL
must-fail (fake vs fake with the title changed at row 12): def DIFF at row 13 (dom, title), env DIFF at row 13
```
The thief position is not a channel (known tell in BASE, js/xlplay.js:4839, part D). Not re-run: natural-seed pairs (part D showed their same-run control fails), other viewports.

### F2 addendum: the label still fits the narrower switch (data/f2d.json, data/f2d_p360_on.png, f2d_p360_off.png, f2d_p320_on.png)
At 360x640 and 320x568, SOUND ON and SOUND OFF: client width 55, scroll width 55, text width 51.45, padding 2 px each side, font 15 px, text inside the box. No clipping and no overflow. The text sits about 1.8 px from the border on each side, tight but cosmetic. Old at 360: client 63, padding 6 px. I took screenshots but judged only the numbers, not the look.

---
## Closed by the lead (Fable 5.2, orchestrator) on 2026-11-20 after the verifier was cut off
The verifier (Sonnet 5.5) hit the account's weekly limit at 11:52 while its last batch (`tools/run6.sh`) was still running. The batch finished on its own at 11:55 (`logs/run6.log` ends `RUN6DONE`). Everything above this line is the verifier's own text. The F6 line and the summary below are written by the lead from the raw output of the verifier's harness; no probe was re-run or changed, and the verifier did not judge them.

### F6 PASS, with one odd row (logs/d1abc_sum.txt, d1abc_m4_sum.txt, d2_sum.txt, an_d1dg_*.txt, an_mutated.txt, d1e_sum.txt, d5_sum.txt)
- No context before a gesture: `a def` / `a env`: `made 0` before and after a full round without a gesture (702 frames, 39 rises); the control with one real gesture gives `made 1 running`.
- None with sound stored off through a full round: `b def` / `b env`: `made 0`, `osc+buf 0`, `plays []` with gestures and after the round; control with sound stored on: `made 1`, 51 voices, 42 plays.
- First gesture on the switch that turns sound off creates none; on again plays the next cue: click, key N and phone tap: `off[made 0]`, `on[made 1 running]`, `play[playStart, playDot]`, both pages. Control (mutation m4, the switch/N skip removed from `gesture()`): `off[made 1 closed]`, `on[made 2]`, so the check can fail.
- Rise and play in the same frame, full round: 4 of 4 cells (def/env x d1280/p390) `rises 1016, matched 1016, riseNoPlay 0, playNoRise 0, multi 0`, all 12 cues covered (`missing: []`). Control (mutated log): `matched 1014, riseNoPlay 2, playNoRise 1`.
- Hidden 5 s then shown, no burst: 20 of 20 rows `staleRises [] staleVoices 0 firstPlays<=0 0`. Odd row: `d1e_env_p390 stale_mid` ends with `first6 [] ctxAfter suspended`: after showing the page the context stayed suspended and nothing played. That is silence, not a burst; 19 of 20 rows resumed (`ctxAfter running`). Not explained, 1 of 20, headless Chrome (MINOR 3). The must-fail control for this line is the one from VERDICT-D; the lead did not re-derive it.
- Preference survives a reload: `persist_click` and `persist_keyN`, both pages: `off false/false/0 | reload false/false/0 | on true/true/1 | reload true/true/1`. With storage blocked (`SecurityError`) the page runs, the switch works and nothing throws (`errs [] pe 0`).
- Play functions keep zero parameters: `lens [0 x 12] allZero true`.
- Console through a round, both pages, desktop and 390 phone, catch and cash-out (8 runs): `pe 0`, `failed []`, `nonFav 0` (the 2 messages per run are the favicon 404).

## Summary
| Line | Verdict | Key number |
|---|---|---|
| F1 comment-only, untouched files | PASS | stripped xlplay.js equal (sha e16ac083f7de8a25 both); six files on the brief's md5 |
| F2 gap at 360x640 | PASS | 10.55 px new vs -1.45 px old; 390: 15.16; desktop moved 0 of 66 |
| F3 Space on the switch | PASS | sr 0, balance 1000.00 kept; old files: sr 1, balance 990.00 |
| F4 no queued cues | PASS | 0 voices while suspended (old: 17); grace boundary 233 ms plays, 250 ms does not |
| F5 trusted gestures | PASS as specified | scripted batch made 0 (old and mutation: 1) |
| F6 sound contract regression | PASS (lead, from the verifier's raw output) | 1016 of 1016 rises matched in 4 cells; 1 odd row of 20 |
| F7 integrity fake vs real | PASS | 37 of 37 rows equal up to the reveal, both pages |

**Overall: the 4f delta passes; one MAJOR stands next to it (F5b), so round 4 is not closed until that is fixed.**

Findings:
- **MAJOR F5b** (older than 4f): a script-dispatched `keydown` with key `n` (boardxl.html:651) or a programmatic `#sfxbtn.click()` (boardxl.html:594) reaches `toggle()` -> `unlock()` and builds an AudioContext without a real gesture (logs/f5b.log). Fix direction: the switch handlers act only on `isTrusted` events. Handed to repair 4g.
- MINOR 1: the 1 px bottom-right corner tap misses the switch (4 px corner radius); same in the before-files.
- MINOR 2: at 320x568 the switch still overlaps the left pad key by 9.45 px (was 12). No rule for 320 px yet: owner decides.
- MINOR 3: the odd `stale_mid` row above (context stayed suspended after the page was shown, 1 of 20).
- INFO: on a device where `resume()` takes longer than 250 ms, the first cues after a resume drop by design. Nobody heard the output; all of this is headless Chrome, no real phone.
