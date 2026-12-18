# SWOOB KENO S10 · kanon C en impact · luistervergelijking (2026-09-26)

## Samenvatting

- Vijf bestanden van 21 seconden met dezelfde scène: muziek A, havengeluid, vijf keuzes en twee trekkingen van tien schoten. Daarin vijf keer raak, met kist, scharnier en munten.
- **Muziek A ("gezellige haven") zit onder alle vijf.** De keuze tussen A en B staat nog open.
- **Kanon:** `cannonC_+0dB`, `cannonC_+2dB` en `cannonC_+4dB` verschillen alleen in het kanon. Er is geen 7 dB bijgezet.
- **Impact:** `impact_+0dB` en `impact_+2dB` verschillen alleen in de inslag. De +2 dB is één vast getal en geldt voor elke inslag, wat de uitslag ook is. `impact_+0dB` is hetzelfde bestand als `cannonC_+0dB`.
- **Niveau:** alle vijf staan op het spelniveau bij de standaardschuifjes. Ze zijn niet genormaliseerd, dus het verschil hoor je echt. Het luidste bestand (kanon +4) piekt op −1,9 dBTP. Er zit geen limiter, compressor of clipping op de mix. Zet je volume één keer vast en verander het niet tijdens het wisselen.
- **Bewezen dat de rest gelijk blijft:** trek je twee bestanden van elkaar af, dan blijft precies het kanon (of de inslag) × het gainverschil over. Het restje daarna ligt op −138,5 dBFS. De grens was −90.
- **Wat de meting laat zien** (je oor beslist):
  - Kanon +2 maakt het kanon 2 dB luider boven de muziek (van 8,8 naar 10,8 dB), en +4 maakt dat 12,8 dB.
  - Een luider kanon dekt de inslag meer af. Die valt 10 ms vóór het volgende schot en komt daardoor 2 dB (bij +2) of 4 dB (bij +4) verder onder dat schot te liggen.
  - Impact +2 haalt de inslag van 2,2 dB onder het volgende schot naar 0,2 dB eronder. In het heldere deel (1-6 kHz) gaat hij van 1,8 naar 3,8 dB erboven.
  - Of het hard of schel klinkt, kan ik niet meten. Dat moet je horen.
- Kanon +2 samen met impact +2 heb ik niet gemaakt, omdat je vroeg om alleen één ding tegelijk te veranderen. Als je het wilt horen, kost het een minuut rekenen.

Luisteren: open `index.html` in deze map (lokaal, niet gepubliceerd).

## Numbers (`measurements.json`, `nulltest.result.json`)

Master trim: **0.00 dB** for all five (one value; the loudest file already sits under −1.0 dBTP at the in-game level).
Chain = the engine's own: cue GAIN of record → sfx bus 0.85² / music bus 0.55² (draw duck −4, key duck −2) / amb bus 0.60² (draw duck −2) → master −1 dB → trim.

| file | only change | integrated LUFS | true peak dBTP (4×) | sample peak dBFS | cannon-only LUFS-M per shot | cannon over the bed at the shots |
|---|---|---|---|---|---|---|
| cannonC_+0dB | none (cannon at cue 0.80) | −24.15 | −5.92 | −6.01 | −24.68 | +8.8 dB |
| cannonC_+2dB | cannon ×10^(2/20) | −23.28 | −3.93 | −4.02 | −22.68 | +10.8 dB |
| cannonC_+4dB | cannon ×10^(4/20) | −22.08 | **−1.93** (loudest) | −2.03 | −20.68 | +12.8 dB |
| impact_+0dB | none (= cannonC_+0dB, sample-identical) | −24.15 | −5.92 | −6.01 | −24.68 | +8.8 dB |
| impact_+2dB | impact ×10^(2/20) | −23.89 | −4.98 | −4.99 | −24.68 | +8.8 dB |

ffmpeg `ebur128=peak=true` cross-check: −24.2 / −23.3 / −22.1 / −24.2 / −23.9 LUFS and −5.9 / −3.9 / −1.9 / −5.9 / −5.0 dBTP, which matches.
The bed (music + ambience, ducked) is at −33.48 LUFS-M in the 400 ms after each shot. Cannon-only LUFS-M is one shot in a 400 ms window, stereo (L = R).
It ties to S9: −23.87 (mono, cue gain only) − 2.82 (sfx bus) − 1.00 (master) + 3.01 (stereo) = −24.68.

**Impact audibility.** The window runs from the contact (L+10 = shot + 330 ms) to +100 ms, and the next boom starts at shot + 340. The table covers the 4 impacts that have a next boom (round 1 k=1, 5; round 2 k=2, 6). The 5th (round 1 k=9, the last shot) has no boom after it and sits 23.1 dB above the rest of the mix (25.1 dB with +2).

| file | impact vs next boom, K-weighted | impact vs next boom, 1-6 kHz | impact vs everything else in the window | mix peak in the window |
|---|---|---|---|---|
| cannonC_+0dB = impact_+0dB | −2.22 dB | +1.83 dB | −2.30 dB | −6.79 dBFS |
| cannonC_+2dB | −4.22 | −0.17 | −4.26 | −5.05 |
| cannonC_+4dB | −6.22 | −2.17 | −6.24 | −3.18 |
| impact_+2dB | **−0.22** | **+3.83** | −0.30 | −6.50 |

The S9 estimate (+2.1 dB at 1-6 kHz, −2.2 full band) used a window at shot + 320. This one uses the engine's real L+10.

**Null tests** (`python nulltest.py`; it recomputes the stems from `../edit/` + `timeline.json` + the gains parsed from `../web/s9audio.js`, without importing render.py):

| check | result |
|---|---|
| 5 files: 48 kHz, 24-bit, stereo, 1 008 000 samples each | PASS |
| impact_+0dB = cannonC_+0dB sample for sample | PASS |
| (C+2 − C+0) − cannon stem × (10^(2/20) − 1) × trim | residual peak **−138.5 dBFS** (RMS −153.5), PASS |
| (C+4 − C+0) − cannon stem × (10^(4/20) − 1) × trim | residual peak **−138.5 dBFS** (RMS −153.6), PASS |
| (imp+2 − imp+0) − impact stem × (10^(2/20) − 1) × trim | residual peak **−138.5 dBFS** (RMS −157.3), PASS |
| trim estimated by least squares from each difference | 0.0000 dB, the same as claimed |
| impact boost per impact, estimated one by one (5 impacts) | 2.00000 dB each, so it is one constant, PASS |
| true peak of all 5 ≤ −1.0 dBTP | max −1.935, PASS |

−138.5 dBFS is 24-bit rounding (two files, ½ LSB each). `python nulltest.py --controls` runs three must-fail mutations: the cannon at +2.1 instead of +2.0, one impact boosted 3 dB instead of 2, and a −60 dB leak into one file. **All three are caught** (`nulltest.controls.json`). A second `python render.py` run writes byte-identical WAVs (sha256 checked).

## Scene timeline (`timeline.json`, 72 events, identical in every file)

| time (s) | what |
|---|---|
| 0-2.0 | music A from loop phase 0 + harbour ambience (20 ms fade-in on the beds only) |
| 2.0 / 2.7 / 3.4 / 4.1 / 4.8 | 5 picks: PRESS at tap, BREAK +90, LAND +140 |
| 6.00 | round 1 commit (draw duck: music −4 dB, ambience −2 dB) |
| 6.06 + 0.34 k | 10 shots (CANNON at fireAt). Hits k = 1, 5, 9 (the preview demo draw), impacts at 6.73 / 8.09 / 9.45. Otherwise DRAWN at L+10 |
| hit + 0.10 / + 0.14 | CHEST (L+110), SINK (L+150) |
| 10.05 / 10.12 / 10.19 | lids: HINGE at +30, one JINGLE at the first lid + 180. Rearm at 10.84 |
| 12.00 | round 2 commit. Shots 12.06 + 0.34 k, hits k = 2, 6 (impacts 13.07 / 14.43). Lids 16.05 / 16.12, rearm 16.77 |
| 18.5-21.0 | the beds fade out (every effect has ended by then) |

Every event passes the engine's drop rules (spacing, per-cue voices, 8 global voices), which `render.py` asserts. Key duck: music −2 dB at every HIT and HINGE, hold 150 ms, exactly as `s9audio.js` schedules it.

## Caveats

- Two rounds instead of one. That puts 20 shots and 5 impacts into the 21 s, which gives more material for the ear. Round 1 is the preview's own demo draw.
- Music and ambience are the `edit/` WAV masters. The web build plays Ogg Opus copies (160k / 96k), so a small codec difference is possible and the same in all five files.
- Offline timing is exact. The browser's output latency (tap sounds +40-60 ms) and the lid-animation start lag (a frame) are not modelled.
- Level: these files play at the in-game level (about −24 LUFS), so they sound quiet. Turn the volume up once and leave it there.
- No dither (24-bit rounding sits at −138 dBFS and cannot be heard).
- Harshness, readability and "too loud" are for the ear. Nothing here recommends a level.

Reproduce: `python render.py` then `python nulltest.py` and `python nulltest.py --controls` (numpy, scipy, ffmpeg on PATH for the ebur128 cross-check). Nothing outside `compare-s10/` is written.
