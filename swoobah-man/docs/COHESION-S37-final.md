# COHESION S37 — FINAL VERDICTS on output/cohesion-s37i (2026-09-07, persisted by the orchestrator)

## taste-guardian — REJECTED, NARROW (two named items; everything else APPROVED)
Zero taxonomy categories at REJECT except 3 (clip-art: THE ROPE) and 8 (mobile layout). P0 ghost house CLOSED (quilted basalt, seams,
AO, warm lip; no longer out-reads the cast). One-world question stays answered: every cast tile carries the warm value on the lava-facing
lower edge and an ember rim like the plate tiles; nobody washed. P2 CLOSED at gameplay scale (four different characters at a glance; the
thief found first). REJECT-1 THE ROPE: at 4x reads TEAPOT / watering can / chalice, dead reads bracelet / padlock — "a re-render is not a
fix: both passes shaded a COIL, and circles-in-perspective read as vessels"; brief: build the rope as a slack ARC between two visible basalt
anchors crossing the lane at an angle, braid pitch coarse enough to count 4-5 lumps at 30 px, SILHOUETTE-ONLY test at 30 px before any
shading; keep the top fade. Plaque: label or instruction, pick one (the HUD already says LIVE - WALK INTO IT). REJECT-2 mobile letterboxed
(board owns a third of the height, eight-line keycap wrap) — composition-designer + mobile-portrait-ui: board owns the upper two thirds
edge to edge, single legend row, bet+money top, thumb pad bottom. Flags: walking warden a featureless dark slab (needs one always-visible
identity mark; the caught set has the gold crown, the walking set nothing); pink vs bone closest pair at 12 px; plaque wants a visible
lower-lip thickness. DECISIONS FOR TIM: obsidian vs bronze warden (bronze is the better painting, obsidian the harder silhouette — show
both at phone scale); ghosts lit by the world vs the 3.0 WCAG floor (do not re-light the cast; if a floor is required, an outline-only
high-contrast mode). Lessons: a silhouette-at-target-size test gates any prop before shading; measure the cast at its DELIVERED pixel
height, not in the sheet — art wins are cancellable by layout.

## end-to-end-cohesion-reviewer — REVISE, NARROW (one paint pass + one gate fix + the mobile frame)
1 slab CLOSED · 2 mobile OPEN (blocking, routed) · 3 hierarchy PARTIAL: thief brightest/most saturated (L 0.650 / S 0.832) BUT hue collision
hero 27.4 deg vs ghost-white 24.3 deg (pink walked out of the band, white walked in), and the DEAD rope out-brights the hero (Lab L 72.7 vs
70.6, hue 30.6) so dead reads hotter than live — contradicts the #8c644d claim · 4 eyes PARTIAL (five facings legible, cyan U 5.9 %) ·
5 rope PARTIAL and ITS QC IS BLIND (cohesion-qc rope rows seedHit:false, masks 20x13 / 29x5 — no rope number is admissible until the mask
is fixed with a must-fail control) · 6 ghost WCAG DECISION · 7 warden visor CLOSED (legible at 1x). NEW: the one-shadow rule regressed —
ground.drop >= +0.05 passes on 5 of 11 sprites; warden-approach -0.005, warden-search +0.005, violet +0.036, taunt +0.032, rope ~0 — the
walking warden floats. Axes: 1 TIGHT desktop / DRIFT mobile · 2 light aligned (cast top-to-bottom key within ~2 L of the plate on 11
sprites), accent economy intact (pure yellow 0.075 %), lava-bounce side-gradient numbers unpublished and sign-inconsistent between warden
and cyan · 3 plaque IN_WORLD, best thing in the build · 4 mechanic on the board · 6 payoff PARTIAL: the bust is a real light event, the
cap (CAP - 5000.000x) differs from CASHED OUT by string only. Ranked: 1 dead rope to Lab L <= 55, live > dead · 2 shadow rule on the six
· 3 ghost-white off the hero's hue (true bone, hue > 60 or negative b*, or -10 L) · 4 rope QC mask + control · 5 mobile frame · 6 publish
the side-gradient with one convention · 7 cyan U sclera · 8 DECISIONS: ghost WCAG, warden L 0.39 vs 0.30, and the "cyan" ghost renders
GREEN at hue 123 deg — rename the channel or re-hue it. Keep: plaque, one-sun rig, taunt, thief visor, map grade, slab, warden visor, top fade.
