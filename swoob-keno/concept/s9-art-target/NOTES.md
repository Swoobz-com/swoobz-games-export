# S9 doelbeeld: notities (ronde 3)

## Wat dit is

Een visueel concept voor de volgende art-versie van SWOOB KENO, desktop 1920x1080. Het is geen speelbare art. Aan de
game en aan preview-s8 is niets veranderd. Het beeld laat zien waar de art naartoe moet. De objecten erin (boot,
vlotten, kist, schepen, achtergrond) moeten nog echt gebouwd worden.

- `00_base_current_1920.png`: de huidige stand. Preview-s8 met bord 40 en dezelfde trekking als het doelbeeld (10
  ballen: 22 raak, 9 mis). Daarop de echte productie-marquee en geldbalk, na diezelfde trekking.
- `01_target_desktop_1920x1080.png`: het doelbeeld van ronde 3.
- `02` en `03`: uitsnedes uit 01, 2x vergroot. `04`: huidig boven, ronde 3 onder. `05`: 01 op 50 %.
- `*_r1.png` en `*_r2.png`: de bestanden van ronde 1 en 2, bewaard ter vergelijking.
- Hoe het gemaakt is en hoe je het nabouwt: `PROMPTS.md`. De review die ronde 2 stuurde: `REVIEW-artotty.md`.

## Wat er in ronde 2 anders is

In ronde 1 bleef de indeling alleen staan als de AI ook de objecten liet staan. Daarom is nu elk object apart
gegenereerd op grijs, uitgesneden en in de rechthoeken van de preview zelf gezet. Het water, de contactschaduw en de
vignet zijn in code gedaan.

| Punt uit de review | Stand | Bewijs |
|---|---|---|
| 1. Vlotten a/b/c | gedaan | Dik touw met losse uiteinden, jaarringen op de kopse kanten, één reparatie per variant (a: plankje, b: gespleten stam met splits, c: donkere vervangstam met spijkers). Per vlak dezelfde variant als in de preview (`data-raft`). |
| 2. Water en vignet | gedaan | Onder het bord luma 174 (960,500: 105,202,208). Langs de muren 49,130,145. Groen boven blauw (G>B) op 0,19 % van het vrije water. Hoek linksboven luma 156 (grens 190). Hoeken x0,80. |
| 3. Kist | gedaan | IJzeren banden met klinknagels, messing hoeken en slot, planken binnen in het deksel. Deksel 7 px onder vlot 14 (eis ≥ 6). Gouden lichtplas op het water (1100,705: 205,192,132). De vlek is weg. |
| 4. Speelboot | gedaan | Antraciet zeil met plooien, crème doodskop, rood lapje, messing kikker. Geen reddingsboeien. Op alle 6 plekken, badge linksboven vrij. Geen zeil over cijfers van de rij erboven: 21 tot 23 px ruimte tussen de mast en de onderkant van het cijfer erboven. De badges liggen in de cijferlaag, die als laatste wordt geplakt, dus niets kan ze bedekken. |
| 5. Grote schepen | gedaan | Bollere zeilen. Links één rood lapje en een kleine doodskop in plaats van de mauve lappen. Het hartvormige wimpeltje en beide reddingsboeien zijn weg. |
| 6. Contactschaduw en schuim | gedaan | Onder elk vlot, elke boot en de kist, 5 px naar rechtsonder verschoven (lage zon). Het schuim zit als gebroken boog aan de voorkant. |
| 7. UI-toestand | gedaan, schaal niet | De balk is opgenomen na dezelfde trekking (dev-hook `forceDraw`): "1/7 · NO PAY", RONDE #2, THIS ROUND -1.00. Het bord toont 1 treffer. Schaal 1.15 zit er niet in, zie hieronder. |
| 8. Cijfers als laatste | gedaan | De echte cijferlaag uit hetzelfde bevroren preview-frame. 40/40 nagelopen op `_work/contact_numerals.png`. |

## Ronde 3 (alleen nabewerking, $0)

| Punt | Stand | Gemeten |
|---|---|---|
| 1. Kist | gedaan | Hout body gemiddeld 195,138,75 (doel ~170,110,60; iets lichter door de muntgloed). Binnenkant deksel 127,85,51. Munten gemiddeld 249,224,128. Gloed op de munten bij (1115,624), dat is 1098,655 na de schaalstap. Lichtplas op het water luma 221 bij (1116,696), het punt 1100,720 na de schaalstap. Op 50 % (05) valt de treffer als eerste op. |
| 2. Vlotten | gedaan | Zonder uitrekken: afwijking ≤ 1,1 %, alleen afronding. Bovenvlak gemiddeld 198,117,69 (was 166,103,66). Voorrand x0,70. Kanteling -1,99° tot +1,87° en ±2 px verschuiving, vast zaad 2026. Schuim zit 1 px boven de onderkant van het vlot. |
| 2b. Cijfers | gedaan | Elk cijfer schuift mee met zijn vlot en blijft rechtop. De cijferlaag is opnieuw opgenomen op 1,12x (scherp, niet opgeschaald). |
| 3. Misringen | weggelaten | Zie de ontwerpnoot hieronder. |
| 4. Bordschaal | 1,12 gehaald | Anker (960,915). Raster x 550-1369 (42,7 % van de breedte). De bovenste rij hangt onder de scheepsrompen: minimaal 6 px ruimte (vlot 2), verder 13-79 px. Masten tot de cijfers van de rij erboven: 24-27 px. Het deksel van de kist hangt 12 px onder vlot 14. De plaat is de lege AI-plaat van ronde 2, dus er zijn geen oude voetafdrukken om weg te werken. |
| 5. Variatie en balk | gedaan | Boten 13, 27 en 36 gespiegeld, alle 6 gekanteld (±2°). Badges staan linksboven op het goede nummer. Balk en marquee #2A2622 (gemeten 37,36,33 op een vlak stuk) met een 1 px messing rand #B8904A. PLAY blijft cyaan (0,208,222). |

Cijfers: 40/40 goed en alle 7 badges (3, 13, 18, 22, 27, 31, 36) aanwezig op `_work/contact_numerals.png`. Het raster
is 8 x 5 met 33 vlotten, 6 boten en 1 kist.

**Ontwerpnoot misser (voor de game):** een getrokken nummer dat mis is, krijgt in de game een ontworpen marker: een
rimpelring op het water onder het vlot, of een crème ring (#F6E8C6, 2,5 px, 60 %) met een 1 px donkere buitenrand. Nooit een
grijze haarlijn over het cijfer (zoals de preview nu doet met `.ring`, #8FA3AA 2 px): die leest op 1:1 als debug-artefact.

**Latere UI-css-wijziging:** de warme balk is in dit concept alleen nagekleurd op de opname. In de game betekent dat
`styles.css`: de achtergrond van balk en marquee naar #2A2622 en een rand van 1 px #B8904A. PLAY blijft de enige cyaan knop.

## Cijfers en raster (ronde 2)

8 x 5 = 40 posities: 33 vlotten, 6 boten (3, 13, 18, 27, 31, 36) en 1 open kist (22). De nummering loopt van 1 tot 40,
van links naar rechts en van boven naar beneden. Ik heb alle 40 cijfers en de 7 badges nagelopen: alles klopt. De
misringen op 2, 7, 11, 16, 20, 25, 30, 34 en 39 komen uit dezelfde preview-trekking.

## Leesbaarheid op spelgrootte (05, 50 %)

- De vlotcijfers en de kist lezen goed. De gouden plas maakt de treffer duidelijk.
- De boten lezen als boot met doodskopzeil. Ze zijn wel donkerder dan de vlotten, dus het zeil leunt op de crème schedel.
- De badges op de boten zijn op 50 % nog steeds ongeveer 6 px hoog, net als in de huidige game. Dat valt buiten dit concept.

## Wat er per onderdeel moet veranderen om dit te halen

| Onderdeel | Huidige asset | Werk |
|---|---|---|
| Vlotten a/b/c | `art/s8/v3/out/raft_{a,b,c}_idle.png` + break/return-strips + foam | Opnieuw modelleren met dik touw en losse uiteinden, jaarringen op de kopse kanten en één reparatie per variant (zie `_work/r2/k_rafts_b.png`). Break- en return-strips opnieuw renderen in hetzelfde licht. De contactschaduw wordt een aparte laag, het schuim een boog aan de voorkant. |
| Speelboot | Tripo-boot (`boat_hull`, `boat_rig`, `boat_wreck_strip`, `boat_water_shadow`) | Nieuwe hull met messing rand en kikker. Het zeil wordt een doek met plooien, schedel en rood lapje. Geen reddingsboeien. Hull en rig blijven aparte lagen, want de preview verankert ze apart. Het wrak-strip moet opnieuw. |
| Kist | v4-kist + `chest_lid_open_strip` (6 frames) + `chest_water_shadow` | Donker hout, ijzeren banden met klinknagels, messing hoeken en slot. De dekselframes opnieuw renderen met dezelfde deksel-hoogte, zodat de 7 px ruimte naar de rij erboven blijft. De gouden lichtplas wordt een eigen additieve laag. |
| Achtergrond (d14-plaat) | `bdrop` + `water_mask.png` + `ambient.js` | Water opnieuw kleuren: licht teal onder het bord, donker teal langs de muren, nergens groen. Vignet op de hoeken. Beide schepen krijgen bolle zeilen met één rood lapje; wimpel en boeien gaan eraf. De kraken blijft buiten de muur. De waterlichtkleur in `ambient.js` moet mee. |
| Kanonnen | Spine-plates (`rig.js`) | Opnieuw graden naar het warme licht (niet in dit concept aangepast). |
| Interface | `styles.css` | Niet aangepast. De koele leisteen-balk met cyaan PLAY staat nog steeds koud tegen de warme scène. |

## Waar het concept afwijkt van de game

1. **Schaal.** In ronde 3 is het bord 1,12x vergroot (tegel ~86 px, 0,90 van de voorkeursgrootte). Dat is nog steeds niet de
   game-layout op 1.15. Bij 1.15 staat het bord hoger en groter en schuift de bovenste rij tot tegen de grote
   schepen (y ≈ 285 in de game). Dan moet de hele plaat opnieuw, inclusief de schepen, en loopt de ruimte tussen
   zeilen/deksel en de rij erboven anders. Dat past niet in deze ronde en niet in het budget.
2. **Vlotten zijn niet meer uitgerekt** (ronde 3). Ze zijn wel iets kleiner dan hun vak, omdat ze op de langste zijde passen.
3. **Eén boot-sprite**, maar 3 van de 6 zijn gespiegeld en alle 6 staan net anders gekanteld (ronde 3). Een echte variant is er nog niet.
4. **Balk en bord verschillen van ronde 1.** De UI toont nu de toestand na de trekking. Daardoor staat er "SAME
   NUMBERS" in de balk, net als in de echte game na een ronde.

## Zwakke punten (eerlijk)

- Het water is nu teal en licht, maar vlakker dan in d14. De rimpels komen uit de AI-plaat, de kleur uit code.
- De vlotten hebben nog steeds allemaal hetzelfde licht. De kanteling is klein (±2°).
- De reparaties op de vlotten zijn op spelgrootte bijna niet te zien. Ze zijn vooral een briefing voor de 3D-artiest.
- De warme lichtbaan in het linker bovendeel is afgezwakt, maar voelt nog wat mistig.
- Het rechter schip heeft minder bolle zeilen dan het linker.

## Risico's

- Een AI-plaat is geen 3D-scène. Elk object (3 vlotten, boot, kist met 6 dekselframes, break/return/wrak-strips) moet
  in één lichtopstelling opnieuw gerenderd worden.
- Extra schaduw- en schuimlagen per vak kosten performance. Meten op mobiel.
- Warm scènelicht naast de cyaan UI: de UI-pass beslist of de balk warmer wordt.
- Alleen desktop 8 x 5. Portrait/phone is niet getoond.
