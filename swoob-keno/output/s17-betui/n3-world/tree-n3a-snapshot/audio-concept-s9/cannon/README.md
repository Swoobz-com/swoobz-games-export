# AUDIO CONCEPT S9 · cannon round 2. WINNER: C (Tim, by ear, 2026-09-25)
- `raw/`: untouched fal takes (A/B/C, 0.5 s, 48 kHz stereo WAV) + request json. Do not edit.
- `edit/`: A/B/C edited identically (causal HP 40 Hz, onset = file 0, 0.5 ms fade-in, cut at -30 dB (200-260 ms), 80 ms cos² tail), loudness-matched to -23.12 LUFS-M (BS.1770, 400 ms from onset, mono). `current_compare.wav` = the in-game `edit/sfx_04_cannon.wav` with only the common gain (-8.18 dB). `match.json`, `measurements.json`.
- `demos/`: 4 variants × 4 demos (single · 10×340 ms · 10×150 ms · draw with impact at +320 and music A), in-game balance, one common output gain.
- **C is installed** as `../edit/sfx_04_cannon.wav`: `edit/cannon_c.wav` → +2 dB → peak limiter at −0.3 dBFS (max 1.3 dB of gain reduction). It sits 6.99 dB below the previous cannon's in-game loudness (a transparent match was impossible). The previous cannon is in `../edit/_archive/`. Tim listened and chose by ear; the measured phone concern (C is the weakest on the 300 Hz proxy) is overridden by that verdict.
- The demos stay as rendered: all four variants at the PREVIOUS cannon's loudness, for comparison.
- Open item (not done): the impact is masked by the next boom at +340 in every variant. The RG-C5-safe fix is a fixed impact boost.
Scripts: `tools/edit_cannon.py`, `tools/render_cannon_demos.py`, `tools/cannon_an.py`.
