# BUILD-LOG r4f: last small repairs G1-G5 (Jev d-20261120T095351-ae9094), maker = Opus 5.5

CA = `C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/`. md5 at start matched the brief (boardxl.html 7dfc2d7b, boardxl.js 6be08aa2, xlplay.js b320eeed, xlsfx.js 6dcfebed, envworld.js c39f2377, xlmobile.js 33d6eafb). Old files saved first to `r4f/before/` (boardxl.html, js/xlsfx.js, js/xlplay.js; md5 7dfc2d7b / 6dcfebed / b320eeed).

Servers (tools/srv.mjs, read-only, 127.0.0.1): 5491 = CA; `/old/` prefix on 5491 = the same tree with the three saved pre-r4f files (the old CA, byte for byte); 5492 = BASE (read-only serving, for the Space-on-body compare). Ports checked free first (netstat: no match). Harness = verify-r4d's (p2.js, vc.js, seed.js, lib4d.mjs, d1abc, d1dg, an_d1dg, d1e, d5) copied unchanged into tools/; lib4d.mjs edited only for port/prefix/data folder (`TAG=new|old`, data -> `data/<TAG>/`). Every probe was run with TAG=new and TAG=old.

## Changes (file:line before -> after)

- **G1** `boardxl.html:79` unchanged; new lines 80-82: under 380 px wide (where the left pad key comes within 8 px of the switch) the phone rule becomes `left: 8px; padding: 0 2px` (was 12px / 0 6px). Switch 57.45 x 44 at 360x640 (was 65.45 x 44). Nothing else in the CSS changed; 390 and up use the old rule untouched. Breakpoint derivation: the gap with the old rule is (vw/2 - 104) - 77.45 px, which is >= 8 only from vw 379 up.
- **G2** `boardxl.html:641` -> new lines 644-645, before the Space line (now 646): `if ((k === ' ' || k === 'spacebar') && e.target === elSfx) return;` No go(), no preventDefault, so the browser's own button press (click on keyup) runs `sfxFlip`. Every other focus target reaches the unchanged Space line.
- **G3** `js/xlsfx.js`: `WAKE_MS = 250` module constant (:5), `woke` state (:24), `wake()` (:35) and `live()` (:37) with their comments (:34, :36), `chain()` calls `wake()` (:32), `unlock()` calls `wake()` before `resume()` (:78), the visibility resume calls `wake()` (:109), `poll` gate adds `live()` (:91). Rule: a voice is started only when `ctx.state === 'running'`, or within WAKE_MS after the module itself made the context or asked it to resume. A context that stops running on its own (interruption, external suspend) gets no voices from the first frame; the counters are still read into `last[]`, so no backlog. Reading of the brief: the 250 ms constant is used as the grace after a wake request (so the first cue after a creating or resuming gesture sounds), not as a grace after an interruption, because a 250 ms grace there would queue up to 250 ms of cues that all sound at resume, which check 3 forbids.
- **G4** `js/xlsfx.js` gesture (:104): `!e.isTrusted ||` added to the early return. Comment above extended (:100-101).
- **G5** `js/xlplay.js:7754` comment only: "Write-only: no logic reads cn." -> "No game logic reads cn; the punch reads cn.commit only to scope itself to its round (impKick, impPunch)."

Full diff: `r4f/delta.diff` (diff -u old CA -> new CA, 104 lines).

UI skills (G1, G2): applied apple-hig (buttons.md:28: hit region at least 44 x 44 and enough space around a button to activate it reliably), emil-design-eng / taste-skill / ui-design / anti-ui-slop / apple-design / deslop as "smallest change, no restyle": same font, colour, border, height and text; only the edge margin and side padding shrink, and only below 380 px. Screenshot of the pad at 360x640: `data/new/g1_def_p360_pad.png`.

## Checks (raw JSON in data/new/ and data/old/, scripts in tools/)

### 1. G1 gap, hit target, nothing else moved: PASS
`TAG=new node g1.mjs`, `TAG=old node g1.mjs` (d3 BOXES method: every visible leaf box, distance in px, negative = overlap; idle and 1.8 s into a round started by a real click; plus the rect of every other element), then `node g1cmp.mjs`:
```
def_p390   gap new idle/round 15.16 15.16 | old 15.16 15.16 | notSmaller true | switch w x h 65.45 x 44 | others 65 sameSet true moved 0
def_p360   gap new idle/round 10.55 10.55 | old -1.45 -1.45 | notSmaller true | switch w x h 57.45 x 44 | others 65 sameSet true moved 0
def_d1024  gap new idle/round 9.75 9.75 | old 9.75 9.75 | notSmaller true | switch w x h 70.59 x 27.5 | others 65 sameSet true moved 0
def_d1280  gap new idle/round 13.75 13.75 | old 13.75 13.75 | notSmaller true | switch w x h 70.59 x 27.5 | others 65 sameSet true moved 0
def_d1920  gap new idle/round 596.36 596.36 | old 596.36 596.36 | notSmaller true | switch w x h 70.59 x 27.5 | others 65 sameSet true moved 0
env_p390   gap new idle/round 15.16 15.16 | old 15.16 15.16 | notSmaller true | switch w x h 65.45 x 44 | others 65 sameSet true moved 0
env_p360   gap new idle/round 10.55 10.55 | old -1.45 -1.45 | notSmaller true | switch w x h 57.45 x 44 | others 65 sameSet true moved 0
env_d1024  gap new idle/round 9.75 9.75 | old 9.75 9.75 | notSmaller true | switch w x h 70.59 x 27.5 | others 65 sameSet true moved 0
env_d1280  gap new idle/round 13.75 13.75 | old 13.75 13.75 | notSmaller true | switch w x h 70.59 x 27.5 | others 65 sameSet true moved 0
env_d1920  gap new idle/round 596.36 596.36 | old 596.36 596.36 | notSmaller true | switch w x h 70.59 x 27.5 | others 65 sameSet true moved 0
control: comparator on def_p360 vs def_p390 reports moved 36 of 65
smallest phone gap (new) 10.55 | other elements moved, all cells 0
```
New 360x640: switch x 8..65.45, y 586..630; nearest box `button.k.lf` at 10.55 px; 5 of 5 inner points hit the switch (elementFromPoint), both pages. Must-fail: the old CA gives -1.45 (overlap) at 360x640 on both pages, idle and in a round, the same number verify-r4d measured. "Moved" compares idle rects new vs old; in-round rects were not compared (real clock, so round timing differs between runs), only the gap was measured in a round.

### 2. G2 Space on the focused switch: PASS
`TAG=new|old|base node g2.mjs` (real keyboard; startRound wrapped as a counter; 600 ms after each press). Per cell: Tab until #sfxbtn has focus, Space, Space again; then fresh pages for Space with focus on body and Space after one Tab (#bet-down).
```
new def_d1280 {"sw":{"pass":true,"tabs":4,"before":[true,"bet-entry",0],"after1":[false,"false","bet-entry",0,"1000.00"],"after2":[true,"bet-entry",0]},"body":["BODY","bet-entry","->","runup","startRound",1,"started",true],"bd":["bet-down","bet-entry","->","runup","startRound",1,"bet","10.00","->","10.00","started",true]}
new def_p390 {"sw":{"pass":true,"tabs":5,...same...}}   new env_d1280 pass true   new env_p390 pass true (full lines in data/new/g2.json)
old def_d1280 {"sw":{"pass":false,"tabs":4,"before":[true,"bet-entry",0],"after1":[true,"true","runup",1,"990.00"],"after2":[true,"runup",2]},...}
old def_p390 / env_d1280 / env_p390: pass false, same numbers (round started, balance 1000.00 -> 990.00, sound unchanged)
base def_d1280 {"body":["BODY","bet-entry","->","runup","startRound",1,"started",true],"bd":["bet-down","bet-entry","->","runup","startRound",1,"bet","10.00","->","10.00","started",true]}
base def_p390 / env_d1280 / env_p390: identical to the line above
```
New: Space on the focused switch toggles (on true -> false, aria "false"), second Space toggles back, startRound 0 calls, phase stays bet-entry, balance stays 1000.00. Space on body and Space on #bet-down start a round in new, old and BASE alike (startRound 1, bet-entry -> runup, bet 10.00 unchanged). Must-fail: old CA starts a round and takes the stake (990.00) in 4 of 4 cells.

### 3. G3 no queued cues on a context that is not running: PASS
`TAG=new|old node g3.mjs <env> <vp>`: virtual clock, seed 19, real PLAY click as the first gesture, 60 frames, then `ctx.suspend()` (awaited), 120 frames = 2 s virtual while dots keep rising, `ctx.resume()` (awaited), 1 frame, 90 frames. Every oscillator/buffer-source start() is logged with the context state at the call; a start() made while suspended is scheduled at the frozen clock and sounds at resume (the backlog).
```
new def d1280: firstGesture plays [[30,"playStart",0],[38,"playDot",3],...] ss0 [[30,"running"]x3,...]; suspended frames 120 cueRises 14 startsWhileSuspended 0 playsWhileSuspended 0; resume firstFrameCueRises 0 firstFrameStarts 0 backlogSoundingAtResume 0; afterResume cueRises 11 plays 11
new env d1280: identical numbers      new env p390: identical numbers
old def d1280: suspended cueRises 14 startsWhileSuspended 17 playsWhileSuspended 15 (playDot, playRopeDrop); backlogSoundingAtResume 17; afterResume cueRises 11 plays 11
```
First gesture = PLAY click: playStart at frame 30 with its 3 voices started (the context read "running" at that call in this headless run). Must-fail: old CA queues 17 voices during the 2 s that all sound at resume.

G3b, the grace and its bound (`TAG=new|old node g3b.mjs`): the context's state pinned to "suspended" (instance getter, as a context asked to resume may read for a moment), 30 frames without a gesture, one real key press (x), 40 frames:
```
new {"risesNoGesture":3,"playsNoGesture":0,"riseOffsetsAfterGesture":[2,10,19,27,35],"playOffsetsAfterGesture":[1,9],"pe":[]}
old {"risesNoGesture":3,"playsNoGesture":4,"riseOffsetsAfterGesture":[2,10,19,27,35],"playOffsetsAfterGesture":[1,9,18,26,34],"pe":[]}
```
New: no plays on a non-running context without a wake request; after the gesture, cues within 250 ms (offsets 1 and 9 frames, 16.667 ms each) play, cues after it (18, 26, 34) drop. (Row offsets are one frame ahead of play offsets in this harness; old shows the same pairing.)

### 4. G4 trusted gestures only: PASS
`TAG=new|old node g4.mjs` (real clock, 1280x720, both pages; scripted keydown, pointerup, mousedown, touchend on body + keydown on window, then one real key press x):
```
new def before 0 after scripted 0 (keydown trusted=false, pointerup trusted=false, mousedown trusted=false, touchend trusted=false, keydown on window) | after real key x {"made":1,"state":"running"}
new env before 0 after scripted 0 (...) | after real key x {"made":1,"state":"running"}
old def before 0 after scripted 1 (...) | after real key x {"made":1,"state":"running"}
old env before 0 after scripted 1 (...) | after real key x {"made":1,"state":"running"}
```

### 5. G5 comment only: PASS
`node g5.mjs`: a small lexer removes // and block comments (string, template and regex literals kept), whitespace runs collapsed, sha256 of the result:
```
raw bytes old/new 558445 558519 raw equal false
stripped length old/new 166223 166223 sha256/16 old e16ac083f7de8a25 new e16ac083f7de8a25 EQUAL true
control 1 (one code char changed) equal? false (must be false); replaced true
control 2 (comment only changed) equal? true (must be true); replaced true
```
Second method: delta.diff has one hunk for xlplay.js (@@ -7751,7 +7751,7 @@), the changed line is inside the block comment that ends on it.

### 6. Regression: PASS
verify-r4d's own scripts, unchanged, against the new CA (`tools/run6.sh`, logs in `logs/`):
- d1abc (`logs/d1abc_sum.txt`): a def/env: no gesture, full round, frames 702, rises 39, made 0, osc+buf 0, plays []; control real gesture made 1 running. b def/env stored off: made 0, plays [] through gestures and a full round; control stored on: made 1, osc+buf 51. c click/keyN def/env + phone tap env: first gesture turning sound off made 0; on again made 1 running; PLAY then plays ["playStart","playDot"], osc+buf 4. errs 0, pe 0 everywhere. Same numbers as VERDICT-D.
- d1dg + an_d1dg, seven rounds per cell, def d1280, env d1280, env p390:
```
an_d1dg_def.txt:   TOTAL {"rises":1016,"matched":1016,"riseNoPlay":0,"suppressed":0,"playNoRise":0,"multi":0,"frames":11639}
an_d1dg_env.txt:   TOTAL {"rises":1016,"matched":1016,"riseNoPlay":0,"suppressed":0,"playNoRise":0,"multi":0,"frames":11639}
an_d1dg_env_p.txt: TOTAL {"rises":1016,"matched":1016,"riseNoPlay":0,"suppressed":0,"playNoRise":0,"multi":0,"frames":11639}
```
- d5 console, real clock, the page's own loop, SOUND clicked twice and N twice, then PLAY by real click (`logs/d5.log`):
```
def d1280 catch: secs 9.7 ended true banner "THE BUSTER GOT YOU" plays 42 made 2 ctx closed,running ... msgs 2 nonFavicon 0 [] pageerrors 0 failedReq []
env d1280 catch: secs 9.7 ended true banner "THE BUSTER GOT YOU" plays 42 made 2 ctx closed,running ... msgs 2 nonFavicon 0 [] pageerrors 0 failedReq []
env p390 cash: secs 20.5 ended true banner "CASHED OUT" plays 115 made 2 ctx closed,running ... msgs 2 nonFavicon 0 [] pageerrors 0 failedReq []
```
- Extra, not asked: d1e hidden-tab variants, new CA, def d1280 (`TAG=new node d1e.mjs 0 d1280`): ctl plays at offsets 24/32, clean 25/33, stale 24/32 (playStep, playWithdraw), clean_mid 29/37 and stale_mid 28/36 (playDot); first frame back 0 plays; ctx suspended while hidden, running after, made 1. Same pattern as VERDICT-D D1e.
- Extra: the `__ctx` test seam of older harnesses (alive/lib.mjs launch, no autoplay flag) is not affected: `tools/seam.mjs` shows a context made without a gesture reads "running" at once in headless Chrome under both launch configs, so `live()` is true there.
- md5 of the untouched files (CA, after all runs): js/boardxl.js 6be08aa2, js/envworld.js c39f2377, js/xlmobile.js 33d6eafb (= brief); js/xlmath.js bfa9be3d, js/xlround.js 974f4c02, js/round.js b39ecb7b (= BASE, md5 of BASE copies taken read-only).

## Changed files
| file | old md5 / bytes | new md5 / bytes | delta |
|---|---|---|---|
| boardxl.html | 7dfc2d7bebd05c99fef107553cc64b42 / 38950 | 071e13a03462abf31d15da6c0e5fec60 / 39445 | +495 |
| js/xlsfx.js | 6dcfebededf03afb45ce8868479acaca / 6511 | b29c973e343e0cfa9e783517b376560b / 7087 | +576 |
| js/xlplay.js | b320eeed26b2c82a4a9961a5ed2e5504 / 558445 | e29286d182227765d669d8ffdb1b8c0d / 558519 | +74 (comment only) |

## Not done / limits
- Nobody listened; sound judged by counts and start() logs only. Headless Chrome, no real device, no real interruption (suspend forced through `ctx.suspend()`; the WAKE_MS grace shown with a pinned state getter, G3b).
- In the G3 runs the context already read "running" when playStart started, so the grace was not needed there; G3b is the only evidence for the grace itself.
- G1 "moved" compares idle rects only; 375 px (also under the breakpoint) was not measured. Computed, not measured: with the new rule the gap is (vw/2 - 104) - 65.45 px, so it falls under 8 px below 355 px wide and becomes an overlap below about 339 px (e.g. 320 px phones). The brief names only 360 and 390.
- Housekeeping: servers 5491 (pid 48132) and 5492 (pid 1632) stopped after a command-line check (tools/stop.ps1). BASE, port 5470 and its PID untouched. No commit, no push, no installs, no gate edited, _qa-player-art not run.

