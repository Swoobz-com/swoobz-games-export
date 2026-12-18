# Zone-1 asset contract (shared by plateotty t4a and codotty t4b) — orchestrator, 2026-10-01

Worktree: C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man  (branch env-world-20261001; NOT the S45 tree)
Asset folder (worktree): assets/env-world/zone1/
Manifest: assets/env-world/zone1/manifest.json
Coordinate space: PLATE pixels of characterpacman/board-plate-XL.png (2752x1536). The engine maps plate px -> canvas via B.view (x + px*scale).

manifest.json (version 1):
{
  "version": 1,
  "zone": "zone1", "box": [1790, 56, 2440, 950],
  "cleanPatches": [ {"id": "ST3-repair", "file": "clean/ST3.png", "x": 0, "y": 0} ],   // RGBA, drawn over the plate in the BACK pass at rest: holes under cut stones filled, baked ST2 plume removed, ST3 lane smudge repaired
  "masks": [ {"id": "P03", "file": "masks/P03.png", "x": 0, "y": 0, "kind": "lava"} ],   // 8-bit alpha = lava membership (feathered edge), same plate space
  "layers": [ {"id": "S15", "file": "layers/S15.png", "x": 0, "y": 0, "pivot": [2034, 781], "kind": "stone|stem|cap|growth", "group": "S15|F-B|F-N1", "parent": null, "pass": "back|mid|front", "depthRow": 12.5, "motion": {"amp_px": 2, "tilt_deg": 6} } ],
  "vents": [ {"id": "ST2", "x": 2330, "y": 255} ],
  "events": [ {"id": "E1", "x": 2039, "y": 746, "reactsWith": ["S15"]} ]
}
Rules: PNG RGBA straight alpha, tight crop + padding >= motion amplitude; every layer file's (x,y) is its top-left in plate px; pivots in plate px; a cap's "parent" is its stem id. At rest, cleanPatches + layers composited over the plate must reproduce the plate (except the deliberately repaired ST2/ST3 areas).
Until the manifest exists the engine may use a TEMPORARY lava mask derived from the colour stencil rule in tools/map-grade.py lava_stencil (H<=45, S>=0.45, L>=0.20) — clearly marked temporary.
