# ENGINE · SESSION 40 · THE SECOND SPRITE SET (`CAST_SET`)

The Spine rigs of `docs/RIG-S40-BRIEF.md` arrive as **render sheets**, not as a runtime — the
engine has no Spine player and is not getting one (brief §5). So they are wired the way the S38
set is wired: as sprite sheets behind a switch, beside it, changing nothing while the switch is
off.

**The first law of this document: with `?cast=s38` the board must be BYTE-IDENTICAL to HEAD.**
Every S40 branch is therefore taken *after* a `CAST_SET === 's40'` test, no S40 file is loaded
while the switch is off, and no shared constant is re-valued.

---

## 1. THE SWITCH

```
var CAST_SET = 's38';                 // 's38' | 's40'
```
* URL: `?cast=s40` (read once at module load from `root.location.search`; anything else is `s38`).
* Dev hook: `SwoobahXLPlay.__castSet('s40')` — returns the set now in force. It calls the loader
  on first switch-on, so a page opened on s38 can be flipped without a reload.
* `SwoobahXLPlay.__castSet()` with no argument reads it.
* Default stays `s38` until the gates are green on s40. Changing the default is one line.

While the set is `s38` the S40 loader never runs: no `fetch`, no `Image`, no `litSprite`, no
texture. That matters beyond tidiness — S28's `13k` finding was that what is in the texture cache
changes how the board plate is rasterised, so an idle second sprite set is not a no-op.

## 2. THE SHEETS AND THE MANIFEST

`tools/cast-s40-install.py` copies `output/spine-s40/<fig>/sheets/*.png` into
`assets/cast-s40/<fig>/` and writes **one normalised** `assets/cast-s40/manifest.json`.
Nothing under `assets/ghosts-small`, `assets/ghost-clips`, `assets/player*`, `assets/hunter*` is
touched.

Normalising at build time is not cosmetic. The six `sheets.json` files disagree in four ways —
top-level-keyed by filename vs nested under `"sheets"`; keys with and without `.png`;
`root_in_cell` as `{x,y}` vs `[x,y]`; `cell` per sheet vs per figure — and one of them
(`nip`) carries non-sheet side-cars (`_pin`, `_note`) in the same object. The draw path must not
know any of that.

Manifest shape (per figure): `cell [w,h]`, `root [x,y]` (the ground-line pixel inside the cell),
`board_px_tall`, `walk_cycle_tiles`, `eyes` (a copy of `eyes-setup.json`), and
`clips[clip][skin] = {file, frames, loop, loop_seconds, fps, cell, root}`.

All six figures ship a uniform cell and root across every clip and skin, which is what lets the
root be the only anchor:

| figure | cell | root | tall | clips |
|---|---|---|---|---|
| thief | 79×74 | 39,69 | 50 | idle walk turn eat hit down cheer |
| warden | 96×80 | 48,74 | 64 | idle walk turn spot plant |
| doze | 84×62 | 42,59 | 50 | idle walk turn blink power |
| twitch | 72×64 | 36,58 | 50 | idle walk turn blink power |
| nip | 96×96 | 48,88 | 50 | idle walk turn blink power |
| blob | 96×80 | 48,72 | 50 | idle walk turn blink power |

`blink` is front+side only on twitch/nip/blob (doze also ships a back); thief and warden have no
blink by ruling (brief §2).

## 3. THE DRAW PATH — ROOT ON THE LANE MIDPOINT

The sheets are rendered at **board scale**: 1 sheet px = 1 board px, figure 50 px tall,
tile = 27.5 board px (`sheets.json` says so on every sheet). The rig's 2× is the *atlas*, not the
sheet, so the engine does **not** halve anything — it scales by the board's own tile:

```
scale = cellPx(col, row) / 27.5          // TILE_BOARD_PX
w = cell[0] * scale        h = cell[1] * scale
dx = x - root[0] * scale   dy = y - root[1] * scale
```

`x, y` is `cellToScreen()` of the actor's (fractional) square — the lane midpoint — so the root
lands on it exactly. This is the whole of the S38 `RADIUS_CELLS` / `LIFT_CELLS` / shared-bbox
machinery replaced by two numbers out of the manifest, and it is why no `SHARED-BBOX.json` and no
`tools/foot-lines.py` row is needed for s40.

It also answers "0.5 desktop / follow-cam on phone" without a second constant: `cellPx` already
carries the perspective and the S38 mobile camera's view scale, so `cellPx/27.5` **is** the
follow-cam factor.

### Shadow — one rule, no table
The S38 rule is "the ellipse's top edge sits on the sprite's foot line", and for s40 the foot line
**is the root**, by the rig's own law (nothing below the ground line). So

```
drop = PLAYER_SHADOW_RY_CELLS * SIZE_FRAC        // top edge exactly on y
```
with the thief's ink (`PLAYER_SHADOW_FILL`) and his rx/ry for every figure; the warden keeps his
1.2× size. `ART_FOOT_FRAC` and `shadowDrop()` are untouched and unread on this path.

### Lava bounce, flicker, hit flash
Unchanged layers. Each **idle** and **walk** sheet gets one pre-baked ember copy through the same
`litSprite` (decode → prove → retry) → `exportSprite` (Image, never a canvas) pipe, and
`drawLavaBounce` blits it in the same three bands at the same `LAVA_BOUNCE_ALPHA ×
lavaBounceFlicker(clock)`. Clip sheets get no warm copy — the S37 law, for the same texture
reason. `drawLavaBounce`'s `box` argument now also accepts `[w,h]` for non-square cells; passed a
number it behaves exactly as before, which is what keeps s38 byte-identical.
The thief's white-hot copy is baked for `walk`, `idle` and `hit` only (the only sheets that can be
on screen while `hitFlash` is non-zero).

**No colour keys come out of the rig** (brief §4) and none are added: tint, bounce and flicker
stay engine layers.

## 4. PACING

### walk — exactly 2 tiles per cycle, distance-driven
`WALK_TILES_PER_CYCLE` is **per figure** (all six ship 2; Twitch can be set to 1 later without
touching the others). The phase is the actor's own odometer, never a clock:

| actor | tiles travelled |
|---|---|
| thief | `play.walkCells` |
| ghost | `g.step + g.prog` |
| warden | `h.t / HUNTER_STEP_MS` |

```
frame = floor(tiles / WALK_TILES_PER_CYCLE * frames) % frames
```
This replaces `WALK_CELLS_PER_CYCLE 4.0` and `HUNTER_WALK_CELLS_PER_CYCLE 8.0` **for the s40 set
only**; both constants keep their values and still drive s38. Feet cannot slide at any lane speed
because the cycle is defined in distance, not in time.

### idle — the engine paces it, the rig knows no phase
```
trackSeconds = clockMs/1000 * hz + phaseRad / TAU
frame = floor(trackSeconds * frames) % frames          // loop_seconds is exactly 1.0 for every idle
```
with `hz` = 0.9 (ghosts, thief) / 0.55 (warden) and the phases already in the engine:
`GHOST_BREATH_PHASE_RAD * i`, `PLAYER_BREATH_PHASE`, `HUNTER_BREATH_PHASE` (commit `b1d0dd76`).
`t = 0` is the rig's mean pose, which is the reduced-motion frame and the `13k` pin frame.
`prefers-reduced-motion` pins the idle to frame 0 exactly, as it pins the flicker to its mean.

### one-shots
`frame = clipFrame(frames, t, span)` — the engine's existing helper, last frame held.

## 5. STATE → CLIP (the mapping table)

`turn` fires on a facing change for every figure (0.12 s one-shot) and outranks `walk`/`idle`.

### thief (`drawPlayer`)
| engine state, as selected today | s40 clip | span |
|---|---|---|
| `playerClip() === 'hit'` | **hit** | `CLIP_MS` |
| `playerClip() === 'celebrate'` | **cheer** | `CLIP_MS` |
| `playerClip() === 'idle_break'` | **idle** (fallback — the contract has no idle_break) | — |
| a dot was just eaten (`play.eatAtMs`) | **eat** | `S40_EAT_MS` 150 ms, re-triggerable at 6/s |
| `playerMoving()` | **walk** | odometer |
| parked | **idle** | 0.9 Hz + `PLAYER_BREATH_PHASE` |
| facing changed | **turn** | 120 ms |
| bust / death | **down** — *not wired*: the engine has no death state on this layer today (a bust settles the round and the thief keeps standing). The sheet ships; the hook is `play.downAtMs`. |

`eat` is a new engine beat: `consumeHere()` writes `play.eatAtMs`. It is written on **both** sets
(one assignment, no read on s38) so the two paths cannot drift; nothing reads it unless
`CAST_SET === 's40'`.

### ghosts (`drawGhosts`)
Index → figure, by `GHOST_COLOURS` order, keeping each index's blink schedule:

| i | S38 colour | S40 figure | blink period |
|---|---|---|---|
| 0 | cyan | **Doze** | 3.2 s |
| 1 | violet | **Twitch** | 4.0 s |
| 2 | pink | **Nip** | 4.8 s |
| 3 | white | **Blob** | 3.6 s |

(`docs/CAST-S39-PROMPTS.md`: Doze round/blue, Twitch tall/lilac, Nip small/green, Blob wide/cream.
Violet→Twitch and white→Blob are the hue matches; cyan→Doze and pink→Nip follow.)

| engine state | s40 clip | span |
|---|---|---|
| `ghostClip() === 'strike'` | **power** (one-shot) | `GHOST_STRIKE_CLIP_MS` |
| `ghostClip() === 'sprint'` | **walk** (the chase odometer; the engine's 0.88/1.15 sprint stretch stays) | odometer |
| `ghostClip() === 'spook'` | **power** (one-shot) | `GHOST_SPOOK_MS` |
| `ghostClip() === 'taunt'` | **idle** (fallback — the contract has no taunt) | — |
| walking | **walk** | odometer |
| standing (`g.dir === null`) | **idle** | 0.9 Hz + `i * GHOST_BREATH_PHASE_RAD` |
| player holds a power pellet | **power** (loop) — *not wired*: there is no power-pellet state in this game. Hook: `play.powerUntilMs`. |
| blinking | **blink** | see §6 |

### warden (`drawHunter`)
| engine stage | s40 clip | span |
|---|---|---|
| `approach`, `approach2` | **walk** | `h.t / HUNTER_STEP_MS` |
| `search` | **spot** for the first 300 ms, then **plant** (loop, paced 0.55 Hz + `HUNTER_BREATH_PHASE`) | `HUNTER_SEARCH_MS` is 350 ms |
| `withdraw` | **walk** | odometer |
| `lunge` | **idle** (fallback — the contract has no lunge) | — |
| `caught` | **idle** (fallback — the contract has no caught) | — |
| loom cross-fade + visor glow | **OFF for s40.** There is no pitched loom render of the Spine warden and no measured visor coordinates on his new sheets; cross-fading the S38 loom over an S40 body would ghost two different characters. `HUNTER_LOOM_*` is untouched and still drives s38. |

## 6. BLINK

The engine keeps the S38c schedule per **index** (cyan 3.2 / white 3.6 / violet 4.0 / pink 4.8 s,
`ebd18c7d`) and `ghostBlinkClosed()` is unchanged. What changes for s40:

* `drawGhostLids` is **OFF** — its eye boxes are stencilled off the S38 ghost sheets and mean
  nothing on the new art;
* while the figure's current clip is `idle`, the **blink sheet** is drawn instead, its 3 frames
  over the 120 ms closure;
* **while the figure is WALKING it does not blink.** Substituting a 3-frame blink sheet for the
  walk sheet would freeze the body mid-stride for 120 ms, which is worse than a missed blink. The
  rig has no walk-blink, and a lid drawn at the setup-pose eye box drifts because the head moves.
  **This is the one open decision on this page** — the fix is either a `blink` variant per walk
  frame from the rig, or an engine lid driven by per-frame eye boxes; both are rig-side work.
* `prefers-reduced-motion`: eyes stay open (unchanged).

Eye boxes from the rigs' setup pose are copied to `assets/cast-s40/<fig>/eyes.json` and reported
by `__castS40()` so `_qa-hit-visible.mjs` and the camera gate can be re-measured against them.

## 7. WHAT THE S38 CONSTANTS BECOME

| s38 | s40 |
|---|---|
| `PLAYER_ART_RADIUS_CELLS` / `GHOST_ART_RADIUS_CELLS` / `HUNTER_ART_RADIUS_CELLS` (box radii) | gone — the cell size and the scale carry it |
| `*_LIFT_CELLS` (hover inside the box) | gone — the root is the anchor, and the rig hovers in the sheet |
| `PLAYER_ART_BOX` 128 / `GHOST_ART_BOX` 128, `PLAYER_ART_COLS` 6 | per-clip `cell [w,h]`, one row, `frames` cells |
| `PLAYER_ART_FRAMES` 12, `GHOST_ART_FRAMES` 12 | per-clip `frames` |
| `WALK_CELLS_PER_CYCLE` 4.0, `HUNTER_WALK_CELLS_PER_CYCLE` 8.0 | `WALK_TILES_PER_CYCLE` per figure = 2 |
| `ART_FOOT_FRAC` + `shadowDrop()` | `drop = RY` (the root is the foot line) |
| `PLAYER_FILL`, `HUNTER_FILL` (declared drawn ink, gated at ≤55) | `PLAYER_FILL_S40`, `HUNTER_FILL_S40` — **re-measured off the s40 render and declared per set** |
| `HUNTER_LOOM_*`, `HUNTER_LOOM_VISOR` | unused on s40 (see §5) |
| `GHOST_EYES`, `GHOST_LID`, `GHOST_CREASE` | unused on s40 (see §6) |

Every one of them keeps its value and keeps driving s38.

## 8. FILES

```
docs/ENGINE-S40-CASTSET.md      this page
tools/cast-s40-install.py       output/spine-s40 -> assets/cast-s40 + the normalised manifest
assets/cast-s40/manifest.json   the ONE table the loader reads
assets/cast-s40/<fig>/*.png     93 sheets, copies; the S40 originals are untouched
assets/cast-s40/<fig>/eyes.json the rig's setup-pose eye boxes, for the gates
js/castset-s40.js               the generic loader + the clip tables (no canvas, no game state)
js/xlplay.js                    the switch and three s40 draw branches
```
