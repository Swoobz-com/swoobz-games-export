# VERIFY env-motion-20260929 (MOTION-PREVIEW, light C r3) vs BRIEF-MOTION-PREVIEW + USER-DECISIONS-2026-09-29 + S47-ALIVE §1 — round 1
Verifier: verotty (claude-opus-5-5). Read + run only. My own instruments: p1_png.py (PNG frames, ambient delta D = L*(full) − L*(reduced)),
p2_field.py + p2b_speed.py (spectra, area, per-pool phase-gradient speed, pool rhythm), p3_mp4.py + p3b_codec.py (MP4 decoded by my own ffmpeg
pipe vs the PNGs, keyframe pops, colour matrix), p4_cast.py (thief re-derived from the r4 sheets + engine emulator), p5_warden_phone.py
(static wardens vs r3; phone/desktop frames re-created into MY folder), p6_colour.py. Results: p*.json. No process left; stop flags absent.

**VERDICT: FAIL — 0 BLOCKER, 2 MAJOR (both in the ENCODE, not in the renderer), 4 MINOR**

| # | Check | Result | My numbers |
|---|---|---|---|
| 1 | Invariants / scope | PASS* | 3 js md5s unchanged; r3 stills md5 unchanged. *One maker write outside the work folder: `env-light-20260928/__pycache__/build-light-compare-r3.cpython-310.pyc` (29-09 01:12:27, from importing R3 before `dont_write_bytecode`) -> MINOR 3 |
| 2 | PNG-level laws (renderer) | PASS | lanes max \|dL\| 0.00; hotspot peak +0.716 L*, >0.3 Hz amp 0.083, range 1.66; frame-mean Y swing ambient 0.109 % (full incl. cast 0.204 %); 0.5–3 Hz share 0.312 %; area \|dL\|>1 in 250 ms 0.452 %; single-wave phase speed per pool 2.1–6.3 px/s = design (max 0.74 %vh/s); pool coherence 0.22, only 2 pool pairs corr > 0.9 and both swing ≤ 0.07 L*; seam 719->0 mean\|d\| 0.050 vs consecutive median 0.038 / p99 0.069 |
| 3 | Instrument repairs | HONEST | speed 500->250 ms: my phase-gradient speeds match the design per pool (e.g. P=4: 6.19–6.28 px/s vs 6.0); coherence instead of pairwise: pairwise highs are 0.07-L* signals (invisible); flash counter: sparks ≤ 6 px, so the WCAG area threshold is out of reach regardless |
| 4 | MP4 as the user sees it | FAIL | motion survives (field corr 0.907, amp ratio 0.99, loop harmonics x1.08, band share 0.20 %) BUT keyframe pops (below) and an untagged colour matrix (below) |
| 5 | Cast | PASS | thief = r4 cells chosen by the engine emulator (7.2 cells/s, distance-driven walk) + the C pass: L* residual to L+4 sin(πL/95) ≤ 0.46 (p95), hue shift ≤ 0.9° (p95), chroma x1.058–1.060 on 63 sampled frames; wardens = r3 C obsidian within 3/255; thief wrap = idle n21 at (42,6) -> engine input move_in f0 (legal); foot plant NOT pixel-verifiable at 36 px (engine rule reproduced exactly) |
| 6 | Reduced motion | PNG PASS / MP4 FAIL | PNG ambient byte-identical to the still; decoded: temporal std > 0.5 L* on 5.2 % of the canvas, keyframe pops as below |
| 7 | Phone frames re-creatable | PASS | maker code re-run into my folder: deterministic twice; vs the phone MP4 38.8–38.9 dB (a wrong frame gives 27–28 dB); desktop k0/k377 re-created byte-identical to the kept PNGs |

## Findings (ranked)
1. **MAJOR: keyframe pops in all four MP4s** (`stage_encode`: libx264 default keyint 250, crf 16). At frames 250, 500 and at the loop wrap 719->0, the decoded REDUCED video jumps > 1 L* on 5.4 % of the canvas and **11.6 % of lane pixels (lane max 4.4–5.8 L*)** in one frame. That is an ambient ΔL* > 3 on lane ink, and a full-field texture "tick" about every 4 s in a video that should be static. The pops fall on frame 0 (the loop seam), and the full video has them too. Hotspots after encoding: full minus reduced p99 +1.55, max +4.2 L*; >0.3 Hz amplitude p99 0.34 (PNG 0.08). Fix: a single GOP per loop (`-g 720 -keyint_min 720 -sc_threshold 0`, or `-x264-params keyint=720:scenecut=0`), crf ≤ 10 (or `-tune grain`). Re-measure pops, lane dL and reduced std on the decoded file.
2. **MAJOR: the colour matrix is untagged** (color_space/range/primaries/transfer = unknown). The file was encoded as BT.601 limited range. A player that assumes BT.709 for HD shows the lava at L* 47.5 -> 51.8, C* 87 -> 90, dE00 median 3.9 (p90 5.1). That breaks "colours FROZEN" in exactly the view the user judges. Fix: encode with explicit tags (`-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv` plus `scale=out_color_matrix=bt709`), then check a browser screenshot against the PNG.
3. **MINOR: a write outside the work folder** (`env-light-20260928/__pycache__/*r3*.pyc`, against hard rule 4). Fix: set `sys.dont_write_bytecode = True` before the R3 import, and let the orchestrator delete that one .pyc.
4. **MINOR: "area in motion" depends on the window.** With a 250 ms window it is 0.45 %; with a 1 s window it is 5.06 % (> 4 %). 11.1 % of the canvas has a loop range > 1 L*: the lava surface itself, which S47 C2 allows. State both windows and let the judge rule.
5. **MINOR: colours not quite frozen on average.** Pool chroma is −0.65 to −0.74 C* on every frame; per-pixel loop-mean |dL| has p99 2.5 L* (warp resampling bias). Both are small but systematic.
6. **MINOR: periods {4, 6, 12} s** (brief 6–9 s) are disclosed, needed for a 12 s seamless loop, and all < 0.3 Hz. The engine version should use 6–9 s golden-ratio periods on the free clock.
INFO: pellets stay as in the still, not eaten when the thief walks over them (allowed by the brief and stated, but not the locked game behaviour).

NEXT: re-encode (one GOP per loop, lower CRF, explicit colour tags), then re-verify only the decoded-video checks (p3/p3b).
