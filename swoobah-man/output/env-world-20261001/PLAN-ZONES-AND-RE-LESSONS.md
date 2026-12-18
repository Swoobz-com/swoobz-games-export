# PLAN: rest van de kaart, zone voor zone, en wat we van de reverse-engineer-bibliotheek leren

Datum 2026-11-07. Schrijver: general-purpose (Sonnet 5.5), Jev d-20261106T231053-abfed1 (taak `docs_plan`). Alleen lezen en dit plan schrijven. Niets gebouwd, niets gegenereerd, geen server, geen git. Dit plan gaat naar de gebruiker VOORDAT er iets gebouwd wordt.

Afkortingen. ENV = `output/env-world-20261001/`. EW = `js/envworld.js` v6 (md5 9ddd9ab0, 1.369 regels) in de worktree `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man`. MAN = `assets/env-world/zone1/manifest.json` (md5 3c79f074). KIT = `C:/Users/Erstr/OneDrive/Bureaublad/reverse engineer/library/` (alleen bestuderen: geen ruwe assets kopieren, hooguit 3 regels citeren, de ruwe `<game>/`-mappen niet aangeraakt). RL = `routing/RUN-LOG.md`. BL = `zone1/engine/BUILD-LOG.md`.

## 0. Kort

- De rest van de kaart gaat in **8 zones** (Z2 t/m Z9). Zone 1 is klaar (commit a03c4249, door de gebruiker goedgekeurd: RL:208-210). Kaart: `plan/MAP-ZONES.png`, lijst per object: `plan/zone-assignment.json`, script: `plan/make-map-zones.py`.
- Volgorde: Z2 boven-midden, Z3 midden-oost, Z6 hart-zuid, Z8 zuid-oost, Z7 zuid-west, Z4 boven-west, Z5 midden-west, Z9 muren en bogen.
- **Eerst een motorstap (M1).** De motor v6 is vast verdraad aan zone 1 (een pad, een lijst pools, een eruptie, een vent: zie par. 1.3). Zone 2 kan niet zonder die stap. M1 maakt zone 1 pixel-gelijk aan v6 en lost de open minors F1-F5 op.
- Zone 2 heeft bijna geen nieuwe art nodig (3 maskers, 1 kleine steen, 1 muurpatch). Verwachte fal-kosten 0 USD, plafond 0,25 USD. Resterend budget ongeveer 8,94 van 10 USD (RL:8, RL:63; dat is het projectboek, geen saldo van fal zelf).
- De les uit de bibliotheek die het meest oplevert voor weinig werk: **een lopende golf van vertraging langs de steel** (nu buigt de hele steel mee als een stijve vorm) en **elk element een eigen periode met een derde kanaal**. Daarna een lopende lichtgolf bij de eruptie. Alles voor de cast is NA S45.
- Wetten die alles begrenzen: RG-C5 (geen beweging die van winstwaarde afhangt; tijden zijn module-constanten of vaste asset-constanten, RL:136), ruling A (geen crossfade van loops, RL:143), S47 bewegingswet (S47-ALIVE-BRIEF:31-39: geen camera-beweging voor sfeer, ambient < 1,5 % schermhoogte per seconde, geen frequentie 0,5-3 Hz op meer dan 4 % van het scherm, reduced motion = vaste gemiddelde stand).
- S45 wacht op "pc rustig" (HANDOFF.md:31, :41). Zodra dat komt, stopt omgevingswerk meteen. Dit plan raakt `js/xlplay.js` nergens aan.

## 1. Kaart en volgorde

![zones](plan/MAP-ZONES.png)

### 1.1 De zones

Plaat 2752 x 1536 px. Een zone is een lijst objecten (id uit `art/inventory.json`) met een omhullende box. Boxen mogen tot ongeveer 120 px overlappen; elk object hoort bij precies een zone. Tellingen komen uit `plan/zone-assignment.json`. Gedeeld, zonder zone: B01 (de banen), CR (korsten), 3D1, 3D2.

| zone | naam | omhullende box (plaat px) | pools | losse stenen (CUT) | planten / stoom / events | items (REUSE/CUT/PROC/REDRAW) |
|---|---|---|---|---|---|---|
| Z1 | klaar | 1790,56-2440,950 | P03, P10 | S15, S10, S14, S08, S11, S12 (+SN1) | F-B, F-N1, ST2, E1 | 18 (5/8/3/2) |
| Z2 | boven-midden | 860,40-1790,395 | P02, P04, P05 | S01 (S02 lip, vast) | ST1 stoom, E3 (voorwaardelijk) | 10 (4/2/4/0) |
| Z3 | midden-oost | 1300,395-1910,730 | P07, P08 | S07, S36 (R-b, snede bestaat) | geen | 6 (1/2/3/0) |
| Z6 | hart-zuid | 870,640-1910,1075 | P11, P12 | S17, S18, S19, S22, S23 | geen; B06 spokenhuis blijft stil | 12 (4/5/3/0) |
| Z8 | zuid-oost | 1440,905-2620,1340 | P14, P16 | S24, S25, S30, S32 | geen | 14 (5/4/5/0) |
| Z7 | zuid-west | 0,940-1610,1340 | P13, P15 | S27, S29 (R-c, 2541 px), S31 | F-E (snede bestaat), E2, E4 | 14 (3/4/7/0) |
| Z4 | boven-west | 140,40-940,500 | P01 | S04 | F-A (snede bestaat) | 4 (1/2/1/0) |
| Z5 | midden-west | 140,400-1260,930 | P06, P09 | geen (S05/S06 zijn randen) | geen | 5 (3/0/2/0) |
| Z9 | muren en bogen | geen box (losse stukken) | geen | geen | F-C, F-D; 5 w06 + 6 w07 + 5 w08 wandnaden; bogen W04/W05 | 26 (6/4/16/0) |

Alle 16 pools en alle 22 losse stenen met klasse CUT (S09 en S13 zijn randen) zijn zo bij een zone ondergebracht. Let op: de P08- en P12-oostflank en V03 liggen binnen de zone-1-box (x >= 1790), maar zone 1 behandelt alleen P03 en P10 (MAN: masks P03, P10). De rest van die pools blijft tot hun eigen zone op HEAD's oude lavaademhaling staan (EW:1152-1178, `inZoneMask`). Dat is de reden dat eigendom per object-id telt en niet per box.

### 1.2 Waarom deze volgorde

| # | zone | zichtbaarheid van het spel | telefoon-volgcamera | hergebruik van art | waarom hier |
|---|---|---|---|---|---|
| 1 | Z2 | De cyaan-route (ZONE-1.md:16-18; `inventory.json` cyan_route_plate) loopt door P05 en langs de rand van Z2/Z3. De dief staat op (42,6) = plaat 1841,387, 51 px ten oosten van Z2. | Staat de dief stil, dan staat Z2 net buiten de telefoon-crop (x 1768-2436). Cyaan loopt erin en eruit. | Veruit het meeste: 3 pools met dezelfde stroomcode, stoom met dezelfde puff-sprites, 1 steen. Bijna geen nieuwe art. | Goedkoopste zone naast het gespeelde gebied. Bewijst de nieuwe motor (M1) met weinig art-risico. |
| 2 | Z3 | Een baan die dief en cyaan vaak kruisen; R-b (S36) is de tweede held-steen naast R-a. | Direct onder Z2, naast P10. | S36 is al gesneden en geverifieerd (art/inventory-table.md, rij S36). | Maakt het oostelijke midden compleet; klein. |
| 3 | Z6 | Het midden van het bord: het spokenhuis en vijf stenen. Op desktop het grootste oppervlak. | Wordt gezien als de spoken uitkomen. | Vijf nieuwe sneden en onderlaag-vullingen, geen nieuwe art. Grootste pool-oppervlak (1,64 x zone 1, par. 1.4). | Hoogste zichtbare winst, maar grootste geheugenrisico, dus pas na twee kleine zones. |
| 4 | Z8 | De dief loopt kolom 55 naar het zuiden zodra hij zone 1 verlaat. | Eerstvolgende beeld voor de volgcamera na zone 1 (zuidwaarts). | Vier sneden, pools, aders V03/V06/V07. | Natuurlijke voortzetting van zone 1. |
| 5 | Z7 | Rand van het bord, ver van de start. | Zelden in beeld in het begin. | S29 (R-c, 2541 px) is groot: kans dat de snede scheurt; dan Blender-steen (inventory-table.md rij 3D1; RL:66). F-E bestaat al. | Zwaarste art-risico, dus later, als de aanpak vaststaat. |
| 6 | Z4 | Kant van het bord. | Zelden. | F-A en S04 bestaan als snede; ST1-plume zit in Z2. | Rustig, weinig beweging. |
| 7 | Z5 | De rustigste zone: geen losse stenen, geen planten. | Zelden. | Alleen pools. | Pure stroom; kan snel. |
| 8 | Z9 | Wandnaden zijn bijzaak. De bogen W04/W05 bepalen of de cast "in de boog verdwijnt" bij de wrap. | Randen van het scherm. | 16 PROC-items (alleen een emissief masker + ademhaling), bogen = nieuwe CUT-laag met muurvulling. | Gelijksoortig werk in een keer; bogen hangen van een vraag aan de gebruiker af (par. 5, vraag 4). Neemt ook W06e mee (zone 1 noemde die, BL:210: nooit gebouwd). |

### 1.3 Wat de motor v6 vastlegt op zone 1 (daarom eerst M1)

| vastgelegd | EW-regel | wat zone 2 nodig heeft |
|---|---|---|
| een assetpad `BASE = 'assets/env-world/zone1/'` | 45, 272-310 | pad per zone of een manifest met `zones[]` |
| `POOLS` met P03 en P10 als JS-constante (rows/cols-golven, bellen) | 65-75 | stroom-config per pool uit het manifest |
| een eruptie `E1_X/E1_Y`, `E1_SIGS`, `EV_*`, `SPARK_RISE_MIN/MAX` (77-93 px) | 79-87 | `events[]` met eigen locatie en eigen stijghoogte per site |
| een vent `VENT_X/VENT_Y`, steam-klem x 2292-2408, `S.vents[0]` | 127-130, 1099, 1106 | meerdere vents, klem rond de vent, keuze van de pass |
| `S.events[0].reactsWith` (enige event) | 932 | lijst events |
| per-groep tabellen op zone-1-id's: `CAP_GLOW_GROUP_SCALE`, `CAP_GLOW_RADIUS`, `PLANT_AMP_SCALE['FN1-stem1']` | 108-109, 121 | als manifest-velden |
| `TRANSIENT_MAX_MS = 14000` rust op "13,8 s langste periode" (F7) | 54 | afleiden uit de manifest-perioden |
| een cache (`buildCache`) over alle pools, alle zones tegelijk | 633-668 | cache alleen voor zones die de camera ziet of bijna ziet |

### 1.4 Geheugen: de grootste voetangel (schatting, niet gemeten)

Zone 1 kost 7,4 MiB desktop en 22 MiB telefoon (RL:93; BL:193: 6,899 / 21,51 in v4). Neem aan dat de kosten meeschalen met de pool-oppervlakte (som van boxen uit `inventory.json`). Dan zijn alle 16 pools samen 6,73 x de oppervlakte van P03+P10, dus **ongeveer 50 MiB desktop en 148 MiB telefoon**. Per zone, als aandeel van zone 1: Z2 0,31; Z3 0,56; Z6 1,64; Z8 0,79; Z7 0,97; Z4 0,33; Z5 1,13. Dit is een schatting uit boxoppervlakte, geen meting. Gevolg: M1 moet de cache per zone lui bouwen (alleen als de zone in of vlak naast de camera ligt) en vrijgeven (BL:219 noemt halve resolutie voor de telefoon als nog niet gedaan). Poort: telefoon-census na elke zone, en het totaal blijft binnen een budget dat de gebruiker en de S45-meting vaststellen (getal nog niet bepaald).

## 2. Zone 2 in detail: boven-midden

Envelop 860,40-1790,395. Objecten: P04 (994,246-1280,358), P02 (1334,239-1453,347) met de poortplaat B07 erin, P05 (1507,244-1788,357), de losse steen S01 (1738,252-1766,273, 256 px), de rand S02 (1626,259-1688,272), de gebakken stoomwolk ST1 (890,40-1020,250), event-kandidaat E3 (1600,300-1650,340). Bronnen: `art/inventory-table.md` rijen P02, P04, P05, S01, S02, ST1, E3.

### 2.1 Wat beweegt, en hoe (hergebruikt of nieuw)

Alle getallen komen uit de inventaris of zijn hier voorgesteld; voorgesteld = "voorstel". Alle tijden zijn vaste asset-constanten in het manifest (ruling AC8, RL:136).

| element | beweging | hergebruikt uit zone 1 | nieuw |
|---|---|---|---|
| P04 pool | aders 0,04 Hz, 1 bel; geen kruisende periodes met andere pools | stroomwarp van de eigen pixels: `renderPoolFlow` EW:770, `drawPoolFlow` EW:795; gegevens volgens het patroon van EW:65-75 | stroom-config in manifest; periodes uit een generator (par. 3b, regel 1) |
| P02 pool (rond de poortplaat B07) | alleen aders 0,03 Hz, geen bel (kruispunt) | zelfde | de plaat B07 (1348,285-1431,345) is een looptegel: uit het masker snijden met dezelfde baan-snede als de P10-keien (`applyExcludeCut` EW:518, `applyLaneCut` EW:536). Eerste keer dat een uitsluiting midden in een pool zit. |
| P05 pool | aders 0,045 Hz, korst drijft O naar W, 1 bel (voorstel, naast E3 nooit tegelijk) | zelfde | niets |
| S01 losse steen (28 x 21 px) | bob 2-4 px op 0,08-0,15 Hz, kanteling <= 6 graden, ring met warme rand | `stonePose` EW:925, `drawStoneRing` EW:940, `STONE_AMP_GAIN` EW:113 | onderlaag-vulling (zoals `S15-under` in MAN) en laag in het manifest |
| S02 rand | vast | zoals S03 in zone 1 | niets |
| ST1 stoom | brede krul onderaan, dunne losse top; zichtbare hoeveelheid >= de gebakken wolk (art/ZONE-1.md:32, inventory-table rij ST1) | puff-sprites `S.sprites.puff0-2`, `renderSteam` EW:1098, `drawSteam` EW:1119 | de vent staat op (955,235), op of naast baan rij 1 (y ongeveer 230, ZONE-1.md:35). Stoom in de FRONT-pass (`drawFront` EW:1267, `drawSteam` EW:1274) zou over de cast heen liggen en breekt S47 wet 3 (S47-ALIVE-BRIEF:35: ambient op een baan hoogstens 3 L*). Voorstel: per vent een `pass` en `maxLaneAlpha` in het manifest; onderkant in de mid-pass of alfa-klem boven de baan. De puff-herhaling krijgt jitter (par. 3a, rij a4). |
| E3 eruptie in P05 | zoals E1: koepel, plof, 3-6 vonken, rust >= 3 s | `eventAt` EW:702, `sparkOf` EW:716, `drawFlash` EW:892 | **E3 kan niet met de zone-1-stijghoogte.** Vonken stijgen 77-93 plaat-px (EW:86). De pool P05 is maar 113 px hoog (244-357) en E3 zit op y 300-340: de vonken verlaten de pool met ongeveer 40-55 px over baan rij 1. Dus: stijghoogte per site in het manifest (plafond hier ongeveer 35 px, nog te bewijzen met de marge-zoektocht van `e1-site.json`), of E3 vervalt en P05 houdt alleen een bel. Aanname uit inventarisboxen, nog niet op beeld gemeten. |
| warme reacties | statische warme bounce op bevels naast de pools; event-flits alleen op S01 | art/ZONE-1.md:40, `drawFlash` | niets |
| W06a-d wandlekken | horen bij Z9 | | |

Gecontroleerd op beeld (uitsnede van de plaat): de gebakken ST1-wolk is een beige slierten-pluim die op de baanstrook rij 1 begint (ongeveer plaat 920-990, y 100-250), dus de vent is geen zichtbaar gat maar los plaveisel met vonkjes. Dat maakt het verwijderen moeilijker dan bij ST2 (daar bestaat al een muurplaat: inventory-table.md rij ST2). P05 heeft een donkere ronde schijf in de oostpunt: dat is S01.

### 2.2 Wat de motor erbij moet krijgen (onderdeel van M1)

1. Een manifest met meerdere zones, per zone eigen foutafhandeling: een kapot bestand in zone N laat zone N op het oude bord staan en de andere zones draaien. Nu is het alles-of-niets voor de hele pagina (EW:276-280, BL:229). Een halve toestand binnen een zone blijft verboden.
2. Lui bouwen en vrijgeven van caches per zone (par. 1.4).
3. Event-lijst met per site: locatie, stijghoogte, handtekeningen, `reactsWith`. Een globale planner zodat twee zones niet in dezelfde seconde ploffen (par. 3b, regel 4).
4. Vent-lijst met klem, pass en lane-alfa.
5. Alles wat op zone-1-id's stond (EW:108-109, 121) als manifest-veld.
6. Standaardgedrag blijft: zonder `?env=new` laadt de module niet (boardxl.html:245) en de standaard-URL blijft byte-identiek (BL row 11; DEFAULT-URL-PROOF.md).

### 2.3 Nieuwe art en hoe die gemaakt wordt

| onderdeel | hoe | wie | kosten |
|---|---|---|---|
| maskers P02, P04, P05 (lava-lidmaatschap met zachte rand) | uit de kleurregel `lava_stencil` in `tools/map-grade.py` (H<=45, S>=0.45, L>=0.20; ASSET-CONTRACT.md:19), zoals P03/P10; de banen en de poortplaat worden in code afgesneden | plateotty | 0 |
| steen S01: snede + onderlaag-vulling | uit de plaat knippen, gat vullen met `shift_clone` zoals `S15-under` (MAN cleanPatches[0]) | plateotty | 0 |
| ST1: de gebakken wolk eruit, muur + plaveisel erachter schoon | deterministische numpy-inpaint, zelfde methode als t7/t9 (RL:74-76, RL:103-104: 0 USD, naad dL 4-5 tegen ring 4-6). Riskanter dan ST2, zie 2.1 | inpaintotty | 0; terugval 2 beelden `fal-ai/nano-banana/edit` = 0,0796 USD |
| SN1-achtige Blender-steen | niet nodig in Z2 | | 0 |
| E3-site | marge-zoektocht (lopen >= 3 cellen, acteurs >= 6, `art/inventory-table.md` rij E2) | codotty-hi | 0 |

### 2.4 Kostenraming (fal, tegen het restant van ongeveer 8,94 USD)

Prijsbron: fal MCP `get_pricing`, opgevraagd 2026-11-07: `fal-ai/nano-banana/edit` 0,0398 USD per beeld; `fal-ai/nano-banana-pro` en `-pro/edit` 0,15 USD per beeld. Zone 1 gaf 0,1592 USD uit aan 2 aanroepen (RL:63); dat is gelijk aan 4 beelden x 0,0398 (mijn afleiding, niet in het log gesteld). Budget: 0,90 + 0,16 = 1,06 USD uitgegeven van 10 (RL:8, RL:63; projectboek, niet het fal-saldo). Tripo-prijs in USD: price not checked (RL:25-28: 2655 credits zichtbaar, Chrome mocht niet klikken, geen generatie gedaan).

| post | verwacht | plafond (voorstel) | opmerking |
|---|---|---|---|
| Z2 | 0 | 0,25 (6 beelden edit) | alleen terugval voor de ST1-muurpatch |
| Z3, Z4, Z5 | 0 | 0 | alleen sneden en maskers |
| Z6, Z8 | 0 | 0 | sneden; stenen zijn klein |
| Z7 | 0 | 0 | S29 desnoods als Blender-steen (lokaal, 0; RL:88) |
| Z9 | 0 | 0,25 | muurvulling achter de bogen als numpy faalt |
| F-N1 lichaam + additieve glow-tweeling (par. 3a, rij a3) | 0,16 (4 beelden edit) | 0,50 | alleen na besluit gebruiker (vraag 3) |
| **totaal** | **~0,16** | **~1,00** | blijft ver binnen 8,94; reserve >= 7,9 USD |

Een nieuwe plantengroep voor een zone zonder planten staat niet in dit plan. Komt die er, dan is 0,16-0,32 USD per groep een eerste schatting (4-8 beelden edit), nog zonder herhalingen.

### 2.5 Verificatieplan zone 2

Zelfde dubbele pass als zone 1 (RL:106-116, RL:192-201): maker, dan verotty (niet op het model van de maker), dan een second-opinion op alleen de diff (ook niet op het model van de maker). Modelkeuze via Jev per taak. Bevroren boom met md5-lijst vooraf (`zone1/verify/FROZEN-TREE.md5` als voorbeeld), acceptatielijst AC1-AC11 uitgebreid. Beschermde md5's blijven gelijk: `xlplay.js` 546b89d6, `boardxl.js` a22e946b, `boardxl-map.js` b1d51d8b (RL:7).

Hergebruikte poorten van zone 1 (BL:27-45, "Checks"):
- laadstart, desktop en telefoon: eerste 10 env-frames in de zone 0 px > 2 niveaus (rij 1)
- E0 gelijk aan plaat-pose (rij 2), de eerste sub-pixelbeweging (rij 3, AFFINE_EPS)
- reduced-motion: wisselen op 5 momenten, 0 px over het hele frame (rij 5), laden in reduced en daarna aan (rij 4)
- lantaarns volgen HEAD (rij 6)
- 1.500 gameplay-stappen env uit/aan/uit identiek (rij 10)
- standaard-URL-hash gelijk aan git HEAD (rij 11)
- banen en compositor: 0 px > 2 L* (rij 13), kei-/maskertest (rij 12)
- SN1-achtige loops: laatste naar eerste frame is een gewone stap (rij 14)
- twee loads zelfde pixels (rij 16), 0 pagina-fouten (rij 17)
- de 22 gedragscontroles (`CHECKS.json`, rij 15), faults-matrix en perf-A/B (die zijn niet op v6 herhaald, BL:54)

Nieuw voor meer zones en voor de eerste frame na env-ready:
1. **Eerste frame na env-ready, per zone.** Registreer: (a) het aantal px dat verandert tussen het laatste HEAD-frame en het eerste env-frame, **buiten** de verklaarde zone-box en patches moet 0 zijn; (b) lantaarn- en halobitmaps in afwachting bij het eerste env-frame: 0 (nu 2 van 25 op desktop, 0 van 23 op telefoon, t17b F1; t16b MINOR 1 EW:153-155, :1179-1199, :1216). De zwaarte van de swap zelf in de zone wordt gerapporteerd, niet afgekeurd: de gebruiker keurde de swap voor het vlag-stadium goed (RL:209, ruling (a)). Voor een standaard-lancering blijft "eerste paint afhouden tot env klaar" een aparte beslissing (RL:196, RL:200).
2. **Eigendom.** Geen pool in twee zones. De oude lavaademhaling is uitgezet op precies de maskerpixels van geladen zones en nergens anders (EW:1172-1178).
3. **Per-zone fail-closed.** Blokkeer een laagbestand van zone N: zone N toont het oude bord, geen andere zone verandert, 0 halve toestanden.
4. **Beweging-poorten (S47 wetten 2, 3, 5, 6).** Geen frequentie 0,5-3 Hz op meer dan 4 % van het scherm; ambient op banen <= 3 L*; reduced motion statisch en byte-gelijk over twee klokken. Bestaat de Track-C-poort van S47 al in `tools/`: niet gecontroleerd; zo niet, schrijven.
5. **Periode-lint.** Geen twee kanalen in een zone binnen 7 % van dezelfde periode (par. 3b, regel 1).
6. **Geheugen.** Telefoon- en desktop-census na de zone; groei <= het geschatte aandeel uit par. 1.4 plus 25 %.
7. **Stoom op de baan (ST1).** Baan-compositor onder de wolk: 0 px > 3 L* op baaninkt bij het zwaarste puff-moment.
8. **E3.** Marge-zoektocht gedaan en bewaard; vonken verlaten de pool niet over een baancel (of E3 is geschrapt).

### 2.6 Wat we uit zone 1 meenemen en vooruit repareren (F1-F5)

Bron: `zone1/verify/t17b-second-opinion/VERDICT-second-opinion.md` (findings 1-5; F6 = ruling (a), nu door de gebruiker geaccepteerd; F7 = info) en `zone1/verify/t16b-verotty/VERDICT.md` (MINOR 1, MINOR 2 = ruling (c), door de gebruiker geaccepteerd). Alle regelnummers zijn EW v6.

| F | probleem | waar | oplossing | acceptatie |
|---|---|---|---|---|
| F1 | het eerste env-frame tekent 2 van 25 (desktop) en 0 van 23 (telefoon) lantaarn/halo-bitmaps; ze verschijnen een paint later (E0 tegen E0b 41.219 px desktop / 369.928 px telefoon) | EW:153 (`bmpOf`), 1179-1200 (`oldLanterns` keert terug zolang er een bitmap ontbreekt), 1216 | bitmaps vooraf bouwen voor env-ready wordt gemeld | bitmaps in afwachting bij eerste env-paint = 0; E0 tegen E0b in de lantaarn-ROI = 0 px |
| F2 | `lwT = reduced ? 0 : RAMP_MS` wordt bij het laden eenmaal gezet en niet in de reduce-handler bijgewerkt: tussen laden en env-ready wisselen geeft een stap van ongeveer 11-12 niveaus | EW:193, handler 159-176 | `lwT` ook in de handler zetten zolang de uitlijning (`lanAligned`) niet gedaan is | wisselen vóór env-ready: stap <= 2 niveaus, desktop en telefoon |
| F3 | `LANTERN_MEAN` 0,10 is niet gemeten tegen wat HEAD onder reduce tekent; de constanten staan dubbel (BL:52) | EW:55, 1145-1150 | gemeten getal in het log, of de constanten uit `B` lezen i.p.v. kopieren | verschil <= 1 niveau over de hele lantaarn-ROI |
| F4 | verkeerd geplaatst commentaar bij `CAP_WN` en een onjuist commentaar bij `restartMotion` | EW:120-123 en 1349-1350 | commentaar verplaatsen/corrigeren; de maker leest beide plekken zelf opnieuw (het regelnummer in de bron is een diff-regel) | geen codewijziging buiten comment (diff toont dat) |
| F5 | `AFFINE_EPS` is alleen op headless software-raster getoond | EW:123 | op een headed GPU-Chrome meten: E0 tegen v4 voor F-N1 en F-B | stap bij de eerste beweging <= 2 niveaus; zo niet, epsilon verhogen en opnieuw meten. Pas als de pc rustig is. |
| F7 (info) | `TRANSIENT_MAX_MS = 14000` rust op een niet geziene 13,8 s periode | EW:54 | afleiden uit het manifest (max van event-totaal en bel-periode) | nieuwe zone met periode > 14 s laat geen transient te vroeg afkappen |

## 3. Lessen uit de reverse-engineer-bibliotheek

Alle regelnummers hieronder heb ik geopend. "Kit" = KIT. Citaten zijn parafrases, geen kopieen. Een getal uit een Spine-rig (traagheid, demping) is **niet** een getal voor onze tweede-orde-veer; ik neem de verhoudingen en de naamgeving over, niet de waarden.

Randvoorwaarden voor elke rij: RG-C5 (geen beweging die van een winstwaarde afhangt; seeds van de klok, niet van uitkomsten; tijden zijn constanten); ruling A (geen crossfade van een loop; fasen lopen door, reduce = vasthouden, RL:143); S47 wet 5 (0,5-3 Hz alleen op <= 4 % van het scherm, S47-ALIVE-BRIEF:37).

### 3a. Zone 1 nu (de goedgekeurde zone verder verbeteren, achter een schakelaar en met A/B)

Eerlijke stand eerst: een deel van wat de bibliotheek leert doet zone 1 al. De stelen hebben twee harmonischen met hash-periodes (EW:982-988), de kappen volgen via een tweede-orde-respons (EW:990-998, `CAP_WN` EW:122), stenen hebben twee harmonischen en een kanteling die 1,31 x langzamer loopt (EW:929-930), de eruptie wisselt tellingen en stijghoogtes (EW:79-87).

| id | techniek (kit file:regel) | toepassing bij ons (file:regel) | verwachte winst | risico | status |
|---|---|---|---|---|---|
| a1 | **Lopende vertraging per segment.** De rig geeft pluimen en kettingen trage fysica-presets: zacht 0,5 traagheid, ketting 0,3 en stijf 0,1 (`liliths-curse/05-CHARACTER-RIG.md:56-60`). Delen achter het lichaam lopen achter: romp 1 frame (`:89`), vleugels 0,233 s (`:90`). | `drawStem` EW:999-1017 buigt nu als een vaste vorm `tip * (hoogte)^1,7` (`dxAt` EW:1009): alle plakken bewegen in fase. Voorstel: plak i krijgt `tipOffset(pp, t - lag(i))` met lag oplopend van 0 aan de wortel tot ongeveer 100-160 ms aan de top (de kap loopt nu al 150-170 ms achter, MAN `lag_ms 160`). `drawCap` (EW:1018-1029) leest dezelfde functie, dus de kap volgt vanzelf. | Stelen zwiepen door, in plaats van als een stijve scheve vorm te schuiven. Nul nieuwe art. | Baanpixels: F-N1 steel 1 zit tegen de baanrand (EW:121); baan-compositor opnieuw draaien (BL:41, max 1,41 L*). Poolcache 33 ms (EW:63) blijft hetzelfde aantal tekenstappen. E0 moet gelijk blijven (alles met `MA` vermenigvuldigd, EW:989). | DOABLE NOW (M2, A/B met de E-toets) |
| a2 | **Elk kanaal een eigen periode, nooit een herhaling.** Elk kanaal heeft zijn eigen periode, dus de pose herhaalt zich nooit binnen de 6 s (`ghost-rush/05-CHARACTER-RIG.md:63-64`). De zweefstand van Lilith is een achtvorm door een zijwaartse drift die uit fase loopt met de hoogte (`liliths-curse/05-CHARACTER-RIG.md:87-88`); de tweede cyclus reikt verder, dus de loop is geen exacte herhaling (`:93`). | `stonePose` (EW:925-939; `dy`/`rot` op :929-930) geeft alleen `dy` en `rot`; voor S15 een derde kanaal `dx` met een eigen periode (ongeveer `per x 1,618`) en de ring volgt (`drawStoneRing` EW:940). Stelen: een derde harmonische in `tipOffset` (EW:989). `SN1` is een baked blad van 24 frames dat exact herhaalt (`sheetIndex` EW:963): laten staan. | In zone 1 klein: alleen S15 mag verschuiven (de oevers staan vast, RL:66) en SN1 is gebakken. De winst zit in de regel voor volgende zones (3b). | Ring moet S15 volgen zonder naad (BL row 14). Frequentie van het nieuwe kanaal onder 0,3 Hz houden. | DOABLE NOW voor S15 en stelen; SN1 SKIP: gebakken blad, een tweede kanaal zou een crossfade of een nieuw blad vragen |
| a3 | **Aparte additieve glow-laag in plaats van de gebakken F-N1-rand.** Elk lichaamsdeel heeft een additieve tweeling (`knight-watch/05-CHARACTER-RIG.md:70`); het zwaard heeft een basis (Normal) en een additieve kopie die 0-1 oplicht (`cursed-king/05-CHARACTER-RIG.md:66`); 18 van de 68 slots zijn Additive (`:12`). | De F-N1-kappen dragen een gebakken oranje rand (RL:166: drie herkey-pogingen mislukten, originelen teruggezet). `drawCapGlow` (EW:1031-1036) is al een procedurele additieve laag onder de kap. Voorstel: F-N1-kappen opnieuw tekenen als matte basis (zonder rand) plus een additieve tweeling-laag (zwart behalve de gloed) in het manifest, `kind: "glow"`, blend `lighter`. De harde rand verdwijnt dan zonder dat de basis gekeyd hoeft te worden. | Lost de enige bekende F-N1-beperking op (RL:166, B1 in RL:144) zonder het gloeiende uiterlijk te verliezen. | Nieuwe art: 0,16-0,50 USD (par. 2.4), stijl-match naast F-A (art/STYLE-REFERENCE). Past in het S47-regime als de ademhaling <= 0,05 Hz blijft (EW:110). | DOABLE NOW als de gebruiker het budget geeft (vraag 3) |
| a4 | **Verspringende stoom en vonken.** Rook als acht sloten met verspringende vensters (`cursed-king/05-CHARACTER-RIG.md:69`); vijf vonken die op eigen frames uitkomen (`ghost-rush/05-CHARACTER-RIG.md:75-76`); opstijgende wisps op verspringende vensters (`:77`). | `renderSteam` (EW:1098-1118) geboortes zijn gelijkmatig `k/STEAM_N` met 13 puffs en 5600 ms: een puff om de 431 ms, een metronoom. Voorstel: geboortes met hash-jitter (+-30 % van het slot), gemiddelde telling gelijk. Vonken doen dit al (E1_SIGS en per-vonk hash, EW:79-87, :716): niets te doen. | Wolk leest organisch, geen regelmaat. | De zichtbare hoeveelheid mag niet dalen (ZONE-1.md:32; opgemeten 12 van 13 puffs, som alfa 3,728, BL 0d minor 5): jitter binnen +-3 % van de alfa-som. 2,3 Hz herhaling zit alleen op ongeveer 0,7 % van het scherm, dus onder wet 5; de jitter haalt hem er toch uit. | DOABLE NOW (stoom); vonken al gedaan |
| a5 | **Lichtgolf over het lichaam.** Additieve tweelingen doven een voor een in een golf die over het lichaam trekt (`knight-watch/05-CHARACTER-RIG.md:72-73`). | `drawFlash` (EW:892-910) is een envelop met een tau van 380 ms (EW:102) voor alles tegelijk. Voorstel: dezelfde envelop met een vertraging per element evenredig met de afstand tot E1 (S15 eerst, dan S10/S14, dan de noordoever, ongeveer 0-150 ms). | De eruptie leest als drukgolf en niet als flits. | Moet onder reduced motion mee vervagen (gewicht `TW`, EW:744). Tijden zijn constanten. | DOABLE NOW |
| a6 | **Pose gelijk aan startpose, harde sprong terug, korte inmenging**: de win-animatie eindigt op de startpose, `win -> idle` is een harde cut, `idle -> win` mengt 0,1 s (`ghost-rush/05-CHARACTER-RIG.md:94-95`). | Zone 1 doet al het tegenovergestelde van een crossfade: fasen lopen door en reduce houdt vast (EW:194-205, RL:143). Er is geen overeenkomende plek (geen eenmalige win-animatie in de omgeving). | geen | | SKIP: geen toepassing; bevestigt ruling A |

### 3b. Ontwerpregels voor elke volgende zone

| id | regel | techniek (kit file:regel) | toepassing (file:regel) | winst | risico | status |
|---|---|---|---|---|---|---|
| b1 | Elk bewegend element krijgt zijn eigen periode, minstens twee kanalen. Een generator kiest de periodes en een lint zorgt dat geen twee kanalen in een zone binnen 7 % van elkaar vallen. | `ghost-rush/05-CHARACTER-RIG.md:63-64`; `liliths-curse/05-CHARACTER-RIG.md:92-93` (onregelmatige sleutels laten ogen niet met het lichaam herhalen) | pool-config EW:65-75 (nu vier handgekozen periodes per pool), `plantParams` EW:982-988 | geen synchrone zones, geen zichtbare herhaling over meerdere pools | het lint kan te streng zijn; marge 7 % is een voorstel | DOABLE NOW (M1) |
| b2 | Volgers lopen achter hun drijver: kap, ring, glow, stoom-onderkant, 100-250 ms. | `liliths-curse/05-CHARACTER-RIG.md:89-91` (romp 1 frame, vleugels en hand 0,233 s achter het lichaam) | `STONE_LAG_MS` EW:116 (220 ms) bestaat; kap EW:122; regel is voor nieuwe groeisels | zelfde natuurlijke indruk in elke zone | te veel lag voelt traag; per element meten | DOABLE NOW |
| b3 | Elk emissief groeisel krijgt een additieve glow-laag in het manifest; geen gebakken rand. | `cursed-king/05-CHARACTER-RIG.md:66-68`; `knight-watch/05-CHARACTER-RIG.md:70` | manifest `kind: "glow"` naast `drawCapGlow` EW:1031 | geen herkey-gevecht meer (RL:166) | extra laag = extra geheugen; per groeisel tellen | DOABLE NOW (met a3 als eerste geval) |
| b4 | Een globale planner voor events en vonken: een eruptie per zone tegelijk, geen twee zones in dezelfde seconde, vensters verspringen. | `ghost-rush/05-CHARACTER-RIG.md:75-77`; `cursed-king/05-CHARACTER-RIG.md:69` | `EV_FIRST_MS`, `EV_PERIOD_MS` EW:82 gelden nu voor een site | geen "alles ploft tegelijk" in de telefoon-crop | planner moet reduce en transient-gewicht eerbiedigen (EW:221-226) | DOABLE NOW (M1) |
| b5 | Kopieer de bouw, niet de snelheid: de aura van de Koning ademt in 20 frames (0,67 s, ongeveer 1,5 Hz) tussen alpha 1 en 0,38. | `cursed-king/05-CHARACTER-RIG.md:68` | onze glows ademen op 0,05 Hz (EW:110) | | 1,5 Hz op een groot oppervlak breekt S47 wet 5 (S47-ALIVE-BRIEF:37) | SKIP voor de snelheid, de laagbouw doen we via b3 |
| b6 | Fake-3D deelverschuiving (een besturingsbot, elk deel kopieert een andere fractie). | `liliths-curse/05-CHARACTER-RIG.md:46-48` | bord is een statische plaat, camera beweegt niet voor sfeer | | parallax op de plaat is verboden (S47-ALIVE-BRIEF:31-32) | SKIP: wet 1 |
| b7 | Presets met namen (zacht, ketting, stijf) als gegevens in het manifest i.p.v. een `CAP_WN` voor alles. | `liliths-curse/05-CHARACTER-RIG.md:54-63` (preset-tabel) | `CAP_WN`/`CAP_ZETA` EW:122 gelden voor elk groeisel | per groeisel een andere zwaarte, in dezelfde volgorde als de rig (stijf < ketting < zacht) | de waarden zijn niet overdraagbaar (ander model); op oog afstellen | DOABLE NOW (klein) |
| b8 | Meten voor je overneemt: eerst de referentiepose renderen om periodes en vertragingen te lezen. | `_toolkit/README.md:28-29` (`rigkit unpack`, `render`), `:35` (`batch`) | tijdelijke map, nooit in het product | getallen i.p.v. indrukken | ruwe art mag het project niet in; alleen getallen | DOABLE NOW (laag) |

### 3c. De cast (dief, spoken, bewaker)

Regel: alles dat `js/xlplay.js` aanraakt of de speelklok raakt is **NA S45**. Alleen offline sheetwerk in `output/cast-s49-sheets-r4/` (thief en cyan klaar voor integratie, S49 r4) mag nu, en het wordt pas gekoppeld na S45 (EXPRESSIVE-CAST-PLAN.md:85-98: integratie achter een vlag). Aanwezige bronnen: `docs/S47-A-EXPRESSIVE-CAST-PLAN.md`, `docs/S47-A-THIEF-WALK-BRIEF.md`.

| id | techniek (kit file:regel) | toepassing (file:regel) | winst | risico | status |
|---|---|---|---|---|---|
| c1 | **Spoken zweven met een zijwaartse drift uit fase.** Zweef op en neer en zijwaarts uit fase (`liliths-curse/05-CHARACTER-RIG.md:87-88`), tweede cyclus anders (`:93`). Elke ghost een eigen periode (`ghost-rush/05-CHARACTER-RIG.md:63-64`). | De vier levende spoken bewegen identiek: r = 1,000 over alle vijf clips (S47-A-EXPRESSIVE-CAST-PLAN.md:19). Nieuwe zweefsheets per kleur met eigen periode en uit-fase drift. | Vier spoken die als vier wezens voelen. | Meer frames = meer cachebytes; budget S45 is 12 MiB per figuur (EXPRESSIVE-CAST-PLAN.md:94). Seam <= gewone stap. | sheets maken: DOABLE NOW (offline, rigotty); koppelen: AFTER S45 |
| c2 | **Dief loopt met stappen op de plek, 16-18 frame beats, de romp wiegt als een ruiter.** (`ghost-rush/05-CHARACTER-RIG.md:66-69`) | De dief-wandeling is voor 84 % een pose van het hele lichaam (EXPRESSIVE-CAST-PLAN.md:22). Een tegenwieg met een eigen periode per kanaal. Er ligt een open conflict over richting (glijden of links-rechts stappen, S47-A-THIEF-WALK-BRIEF.md:11-16): eerst de gebruiker vragen, niet hier beslissen. | Minder "een plaatje dat schuift". | Het conflict (squid-glijden tegen tweestap) moet eerst beslist zijn. | sheets: DOABLE NOW na antwoord; koppelen AFTER S45 |
| c3 | **Drie idles, willekeurig gekozen na afloop van de vorige: 5,3, 8,0 en 5,7 s** (`duel-at-dawn/05-CHARACTER-RIG.md:45`). | Bewaker en dief hebben een idle-schema op een vaste klok (EXPRESSIVE-CAST-PLAN.md:96: gouden-snede-fasen). Twee extra idles als sheets; de keuze in `xlplay.js` via een seed van de klok, nooit van uitkomsten (RG-C5). | Rustige variatie die niet loopt. | Motor-wijziging in `xlplay.js`. | sheets DOABLE NOW; planner AFTER S45 |
| c4 | **Eind-pose = start-pose; harde cut terug** (`ghost-rush/05-CHARACTER-RIG.md:94-95`). | Het cast-plan zegt crossfade 100-150 ms voor idle naar move en CUT voor treffers (EXPRESSIVE-CAST-PLAN.md:90). Mijn aanname: ruling A gaat over loops, niet over wisselingen tussen verschillende clips. Dat is niet gecontroleerd. | Geen "ontbrekende frame"-sprong bij einde clip. | Aanname over ruling A kan fout zijn. | AFTER S45; aanname meenemen in vraag 2 |
| c5 | Additieve tweeling op het spook (aura). | `cursed-king/05-CHARACTER-RIG.md:66-68` | verdubbelt cachebytes per figuur; de S45-budgetten zijn nog niet vastgesteld | | SKIP tot S45 het budget kent |
| c6 | Rook en wisps om een figuur (`ghost-rush/05-CHARACTER-RIG.md:77`). | Cast-plan: "ondersteunende effecten pas als de animatie zelf overtuigt" (EXPRESSIVE-CAST-PLAN.md:97) | | | SKIP nu |

## 4. Voorgestelde werkvolgorde

Rollen: maker = codotty-hi (of plateotty / inpaintotty voor art), verifier = verotty-hi/xhi (nooit op het model van de maker), second opinion = second-opinion (alleen diff, nooit op het model van de maker). Modelkeuze per taak via Jev; hier staan alleen rollen. Geen opdracht aan een maker om zelf verifiers te sturen (RL:94). Geen server tijdens een S45-meting; bij "pc rustig" stopt alles.

| stap | werk | rol | acceptatielijn (controleerbaar) |
|---|---|---|---|
| S0 | Dit plan aan de gebruiker; vier vragen (par. 5) beantwoord | orchestrator | schriftelijk antwoord op vraag 1-4 in RL |
| M1 | **Motor v7**: multi-zone manifest, per-zone fail-closed, lui cachebeheer, event- en vent-lijst, per-groep velden uit het manifest, F1-F5 en F7 uit par. 2.6. **Geen uiterlijke wijziging in zone 1.** | maker (codotty-hi); verifier; second opinion | (1) zone-1 frames op vaste pin-tijden zijn 0 px verschillend van v6 (methode BL 0d rij 2); (2) de 22 gedragscontroles groen; (3) F1-F5 met hun getallen uit par. 2.6; (4) beschermde md5's gelijk, standaard-URL-hash gelijk aan HEAD; (5) perf-A/B en faults-matrix voor het eerst op v7 gedraaid (BL:54) |
| M2 | **RE-lessen in zone 1**: a1, a2 (S15 + stelen), a4, a5, achter een schakelaar; v6-gedrag blijft bereikbaar | maker; verifier; second opinion | (1) E0 en laadpose gelijk aan M1 (amplitude 0 = 0 px); (2) baan-compositor 0 px > 2 L*, max <= 1,41 (BL:41); (3) geen frequentie 0,5-3 Hz op > 4 % scherm; (4) reduced-motion: 0 px bij wisselen; (5) stoom: som alfa binnen +-3 % van 3,728; (6) A/B-clip voor de gebruiker met de E-toets |
| P2 | Gebruiker speelt zone 1 met M2 | gebruiker | verdict "mooier / gelijk / slechter"; bij slechter terug naar v6-gedrag |
| A2 | Z2-art: P02/P04/P05-maskers, S01-snede + onderlaag, ST1-muurpatch, E3-marge-zoektocht | plateotty, inpaintotty | massagelijk met de plaat: heropbouw gemiddeld < 0,001, max <= 1 (zoals t4a: 0,0004 / 1, RL:64); geen halo; ST1-naad dL/dHue <= de ring-waarden (t7/t9); E3: vonken blijven in de pool of E3 geschrapt; uitgave <= 0,25 USD |
| B2 | Z2 manifest + motorwiring | maker | alle poorten van par. 2.5 groen op de bevroren md5 |
| V2 | Z2 dubbele verificatie | verifier, second opinion | dual PASS (geen BLOCKER/MAJOR); een onenigheid gaat naar de gebruiker |
| C2 | Z2 commit en speeltest | orchestrator, gebruiker | een commit op `env-world-20261001` na dual PASS (regel C, RL:145); gebruiker zegt akkoord |
| Z3 | A3 + B3 + V3 + C3 (S36-snede bestaat; S07; P07/P08) | idem | idem; geen paid |
| Z6 | A6 + B6 + V6 + C6 (vijf stenen, P11/P12); eerst geheugenmeting | idem | telefoon-census binnen het budget van par. 1.4 |
| Z8 | idem (P14/P16, V03/V06/V07, vier stenen) | idem | idem |
| Z7 | idem; S29 als snede of als Blender-steen | idem | S29 scheurt niet aan de lavarand, of de Blender-steen heeft eigen ring (zoals SN1, RL:88) |
| Z4, Z5 | idem | idem | idem |
| Z9 | wandnaden en bogen (alleen als vraag 4 ja zegt) | idem | bogen: de cast verdwijnt in de boog zonder xlplay-wijziging, via `E.drawFront` (boardxl.html:290); 1.500-stappen-trace identiek |
| F | F-N1 lichaam + additieve tweeling (a3) | plateotty, daarna verificatie | alleen na vraag 3: harde oranje rand weg op x1,77 en x4, gloed niet doffer (RL:144 B1); kosten <= 0,50 USD |
| CAST | c1-c3 sheets offline (rigotty + gateotty), koppelen na S45 | rigotty, gateotty | per sheet: seam <= gewone stap, cachebytes binnen 12 MiB per figuur; koppelen pas na "pc rustig" en de S45-commit |
| Eind | beslissen over een standaard-lancering (de eerste paint afhouden tot env klaar, RL:196/200) | gebruiker | aparte beslissing, niet in dit plan |

## 5. Open vragen aan de gebruiker (vier)

1. **Is deze volgorde goed, en beginnen we met Z2 (boven-midden)?** Aanbeveling: ja. Cyaan loopt erdoorheen, het ligt naast de plek waar de dief staat en het kost bijna geen art.
2. **Mogen de nieuwe bewegingsideeen (zwiepende stelen, S15-drift, jitter in de stoom, drukgolf bij de eruptie) op de goedgekeurde zone 1?** Het verandert iets aan wat je goedkeurde. Aanbeveling: ja, achter een schakelaar met A/B via de E-toets; v6 blijft terug te zetten. Jij speelt eerst en beslist dan. (Zelfde antwoord beslist ook mijn aanname over crossfades van clips in rij c4.)
3. **Mag er maximaal 0,50 USD naar het opnieuw tekenen van de F-N1-kappen (matte basis + aparte gloed-laag)?** Aanbeveling: ja, eerste poging plafond 0,25 USD. Zo niet, dan blijft de oranje rand zoals hij is (je zag "alles ziet er goed uit").
4. **Moeten de tunnelbogen W04 en W05 vooraan komen, zodat de cast erin verdwijnt bij de wrap?** Aanbeveling: ja, als laatste stap in Z9. Het kan zonder xlplay te wijzigen, maar het is een zichtbare ingreep op een plek waar het spel nu al klopt.

## 6. Wat ik niet heb gecontroleerd of gemeten

- Geen enkele nieuwe meting. Het geheugen van alle zones (par. 1.4) en de E3-stijghoogte (par. 2.1) zijn berekend uit boxen in `art/inventory.json`, niet gemeten.
- Of de Track-C-poort van S47 (bewegingswetten) al als script bestaat in `tools/`: niet gekeken.
- De prijs van Tripo in USD: price not checked. De fal-prijzen komen van `get_pricing` op 2026-11-07 en kunnen veranderen.
- De tijden van de bibliotheek zijn uit `05-CHARACTER-RIG.md`-docs gelezen, niet uit de ruwe rigs opnieuw gemeten (de ruwe `<game>/`-mappen zijn niet aangeraakt).
- Dat het vensterverloop van `xlmobile.js` de zones precies zo in beeld brengt als in kolom "telefoon-volgcamera" staat, is uit de crop-geometrie van zone 1 (ZONE-1.md:6-8) afgeleid, niet nagelopen.
