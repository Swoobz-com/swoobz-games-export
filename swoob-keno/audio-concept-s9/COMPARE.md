# SWOOB KENO S9 · AUDIO CONCEPT · music A vs B, objective notes

> **Nobody has listened to either track yet.** Everything below is measured, not heard: no speakers, headless Chrome only.
> Register, warmth, melody, "cozy vs playful", and whether a seam or a stray vocal is audible can only be judged by ear.
> **Tim decides by ear.** Use `index.html` (the seam player) and `preview-audio/index.html` (GELUID panel → A / B, then ▶ PLAY FLOW).

## 1 · Same gameplay for both

`tools/ab-capture.mjs` ran the same PLAY FLOW twice in the preview copy: CLEAR, picks, an unpick, the demo draw (seed 43,
3 hits), a new round, and QUICK with `Math.random` seeded 20260925 in the harness only. Only the music track changed.
Results: **the same 45 cues played in the same order** in both runs. The only difference in the log is one QUICK drop reason
(spacing vs voice cap, from frame timing). Draw timing matches within 12 ms after aligning on the first shot; the flow part
differs by up to 44 ms, from its setTimeout pauses.
The master-mix captures are `ab/flow_A.wav` and `ab/flow_B.wav` (18.9 s each, recorded from the page's master bus as
Opus 192k and decoded to WAV). At default sliders: A −21.0 LUFS, peak −5.2 dBFS; B −21.1 LUFS, peak −4.9 dBFS.
They were captured before the −1 dB master trim was added.

## 2 · Measurements (edited loops, `edit/*.json`, `edit/_compare_metrics.json`)

| | **A · Cozy harbour** | **B · Playful adventure** |
|---|---|---|
| tempo (onset autocorrelation) | 88.02 BPM | 88.04 BPM |
| loop | 16 bars, 43.623 s, from 0.703 s in the raw | 16 bars, 43.615 s, from 0.710 s |
| integrated loudness · LRA | −17.1 LUFS · 1.7 LU | −16.8 LUFS · 1.3 LU |
| true peak | −1.3 dBFS | −0.9 dBFS |
| 3 s loudness range across the loop (even energy) | 2.7 dB | 1.5 dB (after a −1.68 dB drift correction) |
| onset density (spectral-flux peaks) | 4.3 per s | 5.3 per s (more rhythmic motion, as asked) |
| spectral centroid (energy-weighted / median frame) | 189 / 213 Hz | 276 / 250 Hz (brighter) |
| energy < 150 Hz / 150-600 / 600-2k / > 2k | 56 / 43 / 0.9 / 0.2 % | 46 / 50 / 3.7 / 0.4 % |
| L/R correlation (width) | 0.85 (narrower) | 0.66 (wider) |
| crest factor | 17.3 dB | 16.6 dB |
| **phone-speaker proxy** (loudness after a 300 Hz high-pass) | −25.7 LUFS (**−8.6 dB** vs full) | −22.4 LUFS (−5.6 dB) |

## 3 · Loop quality (sample level; pass bars from PLAN.md §4)

| | A | B | ambience |
|---|---|---|---|
| sample step across the seam, L / R | 0.0041 / 0.0052 | 0.0047 / 0.0037 | 0.0022 / 0.0039 |
| click ratio (max \|Δx\| within ±5 ms ÷ the loop's 99.9th percentile; pass < 2) | **0.65** | **0.22** | **0.22** |
| beat interval across the seam (expected 681.6 ms) | 681.6 ms | 681.5 ms | n/a |
| crossfade | 30 ms equal power, baked | 30 ms equal power, baked | none (the model's own `loop:true`) |
| level: loop end vs the music's own lead-in to the loop start (pass ≤ 1.5 dB) | **−0.85 dB** pass | **+2.53 dB FAIL** | 1.98 dB step vs the ambience's own 200 ms-to-200 ms median of 2.71 dB |
| material after the loop end vs after the loop start (spectral similarity; reference = the same phrase 8 bars apart) | 0.933 vs 0.958 | 0.777 vs 0.824 | n/a |
| decoded length in Chrome vs the master (Opus pre-skip, gapless) | equal ±1 sample | equal ±1 sample | equal ±1 sample |

B's seam passes at sample level: no click, and the beat grid is continuous. The bar just before its loop point is busier
and 2.5 dB louder than the music's own lead-in (B has a rest before its downbeats). A 30-candidate scan of every beat start
and 15-17 bar lengths found nothing under +3.6 dB before the drift correction. **So B is the one whose seam might be heard.**
If Tim hears it, one retake is budgeted ($0.60, prompt: "keep the dynamics flat; rests at the same places every 8 bars").

## 4 · What the numbers suggest (for the ear to confirm or reject)

- **B is the more "moving" track** (+23 % onsets, brighter, wider) and **A the calmer one**, which matches the brief.
- **A loses more on a phone speaker.** 56 % of its energy is below 150 Hz, and the proxy drops it 8.6 dB, against 5.6 dB
  for B. On a phone A may sound thin and quiet next to the effects.
- **Both are much darker than a typical mix** (centroid ~200-280 Hz, under 1 % of energy above 2 kHz). That fits
  "mellow top end", but it can read as dull. The clarinet and violin cannot be verified by measurement.
- **Neither shows a build-up** (LRA 1.3-1.7 LU). A ends with a stop at about 47 s, outside the loop.
- **Not measurable:** vocals, stray cannon, water or coin sounds, the recognisability of the melody, and whether the rests
  between phrases are really there.
