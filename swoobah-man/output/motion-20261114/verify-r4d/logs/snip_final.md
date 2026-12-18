
D6 prefers-reduced-motion: reduce (data/d6.json, logs/d6.log, tools/d6.mjs). INFO for the owner. Same seeded round with and without the media feature (checked through matchMedia: false vs true), both pages, catch (seed 1) and cash-out (seed 19), 1280x720, virtual clock. Result: identical play logs in all four pairs (catch 42 plays, 502 frames; cash-out 115 plays, 1153 frames), one context made, state running, sound on, SOUND aria-pressed true. So the sound does not react to reduced motion: js/xlsfx.js has no matchMedia or reduced-motion rule (grep: no match), and nothing in the page ties the switch to it. Whether sound should follow it is the owner's call; by default sound is on under reduced motion (after the first gesture, same as everywhere).

## Findings, ranked
No BLOCKER. No MAJOR. (No AudioContext without a gesture: D1a/b/c. No sound input from money: js/xlsfx.js:2 states it and its only read of the game is `P.cues()` at :85; the twelve play fns take zero arguments, D2. Nothing differs between a fake and a real warden before the reveal in the HUD DOM, title, style, cues or play log: D4.)
MINOR 1 (new in round 4): at 360x640 the SOUND switch overlaps the left pad key `button.k.lf` by 1.45 px (switch x 12..77.45, y 586..630; key x 76..140, y 534..598; both pages, idle and in a round). A tap on that strip goes to the key. Source: boardxl.html:79 (`body.is-portrait #sfxbtn { position: fixed; left: 12px; bottom: 10px; ... }`, width follows the text, 65.45 px). At 390x844 the smallest gap is 15.2 px. The brief says "no overlap", so D3 overlap fails at this one viewport. Data: data/d3_overlap.json, data/d3_pad360.json.
MINOR 2 (the handler is already in BASE at boardxl.html:614; the SOUND switch is new in round 4): Space on the focused SOUND switch does not toggle, it starts a round (phase bet-entry to runup), because the global Space keydown handler (boardxl.html:641 in the build under test) calls go() and preventDefault() whatever has focus. Enter and key N toggle. A keyboard user who tabs to SOUND and presses Space starts a round. I did not run the same press on a focused BASE button (BASE has no SOUND switch). Data: data/d3_focus.json afterSpace.
INFO 1: with js/xlsfx.js at 404 the hidden switch keeps its box (65-70 px invisible slot, boardxl.html:74 `#sfxbtn[hidden] { display: inline-block; visibility: hidden }`). By design (no layout shift), the maker noted it. data/d3_block.json.
INFO 2: reading notes on D1 (not failures): (f) in a catch the engine phase turns settled at the warden's first approach frame, so playStep, playLunge and playCatch come after `settled` and the catch cue is the last play. (g) each withdraw plays exactly one footfall at the first frame of the withdraw stage, then none; zero from the withdraw start would need a change.
INFO 3: desktop switch height is 27.5 px; the 44 px rule is met at the two phone sizes only (the brief names only those). Desktop 1280x720 smallest gap 13.8 px.
INFO 4: one layout-shift entry of 0.742 at t=811 ms on the def page (sources stage, bet, cell), before the sound module loads, so not the switch. Not compared with BASE.
INFO 5: toggling sound off closes and drops the context; turning it on again creates a second one (D5 shows contexts made 2: closed + running). Intended in js/xlsfx.js (`toggle()`), counted here so nobody reads "made 2" as a leak.

## Overall verdict: FAIL (D3 overlap at 360x640, MINOR 1); everything else PASS or stated as not proven. No blocker, no major. Judged by counts and play logs only; nobody could listen to the output.

| Line | Verdict | Numbers | Evidence |
|---|---|---|---|
| D1a no context before gesture | PASS | 702 frames, 39 rises, made 0, plays 0; control 1 gesture gives made 1 | data/d1abc.json |
| D1b stored off | PASS | made 0, plays 0 over a full round; control stored on made 1, 51 voices | data/d1abc.json |
| D1c first gesture off / on again | PASS | off: made 0; on: made 1 running, next cue plays | data/d1abc.json |
| D1d rise and play same frame | PASS | 1016 of 1016, 4 cells, 11,639 frames, 12 of 12 cues; mutated copy gives 1014 of 1016 | data/d1dg_*.json, logs/an_d1dg_*.txt |
| D1e hidden 5 s then shown | PASS (forced hide) | first frame back 0 plays; suspended then running; page tick stops hidden (0 rises in 160 steps) | data/d1e_*.json, data/d1e2_def_d1280.json |
| D1f nothing after round-end cue | PASS | 0 plays in 400-frame tail, 7 of 7 rounds, 4 cells | logs/an_d1dg_*.txt |
| D1g footfalls stop | PASS with a note | only approach/approach2/withdraw; one footfall at withdraw start | logs/an_d1dg_*.txt |
| D2 preference, aria, blocked storage, fn length | PASS | 36 of 36 aria matches, 2 block kinds, 12 fns length 0 | data/d2.json |
| D3 switch | FAIL on overlap only | overlap 1.45 px at 360x640; hit 44 px; shift 0 (control 41); legend equal; 404 clean | data/d3_*.json |
| D4 fake vs real HUD | PASS (forced pairs) | 32 of 32 EQUAL; control EQUAL x4; mutation caught x12; natural seeds not usable | data/d4, logs/cmpall.txt |
| D5 console | PASS | 8 of 8 cells, only the favicon 404, 0 pageerrors | data/d5_*.json |
| D6 reduced motion | INFO | plays identical, 42 and 115 | data/d6.json |

## Not checked
- A real hidden tab (headless cannot hide one; hide forced through document.hidden + visibilitychange). Real speakers and real devices; no listening.
- D1d/f/g at 360x640, 1024x600, 1920x1080; D4 at those sizes; D5 at the other sizes.
- D4 with natural seeds beyond one desktop cell (the same-run control failed there, so the runs are not comparable), and the Space-on-focused-BASE-button check.
- The frame-time cost of the sound (shared PC, no timing published).
- The logic hashes and gates (part C settled those); the thief position (known tell already in BASE, js/xlplay.js:4839).
- Mac or iOS Safari audio unlock behaviour.
