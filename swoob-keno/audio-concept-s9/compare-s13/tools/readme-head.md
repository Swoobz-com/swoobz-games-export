# SWOOB KENO S13 · luistervergelijking normaal tempo en turbo (2026-10-01)

Lokaal, niet gepubliceerd. **Niemand heeft dit al beluisterd.** Alles hieronder is gemeten, niet gehoord; of de overlap goed klinkt bepaal jij.

## Openen

Dubbelklik `index.html` in deze map (werkt over `file://`), of via een lokale server (`node serve.mjs <poort>` in `swoob-keno/` en dan `/audio-concept-s9/compare-s13/index.html`). De pagina heeft Nederlandse knoppen, per ronde Normaal / Turbo, herhalen aan, en een hele sessie van vier rondes achter elkaar. Alle bestanden staan op spelniveau, onbewerkt: zet je volume één keer vast en verander het niet tijdens het wisselen. Getest met Puppeteer over `file://` en over http: alle 15 knoppen starten het geluid (currentTime loopt, duur = duur van de WAV, herhalen aan), 3 lettergroottes (15/19/24 px), `index.test.result.json`.

## Wat er ligt

- `normaal_sessie.wav`, `turbo_sessie.wav`: acht pick-tikjes, dan vier rondes achter elkaar (1,5 s pauze tussen de rondes, dezelfde in beide tempi). Muziek A, havengeluid, kanon C, inslag zoals nu.
- `normaal_ronde1..4.wav`, `turbo_ronde1..4.wav`: dezelfde opname in vier stukken (vanaf 0,8 s voor het commit-moment tot 0,8 s voor het volgende). Alleen de uiteinden hebben 10 ms in- en uitfade zodat herhalen niet tikt; het binnenste is sample voor sample gelijk aan het sessiebestand (gecontroleerd, kolom hieronder).
- `turbo4x_*.wav`: **extra**, niet gevraagd: turbo met de hoofdthread van de browser 4 keer vertraagd (CDP CPU-throttle). Alleen daar komt het inkorten van gelijke geluiden (choke) werkelijk voor; op normale snelheid niet. Zelfde rondes, zelfde seeds.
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

{LEVEL}

- **Gain:** het kleinste-kwadraten-gain van de opname t.o.v. de verwachte golfvorm ligt voor alle 11 geluiden binnen **0,006 dB** van 1,0. Het restant na aftrek ligt op -49 tot -73 dB onder het signaal.
- **Piek t.o.v. het bronbestand binnen 0,1 dB:** 9 van 11 (PRESS, LAND, UNPICK, CANNON, DRAWN, HIT, CHEST, SINK, HINGE; HIT +0,000 dB). BREAK (-0,105 dB) en JINGLE (-1,775 dB) liggen daarbuiten. Dat is niet de tap maar de audio-engine: een bron die tussen twee samples begint wordt lineair geïnterpoleerd, dat dempt hoge frequenties afhankelijk van die subsample-fase. Met dat model (kolom "vs interpolatiemodel") is het verschil 0,00 dB. Bijvangst: het munten-jingle (veel hoog) is dus per keer tot ongeveer 1,8 dB zachter of luider op de piek, afhankelijk van waar toevallig de starttijd valt; dat is bestaand gedrag van het spel, hier niet veranderd.
- **Moet-falen-controle:** dezelfde opname-keten met tap-gain 0,9 (-0,92 dB) geeft kleinste-kwadraten-gains van -0,91 dB en wordt door dezelfde toets **afgekeurd** (`must_fail_control_tap0.9`). De toets kan dus een gainfout van 0,1 dB zien.
- Een eerste opname in omgekeerde volgorde had een gat in de capture (CPU 100 %) en is ongeldig verklaard (`raw/invalid` in het archief); een capture met `discontinuities` > 0 telt niet mee. Alle gebruikte opnames hebben 0.

