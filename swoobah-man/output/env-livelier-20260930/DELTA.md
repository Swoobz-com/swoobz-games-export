# DELTA -- one livelier variant vs the frozen isolated-r3 candidate (codotty, 2026-09-30)
Baseline = isolated-r3 install3() unchanged (hash d2c944478216a6aa6f1c5911837c557e), same clock 0..9983 ms (600 f @ 60 fps).
Variant = the same stack + `scripts/livelier.py install_livelier()` patches, in memory only. Nothing else differs: same
r3 ambient/sparks board, cast frames, pellets, camera/crop, encode. Values below are the plan; the final numbers are in manifest.json.

## 1 Plants: fE only (fA, fB unchanged)
- Probe: fE = 14 stems; the large orbs are rigid pieces q2 (top, s .74, pp 3.49 px), q1 (s .50, pp 1.59), q3 (s .22, pp 0.32), all on stem 12.
- Stem 12 (orb column) amp 3.2 -> 5.6 (x1.75). Top orb q2 translation target about 6 px pp. Other fE stems amp x1.3 (3.2 -> 4.16).
- Stem 12 lag 0.5 -> 0.9 rad over s, giving an S-bend along the column. Rigid pieces also read their attachment displacement at
  t - delay, with delay = 110 ms x clip(px/400, .3, 1.2). The top orb then follows about 300-400 ms after the stem part under it.
- Waveform: sin(th) + 0.22 sin(2th - 0.6), normalised. Push is faster than recovery, so it is not metronomic.
- Rigid pieces get a ROTATION as well as the translation: angle = 0.9 x 2 dx_attach / r (r = height of the pivot above the group
  root y 660), capped at 8 deg. The pivot is the bottom centre of the piece. Inside a cap or orb: rigid rotate + translate only.
  Bending happens on the stems only.
- Anchors (per-stem saved anchor px) stay s = 0 and pieces exclude them. Roots are unchanged.
- The hole is rebuilt with radius ceil(6.6)+2 = 9 px so the larger swing is never clipped. The plate is the same telea plate of
  `inp`: the swept exposure is the fixed source silhouette, which is already inpainted.

## 2 Stones: R-c (large, lower-left) + R-a (fixed-crop/phone-visible, beside E1); R-b unchanged
- R-c: two-sided heavy tilt over a 12 s double cycle. Tilt +4.5 deg, eased (smootherstep), 0.34 of a 6 s half-cycle to peak,
  hold 0.10, slower return 0.43, rest. The next half-cycle tilts -2.8 deg. Sink dy = 1.8 px x |f|, so it settles as it tips,
  never bobs up. Pivot = centroid. The contact lip (existing, capped at still max) brightens only while sinking.
- R-c plate ring RING_PX 4 -> 5.5 so the swept rim (max about 4 px) stays inside the owned hole. The dark outline and lit ring
  ride with the rock; no source outline is left behind.
- R-a: the existing ambient pose, plus a heavy nudge caused by the E1 burst (t = 2550 ms). +5.5 deg and 1.2 px sink.
  Ease-out attack 450 ms, 150 ms hold, 2400 ms ease-in-out recovery. The total is capped at 7 deg. The E1 bubble/burst is the one
  edge event; there is no extra bubble.

## 3 Sparks: E1, same single event t0 1500 ms, same 4 cores, same sigma/glow/L_cap/chroma/hue ramp
- Old: drag-only straight rays, v0 57-74, k 2.3, life 1.1-1.4 s -> about 20-28 px rise.
- New: drag + gravity ballistic arcs (k 1.5 /s, g 45 px/s^2). Angles [-24, -8, 10, 25] deg, v0 [100, 116, 106, 92] px/s,
  life [1650, 1900, 1750, 1550] ms, hold 0.55 then (1-w)^2 fade.
- Planned apexes 33 / 45 / 40 / 29 px at 0.9-1.1 s, widths -25..+23 px, then a slow fall of 5-11 px while fading.
- The eruption window is derived from the projected path + core/glow footprint + ring (no truncation).
- Site: re-searched with the NEW paths against walk/lanes/dots >= 3 px, actor union (all 720 cast frames) >= 6 px, non-pool incl.
  boulders >= 1 px, hotspot margin maximised. It stays the r2 site (1149, 411) if that clears; otherwise the nearest clearing
  site in the fixed crop. If nothing clears, the feasible travel is reported and not silently cut.

## 4 Steam P1: animated ORIGINAL bake (quantity >= original) + rising puffs
- Column = the original bake alpha/unmixed colour (A.al, A.Fp), over the original wall plate W, warped laterally by an upward
  travelling curl wave. Amplitude 3.2 px x smoothstep(6, 44, h), wavelength 46 px, 4.6 s (about 10 px/s up), plus a 9 s lean sway
  of 1 px. It is density-modulated 0.86-1.0 by source noise advected upward at 9 px/s (h > 8 only).
- Puffs: every 1.3 s from h 30 on the bake centre-line. They rise at 9 px/s with slight deceleration, follow the curl, grow
  (sigma 4.5 -> about 12 px) and thin out (a0 0.5). Life 6.5 s, reaching y about 20; each puff's texture rides with it. The colour
  is the bake's own tint (mean of median S and 80th-percentile S2).
- The site window grows upward/right to (1286, 8, 1364, 150), rebuilt from the same source: bake, plate, hole and fB are
  identical (checked). The steam is composited over the plate inside the hole and over the LIVE board outside it.
- Target: P1-box mean luma and alpha area >= the static bake in every frame at 1x (the baseline's reduced frame is the reference),
  and a visible upward-travelling S-curl plus top detachment within 1 s.
- There is no P2/E2, no baked plume plus duplicate, and no full-field fog.

## Unchanged
fA, fB, R-b, r3 ambient lava and r3 sparks, the hotspot identity/physical guard (Cave3.apply), the cast, the pellets (including the
progressive return artefact), the camera, and the reduced-motion path (r3 reduced board: no new layers, the baked plume visible).

## AS BUILT (differences from the plan above; the final values are in manifest.json params_changed)
- Sparks: the planned family A did not fit any pool site (probe1/probe2). Built with family B instead: angles [-16, -5, 7, 17],
  v0 [112, 126, 118, 104]. Apex 41/51/46/37 px, lateral -19..+18 px. Site (1142, 403) = 10.6 px from r2, same pool.
  Window (1115, 342)-(1169, 416) is derived from the path.
- R-c after the first 1x look: +6.0 / -3.5 deg, sink 2.0 px, plate ring 6.0 px. R-a nudge: 6.0 deg, sink 1.4 px, cap 8 deg.
  This was the only adjustment; there was no sweep.
- fE, steam: as planned (fE top orb 5.56 px translation pp, 8.39 px top-edge pp, 4.0 deg, +400 ms follow).
