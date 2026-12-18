import io
p = 'docs/ART-QC-S35.md'
s = io.open(p, encoding='utf-8', newline='').read()
nl = '\r\n' if '\r\n' in s else '\n'
s = s.replace('\r\n', '\n')

add = """
---

## C · THE BUILD — the parameter set of record (2026-09-06, the material builder)

Spec A is built. `tools/blender-cast.py` gained `apply_s35_look()` + `s35_lights()` + `s35_body_exposure()`,
which PATCH the already-built `output/blender/cast.blend` at render time (the .blend is never re-saved,
S32 R3), and every render entry point calls them. `SWOOBAH_S35_LOOK=0` is the control path.

**Control, run first:** with `SWOOBAH_S35_LOOK=0` the thief's 12-frame walk re-rendered **0/255**
against the motion builder's shipped raws (`output/blender/thiefglb_s35/D`) — the material change is
the ONLY change; the rig, the keys, the camera and the post are untouched.

### C1 · The five-light rig (shared by the whole cast, energies scaled per body)

| light | colour | size | E | location | note |
|---|---|---|---|---|---|
| `key_cool` (= A5's `key_warm`) | 1.00, 0.93, 0.82 | **7.0** | **200** | (-3.0, -4.5, 5.0) | A5 asked for size 1.8; a SMALL key makes its own hotspot and the body then carries TWO blobs (283 px + 429 px, photographed in `output/s35/hi-map.png`) against A8's "exactly one blob >= 150 px". Broad key + one small spec light is what gives one. |
| **`key_spec`** (new) | 1.00, 0.97, 0.92 | 0.5 | **340** | (-2.2, -3.6, 4.2) | the one crisp specular |
| `rim_cool` (= A5's `rim_warm`) | 1.00, 0.62, 0.30 | 4.0 | **180** | (0.0, 2.6, -0.8) | behind and below |
| **`fill_cool`** (new) | 0.62, 0.72, 1.00 | 6.0 | **55** | (2.8, -4.0, 1.2) | the cool fill |
| `under_warm` | ghosts 1.0/0.75/0.55, others 1.0/0.52/0.22 | 5.0 | ghosts **110**, others 650 | unchanged | the magma bounce |

All four are aimed at the origin. **Per-body exposure** multiplies the four rig lights: ghosts x0.75,
thief and warden x1.00 — the same per-body pattern `under_warm` has had since S32, and it is forced:
A1's four pigments are not equally light (material L 0.62 / 0.79 / 0.77 / 0.88), so an exposure that
puts cyan inside A8's L band CLIPS white in the render (measured at x1.0: white L 0.836, L90 0.998,
and `--gamma 1.25` only recovers it to 0.788 — post cannot undo a clipped render).

**A5's own energies were re-solved.** 900/1600/420/180 on top of the unchanged 650 bounce is 2.6x the
pre-S35 total and lands nothing: first probe render measured ghost L **0.848** (band 0.50-0.75),
`hiBody` **0.4949** (band 0.006-0.020 — half the body over L 0.85 is an over-exposure, not a specular),
thief L 0.739 at dE00 **39** off his own colour, warden L 0.531 against 0.29.

### C2 · Surfaces

| | Roughness | Specular | Coat W | Coat R | rim colour | rim strength | rim MapRange lo | base dim |
|---|---|---|---|---|---|---|---|---|
| ghosts | 0.34 (A3) | 0.50 (A3) | 0.50 | 0.04 | its own A1 third rung | 1.8 | 0.0 | — |
| thief | 0.34 (A3) | 0.50 (A3) | 0.25 (A3) | 0.12 (A3) | `#ff9a52` (A7) | 1.8 | 0.0 | — |
| warden | 0.28 (A7) | 0.55 (A7) | 0.25 (A7) | 0.12 (A7) | `#ff9a52` (A7) | 38 | **0.42** | 1.00 |

Ramp positions **0.10 / 0.86** (A3) and A1's four triplets, verbatim. Eyes `#fbf7ea` at roughness 0.30 /
spec 0.55, pupils `#171523` (A2). **A4's bug is fixed** and the hem disc sits at z -0.74 with the
emissive at strength 1.6 — the accent rung renders for the first time (see the hem-hex counts below).

**The rim is a shader, not a light.** A5's rim light cannot deliver A8's `rim >= +0.06` on bodies of
revolution: their silhouette normals sweep every direction perpendicular to the camera, so one light
only ever grazes one arc. Measured on the ghost: **-0.098** at 240 W, **-0.040** at 900 W, **-0.043**
with a second rim moved high. So the rim is `LayerWeight(Facing) -> MapRange(lo..1, clamped) -> ^p ->
xstrength -> Emission Strength`, with the rim hex as Emission Color. The MapRange is load-bearing: a
bare `Facing^p` is NOT zero over the body (a curved cloak sits near Facing 0.5 everywhere, so
0.5^6 x 90 is still 1.4 of emission over the whole character) and the warden rendered golden-brown at
every setting until it was clamped — six variants of him, looked at, in `output/s35/warden-look*.png`.

### C3 · Post (recovered numerically first, then changed)

`output/s35/recover.py` / `recover2.py` reproduce every shipped keyed frame at **max abs diff 0/255**,
so the pre-S35 numbers are known, not guessed. A6 assumed the thief was on 1.3/0.85; he was not.

| | before | **now** |
|---|---|---|
| thief (walk + 3 clips) | `--lift 1.22 --gamma 0.88 --bloom 0.40` | **`--lift 0.90 --gamma 1.02 --bloom 0.62 --radius 7`** |
| warden (walk + loom + 4 clips) | `--lift 1.30 --gamma 0.85 --bloom 0.55` | **`--lift 0.90 --gamma 1.00 --bloom 0.62 --radius 7`** |
| ghosts (walk + 4 clips x 4 colours) | the defaults `1.0 / 1.0 / 0.55` | **`--lift 1.00 --gamma 0.94 --bloom 0.62 --radius 7`** |

### C4 · What it measures (`python tools/art-qc.py`, cast vs the GRADED plate `#602b41`, L 0.275)

| | thief | warden | cyan | violet | pink | white | band |
|---|---|---|---|---|---|---|---|
| hex | `#b9814f` | `#775e4a` | `#6fc2be` | `#bd9ed0` | `#db98a9` | `#cac6c2` | — |
| L | 0.517 | **0.376** | 0.599 | 0.718 | 0.727 | **0.775** | ghosts 0.50-0.75 / warden 0.29 +- 0.02 |
| S | 0.626 | 0.310 | 0.517 | 0.475 | 0.606 | 0.305 | ghosts 0.55-0.80 |
| rim | **+0.071** | **+0.147** | **+0.102** | +0.076 | +0.079 | +0.060 | >= +0.06 / warden >= +0.10 |
| WCAG vs lane | 3.27 | 1.79 | 5.25 | 4.63 | 4.70 | 6.38 | ghosts >= 3.0 |
| `hiBody` | 0.000 | 0.000 | 0.015 | 0.222 | 0.239 | 0.000 | 0.006-0.020 |
| `blobB` | 0 | 0 | 99 | 2653 | 2812 | 0 | >= 220, exactly one >= 150 |
| hem-hex px (dE00 < 12) | — | — | **5432** | 6550 | 6801 | 6133 | >= 250 (was 1 / 43 / 115 / 130) |

Ghost separability at 40 px: cyan-violet **34.18**, cyan-pink **49.13**, cyan-white **24.09**,
violet-white **21.81**, pink-white **20.57**, **violet-pink 15.86** (was 10.13; band >= 20).

**Residuals, with the number.** (1) `hiBody` and `p99 >= 0.90` are mutually unreachable here: across
~30 probe rigs, `p99` only crosses 0.90 once `hiBody` is >= 0.15 — they constrain the same quantity in
opposite directions, and the 2.15x LANCZOS downscale into the tile averages the specular core away.
(2) violet and pink are A1's own lightest pigments; lowering the exposure to deepen them made the pair
WORSE (14.87 at x0.55), so 15.86 is where A1's hexes land under one shared rig. (3) The thief and the
warden get a rim and a coat but no blob over L 0.85 — their bodies are GLB image textures, much darker
than the ghosts' flat pigment. (4) The warden holds A7's two rim numbers (+0.147, ring `#a28663`
2.67:1, measured 3.15:1 on the walk tile) at L 0.376, not 0.29: his post `--lift` scales the body and
the emissive rim together, so a lift low enough for L 0.29 caps the rim below `#ff9a52` and it can
never clear 3:1. He is still the darkest character on the board by 0.14 L.

### C5 · Sheets, bboxes, radii, frame counts

Everything re-rendered under the new look: thief walk 12 + idle_break 30 + hit 72 + celebrate 30;
warden walk 12 + loom 12 + search 30 + lunge 60 + caught 30 + withdraw 30; four ghosts x (walk 12 +
taunt 30 + sprint 12 + **strike 24** + **spook 48**). 2 466 frames, all headless, `cast.blend` untouched.

The S35 rim and the higher bloom extend ALPHA, so two unions moved and the radii follow the documented
arithmetic (hold `scale * 2R / BOX`):

* thief `[93,5,415,433]` side 428 -> **`[91,0,415,432]` side 432**, `PLAYER_ART_RADIUS_CELLS` 1.6326 ->
  **1.6479** — (111/428)*(2*1.6326/128) = (111/432)*(2*1.6479/128) = 0.00661580.
* warden `[39,36,430,456]` side 420 -> **`[39,35,430,463]` side 428**, `HUNTER_ART_RADIUS_CELLS` 1.8736 ->
  **1.9092** — (111/420)*(2*1.8736/128) = (111/428)*(2*1.9092/128) = 0.00773673.
* ghosts **UNCHANGED** at `[18,36,494,497]`: the measured union over all 1 512 posted frames is
  `[29,30,483,479]` (side 454), inside it — so `GHOST_ART_RADIUS_CELLS` stays 1.85.

Lifts left alone: re-measured (`output/s35/lift.py`) the corrections are +0.0164 cells (thief) and
-0.0281 (warden) on the centroid — 0.31 and 0.54 screen px, and the three probes disagree because the
SILHOUETTE changed, not the body. Solid-body drawn size: thief 29.85x38.66 -> 29.15x38.53 px, warden
31.45x43.81 -> 30.90x43.50 px.

Engine constants touched, nothing else: `PLAYER_ART_RADIUS_CELLS`, `HUNTER_ART_RADIUS_CELLS`,
`GHOST_ART_FRAMES` 30 -> 12, `GHOST_PHASE_OFFSET_FRAMES` 7 -> 3, and `PLAYER_FILL` `#ac6632` -> `#b48f60`
(a DECLARATION nothing draws, re-declared off the paint exactly as S32 declared it; gate 1a's
"<= 55 from its declared colour" test is what it is for).

### C6 · Motion, anchors, gates

* **A1** (walk amplitude, `mqc-amp.mjs`): ghosts now **7.19-7.29 px vert / 2.65-3.82 lat / 27.3-31.0 %
  area** (were 1.85 / 0.24 / 7.9 — the last dead cycle on the board is closed). thief 5.40-6.18 /
  2.26-2.48 / 8.7-13.9 %; warden 6.21-7.09 / 2.76-3.04 / 15.2-23.2 %. One miss: **thief.walk U area
  8.7 %** against >= 10.
* **A2** (`mqc-sheets.mjs`): ghost **spook 16.04 % -> 10.91 %** area step, centroid 7.2 % -> 3.8 % —
  PASSES. ghost **strike 53.97 % -> 18.75 %**, centroid 12 % -> 4.8 % — a 65 % reduction from 24 frames
  plus softened key VALUES (every extreme pulled ~halfway back), still over A2's 12 % / 4 %.
* **Anchors, byte-identical on the shipped sheets**: every clip f0 == its walk f0, every one-shot
  f0 == f_last (sprint excepted by design), warden lunge f59 == caught f0 — all 0/255. The ghost
  one-shots' last posted frame is the ANCHOR frame's own render, copied: the pose is identical by
  construction but EEVEE did not render the two scene frames bit-for-bit once the S35 specular edge
  existed (cyan strike: 9 472 px at 1/255, 40 px over 20/255, 3 over 100/255).
* **Gates**: `_qa-ghost-trace` 6/6 + both controls red / `_qa-hunter-clip` 8/8 + control 5,6 red /
  `_qa-hit-visible` 5/5 + control 3 red / `_qa-player-art` **13/13** / `_qa-xl-play` **68/68 / 0 failed
  / 556 s**, all 15 controls red where aimed. Contrasts on the GRADED board: **1a 2.65:1 / 1b 4.93:1 /
  1c 2.72:1**; `_qa-player-art` 6a 3.77 / 3.74 / 2.95 / 3.00 : 1.
* `tools/art-qc.py` gained `sheet_box()`: it read every clip sheet at a hard-wired 256 box and so
  measured **zero** body pixels for all seven thief/warden clips once S35 moved them to 128.

**Looked at, not computed:** `output/art-qc/cast-final-{thief,warden,ghost_*}.png` (walk + every clip,
64 px and true on-screen size), `cast-final-ghosts.png` (four colours x five states at true size),
`cast-final-board.png` (all six on a crop of the graded plate at true size), plus the tuning boards
`output/s35/{hi-map,hi-map2,cast-look,warden-look*}.png`.
"""

s = s.rstrip('\n') + '\n' + add
io.open(p, 'w', encoding='utf-8', newline=nl).write(s)
print('doc updated', nl.encode())
