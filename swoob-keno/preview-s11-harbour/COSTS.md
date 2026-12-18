# S11 harbour — generation cost log

Budget: $3.00 cap (Tim, 2026-09-29, via orchestrator); stop at $2.70 spent. Prices = live `get_pricing` before the call
(an estimate, not a billing readout). Free calls (get_pricing, get_model_schema, upload_file) are not listed.

Phase A: **$0.00** — no paid call.

| # | time (UTC) | endpoint | request id | seed | inputs | size | images | unit price | cost | running total | kept? |
|---|---|---|---|---|---|---|---|---|---|---|---|
| B1 | 2026-09-29T00:15Z | fal-ai/nano-banana-pro/edit | 01a0ea84-6556-7de0-8b9a-512b79f5925d | 11101 | desktop-layout-master.png + style-sheet-from-concept01.png | 16:9 2K png | 2 | $0.15 | $0.30 | $0.30 | b (b1_11101_b.png) — a: water deeper blue, luma 141 under the board (b 184) |
| B2 | 2026-09-29T00:20Z | fal-ai/nano-banana-pro/edit | 01a0ea88-ad7b-7751-8784-da0ef98d7896 | 11201 | phone-window-master.png (window x1000-1752 y199-1536 of desktop-s11, Lanczos 2.04x) + style-sheet-from-concept01.png | 9:16 2K png | 2 | $0.15 | $0.30 | $0.60 | b (b2_11201_b.png) — a: caustic highlights 3x the master (white share 0.0091 vs 0.0029), busier under the numbers |

**Phase B total: $0.60 (2 calls, 4 images) of the $3.00 cap; stop line $2.70 not reached. No retries (both calls passed their gates on the first take). No 429/quota error.**
Planned retries B1r/B2r were not needed and not run.

Gates on the kept takes ($0): B1 b — ECC affine to the layout master cc 0.775, every checked region (rig boxes, bastion faces, beach, jetties, walls, ships) within 1.8 px (max rig_br dx 0.96 on take b); hull + foam bottom ≤ y 450 in the ship-free band (LOOKED at a 3x zoom), wood-colour classifier ≤ 436. B2 b — ECC cc 0.989 to the phone window master, regions within 0.51 px; white-highlight share 0.0029 = master.
| R2-D1 | 2026-09-29T00:39Z | fal-ai/nano-banana-pro/edit | 01a0ea9a-38bf-71b3-b729-6a63383283ab | 11301 | desktop-env-master-r3.png (ship-free) + concept 01 (look) | 16:9 2K png | 2 | $0.15 | $0.30 | $0.90 | b (r2d1_11301_b.png) — a: stub wall pillars where the ships were |
| R2-S1 | 2026-09-29T00:42Z | fal-ai/nano-banana-pro/edit | 01a0ea9c-4935-7e51-97d5-cc3287529678 | 11302 | ships-sheet-master.png (both ships 2.6x on #808080) + concept 01 (look) | 16:9 2K png | 2 | $0.15 | $0.30 | $1.20 | a (r2s1_11302_a.png) — b: kept the round life-ring buoys the prompt removes |
| R2-P1 | 2026-09-29T00:52Z | fal-ai/nano-banana-pro/edit | 01a0eaa6-3cb1-7d93-9ab6-71457f31f924 | 11303 | phone-layout-master-r2.png + r2_final.png (desktop, style) | 9:16 2K png | 2 | $0.15 | $0.30 | $1.50 | b (r2p1_11303_b.png) — a: jetties left as flat pasted rectangles, hard white foam lines down both sides |

## Round 2 (after the orchestrator's REJECT of round-1 art + artotty's backlog)
Strategy: (1) regenerate the ENVIRONMENT without ships from a ship-free master built on the S9 concept plate, with concept 01 as the dominant LOOK reference; (2) redesign both big ships separately on flat grey (key, composite at 0.9x d14 size, hull bottoms y 448, short 60 px reflections); (3) all grading in code (`_s11/grade_plate.py`, $0); (4) a real phone portrait composition (`_s11/phone_master.py` -> generation).

**Running total after round 2: $1.50 of $3.00 (stop line $2.70 not reached). 3 paid calls in round 2, no retries, no 429.**

## Round 3 (artotty r2 blockers)
All fixes in code ($0): `_s11/grade_plate3.py`, `_s11/ships_r3.py`, `_s11/post_r3.py`, `_s11/phone_r3.py`. No paid call.
**Final total: $1.50 of $3.00.**

## S11b objects (raft b, play boat, chest)
$0: local Blender headless renders (8 light iterations, ~65 s each) + Python post. No paid call. **Total still $1.50 of $3.00.**

## S11b round 2
$0 (local Blender, 6 sweep passes + 2 renders, Python post). Total still $1.50 of $3.00.

## S11b round 3 — Tripo Studio (Chrome), credit cap 200 (balance before: 2650)
Inputs = the S9 concept hero objects on grey (concept/s9-art-target/_work/r2/gen/*), cropped square 1024: art/s11/objects/tripo/inputs/
(used instead of a Nano-Banana edit of the old thumbnails: they already carry the concept's rope lashing / iron bands / brass / canvas sail).

| # | time (UTC) | object | Tripo task | settings | credits shown | credits spent | running |
|---|---|---|---|---|---|---|---|
| T1 | 2026-09-29T22:1xZ | raft b | a00a20fa-593e-4175-80f4-b8b9ddb4d197 | HD Model, H3.1 Best Quality, Generate in Parts (Balanced), Trial ×1 | 60 → 0 (trial) | 0 | 0 |
| T2 | 2026-09-29T22:2xZ | chest (open, gold) | cd44f3aa-1679-4345-8e10-a23ea2f751a3 | HD Model, H3.1 Best Quality, Generate in Parts (Balanced) | 60 | 60 (balance 2650 → 2590) | 60 |
| T3 | 2026-09-29T22:3xZ | play boat | cf21a6af-cf46-4a9c-b9ee-e037f7482f6f | HD Model, H3.1 Best Quality, Generate in Parts (Balanced) | 60 | 60 (balance 2590 → 2530) | 120 |
**Tripo spent: 120 of the 200-credit cap (balance 2650 → 2530). No retries.** Results sit in the Tripo account (Assets): raft 9 parts (5 logs + ropes separate),
chest 23 parts (lid, coin heap, iron bands, brass corners separate), boat generating at hand-off.
STOPPED before getting the models out: "Export" = a browser file download and "Send To Blender" needs the DCC-Bridge plugin toggled in the
Tripo top bar (a human step per memory tripo-dcc-bridge-blender). Neither was done by the agent.
Exports (Tim approved downloads 2026-09-30): boat cf21a6af → art/s11/objects/tripo/boat_cf21a6af.glb (46.4 MB), chest cd44f3aa → chest_cd44f3aa.glb (45.8 MB),
raft a00a20fa → raft_a00a20fa.glb (45.2 MB). No credit cost shown on Export; balance stayed 2530. **Tripo total this round: 120 credits.**
The exported part models carry NO texture (glTF: 0 images, geometry + normals only) — "Generate in Parts" outputs untextured parts.
Texturing in Tripo (Texture tool, input = the same concept image, 4K, Remove Lighting ON), within the 200 cap:
| T4 | 2026-09-29T22:5xZ | play boat texture | cf21a6af (texture) | 4K, Remove Lighting | 20 | 20 (2530 → 2510) | 140 |
| T5 | 2026-09-29T22:5xZ | chest texture | cd44f3aa (texture) | 4K, Remove Lighting | 20 | 20 (2510 → 2490) | 160 |
| T6 | 2026-09-29T22:5xZ | raft texture | a00a20fa (texture) | 4K, Remove Lighting | 20 | 20 (2490 → 2470) | 180 |
**Tripo total this round: 180 of 200 credits (balance 2650 → 2470).**
| R4 | 2026-09-30 | S11b round 4: boat rig refit + anthracite sail, chest 0.975x, gold ramp, lid table re-check | Blender local + post + puppeteer (own server 5341) | $0 | 0 Tripo credits (total stays 180/200), 0 fal |
| S13-T3 | 2026-10-01 | full object set: rafts a/b/c (idle, break 8 f, return 5 f, foam), boat rig + pennant skull, boat wreck strip 5 f, pick splash / boat ripple / chest surface foam recolour, coin spray regold, lid gate re-run | Blender 5.2.1 headless (3 runs: 68 s, 219 s, ~60 s) + Python post + puppeteer (own server 5343, gate server 5345) | $0 | 0 Tripo credits (stays 180/200), 0 fal (stays $1.50/$3.00) |
**S13-T3: no paid call was made or planned. Budget left unchanged: fal $1.50 of $3.00, Tripo 20 credits of the 200 cap.**
| S13-T3 r2 | 2026-10-01 | fix round: chest surface foam re-authored at the waterline, raft idle = break f0 on the whole canvas, pick splash f1-f4 out of the hull, ripple colour, pennant skull 1.3x (boat + wreck re-render), midpoint raft set for Tim's A/B, LID_GEOM install dry-run + lid gate | Blender headless 1 run (~60 s) + Python post + puppeteer (own server 5343, gate server 5345) | $0 | 0 Tripo, 0 fal |
**After S13-T3 r2: still fal $1.50 of $3.00 spent, Tripo 180 of 200.**
| S13 extra | 2026-10-02 | cannonball shell_0.png re-rendered as a dark iron ball in the S13 rig (art/s11/objects/crop-extra/) | Blender headless 2 runs (~20 s each) + Python post | $0 | 0 Tripo, 0 fal |
