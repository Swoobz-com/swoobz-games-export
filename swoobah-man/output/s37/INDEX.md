# S37 · the cast build — what is in this folder

The record of record is `docs/COHESION-S37-build.md`. This is the run material.

## Run it again
```
bash output/s37/render-all.sh          # 2 466 frames, ~45 min, tags *_s37 (S36 raws stay as the control)
bash output/s37/render-fix.sh          # pass 2: the warden at w_width 1.45 + the four taunts
bash output/s37/render-ghostclips.sh   # pass 3: the ghost clips after the key-ordering fix
bash output/s37/render-final.sh        # pass 4/5: ALL FOUR FACINGS, every set, the locked rig (3 288 frames)
bash output/s37/render-warden2.sh      # pass 6: the warden alone, after the visor F-curve fix
bash output/s37/finish.sh              # post -> unions -> anchor-copy -> sheets -> anchors -> art-qc -> contacts
```
The shipped bboxes are thief `95,0,417,432` · warden `34,62,478,506` · ghost `13,0,499,486` — all three
symmetric about x=256, which is what keeps a NATIVE R registered against its L.
```
`anchor-copy.py` runs INSIDE finish.sh and must run BEFORE sheets-all: it edits the posted frames the
sheets are cut from. Running it after builds the sheets from the un-anchored frames and every one-shot
tail reads red (that ordering cost one full rebuild).

## The two instruments this pass added
- `mirror3a.py` — camera gate 3a reproduced on the SHEETS, plus the must-fail controls (a wrong colour,
  a wrong facing, a wrong clip, a wrong character). Its own control: a mirrored R reads 0.00 / IoU 1.0000.
- `drawn.py` — every colour number taken on the DRAWN sprite (tile scaled to the engine's own box,
  composited over the graded lane) at the phone's cell and the desktop's, because that is what both
  re-reviews were looking at. `--assets` reads the shipped sheets, a tag reads a probe.
- `probe2.sh <tag>` / `wprobe4.sh <tag>` — the four-facing probes the pigments, the eyes and the visor
  were solved on (~2 min and ~25 s a round).
`finish.sh` holds the thief's and the ghosts' shipped bboxes and takes the warden's from
`unions.json` — the reason is written at the top of the script.

## The tuning loop (what the parameter set was solved with)
- `probe.sh <tag>` — ONE frame per body, posted with the shipped post params, ~45 s a round.
  Driven by `SWOOBAH_S37_E` (every light, every rim, every scale) and `SWOOBAH_S37_PAL`
  (`cyan=#mid/#dark/#hem;violet=...`), so a whole look can be swept without an edit.
- `measure.py <tag>` — reproduces `build-sheets.py`'s tile arithmetic on that one frame and prints the
  same numbers `tools/art-qc.py` prints, plus the top/bottom-third split, the sclera fraction and the
  40 px ΔE00 matrix. This is what made ~20 rounds affordable.
- `wprobe.sh <tag>` — the warden alone (~9 s a round; he took the most rounds by a wide margin).
- `bin/wmeasure.py <tag...>` — one line per warden probe.

## Records
- `CONTROL.txt` — the S37 control path, 0/255 against the S36 raws, and the trap that wasted half an
  hour (the `*_s35` raw folders are the S35 two-beat walk; the tag the sheets came from is in each
  set's `manifest.json`).
- `artqc-BEFORE-s36.txt` / `artqc-AFTER-s37.txt` — `tools/art-qc.py` either side of the pass.
- `unions.txt` / `unions.json` — the shared bboxes and the radius arithmetic.
- `anchors.txt` — `output/s35/anchors.py`, 0 FAILURES.
- `blender-cast-pre-s37.py` — the builder as it stood before this session, kept so the control can be
  re-derived from something other than an env var.

## Looked at, not computed
`probe-{n,o,p,q,z3,z4}.png` (the ladder, one frame per body per round), `warden-rim.png`,
`warden-sun.png`, `warden-dark.png`, `warden-width.png` (×1.25 / ×1.45 / ×1.55), `warden-silhouette.png`,
and in `output/art-qc/`: `cast-final-s37-{thief,warden,ghost_*}.png`, `cast-final-s37-ghosts.png`,
`cast-final-s37-board.png`, `ghost-white-vs-lava-2x.png`, `taunt-reads-5f.png`.
