# SWOOB KENO S13 · luistervergelijking normaal tempo en turbo (2026-10-01)

Lokaal, niet gepubliceerd. **Niemand heeft dit al beluisterd.** Alles hieronder is gemeten, niet gehoord; of de overlap goed klinkt bepaal jij.

## Openen

Dubbelklik `index.html` in deze map (werkt over `file://`), of via een lokale server (`node serve.mjs <poort>` in `swoob-keno/` en dan `/audio-concept-s9/compare-s13/index.html`). De pagina heeft Nederlandse knoppen, per ronde Normaal / Turbo, herhalen aan, en een hele sessie van vier rondes achter elkaar. Alle bestanden staan op spelniveau, onbewerkt: zet je volume één keer vast en verander het niet tijdens het wisselen. Getest met Puppeteer over `file://` en over http: alle 15 knoppen starten het geluid (currentTime loopt, duur = duur van de WAV, herhalen aan), 3 lettergroottes (15/21/32 px), `index.test.result.json`.

## Wat er ligt

- `normaal_sessie.wav`, `turbo_sessie.wav`: acht pick-tikjes, dan vier rondes achter elkaar (het script wacht na elke ronde minstens 1,5 s; gemeten van afronden tot het volgende commit: normaal 1,7 tot 2,1 s, turbo 1,6 s, turbo4x 2,4 tot 2,9 s). Muziek A, havengeluid, kanon C, inslag zoals nu.
- `normaal_ronde1..4.wav`, `turbo_ronde1..4.wav`: dezelfde opname in vier stukken (vanaf 0,8 s voor het commit-moment tot 0,8 s voor het volgende). Alleen de uiteinden hebben 10 ms in- en uitfade zodat herhalen niet tikt; het binnenste is sample voor sample gelijk aan het sessiebestand (gecontroleerd, kolom hieronder).
- `turbo4x_*.wav`: **extra**, niet gevraagd: turbo met de hoofdthread van de browser 4 keer vertraagd (CDP CPU-throttle): een kunstmatige vertraging, geen echte telefoon (gemeten beeldsnelheid 30 Hz). Zelfde rondes, zelfde seeds. Wat er in welk bestand zit (gemeten, niet gehoord): `normaal_*`: weinig overlap, max 2 gelijke geluiden tegelijk, één choke (ronde 2, scharnier: de oudere stem wordt pas in de laatste ~10 ms van een bestand van 120 ms weggefaded). `turbo_*`: dezelfde geluiden stapelen zich op (tot 4 tegelijk in ronde 1) zonder ingekort te worden, 0 chokes. `turbo4x_*`: hier worden gelijke geluiden vaak ingekort (14 chokes over de vier rondes, 11 flam-verschuivingen).
- `seeds.json` (de vier seeds + zoekresultaat), `results.json` (alles gemeten), `levelcheck.result.json`, `tables.md`, `tools/` (alle scripts).
- 24-bit PCM, 48 kHz, stereo. De 24-bit WAV wijkt van de float-opname hooguit 6e-8 af (afronding).

## Methode (en waarom dit het echte spel is)

1. **De echte pagina.** Puppeteer opent de echte `index.html` (headless Chrome 154), met `?serverSeeds=<4 seeds>&clientSeed=int-c1` (de eigen testinjectie van `round.js`), tikt de acht picks op het bord, drukt vier keer PLAY, met precies dezelfde wachttijden in beide tempi. Turbo = de eigen TURBO-knop van het spel. Het spel draait de echte `js/keno-audio.js` met zijn eigen bestanden en constanten (CUE-tabel, kanon C 0,80, inslag 0,75 zonder boost, muziek A, havengeluid, sliders op standaard).
2. **De opname = een alleen-lezen aftakking op de master.** Een AudioWorklet (geen uitgang) hangt parallel aan alles wat naar `ctx.destination` gaat (`AudioNode.connect` wordt zo gepatcht dat dezelfde node er ook naar de tap gaat). Het pad van het spel zelf is onaangeroerd. Er is **geen** gain, normalisatie, limiter of compressor toegevoegd: de tap kopieert de floats 1:1 en schrijft ze met schaal 1,0 weg (24-bit; piek ver onder 0 dBFS, geen clipping).
3. **Gepinde code.** Een parallelle agent bewerkt `js/*`. De pagina wordt daarom geserveerd uit een kopie van `output/s11-t12-snapshot/` (de tree of record) plus de live map alleen voor wat daar mist (vendor, geluidsdata, art). Alle 23 code-bestanden in de kopie zijn md5-gelijk aan `output/s11-t12-tree-hashes.txt` (`pin.allOk` in elke capture-json). De live `js/keno-audio.js` is ondertussen veranderd (alleen een commentaarblok over "TIM RULING 2026-10-01"); die wijziging zit niet in deze opname, uitgevoerde code is gelijk.
4. **Scherm.** Headless Chrome tekent ongelimiteerd (~240 Hz). Voor een normale monitor zijn de animatieframes van de pagina op 60 Hz gezet (de shim van `_s10-game-audio-check.mjs`, "forced 60 Hz"). De klokken van het spel zijn `performance.now()`, dus verder verandert er niets. Dit is een keuze: bij een scherm van 144 Hz zouden de landingen een paar ms eerder zichtbaar zijn.
5. **Seeds.** `tools/seed-search.mjs` zoekt (deterministisch, `sha256("compare-s13/<ronde>/<i>")`) met `framework/fair.js` + `js/math.js` vier seeds voor dezelfde 8 picks: ronde 1 zes raak achter elkaar (schot 1 t/m 6), ronde 2 twee paren raak, ronde 3 drie losse raakschoten, ronde 4 een verlies (twee raak: geen winst, dus geen jingle). Daarna hebben beide tempi dezelfde nonce 0-3, dus hetzelfde settled-record.
6. **Cue-tellingen** komen uit het eigen log van het spel (`KenoAudio.log()`), per ronde gesplitst op de COMMIT-markers. Elke record krijgt bij de eerste keer zien een diagnostisch id (twee cues in dezelfde milliseconde hebben dezelfde tijdstempel; een eerste versie van mijn script voegde zulke records samen en telde HIT 5 van 6, dat is gevonden en gerepareerd, de tabellen hieronder komen uit de herhaalde opnames).

## Het bewijs dat de opnamegain precies 1,0 is (nultoets)

`tools/levelcheck.py` laat elk geluid **apart** door dezelfde echte grafiek lopen (alleen sfx aan: muziek en havengeluid op 0, sfx-slider 0,85 = standaard, dus hetzelfde master-plafond) en bouwt de verwachte golfvorm **zonder browser**: het bronbestand (`audio-concept-s9/edit/*.wav`, sha256 gelijk aan de geluidsdata in `js/keno-audio-data-opus.js`, per bestand gecontroleerd) × de constanten uit `js/keno-audio.js` (cue-gain × 0,85² × 10^(-1/20) × 0,51/0,7225 = master 0,629118; de pagina meldt zelf ook 0,629118).

Resultaat (`levelcheck.result.json`, 11 losse geluiden):

| geluid | bronbestand | piek vs bron (dB) | piek vs interpolatiemodel (dB) | kleinste-kwadraten gain (dB) | restant t.o.v. signaal (dB) |
|---|---|---|---|---|---|
| PRESS | sfx_01_raft_press | -0.051 | -0.000 | +0.000 | -60.3 |
| BREAK | sfx_02_raft_break | -0.105 | -0.000 | -0.001 | -60.9 |
| LAND | sfx_03_boat_land | -0.030 | +0.001 | +0.001 | -61.9 |
| UNPICK | sfx_06_boat_sink | -0.003 | +0.000 | +0.000 | -55.6 |
| CANNON | sfx_04_cannon | -0.013 | +0.000 | +0.000 | -65.5 |
| DRAWN | sfx_03_boat_land | -0.100 | -0.002 | -0.000 | -61.9 |
| HIT | sfx_05_boat_hit | +0.000 | +0.000 | +0.000 | -71.5 |
| CHEST | sfx_07_chest_surface | -0.076 | +0.000 | +0.000 | -73.1 |
| SINK | sfx_06_boat_sink | -0.006 | -0.000 | -0.000 | -48.6 |
| HINGE | sfx_08a_lid_hinge | -0.032 | -0.000 | +0.000 | -62.8 |
| JINGLE | sfx_08b_coin_jingle | -1.775 | -0.002 | -0.006 | -50.5 |

- **Gain:** het kleinste-kwadraten-gain van de opname t.o.v. de verwachte golfvorm ligt voor alle 11 geluiden binnen **0,006 dB** van 1,0. Het restant na aftrek ligt op -49 tot -73 dB onder het signaal.
- **Piek t.o.v. het bronbestand binnen 0,1 dB:** 9 van 11 (PRESS, LAND, UNPICK, CANNON, DRAWN, HIT, CHEST, SINK, HINGE; HIT +0,000 dB). BREAK (-0,105 dB) en JINGLE (-1,775 dB) liggen daarbuiten. Dat is niet de tap maar de audio-engine: een bron die tussen twee samples begint wordt lineair geïnterpoleerd, dat dempt hoge frequenties afhankelijk van die subsample-fase. Met dat model (kolom "vs interpolatiemodel") is het verschil 0,00 dB. Bijvangst: het munten-jingle (veel hoog) is dus per keer 0 tot 2,2 dB zachter op de piek (nooit luider; de verifier mat alle startfases op het bronbestand), afhankelijk van waar toevallig de starttijd valt (in deze opname -1,775 dB); dat is bestaand gedrag van het spel, hier niet veranderd.
- **Moet-falen-controle:** dezelfde opname-keten met tap-gain 0,9 (-0,92 dB) geeft kleinste-kwadraten-gains van -0,91 dB en wordt door dezelfde toets **afgekeurd** (`must_fail_control_tap0.9`). De toets kan dus een gainfout van 0,1 dB zien.
- Een eerste opname in omgekeerde volgorde had een gat in de capture (CPU 100 %) en is ongeldig verklaard (`raw/invalid` in het archief); een capture met `discontinuities` > 0 telt niet mee. Alle gebruikte opnames hebben 0.


## Meetwaarden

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

## Wat de tellingen laten zien (gemeten, niet gehoord)

- In **alle** drie de opnames: 0 dropped in elke vorm (`dropped-stale / -burst / -global / -spacing / -voices / -suspended / -queue`, `not-ready`, `silent-*`), alle cues afgevuurd = gespeeld. In het verlies (ronde 4) geen HINGE en geen JINGLE: stil, zoals bedoeld.
- **Normaal tempo:** gelijke geluiden overlappen weinig: ronde 1 (6 raak achter elkaar) max 2 stemmen tegelijk bij HIT/CHEST/SINK/HINGE; de kleinste afstand tussen twee gelijke geluiden is 288 tot 326 ms (scharnier 58,9 ms). Dit bestand heeft wel één choke: ronde 2, scharnier, de fade van de oudere stem loopt van 110 tot 122 ms in een bestand van 120 ms, dus alleen de laatste ~10 ms.
- **Turbo:** meer overlap. Ronde 1 CHEST en SINK tot 4 stemmen tegelijk, DRAWN/HIT 3, kanon 2. 0 chokes in dit bestand (60 Hz, deze machine): de kleinste gemeten afstand tussen twee gelijke geluiden is 117,7 tot 142 ms (de nominale schotstap is 150 ms), boven de turbo-spacing van 100 ms (scharnier 33,3 ms, boven 30 ms). De gelijke stemmen stapelen zich dus op zonder ingekort te worden; het ingekorte raak-geluid zit in dit bestand niet.
- **Turbo, 4 keer trager (extra):** hier wel: DRAWN/HIT/CHEST/SINK met `ch` (oudere stem weggefaded), `fl` (30 ms flam-vloer, later gezet), grootste vertraging 59 ms. Ook hier 0 dropped. De gemeten rAF van deze run was 30 Hz (throttle + drukke machine), dus dit is een kunstmatige vertraging, geen echte telefoon en geen model van een bepaald toestel; of een echte telefoon op 60 Hz de choke bereikt is niet gemeten. Het is een manier om de choke te laten horen: 14 chokes over de vier rondes (ronde 1: 7).
- Alle pieken -6,2 dBTP of lager (grens -1,0). Het hardste bestand is `turbo4x_sessie`/`_ronde2` met -6,23 dBTP.

## Wat NIET is gedaan of gemeten

- Niemand heeft geluisterd; geen oordeel over klank, herhaling of overlap.
- Geen sync tussen beeld en geluid gemeten (de CPU-voorwaarde van de S10-poorten, < 60 % vóór én na, is niet gehaald: vóór 36-59 %, na 78-100 % door mijn eigen browser en andere agents op deze machine; de vertragingen zijn wel gelogd).
- Eén opname per tempo (geen herhaalde opnames); een tweede opname geeft andere subsample-fasen en andere kleine timing, dus niet byte-gelijk. De uitkomsten (settled-records) zijn wel byte-gelijk.
- 144 Hz-scherm, echte telefoon, Safari/AAC-bed (Chrome kiest hier het Opus-bed) niet gedaan.
- Geen nieuwe geluiden, geen betaalde aanroepen, geen bestand van het spel aangepast. Geschreven is alleen in deze map, in `swoobz-archive/keno-s13/t2/` en in een tijdelijke gepinde codekopie in de scratchpad van de sessie (`tools/capture.mjs`, map `pin`). De game-boom is alleen gelezen en geserveerd.

## Opnieuw maken

```
cd audio-concept-s9/compare-s13/tools
node seed-search.mjs                     # seeds.json (al aanwezig)
node capture.mjs normal                  # raw naar C:/Users/Erstr/swoobz-archive/keno-s13/t2/raw (COMPARE_OUT)
node capture.mjs turbo
node capture.mjs turbo4x                 # extra
node capture.mjs iso ; node capture.mjs iso --tapgain 0.9
python levelcheck.py ; python analyze.py ; python tables.py
node test-index.mjs
```
`capture.mjs` start een eigen server op poort 5371 (stopt zelf) en wacht tot de CPU < 60 % is (CPU_WAIT_MIN, standaard 10 min).
