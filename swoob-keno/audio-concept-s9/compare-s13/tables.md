### Rondes

| ronde | server seed (eerste 16) | picks | getrokken (schotvolgorde) | raak (patroon) | hits | uitbetaling / inzet |
|---|---|---|---|---|---|---|
| 1 streak | `33f8b0ad409fabdb...` | 1 4 9 12 17 23 29 36 | 9 23 17 29 12 36 5 38 37 14 | `HHHHHH....` | 6 | 21430000 / 1000000 micro |
| 2 pairs | `5a00d9f4db0df843...` | 1 4 9 12 17 23 29 36 | 19 16 8 29 1 3 17 12 39 38 | `...HH.HH..` | 4 | 3890000 / 1000000 micro |
| 3 spread | `d47c3ef5fb003791...` | 1 4 9 12 17 23 29 36 | 6 38 17 20 29 35 11 24 26 4 | `..H.H....H` | 3 | 2140000 / 1000000 micro |
| 4 loss | `ac207c4fb4c7f15d...` | 1 4 9 12 17 23 29 36 | 4 28 22 16 15 31 12 32 18 11 | `H.....H...` | 2 | 0 / 1000000 micro |

Volledige seeds, nonce 0-3, clientSeed `int-c1`, tag `SWOOBKENO:40/10:classic`: `seeds.json` en `results.json`.

### Zelfde uitkomst in alle tempi

| ronde | tempo vs normaal | settled-record byte-gelijk | sha256 gelijk | = seed-zoekactie (getrokken + hits) |
|---|---|---|---|---|
| 1 | turbo | True | True | True |
| 2 | turbo | True | True | True |
| 3 | turbo | True | True | True |
| 4 | turbo | True | True | True |
| 1 | turbo4x | True | True | True |
| 2 | turbo4x | True | True | True |
| 3 | turbo4x | True | True | True |
| 4 | turbo4x | True | True | True |

### Bestanden: duur en pieken

| bestand | duur s | sample-piek dBFS | true peak dBTP (4x) | ffmpeg dBTP | ffmpeg LUFS geintegreerd | binnenste == sessiebestand |
|---|---|---|---|---|---|---|
| `normaal_sessie.wav` | 33.78 | -6.63 | -6.63 | -6.6 | -26.3 | - |
| `normaal_ronde1.wav` | 6.80 | -6.63 | -6.63 | -6.6 | -25.0 | True |
| `normaal_ronde2.wav` | 6.97 | -7.50 | -7.49 | -7.5 | -25.9 | True |
| `normaal_ronde3.wav` | 6.83 | -6.80 | -6.77 | -6.8 | -26.5 | True |
| `normaal_ronde4.wav` | 7.75 | -7.10 | -7.03 | -7.0 | -26.9 | True |
| `turbo_sessie.wav` | 22.95 | -6.98 | -6.97 | -7.0 | -24.7 | - |
| `turbo_ronde1.wav` | 4.16 | -6.98 | -6.97 | -7.0 | -22.7 | True |
| `turbo_ronde2.wav` | 4.04 | -7.71 | -7.69 | -7.7 | -23.5 | True |
| `turbo_ronde3.wav` | 4.03 | -7.60 | -7.60 | -7.6 | -24.0 | True |
| `turbo_ronde4.wav` | 5.65 | -7.18 | -7.17 | -7.2 | -25.6 | True |
| `turbo4x_sessie.wav` | 35.28 | -6.29 | -6.23 | -6.2 | -26.3 | - |
| `turbo4x_ronde1.wav` | 5.74 | -6.72 | -6.70 | -6.7 | -24.4 | True |
| `turbo4x_ronde2.wav` | 5.22 | -6.29 | -6.23 | -6.2 | -24.6 | True |
| `turbo4x_ronde3.wav` | 5.36 | -6.89 | -6.86 | -6.9 | -25.3 | True |
| `turbo4x_ronde4.wav` | 6.13 | -8.07 | -8.06 | -8.1 | -25.9 | True |

Hoogste true peak van alle bestanden: **-6.23 dBTP** (grens -1,0): binnen

### Cue-tellingen per ronde (uit het eigen cue-log van het spel; per cel: gespeeld/afgevuurd, dan alleen wat niet 0 is)

`ch` = oudere stem van dezelfde cue is weggefaded door een nieuwe inzet (choke) · `fl` = inzet door de flam-vloer (30 ms) later gezet · `max` = meeste gelijktijdige stemmen van die cue · `late` = grootste vertraging in ms. Elke drop-reden staat apart.

| ronde | geluid | normaal | turbo | turbo 4x trager (extra) |
|---|---|---|---|---|
| 1 | CANNON | 10/10, max 1, late 8 | 10/10, max 2, late 23 | 10/10, max 2, late 51 |
| 1 | DRAWN | 4/4, max 1 | 4/4, max 3 | 4/4, ch 2, max 3 |
| 1 | HIT | 6/6, max 2 | 6/6, max 3 | 6/6, ch 3, fl 1, max 3, late 30 |
| 1 | CHEST | 6/6, max 2, late 4 | 6/6, max 4, late 3 | 6/6, ch 1, fl 1, max 4, late 28 |
| 1 | SINK | 6/6, max 2 | 6/6, max 4 | 6/6, ch 1, fl 1, max 3, late 29 |
| 1 | HINGE | 6/6, max 2 | 6/6, max 3 | 6/6, fl 3, max 3, late 59 |
| 1 | JINGLE | 1/1, max 1 | 1/1, max 1 | 1/1, max 1 |
| 2 | CANNON | 10/10, max 1 | 10/10, max 2, late 11 | 10/10, max 2, late 59 |
| 2 | DRAWN | 6/6, max 1 | 6/6, max 3 | 6/6, ch 2, fl 1, max 3, late 29 |
| 2 | HIT | 4/4, max 2 | 4/4, max 2 | 4/4, max 2 |
| 2 | CHEST | 4/4, max 2 | 4/4, max 3, late 3 | 4/4, max 3, late 1 |
| 2 | SINK | 4/4, max 2 | 4/4, max 3 | 4/4, ch 1, fl 1, max 3, late 26 |
| 2 | HINGE | 4/4, ch 1, max 2 | 4/4, max 2 | 4/4, fl 1, max 2, late 21 |
| 2 | JINGLE | 1/1, max 1 | 1/1, max 1 | 1/1, max 1 |
| 3 | CANNON | 10/10, max 1 | 10/10, max 2 | 10/10, max 2, late 2 |
| 3 | DRAWN | 7/7, max 1 | 7/7, max 2 | 7/7, ch 1, max 2 |
| 3 | HIT | 3/3, max 1 | 3/3, max 2 | 3/3, max 1 |
| 3 | CHEST | 3/3, max 1, late 2 | 3/3, max 2, late 1 | 3/3, max 2 |
| 3 | SINK | 3/3, max 1 | 3/3, max 2 | 3/3, max 2 |
| 3 | HINGE | 3/3, max 2 | 3/3, max 2 | 3/3, fl 1, max 3, late 30 |
| 3 | JINGLE | 1/1, max 1 | 1/1, max 1 | 1/1, max 1 |
| 4 | CANNON | 10/10, max 1 | 10/10, max 2 | 10/10, max 2 |
| 4 | DRAWN | 8/8, max 1 | 8/8, max 3 | 8/8, ch 3, fl 1, max 3, late 29 |
| 4 | HIT | 2/2, max 1 | 2/2, max 1 | 2/2, max 1, late 6 |
| 4 | CHEST | 2/2, max 1 | 2/2, max 1 | 2/2, max 1 |
| 4 | SINK | 2/2, max 1 | 2/2, max 1 | 2/2, max 1 |

### Meetcondities

| tempo | display | gemeten rAF Hz (kale pagina) | CPU voor / na (%) | wachttijd s | CPU-vertraging | capture-onderbrekingen | frames | Chrome |
|---|---|---|---|---|---|---|---|---|
| normaal | forced 60 Hz | 59.9 | 59 / 92.8 | 1584 | geen | 0 | 2031872 | Chrome/154.0.8037.59 |
| turbo | forced 60 Hz | 59.9 | 52.8 / 77.6 | 415 | geen | 0 | 1498624 | Chrome/154.0.8037.59 |
| turbo 4x trager (extra) | forced 60 Hz | 30.1 | 35.8 / 99.8 | 0 | 4x | 0 | 2296448 | Chrome/154.0.8037.59 |
