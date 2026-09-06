# MOTION-QC S35 — "de animatie ziet er chunky uit", measured

*Animotty, 2026-09-06. Diagnosis only: nothing under `js/` or `assets/` was touched. Every number below
was measured in a REAL headed Chrome on the running game (`node serve.mjs 5197` → `/boardxl.html`,
viewport 1600×900) or off the shipped sheets. The instruments are committed next to their output:
`output/motion-qc/mqc-sheets.mjs` (H3), `mqc-live.mjs` (H1/H2/H5/H6), `mqc-zoom.mjs` (the strips),
`mqc-amp.mjs` (cycle amplitude). Raw data: `output/motion-qc/{sheets-H3,live,zoom}.json`.
Contact strips a human can read: `output/motion-qc/zoom-*.png`, `strip-*.png`.*

## 0 · The one-line answer

**The characters do not animate while they walk — they are rigid blobs sliding along the lanes — and
then the S34 clips fire and change up to 54 % of the silhouette between two adjacent frames.** There is
no middle register. Measured, the walk cycle moves the thief **1.44 px over a whole 1.25 s cycle**; the
ghost `strike` moves **9.4 px and 58 % of its area in 500 ms across 12 frames**. That binary — dead,
then strobe — is what "chunky" is. Frame rate is *not* the problem (119 fps, p95 16.6 ms).

## 1 · The measuring conditions

| | measured |
|---|---|
| canvas | 1568 × 746, **devicePixelRatio 1**, no DPR upscale |
| one square | **19.185 px** on screen |
| thief drawn box | **62.9 px** from a 256 sheet → **4.07× downscale** (visible body ≈ 48 px) |
| warden drawn box | **67.2 px** from a 256 sheet → **3.81× downscale** |
| ghost drawn box | **71.0 px** from a 128 sheet → **1.80× downscale** |
| display | **119.3 fps** (a 120 Hz panel). Tim's refresh rate is **not** verified — see H1. |

## 2 · The hypotheses, each with its number

### H1 · Frame-rate quantisation — **REJECTED as posed, real in a narrower form**
The sheet index advances on an exact 24 fps ladder: measured **pose-advance interval p50 = 41.7 ms**
(= 1/24 s to the digit, n = 72). On the 120 Hz panel here that is nominally a flat 5-refresh hold, not
the 2-3-2-3 the hypothesis assumed; the measured hold histogram is `{3:13, 4:26, 5:5, 6:10, 7:13, 8:4}`,
mean **4.84**, and the *spread* comes from rAF jitter (H6), not from `floor`. **On a 60 Hz machine it
would be 2-3-2-3 — I could not verify Tim's panel.** Either way the quantisation only hurts where the
pose STEP is large, which is H3. A 24 fps hold on a step of 0.1 px (the walk) is invisible; on a step of
8.5 px + 54 % of the area (the strike) it is a strobe.

### H2 · Cycle-vs-speed — **CONFIRMED, but it is not foot-slide**
There are no feet. `tools/blender-cast.py animate()` keys ONE sinusoid on the whole root (hover +
squash + a 0.4× tilt) over 30 frames; the "walk" is a hover, not a stride. So nothing literally skates.
What is confirmed is that **cadence is completely decoupled from speed**:

| actor | speed | cells travelled per 1.25 s sheet cycle |
|---|---|---|
| thief | **7.183 cells/s** (measured) | **8.98** |
| ghost | 3.6 cells/s | 4.50 |
| warden | 16.1 cells/s | 20.13 |

All three play the same 1.25 s cadence. Worse, `drawGhosts` computes the walk frame **once, outside the
loop**, from the global clock — so **all four ghosts are in perfect lockstep** (verified live:
`["walk#0","walk#0","walk#0","walk#0"]`). That is a direct violation of the project's own
`docs/ALIVENESS-MARIO-PARTY.md` §1 row 1 ("no two in sync").

### H3 · Key spacing inside the sheets — **CONFIRMED for the clips, INVERTED for the walks**
Mean absolute alpha difference between adjacent tiles (0-255), centroid step in box px, area step:

| sheet | frames | madA mean | madA max | spike ratio | centroid max (box px) | area step max |
|---|---|---|---|---|---|---|
| thief.walk D | 30 | **0.58** | 0.65 | 1.1 | 0.66 | 0.4 % |
| thief.walk L | 30 | 0.67 | 0.87 | 1.3 | 0.73 | 0.3 % |
| warden.walk D | 30 | 0.59 | 0.70 | 1.2 | 0.70 | 0.5 % |
| ghost.walk small D | 30 | 0.77 | 0.88 | 1.1 | 0.52 | 0.9 % |
| thief.idle_break D | 30 | 6.20 | 18.56 | 3.3 | 18.79 | 5.8 % |
| thief.hit D | 30 | 4.66 | **22.82** | **10.4** | 17.08 | **22.4 %** |
| thief.celebrate D | 30 | 8.32 | 20.12 | 2.6 | 16.55 | 12.7 % |
| warden.search D | 30 | 4.27 | 10.53 | 2.8 | 7.87 | 7.2 % |
| warden.lunge D | 30 | 5.32 | 21.49 | 6.9 | 7.47 | **28.7 %** |
| ghost.taunt small D | 30 | 9.87 | 18.22 | 1.9 | 5.44 | 15.9 % |
| ghost.sprint small D | 12 | 8.79 | 9.31 | 1.1 | 3.64 | 3.8 % |
| **ghost.strike small D** | **12** | **20.18** | **49.51** | 2.7 | **15.29** | **53.97 %** |
| ghost.spook small D | 24 | 10.07 | 20.32 | 1.9 | 9.27 | 16.0 % |

Worst five transitions, ghost.strike: `1→2 madA 49.5 / 14.3 px / +54 %`, `3→4 46.9 / 15.3 / −37 %`,
`4→5 33.1 / 10.8 / +28 %`, `5→6 23.5 / 6.3 / −23 %`, `6→7 19.7 / 6.6 / +17 %`.
Worst five, thief.hit: `1→2 22.8 / 17.1 / −22 %`, `2→3 20.0 / 15.9 / +18 %`, `3→4 19.7 / 9.6 / +8 %`.
Worst five, warden.lunge: `3→4 21.5 / 3.7 / +29 %`, `5→6 19.4 / 2.4 / −27 %`, `1→2 18.2 / 2.0 / −10 %`.

Converted to what the eye actually gets, per 41.7 ms step, at the drawn sizes above:

| clip | centroid step on screen | silhouette area step |
|---|---|---|
| ghost strike | **8.5 px on a 71 px sprite (12 %)** | **54 %** |
| thief hit | 4.2 px on 63 px (6.7 %) | 22 % |
| thief idle_break | 4.6 px (7.3 %) | 6 % |
| ghost spook | 5.1 px (7.2 %) | 16 % |
| **every walk cycle** | **0.10 – 0.13 px** | **0.4 – 0.9 %** |

### H3b · The amplitude of a WHOLE walk cycle (the finding that matters most)
Peak-to-peak over the entire 30-frame cycle, converted to drawn pixels:

| sheet | drawn px | vertical travel | lateral travel | height change | area change |
|---|---|---|---|---|---|
| thief.walk D | 62.9 | **1.44 px** | **0.04 px** | 1.23 px | 3.2 % |
| thief.walk L | 62.9 | 1.61 px | 0.17 px | 2.21 px | 2.3 % |
| warden.walk D | 67.2 | 1.58 px | 0.02 px | 1.31 px | 4.3 % |
| ghost.walk D | 71.0 | 1.85 px | 0.24 px | 2.22 px | 7.9 % |
| ghost.walk L | 71.0 | 1.94 px | 0.30 px | 1.66 px | 8.6 % |
| — for scale — thief.idle_break | 62.9 | 9.64 px | 2.39 px | 7.37 px | 17.4 % |
| — for scale — ghost.strike | 71.0 | 9.37 px | 1.72 px | 8.32 px | **57.8 %** |

**~1.2 px of internal motion per second on a 63-71 px sprite.** That is at or below the perception
floor. `output/motion-qc/zoom-thief-walk.png` (30 consecutive rAF frames, 5× nearest-neighbour) shows
it plainly: an orange cylinder translating, with a completely frozen silhouette.
`zoom-ghost-walk.png` is the same for the ghosts.

### H4 · Resolution — **CONFIRMED for the thief and the warden, rejected for the ghosts**
The thief and the warden are drawn at **1/4 of their sheet resolution** (256 → 62.9 / 67.2 px). A 4×
high-quality box-filtered downscale destroys every internal edge, which is exactly why the thief reads
as a featureless cone in the strips while the ghosts (1.8× from a 128 box) stay crisp — visible side by
side in `zoom-thief-idlebreak.png`. Edge crawl exists but is second order: the sub-pixel position moves
0.38-1.71 px per refresh so the sprite is re-rasterised every frame, but the 4× blur is wider than the
crawl. **The 256 boxes are a pure waste: they cost 4× the texture memory and buy nothing on screen.**

### H5 · Draw-time transforms fighting the sheet — **REJECTED**
There is no double bob to remove: `PLAYER_BOB_FRAC` is already **0** (set in S32 for exactly this
reason) and `drawGhosts` already stands the engine's squash/stretch down while a clip plays
(`var sqz = cl ? 0 : g.squash`). Measured ink-centroid step inside a subject-tracked 160/120 px crop
(includes ±0.5 px of crop rounding): thief avg **0.78** px / p95 1.72 / max 3.3; ghost avg 0.84 / max
7.06; ghost during taunt avg 1.30 / max 7.45. The ghost's 7 px outliers are the R4 junction lean
(`GHOST_LEAN_DEG` 12° over `GHOST_JUNCTION_MS` 120 ms, ease-out-back) — that is intended acting, and it
is the only thing in the whole walk that reads.

### H6 · Frame pacing — **throughput PASSES, pacing FAILS**
420 consecutive rAF frames walking, full S34 cast loaded, no instrumentation in the loop:
**avg 8.38 ms (119.3 fps), p50 8.3, p95 16.6, max 25.1, 3 of 353 frames over 20 ms.** The 80 new S34
sheets did not cost the frame rate (S33 measured 7.9 / p95 12.6 on a lighter cast; this is the same
order). But the *interval distribution* is `2-6 ms: 111 · 6-10 ms: 149 · 10-14 ms: 73` — ±50 % jitter
around 8.33 ms. Because position integrates raw `dtMs`, the sprite's travel per displayed refresh is
**min 0.38 / p50 0.86 / p95 1.71 px** — a 2× swing frame to frame on an otherwise smooth translation.
That is real micro-stutter, and it is the only *timing* contribution to "chunky".

*(Caveat, honestly: my pixel-capture passes cost frames — dt rose from 6.3 ms to 15.4 ms while
capturing. Every timing number above is from the metadata-only pass, which reads no pixels.)*

## 3 · Two composite defects found in the same beat (not hypotheses — photographed)

**D1 · The hit flash paints a rectangle over the board.** `drawPlayer` ends with
`globalCompositeOperation = 'source-atop'` + `fillRect(x−r, y−lift−r, 2r, 2r)` in `ALIVE_HIT_FLASH`.
The board canvas is fully **opaque**, so `source-atop` does not clip to the sprite — it paints the whole
rect. On every tik a pale grey **rotated square** (rotated and scaled by `playerAlive()`'s `rot`/`sx`/`sy`)
flashes over the board for 120 ms. Visible in `output/motion-qc/zoom-thief-idle.png` frames 29-33 and
`zoom-thief-idlebreak.png` frames 22-31. The comment above it ("lit, not tinted: a hot white wash on the
character's own shape") describes the intent, not the result. 68/68 does not catch it.

**D2 · The player disappears at the moment of the hit.** `TIK_FLASH` is
`rgba(255,120,60,0.55)` filled as a plain `arc` at `ra * (0.6 + 0.5 * squash)` — larger than the ghost —
and `drawGhosts(ctx,'strike')` runs AFTER `drawPlayer`. The result is a flat orange disc covering the
thief entirely at the exact frame the blow lands. Same strips. The thief's own recoil (`ALIVE_HIT_SQUASH`
0.20 + the `hit` clip) is therefore invisible for the first ~180 ms of the reaction — the one beat where
the player is looking hardest.

## 4 · Ranked root causes

1. **RC1 — the walk cycle carries no motion** (H3b). 1.4-1.9 px of travel over 1.25 s on a 63-71 px
   sprite; the rig keys a single sinusoidal hover on the root and nothing else. Everything else is a
   detail next to this. *Owner: the Blender rig (`tools/blender-cast.py`, `blender-glb-cast.py`).*
2. **RC2 — the clips strobe** (H3/H1). Up to 54 % of the silhouette and 12 % of the sprite's width in
   one 41.7 ms step (ghost `strike`; then `thief.hit` 22 %, `warden.lunge` 29 %, `ghost.spook` 16 %).
   *Owner: the clip rigs + a per-clip playback rate in the engine.*
3. **RC3 — the thief and the warden are drawn at ¼ of their sheet resolution** (H4), so what little
   pose change they do have is smeared away. *Owner: the sheet build (`tools/build-sheets.py`).*
4. **RC4 — rAF pacing jitter** (H6) → 0.38-1.71 px of travel per refresh. *Owner: the loop in
   `boardxl.html` / `update(dtMs)`. Gate-sensitive.*
5. **RC5 — lockstep cadence** (H2): four ghosts on one frame index, cadence independent of speed.
   *Owner: `drawGhosts` / `playerPose` — engine only, cheap.*
6. **RC6 — the two tik composite defects** (D1, D2). *Owner: codotty, `drawPlayer` / `drawGhosts`.*

## 5 · BUILD SPEC

Acceptance numbers for anything re-rendered — these are the thresholds I will re-measure against with
`mqc-sheets.mjs` / `mqc-amp.mjs`:

* **A1** every walk cycle: **≥ 5 px** peak-to-peak vertical travel AND **≥ 2 px** lateral travel at the
  drawn size (today 1.4-1.9 / 0.02-0.30), and **≥ 10 %** peak-to-peak area (today 2-9 %).
* **A2** every clip: adjacent-frame **silhouette area step ≤ 12 %** (today: strike 54, lunge 29, hit 22,
  spook 16, taunt 16) and **centroid step ≤ 4 % of the drawn box** ≈ 2.8 px (today: strike 12 %).
* **A3** no sheet drawn at more than **2.2×** downscale (today thief 4.07×, warden 3.81×).
* **A4** the four ghosts must not share a walk phase; the walk phase must change rate with speed.

### Option A — re-render the walk cycles with real amplitude, at HALF the box · **DO THIS FIRST**
Fixes **RC1 + RC3 + part of RC5**. In `tools/blender-cast.py animate()`: put the hover on **two beats
per cycle** (`ph*2`) at ~2.5× the current amplitude (`bob_px_256` 7-10 → ~24 in the 256 render), add a
counter-phase **±3-4° roll** (`rotation_euler` about the travel axis — today the lateral centroid moves
0.04 px, i.e. the body never shifts weight), and drive the existing hem shape key at 2× as well. Then
**cut the walk to 12 frames** and build it at a **128 box** (`build-sheets.py`).
*Cost:* two renders per character (thief, warden, one shared ghost body → 4 colours). Texture: thief walk
30.0 MB → **3.1 MB**, warden walk 30.0 → 3.1, loom 30.0 → 3.1, ghost walk 30.0 → 12.6 — a **net −98 MB**
that pays for Option B outright.
*Gate risk:* 1a/1c contrast is measured on the sheets, so re-measure after the render (the S34 warden
rebuild already moved 1c 3.10 → 3.18); `2b "parked = only the breath moves"` is unaffected because frame
0 stays the rest pose; 13k is untouched (no engine change). `PLAYER_ART_RADIUS_CELLS` /
`GHOST_ART_RADIUS_CELLS` / `HUNTER_ART_RADIUS_CELLS` must be recomputed against the new shared bbox
exactly as S34 did, so the visible size is unchanged.
*Why not just "more frames" for the walk:* more frames of a 1.4 px cycle is still a 1.4 px cycle. The
walk needs **amplitude**, not resolution. This is the single highest-impact change in the document.

### Option B — 48-fps re-key of the four strobing clips
Fixes **RC2**. Only the clips that fail A2, in this order: **ghost `strike` 12 → 36 frames**,
**ghost `spook` 24 → 48**, **thief `hit` 30 → 60**, **warden `lunge` 30 → 60**. Same durations, so the
engine needs a per-clip rate: `GHOST_CLIP_FRAMES` gains a sibling `GHOST_CLIP_FPS` and `ghostClip`'s
`fr()` uses it instead of the hard-wired `PLAYER_ART_FPS`; same for `playerClip`/`hunterClip`. (The
warden already plays clips at STAGE length rather than 24 fps — that pattern generalises: **make every
clip's playback rate `frames / durationMs`, not a global 24.**)
*Cost:* ghost strike 0.79 → 2.36 MB and spook 1.57 → 3.15 MB per colour-dir → **+50 MB** over 16 sheets;
thief hit and warden lunge at a 128 box are **cheaper than today** even at 60 frames. Net, with Option A,
still well under today's ~412 MB of loaded sheets.
*Gate risk:* `_qa-ghost-trace.mjs` assertion 6 enumerates reached clips — it counts clips, not frames, so
it survives; the anchor-lock property (`strike/spook f0 == last`, `lunge f29 == caught f0`) must be
re-proved after the re-render. 13k holds: the frame index stays a pure function of the same clock.
*Do NOT re-render `taunt` and `sprint`* — taunt is 16 % area/step and sprint is 3.8 %, both already
close to A2, and taunt at 90 frames is the change that would blow the budget.

### Option C — sub-frame crossfade between adjacent tiles · **REJECTED, with the number**
Two `drawImage` at alpha `u` / `1−u` where `u = frac(clock·fps)` is byte-identity-legal (a function of
the same clock, so 13k holds) and costs one extra draw per character per frame. But it is the wrong tool
here: a 50/50 dissolve between two poses whose silhouettes differ by **54 %** (ghost strike frames 1→2)
is a double exposure, not an in-between — it produces the ghost/haze artefact, a soft second body. It
would only be safe where the step is already small (the walk cycles, ≤ 0.9 % area), and there it changes
nothing measurable. Reject.

### Option D — index by `round` with dt accumulation instead of `floor` · **REJECTED, with the number**
The pose ladder is the same 30 poses at the same 41.7 ms spacing; `round` shifts the sampling phase by
20.8 ms and leaves every step size identical (strike still 54 %). Zero effect on the complaint, and it
would force a re-record of the 13k baselines for nothing. Reject.

### Option E — distance-driven walk phase · **DO THIS**
Fixes **RC5** and makes Option A pay off double. Replace
`play.artFrame = floor(play.clockMs/1000*FPS) % FRAMES` with a phase read off travel.
For the ghosts the state already exists: `floor((g.step + g.prog) / WALK_CELLS_PER_CYCLE * FRAMES) %
FRAMES` — `g.step` is a monotone square counter and `g.prog` IS time into the square, the exact pattern
R4 was cleared under. For the thief there is no step counter yet: accumulate one **inside
`stepMovement(dtMs)`** (`play.walkCells += cellsConsumed`) so it is engine state advanced by `update()`,
not something the paint mutates — do NOT use `col + row + prog`, which goes backwards when the walker
reverses. With `WALK_CELLS_PER_CYCLE = 2.0` and a 12-frame cycle: thief 3.6 cycles/s
(43 sheet-frames/s), ghost 1.8 cycles/s (21.6), warden 8.1 — **the cadence and the effective frame rate
both scale with speed for free**, and a stopped walker freezes on its own pose instead of cycling on the
spot. *Gate risk:* `col`, `row`, `prog` are deterministic engine state already read by the paint, so 13k
holds by the same argument R4 was cleared under; `_qa-player-art.mjs`'s `__playerPose().frame` contract
changes shape and its 13/13 must be re-run.

### Option F — remove engine easing that double-bobs · **REJECTED**
Nothing to remove: `PLAYER_BOB_FRAC` is 0 and the ghosts' engine squash already stands down under a
clip. Measured centroid jitter (H5) is 0.78 px avg for the thief, inside crop-rounding noise.

### Option G — per-ghost phase offset · **DO THIS, one line**
`drawGhosts` computes `frame` once outside the loop. Move it inside and add a per-ghost constant offset
(`+ i * GHOST_PHASE_OFFSET_FRAMES`, a module constant, exactly as the breath already does with
`+ i * 1.7`). Fixes the lockstep half of RC5 at zero cost and zero gate risk.

### Option H — fixed timestep + render interpolation · **PARK IT, flag the risk**
The correct fix for RC4 is to run `update()` on a fixed accumulator and interpolate the DRAW by the
residual. But the walker's cell-to-cell timing is money-relevant and gated (190 k-round `_qa-xl-round`,
66-assertion play gate), and a fixed step changes *when* a dot is eaten by up to one step. That is a
verotty-sized change, not a motion tune. Cheaper presentation-only half-measure if RC1-RC3 do not settle
it: smooth `dtMs` for the **paint only** (an EMA) while the walker keeps raw dt — but that decouples the
sprite from its own square and I do not recommend it. Re-measure H6 after Options A/B/E and decide then;
0.38→1.71 px is a small crime next to a 1.4 px walk cycle.

### Option I — the two tik composite defects · **DO THIS, they are bugs**
**D1**: use the pipeline the codebase already owns — `litSprite(img, ALIVE_HIT_FLASH, α, 'screen', …)`
bakes a white-hot copy of each player sheet at load, and `drawPlayer` blits that copy's tile over the
normal tile at `alpha * al.hitFlash`. The wash then lands on the sprite's own alpha by construction,
costs nothing per frame, and stays byte-identical across runs. (An offscreen `source-atop` composite per
frame, or `clip()` to the sprite alpha, also work but pay a per-frame surface cost — and S33's
`canvas-source-blit` lesson says do not blit a canvas source onto the board's context.) Never
`source-atop` onto the opaque board. **D2**: replace `TIK_FLASH`'s flat disc with a radial-gradient
annulus (transparent at r=0, peak at ~0.75 r, transparent at r) drawn **under** the striking ghost, so
the ghost's own `strike` extreme (1.44/0.58) is the picture of the blow and the thief stays visible. Add
a gate assertion: on the frame after `hitAtMs`, the thief's own ink must still be > 0 inside its drawn
box. *Owner: codotty. Both are pixel-visible, both pass 68/68 today.*

### Recommended order
`G` + `I` (minutes, no rig) → **`A`** (the fix) → `E` (needs A's shorter cycle to be worth it) → `B` →
re-measure H6 and only then consider `H`.

## 6 · Animotty scoring (7 dimensions)

| # | dimension | score | evidence |
|---|---|---|---|
| 1 | transition smoothness | **2** | clip→walk seams are anchor-locked (S34 proved f0==last byte-identically), but `sprint f0 ≠ walk f0` by design and the 54 %-per-frame steps *inside* strike read as cuts |
| 2 | idle aliveness | **2** | parked: 1.4 px of breath + a ≈0 px sheet hover; `idle_break` every 4.8 s is the only real event. `zoom-thief-idle.png` is 30 frames of a still image |
| 3 | anticipation → resolution | **3** | the beats exist and are keyed (`ALIVE_START_MS` 140, warden coil, strike hit-stop) but the payoff frame is hidden by D2 |
| 4 | tier escalation | **n/a** | no win tiers in this game shape; RG-C5 checked separately (`_qa-rgc5.mjs`) |
| 5 | state-transition cohesion | **3** | stage-length playback for the warden is right; the ghosts' clip priority is clean; the walk↔clip register gap is the problem |
| 6 | audio-motion sync | **n/a** | no audio layer on `boardxl.html` yet — flag for themotty/codotty, not a finding I can score |
| 7 | performance & accessibility | **PASS / FAIL** | 60 fps: **PASS** (119.3 fps, p95 16.6 ms, 3/353 over 20 ms with all 80 S34 sheets). `prefers-reduced-motion`: **FAIL — not implemented anywhere** (`grep` finds no reference in `js/`); the pellet drift, the 1 Hz spotlight, the lava breath and every clip run regardless |

**VERDICT: REVISE.** Blocking: RC1 (dead walk cycles), RC2 (strobing clips), D1 and D2.

## 7 · Measured vs assumed

*Measured:* every number in §1-§3 and §6 — sheet statistics off the shipped PNGs; rAF deltas, pose-advance
intervals, hold histograms, screen-space step sizes, cell size and drawn sizes off the live headed build;
the composite defects photographed in the contact strips.
*Assumed / unverified:* Tim's monitor refresh rate (mine measured 119.3 fps — on 60 Hz the H1 hold pattern
becomes 2-3-2-3 and the strobing in RC2 gets slightly worse, never better); the decoded-texture figures
(≈412 MB of sheets loaded, plus a lit duplicate for every player/warden sheet since `litSprite` exports a
second Image) are computed from PNG header dimensions, **not** read off a browser heap snapshot; the
proposed frame counts in Option B are derived from the A2 threshold, not from a test render.

## 8 · Independent signal — the CTO `aliveness-director`

Called with the measurements above and a hard no-browser constraint (I owned Chrome). It scored the
build **12/30, REVISE band**, on the Swoobz 6-dimension rubric: input reactivity 3 (capped, no sub-100 ms
pointer probe run), **idle life 2** ("structurally alive, perceptually dead" — it cites the 1.44 px /
3.2 % cycle), **hit/win choreography 1** ("a hit beat that deletes the character scores below a missing
one" — D1 + D2), state-transition juice **4** (the warden's `search → lunge → caught → withdraw` with
stage-length playback is the genuinely good work), **audio-motion sync 0** (grep finds zero audio in
`xlplay.js` / `boardxl.js` / `xlround.js` — expected for a frame-first build, but it is the honest
number), spatial depth 2.

Against the project's own `docs/ALIVENESS-MARIO-PARTY.md` it rules the **§4 crowd test FAILS** (park the
thief 5 s: the breath is invisible, the lava does not breathe, only the spotlight ring reads), #1 OPEN,
#2 MET, #4 "met in the clips, absent in the walk, and in the clips it overshoots into strobe", #3/#5/#6/#7/#8
PARTIAL.

It **agrees with §4's ranking and sharpens two things**, both folded into the spec above: the hit-flash
fix should reuse `litSprite` rather than any per-frame composite, and the strike de-strobe floor is
12 → **24** frames over the same 500 ms (my A2 threshold asks for 36; 24 is the minimum that halves every
adjacent-frame delta). Its verdict on the bigger crime matches mine and states the reason better than I
did: *"the strobing clips are not an independent crime — against a floor of ~zero motion a 54 %-per-frame
jump has no context and reads as a glitch; against a living 4-6 %/frame walk it would read as an accent."*
It adds one backlog item I did not have — **E5, the lava breath** (`js/boardxl.js`, one warm light,
0.25 Hz, alpha 0-0.06), which is the cheapest remaining half of the crowd test.

It also flags, correctly, that **no mobile frame-time reading exists**: my 119.3 fps is a 1600×900 desktop
number on a 120 Hz panel. The 81.8 MB of ghost-clip textures is the budget S32 §4g once rejected, and
`9c 73/s` is a proxy, not a Pixel-class frame time. **Before any of this ships, someone must measure fps
at the mobile viewport** — that is not a motion tune, it is a missing gate.

---

## 5b · THE BUILD, and what it re-measured (2026-09-06, the builder)

Options **G · I · E · A · B** were built in that order, each proven before the next. Nothing under
`js/xlround.js` or `js/xlmath.js` was touched and the walker's cell-to-cell timing is unchanged
(`_qa-xl-play` 68/68, with 2a/2b/6a/6e/13a/13k all green and all 15 controls red where aimed).

### A1 — walk-cycle amplitude at the DRAWN size (`output/motion-qc/mqc-amp.mjs`)

Floors: vertical >= 5 px, lateral >= 2 px, area >= 10 %.

| sheet | drawn px | vertical p-p | lateral p-p | height p-p | area p-p | A1 |
|---|---|---|---|---|---|---|
| thief.walk D | 62.9 -> **62.6** | 1.44 -> **5.40** | 0.04 -> **2.52** | 1.23 -> 5.87 | 3.2 % -> **15.0 %** | **PASS** |
| thief.walk L | 62.9 -> 62.6 | 1.61 -> **6.59** | 0.17 -> **2.38** | 2.21 -> 8.81 | 2.3 % -> **13.2 %** | **PASS** |
| thief.walk U | 62.9 -> 62.6 | — -> **5.36** | — -> **2.16** | — -> 7.83 | — -> **12.2 %** | **PASS** |
| warden.walk D | 67.2 -> **71.9** | 1.58 -> **6.23** | 0.02 -> **3.05** | 1.31 -> 6.18 | 4.3 % -> **17.2 %** | **PASS** |
| warden.walk L | 67.2 -> 71.9 | — -> **7.38** | — -> **2.78** | — -> 9.55 | — -> **15.3 %** | **PASS** |
| warden.loom D | 67.2 -> 71.9 | — -> **6.26** | — -> **3.08** | — -> 2.81 | — -> **27.0 %** | **PASS** |
| ghost.walk D | 71.0 | **1.85** | **0.24** | 2.22 | **7.9 %** | **FAIL — second builder** |
| ghost.walk L | 71.0 | **1.94** | **0.30** | 1.66 | **8.6 %** | **FAIL — second builder** |

The rig keys a WALK now instead of one hover: **two footfalls a cycle** (`WALK_BOB_GAIN` 4x the old
hover), stretch out of the take-off and squash into the landing (`WALK_SQUASH_GAIN` 4x, negated so
that frame 1 is still the rest pose), a **weight SWAY** on the local X once a cycle, a **fore-aft
SURGE** twice a cycle, and a **+/-4 deg ROLL about the travel axis** counter-phase to the sway.
The surge is what gives an L/R-facing walker any lateral SCREEN motion at all: walking left, the
fore-aft axis IS the screen's horizontal and the sway axis is depth. Constants: the `WALK_*` block
above `animate()` in `tools/blender-cast.py`.

### A2 — adjacent-frame step inside a clip (`output/motion-qc/mqc-sheets.mjs`)

Ceilings: silhouette area step <= 12 %, centroid step <= 4 % of the drawn box.

| clip | frames | area step | centroid step | A2 |
|---|---|---|---|---|
| thief.hit | 30 -> **72** | 22.4 % -> **11.96 %** | 6.7 % -> **3.5 %** | **PASS** |
| thief.idle_break | 30 | 5.8 -> 6.13 % | 3.1 % | PASS |
| thief.celebrate | 30 | 12.7 -> 12.79 % | 4.1 % | marginal; not in the re-key scope |
| warden.search | 30 | 7.2 -> 7.28 % | 1.4 % | PASS |
| warden.lunge | 30 -> **60** | 28.7 % -> **18.1 %** | 2.4 % -> **1.4 %** | **MISS — and 60 is the right number anyway, see below** |
| warden.caught | 30 | 1.72 % | 0.5 % | PASS |
| warden.withdraw | 30 | 5.26 % | 1.5 % | PASS |
| ghost.strike | 12 | **53.97 %** | 12 % | **FAIL — second builder** |
| ghost.spook | 24 | **16.04 %** | 7.2 % | **FAIL — second builder** |
| ghost.taunt | 30 | 15.88 % | 4.2 % | second builder |
| ghost.sprint | 12 | 3.79 % | 2.8 % | PASS |

**Why `lunge` stops at 60 and stays over 12 %.** A sheet frame no display ever shows is not motion.
60 frames over `HUNTER_CLIP_LUNGE_MS` 750 ms is **80 fps** — already past a 60 Hz panel, where a
viewer gets 45 of them and the step they SEE is 60/45 x 18.1 = about 24 %, not 18.1 %. Rendering 90
would move the table to about 12 % and change nothing on any monitor. The residual is **key VALUE
spacing**, not frame count: the coil-to-reach (1.38/0.62 -> 1.16 scale + 56 deg pitch) moves 18 % of
the silhouette between two adjacent keys, and no interpolation density removes that. Closing it is a
rig-content pass on `tools/blender-clips-warden.py KEYS['lunge']`, not another re-key.
`hit` is the opposite case: it runs over 1250 ms, so 72 frames is 57.6 fps — every frame lands on its
own refresh of a 60 Hz panel and 11.96 % is what a player actually sees. (60 was rendered and
measured first, at 13.78 %.)

### A3 — no sheet drawn at more than 2.2x downscale

| | before | after |
|---|---|---|
| thief | 256 box -> 62.9 px = **4.07x** | 128 box -> 62.6 px = **2.043x** |
| warden | 256 box -> 67.2 px = **3.81x** | 128 box -> 71.9 px = **1.780x** |
| ghost | 128 box -> 71.0 px = 1.80x | unchanged |

**PASS.** The arithmetic that keeps the visible size identical is written into each family's
`SHARED-BBOX.json`; both reduce to "hold `scale * 2R / BOX` constant".

### A4 — the four ghosts do not share a phase, and cadence follows speed (`output/motion-qc/mqc-a4.mjs`)

**PASS.** Over 400 painted frames of a real manual round the four ghosts' walk frames were **4
distinct on 400 of 400** samples (before: `["walk#0","walk#0","walk#0","walk#0"]`, on every frame).
The thief's phase is `play.walkCells / WALK_CELLS_PER_CYCLE`, accumulated inside
`stepMovement(dtMs)`; held with no direction for 960 ms of clock, `walkCells` went 20 -> 20, i.e.
**a stopped walker holds its pose**. At full speed the thief runs 3.6 cycles/s (43 sheet frames/s),
a ghost 1.8 and the warden 8.1 — each off its own travel.

### GHOST RENDER HAND-OFF (for the second builder)

The ghosts' walk and their four clips are **not** touched by this build: `assets/ghost-*`,
`assets/ghosts-small` and `assets/ghost-clips` are byte-identical to S34. What is ready for you:

1. **The walk keys are the same `animate()`, and they are TESTED on the ghost body.** The ghosts are
   the PROCEDURAL cast, not the GLB one, and their spec differs (`hover 0.13, squash 0.05` against
   the thief's `0.10 / 0.04`) — `rewalk` now picks `GHOST_SPEC` automatically for any root whose name
   starts with `ghost`. Proven: `rewalk ghost_cyan D --old --frames 30 --tag <ctrl>` re-renders the
   shipped `output/blender/ghost/D/` raws **byte-identically** (max abs diff 0/255), so a new render
   differs by the KEYS and by nothing else. Probed at 12 frames on the real body:

   | | vertical p-p | lateral p-p | area p-p |
   |---|---|---|---|
   | ghost D, shipped | 1.85 | 0.23 | 7.7 % |
   | ghost D, new keys | **7.17** | **3.92** | **29.2 %** |
   | ghost L, new keys | **7.27** | **3.35** | **33.4 %** |

   Comfortably past A1, arguably past it. The ghost already hovers 30 % harder than the thief, so if
   7 px reads as a bounce rather than a walk, scale it at the `animate()` call site and not in the
   shared `WALK_BOB_GAIN` — the thief and the warden measure 5.4 to 7.4 and should not move.

2. **The shared ghost bbox does not have to change.** The new 12-frame walk's union is
   `[61, 59, 461, 453]` over D and L, entirely inside the shipped shared box `[18, 36, 494, 497]`
   (`assets/ghost-clips/SHARED-BBOX.json`). So `GHOST_ART_RADIUS_CELLS` stays **1.85** and the four
   clip sets do NOT need rebuilding for the walk. Re-measure the union anyway if you re-key a clip.

3. **The engine already reads your frame counts.** `GHOST_CLIP_FRAMES` in `js/xlplay.js` is only a
   FALLBACK: each clip's `manifest.json` is fetched alongside the sheets and its `frames` overwrites
   the table BEFORE `ghostClipsReady()` goes true, and `ghostClip()` plays every clip at
   `frames / durationMs` (`strike` over `GHOST_STRIKE_CLIP_MS` 500, `spook` over `GHOST_SPOOK_MS`
   1000, `taunt` over `GHOST_TAUNT_MS` 1250, `sprint` looping over `GHOST_SPRINT_LOOP_MS` 500).
   **Ship any frame count you like; no engine edit is needed.** `GHOST_ART_FRAMES` (30) is the WALK
   sheet's count and IS a constant — change it if you re-render the walk at 12.
   Counts that satisfy A2 without outrunning a 60 Hz panel: **strike 12 -> 24** (500 ms = 48 fps; 30
   would be exactly 60 fps, the ceiling) and **spook 24 -> 48** (1000 ms = 48 fps). Past those the
   display, not the sheet, sets the step. And be warned: `strike`'s 54 %-per-frame is so far over A2
   that 24 frames only halves it to about 27 % — **strike needs its KEY VALUES softened**, the same
   finding as the warden's lunge. `taunt` (15.9 %) and `sprint` (3.8 %) do not need a re-render.

4. **The exact command lines** — all tested on this tree, none of them saves `cast.blend`:

   ```
   # the walk, per colour: 12 frames, the S35 keys
   blender -b output/blender/cast.blend --python tools/blender-cast.py -- \
       rewalk ghost_cyan D,U,L --tag ghost_s35
   python tools/blender-post.py ghost_s35 D,U,L                  # the ghosts' post = the DEFAULTS
   python tools/build-sheets.py --out assets/ghost-cyan --L ghost_s35L --U ghost_s35U \
       --D ghost_s35D --every 1 --frames 12 --bbox 18,36,494,497
   python tools/build-ghost-small.py                             # the 128 sheets the engine draws
   #   ... and the same three lines for ghost_violet / ghost_pink / ghost_white
   #   (their --tag and their --out change; the bbox does not)

   # the control that proves a new render differs by the KEYS and by nothing else
   blender -b output/blender/cast.blend --python tools/blender-cast.py -- \
       rewalk ghost_cyan D --old --frames 30 --tag _ctrl
   #   -> output/blender/_ctrl/D/fNNN.png must equal output/blender/ghost/D/fNNN.png byte for byte

   # a clip re-keyed at 48 fps: same acting, same duration, twice the frames
   blender -b output/blender/cast.blend --python tools/blender-clips-ghost.py -- \
       render cyan strike D,U,L
   #   tools/blender-clips-ghost.py does not have the --frames/--base pair yet. Add it the way
   #   tools/blender-clips.py has it: ONE call to
   #       a, b = time_stretch(root, visor_material_name, a, b, frames, base)
   #   at the top of render_clip, with `base` in a frame range nothing else uses. time_stretch lives
   #   in tools/blender-cast.py, which that file already execs. It re-inserts the SAME key values at
   #   k = (frames - 1) / (b - a) times the spacing, so the curve is the identical shape, uniformly
   #   time-scaled — the thief's hit and the warden's lunge both re-rendered their f0 and their last
   #   frame BYTE-IDENTICALLY to the 30-frame set through it, which is what keeps every anchor law.
   ```

5. **Two engine constants are yours** if you re-render the walk: `GHOST_ART_FRAMES` (30 -> 12) and,
   only if the shared bbox moves, `GHOST_ART_RADIUS_CELLS`. `GHOST_PHASE_OFFSET_FRAMES` (7) spreads
   four ghosts over a 30-frame cycle; on a 12-frame cycle use 3.

### Still open after this build

* **The ghosts' walk is the last dead cycle on the board** (A1 fail, 1.85 px) — item 1 above.
* **`ghost.strike` 54 % and `ghost.spook` 16 %** — A2 fail, item 3 above.
* **`warden.lunge` 18.1 %** — needs softer key VALUES, not more frames.
* **RC4, the rAF pacing jitter** (Option H) — parked and unchanged; it is worth re-measuring now that
  RC1 to RC3 are closed, and only then deciding.
* **`prefers-reduced-motion` is still implemented nowhere** (section 6, row 7) and **no mobile
  frame-time reading exists** (section 8). Neither is a motion tune; both are missing gates.


---

# S36 · THE GLIDE — A1 IS SUPERSEDED (2026-09-06)

Tim, looking at the S35 gait: *"elke stap ziet er nu een beetje te derpy uit, te veel bounce up op alle
characters; kunnen we een soort meer inktvis-achtige in-het-water motion hebben — beetje hetzelfde wat
hij nu doet maar slomer en minder vaak."*

S35's A1 asked for **≥ 5 px** of vertical travel, because the walk before it was DEAD at 1.4 px. It
overshot: a two-footfall cycle at 3.6 cycles/s with 5.4–7.4 px of bounce is a HOP. **A1 is replaced by
a BAND** — the floor is still there (the S34 walk must never come back) but there is now a ceiling.

| | S34 (dead) | S35 (hop) | **S36 band** | S36 measured |
|---|---|---|---|---|
| vertical p-p, drawn px | 1.4 | 5.4–7.4 | **2.5 – 3.5** | 3.14 – 3.37 |
| lateral p-p, drawn px | 0.04 | 2.4–3.8 | **1.5 – 2.5** | 1.58 – 2.36 |
| silhouette area p-p | 3 % | 13–31 % | **6 – 10 %** | 5.4 – 9.1 % |
| beats per cycle | 1 | 2 | **1** | 1 |
| vertical rise, share of the cycle | — | — | **≤ 0.35** | **0.333** on every body, every facing |
| roll | 0 | ± 4° | **± 2°** | ± 2° |

The last row is the whole idea, and it is what a slower sinusoid alone does NOT give you: the profile
must be a **PULSE**. The body jets up over a third of the cycle and coasts back down over the other
two thirds — asymmetry **2.0** (fall ÷ rise), measured as the position of the centroid's peak inside
the 12-frame sheet: **frame 4 of 12**, every body, every facing.

## The key recipe — `tools/blender-cast.py`, the `GLIDE_*` block + `animate()`

Every term is a function of `t = (f-1)/n` and every one of them is **zero and stationary at t = 0**,
so the cycle closes and **frame 1 is still exactly the rest pose** — proven, not asserted: all 21
re-rendered raws (thief / warden / loom D,U,L and four ghosts D,U,L) have an `f000.png`
byte-identical (0/255) to their S35 raw, and every shipped walk sheet's frame-0 TILE is
byte-identical to the S35 one, so the anchor law (walk f0 == every clip f0) is untouched.

* `_pulse(t, rise, lag)` — flat 0 until `lag`, raised-cosine up to 1 at `lag+rise`, raised-cosine
  down to 0 at t = 1. The asymmetry lives here.
* `_glide(t, start)` — a sin² lobe over the COAST only, zero at both of its ends: the mantle refilling.
* **BOB** `hover · GLIDE_BOB_GAIN · _pulse(t, 0.30)` — one jet a cycle, quick up, long eased fall.
* **SQUASH** `squash · GLIDE_SQUASH_GAIN · (_pulse(t, 0.16) − GLIDE_STRETCH_FRAC · _glide(t, 0.16))`
  — the contraction LEADS the lift (0.16 against 0.30: it is what causes it), and goes negative
  through the coast as a slight stretch.
* **the scale is no longer area-preserving.** S35 used `(1+sq, 1+sq, 1−1.4sq)`, a classic
  squash-and-stretch bulge — and measured, that is nearly invisible in projection: a **22 %**
  z-squash moved the drawn silhouette by **6 %**, because the xy widening gave back what the height
  lost. A squid contracts, it does not bulge. `GLIDE_WIDE 0.25` keeps a hint of the bulge, and an
  **11 %** squash-down now reads harder on screen than S35's 22 % did.
* **SWAY / SURGE** one lateral and one fore-aft drift a cycle. The surge is what gives an L/R-facing
  walker any lateral SCREEN motion at all (unchanged reasoning from S35, halved rate).
* **ROLL** ± 2° about the travel axis, counter-phase to the sway. **PITCH** on the pulse envelope,
  not a sinusoid.
* **HEM** `hem_base + GLIDE_HEM_AMP · _pulse(t, 0.30, 0.10)` — the skirt at 1× and LAGGING the body
  by a tenth of a cycle. Two things fell out of wiring it: (a) `rewalk` had always rebuilt the ghost
  spec with `hem=None`, so every re-rendered ghost walk since S32 played whatever hem curve was baked
  into `cast.blend` at build time; (b) that baked curve **does not close over 12 frames** — sampled,
  it ran 0.500 → 0.997 → 0.794 and then JUMPED back to 0.500 every cycle. The glide path looks the key
  up on `ghost_<colour>_body` and pulses AROUND its frame-1 value (0.500), which keeps f0
  byte-identical and closes the loop at the same time.

### Per-body scalars (they live in the SPEC, not in the gains)

| body | knob | why |
|---|---|---|
| thief (`GLB_SPEC`) | — | the reference |
| warden (`WARDEN_SPEC`) | `glide_k` **0.90** | same rig, same hover/squash/tilt — but DRAWN 16 % bigger (73.3 px vs 63.2), so identical keys measured 3.7 px against the 3.5 ceiling |
| ghosts (`GHOST_SPEC`) | `glide_k` **0.76**, `glide_sq` **1.70** | built with hover 0.13 / squash 0.05 against 0.10 / 0.04, and drawn 13 % bigger again; and a ghost is a smooth dome, so a given z-squash moves 34 % of it into drawn area where the thief moves 50 % |

`SWOOBAH_GAIT=s35` routes `animate()` to `animate_s35()`, the S35 keying kept verbatim. Control run:
`SWOOBAH_GAIT=s35 … rewalk thiefglb D --tag _gaitctrl_thief` reproduces `output/blender/thiefglb_s35/D/`
at **0/255** on all 12 frames — so a glide render differs by the KEYS and by nothing else.

## The engine side — `js/xlplay.js`, cycle constants only

* `WALK_CELLS_PER_CYCLE` **2.0 → 4.0**: thief 3.6 → **1.8** cycles/s, a ghost 1.8 → **0.9**.
* `HUNTER_WALK_CELLS_PER_CYCLE` **8.0** (new): the warden runs at 16.1 squares/s, so the shared
  constant would pulse him at 4.0 cycles/s = 48 sheet frames a second, a strobe on a 60 Hz panel and
  the exact "te vaak". At 8.0 he is at **2.0** pulses/s — slower than the thief in absolute terms,
  which is what a heavy body in water should read as.
* `ALIVE_SQUASH` **0.12 → 0.06**. `ALIVE_LEAN_DEG` stays **5**.

### The engine beat DID re-add the derp — and only half of it did

With the sheet calmer, E1's start beat became the loudest thing on the board: 12 % of a 63 px sprite
is 7.6 px of height inside 140 ms — **2.6× the whole walk cycle's height change in a quarter of the
time**. Photographed before the change (`output/motion-qc/glide-startstop-before-E1.png`, frames
14–25): the thief visibly POPS up out of a squat as the walk begins. Halved, the height holds
(`glide-startstop-strip.png`).

The lean was halved to 3° in the same pass and **put back to 5°**, and the reason is worth banking:
the camera gate's **1a** ("3 luminance clusters, smallest ≥ 5 % of the body") went RED at 3° —
L 0.036 / R 0.034 against S35's 0.149 / 0.131. Measured on the SHEET TILES themselves the S36 art is
not flatter at all (worst smallest-cluster mass L **0.138** vs S35's 0.117, D 0.102 vs 0.106), so what
1a lost was not shading: **at 63 drawn px a chunk of that third cluster is the dark edge the lean's
own rotation resamples into the sprite.** Bisected: squash 0.06 + lean 5 is 13/13 GREEN; squash 0.12 +
lean 3 is red. The lean is a steady tilt while walking, not a beat, so it was never the derp.

## Instruments

* `output/motion-qc/mqc-amp.mjs` — unchanged; the amplitude table of record (`_amp-s36.txt`).
* `output/motion-qc/mqc-glide.mjs` — NEW: the real headed browser at true size. 3 s of the thief
  walking, a ghost patrolling, the warden approaching (script **B**, so there IS an approach long
  enough to photograph — the default script catches inside half a second), and a start/stop burst.
  Writes `glide-<subject>-strip.png` (contact strips), `glide-<subject>.gif` (2× slow) and
  `glide-live.json`.

## Left above / below a band

* `warden.loom D` area **5.4 %** and `warden.walk D` **6.0 %** — the loom is a 13°-pitched sheet and
  its D silhouette is the least sensitive of the twelve; every other body/facing lands 6.0–9.1 %.
* The 6–10 % area band and a "3–4 % squash-down" are **not simultaneously reachable** on these bodies.
  Measured, the drawn area responds to about half the geometric change, so 6–10 % needs an ≈11 %
  z-squash, not 4 %. The band was chosen over the adjective; the number is written down here so
  nobody re-derives it.
