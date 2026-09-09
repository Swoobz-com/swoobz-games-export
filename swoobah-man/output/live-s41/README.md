# S41 · CYAN IN THE ENGINE — the live test (round 2: final sheets, both variants)

Cyan's Spine render sheets wired into the board behind `?cast=s41`, in two variants
(`cyan` and `cyan-gloss`, selected with `?cast=s41&variant=gloss`), photographed over the same
3.0 seconds in two traces and three passes each. Nothing else on the board moved — the other three
ghosts, the thief, the warden, the rope and the whole S38 draw path are untouched, and with
`?cast=s38` the board is byte-identical to HEAD (§6).

---

## 1 · What to look at

| what | file |
|---|---|
| **ORIGINAL vs GLOSS, same frame, side by side** | `live-cyan-orig-vs-gloss.gif` (and `-bare.gif`) |
| cyan on the real board, 3 s at 30 fps | `live-cyan-30fps.gif` · `live-cyan-strip.png` |
| the same on the **bare plate** — no lava bounce, lanterns, shadow, pellets, lava breath | `live-cyan-bare-30fps.gif` · `live-cyan-bare-strip.png` |
| the **gloss** variant, live and bare | `live-cyan-gloss-30fps.gif` · `-strip.png` · `live-cyan-gloss-bare-30fps.gif` · `-strip.png` |
| **the IDLE + BLINK + POWER window** (posed, §5) | `live-cyan-posed-30fps.gif` · `-strip.png` · `live-cyan-posed-bare-*` |
| the cropped frames every gif is built from | `frames-*/crop/` |
| the numbers | `measure.json` · `measure-bare.json` · `measure-gloss.json` · `measure-gloss-bare.json` · `measure-posed.json` · `measure-posed-bare.json` |
| each run's own record — clock, cellPx, and the sheet+cell the paint drew, per frame | `capture.json` · `capture-gloss.json` · `capture-posed.json` |
| the replayable state traces | `trace-live.json` · `trace-posed.json` |

## 2 · The install

`python tools/s41/cast-s41-install.py` → **two figures, 14 sheets each**:

| figure | source | cell | root | tall | hover | clips |
|---|---|---|---|---|---|---|
| `cyan` | `output/spine-s41/cyan/sheets` | 60×56 | (30, 52) | 45 | 3.0 | blink · idle · move · power · turn |
| `cyan-gloss` | `output/spine-s41/cyan/sheets-gloss` | 60×56 | (30, 52) | 45 | 3.0 | the same |

`idle-{front,side,back}` 12 cells @ 12 fps loop · `move-*` 16 @ 20 loop · `power-*` 12 @ 30 loop ·
`turn-*` 3 @ 25 once · `blink-{front,side}` 3 @ 25 once. Plus `eyes.json` and a `blink_clip` rect
per skin (front `[14.696, 9.272, 30.087, 13.543]`, side `[16.446, 9.272, 30.087, 13.543]`).

Three things round 2 changed in the installer:
* the gloss render is a sibling **sheets folder** (`sheets-gloss/`), not a sibling figure folder, so
  discovery walks `output/spine-s41/<fig>/sheets-*` and installs each as `<fig>-<variant>`;
* `sheets.json` renamed the hover key to `hover_mean_board_px` — the `blink_clip` derivation reads
  both spellings, and getting this wrong would have put the lid rect 3 px high;
* `sheets.json` now carries an `anim` field, and for move it is **per skin** (`move`, `move-front`,
  `move-back` — the rig needed one animation per skin to key the per-skin lean). The clip/skin
  split is taken from the **file name**, never from `anim`; `anim` is carried into the manifest as
  a record only.

Gloss checked at install: alpha channel **byte-identical** to `sheets/` on all 14 files, mean |RGB|
delta on the body 2.03–2.19 per sheet.

## 3 · How it was captured

`node tools/s41/live-capture.mjs [variant] [mode]` — headed Chrome (device-truth law: headless
lies), desktop viewport **1600 × 900, DPR 1**, canvas **1568 × 746**. Server `node serve.mjs 5188`.

| run | command | URL |
|---|---|---|
| original, live | `node tools/s41/live-capture.mjs` | `…/boardxl.html?cast=s41` |
| gloss, live | `node tools/s41/live-capture.mjs gloss` | `…?cast=s41&variant=gloss` |
| original, posed | `node tools/s41/live-capture.mjs "" posed` | `…?cast=s41` |
| bare plate | (pass B of each run) | as a URL: `…?cast=s41&layers=off` |

**The clock pin.** Drift parked with `window.pinDrift(0)`, the play clock with
`SwoobahXLPlay.__pinClock(ms)`. Every run is a trace plus three passes:

0. **TRACE**, built once and **cached to disk**. The gloss run reuses `trace-live.json` byte for
   byte, which is what makes the A/B comparable: base and gloss are **frame-identical** — same
   clip, same skin, same cell, same blink cell, same destination rect on all 90 frames (verified
   from the two `capture*.json` records) — so the only thing that differs is the sheet.
1. **PASS A** the full board · 2. **PASS B** `B.draw{marks,lanterns,breath:false}` + the engine's
   `layersOff` seam · 3. **PASS C** the ghost layer hidden — the plate under cyan, which is the
   denominator the gate's own visibility metric needs.

Clocks run **8033.3 → 11000.0 ms** in both traces.

> **A capture bug worth banking.** boardxl.html's `tick()` keeps running while `P.animating()`, and
> it calls `P.update(dt)` and repaints. Between two of the harness's per-frame `page.evaluate` round
> trips that loop got to run — stepping the ghost behind the trace's back and stamping the turn
> beat's memo with the LIVE clock while the capture painted at a PINNED one, so `clock − memo.at`
> went negative and the 120 ms turn one-shot pinned on forever. Measured: **59 of 90 posed frames
> came out `turn`**, and base vs gloss disagreed on 4 frames despite replaying one trace. Fixed in
> the harness, not the page: `requestAnimationFrame` is stubbed for the duration of the capture, and
> `SwoobahXLPlay.__s41ResetBeats()` clears the turn memo before every pass. After both, base and
> gloss are frame-identical and the posed window is exactly idle → power → idle.

## 4 · The crop window and the A/B

`python tools/s41/build-live-media.py` builds every crop, gif, strip and the two A/B files.

* **Window 160 × 120 BOARD px = 93 × 70 canvas px**, ×6 nearest-neighbour → 558 × 420.
* **It follows cyan's root** (the lane ground line, mid-figure — the sprite's only anchor), and
  **both variants use the same centres**, taken from the base capture's recorded rects.
* `live-cyan-orig-vs-gloss.gif` is ONE file: the same frame, ORIGINAL left, GLOSS right.

**The number to know before judging the art.** The rig is authored at board scale (tile 27.5 board
px, cyan 45 board px tall) and this desktop board draws a tile at **16.0–16.6 canvas px**. So **one
board px is 0.58–0.60 canvas px** and cyan is about **27 canvas px tall on screen** — the sheet is
downscaled to ~60 % before it reaches the glass.

## 5 · What each 3 s window contains

| trace | contents (from the paint's own `drawn` record) |
|---|---|
| **live** | `move/side` 54 · `move/front` 28 · `turn/side` 4 · `turn/front` 4, **blink on frames 47–50**. Cyan walks the whole window — a ghost on a live board is never parked, so `idle` and `power` cannot appear in it. |
| **posed** | `idle/front` 60 (**2.00 s**) · `power/front` 30 (**1.00 s**), **blink on frames 47–50**, inside the idle. |

**The posed trace is posed and is labelled so.** The clock alone advances; the game is not stepped.
Both states in it are states the engine itself writes: `ghostsInit()` starts every ghost at
`dir: null` — the mapping table's declared "standing" → `idle` — and `spookAtMs` is the field the
engine's own spook writes, fired here at frame 55 (after the blink) and left to run its
`GHOST_SPOOK_MS`. There is no power-pellet state in this game to reach `power` by playing; the S40
contract already records that hook as unwired (`play.powerUntilMs`).

### The blink check (round 2: three DISTINCT cells)

Round 1's blink sheet had three identical cells; round 2's are three poses — measured 106 / 90 / 87
differing pixels between them (closing / closed / opening). **The overlay honours the timing.** `u`
is ms since this blink's own start, span `BLINK_CLOSED_MS` = 120, sheet 3 cells, so `onceFrame`
gives cell 0 over 0–40 ms, cell 1 over 40–80, cell 2 over 80–120 — **40 ms a cell = the sheet's
declared 25 fps**, driven off `play.clockMs` alone. Photographed: at cyan's 9600 ms blink the
capture sampled frames 47/48/49/50 at u = 0 / 33.3 / 66.7 / 100 ms and the paint recorded blink
cells **0, 0, 1, 2** — every cell shown, in order, in both variants and in the posed run.

It is still an **overlay clipped to the eyelid rect**, not the whole cell: the blink sheet is the
whole figure, so blitting it whole over a bobbing frame would draw a second body and substituting
it would freeze the figure. The rect is measured once at install from `eyes-setup.json` and padded
3 px; everything inside it but outside the lid is body colour over body colour. It rides on `idle`
*and* `move`. The S38 lid ellipse (`drawGhostLids`) does not draw for cyan on s41.

## 6 · The measurements

`python tools/s41/measure-live.py <frames-dir>` — one instrument for every variant. Body mask =
**the sprite's own sheet alpha at the cell the paint says it drew** (`capture.json`'s `drawn`
record, written by `drawGhostS41`); the measurement never re-derives the sheet or the cell from the
state. Lane ring = a 5 px band starting 3 px outside that alpha. L\* is CIE L\* (0–100). The
contrast is the **gate's own formula, verbatim from `_qa-player-art.mjs` 6a** (the play gate's 1a):
WCAG ratio of the character's mean ink RGB against the same pixels with **no character on them**
(`frames-plate/`), floor **2.0**.

| variant | pass | specular peak L\* min / mean / max | mean body L\* | mean lane L\* | peak − lane | ratio min / mean | frames < 2.0 |
|---|---|---|---|---|---|---|---|
| **original** | live | 85.26 / **90.83** / 94.98 | 53.50 | 34.41 | 56.43 | 1.051 / **1.986** | **29 / 90** |
| **original** | bare | 89.65 / **92.60** / 96.62 | 53.73 | 32.90 | 59.69 | 1.067 / 2.005 | 30 / 90 |
| **gloss** | live | 87.69 / **92.21** / 95.47 | 54.17 | 34.41 | 57.80 | 1.074 / **2.037** | **25 / 90** |
| **gloss** | bare | 92.19 / **93.93** / 96.62 | 54.45 | 32.90 | 61.03 | 1.096 / 2.059 | 24 / 90 |
| original *posed* | live | 87.14 / 90.26 / 93.44 | 53.11 | 28.63 | 61.63 | 2.022 / 2.110 | 0 / 90 |
| original *posed* | bare | 90.09 / 92.76 / 95.62 | 53.15 | 26.94 | 65.82 | 2.046 / 2.118 | 0 / 90 |

**Gloss vs original, on identical frames:** specular peak **+1.38 L\*** live / **+1.34 L\*** bare;
mean body **+0.67 L\*** / **+0.72**; peak − lane **+1.38** / **+1.34**; contrast **+0.051** /
**+0.054** mean, and **4–6 fewer frames** under the gate floor. The gloss is a real but small lift:
on one bare frame it moves 3,672 of 234,360 crop pixels, max delta 23 — a brighter vertical
highlight band and a crisper rim.

> **FINDING — cyan goes under the gate floor over open lava, in both variants.** Worst frames are
> 55–58 of the live trace at **1.05:1** (original) / **1.07:1** (gloss): ink ≈ `rgb(120,129,117)`
> against plate `rgb(234,46,9)`. It is not the sprite going dark, it is the denominator going
> *bright* — a WCAG ratio against open magma is a hard place for any mid-luminance character. The
> posed run, where he stands on ordinary lane stone, reads 2.02–2.20 with **0 frames under the
> floor**, which is the control that proves the effect is the lava and not the sheet. Reported, not
> fixed: a rim, a darker contact or a duller lava is Tim's call, and the gloss on its own does not
> close it.

## 7 · Reproducing

```
node serve.mjs 5188                              # one server per game (hygiene law)
python tools/s41/cast-s41-install.py             # both variants -> assets/cast-s41
node   tools/s41/live-capture.mjs                # original, live   (writes trace-live.json)
node   tools/s41/live-capture.mjs gloss          # gloss, the SAME trace
node   tools/s41/live-capture.mjs "" posed       # idle + blink + power
python tools/s41/build-live-media.py             # crops, gifs, strips, the two A/B gifs
python tools/s41/measure-live.py output/live-s41/frames-live      # and -bare / -gloss / -posed

# the byte-identity proof, s38 must not move
node tools/s41/_probe-s41.mjs dump s38 HEAD      # on a clean tree
node tools/s41/_probe-s41.mjs dump s38 now       # with the change in
```

Re-running `measure-live.py` needs the full-canvas frames, which §8 trims away — re-run
`live-capture.mjs` first (~4 min a run) and the traces on disk make it reproduce exactly.

## 8 · PROOF 1 — `?cast=s38` is byte-identical to HEAD

The dump pins the drift clock, pins `play.clockMs` to 8000, hides the ambient ghost layer, repaints
through the page's own two draw calls and reads the canvas out in the same tick.

**Round 2, after every edit above: 6 of 6 runs byte-identical. 0 differing pixels of 1,169,728.**
`px-HEAD.bin` vs `px-r2v1..6.bin`, all md5 `3162599807729f39773c3412faac84f4`. Round 1 was 8 of 8
on the same baseline, and the orchestrator's own independent run (`px-orchcheck.bin`) has the same
md5 — three separate runs of the harness on two machines agree to the byte.

**It was not byte-identical on the first cut, and the reason is worth banking.** A static
`<script src="js/castset-s41.js">` in `boardxl.html` — a module that on s38 loads nothing, fetches
nothing and draws nothing — still moved **694 pixels of the ROPE COIL at delta 1, in 2 of 8 runs**
(HEAD itself: 0 of 6). One more resource in the load graph shifts *when the rope's lit sprite
finishes decoding*, and `drawImage` of a not-yet-decoded Image rasterises differently — the quiet
cousin of S34's lilac square, and the same mechanism as the known 1b/7a rope flake. So
`js/castset-s41.js` is **injected by `s41Load()` when the switch is actually on**, never
`<script>`-tagged, and `boardxl.html` is unmodified. `_flake-region.png` / `_flake-mask.png` are the
region and the differing pixels, kept as the record.

## 9 · Honest residuals

* **The bare plate still shows the other ghosts.** They are actors, not layers; `layers=off`
  suppresses the listed layers (lava bounce, lanterns, shadow, pellets, lava breath). Violet and
  white wander through the live crop around frames 30–60.
* **`power` is only reachable posed.** There is no power-pellet state in this game.
* **A gloss POSED run was not captured** — it is one command (`live-capture.mjs gloss posed`) and
  reuses `trace-posed.json`, so it would be frame-identical to the original posed run.
* **No gate was re-run.** The 10-minute play gate was deliberately not run. `13k` and the
  warden-shadow gate encode S38 art in fixed-region samples and will need re-pinning if the s41
  default ever changes; today the default is still `s38`.

## 10 · Size — 37 MB, committable

Trimmed after the run, per the round-1 §8 cut:

* the **full-canvas frames are gone** (`frames-*/f###.png`, 3 sets × 3 passes × 90 × ~2 MB = 1.7 GB);
  `frames-*/crop/` is kept — 6 × 90 files, ~2 MB a set, and it is what every gif and strip is built
  from and what anyone actually looks at;
* `frames-plate*/` is gone entirely (its only consumer is `measure-live.py`, and the measurements
  it produced are checked in as `measure*.json`);
* the GIFs are encoded at **×3** (`GIF_ZOOM`, the brief's own figure) while the crop PNGs stay at
  ×6 for pixel-peeping — ×6 GIFs of a scrolling lava board cost 4 MB each and 8 MB a side-by-side;
* `px-r2v1.bin` deleted: its md5 is identical to `px-HEAD.bin`, so it carried no information beyond
  the line in §8. `px-HEAD.bin` is kept as the baseline a future run compares against.

Re-running `measure-live.py` needs the full-canvas frames back: `node tools/s41/live-capture.mjs`
(~4 min a run), and `trace-live.json` / `trace-posed.json` make it reproduce exactly.
