# Diff-only second opinion on motion r1-r3d (2026-11-20)

Build under review: `js/xlplay.js` e0cc77e2, `js/boardxl.js` 21fb8580, `js/xlmobile.js` 33d6eafb, `boardxl.html` 112b9fc7.
Diffs read (before = state before the motion work): `xlplay.total.diff`, `boardxl-js.total.diff`, `xlmobile.total.diff`, `boardxl-html.total.diff` in this folder.
First pass: `../verify-r3cd/VERDICT.md` (verotty-xhi on sonnet, PASS, 0 blocker, 0 major, 5 minor).

| Part | Agent / model / Jev id | Verdict |
|---|---|---|
| HUD (`boardxl.html`, maker on fable) | second-opinion-hi / opus / d-20261120T001728-c2de6f | **AGREE**, 7 minor |
| Canvas (three js files, makers on opus) | second-opinion-xhi / sonnet / d-20261120T001727-8eb23a | **DISAGREE**, 1 blocker, 3 major, 4 minor |

The canvas DISAGREE is not overruled here. Below is each finding with the orchestrator's check against the code (line numbers in the worktree file e0cc77e2). What is left goes to the owner (one ruling) and to the next maker round (three small edits).

## Canvas findings and the code check

| # | Finding (second opinion) | Check | Status |
|---|---|---|---|
| B1 | Ghost shadow leaves its logical cell during a strike: `sh = p + (oc - p) * sw`, sin², up to `TIK_SH_REACH` 0.9 cell (diff 365-367, 404-408). | True as code (`xlplay.js:6961`, `:7076-7079`). But the brief's line 4 ("shadow stays on its logical cell") was stricter than the criterion the first pass ruled on: verify-r2 point (b) is "off the logical cell OUTSIDE strike travel and return". The lean is r3a's fix for r2 MINOR-2 (r3a/BUILD-LOG row 7075). Before the motion work the shadow rode up to 3.03 cells with the body in a strike (r3a/BUILD-LOG:93); the owner approved that build on 2026-11-14. | **Owner ruling**: keep the 0.9 cell lean, or set `TIK_SH_REACH` to 0 (shadow never leaves the cell). Brief error by the orchestrator, not a regression. |
| B1b | Header comment (diff 170-171) says the shadow travels with the body in strike and return; the code does not. | True: `xlplay.js:6888`. | **Fix comment** (next maker round). |
| M2 | Breath stamps come from a clock that goes back at round start, so the breath never plays and fires mid-round later. | Refuted. `play.clockMs` is written in one place (`+= dtMs`, `:4883`) and reset by nothing (`:8194-8196`); `resetWalker` (`:7861-7875`) does not touch it. Only the harness seam `__pinClock` (`:8203`) can move it back. | **Refuted.** |
| M3 | `hunterBusy` comment says caught counts as busy; the code returns false at `caught` (diff 688-690). | True, and the code is the intended behaviour (seam fix: the hunter object stays until the next round, so counting `caught` dead-ends the HUD). Stages: approach, search, lunge, caught, withdraw (`:4525-4536`, `:4698-4705`); no stage follows `caught`, so no flicker. | **Fix comment** (`xlplay.js:7976-7977`). |
| M4 | See-through striker and lean exist only on the S38 draw path; `drawGhostS41` takes the `continue` first. | True (`:7586`, `:7627`), but S41 is opt-in: `CAST_SET_DEFAULT = 's38'` (`:1305`), S41 only with `?cast=s41` (`:1343`), figures cyan and violet (`:1374`). Position easing reaches both paths (both call `ghostScreenPaint`). | **Follow-up**: before the S41 cast becomes the default, port `ghostSeeAlpha` and the lean into `drawGhostS41` (if the owner keeps the see-through striker). |
| m5 | Vertical tunnels clip wrong (`d = g.d[0]`). | Tunnels are rows only (`TUNNEL_ROWS`, `:4003`). | **Refuted.** |
| m6 | A throw inside a warm helper leaves a `save()` open. | Possible in theory; the helpers call the game's own draw functions. | **Minor, next maker round**: balance save/restore in a `finally`. |
| m7 | A ghost wrapping through a tunnel mid-chase flashes across the maze. | Ghosts never use the tunnel (`:6616`). | **Refuted.** |
| m8 | `tr.retS` is written and never read. | True (`:7102`, only occurrence). | **Remove** (next maker round). |

Not visible in the diff, checked: `play.hunter` goes to null at the end of withdraw (`:4705`) and in `resetWalker` (`:7867`).

## HUD findings (AGREE) and the code check

| # | Finding | Check | Status |
|---|---|---|---|
| 1 | Comment vs code on `caught`. | Same as M3. | Fix comment. |
| 2 | `busy()` fails open when an export is missing. | Both exports exist; failing closed would dead-end the page. | Leave. |
| 3 | The HUD cache needs `renderHud` to be the only writer. | `#go` is read in one place (`boardxl.html:407`); no other file touches it. The button only ever reads PLAY or NEW ROUND (cash-out is walking onto the rope, `:233`). String audit: 0 mismatches in 58,052 states (verify-r3). | Holds. |
| 4 | Bet buttons follow the main button only. | Same single writer. | Holds. |
| 5 | The number of rolling digits depends on how much the number changed (RG-C5 "count"). | True. Duration is fixed (160 ms); a bet step and a win roll the same way. | **Owner ruling** (advice: leave; strict option: always roll the whole number as one block). |
| 6 | A second finger clears the first finger's press look. | Cosmetic, does not stick. | Minor, open. |
| 7 | The roll overlay copies classes, not the id. | Cosmetic, 160 ms. | Minor, open. |

Not visible in the diff, checked: `breathAge()` returns -1 after 220 ms (`xlplay.js:7727`); the HUD script is one IIFE (`boardxl.html:263-644`) and each new function name occurs once (`R`, `settle`, `move`, `roll`, `put`, `busy`, `release`); classes `rb`, `rl`, `prs` have no other user in `boardxl.html`, `js/xlmobile.js`, `js/boardxl.js`, `js/xlplay.js`; SPACE calls `go()` (`:614`), cash-out does not pass through `go()` or `stepWager`.

## Outcome

- HUD: both passes agree. Accepted.
- Canvas: first pass PASS, second opinion DISAGREE. Of its findings two majors and two minors do not hold against the code; the blocker rests on a criterion line the orchestrator wrote too strictly. Left: one owner ruling (shadow lean in a strike), three small edits (two comments, one dead field, plus the warm-helper `finally`), one follow-up for the S41 cast. No commit before the owner's ruling and a delta check of those edits.
