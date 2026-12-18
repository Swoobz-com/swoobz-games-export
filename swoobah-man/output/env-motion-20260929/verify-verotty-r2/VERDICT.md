# VERIFY env-motion-20260929 r2 (MOTION-PREVIEW-R2) vs brief + USER-DECISIONS + S47 §1 + ORCHESTRATOR-RULINGS-M1 — round 2 (delta)
Verifier: verotty (claude-opus-5-5). Read + run only. My r1 probes re-pointed at frames-r2/, video-r2/ and build-r2/ (definitions unchanged),
plus a decoded-lane ambient measure, seam_check.py and play_check.mjs (own headless Chrome, own profile, closed; none left). Results: *.json, run_all.log.

**VERDICT: PASS — 0 BLOCKER, 0 MAJOR; both r1 majors RESOLVED; 3 MINOR remain**

| r1 finding / check | Status | My numbers (decoded = my own ffmpeg decode, tags honoured) |
|---|---|---|
| M1 keyframe pops | RESOLVED | 1 keyframe per file; decoded reduced at 249->250 / 499->500 / 719->0: 0.00 % of the canvas > 1 L*, lane max 0.77–1.54; temporal std outside the cast max 0.42 L* (r1 5.2 % > 0.5) |
| M2 untagged colour | RESOLVED | tv/bt709/bt709/bt709 on all 7 files; decoded vs PNG dE00 median: lava 0.71, lane 1.10, hotspots 1.06 (r1 BT.709 misread: 3.9) |
| m3 .pyc outside | RESOLVED | r3 .pyc gone; `find -newermt 02:38` outside the work folder: 0 files; 3 js md5s unchanged |
| m4 area window | RULED (M-R1) | 250 ms: PNG 1.02 % / MP4 2.01 % (maker); 1 s reported: 5.32 % |
| m5 colour drift | MINOR (open) | pool chroma −0.75 … −0.99 C* in every frame (never more saturated); per-pixel loop-mean \|dL\| mean 0.64, p99 5.9 L* (3 px vein warp) |
| m6 periods | RULED (M-R2) | single-wave phase speed per pool 2.7–6.7 px/s = design λ/P; max 0.79 %vh/s |
| Lanes (HARD), decoded | PASS | full − reduced on lane ink, with my TIGHT cast zone (3 px): max 2.45 L*, p99.9 0.84, 0 frames > 3; PNG 0.00. The maker's wider cast mask is honest: it is not needed to pass |
| Hotspots, decoded | PASS | peak over the still +0.44 L* (full − reduced max 0.83); > 0.3 Hz max 0.18; PNG hotspots fully still (0.00) |
| 0.5–3 Hz / pulse | PASS | decoded band 1.36 % (PNG 0.91 %); ambient mean-Y swing 0.37 %; coherence 0.425 (limit 0.5) |
| Motion survives encode | PASS | decoded vs PNG field corr 0.942, amplitude ratio 0.97, loop harmonics x1.01 |
| Cast | PASS | thief = r4 cells (engine emulator) + C pass: L* residual ≤ 0.46, hue ≤ 0.9° (p95), chroma x1.058–1.060 on 63 frames |
| Loop seam | PASS | 719->0 changes nothing outside cast/pellets/pools. The extra 6.4k px are the pellet reset (labelled, M-R3); pool change at the wrap 1428 px = normal 1436 |
| Phone 22.8 MB playback | PASS (desktop Chrome) | headless Chrome: readyState 4, 1170x2532, plays and loops in real time, 845 frames / 14 s, 7 dropped (0.8 %). Not tested on a real phone (High@5.1, 15 Mbit/s) |

MINOR (open): (1) chroma drift of about −0.9 C* (≈ 0.3 dE00) and a per-pixel time-mean bias p99 5.9 L*, which is the inherent blur of a moving 3 px vein; disclosed.
(2) Pool coherence is 0.40–0.43 against the 0.5 limit, and 4 pairs of the 20 largest pools swing in phase (corr > 0.9, ±0.47 L*). The brief says "no two pools share a phase"; the swing is below 1 L*.
(3) Speed gate instrument: block matching reads 0.45–0.6 px/s p95 because it tracks the vein texture, not the travelling brightness wave. The wave's phase speed is up to 6.7 px/s by my measure (≤ 10 px/s by design, ≤ 1.2 %vh/s), still inside 1.5 %vh/s. Report the phase speed next to it.
NEXT: aliveness judge on MOTION-PREVIEW-R2; if phone playback matters, test phone-full.mp4 on one real device.
