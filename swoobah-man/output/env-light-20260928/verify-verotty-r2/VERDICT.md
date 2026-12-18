# VERIFY env-light-20260928 r2 (LIGHT-COMPARE-R2) vs BRIEF + verotty r1 findings — round 2 (delta)
Verifier: verotty (claude-opus-5-5). Read + run only. Instrument = my r1 `probe_verotty.py` with the r1 definitions UNCHANGED, repointed at
img-r2 plus the new lava warden spot (28,23) -> `probe_verotty_r2.py`, `probe-results-r2.json`; strips `edge-lava-now-C-B-3x-r2.png`
(rows now/C/B), `crossing-now-C-3x-r2.png` (now | C). No server/browser started; nothing left running; stop flags absent start and end.

**VERDICT: PASS — 0 BLOCKER, 0 MAJOR, 0 open r1 findings; 3 INFO**

| r1 finding | Status | Evidence (mine) |
|---|---|---|
| B1 lava bleeds onto stone | RESOLVED | MY ORIGINAL band (veins inside pools included): lava-like 1-3 px now 0.1 / A 0.0 / B 0.2 / C 0.1 % (r1: 50.5 / 55.4); 4-7 px 0.4 / 0.3 / 0.4 / 0.4 % (r1: 33). Lava area vs now IoU A 0.980 / B 0.993 / C 0.989 (r1 0.73 / 0.70); grown outside now 594 / 767 px (r1 ~51k). Maker's band change (pool interior excluded) is HONEST: only 8.3 % of my r1 band lay inside a filled pool, and r1-C outside the pools was still 53.7 % lava-like — the r1 fail was not a vein artefact, and the fix passes on both definitions |
| M2 crack art replaced | RESOLVED | band-pass structure corr vs now B 0.954 / C 0.953 (r1 C 0.52); HF sd C 1.32 vs now 1.26 (r1 0.94); hot blobs L*>80 C 21 = 0.04 % of lava (r1 62 / 6.3 %), yellow 0.4 % (r1 8.0); visual: veins intact |
| M3 obsidian contrast overstated | RESOLVED | my ring 3-9 median vs maker's median(3-9): all 11 figures x 4 variants within 5 % (max -4.4 %, A obsidian 1.37 vs 1.43). Lava spot (28,23): bronze now 1.29 / A 2.54 / B 1.05 / C 1.52; obsidian 1.10 / 1.75 / 1.48 / 1.06 — page flags < 2:1 red and says why |
| m4 clip gate tautological | RESOLVED | new gate can fail: all 6 r1-curve controls + 2 blown controls fail; variant A itself fails it (cyan +8.7 pts, pink/white spread 88 / 82 %), shown red on the page. Curve L+a sin(pi L/95) is monotone (a<=9 -> slope >= 0.70); my L*>80 growth C <= 2.4 pts, form spread C >= 92 % of now |
| m5 brown check toothless | RESOLVED | first definition on painted mask: now passes (medL 52.2, mine 52.3), option ii fails (94-97 % brown, L* 16.5). Maker probe fails from L x0.85 + C x0.925 (medL 44.4); knife-edge — see INFO 1 |
| m6 "%%" in page | RESOLVED | 0 occurrences in LIGHT-COMPARE-R2.html |

Regressions: 3 js md5s unchanged (546b89d6… / a22e946b… / b1d51d8b…); no file modified since 16:26 outside the work folder (find, node_modules excluded);
tools/shot-html.mjs edit is inside the work folder (opt-in HTML_NAME, default = r1 page). Rects r1 == r2 (desktop + phone), my engine-formula rects
9/9 equal incl. (28,23) [753,560,86,86]; crop boxes kept; r2 `now` full/board and phone board byte-identical to r1 (max 0/255 outside the new warden);
476/476 pellets unmoved, min local WCAG 1.99 (B), none < 1.5; r4 thief/cyan in now = my own cut (mean 0.30/255), B vs now cast core <= 1/255.

INFO (no action required for PASS): (1) brown probe: L x0.85 WITHOUT chroma loss still passes on my mask (medL 45.2), so the gate trips at
~15 % darkening only together with chroma loss — adequate, knife-edge. (2) Rim stone <= 7 px is kept at `now`, so the grade ramps in over
5-9 px: C rim ends +2.8 L*/+4.7 C* vs the graded lane, B rim -5 L* vs the lifted lane — not visible as a seam in my 3x strips; art director's
call. (3) BUILD-LOG.md (r1) output md5 for tools/shot-html.mjs is now stale (edit disclosed in BUILD-LOG-R2.md).

NEXT: hand C to the art director for the look; the obsidian warden at ~1.1:1 in C is a design decision, not a build defect.
