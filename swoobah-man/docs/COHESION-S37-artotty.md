# COHESION S37 — the cast measured ON the map (artotty)

**Tim:** *"de monsters, het touw en de warden komen niet samen met de art van de map."*

Yesterday (`docs/ART-QC-S35.md`) the cast was measured on its sheets and the plate on its plate.
That can never answer this complaint, because the complaint is about the **pair**. Everything below
is a sprite measured against **the ring of plate 6–14 px outside its own silhouette, in the same
crop, off the same photograph of the running game** — the captures in `output/cohesion-s37/`
(headed Chrome, 1600×900 @ DPR 1, `imageSmoothingEnabled = false`, seed 70, `__artReady().all`).

Tool: **`tools/cohesion-qc.py`** (new, extends `tools/art-qc.py`'s colour maths). Read-only on
`js/` and `assets/`. Masks + JSON in `output/cohesion-s37/qc/`.

    python tools/cohesion-qc.py

---

## ⚠ READ THIS BEFORE THE TABLES — the build moved under me

**Every number in this document describes the build in the captures, `output/cohesion-s37/*.png`,
written 09-07 12:16.** While I was measuring, **another worker edited `js/xlplay.js` (mtime 12:38)**
and landed part of S37. I did not make those edits; I verified I only ever read `js/` and `assets/`.
I am recording it because it changes which of my findings are still live:

| landed in the working tree, NOT in my captures | effect on this report |
|---|---|
| `SIGN_TEXT_FILL` `#ffd166` → **`#ff9a52`** | **§7 plaque finding is now HISTORICAL.** See the convergence note below. |
| `ROPE_LIVE_FILL` `#ffd166` → **`#ff7a33`**, `ROPE_LIVE_CORE` `#fffbe8` → `#ffb070`, `ROPE_LIVE_IGNITE_ALPHA` 0.90 → 0.84 | **§7 `rope-live` (hue 39.7) is historical.** |
| `ROPE_DEAD_LIGHT_ALPHA` 0.40 → **0**, `ROPE_DEAD_STROKE` → `#7f5d66`, new `ROPE_SHADOW_DROP_CELLS` / `ROPE_SHADOW_SIZE_FRAC` | **§7 dead-ring and §5 rope grounding are historical.** A contact shadow now exists in code. |
| `HUNTER_ART_LIGHT_ALPHA` 0.55 → **0**, `HUNTER_FILL` `#978384` → **`#6d4a3c`** | **partially invalidates the warden rows of §1c, §2, §4.** "The moon came off" the warden. |
| new `SIGN_PLATE_EMBER`, `SIGN_TEXT_GROOVE`, `SIGN_GLOW_FRAC` retired | §3 / §7 plaque edge findings likely addressed. |

**Untouched by that diff, so every number still stands as of now:** all four **ghosts**, the
**thief**, and every **scale** figure — which is 8 of the 11 subjects and the whole of the §1c
lava-bounce headline for the monsters.

**A convergence worth recording, because it is independent corroboration.** I derived the plaque
target from the board's own hue census before I knew that edit existed: **hue 22–28°, S ≈ 0.85,
L ≈ 0.66**. The landed value `#ff9a52` measures **hue 25.0°, S 1.00, L 0.66** — dead centre of my
band. Two different methods (their lava-stencil median off `board-plate-XL.png`; my saturated-pixel
hue census off the composited board) picked the same answer. That raises my confidence in the §1a
bounce law, which is derived the same way.

**Required next action before anyone acts on §7 or the warden:** re-run
`node _cam-cohesion-s37.mjs` to re-capture, then `python tools/cohesion-qc.py`. The tool is
deterministic and the tables regenerate in one command.

---

## 0 · What I LOOKED AT vs what I COMPUTED

**Looked at, with my eyes, at display size before any number existed:**
`board-full.png` (the whole board at true size), `cast-vs-plate-detail-4x.png` (the 11-tile
cast-against-bare-plate sheet), `mask-*.png` for all 11 subjects at full resolution, and the
contact sheets `qc/_masks-contact.png` + `qc/_masks-verify.png`. The eye read, written down before
the tool ran: *pale top-lit blobs and a grey statuette sitting on a lava floor that never touches
them; the CASHOUT plaque is a UI sticker; the dead rope is a steel ring from another game.* Every
number below either confirmed that or corrected it.

**Computed:** everything in §1–§7. All in CIE Lab / HSL on the composited pixels.

**A method note that is itself a finding.** My first cut segmented the cast by colour distance to
the plate's own Lab cloud. It worked on the four ghosts and **failed outright on the thief and the
warden** — their masks came back as interior fragments. The reason is the finding: *the thief's body
lives inside the lava's Lab cloud and the warden's inside the basalt's*, so "is this pixel the map
or the cast" has no colour answer for them. I therefore cut every character with its **own alpha**:
each is blitted as `drawImage(sheet, tile, x-ra, y-lift-ra, 2ra, 2ra)` (`js/xlplay.js` drawPlayer /
drawHunter / drawGhosts), so the drawn shape is one 128-px sheet tile resampled to a square of side
`2*ra`. The tool brute-forces (sheet, frame, side, dx, dy) and scores how well the template's 2-px
boundary band lands on the crop's gradient ridge. The body mask is `alpha > 0.75` eroded 1 px (no
plate fringe leaks into sprite stats); the ring starts outside `alpha > 0.35` (clears the bloom).
**I viewed all 11 fitted masks before using them.** The rope and its plaque keep the colour cut —
they are the only steel and the only gold on a basalt plate, and their masks are clean.

**What I did NOT do:** no Chrome, no new capture, no edit to `js/` or `assets/`.

---

## 1 · LIGHT DIRECTION

### 1a · the plate's own light law — measured, and it is NOT what I assumed

I expected "lava is under the floor, so the plate is warm at the bottom of things" and went looking
for a vertical gradient. **That is not how this plate is lit, and I am recording the correction.**
Tiled over the whole board interior with the cast knocked out, the plate's top-half-minus-bottom-half
is **dL −0.19, db* −0.15 at 24-px blocks** (n = 1440) — i.e. *flat*. There is no global "lit from
below" vertical ramp to match.

The plate's light law is **proximity, not direction**. Its stone gets warmer and brighter the closer
it sits to a lava field:

| surface (near a lava field minus far from it) | dL | da* | db* | n near | n far |
|---|---:|---:|---:|---:|---:|
| PLATE `ref-lane-2x` | +7.68 | **+18.41** | **+29.33** | 4 948 | 25 670 |
| PLATE `ref-lava-2x` | +5.49 | **+19.43** | **+30.92** | 6 501 | 19 042 |
| PLATE `detail-plate-lane-4x` | +11.97 | **+23.23** | **+35.56** | 793 | 8 825 |
| PLATE `detail-plate-lava-4x` | +4.88 | **+22.38** | **+34.32** | 1 784 | 4 815 |
| **PLATE MEAN** | **+7.50** | **+20.86** | **+32.53** | | |

### 1b · the same test, run inside each sprite

| surface | dL | da* | db* | n near | n far |
|---|---:|---:|---:|---:|---:|
| CAST warden-caught | +6.56 | +4.28 | +4.13 | 167 | 456 |
| CAST ghost-cyan | +12.76 | −8.52 | +0.50 | 269 | 70 |
| CAST ghost-violet | +18.44 | −4.01 | −1.92 | 260 | 85 |
| CAST ghost-white | +26.21 | −4.47 | +11.34 | 251 | 225 |
| CAST ghost-taunt-violet | +16.55 | −2.98 | +6.01 | 262 | 66 |
| **CAST MEAN** | **+16.10** | **−3.14** | **+4.01** | | |

> **THE NUMBER THAT DECIDES TIM'S COMPLAINT.** The map's own stone takes **a\* +20.9 / b\* +32.5**
> of lava bounce. The cast takes **a\* −3.1 / b\* +4.0** — about **12 % of the map's b\*, and the
> wrong sign on a\***. And even that +4.0 is an **upper bound**: the cast's dL is +16.1 only because
> its alpha-edge pixels composite over the bright lava behind them. Strip that and the cast carries
> essentially **zero** of the light the map is lit by. This is one measurement, it covers monsters
> AND warden, and it is exactly the sentence Tim wrote.

### 1c · sprite halves vs their own ring

| subject | spr dL(T−B) | ring dL(T−B) | spr db\*(T−B) | ring db\*(T−B) | spr dL(L−R) |
|---|---:|---:|---:|---:|---:|
| thief | −0.92 | −5.53 | −1.96 | +19.21 | +8.66 |
| warden-approach | −0.81 | −6.62 | −3.77 | −11.46 | −5.72 |
| warden-search | −15.40 | −3.39 | −11.81 | +7.42 | −8.95 |
| warden-caught | −1.06 | +15.64 | −1.72 | +35.00 | +4.56 |
| **ghost-cyan** | **+17.44** | +3.94 | +0.68 | +20.50 | −10.90 |
| **ghost-violet** | **+20.61** | −0.96 | +8.63 | −3.32 | +12.14 |
| **ghost-pink** | **+17.20** | +14.42 | −4.98 | +18.78 | −13.67 |
| **ghost-white** | **+19.22** | +3.74 | +8.24 | +6.81 | −14.17 |
| **ghost-taunt-violet** | **+20.39** | −0.03 | +10.15 | −3.79 | +10.99 |
| rope-dead | −5.81 | −1.21 | +2.25 | −2.55 | −4.63 |
| rope-live | −2.50 | −3.26 | +2.42 | −3.08 | +7.18 |

All four ghosts carry a **+17 to +21 L top-key** — a hard overhead studio light — with a
**warmer top and cooler bottom** (db\* +8.2 to +10.2 on violet/white/taunt). That is the exact
inverse of a body standing on molten rock. The warden has no vertical key at all (|dL| ≤ 1.1 on
approach and caught): he is flat-ambient, which is why he reads as a marble statuette. The ring
column is local and noisy (one lava patch above a sprite swings it), so **judge the plate's light
from §1a, not from the ring column** — that column is here for completeness only.

**Score: 1 / 5.** Decided by **cast lava-bounce b\* +4.01 against the plate's +32.53.**

---

## 2 · COLOUR CONTAMINATION — does the shadow side pick up the room?

sprite's darkest L-quartile vs its own ring:

| subject | dark a\* | dark b\* | ring a\* | ring b\* | **da\*** | **db\*** | dark hex | ring hex |
|---|---:|---:|---:|---:|---:|---:|---|---|
| thief | 32.0 | 41.5 | 30.1 | 6.3 | **+1.9** | **+35.2** | `#af582a` | `#793745` |
| warden-approach | 2.7 | −9.1 | 26.5 | 1.2 | **−23.7** | **−10.3** | `#636575` | `#531e30` |
| warden-search | 2.7 | −10.0 | 29.8 | 6.6 | **−27.0** | **−16.6** | `#5e6172` | `#6d2d3a` |
| warden-caught | 2.7 | −10.0 | 38.7 | 15.7 | **−36.0** | **−25.7** | `#5f6273` | `#8a2e32` |
| ghost-cyan | −23.6 | −7.8 | 34.3 | 8.8 | **−58.0** | **−16.6** | `#49999a` | `#7e2f3d` |
| ghost-violet | 27.5 | −26.4 | 29.1 | 3.5 | −1.6 | **−29.9** | `#9069a6` | `#672a3b` |
| ghost-pink | 35.0 | 4.5 | 41.3 | 25.4 | −6.3 | **−20.9** | `#b26174` | `#88231e` |
| ghost-white | 5.7 | −3.7 | 23.6 | −2.5 | **−17.8** | −1.2 | `#948a94` | `#55293b` |
| ghost-taunt-violet | 27.2 | −30.8 | 28.2 | 3.4 | −1.0 | **−34.2** | `#906db1` | `#682d3d` |
| rope-dead | 21.1 | −5.4 | 21.4 | −4.4 | −0.3 | −1.0 | `#583146` | `#512a3e` |
| rope-live | 10.9 | 24.3 | 21.1 | −4.5 | −10.3 | **+28.7** | `#a47e5b` | `#4f283c` |

Zero bounce would be da\* ≈ 0, db\* ≈ 0. **Nine of eleven are negative on b\***: the shadow side is
not merely failing to pick up the room, it is actively **colder and less magenta than the plate it
stands on**. The worst are `warden-caught` (**da\* −36.0, db\* −25.7**) and `ghost-cyan`
(**da\* −58.0**) — a body whose darkest quarter is 58 a\*-units *away* from its own floor.

Two exceptions worth naming. **The thief is the only cast member whose shadow is warmer than his
ring (db\* +35.2, da\* +1.9)** — he is the one body that belongs to this room, and that is why the
colour cut could not separate him from the lava. **`rope-dead` is a true zero (da\* −0.3,
db\* −1.0)** — but that is not integration, that is the mask picking up mostly the dark well; the
dead ring's own problem is §7.

**Score: 1 / 5.** Decided by **warden-caught da\* −36.0** on a plate whose ring sits at a\* +38.7.

---

## 3 · EDGE

| subject | sprite outer-2px L | body L | plate outline L | **deficit** | alpha ramp px | sprite grad p90 | plate grad p90 |
|---|---:|---:|---:|---:|---:|---:|---:|
| thief | 0.500 | 0.504 | 0.193 | **+0.307** | 6.0 | 0.137 | 0.131 |
| warden-approach | 0.492 | 0.492 | 0.141 | **+0.352** | 6.0 | 0.207 | 0.031 |
| warden-search | 0.516 | 0.528 | 0.218 | **+0.299** | 7.5 | 0.224 | 0.083 |
| warden-caught | 0.487 | 0.469 | 0.123 | **+0.364** | 7.0 | 0.219 | 0.063 |
| ghost-cyan | 0.594 | 0.583 | 0.135 | **+0.459** | 5.0 | 0.185 | 0.086 |
| ghost-violet | 0.703 | 0.702 | 0.183 | **+0.520** | **1.0** | 0.194 | 0.079 |
| ghost-pink | 0.710 | 0.710 | 0.209 | **+0.502** | **1.0** | 0.261 | 0.104 |
| ghost-white | 0.728 | 0.760 | 0.163 | **+0.565** | **1.0** | 0.283 | 0.064 |
| ghost-taunt-violet | 0.726 | 0.718 | 0.202 | **+0.524** | 1.5 | 0.224 | 0.082 |
| rope-dead | 0.596 | 0.525 | 0.166 | **+0.430** | 3.5 | 0.184 | 0.082 |
| rope-live | 0.606 | 0.644 | 0.171 | **+0.435** | 3.0 | 0.203 | 0.082 |

Plate reference (bare crops): outline L **0.122 / 0.173 / 0.180** for ruin / lane / lava.

Two separate defects here.

1. **No outline, on anything.** The plate draws every stone with a dark line at **L 0.12–0.21**.
   Not one sprite has an edge darker than **L 0.487**. The deficit runs **+0.30 to +0.57**, worst on
   `ghost-white` (**+0.565**). Where the plate says "line", the cast says "airbrush".
2. **The edge hardness is inconsistent within the cast.** The ghosts terminate in **1.0–1.5 px**
   (a razor-cut sticker) at gradients **2.9–4.4× the local plate's**; the warden and thief ramp over
   **6.0–7.5 px** (mush). So the four monsters and the two men do not even share an edge language
   with each other, let alone with the map.

**Score: 2 / 5.** Decided by **outline deficit +0.565 on ghost-white** against a plate outline of
L 0.163 in the same crop.

---

## 4 · VALUE + SATURATION

| subject | L p10 | L p50 | L p90 | S | ring L p50 | ring S | **dL50** | **dS** | hue |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| thief | 0.42 | 0.48 | 0.62 | 0.63 | 0.34 | 0.46 | +0.14 | +0.17 | 23.1 |
| warden-approach | 0.42 | 0.46 | 0.63 | **0.08** | 0.23 | 0.47 | +0.23 | **−0.39** | 253.3 |
| warden-search | 0.41 | 0.46 | 0.72 | **0.15** | 0.29 | 0.46 | +0.17 | **−0.31** | 358.2 |
| warden-caught | 0.41 | 0.44 | 0.55 | **0.11** | 0.35 | 0.58 | +0.09 | **−0.47** | 264.3 |
| ghost-cyan | 0.44 | 0.55 | 0.78 | 0.51 | 0.33 | 0.49 | +0.22 | +0.02 | 178.0 |
| ghost-violet | 0.55 | **0.67** | 0.92 | 0.45 | 0.28 | 0.45 | **+0.39** | +0.01 | 280.3 |
| ghost-pink | 0.55 | **0.70** | 0.90 | 0.60 | 0.25 | 0.74 | **+0.45** | −0.14 | 344.1 |
| ghost-white | 0.61 | **0.75** | 0.97 | **0.28** | 0.22 | 0.45 | **+0.53** | −0.17 | 38.6 |
| ghost-taunt-violet | 0.56 | 0.69 | 0.92 | 0.47 | 0.29 | 0.43 | +0.41 | +0.04 | 279.7 |
| rope-dead | 0.23 | 0.59 | 0.66 | **0.19** | 0.23 | 0.38 | +0.37 | −0.18 | 338.1 |
| rope-live | 0.49 | 0.67 | 0.69 | 0.70 | 0.22 | 0.38 | +0.45 | +0.32 | 39.7 |

Plate reference: lane **L p50 0.28 / S 0.63**, ruin **0.20 / 0.46**, lava **0.32 / 0.66**.

- **The ghosts are pastel by the stated test.** violet **L p50 0.67 / S 0.45** and white
  **0.75 / 0.28** are both above L 0.65 and below S 0.50. Their L p90 hits **0.92–0.97** — they are
  the brightest objects on the board, brighter than the lava (L p50 0.32), on a plate whose midtones
  sit at **L p50 0.20–0.32**. Mean ghost dL50 = **+0.40**.
- **The warden is the desaturation defect.** **S 0.08–0.15** against a ring at **0.46–0.58** —
  **dS −0.31 to −0.47**. He is a greyscale object in a fully chromatic room. His hue readings
  (253°, 358°, 264°) are noise precisely because there is no chroma to have a hue.
- The thief is the only one in range on both axes (**dL50 +0.14, dS +0.17**).

**Score: 2 / 5.** Decided by **ghost-white dL50 +0.53** and **warden-caught dS −0.47**.

---

## 5 · GROUNDING

| subject | under-base L (8-px band) | ring L | **drop** | lift px |
|---|---:|---:|---:|---:|
| thief | 0.261 | 0.342 | **+0.081** | 4 |
| warden-approach | 0.259 | 0.222 | **−0.036** | 7 |
| warden-search | 0.297 | 0.298 | **+0.001** | 14 (none found) |
| warden-caught | 0.254 | 0.338 | **+0.083** | 9 |
| ghost-cyan | 0.307 | 0.333 | **+0.026** | 14 (none found) |
| ghost-violet | 0.327 | 0.284 | **−0.044** | 14 (none found) |
| ghost-pink | 0.198 | 0.306 | **+0.108** | 1 |
| ghost-white | 0.194 | 0.238 | **+0.048** | 14 (none found) |
| ghost-taunt-violet | 0.334 | 0.292 | **−0.041** | 5 |
| rope-dead | 0.296 | 0.240 | **−0.056** | 14 (none found) |
| rope-live | 0.298 | 0.231 | **−0.067** | 13 |

`lift px = 14` means **no darkening was found anywhere within 14 px below the base** — the search
ran out. That is the case for **6 of 11**.

**Five of eleven have a negative drop**: the plate *directly under the body* is **brighter** than the
plate beside it. `warden-approach` (**−0.036**), `ghost-violet` (**−0.044**), `ghost-taunt-violet`
(**−0.041**), `rope-dead` (**−0.056**), `rope-live` (**−0.067**). There is a shadow ellipse in the
code (`PLAYER_SHADOW_FILL = 'rgba(0,0,0,0.42)'`, `GHOST_SHADOW_ALPHA`) — but at the drawn size, over
grout and lava, it does not survive as a measurable value drop. Only `ghost-pink` (+0.108, lift 1 px)
and `warden-caught` (+0.083) actually read as standing on something.

I want to be precise about a limitation: this band is 8 px on a 15–24 px lane, so a shadow that sits
*behind* the feet rather than under them will read low. But a contact shadow that a measurement 8 px
under the base cannot find is also one a player's eye cannot find.

**Score: 2 / 5.** Decided by **6 of 11 subjects with no darkening within 14 px of their base**, and
5 of 11 with a *negative* drop.

---

## 6 · SCALE

Lane pitch = the median nearest-neighbour distance between pellet blobs in the same crop. This is a
valid stand-in for lane width and the game confirms it: the HUD reads **476 LANES · 466 DOTS** —
one dot per lane cell. Pitch varies 15–24 px across crops because the board is a perspective
trapezoid, which is why every ratio is computed against its **own local** pitch.

| subject | w px | h px | local lane pitch | **w / lane** | **h / lane** |
|---|---:|---:|---:|---:|---:|
| thief | 24 | 33 | 19.1 | 1.25 | **1.72** |
| warden-approach | 21 | 28 | 15.0 | 1.40 | **1.86** |
| warden-search | 22 | 31 | 15.0 | 1.47 | **2.07** |
| warden-caught (lunge) | 41 | 37 | 20.2 | **2.03** | 1.83 |
| ghost-cyan | 27 | 33 | 20.0 | 1.35 | **1.65** |
| ghost-violet | 26 | 32 | 16.1 | 1.61 | **1.98** |
| ghost-pink | 27 | 33 | 16.9 | 1.60 | **1.95** |
| ghost-white | 31 | 38 | 20.0 | 1.55 | **1.90** |
| ghost-taunt-violet | 30 | 33 | 16.4 | 1.83 | **2.01** |
| rope-dead | 26 | 19 | 16.2 | 1.60 | 1.17 |
| rope-live | 27 | 30 | 16.2 | 1.66 | 1.85 |

Mario Party sits at **0.8–1.0 lanes**. This cast sits at **w 1.25–2.03, h 1.65–2.07** —
**mean height 1.87 lanes**, i.e. every character is nearly **two squares tall standing in a
one-square corridor**, and the corridor disappears behind them.

**Correction to a fix I nearly wrote.** The obvious call is "warden 1.9 → 1.4 lanes", but
`HUNTER_ART_RADIUS_CELLS = 1.9092` is a **box** radius and `js/xlplay.js` already documents the
visible size as **1.38** — and the measurement agrees (`warden-approach` w/lane **1.40**). The
warden's *width* is on spec. **The defect is vertical, across the whole cast**, not the warden's
width. `warden-caught` w/lane 2.03 is the lunge pose reaching sideways and is legitimate.

**Score: 2 / 5.** Decided by **mean drawn height 1.87 lanes** against the 0.8–1.0 grammar.

---

## 7 · THE ROPE AND THE CASHOUT PLAQUE

**The dead ring.** `rope-dead` sits at **S 0.19 / L p50 0.59** on a ring at **S 0.38 / L p50 0.23**.
It is **half as saturated and 2.6× as light** as the plate it hangs over — cold machined steel over
basalt. Its bounce is a true zero (da\* −0.3, db\* −1.0), it has **no contact shadow** (drop
**−0.056**, nothing within 14 px), and its outline deficit is **+0.430**. It is the single most
"from another game" object in the set, and the eye reads that instantly on
`cast-vs-plate-detail-4x.png`.

**The plaque.** This one is not a taste call, it is a literal in the source:

    js/xlplay.js:634   var SIGN_TEXT_FILL = '#ffd166';

The word is never sampled from the art. Measured on the real board:

| | hue | hue spread | S | L | hex |
|---|---:|---:|---:|---:|---|
| CASHOUT word | **42.8°** | 4.6 | **0.87** | 0.69 | `#f4cc6b` |
| the plaque plate under it | 5.8° | — | 0.31 | 0.44 | `#87655e` |

And the board it sits on, by hue family (saturated pixels, S > 0.35, n = 866 k):

| hue family | share of the board |
|---|---:|
| basalt-red 330–360° | **43.35 %** |
| lava-orange 0–30° | **18.62 %** |
| everything else 60–330° | 37.27 % |
| **plaque-yellow 30–60°** | **0.76 %** |
| as **pure** as the word (30–60°, S > 0.75, L > 0.55) | **0.170 %** (1 474 px) |

> **Yes — it is the only pure yellow on the board.** 0.170 % of the board's saturated pixels are as
> pure as that word, and most of those 1 474 px *are* the plaque. The board's warm mass lives at
> **0–30°** (lava) and **330–360°** (basalt); the word sits at **42.8°**, outside both, at
> **S 0.87** where the plate runs 0.46–0.66. Note also that the plaque's own metal plate is at hue
> **5.8°** — the plate *is* in the lava family, and the typography is not. It is a UI sticker glued
> onto a painted board.
>
> `rope-live` at hue **39.7 / S 0.70** is in the same off-family band as the word, so the live rope
> and the plaque cohere with *each other* and with nothing else.

**Score: 2 / 5.** Decided by **word hue 42.8° / S 0.87 with 0.170 % of the board in that family.**

---

## SCORECARD

| # | channel | score | the number that decides it |
|---|---|:--:|---|
| 1 | Light direction | **1** | cast lava-bounce **b\* +4.01** vs plate **+32.53** (a\* **−3.14** vs **+20.86**) |
| 2 | Colour contamination | **1** | `warden-caught` shadow **da\* −36.0** on a ring at a\* +38.7 |
| 3 | Edge | **2** | outline deficit **+0.565** (`ghost-white` edge L 0.728 vs plate outline L 0.163) |
| 4 | Value + saturation | **2** | `ghost-white` **dL50 +0.53**; `warden-caught` **dS −0.47** |
| 5 | Grounding | **2** | **6 / 11** with no darkening within 14 px of the base; **5 / 11** negative drop |
| 6 | Scale | **2** | mean drawn height **1.87 lanes** vs the 0.8–1.0 grammar |
| 7 | Rope + plaque | **2** | word hue **42.8° / S 0.87**; **0.170 %** of the board is that pure |

**Holistic cohesion verdict: FAIL — this is not one world.** The map is a painted, lava-lit,
line-drawn basalt room. The cast is a set of top-keyed, outline-less, unlit-by-the-room objects that
happen to be positioned on it. The thief is the one member who belongs (he is the only one carrying
warm shadow, db\* +35.2, and the only one whose value/sat lands on the plate) — which is why the
picture reads as *the thief's game with four stickers and a statue walking through it*. Tim's three
nouns — monsters, touw, warden — are precisely the three groups that score worst. **REVISE.**

---

## THE FIXES, ranked by measured delta

### FIX 1 — LAVA UNDER-LIGHT ON EVERY CAST RENDER (delta: b\* 32.5 → 4.0, a\* 20.9 → −3.1)
**Owner: `character-assets` skill (re-render), with the values from §1a.**

Add a **proximity-driven warm fill** to every cast render — thief, warden (all four sheets + all
clips), four ghosts, rope, plaque plate. Build target, stated as the acceptance test the tool
already runs:

- Light: an area/emissive fill from **below and from the sides**, hue **15–25°** (HSL), at
  **40 % of key intensity**, no shadow-casting.
- **Acceptance (`tools/cohesion-qc.py` §1c):** the sprite's own near-lava minus far-from-lava must
  reach **da\* ≥ +16 and db\* ≥ +26** — 80 % of the plate's measured +20.86 / +32.53. Today it is
  **−3.14 / +4.01**.
- Because the sheets are direction-agnostic and the lava is not, this cannot be a single baked
  gradient per sheet and be correct in every corridor. Bake the **generic** version (warm from below,
  which is true everywhere on this board) and let FIX 2 carry the local part.

This one fix moves channels 1 and 2 together and is the whole of Tim's sentence.

### FIX 2 — A LIT-SPRITE PASS: MULTIPLY THE ROOM'S AMBIENT INTO THE SHADOW SIDE (delta: da\* −36.0 → ±8)
**Owner: dev (`js/xlplay.js`, the same seam the existing `relight-sheets.py` / lit-sprite machinery
already uses — `art.player` sheets are already handed to the board pre-lit).**

The bake in FIX 1 cannot know that *this* ghost is currently standing beside a lava field and that
one is not. Add a per-frame tint into the existing lit-sprite path:

- Sample the plate's local ambient (or read it from the map's own lava distance field — it is static
  and can be precomputed once at board build, `tools/build-boardmap.mjs`).
- Multiply that into the sprite's **darker half only**, targeting **a\* within ±8 of the local ring's
  a\***. Today: warden −23.7 / −27.0 / −36.0, ghost-cyan −58.0, ghost-white −17.8.
- Concretely for the worst case: `warden-caught` shadow a\* **2.7 → ~31** (ring 38.7), b\*
  **−10.0 → ~+8** (ring 15.7).

### FIX 3 — A 2-PX DARK OUTLINE AT L 0.12–0.15 ON EVERY SHEET (delta: deficit +0.30…+0.57 → ~0)
**Owner: `character-assets` skill (post-pass in `tools/blender-post.py`, where the alpha/bloom
already runs).**

The plate line-draws every stone at **L 0.122 (ruin) / 0.173 (lane) / 0.180 (lava)**. Give the cast
the same grammar: an inner **1.5–2 px** dark contour at **L ≈ 0.15**, warm-tinted (a\* ≈ +12 so it
belongs to the basalt family, not a black key-line). Acceptance: `sprite outer-2px L ≤ 0.25` in
`tools/cohesion-qc.py` §3, on all 11 subjects.

Second half of the same fix: **unify the ramp**. The ghosts terminate in 1.0 px, the warden in
7.0 px. Pick one — **2.5–3.5 px** at these drawn sizes — and hold it across the whole cast, so the
four monsters and the two men share an edge language before either shares one with the map.

### FIX 4 — THE GHOSTS COME DOWN IN VALUE, THE WARDEN COMES UP IN CHROMA
**Owner: `themotty` (palette call) → `character-assets` (re-render).**

- **Ghosts: L p50 0.67 (mean) → 0.50**, and hold L p90 **≤ 0.82** (today 0.90–0.97 — they are
  currently the brightest thing on the board, brighter than the lava at L p50 0.32). Per subject:
  white **0.75 → 0.50**, pink **0.70 → 0.50**, violet **0.67 → 0.50**, cyan **0.55 → 0.48**.
- **Ghost-white S 0.28 → 0.50** (it is reading as a hue-less blob at 38.6°, which is neither the
  lava family nor a colour identity).
- **Warden S 0.08–0.15 → ≈ 0.40** (his ring runs 0.46–0.58). He does not need to become colourful;
  he needs to stop being greyscale in a chromatic room. His L is fine (0.44–0.46 against a ring at
  0.23–0.35 — he is bright, but that is legible contrast, not a defect).

### FIX 5 — GROUND THEM, AND SHORTEN THEM
**Owner: dev (shadow), then `themotty` + `character-assets` (proportion call).**

- **Contact shadow:** the existing ellipse does not survive at drawn size. Target an
  **L drop ≥ 0.10 in the 8-px band under the base** for every subject (today: 5 of 11 negative,
  6 of 11 with nothing inside 14 px). `ghost-pink` at **+0.108 / lift 1 px** already passes — use it
  as the reference and match the other ten to it. Make the shadow *warm-dark* (multiply, not a black
  ellipse) so it agrees with FIX 1.
- **Height: mean 1.87 lanes → ~1.20.** This is the one fix I flag as lower confidence, because it
  trades against readability and is a design call, not only an art call — **ask Tim before building
  it.** Note that *width* is already on the code's own documented spec (`warden-approach` w/lane
  1.40 vs the commented "visible 1.38"), so this is a **vertical** correction only.

### FIX 6 — THE ROPE JOINS THE ROOM, AND THE PLAQUE JOINS THE LAVA FAMILY
**Owner: `themotty` (the hue call) → `character-assets` (rope re-render) → dev (the one literal).**
**STATUS: LARGELY LANDED ALREADY** in the working tree at 12:38, after my captures — see the
warning block at the top. Keep this section as the measured *justification* for that change and as
the re-capture checklist; do not build it twice. The landed `#ff9a52` (hue 25.0°) hits the target
band I derived independently. What still needs verifying on a fresh capture: the dead ring's
composited **S ≥ 0.35 / L p50 ≈ 0.32** (the new `ROPE_DEAD_STROKE` `#7f5d66` is **S 0.15, L 0.43**
as a constant — that is a stroke ink, not the composited result, so it must be re-measured, not
assumed), and that the new `ROPE_SHADOW_*` constants actually produce **drop ≥ +0.10** in §5 rather
than the **−0.056 / −0.067** the captured build shows.

- **Dead ring → basalt-toned with magma seams:** **S 0.19 → ≈ 0.35** and **L p50 0.59 → ≈ 0.32**
  (its ring is S 0.38 / L p50 0.23). Keep the read of "dead" through *value and seam*, not through
  *being made of a different metal*: cold seams when dead, magma seams when live, same chassis.
- **`SIGN_TEXT_FILL` `#ffd166` → the lava family.** Target **hue 22–28°, S ≈ 0.85, L ≈ 0.66**
  (indicative `#f2a05e`) — today **42.8° / 0.87**, in a hue band that is **0.76 %** of the board and
  **0.170 %** at that purity. One literal, `js/xlplay.js:634`. Re-check `rope-live` (hue 39.7)
  against the same target in the same pass; the two currently cohere only with each other.

---

## RE-REVIEW

Re-run `python tools/cohesion-qc.py` after each wave. The gate for "the cast now comes together with
the map" is a single line in §1c: **cast mean da\* ≥ +16 and db\* ≥ +26.** Everything else is
supporting evidence. Bound: 3 re-review rounds per defect class, then escalate to Tim rather than
lowering the bar.
