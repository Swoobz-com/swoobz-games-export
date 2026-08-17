# REF-MOTION-AND-ART — what Tim's reference cut actually contains, measured

Written 2026-08-17. Research only — **no game file was touched**. Every number below was
measured; nothing here is an adjective standing in for a measurement. Where I could not
measure something I say "not measured" rather than estimate.

---

## 0. WHAT THE FILE IS (facts first)

`swoobah-man/input/motion and art/motion and art-1.mp4`

| | |
|---|---|
| resolution | **3840 × 2160** |
| frame rate | **30 fps exactly** (`r_frame_rate 30/1`) |
| length | **64 frames = 2.136 s** |
| bitrate | 26.93 Mbit/s, h264, yuv420p |
| audio | AAC present, **not silent** — mean −22.8 dB, max −8.4 dB |
| content | **Super Mario Party, board-game mode**, the dark wet-stone causeway board |

It IS Super Mario Party — the source inference was right. What matters is that Tim did not
send the trailer: he cut **one shot** out of it, and it is the single most relevant shot in
the whole trailer for this game — a character walking a **narrow causeway of walkable stone
suspended over dark nothing**, which is structurally our lava field.

**The 4K is an upscale, not a native render.** The source is a 1080p60 trailer; this is
2× up and re-timed to 30 fps. `crop-feet-NO-shadow-NO-outline.png` shows the interpolation
plainly. **Consequence: colour and luminance measurements are valid; edge-sharpness and
fine-detail measurements are not**, and I have not made any.

**Structure — one cut, between f04 and f05** (normalised inter-frame distance d = 60.96,
frac40 = 0.522; every other frame pair is sustained camera motion, not a cut):

- **Shot A — f01…f04** (4 frames): the dice result. **Camera static** (phase-correlation
  peak 0.70, dx = dy = 0). Confetti burst, large character cut-in.
- **Shot B — f05…f64** (60 frames, 2.00 s): the walk. **Camera tracks the character.**

Frames are numbered `f01`–`f64` as shipped in `output/motionref/`. The tracking montage
`track-verify-luigi-runcycle.png` is labelled with 0-based indices, so its label *N* = file
`f(N+1)`.

### Method

`ffmpeg` 8.1.1 + numpy/PIL. All 64 frames extracted at native 3840×2160 PNG (no
intermediate compression). Cut detection by the normalised method (contrast-stretch on the
1st/99th percentile, then mean |diff| against a local median). Palettes by k-means (k = 9,
seeded, 50 iterations) over full-resolution pixels. Luminance is sRGB relative luminance;
contrast ratios are WCAG `(L1+0.05)/(L2+0.05)`. Saturation is HSV S.

Character tracking is a **seeded local-window colour tracker, visually verified frame by
frame** in `track-verify-luigi-runcycle.png` — a global colour mask was tried first and was
contaminated by moss and the green action discs, so its numbers were discarded.

---

## A. TRANSFERABLE — ranked by visual payoff per unit of risk

### A1. THE LUMINANCE LADDER IS INVERTED. This is the finding. 🔴 needs Tim

**Measured** (`f63-MEASURED-NATIVE.png`, ROI boxes drawn in `f63-ROI-boxes.png`, all
coordinates in 3840×2160 space):

| surface | hex | L | box |
|---|---|---|---|
| STAR — the goal | `#dcba34` | 0.5058 | (2330,700)-(2500,830) |
| action disc | `#a2bcad` | 0.4666 | (2430,1560)-(2620,1650) |
| **WALKABLE causeway** | `#70859d` | **0.2265** | (1640,1440)-(1980,1520) |
| treasure chest | `#896e54` | 0.1711 | (200,1600)-(500,1750) |
| background rock | `#374854` | 0.0609 | (400,300)-(900,600) |
| **wall face (non-walkable)** | `#2f4a47` | **0.0596** | (1600,1020)-(1900,1120) |
| **character body** | `#294251` | **0.0496** | (1880,1230)-(1980,1320) |

> **Mario Party's walkable surface is 3.80× the luminance of its walls** (2.52:1 WCAG).
> The character is the **darkest** thing in frame, standing on the **brightest large**
> surface.

Swoobah Man, from `js/game.js` `PAL`:

| surface | hex | L |
|---|---|---|
| cast body `CAST_PAL.chaser` | `#F2EEE4` | 0.8563 |
| player / GATE | `#FFE7D6` | 0.8327 |
| `wallLit` (lava rim) | `#ffc46b` | 0.6180 |
| `orb` (coin) | `#f0b542` | 0.5197 |
| **`wall` — THE LAVA POOL** | `#f4671b` | **0.2901** |
| **`floor` — THE WALKABLE CAUSEWAY** | `#2b2329` | **0.0188** |

> **Our wall is 15.43× the luminance of our walkable floor** (4.95:1).

**The two games are inverted by a factor of 58.6× in this ratio.** And it is not a small
region: `js/maze.js` is **724 wall cells of 1250 = 57.92%** of the board.

**What this costs us, measured, not asserted:** our cast `#F2EEE4` against the lava's lit
rim `#ffc46b` is **1.36:1**. Mario Party's character against the surface it walks on is
**2.78:1**. That 1.36:1 *is* the "cast reads as a blob" defect, as a number.

**The change:** raise `PAL.floor` and lower `PAL.wall`/`PAL.wallLit` so the causeway becomes
the lit surface and the pool becomes cooled crust. `PAL.wallMass` `#7a2d12` (L 0.0606) is
already almost exactly Mario Party's wall value (0.0596) — **the cooled-crust colour we need
is already in the palette**; the pool is simply winning the frame.

**Cost:** palette constants in `js/game.js:602` and `:634`, plus a re-tint or re-roll of
`output/lavatiles/`. **Risk: HIGH** — this is the art Tim just approved and it fights "use
this art 100%".

**Gate it must pass:** the dead-coin bound. ⚠ **These interact and it is not free.**
`orbDead` `#4d5a66` (L 0.0985) currently sits on `floor` L 0.0188 at ~2.5:1. If the floor
rises toward L 0.10 the dead coin goes to **~1.0:1 and disappears**. Under this change the
dead ramp must invert too — dead coins become **dark on a light causeway**, which is exactly
what the session-9/11 "two values on the coin's face" prediction already asks for. Also
`_qa-xray`, `_qa-povverify`, `validate.mjs`.

**I am not recommending this as a decision.** Both options are costed in §D below.

---

### A2. THE GAME HAS NO BRIGHT ACCENT AT ALL — cheapest real win

Fraction of frame above a luminance threshold:

| | L > 0.78 | L > 0.90 |
|---|---|---|
| Mario Party cut (mean of 64 frames) | **1.49%** | **0.56%** |
| Swoobah board `BOARD-COARSE-field2-mid-DEVICE.png` | 0.25% | **0.03%** |
| `map new.jpg` (Tim's own reference) | 0.00% | 0.00% |

We have **18.6× less** top-end light than the reference. And of Mario Party's `L>0.78`
pixels in f63: **38.1% is HUD, 23.1% is within 3 core-radii of the star, 40.4% is the board
(route line + disc rims)** — i.e. essentially all of it is *the goal or the way to it*.

On our board the brightest thing on screen is the **"PLACE A BET" UI plate** — see the third
panel of `panels-SWOOBAH-board.png`, which is almost entirely black except that text.

**The change:** spend ~0.5–1.0% of frame area at L > 0.90 on the GATE beacon and the coin
highlight (`PAL.orbHi` `#ffdc91`, L 0.745 — currently below the 0.78 line). This is
**additive, needs no new art**, and does not touch the lava.

**Cost:** low. **Risk: low.** **Gate:** `validate.mjs`, `_qa-xray`, `_qa-rgc5` (the accent
must be a module constant and must not scale with session value).

---

### A3. THE CHARACTER IS SEPARATED BY VALUE ALONE — no outline, no contact shadow

I expected an outline or a grounding shadow. **There is neither.** See
`crop-feet-NO-shadow-NO-outline.png`: the bright route line runs **unbroken beneath Luigi's
shoes**. No ellipse, no darkening, no ambient occlusion. `crop-luigi-separation.png` shows
no ink line anywhere on the silhouette.

The entire separation mechanism is **2.78:1 value contrast, dark figure on light ground**,
plus two small near-white gloves as accent.

**The change:** stop trying to fix cast legibility with outlines or shadows and fix it with
**value**. Under today's palette that means the cast must go **darker**, not lighter —
today's `#F2EEE4` (L 0.856) is competing with `wallLit` (L 0.618) at 1.36:1. This is the
cheap version of A1 and can be done **without touching the lava**: re-value `CAST_PAL`
(`js/game.js:3167`) so bodies land near L 0.05–0.12 against the lava rim.

⚠ But note the trap: a dark cast on today's **dark** causeway (L 0.0188) would then vanish
against the floor. **A3 only works standalone if the cast is dark against the LAVA and light
against the FLOOR — which needs two values on the sprite**, the same structural answer as
the dead coin. Doing A1 first makes A3 trivial.

**Cost:** medium. **Risk:** medium. **Gate:** `_qa-xray`, `_qa-cast-metric`, `validate.mjs`.

---

### A4. THE GOAL GLOWS — and our beacon is in the right family; here is the calibration

Star measured in `f63-MEASURED-NATIVE.png` (peak at 2362,804), crop in
`crop-star-glow.png`:

| | value |
|---|---|
| peak luminance | **L 0.9761** (bright, but **not clipped**) |
| core equivalent radius | **122 px** = 3.18% of frame width |
| core mean L (r < 40 px) | 0.7408 |
| L at 1.15 core-radii | 0.3774 |
| L at 2.14 core-radii | 0.1245 |
| local background | 0.1055 |
| **core : background** | **7.0 : 1** |
| **glow reach** | decays into background by **~2.2–2.5 core radii** |

**Verdict on our beacon:** the shipped GATE beacon is the **right idea and the right hue
family** (white-hot `#FFE7D6`, L 0.833 — comparable to the star's 0.74–0.98 core). What we
lack is **area**: at 0.03% of frame above L 0.90 we cannot be producing a 7:1 core over
2.5 radii of falloff. Not enough to call it "too subtle" with certainty because I did not
measure the shipped beacon's own radial profile — **that is the one measurement I'd add
next**, and it is cheap: run the beacon's instrument and compare against the table above.

**The transferable spec, if we take it:** goal glow reaches **2.5× its core radius**, holds
**7:1 over local background at the core**, and falls to background by 2.5 R. All three are
module constants — RG-C5 safe by construction.

**Cost:** low. **Risk:** low.

---

### A5. THE BOARD IS BYTE-IDENTICAL AT REST — the reference *validates* our law

This is the measurement I least expected. Over the static-camera stretch f01→f04:

| pair | pixels **bit-identical** | > 8 levels |
|---|---|---|
| f01→f02 | **94.54%** | 1.46% |
| f02→f03 | **95.34%** | 1.32% |
| f03→f04 | 91.92% | 3.13% |
| f01→f04 (0.100 s) | 89.75% | 3.40% |

And the change is **spatially concentrated**: on a 6×8 grid, the right **five eighths of the
frame changed by 0.0%** — completely frozen. `idle-change-f01-to-f04.png` shows exactly what
moves: **the confetti flecks and the character. Nothing else.**

No ambient shimmer. No lava-style glow pulse. No water animation. No torch flicker. The
stone, the discs, the chests and the route line are **frozen**.

**So `validate.mjs:2209` (PROTECT #6, byte-identical settled board) and `validate.mjs:2498`
(NO IDLE LOOP, zero `infinite`) are not a handicap relative to this reference — the
reference obeys the same rule.** Whatever we take from this video, we do **not** need to
relax the idle-loop law to get it, and I am not asking for it.

**Cost: zero. This is a "keep doing what we are doing".**

---

### A6. CADENCE — 0.400 s per space, and it is a RUN CYCLE, not a hop

Read off the step counter above the character's head (4 → 3 → 2 → 1), corroborated at the
higher time resolution of the 60 fps source of this same shot, where the decrements land
**exactly 24 frames apart, twice**:

- **24 frames @ 59.94 fps = 0.4004 s per space = 2.50 spaces/second.**
- In Tim's 30 fps cut the same decrements are 10–12 frames apart (±1 frame read granularity)
  — consistent.

**Swoobah Man moves at 9.47 tiles/s** (`js/tables.js:16`, `BASE_PX_PER_FRAME 1.25` at
60.606 Hz, TILE 8) **= 0.1056 s/tile. We are 3.79× faster per cell than the reference.**

And the locomotion is **not** a per-space hop — `track-verify-luigi-runcycle.png` shows a
continuous striding run cycle across 30 verified frames. Camera-detrended vertical bob of
the tracked cap over the clean stretch:

- peak-to-peak **42.4 px**, std 12.1 px, on a ~600 px figure → **7.1% of body height**
- period ~7.6 frames @ 30 fps → **3.95 bobs/s** → **1.58 bob cycles per space**

**The transferable part is the discipline, not the cycle** (see B4): amplitude **≤ ~7% of
body height** is the reference's own ceiling for a *walking* character, and it is the number
to hold any future lean/settle against.

---

### A7. THE PALETTE IS A SINGLE-HUE VALUE RAMP + a tiny warm accent

k-means (k = 9) on f63: **six clusters lie between hue 191° and 209° — an 18° spread —
and cover 88.7% of the frame.** Their luminances form a near-geometric ladder:

`0.0115 → 0.0265 → 0.0547 → 0.0986 → 0.1897 → 0.3880 → 0.6882`

— **≈1.95× per rung, 7 rungs, a 60× total span.** Two warm accents (hue 27–35°) take 5.3%.

Our board is already correctly **one hue family** (all 9 clusters between hue 1.7° and
39.1°) — that part we do right. What differs is that **four of our clusters sit at
S 0.807–0.845 and together are 47.9% of the board**, so the ramp is expressed in saturation
rather than in value.

**The change:** hold the hue discipline, and re-express the lava ramp as **~2× luminance
steps at falling saturation** rather than as one saturated value. Same art, different rungs.

**Cost:** low-medium (it is a re-tint of `output/lavatiles/`). **Risk:** medium.

---

## B. NOT TRANSFERABLE — and why. Do not let the next session try these.

### B1. The confetti burst — PARTICLE SYSTEM. Banned, totally.

f01–f04 contain a burst of ~60 individually-tumbling coloured flecks (clearly visible in
`idle-change-f01-to-f04.png` — they are most of what moves). This is the celebratory
particle slop the house rules ban outright (`swoobz-motion-philosophy`,
`swoobz-game-feel`). **It is also the single loudest "Mario Party" signal in the clip**, so
name it now: **we are not taking it.**

*Is there a legal bounded version?* Only a degenerate one — a fixed, authored, non-random
shape that plays once and stops is not a particle system. But it would be a **drawn sprite**,
not a burst, which is B2.

### B2. The star's radiating spikes — an authored sprite, and that part IS legal

Careful distinction. The star's ray field (`crop-star-glow.png`) is **not** particles — it
is a fixed anisotropic starburst drawn behind the object. That is a drawn shape and is
legal. **But** there are also a handful of small independent twinkle dots around it, and
those are particles. Take the drawn burst, refuse the twinkles.

### B3. The disc shine and any ambient board motion — does not exist. Nothing to take.

I had expected to have to rule out an ambient shimmer here. **There is none to rule out**
(A5): the discs, the stone and the route line are bit-identical between frames. This entry
exists so nobody goes looking for a shimmer in this clip and "finds" one.

### B4. The run cycle — cannot transfer at our speed. This is the 37.9-bobs trap again.

Mario Party: **2.50 spaces/s** with a **3.95 Hz** leg cycle = **1.58 cycles per space**.
Swoobah Man: **9.47 tiles/s**.

- Copy "1.58 cycles per cell" → **14.96 cycles/second**. Unwatchable; this is precisely the
  failure the HANDOFF session-10 lesson records.
- Copy the absolute 3.95 Hz → **0.42 cycles per tile**: the figure crosses 2.4 tiles per
  stride and reads as **skating**, not running.

**There is no scaling of this cycle that works**, because our speed is 3.79× the
reference's. A 24×24 sprite at 29.5 CSS px cannot carry a legible stride at 9.47 tiles/s
anyway. **Motion must be state-driven — lean into travel, squash on start/stop/turn — as the
brief already requires. Nothing in this clip changes that.**

### B5. The painted route line — does NOT generalise to our maze. (Coordinator's suspicion: confirmed.)

Measured: the route stripe peaks at **L 0.844** against causeway L 0.2265 — **3.7× brighter
than the surface it is painted on**, half-peak width ~236 px.

It works because Mario Party's board is a **single track**: the line has one unambiguous
direction to point, so it doubles as a route *and* an arrow. Our maze is a Pac-Man field
where **every corridor is walkable and every junction is a real choice** — a line down every
corridor is not a route, it is a second floor texture, and it would tell the player nothing
they cannot already see.

**Do not build this.** The generalisable residue is A1 (the walkable surface is a distinct,
brighter material) — that survives; the *line* does not.

This also means the drawn route is **not** an alternative to the GATE beacon. The beacon
solves a problem Mario Party never has: our goal is off-screen 71.3% of the route, and
Mario Party's board fits its goal and its player in one frame.

### B6. The large character cut-in at f04 — a 3D composited overlay, wrong register

The oversized foreground character in `f04-cut-boundary-NATIVE.png` is a rendered 3D figure
composited over the board at a different scale and camera. We have a 24×24 pixel-art cast
and a 2D canvas; the equivalent would be a giant sprite blit that would read as an asset
error, not a flourish.

### B7. Everything 3D — the oblique board, the parallax, the tracking camera

The clip's depth is real geometry. Also: **I could not measure the camera numerically** —
phase correlation collapsed to peak 0.015–0.021 across shot B because the move is a 3D orbit,
not a translation. So there is no camera number here to copy even if we wanted one. Our
`CAM_Z 1.62` follow camera was tuned against our own board and this clip gives no evidence
to retune it.

### B8. Anything that would scale with money — RG-C5

Nothing in the clip ties presentation to stake (it is not a money game), so there is no
positive lesson here — but note the star flourish fires on **acquiring the goal**, and in our
game the GATE is a cash-out. Any beat we take from A4 must be **identical regardless of
balance, streak, multiplier or session value**, drawn by a function that is zero-param
w.r.t. session state, with timings as module constants. `_qa-rgc5.mjs` measures this.

---

## C. THE ONE THING

> **Give the causeway the light. Today the one surface the player may never touch is 15.43×
> brighter than the one surface they live on; in the reference that relationship is inverted
> — the walkable stone is 3.80× brighter than the wall.**

**What it does to the frame:** the board stops being a glowing orange field with black
cracks and becomes a **lit path through a dark, cooled mass**. Concretely: the player's eye
lands on where they can go instead of where they can't; the cast stops competing with the
lava rim at 1.36:1 and gets the reference's 2.78:1 for free; the coins sit on a lit surface
instead of hiding in a dark one; and the GATE beacon finally has somewhere dark to be bright
against.

**Why I believe it despite it fighting "use this art 100%":** it is not my taste against
Tim's. **`map new.jpg` — the reference Tim himself gave us for this board — is 85.5% below
L 0.10 and has 21.9% of its pixels above S 0.70. Our board is 57.1% below L 0.10 and 50.8%
above S 0.70.** On both axes our board is the outlier, and Tim's own reference sits between
our board and Mario Party. **This video is asking for the same thing `map new.jpg` already
asked for.** The change is arguably a return to his direction, not a departure from it.

---

## D. THE TRADE, BOTH OPTIONS COSTED — for Tim, not a recommendation

**Option 1 — keep the lava exactly as approved.** Cost: zero art. We then buy legibility
only with A2 (bright accent) and A3 (re-value the cast, which needs two values per sprite
because the cast must read against both a bright pool and a dark floor). The 1.36:1 cast
defect is *mitigated*, not removed, and the dead-coin problem is untouched.

**Option 2 — cool the pool, light the causeway (A1).** Cost: palette constants
`js/game.js:602`/`:634` plus a re-tint or re-roll of `output/lavatiles/` (the tiles are
bake-once-blit-window, so there is **no per-frame cost** either way). The cast fix, the
dead-coin fix and the beacon all become easier because they stop fighting the board.
**Risk: it changes the look Tim approved today, and the dead-coin ramp must be inverted in
the same commit or dead coins vanish.**

The measured middle: `PAL.wallMass` `#7a2d12` (L 0.0606) is already within 2% of Mario
Party's wall value (L 0.0596). **A version of option 2 exists where the cooled crust becomes
the dominant wall material and the bright `#f4671b` pool survives as the accent it is in
`map new.jpg`** — that is probably the cheapest honest route, and it keeps Tim's art.

---

## E. WHAT I COULD NOT MEASURE

- **Camera motion, numerically.** Phase correlation failed across shot B (peak 0.015–0.021);
  the move is a 3D orbit, not a translation. Not measured.
- **The contact shadow, quantitatively.** Same-row comparison is invalid because the causeway
  is oblique. Resolved by direct inspection instead — `crop-feet-NO-shadow-NO-outline.png`
  shows there is **no shadow to measure**, which answers the question, but I have no number.
- **Anticipation frames before a move, and settle/overshoot after.** The clip is 2.136 s and
  begins with the character **already moving**; it contains no start-from-rest and no
  arrival-and-settle. **Not measured — the footage does not contain it.**
- **Idle behaviour of a stationary character.** Toadette is on screen from ~f30 but the
  camera is moving throughout shot B, and shot A's static stretch is only 4 frames and she is
  tiny in it. I could not separate her motion from the camera's. **Not measured.** (A5 still
  holds for the *board*, which is what our idle-loop law governs.)
- **How a turn reads.** The character walks a straight causeway for the whole clip. **Not in
  the footage.**
- **How a number appears when it changes.** The step counter decrements 4→3→2→1 and the coin
  totals never change in these 2.136 s. I measured the *interval* between decrements but not
  the *transition* — at 30 fps with a moving camera I could not isolate whether it scales,
  pops or cross-fades. **Not measured.**
- **The shipped GATE beacon's own radial profile**, which is what A4 needs to conclude
  "too subtle / about right / too strong". I measured the reference side only. **This is the
  cheapest next measurement.**

## F. EVIDENCE — `output/motionref/`

Native 3840×2160 frames are shipped unmodified so every ROI coordinate above can be checked.

| file | what it proves |
|---|---|
| `contact-sheet-all-64-frames.png` | the whole cut, frame-numbered (0-based labels) |
| `f01-static-confetti-NATIVE.png` | shot A, static camera, the confetti burst |
| `f04-cut-boundary-NATIVE.png` | last frame before the cut; the 3D character cut-in |
| `f21-walk-NATIVE.png`, `f40-approach-NATIVE.png` | shot B, the walk |
| `f63-MEASURED-NATIVE.png` | the frame every ROI number comes from |
| `f63-ROI-boxes.png` | the ROI boxes drawn, so placement is checkable (2 small boxes missed and their numbers were discarded) |
| `panels-MARIOPARTY-f63.png` | original / S>0.70 / L>0.78 — the brightest pixels are the goal and the route |
| `panels-SWOOBAH-board.png` | same treatment on our board — S>0.70 is the entire lava field |
| `panels-MAPNEW-reference.png` | same on Tim's own reference |
| `idle-change-f01-to-f04.png` | the board is bit-identical; only confetti and character move |
| `track-verify-luigi-runcycle.png` | the verified track — a run cycle, not a hop |
| `crop-feet-NO-shadow-NO-outline.png` | no contact shadow, no outline, route line unbroken |
| `crop-star-glow.png` | the drawn ray burst vs the twinkle particles |
| `crop-luigi-separation.png` | separation is value only |
