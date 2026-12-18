# Round 4e: build log (maker)

Jev d-20261120T065816-7eab5c, kind make, tier build_h. Maker: codotty (Opus 5.5, effort high). Self-check only;
this is not a verification.

- CA = `C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/` (the only tree edited)
- BASE = `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/` (read only, never edited)
- Old copies of every CA file I could touch are in `before/`.
- Diff: `delta.diff` (143 lines, 11 hunks).
- Harnesses: `tools/`.
- Raw logs: `logs/`, `gate-logs/`, `data/`.

## 0. Starting state (md5, checked before any edit)

| file | CA at start | BASE |
|---|---|---|
| js/xlplay.js | 07caeeb0 | e0cc77e2 |
| js/boardxl.js | c9406c71 | 21fb8580 |
| js/xlmobile.js | 33d6eafb | 33d6eafb |
| js/envworld.js | c39f2377 | cd03c123 |
| js/xlsfx.js | 6dcfebed | (none) |
| boardxl.html | 259fc7d4 | 112b9fc7 |
| js/xlmath.js / js/xlround.js / js/round.js | bfa9be3d / 974f4c02 / b39ecb7b | the same |

The CA values matched the brief.

## 1. Per item

### E1: the punch tail carried into the next round

**Cause.** `impPunch()` (xlplay.js, old :7763-7767) was a pure function of `play.clockMs - imp.at`. The clock runs on
across a commit, so a punch kicked at a catch or cash-out kept decaying into the new round's run-up. A paint
between the commit and the next `P.update()` also drew the stale `punchM` that boardxl got from the last update.

**Change.**
- xlplay.js :7758 → :7761: `imp` gains `cm: 0`.
- xlplay.js :7761 → :7764: `impKick` records `imp.cm = cn.commit`, the round the punch was kicked in.
- xlplay.js :7765 → :7770: `impPunch` returns 1 when `imp.cm !== cn.commit`.
- xlplay.js new :7796: `B.punchSource(function () { return [impPunch(), imp.px, imp.py]; })`.
- boardxl.js :260 → :260-262: new `punchSource(fn)`.
- boardxl.js :264 → :271-272: `punch()` reads the source at paint time.

This makes the very first paint of the new round read 1. The reset lives only in presentation code: `imp` and
`cn` are presentation cue state, and `cn` is the read-only cue counter. No logic handler writes punch state.

**Check 2 (probe_e14).** Desktop 1280x720, both pages. PLAY pressed 1, 5 or 10 frames after a catch, in two
modes: live (`l`) and drift pinned plus a manual paint (`p`). `__punchAlways` was on so the punch was really drawn.

New CA, all 12 scenarios:

```
new e1-def-1l paints 134 punched paints in the old round 2 | paints of the new round 30 with punch != 1: 0  first new-round paint [1,1,"runup",1] errs 0
new e1-def-1p paints 137 punched paints in the old round 2 | paints of the new round 32 with punch != 1: 0  first new-round paint [1,1,"runup",1] errs 0
new e1-def-5l paints 138 punched paints in the old round 6 | paints of the new round 30 with punch != 1: 0  first new-round paint [1,1,"runup",1] errs 0
new e1-def-5p paints 141 punched paints in the old round 6 | paints of the new round 32 with punch != 1: 0  first new-round paint [1,1,"runup",1] errs 0
new e1-def-10l paints 143 punched paints in the old round 11 | paints of the new round 30 with punch != 1: 0  first new-round paint [1,1,"runup",1] errs 0
new e1-def-10p paints 146 punched paints in the old round 11 | paints of the new round 32 with punch != 1: 0  first new-round paint [1,1,"runup",1] errs 0
new e1-env-1l paints 134 punched paints in the old round 2 | paints of the new round 30 with punch != 1: 0  first new-round paint [1,1,"runup",null] errs 0
new e1-env-1p paints 152 punched paints in the old round 2 | paints of the new round 32 with punch != 1: 0  first new-round paint [1,1,"runup",null] errs 0
new e1-env-5l paints 138 punched paints in the old round 6 | paints of the new round 30 with punch != 1: 0  first new-round paint [1,1,"runup",null] errs 0
new e1-env-5p paints 156 punched paints in the old round 6 | paints of the new round 32 with punch != 1: 0  first new-round paint [1,1,"runup",null] errs 0
new e1-env-10l paints 143 punched paints in the old round 11 | paints of the new round 30 with punch != 1: 0  first new-round paint [1,1,"runup",null] errs 0
new e1-env-10p paints 161 punched paints in the old round 11 | paints of the new round 32 with punch != 1: 0  first new-round paint [1,1,"runup",null] errs 0
```

The old CA, same probe (`logs/e14_old.log`), first lines:

```
old e1-def-1l ... paints of the new round 30 with punch != 1: 9 [[1.0125625336023718, ...
old e1-def-1p ... paints of the new round 32 with punch != 1: 11 [[1.017239984234248, ...
old e1-def-5l ... paints of the new round 30 with punch != 1: 5 [[1.00200119914309, ...
old e1-def-10l ... paints of the new round 30 with punch != 1: 0  first new-round paint [1,1,"runup",1]
old e1-def-10p ... paints of the new round 32 with punch != 1: 2 [[1.0002291380360355, ...
```

Must-fail on the old CA: 10 of 12 scenarios show punch != 1 on new-round paints. Examples: def-1l 9 bad paints
(first k 1.01256), def-1p 11 (1.01724), def-5l 5 (1.00200), def-5p 7, def-10p 2 (1.000229). The env page shows the
same pattern. The two 10l cases are 0, because the punch had already run out. Data: `data/e14_new.json`,
`data/e14_old.json`, `logs/e14_*.log`, comparator output `logs/cmp_e14.txt`.

### E2: phone camera residue after a punch

**Cause** (file:line, CA and BASE identical). Per frame, `M.beforeDraw()` (js/xlmobile.js) runs before
`B.draw()`, and it reads `B.view` as the previous paint left it. After a punched paint that is
`scale x k`, `w x k`, `h x k`.
- xlmobile.js:148-152 (`computeWant`): `hx = cw/2/s` and `hy` are computed with that punched `s`, so the clamped
  `wantY` shifts.
- xlmobile.js:197-208: the settle and snap thresholds use the same punched `s`.

The follow-cam then chases a target it should never have seen, and needs about 20 frames to return. That is the
up-to-0.5 px residue.

**Change.** No edit to xlmobile.js, and no camera logic touched; xlmobile.js is still 33d6eafb.
- boardxl.js `punch()` (new :270-283) stores the pre-punch view in `punchBase` before applying the punch.
- New `B.unpunch()` (boardxl.js :266-270) restores exactly that view.
- The page calls `B.unpunch()` right before `M.beforeDraw()`, in both `paintEnv()` (boardxl.html new :320) and
  `paint()` (new :340).

The camera solve therefore always sees the unpunched view, and the punch is a pure post-transform applied after
the camera. `drawPathLights` (boardxl.js :930) still runs after layout and reads `punchLive()`, unchanged.

**Check 3 (vrun with the `punch` and `rsz` flags).** The view is logged per frame at full precision
(`f.vx = [x, y, scale, w, h]`, `f.pu = punch`). `e2cmp.py` splits by seed and compares frame by frame while the
logic hash is equal. Where the punch is 1, the view must equal BASE exactly. Where it is above 1, the scale must
equal BASE x punch.

`logs/cmp_e2.txt`, verbatim (A = first tag, B = second; `r` = the `rsz` runs, `c` = the catch series with no
cash-out):

```
=== e2cmp newr vs baser
newr/baser phone   def seeds 6 frames 4587 compared 4587 (not compared after a logic split 0) | punch==1: 4477 frames, view != B on 0 (max 0), of which in the 40 frames after a punch: 428 frames, 0 differ; first None | punch>1: 110 frames, scale != B*punch on 0 | kicks {'strike': 5, 'cash': 6, 'catch': 0}
newr/baser phone   env seeds 6 frames 4587 compared 4058 (not compared after a logic split 529) | punch==1: 3958 frames, view != B on 0 (max 0), of which in the 40 frames after a punch: 388 frames, 0 differ; first None | punch>1: 100 frames, scale != B*punch on 0 | kicks {'strike': 5, 'cash': 5, 'catch': 0}
=== e2cmp oldr vs baser
oldr/baser phone   def seeds 6 frames 4590 compared 3733 (not compared after a logic split 857) | punch==1: 3623 frames, view != B on 71 (max 0.731238), of which in the 40 frames after a punch: 428 frames, 71 differ; first (0, 308, [-1236.5206161964443, -361.9195178918819], [-1236.16517678088, -361.9195178918819]) | punch>1: 110 frames, scale != B*punch on 0 | kicks {'strike': 5, 'cash': 5, 'catch': 0}
oldr/baser phone   env seeds 6 frames 4590 compared 3204 (not compared after a logic split 1386) | punch==1: 3104 frames, view != B on 49 (max 0.699721), of which in the 40 frames after a punch: 388 frames, 49 differ; first (0, 308, [-1236.5206161964443, -361.9195178918819], [-1236.16517678088, -361.9195178918819]) | punch>1: 100 frames, scale != B*punch on 0 | kicks {'strike': 5, 'cash': 4, 'catch': 0}
=== e2cmp baser2 vs baser
baser2/baser phone   def seeds 6 frames 4587 compared 3146 (not compared after a logic split 1441) | punch==1: 3146 frames, view != B on 0 (max 0), ...
baser2/baser phone   env seeds 6 frames 4584 compared 3672 (not compared after a logic split 912) | punch==1: 3672 frames, view != B on 0 (max 0), ...
=== e2cmp newc vs basec
newc/basec phone   def seeds 4 frames 49414 compared 49414 (not compared after a logic split 0) | punch==1: 49225 frames, view != B on 0 (max 0), of which in the 40 frames after a punch: 680 frames, 0 differ; first None | punch>1: 189 frames, scale != B*punch on 0 | kicks {'strike': 17, 'cash': 0, 'catch': 1}
newc/basec phone   env seeds 4 frames 49414 compared 49414 (not compared after a logic split 0) | punch==1: 49225 frames, view != B on 0 (max 0), of which in the 40 frames after a punch: 680 frames, 0 differ; first None | punch>1: 189 frames, scale != B*punch on 0 | kicks {'strike': 17, 'cash': 0, 'catch': 1}
newc/basec desktop def seeds 4 frames 49413 compared 49413 (not compared after a logic split 0) | punch==1: 49232 frames, view != B on 0 (max 0), of which in the 40 frames after a punch: 688 frames, 0 differ; first None | punch>1: 181 frames, scale != B*punch on 0 | kicks {'strike': 17, 'cash': 0, 'catch': 1}
newc/basec desktop env seeds 4 frames 49413 compared 49413 (not compared after a logic split 0) | punch==1: 49232 frames, view != B on 0 (max 0), of which in the 40 frames after a punch: 688 frames, 0 differ; first None | punch>1: 181 frames, scale != B*punch on 0 | kicks {'strike': 17, 'cash': 0, 'catch': 1}
=== e2cmp new vs base   (first try, WITHOUT rsz; kept because it shows why rsz exists)
new/base phone   def ... punch==1: 4471 frames, view != B on 4471 (max 0.00272223) ... first (0, 0, [-632.2750157846115, ...], [-632.2736324765684, ...])
new/base phone   env ... punch==1: 4471 frames, view != B on 4471 (max 0.83735) ... first (0, 0, ...)
new/base desktop def ... punch==1: 4480 frames, view != B on 0 (max 0), of which in the 40 frames after a punch: 428 frames, 0 differ ...
new/base desktop env ... punch==1: 4480 frames, view != B on 0 (max 0), of which in the 40 frames after a punch: 428 frames, 0 differ ...
```

How to read it:
- The phone `new/base` rows (no rsz) differ from **frame 0 of seed 0**, before any punch. That is the per-load
  portrait zoom noise (BASE vs BASE has it too). That is why `rsz` exists; the rsz rows (`newr/baser`) are the
  phone verdict.
- BASE has no punch (the punch is r4a, CA only). So the BASE-vs-BASE control has no post-punch window; it shows
  only that rsz makes two BASE loads agree exactly.
- E2 env coverage on the cash series is partial: 4058 of 4587 frames, because of the async settle. The catch
  series covers every frame on all four cells.

Notes:
- `rsz` pins the drift to 0, fires a resize event and waits 1,500 ms before seed 0. This was needed because on
  phone the portrait zoom is picked from `B.cellSize` at resize time, and that carries the camera drift. So the
  phone scale differs per page load, BASE vs BASE too. That is a BASE property, not mine.
- An async cash-out settle can land about 3 frames apart between two loads. The comparator stops a seed at its
  first logic-hash split and counts the rest as not compared (coverage is in the output above).
- Must-fail (old CA vs BASE, phone): def 71 frames differ (max 0.731 px), env 49 (max 0.700), every one inside a
  post-punch window. First diff: seed 0 frame 308, x -1236.52 vs -1236.17.
- Control (BASE vs BASE): 0 frames differ.

### E3: desktop board 2.12% smaller than BASE at 1280x720

**Cause.**
- The r4d SOUND switch sat in the flow of the `.bet` row: 70.6 px plus an 8 px gap.
- r4d also added `<kbd>N</kbd> sound ·` to the legend.

At 1280 the legend wrapped to two lines (39 px tall vs 19.5 px), the footer grew, and the stage shrank:
- old CA: scale 0.36068, x 128
- BASE: scale 0.36849, x 117

BASE has only 26.8 px of slack in that row at 1280, so moving just the button or just shortening the legend was
not enough. Both had to change.

**Change** (smallest; no restyle, no new colour, size or font).
- boardxl.html new :75-78:
  - `footer { position: relative; }`
  - `body:not(.is-portrait) #sfxbtn { position: absolute; top: 10px; right: 16px; }`
  - On the desktop the switch leaves the row's flow and sits at the free right end of the readout row.
  - Phone keeps its r4d rule, `position: fixed; left: 12px; bottom: 10px`, 44 px tall.
- boardxl.html :233 → :237: the button gains `aria-keyshortcuts="N"` and `title="sound on/off (N)"`. The N key
  stays discoverable after it leaves the legend.
- boardxl.html :237 → :241: the legend is back to BASE's text (`<kbd>N</kbd> sound ·` removed).
- The r4d `#sfxbtn[hidden] { display: inline-block; visibility: hidden }` is kept, so showing the switch moves
  nothing.

UI skills applied as rules: emil-design-eng, taste-skill, ui-design, anti-ui-slop, apple-design, apple-hig and
deslop. Concretely: the smallest change, no restyle, no layout shift, a 44 px touch target on phone, a reachable
keyboard focus order, and the shortcut exposed to assistive tech instead of being dropped.

**Check 4** (probe_layout, probe_shift, boxcmp.py; data `data/layout_{newca,base,oldca}.json`).

`logs/cmp_e3.txt`, verbatim:

```
E3 desktop def-d1280 view+canvas newCA==BASE True 0.3684895833333333 0.3684895833333333 x 117 117 | boxes differing (excl. switch): 0 [] | switch box [1193.41, 649.25, 70.59, 27.5] overlaps []
E3 desktop def-d1920 view+canvas newCA==BASE True 0.6028645833333334 0.6028645833333334 x 114 114 | boxes differing (excl. switch): 0 [] | switch box [1833.41, 1009.25, 70.59, 27.5] overlaps []
E3 phone def-p390 HUD boxes newCA vs oldCA differing: 0 [] | switch {'hidden': False, 'vis': 'visible', 'disp': 'block', 'pos': 'fixed', 'focus': True, 'h': 44, 'w': 65.453125}
E3 phone def-p360 HUD boxes newCA vs oldCA differing: 0 [] | switch {'hidden': False, 'vis': 'visible', 'disp': 'block', 'pos': 'fixed', 'focus': True, 'h': 44, 'w': 65.453125}
E3 desktop env-d1280 view+canvas newCA==BASE True 0.3684895833333333 0.3684895833333333 x 117 117 | boxes differing (excl. switch): 0 [] | switch box [1193.41, 649.25, 70.59, 27.5] overlaps []
E3 desktop env-d1920 view+canvas newCA==BASE True 0.6028645833333334 0.6028645833333334 x 114 114 | boxes differing (excl. switch): 0 [] | switch box [1833.41, 1009.25, 70.59, 27.5] overlaps []
E3 phone env-p390 HUD boxes newCA vs oldCA differing: 0 [] | switch {... 'pos': 'fixed', 'focus': True, 'h': 44, 'w': 65.453125}
E3 phone env-p360 HUD boxes newCA vs oldCA differing: 0 [] | switch {... 'pos': 'fixed', 'focus': True, 'h': 44, 'w': 65.453125}
DCL (before load) newCA: {'def-d1280': {'hidden': True, 'vis': 'hidden', 'focus': False}, ... all 8 cells the same}
```

- At 1280x720 and 1920x1080, on both pages, the board view and canvas equal BASE exactly:
  - 1280: scale 0.3684895833333333, x 117, canvas 1248x566
  - 1920: scale 0.6028645833333334, x 114
  - 0 HUD boxes differ apart from the switch itself.
  - Desktop switch box at 1280: [1193.41, 649.25, 70.59, 27.5], overlapping nothing.
- Phone p390 and p360, both pages: 0 HUD boxes differ vs the old CA. The switch is fixed, 44 px tall, 65.45 px
  wide and focusable.
- At DOMContentLoaded the switch is hidden in all 8 cells (visibility hidden, not focusable). After load it is
  visible and focusable.
- Tab order:
  - desktop: `#go` → `#sfxbtn`
  - phone: `#helpbtn` → `#sfxbtn`
- probe_shift, all 8 cells: `shownVsHidden true`, `shownAgain true` over 27 boxes plus the board view, so showing
  or hiding the switch moves nothing.

### E4: the default page used the unguarded lantern dim

**Cause.**
- boardxl.js :1252 read `marksFx.dimLantern` directly.
- A commit clears the warden (`play.hunter`) before the next `P.update()` refreshes `imp.d`, so the default page
  could draw a dimmed lantern on the first paint of a new round with no warden on the board.
- The r4d guarded getter `SwoobahXLPlay.lanternDim()` existed but only envworld used it.

**Change.**
- xlplay.js :7720 → :7720-7723: the guard moves into the `fx` object as `fx.lanternDim()`, the one value both
  boards read.
- xlplay.js :8054 → :8060: the public `lanternDim()` now returns `fx.lanternDim()`. Same expression, same value.
- boardxl.js :1252 → :1265: `var lk = 1 - (marksFx && marksFx.lanternDim ? marksFx.lanternDim() : 0);`

The factor is computed from the same `imp.d`, which is identical for fake and real approaches up to the reveal,
so fake and real stay numerically equal.

**Check 5** (e14cmp.py, default page, fake A/B and real A/B):

`logs/cmp_e14.txt`, verbatim:

```
E4a e4-def-fakeA paints new/old 222 222 paints with a different lantern alpha string 0 | stages seen ['', 'approach', 'withdraw'] | dimmed paints 58 first [62] min factor 0.4
E4a e4-def-fakeB paints new/old 222 222 paints with a different lantern alpha string 0 | stages seen ['', 'approach', 'search', 'withdraw'] | dimmed paints 77 first [62] min factor 0.4
E4a e4-def-realA paints new/old 222 222 paints with a different lantern alpha string 0 | stages seen ['', 'approach', 'caught', 'lunge'] | dimmed paints 87 first [62] min factor 0.4
E4a e4-def-realB paints new/old 222 222 paints with a different lantern alpha string 0 | stages seen ['', 'approach', 'approach2', 'search'] | dimmed paints 154 first [62] min factor 0.4
E4b new e1-def-10l new-round paints 30 with a dimmed lantern 0 []
E4b new e1-def-10p new-round paints 32 with a dimmed lantern 0 []
E4b new e1-def-1l new-round paints 30 with a dimmed lantern 0 []
E4b new e1-def-1p new-round paints 32 with a dimmed lantern 0 []
E4b new e1-def-5l new-round paints 30 with a dimmed lantern 0 []
E4b new e1-def-5p new-round paints 32 with a dimmed lantern 0 []
E4b old e1-def-10l new-round paints 30 with a dimmed lantern 0 []
E4b old e1-def-10p new-round paints 32 with a dimmed lantern 2 [0.4, 0.4]
E4b old e1-def-1l new-round paints 30 with a dimmed lantern 0 []
E4b old e1-def-1p new-round paints 32 with a dimmed lantern 2 [0.4, 0.4]
E4b old e1-def-5l new-round paints 30 with a dimmed lantern 0 []
E4b old e1-def-5p new-round paints 32 with a dimmed lantern 2 [0.4, 0.4]
```

In short:
- 0 lantern-alpha strings differ new vs old, over 222 paints in each of the four runs.
- Fake and real dim the same way: first dim at paint 62 in all four, min factor 0.4.
- New-round dimmed paints: new CA 0 in all 6 default-page scenarios. Old CA: 2 in each pinned case (factor 0.4).

### E5: _qa-xl-play --core, 8 x BASE vs 8 x CA, alternating

**Setup.**
- Script: `tools/e5.sh`.
- My servers on 5491 and 5492 were killed first; the port check showed only 5470 / 29232.
- Each run is `node _qa-xl-play.mjs --core` from its own gate root, with `XLPLAY_EXPECT_MD5` set:
  - BASE root: junctions into BASE, xlplay e0cc77e2
  - CA root: junctions into CA, xlplay b320eeed
- The gate itself was never edited.
- Logs: `gate-logs/e5/` (series 1) and `gate-logs/e5s2/` (series 2).

**Two problems found while running.**
1. **My BASE gate root was incomplete in series 1.** It had no `output/font` and no `output/rope-preview`, while
   BASE and the CA root do. So every series-1 BASE run failed 9f (geist.woff2 404 plus "could not load the
   cash-out sign art"), and its cash-out sign drew the placeholder. That is a small scene difference against CA.
   I junctioned both folders into the BASE root (`tools/gateroots3.sh`; sign-plate.png 58553630 in BASE and in
   both roots) and ran a clean **series 2**. Series 2 is the verdict; series 1 is reported as run.
2. **Void runs (port collision, not a measurement).**
   - The gate binds `5340 + pid % 180` (`_qa-xl-play.mjs:370`) and fetches from 127.0.0.1.
   - Series 1 CA run 6 drew 5504, where another session's vite preview (PID 37184, foxspiritengine) listens.
     Result: `served xlplay md5 15e3371d... != expected b320eeed...`, 0 of 54 assertions ran.
   - Series 2 CA runs 1 and 4 drew 5512, held by the Docker backend (PID 28668). Result: `fetch failed`, 0
     assertions.
   - The port depends on the PID, so this can hit either side. All three happened to be CA.
   - Each void run was replaced by one extra alternating pair (index 9, plus 10 in series 2), so every series has
     8 valid runs per side.

**Series 2 (clean roots), the verdict: 1c dE00, floor 17**

| pair | BASE 1c | BASE total | CA 1c | CA total |
|---|---|---|---|---|
| 1 | PASS 17.5 rgb(161,85,72) | 54 / 0 failed | void (port 5512) | 0 ran |
| 2 | PASS 17.2 rgb(161,84,72) | 54 / 0 | PASS 17.3 rgb(160,84,72) | 54 / 0 |
| 3 | PASS 17.5 | 54 / 0 | PASS 17.3 rgb(160,85,72) | 54 / 0 |
| 4 | PASS 17.5 | 54 / 0 | void (port 5512) | 0 ran |
| 5 | PASS 17.5 | 54 / 0 | PASS 17.2 rgb(161,84,72) | 54 / 0 |
| 6 | PASS 17.3 rgb(160,85,72) | 54 / 0 | PASS 17.2 | 54 / 0 |
| 7 | PASS 17.2 | 54 / 0 | PASS 17.3 | 54 / 0 |
| 8 | PASS 17.2 | 54 / 0 | PASS 17.3 | 54 / 0 |
| 9 (replacement) | PASS 17.2 | 54 / 0 | PASS 17.3 rgb(160,85,72) | 54 / 0 |
| 10 (replacement) | PASS 17.3 | 54 / 0 | PASS 17.2 rgb(161,84,72) | 54 / 0 |

- BASE pairs 1-8: 17.5 17.2 17.5 17.5 17.5 17.3 17.2 17.2. Mean 17.36, range 0.3, SD 0.15. 1c 8/8 PASS (10/10
  with 9-10). Gate 54/54 in every run.
- CA, 8 valid: 17.3 17.3 17.2 17.2 17.3 17.3 17.3 17.2. Mean 17.26, range 0.1, SD 0.05. 1c 8/8 PASS. Gate 54/54
  in every valid run.

**Series 1 (BASE root without font and sign: BASE has the 9f fail and a placeholder sign)**

| pair | BASE 1c | BASE total | CA 1c | CA total |
|---|---|---|---|---|
| 1 | PASS 17.3 rgb(160,84,72) | 53 / 1 (9f) | PASS 17.3 rgb(160,85,72) | 54 / 0 |
| 2 | PASS 17.5 rgb(161,85,72) | 53 / 1 (9f) | PASS 17.2 rgb(161,84,72) | 54 / 0 |
| 3 | PASS 17.5 | 53 / 1 (9f) | PASS 17.3 | 54 / 0 |
| 4 | PASS 17.2 rgb(161,84,72) | 53 / 1 (9f) | PASS 17.5 rgb(161,85,72) | 54 / 0 |
| 5 | PASS 17.2 | 53 / 1 (9f) | PASS 17.5 | 54 / 0 |
| 6 | PASS 17.2 | 53 / 1 (9f) | void (port 5504) | 0 ran |
| 7 | PASS 17.2 | 53 / 1 (9f) | PASS 17.2 | 54 / 0 |
| 8 | **FAIL 16.9** rgb(159,84,72) | 52 / 2 (1c, 9f) | PASS 17.5 | 54 / 0 |
| 9 (replacement) | PASS 17.5 | 53 / 1 (9f) | PASS 17.3 rgb(160,84,72) | 54 / 0 |

- BASE pairs 1-8: mean 17.25, range 0.6. 1c 7/8 (8/9 with the replacement).
- CA, 8 valid: 17.3 17.2 17.3 17.5 17.5 17.2 17.5 17.3. Mean 17.35, range 0.3. 1c 8/8.

**Verdict.**
- CA does **not** sit lower than BASE by more than the run-to-run spread.
  - Series 2: CA mean -0.10 vs BASE, inside BASE's own range of 0.3 (SD 0.15).
  - Series 1: CA mean +0.10.
  - Pooled, 16 valid runs per side: both means are 17.306.
- Only four 1c values occur: 17.2 / 17.3 / 17.5 / 16.9. Each matches a 1-unit flip in one channel of the sampled
  ink (rgb(161,84,72) / (160,8x,72) / (161,85,72) / (159,84,72)), so the spread is the probe's sampling
  granularity, not a drift.
- The only 1c FAIL in 34 completed runs is on **BASE** (series 1 pair 8, 16.9). The 0.2-0.5 margin over the floor
  of 17 is thin on both trees.
- Since CA is not lower, I name no round-4 feature as a suspect. If the margin ever needs work, the round-4 layers
  that draw over the warden's sample area are the impact dim/vignette (`drawVignette`, xlplay.js :7797) and the
  lantern dim. Nothing measured here points to either.

## 2. Shared checks

### Check 1: logic hashes equal BASE (tools/matrix.sh, `data/matrix_result.txt`)

```
desktop  def  dt 16.667 newCA vs BASE: seeds 8 frames  24434 identical  24434 (EQUAL) same-round-lengths True firstdiff - pageerrs ['console: Failed to load resource: the server responded with a status of 404 (Not Found)'] / [...] nonlocal []
desktop  env  dt 16.667 newCA vs BASE: seeds 8 frames  24434 identical  24434 (EQUAL) same-round-lengths True firstdiff - ...
phone    def  dt 16.667 newCA vs BASE: seeds 8 frames  24442 identical  24442 (EQUAL) same-round-lengths True firstdiff - ...
phone    env  dt 16.667 newCA vs BASE: seeds 8 frames  24442 identical  24442 (EQUAL) same-round-lengths True firstdiff - ...
MUST-FAIL control newCA dt 16.7 vs newCA dt 16.667 (seeds 2,8,20): frames 8422 identical 0 DIFF (control works) firstdiff {'2': 0, '8': 0, '20': 0}
```

The only page error in all eight runs is the favicon 404. No non-local requests.

### Check 6: gates (gate-logs/, CA gate root = scratchpad r4c/gate, refreshed to the final CA)

```
gt 6/6  GREEN  ·  TESTED BUILD: C:\Users\Erstr\swoobz-work\scratch-r4a\swoobah-man\js\xlplay.js  md5 b320eeed26b2c82a4a9961a5ed2e5504  (--build) exit=0
hv-def   VERDICT  5 of 5 passed · GREEN  ·  SERVED js/xlplay.js: ...\scratchpad\r4c\gate\js\xlplay.js  md5 b320eee exit=0
hv-env   VERDICT  5 of 5 passed · GREEN  ·  SERVED js/xlplay.js: ...\scratchpad\r4c\gate\js\xlplay.js  md5 b320eee exit=0
lb   5 assertions · 0 failed · GREEN exit=0
ws   5 assertions · 3 failed · RED · 1 INFO line(s) with the floor pending an owner ruling exit=1
```

The warden-shadow reds are the known ones and nothing new:

```
PASS  W3  THE ONE SHADOW RULE ... / FAIL  W1 ... / FAIL  W2 ... / FAIL  W4 ... / INFO  W5 ... / PASS  W6
```

### Check 7: console

Real-input walks (probe_console, `data/console_*.json`):

| run | settled | consoleTotal | messages |
|---|---|---|---|
| desk def, 123 s | false | 2 | both favicon.ico 404 |
| desk env, 123 s | false | 2 | both favicon.ico 404 |
| phone def, 123 s | false | 2 | both favicon.ico 404 |
| phone env, 243 s, forced Buster, banner "THE BUSTER GOT YOU" | false (phase stayed game) | 2 | both favicon.ico 404 |

No pageerror and no warning. **None of these real-input runs settled a round.** Full settled rounds on both pages,
desktop and phone, are covered only by the matrix's synthetic rounds (check 1), whose page-error capture shows
only the favicon 404. Check 7 is therefore partly NOT PROVEN for real input through a settle.

### Weight

`?env=new` measures 10,433,119 B on the wire over 403 requests (CDP encodedDataLength, tools/weight.mjs):
- 52,641 B under the 10,485,760 B cap
- +1,991 B vs r4d's 10,431,128 B

## 3. Changed files

| file | before (md5, size) | after (md5, size) | delta |
|---|---|---|---|
| boardxl.html | 259fc7d4…, 38,523 B | 7dfc2d7bebd05c99fef107553cc64b42, 38,950 B | +427 |
| js/boardxl.js | c9406c71…, 92,483 B | 6be08aa25510882ccca8ee6b31b6bd80, 93,385 B | +902 |
| js/xlplay.js | 07caeeb0…, 557,783 B | b320eeed26b2c82a4a9961a5ed2e5504, 558,445 B | +662 |
| **total** | | | **+1,991 B** |

Unchanged:
- xlsfx.js 6dcfebed, envworld.js c39f2377, xlmobile.js 33d6eafb
- money files xlmath bfa9be3d, xlround 974f4c02, round b39ecb7b, byte-identical in CA and BASE

Added lines that use a clock, random or a timer: 0. RG-C5: nothing scales with stake, win, streak or session,
and there are no particles.

## 4. Servers and processes

- My servers: vserve on 5491 (CA, PID 20540) and 5492 (BASE, PID 2088). Both killed with tools/killport.sh, which
  only kills a PID whose command line contains `r4e/tools/vserve.mjs`, before E5.
- The 5470 preview (PID 29232) was never touched.
- Port check before E5: only 5470 / 29232 listening.
- Not mine and left alone: 5504 (another session's vite, PID 37184) and 5512 (Docker backend, PID 28668), the two
  ports that voided three gate runs.
- Closing check (`tools/final.sh`), after E5:
  - CA: boardxl.html 7dfc2d7b 38950, js/boardxl.js 6be08aa2 93385, js/xlplay.js b320eeed 558445
  - CA unchanged: xlsfx 6dcfebed, envworld c39f2377, xlmobile 33d6eafb
  - money files: xlmath bfa9be3d / xlround 974f4c02 / round b39ecb7b in both CA and BASE
  - BASE unchanged: xlplay e0cc77e2, boardxl 21fb8580, page 112b9fc7, envworld cd03c123, xlmobile 33d6eafb
  - delta.diff: 143 lines
  - ports: only 5470 / 29232 listening

## 5. Open or uncertain

- Check 7: no real-input run settled a round (four runs of 123-243 s). Settled rounds without console errors are
  shown only by the synthetic matrix rounds.
- `fx.dimPath` reads the same un-guarded `imp.d` as the old lantern did. It may show one stale dimmed path paint
  after a commit. It is out of the brief's scope and unchanged; not measured.
- `M.animating()` can still read a punched `B.view.scale` between paints. It only decides whether the rAF loop
  continues; it changes no pixel, and the E2 rows above show no camera effect.
- The desktop switch is absolutely placed at the readout row's right end. Checked at 1280 and 1920 only; a much
  narrower desktop window could put it over the readout text. Not tested.
- The BASE gate root uses a route JSON (route-xl-tim-57x29.json) copied from the r4c root, since neither tree has
  one.
- Phone per-load zoom noise (BASE property) is removed in the harness by `rsz`; it is still in the game.
- Reduced motion was not tested in this round (the punch already returns 1 under it, unchanged code path).
- Nobody listened to the sound.
