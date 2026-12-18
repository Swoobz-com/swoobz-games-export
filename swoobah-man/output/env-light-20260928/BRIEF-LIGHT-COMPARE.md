# BRIEF — Environment light comparison A / B / C (user GO 2026-09-28)
Orchestrator: claude-opus-5-5. Maker: codotty (claude-opus-5-5, Jev 0.61). Verifier: verotty. Judge: game-art-director.
Work folder (the ONLY place you write): `output/env-light-20260928/`.

## 1 · The user's words (Dutch, verbatim essence)
- Start with the light comparison. Keep the approved character animations as they are. Use the newest approved
  thief + cyan as the source (= `output/cast-s49-sheets-r4/`, sheets.json md5 1fba4bfc9bf4ac25c3cb3fe1158f9455).
- Three comparable STILL variants:
  - **A.** Darker lane, better-lit characters. Keep their saturated colours and form shadows. NO white, overexposed bodies.
  - **B.** Lighter lane, calmer lava. The lava must still read clearly HOT and lively. The old option ii went too dark and BROWN — that is the failure to avoid.
  - **C.** Balanced — THE USER'S PREFERRED DIRECTION. Saturated orange lava, with CONCENTRATED bright spots and CALMER large surfaces. Clear walk route. Characters get enough contrast against their IMMEDIATE background. Background walls (the cave outside the board) draw less attention than the playfield.
- For all variants: same camera, character positions, scale and poses. Show the FULL board AND crops at game size.
  Show characters on a dark lane, next to bright lava, and on busy crossings. Compare the warden in BRONZE and OBSIDIAN
  under the same lighting. Readability and appeal are judged together; contrast numbers SUPPORT the choice, they do not decide alone.
  Keep map layout, walk routes, dots and mechanics.
- Goal: a colourful, playful, clear PARTY GAME. The board may be spectacular while you can follow the player and ghosts instantly.

## 2 · Hard rules
1. **No game-code edits.** `js/`, `index.html`, `boardxl.html`, `assets/`, tools, gates: read-only. S45 measures `js/xlplay.js`
   (uncommitted, md5 **546b89d6c02bd12c95f62058bf3257a5**); `js/boardxl.js` a22e946b…, `js/boardxl-map.js` b1d51d8b…. Record all three
   md5s at start AND end in BUILD-LOG.md; they must be unchanged. Capture helpers you need go in the work folder.
2. **QUIET-BOX stop.** Before every stage and inside any render loop: if `output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt`
   OR `output/env-light-20260928/STOP` exists → finish the current file, write the resume point to BUILD-LOG.md, kill your own
   processes, stop and report.
3. **Server/browser hygiene.** Start your own static server on a fixed `--strictPort`-style port you check is free first; kill ONLY
   your own PIDs in a finally; leave no node/chrome running. Never touch other sessions' processes.
4. **$0.** No fal / Higgsfield / any paid generation. Existing assets only.
5. **Resumable.** One `build/<stage>.json` per finished stage + incremental BUILD-LOG.md, so a 429 does not lose work. On 429/quota: stop, record, report.
6. Cast art from r4 is used as-is (its pixels are the approved animation). Lighting on the cast = a separate, documented light pass
   on top of the approved pixels, never a repaint.

## 3 · Method (you may improve it; say why)
Prior art: `output/for-tim-20260915/b0/build-b0.py` (OLD s41 cast, GrabCut masks on a screenshot, route mask from
`js/boardxl-map.js` route_rows + plate homography). Improve on it by working in LAYERS so grading the mat never touches cast pixels:
1. **Board layer:** capture the real board (desktop camera, 1600×1000 viewport, the canvas crop, pinned clock as in the old B0) WITHOUT
   actors if the engine allows it read-only (query flag, dev hook, or drawing the plate + pellets yourself exactly as the engine does);
   otherwise say how you removed them. Pellets must be in their game positions and look.
2. **Cast layer:** thief + cyan from r4 sheets (scale per sheets.json: 1 tile = 27.5 board px; thief 55 board px tall). Violet, pink,
   white ghosts and the warden from the engine's current sheet assets at engine scale. Pick ONE fixed frame per figure (thief: a
   readable idle or walk frame; cyan: idle; others: idle/walk) and keep it identical in every variant. Engine-accurate ground shadow.
3. **Warden colour:** bronze = shipped `S37_WARDEN_BASE #503f50, w_dark 1.00`; obsidian = `#2A2230, w_dark 0.05` (docs/PALETTE.md:309-314;
   prior picture `output/cast-s38/warden-obsidian-vs-bronze.png`). Reproduce the engine's tint read-only (js/xlplay.js ~950-1040).
4. **Placement (fixed, documented in build/placement.json):** at least one figure each (a) on a dark lane stretch away from lava,
   (b) right next to bright lava, (c) on a busy crossing (junction with dots, 2-3 figures close). Thief + cyan appear in more than one
   context. Warden bronze and obsidian are shown in the SAME spot under the same variant light.
5. **Masks:** lane (route_rows), lava (hue/sat), non-walkable mass, outer cave wall (outside the board quad), pellets, cast. Save mask debug PNGs.
6. **Variants:** `now` (current grade + new cast, the reference), `A`, `B`, `C`, each × warden {bronze, obsidian}.
7. **Game-size crops:** desktop 1:1 crops of each context + a phone-portrait view (the engine's mobile follow-camera framing, e.g.
   390×844 viewport, read the framing from js/ read-only) at 1:1, plus 3× nearest-neighbour zooms for inspection.

## 4 · Measurements (build/measurements.json + a table in the page)
Per variant: 7-rung ladder (0.015 × 1.95^i, as the old B0) with rung for lane / big lava / lava hotspots / mass / wall / each figure;
per figure per context: contrast vs its IMMEDIATE surround (ring ~6-12 board px outside the silhouette): WCAG ratio, |ΔL*|, ΔE00;
ghost min ΔE00 between ghosts; cast body clipping % (L* > 92, excluding eyes/teeth/visor highlights — define the exclusion);
cast chroma retention vs `now`; body form-shadow spread (p10-p90 L*) vs `now`; lava: median chroma, hue, big-surface L vs hotspot L
(hotspot = top 10-15 %), a BROWN check (define it: e.g. hue + chroma + L* window that the old option ii fails); dot-vs-lane contrast;
wall-vs-playfield mean L and chroma. **Must-fail controls:** the old option ii lava must FAIL your brown check; a deliberately
blown-out cast must FAIL the clipping check. Report numbers plainly; do not tune a variant to a number at the cost of the look.

## 5 · Deliverables (in the work folder)
- `LIGHT-COMPARE.html` — Dutch labels, a status box at the top, the four variants side by side (full board), context crops at 1:1
  and 3×, phone crop, the warden bronze/obsidian strip per variant, the measurement table in plain words. Self-contained (relative image paths).
- PNGs, `build-light-compare.py` (+ any capture .mjs), `build/*.json`, mask debug PNGs, `BUILD-LOG.md` with md5 of every output
  and the three js md5s before/after.
- Your report back: ≤ 30 lines — what you built, the method choices, the numbers table, what you could NOT do, open risks.
  No pasted file contents.
