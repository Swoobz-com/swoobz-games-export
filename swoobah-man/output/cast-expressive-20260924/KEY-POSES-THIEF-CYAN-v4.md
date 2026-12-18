# KEY POSES v4 · DELTA ON v3 · PROOF ROUND 3 · THIEF + CYAN (S47 track A, expressive cast)

Author: animotty (claude-opus-5-5), 2026-09-25. Spec only: nothing was rendered, rigged, generated or wired.
Binding input: `USER-DIRECTION-ROUND4-2026-09-25.md` (the GO for proof round 3). It overrides anything older.
Also binding where not overridden: `USER-DIRECTION-ROUND3-2026-09-24.md` and `USER-ANSWERS-2026-09-24.md`.
Evidence: `proof-r2-judge/JUDGEMENT.md` (§5 backlog, §6, §7), `proof-r2-verify/VERDICT.md` (E1, raw-json sink, LA lead, cyan scale),
`proof-r2/BUILD-LOG.txt`, `proof-r2/build/deviations.json`, `proof-r2/tools/anim_r2.py`, `proof-r2/tools/render_frames.mjs`, `plates-v3/PACK-LOG.md`.

**Jev design call** (jev-1.13.0, one request, three choices + one noul). Jev advises and the spec decides. I wrote the facts myself, so the
answers echo my reasoning and are not an independent check. The request and answer were not saved as files: this round may write only this spec.
- `cloak_fix`: **ERODE_FRONT_EDGE** 0.99 vs CLIP_ATTACHMENT 0.01 (confidence 0.98)
- `ground_source`: **DRAPE_SOURCE_FIX** 0.95 vs PER_POSE_LIFT_KEYS 0.05 (confidence 0.90)
- `step_two_arm`: **FAR_ARM_PEEK** 0.98 vs NEAR_ARM_ONLY 0.02 (confidence 0.95)
- `judgement_needed` (noul): 0.74. The far arm and the drape are taste calls, so the proof must show them to the user (§8). They are not locked in.

**How to read this file.** v1, v2 and v3 stay the base. v4 lists only what changes. Every table not repeated here stands as written, and so
do the v1 conventions (forward frame, tokens) and the Spine semantics (keys half a frame early; `stepped` for ≤ 1-frame beats and attachment swaps).

**Units used in every target below:**

| unit | value | source |
|---|---|---|
| 1 game px (1×, 22.5 px per tile) | = 1.2222 thief rig units = 11.02 thief plate px | rig note "rig units = board px, H 55"; plates at 9.018 plate px per rig unit (`plates-v3/thief/attachments.json`) |
| thief measuring instrument | the RAW exported json, posed by stock spine-core, rendered at 12 px per game px (gateotty's `render_r2v.mjs` or the rigotty renderer with no bone writes). Rows and columns are quantised to 1/12 px. | VERDICT instrument |
| "α ≥ 128" / "α ≥ 64" | the composite alpha threshold named per rule | — |
| "1× frame" | the box-downsampled game-size frame. Eye and mouth component counts are taken on it, as plateotty's `gates.json` does. | — |
| side forward frame | the side skin faces screen-left; "forward" = toward travel = −x in Spine; rf = Spine rotation (positive = counter-clockwise) | `anim.py to_ch_thief` |
| frame clocks | thief clips 24 fps; side walk distance-driven, 16 walk frames (wf) per 556 ms; cyan 30 fps; proof output 60 fps (k = output frame) | v3 |

**Target classes** (the user said "metrics are DIAGNOSTICS"; never add wobble to clear a line):
- **HARD**: a gateotty FAIL. Covers tears (holes ≤ 0.5 game px², NO detached island at α ≥ 64), ground, cell clip, eye/pupil/mouth
  containment, input frames, the LA rule, size at rest, M1–M5, equal steps, and the upper/overlap bounds that stop "a big tail" or "a detached arm".
- **TARGET**: the visibility goals the user set as starting points. Rigotty builds to them. Gateotty reports PASS or MISS with its own
  number. A MISS goes to the judge (animotty + the user) and is never cleared by adding motion.
- **DIAG**: reported only.

---

## 0 · CHANGE LOG

| id | change | source | where |
|---|---|---|---|
| D-1 | **Approved base frozen** (nothing below may change it): walk 556 ms, two EQUAL steps; grade C; cyan 45 px at rest; the (c) mixes at I-2 / I-8 / I-11 (weights 0.5 / 0.8 / 1.0, from the nearest walk bucket); direct control. §1.0 adds a HARD equal-step guard. | GO "KEEP" | §1.0 |
| D-2 | **Hood tip = a trailing mass in px.** Longer tip plate. Its painted axis is the held sweep (−20° in the hood frame). The side-walk keys become a ±5 flick around 0. v3's −24/−14 are withdrawn: they rotated a tip that was already at −20° down into the hood (hence 0.9 px). | GO 1 | §1.1 |
| D-3 | **Arm swing breaks the outline.** Near stub: −45° forward swing, a 2.8 px shoulder slide and a 1.15 length stretch on step 1. **Far stub (new slot, drawn behind the body)** peeks 1–2 px in front on step 2. v2 M6 ("no far stub in side") is reversed. Overlap bounds stop a detached look. | GO 1 | §1.2 |
| D-4 | **Profile eye ≥ 3 px** in the walk, facing travel. The 3/4 head appears ONLY on look-ahead frames. The profile eye has an upper size bound so the look-ahead stays special. | GO 2 | §1.3 |
| D-5 | **LA rule on output frames:** k_LA = max(k_want, k_turn − 8, k_free). The lead is 2–8 frames. The v3 "t_cell − 139 ms" (which rounded to 9 frames) is withdrawn. | GO 4 | §1.4 |
| D-6 | **The hood tip stays shown in LA-S-cam** (on a tipless `hood-34-notip`), so the tip does not pop at the LA swap. This reverses v3 §1.2 "hide S_hood-tip". | continuity | §1.4 |
| D-7 | **Ground lives in the json.** The side-walk cloak swings become a horizontal DRAPE, so hems never dig. Every other pose gets its solved body lift and cloak scale written into its own `p_` animation. The render post-pass is deleted and becomes an assert. The rule is α ≥ 64 ≤ 0.40 px, measured on the RAW json. | GO 3, VERDICT E-raw | §1.5 |
| D-8 | **Far-cloak island fix:** erode `S_cloak-R`'s hidden front edge by 1.0 game px in the chest band (a plate fix). Clean up the `S_cloak-L` stop-f4 speck. | VERDICT E1 | §1.6 |
| D-9 | **Cyan unit pinned once** from the measured front REST height (α ≥ 128). The ÷ 44.4 formula is withdrawn. Squash and stretch are kept, with a HARD "not normalised" test. | GO 4 | §2.1 |
| D-10 | **Perk grin at s 1.10, held** f15–f24 (333 ms). M2 is amended to allow a held grin scale that is stepped on and off with the swap. The calm smile is unchanged. | GO 5 | §2.2 |
| D-11 | Proof round 3: R2 \| R3 in one frame, at 1× and 3×. Plus three focused clips: cloak edge, stop, turn with LA. | GO DELIVER | §3 |
| D-12 | "Only in the real game" list for the next step. | GO THEN | §4 |

---

## 1 · THIEF

### 1.0 Equal-step guard (HARD, protects the approved base)
Side walk, wf k vs wf k + 8 (k = 0…7), RAW json, α ≥ 64:

| check | bound | class |
|---|---|---|
| top row (hood top incl. tip), difference | ≤ 0.25 game px | HARD |
| lowest row, difference | ≤ 0.25 game px (R2 had 0.75–0.92: the dig, fixed at source by §1.5) | HARD |
| body, hood, hood-tip, visor keys | same wf, same lag, same ease in both halves (script check on the keys) | HARD |
| near parts vs far parts | may differ (perspective); the far arm may be smaller than the near arm | allowed |
| half-cycle silhouette-energy ratio | 0.85–1.15 | DIAG |
| W1 vs W3 outline Hausdorff distance | report | DIAG |

The walk stays 16 wf per 556 ms. No key moves to another wf. The lags stay as in v3 (body 0, hood 1, stubs 1, cloaks 2, hems 3, tip 3 wf).

### 1.1 Hood tip: a trailing mass (replaces the v3 §1.1 hood-tip row)

**Geometry today** (measured on the R2 setup, side skin, game px, x = + backward):
- Hood outline x −12.56 … +12.94 (width 25.5). Hood rear edge at the tip rows: +9.4 … +9.9.
- Tip plate content 5.1 × 4.4 px. Pivot (the fold) at (+6.98, 44.40). The painted axis runs pivot → point at about −20° (5.2 px long).
- At rotation 0 the tip already sticks out 2.4 px. v3's −24/−14 rotated it to −44/−34, and at that angle it lies on the hood. That was the 0.9 px.

**Plate (plateotty, P1):** see §5.

**Keys** (relative to the new plate's painted axis, in the hood frame; the tip bone position is unchanged):

| part | W1 f0 | W2 f4 | W3 f8 | W4 f12 | rhythm | lag |
|---|---|---|---|---|---|---|
| hood-tip (`S_hood-tip`) | **r −5** (point dips after contact) | **r +5** | r −5 | r +5 | flick 2×/cycle, on top of the held sweep | 3 wf = 104 ms |

- The held sweep is the plate's own −20° axis. The hood's walk rotation (+6.5 / +4.0) lifts it to about −14° to −16° in world space, so the tip streams back rather than droops.
- Every other clip's hood-tip keys (stop, start, turn, celebrate, back view) stay as v3. The new plate is painted on the same axis as the old one, so those keys keep their meaning.

**Targets and bounds.** Protrusion P = per frame, over the rows the tip covers, the largest distance from the rear-most tip pixel to the
rear-most pixel of every other slot, at α ≥ 128.

| # | what | value | class |
|---|---|---|---|
| T1 | P, mean over the 16 side-walk wf | **3.0–4.0 px** | TARGET |
| T2 | P, any side-walk wf | ≥ 2.5 px | TARGET |
| T3 | flick: the point's p-p over the cycle | ≥ 1.0 px | DIAG |
| B1 | **P in ANY frame of any clip (no big tail)** | **≤ 5.0 px** | HARD |
| B2 | exposed tip area (outside every other slot), any frame | ≤ 10 game px² | HARD |
| B3 | tip length, fold → point | ≤ 7.5 px = 0.30 × hood width | HARD (plate) |
| B4 | point height | never above the hood's top row + 0.5 px (no horn); never more than 5 px below the fold row (no droop onto the shoulder) | HARD |
| B5 | attachment | the tip overlaps the hood by ≥ 1.5 px along its axis in every frame; tip ∪ hood is one component with no notch deeper than 0.5 px at the junction (tear clause) | HARD |
| B6 | still the existing hood | the old tip region (the first 5.2 px of the axis) has IoU ≥ 0.85 with the old plate; cloth ΔE ≤ 3 vs the adjacent hood cloth; grade C | HARD (plate) |

### 1.2 Arm swing: near stub + far stub (replaces the v3 §1.1 near-stub row)

**Why v3 could not read.** The near stub hangs mid-body (pivot x −2.23, 18.5 px up; plate 7.4 × 11.8 px). At the stub rows the silhouette
front edge is at x −12.7 to −14.6. In W1 it is the FAR cloak's front, because the far cloak sits forward at rf −1. At −28° the stub
reaches −8.9, which leaves it 4.4 px inside the outline. My own setup-geometry model (the R2 plates rotated as keyed, lean +4, near
cloak +12, far cloak −1) gives these front clearances:

| near stub rf | shoulder slide | length stretch | modelled clearance |
|---|---|---|---|
| −28 (v3) | 0.8 px | 1.00 | 0 (inside) |
| −45 | 3.2 px | 1.00 | 1.4 |
| **−45** | **2.8 px** | **1.15** | **≈ 1.8–2.2** |
| −50 | 2.4 px | 1.15 | 2.2 |
| −45 | 2.4 px | 1.30 | 2.2 |

The model ignores the hem links and the drape. Rigotty solves the final values by measurement inside the bounds below.

**Keys** (forward frame; tf in game px, forward = +; s = (across, along) the stub; lag 1 wf for both stubs, eases as R2-D5):

| part | W1 f0 | W2 f4 | W3 f8 | W4 f12 |
|---|---|---|---|---|
| near stub-L (drawn above the near cloak, as today) | **rf −45 · tf +2.8 · s 1.00, 1.15** (reach) | rf 0 · tf 0 · s 1,1 | **rf +28 · tf −1.0** | rf 0 · tf 0 |
| **far stub-R (new slot `S_stub-R`, drawn FIRST, below `S_body`; bone `S_stub-R` already exists, pivot (−4, 21) rig)** | **rf +20 · tf −1.0** (fully hidden) | rf 0 · tf 0 | **rf −40 · tf +2.4 · s 1.00, 1.10** | rf 0 · tf 0 |

- **Equal rhythm.** Each step has one forward arm: near on step 1, far on step 2, with the same wf, lag and eases. The far arm is smaller
  (perspective, allowed). This matches "on every step, near > far".
- **Stretch** is along the stub only, peaks on the extreme, and is back to 1.0 by passing. It is the reach, not a squash. No other part scales.
- If the clearance cannot reach 2.0 px inside the key bounds, plateotty's optional **P7** (a longer stub plate) is the fallback (§5).
  Neither a bigger angle nor a longer slide is allowed as the fallback.

**Clearance C** = per frame, the largest forward distance from the stub's front-most pixel to the front-most pixel of the figure without
both stubs, in the same rows, at α ≥ 128.

| # | what | value | class |
|---|---|---|---|
| A1 | near stub: peak C on step 1 (W1 ± 2 wf), every cycle | **≥ 2.0 px** | TARGET |
| A2 | far stub: peak C on step 2 (W3 ± 2 wf), every cycle | **1.0–2.0 px, and ≤ A1 − 0.5 px** | TARGET |
| A3 | near stub tip horizontal travel W1 ↔ W3 | ≥ 8 px | DIAG |
| A4 | near stub at the back of the swing (W3) | inside the outline, or ≤ 1.5 px behind the rear edge. It is drawn over the near cloak, so the back swing reads by its travel across the cloak. | HARD (upper) |
| **Detached-arm bounds, near stub, EVERY frame of every clip:** | | | |
| A5 | root cover: the stub's first 3.0 px along its axis from the pivot | 100 % inside (near cloak ∪ body) at α ≥ 128 | HARD |
| A6 | covered share: stub area inside the rest of the figure | ≥ 75 % of the stub's α ≥ 128 area (the recommended key models ≈ 85 %) | HARD |
| A7 | neck: where the stub crosses the silhouette front edge | one contiguous run ≥ 3.0 px (no thin stalk) | HARD |
| A8 | maximum reach | C ≤ 3.5 px; exposed area ≤ 14 game px² | HARD |
| **Detached-arm bounds, far stub, EVERY frame:** | | | |
| A9 | exposed pixels | one component touching the silhouette edge over ≥ 2.0 px; ≤ 8 game px²; zero exposed outside W3 ± 2 wf (also zero behind the rear edge) | HARD |
| A10 | key ranges | near rf ∈ [−50, +32], \|tf\| ≤ 3.2 px, stretch ≤ 1.15; far rf ∈ [−45, +25], \|tf\| ≤ 2.8 px, stretch ≤ 1.10 | HARD |

- The front and back walks keep v2 §3.1 (two stubs). The start, turn and stop overlays keep their v3 stub values. They now start from the new walk buckets.
- In the stop (c) mix (T6), both side stubs are soft bones: they start from the bucket and settle as v3 §3.1. The far stub reaches rf 0 with the near stub (8 f) and stays hidden at rest.
- Idle, celebrate and the other side clips keep the far stub at rf 0 · tf 0 (hidden). A9 applies everywhere.

### 1.3 Profile head with a readable eye (replaces v3 §7's open option; answer to JUDGEMENT §7)
- **Outside the look-ahead, the side view uses the PROFILE hood** (`S_hood` = the profile, `S_visor` = the profile eye). HARD: `hood-34` and
  `visor-34` appear only on frames the timeline flags LA (script check on the attachment keys and timeline.json).
- **Today:** the profile eye glow is 3.5 px wide in the visor plate, but the visor clip and the hood rim cut it to a 2 × 5 px sliver at 1× (`gates.json` reference_components_1x).
  The fix is to open the face opening forward (P3a/P3b in §5) and to repaint the eye only if the revealed eye is not a clean oval (P3c).
- The walk squint stays at visor h 0.8.

| # | what | value | class |
|---|---|---|---|
| E1 | eye component in the 1× frame, every side walk / start / stop frame (not LA) | **width ≥ 3 px and height ≥ 4 px**, area ≥ 10 px | TARGET |
| E2 | faces travel | the eye's x-centroid is ≥ 0.5 px forward of the face opening's centroid, and its front edge is ≤ 1 px from the rim's front opening | HARD |
| E3 | **the look-ahead stays special** | profile eye area ≤ 18 px at 1× (≤ 60 % of the 3/4 eye's 30 px); eye width ≤ 4 px; face opening ≤ 60 game px² (today 46; the 3/4 is 91.3) | HARD |
| E4 | containment | 0 px of the eye glow outside the visor clip at α ≥ 64 | HARD |
| E5 | hood outline | the hood outline has IoU ≥ 0.98 with R2's `hood-notip` (the only change is the face-opening rim) | HARD (plate) |

### 1.4 Look-ahead timing on the 60 fps output timeline (replaces the v3 §1.2 timing law; the variants stay)

**Definitions** (all integers on the output timeline, from `build/timeline.json`):
- `k_want` = the frame the engine accepts the queued want (the input frame of the want).
- `k_turn` = the turn-cell frame: the first frame with s ≥ corner, where the turn clip's Q1 f0 shows. This is gateotty's definition.
- `k_free` = the first frame at or after `k_want` whose state is plain walk (not start, turn or stop). If `k_want` is already a plain-walk frame, k_free = k_want.

**Rule:**
- **k_LA = max(k_want, k_turn − 8, k_free).**
- **The LA plays only if k_turn − k_LA ≥ 2**, so the lead is 2 … 8 frames = 33 … 133 ms. The LA frames are k_LA … k_turn − 1.
- A lead of 9 frames (150 ms) or more is a FAIL. So is any LA frame before k_want.
- **End:** on k_turn the turn clip replaces the LA (unchanged). The 3/4 head never shows on or after k_turn.
- **Want changed** at k_c:
  - if k_c < k_LA, the LA (when it starts) shows the new want's variant;
  - if k_LA ≤ k_c < k_turn, the head swaps on k_c, `stepped`, and the first changed frame is k_c (HARD).
- **Want cancelled** at k_c:
  - if k_c < k_LA, no LA frame is ever shown, and the lane is pixel-identical to the no-want counterfactual;
  - if k_c ≥ k_LA, the head swaps back on k_c (HARD).
- **Body identity (unchanged, HARD):** root, walk index and turn frame are identical with the LA on and off. The LA reads `want`, `prog`, `walkCells`, `dir` and writes none of them.

**Expected values on the R2 script:**

| lane | k_want | k_turn | k_free | k_LA | lead | note |
|---|---|---|---|---|---|---|
| thief-main (L → D) | 142 | 151 | 142 | **143** | 8 f = 133 ms | R2 started at 142 (9 f, FAIL) |
| I-6 | as R2 | as R2 | — | k_turn − 8 | 8 f | R2 had 9 f |
| I-4 | as R2 | as R2 | — | unchanged | 8 f | already legal |
| I-15 (want L at k39, changed at k43) | 39 | R2's | 39 | 39 | 7 f | head swaps L → R on k43 |
| **I-5 (zig-zag; second want at k48 during the first turn clip, second turn k55)** | 48 | 55 | first plain-walk frame after the turn clip | max(48, 47, k_free) | plays only if 55 − k_LA ≥ 2 | If the turn clip still runs at k53, there is **no LA**, and the want's first change is the turn at k55 (as R2). |

**Input clause for wants (resolves a conflict, §6 C-1).** Direct control covers the body inputs: press, release, cash-out (walking and
standing), turn execution, want change and cancel during an LA. Their first changed frame is the input frame (HARD, unchanged). The want
itself is a queued intent with no body response before the turn. Its visible response is the LA, and its first changed frame is k_LA by
the user's own formula (HARD: equals the formula; the body never waits).

**Engine form for codotty (replaces v3 engine delta 7).** The LA starts on the first displayed plain-walk frame where the want is set and
the remaining distance to the turn cell is ≤ 0.96 cell (= 133 ms × 7.2 c/s). It stops on the turn. On a 60 Hz display this is the frame
rule above. On other refresh rates it keeps the 133 ms cap in time (§4).

**LA-S-cam change (D-6).** `S_hood` → `hood-34-notip` (P2), `S_visor` → `visor-34`, `S_visor-clip` → `visor-clip-34`. **`S_hood-tip` stays shown**
and keeps flicking. HARD: on k_LA, the tip protrusion changes by ≤ 0.5 px vs k_LA − 1 (only the flick). The other LA variants are unchanged.

### 1.5 Ground as DATA in the exported json (replaces v2 §3.2 rule 3 and the R2-D4 post-pass)

**Rule G (HARD):**
- Measured on the RAW exported `thief-proof.json`, posed by stock spine-core with no bone written after `pose()`.
- In every thief frame of every lane, the lowest row at **α ≥ 64** is **≤ 0.40 game px below the ground line**.
- On the 1/12 grid that means ≤ 4 rows (0.333).
- α ≥ 128 is reported as DIAG.
- Must-fail control: the same json with the lift keys zeroed must fail on the celebrate f7 side R pose (R2 raw: 3.08 px).

**Which data carries the lift:**

| source | applies to | data written into the json |
|---|---|---|
| **(a) DRAPE (the source fix)** | side walk, and everything that samples it: the start overlays on the walk, the LA variants, the walk buckets the (c) mixes start from | Near and far cloak collar and hem angles (v3 values +12/+4/−4/+4, −1/+4/+9/+4, hems as v3) are realised as a **horizontal drape**: bone `shearY` = the v3 angle with `scaleY` = 1 / cos(angle), or an equivalent deform key. Every hem vertex moves horizontally only (\|Δy\| ≤ 0.1 rig unit). The hem trails back by the same distance as the v3 rotation, and no corner digs or lifts. |
| (a′) constant lean lift | the same poses | ONE body `t y` value, L_walk, identical for all 16 wf: the smallest lift that brings the lean (body rf +4 about the root) to rule G. It replaces the 12·sin\|rf\| estimate. Equal steps by construction. |
| **(b) per-pose keys** | every other thief pose (start, turn, stop, celebrate spin, the (c) mix frames, idle) | The solver runs in the BUILD, not the renderer: body `t y` lift ≤ 1.5 rig units first, then cloak rotation × 0.85 steps. Both are **written into that pose's `p_` animation keys**. Poses with a step twin (wf vs wf + 8, W1 vs W3 buckets) get the larger lift of the pair (the R2-D4 principle). |
| (c) rest baseline | every view's body setup | If a REST pose (F/S/B idle f0) fails G (R2 idle f0 reads 0.417 at α ≥ 64 in I-4 k0), add the smallest uniform setup lift in 1/12 px steps that brings every rest to ≤ 0.333, capped at 0.25 game px. This does not change the size pin (it is a height). §6 C-2. |

**Deleted** (in the proof-r3 copies of the tools; proof-r2 stays untouched):
- `render_frames.mjs` lines 69–94 (the post-pass lift, the cloak ×0.85 loop, and the thief_body replay);
- `build/side-walk-ground.json`;
- the `GROUND_S` branch in `anim_r2.py`.

**Added:**
- The renderer asserts instead: if any pose's raw depth at α ≥ 64 is > 0.40, it exits 4 with the pose id. It writes no bone. HARD grep:
  `render_frames.mjs` contains no `.y +=`, no `.rotation *=` and no `findBone(...)` write.
- `build/ground-raw.json`: per pose, the raw depth at α ≥ 64 and ≥ 128, and the keyed lift and scale.

**Drape checks:**
- rigotty proves the render path honours shear with a must-fail control (a pose with shearY 12 must differ from shearY 0);
- DIAG: the rear-hem trail distance at W1 is within ±0.75 px of R2 (the trail is kept; only R2's rear-corner lift goes);
- if the user judges the drape trail weaker than R2's in the proof, the fallback is (b) for the walk as well, with symmetric lifts.

**"The files the game will use."** The round-3 `rigs/thief/thief-proof.json` and `rigs/cyan/cyan-proof.json` ARE the production
candidates. Gateotty renders them RAW with its own renderer. Every proof frame is made from those files with no post-pass. Rigotty
records both md5s in `build/production-candidates.json`, and codotty bakes from exactly those md5s in the game step.

### 1.6 Loose cloak edges (tear clause)
- **Method: ERODE the far cloak's hidden front edge (P5).** Trim `S_cloak-R`'s front-edge alpha by **1.0 game px (11 plate px)**. The band
  runs from the collar down to 6.0 px below the collar pivot (rest y 22.1 → 16.1 game px), tapered to 0 over 1 px at both ends. RGB is unchanged.
- **Why not a clipping attachment:**
  - A Spine clip polygon lives on ONE bone, but the covering shape (near cloak ∪ body ∪ hood) moves on three. It would either cut the
    far cloak's real step-2 rear-hem trail or leave gaps.
  - Clipping makes the straight cut edges the E2 gate flags.
  - It costs CPU on every bake.
- The sliver it removes is hidden art: no pose needs the far cloak ahead of the chest. Outside the band (the lower front, where the far
  cloak IS the front silhouette at W1), nothing is trimmed.
- **`S_cloak-L` stop-f4 speck (P6):**
  - plate rule: every part plate has exactly ONE connected component at α ≥ 16, and all others are deleted;
  - if the speck is a sliver of the back edge rather than a separate component, trim ≤ 0.5 game px of the back edge in those rows only.

| # | what | value | class |
|---|---|---|---|
| L1 | detached components (any mask part other than the figure) | **0 at α ≥ 64 and at α ≥ 128**, every frame of every lane (R2: thief-main 109 / 71) | HARD |
| L2 | straight cut runs on the outline (E2 instrument) | 0 new vs R2 (the F_stub-R sleeve underside stays ruled non-defect) | HARD |
| L3 | holes | ≤ 0.5 game px² (α ≥ 128) | HARD |
| L4 | must-fail control | the R2 `cloak-R` plate in the R3 rig must flag L1 on thief-main | HARD (instrument) |

---

## 2 · CYAN

### 2.1 Size: pinned once from the REST pose (replaces v2 §0.2's CYAN_EXPORT_SCALE = pinned ÷ 44.4)
- **REST** = the cyan front rest pose (`build/rest-pids.json` cyan F), measured on the RAW json at 12 px per game px, α ≥ 128.
- **CYAN_PX_PER_RIG = 45.0 ÷ H_rest**, where H_rest is that pose's α ≥ 128 height in rig units.
  - Gateotty measured 90.1, which gives 0.49945 game px per rig unit.
  - The ÷ 44.4 formula gave 0.5068 = 45.667 px, which is withdrawn.
- **Computed ONCE**, written once into the export (`build/production-candidates.json` field `cyan_px_per_rig`, and wherever codotty's bake
  reads it), and used for every frame. No per-frame, per-clip or per-view re-normalisation.
- The thief pin is unchanged (45 / 55 per rig unit).

| # | what | value | class |
|---|---|---|---|
| Z1 | cyan front REST height (α ≥ 128) | 45.00 ± 0.09 px (one hi-res row) | HARD |
| Z2 | rigotty's H_rest vs gateotty's independent measure | agree within 0.1 % | HARD |
| Z3 | one unit | the render log shows ONE unit value for the cyan rig; the source has no per-pose unit | HARD |
| Z4 | **not normalised** | in cyan-main: min height ≤ 43.5 px AND max height ≥ 46.5 px. A render with every frame at 45.0 ± 0.1 FAILS. | HARD |
| Z5 | expected heights, ± 1.2 px | perk P1 crouch f9–11 (body sy 0.97) 43.6 · perk P2 snap f12–22 (1.04) 46.8 · stop B1 f0 (0.94) 42.3 · taunt U1 (0.92) 41.4 · taunt hops (1.08) 48.6 · lands (0.94–0.96) 42.3–43.2 | DIAG |
| Z6 | side and back rest heights | report (R2: 44.917 both) | DIAG |

### 2.2 Perk grin readable (changes v3 §2.2 perk rows and v3 M2)

| state | frames @30 | mouth | scale | shown for |
|---|---|---|---|---|
| perk P1 | f0–f11 | smile | 1.00 | — |
| perk P2 snap | f12–f14 | o | 1.00 | 100 ms (M4, unchanged) |
| **perk P2 hold** | **f15–f24** | **grin** | **1.10 held**: `stepped` on at f15 with the swap, `stepped` off at f25 with the swap to smile | **333 ms** (was 300) |
| perk P3 → base | f25 → | smile | 1.00 | ≥ 1 base cycle |

- **Why 1.10 and not 1.06.** The perk grin holds 333 ms and the taunt grin 1167 ms. A shorter beat needs the stronger shape to register.
  1.10 is above the "≥ 1.06" floor.
- **The taunt is unchanged:** grin at 1.00, one ramp to 1.06 in U2.
- **The calm smile is unchanged everywhere:** 1.00, the same plate.
- **M2 amended:** the mouth-bone scale is 1,1 everywhere except (i) the taunt's single monotonic ramp and (ii) a HELD grin scale that changes
  only on the same frame as a mouth attachment swap. Any scale change without a swap on that frame, and any oscillation, is a defect.
- M1, M3, M4 and M5 are unchanged. The perk o → grin → smile run stays the single fast mouth sequence.

| # | what (front and side views, 1× frame, mouth-slot pixels α ≥ 128) | value | class |
|---|---|---|---|
| M-a | perk grin area | ≥ 1.15 × the grin at s 1.00 in the same view (plates: front 22–25 px, side 19–23) and ≥ 2.2 × the calm smile | TARGET |
| M-b | perk grin width | ≥ 9 px front, ≥ 8 px side | TARGET |
| M-c | calm smile area | R2 ± 1 px (front 10–13, side 9–12) | HARD |
| M-d | mouth containment | 0 px of the mouth outside the dome (body ∪ bottom-wave ∪ skirt) at α ≥ 64 | HARD |
| M-e | M1–M5 as amended | timeline script check, all cyan timelines | HARD |

The cyan expression rows (v3 §2.3), stop, taunt and float are otherwise unchanged. Pupil off eye = 0 and eye off dome = 0 stay HARD.

---

## 3 · PROOF ROUND 3: what rigotty renders (delta on v3 §5)

**Set-up.** As R2: plate crop, camera, one scale (22.5 px per tile), the 60 fps engine-exact frame selection, the v1 Part D switch-offs,
the contact shadow ON. The QUIET-BOX exit-3 guard stays. $0 of fal for rendering.
- Output: `output/cast-expressive-20260924/proof-r3/`, page `proof-r3/PROOF.html`.
- Controls: play/loop, 0.25× / 0.5× / 1×, frame step, and a 1× / 3× / "1× shown at 3× nearest" toggle.
- Every R3 frame is rendered from the RAW production-candidate json (§1.5). The R2 lanes are re-rendered from proof-r2's own files and
  post-pass, read-only, as R2-D9 did for v1.

**One frame, two lanes:** **R2 | R3**, synced by construction, at 1× game size AND native 3× (not an upscale). The v1 and live lanes are
dropped: the user asked for round 2 next to round 3.

**Labels in the frame:**
- `GRADE C · CYAN 45 px REST · WALK 556 ms · R2 | R3`;
- ▲ input frames;
- ◆ LA start with its lead printed (`LA 8 f = 133 ms`);
- ● turn frame.

**Clips:**

| clip | content | what it shows |
|---|---|---|
| thief-main | R2 script, same event frames (sync asserted as `sync-r2.json`) | walk feel: tip, arm (both steps), profile eye, drape, stop, LA, celebrate |
| cyan-main | R2 script | perk grin at 1.10 vs R2; stop and taunt unchanged; heights vary (Z4) |
| **(a) cloak-edge repair** | Every thief-main frame where gateotty's `islands_frames.json` found an R2 island (start / walk L wf1–3, the side-walk frames, stop f4). Stills: R2 \| R3 as the 1× frame ×8 nearest AND the 12× hi-res crop of the chest, with any α ≥ 64 island tinted red. Plus a 3× loop of the side walk cropped on the chest. | islands present in R2, absent in R3 |
| **(b) the stop** | thief-main's stop + I-8 (walk W2 → stop, (c) mix) + I-6, R2 \| R3, at 1× and 3×, default playback 0.5× | the drape and arm settle into rest; ground contact from the raw json |
| **(c) the turn with the look-ahead** | thief-main k130–k165 + I-5 (block case) + I-15 (want change), R2 \| R3, with ◆ / ● and the lead printed | 8-frame lead; no LA inside the turn clip; the tip stays on through the LA |

**Face card (still, 1× and 3×).** Thief side profile R2 vs R3 (eye), R3 profile vs R3 LA 3/4. Cyan front + side: smile, perk o, perk grin
(R2 1.00 vs R3 1.10), taunt U2 grin.

**Interruption strips re-rendered.** Rule: a strip is re-rendered if its timeline contains any thief pose whose channels, attachments or
ground keys changed. Every thief side-walk, stop, LA and grounded pose changes, and the rest baseline (§1.5 c) may move all of them by a
sub-pixel. So:

| re-render (R2 \| R3) | why |
|---|---|
| I-4, I-5, I-6, I-7, I-8, I-9, I-15, I-15-cancel, I-16 | the R2 thief set: walk, LA, stop, ground data |

- **Not re-rendered:** cyan I-12, I-13 and I-14. They contain no perk, and the cyan unit is unchanged if Z2 holds. Rigotty asserts
  pose-channel identity against R2 and reuses those frames. If identity fails, they are re-rendered.
- **Not re-rendered:** I-1, I-2, I-3, I-10 and I-11. They were not in R2, so there is no R2 lane to compare.

**Judged on** (animotty + the user; numbers are diagnostics):
1. At 1× over ≥ 2 cycles: does the tip trail as the hood's own tip (not a tail)? Does an arm pump on every step without looking loose? Does it still not limp? Is the drape trail as good as R2's?
2. The profile eye gives a heading, and the LA 3/4 still reads as the special gesture.
3. The cloak edge is clean at 3×.
4. Cyan: is the perk grin clearly enthusiastic, with the calm smile still calm?

**The self-check** (`build/selfcheck.json`) lists every HARD row of §1–§2 with its number. **Gateotty re-measures** from the raw jsons
with the must-fail controls named in §1.5 (lift keys zeroed), §1.6 (R2 cloak-R), §1.4 (a 9-frame lead variant of thief-main) and §2.1
(a per-frame-normalised cyan render).

---

## 4 · ONLY IN THE REAL GAME (next step, behind the flag, aligned with S45; this round makes no S45 measurement)

| # | point | why a baked proof cannot show it |
|---|---|---|
| G1 | 60 fps on mobile portrait with both rigs, the other ghosts, the board and the HUD | The proof is offline frames. Frame time depends on runtime sheet swaps, draw calls, GC and texture uploads on a real device. |
| G2 | S45 display-cache budget (12 MiB per figure) and eviction | Only the game's cache allocator shows real residency and churn. It must be measured in a QUIET-BOX ("pc rustig") S45 run, which this GO excludes. Cell counts are unchanged vs R2 (the far stub and drape add no cells), but the real sheet bytes are unmeasured. |
| G3 | real input latency (touch or key → first changed frame) | The proof places inputs on scripted frames. The game adds event-loop phase, rAF sampling and display latency. "Input = first changed frame" must be confirmed with frame capture or performance marks in the build. |
| G4 | the LA rule on a real clock | The proof is locked to 60 fps. On 90/120 Hz, or with dropped frames, "8 frames" must hold as ≤ 133 ms of game time (the 0.96-cell distance form, §1.4). Only the running engine shows whether a frame drop ever stretches the lead past 139 ms. |
| G5 | engine switch-offs (v1 Part D) | The proof composes without the engine. Only the game shows whether the engine's own bob, squash, tilt, spotlight, rim or FX are really off for these rigs. It must also add no ground offset on top of the json's (a double lift or sink). |
| G6 | reduced-motion | This is an engine/OS setting. Which motions drop (tip flick, arm pump, drape, LA, perk) and whether the rest stays readable can only be checked in the running game with `prefers-reduced-motion` on. |
| G7 | board lighting and occlusion | The proof uses a plate crop with only the contact shadow. The real maze adds lighting, vignette, walls, pellets, overlapping sprites and a moving camera. The 3 px eye, the 2 px arm and the 3–4 px tip must be read against that. |
| G8 | S41 size vs the other ghosts | The proof shows only the thief and cyan. Cyan's 45 px must be compared with the red, pink, orange, violet and warden figures at their live sizes on the same board. |
| G9 | device scaling and filtering | 1 game px becomes 2–3 device px with DPR and CSS scaling, and GPU filtering (linear vs nearest, mipmaps, premultiplied edges) changes how 1–2 px features and the eroded cloak edge look. |
| G10 | bake fidelity | Codotty's sheet bake (packing, padding, premultiplied alpha) must reproduce the raw-json frames. Gateotty can diff bake vs proof offline, but only the game shows them as sampled at runtime. |
| G11 | long sessions | Idle cadence, variant repetition and the celebrate's sameness (RG-C5) over minutes of real play. The proof is seconds long. |

---

## 5 · PLATE ORDER FOR PLATEOTTY
All plates are grade C and registered on the R2 setup. Density is 11.02 plate px per game px. The fal budget for this round is ≤ $0.60
(≤ 4 edits at $0.15). Procedural ($0) is preferred. The running total must stay ≤ $10 including the earlier $0.90.

| id | plate | size (plate px → game px) | pivot / placement | acceptance |
|---|---|---|---|---|
| **P1** | `side/hood-tip` v4: the existing tip lengthened, same fold, curvature, cloth and rim | content ≈ **72 × 44** (6.5 × 4.0), base 40–44 thick (3.6–4.0), rounded point Ø ≈ 13 (1.2); canvas ≤ 96 × 64; **hard max content 83 × 52 (7.5 × 4.7)** | painted with the axis at −20° ± 3 below the backward horizontal (hood frame); pivot = the fold, at the same bone setup (S_hood + (7.53, 27.26) rig); 17–22 plate px (1.5–2.0 game px) of the base extends forward of the pivot into the hood | §1.1 B3–B6; P at rotation 0 on the R2 setup ≈ 3.3–3.8 px |
| **P2** | `side/hood-34-notip`: `hood-34` with its painted tip removed (as `hood-notip` was cut from `hood`) | same canvas 297 × 263 | same region as `hood-34` | the rim matches `hood-notip` at the tip fold within 1 px; §1.4 tip-continuity check |
| **P3a** | `visor-clip` (side) polygon v4: opened forward so the eye shows | vertex list in rig units (as `visor-clip-34`) | on `S_hood` | §1.3 E1–E4 |
| **P3b** | `side/hood-notip` rim cut at the face opening to match P3a | canvas unchanged 289 × 266; rim moved ≤ 13 plate px (1.2 game px), only at the opening | unchanged | §1.3 E5 (IoU ≥ 0.98) |
| P3c | `side/visor` repaint (only if the revealed eye is not a clean forward-facing oval) | canvas ≤ 64 × 172; eye glow core 36–44 × 55–66 (3.3–4.0 × 5.0–6.0 before the h 0.8 squint) | as today | §1.3 E1–E4 |
| **P4** | `side/stub-R` (far arm), derived from `side/stub-L` at $0 | canvas 114 × 167 as today; content ×0.92 (≈ 75 × 120 = 6.8 × 10.9) | slot `S_stub-R` drawn first (below `S_body`), bone `S_stub-R` (pivot (−4, 21) rig); pivot at the plate's top, as the near stub | luminance 15–20 % below the near stub (the far-panel form-shadow rule, v2); one component |
| **P5** | `side/cloak-R` v4: front-edge alpha eroded 11 plate px (1.0 game px) in the chest band (§1.6) | canvas unchanged 321 × 306; mesh UVs unchanged | unchanged | §1.6 L1–L4 |
| **P6** | `side/cloak-L` v4: speck clean | canvas unchanged 343 × 317 | unchanged | one component at α ≥ 16; stop f4 L1 = 0 |
| P7 (fallback only) | `side/stub-L` longer: +15 % at the hand end, top 130 rows identical | content 82 × 150 (7.4 × 13.6), canvas 114 × 190 | pivot unchanged | only if §1.2 A1 misses with the keys at their A10 bounds; IoU ≥ 0.95 on the top 130 rows vs today |

Every plate: exactly one connected component at α ≥ 16. No new plate for cyan (the perk grin uses scale).

---

## 6 · CONFLICTS FOUND AND HOW THIS SPEC RESOLVES THEM

| id | conflict | resolution |
|---|---|---|
| C-1 | GO item 4 (LA start = max(want, turn − 8)) vs the approved "input = first changed frame" for the **want** event: with a 9-frame want, the first change lands 1 frame after the want | The user's formula wins for wants: the want's first changed frame = k_LA. Direct control stays HARD for every body input and for a want change or cancel during an LA. The body never waits. §1.4. |
| C-2 | Rule G (α ≥ 64 ≤ 0.40) vs the R2 **rest pose** (idle f0 reads 0.417 at α ≥ 64 in I-4 k0) | A sub-pixel uniform rest-baseline lift, ≤ 0.25 px, only if needed. The size pin is a height and is unaffected. §1.5 (c). |
| C-3 | "Near arm clears the front edge on every step" vs v2 M6 (no far arm in the side view): one near arm is forward only on step 1 | A far stub behind the body peeks on step 2, near > far. M6 is reversed. Fallback if the user finds it reads loose: near arm only (Jev 0.02, noul 0.74 → the user decides in the proof). |
| C-4 | GO "tip swept ~−20°" vs v3's −24/−14 keys | −20° is the tip's axis in the hood frame, which is the plate's painted angle. The walk keys become a ±5 flick. v3's keys rotated the tip down into the hood. §1.1. |
| C-5 | The v3 §1.2 139 ms formula rounded to a 9-frame lead | Integer frame rule, lead 2–8. §1.4. |
| C-6 | v3 hid the tip in LA-S-cam; with a 3–4 px tip that would pop | Tip kept on a tipless `hood-34`. §1.4, P2. |
| C-7 | The drape (D-7) drops R2's small rear-hem-corner lift, which the judgement read as trail | The trail distance is kept (DIAG ±0.75 px). The user judges it in the proof. Fallback: symmetric per-pose lift keys (b). |
| C-8 | Perk grin 1.10 vs M2 "only one ramp" | M2 amended: a held scale tied to a swap frame is a shape size, not a motion. §2.2. |
| C-9 | The ÷ 44.4 cyan formula vs "45 px at rest" | Pinned by the measured rest height. §2.1. |

Nothing in the approved base changes: walk 556 ms with equal steps (now HARD-guarded, §1.0), grade C, cyan 45 px at rest, (c) at
I-2 / I-8 / I-11 with v2 weights, direct control, no legs, and RG-C5 (one celebrate clip, the same every time).

---

## 7 · CACHE + ENGINE DELTAS (codotty, next step)
- **Cells:** unchanged vs R2. The drape, the tip, the far stub, the eye, the ground keys and the perk scale are all baked into existing cells.
- **(7′)** Look-ahead, distance form (§1.4). Replaces v3 delta 7.
- **(11)** The far stub is a rig slot only. No engine change.
- **(12)** Cyan uses `cyan_px_per_rig` from `build/production-candidates.json`. It is never recomputed per frame.
- **(13)** The engine adds no ground or bob offset to either rig. The json carries it (G5).
- v2 deltas 1–5 and v3 deltas 8–10 stand.
