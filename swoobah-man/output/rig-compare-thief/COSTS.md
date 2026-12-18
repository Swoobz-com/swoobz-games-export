# COSTS — rig-compare-thief (cap $5.00)

Prices from `get_pricing` at 2026-09-23 ~15:44 UTC:
tripo3d/h3.1/multiview-to-3d = $0.01/credit · meshy/v7.1/multi-image-to-3d = $0.80/generation ·
fal-ai/meshy/rigging = $0.80/generation · fal-ai/meshy/rigging/multi-animation = $0.08/generation.

| # | endpoint | request_id | purpose | cost (USD) | status |
|---|----------|-----------|---------|-----------|--------|
| 0 | fal storage upload x4 | — | four keyed views (front/left/back/right 512) | 0.00 | done |
| 1 | tripo3d/h3.1/multiview-to-3d | 01a0cef0-fd0c-7cd2-92ca-5e98efacfb6b | V1 mesh from 4 views (standard/standard, no PBR, 50k faces) | est. 0.20-0.40 (credit-billed; exact count not returned by the API) | COMPLETED, no plinth in preview, visor kept in texture |
| 2 | meshy/v7.1/multi-image-to-3d | 01a0cef1-056d-77e0-83b5-acd9d8b8bff9 | V2 mesh from 4 views (30k tris, no PBR, no rig) | 0.80 | COMPLETED, no plinth in preview, visor kept in texture |
| 3 | fal-ai/meshy/rigging/multi-animation | 01a0cef6-9318-76b0-adab-25ec71fa9dd9 | V1 (Tripo GLB) auto-rig + clips [0 Idle, 30 Casual_Walk] + basic walk | 0.00 billed expected (fal bills successful requests only; list price 0.08) | FAILED 422 "Could not rig the provided model: Pose estimation failed, please provide a valid model URL. The model must be a humanoid character with clearly defined limbs in GLB format." |
| 4 | fal-ai/meshy/rigging/multi-animation | 01a0cef6-96f4-7061-940d-e517ab44fa6d | V2 (Meshy GLB) auto-rig + clips [0 Idle, 30 Casual_Walk] + basic walk | 0.00 billed expected (fal bills successful requests only; list price 0.08) | FAILED 422 "Could not rig the provided model: Pose estimation failed, please provide a valid model URL. The model must be a humanoid character with clearly defined limbs in GLB format." |

Notes: rigging was sent the RAW generator GLBs. Neither generator added a plinth (checked in the previews,
re-checked in Blender), and matte / height 2 / visor rebuild are render-stage steps that do not change
what the rigger sees, so no local pre-processing was needed while the S45 verifier held the machine.
multi-animation chosen over plain /rigging: it returns the same auto-rig PLUS the basic walk AND the
requested Idle clip, at $0.08 vs $0.80.

**Meshy auto-rig REFUSED both meshes** (same 422 on V1 and V2, within ~15 s = pose estimation, before any
rig was fitted). The thief is a legless cloaked figure; Meshy's humanoid pose estimator finds no limbs.
Per the brief this is a RESULT, not a retry: no second paid rigging call was made (plain /rigging uses the
same pose estimator and would fail the same way). V1 and V2 are hand-rigged in Blender instead.

**FINAL total: $0.80 (Meshy gen) + est. $0.20-0.40 (Tripo gen, credit-billed) + $0.00-0.16 (two refused rig calls,
worst case if fal bills a 422) = $1.00-1.36 of the $5.00 cap.** No endpoint was called twice; no re-runs.
Everything after row 4 (hand rig, renders, post, metrics, GIFs, page) was local and free.
