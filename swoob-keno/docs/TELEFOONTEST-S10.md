Vervangen door TELEFOONTEST-S11.md (Wi-Fi via http werkt niet: de game heeft een beveiligde verbinding nodig).

# Telefoontest S10: de echte game op je telefoon

**Echte toesteltest: NIET UITGEVOERD (stand 2026-09-28)**

**Wat je test:** de echte game (`index.html` in de map `swoob-keno`), met het nieuwe schieten, de kisten, het geluid,
TURBO en CALM erin. Niet de oude preview. De vorige test (`docs/TELEFOONTEST-S9.md`) hoort bij de vaste preview r15.

Voor Tim. Duur: ongeveer 30 minuten. Niets van deze test zet iets online: alles loopt via je eigen pc en je eigen wifi.

De test heeft drie losse sporen. Elk spoor heeft een eigen uitslagblok:
- **Spoor 1 · LUISTEREN:** hoe het klinkt, op de telefoonspeaker en op een koptelefoon.
- **Spoor 2 · KIJKEN:** wat je ziet en voelt. Een indruk, geen getallen.
- **Spoor 3 · METEN:** hoe snel de telefoon het bijhoudt, met de meter (`?perf=1`).

Houd de drie apart. Een goed oordeel in het ene spoor maakt een slecht resultaat in een ander spoor niet goed.

## 0. Vooraf invullen

| veld | invullen |
|---|---|
| Telefoonmodel | nog niet bevestigd |
| Browser + versie (Chrome: Instellingen → Over Chrome. Safari: Instellingen → Algemeen → Info → iOS-versie) | nog niet bevestigd |
| Batterijbesparing uit? (moet **uit**) | ja / nee |
| Laadniveau (liefst boven 50 %) | __ % |
| Andere apps gesloten? | ja / nee |
| Stille modus / trilstand uit? (iPhone: schakelaartje opzij) | ja / nee |
| Koptelefoon (merk/type, met draad of bluetooth) | |
| Datum en tijd | |

## 1. De game op de telefoon openen (via je eigen wifi, niets online)

1. Draait er al een `serve.mjs` van keno? Sluit dat venster eerst (Ctrl+C). Eén server tegelijk.
2. Open een terminal in de map `swoob-keno` en typ:
   ```
   node serve.mjs 5330
   ```
3. Zoek het adres van je pc. Typ in een tweede terminal `ipconfig` en kijk bij de wifi-adapter naar **IPv4-adres**,
   bijvoorbeeld `192.168.1.23`.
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
5. Open op de telefoon (met je eigen IPv4-adres): **`http://192.168.1.23:5330/`**
6. Houd de telefoon **rechtop**. Wacht 5 seconden tot alles geladen is. Controleer dat je **40 tegels** ziet zonder
   te scrollen.
7. Klaar: Ctrl+C in het servervenster. Dan stopt de server.

**Knoppen die je nodig hebt:** tegels aantikken om te kiezen · **QUICK** (kiest willekeurig) · **CLEAR** (alles weg)
· de grote knop (**PICK**, en zodra je gekozen hebt **PLAY**) · **TURBO** · **CALM** (rustige beweging) ·
**MUSIC A/B** (tijdelijke testknop) · de luidsprekerknop (geluid aan/uit).

## 2. De stappen (dezelfde in spoor 2 en spoor 3)

| stap | wat je doet |
|---|---|
| 1 · Selecteren | Tik 5 losse tegels aan, rustig, ongeveer één per seconde. |
| 2 · Tien boten | Tik er nog 5 bij, zodat er **10 boten** liggen. Wacht 5 seconden en kijk naar het deinen. |
| 3 · QUICK | Druk één keer op **QUICK**. |
| 4 · CLEAR | Druk op **CLEAR**. |
| 5 · Volledige trekking | Druk op **QUICK** en dan op **PLAY**. Kijk tot het einde: 10 schoten, kisten, ronde klaar. Het bord blijft 40 tegels. |
| 6 · Turbo | Zet **TURBO** aan en speel nog een ronde (QUICK, PLAY). Zet TURBO daarna weer uit. |
| 7 · Rustig halverwege | De knop **CALM** werkt niet tijdens een ronde. Gebruik daarom de instelling van de telefoon zelf: start een ronde en zet na ongeveer drie schoten aan: **Android:** Instellingen → Toegankelijkheid → Animaties verwijderen. **iPhone:** Instellingen → Toegankelijkheid → Beweging → Verminder beweging. Ga terug naar de game en kijk de ronde af. Zet de instelling daarna weer uit. |
| 8 · CALM vanaf het begin | Druk **tussen twee rondes** op **CALM** en speel een hele ronde. Zet CALM daarna (weer tussen rondes) uit. |

## Spoor 1 · LUISTEREN

Doe dit spoor **twee keer**: één keer via de **telefoonspeaker**, één keer via de **koptelefoon**. Schrijf ze apart op.

**Eerst:** zet het volume van de telefoon op ongeveer de helft. Tik één tegel aan. **Hoor je meteen geluid bij de
allereerste tik?** Let hier vooral op bij een iPhone: daar start geluid soms pas bij een tweede tik, of helemaal niet
als de stille modus aan staat.

**Waar je op let:**
1. **Muziek A of B:** tik op **MUSIC A** (wordt dan **MUSIC B**) en weer terug. Welke past beter? Hoor je een sprong
   of tik op het punt waar het stuk opnieuw begint?
2. **Kanon:** bij een trekking. Is het schot duidelijk genoeg naast muziek en havengeluid?
3. **Inslag:** hoor je de inslag nog, of verdwijnt hij onder het volgende schot?
4. **Deksel en klingel:** bij een winst. Hoor je het deksel open gaan, en klingelt het één keer per ronde?
5. **Turbo:** klinkt het met TURBO nog netjes, of wordt het een rommelige stapel geluid?
6. **CALM:** de beweging wordt rustiger, maar het geluid moet blijven (tik bij kiezen, het schot, inslag en kist,
   deksel met één klingel per ronde).
7. **Maximaal volume:** zet de telefoon heel even op vol. Is er iets te hard, krakend of vervormd?

**Uitslag spoor 1**

| vraag | telefoonspeaker | koptelefoon |
|---|---|---|
| 0 · Geluid bij de allereerste tik? | | |
| 1 · Muziek A of B, sprong bij het beginpunt? | | |
| 2 · Kanon duidelijk genoeg? | | |
| 3 · Inslag hoorbaar? | | |
| 4 · Deksel + één klingel per ronde? | | |
| 5 · Turbo netjes? | | |
| 6 · Geluid blijft bij CALM? | | |
| 7 · Iets te hard of vervormd op vol volume? | | |
| Iets anders dat opviel | | |

## Spoor 2 · KIJKEN (op gevoel, geen getallen)

**Oordeel per stap:**
- **3 = vloeiend.** Alles beweegt gelijkmatig en reageert meteen op je vinger.
- **2 = kleine hapering.** Eén of twee korte schokjes, of een iets trage reactie, maar het stoort niet.
- **1 = storend.** Meerdere schokken, iets bevriest, een tik doet eerst niets, of iets springt.

**Wat telt als hapering:** een beweging stopt heel even en springt dan verder. Of een boot of vlot staat stil en
schiet dan door. Of je tik geeft pas merkbaar later een reactie. Of de schoten komen niet in een gelijk ritme.

**Let ook op (ja/nee, als het van toepassing is):** getallen goed leesbaar · niets bedekt een getal · bij een winst
raakt het kistdeksel de rij erboven niet · schoten vanaf de linkerrand laten duidelijk zien waar ze heen gaan · bij
CALM: geen flitsen, geen schudden, geen munten, en de uitslag blijft duidelijk.

**Uitslag spoor 2**

| stap | oordeel 1-3 | wat zag je (kort) |
|---|---|---|
| 1 · Selecteren | | |
| 2 · Tien boten | | |
| 3 · QUICK | | |
| 4 · CLEAR | | |
| 5 · Trekking | | |
| 6 · Turbo | | |
| 7 · Rustig halverwege (telefooninstelling) | | |
| 8 · CALM vanaf het begin | | |
| Leesbaarheid van de getallen (hele test) | | |

## Spoor 3 · METEN

De game heeft een meter voor deze test: open het adres met **`?perf=1`** erachter, dus
**`http://192.168.1.23:5330/?perf=1`** (met je eigen IPv4-adres). De meter is een testhulpmiddel en gaat eruit
vóór er iets gepubliceerd wordt.

1. Druk vóór elke stap op **START STAP n** in het meterblok, doe de stap (stap 1 t/m 5 uit hoofdstuk 2), en druk op
   **STOP**.
2. Doe de vijf stappen **twee keer**. De eerste keer laadt de telefoon nog plaatjes en geluid; de tweede keer is de
   echte meting.
3. Druk op **KOPIEER RESULTAAT** en plak het blok in je bericht. Zie je "kopiëren lukt niet", dan is de tekst al
   geselecteerd: houd je vinger erop en kies Kopiëren, of maak een schermafbeelding van het blok.

Wat de woorden in het blok betekenen en welke grenzen er (als voorstel) gelden, staat in `TELEFOONTEST-S9.md`,
spoor 3. Die grenzen zijn nog niet door jou bevestigd.

Een meting die niet gedaan is, heet **"niet uitgevoerd"**, nooit "goed".

**Uitslag spoor 3**

| vraag | invullen |
|---|---|
| Gemeten met `?perf=1`? (ja / niet uitgevoerd) | |
| Gekopieerd blok van run 1 en run 2 meegestuurd? | ja / nee |
| Wat viel op (kort) | |

## Bekende punten (al bekend, hoef je niet te melden)

- Op een **nagebootste trage telefoon** (op de pc) kwamen de tijd tot het eerste beeld na een tik en de rekenkracht
  in rust hoog uit. Daarom is jouw echte telefoon belangrijk: die zegt of het echt zo is.
- Na het omzetten naar **CALM** kan het kistgeluid ongeveer **50 ms** (een twintigste seconde) na het beeld komen.
  Hoor je dat duidelijk, schrijf het dan wel op.
- Er is al een **nagebootste telefoontest** gedaan op de pc: `output/simphone-s10/RESULT.md` (NAGEBOOTST, geen echte
  telefoon). Daarin: de **allereerste tik kan stil blijven**; daar wordt aan gewerkt. Hoor je dat ook, schrijf het op.
- De knop **MUSIC A/B** is tijdelijk. Hij gaat weg zodra de muziekkeuze vastligt.

## Uitslag van de hele test

- **Spoor 1** geeft per vraag een antwoord, apart voor speaker en koptelefoon.
- **Spoor 2** geeft per stap een oordeel: vloeiend, klein haperen of storend.
- **Spoor 3** geeft het gekopieerde meterblok, of "niet uitgevoerd".
- Zeggen spoor 2 en spoor 3 iets anders, dan zoeken we uit waarom. We kiezen dan niet een van de twee.
- Pas wanneer jij dit ingevuld terugstuurt, verandert de regel bovenaan in "UITGEVOERD".
