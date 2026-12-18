# KEY POSES v3 · DELTA ON v2 · PROOF ROUND 2 · THIEF + CYAN (S47 track A, expressive cast)

Author: animotty (claude-opus-5-5), 2026-09-24. Spec only: nothing was rendered, rigged or wired.
Routing: Jev picked animotty at 1.00, and claude-opus-5-5 at 0.84 (confidence 0.78) → `jev-routing-round3.json`.
Binding input: `USER-DIRECTION-ROUND3-2026-09-24.md` (the GO). Motion evidence: `proof-v1-judge/JUDGEMENT.md` and `proof-v1/` (BUILD-LOG, deviations D1–D25, `tools/anim.py`).

**How to read this file.** v1 and v2 are unchanged and remain the base. v3 lists only what changes. Every v1/v2 table not repeated here
stands as written, and so do v1's conventions (units, the side forward frame, tokens) and Spine semantics (keys half a frame early; `stepped` for
≤ 1-frame beats and attachment swaps). All angles are in degrees.

Frame clocks:
- thief clips run at 24 fps (41.7 ms per frame);
- the thief walk is distance-driven: 16 walk frames per 556 ms, so 34.7 ms per walk frame at 7.2 c/s;
- cyan runs at 30 fps (33.3 ms per frame).

Design Jev calls made in this run (jev-1.13.0). Jev advises and the spec decides. I wrote the criteria myself, so these answers echo my reasoning
and are not an independent check:
- stop length: `extend_375` 1.00 (confidence 0.99)
- cyan float mouth: `smile` 0.99 (confidence 0.98)
- celebrate entry: `front_take` 0.88 (confidence 0.77)
- perk mouth: `o_then_grin` 0.94 (confidence 0.89)

---

## 0 · CHANGE LOG

| id | change | source | where |
|---|---|---|---|
| C-1 | **Decisions recorded:** walk **556 ms** (the 694 ms lane is dropped); grade **C** sunlit-form; cyan **2.00 tiles = 45 px** (the "SIZE PROPOSED" label is gone; the size card is not re-rendered); **(c)** mixes at T4 / T6 / T11 (strips I-2 / I-8 / I-11). v2 §8 is closed. | user GO | — |
| C-2 | **The judgement's backlog item 1 is withdrawn: no "big near step / small far step".** Both steps have the SAME rhythm, timing and per-part amplitude. Only the near arm and the near cloak half move more than the far half, on BOTH steps, which is perspective and not a limp. | user correction | §1.1 |
| C-3 | Side walk gets a **constant forward attitude**: silhouette axis about 9°, carried by body rf +6 plus hood rf +3 on top. This is attitude, not wobble; the v2 "no bigger angles" rule does not apply to it. | P1 | §1.1 |
| C-4 | **Hood tip and cloak trail** behind the travel. Each part has a lag in ms. The hood tip uses the new separable side part `S_hood-tip` if it lands. | P1 | §1.1 |
| C-5 | **Near-arm swing** ±28 with a ±1.0 shoulder slide (it was ±18 rotation only). | P1 | §1.1 |
| C-6 | Head, torso and cloak form ONE follow-through chain over the full cycle: one driver, fixed lags, and every part at 1× or 2× the step rhythm. | P1 | §1.1 |
| C-7 | **Look-ahead = a 3/4 head swap** (`hood-34` + `visor-34`). It leads the body by ≤ 139 ms, the body never waits, and it is baked as look-ahead walk variants. The v1 Q0 visor lead (measured at 0.01 px², invisible) is withdrawn, and so is proof D5. | P1 | §1.2 |
| C-8 | Front walk: v2 §3.1 is kept as is. | P1 | — |
| C-9 | **Cyan mouth system:** smile / grin / o, with held shapes and changes only inside the perk and the taunt. The v1 idle "mouth breath" scale is withdrawn (it risked reading as talking). | P2 | §2.1–2.2 |
| C-10 | Cyan stop: **wide alert eyes + smile**, with no heavy lids. The taunt opens on a **gleeful grin + happy squint** (not a sneer). SC1 and P1 lids are softened. | P2 | §2.3 |
| C-11 | Thief stop is **250 → 375 ms (9 f)**: a damped follow-through (overshoot, back-swing, small re-swing, rest). Timings are in ms per part. | P3 | §3.1 |
| C-12 | Celebrate: **one clip for every entry facing.** Frame 0 = a strong FRONT take on the event frame. The back view lasts **83 ms** (it was about 290). The grin hold is **708 ms** (it was 417). | P3 | §3.2 |
| C-13 | Transition rows T5 / T6 / T8 are rewritten. | P1 / P3 | §4 |
| C-14 | Proof round 2: one new thief lane, shown next to proof-v1 lane B and the live lane C. Cyan R2 is shown next to cyan v1 and the live ghost. Only the changed interruption strips are re-rendered, plus two new ones. | brief | §5 |
| C-15 | Cache and engine deltas. | — | §6 |

---

## 1 · P1 · THIEF SIDE WALK (556 ms) + LOOK-AHEAD

### 1.1 Side walk: attitude, trail, arm and one chain (replaces the SIDE column of v1 A2.4 and v2 §3.1; front and back stay v2)

**The read.** A sneaky scurry: the visor leads, the torso leans into travel, and the hood tip and cloak stream behind. Seen side-on,
the figure is one forward-leaning line, running from the trailing hem through the torso to the visor, with the hood tip flying back off the top.

**Two equal steps.**
- The half cycle W1→W3 and the half cycle W3→W1 move the same parts by the same amounts on the same timing.
- The near cloak half swings ±8 and the far half ±5. The near arm swings ±28 and the far arm is not built (v2 M6).
- That near > far difference is the same on both steps, so step 1 ≠ step 2 in outline (the near hem leads on one step and trails on the
  other), while the rhythm stays equal.
- Diagnostic: the half-cycle silhouette-energy ratio is 0.85–1.15 (v1 F6), measured on the render.

Values are in the side forward frame, relative to the parent as in v1 (body rf is absolute). `lag` delays that part's whole curve behind the
W-keys (anim.py `trails`).

| part | W1 f0 (contact) | W2 f4 (passing) | W3 f8 (contact) | W4 f12 (passing) | rhythm | lag |
|---|---|---|---|---|---|---|
| body | **rf +6** · s 1.01,0.985 (v2 squash) | **rf +6** · tf 0,+0.8 | as W1 | as W2 | dip 2×/cycle | driver, 0 ms |
| hood | **rf +4.5** (+3 attitude, +1.5 nod) | **rf +2.0** | rf +4.5 | rf +2.0 | nod 2×/cycle | 1 f = 35 ms |
| hood-tip (`S_hood-tip`, relative to the hood) | **rf −24** [tip thrown back after contact] | **rf −14** | rf −24 | rf −14 | flick 2×/cycle | 3 f = 104 ms |
| near cloak-L | **rf +12** [hem 5.6 back] | rf +4 | **rf −4** [hem 1.9 fwd] | rf +4 | 1×/cycle | 2 f = 69 ms |
| near cloak-L-hem | rf +4 | rf +2 | rf 0 | rf +2 | 1× | 3 f = 104 ms |
| far cloak-R | **rf −1** [hem 0.5 fwd] | rf +4 | **rf +9** [hem 4.2 back] | rf +4 | 1× | 2 f = 69 ms |
| far cloak-R-hem | rf 0 | rf +2 | rf +4 | rf +2 | 1× | 3 f = 104 ms |
| near stub-L (arm) | **rf −28 · tf +1.0** [tip 6.2 fwd] | rf 0 · tf 0 | **rf +28 · tf −1.0** [tip 6.2 back] | rf 0 · tf 0 | 1×, opposite to the near cloak | 1 f = 35 ms |
| visor | h 0.8 | h 0.8 | h 0.8 | h 0.8 | — | — |

**The cloak's constant +4 is its trail.** The cloak mean sits 4° behind the body axis. With the lean, the hem ends up about 4.7 px behind the
collar, which is the drag.

**Hood tip without the separable part** (fallback, on the v1 mesh weights):
- rf −13 at contact and −8 at passing, which is the pinch limit;
- log it as `HOODTIP-FALLBACK`;
- if `S_hood-tip` lands, set the side hood mesh's hood-tip weights to 0, so the tip does not bend twice.

**Ground and lean.**
- The lean lift is part of the POSE: v2 §3.2 rule 2, body t y += 12·sin|rf|, applied on the composed pose. That is +1.25 at rf 6 and
  +1.88 on the start S1 (walk 6 + overlay 3).
- The post-pass cap of 1.5 board px applies only to the post-pass residual.
- Diagnostic: the rear hem corner is ≤ 3 game px off the ground. If it is higher, move up to 2° from body rf to hood rf, keeping the axis about 9°.

**Diagnostics, not gates** (report them; never add motion to clear them):
- silhouette axis (hem-bottom midpoint → hood top) 9° ± 1, averaged over the cycle;
- near stub tip peak-to-peak ≥ 3 game px;
- hood-tip tip peak-to-peak;
- W1 vs W3 outline difference.

**Unchanged:** the start, turn and stop overlays keep their v1/v2 values; they now ride on the new attitude. Front and back walks follow v2 §3.1.

### 1.2 Look-ahead at a turn: a 3/4 head swap (replaces v1 A2.7 Q0 and v1 Part D item 2)

**Timing law** (control stays direct):
- `t_cell` = the frame the walker reaches the turn cell centre, where the turn executes and Q1 f0 plays.
- `t_want` = the frame the engine accepts the queued want.
- **Look-ahead start `t_LA` = max(t_want, t_cell − 139 ms).** 139 ms is the queued-turn window: one cell at 7.2 c/s. The head can never
  lead the body by more than 139 ms.
- **Skip rule:** if t_cell − t_LA < 33 ms (2 display frames), no look-ahead plays and the turn clip carries the new heading.
- **End:** at t_cell, the turn clip's Q1 replaces it. The 3/4 head is never shown after the turn cell.
- **Cancel:** if the want is dropped or changed before t_cell, the head swaps back (or to the new want's variant) on that frame, `stepped`.
- **The body never waits.** The look-ahead reads `want`, `prog`, `walkCells` and `dir` and writes none of them. The walk frame index, the
  root and the turn frame are identical with the look-ahead on or off. This is a hard control defect, checked by counterfactual render.
- **Only on plain walk frames.** No look-ahead plays during start, turn or stop clips (they are ≤ 375 ms and already strong poses). In a
  zig-zag, the second turn therefore has no look-ahead.

**Implementation: baked look-ahead walk variants (LA).**
- Each variant is the full 16-frame walk of that view with only the head changed.
- The engine switches from walk cell k to LA cell k of the same index. That is a matched (a) swap in which only the head differs.
- The head attachment swap is `stepped` on the LA start frame.

| variant | used for | head change (over the walk's head keys) |
|---|---|---|
| **LA-S-cam** | side → D, and side → reverse | `S_hood` → **`hood-34`**, `S_visor` → **`visor-34`** (face turned toward the camera, one eye ≥ 3 px at 1×: plateotty's gate). Hide `S_hood-tip` (`stepped` null) if the 3/4 hood has its tip painted in. |
| **LA-S-up** | side → U | no new art: hood rf −5 (head tips up the maze), visor v 0,+1.8 · h 0.8 |
| **LA-F-L / LA-F-R** | front → L / → R | `F_hood` → **`hood-34`**, `F_visor` → **`visor-34`** turned toward the want · hood t ∓1.0,0 and r ±2 toward the want |
| **LA-F-U** | front → reverse | = LA-F-R (the head always starts the reversal toward screen-right; fixed, so it has no state input) |
| **LA-B-L / LA-B-R** | back → L / → R | no new art: hood t ±1.5,0 toward the want · r ±3 (top toward the want) · hood-tip lags 2 f and swings opposite |

- If plateotty paints only one front 3/4 direction, the other direction is the hood + visor attachments flipped inside the rig. The body
  is not flipped, so its light stays correct. Log the flipped head light as a residual for artotty.
- Side R = flip of side L, as today.

**Attachment names used in this spec.** If plateotty names them differently, rigotty maps them in `file-map.txt` and logs it:
- thief: `hood-34` and `visor-34` in the front and side skins; `hood-tip` on a new slot `S_hood-tip`, drawn directly above `S_hood`, with its
  pivot at the fold from plateotty's pivots;
- the visor clip polygon of each 3/4 hood comes from plateotty (or the visor arrives pre-clipped).

---

## 2 · P2 · CYAN EXPRESSION

### 2.1 Mouth rules (hard for rigotty; checked on the timeline, not by eye)
- **M1 · Shapes:** `mouth-smile` (the default), `mouth-grin`, `mouth-o`, on the `mouth` slot, in the front and side skins. The back view has no mouth.
- **M2 · No talking:** mouth-bone scale is s 1,1 in every loop. The only scale key allowed is ONE monotonic ramp inside a hold (the taunt U2).
  An oscillating mouth scale is a defect. The v1 idle mouth breath (1.015/0.985) is withdrawn.
- **M3 · Hold:** a smile or grin is held ≥ 8 f (267 ms) from its first frame.
- **M4 · The o is an accent:** 3 f (100 ms), at most 5 f; at most one per clip; always followed by a smile or grin held ≥ 267 ms; never
  o → x → o within 1 s.
- **M5 · Where changes can happen:** only inside the perk and the taunt (and in the reactions outside this proof). Every other clip is smile
  from its first frame to its last. No start, stop, turn or float boundary can therefore switch the mouth.
  - The one boundary change is the taunt's entry. It is safe because the float before it is always smile.
  - An interrupt (the ghost is released during the perk grin) cuts one way to smile. This is accepted, because it cannot repeat without a
    new perk.
- Mouth swaps are attachment keys, `stepped`, keyed half a frame early.

### 2.2 Mouth per state and key (cyan frames @30)

| state | frames | mouth | shown for | read |
|---|---|---|---|---|
| idle base C1–C4, blink | whole loop | smile | 1700 ms loop | calm, curious, looking at you |
| scan SC1–SC3 | whole cycle | smile | 1700 ms | "what's that?" |
| perk P1 (crouch) | f0–f11 | smile | — | gathering |
| perk P2 snap | **f11.5 → f14.5** | **o** | **100 ms** | "ooh!" (the surprise) |
| perk P2 hold | **f14.5 → f24** | **grin** | **317 ms** | "ooh, yes!" |
| perk P3 → base | f24 → | smile | ≥ 1 base cycle | pleased |
| start T1–T3 | all | smile | — | "go!" (carried by the eyes) |
| float F0–F3 | loop | smile | continuous | eager travel (eyes lead) |
| turn N1–N3 | all | smile | — | eyes first |
| stop B1–B3 | all | smile | — | alert and playful (§2.3) |
| taunt f0 → f35 | **entry seam → U3** | **grin** | **1167 ms** | gleeful "look at me!" |
| taunt U3 → float | f35 → | smile | — | recovery |
| spook / strike (outside this proof) | — | the o accent per M4, then that clip's shape | — | surprised |

### 2.3 Expression rows changed (replace these rows of v2 §4.1; all other rows stand, including the open eyes and the perk)

| key | read | lid | tilt | p (x, y) | ps | eye | mouth |
|---|---|---|---|---|---|---|---|
| scan SC1 | "hm?" | **0.20** (was 0.35) | **0** (was −4) | 0, 0 | 0.95 | 1.00 | smile |
| perk P1 | gathering | **0.25** (was 0.45) | **+2** (was 0) | 0, −0.2 | 0.90 | 0.97 | smile |
| perk P2 | "ooh!" → "yes!" | 0 | +6 | 0, +0.6 | 1.15 | 1.08 | o → grin (§2.2) |
| stop B1 f0 | **"whoa!" alert** | **0** (was 0.40) | **+4** (was −5) | travel 1.0 | **0.90** (pupils tighten) | **1.08** | smile |
| stop B2 f2 | eyes carry on | **0.05** (was 0.20) | +3 | travel 1.0 | 1.00 | 1.05 | smile |
| stop B3 f4 | "hehe" at you | 0.05 | +5 | 0, +0.5 | 1.10 | 1.04 | smile |
| taunt U1 f3 | **gleeful wind-up** | **0.20** (was 0.50) | **+6** (was −4) | on the thief 0.8 | 1.05 | **1.00, 0.92** (cheek squint) | grin |
| taunt hops | as v2 | | | | | | grin |
| taunt U2 f21–f33 | as v2 | | | | | | grin · mouth s 1.00 → 1.06 (one ramp, M2) |
| taunt U3 | as v2 | | | | | | smile |

- The stop keeps its v1 body squash (B1 s 1.06,0.94). The "whoa" is carried by the body, the wide eyes and the pupils that keep travelling.
- A negative tilt (inner corner down) is now used nowhere in cyan. It is the frown read.
- Blink note (not a motion change): at 3× the closed blink reads as two dark rings. That is an art call for plateotty; at 1× it is fine.

---

## 3 · P3 · THIEF STOP + CELEBRATE

### 3.1 Stop "skid-settle", 9 f = 375 ms @24 (replaces the timing in v1 A2.6 / B1; its X1–X3 values and the v2 re-keys stand)

**Key poses:**

| key | frame | ms |
|---|---|---|
| X1 brace | f0 | 0 |
| X2 overshoot | f2 | 83 |
| X3 back-swing | f5 | 208 |
| **X4 re-swing (new)** | f7 | 292 |
| I1 rest | f9 | 375 |

**X4 values:**
- hood, hood-tip, both cloak collars and both hems: **X4 = I1 + 0.3 × (X2 − I1)**;
- body, visor and stubs: X4 = I1.

This makes a damped spring: 1.0 (X2) → about −0.45 (X3) → +0.3 (X4) → 0.

Per part:

| part | lag behind the X-keys | overshoot peak | back-swing peak | re-swing peak | at rest |
|---|---|---|---|---|---|
| body (response bone) | 0 | the brace IS f0 | 208 (rise, s 0.99,1.015) | — | 292 |
| hood (response bone) | 0 | 83 | 208 | 292 | 375 |
| stubs | 1 f = 42 ms | 125 | 250 | — | 333 |
| cloak collars | 1 f = 42 ms | 125 | 250 | 333 | 375 |
| cloak hems | 2 f = 83 ms | 167 | 292 | merges into the landing | 375 |
| hood-tip | 2 f = 83 ms | 167 | 292 | merges into the landing | 375 |

**Rules:**
- **Every part reaches I1 exactly at f9, with an ease-out** (no velocity into the rest). From 375 ms the idle clock restarts at I1 (v2 engine
  delta 1), so the rest pose is stable and only the idle breath moves.
- Diagnostic: f9 = idle f0 within 0.5 px.
- In the side view, X1 body rf −3 now brakes from the walk's +6: a 9° throw-back on the release frame, carried by response bones only.
- The (c) mix (T6) stays as v2: soft bones start from the nearest walk bucket with weights 0.5 / 0.8 / 1.0.
  - Because the walk now trails, the first frames show the cloak and hood tip swinging FORWARD from behind. That is the follow-through the user asked for.
  - The mix covers the collars as well (proof D11 is adopted).
- **Input stays direct:** any input during the stop cuts to the start on the input frame (T2/T7). The longer stop never delays control.

### 3.2 Celebrate "take + fast swish + grin": one clip for every entry facing, 30 f = 1250 ms @24 (replaces v1 A2.8 schedule + timing)

**View schedule** (the same for E = D, L, U, R; RG-C5: one clip for every cash-out and every facing):

| frames | ms | view | pose |
|---|---|---|---|
| **f0–f1** | **0–83** | **front** (a `stepped` view snap from any facing on the event frame) | **K0 take** (f1 = moving hold s 1.07,0.93) |
| f2 | 83 | front | K0b pop |
| f3–f4 | 125–208 | side L | SPIN (v1 values; ground post-pass ×0.61 stands) |
| **f5–f6** | **208–292** | **back** | **K2 flare straight on f5** (no ramp) → moving hold (cloak-R r +18 → +15, hood-tip r −6 → −7) |
| f7 | 292–333 | side R (flip) | SPIN with both cloaks rf +12 (the cape still coming round) |
| **f8–f25** | **333–1042** | **front** | **K3 grin hold, 708 ms** |
| f25–f30 | 1042–1250 | front | settle → I1 |

- **Facing away: 2 f = 83 ms** (≤ 120 ✓; it was about 290).
- The whole spin takes 208 ms (it was 458).
- Grin screen time: 708 ms of hold plus the fade in the settle (it was 417).

**K0 · f0 take (front, the event frame; the strongest silhouette change in the clip):**

| part | K0 f0 | K0b f2 (pop) |
|---|---|---|
| body | **s 1.08,0.92** [top −4.4, squash about the base] | s 0.96,1.05 |
| hood | t 0,−0.8 | t 0,+0.8 |
| hood-tip | r −3 (lags) | r +2 |
| visor | **h 0.45 · v 0,0** (happy squint: both eyes squeeze, the smile stays in the glow) | h 0.6 |
| cloak-R / cloak-L | r −5 / +5 (flare out) · hems −3 / +3 | r −2 / +2 · hems 0 |
| stub-R / stub-L | **r −38 / +38 · s 1.10** [both arms flung out and up: "yes!"] | r −20 / +20 · s 1.05 |

**K3 · f8 → f25 (front):** v1 K3 plus the v2 stub-R −26, with these moving holds (each one-way, no back-and-forth):
- hood r −10 at f8 (landing overshoot) → −8 at f10 → −9 at f24;
- visor v +3.0,+0.5 · h 0.45 → **h 0.35 at f14** (the smug squeeze) → **v +3.8 at f18–f21** (the eyes slide further: "heh"), ease-in-out, then held;
- cloak-R second swing +4 at f8 → −2 at f12 → 0 at f16, with the hem lagging 3 f; stub-L r +8.

**Settle f25 → f30:** hood r −9 → −2.5 at f28 → I1 at f30; visor h 0.35 → 1.0 at f28 and v +3.8 → +2.5.

**Diagnostic:** the xor between f0 and the pre-event frame is large at 1×, because the take is on the event frame. The proof-v1 dead beat was
67 ms at ≤ 2 px².

---

## 4 · TRANSITIONS (only the rows that change in v2 §5)

| # | boundary | v3 |
|---|---|---|
| T5 | thief walk → turn | **LA variant swap** (§1.2, ≤ 139 ms, matched (a), head only) → (a) view swap into the turn clip at the turn cell. It replaces the Q0 visor offset. |
| T6 | thief walk → stop | (c) **DECIDED**, 4 variants × **9 f** (§3.1). |
| T8 | thief walk / idle → celebrate | (a) **view snap to the FRONT K0 on the event frame, from any facing.** One clip. |
| T4, T11 | — | (c) **DECIDED**, values as v2. |
| T-LA-x | LA → walk (want cancelled) | (a) matched head swap back, `stepped`, on the cancel frame. |

---

## 5 · PROOF ROUND 2: the comparison rigotty renders (a delta on v2 §6 and proof v1)

**Set-up.** The same as proof v1: plate, lanes (D2), camera and scale (D1: one scale, 22.5 px per tile), 60 fps output, 1× and native 3×, the
engine-exact frame selection, and v1 Part D switch-offs.
- Output goes to `output/cast-expressive-20260924/proof-r2/`, with `PROOF-R2.html` (side-by-side playback, loop, 0.25×, frame step, the 1×/3× toggle).
- Labels in the frame:
  - `GRADE C · CYAN 2.00 t · WALK 556 ms (DECIDED)`;
  - ▲ on input frames;
  - ◆ on the LA start frame;
  - ● on the turn-cell frame.

**Same script, same event frames.** The thief and cyan scripts are proof-v1 §6.2 lane B and §6.3, with inputs on the SAME 60 fps frame numbers
as `proof-v1/build/timeline.json`.
- Where round 2 clips are longer or shorter (the stop is 375 ms; the celebrate schedule changed), the following idle absorbs the difference,
  so every later event still fires on its v1 frame and the panels stay in sync.

**Thief main: three panels.**

| panel | content |
|---|---|
| proof-v1 lane B | the existing v1 frames at 556 ms, re-composed and not re-rendered |
| **R2** | the new lane at 556 ms |
| LIVE lane C | as in v1 (D22) |

- 1× and 3× (the live lane at 3× is an upscale and is labelled as such).
- The script's look-ahead is L → D at the corner, so it shows LA-S-cam.

**Cyan main: three panels.** Proof-v1 cyan | **R2 cyan** | live Blender ghost. The script is v1's: perk, start, float, turn (c), taunt, stop, idle.
The mouth shows smile, o, grin, grin, smile.

**Interruption strips: only the ones that changed.** Each is 1× + 3×. Where a v1 strip exists, it plays next to the R2 strip.

| id | case | why it changed |
|---|---|---|
| I-4 | turn with the walk at W3 on the turn cell | LA + new side walk |
| I-5 | second turn within 250 ms (zig-zag) | shows that the LA is blocked during the turn clip |
| I-6 | stop at turn f3 | 9 f stop |
| I-7 | release at start f3 | 9 f stop |
| I-8 | walk W2 → stop | (c) only now, with v1 (c) beside it |
| I-9 | cash-out while walking L at W2 | front K0 take on the event frame |
| **I-15 (new)** | want registered, then changed to another direction 70 ms later | the LA swaps head variants, then the turn; the body frames are identical to the no-LA counterfactual |
| **I-16 (new)** | cash-out while walking U | a back view snaps to the front take on the event frame |
| I-12 | cyan stop at turn f2 (D14) | new stop face |
| I-13 | cyan float → stop at F3 | new stop face |
| I-14 | cyan junction during a taunt | grin taunt, U1 without the sneer |

I-1/2/3/10/11 are not re-rendered: their motion is unchanged. The cyan mouth change in I-10/11 is visible in the cyan main lane.

**Face card (a still, 1× and 3×, on the plate):**
- cyan front + side: smile, the perk "o", the perk grin, the taunt U2 grin, the stop B1;
- thief: profile head vs `hood-34` in the side view, and the front head vs `hood-34`.
It answers one question: do the mouths and the 3/4 eye read at 45 px?

**Judged on (animotty + the user; numbers are diagnostics):**
1. **Walk feel at 1× over ≥ 2 cycles:**
   - Does the side thief travel forward?
   - Do the hood tip and cloak trail?
   - Is the arm swing clearly visible?
   - Do head, torso and cloak move as one?
   - **Does it limp?** Both steps must feel equal.
2. **Personality:**
   - The thief visibly looks ahead before the corner.
   - The celebrate reads on frame 0 and the grin dominates.
   - Cyan reads curious (smile) and enthusiastic (the perk and taunt grins); the stop reads alert and playful.
3. **Readability at 1×:** the mouth shapes, the 3/4 eye, and the take.

**Hard, as v2 §0.1, plus:**
- every ▲ frame = its first changed frame;
- the LA counterfactual: root, walk index and turn frame are identical with LA on and off;
- M1–M5 hold on the cyan timeline (a script check: no mouth change outside the perk and taunt, holds ≥ 8 f, the o ≤ 5 f).

**Budget and box.** $0 of fal (rendering only). Heavy renders never overlap the S45 measurements: `render_frames.mjs` keeps its
QUIET-BOX exit-3 guard.

---

## 6 · LIMITS (unchanged) + cache + engine deltas

**Limits:**
- The thief's input is never delayed. The root is never keyed. (c) never touches the response bones. The LA and the longer stop are
  presentation only and interruptible.
- **RG-C5:** celebrate is ONE clip for every cash-out and every facing. The taunt aim is by screen side only. No clip reads a stake, win,
  streak or balance.
- No legs.
- The engine switch-off list (v1 Part D) is unchanged. The LA variants inherit the **walk** row, and the 9 f stop keeps the stop row.

**Cache (thief cells; codotty measures against S45's 12 MiB per figure):**

| change | cells |
|---|---|
| stop 6 → 9 f × 3 views | +9 |
| T6 (c) 4 × 9 f × 3 views, was 72 | +36 |
| LA variants: 6 × 16 (S-cam, S-up, F-L, F-R, B-L, B-R; F-U reuses F-R) | +96 |
| celebrate: 3 entries × 30 → 1 × 30 | −60 |
| **net** | **+81** |

Cyan cell counts are unchanged (the mouths are baked into existing cells).
If the budget refuses, cut the LA-S-up and LA-B-L/R variants first (−48; those views have no new art), and keep LA-S-cam and LA-F-L/R.

**Engine deltas for codotty** (presentation only, behind the flag; v2 deltas 1–5 stand, and delta 6 resolves to `WALK_CELLS_PER_CYCLE` = 4):
- **(7) Look-ahead:** swap the walk sheet to the matching LA variant at the same walk cell index per the §1.2 timing law. It is read-only on
  `want`/`prog`/`walkCells`/`dir`, never plays during start/turn/stop clips, and always ends at the turn cell.
- **(8)** The thief stop clip is 375 ms (this set only) and stays interruptible by input.
- **(9)** Celebrate uses one clip; the per-E lookup is removed. The post-clip facing is D (v1 D3).
- **(10)** Optional: start the cyan perk insert only if the ghost is not due to be released within 867 ms. Without it, M5's one-way
  interrupt applies.

## 7 · Open for the user (one question)
**Side walk face.** Outside the look-ahead, the side walk keeps the profile hood (a 2 px visor), as directed. If round 2 still reads
"faceless" on left/right travel, the next step would be to run the whole side walk on `hood-34` (a face cheated toward the camera, a common
2D side-view convention). The look-ahead toward the camera would then move to the full front face on the turn. That is not built now.
