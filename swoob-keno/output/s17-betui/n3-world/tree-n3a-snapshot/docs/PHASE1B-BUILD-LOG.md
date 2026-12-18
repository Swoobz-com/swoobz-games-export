# Phase 1B (S7 fix round) build log — 2026-09-23

Maker: codotty (claude-opus-5-5), resuming the S7 round that died on `429 usage_limit_reached` on 2026-09-22.
Presentation only. The money files are byte-identical to `output/phase1-tree-hashes.txt`. **This log is the maker's
own account. It is not a verification.** A fresh verotty pass and a second opinion still have to run.

Artifacts: diff of record `output/s7.diff` (pre-copy `output/pre-s7/` → live, 10 files incl. index.html + styles.css
+ the new `_s7-probe.mjs`), hashes `output/s7-tree-hashes.txt` (19 files), shots `output/shots-s7-fix/` (6 viewports ×
idle/picked/drawing/settled/auto/autorun), gates `output/s7-gates.txt`, probes `output/s7-probe*/raw.json`,
`output/s7-chest-probe/raw.json`.

## What I found from the dead run

The pre-copy in `output/pre-s7/` matched the Phase-1 tree of record byte for byte (checked with sha256 against
`phase1-tree-hashes.txt`), so the diff baseline is sound. The dead run had got further than HANDOFF §3d said:

- **Done and sound, kept:** the single-origin shot clock and cadence retune in game.js, the `--*-ms` token set and the
  `html.turbo` const set in arcade.css, the switch to `animationend` beat ends in chest-ceremony.js (`waitForAnimation`),
  M3 try/finally recovery, M4 (sound only when `togglePick` returns true), `% 3400` replaced by `--rock-period`,
  `RUNG_MS`/`COUNT_MS` removed from motion.js (`countMoney` now takes a CSS-sourced duration), the flash at z 1 under the
  numeral, the removed `.board:has(.impact-hit-stop)` global pause, the lighter portrait scrim (M1), a nearest-gun
  `gunForCell`, the autoplay loop with A2/A3/A7 stops, and the extensions to `_chest-probe.mjs` (V2, V3, V8, V11, V13,
  V24-V26, tolerances per HIT-RULES §3.1). I re-read every hunk in `output/s7.diff`.
- **Kept, then reworked:** the turbo/autoplay UI. A `ROUNDS` select sat in the control row and overlapped the Balance
  well on desktop. On phones the plaque got wider and covered the right cannon, and the selects were about 21 px tall,
  below the 44 px floor.
- **Broken:**
  1. arcade.css had every line ending as `\r\r\r\n` after the dead run's edits. I normalised it back to CRLF.
  2. The dead run's D1 probe measured the numeral's element box. With `inset:0` that box is the cell by definition, so
     "0 px off-centre" was a tautology.
  3. Its D2 contrast probe sampled a 5×5 patch under the glyph centre.
  4. Its `autoplayBalanceStop` probe failed on a 120 ms status race.
  5. `_phase1-probe.mjs` had been overwritten with S7 probes. I restored it byte-identical from `output/pre-s7/`.
- **Not started:** the F rig seam, a commit-failure path that stranded `busy`, pixel-true D1/D2 instruments, draw-phase
  long tasks, and turbo being toggleable mid-round.

## A · MAJOR M1-M4

| item | status | where | measured |
|---|---|---|---|
| M1 phone top-band L > 40, 393×852 added | DONE | arcade.css:920 (scrim .22 → .10, dead run); `_shot.mjs` + `_s7-probe.mjs` VIEWS add `phone393` | desktop 53.35 · Pixel 7 43.60 · iPhone 14 Pro 40.10 · 393×852 40.75 (`output/s7-probe/raw.json` M1). iPhone 14 Pro passes by only 0.10 |
| M2 no long task > 50 ms in the 10-hit ceremony, 4× CPU | DONE on a quiet host; UNPROVEN on the loaded host | game.js:381 progression runs after rAF + `requestIdleCallback`, `round.next` after the terminal beat; game.js:272-300 the ladder only toggles classes + scrolls from cached geometry during a draw (this was the per-hit forced layout); game.js:418 pointerdown task split from commit; game.js:242 no redundant className/disabled writes | quiet-ish host (load ≈ 85 %), 3 back-to-back runs × {10-hit normal, 10-hit turbo, loss}: 7/9 runs had **zero** long tasks in the whole round incl. the ceremony. One of the 9 had a 79 ms task on the ceremony's first frame, in a run where the host stalled every phase (13 tasks, 51-122 ms, pre-round included). The prefinal full run had one 52 ms task inside the turbo ceremony. When the host sat at 100 % (other agents' spine-mcp/blender/python), `output/s7-probe` M2 showed 57-929 ms tasks in every phase, including the loss round, which has no ceremony. That is host starvation, not the build, but it means **M2 has no valid measurement of record**. Before the ladder fix, draw-phase tasks were 54-122 ms on every run |
| M3 throw after commit reaches `round.next`, clears busy | DONE | game.js:531 new `!committed` branch (commit throw no longer strands `busy`); game.js:471 a failed shot sets `aborted`, so no further shots are scheduled; cannon.js:171/176 rig `fire`/`impact` throws are caught, so the shell still flies | `M3` probe: fx layer removed mid-round → `NEXT · ROUND #2`, PLAY enabled, 0 locked cells; a rig that throws in both calls → round completes, 0 locks |
| M4 visual ack on pointerdown, sound only on real change | DONE (dead run), verified | game.js:203; `.cell.pressed` arcade.css:213 | `M4`: 1st pick = 1 pop tone, 10 picks = 9 more; full card: pointerdown gives `.pressed`, 0 tones; locked board mid-draw: 0 tones |

## B · HIT-RULES cadence

DONE. Values live only in the arcade.css `--*-ms` props (lines 29-80, turbo set at 95) and are read through
`framework/timing.js`.

- The shot clock uses one origin: game.js:411 takes t=0 at pointerdown, and game.js:435 sets origin = max(t0 + 60, commit done). Shot k fires at origin + k×340. Commit now runs inside the 60 ms first-shot delay.
- Settle anchor: last landing + 330 (hit) or + 300 (miss) + 200 (game.js:475).
- Ceremony = 80 + 9×70 + 640. Count-up is 600 ms, starts at +80, and sits inside the ceremony.
- Hit-stop is 60 ms and local. The impact clock is at chest-ceremony.js:106, and there is no global board pause.
- Flash: delay 0, 42 ms, z 1 under the z 4 numeral.
- Beat ends come from `animationend` (chest-ceremony.js:36 `waitForAnimation`). New this run: the 80 ms ceremony hit-stop now ends on a CSS clock's `animationend` (chest-ceremony.js `.ceremony-clock`, arcade.css:810-812), not on `setTimeout`.
- The PLAY ack tokens are wired: `.btn.hero.pressed` scales to .94 in 90 ms and releases in 120 ms (arcade.css:264). The disc still compresses on the frame it disables.

Measured on the pre-final full run (`output/s7-probe-prefinal/raw.json`, 2026-09-22T22:59Z; the tree differs from final
only by the hero-ack CSS and line endings) and on `output/s7-chest-probe/raw.json` (final tree, **26/26 pass**):

| probe | value | bar |
|---|---|---|
| V24 10-hit pointerdown → re-armed | 5358 ms (prefinal) · 5350 (scratch run p2) · chest-probe 5434 | ≤ 5380 target (+16), ≤ 5500 ceiling |
| breakdown from origin | last landing 3388 · ceremony start 3919 · terminal 5280 | 3380 / 3910 / 5260 authored |
| V25 loss ≤ win, re-arm parity | win10 5358 / loss10 4257 · win1 4696 / loss1 4255 / late-hit win1 4719; re-arm 1.3-2.9 ms | loss ≤ win, spread ≤ 16, ≤ 60 |
| V26 shot drift, no accumulation | all 10 shots −0.4…+3.6 ms; shot 10 = origin + 3060 exactly | ±16 |
| V9 / V14 (chest probe, animationend-measured) | 434.6 / 90.4 ms | ≤ 466 / ≤ 96 |
| V15 / V17 / V19 | [261, 334, 406.9] · 449.8 · 876 (3 chests) | ±16 · ≤ 520 · ≤ 1400 |
| 10-chest ceremony (V23) | 1376.9 ms | 1350 authored |

**Final-tree timing run:** `output/s7-probe` (full) and `output/s7-probe-timing-r2` ran while the host sat at 94-100 %
CPU. Shots were delayed by up to 517 ms and 0-hit turbo rounds took 4179 ms. V24 came in at 5393 / 5405, V26 shot 10
drifted 36.5 ms, and V25/V33/V34/rig failed on those runs. On the quiet-host runs the same code passes all of them. I
report both. **Rerun V24-V26, V33, V34 and M2 on a quiet host before accepting.**

## C · TURBO + autoplay-100

DONE (UI reworked this run).

- Turbo is one alternate const set, `html.turbo` (arcade.css:95). It is read once per round, the toggle is disabled while a round runs, and it is frozen for a whole autoplay run.
- UI: index.html:81-93. TURBO and AUTO are 48 px circles in the plaque's own gradient and hairline (styles.css).
  - Desktop: inside the plaque, after the wells. The grid is `auto 1fr auto` and the plaque is widened to min(60vw, 880px), so SAME NUMBERS no longer overlaps Balance.
  - Phone (mobile-portrait-ui §4): both circles sit in the top corners beside the marquee. The pay ladder scrolls full width and short phones have no free water above the plaque. A plaque-adjacent spot overlapped cells 36/37 on 390×745.
  - The settings popover drops from AUTO. During a run, the `n / N · net` pill rides the marquee's result line, like the phone win plate.
- Every run control is ≥ 44 px and on screen at all 6 viewports; `_shot.mjs` now asserts this, and `minRunTarget` is 44.0 everywhere.

RG A1-A10, probe values from `output/s7-probe/raw.json`:

- **A1:** STOP stays the hero disc and is hit-tested reachable mid-run (`_shot` autorun). V36 ran 6/6 random-time stops: each stopped before the next commit, and the in-flight round settled.
- **A2:** the loss limit is required. Without it, PLAY opens the popover and says `set a loss limit to start autoplay`; the probe `autoRequiresLossLimit` passes. Reaching the limit stops the run: `AUTO LOSS LIMIT REACHED · 5 rounds · … net -5.00`, round #6.
- **A3:** stop-on-win and stop-above-start are both off by default.
- **A4:** the pill shows `n/N · net` for the whole run.
- **A5:** V34 (10-run turbo, prefinal): identical schedule across rounds, landing spread 6 ms, terminal diff 1.8 ms.
- **A6/A8:** the win gate is unchanged, and the summary line is `hot=false`.
- **A7:** the run stops on tab hidden, error, or balance below bet (`AUTO BALANCE BELOW BET · 10 rounds · … net -1000.00`).
- **A9:** `setTurbo(false)` and rounds = OFF on every load.
- **A10:** the popover text says presentation only. Toggling turbo writes `turbo on · presentation only · odds unchanged`, and on desktop a pill stays beside the toggle.
- **V33:** turbo 10-hit 2759 ms, 0-hit 2097 ms, shot 10 at origin + 1350 (prefinal). Bar: ≤ 2900 and ≥ 1800.
- **V35:** the FIXED list (flash 42, delay 0, hit-stop 60, ceremony hit-stop 80, sink 280, re-arm 0) is identical in both modes, and every COMPRESSED value matches §2.2.

Open: the turbo lid cue #7 at 75 ms is audio, which is Phase 2 and not built. `igaming-compliance` has not signed A1-A10.

## D · Tim's visual rulings

- **D1 numerals — DONE.** Numerals centred with `inset:0` grid, Anton 2.05em, lining nums (dead run). The new instrument
  (`_s7-probe.mjs` D1) paints the glyphs magenta, freezes the swell, screenshots, and measures the **ink bbox** of all 40 glyphs
  against the cell centre. Max |dx|/|dy| in px: desktop 1/1 · Pixel 7 0.76/1.52 · iPhone 14 Pro 0.50/0.33 · 393×852
  1.00/0.83 · Pixel 7 small 0.76/1.52. Bar: ≤ 2. All 40 numerals share one computed style. Ink-height spread is 0 / 0.38
  / 0.67 / 0.67 / 0.38 CSS px. That is the round-digit overshoot of the face, and I gate it at ≤ 1 CSS px. Without the
  frozen swell the ±0.25° board rotation adds another pixel.
- **D2 ship + chest scale — DONE, no re-cut needed.** Changes: boat width 100 % (arcade.css:768), chest 130 % with
  contact y 90 % (arcade.css:671, 822), and a soft dark umbra behind the numeral on occupied cells (arcade.css:743; no
  contour stroke, same position and size). Measured on the **opaque** sprite (pixel diff with the sprite on and off),
  min(w,h) as % of the cell's shorter side:
  - boat: 75.3 / 75.7 / 76.0 / 76.4 %
  - closed chest: 73.1 / 72.8 / 73.3 / 72.2 %
  - both contained, with 3-15 px of margin
  - the open-chest lid rises 3.0-5.0 px above the cell top into the row gap. I allow this in the ceremony; it is not "contained".

  Numeral fill against a 2 px ring around the glyph as rendered, mean ratio: boat 6.31-7.78, closed 5.73-7.54, open
  5.03-7.67. Bar: ≥ 4.5. Without the umbra the open chest measures 3.0-3.3.

  Resolution: the largest display is the open chest, 97 % of 59 CSS px × DPR 3 = 172 device px, against 238 native px.
  The boat displays at 133 device px against 300 native. Both are under native, so no 2× re-cut is needed.

## E · free minors

DONE.

- motion.js: `RUNG_MS` and `COUNT_MS` are removed (dead run).
- game.js:186-190: `--rock-period` replaces `% 3400` (dead run).
- `gunForCell` (cannon.js:55-95): nearest gun by layout geometry. The board swell (±3 px, ±0.25°) is inverted out of the
  cell centre, the gun rest centre is cached so recoil cannot flip the choice, and an exact tie goes to the left gun.
  Probe `guns`: 0 cells not-nearest and 0 cells unstable over 4 samples spread across the swell, on desktop / Pixel 7 /
  393×852. The dead run's version had 2 unstable cells on desktop.
- The diff of record includes index.html + styles.css.

## F · rig seam

DONE (js/cannon.js header 1-18, 149-195).

- `installRig({ leadMs, fire(gunName, gun, ctx), impact(cell, 'HIT'|'SPLASH') })`, `resetRig()`, `fireLeadMs()`.
- game.js:431 calls `fire` `leadMs` before the fire frame (the anticipation, f −2) and passes `ctx.fireAt`. The shell always leaves at `fireAt`.
- game.js:454 calls `impact` on the landing frame for every shot.
- Default = the procedural cannon: recoil + burst, and SPLASH = the splash sprite. HIT is a no-op because the procedural HIT beat lives in the cell's own hit beat.
- Neither call gets wager, payout or hit count.
- Probe `rigSeam` (fake Spine rig, leadMs 60, prefinal run): 10 fires with lead 44-60 ms (the first shot is shortened by commit time), 10 impacts at landing +0 ms, fire + 320 + 3…6 ms, variants in draw order.
- `art/r3/rig/` was not touched.

## Gates (quoted, `output/s7-gates.txt`, final tree)

```text
MATH-CHECK OK
  20/20 mutations caught
VALIDATE OK
picks  1  measured 97.870%  exact 96.500%  z=1.15 OK … picks 10  measured 95.660%  exact 96.320%  z=-0.72 OK
RTP OK
desktop {"ovRest":0,"ovPicked":0,"overflowX":0,"overflowSettled":0,"cellH":82.1,"minBtn":"44.0","settleSignal":"settled:0","minRunTarget":"44.0","runOnScreen":true,"configOpen":true,"autorun":"0/10 · net 0.00"}
pixel7 {… "cellH":62.8,"minBtn":"44.0","settleSignal":"settled:0","minRunTarget":"44.0" …}   (iphone14pro, phone393, iphone14pro-small, pixel7-small identical shape, all 0 overflow)
shots → output/shots-s7-fix
exit 0
```

Money SHA-256 (`grep … output/phase1-tree-hashes.txt | sha256sum -c`): `js/math.js: OK · js/round.js: OK ·
framework/fair.js: OK · framework/rank.js: OK · framework/store.js: OK`.

## Honest residuals

1. M2 and the timing probes have no **quiet-host** run on the exact final tree. The host was pinned at 94-100 % by
   other agents while I finished. The final-tree runs that failed are timer starvation, which shows as 500 ms shot
   delays. The prefinal passing run is the evidence. Verotty must rerun on a quiet box.
2. On the final 100 %-load runs, iPhone 14 Pro M1 = 40.10, a 0.10 margin.
3. The open-chest lid overdraws the row gap by 3-5 px.
4. The phone win plate sits under the autoplay pill during a run.
5. The ladder's `now` rung is faded during a draw. That is pre-existing: `output/shots-final3/desktop-drawing.png`
   shows it too. Not touched.
6. On short phones (390×745, 412×788) the ladder still overlaps the plaque's control row. That is pre-existing:
   `output/shots-final3/pixel7-small-settled.png` shows it too. Not touched.
7. M2 is only fully met by 7 of 9 quiet-ish runs, so it is not proven. If verotty sees ceremony long tasks on a quiet
   box, the next lever is the count-up: `countMoney` writes two text nodes per frame, which re-lays out the plaque.

---

## Round 2 (S7r2, 2026-09-23, codotty on claude-opus-5-5, native)

Pre-flight: `sha256sum -c output/s7-tree-hashes.txt` = 19/19 OK. Touched files backed up to `output/pre-s7r2/`.
Server `node serve.mjs 5333`, own PID, killed at the end. The money files (math, round, fair, store, rank) are
byte-identical (see gates). Probe = `_s7-probe.mjs` (S7r2 block). Final-tree runs are `output/s7r2-probe/raw-part1.json`
and `raw-part2.json`, console output in `output/s7r2-probe-part{1,2}.txt`.
Viewports: desktop 1440x900, Pixel 7 412x915, iPhone 14 Pro 390x844, 393x852.

### A. verotty MAJORs
- **A1 DONE.** `js/game.js:423` `snapBalance()` runs a zero-length `countMoney`, which takes the node's count token, so the
  commit tween stops writing. It is called on the recovery path at :574, and THIS ROUND gets the same snap.
  The probe found a second leak. On a win, the ceremony count-up was scheduled 80 ms after the ceremony start, so it began
  *after* the recovery render and counted 999 → 1002.86 over the snapped value. It is now skipped when `aborted` (:514).
  Probe A1 injects at 4 points: the 1st `lock` add, the 5th gun rect, the ceremony-clock append, and fx layer removed.
  In all 4, the display equals the ledger (1002.86 = 1000 − 1 + 3.86) on every frame from 0.5 s after recovery:
  194-202 frames each, all equal, 0 locks, PLAY armed, round #2.
- **A2 DONE.** `framework/arcade.css:972`: the phone `.ground` drops the rgba(6,14,20,.10) veil (.22 → .10 in S7, now none).
  Probe M1 takes the MIN of the top-12 % mean L over swell phases 0/6.25/12.5/18.75 s:
  - desktop 53.20
  - Pixel 7 45.87
  - iPhone 14 Pro **41.68**
  - 393x852 **42.21**

  The bar is 40 + 1.5 margin; the worst case clears it by 1.68. The gate also requires harbour structure: the
  ground-only band L std-dev must be ≥ 6, and it reads 40.4 / 41.8 / 41.1 / 41.1.
  **Must-fail control** (ground = flat #168fa5): minL 46.46 / 46.43 / 43.03 / 43.45 passes the brightness term, but
  texture is 0.00 on all four. So the gate FAILS on all four, as required (`controlMustFail.pass = true`).
  Honest note: on phones flat teal is still brighter than the harbour, because the top band shows the dark back wall. Only
  the texture term separates them.
- **A3 DONE.** `styles.css:60`: on phones the pill moves from the marquee result line to the bottom-left water beside the
  right-anchored plaque. Long text wraps instead of widening. Probe A3 ran autoplay with a 10x win every round and sampled
  every ~30 ms for 9 s on 5 phones (incl. 412x788 and 390x745). On every sample the pill's overlap with the plate, status,
  PLAY, plaque and board is **0 px²**. The plate was on screen in 1-38 samples per phone, and the text was never clipped.
  Shots: `output/s7r2-probe/a3-*-autorun.png`.

### B. rg-c5 CRITICAL: DONE
`js/game.js:556`: the catch no longer returns. `:585` `return settled;` runs after the finally has settled the recovered
round, so autoplay counts it. **V37**:
- (a) Negative net, loss limit 5: `AUTO LOSS LIMIT REACHED · 5 rounds · wagered 5.00 · returned 0.00 · net -5.00`,
  balance 995.00. 0 tones after the last terminal beat, 0 lit nodes, plate class `plate`, status not hot. PASS.
- (b) A throw on round 2's first board lock: `AUTO PRESENTATION ERROR · 2 rounds · wagered 2.00 · returned 3.80 ·
  net +1.80`, balance 1001.80 = start + net. PASS. Before the fix this was 1 round.

### C. MINORs
- Timing literals: DONE. `js/game.js:402-403` are now the module consts `PROGRESSION_IDLE_TIMEOUT_MS` /
  `PROGRESSION_FALLBACK_MS`. The comment explains why they are not CSS tokens: they schedule bookkeeping, not feedback.
- suppressClick: DONE. `js/game.js:~664` swallows only a click with `detail > 0` (the same pointer gesture), and the flag is
  always cleared. Probe C2: after a pointer round, Enter on the focused button starts the next round, and so does Space on
  the body.
- frozenTurbo: DONE. The field and its write are deleted.
- Resize mid-draw: DONE. `js/game.js:156-170`: a resize re-measures in its own rAF. During a draw, a missing cache skips
  the scroll instead of measuring, and scrollLeft is cached. Probe C4 wraps
  offsetLeft/offsetWidth/scrollLeft/scrollWidth/clientWidth and fires resize inside the 2nd hit: **0** reads in
  scrollLadderTo/markLadder/renderLadder.
- will-change: DONE.
  - `arcade.css:813`: will-change only while a boat-beat class is on.
  - `js/game.js:63`: drops `boat-pop` at animationend, so the fill no longer pins a layer.
  - `arcade.css:340`: a closed drawer is visibility:hidden after its close transition (4 backdrop-filter layers).
  - `arcade.css:822/943`: the FLOATING-boat rock animates a registered `--rock-angle` that feeds transform. It runs on the
    main thread, with no layer per boat and no overlap layer per tile above it.

  CDP LayerTree with 10 picks: desktop **15**, Pixel 7 **18** (was 56). Idle 14 (was 22). Mid-draw 47 / 42 (chests and
  their badges are composited, see below).
  **Chests keep the compositor rock** (`gfx-chest-rock`, :891). With the chests also on the main thread, the first M2 run
  (CPU 43 → 54 %, valid) FAILED: 10-hit normal, 55 ms at start and 53 ms right after the terminal beat. An A/B at 52-68 %
  CPU showed a terminal long task in 2/3 runs with the main-thread rock and 0/3 with the composited rock.

### D. artotty ruling
- P1 numeral/badge: DONE. `js/game.js:209` adds `.cell-badge-box > .cell-badge` to every tile. The rule is
  `arcade.css:744-785`: occupied = `has-pick-boat` + (picked | hit | miss), or `has-chest`. An unpicking boat is not
  occupied.
  - The box is `container-type:size`, so every % below is of S (cqmin).
  - Badge: top/left 4 %, 28 % tall, 36 % wide, radius 8.4 %, plate #3A2416.
  - Rim: 1.5 px #D9B878 as an inset ring. Chrome floors a 1.5px border to 1 px; the probe caught that.
  - A 1 px inner highlight and a 0 1px 0 drop. Numeral #F4E6C4, no text-shadow.
  - Font 19.77cqmin, because the digit ink is .86 em (measured with canvas).
  - `--badge-fade-ms: 120ms` (:50) drives opacity + scale .6→1, and the same token drives the centred numeral. It is not
    in the turbo block.

  Probe D3 checks all 40 tiles on 4 viewports:
  - occupied → badge 1 / numeral 0; empty → 0 / 1
  - badge 4.00 / 4.00 / 27.98-28.00 / 35.98-36.00 % S, position spread ≤ 0.001 px, ONE computed style
  - digit cap 16.8-17.6 % S, ink off-centre ≤ 0.83 / 1.0 px
  - contrast: digit vs plate 11.75:1, rim vs chest wood 3.59:1
- P1 chest: DONE. One scale (`--chest-width: 121.02%`, contact 52 % / 96 %) for closed, mid and open. D4 maps the PNG
  alpha bbox through the live element rect on 4 viewports:
  - open: 90.01-90.02 % S tall, lid top 5.96-5.98 % S, **max overflow −2.38 … −3.28 px (inside)**
  - closed: 67.3 % S, inside

  Residual: the unchanged `--chest-open-overshoot 1.12` pop lifts the lid to −4.8 % S (about 2.8 px on phones) for part of
  120 ms. That figure is analytic. At rest the lid is inside.
- P1 boat: DONE. `--boat-width: 105.95%`, contact 52 % / 88.09 %. Hull 91.99-92.01 % S tall, bottom 96.97-96.99 % S,
  80.9 % S wide, overflow −1.78 … −2.47 px (inside), min margin 3.0 % S. "+2 %" is the contact point at 52 % of the tile
  width; the hull centre lands +1.1 % S right of the tile centre.
- P2 flash: DONE. `arcade.css:840`: z 4, over the boat (3) and under the numeral/badge (5). White radial 150 % S (measured
  149.93-149.95), .9 core to 45 % S, 0 at 75 % S. `--hit-flash-peak` 1; the 42 ms is unchanged. The visible share at the
  impact frame is **0.92-0.93** on 4 viewports (alpha-weighted magenta-disk count); verotty measured 0.306 before.
  `_chest-probe.mjs` V8 now asserts boat < flash < numeral/badge (3 < 4 < 5).
- P2 spent foam: DONE. `arcade.css:786`: centred band, centre 84 % S, 8 % S tall, aspect 7, no rotation. Probe foam sets
  all 40 tiles spent: arc ink top − digit ink bottom ≥ **8.91 % S** (bar 3), arc 52.6-55.7 % S wide.
- P3: skipped, as briefed.

### E. Kept
- D1 re-run on 5 viewports: max |dx| / |dy| ≤ 1.0 / 1.52 px.
- guns, rigSeam, M3, M4, V34, V36, autoBalanceStop, autoLossLimit, autoRequiresLossLimit: all PASS (`raw-part2.json`).
- Chest probe: 26/26 PASS (`output/s7r2-chest-probe.txt`).
- Sub-wager silent and unlit: covered by V37a.

### Gates (final tree)
```text
node math-check.mjs && node validate.mjs && node rtp.mjs 20000 && node _shot.mjs 5333 output/shots-s7r2  -> exit 0
MATH-CHECK OK · 20/20 mutations caught · VALIDATE OK · picks 10 measured 94.600% exact 96.320% z=-1.92 OK · RTP OK
_shot: all 6 views ovRest 0, overflowX 0, minBtn 44.0, minRunTarget 44.0, settleSignal settled:0   (output/s7r2-gates.txt, s7r2-shot.txt)
money SHA-256 vs phase1-tree-hashes: js/math.js OK · js/round.js OK · framework/fair.js OK · framework/rank.js OK · framework/store.js OK
_s7-probe part1 D1,M1,D3,D4,flash,foam,layers,C2,C4 -> failures []   part2 A1,V37,A3,guns,rig,M3,M4,auto -> failures []
```

### Timing (CPU rule: > 60 % = NOT RUN)
- cadence (V24/V25/V26/V33/V35) ran once at CPU 43 → 54 %, on the tree before the chest-rock split and before the numeral
  z-index change. It PASSED: V24 5359 ms, loss10 4265, shot-10 drift 0.8 ms, turbo 10-hit 2770, V35 fixed list identical.
- M2 run 1 (same tree, CPU 43 → 54 %): FAIL, 55 + 53 ms. That result is why the chest rock was split off.
- M2 run 2 (split tree): CPU 59 → 72 %, so it is **NOT RUN** by the rule. It printed pass, with a 10-hit turbo max of 50 ms.
- Final tree: CPU 100 %, so cadence and M2 are **NOT RUN**. Verotty must run V24-V26, V9/V14, V33/V34 and M2 on a quiet box.

### Residuals
1. M2 is unproven on the final tree because of load. The one main-thread addition left in S7r2 is the floating-boat rock.
   If M2 fails on a quiet box, the lever is to put the boats back on `gfx-chest-rock`, at the cost of the layer target
   (about +20 layers).
2. The transient open-chest overshoot rises 4.8 % S above the tile for under 120 ms. That is a motion call for artotty or
   motion-director: an overshoot ≤ 1.067 would contain it.
3. The M1 margin on iPhone 14 Pro is 1.68 L, which is thin. The phone harbour top band is still darker than flat teal.
4. Mid-draw layers are 47 / 42 (composited chests plus the badges above them). Only the pick phase meets ≤ 20.

## Round 3 (rig wiring), 2026-09-23, codotty

Tree before: `output/s7r2-tree-hashes.txt` 19/19 OK. Pre-copies: `output/pre-s7r3/`. Diff: `output/s7r3.diff` (5 edited files
+ 7 new, new files diffed against /dev/null; styles.css unchanged). Tree after: `output/s7r3-tree-hashes.txt` (32 files:
presentation, money, vendor, rig data, the rig art sources it was built from, probes). Money files byte-identical.

### Runtime
- **spine-canvas 4.3.13** (bundles spine-core 4.3.13, the version gateotty verified with). Official npm tarball, sha1
  8a31b043… re-computed on download. The IIFE `dist/iife/spine-canvas.min.js` is vendored unmodified in
  `vendor/spine-canvas-4.3.13/` with its LICENSE and `SOURCE.txt`. The rig JSON is Spine 4.3.0.
- **Licence, stated, not decided:** the Spine Runtimes License allows integration only if each user of the product holds
  their own Spine Editor licence. Whether this game's use is covered is the owner's decision.
- file://: the runtime and `js/rig-data.js` are CLASSIC scripts that `js/cannon-rig.js` injects lazily. The atlas PNG is a
  plain image drawn on a 2D canvas. Nothing is fetched. `node _build-rig-data.mjs` regenerates the data from
  `art/r3/rig/v2/`. `--check` fails if any json/atlas/png hash has moved. When plateotty or rigotty re-exports with the same
  names, re-run the script. The PNG itself is read live.
- Renderer: spine-canvas' `drawImages` ignores blend modes, and the impact `core` slot is additive. `drawSkeleton` in
  cannon-rig.js uses the same region math plus a `globalCompositeOperation` for each slot's blend (additive = `lighter`).

### Wiring (js/cannon-rig.js new, js/cannon.js, js/game.js, index.html, framework/arcade.css)
- `installRig({ leadMs: 60, fire, impact, mouth })`. fire and impact only queue `{clip, track, S}`. The rAF tick follows
  WIRING's order:
  1. update(dt);
  2. start the due clips with `trackTime = (now - S)/1000`;
  3. apply + updateWorldTransform;
  4. draw.

  Settings: `defaultMix = 0`, muzzle_a/b round-robin per gun. fire starts at S = FIRE-60, fire_turbo at FIRE-40,
  fire_reduced and the muzzles at FIRE. The loop stops when nothing plays (idle = no redraw).
- Guns: ONE canvas.
  - Desktop: inside `.ground`, so it rides the swell. bl + br at `s = max(Gw/2752, Gh/1536)`, root at the cover offset,
    scaleY = -s. Re-mapped on resize and on a desktop/phone media change.
  - Phone: the same canvas re-parented to <body>, `position: fixed; z-index 3` (under the plaque at 5 and the pills at 6).
    Bastion k 0.30, root at (-4 % vw, 1.03 vh - 506k).
  - Other viewports also get the bastion: landscape < 1024 and portrait >= 1024 have a coal ground and no d14.
- Gun choice: the nearest AVAILABLE rest mouth to the cell's layout centre (swell removed). A mouth that is off-screen is
  not available (bl at 1024x768). The shell spawns at the rig's `mouth` bone in the last applied pose, with one ground rect
  read per shot.
- Impacts: a pool of 3 canvases lent to the struck tile, `z-index 5`, inserted BEFORE `.cell-number`. That puts them above
  the boat (3) and the white flash (4), and under the numeral and badge. One shared canvas is impossible here because every
  tile is `isolation: isolate`. The 1.4-cell fire comes from the rig at `cellWidth/100` px per unit, origin at the tile
  centre.
- Old sprites removed: the 6 `<img class="cannon-gun">` (tl/tr/bl/br + phone left/right, including the barrel tip near
  CLEAR), their CSS, and `cannon-recoil` with its two tokens.
  - `.cannon-burst` / `.cannon-splash` stay, as the procedural FALLBACK only. With no gun sprite, the burst plays at the
    rest mouth.
  - Load failure -> `data-rig=procedural`.
  - Any tick throw -> the rig uninstalls itself, its canvases are removed, and `data-rig=procedural-fallback`.
- Small fixes:
  - `--chest-open-overshoot` 1.12 -> 1.066.
  - The STOP label is written in `updateAutoState()` together with the pill (game.js `stopLabel`).
  - No `CSS.registerProperty` -> `html.no-css-property` -> the boats take `gfx-chest-rock`.

### Gates (final tree)
```text
node math-check.mjs && node validate.mjs && node rtp.mjs 20000 && node _shot.mjs 5333 output/shots-s7r3  -> exit 0
MATH-CHECK OK · 20/20 mutations caught · VALIDATE OK · picks 10 measured 95.940% exact 96.320% z=-0.43 · RTP OK
_shot: 6/6 views ovRest 0, overflowX 0, minBtn 44.0, minRunTarget 44.0, settled:0          (output/s7r3-gates.txt)
money SHA-256 vs s7r2: js/math.js, js/round.js, framework/fair.js, framework/store.js, framework/rank.js  OK
_build-rig-data.mjs --check: current
```
Probes: `node _s7r3-probe.mjs 5333 output/s7r3-probe`, plus `output/s7r3-probe-rerun` for v30 and strip.
- **load over http**, desktop + Pixel 7: `spine`, 10 fires, 10 impacts, 0 console errors.
- **file://:**
  - Vanilla Chrome shows 0 cells: CORS blocks `type=module` from origin null. This is PRE-EXISTING; the untouched s7r2
    tree does the same (checked before any edit).
  - Chrome with `--allow-file-access-from-files` and Firefox, both desktop + Pixel 7: `spine`, 10/10 fires and impacts.
  - Firefox failed to launch once (a tool fault, not the game).
- **V30 in the browser**, 6 modes x 2 rounds (normal/turbo/reduced x desktop/Pixel 7):
  - every start lands on the first tick >= S, after the update (60/60; 40/40 reduced);
  - trackTime = now - S exactly; pose-time deviation <= 1.7e-16 s; 0 cut clips;
  - offsets 60/40/0, muzzles at FIRE, round-robin a/b;
  - start lateness mean 8-14 ms, max 30 ms.

  One Pixel 7 mode failed per full run. Each time a 2.3-2.5 s rAF gap came with it, and impacts were still queued when the
  probe read them. A/B rAF stalls over 8 runs each: s7r3 3/8, pre-s7r3 2/8 (up to 8 s). That points to machine load
  (CPU 99-100 %, other projects' Blender), not the rig.
- **No old gun:** 0 nodes, 0 requests to art/r3/gun, 0 CSS rules, on desktop and Pixel 7.
- **Rest vs the painted carriage.** Method: a carriage-only render against the d14 backdrop screenshot, 0.25 px shift
  search, interior px only.

  | viewport | best shift (bl, br) | mean \|dL\| bl / br | at 1 px shift |
  |---|---|---|---|
  | 1440x900 | (0,0), (0,0) | 2.28 / 2.30 | 7.31 / 6.50 |
  | 1920x1080 | (0,0), (0,0) | 1.58 / 1.84 | 7.31 / 6.69 |

  - GUN_GEOMETRY rest mouths vs the runtime `mouth` bone: <= 3.2e-5 px.
  - Resize 1440 -> 1920 -> Pixel 7 -> 1440 re-maps: mouth error <= 6e-5 px; canvas parent ground / BODY / ground.
- **Phone:**
  - Pixel 7: k 0.30, 162.00 x 151.80, root (-16.48, 790.65), right edge 35.32 % (ruling 35.3), top 86.41 %, mouth
    (75.27, 814.74). It clears the plaque (38.35 %).
  - iPhone 14 Pro and 393x852: 0.30. 360x780: 0.24. 320x640: off-screen.
- **Forced throws:** fire, impact, tick and a runtime load failure all settle, unlock and re-arm, and the next round
  settles. Tick -> `procedural-fallback`; load failure -> `procedural`. Both show 10 fallback bursts in round 2.
- **Overshoot:** the open lid at the pop's peak, measured through the live rect.

  | | desktop | Pixel 7 | iPhone |
  |---|---|---|---|
  | 1.066 max overflow | -0.03 px | -0.02 px | -0.01 px |
  | control at 1.12 | 3.95 px | 3.03 px | 2.86 px |

  The control fails, as it must.
- **STOP label == pill:** 187 samples through a turbo autoplay run, 0 mismatches, counts 0/10 to 3/10.
- **Rock:**
  - with @property: 39/40 samples inside ±1.5°, max step 0.136°;
  - forced `.no-css-property` -> `gfx-chest-rock`: 37/40, 0.135°;
  - no must-fail control, because Chrome cannot unregister the property.
- **Idle:** 0 rig ticks and 0 drawImage calls in 1.5 s after settle. Rig layout reads per round: 11 on desktop (1 ground
  rect per shot + 1 cell width), 1 on Pixel 7. None per frame.
- **Strips (LOOKED at):** `output/shots-s7r3/strip-desktop.png`, `strip-pixel7.png`.
  - Desktop: br recoils; painted flame, smoke puff and shell; fireball + splinters on 13; smoke ring; then the chest. bl
    fires the next shot.
  - Pixel 7: bastion flame and puff; flash + fireball on 13; smoke ring.
  - Screencast timestamps lag real time by ~60-100 ms.

### Timing (CPU rule)
CPU was 85-100 % all session, so cadence V24-V26/V33 and M2 are **NOT RUN**.

`_chest-probe.mjs` ran 4 times on s7r3:
- 2 finished, failing timing items only: V5/V14/V15/V24 at CPU 85 %, and V5/V14/V23 at 99 %.
- 2 hung at "PROBE miss": a 300 s protocol timeout waiting for the gfx-boat-sink animationend.

The pre-s7r3 tree at CPU 100 % fails the same class (V5/V14/V15/V23/V24, and V5/V6/V14/V15) and did not hang in 2 runs.
The miss case in isolation passed 8/8 on s7r3. The hang is unexplained. Verotty should run the chest probe and M2 on a
quiet box.

### Calls I made that someone should confirm
1. **Phone fallback, read as clearance.** 0.30 if the bastion's right edge clears the plaque, else 0.24, else off-screen.
   RULING-GUNS' literal "< 40 % vw -> 0.24" would shrink the gun on the Pixel 7 it was ruled on (plaque at 38.3 %).
2. **The fire paints above the white flash.** Same plane, but earlier in the DOM than the numeral. With the flash on top,
   F0 (0-42 ms) would sit under the 42 ms white disc.
3. **Impacts also play under prefers-reduced-motion** (stepped flipbook, no travel). The gun uses `fire_reduced`.
4. **`_s7-probe.mjs` was not edited.** Its `guns` / `gunRect5` probes look for `.cannon-gun`, and its D4 hard-codes 1.12.
   `_s7r3-probe.mjs` supersedes them.

## Round 4 (re-pack data, per-round gun visibility, bastion fallback), 2026-09-23, codotty

Tree before: `sha256sum -c output/s7r3-tree-hashes.txt` gave 27 OK and 5 FAILED. The 5 are exactly rigotty's re-pack:
cannon_bl/br/phone.json, the atlas and the png. Their r3-recorded hashes match `art/r3/rig/v2/prev-v2fix/` byte for byte, and
the new files carry the md5s in the brief. impact.json was unchanged (OK). I read that as expected drift, not a stop.
Pre-copies: `output/pre-s7r4/`. Diff: `output/s7r4.diff` (7 files; `_s7r4-probe.mjs` is new and diffed against /dev/null).
Replaying it on the pre-copies reproduces all 7 files byte for byte. Tree after: `output/s7r4-tree-hashes.txt` (34 files: r3's
list + WIRING.md + `_s7r4-probe.mjs`). Money files byte-identical. arcade.css, index.html and styles.css unchanged.

### 1. Rig data
- `node _build-rig-data.mjs --check` before: STALE (exit 1). Re-ran it, then `--check`: "js/rig-data.js is current".
- Embedded == file for every skeleton, the atlas and the png:
  - cannon_bl 57de7372, cannon_br fdc82bfb, cannon_phone 66fd8a7b, impact 0bb802bc;
  - atlas 964b1fd8 (25 regions, includes `occluder_phone`), png 06429d1b (sha256 in `sources`).
- WIRING 131176ba is the file I wired from.

### 2. Gun visibility, decided once per round (js/cannon.js, js/cannon-rig.js, js/game.js)
- **Visible** = the rest mouth is inside the viewport AND ≥ 50 % of the gun's rest pixels are.
  - Rest pixels: carriage + barrel at the setup pose, alpha > 0.5, one sample per 4x4 plate px.
  - `restPixels()` in cannon-rig.js measures them once at load on the shipped atlas and hands them to cannon.js
    (`setGunPixels`).
  - Fallback if the canvas can't be read back (a tainted file:// canvas): grid samples inside the two region quads.
  - If the rig never loaded: mouth-only.
- **Rig choice:**
  - Desktop viewport with at least one visible gun: the bl/br rig. `gunForCell` = the nearest VISIBLE gun.
  - Otherwise (1024x768, 1280x1024, landscape tablets): the bastion rig, pinned bottom-left under the same rules as phone.
    Root at (-4 % vw, 103 % vh - 506k). k = 0.30 if the bastion's right edge clears the plaque AND it covers neither the
    board nor any rendered control; else 0.24 if that clears; else off-screen.
  - The board/control test is new. It skips drawer contents: a closed drawer is visibility:hidden, and an open one is an
    overlay. The first build counted `#share` inside the closed fairness drawer and dropped Pixel 7 to 0.24. The probe
    caught it, and it is fixed: Pixel 7 is back to r3's exact numbers.
- **Freeze:**
  - `game.js runRound` calls `beginGunRound()` as the first line of its try, after the M2 yield and before commit. It
    calls `endGunRound()` first in the finally, and endGunRound never throws.
  - While a round runs, a resize re-maps the geometry under the frozen selection. It never swaps the gun or the rig.
  - At round end the selection is re-decided. The rig re-places its canvas only when the selection moved
    (`onGunLayoutChange`), so the steady state adds 0 rig layout reads (idle probe: 11 desktop / 1 Pixel 7, same as r3).
  - `layout.mode` keeps r3's meaning ('desktop' = bl/br, 'phone' = the bastion rig). `layout.fallback` marks a desktop
    viewport on the bastion. `html[data-gun-rig]` = desktop | bastion | bastion-fallback.

### 3. `_s7-probe.mjs` stale checks retired
- `guns`: replaced by a retired record pointing at `_s7r4-probe.mjs views,share,freeze` and `_s7r3-probe.mjs rest,resize`.
  The failure filter is `pass === false`, so it neither passes nor fails.
- `A1 gunRect5`: it injected on `.cannon-gun`, which no longer exists, so it tested nothing (a silent false green).
  - Now `cellRect5`: the 5th target-cell rect read while `roundState === 'drawing'` throws, the shot rejects, and the
    round goes to recovery.
  - Proven: the display count runs to 999.00, then snaps to the ledger's 1002.86. The same class as the other 3 points;
    4/4 pass.
- `D4`: `openOvershoot` now reads the live `--chest-open-overshoot` (1.066) instead of the hard-coded 1.12. 4/4 views pass.
- `_s7r3-probe.mjs strip` wrote to a hard-coded `output/shots-s7r3/`. **My full run overwrote round 3's strip-desktop.png
  and strip-pixel7.png** with renders of this tree, and the r3 originals are gone. Copies are in
  `output/shots-s7r4/r3probe/`. The strip now writes to its own out dir.

### Gates (`output/s7r4-gates.txt`)
```text
node math-check.mjs && node validate.mjs && node rtp.mjs 20000 && node _shot.mjs 5333 output/shots-s7r4  -> exit 0
MATH-CHECK OK · 20/20 mutations caught · VALIDATE OK · picks 10 measured 95.830% exact 96.320% z=-0.52 · RTP OK
_shot: 6/6 views ovRest 0, overflowX 0, minBtn 44.0, minRunTarget 44.0, settled:0
money SHA-256 vs pre-s7r4: js/math.js, js/round.js, framework/fair.js, framework/store.js, framework/rank.js  OK
_build-rig-data.mjs --check: current
```
- `_s7r3-probe.mjs` (all 13 groups, `output/s7r4-r3probe/`): **13/13 pass**.
  - load, file (Chrome with file access; the alpha mask read back fine there), v30 6/6 modes (deviation ≤ 1.1e-16 s),
    noOldGun, throw, overshoot, stopLabel, rock, idle, strip.
  - rest: best shift (0,0) on bl/br at 1440 and 1920, mean |dL| 2.28/2.30 and 1.58/1.84, same as r3.
  - resize: mouth error ≤ 3.2e-5 px.
  - phone: Pixel 7 / iPhone 14 Pro / 393 at 0.30, 360 at 0.24, 320 off-screen, same as r3.
- `_s7r4-probe.mjs` (new, `output/s7r4-probe/`): **3/3 groups pass**.

  | view | rig that fires (one real round) | rest registration | bastion k / overlap with board+controls | gun on screen |
  |---|---|---|---|---|
  | 1440x900 | bl + br | mouth 2.7e-5 px | - | bl 92.9 % / br 91.2 % |
  | 1920x1080 | bl + br | 3.2e-5 px | - | 100 / 100 % |
  | 1280x720 | bl + br | 2.1e-5 px | - | 100 / 100 % |
  | 1024x768 | bastion (fallback) | bastion quad 2.2e-5 px | 0.30 / 0 px | bastion gun 98.6 %, mouth (50.8, 663.3) |
  | 1280x1024 | bastion (fallback) | 2.9e-5 px | 0.30 / 0 px | 88.6 %, mouth (40.6, 927.0) |
  | 1180x820 iPad landscape | bastion (fallback): desktop mouths on screen, bl 30 % | 2.4e-5 px | 0.30 / 0 px | 94.0 % |
  | Pixel 7 | bastion | 2.4e-5 px | 0.30 / 0 px, right 35.3 % vs plaque 38.3 % | 100 %, mouth (75.3, 814.7) |
  | iPhone 14 Pro 393x852 | bastion | 9.8e-6 px | 0.30 / 0 px | 100 % |

  - Every view: 10 fires + 10 impacts, 0 console errors, one live hit strip in `output/shots-s7r4/strip-<view>.png`.
  - **share:** the 4 px runtime mask vs an independent full-resolution alpha measurement of the same slots: ≤ 0.013 at 13
    aspects from 1.25 to 2.37. The layout follows the rule at every aspect; the switch sits at W/H ≈ 1.49-1.50 (H 900).
    - WIRING's table (marked ≈) reads 0.13 at 1.41 and 0.53 at 1.51. Both instruments read 0.19-0.21 and 0.57-0.60 (it
      agrees at 1.36, 1.60 and 1.65).
    - Reported, not gated: it moves the switch by ~0.01 of aspect and no named viewport.
  - **freeze:**
    - 1440→1024 mid-round: the round keeps bl/br, the next round fires the bastion.
    - 1024→1440: the round keeps the bastion, the next round fires bl/br.
    - 0 errors.

### Strips LOOKED at
- **1024x768:** the bastion sits bottom-left clear of the board and the plaque. Flame at +51, smoke, shell arc to 13,
  fireball at +389, then the smoke ring.
- **1280x1024:** the same, with a smaller share of the frame.
- **1440x900:** br fires (flame +93, smoke +181), fireball on 13 at +445 as bl fires, chest at +638. Unchanged from r3.
- **Pixel 7:** bastion flame +45/+80, shell arc, flash on 13 at +348.
- **1180x820 rest shot:** d14's painted br cannon shows partly at the right edge (about 30 %) and stays silent; the bastion
  fires. That is correct per the rule, but it is an art call (below).

### Timing (CPU rule)
CPU was 77-96 % at every check, so cadence V24-V26/V33, M2 and `_chest-probe.mjs` are **NOT RUN**. v30 ran inside
`_s7r3-probe` and passed 6/6.

### Calls someone should confirm
1. **Visible share threshold measured, not tabled.** Our share reads 0.04-0.07 above WIRING's ≈ table at 1.41/1.51. The
   decision is identical for every named viewport.
2. **Narrow desktop (W/H 1.36-1.49): the painted d14 cannons are partly on screen but never fire.** The bastion fires
   instead. artotty: is a silent, partly visible painted cannon acceptable, or should the bastion get a different anchor?
3. **The bastion's left crop scales with vw:** -4 % vw is -41 px at 1024 and -51 px at 1280. The gun stays 88-99 %
   on screen; the bastion's own left wall crops more than on phone.
4. **Board/controls clearance** now applies to phone too. It changes nothing measured: 320x640 was already off-screen.

## Round 5 (beginGunRound guard, nearest-visible coverage, rig data re-pack), 2026-09-23, codotty
Scope: fable's two MAJORs from HANDOFF 3e-terdecies (= verotty s7r4 MINOR 1) and rigotty's F0 re-seat. Diff of record
`output/s7r5.diff` (complete, from `output/pre-s7r5/`; the art json "before" = `art/r3/rig/v2/prev-f0/` = the s7r4 hashes).
Tree `output/s7r5-tree-hashes.txt` (same 34 files as s7r4). Gates quoted in `output/s7r5-gates.txt`. Timing not run (CPU).

### 1. beginGunRound never throws (js/cannon.js)
- The layout read is wrapped in try/catch. On a throw the round keeps `lastSelection`, the last selection computed
  without a throw (set in `gunLayout()` whenever it decides outside a round). If there is none, the round plays the
  procedural cannon: `activeRig()` returns PROCEDURAL_RIG for fire / impact / mouth / leadMs until `endGunRound()`. The
  installed Spine rig is not uninstalled. `notifyLayout()` has its own try/catch.
- js/game.js is unchanged: the guard lives in the function, so `round.commit()` is always reached.
- A throw that persists into the shots is not new: the shot fails, and the existing recovery path settles the round.
- Probe `_s7r5-probe.mjs begin`: the throw only fires when the call stack contains `beginGunRound`. It is injected via
  matchMedia on desktop and via checkVisibility on the Pixel 7 bastion path. Three cases x 2 views, 6/6 PASS. The round
  commits, settles at 1009.00 = ledger (3/3 x 10x), PLAY is back with 0 locks, and the next round settles at 1018.00.
- Must-fail control: the same probe on the pre-s7r5 cannon.js fails 6/6 (press lost, balance stays 1000.00).

### 2. Nearest VISIBLE gun, all 40 cells (`_s7r5-probe.mjs nearest`)
- Replaces the retired `_s7-probe` guns group. For each cell, the reference is the nearest AVAILABLE gun, measured from
  `gunLayout().guns[*].mouth` to the cell centre with the board swell stripped. The fired gun is the one in the rig's
  dev start log. The probe covers 40 cells in 4 forced rounds per sample. The swell is set to phase 0 and phase 0.5
  (the two extremes, board -3 / +3 px and ground top -13.98 / -2.02).
- 1440x900 and 1280x720: 40/40 at both phases, bl 20 / br 20, min margin 82.6 and 73.6 px.
- 1024x768 (bastion fallback: the desktop guns are not visible) and Pixel 7: 40/40 phone at both phases.

### 3. Rig data
- `node _build-rig-data.mjs` then `--check` gives "current". The embedded sha256 matches the files, and the JSON equals
  cannon_bl md5 8c578bf1, cannon_br a3a5a5b0, cannon_phone 66ff13c4.
- js/rig-data.js sha256 is c54dab5f…. `_s7r5-probe.mjs` (not in the tree set) sha256 is 1af0a94b….

### Gates
- math-check, validate (20/20 mutations), rtp 20000 (picks 10: 96.200 % vs 96.320 %, z -0.13) and _shot (6/6) all
  pass, exit 0.
- Money and framework files are byte-identical to s7r4.
- `_s7r4-probe` 3/3.
- `_s7r3-probe` 13/13. stopLabel and strip needed one re-run: both are throughput-bound, and the first run was at CPU
  load. stopLabel still had 0 mismatches on that first run.
- Strip LOOKED at (shots-s7r5/strip-desktop.png): br flame, shell to 13, fireball, chest, then bl fires on 1.
  Unchanged.

## Round 6 (M2 attribution + work cut, nearest-visible probe without the flag under test, procedural lock), 2026-09-23, codotty
Scope: verotty s7r5 MAJOR M2 + MINOR 1, and fable's probe-quality MAJOR (HANDOFF 3e-quindecies). Intake 34/34 on
`output/s7r5-tree-hashes.txt`. Pre-copy `output/pre-s7r6/`. Diff of record `output/s7r6.diff` (game.js, cannon.js,
chest-ceremony.js, _s7r5-probe.mjs, new _s7r6-m2.mjs). Tree `output/s7r6-tree-hashes.txt` (the 34 plus both probes = 36).
Gates quoted in `output/s7r6-gates.txt`. Money + framework files (math, round, fair, store, rank, audio, cabinet,
timing, motion, arcade.css) are byte-identical. styles.css, index.html, cannon-rig.js and rig-data.js are untouched.

### 1. M2: what the long tasks WERE (Chrome trace, `_s7r6-m2.mjs trace`, traces in `output/s7r6-trace/`)
The probe records a DevTools trace per round (timeline, invalidation tracking and the v8 sampler) and marks the round
beats. It breaks every main-thread task down by self time, thread CPU (`tdur`) vs wall, style-recalc element count
and the invalidations behind each recalc. It also logs the LoAF `scripts` entries. Before the fix (s7r5 tree, 4x CPU):
- Quiet box: the max ceremony task was 21.9-34.0 ms wall, about 6-10 ms of thread CPU. The heaviest frames:
  (a) Ceremony start, a style recalc of 104-108 elements. It has two causes. First, `settled-win` + `win-hit-stop`
  on the 10 cells: `.cell.win-hit-stop *` invalidates the whole subtree of each cell. Second, the render() that
  round.settle() triggers: the #play innerHTML rewrite, the #auto text, the `.run-controls:has()` rule, and the
  #play/#auto relayout.
  (b) The hit-stop release, 107 elements.
  (c) The count-up text layout.
  In the draw and at ceremony end, `getComputedStyle` reads forced a synchronous style recalc inside JS tasks. The
  reads came from `cadence()` / `timing()` in setStatus, scrollLadderTo, transformHitToChest, fireCannon and
  settleChests: 7-125 sampler hits on `cssValue@timing.js` per round. After the round, endGunRound's layout read
  forced the re-arm recalc of 40 cells inside the round's last task (51-56 ms at 4x on a quiet box).
- Loaded box (synthetic: 12 busy threads on 12 cores): the ceremony tasks over 50 ms were UpdateLayer 63.9 ms
  (1.0 ms thread CPU), PaintImage 39.5 ms (2.7), RunMicrotasks 56.9 ms (1.1) and UpdateLayoutTree 42.7 ms (4.1).
  Each one did 1-4 ms of work and was descheduled for the rest.
- Controls: an idle page (10 picks, no round, the same 5.4 s) had 0 long tasks at load 10 and 0 on the quiet box. So
  load alone does not turn the ambient frames into long tasks. It stretches the round frames that carry real work.
- My own probe was adding work: puppeteer `waitForFunction` polls on every rAF (285 calls in one ceremony). The probe
  now waits for the `swoob:round-settled` event instead.

### 2. M2: what changed
- Timing reads: game.js `cadence()` and the `timing()` helpers in chest-ceremony.js and cannon.js now cache the
  parsed token set per root class list. The tokens only change with `html.turbo`. The values still come from the CSS
  props (RG-C5). After: 0 `cssValue` samples in the top draw and ceremony tasks (was 7-125).
- game.js render()/updateAutoState(): only real changes are written (setText / setDisabled / setPlayLabel). The
  trace invalidation list shows that the ceremony-start frame no longer has the #play/#auto relayout or the
  `:has()` invalidation.
- cannon.js endGunRound(): it clears state at once. The re-decide and notify run in their own task after the frame,
  and are skipped if the next round has begun. This moves the JS work out of the frame that does the recalc. That
  re-arm recalc frame is still 50-57 ms at 4x on a quiet box (221-234 elements: 40 cells enabled and reset). It is
  outside the ceremony window. I left it alone because changing it would move the re-arm.

### 3. M2: result (NOT proven)
- Gate `_s7r6-m2.mjs gate 6` at ambient host load, CPU logged before and after each run: 17/18 round runs were clean
  in the ceremony, and the idle control was clean 6/6. One FAIL: run 4 turbo, CPU 47 -> 45, ceremony task 58 ms. Its
  LoAF shows render 51.7 ms, styleLayout 51.2 ms and no script, so it is the style-recalc frame.
- A/B at synthetic load (10 threads), 5 runs x 3 scenarios per tree, interleaved: before, 1 of 15 had a ceremony task
  over 50 ms (57 ms). After, 0 of 15.
- Synthetic load 12 threads (trace), after the fix: 2 of 4 runs still have a ceremony task over 50 ms: 52.4 ms with
  0.5 ms of thread CPU, and 73.4 ms with 1.2 ms. Both are pure descheduling. There is no page work in them to split.
- The largest ceremony frame left comes from framework CSS: `html.gfx .cell.win-hit-stop *` (arcade.css:908,
  pinned). Measured with the class change forced: at 1x, both classes cost 1.2-1.3 ms, of which `win-hit-stop` is
  1.1-1.2 ms. At 4x, both cost 9.1-12.5 ms, of which `win-hit-stop` is 6.8-8.1 ms. I tested the same rule scoped to
  `> .chest, > .chest-shadow, > .raft-face` in a copy served by interception (not shipped): 0.7 ms at 1x and 5.5 ms
  at 4x. The levers left all need an owner's decision:
  (a) Make that selector change in arcade.css. The framework hash moves.
  (b) Apply the hit-stop to the 10 cells over two frames. Half the chests freeze about one frame late, which touches
  HIT-RULES §3.1.
  (c) The spec owner rules on the M2 load condition.

### 4. Probe quality (fable MAJOR): `_s7r5-probe.mjs nearest`
- The probe no longer reads visibility from `gunLayout().guns[*].available`. It only records that flag now. It uses
  its own numbers instead:
  - the VIEWS size;
  - the backdrop PNG size from the file header;
  - the `.ground` inset and background-position from CSS;
  - the gun skeleton of record (geometry_v2.json: mouth, trunnion, cascabel, carriage; 62 body samples per gun);
  - for the bastion, the r2 plate alpha + phone_layout_r2.json at k 0.30 AND 0.24.
  A gun counts as visible only if its mouth is inside the viewport and at least half its body is on screen.
- It asserts five things per view and phase:
  - the expected mode (d1440/d1280 desktop, d1024 phone-fallback, pixel7 phone);
  - its own desktop visibility agrees with that mode;
  - every fired gun is visible by its own numbers;
  - the fired gun is its own nearest;
  - all 40 cells are covered.
  Result: 8/8 PASS. Own shares: d1440 0.841/0.841, d1280 1/1, d1024 desktop 0/0 and bastion 0.593/0.509, pixel7
  bastion 0.699/0.629.
- Must-fail control: cannon.js served with `visible: true` forced, on d1024. The assertion FAILS as it should: the
  mode is desktop where phone-fallback is expected, and 40/40 fired guns are not visible.

### 5. Procedural path locks its selection (verotty MINOR 1), js/cannon.js
- A round can begin without a selection: beginGunRound throws and there is no last selection to keep. That round now
  freezes the first selection gunLayout() decides during it. Between rounds, gunLayout() still keeps the clean
  fallback.
- New group `_s7r5-probe proclock`: a d1440 procedural round is resized to 1024x768 after burst 2. Bursts:
  br,bl,bl,bl,bl,bl,br,br,br,br. The round settles at 1009.00, which is the ledger.
- Control (pre-s7r6 cannon.js via interception): after the resize, 8 bursts come from `phone`, so it FAILS as
  expected.

### Gates (`output/s7r6-gates.txt`)
- math-check OK.
- validate: 20/20 mutations caught, VALIDATE OK.
- rtp 20000 OK (picks 10: 95.450 % vs 96.320 %, z -0.96).
- _shot 6/6 (ovRest 0, overflowX 0, minBtn 44).
- Money + framework SHA-256 OK.
- `_s7r3-probe` 13/13, `_s7r4-probe` 3/3.
- `_s7r5-probe`: begin 6/6, nearest 8/8, proclock PASS; both must-fail controls fail as they should.
- Cadence smoke (CPU 87 -> 29): V24 10-hit 5350 ms (limit 5380); V25, V26, V33 (turbo 2753) and V35 pass.
- M2: FAIL 1/18, see section 3.
