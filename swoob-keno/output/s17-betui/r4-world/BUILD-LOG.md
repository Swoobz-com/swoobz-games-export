# SWOOB KENO S17 · round 4 · look D: the bet console and its type (presentation only)

**Status: built, but the binding evidence is INCOMPLETE.**
- **What happened:** Claude Code stopped the server and the binding run at about 22:04 UTC because the machine was critically low on memory (2.5 GB free of 32 GB, CPU 93–96 % from other sessions).
- **Not restarted:** its instruction was not to restart them without being asked.
- **What was shot on the final tree:** iphone only, from the first frame through one normal round and the sheets.
- **What has no final-tree evidence:**
  - pixel7, d1440 and d1920;
  - on iphone: the turbo, forced-settle, autoplay and RM states;
  - V61 and perf.
- **The full list:** `evidence/MANIFEST.md`.

**To open it:** `cd tree && node serve.mjs 5418`, then go to http://localhost:5418/ (D is the default). The server on 5418 is stopped.

**Skills:** the Skill tool was not available in this session. I applied these by hand from their written rules:
- emil-design-eng
- taste-skill
- ui-design
- anti-ui-slop
- apple-design
- apple-hig
- mobile-portrait-ui
- stop-slop and humanizer, on every changed string (`COPY.md`)

**Changed files:** only `tree/ui-s17/look-d.css` (r4 layer at lines 743–1019) and `tree/ui-s17/look-d.js`. Text diff: `r4-vs-r3.diff`. `diff -rq` against r3 lists only these two files.

**Kept as it was:**
- js/math.js md5 cac313964ca6fb7f3f96d89dacccdf9c (`evidence/gates-final.log`: MATH-CHECK OK, VALIDATE OK, 43/43).
- The game rules: the 40 numbers, outcomes, rules, draw timings, TURBO and CALM.
- The RG-C5 constants: `T.HOIST_MS 240` and `SLATE_FADE_MS 160` in look-d.js, and D in chest-ceremony.js (md5 in `md5-final.txt`).
- Audio: no new sound, no audio change, and r2's once-per-round hinge.
- Spend: no paid generation.
- The world: the beam, the slate frame and the flag rope are untouched.

## 1. Bet console and type
| Item | Change | Where | Before (r3) → after (r4, final tree, iphone) |
|---|---|---|---|
| Root cause N18 | Every plate now has a REAL 9 px border (border-width = border-image-width = 9 px; the painted brass is the outer 4.4 px of it) plus 6 px padding. Plates are 48 px tall; the BET plate is 64 px | css 761–764, 835–863, 946–1019 | Labels sat 0–3 px from the box edge and about 8 px over the painted rim → padding to rim inner edge, horizontal / vertical: Random 13 / 5.5, Clear 6.1 / 5.5, risk 10.3 / 5.5, BET 18.3 / 7.5, chart 19 / 5.0, tags 5 / 6 (`evidence/iphone/report.json` → `type`) |
| Label size | Control labels at 15 px Rubik 600 | css 760 | 12.5 px → **15 px** on Random, Clear and the 4 risk segments. Amounts at 17 px tabular (credits, BET, chart) |
| Type scale | Console: 12 (micro-labels, helper lines, chart hit labels), 15 (controls), 17 (amounts), 22 Lilita (FIRE word) = **4 sizes** | css 743–760 | 10 sizes → console 4. **The slate was not restyled:** it keeps Lilita 25, Rubik 13, 12.5 and 12. Counting slate and title, the screen has 7 sizes (12, 12.5, 13, 15, 17, 22, 25) → NOT MET screen-wide |
| Casing | Title Case for controls. CAPS only on RISK, DEMO CREDITS, BET. Sentence case for group titles, helper and status lines | css 754, 932; js `applyCopy`, CHIPS | 3 systems → 1 rule (`COPY.md`) |
| Tabular numerals | Every amount uses `font-variant-numeric: tabular-nums` | css 767 | BET was not tabular → all are (type table shows "tab" on BET, credits and chart) |
| Two voices | Lilita One: title, FIRE / START / STOP, slate count, raft numerals. Rubik: everything else | css 743 comment | Unchanged rule, now held |
| Width | AUTO and TURBO are 44×44 round kit plates with a 20 px icon. Text hidden; aria-labels "Autoplay settings" / "Turbo: quicker show, same odds" kept | css 785–797 | 44–51 px text plates → icon plates. **Phone layout re-flowed after mock A:** chart / RISK full width / [Random\|Clear][AUTO] / [− BET +][TURBO] + FIRE 116 / credits line. Random takes 63 % of the row ("Random 10" is 87.6 px at 15 px) |
| Risk | Flex track with a real 9 px side border. Segments are label + 16 px each side, 8 px apart (CSS), 48 px tall. The chosen plate fills its segment, and the end plates cover the track rim | css 795–801, 1017–1019 | Equal segments 38–44 px → sized to content. **Measured hit-box gaps 7.3–7.6 px** (the 0.5 px walk plus sub-pixel positions) → NOT MET by up to 0.7 px |
| BET doubled rim N19 | #v2Bet loses its plate, background, filter and pseudo layers. Only the value plate `.v2-bet-val` is 9-sliced, and − / + are separate 44 px round plates | css 775–783 | Doubled rim → one rim (`evidence/console-3x.png`) |
| BET+ to FIRE N21 | − / + sit in the left column. FIRE has its own column, with AUTO/TURBO between them | css 835–863 | 2.6 px → gaps measured: #v2Inc **8.0**, #v2Fire **8.0**, #v2Dec 18 |
| DEMO | Folded into the label "DEMO CREDITS" (source "Demo credits", CSS caps). The Demo pill is hidden | js `applyCopy`; css 813 | Pill on the rim → one label |
| Tags N25 | Kit wood plates (7 px brass rim) replace the black pills. Title Case. The seal gets a cream SVG tick, so it no longer reads as an error badge | css 884–891, 922–924, 1006 | — |
| Cyan DEMO ring | Gone with the pill | css 813 | — |
| FIRE label | One Lilita 22 word in every state. Only STOP has a line (the run counter "3/10"). The bet sits on the BET plate beside it | js 178–186 | "START 10 rounds" 37.6 px > 36.0 safe radius → final tree: FIRE 25.4 / 31.6–33.6 inside. START (34.0 / 33.6 on the pass-2 tree, tracking then removed) **not measured on the final tree** |

## 2. Console feel (module constants in `T`, js line 21; transform/opacity only; off under reduced motion and CALM)
| Beat | Where | Status |
|---|---|---|
| FIRE core and label scale .94 on press over 90 ms; the hit box never moves | css 822–826 | In code. maxShiftPx 0 in the normal round (final tree) |
| BET value pulse 1 → 1.08 → 1 over 90 ms on − / +, the same for every value, never in the draw | js 416–419 | In code. Not frame-measured |
| AUTO/TURBO state crossfade 120 ms (gold plate on ::after, opacity; icon colour 120 ms) | css 781–787 | In code |
| Credits settle scale 1.06 → 1 over 220 ms (replaces the opacity dip) | js 247 | In code |
| Slate stamp 1.18 → 1 over 160 ms, lines 165 ms later. Only when payout > wager: never on a net loss, never on an even round | js 141–143 | In code. The stamp fires only under the same condition for every winning value (RG-C5) |

## 3. N17: one paced source of truth
- Every ball the board shows goes into one queue.
- One pacer takes at most one ball per `DRAW_TEXT_MIN_MS` (340 ms, the V61 3 Hz rule). In the same task it raises the flag, lights the peg and writes the panel, the slate and FIRE. The queue is flushed at settle (js 202–214, 150–153, 190–196, 278–281).
- **Result:**
  - Final tree, iphone normal round: **10 of 10 sampled draw frames agree** (`report.json` → `round.sync`).
  - Pass-2 tree (same JS): 10/10 in normal, turbo, RM-OS and CALM.
  - r3: 5 flags against "Ball 3".
- **DRAW text blocks:**
  - r3 37 → r4 **34** (final iphone, `round.midDom`).
  - Of the 34, 12 are chart cells and 5 are flag numerals.
  - Duplicates removed: "Last ball: N", the FIRE count "k/10 balls", the panel line "5 numbers · bet · risk" and the Demo pill.
  - "Cannons away" in the list is V2's 1 px screen-reader live region.
  - **Not near 7.** The chart is kept live in the draw (r3 blocker a).

## 4. N20 + N24: the autoplay card
- **Card:** the phone card is fixed above the deck (`bottom: dock + 8`) with an inner scroll if needed. It is in kit material, with one row of chips per group (css 856–858, 893–915, 926–931).
- **Check:** an elementFromPoint occlusion check on every chip, Close, Start, the hint, the checkbox and the note (tools/evidence.mjs `autoVisible`).
- **Pass-2 tree:** card 10,66 → bottom 519, deck top 527, nothing covered, no scroll needed.
- **Final tree:** not reached.
- **Counter:** one wording, the same "k/N" on FIRE and the panel ("STOP · 1/10", "Autoplay 1/10 · ball 3").

## 5. Other items
| Item | Status |
|---|---|
| N22 chart at 10 picks | **Changed approach.** Amounts scale with the bet (up to 9 cells and "1,000.00"+), so no fixed single row fits a phone. The panel is drawn behind a scroll strip 14 px inside the rim. Cells are as wide as their figures, a brass chevron marks more figures, and the reached cell is kept in view (js 296–301, css 946–975). Final tree, 10 picks: no figure clipped, padding h 9.9 / v 4–5 |
| N23 empty wood in DRAW | BET stays visible in the draw (− / + dimmed). The tallest empty deck block ≥80 px wide is 82 px = 9.7 % (r3: 8.3 %; it sits above FIRE) |
| N26 pennants | Blank canvas before the first round (js 201) |
| N27 sheets | The play-safe card is kit wood with cream ink. Calm is a real switch (track and thumb, transform). Drawer headings keep 56 px clear of the close X. Rules lead cut from 9 lines to 6 sentences |
| N28 d1920 focus ring | 7 px dark band at ≥1600 px (css 920–921). **Not measured on the final tree.** iphone rings 6.5–9.43:1 |
| Phone load CLS | 0.044 → **0.00029** (final iphone, page-cumulative) |
| Share ≥ 44 px | **NOT MET.** `#share` is still under 44 px (`min44` fail, receipt-open). The CSS min-height lost to a more specific legacy rule; not re-attempted |

## 6. Tile gap (no waiver claimed)
- Board 8×5. Final iphone cells: 44.1 × 40.1 visual, min gap X **3 px**, Y 16 px, board 374 of 390.
- The 8 px tile-gap line is an **open owner call for Tim**.
- pixel7, d1440 and d1920 were not measured in r4. r3 had pixel7 46.9×42.6 and d1440 66×60 hit boxes with a 7.3 px gap.

## Self-check passes
- **Pass 1** (`evidence-pass1/iphone`):
  - **Failed:** vertical padding 3.5 px (line boxes are the font's 1.19 em content area); "Random 10" −0.8 px; chart −7.7 px at 10 picks; FIRE "START 10 rounds" 37.5/33.6 and "Pick first" 32.6/31.6.
  - **Fixed:** 48 px plates; Random 63 %; chart scroll strip; one-word FIRE.
- **Pass 2** (`evidence-pass2/iphone`):
  - **Failed:** risk v 2.5 (an instrument fault: it still modelled r3's 3 px plate inset); chart v 3; tags v 4; START 34.0/33.6.
  - **Fixed:** panel 66 / strip 48; tag padding 7; no tracking on the FIRE word; end plates over the track rim.
- Both look-and-fix passes are used. The phone console crop was looked at at 3× in each pass.

## Perf, V61, RG pairs
**Not run on the final tree** (stopped for memory). The pass-2 iphone run had:
- RG small / big / stake-10: 608 / 614 / 609 ms (within 30 ms);
- capture 47.7 fps.

No pixel7 capture, no V61 and no perf exist for r4.

## Freeze proof
- `evidence/md5-final.txt` (the frozen tree) and `evidence/md5-after-shoot.txt` are identical (MD5-SAME).
- Nothing changed after the freeze.
