# VERIFY env-motion-20260929 r3 (MOTION-PREVIEW-R3), changed parts only — round 3 (delta)
Verifier: verotty (claude-opus-5-5). My r2 probes repointed at frames-r3/, video-r3/, build-r3/ (definitions unchanged), plus p7_pellets.py (every
eaten dot through the loop in the PNG and the DECODED full + reduced videos) and p7b_castfree.py (separates cast occlusion). Results: *.json, run_all.log.
No process left running; stop flags absent; 3 js md5s unchanged; `find -newermt 04:16` outside the work folder: 0 files.

**VERDICT: PASS — 0 BLOCKER, 0 MAJOR, 1 MINOR**

| Check | Result | My numbers (decoded = my ffmpeg decode) |
|---|---|---|
| M-R3b dots back one at a time | PASS | 52 dots, start gap min 150 ms, fade 10–90 % 167–250 ms (a 317 ms smooth fade), the same in PNG / decoded full / decoded reduced (full vs reduced dot series ≤ 1.45 L*); thief ≥ 4.45 tiles during every fade (engine emulator); labelled on the page |
| Dot wrap jumps | PASS | 2 dots jump > 10 L* at 719->0 ((42,5) 31, (42,6) 15), but both lie under the idle->start thief (p7b: every wrap jump > 10 L* is cast occlusion; 0 cast-free) |
| Fades as flash | PASS | each dot rises once per loop (no opposing pair at any cast-free dot; dots ≈ 5 px, far below the WCAG area). INFO: the refill runs up to 7 starts/s along the path, a trailing "chase" 6 s behind the thief, for the judge |
| M-R5 pool phases | PASS | 0 of the 20 largest pools correlate > 0.9 (r2: 4); coherence 0.307 |
| Decoded laws | PASS | lanes (full − reduced, 3 px cast zone) max 1.75 L*; hotspots +0.29 over the still (full − reduced max 0.78); 0.5–3 Hz 1.355 %; motion corr 0.943 |
| Encode / seam / reduced | PASS | 1 keyframe per file, bt709 tags; keyframe/wrap pops 0.00 % > 1 L*; seam 719->0 changes only cast, dot and normal pool pixels; reduced ambient temporal std max 0.225 L* |
| Colour drift (M-R5, accepted) | reported | pool chroma −0.79 … −0.96 C*, never more saturated |

MINOR (page truthfulness): the law row "Snelheid van de lichtgolf zelf … 4.2 px/s = 0.50 %" is not the worst case. My per-pool single-wave phase speed goes up to 6.7 px/s = 0.79 %vh/s (design ≤ 10). Label 4.2 as a median or show the max; the 1.5 % law passes either way.
Not re-measured: the 3.7 px bubble core. The status box claims (4.5 tiles, 150 ms, worst pair 0.98 -> 0.84, decoded ΔE00 ≤ 0.861) match my numbers.
