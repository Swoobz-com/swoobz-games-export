# SWOOB KENO r3 rigs: wiring for codotty

Source of truth: `docs/HIT-RULES-D14.md` §2.1 (beat sheet) and §2.2 (turbo). Built by `build_rig.py` through spine-mcp.
This is a producer self-check, not a verification. gateotty verifies V30 to V32 independently.

## Files (all in `art/r3/rig/`)

| file | what |
|---|---|
| `cannon_tl.json` `cannon_tr.json` `cannon_bl.json` `cannon_br.json` | desktop guns, one skeleton per corner |
| `cannon_left.json` `cannon_right.json` | phone guns |
| `impact.json` | cell-mounted impact rig with the `hit` and `splash` animations |
| `swoob_rig.atlas` + `swoob_rig.png` | one shared atlas for all 7 skeletons (1024x1024, straight alpha, `pma: false`) |
| `images/` | the loose source images (copies of `art/r3/gun`, `art/r3/fx`, plus the procedural FX) |

The six cannon files differ only in the root bone setup (rotation, scale, mirror) and in the gun region. Their
`animations` blocks are byte-identical (hash-checked in `numbers_runtime.json`).

## Runtime

- Format: Spine **4.3** JSON (`skeleton.spine = "4.3.0"`). Load it with `@esotericsoftware/spine-webgl`, `spine-canvas`
  or `spine-player` **4.3.x**. The instrument ran it on `@esotericsoftware/spine-core` **4.3.13**, and all 7 files load through
  `AtlasAttachmentLoader(swoob_rig.atlas)` with no missing region.
- spine-webgl 4.3 changed the signature to `drawSkeleton(skeleton, slotRangeStart=-1, slotRangeEnd=-1, transform)`. Old
  code that passes `true` as the second argument draws **nothing** and throws no error.
- `AnimationStateData.defaultMix = 0` is **required**. As a must-fail control, a 0.1 s mix moved the gun 46 to 144 px off
  its own trace, which fails V30.
- Every `setAnimation` uses `loop = false`. Every clip ends on a static terminal pose: the gun sits at its setup pose and
  every FX slot is hidden.
- Scheduling: fire from one origin. If the rAF tick lands after the scheduled time, set
  `entry.trackTime = now - scheduled` right after `setAnimation`. The instrument tested this with 13 to 20 ms jittered
  frames and got a deviation of 6e-13 px.

## Coordinates

- **Cannon:** each skeleton's origin is the gun's pivot, the trunnion 35 % up the barrel from the knob. Skeleton units are
  **base-plate px** (`art/r3/gun/base_desktop.png` 2304x1440, `base_phone.png` 1082x2402), because the root bone already
  carries the rotation and the barrel-length scale. Set `skeleton.x, y` to the pivot and `skeleton.scaleX = scaleY =` the
  same factor that maps the base plate to the screen (desktop view px = plate px / 1.6). The skeleton is y-up. If your
  renderer is y-down, flip `scaleY` as you would for any Spine skeleton. The rest pose is pixel-registered to the base
  plate.
- **Impact:** the origin is the contact point (cell centre), and **100 units = one cell width**. Set `scaleX = scaleY =
  cellWidthPx / 100`. Draw it above the boat. The DOM white flash (≤ 42 ms, under the numeral), the hit-stop CSS and the
  boat to chest beat stay in the DOM, not in the rig.

| corner | base | pivot (plate px) | pivot (desktop view px) | root rot | root scale (px/unit) | mirror | barrel L (px) | muzzle tip (plate px) = shell spawn |
|---|---|---|---|---|---|---|---|---|
| tl | desktop | 268, 213 | 167.5, 133.1 | 135.0 | 1.4425 | -1 | 144.3 | 202, 147 |
| tr | desktop | 2009, 219 | 1255.6, 136.9 | 43.75 | 1.3014 | +1 | 130.1 | 2070, 161 |
| bl | desktop | 103, 1099 | 64.4, 686.9 | -149.15 | 1.7939 | -1 | 179.4 | 3, 1159 |
| br | desktop | 2184, 1096 | 1365.0, 685.0 | -24.92 | 1.8746 | +1 | 187.5 | 2295, 1147 |
| left | phone | 301, 2173 | (phone plate px) | 100.59 | 3.2656 | +1 | 326.6 | 262, 1964 |
| right | phone | 783, 2172 | (phone plate px) | 79.32 | 3.2361 | -1 | 323.6 | 822, 1965 |

Corner choice stays in the game and is geometry only: `gun = f(cell index)`, the nearest corner on desktop and the
nearer of left/right on phone. The rig has no input that could read an outcome.

## Animations (30 fps; frames = the count spine-mcp renders with no duration argument, round(duration x 30))

| skeleton | animation | duration | frames | track | purpose |
|---|---|---|---|---|---|
| cannon_* | `idle` | 1.000 s | 30 | 0 | static rest pose (there is no rope or crew plate, so nothing sways) |
| cannon_* | `fire` | 0.320 s | 10 | 0 | anticipation 0 to 60 ms, **FIRE at 60 ms** (event `shot`), recoil peak -18 % L at 140, overshoot +4 % at 260, rest at 320 |
| cannon_* | `fire_turbo` | 0.145 s | 4 | 0 | turbo: anticipation 0 to 40, **FIRE at 40 ms**, peak -18 % at 80, overshoot +4 % at 115, rest at 145 |
| cannon_* | `fire_reduced` | 0.320 s | 10 | 0 | prefers-reduced-motion: muzzle_0 stepped on 60 to 160 ms, no recoil |
| cannon_* | `puff_a` `puff_b` `puff_c` | 0.436 s | 13 | 1 / 2 / 3 | directional smoke puff: spawns at +16 ms, drifts along the barrel, gone by 436 ms |
| impact | `hit` | 0.240 s | 7 | 0 | fire burst 0 to 150 (held static 0 to 60 = hit-stop), shock ring 60 to 180 (0 to 100 % cell width), 5 shards 60 to 235 |
| impact | `splash` | 0.300 s | 9 | 0 | splash_0/1/2/3 at 0/60/120/180 ms, spray column peaks at 120, foam grows 0 to 210, removed at 300 |

Muzzle flipbook inside `fire` and `fire_turbo`: `muzzle_0` at t0, `muzzle_1` at t0 + 33.3 ms, `muzzle_2` at t0 + 66.7 ms,
off at t0 + 100 ms. The blend is additive.

## When to trigger (per HIT-RULES §2)

Normal play, shot `k` = 0..9, times measured from pointerdown:

1. `T_k = k x 340 ms`: `gun.state.setAnimation(0, 'fire', false)`. The clip carries the 60 ms anticipation, so its FIRE
   frame lands on `t0 = 60 + k x 340`, the spec's shot time. The boom (#3) and the shell spawn go on `t0`.
2. `t0`: `gun.state.setAnimation(1 + (n % 3), ['puff_a','puff_b','puff_c'][n % 3], false)`. Here `n` counts this gun's
   own shots. A puff lives 436 ms, longer than one shot step, so three puff tracks rotate.
3. Landing at `t0 + 320`: on the cell's impact instance, `setAnimation(0, isHit ? 'hit' : 'splash', false)`. It plays
   1:1 at every landing and is non-blocking.

Turbo (§2.2): `T_k = k x 150`, use `'fire_turbo'`, `t0 = 40 + k x 150`, landing `t0 + 140`. The puff and impact rules
are unchanged.

Reduced motion: `'fire_reduced'` in place of `fire`. I suggest skipping the puff there. The impact rig under reduced
motion is not specified; that is the designer's call.

**Do not apply hit-stop to the cannon rig.** Cadence row 5a says hit-stop is "local to the struck cell + cannon". At
every landing but the last, though, the same gun may already be in the next shot's anticipation (T13). Freezing it would
make that shot's `fire` trace differ from the others, and V30 would fail. The impact clip's 0 to 60 ms is already a held
frame. This contradiction goes back to the designer.

Do not chain game logic off the `shot` event. It exists only so a probe can confirm sync.

## Turbo answer

`fire` (320 ms) cannot fit a 150 ms step. Replaying it at a timeScale of 2.13 would squeeze the muzzle flipbook to
47 ms. Letting the next shot cut it off truncates the trace, and V30 fails (the control run counted 9 truncations). So
turbo uses its own clip, `fire_turbo` (145 ms). The muzzle flipbook (0/33/67/100 ms after t0), the recoil peak (-18 %),
the kick (+4°) and the overshoot (+4 %) all match `fire`. Only the return dwell is compressed, as §2.2 allows.
`hit` (240 ms) and `splash` (300 ms) play at timeScale 1 in turbo. Each landing uses its own cell instance, so the 150 ms
spacing never overlaps an impact clip. `hit` also ends inside the turbo 260 ms hit beat. The per-hit look is
byte-identical between the two modes.

## Axis: deviation from the brief (read this)

The brief says to recoil along `measure.json`'s `recoil_axis`. The rig instead recoils along the **measured barrel axis**
(muzzle mouth and cascabel knob picked on 4x grid renders, ±2 px; tr ±4 px), because the plates contradict
`measure.json`:

| corner | measured recoil (image, y-down) | measure.json | angle between |
|---|---|---|---|
| tl | (+0.707, +0.707) | (-0.86, +0.51) | 104° |
| tr | (-0.722, +0.692) | (+0.86, +0.51) | 106° |
| bl | (+0.859, -0.513) | (-0.90, +0.44) | 175° (measure.json points at the muzzle) |
| br | (-0.907, -0.421) | (+0.90, +0.44) | 179° (measure.json points at the muzzle) |
| left | (+0.184, +0.983) | (0, 1) | 11° |
| right | (-0.185, +0.983) | (0, 1) | 11° |

Following `measure.json` literally would drive bl/br forward and slide tl/tr sideways. One table in `build_rig.py`
(`POINTS`) holds the axis, so replacing a plate means editing four numbers and rebuilding.

## Plate problems for plateotty (spend question, not fixed here)

1. **All four desktop guns point away from the board.** Their muzzles face the screen corners (tl up-left, tr up-right,
   bl down-left, br down-right), so on desktop the flash and puff shoot off-screen and the shell would have to leave
   backwards. The phone guns (left, right) point at the board and are correct. Needed: 4 desktop gun cuts with the
   muzzle toward the board, with a matching base. After that, only `POINTS` changes.
2. **The inpainted hole shows when the gun recoils.** A recoil of -18 % L is 26 to 59 plate px, and it exposes the blurred
   patch under each gun for about 100 ms. Needed: a clean base under each gun, or a smaller amplitude (designer).
3. **Desktop cuts carry scenery.** tl carries a stone block, tr and br carry parapet arcs, and bl carries a rail. All of
   it slides and kicks with the gun.
4. The barrel is not cut apart from the carriage, so the +1.5° / +4° "barrel rise" rotates the whole plate about the
   trunnion. There is no crew or rope plate, so `idle` is static and there is no crew brace.
5. `splash_3` touches its 160 px canvas edge (the ring is clipped left and right). No water-column plate exists: the
   `spray` layer is procedural.

Procedural layers ($0, generated in `build_rig.py plates`): `ring` (shock ring), `shard_0..4` (splinters), `puff`
(cannon smoke), `spray` (miss water column), `anchor` (4 px transparent). Everything else is a copied plate.

## Build notes for gateotty

- Rebuild: see the docstring at the top of `build_rig.py`. Pixel instrument: `measure_rig.py` writes `numbers_pixel.json`.
  Runtime trace instrument: `measure_rig.mjs` writes `numbers_runtime.json`.
- Renders: `render/<clip>_<corner>/f_%04d.png` holds 60 frames at 1x (2x box-averaged in premultiplied space),
  transparent. `render/sheet_*.png` and `render/*.gif` are in situ over the base plate. `round_normal_*` is the same gun
  firing twice at 340 ms with puffs. `round_turbo_*` is four `fire_turbo` shots at 150 ms. `render/_raw/*` holds the
  shipped clips rendered with no duration argument; the frame counts are 10/4/10/30/13/7/9 (fire, fire_turbo, fire_reduced, idle, puff, hit, splash).
- Render-only copies live in `render/_json/`. The shipped JSONs are never padded.
- Key times avoid the 30 fps sample instants (spine-mcp renderer gotcha). The splash foam key sits at 210 ms instead of
  200 ms for that reason.
