# BRIEF — Living environment preview in light C (user GO 2026-09-29)
Orchestrator: claude-opus-5-5. Maker: codotty (Jev 0.96). Verifier: verotty (0.81). Judge: aliveness-director (0.94). All claude-opus-5-5.
Work folder (the ONLY place you write): `output/env-motion-20260929/`. User decisions: `output/env-light-20260928/USER-DECISIONS-2026-09-29.md` (read it).

## 1 · What the user wants (one short preview)
- Base = light **C r3** (`output/env-light-20260928/build-light-compare-r3.py`, img-r3/) + **obsidian** warden. **Colours FROZEN**: the still mean of every
  frame equals C r3; no redder, darker, more saturated. No colour correction round.
- Slow motion INSIDE the lava pools. A different rhythm per pool; the whole board never pulses together.
- An occasional small spark or bubble moment.
- Calm walk routes; characters easy to read and follow.
- **The brightest lava spots already pull a lot of attention on mobile: they must NOT keep getting brighter and must NOT blink.**
  Motion lives in the broad surface and the mid-tone veins; hotspots may drift/flow slowly but their peak brightness never exceeds the C r3 still.
- The NEW thief + cyan MOVING through the light situations (dark lane → next to bright lava → busy crossing), using their approved r4 clips
  (`output/cast-s49-sheets-r4/`, sheets.json 1fba4bfc…, walk/turn/stop/idle as the engine would play them; pixels as-is + the C light pass).
- The obsidian warden on a dark lane AND next to lava; warm lava bounce = the proposed THIN RIM only (as r3); gold contour + red visor readable.
- A **reduced-motion** version.
- Environment feels alive while the thief and ghosts stay easy to follow.

## 2 · Hard rules (same as the light comparison)
1. No game-code edits (js/, html, assets/, tools, gates read-only). Record md5 of js/xlplay.js (546b89d6c02bd12c95f62058bf3257a5),
   js/boardxl.js (a22e946b…), js/boardxl-map.js (b1d51d8b…) at start AND end.
2. QUIET-BOX stop: check `output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt` and `output/env-motion-20260929/STOP` before every stage and
   inside every frame loop (video rendering is CPU-heavy) → finish the current frame, write the resume point, kill own processes, stop, report.
3. Own processes only, none left running; fixed free port if you need a server. $0 (no paid generation). Resumable stages (build/*.json,
   frames rendered in numbered chunks so a stop resumes, not restarts). 429 → stop, record, report.
4. Reuse the r3 pipeline and its masks (pools, lanes, stone bands, boulders, pellets); do not modify output/env-light-20260928/.

## 3 · The laws the motion must keep (docs/S47-ALIVE-BRIEF.md §0 + §1 + §4, read them)
- Camera never moves (static in the preview). No parallax, sway or whole-frame bob.
- Ambient motion is LOCAL: < 1.5 % viewport height per second; < 4 % of the viewport area in motion at any instant; no two pools share a phase
  (golden-ratio phases, periods ~6-9 s per pool; flow slow, < 0.3 Hz).
- Lanes stay still: ambient ΔL* ≤ 3 on lane ink; sparks/bubbles never over a lane; pellets untouched (they keep the engine's own levitation or
  stay as in the still — say which).
- No full-field luminance breathing: frame-mean luminance swing well under 6.8 % peak-to-peak (report it).
- Nothing in 0.5-3 Hz on > 4 % of the screen; nothing flashes > 3 Hz (WCAG 2.3.1).
- Sparks/bubbles = authored one-shots, not a particle system: ≤ 24 fixed sites on pool interiors ≥ 1 tile from lanes, each ≤ 400 ms,
  ≤ 6 px at board scale, pure clock function `sparkAt(site, clockMs)` with golden-ratio phases, never two within 250 ms, ≤ 3 visible at once,
  alpha additive ≤ 0.35, warm lava hue. "Occasional" = on average roughly one every 1-2 s across the board (state the number).
- Hotspot rule (user): per-pixel peak L* inside the hotspot set never exceeds the C r3 still + 1 L*; no hotspot brightness oscillation above
  0.3 Hz; no on/off.
- Every layer = a pure function of clockMs (same clock → same bytes). Reduced motion = lava + sparks render the static C r3 mean,
  byte-identical across two clocks; the CAST still moves (gameplay), with the same frames as the full version.
- Say for each effect how the engine could do it cheaply later (Canvas2D, ≤ 6 extra calls/frame) — a note, not code in js/.

## 4 · Deliverables
- Loop length ~12 s, seamless loop, 60 fps. Two framings: desktop board 1:1 (the r3 crop) and the phone follow-cam (390×844 css, as r3),
  each in FULL and REDUCED motion → 4 MP4 (H.264, yuv420p, high quality, browser-playable) + a 3× nearest crop clip of one pool + one
  character pass for inspection.
- `MOTION-PREVIEW.html` (Dutch, status box, videos side by side full vs reduced, looped/muted/autoplay, plus a stills strip of peak frames).
- `build-motion-preview.py` (+ helpers), `build/*.json`, `BUILD-LOG.md` (md5 of every output + js md5s start/end), `build/gates.json` with
  YOUR self-check numbers for every law above, each with a must-fail control (e.g. all pools in phase → board-pulse check fails; hotspot
  brightened +5 L* → hotspot check fails; a 2 Hz flicker over 6 % → vestibular check fails; spark over a lane → lane check fails).
- Report ≤ 25 lines: what moves how, the gate numbers, what you could not do, risks. No pasted contents.
