# N3 build log (presentation-only fix round on look N, Nautilus)

Base: `output/s17-betui/n2-world/tree` (never edited). Work tree: `output/s17-betui/n3-world/tree`. Jev decision d-20261107T135226-a3cf0a. No verifier dispatched. No fal spend, no new audio.
UI skills (emil-design-eng, taste-skill, ui-design, anti-ui-slop, apple-design, apple-hig, mobile-portrait-ui, stop-slop, humanizer) were applied by hand; the Skill tool was not invoked.

Changed files (2): `ui-s17/look-n.js`, `ui-s17/look-n.css` (diff: `n3-vs-n2.diff`, line endings stripped). Byte-identical to n2: `js/game.js`, `js/chest-ceremony.js`, `js/rm.js`, audio files. `js/math.js` md5 cac31396... (`evidence/md5.txt`). Gates: `evidence/gates.log` (math-check, validate: 43/43 mutations caught, VALIDATE OK).
Probes (new or rewritten, `tools/`): `sync3.mjs` (A1), `a2a5.mjs` (A2, A4, A5), `chart3.mjs` (A3), `shots3.mjs`, `aggregate3.mjs` (folds the probe files into `evidence/A1.json` ... `A5.json`). One headless browser at a time; server `node serve.mjs 5423` from `tree/`. Insets 59/34 come from `Emulation.setSafeAreaInsetsOverride` for the viewport named `iphone` (the `iphone-844` and `iphone-664n` runs have none).

## A1 draw sync (N17)

Choice: the second option. Every readout is driven straight from the landing, with no pacer delay.
- `look-n.js:212-226`: the board observer pushes a landed ball and the queue is drained in the same task. The flag, peg, header line, FIRE, wheel counter and chart cell all change in the frame the cell gets `.hit` / `.drawn`. N2's 340 ms hold is gone (it was the cause: board up to 2 balls ahead in normal, 5-6 in turbo).
- `look-n.js:194`: FIRE's wheel counter `--lkc-n` is written from the same counter (looks.js wrote the raw landing count). `look-n.css:133-134`: wheel rotation transition 160 ms (was 300), 90 ms in turbo, so the animated angle is never a ball behind.
- The chest ceremony is untouched (game.js and chest-ceremony.js byte-identical, no board art is gated), so it plays the same for every win.
- Reduced motion at TURBO cadence only (`look-n.js:214-220`, `hv`): the first run of V61 on this change FAILED the strict per-pixel RM TURBO rounds (7 transitions at the header line pixels, `(684,41)` desktop and `(161,41)` phone). So in that one mode the TEXT readouts (header, FIRE count, draw panel) take every second ball: at most 3.3 changes a second, never more than one ball behind. Flags, pegs, wheel and chart still follow every ball.
- New probe `tools/sync3.mjs` reads in the same rAF frame: `#board .cell.hit/.drawn` count, `.lkn-flag.up/.hit`, header "Ball k of 10 · h/N hit", FIRE count, wheel computed rotation / 36, pegs, chart reached cell vs hits. Forced draw `5,2,9,7,20,13,33,19,1,26` with picks 2,7,13,19,26,31,38 (hits on balls 2, 4, 6, 8, 10).
- Proof (`evidence/A1.json`, `sync-*.json`): iphone normal / turbo and d1440 normal / turbo: max lead 0 balls, max lag 0, 0 chart mismatch frames, board reaches 10 with 5 hits in each run. Negative control, same probe on the N2 tree (`evidence/control-n2/`): lead 1 ball normal, 6 balls turbo, 15 and 282 chart mismatch frames. So the probe sees what the old one could not.
- Honest limit: "landed" here is the class the game writes on the landing. The chest / wreck art then plays out over the frozen ceremony timings (a few hundred ms), unchanged from N2.

## A2 FIRE alignment

- Phone, tall (>= 765 px): `look-n.css:1462-1467`. BET `left: calc(50% - 84px)`, width 168; AUTO left 10, TURBO mirrored, equal widths and 9 px gaps. Measured (iphone, pixel7): BET centre minus FIRE centre 0.00 px, FIRE / Random / Clear centres on one line (dy 0.00), AUTO and TURBO 9 px from BET, 10 px from the screen edges.
- Phone, short (<= 764 px, 390x664): `look-n.css:1531-1560`. Same order: Random | FIRE | Clear on one line, AUTO | BET | TURBO under it, BET centred (dx 0.00, gaps 8 / 8). To keep the stack no taller (the board has no spare pixel on short phones) FIRE is smaller there (box 64, wheel 76; was 84 / 104), the money strip is one 30 px line (Credits and This round; the stake is on the BET pill and FIRE) and the BET row is 44 px. The wheel label is 14 px / 10 px.
- Desktop (d1440, d1920): `look-n.css:1490-1529`. One 1360 px deck (1.31x the old 1040), centred on x = 50 %: row 1 RISK left / Captain's Chart right (600 each, mirrored), row 2 Random | Clear <- FIRE -> BET | AUTO | TURBO (500 px each side), strip across the deck at 32 px. FIRE centred (dx 0), wheel bottom 8 px above the strip (box 18 px), row 2 extents 580 / 580, gaps to FIRE 27 / 27. Captions 14 px, figures 16-18 px (`evidence/A2.json` `type`).
- Not met as briefed: the deck height. The board's last row ends at y 730 on 1440x900 (y 900 on 1920x1080) and the console band is 172 px below it, so a 1.35x deck in height would cover the board. The deck grew sideways (1.31x) and in type; FIRE's wheel is 126 px (was 136) so that it can clear the strip.
- Board still fully visible: 0 covered cells (hit test at the centre, corners and 1 / 3.5 px inside the top edge) at iphone (insets), iphone-844, iphone-750, iphone-664n, pixel7, pixel-780, d1440, d1920. On d1440 the chart used to touch cells 38-40 by 2 px; it now sits 3 px lower.

## A3 Captain's Chart

- `look-n.js:312-316` `chartRows`: on a phone taller than 764 px, 7 or more columns go on two rows (columns = ceil(n / 2), the all-zero column is left out, the head line hides). `look-n.css:1477-1489`. Desktop stays one row in the 600 px chart (14 px figures from 8 columns up, 16 px below).
- The reached cell is now a flat gold fill instead of the 13 px painted frame (`look-n.css:1477-1481`), cell padding 6 px, so no ring can touch a glyph.
- Proof (`evidence/A3.json`, `chart-iphone_pixel7_d1440_d1920.json`; 0 / 5 / 9 / 10 picks, all 4 risks, 4 viewports): `scrollWidth == clientWidth` in every run; narrowest horizontal gap from glyphs to the cell (fill) edge 5.9 px (iphone, low risk, 10 picks); smallest divider-to-digit gap 6.0 px.
- Honest limit: in the two-row phone chart the rows are 28 px, so the vertical gap from glyphs to the fill edge is 1-2 px. It is a fill with no stroke; the 4 px rule is met horizontally, not vertically, there. Short phones (<= 764 px) keep the one-row chart and its sideways scroll (62 px chart, no room).

## A4 words and states

- AUTO / TURBO (`look-n.css:1451-1460`): pearl pill, icon + "AUTO" / "TURBO" (Rubik 12 caps, 14 on desktop), 16-17 px of plate on each side of icon and word on iphone (min 12 px at TURBO). On = the dark teal inlay with white word and icon (not hue alone).
- Autoplay sheet title "Autoplay" (`look-n.js:102-103`, aria-labelledby). Disabled Start says why (`look-n.js:361-362`): "Pick numbers first" / "Pick rounds, loss limit" / "Choose rounds" / "Pick a loss limit".
- FIRE at 0 picks reads "PICK / first" (`look-n.js:191`), `aria-disabled="true"` kept.
- The header plate always carries the count (`look-n.js:175`): "0 of 10 picked · tap a number", "5 of 10 picked · 2+ pay back", "10 of 10 picked · card full".

## A5 tap targets

- Tags 44 px tall on every phone tested (`look-n.js:442`; at 750 with insets they end 1.3 px above row 1), 44 px on desktop. `#share` 44 px (measured with the fair drawer open). Chip gaps 10 px (`look-n.css:1562`). The options body keeps 8 px each side, the checkbox is inside the scroller (ring room 6 px) and is 22 px from its text at iphone and d1920.

## NOT MET / residuals

1. A2 desktop: 1.31x wide and in type, not 1.35x in height (see above). FIRE wheel 126 px, 10 px smaller than N2.
2. A2 short phones: FIRE 64 / 76 px. Two-row chart and the sideways scroll residual unchanged there.
3. A3: vertical gap in the two-row phone chart 1-2 px (fill, no ring).
4. A1: reduced motion + turbo shows the header text every second ball (one ball behind at most).
5. Autoplay card on desktop was not re-laid for the wider deck (it still opens at the old anchor); not part of this brief.
6. No performance claims.

## Final evidence pass (after V61, no file changed)

V61 official on the final tree: `evidence/v61-official-look-n3.log`, RESULT PASS, EXIT 0. After it, chart3 (iphone, pixel7, d1440, d1920; 0/5/9/10 picks) and a2a5 (iphone, 664n, pixel7, d1440, d1920) were rerun on the same tree against the server on 5423 (left running, it is Tim's preview). `aggregate3.mjs` result: A1 MET, A2 MET, A3 MET, A4 MET, A5 MET. No file under `tree/` is newer than the V61 log (find -newer check). Screenshots: `evidence/n3-<vp>-{0pick,5pick,autoplay,10pick-low}.png` for iphone, iphone-844, pixel7, d1440, d1920; `evidence/mock-vs-n3.png`; `evidence/sync.json`.


# N3b build log (presentation only: jury N2 blockers 4 off-kit surfaces and 6 aliveness)

Jev decision d-20261107T145946-eb19ff. Same tree as N3a (`n3-world/tree`), snapshotted first to `n3-world/tree-n3a-snapshot/`. No verifier dispatched. No fal spend, no new audio.
UI skills (emil-design-eng, taste-skill, ui-design, anti-ui-slop, apple-design, apple-hig, mobile-portrait-ui, stop-slop, humanizer) were applied by hand; the Skill tool was not invoked.

Changed files (2): `ui-s17/look-n.js` (482 -> 572 lines), `ui-s17/look-n.css` (1565 -> 1729 lines). Diff: `n3b-vs-n3a.diff` (line endings stripped). Both files keep CRLF. `diff -rq` also lists `.impeccable/hook.cache.json`, a hook cache written by a tool hook, not game code.
Frozen files: `js/math.js` md5 cac313964ca6fb7f3f96d89dacccdf9c. `js/game.js`, `js/chest-ceremony.js`, `js/rm.js`, `js/keno-audio*.js`, `framework/audio.js` and `audio-concept-s9/` are byte-identical to n2 and n3a (`evidence-n3b/md5.txt`). Gates: `node math-check.mjs && node validate.mjs`, 43/43 mutations caught, VALIDATE OK (`evidence-n3b/gates.log`).
New probes (`tools/`): `sheets3b.mjs` (screens, fonts, widows, targets, focus), `contrast3b.mjs` (rendered-pixel contrast), `b2.mjs` (animation log), `aggregate3b.mjs` (aggregate3 with EVOUT), `run-n3b-ev.sh` (the sequential evidence run). One headless browser at a time, against Tim's server on 5423, which was left running.

## B1 kit surfaces

The kit layer is `look-n.css:1567-1729` ("N3b KIT LAYER"; one more `:not(#id)` than the N2 layer so it wins).
- Panel: the 9-slice of `nau-chart-cell.png` (46 46 46 46 fill, 22 px; KIT.md). Stat plates are the same slice at 13 px. Pills use `nau-plate`/`nau-plate-on` (131 fill) and discs use `nau-round`/`nau-round-on`. No new art.
- Type: Lilita One for sheet titles, Rubik for everything else. No monospace anywhere (`mono: []` on all 14 sheet runs). `text-wrap: pretty` on paragraphs and `balance` on titles (`look-n.css:1585-1586`).
- Every control edge gets a 1.5 px dark ring (#5a3c14), so it holds >= 3:1 on pearl.

**Menu.** `look-n.css:1683-1714` and `look-n.js:500-522`.
- Kit panel, 360 px wide (`min(360px, 100vw - 24px)`).
- Each control is a pearl pill with an icon and a word: "Sound: on/off", "Calm: on/off", "Your rounds", "Fair check", "How it pays", "Music: A". The icons are SVG masks in ink.
- "MUSIC A" is now "Music: A". Its name is "Music: A, test switch" and it follows the game's A/B writes through an observer.
- Accessible names match the words: Sound, Calm motion, Your rounds, Fair check, How it pays.
- PTS is explained in one line under the rank plate: "Points come from play. They earn titles, never better odds." It is tied to the plate with `aria-describedby` (`look-n.js:519-520`).
- The pay table is in Rubik with ×, and the cards are stat plates.

**Play safe.** Kit panel and three stat plates (`grid 1.3fr 1fr 1fr`, the figures stay on one line). The kit toggle (`look-n.css:1623-1632`) has a `nau-plate` track that turns into `nau-plate-on` when on, a `nau-round` disc knob that turns into `nau-round-on`, and the word on or off. "Free help: begambleaware.org" never splits (`look-n.js:55`).

**Fair check (receipt).** `look-n.js:524-544` and `look-n.css:1645-1657`.
- Title "Fair check" and a teal **Demo** pill: "Demo credits, no real money."
- The lead is 2-3 lines: "The draw was locked before you pressed FIRE. This page works it out again from the codes below."
- The round facts sit on one stat plate. The Check row reads "Matches · hash ok · draw ok · money ok", built from whole segments, so no single word can wrap alone (N35).
- Then the plain lead line **"Check this round yourself"**, with "These codes rebuild the draw. Copy them and check anywhere: the receipt only matches the numbers you played." It sits BEFORE the seed and hash rows, which have their own plate ("Lock (hash)", "Next lock").
- The seed input is a `nau-plate` pill. **"Share This Round"** is in title case. The footnote is in plain words.

**Autoplay.** Kit panel, the title "Autoplay" in Lilita, aligned left. The checkbox is a `nau-round` disc, and when checked it shows `nau-round-on` with a dark tick (`look-n.css:1633-1639`). The chips get the dark ring.

**How it pays.**
- The lead is now 2 lines at 390 (was 9, N27): "Pick 1 to 10 numbers and press FIRE. The cannons fire 10 balls at the 40 rafts."
- The rest of the same rules is a 6-row list (Hits, Flags, Pays, Risk, RTP, Credits), with the same meaning and no rule dropped (`look-n.js:544-553`).

**Your rounds / Your ranks.** Titles are in sentence case. History chips are pills. Stats are stat plates. Rank tags are pills ("earned" in teal).

**a11y.** Kept from N2. A sheet opened from inside the menu now returns focus to the menu control that opened it (`look-n.js:566-571`); in N3a it returned to BODY.

Proof:
- `evidence-n3b/contrast-focus-n3b.json`: 14 runs (7 sheets x iphone 390x844 with insets, d1440), all `pass: true`.
  - Focus is inside the sheet on open, 0 of 40 Tabs escape, and Esc or close returns focus (v2Menu, lknSafe, lknSeal, v2Auto, v2Help, lknDrawerX).
  - Text contrast min 4.89 (d1440 rules) and 5.22 (iphone); all 522 text items are >= 4.5.
  - Control edge contrast min 3.53 (the round close discs); 0 of 70 controls is under 3.
- No visible text is under 12 px. Every tappable target is >= 44 px; the 30 px checkbox's target is its 315x44 label.
- Widows: 0. The one entry flagged at d1440 (`rankchip`) is a probe artefact: the badge digit and the title sit at different tops on one line.
- Screens: `evidence-n3b/n3b-{iphone,d1440}-{menu,playsafe,playsafe-calm-on,fair,autoplay,rules,history,ranks}.png`, and `-end.png` for sheets that scroll.

## B2 aliveness

- **Pennant sway** (`look-n.js:21`, `:232-233`): one damped sway of the `rotate` property about the rope loop. The keyframes run 0, +1.2, -0.84, +0.5, -0.2, 0 degrees over 600 ms (`T.SWAY_MS`, `T.SWAY_DEG`), after the 240 ms hoist. The same keyframes play for a hit and for a miss, and the sway is off under reduced motion and CALM.
- **Settle stamp on the header line** (`look-n.js:298-299`): `.lkn-line` scales 1.18 -> 1 over 160 ms, only when payout > bet. The constants are fixed and never scaled by the amount.
- **Dead aftershock removed** (`look-n.js:141-145`): the detached slate's stamp and its 165 ms delayed line fade are gone. `SLATE_FADE_MS` and `STAMP_LINES_DELAY_MS` are dropped from `T`.
- **Random / Clear press** (`look-n.js:495-499`, `look-n.css:1715-1720`): the text is wrapped in a `.lkn-pl` child (re-wrapped after each v2 rewrite), and the child scales to .92 over 90 ms. The button box is unchanged (N2 F3). Under RM/CALM the child only dims to .7 opacity.
- Optional raft ambient during DRAW: **not done**. `holdAmbient` is unchanged, because its frame-budget reason cannot be re-measured on this machine (no perf claims).

Proof: `evidence-n3b/b2-iphone.json` and `b2-d1440.json` log every `Element.animate` call through a forced net-win round and a forced net-loss round, in each of 3 modes.

| Mode | Sway | Stamp |
|---|---|---|
| Normal | 10 sways per round (5 hit + 5 miss on the win, 10 miss on the loss). 1 keyframe set, 600 ms | 1 on the win (160 ms, scale(1.18) -> scale(1)), 0 on the loss |
| OS reduced motion (`data-rm=1`) | 0 | 0 |
| CALM (`data-rm=1`) | 0 | 0 |

- Slate animations: 0.
- Press: label scale 0.92 with the host rect identical (`[10,617,114,44]`). Under RM: scale none, opacity 0.7.
- All 9 summary checks are true on both viewports.

## B3 lobby row

**NOT POSSIBLE, composite left as is.**
- The repo was searched for a real Pulse screen: `pulse-run/` (only `dist/assets` art), `originals/`, and every png/jpg/webp with "pulse", "crash", "candle" or "chairman" in its path, outside node_modules.
- What exists: the backdrop (`pulse-bg-terminal`, `output/background/pulse-backdrop-terminal.png`, `tiles/_refs/platform/pulse-bg.png`), lobby tiles (`tiles/pulse/*`, `tiles/platform/pulse-crash/*`, `tiles/_refs/tim/pulse-crash.jpg` = the owl key art) and a cover (`generated/pulse/cover-flatline.png`).
- The `assay-run/shots-pulse-*` hits are Abyss Line with a Pulse recolour, not Pulse. `vault-run/shots/*pulse*` are Vault.
- No gameplay screenshot of Pulse exists, and rendering one needs the pulse-run Vite server, which the brief rules out on this machine.

## N3a regression

These are the same probes on the final tree, with output in `evidence-n3b/`. `aggregate3b.mjs`: A1 MET, A2 MET, A3 MET, A4 MET, A5 MET.

| Probe | Result |
|---|---|
| sync3 | lead 0, lag 0, reach mismatch 0 (iphone normal / turbo, d1440 normal / turbo) |
| a2a5 | Phones: BET - FIRE dx 0. Desktop: FIRE centre dx 0. Covered cells 0. Tags 44/44, Share 44, chip gaps 10 |
| chart3 | No scroll on the 4 viewports, rings and dividers >= 4 px |

## V61

N3b V61: the official runner on the final tree (`KENO_PORT=5423 KENO_LOOK=n NO_SNAP=1 node _s10-game-v61.mjs`). Log: `evidence-n3b/v61-official-look-n3b.log`, **RESULT PASS, EXIT 0**. The log has 29 OK lines, 8 INFO and 1 NOT RUN (the M2b reference rounds, NO_SNAP, the same as N3a), and every must-fail control fails.
- RM rounds: desktop and phone393 max 3 general transitions per 1 s at one pixel. RM TURBO max 4. The 150 and 300 ms stalls max 3. The threshold is 7.
- Normal motion (INT-C3-T): SC 2.3.1 PASS on all six captures. SC 2.3.2 (AAA, information only, the known G3 residual) is unchanged in its max: 16 transitions, the same as N3a. The count of pixels at >= 7 rose on the phone (normal cadence 15212 -> 21167, turbo 9930 -> 15384). Nothing in RM changed, and the likely cause is the new sway moving the pennant edges in normal motion. This is reported, not hidden.
- After V61 no file under `tree/` is newer than the log, except the `.impeccable` hook cache. Final md5: `look-n.js` dafe4b75c6b4011bf493fa9d72969e76, `look-n.css` 4dcc95e43107f45c54dc99bac51e55c3, `math.js` cac313964ca6fb7f3f96d89dacccdf9c.

## NOT MET / residuals

1. B3: no Pulse screen exists in the repo (see above).
2. B2 optional ambient during DRAW: not done.
3. The autoplay card on short phones still scrolls its body (N2 F1 layout, unchanged).
4. No performance claims.

# N3c build log (presentation only: verifier round N3 findings E1 / A3<=764 / E2 / E3 / checkbox height)

Maker: sonnet (N3c, one bounded fix round). Edits only in `tree/ui-s17/look-n.js` and `tree/ui-s17/look-n.css` (both stay CRLF). Delta: `n3c-vs-n3b.diff` (`diff -ru --strip-trailing-cr tree-n3b-snapshot tree`, 2 files, 123 lines). Evidence: `evidence-n3c/` (json/, shots/, gates.log, md5.txt, regr-*.log, v61-official-look-n3c.log). Probes re-used from `qa-verify-n3/` as copies in `tools/n3c/` (vlib path + port 5439; the originals are untouched); new probes `f1.mjs f2.mjs f34.mjs f1-hint.mjs f1-tiny.mjs draw-overlap.mjs dbg-*.mjs`.

UI skills applied: emil-design-eng, taste-skill, ui-design, anti-ui-slop, apple-design, apple-hig, mobile-portrait-ui, stop-slop, humanizer.

## F1 (MAJOR, E1) autoplay card on phones
Cause, found by measuring: three things stacked. (1) the card is built inside `.bottom-zone` (z 5) which sits under the deck `#v2` (z 7), so it could never be placed over the chart or risk rail (Close/Start/law text were hit-tested as the chart/risk, not the card); (2) the card was capped between the top of the board and the risk rail (253 px), so the body got 103 px of its 373; (3) at 375 px the body was 331 px wide inside a 311 px card, so it ran under the 22 px frame (first chip and the checkbox clipped on the left; centre hit test returned the card).
Fix:
- `look-n.js:373-390` `placeAuto()` sets `--lkn-auto-b` / `--lkn-auto-h` (layout px only): the card runs from 4 px under the header plate down to 14 px above the FIRE rect (it never covers FIRE). Runs on open (hidden-attribute observer), resize, body scroll. Sets `data-more` only when the body still scrolls.
- `look-n.js:377-378` `homeHint()`: on a phone the status line ("Runs 50 rounds. FIRE turns into STOP.") moves into the title row (saves 27 px); on a wide screen it stays at the end of the body (d1440 DOM unchanged).
- `look-n.js:105` a `Scroll for more` cue element (hidden unless `data-more`).
- `look-n.css:1731-1769` (N3c F1/F5 layer, phone portrait): zone above the deck while the card is open (`z-index 9`, zone itself `pointer-events: none`, card `pointer-events: auto`), tags hidden under the card, card top/bottom from the two vars, tighter gaps, body `width:auto; align-self:stretch` (fits the card), chip padding 0 2 px, Close 76 px / Start flex, hint in the title row; `max-height: 700px` block (375x664) 16 px tighter; scroll cue + inner shadow only under `[data-more]`.
Proof (`evidence-n3c/json/f1-autoplay-new.json`, `f1.log`, shots `f1-autoplay-*`): see the final report table.

## F2 (MAJOR, A3 <= 764) two-row Captain's Chart on short phones
- `look-n.js:318` `chartRows()`: dropped `innerHeight > 764`; two rows whenever more than 6 cells show on a phone.
- `look-n.css:1770-1781` short-phone block: risk rail 16 px higher (`bottom: sb+241`, into the 20 px slack under the board), one-row chart `bottom: sb+171`, two-row chart 74 px at `sb+162`, grid cells top 12 px / 56 px (two rows of 28), `line-height: 1` on em/b.
- `look-n.css:1782-1790` tall phones (>= 765): chart 76 px (was 79) at `sb+243` (was 241) so it keeps 4 px to the risk rail and 4 px to the painted wheel (it had 3 and 2); heads/cells moved up 3 px.
Cells at 10 picks: 9 DOM cells, 8 shown (the 0-2 hit cell pays 0.00 and stays hidden by the existing F8 rule, the same as on tall phones): 3, 4, 5, 6, 7, 8, 9, 10 hits.

## F3 (MINOR, E2) Fair Check row at 390
`look-n.css:1792-1796`: on widths <= 1023 the Check row (`dd.ok` / `dd.bad`) is a 2-column grid: 2 + 2, never a lone segment. Natural seeded round: `Matches · hash ok` / `draw ok · money ok`; forced BAD: `Does not match · hash ok` / `draw BAD · money BAD`.

## F4 (MINOR, E3) pay table, one layout
`look-n.css:1797-1801`: chosen layout = the "How it pays" one, made the rule for both: the pick name on its own line, the pills two to a line (grid, 2 columns), in the menu AND in How it pays, at every width. Pill signature per row is identical in both (`1p:1 2p:2 3p:2+1 ... 10p:2+2+2+2+2`). (The menu rail is 270 px wide, the rules sheet 334 px, so the pills are 132 vs 164 px wide; same layout.)

## F5 (MINOR) `#autoStopBalance` height
`look-n.css:1763-1769`: the input is 44 x 44; the painted ring stays 30 px (background layers: nau-round png at 30 px + a radial-gradient ring), the label text keeps its place (margin -7 / 5 px), the checked mark moved +7 px.

## Regression (own re-run of the verifier probes)
A1 `p1-sync` iphone normal and turbo: every lead max 0, frames off 0. A2/A5 `p2-geo` iphone, 764, 375x664, pixel7, d1440: dx 0 (phones), FIRE covers 0 cells, 44 px tags/share, chip gap 10 / 44 px. A3 two rows on all four phone viewports. p4 sheets (7 sheets x iphone / 375x664 / d1440): open, focus in, 0 tab escapes, closed, focus back = all true. p7 text contrast on-screen (iphone / 375x664): autoplay min 6.38 / 6.01 (was 3.25 hidden under the row), all others >= 6.09 except `fair` at 375x664 = the "Demo" pill probe artefact 1.14 (identical on the n3b baseline, unchanged by this round). p6 control edge: autoplay min 6.40 / 6.42 (checkbox measured on its painted 30 px ring).

## Residuals / notes
- On the very shortest phones (360 x 568 tested) the card still cannot fit whole: the body scrolls, the cue shows, Rounds + Loss limit are fully visible at the top (`json/f1-tiny.json`). Not one of the three required viewports.
- 375x664: the board sits 12.3 px above the risk rail (was 20) and the tags 2.8 px above the board (>= 0, A5 line holds); the rail moved up 16 px to make room for the chart.
- F4 and F5 also change d1440 (menu / rules pay table, checkbox hit box); the d1440 autoplay card, body and chips are identical to n3b (`json/f1-autoplay-base-n3b.json` vs `f1-autoplay-new.json`).
- No performance claims. The box was busy; nothing was looped.

## V61
Official runner on the final tree, from `tree/`: `KENO_PORT=5439 KENO_LOOK=n NO_SNAP=1 node _s10-game-v61.mjs`, log `evidence-n3c/v61-official-look-n3c.log` ends `RESULT PASS (formal V61: every line that ran passes, every must-fail control fails)` then `V61 EXIT 0` (the exit line is added by the wrapper `; echo "V61 EXIT $?"`; the first run, `v61-run1-exit-not-captured.log`, also ended RESULT PASS but its exit code was not captured, so it was run again; the second run is the evidence). NOT RUN lines are the M2b reference rounds (NO_SNAP) and the OS-flip case (INT-C2), as in N3a/N3b. No file under `tree/` is newer than the log (`find tree -newer <log>` empty). Gates: `evidence-n3c/gates.log` = MATH-CHECK OK (exit 0), 43/43 mutations caught + VALIDATE OK (exit 0).

## Final md5
```
5bf61d5069c1da6a5fdd2c46aaf58af6 *ui-s17/look-n.js
fac0b30d3dd623e6beb0e025c221f3f4 *ui-s17/look-n.css
cac313964ca6fb7f3f96d89dacccdf9c *js/math.js
8bd432e8fd002def826ba66a5416a015 *js/game.js
7055e174c4a2ebd4f967bee5495189b3 *js/chest-ceremony.js
848721dc8e94b80e81f3a9edf43ca8f4 *js/rm.js
```
Frozen: `js/math.js` cac313964ca6fb7f3f96d89dacccdf9c; `game.js`, `chest-ceremony.js`, `rm.js` and `audio-concept-s9/**` identical to `n2-world/tree` (`evidence-n3c/md5.txt`). `diff -rq n2-world/tree tree`: only `ui-s17/look-n.css`, `ui-s17/look-n.js` and the pre-existing `.impeccable/hook.cache.json` (tooling cache, not touched this round).
