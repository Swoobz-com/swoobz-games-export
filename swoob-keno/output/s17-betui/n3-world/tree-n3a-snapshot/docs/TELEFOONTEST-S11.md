# Telefoontest S11: de echte game op je telefoon

**Echte toesteltest: NIET UITGEVOERD (stand 2026-09-29).** Deze regel verandert pas in "UITGEVOERD" als jij het
uitslagblok onderaan hebt ingevuld en teruggestuurd.

**Wat je test:** de echte game (`index.html` in de map `swoob-keno`), met de wijzigingen van S11: de knop **CALM**
met de uitleg "Reduced motion", het schudden bij een grote winst is weg, en het inslaggeluid komt nu na het beeld
in plaats van ervoor. De oude preview test je hier niet.

**Waarom een nieuwe versie:** in `TELEFOONTEST-S10.md` stond dat je de game via wifi opent met `http://` en het
adres van je pc. Dat werkt niet. De game heeft een **beveiligde verbinding** nodig (de browser geeft de
rekenfunctie voor de eerlijkheidscontrole alleen via `https://` of via `localhost`, dat is het toestel zelf).
Via gewoon `http://` over wifi laadt de pagina wel, maar start er geen ronde.

Niets van deze test zet iets online. Alles loopt via je eigen pc, je eigen kabel of je eigen wifi.

## Kies je route

1. **Android-telefoon → Route A** (USB-kabel, geen certificaat nodig).
2. **iPhone → Route B** (https via je eigen wifi, met een testcertificaat dat je eenmalig installeert en na afloop weer verwijdert).
3. Heb je allebei? Doe ze los van elkaar en vul voor elk toestel een eigen uitslagblok in.
4. **Gebruik niet** het adres `http://<pc-adres>:5330` via wifi: daarmee start er geen ronde.
5. Staat de game open? Ga dan naar hoofdstuk 3 (knoppen), 4 (stappen), de drie sporen en het uitslagblok.

## 1. Vooraf

- Sluit een `serve.mjs` van keno die nog draait (Ctrl+C in dat venster). Er draait maar één keno-server tegelijk.
- Batterijbesparing op de telefoon **uit**, laadniveau liefst boven 50 %, andere apps dicht.
- iPhone: stille modus uit (schakelaartje opzij, of bij nieuwere iPhones de actieknop).
- Een terminal openen in de spelmap gaat zo: open PowerShell en typ
  ```
  cd "C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoob-keno"
  ```

---

## 2A. Route A · Android met een USB-kabel

**Hoe het werkt, in één zin:** de server draait op de pc, en Chrome stuurt hem via de kabel door naar de telefoon.
De telefoon ziet hem dan als `localhost`, het toestel zelf. De browser rekent dat als een beveiligde verbinding.

Je hebt nodig: Chrome op de pc, **Chrome op de telefoon**, en een USB-kabel die data doorgeeft (niet alleen laden).

### A1. Eenmalig: USB-foutopsporing aanzetten op de telefoon

USB-foutopsporing laat de pc via de kabel met Chrome op de telefoon praten.

1. Telefoon: **Instellingen → Over de telefoon**, tik **7 keer op "Buildnummer"**.
   Bij Samsung staat het onder **Over de telefoon → Software-informatie → Buildnummer**.
   Je krijgt de melding dat je nu ontwikkelaar bent (soms eerst je pincode).
2. Telefoon: **Instellingen → Systeem → Ontwikkelaarsopties** (bij Samsung: onderaan in Instellingen) →
   zet **USB-foutopsporing** aan.

De namen verschillen iets per merk. Zoek in Instellingen op "buildnummer" en "USB-foutopsporing" als je het niet
vindt.

### A2. Server starten op de pc

In de terminal (in de spelmap):
```
node serve.mjs 5330
```
**Wat je ziet:** `swoob-keno → http://localhost:5330/`. Laat dit venster open.

Vraagt Windows of Node.js op netwerken mag? Kies **Toestaan** voor privénetwerken. Voor deze route is het niet
nodig, maar dan werkt route B later ook.

### A3. Kabel aansluiten

1. Ontgrendel de telefoon en sluit de kabel aan.
2. Op de telefoon verschijnt **"USB-foutopsporing toestaan?"**. Vink **"Altijd toestaan vanaf deze computer"** aan
   en tik **Toestaan**.

### A4. Doorsturen aanzetten in Chrome op de pc

1. Open Chrome op de pc en typ in de adresbalk: `chrome://inspect/#devices`
2. **Wat je ziet:** onder "Remote Target" de naam van je telefoon. Zie je hem niet, kijk dan bij "Als het misgaat".
3. Klik **Port forwarding...** en vul in:
   - **Port:** `5330`
   - **IP address and port:** `localhost:5330`
4. Vink **Enable port forwarding** aan en klik **Done**.
5. **Laat dit tabblad open tijdens de hele test.** Sluit je het, dan stopt het doorsturen.

Heb je `adb` (Android-hulpprogramma's) op de pc geïnstalleerd, dan mag in plaats van A4 ook:
`adb reverse tcp:5330 tcp:5330`. Op deze pc staat `adb` nu niet, dus gebruik A4.

### A5. De game openen op de telefoon

1. Open **Chrome** op de telefoon en typ precies: **`http://localhost:5330/`**
   (voor spoor 3 later: `http://localhost:5330/?perf=1`)
2. Houd de telefoon **rechtop** en wacht 5 seconden. **Wat je ziet:** de haven met **40 tegels**, zonder scrollen.
3. Snelle controle: tik 1 tegel aan, druk **QUICK** en dan **PLAY**. Er start een ronde met schoten. Lukt dat,
   dan werkt de route.

**Optioneel, de verbinding zeker weten:** in `chrome://inspect` op de pc staat nu onder je telefoon de pagina
`localhost:5330`. Klik op **inspect**. Er opent een venster met je telefoonscherm. Kies bovenin **Console**,
typ `isSecureContext` en druk Enter. Je moet `true` zien (true betekent: beveiligde verbinding). Dit venster gebruik je
ook in spoor 3.

### A6. Klaar

Ctrl+C in het servervenster. Daarna mag je het `chrome://inspect`-tabblad sluiten en de kabel losmaken.
USB-foutopsporing mag je weer uitzetten (Ontwikkelaarsopties → USB-foutopsporing uit).

### Als het misgaat (route A)

| wat je ziet | wat je doet |
|---|---|
| De telefoon staat niet in `chrome://inspect` | Ontgrendel de telefoon en kijk of de melding "USB-foutopsporing toestaan?" nog wacht. Probeer een andere kabel (veel kabels laden alleen). Trek de kabel los en sluit hem opnieuw aan. Kijk of op de pagina "Discover USB devices" aangevinkt staat. Samsung: installeer de Samsung USB-driver op de pc. |
| Telefoon zegt "Deze site is niet bereikbaar" bij `localhost:5330` | Het doorsturen staat niet aan: is het `chrome://inspect`-tabblad nog open en staat "Enable port forwarding" aan? Draait de server nog (servervenster open, geen foutmelding)? Gebruik je **Chrome** op de telefoon? |
| De pagina laadt, maar een ronde start niet | Je zit niet op een beveiligde verbinding. Kijk of het adres precies `http://localhost:5330/` is en niet het adres van je pc (`192.168...`). Controleer met `isSecureContext` (A5). |
| Eerst werkte het, nu ineens niet meer | Is het `chrome://inspect`-tabblad dicht gegaan, of de kabel los? Open het tabblad opnieuw (het doorsturen onthoudt zijn instelling) en herlaad de pagina op de telefoon. |
| Terminal zegt `EADDRINUSE` | Er draait al een server op 5330. Sluit dat andere venster (Ctrl+C) en start opnieuw. |

---

## 2B. Route B · iPhone via https over je eigen wifi

**Hoe het werkt, in één zin:** de server op de pc praat `https://` (beveiligd). Daarvoor maakt hij een eigen
**testcertificaat**, een digitaal bewijs dat de verbinding echt van jouw pc komt. Je iPhone kent dat bewijs niet
vanzelf. Daarom installeer je eenmalig het "stempel" waarmee het gemaakt is (het **CA-certificaat**) en zet je
het vertrouwen aan. Na de test haal je het weer weg.

Je hebt nodig: de pc en de iPhone op **hetzelfde thuisnetwerk** (pc met kabel of wifi aan dezelfde router is goed;
een gastnetwerk werkt meestal niet), en Safari op de iPhone.

### B1. Server starten op de pc

In de terminal (in de spelmap):
```
node serve.mjs 5343 --https
```
De eerste keer maakt hij het testcertificaat. Daarvoor gebruikt hij `openssl` uit Git voor Windows (staat op
deze pc). **Wat je ziet** (jouw adressen kunnen anders zijn):
```
swoob-keno (https, LOCAL PHONE TEST ONLY) → https://localhost:5343/
  phone on the same Wi-Fi: https://192.168.178.82:5343/   (Ethernet)
  phone on the same Wi-Fi: https://172.29.208.1:5343/   (vEthernet (WSL (Hyper-V firewall)))
  certificate folder (outside the game, never publish): C:\Users\Erstr\.swoob-keno-https  [created now]
  iPhone: install C:\Users\Erstr\.swoob-keno-https\ca.crt once (or open https://192.168.178.82:5343/__keno-ca.crt), then trust it
  Windows may ask to allow node.js on private networks: allow it, or the phone cannot connect.
```
- **Gebruik de regel die met `192.168.` begint** (de bovenste "phone on the same Wi-Fi"-regel). Een regel met
  `vEthernet`, `WSL` of `Hyper-V` is een virtuele netwerkkaart binnen de pc: die werkt niet voor de telefoon.
- `[created now]` zie je alleen als er net iets nieuw gemaakt is. Verandert het adres van je pc, dan maakt de
  server bij de volgende start vanzelf een nieuw servercertificaat. Het stempel op je iPhone blijft dan geldig.
- In de map `C:\Users\Erstr\.swoob-keno-https` staat ook een geheime sleutel (`ca.key`). **Deel die map nooit en
  zet hem nergens online.** Hij staat bewust buiten de spelmap.

Laat dit venster open.

### B2. Windows Firewall

Vraagt Windows of **node.js** op netwerken mag? Kies **Toestaan** voor **privénetwerken**. Je thuisnetwerk moet in
Windows op "Privé" staan, niet op "Openbaar" (Instellingen → Netwerk en internet → je verbinding → Netwerkprofiel).

Komt er geen vraag en bereikt de iPhone de pc niet (B3 laadt niet)? Open PowerShell **als administrator** en typ:
```
New-NetFirewallRule -DisplayName "swoob-keno 5343" -Direction Inbound -Protocol TCP -LocalPort 5343 -Profile Private -Action Allow
```
Na de test weer weghalen (ook als administrator):
```
Remove-NetFirewallRule -DisplayName "swoob-keno 5343"
```

### B3. Het stempel (CA-certificaat) op de iPhone zetten

1. iPhone: wifi aan, verbonden met hetzelfde thuisnetwerk als de pc.
2. Open **Safari** en typ het adres uit de terminal, met `/__keno-ca.crt` erachter, bijvoorbeeld:
   **`https://192.168.178.82:5343/__keno-ca.crt`**
3. Safari waarschuwt **"Deze verbinding is niet privé"** (Engels: "This Connection Is Not Private"). Dat klopt:
   de iPhone kent het stempel nog niet. Tik **Toon details** ("Show Details") → **bezoek deze website** ("visit this
   website") → bevestig **Bezoek website**. Doe dit alleen voor je eigen pc-adres.
4. **Wat je ziet:** "Deze website probeert een configuratieprofiel te downloaden" → tik **Sta toe** ("Allow") →
   "Profiel gedownload" → **Sluit**.

**Lukt stap 4 niet** (er komt geen profielvraag): stuur het bestand
`C:\Users\Erstr\.swoob-keno-https\ca.crt` naar jezelf (bijvoorbeeld per mail) en open de bijlage op de iPhone in
de app Mail of Bestanden. Stuur **alleen** `ca.crt`, nooit `ca.key`. (AirDrop kan vanaf een Windows-pc niet.)

### B4. Het profiel installeren

1. iPhone: **Instellingen**. Bovenaan staat **"Profiel gedownload"**. Staat het er niet: **Instellingen → Algemeen →
   VPN en apparaatbeheer** ("VPN & Device Management").
2. Tik op **SWOOB KENO local test CA** → **Installeer** → pincode → **Installeer** (je krijgt een waarschuwing over een
   rootcertificaat, dat klopt) → **Gereed**.

### B5. Het vertrouwen aanzetten (deze stap wordt vaak vergeten)

1. **Instellingen → Algemeen → Info** ("About"), helemaal naar beneden → **Certificaatvertrouwensinstellingen**
   ("Certificate Trust Settings").
2. Zet de schakelaar bij **SWOOB KENO local test CA** aan → **Ga door**.

### B6. De game openen

1. Safari: **`https://192.168.178.82:5343/`** (jouw adres uit de terminal, met `https://`).
   Voor spoor 3 later: `https://192.168.178.82:5343/?perf=1`
2. **Wat je ziet:** geen waarschuwing meer, de haven met **40 tegels** zonder scrollen. Houd de telefoon **rechtop**
   en wacht 5 seconden.
3. Snelle controle: tik 1 tegel aan, druk **QUICK** en dan **PLAY**. Er start een ronde met schoten.

### B7. Na de test (belangrijk)

1. **Profiel weghalen van de iPhone:** Instellingen → Algemeen → VPN en apparaatbeheer → **SWOOB KENO local test CA**
   → **Verwijder profiel**. Zolang het erop staat, vertrouwt de iPhone alles wat met dat stempel gemaakt is.
2. Ctrl+C in het servervenster.
3. Firewallregel gemaakt in B2? Haal hem weg met `Remove-NetFirewallRule` (zie B2).
4. De map `C:\Users\Erstr\.swoob-keno-https` mag blijven staan voor een volgende test, of je gooit hem weg. Een
   volgende keer maakt de server dan een nieuw stempel en installeer je dat opnieuw (B3 t/m B5).

### Als het misgaat (route B)

| wat je ziet | wat je doet |
|---|---|
| Terminal: `openssl not found` | Git voor Windows ontbreekt. Installeer het, of geef het pad naar `openssl.exe` op via de omgevingsvariabele `OPENSSL`. |
| Terminal: `no Wi-Fi/LAN IPv4 address found` | De pc zit niet op het netwerk. Verbind hem en start de server opnieuw. |
| Terminal: `EADDRINUSE` | Er draait al iets op 5343. Sluit dat venster, of kies een ander nummer (bijvoorbeeld `5344`) en gebruik dat nummer dan overal. |
| iPhone: "Safari kan de pagina niet openen" of de pagina blijft laden | Zit de iPhone op hetzelfde thuisnetwerk (niet op een gastnetwerk, niet op mobiele data)? Gebruik je de `192.168.`-regel, niet `vEthernet`? Draait de server nog? Firewall: zie B2 (Toestaan, netwerk op Privé, of de regel toevoegen). |
| Na B5 nog steeds "Deze verbinding is niet privé" op de game | Staat de schakelaar in B5 echt aan? Typ je precies het adres uit de terminal? Heeft de pc intussen een ander adres, start dan de server opnieuw en gebruik het nieuwe adres. **Klik de waarschuwing voor de game zelf niet weg**; zet eerst het vertrouwen aan. |
| De pagina laadt, maar een ronde start niet | Je zit niet op een beveiligde verbinding. Staat er `https://` voor het adres (niet `http://`)? Zie je een slotje en geen waarschuwing? |
| Geen profielvraag bij B3 | Gebruik de mail- of Bestanden-route onder B3. |

---

## 3. De knoppen die je nodig hebt

- Tegels aantikken om te kiezen · **QUICK** (kiest willekeurig) · **CLEAR** (alles weg) · de grote knop (**PICK**,
  en zodra je gekozen hebt **PLAY**) · **TURBO**.
- Achter het tabje **PAYTABLE** aan de zijkant, in de bovenste rij: de luidsprekerknop (geluid aan/uit), **CALM ·
  Reduced motion** (rustige beweging aan/uit) en **MUSIC A / MUSIC B** (tijdelijke testknop).
- **CALM** werkt alleen **tussen twee rondes**; tijdens een ronde doet hij niets. De game onthoudt CALM, dus zet
  hem na de test weer uit.

## 4. De stappen (dezelfde in spoor 2 en spoor 3)

| stap | wat je doet |
|---|---|
| 1 · Selecteren | Tik 5 losse tegels aan, rustig, ongeveer één per seconde. |
| 2 · Tien boten | Tik er nog 5 bij, zodat er **10 boten** liggen. Wacht 5 seconden en kijk naar het deinen. |
| 3 · QUICK | Druk één keer op **QUICK**. |
| 4 · CLEAR | Druk op **CLEAR**. |
| 5 · Volledige trekking | Druk op **QUICK** en dan op **PLAY**. Kijk tot het einde: 10 schoten, kisten, ronde klaar. Het bord blijft 40 tegels. |
| 6 · Turbo | Zet **TURBO** aan en speel nog een ronde (QUICK, PLAY). Zet TURBO daarna weer uit. |
| 7 · Rustig halverwege | Start een ronde en zet na ongeveer drie schoten de instelling van de telefoon aan. **Android:** Instellingen → Toegankelijkheid → Animaties verwijderen. **iPhone:** Instellingen → Toegankelijkheid → Beweging → Verminder beweging. Ga terug naar de game en kijk de ronde af. Zet de instelling daarna weer uit. |
| 8 · CALM vanaf het begin | Open **PAYTABLE**, druk **tussen twee rondes** op **CALM · Reduced motion** en speel een hele ronde. Zet CALM daarna (weer tussen rondes) uit. |

## Spoor 1 · LUISTEREN

Doe dit spoor **twee keer**: één keer via de **telefoonspeaker**, één keer via de **koptelefoon**. Schrijf op of de
koptelefoon **met draad** of **bluetooth** is. Bluetooth maakt geluid altijd iets later; daarom houden we het apart.

**Eerst:** volume op ongeveer de helft. Tik één tegel aan. **Hoor je meteen geluid bij de allereerste tik?**

**Waar je op let:**
1. **Muziek A of B:** tik op **MUSIC A** (wordt dan **MUSIC B**) en weer terug. Welke past beter? Hoor je een
   sprong of tik op het punt waar het stuk opnieuw begint?
2. **Kanon:** is het schot duidelijk genoeg naast muziek en havengeluid?
3. **Inslag, nieuw in S11:** het inslaggeluid wordt nu pas gestart als het beeld van de inslag er al staat. Het
   mag dus iets **na** het beeld komen, maar **nooit ervoor**. Op de pc was dat ongeveer een twintigste seconde
   later. Vraag: komt het geluid **vóór** het beeld, **tegelijk**, **net erna**, of **duidelijk te laat**?
4. **Ontbrekende inslag:** valt er ooit een inslaggeluid helemaal weg? Let vooral op bij TURBO.
5. **Deksel en klingel:** bij een winst. Hoor je het deksel opengaan, en klingelt het één keer per ronde?
6. **Turbo:** klinkt het met TURBO nog netjes, of wordt het een rommelige stapel geluid?
7. **CALM:** de beweging wordt rustiger, maar het geluid moet blijven (tik bij kiezen, schot, inslag en kist,
   deksel met één klingel per ronde).
8. **Maximaal volume:** zet de telefoon heel even op vol. Is er iets te hard, krakend of vervormd?

## Spoor 2 · KIJKEN (op gevoel, geen getallen)

**Oordeel per stap uit hoofdstuk 4:**
- **3 = vloeiend.** Alles beweegt gelijkmatig en reageert meteen op je vinger.
- **2 = kleine hapering.** Eén of twee korte schokjes, of een iets trage reactie, maar het stoort niet.
- **1 = storend.** Meerdere schokken, iets bevriest, een tik doet eerst niets, of iets springt.

**Wat telt als hapering:** een beweging stopt heel even en springt dan verder. Een boot of vlot staat stil en schiet
dan door. Je tik geeft pas merkbaar later een reactie. De schoten komen niet in een gelijk ritme.

**Let ook op (ja/nee):**
- Getallen goed leesbaar, en niets bedekt een getal.
- Bij een winst raakt het kistdeksel de rij erboven niet.
- Schoten vanaf de linkerrand laten duidelijk zien waar ze heen gaan.
- **Nieuw in S11:** bij elke winst blijven het bord en de knoppen **stil**. Zie je ooit iets schudden, schrijf het op.
- **Nieuw in S11:** is de tekst "Reduced motion" onder CALM goed leesbaar, en kun je zien of CALM aan of uit staat?
- Bij CALM: geen flitsen, geen schudden, geen munten, en de uitslag blijft duidelijk.

## Spoor 3 · METEN

**3a. De PERF-meter.** Open het adres met `?perf=1` erachter:
- Route A: `http://localhost:5330/?perf=1`
- Route B: `https://<jouw 192.168-adres>:5343/?perf=1`

Onderin verschijnt een meterblok. Het is een testhulpmiddel en gaat eruit vóór er iets gepubliceerd wordt. (Het blok
noemt zichzelf "TELEFOONTEST-S9"; dat is de naam van de meter, geen fout.)
1. Vul in het blok toestel, browser, besparing en lading in. Kies **run 1**.
2. Druk vóór elke stap op **START STAP n**, doe stap 1 t/m 5 uit hoofdstuk 4, en druk op **STOP**.
3. Kies **run 2** en doe de vijf stappen nog een keer. De eerste keer laadt de telefoon nog plaatjes en geluid; de
   tweede keer is de echte meting.
4. Druk op **KOPIEER RESULTAAT** en plak het in het uitslagblok. Zie je "kopiëren lukt niet", dan is de tekst al
   geselecteerd: houd je vinger erop en kies Kopiëren, of maak een schermafbeelding. **SLUIT** verbergt het blok;
   de kleine knop **PERF** haalt het terug.

**3b. De geluidsvertraging van de telefoon.** Dit is hoe lang het duurt tussen het moment dat de browser een geluid
afspeelt en het moment dat het uit de speaker of koptelefoon komt. Hoe groter dit getal, hoe later het inslaggeluid
na het beeld komt (zie spoor 1, punt 3). De PERF-meter meet dit niet; je leest het zo af:

- **Route A (Android):** tik eerst één tegel aan (dan staat het geluid aan). Open op de pc het **inspect**-venster
  (zie A5) → **Console**, typ deze regel en druk Enter:
  ```
  (s => 'ctx ' + s.ctx + ' | output ' + Math.round(1000 * (s.outputLatency || 0)) + ' ms | base ' + Math.round(1000 * (s.baseLatency || 0)) + ' ms')(KenoAudio.state())
  ```
  Je ziet iets als `ctx running | output 40 ms | base 10 ms` (dat voorbeeld komt van de pc, niet van een telefoon).
  Plak je de regel in plaats van hem te typen, dan vraagt Chrome je de eerste keer om `allow pasting` te typen.
  Doe het **twee keer**: met de telefoonspeaker, en met je koptelefoon aangesloten (ververs na het aansluiten de
  pagina, tik een tegel aan, en typ de regel opnieuw).
  Staat er `ctx suspended`? Tik nog een tegel aan en probeer opnieuw.
- **Route B (iPhone):** zonder Mac kun je dit getal niet aflezen. Vul in: **"niet gemeten (iPhone)"**.
  Heb je wel een Mac: iPhone Instellingen → Safari → Geavanceerd → **Webinspector** aan, iPhone met kabel aan de
  Mac, op de Mac Safari → menu **Ontwikkel** → je iPhone → de keno-pagina → Console, en dezelfde regel. Komt er
  `output 0 ms` uit, dan geeft Safari dit getal waarschijnlijk niet door: schrijf het zo op.

**3c. De beeldvertraging van de telefoon (S11, codotty).** Het inslaggeluid wacht tot het beeld klaar is en speelt dan
50 ms later (`PRESENT_MS` in de game). Dat klopt alleen als de telefoon een klaar beeld binnen 50 ms laat zien. Dit
meet dat:

- **Route A (Android):** in hetzelfde **Console**-venster als 3b deze regel, Enter, en wacht twee tellen:
  ```
  (()=>{const r=[];let n=0;new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(e.identifier[0]==='t')r.push(e.renderTime-parseFloat(e.identifier.slice(1)))})).observe({type:'element'});const f=ts=>{const d=document.createElement('div');d.setAttribute('elementtiming','t'+ts);d.textContent='.';d.style.cssText='position:fixed;left:0;bottom:0;font:8px monospace;color:#fff';document.body.appendChild(d);if(++n<60)requestAnimationFrame(f);else setTimeout(()=>{r.sort((a,b)=>a-b);console.log('beeld na frame: mediaan '+Math.round(r[r.length>>1])+' ms | p95 '+Math.round(r[Math.floor(r.length*.95)])+' ms | max '+Math.round(r[r.length-1])+' ms | n '+r.length)},500)};requestAnimationFrame(f)})()
  ```
  Je ziet iets als `beeld na frame: mediaan 13 ms | p95 15 ms | max 16 ms | n 60` (dat voorbeeld komt van de pc).
  Doe het twee keer. **Staat de max boven 50 ms? Meld het:** dan moet `PRESENT_MS` omhoog.
- **Route B (iPhone):** Safari heeft dit meetinstrument niet. Vul in: **"niet gemeten (iPhone)"**.

Een meting die niet gedaan is, heet **"niet gemeten"** of **"niet uitgevoerd"**, nooit "goed".

## Bekende punten (hoef je niet te melden)

- Het inslaggeluid komt nu bewust iets **na** het beeld (jouw keuze: liever iets te laat dan te vroeg). Op de pc
  was dat ongeveer 45 tot 50 ms, een twintigste seconde. Die pc-meting was op een drukke pc, dus nog niet
  definitief. Op de telefoon hangt het af van de geluidsvertraging uit 3b. **Wel melden:** een geluid dat vóór
  het beeld komt, of dat duidelijk te laat voelt.
- Een inslag-, kist-, zink- of deksel-geluid wordt niet meer weggelaten omdat het vorige van dezelfde soort nog klinkt
  (S11b/S11t9). Dit is een meting, geen luisterresultaat (niemand heeft geluisterd): in de logica-controle van verotty
  s11-t9 (`swoobz-archive/keno-s11b-verify2/`, 61 spelrondes op de pc: normaal, turbo en CALM, 1x en 4x, ook met
  haperingen) is elk van die geluiden gestart, 0 weggevallen, en haalde elk volgens de meting minstens 50 % van zijn
  energie en zijn hardste moment (dat noemen we daar "gehoord"). Er blijven vier manieren waarop zo'n geluid nog kan
  wegvallen: (1) het komt meer dan 100 ms na zijn beeld aan de beurt (`dropped-stale`); (2) er vallen 5 of meer geluiden van
  precies dezelfde soort in hetzelfde beeldje, bijvoorbeeld vijf treffers die na een hapering samen in beeld komen: de
  eerste vier klinken 30 ms na elkaar, het vijfde en de volgende vallen weg (`dropped-burst`). Sinds S14 (2026-10-02)
  telt de module per beeldje; een geluid van een landing in een VOLGEND beeldje valt nooit door deze regel weg. Sinds
  S14 r2-r4 (2026-10-03) geeft de game zelf mee bij welk beeldje een geluid hoort: voor een treffer is dat het beeldje
  waarin de landing te zien was, voor alle treffers van die landing hetzelfde, ook als hun inslag-animatie werd
  ingeruild (meer dan drie landingen in één beeldje). Moet zo'n geluid wachten om niet samen te vallen met het
  vorige, dan klinkt het hooguit 100 ms later dan zonder wachten, altijd ná de eerdere geluiden van dezelfde soort,
  en dat loopt niet op. Alle geluiden van die soort die nog niet begonnen zijn, worden in gelijke stappen verdeeld
  over de ruimte binnen hun 100 ms. Bij volle beeldjes achter elkaar zitten ze dan 12 tot 29 ms uit elkaar; komt een
  hele ronde tegelijk binnen (na een hapering), dan 9 tot 11 ms. Gemeten: in 4000 willekeurige patronen minstens
  11,6 ms; in echte rondes met tien treffers was het kleinste gemeten 22,4 ms (8 rondes, maker) en 20,3 ms (14
  rondes, verotty): dat zijn steekproeven, geen ondergrens. Als de eerste geluiden al klinken, kan de ruimte voor
  de rest kleiner zijn; daar is geen vaste ondergrens. Ze spelen wel en tellen mee, maar klinken versmolten, niet
  als losse tikken. **Besluit van Tim, 2026-10-06 (1A), over de versmolten geluiden:** bij geluiden van opeenvolgende beeldjes mogen
  behouden geluiden van dezelfde soort dichter dan 30 ms bij elkaar liggen (gemeten 9 tot 29 ms uit elkaar; minimum
  11,6 ms in 4000 willekeurige patronen, `output/s14-burst-verify/VERDICT-r5.md` regel 69; in echte rondes het
  kleinste gemeten 20,3 ms, `VERDICT-r4.md` regel 41: een steekproef). Voorrang heeft gelijkloop met het beeld; geen
  oplopende vertraging (gemeten: de grootste verschuiving van een behouden geluid ten opzichte van zijn bedoelde tijd, dat
  is zijn beeldje plus de tabelverschuiving, was hoogstens 100 ms in 16 echte runs, `VERDICT-r5.md` regel 70; "binnen
  100 ms na hun beeld" is de formulering van jouw vraag). Dit is een vastgelegd besluit, geen
  luisterresultaat. (Tot S14 keek de module naar tijd: meer dan
  100 ms uitstel = weg, ook bij een volgend beeldje.); (3) alle 12 geluidsplekken
  (24 in turbo) zijn vol en er is geen landing-, kist-, zink- of deksel-geluid meer om weg te draaien
  (`dropped-global`); (4) de audio is er nog niet of staat stil, bijvoorbeeld nadat de browser het geluid pauzeerde
  na een gesprek of schermvergrendeling: `not-ready` (geluidsdata of audio nog niet klaar), `dropped-queue` (meer
  dan 16 geluiden wachten op het weer aanzetten) of `dropped-suspended` (het weer aanzetten duurde langer dan 250 ms
  na het geluid). Op de pc gebeurde in de geteste rondes geen van de vier; op een echte telefoon is (4) niet getest.
  **Besluit van Tim, 2026-10-01, over (2) `dropped-burst`:** "Akkoord als begrensde noodoplossing: wanneer meer dan vier
  geluiden van precies dezelfde soort in hetzelfde beeldje vallen, mag de vijfde vervallen om de mix beheersbaar te
  houden. Dit is geen toestemming om geluiden bij afzonderlijke, opeenvolgende landingen weg te laten. Houd deze
  uitzondering zichtbaar in de tellingen en documentatie." Zo werkt de module sinds S14 (`audio-concept-s9/MODULE.md` §7.10).
  `dropped-burst` blijft een eigen getal in elke telling, per soort geluid, en wordt nooit bij "gestart" of bij een
  andere reden van wegvallen opgeteld. Mis je bij een losse, volgende landing een geluid, dan valt dat buiten dit
  besluit: meld het.
  Twee gelijke geluiden vlak na elkaar klinken kort samen (het oudere wordt pas na zijn hardste moment weggedraaid),
  tot 3,4 dB harder dan één geluid (gemeten op de geluidsbestanden), binnen de ruimte op de uitgang: −1,86 dBTP in het
  slechtste geval van onze eigen simulatie (`headroom_sim_s11b.py`, geval `turbo_stall_choke_B_max` in
  `swoobz-archive/keno-s11b-audio/headroom-t9.txt`) en −2,13 dBTP in het model van verotty, grens −1,0. Sinds S14
  laat de module geluiden van opeenvolgende beeldjes niet meer weg, dus er kunnen meer gelijke geluiden tegelijk
  klinken. Dat is opnieuw doorgerekend (`audio-concept-s9/MODULE.md` §7.10; de uitvoer staat in
  `output/s14-burst-r2-headroom/` voor r2, `output/s14-burst-r3-headroom/` voor r3 en `output/s14-burst-r4-headroom/` voor r4 en `output/s14-burst-r5-evidence/` voor r5):
  - Hele turborondes: hoogstens −1,60 dBTP, net als voor S14. In S14 r1 mat verotty hetzelfde slechtste geval
    (`output/s14-burst-verify/VERDICT.md` §4), en als slechtste vaste uitbarsting −2,35 dBTP.
  - Met de verdeling van S14 r2 gaven tien treffers waarvan landing, kist en wrak in drie beeldjes na elkaar
    verschijnen op 60 Hz −1,38 dBTP (standaardstand −1,97, binnen de grens) en **op 240 Hz −0,17 dBTP (standaardstand
    −0,49): 0,83 dB boven de grens van −1,0**. verotty haalde dat geval niet in 12 echte rondes met tien treffers op
    een scherm van 240 Hz-klasse (slechtste echte ronde −4,17 dBTP), maar kon niet bewijzen dat het onbereikbaar is.
  - Met de verdeling van S14 r4/r5 (alle geluiden die nog niet begonnen zijn in gelijke stappen) komt hetzelfde geval
    op 50 tot 360 Hz uit tussen −1,57 en −3,95 dBTP, en als de drie beeldjes tegelijk binnenkomen tussen −1,35 en −5,33
    (twee volgordes van de geluiden; 120 doorrekeningen voor de krappe gevallen). Bronnen: −1,35 is 360 Hz, volgorde
    "blokken" (`output/s14-burst-r4-headroom/det_tp_r4.txt` regel 25, 24 doorrekeningen; `output/s14-burst-r5-evidence/deep120.txt`
    regel 15, 120 doorrekeningen); −5,33 is 360 Hz, volgorde "afgewisseld" (`output/s14-burst-r4-headroom/det3i_tp.txt`
    regel 14, 24 doorrekeningen). Hele rondes: hoogstens −1,60 dBTP.
    **Aanvaard door Tim op 2026-10-06 — vaste uitzondering bij maximale schuiven; het budget blijft −1,0 dBTP:** komen
    de twaalf geluiden van elk beeldje op precies hetzelfde moment binnen (0 ms ertussen; landing, kist en wrak, drie
    beeldjes tegelijk, volle uitbarsting, 60 Hz), dan komt het geval uit op −0,88 dBTP bij alle schuiven vol, 0,12 dB
    boven de grens (standaardstand −3,10, binnen; `VERDICT-r5.md` regel 22). Dat komt doordat landing, kist en wrak dan
    in de pas lopen; met 0,25 ms ertussen is het −2,16 (`VERDICT-r5.md` regel 23). Het is in 16 echte runs niet gezien
    (0 van 16, `VERDICT-r5.md` regel 47; eerder 22 echte rondes), maar ook niet uit te sluiten (`VERDICT-r5.md` regel 48:
    een kans per run onder ongeveer 19 % is niet uitgesloten). Het besluit: een vaste, vastgelegde uitzondering voor dit
    uiterste geval bij maximaal volume (gemeten: het slechtste van 120 doorrekeningen is −0,88 dBTP, dus onder 0 dBFS true
    peak in de gemeten doorrekeningen; "geen clipping" is de formulering in jouw vraag, `HANDOFF.md` regel 34, en geldt hier alleen
    voor dit gemeten geval); geen extra versterkingsverandering en geen nieuw mechanisme
    voor afstand tussen soorten geluid. Het normale budget blijft −1,0 dBTP. Jouw besluit 1A over de versmolten
    geluiden staat hierboven.
  - Meer werk per uitbarsting: de module zet een geluid dat nog niet begon soms opnieuw op een andere plek. Bij tien
    treffers op 240 Hz waren dat 31 keer (verotty); hoogstens 45 bij tien geluiden van één soort. Nooit een geluid dat
    al klinkt.
  - Safari en Firefox: meldt een browser de geluidsvertraging niet (geen `baseLatency` en geen `outputLatency`), dan
    houdt de module maar één blokje van 2,7 ms marge aan voordat hij een geluid verzet. In de nagebootste test (de hoofdklok loopt
    5,4 of 10,67 ms achter, geen vertraging gemeld) was een verzet geluid dan al begonnen bij ongeveer 2 % van de stops
    bij 5,4 ms (334 van 18.052) en ongeveer 6 % bij 10,67 ms (1188 van 18.720; drie patronen samen, `VERDICT-r5.md` regel 56). Daarnaast, bij 10,67 ms vertraging van de hoofdklok en geen enkele gemelde latency, 7 % in een
    60 Hz-stroom van 30 beeldjes met vier treffers (1068 van 15.240 stops) en 11 % in vier treffers plus zes losse (120 van
    1080 stops). Dat zijn de figuren van de r4-fase (`VERDICT-r5.md` regel 82, daar "r4 stub"); dezelfde tellingen staan
    in `output/s14-burst-r5-evidence/race5.out` regels 22 en 23. In
    echte Chrome met beide vertragingen op 0 gezet kwam geen enkel geluid na zijn begin (0 van 1035 stops; wel 1 stop binnen
    3 ms van zijn begin, kleinste marge 2,93 ms; `VERDICT-r5.md` regel 63). Niet getest op een echte Safari of Firefox; hoor je een klikje of een
    dubbele tik bij veel treffers tegelijk, meld het.
  - Een geval met 80 treffers in 20 beeldjes zou ook boven de grens komen, maar kan niet voorkomen: een ronde heeft
    hoogstens 10 treffers, dus hoogstens 10 geluiden van één soort.
  Valt er toch een geluid weg, of klinkt een landing ingekort of te hard, meld het dan.
- **Na een hapering kan een geluid iets later komen dan de meetgrens.** Jouw besluit van 2026-10-01 (de vastgelegde
  tekst staat in `audio-concept-s9/MODULE.md` §7.9, "TIM RULING (2026-10-01), stall"): de gemeten 3 tot 17 ms extra
  aan de late kant bij haperingen is voorlopig geaccepteerd als vastgelegd restpunt. Dat akkoord geldt niet voor
  grotere afwijkingen en niet voor vertraging in normaal, ongestoord spel. De werkelijke vertraging ten opzichte van
  het zichtbare beeld wordt gerapporteerd, en de testgrenzen worden niet verhoogd om het groen te maken. Gemeten
  op de pc (`swoobz-archive/keno-s11b-final/gate-t3.txt`, regels 272 en 277): in de twee nagetrokken haperingsgevallen kwam het slechtste geluid 15,1 en 16,9 ms later dan de grens plus de hapering
  (het hele vastgelegde bereik is 3 tot 17 ms; het is in deze ronde niet opnieuw gemeten). De grenzen zijn niet
  verhoogd. Merk je op de telefoon dat een geluid na een hapering duidelijk te laat komt, of dat het ook zonder
  hapering te laat klinkt, meld dan hoe laat het voelt. Dat valt buiten dit akkoord.
- Uit de nagebootste telefoontest op de pc (`output/simphone-s10/RESULT.md`, geen echte telefoon): de allereerste
  tik kan stil blijven. Hoor je dat ook, schrijf het op.
- **MUSIC A/B** en de **PERF-meter** (`?perf=1`) zijn tijdelijke testhulpmiddelen. Ze gaan eruit vóór er iets
  gepubliceerd wordt.

## Uitslagblok (kopieer dit, vul in, stuur terug)

Een vraag die je niet gedaan hebt: vul **"niet gedaan"** in.

```
TELEFOONTEST-S11 · uitslag · status: UITGEVOERD door Tim op <datum en tijd>

TOESTEL
toestel (merk en model):
Android- of iOS-versie:
browser + versie (Chrome: Instellingen → Over Chrome · Safari: iOS-versie):
route: A (Android kabel) / B (iPhone https)
beveiligde verbinding gecontroleerd: A: isSecureContext = true / B: geen waarschuwing, slotje / niet gecontroleerd
batterijbesparing uit: ja / nee      lading: __ %      andere apps dicht: ja / nee
koptelefoon (merk/type):                          met draad / bluetooth
problemen bij het opzetten van de route (welke stap, wat zag je):

SPOOR 1 · LUISTEREN                        speaker | koptelefoon
0 geluid bij de allereerste tik:                   |
1 muziek A of B, sprong bij het beginpunt:         |
2 kanon duidelijk genoeg:                          |
3 inslag vóór / tegelijk / net erna / te laat:     |
4 valt er ooit een inslag weg (bij welke stap):    |
5 deksel + één klingel per ronde:                  |
6 turbo netjes:                                    |
7 geluid blijft bij CALM:                          |
8 iets te hard of vervormd op vol volume:          |
iets anders:

SPOOR 2 · KIJKEN (3 vloeiend · 2 kleine hapering · 1 storend, plus kort wat je zag)
1 selecteren:
2 tien boten:
3 QUICK:
4 CLEAR:
5 trekking:
6 turbo:
7 rustig halverwege (telefooninstelling):
8 CALM vanaf het begin:
getallen leesbaar, niets bedekt:
bord en knoppen stil bij winst (ooit geschud?):
"Reduced motion" leesbaar, aan/uit zichtbaar:
kistdeksel raakt de rij erboven niet:

SPOOR 3 · METEN
geluidsvertraging telefoonspeaker (regel uit 3b):
geluidsvertraging koptelefoon (regel uit 3b):         bluetooth: ja / nee
beeldvertraging (regel uit 3c) run 1:                   run 2:              max boven 50 ms: ja / nee
PERF-blok run 1 (plak hier):

PERF-blok run 2 (plak hier):

OVERIG
wat viel verder op:
```
