
## Wat de tellingen laten zien (gemeten, niet gehoord)

- In **alle** drie de opnames: 0 dropped in elke vorm (`dropped-stale / -burst / -global / -spacing / -voices / -suspended / -queue`, `not-ready`, `silent-*`), alle cues afgevuurd = gespeeld. In het verlies (ronde 4) geen HINGE en geen JINGLE: stil, zoals bedoeld.
- **Normaal tempo:** gelijke geluiden overlappen weinig: ronde 1 (6 raak achter elkaar) max 2 stemmen tegelijk bij HIT/CHEST/SINK/HINGE. Eén choke (ronde 2, HINGE).
- **Turbo:** meer overlap. Ronde 1 CHEST en SINK tot 4 stemmen tegelijk, DRAWN/HIT 3, kanon 2. Geen choke op deze machine bij 60 Hz: de landingen liggen 150 ms uit elkaar, boven de turbo-spacing van 100 ms, dus de gelijke stemmen lopen volledig door elkaar heen (het ingekorte raak-geluid dat jij nog niet hebt gehoord komt dus in dit normale turbobestand niet voor).
- **Turbo, 4 keer trager (extra):** hier wel: DRAWN/HIT/CHEST/SINK met `ch` (oudere stem weggefaded), `fl` (30 ms flam-vloer, later gezet), grootste vertraging 59 ms. Ook hier 0 dropped. De gemeten rAF van deze run was 30 Hz (throttle + drukke machine), dus dit is zwaarder dan een telefoon op 60 Hz; het is een manier om de choke te laten horen, geen model van een bepaald toestel.
- Alle pieken -6,2 dBTP of lager (grens -1,0). Het hardste bestand is `turbo4x_sessie`/`_ronde2` met -6,23 dBTP.

## Wat NIET is gedaan of gemeten

- Niemand heeft geluisterd; geen oordeel over klank, herhaling of overlap.
- Geen sync tussen beeld en geluid gemeten (de CPU-voorwaarde van de S10-poorten, < 60 % vóór én na, is niet gehaald: vóór 36-59 %, na 78-100 % door mijn eigen browser en andere agents op deze machine; de vertragingen zijn wel gelogd).
- Eén opname per tempo (geen herhaalde opnames); een tweede opname geeft andere subsample-fasen en andere kleine timing, dus niet byte-gelijk. De uitkomsten (settled-records) zijn wel byte-gelijk.
- 144 Hz-scherm, echte telefoon, Safari/AAC-bed (Chrome kiest hier het Opus-bed) niet gedaan.
- Geen nieuwe geluiden, geen betaalde aanroepen, geen bestand buiten deze map (en `swoobz-archive/keno-s13/t2/`) aangepast. De game-boom is alleen gelezen en geserveerd.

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
