# KEY POSES v5.1 · DELTA on v5 NEW ACTIONS (thief only) · narrow round

Author: animotty (claude-opus-5-5), 2026-09-27. **Spec only.** Nothing was rendered, rigged or wired. $0.
**Base:** `KEY-POSES-THIEF-CYAN-v5-NEW-ACTIONS.md` (md5 2922d17c96898a90023a4db9627bf11a). Everything in v5 stands unless it is
named below. That covers every key, every HARD row, gate text §9, the budget/cut order in §10 and all cyan records.
**Inputs:** `cast-s49-sheets-r3-judge/JUDGEMENT.md` (backlog 1–4), `cast-s49-sheets-r3/BAKE-LOG.md` and `tools/s49_actions.py`,
and `cast-s49-sheets-r3-verify/VERDICT.md` (gateotty: FAIL on X1/X3 only, both plate items).
**Parallel work, not re-opened here:** plateotty's F_stub-L root rim and arm-root crease fix in `plates-v5/`. Every v5.1 pose keeps the stub
**root placement** of r3: the bone translate is unchanged and only the rotation changes. The root band also stays clear of the hood (H-15, B-9).

**Geometry basis.** I wrote my own FK on the r3 front plates (hood 323×308, stub-L 96×122, scale 0.110887, the bones from
`export/thief/thief-proof.json`). The hood mesh is approximated by its region image. The r values are **indicative**. Rigotty solves
the final r within ±6° of each one so that the rows hold. Silhouettes are in game px at 1×.
- **Finding 1: a mitt cannot reach the brim above the visor.** The stub is 11.5 board px long and hangs from a shoulder at y 23. The highest point
  it reaches is ≈ 29–30.6 px above the ground, while the brim above an un-sunk visor sits at ≈ 34 px. So "on the brim" means the hood
  rim **at the eye line**, with the eyes sunk below the mitt.
- **Finding 2: rotation alone already gives overlap.** At a stub r of ±140 the overlap is only 0.57 px. At ±158 it is 2.1 px, which leaves margin. The judge's
  estimate of ±115–140 falls short.

**Jev** (jev-1.13.0; the requests were written to scratch and deleted. I wrote the facts myself, so the answers partly echo me):
- Item 3 release: **A_travel_view_stop 0.95** · A2 slit-eye stop twins 0.04 · B side hit cells 0.01 (confidence 0.92). needs_user 0.29.
- Draw order for the clutch and tug: **below_hood 0.90** · above_hood 0.10 (confidence 0.79). needs_user 0.34.

---

## D1 · STANDING HIT f5–f10: the hold becomes the clutch ("ow, hey!")  (v5 §4.2; judge backlog 1)

f0–f4 stay as built: the cut, the recoil and the out-flung stubs that read around the striker. The dead 300 ms hold (k27–44) becomes
the **hands flying to the hood sides and squeezing**. Then the hands let go into shake 1 (H2) as before.

Only the **stub-R, stub-L and hood t** channels change. Body, visor, hood r, hood-tip, cloaks, hems and trails keep the r3 tracks.
Body sy therefore still bottoms out on f3 (H-3), and the visor keeps its one dip (H-10).

| key · f (ms) | stub-R | stub-L | hood t | ease into the key |
|---|---|---|---|---|
| f3 H1 (125) | r −115 · t +1,+3 | r +115 · t −1,+3 | 0,−1.5 | unchanged |
| **f4 anchor** (167) | = the r3 f4 sample | = the r3 f4 sample | = r3 f4 | linear. This keeps f0–f4 byte-identical. |
| **f7 CL "clutch"** (292) | **r −158** · t +1,+3 | **r +158** · t −1,+3 | **0,−2.0** (the hands pull the hood down) | ease-in-out (the hands fly up) |
| **f10 CLe "squeeze"** (417) | **r −164** · t +1,+3 | **r +164** · t −1,+3 | **0,−1.4** | linear (the rub keeps it moving) |
| stub f13 / main f12 H2 | v5 | v5 | v5 | v5. The hands let go into shake 1. |

- **Draw order:** unchanged (`HIT_DRAW`: stubs above both cloaks f0–f15.5, **below F_hood**; Jev 0.90). The mitt's inner edge tucks ≥ 1 px under the hood
  outline, so the silhouette joins the hood with no background gap. No new draw keys are added.
- **Fallback, only if the judged 1× read is still "shrug".** Draw the stubs directly above F_hood and below F_visor-clip on f4.5–f11.5, `stepped`. f4 and f12 both have
  stub∩hood = 0 at α ≥ 64 (the FK puts r at ≈ 115 and ≈ 94), so the swaps are invisible. The root band never lies over the hood (H-15).
- **Silhouette (1×):** f7–f10 mitt tops at ≈ 29 px (eye height) · outer mitt edges at ±18.5–19 px, ≥ 4 px outside cyan's ±14.4 contact
  outline · inner edges 2.1–2.5 px inside the hood outline · hood top at f7 ≈ −4.7 px vs rest (H1 is −4.3).

| # | row | bound | class |
|---|---|---|---|
| H-13 | clutch contact: on f6–f10, each stub α ≥ 128 lies ≥ 1.0 game px inside the F_hood α ≥ 128 outline. Isolation renders of the two slots on the RAW json, §9 instrument. Solve for 1.5–2.5 px, with ≥ 10 game px² of mitt visible outside the hood. | ≥ 1.0 px, both sides | **HARD (new)** |
| H-14 | f0–f4 and f13–f29 keep the r3 channels exactly (json compare). Pixels are compared against the plates-v5 re-bake of the r3 keys. Only f5–f12 change. | exact | **HARD (new)** |
| H-15 | the stub root band (plate rows 3–20, the edge plateotty paints) never overlaps F_hood α ≥ 64 on f5–f12. FK clearance 0.34–0.64 px. | 0 px | **HARD (new)** |
| H-12 | the raised stub roots, now up to ±164, under §9 G5-3 on plates-v5 | 0 defects | HARD (re-test) |
| H-4b | composed PR-2 lane, 167–333 ms: at least one mitt shows outside cyan's silhouette | ≥ 2 px | TARGET (new) |
| H-16 | no dead hold: every cell f5–f12 differs from the cell before it at 1× (max-channel > 24 on ≥ 1 px, the judge's instrument) | 0 still cells | TARGET (new) |
| H-5b | IoU vs celebrate K0 over f7–f10 (f3 is unchanged, so H-5 stays 0.831) | report; expect < 0.831 | DIAG (new) |

## D2 · BREAK B FRONT: a tug over the eyes, not a wave  (v5 §3; judge backlog 2)

Only the **F stub-L** channel changes. Hood, visor (B-5), body, cloaks, the side view and the draw order (B-2: above F_cloak-L on f3.5–f25.5, below
F_hood) all stay as they are. The hand lands on the hood rim at f7. From f7 to f12 it **rides down with the hood**: stub t y +4 → +2 matches the B2 hood drop
of t 0,−2.0, so the grip point stays fixed on the hood and the hand pulls the hood down.

| key · f | r3 stub-L | **v5.1 stub-L** |
|---|---|---|
| B1 f7 (292 ms) | r +120 · t −1,+4 (plus the R3-9 ty −0.5) | **r +155 · t −1,+4** (contact) |
| B2 f12 (500) | r +112 · t −1,+2 | **r +158 · t −1,+2** |
| B2b f22 (917) | = B2 | = B2 (hold on the hood) |
| B3 f26 · f30 | v5 | v5 (unchanged) |

- The R3-9 break B front stub tweak (ty −0.5 on f4–f11) is **dropped**. Rigotty re-solves it only if X1 fails on plates-v5.
- Reach easing: f3 must have stub∩hood = 0, which the FK expects near r 105. If the solve breaks that, retime the reach, not the B-2 keys.
- **Silhouette (1×):** mitt top ≈ 30.6 px at f7, then ≈ 29.0 at f12 (it rides down 1.6 px with the hood). The inner edge sits ≥ 1 px inside the hood outline.
  The sunk eyes (B2 visor v −2.5) sit ≈ 3–4 px below the mitt top, so the hand is above the eyes at the rim.

| # | row | bound | class |
|---|---|---|---|
| B-3 | **promoted:** on f7–f22, stub-L α ≥ 128 lies inside the F_hood α ≥ 128 outline (isolation renders, as H-13) | ≥ 1.0 px | **HARD** (was TARGET) |
| B-3b | the grip rides the hood: the stub tip's position in F_hood bone space varies ≤ 0.5 board px over f12–f22, and over f7→f12 its world y falls with the hood | ±0.5 | TARGET (new) |
| B-3c | the mitt top sits above the visor glow top (α ≥ 64) on f12–f22 | ≥ 2 px | TARGET (new) |
| B-9 | the stub root band never overlaps F_hood α ≥ 64 on f4–f25. FK clearance ≈ 0.26–0.33 px. | 0 px | **HARD (new)** |
| B-4 | the raised root, now up to +158, under §9 G5-3 on plates-v5 | 0 defects | HARD (re-test) |

`move_in_from_b` front soft-mixes from B2, so j0–j4 (start n 0–1) follow the new B2. Body, hood and visor stay = `move_in` (B-6 front).

## D3 · RELEASE DURING A WALKING HIT (I-18): option (a), stay in the travel view  (v5 §4.1; judge backlog 3)

**Decision: (a), with 0 new cells** (Jev 0.95). This replaces the v5 §4.1 line "release while walking: `hit` (front) at the same n":
- **On the release frame**, play the ordinary stop of the **travel view**: `move_out_wN` with the T6 (c) bucket of the current `move_hit` wf, the same
  rule as a plain-walk release (existing cells). The hit carrier **ends** there. The eyes open with the stop's first cell, the same `stepped` visor
  reopen already accepted at the walking exit, and D4 softens it. The facing stays the travel facing (no D memo).
- After a walking-hit release, no `hit` cell is drawn in that window. A new input before 1250 ms plays the ordinary s49 start. The engine hit flag
  still suppresses taunts and spooks until 1250 ms (P-5 unchanged). The standing-hit input rule, the turn rule and the walking exit are unchanged.
- **Why not the alternatives:**
  - (b) side `hit` cells cost +30 cells, +1.82 MiB decoded (thief 44.08 → 45.90 MiB, already 3.7× the 12 MiB/figure display budget).
    The back view still snaps to front, and the side body still jumps from a walk pose to hit cell n.
  - Carrying the slit eyes through the stop would need slit twins of the 4 stop buckets × 9 × 3 views = 108 cells, +6.5 MiB.
  - Behaviour and art are the same for every hit, and the selector still reads only view and locomotion (X13).
- **My pop estimate** (crude 1× Hausdorff, r3 sheets, move_hit wf k → stop cell 0, compared with the accepted plain-walk release): front 1.6–2.7 px (plain 2.7–4.1),
  back 1.5–2.6 (plain 2.5–3.7), side 3.1–7.8 (plain 6.0–6.6). On side wf 9–14 the hit release is +1.0–1.7 px worse than plain.

| # | row | bound | class |
|---|---|---|---|
| H-19 | I-18: the first changed cell is on the release frame (X14) and is `move_out_wN` of the travel view (T6 (c) bucket of the move_hit wf). There are 0 `hit` cells after it in the window, 0 view changes, and the X13 grep stays at 0. | exact | **HARD (new)** |
| H-8 | amended: no LA, start, stop or turn overlay while a hit carrier shows. The release stop is drawn on the frame the carrier ends. | 0 cells | HARD (re-test) |
| H-20 | release pop (X15 instrument) ≤ the plain-walk release pop at the same wf + 1.2 px. Judged on the I-18 strips, side / front / back. If the side still reads as a pop, it comes back to animotty; no cells are pre-approved. | as stated | TARGET (new) |

## D4 · WALKING-HIT EYES: a softer reopen (adopted; judge backlog 4)

**`move_hit` visor h: front 0.35 → 0.55 and side 0.40 → 0.55**, constant through the stride. The v offsets are unchanged. The reopen at the walking exit, and now at the
D3 release, becomes a 0.45 step instead of 0.65 / 0.60, which reads as eyes opening rather than a flash. It also lifts the side-eye E1 legibility DIAG (2×2 px).
Break B's hold uses the same 0.55, and it read as "eyes hidden".
I rejected "split the reopen over 2 wf": the wf 7 and 15 cells play before every contact, so a graded visor there flickers once per stride (X11). An exit-only record would add cells.
When move_hit S is re-baked, copy `move`'s cloak and hem channels exactly. This is gateotty R1 option b, sub-visible at ≤ 0.25 px, and it makes H-6 hold as written.

| # | row | bound | class |
|---|---|---|---|
| H-10 | walking visor constant, now 0.55 on F and S | X11 | HARD (re-test) |
| H-6 | move_hit S and F = move on every channel except the visor (side cloaks copied) | exact | HARD (re-test) |
| H-21 | the walking-hit eye still reads narrowed: 1× eye height ≤ 0.65 × the walk eye | as stated | TARGET (new) |

---

## CELLS RIGOTTY RE-BAKES (only these; 0 cells added)

| record / view | cells | cause |
|---|---|---|
| `hit` / front | **f5–f12** (8) | D1 |
| `idle_break_b` / front | **f1–f25** (25) | D2 (f0 and f26–f29 unchanged) |
| `move_in_from_b` / front | **j0–j4** (5) | D2 (soft mix from B2) |
| `move_hit` / front | wf 0–15 (16) | D4 |
| `move_hit` / side | wf 0–15 (16) | D4 + H-6 cloak copy |
| engine only (codotty, E-11) | 0 | D3 |

**70 cells re-baked, 0 added. Decoded bytes are unchanged:** thief 44.08 MiB (43.35 without caught), cyan 31.45 MiB.
All other records stay byte-identical to r3 (X18): side B, back, `move_out_*`, `move`, idle, caught and every cyan record.
Rigotty re-bakes the **union** of this list and the plates-v5 list (gateotty backlog 1: hit, break B front, move_in_from_b front, caught)
**once, after plates-v5 lands**, never on the r3 plates.

**FYI to plateotty (nothing asked).** v5.1 raises the front stub rotation from ±118 to ±164 (hit) and from +112 to +158 (break B), with the root translate unchanged.
The root band stays ≥ 0.26 px clear of the hood in every new pose, so the new poses expose no more of the root edge than r3's raised poses do. The crease above the mitt
closes by construction wherever H-13 and B-3 hold. The root-side crease on hit f3–f4 is unchanged, and it is still yours.

## HARD ROWS TO RE-TEST

- **hit / front f5–f12:** H-3, H-10, H-11, H-12, **H-13, H-14, H-15**, X1 (+ gateotty `x1_pocket.py`), X2, X3 (G5-3, plates-v5), X4, X5, X6, X11, X17.
- **idle_break_b / front:** B-1, B-2, **B-3**, B-4, B-5, **B-9**, X1–X6, X11, X13.
- **move_in_from_b / front:** B-6 (front), X1–X4, X14.
- **move_hit F / S:** H-6, H-7, H-10, X6, X8 (side tip), X11. X18 on `move`.
- **engine (I-18):** H-8 (amended), H-9 / X14, **H-19**, X13.
- **Unchanged, spot-run:** X18 identity on every untouched record, and A-1 / A-2 / H-1 / H-2 hand-offs.
- **Gate text §9 is unchanged.** gateotty backlog 2 (G5-3 for swapped attachments and two-tone plates) and 3 (the B-6 side lift) are gate rulings outside this delta. Its item 4 is covered by the D4 cloak copy.

**Proof to render (rigotty, $0, QUIET-BOX guard; 1× + 3×; V5 | V5.1 lanes):** PR-1 front B · PR-2 composed + thief-only · I-18 side / front / back ·
PR-3a/3b walking exit · face card of the clutch at f8.
**Judged on:**
1. Is hit f5–f10 a hood clutch ("ow, hey!") and not a shrug, and is it never still?
2. Does front B read as a tug over the eyes?
3. Is there no view snap on release in any view?
4. Does the exit or release reopen read as eyes opening, not a flash?
