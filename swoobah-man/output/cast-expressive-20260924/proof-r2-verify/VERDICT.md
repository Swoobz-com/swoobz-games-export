# VERDICT: proof round 2 (thief + cyan), hard defects only. gateotty, claude-opus-5-5, 2026-09-24

**FAIL: 1 hard clause fails. All 8 hard claims of the maker are confirmed; 1 BUILD-LOG claim (the json made every frame) is refuted.** The tear clause "no hidden or cut edge on the outline" fails. In the side walk
and the stop, a thin strip of the far cloak's hidden front edge comes loose from the silhouette. It shows in 71 of 394 thief-main frames
(alpha ≥ 128), up to 0.93 game px², peak alpha 32/255 at 1x and 97/255 at 3x. proof-v1 has the same artefact (73 of 394 frames), so it
is **not a regression**. The maker's tear check counted holes only, so it could not see it. A second finding: the Spine json on its own
renders the thief **3.0 px below ground**. The ground fix exists only as a post-pass in the render script.
Rig md5 before == after: thief-proof.json `079230b344ee1e4c7e49d4723eeb2683`, cyan-proof.json `6bc0a9eef97b5f332e7be1916157914a`
(26 proof-r2 files, `diff` empty). No spine_save. QUIET-BOX file absent the whole run. Jev routing: `../jev-routing-proof-r2-judge.json`.

## Instrument (tools/, numbers in data/)
- P0 source: 25/25 thief plates and 18/18 cyan images are md5-equal to their accepted source (plates-v3, plates-v2 C-sunlit-form, and the poseboards S46 matte). **PASS.**
- Reproduction: a path-only copy of the maker's simulator (3 substitutions, `data/path-substitutions.txt`) regenerates timeline, poses, control
  and **both rig jsons byte-identically**. My own event-on and event-off runs match all 14 shipped R2 panels (`data/act_equals_shipped.json`).
- `render_r2v.mjs`: my byte copy of the r4 renderer (da31b342) draws each pose from a COPY of the json, on a 120×112 game px canvas (larger
  than the maker's, so no crop can hide overflow), at 12 px per game px. My own rasterizer adds per-slot coverage (alpha ≥ 128 / ≥ 64) and
  exposure against the rest pose. Rasterizer vs composite: IoU ≥ 0.99952 on 396 poses.
- Scale comes from the spec, not from a render. Thief: 45/55. Cyan: pinned by my front-rest measurement (see Rulings).

## Maker claims (my number, CONFIRMED or REFUTED)
| claim | maker | mine (layer · window · denominator) | verdict |
|---|---|---|---|
| largest hole ≤ 0.5 | 0.306 | 0.306 at α≥128 (0.347 ≥64, 0.375 ≥192); composite, all shown frames of 14 lanes, game px² | CONFIRMED |
| hem ≤ 0.5 px below ground | 0.50 | 0.500 at α≥128 (celebrate f7 side R). Sweep: 0.583 at α≥64 (2–3 frames per lane), 1.083 at α≥1 (the AA fringe; rest reads 0.5) | CONFIRMED at the definition of record, knife-edge |
| same, as a property of the rig json | "the files that made every frame" | the raw json pose sinks up to **3.0 px** (75 of 394 thief-main frames > 0.5). The frames are fixed only by the render-time lift + cloak scaling in render_frames.mjs | **REFUTED** |
| cell clip 0 | 0 | 0. Thief top 49.2/54, sides 25.4/28, below 1.1/4. Cyan top 55.1/56 (0.9 px margin), sides 24.7/30. No canvas edge touched | CONFIRMED |
| pupil off eye 0 · eye off dome 0 | 0 · 0 | 0 · 0 at texel α ≥ 128 and ≥ 64 (dome = body ∪ bottom-wave ∪ skirt), every cyan F/S frame | CONFIRMED |
| size 2.000 tiles, all views | 45.000 | thief 45.000 F/S/B (α≥128 and ≥64). Cyan 44.917 = 1.996 t in F/S/B (1 hi-res row of quantisation vs the maker's 45.000) | CONFIRMED |
| input = first changed frame | all | **my counterfactual pixels** (1x frames, root placed, |d| > 0 / > 2 / > 8): 35 of 36 thief events change exactly on the event frame and never before. Covers input, release, cash-out (walking and standing), want, want change, cancel and turn (LA off in both runs; the turn frame is the first frame with s ≥ corner). The I-5 second-corner want changes at the turn frame 55, not at 48: the LA is blocked inside a turn clip by design. Cyan input/release: 8 of 8 on the event frame (info) | CONFIRMED |
| LA off → body identical, 10 runs | identical | data identical on all 10 runs. Body-only renders max |d| = 0. Every full-render difference lies where a head slot drew (strict count 0 px). Must-fail control: 93,865 px. Note: 4 of the 10 runs contain no LA frames (vacuous) | CONFIRMED |
| M1–M5 | pass | read from the posed skeleton, not the timeline, and cross-checked by mouth-slot pixel area. cyan-main: smile 400 ms → o 100 ms (×1) → grin 300 ms → smile 3383 → grin 1167 (taunt) → smile. Changes only inside perk/taunt. Taunt scale is one ramp 1.00 → 1.06 (k295–317) and resets on the grin → smile swap at k321 (a new shape, not back-and-forth). I-12/13 smile only; I-14's last smile (167 ms) is cut by the clip end | CONFIRMED |

## Hard defects the maker did not score
- **E1 detached islands (tear, FAIL).** Mask components other than the figure, per lane (α ≥ 128 / ≥ 64):
  thief-main 71/109 of 394 · I-4 41/46 · I-5 80/79 · I-6 27/38 · I-7 21/24 · I-8 50/47 · I-9 37/42 · I-15 36/37 · I-15-cancel 0/7 · I-16 0/7 · cyan 0.
  The source is `S_cloak-R` (far cloak), with a front-edge filament beside the chest at start / walk L wf1–3, and a 0.08 px² `S_cloak-L`
  speck in stop f4. Seen by eye at 3x and 1x×8: `e1-*.png`. Jev check (noul "violates the clause"): 0.77; verdict class FAIL 0.88, confidence 0.82.
- **E2 straight cut runs on the outline** (flagged hidden soft edge, line RMS ≤ 1 hi-res px, ≥ 2 px long). Must-fail control: cyan with the
  wave and skirt hidden flags 33–35 px on 2 of 4 poses. Cyan: 0. Thief: the S_cloak-R 4.0 px run (I-5 k55) is E1's hairline. The F_stub-R
  underside 2.2–2.9 px (idle, celebrate) reads as a sleeve edge in the crop, so I do not rule it a defect.

## Diagnostics (never gated)
| item | mine | maker | note |
|---|---|---|---|
| LA lead: first LA frame → turn frame | 9 f = 150 ms (thief-main, I-6); 8 f (I-4, I-5); 7 f (I-15) | – | §1.2: "never more than 139 ms". By the spec's own frame definition, t_LA = 151 − 8.34 f = 142.66, so the LA should start at k143. It is one frame early. |
| side walk lowest row per walk frame | step 1 wf0–6 sits 0.25–0.33 below; step 2 wf7–13 is 0.42–0.58 above; wf vs wf+8 differs 0.33–0.92 | symmetric lift (D4) | the render post-pass still lifts wf0/1/3 by 0.14–0.24 board px, but not their step-2 twins |
| W1 vs W3 outline HD (side) | 1.37 px | 1.41 | |
| whole-body share 1x/4x · axis · rear corner · stub p-p · hood-tip p-p | not re-derived | 0.288/0.441 · 6.1° · 4.25 px · 12.5×4.0 · 0.9×0.9 | maker numbers, labelled as theirs |

## v1 hem re-check (one line)
**Confirmed: my v1 hem results carried rigotty's keying bug, and they do not reproduce on r2.** The v1 board json keys hem-k = k/6·T on
the nested chain (start.T2.F 0.67 … 4.0, so world hem-6 = 14.0 = 3.5×). r2 keys T/6 per link: 0 of 176 poses use k/6, and world hem-6 ≤ 4.0.
The r2 body cut on the outline is 0 px (v1: 9.25 px). Thief below ground: v1 −3.9 → r2 0.50 on shown frames (3.0 in the raw json).

## Rulings
- Gate-text defects. (a) "Lowest alpha row" names no threshold: α≥128 gives 0.500 and α≥64 gives 0.583, and the post-pass stops at
  exactly ≤ 0.5, so the pass has no margin. (b) The spec's CYAN_EXPORT_SCALE (÷ 44.4) renders 45.667 px = 2.03 t, because the S46 bbox at
  α≥128 is 90.1 rig units (45.06 board px), not 88.8. The maker pinned by measurement, which is what the hard size rule asks for.
- "The json made every frame" is not true while the ground lift lives only in the renderer. Any bake from the json inherits a 3.0 px sink.

## Backlog (ranked by blast radius × visibility; owner · knob · expected effect)
1. **rigotty + plateotty · far-cloak islands (E1).** Clip `S_cloak-R` to the near cloak + body silhouette in the side skin (a clipping
   attachment), or erode its front-edge fill by ~1 game px where it can leave the outline. Also trim the S_cloak-L edge speck at stop f4.
   Expected: islands 71 → 0 (α≥128) and 109 → 0 (α≥64) in thief-main; E1 → 0 in all lanes.
2. **rigotty · bake the ground post-pass into the keys.** Write the per-pose body t y lift and the cloak-rotation scale into each p_ animation.
   Expected: raw json 3.0 → ≤ 0.5 px (75 → 0 frames), and codotty's bake equals the proof frames.
3. **rigotty · ground margin.** Target ≤ 0.4 at α ≥ 64 instead of stopping at 0.5 at α ≥ 128. Expected: 0.583 → ≤ 0.5 in the 2–3 frames per lane.
4. **animotty (spec) → rigotty · LA timing.** Start the LA when k_turn − k ≤ 8 frames. Expected: lead 150 → 133 ms in thief-main and I-6.
   The want's first change then lands one frame after the want, which is what §1.2 asks; the spec owner decides which rule wins.
5. **animotty · spec text.** CYAN_EXPORT_SCALE ÷ 44.4 → ÷ 45.06, or "pin by measured α≥128 height", and give the ground rule a threshold (α ≥ 64).

## Look
In the 12x side-walk crops, the far cloak leaves a hair-thin vertical line in front of the chest, under the visor. At 3x it reads as a
faint scratch beside the silhouette; at 1x it is a one-pixel tint. The stop-f4 speck is a tick on the cloak's back edge. The raised
front stubs in the celebrate show a clean, slightly straight sleeve underside, and I see no cut. Every other flagged soft edge (the far
cloak hem peeking below the near hem, the stub tips) reads as painted outline, not as a cut.

Files: `data/{p0_source,pose_metrics,aggregate,cut_edges,islands,islands_frames,events_px,la_ident,mouths,diag}.json`,
`data/jev-request.json`, `data/jev-verdict.json`, `e1-island-hairline-12x.png`, `e1-island-hairline-1x-x8.png`, `e1-islands-3x-x4.png`, `tools/*`.
