# r3d BUILD-LOG (codotty, Jev d-20261119T205129-f4b147, 2026-11-19)

Worktree W = C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man. Presentation only. Nothing committed.

## Hunk (one, `js/xlplay.js` 7739-7794; diff `xlplay.r3d.diff`, pre-edit copies `xlplay.pre-r3d.js`, `boardxl.pre-r3d.js`)
- `warmSlice` draws ONE variant n (0-5) of one step per paint instead of all six: 7 steps x 6 = 42 paints (about 0.7 s at 60 fps), not 6.
- New step 6 (xlplay.js:7772-7777): the visor glow as the withdraw draws it (drawHunter :6533 -> drawVisorGlow :6597): 'lighter', CanvasGradient, globalAlpha 0.6, imageSmoothingQuality 'high', uniform scale 0.86 about the point, with (n odd) and without the lean rotation, glow weight 0.9 / 0.3 / 0 (0 = the all-transparent gradient the vanish reaches). Arc logging (`tools/hitch3.mjs` ARCLOG=1, `data/arcs_*.json`) confirms the warm draws the same composite, fill type, smoothing and transform class as the game's withdraw frames.
- `fx.warm` lost its `roundRunning() || play.hunter` guard: a round committed before the queue is empty keeps getting one slice per paint (choice and reason below).
- `js/boardxl.js` unchanged (call site :1038 is fine). `boardxl.html` unchanged.

## md5
- js/xlplay.js e0cc77e2909f78d60cc10cdb699a44c8 (was 072445ba), 552,423 B. Bytes added: 762 (cap 1,500). Env margin 70,513 -> about 69,751.
- js/boardxl.js 21fb8580 (unchanged), boardxl.html 112b9fc7 (unchanged)
- money: xlmath.js bfa9be3d, xlround.js 974f4c02, round.js b39ecb7b (= HEAD, untouched)

## Why one variant per paint, not one draw per paint (and why chunking cannot reach 50 ms)
Measured on desktop 1600x900 1x (`tools/idle6.mjs`, `data/idle-compare.txt`, 3 runs x 2 pages per variant). Each warm draw was tagged by stack:
- A SINGLE draw's pipeline compile costs 70-195 ms on this machine: drawSign stroke under the sign skew 71-107 ms, drawAppendixGlow gradient stroke at alpha < 1 160-177 ms, drawPlayer image under non-uniform scale 105 ms.
- Compiles inside one frame overlap (Dawn worker threads): a frame with six variants costs about what its slowest one costs.
- Worst warm frame per run: r3c build (one step per paint) 159-211; one draw per paint (Proxy that lets one draw call through per paint, tried and dropped) 158-193 with 3-5 slow frames; one variant per paint 123-178 with 2-3 slow frames (kept); all at once 177-213 in one frame; all at once merged into the first all-art paint 210-338 (worse, dropped).
- So no schedule gets a warm frame under about 70-195 ms. What chunking buys is that the slow frames are isolated (separated by normal frames), not 2-3 in a row.

## In-round policy
Keep chunking. The commit-in-one-go option would put a 177-213 ms frame (the all-at-once number) on the commit frame, during the 220 ms breath. Chunking spreads at most 2-3 isolated compile frames of about 70-180 ms into the run start, and only when a round starts within about 2.2 s of the art being in.

## Numbers (W e0cc77e2, LITE probes, `data/`)
Desktop 1600x900 1x, 5 runs per page (`data/logs/hitch_d1{def,env}_*.log`), worst frame per phase:
| run | idle | run | strike | approach | withdraw | celebrate |
|---|---|---|---|---|---|---|
| def 1-5 | 158.9 177.8 122.1 122.6 123.4 | 35.5 52.1 36.1 36.5 35.5 | <=18.8 | 18.4 34.7 18.5 18.1 18.2 | 19 18.6 18.6 18.7 18.6 | <=18.7 |
| env 1-5 | 159.2 140.5 140 140.8 158.7 | 36.3 35.1 35.3 35.5 18.8 | <=18.9 | 18.6 35.5 18.6 18.8 18.6 | 18.5 **175.2** 18.5 18.8 18.7 | 18.4 18.8 34.5 18.7 34.7 |
Base 072445ba, same probe (`data/base-desktop.txt`): idle 104.9-192, run <=35.1, withdraw <=18.7 in 10 of 10.
- Idle <=50 from load: RED on every run and on base (load frames 580-1162 ms, `data/logs/idle_*.log`). Not reachable by scheduling (one compile 70-195 ms).
- In-round <=53: run, approach, celebrate GREEN; withdraw RED in env run 2 (175.2 at ht 17), 1 of 10 vs 0 of 10 on base. Cause not found.

Phone 390x844 CPU 4x env, 6 runs (`hitch_p4env_*`), worst withdraw: 105.8, 105.4, 104.5, 106.0, 18.8, 141.3. None in 177-206 (GREEN on the letter), but 5 of 6 still over 100 ms. Earlier probes of W builds hit 192/194. The withdraw-state warm is drawn exactly like the withdraw (arc log), yet spikes stay at vanish (ht 300-335) with no new draw signature: cause unidentified (Dawn worker compile in trace; possibly GPU cache churn).

## Gates (`gate-logs/`)
- ghost-trace 6/6 GREEN; xl-play --core 54/54 x10; 1c 10/10, readings 17.5 17.2 17.2 17.2 17.5 17.2 17.5 17.5 17.5 17.5 (min 17.2).
- hit-visible H2b 0.766 (default) / 0.763 (env), floor 0.50, GREEN.
- lavabounce 5/5, LB5 near-third swing 0.68 (floor 0.60), far 0.02, GREEN (first run red only because no server was up on CAM_PORT 5479; rerun with one).

## Open points
1. Desktop withdraw 175.2 ms in 1 of 10 runs (base 0 of 10). Possible regression; needs more runs to tell from noise.
2. Phone withdraw >100 ms in 5 of 6 runs; cause not in the draw state set.
3. Idle <=50 criterion unreachable as written (load frames on every build).
4. Step 0 not covered by the same-page pixel test (see Pixels).

## Logic (`tools/matrix.sh`, `data/logs/hashcmp3.txt`)
8 seeds (2,8,20,23,34,40,39,11), W vs frozen 072445ba copy: desktop def/env at dt 16.667, 8, 33 and phone def/env at 16.667: 8/8 EQUAL (24,434 / 47,418 / 13,948 / 24,442 frames). Control dt 16.667 vs dt 8: DIFF (control OK). ALL-EQUAL.

## Pixels at rest (`tools/pix.mjs`, `data/pix-same-page.txt`)
Same page, every clock pinned (play 5000, drift 0, env 0), pinned the moment the warm starts, 60 forced paints: paints 3-60 have ONE canvas hash on both pages, and 37 (env) / 38 (default) of those paints drew a warm slice (steps 1-6, including the new step 6), the rest none. Paints 1-2 differ from the rest on every build (settling after the pin; also on the warm-off build), and they carried the step-0 slices, so step 0 is covered by r3a's cover test, not by this one. Cross-load comparison (warm build vs warm-off build) is not usable: two loads differ in the ghost-house area even at 600 ms, before any warm.
