# Cave-life checkpoint — 2026-09-29

## Status: PARTIAL; user approved validation-only continuation

UPDATE: user answered **ja** to ONLY a composed five-second validation render and independent checks, without new effects or adjustments. `VALIDATION-ONLY.md` is the current authorized scope. Existing codotty resumed on opus (Jev p.97/conf.95, `jev-validation-response.json`) and delivered `validation-5s/`. Both independent reviews are COMPLETE. **Read `VALIDATION-OUTCOME.md` first: STOPPED, NOT A PASS.** Visual allows showing a review candidate but steam is visibly reduced/not delivered; technical flags inherited absolute hotspot-cap failure and two unverified plant pieces, with conditional flash results. No automatic further repairs. Candidate isolated-r3 remains frozen. No new repair cycle or24s render authorized by this yes. Earlier stop below refers to repair attempts, not this explicitly approved validation step.
User requested a composed20–30s cave extension: rooted fungi/plants, detached floating rocks, 3–6-spark bubble eruptions and1–2 localized transparent steam plumes, with lightC/cast/map/mechanics unchanged, current comparison, phone crop and RM. Latest user permits Astra and Jev task-specific model choice. This is NOT an environment acceptance or integration GO.

- Direction completed (motion-director, runtime-reported Opus5.5).
- StageB r1 five-second composite built and independently rejected.
- StageB r2 five-second repair incomplete at90min checkpoint.
- Final allowed maker correction only small ROIs: `isolated-r3/`, completed and stopped. NO composed video with these latest fixes, NO24s render. Three-attempt bound reached; no automatic fourth repair.
- Latest independent reviews apply to r2, NOT isolated-r3. `triage-r2-visual/TRIAGE.md` accepts rocks and eruption; requests rigid orb and upward-travelling wisps. `triage-r2-tech/TRIAGE.md` diagnoses per-stem anchor bug and post-rounding hotspot/color issues.

## Latest candidate evidence, not independent PASS
Read `isolated-r3/RESULT.md` (scope and missing checks). Script patches r2 namespace in memory only. Saved21 masks/plates+manifest now exist.
- Roots: maker measured0px at fA/fB/fE per-stem anchors over60 samples/full cycle. fE RGB16 changes from orb overlap, not translation per maker. Emitted tip lag still unmeasured in candidate.
- fE orbs: source beaked shapes rendered as rigid RGBA pieces. Orchestrator viewed source/r2/candidate extremes-x4; improvement appears plausible, outline metric still weak. Not independently accepted.
- P1: three wisps, maker tracks5.0–6.4px/s upward and top movement3.34px/0.5s. Orchestrator viewed500ms strip: wisps differ, but static strips do not prove visibility at game scale/playback. Low contrast is an open artistic concern.
- Hotspots: maker sampled7 full PNG composites; static hotspot pixels outside cast/physical rock class match exact same-clock r3 byte-for-byte. Old control fails. Rock swept-footprint class reported separately; lit ring still activates a guard on4–26px/frame. Frames43/172 ring appearance not independently reviewed. No composed encoded-video proof.

## Files to see
- `isolated-r3/evidence/fA-fE-roots-orb-6s-1x-and-x3.mp4`
- `isolated-r3/evidence/P1-wisps-6s-1x-and-x3.mp4`
- `isolated-r3/evidence/fE-source-r2-candidate-extremes-{1x,x4}.png`
- `isolated-r3/evidence/P1-wisps-vs-r2-500ms-{1x,x4}.png`
- `isolated-r3/evidence/{roots,orb,wisps,hotspot}.json`
- `isolated-r3/asset-manifest.json`, `masks/`, `plates/`
- Earlier full five-second candidates: `proof/` and `proof-r2/`; neither includes isolated-r3 changes. Do not open one and call it latest.

## Evidence distinctions that must survive handoff
- Headline+5.633L* over still is the approved baseline itself (f295561,316), not new glow. +6.157 over r3 at f1721141,419 was uncovering previously dark rock. Report absolute baseline, added output and physical occlusion separately. Do not silently loosen source+1 because baseline was already over.
- R-c parallel dark arcs occur in prior approved lava warp too. Do not blame new layers or claim repaired without fixing baseline.
- First spark/lag diagnostics were wrong: independent r1 found23–28px rise and real tip delay. Later improvements are legibility/shape, not evidence that those motions were absent.
- No reviewer watched live playback yet; dense decoded crops/PNGs are not playback. Some technical checks only used emitted PNGs. No real-phone hardware test.

## Still missing
Composed candidate video; decoded hotspot/lane/color preservation and general+red flash checks across desktop, phone and fixed crop with documented scale; independent visual review of actual1x steam/orb; final24s composition; second plume/event site and optional edge bubble; complete end-to-end freeze. No automatic repeated color/art/threshold tuning.

## Recommended next decision
Seek continuation decision after bounded attempts: freeze candidate code and make ONLY a composed five-second validation render with independent decoded-video + actual-playback review (not another feature/repair round). If that passes, render requested24s version with remaining staged elements. If it fails, report exact remaining issue and obtain revised scope/approach rather than automatically repeat broad maker loops.

## Invariants and pause
Orchestrator checked full md5 again after isolated result:
- js/xlplay.js546b89d6c02bd12c95f62058bf3257a5
- js/boardxl.jsa22e946b82a50fdab16510217fd0b4f9
- js/boardxl-map.jsb1d51d8b7d3be695056cda058806c7c5
No game integration, no commits, no paid generation in this work. No pc-rustig message received. On that message stop environment rendering before checking quietness. Preserve other sessions' processes.

Resume code (after continuation decision): set PYTHONDONTWRITEBYTECODE=1 before import; from this work folder `python isolated-r3/build-isolated-r3.py assets roots orb wisps hotspot clips` regenerates isolated evidence only, NOT a composed24s render. Do not rerun complete stages blindly.
