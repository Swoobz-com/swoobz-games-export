# Orchestrator rulings — motion preview round 1 → 2 (2026-09-29)
M-R1 "Area in motion" (S47 §1.2, "< 4 % of the viewport area at any instant") is measured over a 250 ms window (≈ instant). The 1 s window number
     is REPORTED next to it, not gated. Reason: the user explicitly asked for slow motion INSIDE the pools (S47 C2 lets the lava surface move);
     the vestibular protection is carried by §1.5 (no 0.5-3 Hz on > 4 % of the screen, HARD) and §1.3 (lanes still, HARD).
M-R2 Wave periods 4/6/12 s accepted for the 12 s preview loop (all < 0.3 Hz); the in-game version uses 6-9 s golden-ratio periods.
M-R3 Pellets: the LOCKED engine behaviour is "dots vanish when the thief passes". The preview shows that; the reset at the loop wrap is a preview
     artefact and is labelled as such on the page.
M-R4 The MP4 is what the user judges: every gate is re-run on the DECODED video too, not only on the PNG frames.
M-R3b (supersedes the reset part of M-R3, after judge r2): the all-at-once pellet reset at the wrap looks like a bug. Eaten dots come back ONE AT A
     TIME with a >= 300 ms fade, staggered over the part of the loop where the thief is far away (>= 3 tiles), never two starting within 150 ms.
     Labelled on the page as a preview artefact (in the game eaten dots stay gone). Same in the reduced version.
M-R5 Pool phases: pairs of large pools that swing in step get their phases re-spread (golden ratio) so no two of the 20 largest pools share a phase;
     periods stay as M-R2. Colour drift (-0.9 C*, never more saturated) is accepted and reported.
