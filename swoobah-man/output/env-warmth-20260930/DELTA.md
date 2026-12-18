# DELTA -- rough warm living cave vs "huidige instellingen, 12s" (codotty, 2026-09-30)
Current = the frozen env-livelier stack (REVIEW-READY.json). f0000-0599 are its exact lossless frames; f0600-0719 are rendered
with the same unchanged functions, and a re-render of f0599 equals the lossless frame. Clock k*1000/60 (0..11983 ms, 720 f @ 60).
The camera, cast frames/route, pellets (progressive r3 return artefact, unchanged), encode and crop are identical in every view.
Newest authority applied: the light-C freeze is widened ONLY to a separate local warm layer (C stays the base underneath).
The old source-hotspot identity rule now protects the lava BACKGROUND and no longer clips foreground sparks.

## Conditions (one motion render per frame)
1 current  2 new glowOFF  3 new glowON = EXACTLY frame 2 + warm light (warm.board before pellets/cast; warm.cast after)
RM = r3 reduced board + STATIC warmth (no variation, no event), same cast/pellets; no sparks, no new motion.
Strength: ONE parameter `WARMTH` (scripts/warmth.py; 0 = off, 1 = this draft).

## A Warm light (scripts/warmth.py LIGHT)
- Source = the lava pools (mask `pool`) weighted by still L* (smoothstep 38..78): the hotter lava emits more.
  Falloff = 0.55 G(sigma 6) + 0.45 G(sigma 22), normalised at the 95th percentile of the 3 px ring round the pools.
- Receivers: everything that is not lava (ramp 0.5..2.5 px from the pool edge). Lava itself is never re-lit or redrawn into rock.
- Blend: multiplicative in LINEAR light, lin x (1 + g * tint), tint (1, .42, .10). Dark form shadows stay dark
  (x near-black protection, L* 3..18). Highlights are protected (L* 62..88), which keeps eyes, visor and pellet glints.
  dL* is capped at 12 on the board and 8 on the figures. Gain: board 1.5, figures 1.1.
- Figures: only the lower part of each sprite (ramp 32 %..92 % of its height) x the local lava field. Faces/visor are in the
  unlit upper third. Cyan, violet, white ghost, orange hunter and obsidian warden keep their own colours (measured in checks12 cast).
- Static part: it may touch lanes (authorised warm bounce).
- Time-varying part: slow local lava variation ±10 % of the local gain (noise drift, no global pulse), plus the event response.
  Both are x walk_free, i.e. ZERO on lanes/route/dots (+1..4 px ramp).
- Event response: warm light on R-a and the E1 bank (Gaussian sigma 15 px at the site +10 px down), amp 0.9. It rises in 70 ms at
  the burst and decays with tau 380 ms (about 1 s visible).

## B Near the route (the fixed crop and full board; the camera and route are unchanged)
- fB (the mushroom group at the right end of the top route, beside P1): amp 2.8 -> 4.5, lag 0.4 -> 0.8. The caps are rigid pieces
  with 170 ms follow-through and rotation (the livelier fE renderer). The hole is rebuilt at radius ceil(5.5)+2 so nothing clips.
- R-a (floating stone at E1, beside the route): the existing livelier heavy nudge, now fired by EACH burst.
- P1 steam: unchanged from livelier (restored original amount + puffs = the minimum reference).
- fE / R-c: unchanged livelier motion (kept, not rebuilt).

## C Cause -> reaction (2 events, same verified source/trajectories, rest between)
- Event 1: t0 1500 ms. Dome swells 900 ms, tension 150 ms, burst 2550 ms. 4 sparks launch at 2550/2610/2670/2730 ms and rise
  37-51 px, slowing, over 1.55-1.9 s. The R-a nudge (+6 deg, 450 ms attack) and the warm stone response are on the burst;
  rest from about 4.7 s.
- Event 2: t0 7800 ms, burst 8850 ms, sparks until about 10.9 s, then rest. There are no other events.

## D Spark fix (draw order)
Eruption SURFACE (dome/rim/burst ring/crater) -> Cave3 background hotspot guard (sparks are NOT in it) -> FOREGROUND sparks.
The foreground sparks use the same core/glow/L_cap/chroma/hue as before, and are occluded only by the solid moved R-a body.
They get a thin dark edge (-9 L*, r 2.4 px) only where the lava behind is as bright as the core, so the silhouette survives on the
hot streak. There are no extra sparks and no lava brightening.

## E Phone crop
FIXED desktop px (1000, 0)-(1368, 458) -> 394 x 490 CSS px (x 1.0719, Lanczos). The P1 steam window starts at y 8, so the whole
plume incl. its top fits; fB, both E1 events + arcs, R-a and the shown right route are included. fE/R-c are outside -> full board.
This is not a device capture.

## Unchanged
fA, R-b, P1 parameters, r3 ambient lava/sparks, cast/pellets, game code/assets/map.
