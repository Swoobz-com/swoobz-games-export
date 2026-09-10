# S45 draw loop, round 2 — the byte-identity law vs the 4x desktop gate (2026-09-10, on HEAD 0d67c0d9)

Law: `?cast=s38` dump md5 must stay `3162599807729f39773c3412faac84f4` (== output/live-s41/px-HEAD.bin). Gate: FRAME P95 <= 16.7 ms
per cell (PASS* = 16.7 < P95 <= 17.5, one 60 Hz vsync + jitter). All histogram rows below are SINGLE reps (rep-to-rep noise on
cast draw is +-2 ms because warden / rope / tik episodes differ in timing). Files: candX-<cell>-r1.json/png here; the
committed after-fix-1 state is preserved in output/perf-s45-after-fix1/.

## Nothing is kept. js/xlplay.js and js/boardxl.js are byte-identical to HEAD. Both candidates change pixels; they are Tim's decision.
Re-apply either with `node tools/s45/_cand.mjs A|D1 apply` (revert with `revert`, `status` shows the state).

## C — the real per-frame counts on the play route (tools/s45/_probe-calls.mjs, s38, 659 frames; CALLS-desktop-s38.md)
- board: 1388 drawImage / frame (1 plate + 476 lane path-lights + 2 x (466 dots + 4 power) shadow+sprite), **3 save/restore**, 1 fill.
  The pellet fallback path with its save/restore never runs (sprites are warm) — the D save/restore hypothesis is refuted by count.
- cast: 13.6 drawImage, 14.7 save/restore, **7.7 clip / frame mean (max 12)** = the bounce band blits. 4.86 of 5 figures stand on a
  square with lavaBounceAt().s > 0; 1.58 bands blitted per call (the 0.45 band drops under the 0.002 alpha floor at low s). Not 16.
  Warden present 90/659 frames.
- On s38 clip() has one caller (drawLavaBounce js/xlplay.js:3986); s41 adds s41LavaRim (1875) + the blink overlay (1910).

## A — band as SOURCE SUB-RECT (no clip, no save/restore) in drawLavaBounce + s41LavaRim — REVERTED (pixel-changing)
- Law instrument: dump s38 candA md5 3162599807729f39773c3412faac84f4 == HEAD, 0 differing pixels (that frame: thief idle at spawn, ghosts hidden).
- Primitive test (tools/s45/_probe-bandeq.mjs, 200 random transforms incl. rotate/squash/flip, in Chrome): clip+full-blit vs
  sub-rect differ in 153/200 cases, ~1.1 px per case, **max |delta| 1** (one LSB). So the dump identity is a property of that
  frame, not of the primitive: in live play the seam pixels can differ by 1 LSB.
- s41 rim (rim-flip probe PNGs vs HEAD's tracked ones, 55x52 body crops): vxPos-down 0 px; vxNeg-down 38 px (1.3 %) max 6;
  vxNeg-right 35 px max 7; vxPos-right 34 px max 7; **vxNeg-left / vxPos-left 150-151 px (5.3 %) max 7** (the seam crosses the
  body under the flip). Not byte-identical on s41.
- Gain (desktop, 4x CPU): s38 our/frame 10.27/19.1 -> 9.57/16.0 ms (cast 3.77/11.5 -> 3.24/9.5), FRAME P95 33.3 -> 33.3 FAIL;
  s41 our/frame 15.3/24.2 -> 8.15/11.9 (cast 7.96/14.8 -> 0.73/1.4), FRAME P95 33.7 -> 33.7 FAIL; 1x s38 3.06/4.6 -> 3.7/5.6 PASS*.
- Gates with A applied: _qa-lavabounce RED 2/5 — but **RED on HEAD too** (LB3/LB4: thief da* +2.7 db* +3.0 vs floors +16/+26;
  the S37 floors predate S37h's alpha 0.45; lavabounce-HEAD.log / lavabounce-candA.log). A vs HEAD on the thief: db* +2.9 vs +3.0,
  727 body px both — the bounce's ink moved <= 0.1. _probe-s44 GREEN, _probe-rim-flip GREEN (rim on the lava side in all facings).

## B — skipped: a clip cannot be undone without restore, so "one save/restore per call" has no identical restructuring.

## D1 — the 476 path lights as ONE layer (boardxl.js drawBoardMarks) — REVERTED (not identical under the camera drift)
- Compositing itself IS exact: dump s38 candA+D1 md5 3162599807729f39773c3412faac84f4 == HEAD, 0 differing pixels (pinned drift).
- But CAM_DRIFT (S38c, Tim: 0.5 % over 15 s) multiplies view.scale and moves view.x/y EVERY frame (boardxl.js layout(), 258-291),
  so the lights' positions drift with the board. A layer keyed on the drifted view rebuilds every frame (no gain); a layer drawn
  through the drift is a resample (not identical by construction). The measured variant is DRIFT-LOCKED (layer built once at the
  drift-free size and blitted at 0,0): the lights would sit up to ~0.5 % x half the board (~2 px) off their lane centres at the
  drift extremes and would not breathe with the plate. Not shippable as is; the number below is what the drift ruling costs.
- Gain (desktop 4x): s38 D1 alone: board 6.06/8.5 -> 4.82/6.6, our 11.48/16.8, **FRAME P95 33.3 -> 17.1 PASS*** (>33.4: 8 frames);
  s38 A+D1: board 4.52/5.5, cast 4.01/8.0, our 8.79/13.4, FRAME P95 17.1 PASS*; s41 A+D1: board 4.3/5.3, our 10.42/13.6,
  FRAME P95 17.1 PASS* (one earlier A+D1 s41 run recorded 0 frames with no page error — discarded, re-run recorded normally).

## What this says
- The bounce is ~8 clipped blits per frame, not 16, and at 4x desktop it is worth ~0.5 ms mean / 2 ms P95 on s38 and ~7 ms mean on s41.
- The 4x desktop floor is the board: 1388 drawImages per frame because every mark is redrawn under the live camera drift. The only
  byte-identical change with a measurable gain that exists is none; both levers change pixels (A: <= 1 LSB on s38 seams, up to
  |delta| 7 on 1-5 % of the s41 rim body; D1: the lights stop drifting).
- Decisions for Tim, with numbers: (1) A on s38 (1 LSB at band seams) and/or on s41 (rim seam up to 7/255 on <= 5 % of the body);
  (2) the lights layer against the drift ruling — drift-locked lights (PASS* at 4x desktop) vs drifting lights (FAIL at 4x desktop).
- Play gate (72/72, 11 min) was NOT run: nothing is kept, the tree equals HEAD.
