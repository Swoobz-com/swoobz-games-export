# S38 · the white-ghost pigment probe matrix (2026-09-08)

Nineteen probe renders, one frame per facing each, measured on the DRAWN sprite
(`output/cast-s38/measure.py`, which is `output/s37/drawn.py`'s instrument with the white ghost read
from the probe tag and cyan / violet / pink / the thief read from the SHIPPED sheets — they are not
changing, and their sheets are the truth the new white has to clear dE00 20 against).

**Calibration first.** Probe `cal` re-renders the SHIPPED pigment `#c4a14a/#4d5f96/#ffb44e` and
reproduces `assets/ghost-white` exactly: drawn `#b49d91` L 0.633 S 0.321 hue 21.6 at 12 px and
`#b39c8f` L 0.626 S 0.387 hue 22.4 at 40 px, sclera D 12.2 / U 7.3 / L 12.8 / R 10.8 — identical to
the sheet on every figure. The probe IS the sheet.

| probe | mid / dark / hem | drawn 40 px | L | hue | dE cyan | dE violet | dE pink | verdict |
|---|---|---|---|---|---|---|---|---|
| cal | `#c4a14a`/`#4d5f96`/`#ffb44e` | `#b39c8f` | 0.626 | 22.4 | 28.42 | 31.14 | 23.59 | shipped, the baseline |
| a | `#aba85c`/`#4d5f96`/`#e8d878` | `#a99d91` | 0.614 | 28.2 | 23.00 | 31.53 | 26.04 | passes, hue moves TOWARD the hero |
| b | `#96a856`/… | `#a19c8e` | 0.594 | 38.5 | **18.25** | 33.74 | 29.29 | FAIL cyan; lands on the hero's hue |
| c | `#84a866`/… | `#999b90` | 0.589 | 55.7 | **15.45** | 33.63 | 31.30 | FAIL cyan |
| d | `#a3aec6`/`#4d5f96`/`#b9cdf2` | `#a69fae` | **0.661** | 304.3 | 27.35 | 21.32 | 23.63 | FAIL hierarchy (brighter than the thief); sclera stencil false-reads 24.7 % |
| e | `#8f9dc0`/`#3f4f88`/… | `#9b94a8` | 0.626 | 276.7 | 27.15 | **18.07** | 21.74 | FAIL violet |
| f | `#b4b3b0`/`#4d5f96`/… | `#ada1a8` | **0.663** | 356.7 | 29.49 | 24.28 | 23.45 | FAIL hierarchy; sclera stencil 25.0 % |
| g | `#a5873e`/`#4d5f96`/… | `#a7918a` | 0.593 | 13.0 | 29.73 | 26.79 | **19.65** | FAIL pink |
| h | `#8f7636`/… | `#9e8a88` | 0.570 | 4.3 | 30.18 | 24.05 | **17.64** | FAIL pink |
| j | `#7f6930`/… | `#978586` | 0.554 | 355.3 | 30.61 | 22.15 | **16.53** | FAIL pink |
| p | `#a08624`/`#4d5f96`/… | `#a59087` | 0.583 | 17.2 | 27.87 | 28.19 | 20.70 | passes at 40 px, **FAILS at 12 px** (19.74) |
| q | `#9a8420`/… | `#a28f86` | 0.577 | 17.3 | 27.17 | 27.99 | 20.75 | as p |
| r | `#a89230`/… | `#a89589` | 0.594 | 21.8 | 26.39 | 30.07 | 22.77 | passes; buys almost nothing |
| u | `#a08624`/`#39508f`/… | `#a18d84` | 0.570 | 15.7 | 28.18 | 27.47 | **19.72** | FAIL pink |
| v | `#a08624`/`#26397f`/… | `#9f887d` | 0.552 | 16.5 | 28.65 | 27.87 | **18.97** | FAIL pink |
| w | `#a89230`/`#39508f`/… | `#a59286` | 0.581 | 20.6 | 26.59 | 29.42 | 21.88 | passes; U sclera 6.3 |
| x | `#bcd23a`/`#4d5f96`/… | `#b0ac8c` | 0.621 | 51.9 | **18.17** | 43.91 | 37.01 | FAIL cyan |
| y | `#a8c81e`/… | `#a8a887` | 0.600 | 56.2 | **16.38** | 44.22 | 37.47 | FAIL cyan |
| z1 | `#9a8420`/`#6a5a4a`/… | `#a98f6c` | 0.542 | 33.8 | 24.71 | 39.04 | 27.57 | passes; hue lands ON the hero |
| z2 | `#8f7a1c`/`#5e5348`/… | `#a2896a` | 0.524 | 32.4 | 24.75 | 37.27 | 25.85 | passes; L* −7.4; hue lands ON the hero |
| z5 | `#8f7a1c`/`#5a5570`/… | `#a18977` | 0.545 | 24.4 | 26.68 | 31.70 | 21.78 | passes |
| z6 | `#8f7a1c`/`#655a5e`/… | `#a38b71` | 0.541 | 29.4 | 25.58 | 35.13 | 24.35 | passes; hue toward the hero |
| z7 | `#7a6817`/`#655a5e`/… | `#9b846f` | 0.521 | 26.3 | 26.35 | 32.38 | 21.76 | passes; L* −9.4 but hue toward the hero |
| z8 | `#a08624`/`#5b6ea8`/… | `#a8948e` | 0.603 | 13.4 | 28.57 | 27.12 | 20.83 | 40 px ok, **12 px FAILS** (19.85) |
| **z9** | **`#a68c28`/`#6076ae`/`#ffb44e`** | **`#ab9991`** | **0.617** | **16.4** | **27.71** | **28.27** | **22.32** | **SHIPPED** |

## What the matrix proves

The white ghost's drawn hue is boxed in on both sides, and the box is the rest of the cast:

* **from above, by CYAN.** S37 turned the cyan ghost green-teal (drawn hue 155). At the saturation a
  pale bone can carry, anything at hue ≥ 50 collapses the cyan–white pair: 18.17 at hue 51.9, 16.38 at
  hue 56.2, 15.45 at 55.7. A grid search over the whole drawn space says the minimum mean-colour
  saturation that still clears dE00 20 at hue 60–80 is 0.31–0.38 against a pale bone's 0.19 — i.e. the
  only "bone" that clears cyan in that band is a canary yellow. **This door is coupled to Tim's open
  decision (HANDOFF S37 CLOSE §4.3): re-hue the cyan ghost and the bone band opens.**
* **from below, by PINK.** Anything at drawn hue ≤ 15 loses the pink pair (19.65 / 17.64 / 16.53), and
  the two candidates that sit at 13–17 pass at 40 px and fail at 12 px, which is the size that matters.
* **a COOL bone (negative b\*)** clears all six pairs only by rendering BRIGHTER than the thief
  (probes d and f, L 0.661 / 0.663 against his 0.638 — the hierarchy fails); at ghost brightness violet
  takes the pair (probe e, 18.07). It also breaks the S37 eye stencil: a cool body's own highlights
  land within dE00 15 of the `#eef2ff` sclera, and the eye reading falsely doubles to 24.7 %.
* **−10 L\*** is reachable (z7, L\* 66.0 → 56.6) but every route to it drags the drawn hue UP into
  25–33, i.e. onto the hero — it buys value separation by making the hue collision worse.

So the window is drawn hue 15–25, and `#a68c28/#6076ae` sits at the bottom of it: hue 22.4 → 16.4,
b\* 9.9 → 5.6, L 0.626 → 0.617, and the U-facing sclera 7.3 % → 9.4 %.

## The eye-legibility artifact, measured

The published "sclera %" band (dE00 < 15 of `#eef2ff` AND L > 0.80, as a fraction of the drawn body)
moves with the BODY's brightness, not with the eye. Measured on three probes with byte-identical eye
geometry:

| | sclera 6 % metric | eye CORE (dE00 < 10, no L gate) | core L | body L | eye − body |
|---|---|---|---|---|---|
| cal D | 12.2 % | 10.9 % | 0.967 | 0.584 | 0.383 |
| cal U | 7.3 % | 5.5 % | 0.970 | 0.556 | 0.414 |
| z2 D | 9.9 % | 8.9 % | 0.968 | 0.480 | 0.488 |
| z2 U | **5.9 %** | **5.5 %** | 0.970 | 0.434 | **0.536** |

The core is the same 5.5 % on U in both; only the warm halo the stencil also counts shrinks. A darker
body makes the eye MORE legible (contrast +0.12) while the metric falls. Worth fixing in the
instrument before the 6 % floor is used to reject anything — and it is the reason cyan's 5.9 % U
reading (finding (b)) should be re-derived on the core before a re-render is commissioned for it.
