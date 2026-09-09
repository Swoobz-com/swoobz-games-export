# `cast-config.json` — the one file all six S41 rigs read

Written 2026-09-09 (S42), the day Tim approved **cyan** as the rig and chose the ORIGINAL body.
Law of record: `docs/RIG-S41-BRIEF.md` (Tim, verbatim). Recipe: `docs/SPINE-S40-RECIPE.md`.

**The rule.** Every number that shapes a rig lives here, once. No number defined here may also
appear as a literal in a `_build.py`. Building violet is one line — `FIGURE = 'violet'` — plus
violet's own `parts.json`; everything else the script needs it reads from this file.

**Proof it holds for cyan:** `python output/spine-s41/cyan/_build.py` after the refactor writes a
`cyan.json` byte-identical to the approved one (md5 `4495c8e2…` on disk, blob `57f0dcd7…`), and
`_deliver.py` reproduces all 14 sheets, `sheets.json`, the GIFs, the silhouettes, `eyes-setup.json`
and `setup-vs-tile.json` byte-identically. Git shows none of them as modified.

---

## Shape

```
{
  "defaults": { ...every field below... },
  "figures": {
    "cyan":   { ...overrides + character... },
    "violet": ..., "pink": ..., "white": ..., "thief": ..., "warden": ...
  }
}
```

Resolution is `defaults` merged with `figures[FIGURE]`, **one level deep per block**: a figure that
overrides `lids` supplies a dict that is merged key-by-key onto the default `lids`, so it can change
`blink_ms` without restating the droop. Anything deeper is replaced wholesale.

```python
F = _merge(CFG['defaults'], CFG['figures'][FIGURE])
```

---

## Fields

### scale

| field | meaning |
|---|---|
| `rig_archetype` | `ghost` (hover + bottom-wave, no feet), `biped` (thief), `biped-heavy` (warden). The four ghosts share `_build.py`; the other two do not. |
| `board_px` | the figure's height on the board. Ghosts and thief 45, warden 58. |
| `rig_px` | the same height in rig units = `2 × board_px`. **1 rig px = 0.5 board px, everywhere.** |
| `tile_board_px` | 27.5. One tile. `move` is defined as exactly 2 tiles per loop. |

### the hover and the bob (brief §3)

| field | meaning |
|---|---|
| `hover_mean_rig_px` | the `hover` bone's setup y. **A MEAN, not a floor** — "ze zweven 3 px daarboven" with t=0 at the mean pose. 6.0 rig = 3.0 board. |
| `bob_amp_rig_px` | the vertical bob AMPLITUDE in rig px. A full ghost is 6.0 (= ±3 board px, the brief's "3 px"); **cyan is half: 3.0**. |
| `bob_cycles_per_idle` | 1 for everyone, **2 for violet** ("bob dubbel zo snel"). `move` runs at `2 ×` this. |

The hard rule the bob must respect is the OTHER one in §1: **nothing below the ground line**, gated
on the rendered alpha (`_measure.py`), not on the keys.

### the bottom-wave

| field | meaning |
|---|---|
| `wave_amp_rig_px` | hem amplitude of the three control bones. 2.0 = 1 board px. The brief gives the wave no number, so it was NOT scaled with cyan's half bob. |
| `wave_amp_power_rig_px` | the smaller amplitude `power` uses (1.5). |
| `wave_cycles` | cycles per clip: `idle` 1 (brief: "1 golf per idle-loop"), `move` 3 ("iets sneller"), `power` 1. |
| `wave_phases_deg` | `[120, 0, -120]` — the brief's "fase 120° uit elkaar". They sum to zero at t=0, which is what keeps t=0 the mean pose. |
| `wave_control_x_rig_px` | **per figure**: the x of `wave-1/2/3`, measured off that figure's own hem. `null` until measured. |

### the body squash — read the warning

| field | meaning |
|---|---|
| `squash.x` | body `scaleX` amplitude. 0.02. |
| `squash.y` | body `scaleY` amplitude. **0.0, and it must stay 0.** |

`body` sits ON the ground line (S40 recipe §2) so scaleY can never lift the hem off the floor. The
price of that pivot: **any scaleY multiplies the whole `rig_px` and moves the CROWN by
`rig_px × (scale − 1)`**. At 0.02 that was ±1.8 rig px landing in phase with cyan's bob, and the
measured head-top travel came out 5 board px against a bob of 3. Width-only fixed it. White's brief
asks for 1.08/0.94 — see `figures.white.character.WARNING`: give it a second bone above the hem, or
cut the amplitude until the MEASURED head-top travel is the bob.

### the lean (brief §3: "een lean van 6° in de bewegingsrichting")

| field | meaning |
|---|---|
| `lean.side` | −6.0. Spine + is CCW and the side skin faces +x, so leaning forward is negative. |
| `lean.front` / `lean.back` | 0.0. Front/back travel is into/out of the screen; a Z rotation cannot express it and reads as a hover-list. These are the off-contract `move-front` / `move-back` clips. |
| `lean.comp_ty` | 3.6 rig px of lift applied WHILE leaning. A 6° rotation of a ~74 rig px hem drops its leading corner ~3.6 rig px whatever the pivot, so it has to be paid for. Cost: the figure rides 1.8 board px higher in `move` than in `idle`. **Re-derive it per figure** — pink's ±3° dance changes it. |
| `lean.pivot_rig_px` | 45.0 — the `lean` bone at MID-figure, not at the hem. |

### the lids

| field | meaning |
|---|---|
| `lids.idle` | `[0.40, 0.60]` — the droop RANGE as `[lo, hi]` of lid `scaleY`. The script converts it to mean 0.50 / amplitude 0.10; the mean is what t=0 sits at. Tim approved this for cyan. |
| `lids.move` | `[0.45, 0.55]`, the shallower version. |
| `lids.power` | `"hidden"` — Tim's ruling: eyes OPEN in the bang, the eyelid attachments are keyed to `null`, no lid bone keys at all. |
| `lids.spot` | `"hidden"` (warden's `spot` = "ogen wijd"). |
| `lids.blink` | `[0.70, 1.00, 0.85]` — the three RENDERED cells: closing / closed / opening. Not symmetric on purpose: a real blink closes fast and opens slowly, and 0.75/1.00/0.75 would render cells 1 and 3 byte-identical, i.e. a two-frame blink. |
| `lids.blink_return` | 0.50 — the fourth key, back onto the idle droop mean. |
| `lids.blink_ms` | 120 (warden 300). The clip is `blink_ms/1000` s with keys at 0, ⅓, ⅔, 1 of it. |

### clip lengths and sampling

| field | meaning |
|---|---|
| `idle_loop_s` | 1.000, exactly. The engine drives track time; the rig knows no phase. |
| `move_loop_s` | 0.800 — **defined as 2 tiles of travel**, so nothing slides at any lane speed. |
| `keys_per_loop` | 24 authored keys per loop (not the render fps). |
| `power` | `hz` 10 (the tremble), `loop_s` 0.4, `pupil` 0.6 (pupils small), `mouth` `[1.35, 1.45]` (mouth to an O), `tremble_x_rig_px` 1.5, `tremble_y_rig_px` 0.8, `tremble_y_phase_rad` 1.9 (the y offset that makes it irregular). |
| `turn` | `s` 0.12, `squash` `[0.92, 1.06]` = scaleX/scaleY at the midpoint. The one place a body scaleY is legitimate: it is a 0.12 s one-shot where the height change is the point. |
| `mouth_sigh` | cyan's "mond zucht": mouth `scaleX ±0.06`, `scaleY ±0.18`. |

### render / sheet policy

| field | meaning |
|---|---|
| `fps` | the TRUE fps per clip, recorded per sheet. 12 fps aliases anything above ~5 Hz, so it is right for `idle` only: `move` 20 (wave at 3.75 Hz), `power` 30 (10 Hz tremble), `turn`/`blink` 25 (0.12 s → 3 cells). |
| `sheet.cell` / `sheet.root_in_cell` | `[60, 56]` and `[30, 52]` board px. One camera for every clip and every skin, so the engine blits any cell at the same anchor. |
| `sheet.ground_row` | 52 — the root row IS the lane ground line. Four rows below it stay in the cell so a violation is visible, not cropped away. |
| `sheet.render_scale` / `sheet.canvas` | 8 and `[960, 960]`, with `fitSetupPose` — pins one camera on the setup-pose bounds. |
| `sheet.resample` | `BOX` (area average). **Not LANCZOS**: at 16:1 its negative lobes throw a ringing alpha skirt ~1.8 board px past the true silhouette, which made a clean rig fail the ground gate. |
| `sheet.sheet_name_overrides` | `"anim\|skin": "sheetname"`. `move`+`side` ships as `move-side.png`; the lean-free clips ship as `move-front.png` / `move-back.png`. The engine sees three move sheets; `sheets.json` records which ANIMATION made each. |

### skins and the body layer

| field | meaning |
|---|---|
| `body.attachment_path` | the attachment `path`, i.e. `images/<path>.png`. |
| `body.inpainted` | `true` once the eye sockets + mouth cavity are painted out of the body layer. It switches the `side` recipe. |
| `skin_side.face_slide_rig_px` | INPAINTED path (S38 recipe): the whole face slides this far toward the leading edge. **3.5 is a measured ceiling for cyan, not a taste call** — the tightest part (`eyelid-R`) sits 5.93 rig px inside the body's alpha edge and the dark outline eats ~1.5 of it. Re-measure per figure. |
| `skin_side.pupil_lead_rig_px` | both pupils lead a further 2.5 so the ghost looks where it is going. |
| `skin_side.highlight_lead_rig_px` | 6.0. |
| `skin_side.drop_far_eye_when_not_inpainted` | the fallback when the body still has painted sockets: drop the far eye set and let the socket read as the far side of the head. Sliding the face there exposes a second pair of sockets. |
| `mesh` | the bottom-wave grid: `cols` 12, `rows` 6, `grow_rig_px` 0.25. The growth is gotcha G — the renderer clips per triangle, so triangles are authored INDEPENDENT and grown about their centroid in position AND uv, or a 1-px transparent grid lands in the shipped sheets. |

### clips and the render matrix

`clips` is the animation list; `render_matrix` is the `[anim, skin]` pairs that become sheets — 14
for a ghost. `_build.py` uses it for its clearance predictor and `_deliver.py` uses its length as a
completeness guard.

---

## Per-figure character (brief §3)

| figure | status | what the brief actually says |
|---|---|---|
| **cyan** | **APPROVED, built** | sloom: bob half height, eyelids sink further each loop, mouth sighs. The sink is built WITHIN the loop (a 1.000 s loop cannot accumulate across loops). |
| **violet** | not built | nerveus: bob twice as fast (`bob_cycles_per_idle: 2`), pupils dart, a short jerk every 0.5 s. Only the 0.5 s is Tim's — dart amplitude/rate and jerk shape are `null` + `TODO`. |
| **pink** | not built | brutaal: brow pops on each bob peak, grin stretches with it, `move` gains a ±3° dance. The dance stacks on the −6° lean, so pink's `lean.comp_ty` must be re-measured. |
| **white** | not built | dom-vrolijk: biggest squash/stretch 1.08/0.94, mouth always wide, head wobbles. **See the WARNING field** — 1.08/0.94 on a ground-pivot body is ±3.6 board px at the crown and would swamp its own bob. |
| **thief** | not built | NOT a ghost: no hover, no wave, no bob. Own clip set (`eat` 0.15 s, `hit` 0.4 s, `down` 0.8 s + 0.3 s respawn pop, `cheer` 0.6 s), 4 steps per 0.4 s, head bounces 4 px, cloak lags one frame. **No blink** (S38 lenzen-ruling). |
| **warden** | not built | NOT a ghost and 116 rig px, not 90. `spot` 0.3 s, `plant`, blink 300 ms, idle 0.55 Hz, 2 strides per 0.9 s with a 3 px dip, rim breathes by SCALE only (never alpha). |

Everything not in the brief is a `TODO` field with `null`, deliberately. **Do not invent numbers** —
measure them on the figure's own plate, or ask Tim.

---

## Two standing laws that are not numbers

1. **No colour, alpha or tint keys anywhere in a rig.** Tint (power mode), lava bounce and rim
   dimming are ENGINE layers on the `rim` and `body` slots.
2. **t = 0 is the mean pose on every loop.** It is the reduced-motion frame, the pin frame, and the
   frame the sheet root is measured from. `spine_close_loop` must report **0 bone keys added** — if
   it adds one, t=0 was not the mean pose. (It adds 2 attachment keys per loop clip: the eyelid
   `attachment` timelines are the only ones without a key at the loop end. That is expected.)
