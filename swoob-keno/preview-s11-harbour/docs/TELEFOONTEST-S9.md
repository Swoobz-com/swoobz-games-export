# Telefoontest S9: vlot-en-boot preview op een echte telefoon

> **Test je de echte game (na de inbouw, S10)? Gebruik dan `docs/TELEFOONTEST-S10.md`.** Dit bestand hoort bij de
> vaste preview r15 en blijft staan als vergelijking.

**Deze test draait op de vaste referentieversie r15:** `output/REFERENCE-r15/keno-s8-motions.html`
(md5 b0efbafb…, de goedgekeurde ronde 15). Niet op een oudere online link en niet op een latere versie.

**Echte toesteltest: NIET UITGEVOERD (stand 2026-09-26)**

Voor Tim. Duur: ongeveer 25 minuten. Spec: `docs/HIT-RULES-D14.md` § S8.45 en V64. Versie 2026-09-26 (rev 4.1).

De test heeft drie losse sporen. Elk spoor heeft een eigen uitslagblok:
- **Spoor 1 · LUISTEREN:** hoe het geluid klinkt, op de telefoonspeaker en op een koptelefoon.
- **Spoor 2 · KIJKEN:** wat je ziet en voelt. Dat is een indruk, geen meting. Geen getallen.
- **Spoor 3 · METEN:** wat de meter in de preview telt (de knop PERF of `?perf=1`). Dit was vroeger "deel B"; de
  meter noemt het zelf nog zo.

Houd de drie apart. Een goed oordeel in het ene spoor maakt een slecht resultaat in een ander spoor niet goed.

Niets van deze test zet iets online. Alles loopt via je eigen pc en je eigen wifi.

## 0. Vooraf invullen

| veld | invullen |
|---|---|
| Telefoonmodel | nog niet bevestigd |
| Browser + versie (Chrome: Instellingen → Over Chrome. Safari: Instellingen → Algemeen → Info → iOS-versie) | nog niet bevestigd |
| Batterijbesparing uit? (moet **uit**) | ja / nee |
| Laadniveau (liefst boven 50 %) | __ % |
| Andere apps gesloten? | ja / nee |
| Koptelefoon (merk/type, met draad of bluetooth) | |
| Datum en tijd | |

## 1. De preview op de telefoon openen (via je eigen wifi, niets online)

De pc deelt de map via een klein serverprogramma, `serve.mjs`. Dat programma luistert niet alleen op de pc zelf
maar op alle netwerkverbindingen (er staat geen vast adres in, alleen een poort). Een telefoon op **hetzelfde
wifi** kan de preview dus openen. Je hoeft `serve.mjs` niet aan te passen.

1. Draait er al een `serve.mjs` van keno? Sluit dat venster eerst (Ctrl+C). Eén server tegelijk.
2. Open een terminal in de map `swoob-keno` en typ:
   ```
   node serve.mjs 5330
   ```
3. Zoek het adres van je pc in je wifi. Typ in een tweede terminal `ipconfig` en kijk bij de wifi-adapter naar
   **IPv4-adres**, bijvoorbeeld `192.168.1.23`.
4. Krijg je een melding van Windows Firewall over Node.js: kies **Toestaan** voor **privénetwerken**. Je wifi thuis
   moet in Windows op "Privé" staan, niet op "Openbaar".
   Komt er geen melding en laadt de telefoon niets? Open dan PowerShell **als administrator** en typ:
   ```
   New-NetFirewallRule -DisplayName "swoob-keno 5330" -Direction Inbound -Protocol TCP -LocalPort 5330 -Profile Private -Action Allow
   ```
   Na de test weer weghalen:
   ```
   Remove-NetFirewallRule -DisplayName "swoob-keno 5330"
   ```
5. Op de telefoon (zet je eigen IPv4-adres in plaats van `192.168.1.23`):

   | wat | adres op de telefoon |
   |---|---|
   | Referentie r15 (spoor 2 en 3) | `http://192.168.1.23:5330/output/REFERENCE-r15/keno-s8-motions.html` |
   | Referentie r15 met meter (spoor 3) | hetzelfde adres met `?perf=1` erachter |
   | Luisterpagina (spoor 1) | `http://192.168.1.23:5330/audio-concept-s9/index.html` |
   | Preview met geluid (spoor 1) | `http://192.168.1.23:5330/audio-concept-s9/preview-audio/index.html` |

   Open in de referentiemap het bestand `keno-s8-motions.html`, niet `index.html`: die laatste mist de map
   `vendor/` en werkt daar niet.
6. Houd de telefoon **rechtop**. Controleer dat je **40 tegels** ziet zonder te scrollen. Wacht 5 seconden tot alles
   geladen is (het bestand is ongeveer 11 MB).
7. Klaar met testen: Ctrl+C in het servervenster. Dan stopt de server.

Lukt het wifi-adres niet? Zet dan het bestand `output/REFERENCE-r15/keno-s8-motions.html` op de telefoon en open het
in de browser. Dat werkt niet op elke telefoon, en de geluidspagina's werken zo niet.

Niet gebruiken voor deze test: de oude online preview (`claude.ai/artifact/4ZC8tZokuxDk8vCE1gTmdy`). Die hoort bij
het vorige account en is niet de vaste versie r15.

## 2. De vijf stappen (dezelfde in spoor 2 en spoor 3)

| stap | wat je doet |
|---|---|
| 1 · Selecteren | Tik 5 losse tegels aan, rustig, ongeveer één per seconde. |
| 2 · Tien boten | Tik er nog 5 bij, zodat er **10 boten** liggen. Wacht dan 5 seconden en kijk naar het deinen. |
| 3 · QUICK | Druk één keer op **QUICK**. |
| 4 · CLEAR | Druk op **CLEAR**. |
| 5 · Volledige trekking | Druk op **QUICK** en dan op **PLAY FLOW**. Kijk tot het einde: 10 schoten, kisten, ronde klaar. Het bord blijft 40 tegels. |

## Spoor 1 · LUISTEREN

**Belangrijk vooraf:** de referentieversie r15 heeft **geen geluid**. Geluid zit alleen in twee andere pagina's:
- **De luisterpagina** (`audio-concept-s9/index.html`): muziek A en B, havengeluid, de acht effecten en kanon C
  los van het spel. Dezelfde pagina staat al online: https://claude.ai/artifact/2AbjqqatyGim7iaRkezbiw. Die link
  bestaat al; openen is geen nieuwe publicatie.
- **De preview met geluid** (`audio-concept-s9/preview-audio/`). Die is gebouwd op **ronde 12**, niet op r15. Wat je
  ziet kan dus afwijken van r15 (zoals het deksel, de RUSTIG-stand en het schietpunt op smalle schermen). De
  momenten waarop geluid klinkt zijn sinds ronde 12 niet veranderd. Beoordeel op deze pagina dus alleen het geluid,
  niet de beweging.

Kanon C: volgens de bestandstijden zijn de geluidsgegevens opnieuw gemaakt nadat C erin was gezet. C zou er dus in
moeten zitten. Klinkt het kanon niet als het kanon dat je koos, noteer dat.

Geluid start pas na je eerste tik. Doe alles **twee keer**: één keer via de **telefoonspeaker**, één keer via de
**koptelefoon**. Schrijf die twee apart op.

Op een iPhone: muziek en havengeluid zijn Ogg-bestanden en zijn op Safari nog nooit getest. Hoor je wel de effecten
maar geen muziek of havengeluid, noteer dat. Dat is dan een fout in het bestand, geen smaakkwestie.

**In de ingebouwde game (S10):** in de lade naast CALM zit een knop **MUSIC A / MUSIC B**. Die wisselt de muziek, en de
telefoon onthoudt je keuze. Wil je één keer een bepaalde muziek, zet dan `?music=a` of `?music=b` achter het adres. De knop en
het `?music=` stukje zijn alleen voor deze test. Ze gaan eruit voordat de game ergens gepubliceerd wordt.

**De ingebouwde game op de telefoon openen:** via een gewoon wifi-adres (`http://192.168.1.23:5330/index.html`) start de game
niet. Hij rekent zijn eerlijkheidscontrole uit met een functie die de browser alleen op een beveiligde verbinding geeft, en een
http-adres over wifi telt niet als beveiligd. De referentie r15 en de geluidspagina's hebben hier geen last van. Dit werkt wel:
- **Android, Chrome, zonder kabel:** open op de telefoon `chrome://flags`, zoek **Insecure origins treated as secure**, vul je
  eigen adres met poort in (`http://192.168.1.23:5330`), zet hem op **Enabled** en herstart Chrome. Open daarna
  `http://192.168.1.23:5330/index.html`. Zet de vlag na de test weer uit.
- **Android, met USB-kabel:** zet USB-foutopsporing aan op de telefoon, open op de pc `chrome://inspect`, kies **Port
  forwarding** en stuur poort `5330` door naar `localhost:5330`. Open op de telefoon `http://localhost:5330/index.html`.

Op een iPhone werkt geen van beide. Daar is een https-adres nodig, en dat is er nog niet.

**Meten in de game (spoor 3):** zet `?perf=1` achter het adres van de game. De meter gaat dan meteen open, met dezelfde stappen
als in de preview. Na SLUIT staat rechtsboven een knop **PERF** om hem weer te openen. Zonder `?perf=1` is er geen knop en meet er
niets. Lukt KOPIEER RESULTAAT niet, dan wordt de tekst geselecteerd: houd hem vast en kies Kopiëren. Ook de meter gaat eruit
voordat de game ergens gepubliceerd wordt.

**Waar je op let:**
1. Muziek A (gezellige haven) of B (speels avontuur)? Hoor je bij B een sprong waar het stuk opnieuw begint?
2. Havengeluid: hoor je een zacht hoog piepje rond 2 seconden en rond 18 seconden?
3. Muntgerinkel: klinkt het te "klokkerig"?
4. Kanon C tijdens de trekking (preview met geluid, stap 5): is het luid genoeg naast muziek en havengeluid?
5. Inslag: hoor je de inslag nog, of verdwijnt hij onder het volgende schot?
6. Druk op **RUSTIG** en doe stap 5 nog eens. De beweging wordt rustiger, maar het geluid moet blijven: tik bij
   kiezen, de knal, inslag en kist, en één scharnier met één klingel per ronde.

**Uitslag spoor 1**

| vraag | telefoonspeaker | koptelefoon |
|---|---|---|
| 1 · Muziek A of B, sprong bij B? | | |
| 2 · Piepje in havengeluid? | | |
| 3 · Munten te klokkerig? | | |
| 4 · Kanon C luid genoeg? | | |
| 5 · Inslag hoorbaar? | | |
| 6 · Geluid blijft bij RUSTIG? | | |
| Iets anders dat opviel | | |

## Spoor 2 · KIJKEN (op gevoel, geen getallen)

Doe spoor 2 op de referentieversie r15, **zonder** `?perf=1`, want de meter kost zelf ook een beetje rekenkracht.

**Oordeel per stap:**
- **3 = vloeiend.** Alles beweegt gelijkmatig en reageert meteen op je vinger.
- **2 = kleine hapering.** Eén of twee korte schokjes, of een iets trage reactie, maar het stoort niet.
- **1 = storend.** Meerdere schokken, iets bevriest, een tik doet eerst niets, of iets springt.

**Wat telt als hapering:** een beweging stopt heel even en springt dan verder. Of een boot of vlot staat stil en
schiet dan door. Of je tik geeft pas merkbaar later een reactie. Of de schoten komen niet in een gelijk ritme.

**Let ook op (ja/nee per stap, als het van toepassing is):** getallen goed leesbaar · niets bedekt een getal ·
bij een winst raakt het kistdeksel de rij erboven niet · schoten vanaf de linkerrand laten duidelijk zien waar ze
heen gaan.

**Uitslag spoor 2**

| stap | oordeel 1-3 | wat zag je (kort) |
|---|---|---|
| 1 · Selecteren | | |
| 2 · Tien boten | | |
| 3 · QUICK | | |
| 4 · CLEAR | | |
| 5 · Trekking | | |
| 5 met RUSTIG aan (mag je overslaan) | | |

## Spoor 3 · METEN (met meter)

1. Open de referentieversie r15 met **`?perf=1`** achter het adres (zie de tabel in hoofdstuk 1), of druk op de
   knop **PERF** in de preview.
2. Druk vóór elke stap op **START STAP n** in het meterblok, doe de stap, en druk op **STOP**.
3. Doe de vijf stappen **twee keer**. De eerste keer laadt de telefoon nog plaatjes; de tweede keer is de echte meting.
4. Druk op **KOPIEER RESULTAAT** en plak beide blokken in je bericht. Via het wifi-adres (`http://…`) staat de
   browser gewoon kopiëren niet altijd toe. De meter probeert dan een tweede manier. Zie je "kopiëren lukt niet",
   dan is de tekst al geselecteerd: houd je vinger erop en kies Kopiëren, of maak een schermafbeelding van het blok.

**Uitleg van de woorden (één regel per woord):**
- **ms** = milliseconde, een duizendste seconde.
- **p50** = de middelste meting: de helft was sneller. **p95** = 95 van de 100 metingen waren sneller, dus bijna het slechtste geval.
- **Tik → eerste beeld** = tijd van je vinger op het scherm tot het eerste beeld dat verandert.
- **Lange taak** = de telefoon is meer dan 50 ms in één keer bezig. In die tijd kan niets bewegen.
- **Beeldtijd** = tijd tussen twee beelden. Bij 60 Hz is dat 16,7 ms, bij 120 Hz 8,3 ms.
- **Gemist beeld** = een beeld dat te laat kwam: de pauze was langer dan 1,5 keer de normale beeldtijd.

**Wat de meter per stap moet tonen, en de grens:**

| meting | per stap | grens (PASS) | bron |
|---|---|---|---|
| Tikken: aantal, tik → eerste beeld p50 / p95 | stap 1-5 (knoppen tellen mee) | p50 ≤ **80 ms**, p95 ≤ **120 ms** | p50: HANDOFF §D (emulatie 45-79 ms). p95: **V64-voorstel** |
| Lange taken: aantal en langste | alle stappen | ≤ **1** per stap, geen boven **100 ms** | HANDOFF §D (≤ 1 van ~50 ms). 100 ms: **V64-voorstel** |
| Beeldtijd p50 / p95 | alle stappen | p95 ≤ **25 ms** | **V64-voorstel** |
| Gemiste beelden: aantal en % | alle stappen | ≤ **5 %** | **V64-voorstel** |
| Schermverversing (Hz), duur van de stap (s) | alle stappen | alleen ter info | — |
| Schoten: aantal, kleinste en middelste afstand tussen twee schoten | stap 5 | **10** schoten, kleinste afstand ≥ **340 ms** | S8.29 |

**V64-voorstel** betekent: een grens die de ontwerper voorstelt en die jij nog niet hebt bevestigd (vraag 7 in de
HANDOFF). We stellen die grenzen opnieuw vast na de eerste echte meting. Een voorstelgrens die niet gehaald wordt,
is een punt om te bespreken, geen afkeuring.

**Bekende punten (al gemeten, hoef je niet te melden):**
- Een tik op een tegel in de game duurt op een trage telefoon iets langer tot het beeld reageert dan in de referentie r15: in de
  test ongeveer 24 ms meer (176 tegen 152 ms bij een vier keer vertraagde processor). Het komt door de knoppen, de ladder en de
  balk rond het bord. Merk je bij het tikken echt vertraging, schrijf het dan wel op.
- In rust doet de game per beeldje iets meer werk dan de referentie (ongeveer 2,5 ms). Jouw meting met `?perf=1` beslist.
- Geluid en beeld: elk geluid wacht nu op het beeldje dat de gebeurtenis laat zien, plus één beeldje voor het scherm. Hoor je
  een klap of plons nog steeds vóór je het ziet, of juist duidelijk erna, schrijf dan op welk geluid. Dat bepaalt of het één of
  twee beeldjes moet zijn.
- Geluid uit en CALM staan nu bovenaan in de PAYTABLE-la: één tik op de la en je ziet ze, zonder scrollen.

**Uitslag spoor 3**

Plak hier het gekopieerde blok van run 1 en van run 2:

```
(run 1)

(run 2)
```

| stap | grenzen gehaald? (ja / nee / niet getest) | welke grens niet |
|---|---|---|
| 1 · Selecteren | | |
| 2 · Tien boten | | |
| 3 · QUICK | | |
| 4 · CLEAR | | |
| 5 · Trekking | | |

## Uitslag van de hele test

- **Spoor 1** geeft per vraag een antwoord, apart voor speaker en koptelefoon.
- **Spoor 2** geeft per stap een oordeel: vloeiend, klein haperen of storend.
- **Spoor 3** is PASS per stap als alle grenzen gehaald zijn en de velden in hoofdstuk 0 zijn ingevuld. Ontbreekt een
  veld, dan geldt die stap als "niet getest".
- Zeggen spoor 2 en spoor 3 iets anders (bijvoorbeeld oordeel 1 maar alle metingen PASS), dan zoeken we uit waarom.
  We kiezen dan niet een van de twee.

## Bijlage: eisen aan de meter (voor de bouwer; in r15 al gebouwd)

- Presentatie alleen. Uit zonder `?perf=1` of de PERF-knop. Het meterblok bedekt tijdens een stap geen tegels.
- Tikken op het meterblok tellen niet mee.
- Tik → beeld: Event Timing waar de browser dat heeft (Chrome). Anders de eerste beeldverversing na de tik (Safari).
  Lange taken: Long Tasks API (Chrome). Anders pauzes tussen beelden boven 50 ms (Safari). De meter zet bij elke
  waarde welke methode is gebruikt.
- Het meterblok toont ook de schermmaat, 40 tegels, turbo aan/uit en reduced motion aan/uit.
- Invulvelden voor toestel, browser + versie, batterijbesparing en laadniveau. De browsertekst mag vooraf worden
  ingevuld, maar Tim controleert hem.
- Een kopieerbaar tekstblok, bijvoorbeeld:

```
TELEFOONTEST-S9 perf v1 · run 2
toestel: … | browser: … | besparing uit: ja | lading: …% | scherm 393x852 @3x 120Hz | tegels 40 | turbo uit | RM uit
stap1 selecteren: tik n5 p50 … p95 … | lang n… max … | beeld p50 … p95 … | gemist …% | …s
stap2 tien boten: …
stap3 QUICK: …
stap4 CLEAR: …
stap5 trekking: … | schoten 10 afstand min … med …
methode: tik=EventTiming|beeld · lang=LongTasks|beeldpauze
```
