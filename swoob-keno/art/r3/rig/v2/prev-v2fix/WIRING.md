# SWOOB KENO cannon + impact rigs v2: wiring for codotty

Built by rigotty on 2026-09-23 with `build_v2.py` through spine-mcp. This is a producer self-check, not a verification: gateotty verifies after this.
- Why v2: gateotty failed round 1 (`../VERIFY-gateotty.md`, P0-SOURCE). v2 binds only plates cut from the backdrop the game actually ships, `art/r3/backdrop/desktop-d14.png`. Round-1 files in `art/r3/rig/` are untouched.
- Specs:
  - `docs/HIT-RULES-D14.md` §2.1 and §2.2.
  - `output/artotty-s7/RULING-GUNS.md`, including its "R2 residuals" section.
  - `art/r3/gun-d14/r2/handoff_rigotty.json`.

## Files (all in `art/r3/rig/v2/`)

| file | what |
|---|---|
| `cannon_bl.json` `cannon_br.json` | Desktop guns. Units are backdrop px; root = the backdrop's top-left corner. |
| `cannon_phone.json` | The single phone bastion, bottom-left. Units are bastion px; root = the top-left corner of `bastion_bl_r2.png`. The bastion plate is slot `bastion` inside this rig, so do not draw it a second time as an `<img>`. |
| `impact.json` | Cell-mounted impact with `hit` and `splash`. Origin = cell centre, 100 units = 1 cell width. |
| `swoob_rig_v2.atlas` + `swoob_rig_v2.png` | One shared atlas: 2048x1024, straight alpha (`pma: false`), RGB bleed-filled under alpha 0. |
| `images/` | Loose sources. `plate_sources.json` gives the source path and md5 of each file. |

All four files are Spine **4.3** JSON. The three cannon files have byte-identical `animations` blocks (md5 in `numbers_v2_runtime.json`). They differ only in their setup bones and regions.

## Runtime rules

- Load with spine-webgl, spine-canvas or spine-player **4.3.x**.
- spine-webgl 4.3 changed the signature to `drawSkeleton(skeleton, slotRangeStart=-1, slotRangeEnd=-1, transform)`. Passing `true` as the second argument draws nothing.
- `AnimationStateData.defaultMix = 0` is **required**. The must-fail control with 0.1 s moved the pose by 4.5–5 units.
- Every `setAnimation(..., false)` is non-looping. Every clip ends on a static terminal pose: the gun is at its setup pose and every FX slot is empty.
- Do not apply hit-stop to a cannon skeleton. See gateotty ruling (a): the struck cell only.
- Gun choice stays geometric (`gunForCell`): desktop picks `bl` or `br` only; phone always uses the bastion.
- The DOM nodes for `tl`, `tr`, `left` and `right`, and the round-1 `<img class="cannon-gun">` plates, go away.

## Animations (30 fps; frames = the count spine-mcp renders with no duration argument)

Times are ms from FIRE (the fire frame, `ctx.fireAt`).

| skeleton | animation | track | duration | frames @30 | content |
|---|---|---|---|---|---|
| cannon_* | `idle` | 0 | 1000 ms | 30 | Static rest pose. The setup pose is the same, so you never need to play it. There is no crew or rope plate, so nothing sways. |
| cannon_* | `fire` | 0 | 320 ms | 10 | Clip starts at FIRE−60. Anticipation: +2 %L forward, barrel +1.5°. FIRE at clip 60 ms (event `shot`). Recoil peak −18 %L (34.3 backdrop px) with barrel +3° at FIRE+80. Overshoot +4 %L at +200. Static at +260. |
| cannon_* | `fire_turbo` | 0 | 145 ms | 4 | Clip starts at FIRE−40. Same amplitudes as `fire`. **Timing is compressed honestly:** peak at FIRE+40 (normal +80), overshoot at +75 (normal +200), static at +105 (normal +260). The kick-out and the return are both compressed, because a 150 ms step cannot hold the normal curve. |
| cannon_* | `fire_reduced` | 0 | 100 ms | 3 | For prefers-reduced-motion. Starts AT FIRE. `muzzle_flash_0` shows 0–100 ms, stepped; there is no recoil. One clip covers both the 340 and 150 ms spacing. |
| cannon_* | `muzzle_a` / `muzzle_b` | 1 / 2 | 291.7 ms | 9 | Starts AT FIRE. Painted flipbook at 24 fps: F0 0–41.7 (native size, 160 px flame), F1 41.7–125, F2 smoke 125–291.7. F2 fades alpha 1→0 and grows 1.00→1.15 about the mouth. Round-robin per gun (`n % 2`): life is 292 ms against a 150 ms turbo step. |
| impact | `hit` | 0 | 250 ms | 8 | Painted fire at 1.4 cells. F0 0–41.7 at scale 0.8 with the additive core; F1 41.7–125 and F2 125–250 at 1.0. F2 fades over 175–250. Clear from 250 ms. |
| impact | `splash` | 0 | 300 ms | 9 | `splash_0..3` at 0/60/120/180 ms, spray peak at 120, gone at 300 (round-1 plates, unchanged). |

## Anchors per viewport

**Desktop (landscape ≥ 1024 px)**
- `.ground` is `inset: -8px` with `desktop-d14.png` at `center / cover` (2752x1536).
- With `Gw = W+16` and `Gh = H+16`:
  - `s = max(Gw/2752, Gh/1536)`
  - `ox = −8 + (Gw − 2752·s)/2`
  - `oy = −8 + (Gh − 1536·s)/2`
  - At 1440x900: `s = 0.59635`, `ox = −100.58`, `oy = −8.0`.
- Skeleton world `(x, y)` is y-up backdrop px, so CSS = `(ox + s·x, oy − s·y)`.
  - Place the root at `(ox, oy)` with `scaleX = s` and `scaleY = −s` in a y-down canvas. With a y-up camera, use `+s` and flip the camera.
- The ground swells ±6 px (`gfx-ground-swell`, 25 s). Draw the cannon canvas inside `.ground`, or give it the same transform, or the guns slide off their towers.
- At rest the stack (basepatch, shadow, carriage, barrel, occluder) redraws d14's own carriages plus the bronze barrel.
  - At 1440x900 about 18 % of each gun lies outside the viewport (plateotty measured 82 % visible). The sheets dim that part.
- Shell spawn = world position of bone `mouth`, read after `apply` on the FIRE tick. At rest at 1440x900 that is CSS (107.8, 661.0) for `bl` and (1332.3, 661.8) for `br`, before the swell.
  - The barrel aims along its own axis: 33.9° above horizontal for `bl`, 148.4° for `br`, as y-up world angles.

**Phone portrait**
- The bastion is an overlay pinned to the viewport. It is not on the backdrop: d14's painted guns are off-screen on phone.
- Bastion scale `k = 0.30` CSS px per bastion px (162x151.8 CSS).
- Root (bastion top-left) at `left = −0.04·vw` and `top = 1.03·vh − 506·k`. On 412x915 that is (−16.48, 790.65).
- CSS = `(left + k·x, top − k·y)`.
- The gun group is already rotated −15° inside the rig (bone `group`), so the barrel aims at −49.6° (image).
- Mouth at rest: CSS (75.3, 814.7) on 412x915.
- Fallbacks from RULING-GUNS §4:
  - If the panel's left edge is under 40 % vw: `k = 0.24`.
  - If it is under 30 % vw: off-screen gun (Tim's call).

**Impact**
- Root at the struck cell's centre, `scale = cellWidthCSS / 100`, drawn above the struck cell.
- The painted fire spills at most 0.17 cell into each neighbour and never touches a neighbour numeral (0 px, measured on the real board). z-order against the neighbours therefore does not matter.
- The DOM white flash, the hit-stop and the boat→chest beat stay in the DOM.

## Scheduler: the call order (gateotty backlog #3)

The rule: queue the clip and its start time from the timer, then start it **inside the rAF tick, after `update(dt)`**, with `trackTime = now − S`, then `apply`.
- If you start it in the timer, or set `trackTime` before `update`, the next `update` adds `dt`.
- The must-fail controls in `measure_v2.mjs` show what that costs: 14–23 units of pose error and 16–47 wrong attachment frames per 10-shot run.

```js
import { installRig } from './cannon.js';
import { Physics } from '@esotericsoftware/spine-webgl';          // 4.3.x
const queue = [];                    // { r: rig instance, track, clip, S (ms, performance.now clock) }
const MUZZLE = ['muzzle_a', 'muzzle_b'];
let mode = 'normal';                 // 'normal' | 'turbo' | 'reduced': frozen for the whole run (HIT-RULES 2.2)

installRig({
  leadMs: 60,                        // one const for every mode; turbo starts its clip 40 ms before FIRE via S below
  fire(gunName, gunNode, ctx) {      // cannon.js calls this from a timer at ctx.fireAt - 60 (it may be late)
    const r = guns[gunName];         // { skeleton, state, n } one per gun, state.data.defaultMix = 0
    if (mode === 'reduced') { queue.push({ r, track: 0, clip: 'fire_reduced', S: ctx.fireAt }); return; }
    const turbo = mode === 'turbo';
    queue.push({ r, track: 0, clip: turbo ? 'fire_turbo' : 'fire', S: ctx.fireAt - (turbo ? 40 : 60) });
    const k = r.n++ % 2;             // this gun's own shot counter
    queue.push({ r, track: 1 + k, clip: MUZZLE[k], S: ctx.fireAt });
  },
  impact(cell, variant) {            // called on the landing frame
    const r = impactFor(cell);       // one instance per cell (pool), defaultMix = 0
    queue.push({ r, track: 0, clip: variant === 'HIT' ? 'hit' : 'splash', S: performance.now() });
  },
});

let last = performance.now();
function tick(now) {                 // requestAnimationFrame timestamp: same clock as performance.now()
  const dt = (now - last) / 1000; last = now;
  for (const r of live) r.state.update(dt);                                   // 1. update(dt) FIRST
  for (let i = 0; i < queue.length;) {                                        // 2. start every due clip
    const q = queue[i];
    if (q.S <= now) {
      const e = q.r.state.setAnimation(q.track, q.clip, false);
      e.trackTime = (now - q.S) / 1000;                                       //    inside this frame, after update
      queue.splice(i, 1);
    } else i++;
  }
  for (const r of live) { r.state.apply(r.skeleton); r.skeleton.updateWorldTransform(Physics.update); } // 3. apply
  draw();                                                                     // 4. draw
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
```

- Entries with `S` in the future wait in the queue. That is why one `leadMs` (60) serves `fire` (starts at FIRE−60), `fire_turbo` (FIRE−40), `fire_reduced` and the muzzles (FIRE).
- Margins:
  - `fire` 320 ms < 340 ms step.
  - `fire_turbo` 145 ms < 150 ms step (5 ms).
  - Muzzle 291.7 ms < 2 × 150 ms.
  - `fire_reduced` 100 ms < 150 ms.
  - `hit` 250 ms ends inside the turbo 260 ms hit beat.
- Do not chain game logic off the `shot` event. It exists only for probes.

## Deviations from the specs (with reasons)

1. **`fire_turbo` timing:** peak +40, overshoot +75, static +105 (normal: +80 / +200 / +260). §2.2 must state this; gateotty measured the same in round 1.
2. **Barrel kick +3°**, not §2.1's +4°. RULING-GUNS §1 supersedes it.
3. **Muzzle on its own tracks** (`muzzle_a` / `muzzle_b`), not inside `fire`.
   - The painted blast lasts 292 ms. Inside `fire` it would reach FIRE+292, which is 352 ms of clip against a 340 ms step, so the next shot would cut it.
   - §2.1's "off at 100" is superseded by RULING-GUNS §2 (292 ms including smoke).
4. **No separate procedural puff.** The painted F2 smoke is the puff. It is glued to the barrel (task item 1), so it rides the recoil instead of drifting 420 ms along the axis.
5. **`muzzle_flash_0` was re-cut at native scale** (160 px flame; the shipped plate is 92 px), following R2 residual 3.
   - The re-cut runs plateotty's own `fx_r2.muzzle()` code path with F0's extra factor set to 1.0 (`build_v2.recut_muzzle`).
   - Positive control: re-derived F1 and F2 are byte-identical to the shipped files.
   - F0/F1 flame length is 0.86 on plateotty's measure (F1 = 185 px from its flame start) and 0.67 on the raw fire-mask extent (160/238).
6. **The F2 smoke region is seated 5 plate px back** along the axis. The painted smoke ring is hollow on the axis, so its rim started 4 px ahead of the mouth. See the muzzle gap numbers.
7. **Hit plates:** the 256 px master is used on desktop and phone instead of the 176/120 plates. At 1.4 cells the display needs 246 device px on desktop (dpr 2) and 221–252 px on phone (dpr 2.6–3), so 176/120 would be upscaled.
8. **Hit layers:** round-1 `ring` and `shards` are dropped. The painted sheet carries the splinters and the smoke ring (RULING-GUNS §2).
9. **`idle` is static.** There is no crew or rope plate.

## Missing plates (plateotty)

- **Splash:**
  - No foam-ring plate and no water-column plate. `spray` is round-1 procedural sparkle.
  - `splash_3` is clipped at its 160 px canvas edge.
- **Idle sway** (crew, rope): none.

## Self-check (rigotty's instrument; it does not count)

| gate | layer / window / denominator | number |
|---|---|---|
| V30 | Runtime; full pose vs every track's clip at (now − S); 10-shot rounds (normal, sparse, turbo, reduced); clocks 60 / 144 / 30 Hz and jitter 8–33 ms with drops | 0 units, 0 attachment mismatches, 0 cut clips, 0 shots with an unseen muzzle frame. Must-fail controls: S2 22.1 units / 47 att; S3 17–22.6 / 16–21; mix 0.1 5.0; `fire` at 150 ms 9 cuts |
| V31 | Runtime; impact hit→splash→hit reuse, and hit #1 vs hit #10, on all clocks | 0 / 0 |
| V32 | Runtime; every clip, end vs end + 0.5 s | static; gun at setup; FX empty (9/9 clips) |
| beat sheet | Runtime; `fire`, 0.5 ms samples | FIRE +2 %L / +1.5°; peak −18 %L at +80 with +3°; overshoot +4 %L at +200; static at +260 |
| beat sheet | Runtime; `fire_turbo` | peak +40, overshoot +75, static +105 |
| muzzle glue | Runtime; mouth bones vs the barrel region's own mouth pixel over `fire` and `fire_turbo` | ≤ 1.1e-4 px |
| muzzle gap | Pixel; muzzle iso (plate alpha > 0.5) to barrel iso (alpha > 0.5); every muzzle frame; normal and turbo, 3 guns | 0.0 px. With an absolute slot alpha > 0.5 (F2 fading): ≤ 1.67 CSS px |
| rest vs d14 | Pixel; 1 px = backdrop px; rest stack without the barrel over d14, on every px the rig draws | best shift (0,0), subpixel ≤ 0.011 px. \|dL\| mean 2.8 (bl) / 2.4 (br); p99 26 / 22, on the plate-edge feather band |
| barrel at rest | Pixel; barrel iso alpha vs the plate at its handoff offset | shift (0,0), mean \|Δα\| 0.0004 |
| phone rest | Pixel; 1 px = bastion px; rig vs a PIL build from `phone_layout_r2.json` | shift (0,0), subpixel ≤ 0.017 px, \|dL\| mean 1.0 |
| G-FIRE-v2 (a)–(e) | Pixel; real boat cell 13; ROI = box + 15 % ring; midpoints of 24 fps frames; desktop 88 / phone 60 CSS | PASS both. (a) 50 / 89 / 89 % for F0/F1/F1. (b) 59 / 53 / 53 %. (c) 32–44 %. (d) 0.0 %. (e) 100 % at 292.5 ms |
| G-FIRE control | Pixel; flat #F58220 disc at 60 % | Fails (a) at 28.8 / 28.1 %. Does NOT fail (c): 15.9 / 17.3 %, because on a boat cell the disc hides the dark sail. (c) cannot discriminate on a boat cell |
| neighbour numerals | Pixel; hit + splash iso alpha > 1/255 ∩ glyph ink of the 4 neighbours; every frame | 0 px. Spill ≤ 0.170 cell (desktop) / 0.167 (phone); ink starts 0.20–0.29 cell in |
| clear | Pixel; 30 fps sequence | `hit` empty from 266.7 ms; `splash` from 300 ms |

## Build notes for gateotty

- **Rebuild:** `rebuild_all.sh` runs plates → recipes → spine-mcp → atlas → render-only copies → renders. Then run `python measure_v2.py` and `SPINE_CORE=… node measure_v2.mjs`.
- **Renders:** `render/<clip>_<gun>/f_%04d.png`, 60 frames at 30 fps, transparent, box-averaged from 2x in premultiplied space.
  - Desktop: 1 px = 1 backdrop px.
  - Phone: 1 px = 1 Pixel-7 device px.
  - Impact: 2x CSS.
- **Sheets and gifs:** `render/sheet_*.png` and `render/*.gif` are composited in situ:
  - desktop over d14, with off-viewport dimmed;
  - phone over plateotty's cleaned Pixel-7 capture;
  - impact over the real board captures (cell 13 with a boat), resampled so the cell is exactly 88 / 60 CSS.
- **Isolations:** `render/_2x/iso_{barrel,muzzle,nobarrel,static}_*`. Every frame shares one camera, fixed by a transparent `bounds_anchor` on an integer centre.
- **Numbers:** `numbers_v2_pixel.json` (pixel) and `numbers_v2_runtime.json` (spine-core 4.3.13 traces).
- **basepatch md5:** plateotty re-grades `basepatch_r2_<g>.png` in place. The md5 this build rendered with is in `plate_sources.json`.
