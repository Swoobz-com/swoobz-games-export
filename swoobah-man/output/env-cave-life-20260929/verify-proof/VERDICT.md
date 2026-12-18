# Verotty: Stage B 5 s prototype, independent technical check (2026-09-29)
Model: claude-opus-5-5[1m] (session string). One bounded pass. No maker modules imported. Only the maker's per-frame actor mask `occ` (build/chunks) was reused, as a declared dependency.
Evidence: v1_pixels.py/.json (new PNG frames vs the approved r3 PNG frames, all 300), v2_sparks.py/.json, v3_fungi_rocks.py/.json, v4_rockctl.py/.json.
Not done: live playback, decoded-MP4 re-measurement (the emitted PNGs were used), a flash re-run (code review only), phone views.

VERDICT: FAIL. 1 confirmed MAJOR defect, 0 BLOCKER. Several of the maker's failing numbers are instrumentation errors, not defects.

## Confirmed defect
[MAJOR] The hotspot cap is broken by the new layers, and the reported +0.236 cannot see it.
- The check excludes `dilate(occ|own)`, and `own` contains every new-layer pixel (cave_checks.py, decoded-invariants loop), so the check excludes itself by construction.
- Independent result, with only the cast excluded. Hotspot set = env-motion build-r3/hot-desktop.npy, 11 855 px.
  - 154 distinct hotspot px are raised more than 0.5 L* over r3.
  - E1: up to 16 px per frame, up to +25.2 L* vs r3 (+23.3 vs the still).
  - Rock contact lip: R-c 53 px, R-b 4, R-a 3 per frame, up to +6.5 L*. The lip adds 6·sink, capped only by the 13 px neighbourhood maximum (render_rock).
  - Diffs outside the layer ROIs and outside `own`: 0 px, so no stray writes.
- Repair:
  - Move E1 so the burst ring (about 8 px) and the spark glow (about 6 px) clear the hotspot set by at least 2 px, or clip the alpha with a hotspot-distance mask.
  - Clamp the lip on hotspot px to still+1 (or skip it there).
  - Re-measure with only the cast excluded, and report rock occlusion separately as a swept footprint.

## Measurement-only gaps (the maker's instrumentation, not defects)
- Sparks: all 4 are emitted on their launch paths, and they stay visible much longer than the tracker reported.
  - Visible at dL > 3 up to a 22.7–28.0 px rise (dL > 6 up to 22.2–27.3).
  - 42 frames show 4 or more distinct peaks.
  - The tracker's 1.8–15 px is truncated: it starts beyond a 7.5 px radius and loses sparks when they merge.
  - Full glow support stays 37.4 px from walk/lanes/dots and 42.5 px from the actor mask, and is not clipped by the window.
  - Visibility on phone (~1 CSS px, per the reviewer) is a legibility call, not measured here.
- Cap lag: sine fits with the known period give fA 150 ms (model 134), fE 312 (318), fB 300 (191).
  - Root shift is 0.00 px. So the bend and lag are real, and the maker's 450 ms / 0 ms figures are cross-correlation errors.
  - Cap amplitude is only 1.6–2.8 px and stem 0.5 px, so it can read as shear. That is for the aliveness reviewer.
- Rocks: desktop motion is at most about 2.8 px peak-to-peak, so the maker's exposed-region metric (0–5 px, null r) proves nothing either way.
  - Dark-area excess vs r3 per frame: R-a at most +6 px, R-b +2, R-c ≤ −9. No large doubled silhouette.
  - A 2 px rim is below what this test can resolve. The reviewer's leads (R-a crescent at 1000 ms, R-c double rim at 2717 ms) are still open. The maker must inspect ×6 crops of those frames before stage C.
- RM: the 3 944 px are the r3 pellet schedule (clock 1000 vs 4000 ms: 5 181 cast + 3 944 pellets + 0 other). New reduced frames equal r3 reduced in all 300 frames (max diff 0). PASS.
- Flash: code review only. The ≥7 counted transitions (the first one goes uncounted) amounts to >3 flashes.
  - Whole-frame simultaneous failing px: 794 general / 136 red, against an allowance of 21 824. A whole-frame count is an upper bound for any 10° window, so the desktop estimate stands.
  - NOT verified: phone-5s.mp4 was never analysed; the fixed-crop check applies desktop px to a CSS-scaled crop (unjustified mapping, though the margin is 24×). No medical claim.
- Hashes and outside writes:
  - Game md5s match the brief.
  - All 5 manifest source hashes match (the manifest was written by the maker at setup, so this is not an independent pre-run baseline).
  - No file under swoobah-man outside this folder is newer than build/.t0-stamp. That is an mtime check only.
