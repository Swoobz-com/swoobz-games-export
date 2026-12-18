# VERIFY env-light-20260928 r3 (C only) — round 3 (delta)
Verifier: verotty (claude-opus-5-5). Read + run only. Instrument: my r1/r2 probe with UNCHANGED definitions, pointed at img-r3
(`probe_verotty_r3.py` -> `probe-results-r3.json`), plus my own unclipped Lab->sRGB gamut solver (`gamut_check.py` -> `gamut-check.json`).
Strips: `edge-lava-now-C-3x-r3.png` (now / C), `wardenlava-obsidian-now-B-C-4x.png`. No server/browser; nothing left running; stop flags absent.

**VERDICT: PASS — 0 BLOCKER, 0 MAJOR; 3 INFO for the art director**

| Check | Result | My numbers |
|---|---|---|
| Invariants / scope | PASS | 3 js md5s unchanged; `find -newermt 16:58` outside the work folder: 0 files; r2 output md5s all still match BUILD-LOG-R2 |
| now/A/B = r2 | PASS | 108/144 img-r3 files byte-identical to img-r2; the 36 that differ are all `*-C-*` |
| Positions / pellets | PASS | cast-core IoU vs now 0.9999–1.0; figures.json + masks identical to r2; 476/476 pellets unmoved, C local WCAG median 5.76, min 2.93 |
| Lava gates (my r1 definitions) | PASS | stone 1–3 px lava-like 0.1 % (= now), 4–7 px 0.4 % (= now); lava overlap vs now 0.974; crack corr 0.955; HF sd 1.29 (now 1.26); maker 0.973 / 0.953 reproduced |
| Gamut-bug claim | CONFIRMED | skimage lab2rgb returns the out-of-gamut Lab(72,40,90) clipped per channel as (1.0, 0.563, 0.0), which reads back at L* 70.2. Warm pixels with a clipped channel: r2 C 47 % -> r3 C 36 % (now 22 %) |
| "C* 95 / hue 60–65 unreachable" | PARTLY TRUE | My sRGB limits: hue 62 = 76.3 at L* 60, 58.4 at 75, 42.8 at 80 (maker 76/58/43, exact). Broad lava: max C* 93.6 at hue 38 / L* 47.7, so 95 is unreachable there, but 96.2 at hue 40 (measured median hue 40.1). Hue 60–65 itself is reachable; only its chroma above about L* 75 is not. Measured broad C* 89.9 sits 4–6 below the limit |
| Cast in C = pure light pass | PASS | vs r4 source in now: hue shift median ≤ 0.6°, chroma ×1.06, L corr 0.999. r2 C -> r3 C cast: mean 0.56/255, p99 12, max 63 (bright saturated pixels only, from the gamut fix). Exposure (mine): L*>80 growth ≤ 2.9 pts, spread ≥ 0.933 of now -> passes the ≤ 5 / ≥ 0.90 gate |
| Contrast (median, my ring 3–9) | PASS | within 6 % of the maker for all 11 C figures (largest: violet 2.30 vs 2.44); obsidian dark lane 1.09, obsidian at lava 1.03 (flagged red) |
| Brown check | PASS | C: 9 % brown, broad median L* 46.6 against the 45 gate, C* 89.6; option ii still fails (97 %) |
| Pink–white dE00 | CONSISTENT | maker 14.1 (high-chroma def); mine 15.9 (full-body median); both well separated |

INFO (not blocking): (1) C's broad lava is now darker and redder than now: median L* 54.8 -> 48.8, C* 95.8 -> 89.8, hue 42.1 -> 40.9. It passes
the brown gate by 1.6 L*. That is the direction the brief warns about for B, so the art director should judge it at 1:1. (2) The obsidian
lava warden in C carries the PROPOSED thin-rim bounce, but now/A/B carry the engine rule. That one figure is therefore not a pure light comparison;
it is labelled on the page as a proposal. (3) The "C* 95 unreachable" wording is exact only at hue ≤ 38.5; at the measured hue 40, about 96 is reachable.
NEXT: art director judges r3 C at 1:1 with INFO 1 in mind.
