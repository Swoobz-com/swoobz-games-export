# KEY POSES v5 · NEW ACTIONS · THIEF + CYAN (S49 gap G7 + G8)

Author: animotty (claude-opus-5-5), 2026-09-26. **Spec only.** Nothing was rendered, rigged, generated or wired. $0 spent.

**Why this file exists.** The r3c bake (`output/cast-s49-sheets/BAKE-LOG.md` G7, G8; `ENGINE-DELTAS.md` E8) has no cells for the
thief idle-break A/B, the thief hit, or cyan's strike and spook. Under `?cast=s49`, `pick()` would fall back to idle and silently
drop that feedback. This file specs those actions so the game never falls back to idle. It also specs the thief's one short
caught reaction (user answer 4), as an optional record (§5).

**Binding input:** `CAST-PERFORMANCE-BIBLE.md` (thief + cyan rows, §3 matrix, D5/D6, §0.1 laws) · `USER-ANSWERS-2026-09-24.md` ·
`USER-DIRECTION-CAST-2026-09-26.md` · `USER-DECISIONS-2026-09-26.md` · `ORCHESTRATOR-RULINGS-R3B-2026-09-25.md` R1–R13 ·
`proof-r3c-verify/VERDICT.md` (W3 wording) · `proof-r3b-verify/VERDICT.md` (rulings a–c). Parked: `docs/PARKED-MECHANICS-2026-09-26.md` (§11).
**Engine facts** were read from `js/xlplay.js` by grep and offset (no edit). Line numbers are given in §1.

**Jev design call** (jev-1.13.0, one request, three choices + one noul; the request was written to scratch and deleted). Jev advises and
this spec decides. I wrote the facts, so the answer echoes my reasoning and is not an independent check.
- `walking_hit`: **wf_sibling_record** 0.80 · replace_walk 0.16 · time_x_walk_grid 0.04 (confidence 0.69)
- `standing_hit_view`: **front_snap** 0.85 · per_view 0.15 (confidence 0.69)
- `spook_during_hit`: **suppress_spook_too** 0.86 · keep_spook 0.14 (confidence 0.72)
- `needs_user` (noul): 0.31. A spec ruling is enough, but the user can veto it (§13 C-4).

**How to read this file.** v1–v4 stay the base. Their conventions apply unchanged: the side forward frame, the cell tokens, keys
written half a frame early, `stepped` for beats of 1 frame or less and for every attachment or draw-order swap, a real key on each
end frame. Thief values are **board px = rig units** (1 board px = 0.818 game px at 1×). Cyan values use the `anim.py` parameter units
(1 unit = 2 rig units ≈ 1.0 game px). Silhouette targets are in **game px at 1×**: 1 tile = 22.5 proof px = 27.5 board px.

Target classes as v4: **HARD** = a gateotty FAIL · **TARGET** = a starting point the user can move · **DIAG** = reported only.

---

## 0 · CHANGE LOG

| id | change | where |
|---|---|---|
| V5-1 | Idle-break A: v1/v2 keys rebased on the r3c rig. The front peeks use the existing front 3/4 heads. A smirk ends the second peek. | §2 |
| V5-2 | Idle-break B: v2 "hide in the hood", front and side only. The back view plays A. T4 (c) start from B gets its cells. | §3 |
| V5-3 | Thief hit: a standing clip that snaps to front, plus a walk-indexed `move_hit` record. The step never stops while walking. | §4 |
| V5-4 | Thief caught (optional, needs a draw-order decision): one 12-cell front clip. | §5 |
| V5-5 | Cyan strike "pounce": contact on f2 (67 ms). The tail hands over to the float on distance. | §6 |
| V5-6 | Cyan spook "pop-up delight": 29 cells. It ends on the float's F1 low and the float takes over at phase 1/3. | §7 |
| V5-7 | Spook drawing is suppressed during the thief's hit, like the taunt (extends user answer 3). | §7, §13 C-4 |
| V5-8 | **Gate text v5:** R9, R11, R13 (W3) and the L1 floor, in one wording. | §9 |

---

## 1 · ENGINE FACTS THIS SPEC IS BUILT ON (`js/xlplay.js`, read only)

| fact | value | line |
|---|---|---|
| thief clips | `hit`, `celebrate`, `idle_break`, each `CLIP_MS` 1250. Priority: hit > celebrate > idle_break. The hit plays whether the thief moves or not. | 501–527, 5631–5650 |
| idle-break timer | parked > `IDLE_FIRST_MS` 2600, then one every `IDLE_BREAK_EVERY_MS` 4800 (parked = time since `play.moveEdgeMs`) | 525–526, 5643–5646 |
| thief hit trigger | `play.hitAtMs` = the tik contact frame. The engine hit squash (`ALIVE_HIT_MS` 420) and the 120 ms white flash ride on it. | 479, 5940–5945, 6615 |
| player movement | nothing reads `hitAtMs`: the thief keeps full control during a hit | 4790–4810 |
| tik chase | `TIK_RUN_CELLS_PER_S` 28. On contact: `g.strikeAtMs`, `play.hitAtMs`, `g.dir = null`. The ghost stands on the player for `TIK_STRIKE_MS` 180, then walks on at 3.6 c/s. | 3769–3770, 6607–6628 |
| strike clip | `GHOST_STRIKE_CLIP_MS` 500 from `g.strikeAtMs` | 3860, 6757 |
| strike view + place | while striking, `dir` is null, so `skinFor(null)` = the D (front) skin. The ghost is drawn **at the player's screen position**. | 6781–6784, castset-s41 217 |
| draw order | ghosts 'idle' < **player** < ghosts 'strike' < **warden**. The striker and the warden are drawn OVER the thief. | 7291–7318 |
| spook trigger | `ghostBeat()` runs when a ghost steps ONTO a new square (not while chasing): Manhattan ≤ 1 from the player, 5200 ms cooldown | 6554–6569 |
| ghost clip priority | strike > sprint > spook > taunt | 6757–6766 |
| s41 mapping today | strike → `power`, spook → `power`, taunt → idle (fallback) | 7033–7036 |
| bust | the warden's `lunge` stage lasts `HUNTER_STEP_MS` 62, then `caught` (no end, the round is over). The thief has no caught clip. | 3897, 4664, 6304–6314 |

**Occlusion (derived from the rows above, the fact that shapes §4 and §5).** Thief ±18 game px at the stubs; cyan ±15.5 (±14.4 at
contact, sx 0.92). The striker covers the thief completely for 180 ms. It then leaves at 3.6 c/s. The two only separate after about
1.5 tiles sideways or 2 tiles vertically, so the thief is partly covered until **≈ 320–740 ms** after contact (sooner when the thief
runs the other way). The white flash (0–120 ms) always lands under the striker. The warden covers the thief from its impact on.

**Frame clocks:** thief clips 24 fps (41.7 ms); thief walk 16 wf per 556 ms (34.7 ms per wf); cyan 30 fps (33.3 ms); proof output 60 fps.
**Cells:** thief 128 × 124 sheet px, root (64, 120) = **49.1 game px** of headroom above the ground. Cyan 128 × 140, root (64, 138) = **56.45 game px**.

---

## 1.1 · HARD ROWS FOR EVERY NEW CELL (X-rows; each action in §2–§7 adds its own)

| # | row | bound |
|---|---|---|
| X1 | tears: holes at α ≥ 128 | ≤ 0.5 game px² |
| X2 | islands | §9 G5-1 |
| X3 | cut edges | §9 G5-3 (R9 + R11) |
| X4 | ground. Thief: lowest α ≥ 64 row on the RAW json ≤ 0.40 game px below the ground line, lift written into that pose's own `p_` keys (v4 §1.5 b). Cyan: the hem stays the lowest edge (v2 §4.3) and never goes more than 0.40 px below the ground line. | as stated |
| X5 | cell clip on the SHEET cells re-read from disk (BAKE-LOG B4) | 0 px. A pose that needs more room is reported. It is never clipped, and the cell never grows without a ruling. |
| X6 | containment. Thief: 0 px of visor glow outside its visor clip at α ≥ 64, in every head (front, front 3/4, profile). Cyan: pupil off white 0, eye off dome 0, mouth outside dome 0 at α ≥ 64. | 0 |
| X7 | no far arm: no `S_stub-R` slot, key or pixel in any side cell (user decision 2) | 0 |
| X8 | side hood tip: v4 B1 (P ≤ 5.0 px), B2 (≤ 10 px²), B4, B5. Every tip key ≤ +5° vs setup (plateotty P1 envelope). | as v4 |
| X9 | no `hood-34-notip` / `visor-34` in any SIDE cell of these clips (v4 §1.3; the side 3/4 head stays the look-ahead's) | 0 |
| X10 | A7 in the W3 wording (§9 G5-4) on every side frame with an exposed near stub | as §9 |
| X11 | no vibration: every repeated oscillation (shake, hop, bounce, flicker) has a period ≥ 334 ms. At most ONE visor or lid dip (close then reopen) in any 334 ms window, and no repeated flicker. | as stated |
| X12 | no talking: cyan M1–M5 as amended in v4 §2.2, by script on every new cyan timeline. The thief has no mouth part; its visor glow changes only by `v` and `h`. | 0 violations |
| X13 | RG-C5: one cell sequence per view and record. The record choice reads ONLY view/facing, standing vs walking, the break index parity and the T4 entry frame. A script grep of the selector finds no stake, win, tik size, streak, balance or ghost id. Every trigger plays the same cells. | 0 hits |
| X14 | input: any thief input during a new clip changes the cell ON the input frame | 100 % |
| X15 | hand-offs: ≤ 1.0 px outline (1×) against the pose on the other side of each boundary, except the CUTs listed per action | as stated |
| X16 | rest unchanged: setup pose, thief 55 board px, cyan Z1 45.00 ± 0.09 px | as v4 |
| X17 | engine switch-offs (E7): no engine squash, lean, bob, breath, lift, hit squash or rotation on any of these cells | 0 |
| X18 | existing records untouched: `move`, idle, LA, start, stop, turn and the float cells are byte-identical to the r3c bake (the new records are siblings) | md5 equal |

---

## 2 · THIEF · IDLE-BREAK A "double-peek" (`idle_break_a`)

**Read (personality):** "anyone watching?" The pickpocket who thinks nobody has noticed yet. It peeks back right, then makes the big
reach left. Then it gives a smug little squint (nobody saw) and swings back onto its hip.

**Trigger + budget.** Parked (standing) only. The engine window is `CLIP_MS` 1250 = **30 f @24 = 1250 ms**, one-shot.
- A break starts on the **first idle seam** (idle f0) at or after its timer T_k = 2600 + 4800·k ms of parked time (v1 Part D item 4).
  Example: stop at 0 → the idle starts at 375 → the first break starts at 2625, 25 ms after the timer.
- Break k plays **A for even k, B for odd k** (a pure function of parked time). The **back view always plays A** (§3).
- The idle clock resets at the break end, so the next idle f0 follows f29 (adds to E2-1).

**Facings:** front, side (L; R = flip), back. **Entry:** idle f0 = I1, matched. **Exit:** idle f0 of the same view, matched.

**Keys.** The v1 A2.2 tables stand, as implemented in `proof-r3c/tools/anim.py` `breakA` (with the v2 akimbo stub-R ∓20 carried).
v5 changes only these rows:

| key · frame | front | side (fwd frame) | back |
|---|---|---|---|
| A2a f6 → hold f12 (peek right) | **head = the `look_f_r` attachment set** (F_hood, F_visor, F_visor-clip) on f5–f12 · hood t +1.0,0 · r −6 → −7 · visor **v +0.5,+0.3 · h 0.8** (the 3/4 visor carries the look) | v1 values; **no S_stub-R row** (slot absent, R1) | v1 values |
| cross f13–f15 | **plain front head** (the head turns through the centre for 125 ms) | v1 | v1 |
| A2b f17 → hold f23 (peek left) | **head = the `look_f_l` set** on f16–f23 · hood t −1.0,0 · r +6 → +7 · visor **v −0.5,+0.3 · h 0.8 → smirk h 0.45** (ease-in f18 → f20, held to f23) | v1 values (hood-tip rf −3 trails; stays ≤ +5) | v1 values |
| A3 f26 (catch) | plain head from f24 · visor v +2.5,0 · h 0.9 (v1) | v1 | v1 |

**Timing** (v1 B1, unchanged apart from the swaps):

| frames | ms | segment | ease · swaps |
|---|---|---|---|
| f0 → f2 | 0–83 | I1 → A1 gather | anticipation-frames |
| f2 → f6 | 83–250 | → A2a | ease-out · F head `stepped` to `look_f_r` at f4.5 |
| f6 → f12 | 250–500 | A2a moving hold | linear |
| f12 → f17 | 500–708 | cross → A2b (body crosses at f14) | ease-in-out · F plain head `stepped` at f12.5, `look_f_l` at f15.5 |
| f17 → f23 | 708–958 | A2b hold + smirk | linear (smirk ease-in f18 → f20) |
| f23 → f26 | 958–1083 | → A3 catch | ease-in · F plain head `stepped` at f23.5 |
| f26 → f30 | 1083–1250 | A3 → I1 | ease-out |

Trails as `anim.py`: hood-tip 2 f, cloak hems 3 f, stub-L 1 f.

**Silhouette targets (1×):** hood top 3.8 px off the axis on each side (Δ 7.7 px between the peeks, v1 check ×0.818). The catch
swings back 6.5 px. Front: a real head turn R → centre → L.

| # | row | bound | class |
|---|---|---|---|
| A-1 | f0 vs idle f0 of the view | byte-identical | HARD |
| A-2 | f29 vs idle f0 (1× outline) | ≤ 0.5 px | HARD |
| A-3 | front head attachments: `look_f_r` on f5–f12, plain on f13–f15, `look_f_l` on f16–f23, plain on f24–f29 (script on the attachment keys) | exact | HARD |
| A-4 | smirk: one visor dip (0.8 → 0.45 → 0.9 → 1.0) | X11 | HARD |
| A-5 | the peeks read on both sides: hood-top Δ A2a ↔ A2b | ≥ 4 px | TARGET |
| A-6 | smirk eye height at 1× vs the A2b eye | ≤ 0.6 × | TARGET |
| A-7 | input during A → start S1 on the input frame, (a) swap (T3; the hood pops ≤ 5 px, "caught looking") | X14 | HARD |

---

## 3 · THIEF · IDLE-BREAK B "hide in the hood" (`idle_break_b`) + T4 start (`move_in_from_b`)

**Read:** "anyone watching?", the sneaky version. The thief tugs its hood down over its eyes. The eyes sink and slide sideways under
the brim, and the hood springs back when it lets go.

**Trigger + budget:** as §2 (odd break index), 30 f @24 = 1250 ms, one-shot.
**Facings:** **front and side only.** From the back there is no face to hide, so the gag cannot read; the back view plays A for every
break. **Entry/exit:** idle f0, matched.

**Keys.** v1 B1 (reach) and B3 (release) plus v2 §3.4 B2 "hide in the hood" stand, as implemented in `anim.py` `breakB`
(B2 → B2b moving hold, the squint on f17–f18). v5 changes:

| item | front | side |
|---|---|---|
| draw order | F_stub-L above F_cloak-L on f4–f25 (`stepped` at f3.5 and f25.5) | S_stub-L above S_hood on f4–f25 (v2 M5), same frames |
| B2 contact | the stub-L tip stays ON the brim (a hand on the hood, not a wave) | same, at the brim under the profile eye |
| far arm | — | no S_stub-R row (R1) |

**Timing:** v1 B1 unchanged: f0 → f7 reach (ease-out) · f7 → f12 tug (ease-in) · f12 → f22 peek hold 417 ms (visor slides +1.0 → +2.0;
the squint h 0.55 → 0.35 → 0.55 on f17–f18, `stepped`) · f22 → f26 release (ease-out, hood +0.8 overshoot) · f26 → f30 settle.
Trails: cloak-L-hem 2 f, hood-tip 3 f.

**Silhouette targets (1×):** the stub tip 4.7 px above the shoulder line (B1). The hood top drops 1.6 px (B2) and springs 2.3 px (B3).
The eyes sit 2.0 px lower and 45 % narrower under the brim.

**T4 · input during B (v3: (c) DECIDED).** New record `move_in_from_b`, front and side, 13 cells @60 like `move_in`:
- body, hood and visor cells equal `move_in` exactly (the response bones cut on the input frame);
- the soft bones (stub-L, hood-tip, both cloaks, both hems) start from B2 and mix into the start with weights **0.5 / 0.8 / 1.0** on
  start frames n 0 / 1 / 2 @24 (the v2 `soft_mix`). The draw order returns to normal at n 2 (`stepped`).
- It is used when the input lands on B frames 5–25 (stub raised). On B f0–f4 and f26–f29 the plain `move_in` plays, (a).

| # | row | bound | class |
|---|---|---|---|
| B-1 | f0 / f29 vs idle f0 | as A-1 / A-2 | HARD |
| B-2 | draw-order keys at exactly f3.5 and f25.5 | exact | HARD |
| B-3 | B2 contact: the stub-L tip overlaps the hood outline on f12–f22 | ≥ 1.0 px | TARGET |
| B-4 | the raised stub root at r +112 / +120 (the plates-v2 residual 2 case) under §9 G5-3 | 0 defects | HARD |
| B-5 | visor: the tug close (f7–f12) with its reopen (f22–f26), plus exactly one squint dip (f17–f18); no other visor change in the hold. The squint is the only complete dip in any 334 ms window. | X11 | HARD |
| B-6 | T4: `move_in_from_b` cell k equals `move_in` cell k on body, hood and visor, every k; its first cell is on the input frame | exact | HARD |
| B-7 | the back view never shows B | 0 cells | HARD |

---

## 4 · THIEF · HIT "wince-and-shake-off" (`hit` + `move_hit`)

**Read:** "ow, hey!" Both hands fly to the hood and it turtles down into its collar. Then it shakes the blow off and goes straight back
to its side-eye, as if nothing happened. It never looks smug and never widens its eyes.

**Trigger + budget.** `play.hitAtMs` (tik contact). Engine window `CLIP_MS` **1250 ms**. The hit outranks every other thief state,
and the thief keeps full control.

**Design constraints (from §1):**
1. The striker covers the thief for the first 180 ms and overlaps it until ≈ 320–740 ms. So the early recoil must read from what
   sticks out (both stubs at the hood sides, the cloak flare, the hem band). The clearly visible beat is the shake-off (417–1125 ms).
2. One clip serves all four ghosts (RG-C5), whose bible contacts land at 30 / 67 / 90 / 110 ms. **The recoil extreme lands at 125 ms**,
   after every one of them.
3. There is no runtime skeleton, so "the step never stops" (bible) needs a walk-indexed record (Jev 0.80). It cannot be a time track.

### 4.1 Two carriers, chosen by locomotion (never by money)

| thief state at the hit frame | record | view | exit |
|---|---|---|---|
| standing (idle, idle-break, stop clip, or no displacement) | `hit`, 30 f @24 = 1250 ms, time from `hitAtMs` | **FRONT, snapped on the hit frame** from any facing (the celebrate precedent, v3 T8; Jev 0.85). The snap happens under the striker. | f29 → idle **F** f0, idle clock reset, post-hit facing **D** |
| walking (walk, LA, start, turn) | `move_hit`, 16 wf, the same walk index as `move` | the travel view (F / S / B; side R = flip) | at the **first frame with t − hitAt ≥ 972 ms and wf ∈ {0, 8}** → `move` at that wf. Contacts come every 278 ms, so this always falls inside [972, 1250). |

Switches during the hit (both are input frames, so the cell changes on that frame, X14):
- **input while standing:** `move_hit` at wf 0 (the walk phase resets at the input). If t ≥ 972 ms, wf 0 is already an exit frame, so the ordinary start plays.
- **release while walking:** `hit` (front) at the same n.
- **turn while walking:** `move_hit` in the new view from wf 0 at the corner. The view swap hides the change.
- No LA, start, stop or turn overlay is drawn while a hit carrier shows. After the exit, the ordinary s49 rules apply. The engine's hit
  flag only keeps taunts and spooks suppressed until 1250 ms.

### 4.2 `hit` · standing, FRONT (absolute, board px, v1 front conventions)

| part | **H0 f0** flinch (CUT) | **H1 f3** recoil (hold → f10) | **H2 f12** shake 1 ← | **H3 f16** shake 1 → | **H4 f21** shake 2 ← | **H5 f25** side-eye | f30 |
|---|---|---|---|---|---|---|---|
| body | s 1.03,0.97 | **s 1.07,0.93** (→ 1.06,0.94 at f10) | s 0.99,1.01 | s 1,1 · r −0.5 | t −0.5,0 · r −0.6 | t −1.0,−0.3 · r −1.0 · s 1.01,0.985 | I1 |
| hood | t 0,−0.8 | **t 0,−1.5** · r +3 (→ t 0,−1.3) | t 0,−0.8 · **r +8** | t 0,−0.4 · **r −8** | t 0,−0.2 · r +5 | r −4.5 | I1 (r −3.8) |
| hood-tip | the hood's rotation delayed 2 f (83 ms) × 0.75, plus +4 on H1 (the duck flicks it up) | | | | | | I1 |
| visor | **h 0.40** · v 0,−0.5 (`stepped` on f0) | **h 0.30** · v −0.5,−1.2 | h 0.50 · v −1.5,−0.6 | h 0.65 · v +1.0,−0.3 | h 0.80 · v −0.8,0 | h 0.90 · v +2.5,0 | I1 (h 1.0) |
| cloak-R / hem | r −2 / −1 | t 0,−0.5 · r −5 / −4 (own f5) | r −1 / +1 | r −2 / −3 | r −1 / −1.5 | t 0,−1.0 · r −1.0 / −1.8 | I1 |
| cloak-L / hem | r +2 / +1 | r +5 / +4 (own f5) | r +2 / −1 | r +1 / +3 | r +1.5 / +1.5 | r +1.0 / · | I1 |
| stub-R | r −60 | **r −115 · t +1,+3** (→ −118) | r −70 | r −28 (hand back on the hip, past it) | r −22 | r −20 | I1 |
| stub-L | r +60 | **r +115 · t −1,+3** (→ +118) | r +70 | r +10 | r +4 | r +2.5 | I1 |
| draw order | stubs above both cloaks from f0 (`stepped` with the cut) | | | back below the cloaks at f15.5 (`stepped`) | | | |

**Timing:** f0 CUT (view snap + visor slit `stepped`) · f0 → f3 ease-out · f3 → f10 moving hold 292 ms (linear) · f10 → f12, f12 → f16,
f16 → f21, f21 → f25 ease-in-out (shake extremes 375 ms apart = 2.7 Hz) · f25 → f30 ease-out to I1. Stubs trail the body by 1 f from f10.

**Silhouette targets (1×):** H0 top −2.0 px. **H1 top −4.3 px (the duck, ≈ 10 %)**, with the stub tips at ±20 game px, about 5 px
outside cyan's ±14.4 contact outline. H2/H3 hood top ±3.3 px (6.6 p-p). H5 visor +2.0 px (the idle side-eye). Volume: every body key
has sx·sy within 1.000 ± 0.01 (proportion law).

### 4.3 `move_hit` · walking (a delta on `move` at the same wf, per view)

e(wf) = sin(π · (wf mod 8) / 8): 0 at the contacts wf 0 and 8, 1 at the passings wf 4 and 12. s = +1 on wf 0–7, −1 on wf 8–15.

| part | front | side (fwd frame) | back |
|---|---|---|---|
| hood | r += **+7·s·e** · t y += −1.5·e | rf += **−6·s·e** (a head toss) · t y += −1.2·e | r += −7·s·e · t y += −1.5·e |
| hood-tip | the hood delta delayed 2 wf × 0.7 | same, and the total stays ≤ +5° vs setup (X8) | same |
| visor | **h 0.35 · v += 0,−0.6, constant** | **h 0.40 · v += 0,−0.3, constant** | — |
| body | s ×= (1 + 0.03·e, 1 − 0.03·e) about the base | same | same |
| cloaks, hems, stubs, drape, lift | **= `move`** (the step is untouched) | = `move` | = `move` |

The head shake rides the stride: one shake per 556 ms cycle (1.8 Hz). At wf 0 and 8, `move_hit` equals `move` on every channel except
the visor. The exit swap is therefore matched, and the only change is the visor opening, a `stepped` visor snap (allowed, v1 §0).
**Silhouette targets (1×):** the hood top swings ±2.9 px at each passing and ducks 1.2 px.

| # | row | bound | class |
|---|---|---|---|
| H-1 | standing: the hit-frame cell is H0 FRONT whatever the facing; post-hit facing D | exact | HARD |
| H-2 | standing: f29 → idle F f0 | ≤ 0.5 px | HARD |
| H-3 | recoil extreme on f3 = 125 ms (after every bible ghost contact) | exact | HARD |
| H-4 | on the composed lane (engine draw order), at cyan f2–f5, at least one thief stub tip shows outside cyan's silhouette | ≥ 2 px | TARGET |
| H-5 | the duck reads and the hit is never the celebrate: H1 hood top below rest by ≥ 3.5 px (4.3 designed); H1 vs celebrate K0 IoU (α ≥ 128) | ≥ 3.5 px · ≤ 0.85 | TARGET · DIAG |
| H-6 | `move_hit` wf k equals `move` wf k on body translate and rotation, both cloaks, both hems, both stubs, every k (script); and on EVERY channel except the visor at k = 0 and 8 | exact | HARD |
| H-7 | walking exit on the first frame with t − hitAt ≥ 972 ms and wf ∈ {0, 8}; no `move_hit` cell at t ≥ 1250 ms | exact | HARD |
| H-8 | no LA, start, stop or turn overlay while a hit carrier shows | 0 cells | HARD |
| H-9 | switches (4.1) change the cell on the input frame | X14 | HARD |
| H-10 | visor: standing = one dip (0.40 → 0.30 → 1.0, monotonic reopen); walking = constant | X11 | HARD |
| H-11 | shake extremes f12, f16, f21, f25 (periods 375 ms) | ≥ 334 ms | HARD |
| H-12 | the raised stub roots at r ±115 under §9 G5-3 | 0 defects | HARD |

**Flash note (for codotty and the user, not a key):** the white-hot hit copy (`PLAYER_HOT_CLIPS`) lands under the striker for its
whole 120 ms, except slivers ≤ 3 px. For s49 the hot cells are optional.

---

## 5 · THIEF · CAUGHT "busted" (`caught`, OPTIONAL: needs the user's draw-order call)

**Read:** caught red-handed. It freezes tall with both hands up, narrows its eyes (surprise is not its register), then sinks under
the warden's press. No struggle. It is the one moment the pickpocket cannot pretend nobody noticed.

**Trigger + budget.** The warden's `lunge` stage start (the beat, real Buster only). The engine has no thief stamp today, so it needs a
presentation stamp `play.caughtAtMs` (E-11). **Fairness:** nothing may play before the beat; fake and real are identical up to it.
The lunge stage is 62 ms, then `caught` has no end. Record **12 f @24 = 500 ms, FRONT** (a round-over event, snapped like the
celebrate). The last cell is held until the round resets. **Exit:** idle F f0, facing D, clock reset.

**Visibility problem:** the warden is drawn after the thief on the same cell (§1), so from its impact (62–150 ms) on it covers the
thief. The clip only reads through what sticks out. **Build it only if the user wants it after seeing proof lane PR-5.** Otherwise the
bust stays the warden's picture, as today.

| part | **C0 f0** freeze (CUT, snap front) | **C1 f2** press (83 ms, the warden's impact) | hold f2 → f11 (sinking) |
|---|---|---|---|
| body | s 0.96,1.04 (stiffens tall) | s 1.09,0.92 | → s 1.10,0.91 |
| hood | t 0,+1.0 | t 0,−2.0 | → t 0,−2.4 |
| hood-tip | r −4 | r +5 | r +3 |
| visor | h 0.60 · v 0,+0.5 (`stepped`) | h 0.35 · v 0,−1.0 | → h 0.30 |
| cloaks / hems | r ∓1 / · | cloak-R t 0,−0.5 · r −5, cloak-L r +5 / hems ∓4 (own f4) | same |
| stubs | **stub-R r −150 · t +1,+3 · stub-L r +150 · t −1,+3** (hands up); above the cloaks from f0 | r ∓145 | → r ∓142 (they sag) |

Timing: f0 `stepped` · f0 → f2 ease-in (the press lands) · f2 → f11 linear moving hold. Silhouette (1×): C0 top +2.6 px, hand tips
beside the hood at y ≈ 25 px and x ±16 px. C1 top −5.1 px.

| # | row | bound | class |
|---|---|---|---|
| C-1 | no caught cell before the first frame of the lunge stage | 0 | HARD |
| C-2 | one clip for every bust and every stake (RG-C5) | X13 | HARD |
| C-3 | last cell held until the round reset, then idle F f0 | exact | HARD |
| C-4 | in lane PR-5 (live warden sheets, engine draw order), during the caught hold at 1× the hand tips show outside the warden outline | ≥ 2 px on ≥ 1 side | TARGET (if it misses, drop the clip) |
| C-5 | stub roots at r ±150 under §9 G5-3 | 0 defects | HARD |

---

## 6 · CYAN · STRIKE "pounce" (`strike`)

**Read:** a puppy pouncing on the ball, "tag!". The eyes go up and it springs, then slams down onto the thief with an "o". It hops off
and floats away looking where it is going. No grin: no ghost may look as if it laughs at a tik.

**Trigger + budget.** `g.strikeAtMs` (gameplay contact). The ghost stands on the thief for `TIK_STRIKE_MS` **180** and the clip runs
`GHOST_STRIKE_CLIP_MS` **500**. Record **15 f @30 = 500 ms**, one-shot, `onceFrameAt` from `strikeAtMs`. **Visual contact on f2 =
67 ms ≤ 180** (bible 60 on the 30 fps grid; the cast order white 30 < cyan 67 < pink 90 < violet 110 holds).
**Views:** f0–f4 FRONT only (`dir` is null → the D skin). From the departure (first update ≥ 180 ms, inside f5) the view is the travel
view: front, side (L = flip) or back. The S and B records carry f0–f4 as copies of their own f5: never reachable, kept only for index
alignment.
**Exit:** the float in the travel view at the phase it has reached at 500 ms. The float origin is the departure (E2-4, a move edge):
(500 − 180) ms × 3.6 c/s = 1.152 squares = **phase 0.768 → float cell ff 9**.

| key | f (ms) | body | hover | face | lid | tilt | p | ps | eye | wave_s | hem-6 | mouth |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **K0** gather (CUT from the sprint) | f0 (0) | 1.08,0.92 | 0 | 0,+0.5 | 0 | +6 | 0,+0.9 (up) | 1.10 | 1.08 | 1,1 | 0,+0.8 | smile |
| **K1** leap | f1 (33) | 0.94,1.07 | **+5.0** | 0,+0.6 | 0 | +6 | 0,−0.5 (eyes lead down) | 1.10 | 1.06 | 1,1 | 0,−1.2 | smile |
| **K2 SLAM = contact** | f2 (67) | **0.92,1.10** | +3.5 | 0,0 | 0 | +4 | 0,−1.0 (on the thief) | 1.15 | 1.08 | 0.94,1 | **0,−2.0** (the wedge tip) | **o** (`stepped` at f1.5) |
| K2h end of the contact hold | f5 (167) | 0.95,1.06 | +3.0 | 0,+0.4 | 0 | +4 | 0,−0.9 · S 0.4,−0.8 | 1.10 | 1.06 | 0.97,1 | 0,−1.2 | smile (`stepped` at f4.5) |
| **K3** hop-off apex | f7 (233) | 0.95,1.06 | +4.5 | F 0,+1.2 · S +0.8,+1.2 | 0.05 | +5 | travel 0.9 | 1.10 | 1.04 | 1,1 | F 0,−1.2 · S −1.5,0 · B 0,−1.2 | smile |
| **K4** land = the float | f10 (333) | float at ff 4.4 | float | float | 0.08 | +3 | travel 0.8 | 1.08 | float | 1,1 | float | smile |
| tail | f10–f14 | hover, body, face y, hem-6 and lean = `cyan_float(12·(t − 180)/416.7)` at each cell's start time; lid, tilt, p, ps, eye ease to the float's values by f14 | | | | | | | | | | smile |

S view from f5 adds the float lean rf +4. The back view has no face.
**Timing:** f0 `stepped` CUT · f0 → f1 ease-out · f1 → f2 ease-in (the drop accelerates) · f2 → f5 linear moving hold · the view swap
at the departure (same n, T12 style) · f5 → f7 ease-out · f7 → f10 ease-in · f10 → f14 the float's own eases. Hem chain 20 ms per band.
**Silhouette targets (1×):** K0 height 41.4 px (−3.6). K1 top 53.2 px. **K2: 49.5 px tall (+10 %), 8 % narrower, the hem 1.5 px above
the thief's ground: a downward wedge onto the thief.** K3 top 52.2 px.

| # | row | bound | class |
|---|---|---|---|
| S-1 | contact (K2) on f2 = 67 ms | ≤ `TIK_STRIKE_MS` 180 | HARD |
| S-2 | f0–f4 only in the front record; S/B f0–f4 = copies of their f5 | exact | HARD |
| S-3 | f14 vs the float cell shown at 500 ms (ff 9), departure on the first update ≥ 180 ms | ≤ 1.0 px outline | HARD |
| S-4 | mouth: smile f0–f1 · o f2–f4 (100 ms) · smile f5–f14 (333 ms, then the float's smile); never a grin; mouth scale 1,1 | M1–M5 | HARD |
| S-5 | top in every cell ≤ 55.4 px (cell 56.45 − 1 sheet row); the hem is the lowest edge | X5, X4 | HARD |
| S-6 | from f5, the pupils never point backward in S (cyan never looks back) | 0 cells | HARD |
| S-7 | the vertical placement is the json's hover. The s41 strike lift (0.30 cells) and the engine squash are not added (E7). | 0 | HARD |
| S-8 | the pounce reads at 1× in lane PR-2 (gather, slam, hop-off) | judged | TARGET |

---

## 7 · CYAN · SPOOK "pop-up delight" (`spook`)

**Read:** "whoa, cool!" A near miss makes cyan pop up tall with big shining eyes, the perk-up at full size while it travels. It gives
one grinning bounce and lands straight back into its spring. It is delight (wide eyes, big pupils), not the taunt's cheeky squint and
not violet's frozen startle.

**Trigger + budget.** `g.spookAtMs`, set when the ghost steps onto a square within 1 of the thief (5200 ms cooldown). Engine window
`GHOST_SPOOK_MS` **1000**. Record **29 f @30 = 967 ms**, one-shot, `onceFrameAt` from `spookAtMs`. The ghost keeps travelling (D7).
- **Exit:** f28 = the float's F1 low. After the record ends, the engine sets the float phase to **1/3** (origin := s − 0.5 squares), so
  the float picks up exactly at F1 and rises out of the landing. At today's speed the new origin is 0.02 squares off an integer, so the
  T11 turn-phase variants still pick the same nearest entry.
- **Suppression (V5-7):** while the thief's hit window runs (1250 ms from `play.hitAtMs`), no spook cell is drawn; the float continues.
  Without it, the striker's own first step away (≈ 458 ms after contact, Manhattan 1) would grin beside the thief it just hit.
- **Views:** front, side (L = flip), back. A junction during the spook swaps the view at the same n, with no turn clip (T12).
- **No aim flip.** The front gaze goes up at "you" (cyan's idle gaze), the side gaze forward-up, and the back has no face. So every
  spook plays the same cells per view, and no flipped light pops at the hand-off.

| key | f (ms) | body | hover | face | lid | tilt | p | ps | eye | wave_s | hem-6 | mouth |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **N0** notice (CUT) | f0 (0) | 1.05,0.95 | −0.5 | F 0,+0.5 · S +0.6,+0.5 | **0** (`stepped`) | +6 | F 0,+0.6 · S 0.6,+0.6 (`stepped`) | **1.20** | 1.10 | 1,1 | 0,+0.6 | smile |
| **N1 POP** | f4 (133) | **0.90,1.12** | **+3.0** | F 0,**+3.0** · S +0.6,+3.0 (overshoot +3.4 at f5) | 0 | +8 | as N0 | 1.20 | 1.10 | 1.08,1 | 0,−1.5 (own f7) | **o** f3–f5 (`stepped` at f2.5) |
| N1h end of the pop hold | f9 (300) | 0.91,1.11 | +3.3 | y +3.2 | 0 | +8 | as N0 | 1.20 | 1.10 | 1.06,1 | 0,−1.0 | **grin s 1.10 held** from f6 (`stepped` at f5.5 with the swap) |
| **N2** land 1 | f13 (433) | 1.07,0.93 | −0.5 | y +1.8 | 0.05 | +6 | as N0 | 1.15 | 1.06 | 1.04,1 | 0,+0.6 | grin |
| **N3** bounce apex | f20 (667) | 0.95,1.06 | +2.0 | y +1.2 | 0 | +6 | as N0 | 1.15 | 1.08 | 1,1 | 0,−1.2 (own f24) | grin |
| **N4 = float F1** | f28 (933) | **`cyan_float(4)` of that view exactly** (hover −0.75, body 1.05,0.95, face y +1.8 / S x +0.8, lid 0.08, tilt +2, p travel 0.6, ps 1.05, eye 1.03,0.95, S lean +4, float hem) | | | | | | | | | | **smile** from f25 (`stepped` at f24.5; grin scale off with the swap) |

**Timing:** f0 `stepped` CUT · f0 → f4 ease-out (overshoot on the face) · f4 → f9 moving hold **167 ms** · f9 → f13 ease-in · f13 → f20
ease-out · f20 → f28 ease-in; the pupils ease from up/forward to the travel lead over f24 → f28 · f28 held to 967 ms.
Land to land (f13 → f28) is 500 ms and apex to apex (f4 → f20) is 533 ms, both under 3 Hz. The bible's "two grinning bounces" become
land 1 plus land 2, which is also the float's own landing.
**Silhouette targets (1×):** N0 top −2.75 px. **N1: 50.4 px tall (+12 %), top 53.4 px, the tallest cyan pose**; face +3 px; the hem
flares. N2 top −3.7 px. N3 top +4.7 px.

| # | row | bound | class |
|---|---|---|---|
| P-1 | pop apex on f4 (133 ms), hold f4–f9 | ≥ 150 ms | HARD |
| P-2 | f28 vs `cyan_float(4)` of the same view; float phase = 1/3 on the first frame after the record | ≤ 0.5 px · exact | HARD |
| P-3 | bounce periods (land to land, apex to apex) | ≥ 334 ms | HARD |
| P-4 | mouth: smile · o f3–f5 · grin s 1.10 held f6–f24 (633 ms) · smile f25 on | M1–M5 (M2 as amended) | HARD |
| P-5 | no spook cell drawn during the thief's hit window (script + lane PR-4b) | 0 cells | HARD |
| P-6 | the same cells for every spook in a view; no runtime flip | X13 | HARD |
| P-7 | top ≤ 55.4 px; stretch ≤ 12 % (15 % is violet's alone); eye off dome 0 at face +3.4 / eye 1.10. Declared fallback (v1 F-9): cap the face at +2.5 and add hover +0.5. Side face x ≤ +0.65 (the R5-solved value). | X5, X6 | HARD |
| P-8 | junction during the spook: view swap at the same n, no turn clip | exact | HARD |

---

## 8 · PLATES, ART AND FAL COST

**No new art is needed. fal estimate: $0.** Every action uses plates already in the r3c export (md5-matched 2026-09-26):

| action | plates used (export path ← source pack) |
|---|---|
| break A | F: body ← v2 C-sunlit-form · cloak-L/R, hood ← v4b · stub-L ← **v4c** · stub-R ← v2 C · visor ← v2 C · **hood-34, hood-34-left, visor-34, visor-34-left ← v3** (+ clip polygons `visor-clip-34`, `-34-left`). S: body, hood ← v2 C (right) · hood-notip, hood-tip, visor ← **v4** · cloak-L/R, stub-L ← v4b. B: body, hood, stubs ← v2 C · cloak ← v4b. |
| break B | the F and S sets of break A without the 3/4 heads |
| hit, caught | the F set without the 3/4 heads; `move_hit` also S and B, as the walk |
| strike, spook | cyan: eyes, lids, pupils, skirt ← v2 · mouth-o, mouth-smile (+ side) ← v3 · mouth-grin (+ side) ← **v4b** · body, bottom-wave, highlight ← the S46 rig |

**Contingency only:** if the raised stub roots (B-4, H-12, C-5) fail §9 G5-3, plateotty paints the root edge procedurally at **$0**,
the same method as plates-v4c. Only if that fails too: ≤ 2 fal edits = **≤ $0.30**. The running total would be ≤ $1.20 of the $10 cap
($0.90 spent).

---

## 9 · GATE TEXT v5 (one wording for every later gate; folds R9, R11, R13 and gateotty's L1 floor)

**Instrument.** The RAW exported json, posed by stock spine-core with no bone written after `pose()`, at 12 hi-res px per game px.
Bake gates re-read the sheet cells from disk. The v4 L1 "0 new vs R2", the L2 "0 new vs R2" and the A7 "one contiguous run" texts
are withdrawn.

- **G5-1 · Islands (L1).** 0 detached components at α ≥ 64 in every frame of every cell. An α ≥ 128 island counts only if it is also
  separate at α ≥ 64, or if it covers ≥ 9 hi-res px (gateotty r3b ruling a).
- **G5-2 · Visible (R9, the COMP reading).** A texel is visible in a pose if texel α × slot α × the transmittance left by the slots
  above is ≥ 26/255. It is "hidden at rest and idle" if it is not visible in the rest pose AND in every idle frame of that view
  (thief 27, cyan 51). The TOP reading is withdrawn.
- **G5-3 · Cut edge (L2 = R9 + R11).** A straight run on the outline (the E2 instrument) is a **DEFECT only if both hold:**
  (a) its texels are hidden at rest and idle (G5-2), AND
  (b) it lacks the painted outline: its rim contrast (edge minus inside luma, median, silhouette-outline reading on the 12× render at
  k = 5 hi-res px, also reported at k = 6) is **more than 10 below** the median rim contrast of the rest of that plate's outline.
  An edge that is visible at rest or idle is painted outline and not a defect. gateotty measures the rim with its own instrument.
- **G5-4 · A7 detached arm (R13 = gateotty W3).** For every side frame with an exposed near stub. E = S_stub-L α ≥ 128 outside the
  figure without the stubs.
  (i) The MAIN crossing run is ≥ 3.0 game px in both R12 readings. The base is the largest 8-run of E pixels 4-adjacent to the figure;
  the neck is the paired band inside the figure, grown by 1 hi-res px.
  (ii) Any OTHER exposed piece (an 8-component of E without the main base) is sub-visible at game size (1× box-down peak < 26/255
  over 16 phases) AND joined to the main piece through visible S_stub-L pixels.
  (iii) Figure ∪ stub encloses no background hole at the stub larger than 0.5 game px².
  Must-fail controls that must FAIL: the q −1 turn-f3 sliver, the q −3 (r3b) turn f3, SYNTH-blob, SYNTH-thick.
- A1, A5, A6, A8–A10 and every other v4 HARD row keep their v4 text.

---

## 10 · ENGINE DELTAS FOR CODOTTY (presentation only, behind `?cast=s49`; spec, no code in this round)

- **E-11 thief.** Records `idle_break_a` (F/S/B), `idle_break_b` (F/S), `hit` (F), `move_hit` (F/S/B), `move_in_from_b` (F/S),
  `caught` (F, optional). The break schedule, parity and back-view rule (§2). The idle clock also resets at the end of a break and of a
  standing hit (E2-1). The hit carriers, switches and exit (§4.1), with a post-hit facing D memo. The caught stamp (§5). The hot copies
  are optional (§4 flash note).
- **E-12 cyan.** strike → `strike` and spook → `spook` via `onceFrameAt` from their stamps; the `power` mapping goes for s49. No engine
  lift or squash on these cells. The float origin sits at the post-strike departure (E2-4). The float phase is set to 1/3 when the spook
  record ends. No spook is drawn during the thief's hit window. A junction during a spook swaps the view at the same n.
- **E-13 priority.** Thief: caught > hit > celebrate > stop > turn > start > walk > idle-break > idle. Cyan: strike > sprint > spook >
  taunt > turn > stop > start > float > perk > scan > idle.
- **E8 closes** once these cells are baked. Until then, E8's option (keep the figure on its old set) stands.
- **Back-view dependency:** cyan's back float is a bake gap (G5). Bake the strike and spook back records in the same export round as
  that float, or not at all. Without them, a ghost that departs UP shows the front skin (the declared G5 view pop).

**Cells and decoded bytes (2× sheets):**

| figure | new records | cells | MiB | total after |
|---|---|---|---|---|
| thief | A 90 · B 60 · hit 30 · move_hit 48 · move_in_from_b 26 · caught 12 | **266** | **16.1** | 610 cells, 36.9 MiB |
| cyan | strike 45 (10 unreachable) · spook 87 | **132** | **9.0** | 337 cells, 23.0 MiB |

All but `move_hit` are one-shots, so they are candidates for the lazy one-shot path (E9 lever b). The S45 12 MiB/figure display budget
is measured only in game (G2). If the budget refuses, cut in this order: caught (−12) → back break A (−30; the back idle then never
breaks) → side break B (−30; the side plays A) → the 10 unreachable strike cells (if the loader takes an offset) → the back spook (−29;
the back view floats through it).

---

## 11 · PARKED DASH: WHAT CHANGES IF THE CHASE BECOMES A SMOOTH MOVEMENT

Designed against today's engine. **Unchanged by a new dash:** idle-break A/B, the thief hit (keyed to `hitAtMs`), caught, and the
spook (triggered at cell entry by the ordinary walker; the exit rule forces phase 1/3 whatever the speed).
**Numbers that would change:**

| number today | depends on | if the dash changes |
|---|---|---|
| contact on f2 (67 ms), gather f0–f1 | the arrival being a hard stop at 28 c/s | if the approach eases into contact, K0–K1 move into the last 67 ms of the approach and the slam lands on f0 |
| contact hold f2–f5, view swap inside f5 | `TIK_STRIKE_MS` 180 | the hold and the swap cell follow the new value |
| tail exit ff 9 (phase 0.768) | departure at 180 ms at 3.6 c/s | φ = frac(d / 1.5), with d = squares travelled from the departure to 500 ms; re-key f10–f14 to it |
| 15 cells | `GHOST_STRIKE_CLIP_MS` 500 | cells = 30 fps × the new span |
| the thief's visible shake-off window (≈ 320–740 ms onward) | the striker leaving at 3.6 c/s | a slower departure hides more of the hit; re-check H2–H5 so the shake-off still starts after the overlap drops below half |
| the sprint (the capped `move`) | today's chase | the bible's rocket-stretch sprint pose is not in this spec |

If any of these change, update `CAST-PERFORMANCE-BIBLE.md` before the violet/pink/white proofs (as PARKED notes).

---

## 12 · PROOF TO RENDER FOR THE USER (rigotty; $0; QUIET-BOX guard; 60 fps engine-exact; plate crop; contact shadow on)

Every lane at **1× and native 3×**, playback 0.25× / 0.5× / 1×, frame step. **LIVE** = the default game today (S38 thief clips; s41
cyan `power`). **S49-NOW** = what `?cast=s49` would show today (the idle fallback). **V5** = this spec. Marks: ▲ input · ✱ hit or
contact · ◆ hand-off frame.

| id | content | lanes | length |
|---|---|---|---|
| PR-1 | thief standing D: idle → A → idle → B → idle (breaks on seams, schedule compressed and labelled); then side A, side B, back A | LIVE \| V5 | ≈ 9 s |
| PR-2 | thief standing D, cyan sprints in, strikes, leaves; engine draw order (striker over thief) + a 3× "thief only" layer to judge the hidden recoil | LIVE \| S49-NOW \| V5 | 1.6 s |
| PR-3 | the same strike on a thief walking L (side), then walking D (front); ◆ on the walking exit | LIVE \| S49-NOW \| V5 | 2 × 1.6 s |
| PR-4 | (a) cyan passes a standing thief within 1 square (front and side); (b) the same pass during the thief's hit: suppressed | LIVE \| V5 | 2 × 1.2 s |
| PR-5 | caught, for the decision only: the live warden lunge + caught sheets over the V5 caught thief | LIVE \| V5 | 1.5 s |
| PR-6 | strips (V5, input frame = first changed frame printed): I-2 input in B hold ((c) `move_in_from_b`) · I-3 input in A peek · I-17 input during a standing hit · I-18 release during a walking hit · I-19 turn during a walking hit · I-20 junction during a spook · I-21 chase starts during a spook · I-22 hit during break B | V5 | ≤ 2 s each |
| face card | thief H1, H5, C1; cyan K2 (o), N1 (o), N3 (grin), at 1× and 3× | V5 | still |

**Judged on** (animotty + the user; numbers are diagnostics):
1. Do the breaks read "anyone watching?" at 1×? Does B read as a tug, not a wave?
2. Does the hit read although the striker covers the thief (hands up around cyan, shake-off after)? Is it never smug and never the celebrate?
3. Is cyan's pounce a "tag!", not a gloat?
4. Is the spook delight, not mockery?
5. Is there no pop at any exit?

---

## 13 · CONFLICTS FOUND AND HOW THIS SPEC RESOLVES THEM

| id | conflict | resolution |
|---|---|---|
| C-1 | Bible hit "the step never stops" vs baked cells (a time × walk grid is ≈ 1440 cells) | Standing: a time clip. Walking: a walk-indexed sibling of `move` with a stride-synced head shake that is zero at the contact cells, exiting at a contact cell inside the engine window. Jev 0.80. |
| C-2 | Bible recoil 0–420 ms vs the striker drawn over the thief (covered ≈ 320–740 ms) | The recoil reads through what sticks out (both stubs at the hood sides, ≈ 5 px outside cyan); the shake-off carries the visible beat. The white flash is hidden, so hot copies are optional. |
| C-3 | One thief hit clip (RG-C5) vs four ghost contacts at 30 / 67 / 90 / 110 ms | The recoil extreme lands at 125 ms, after all four. |
| C-4 | User answer 3 names taunts only, but a spook grin beside a thief just hit (incl. the striker's own first step away) reads as laughing at the tik | Spook drawing suppressed during the hit window too. Presentation only. Jev 0.86, needs-user 0.31. **The user can veto it.** |
| C-5 | "tag!" playfulness vs no gloating | The strike has an o accent then the calm smile, never a grin. |
| C-6 | Spook 1000 ms exits at an arbitrary float phase (≤ 2.5 px pop) | 967 ms record ending on F1; the float phase is set to 1/3 at the end; turn-phase quantisation is kept. |
| C-7 | Bible "two grinning bounces 300–1000" vs the 3 Hz law in 967 ms | The second landing is the hand-off into the float (land to land 500 ms). |
| C-8 | Standing hit in 3 views vs the face read and the cache | Front snap on the hit frame (v3 T8 precedent), post-hit facing D. Saves 60 cells. Jev 0.85. |
| C-9 | A stronger front peek vs v4 §1.3 (3/4 head only on LA frames) | That rule is side-only. The side stays profile (X9); the front uses its existing 3/4 heads (judge backlog 8's sly beat = the smirk). |
| C-10 | Break B in the back view: there is no face to hide | The back plays A for every break. |
| C-11 | Caught vs the warden drawn over the thief | Optional 12-cell front clip; built only if lane PR-5 shows the hands read. |
| C-12 | Engine break timer (2600 + 4800·k) vs a matched entry | The break starts on the first idle seam ≥ the timer; the idle clock resets at the break end. |
| C-13 | The s41 strike lift (0.30 cells) vs E7 (no engine lift on s49) | The json carries it (hover +3.5 at contact); the engine adds none. |
| C-14 | The cyan cell's 56.45 px headroom vs the pounce and the pop | Hover capped so the top stays ≤ 55.4 px; no cell growth. |
| C-15 | Front aim flip (taunt rule) vs a lighting pop at the float hand-off | The spook has no aim flip; the gaze goes up / forward-up. |
| C-16 | gateotty r3c backlog 2: A7 wording, R11 reading, L1 floor | §9. |

Nothing in the approved base changes: walk 556 ms with equal steps, grade C, cyan 45 px at rest, the (c) mixes, direct control, no
legs, the level drape with its start/stop follow-through, the far arm out of the side view, and RG-C5.

**Reduced motion (G6 / E10; decided in game by codotty + animotty).** What the cells allow: breaks off (the idle continues); spook off
(the float continues); hit and strike kept (they are feedback of a money event). Nothing here needs extra cells for that.
