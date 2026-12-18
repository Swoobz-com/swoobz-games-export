# Pellet field — options after the 2026-09-13 prototype round (orchestrator transcription of the haiku research; evidence in this folder)

## Cost
~470 pellets + ~470 levitation shadows per frame, Canvas2D drawImage, boardxl.js pellet()/pelletRise() (~536-575). At 4x CPU the field costs 9-13 ms/frame mean; with the field removed desktop-4x P95 reads 8.3-12.5 ms (verify-perf ablation). Historic: 14.6 ms avg / 29 ms P95 vs 4.3 ms marks-off (boardxl.pre-pellet-task.js:350-357).

## Tried and rejected (sonnet prototype, all restored, task-only.diff empty)
1. Per-frame pellet LAYER: pixel-identical but no gain — same 940 draws + a flush (before r1 20.8 vs full-layer 20.8 ms P95; the layer run had 17 external chrome.exe, so "no demonstrated gain", not proof of equal cost).
2. Sprite-key batching: painter order changes where back-row shadows overlap balls → 694-709 px at |Δ|1 (board-layer-pixels.log:17-20).
3. Shared atlas via 9-arg drawImage: up to 10 LSB, 1 LSB with transparent gutters, never 0 (atlas-pixel-times.log).
4. Cropped ImageBitmap tiles: pixel-exact over 24 phases but SLOWER (separate sources, upload overhead).
5. OffscreenCanvas / transferToImageBitmap: slower — cross-context sync in the flush (7.1 vs 4.4 ms board draw; P95 33-50 vs 17).
6. Static / quantized-lift layer: shadow-class churn is low (3-12 of 470 per paint) but the BALL translates continuously (pelletRise) → freezing lift classes is not equivalent; would stutter the bob.

## Remaining options (decision for Tim)
A. WebGL2 instanced pellet renderer (shadow+ball = one instanced quad each, one draw for the field), composited at the pellet stage above path lights / below cast. Expected ~0.3-1 ms at 4x (estimate, not measured). CANNOT be byte-identical to Canvas2D (filtering/blending/precision) → needs Tim's visual acceptance + a NEW s38 reference (ruling 2 "na visuele check"). Build ~1-2 days + re-verification of every pixel gate on the new reference.
B. Canvas2D combined shadow+ball sprite per lift class: 470 draws instead of 940. Pixel delta only at the shadow/ball overlap and class boundaries. Needs visual acceptance + new reference. Build ~½-1 day. Gain unverified (maybe ~40-50 % of pellet cost).
C. Canvas2D atlas with gutters, original painter order: measured ≤ 1 LSB delta. Lowest risk; P95 gain unverified. Needs the re-recorded s38 reference after visual check.
D. Measurement policy: is desktop 4x CPU throttle the right phone proxy? Phone-4x (412x915 @2.625 DPR) reads 12.5-16.7 ms = at/under the gate. Do NOT lower the gate to hide the desktop-4x fail; either calibrate against a real device or explicitly redefine the proxy.

## Recommendation
Under the strict byte law nothing tested is both faster and identical → the honest path is Tim's call: (A) approve the WebGL2 prototype + new reference (largest gain), or (C then B) accept a ≤1-LSB atlas after a visual check and re-record s38, or (D) accept the phone-4x cells as the gate of record for S45 and carry desktop-4x as a known limitation.
